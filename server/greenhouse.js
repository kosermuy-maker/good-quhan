import { FLOWERS, FULL_BLOOM } from '../src/data/greenhouse.js'
import { STUDY_ZONE } from '../src/utils/studyClock.js'
import { getTodayStr } from '../src/utils/storage.js'

const activeSession = 'EXISTS (SELECT 1 FROM sessions WHERE token=? AND role=? AND expires>?)'

export function studyGreenhouse(db, clock = Date.now) {
  async function snapshot() {
    const [plants, care] = await db.batch([
      db.prepare('SELECT species, planted_at AS plantedAt FROM greenhouse_plant WHERE id=1'),
      db.prepare('SELECT day, role, watered_at AS wateredAt FROM greenhouse_care ORDER BY watered_at DESC, role'),
    ])
    return {
      plant: plants.results[0] ?? null,
      care: care.results,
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
    } else {
      return { status: 400, error: '无效的花房操作。' }
    }
    return snapshot()
  }

  return { snapshot, update }
}
