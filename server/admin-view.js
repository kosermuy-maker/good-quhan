import { ownerRoomView } from './database.js'

// Return only the room records needed by the admin console and its data view.
export function studyView(role, response, supportsFocusPause) {
  if (role === 'owner') return ownerRoomView(response, supportsFocusPause)
  if (!response.state) return response
  const { points, history, checkins, completedDailyTasks, focusStats, coupons } = response.state
  const { tomorrowGoal: _privateGoal, ...publicResponse } = response
  return {
    ...publicResponse,
    state: {
      points,
      pointsFrozen: response.state.pointsFrozen === true,
      history: history.slice(0, 12).map(({ id, time, timestamp, reason, delta }) => ({ id, time, timestamp, reason, delta })),
      checkins: { total: checkins.length, recent: [...checkins].sort().reverse().slice(0, 8) },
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
      coupons: coupons.map(({ uid, itemId, name, obtainedAt, used, usedAt, redeemable, game }) => ({
        uid, itemId, name, obtainedAt, used, usedAt, redeemable, ...(game ? { game } : {}),
      })),
    },
  }
}
