import { gardenQueries, gardenView, tendGarden } from './garden.js'
import { FLOWER_MARKS, FULL_BLOOM } from '../src/data/greenhouse.js'
import { applyGreenhouseGame, greenhouseGameQueries, greenhouseGameState } from './greenhouse-games.js'
import { STUDY_ZONE } from '../src/utils/studyClock.js'
import { getTodayStr } from '../src/utils/storage.js'

const CHIME_COOLDOWN_MS = 60_000
const CHIME_ID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/

const activeSession = 'EXISTS (SELECT 1 FROM sessions WHERE token=? AND role=? AND expires>?)'

export function studyGreenhouse(db, clock = Date.now) {
  async function snapshot(role) {
    const today = getTodayStr(new Date(clock()), STUDY_ZONE)
    const [active, inventory, claimed, archive, plants, care, marks, gift, chime, ...games] = await db.batch([
      ...gardenQueries(db,today),
      db.prepare('SELECT species, planted_at AS plantedAt FROM greenhouse_plant WHERE id=1'),
      db.prepare('SELECT day, role, watered_at AS wateredAt FROM greenhouse_care ORDER BY watered_at DESC, role'),
      db.prepare('SELECT role, mark FROM greenhouse_flower_marks'),
      db.prepare("SELECT json_extract(data, '$.state.roomRewards.bloomGiftUsed') AS used FROM journal WHERE id=1 AND ?='owner'").bind(role ?? null),
      db.prepare("SELECT chime_id AS id FROM greenhouse_wind_chime WHERE room=1 AND heard_at IS NULL AND ?='owner'").bind(role ?? null),
      ...greenhouseGameQueries(db),
    ])
    const garden = gardenView([active,inventory,claimed,archive], plants.results[0], care.results, today)
    return {
      ...garden,
      marks: Object.fromEntries(marks.results.map(({ role, mark }) => [role, mark])),
      ...(role === 'owner' && { bloomGift: gift.results[0]?.used ? 'used'
        : garden.album.length || garden.plant?.bloomedAt ? 'ready' : 'pending' }),
      chime: chime.results[0] ?? null,
      games: greenhouseGameState(games),
      today,
    }
  }

  async function update(role, action, sessionHash) {
    const now = clock()
    const session = [sessionHash, role, now]
    if (action.type === 'plant') {
      if (role !== 'owner') return { status: 403, error: '由书房主人选种。' }
      return { status: 400, error: '请领取神秘种子。' }
    } else if (['claimSeed','sow','harvest'].includes(action.type) || (action.type==='water' && action.id && action.id!=='legacy')) {
      const error = await tendGarden(db,role,action,sessionHash,now,getTodayStr(new Date(now),STUDY_ZONE))
      if (error) return error
    } else if (action.type === 'water') {
      const day = getTodayStr(new Date(now), STUDY_ZONE)
      if (role !== 'owner' && await db.prepare('SELECT 1 FROM garden_seeds WHERE planted IS NOT NULL AND harvested IS NULL').first())
        return {status:403,error:'请让主人浇水。'}
      // The cap and unique role/day key apply in the same atomic statement.
      await db.prepare(`INSERT OR IGNORE INTO greenhouse_care (day, role, watered_at)
        SELECT ?, ?, ? WHERE ${activeSession}
        AND EXISTS (SELECT 1 FROM greenhouse_plant WHERE id=1)
        AND NOT EXISTS (SELECT 1 FROM garden_seeds WHERE id='legacy')
        AND (SELECT COUNT(*) FROM greenhouse_care)<?`).bind(day, role, now, ...session, FULL_BLOOM).run()
    } else if (action.type === 'markFlower') {
      if (typeof action.mark !== 'string' || !Object.hasOwn(FLOWER_MARKS, action.mark)) {
        return { status: 400, error: '请选择月亮、星星或雨滴。' }
      }
      const write = await db.prepare(`INSERT INTO greenhouse_flower_marks (role, mark)
        SELECT ?, ? WHERE (EXISTS (SELECT 1 FROM greenhouse_plant WHERE id=1) OR EXISTS (SELECT 1 FROM garden_seeds WHERE planted IS NOT NULL AND harvested IS NULL)) AND ${activeSession}
        ON CONFLICT(role) DO UPDATE SET mark=excluded.mark`).bind(role, action.mark, ...session).run()
      if (!write.meta.changes) return { status: 409, error: '种下花以后就能留下花签。' }
    } else if (action.type === 'ringChime') {
      if (role !== 'admin') return { status: 403, error: '只有来访者可以留下风铃。' }
      const result = await db.prepare(`INSERT INTO greenhouse_wind_chime (room, chime_id, rung_at)
        SELECT 1, ?, ? WHERE ${activeSession}
        ON CONFLICT(room) DO UPDATE SET chime_id=excluded.chime_id, rung_at=excluded.rung_at, heard_at=NULL
        WHERE greenhouse_wind_chime.rung_at <= ?`).bind(crypto.randomUUID(), now, ...session, now - CHIME_COOLDOWN_MS).run()
      if (!result.meta.changes) return { status: 409, error: '刚摇过风铃，等一会儿再留。' }
    } else if (action.type === 'hearChime') {
      if (role !== 'owner') return { status: 403, error: '这声风铃是留给书房主人的。' }
      if (typeof action.id !== 'string' || !CHIME_ID.test(action.id)) return { status: 400, error: '找不到这声风铃。' }
      await db.prepare(`UPDATE greenhouse_wind_chime SET heard_at=?
        WHERE room=1 AND chime_id=? AND heard_at IS NULL AND ${activeSession}`).bind(now, action.id, ...session).run()
    } else {
      const result = await applyGreenhouseGame(db, action, session)
      if (result) return result
    }
    return snapshot(role)
  }

  return { snapshot, update }
}
