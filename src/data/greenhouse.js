function flower(name, color, tint, alt, shade, detail, goal, points) {
  return { name, color, detail, goal, points, rarity: ['', '普通', '稀有', '珍稀'][points],
    colors: [color, alt], shades: [tint, shade] }
}

export const FLOWERS = {
  daisy: flower('小雏菊','#fff0ce','奶白','#ffbad1','桃粉','金色花心托着一圈细长的花瓣',4,1),
  hyacinth: flower('风信子','#c7aef0','浅紫','#f997be','莓粉','星星似的小花挤满花穗',5,1),
  primrose: flower('月见草','#ffdf72','月黄','#ffb3a7','杏粉','四片心形花瓣迎着晚风展开',4,1),
  lavender: flower('薰衣草','#a279ee','雾紫','#dbb9ff','丁香','银绿细叶间摇曳着紫色花穗',5,1),
  lily: flower('铃兰','#fff8e7','雪白','#ffcbd5','樱粉','弯弯的花梗上垂着一串小铃',6,2),
  rose: flower('玫瑰','#ea526e','胭脂','#ffba7a','蜜杏','层层花瓣蜷成柔软的旋涡',6,2),
  iris: flower('鸢尾','#7b71e8','蓝紫','#d394ff','藤紫','剑叶上方，三片垂瓣缀着金纹',7,2),
  hydrangea: flower('绣球','#82baff','湖蓝','#f69dc5','绯粉','无数四瓣小花簇成一团云',7,3),
  moon: flower('蓝色月光花','#588eff','星蓝','#91dcff','冰蓝','五道浅色星纹沿花冠流向边缘',8,3),
}

export const FULL_BLOOM = 14

export const FLOWER_MARKS = { moon: '月亮', star: '星星', rain: '雨滴' }

export function flowerStage(count, goal = FULL_BLOOM) {
  if (count >= goal) return { level: 4, name: '盛开' }
  if (count >= (goal === FULL_BLOOM ? 10 : goal - 1)) return { level: 3, name: '含苞' }
  if (count >= (goal === FULL_BLOOM ? 5 : 2)) return { level: 2, name: '长叶' }
  if (count >= 1) return { level: 1, name: '冒芽' }
  return { level: 0, name: '种子在土里' }
}
