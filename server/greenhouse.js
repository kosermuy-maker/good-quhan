import { FLOWERS, FLOWER_MARKS, FULL_BLOOM } from '../src/data/greenhouse.js'
import { applyGreenhouseGame, greenhouseGameQueries, greenhouseGameState } from './greenhouse-games.js'
import { STUDY_ZONE } from '../src/utils/studyClock.js'
import { getTodayStr } from '../src/utils/storage.js'

const activeSession = 'EXISTS (SELECT 1 FROM sessions WHERE token=? AND role=? AND expires>?)'

export function studyGreenhouse(db, clock = Date.now) {
  async function snapshot(role) {
    const [plants, care, marks, gift, ...games] = await db.batch([
      db.prepare('SELECT species, planted_at AS plantedAt FROM greenhouse_plant WHERE id=1'),
      db.prepare('SELECT day, role, watered_at AS wateredAt FROM greenhouse_care ORDER BY watered_at DESC, role'),
      db.prepare('SELECT role, mark FROM greenhouse_flower_marks'),
      db.prepare("SELECT json_extract(data, '$.state.roomRewards.bloomGiftUsed') AS used FROM journal WHERE id=1 AND ?='owner'").bind(role ?? null),
      ...greenhouseGameQueries(db),
    ])
    const plant = plants.results[0] ?? null
    return {
      plant,
      care: care.results,
      marks: Object.fromEntries(marks.results.map(({ role, mark }) => [role, mark])),
      ...(role === 'owner' && { bloomGift: gift.results[0]?.used ? 'used'
        : plant && care.results.length >= FULL_BLOOM ? 'ready' : 'pending' }),
      games: greenhouseGameState(games),
      today: getTodayStr(new Date(clock()), STUDY_ZONE),
    }
  }

  async function update(role, action, sessionHash) {
    const now = clock()
    const session = [sessionHash, role, now]
    if (action.type === 'plant') {
      if (role !== 'owner') return { status: 403, error: '由书房主人选种。' }
      if (typeof action.species !== 'string' || !Object.hasOwn(FLOWERS, action.species)) {
        return { status: 400, error: '请选择一种花。' }
      }
      await db.prepare(`INSERT OR IGNORE INTO greenhouse_plant (id, species, planted_at)
        SELECT 1, ?, ? WHERE ${activeSession}`).bind(action.species, now, ...session).run()
    } else if (action.type === 'water') {
      const day = getTodayStr(new Date(now), STUDY_ZONE)
      // The cap and unique role/day key apply in the same atomic statement.
      await db.prepare(`INSERT OR IGNORE INTO greenhouse_care (day, role, watered_at)
        SELECT ?, ?, ? WHERE ${activeSession}
        AND EXISTS (SELECT 1 FROM greenhouse_plant WHERE id=1)
        AND (SELECT COUNT(*) FROM greenhouse_care)<?`).bind(day, role, now, ...session, FULL_BLOOM).run()
    } else if (action.type === 'markFlower') {
      if (typeof action.mark !== 'string' || !Object.hasOwn(FLOWER_MARKS, action.mark)) {
        return { status: 400, error: '请选择月亮、星星或雨滴。' }
      }
      const write = await db.prepare(`INSERT INTO greenhouse_flower_marks (role, mark)
        SELECT ?, ? WHERE EXISTS (SELECT 1 FROM greenhouse_plant WHERE id=1) AND ${activeSession}
        ON CONFLICT(role) DO UPDATE SET mark=excluded.mark`).bind(role, action.mark, ...session).run()
      if (!write.meta.changes) return { status: 409, error: '种下花以后就能留下花签。' }
    } else {
      const result = await applyGreenhouseGame(db, action, session)
      if (result) return result
    }
    return snapshot(role)
  }

  return { snapshot, update }
}
