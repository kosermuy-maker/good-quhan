// The hold is a reservation within the existing balance. It never writes the points ledger.
export function heldPoints(state) {
  const total = Math.max(0, state.points ?? 0)
  return Number.isSafeInteger(state.heldPoints)
    ? Math.max(0, Math.min(total, state.heldPoints)) : state.pointsFrozen === true ? total : 0
}
export const availablePoints = state => Math.max(0, (state.points ?? 0) - heldPoints(state))
export const isFullHold = state => heldPoints(state) > 0 && availablePoints(state) === 0
export const spendError = (state, cost) => availablePoints(state) < cost && heldPoints(state) > 0
  ? `部分积分正在冻结，可用 ${availablePoints(state)} 分，本次需要 ${cost} 分。` : null
export const ownVoucher = c => !c.used && c.redeemable !== false && c.itemId !== 'lucky-pts'
