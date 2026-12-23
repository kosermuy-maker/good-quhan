import { season } from '../src/game/winter.js'
import { heldPoints } from '../src/utils/frost.js'
import { ownerRoomView } from './database.js'
import { completedCount } from '../src/game/milestones.js'

// Return only the room records needed by the admin console and its data view.
export function studyView(role, response, supportsFocusPause) {
  if (role === 'owner') return ownerRoomView(response, supportsFocusPause)
  if (!response.state) return response
  const { points, history, checkins, completedDailyTasks, focusStats, coupons } = response.state
  const { tomorrowGoal: _privateGoal, ...publicResponse } = response
  return {
    ...publicResponse,
    state: {
      winter:season(response.state,Date.now(),true),
      points,
      pointsFrozen: heldPoints(response.state) > 0, heldPoints: heldPoints(response.state),
      history: history.slice(0, 12).map(({ id, time, timestamp, reason, delta }) => ({ id, time, timestamp, reason, delta })),
      checkins: { total: checkins.length, recent: [...checkins].sort().reverse().slice(0, 8) },
      taskTotal: completedCount(completedDailyTasks),
      achievementClaims: response.state.achievementClaims ?? {},
      completedDailyTasks: Object.entries(completedDailyTasks)
        .filter(([, taskIds]) => taskIds.length > 0)
        .sort(([a], [b]) => b.localeCompare(a))
        .slice(0, 7),
      focusStats: {
        totalSessions: focusStats.totalSessions,
        totalMinutes: focusStats.totalMinutes,
        todayDate: focusStats.todayDate,
        todayMinutes: focusStats.todayMinutes,
      },
      coupons: coupons.map(({ uid, itemId, name, obtainedAt, used, usedAt, redeemable, code, frozen, game }) => ({
        uid, itemId, name, obtainedAt, used, usedAt, redeemable, codeSuffix: code?.slice(-4), ...(frozen ? { frozen: true } : {}), ...(game ? { game } : {}),
      })),
    },
  }
}
