export const POINT_MAX = 1000
export const POINT_LIMIT = 96
export const STROKE_LIMIT = 48
export const MOSAIC_START = [0, 1, 0, 1, 0, 1, 0, 1, 0]
const patterns = [
  { name: '四角开花', cells: [1, 0, 1, 0, 0, 0, 1, 0, 1] },
  { name: '拐角的花径', cells: [1, 1, 1, 0, 0, 1, 0, 0, 0] },
  { name: '月光斜坡', cells: [1, 0, 0, 1, 1, 0, 0, 1, 0] },
]
export const mosaicPattern = (round) => patterns[round % patterns.length]
export const mosaicSolved = (round, cells) => mosaicPattern(round).cells.every((color, i) => cells[i] === color)
