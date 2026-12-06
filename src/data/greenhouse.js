export const FLOWERS = {
  daisy: { name: '小雏菊', color: '#fff0ce', detail: '奶白花瓣，金黄花心' },
  hyacinth: { name: '风信子', color: '#c7aef0', detail: '一簇浅紫色的小铃铛' },
}

export const FULL_BLOOM = 14

export const FLOWER_MARKS = { moon: '月亮', star: '星星', rain: '雨滴' }

export function flowerStage(count) {
  if (count >= FULL_BLOOM) return { level: 4, name: '盛开' }
  if (count >= 10) return { level: 3, name: '含苞' }
  if (count >= 5) return { level: 2, name: '长叶' }
  if (count >= 1) return { level: 1, name: '冒芽' }
  return { level: 0, name: '种子在土里' }
}
