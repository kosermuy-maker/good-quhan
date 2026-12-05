export const MOON_DRAW_COST = 60
export const MOON_CARD_DAYS = 30
export const WEEKLY_FINDINGS = { star: '窗边星星', bookmark: '小猫的书签' }
export const BOOKMARK_SPOTS = ['书架下层', '阅读椅扶手', '书架中层']

export function moonPrize(roll) {
  return roll < 50 ? 3 : roll < 85 ? 5 : 8
}
