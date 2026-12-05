export const DECOR_SLOTS = {
  desk: '书桌',
  rug: '阅读角地毯',
  window: '落地窗',
  cushion: '阅读椅',
}

export const DECOR_ITEMS = [
  { id: 'porcelain-vase', slot: 'desk', name: '奶釉枝语', cost: 0, color: '#a79975', detail: '奶油釉小花瓶与干花' },
  { id: 'terracotta-plant', slot: 'desk', name: '窗边春芽', cost: 20, color: '#7d884d', detail: '赤陶盆里的绿植' },
  { id: 'ruby-rug', slot: 'rug', name: '莓果格纹', cost: 35, color: '#a35b66', detail: '莓红格纹与手编流苏' },
  { id: 'moon-rug', slot: 'rug', name: '月白编织', cost: 40, color: '#6a8196', detail: '雾蓝织纹与月相饰边' },
  { id: 'linen-curtain', slot: 'window', name: '杏雾窗帘', cost: 45, color: '#b4856b', detail: '淡杏布褶与金色束带' },
  { id: 'star-garland', slot: 'window', name: '晚星串灯', cost: 55, color: '#be9247', detail: '垂在窗沿的小星星' },
  { id: 'lavender-cushion', slot: 'cushion', name: '暮紫猫爪', limited: true, model: 'cat-cushion', color: '#8272a1', detail: '限定暮紫配色与绣线猫爪' },
  { id: 'cat-cushion', slot: 'cushion', name: '猫爪软垫', cost: 50, color: '#8e707b', detail: '藕粉软垫与绣线猫爪' },
]

export function ownsDecor(decor, item) {
  return item.cost === 0 || (decor?.owned ?? []).includes(item.id)
}
