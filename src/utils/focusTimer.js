// Sessions saved before rewards were snapshotted keep their original offer.
const legacyRewards = { standard: 10, deep: 14 }

export function focusReward(mode, session) {
  if (session?.modeId !== mode.id) return mode.reward
  return session.reward ?? legacyRewards[mode.id] ?? mode.reward
}

export function isFocusPaused(session) {
  return Number.isFinite(session?.remainingMs) && session.remainingMs > 0
}

export function focusDeadline(session) {
  return !isFocusPaused(session) && Number.isFinite(session?.endsAt) && session.endsAt > 0
    ? session.endsAt : null
}

export function focusRemaining(session, now) {
  if (isFocusPaused(session)) return session.remainingMs
  return Math.max(0, (focusDeadline(session) ?? now) - now)
}
