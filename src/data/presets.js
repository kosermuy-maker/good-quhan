export const CHECK_IN_POINTS = 4
export const GACHA_COST = 70
export const GAME_FUND_ITEM_ID = 'game-fund-6'
export const GAME_FUND_GAMES = { swords: '刀刀', nishuihan: '逆水寒' }
export const BEDTIME_CUTOFF = '凌晨 2 点前'

// Keep the original IDs for timers already saved on other devices.
export const FOCUS_PRESETS = [
  { id: 'quick', label: '15 分钟', title: '轻度热身', minutes: 15, seconds: 15 * 60, reward: 5 },
  { id: 'standard', label: '25 分钟', title: '标准封印', minutes: 25, seconds: 25 * 60, reward: 8 },
  { id: 'deep', label: '45 分钟', title: '深度沉浸', minutes: 45, seconds: 45 * 60, reward: 16 },
  { id: 'hour', label: '60 分钟', title: '一小时专注', minutes: 60, seconds: 60 * 60, reward: 20 },
  { id: 'extended', label: '90 分钟', title: '长段专注', minutes: 90, seconds: 90 * 60, reward: 25 },
]

export const MIN_FOCUS = FOCUS_PRESETS[0].minutes
export const MAX_FOCUS = FOCUS_PRESETS.at(-1).minutes
export const FOCUS_TASK_MINUTES = 25
export const STARTABLE_FOCUS_MODES = Array.from({length: MAX_FOCUS - MIN_FOCUS + 1}, (_, index) => {
  const minutes = MIN_FOCUS + index
  const upper = FOCUS_PRESETS.findIndex(mode => mode.minutes >= minutes)
  const high = FOCUS_PRESETS[upper]
  if (high.minutes === minutes) return high
  const low = FOCUS_PRESETS[upper - 1]
  const fraction = (minutes - low.minutes) / (high.minutes - low.minutes)
  const reward = Math.round(low.reward + fraction * (high.reward - low.reward))
  return { id: 'minute-' + minutes, label: minutes + ' 分钟', title: minutes + ' 分钟专注', minutes, seconds: minutes * 60, reward }
})
export const FOCUS_MODES = [
  ...STARTABLE_FOCUS_MODES,
  { id: 'demo', label: '10 秒体验', title: '快速体验', minutes: 0, seconds: 10, reward: 0 },
]

export const LEVELS = [
  { level: 1, roman: 'I', title: '摸鱼大王', minPoints: 0, desc: '作业尚在排队，请先收回贪玩的心思。' },
  { level: 2, roman: 'II', title: '初见自律', minPoints: 60, desc: '开始远离深夜通宵，值得一点掌声。' },
  { level: 3, roman: 'III', title: '沉心研习', minPoints: 160, desc: '摸鱼频率显著下降，乖巧值稳步上升。' },
  { level: 4, roman: 'IV', title: '乖巧甜豆', minPoints: 320, desc: '按时交卷、温柔早睡的驱寒最迷人。' },
  { level: 5, roman: 'V', title: '纯净天使', minPoints: 550, desc: '邪恶值已彻底清零，所有甜品任君挑选。' },
]

export const DEFAULT_DAILY_TASKS = [
  {
    id: 'homework-early',
    title: '晚十点前动笔写作业',
    desc: '拒绝拖延至深夜，从根源终结通宵',
    points: 8,
    category: '防通宵',
    icon: 'book',
  },
  {
    id: 'sleep-early',
    title: `${BEDTIME_CUTOFF}乖乖入睡`,
    desc: '熬夜会唤醒邪恶驱寒，早睡奖励最丰厚',
    points: 12,
    category: '早睡契约',
    icon: 'moon',
  },
  {
    id: 'focus-session',
    title: '放下手机专注 25 分钟',
    desc: '单次专注满 25 分钟自动打卡，较短的专注也会累计时长和积分',
    automatic: true,
    category: '戒断摸鱼',
    icon: 'sparkles',
  },
  {
    id: 'eat-well',
    title: '按时三餐与温水补给',
    desc: '认真照顾自己也是变乖的重要一环',
    points: 2,
    category: '日常起居',
    icon: 'coffee',
  },
  {
    id: 'be-sweet',
    title: '今日份乖巧与温柔',
    desc: '主动分享一件开心的小事或夸夸男朋友',
    points: 2,
    category: '心动时刻',
    icon: 'heart',
  },
]

// Milk-tea estimate: check-in, early homework, bedtime and one hour of focus.
export const DAILY_POINTS_TARGET = CHECK_IN_POINTS
  + DEFAULT_DAILY_TASKS.find(task => task.id === 'homework-early').points
  + DEFAULT_DAILY_TASKS.find(task => task.id === 'sleep-early').points
  + FOCUS_PRESETS.find(mode => mode.id === 'hour').reward

