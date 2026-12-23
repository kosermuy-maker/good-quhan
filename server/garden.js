import { FLOWERS, FULL_BLOOM, flowerStage } from '../src/data/greenhouse.js'
import { changePoints, formatJournalTime } from '../src/utils/journal.js'
import { heldPoints } from '../src/utils/frost.js'
import { STUDY_ZONE } from '../src/utils/studyClock.js'

const valid = "EXISTS (SELECT 1 FROM sessions WHERE token=? AND role='owner' AND expires>?)"
const legacy = "EXISTS (SELECT 1 FROM greenhouse_plant) AND NOT EXISTS (SELECT 1 FROM garden_seeds WHERE id='legacy')"
const conflict = { status:409, error:'花盆有了新变化，请稍后再看。' }
export const bloomReady = `EXISTS (SELECT 1 FROM garden_seeds WHERE bloomed IS NOT NULL)
  OR (EXISTS (SELECT 1 FROM greenhouse_plant) AND (SELECT COUNT(*) FROM greenhouse_care)>=${FULL_BLOOM})`

export function gardenQueries(db, day) {
  return [
    db.prepare('SELECT * FROM garden_seeds WHERE planted IS NOT NULL AND harvested IS NULL'),
    db.prepare(`SELECT count(*) AS stock, min(claim_day) AS oldest FROM garden_seeds WHERE planted IS NULL`),
    db.prepare('SELECT 1 FROM garden_seeds WHERE claim_day=?').bind(day),
    db.prepare(`SELECT id,species,variant,planted AS plantedAt,bloomed AS bloomedAt,note,points,reward_day AS day
      FROM garden_seeds WHERE harvested IS NOT NULL ORDER BY harvested DESC, rowid DESC`),
  ]
}

export function gardenView([active, inventory, claimed, archive], old, oldCare, today) {
  const album = archive.results
  const {stock,oldest} = inventory.results[0]
  const view = {album, stock, oldest, claimed: !!claimed.results.length,
    earned:album.reduce((sum,f)=>sum+(f.day===today ? f.points : 0),0)}
  const row = active.results[0]
  if (!row) {
    if (!old || album.some(f=>f.id==='legacy')) return {...view, plant:null, care:[]}
    return {...view,plant:{...old,id:'legacy',goal:FULL_BLOOM,variant:0,
      bloomedAt:oldCare.length>=FULL_BLOOM ? oldCare[0].wateredAt : null},care:oldCare}
  }
  const care = JSON.parse(row.care).reverse()
  const {level} = flowerStage(care.length,row.goal)
  return {...view,care,plant:{id:row.id,plantedAt:row.planted,bloomedAt:row.bloomed,goal:row.goal,
    species:level>=3 ? row.species : 'mystery', variant:level===4 ? row.variant : 0}}
}

export function pickSeed(roll, index) {
  const points = roll<70 ? 1 : roll<95 ? 2 : 3
  const pool = Object.keys(FLOWERS).filter(key=>FLOWERS[key].points===points)
  return pool[Math.floor(index*pool.length)]
}

export async function tendGarden(db, role, action, token, now, day) {
  if (role!=='owner') return {status:403,error:'请让书房主人来照料月光花园。'}
  const {type,id,note=''} = action
  if (type==='claimSeed') {
    const random = crypto.getRandomValues(new Uint32Array(3))
    const species = pickSeed(random[0]/2**32*100,random[1]/2**32)
    await db.prepare(`INSERT OR IGNORE INTO garden_seeds(id,claim_day,species,variant,goal)
      SELECT ?,?,?,?,? WHERE ${valid}`).bind(crypto.randomUUID(),day,species,
        Number(random[2]/2**32<.15),FLOWERS[species].goal,token,now).run()
    return
  }
  if (type==='sow') {
    if (typeof action.seed!=='string') return conflict
    const result=await db.prepare(`UPDATE garden_seeds SET planted=? WHERE claim_day=?
      AND planted IS NULL AND NOT (${legacy}) AND ${valid}
      AND NOT EXISTS (SELECT 1 FROM garden_seeds WHERE planted IS NOT NULL AND harvested IS NULL)`)
      .bind(now,action.seed,token,now).run()
    return result.meta.changes ? undefined : conflict
  }
  if (typeof id!=='string' || typeof note!=='string' || note.length>120) return {status:400,error:'请检查花签，最多 120 字。'}
  if (type==='water') {
    const entry=JSON.stringify({role,day,wateredAt:now})
    await db.prepare(`UPDATE garden_seeds SET care=json_insert(care,'$[#]',json(?)),
      bloomed=CASE WHEN json_array_length(care)+1=goal THEN ? END
      WHERE id=? AND planted IS NOT NULL AND bloomed IS NULL AND harvested IS NULL
      AND coalesce(json_extract(care,'$[#-1].day'),'')<? AND ${valid}`).bind(entry,now,id,day,token,now).run()
    return
  }
  // A single D1 batch ties the unique harvest receipt to the journal revision.
  for(let attempt=0;attempt<6;attempt++){
    const [room,source,sum]=await db.batch([
      db.prepare('SELECT revision,data FROM journal WHERE id=1'),
      id==='legacy' ? db.prepare(`SELECT species,planted_at AS planted,(SELECT max(watered_at) FROM greenhouse_care) AS bloomed
        FROM greenhouse_plant WHERE ${legacy} AND (SELECT count(*) FROM greenhouse_care)>=${FULL_BLOOM}`)
        : db.prepare('SELECT species FROM garden_seeds WHERE id=? AND bloomed IS NOT NULL AND harvested IS NULL').bind(id),
      db.prepare('SELECT coalesce(sum(points),0) AS total FROM garden_seeds WHERE reward_day=?').bind(day)
    ])
    const row=room.results[0], plant=source.results[0]
    if (!plant || !row) return conflict
    const flower=FLOWERS[plant.species], points=Math.min(flower.points,3-sum.results[0].total)
    const data=JSON.parse(row.data), receipt=crypto.randomUUID()
    data.state=changePoints({...data.state,heldPoints:heldPoints(data.state)},points,'月光花园 · '+flower.name,
      {id:receipt,time:formatJournalTime(now,STUDY_ZONE),timestamp:now},points,false)
    const guard=`EXISTS (SELECT 1 FROM journal WHERE id=1 AND revision=?) AND ${valid}
      AND (SELECT coalesce(sum(points),0) FROM garden_seeds WHERE reward_day=?)+?<=3`
    const args=[now,day,points,note.trim(),receipt,row.revision,token,now,day,points]
    const claim=id==='legacy'
      ? db.prepare(`INSERT OR IGNORE INTO garden_seeds(id,species,variant,goal,planted,bloomed,harvested,reward_day,points,note,receipt)
        SELECT 'legacy',?,0,${FULL_BLOOM},?,?,?,?,?,?,? WHERE ${guard}`).bind(plant.species,plant.planted,plant.bloomed,...args)
      : db.prepare(`UPDATE garden_seeds SET harvested=?,reward_day=?,points=?,note=?,receipt=?
        WHERE ${guard} AND id=? AND harvested IS NULL AND bloomed IS NOT NULL`).bind(...args,id)
    const [result]=await db.batch([claim,
      db.prepare(`UPDATE journal SET data=?,revision=revision+1,write_id=?
        WHERE id=1 AND EXISTS (SELECT 1 FROM garden_seeds WHERE receipt=?)`).bind(JSON.stringify(data),receipt,receipt)])
    if (result.meta.changes) return
  }
  return conflict
}
