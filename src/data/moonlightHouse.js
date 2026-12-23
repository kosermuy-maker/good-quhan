export const UPPER_FLOOR_Y = 4.46
export const UPPER_FLOOR_SCALE_X = .955

export const HOUSE_VIEWS = [
  ['house', '整栋'],
  ['study', '一楼'],
  ['greenhouse', '二楼'],
  ['attic', '阁楼'],
]

export function initialHouseView() {
  return window.matchMedia('(max-width: 767px)').matches ? 'study' : 'house'
}