export const DEFAULT_SHOP_ITEMS = [
  {
    id: 'milk-tea',
    codePrefix: 'NO.01',
    name: '任意手摇奶茶礼券',
    enName: 'SIGNATURE MILK TEA',
    subtitle: '品牌、甜度、加料全由你指定，凭券即刻安排',
    cost: 200,
    icon: 'cup',
    tag: '最受欢迎',
    tone: 'cream',
  },
  {
    id: 'little-cake',
    codePrefix: 'NO.02',
    name: '法式切片小蛋糕券',
    enName: 'PATISSERIE CAKE',
    subtitle: '草莓奶油、提拉米苏或巴斯克，乖乖写完作业的嘉奖',
    cost: 270,
    icon: 'cake',
    tag: '甜品限定',
    tone: 'rose',
  },
  {
    id: 'baji-card',
    codePrefix: 'NO.03',
    name: '心愿吧唧 / 谷子券',
    enName: 'COLLECTIBLE BADGE',
    subtitle: '自选一枚心仪吧唧或周边谷子，凭券即刻安排入手',
    cost: 215,
    icon: 'badge',
    tag: '二次元必换',
    tone: 'rose',
  },
  {
    id: 'hug-massage',
    codePrefix: 'NO.04',
    name: '肩颈舒缓与专属顺毛券',
    enName: 'PRIVATE RELAXATION',
    subtitle: '15 分钟专属肩颈按摩，附赠全程无条件夸夸',
    cost: 145,
    icon: 'feather',
    tag: '轻松兑换',
    tone: 'stone',
  },
  {
    id: 'snack-pack',
    codePrefix: 'NO.05',
    name: '精品零食补给箱',
    enName: 'CURATED SNACK BOX',
    subtitle: '任选三款心仪零食，火速配送至手边',
    cost: 325,
    icon: 'package',
    tag: '追剧良伴',
    tone: 'amber',
  },
  {
    id: 'mystery-box',
    codePrefix: 'NO.06',
    name: '神秘盲盒礼遇券',
    enName: 'MYSTERY EDITION',
    subtitle: '兑换瞬间即刻开奖，解锁未知约会或惊喜好物',
    cost: 360,
    icon: 'gift',
    tag: '惊喜盲盒',
    tone: 'obsidian',
    isMystery: true,
  },
  {
    id: 'big-meal',
    codePrefix: 'NO.07',
    name: '心动大餐指定权',
    enName: 'CHEF TABLE INVITE',
    subtitle: '日料、火锅、烤肉或西餐，今晚的菜单全听你的',
    cost: 540,
    icon: 'utensils',
    tag: '终极犒劳',
    tone: 'gold',
  },
]

export const MYSTERY_REWARDS = [
  '私人影院之夜 · 影片与零食全由你钦点',
  '双倍快乐礼遇 · 任意奶茶两杯（今日一杯，明日一杯）',
  '一束当季鲜花或心仪已久的小摆件',
  '专属跟拍摄影师 · 外出约会精修九宫格',
  'Gelato 或精品手工冰淇淋即刻安排',
  '全日「绝对听话」特权卡一张',
]

export const DAILY_FORTUNES = [
  '今日宜早早落笔，忌深夜刷屏。把最难的作业先完成一半，夜晚便只剩轻松。',
  '邪恶驱寒提示：再多摸鱼五分钟，橱窗里的小蛋糕就要被别人端走啦。',
  '自律并不是束缚，而是为了理直气壮地早睡，以及心安理得地喝下一杯好奶茶。',
  `认真翻开书页的那一刻，邪恶值便开始消散。今晚请务必在${BEDTIME_CUTOFF}钻进被窝。`,
  '慢慢来，但别停下。每完成一小步，离下一次甜蜜犒劳就更近一寸。',
  '今天的风很温柔，作业也没那么可怕。专注二十五分钟，剩下的交给好心情。',
]

export const EVIL_POKE_LINES = [
  '别戳啦，我才没有在摸鱼，只是在短暂地放空灵魂。',
  '手机它自己黏在手上的，真不是邪恶驱寒在作祟……好吧，这就去写作业。',
  '再戳一下，邪恶值可就要趁机偷偷上涨咯。',
  '哼，想要我立刻变乖？先让我看看离下一杯奶茶还差多少分。',
  '警告：检测到摸鱼倾向，建议立刻前往「静心专注」封印二十分钟。',
]

export const ANGEL_POKE_LINES = [
  '今天的驱寒格外乖巧，值得被认真夸奖一整天。',
  '邪恶能量已被妥善封印，今晚绝对能优雅早睡。',
  '离下一张法式小蛋糕礼券又近了一步，继续保持这份节奏吧。',
  '不熬夜、不拖延的感觉真好，整个人都在轻轻发光呢。',
  '攒够积分就去把奶茶券领走吧，男朋友已经随时待命了。',
]

export function getLevelInfo(totalEarned) {
  let current = LEVELS[0]
  let next = LEVELS[1] || null
  for (let i = 0; i < LEVELS.length; i++) {
    if (totalEarned >= LEVELS[i].minPoints) {
      current = LEVELS[i]
      next = LEVELS[i + 1] || null
    }
  }
  const progress = next
    ? Math.min(100, Math.round(((totalEarned - current.minPoints) / (next.minPoints - current.minPoints)) * 100))
    : 100
  return { current, next, progress }
}

export function currentShopPrices(items) {
  return items.map((item) => {
    const preset = DEFAULT_SHOP_ITEMS.find(({ id }) => id === item.id)
    return preset && item.cost !== preset.cost ? { ...item, cost: preset.cost } : item
  })
}
