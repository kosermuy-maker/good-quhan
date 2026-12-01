import React, { useCallback, useState, useRef, useEffect } from 'react'
import { CupSoda, CakeSlice, Feather, Package, Gift, Utensils, Sparkles, RotateCw } from 'lucide-react'

const ITEM_ICONS = {
  cup: CupSoda,
  cake: CakeSlice,
  feather: Feather,
  package: Package,
  gift: Gift,
  utensils: Utensils,
  badge: Sparkles,
}

const CARD_THEMES = {
  cream: {
    front: 'linear-gradient(135deg, #FFFDF9 0%, #F4E9DA 52%, #E5D2B8 100%)',
    back: 'linear-gradient(135deg, #25201B 0%, #171411 100%)',
    edge: '#C69C6D',
    border: '#DFCEB8',
    text: '#1C1917',
    sub: '#6E6459',
    accent: '#9A7449',
    foil: 'rgba(232, 198, 145, 0.52)',
  },
  rose: {
    front: 'linear-gradient(135deg, #FFF9FA 0%, #F5DDE3 50%, #E7C2CC 100%)',
    back: 'linear-gradient(135deg, #2B1E23 0%, #191114 100%)',
    edge: '#C9828D',
    border: '#E0BCC4',
    text: '#281A1E',
    sub: '#735961',
    accent: '#A35E6D',
    foil: 'rgba(235, 172, 188, 0.55)',
  },
  stone: {
    front: 'linear-gradient(135deg, #FFFFFF 0%, #EAEAE6 50%, #D6D6D0 100%)',
    back: 'linear-gradient(135deg, #232325 0%, #141416 100%)',
    edge: '#A8A59E',
    border: '#D1D0C8',
    text: '#1C1917',
    sub: '#61605A',
    accent: '#57534E',
    foil: 'rgba(255, 255, 255, 0.65)',
  },
  amber: {
    front: 'linear-gradient(135deg, #FDF8F0 0%, #F1DBB8 52%, #E1BE8B 100%)',
    back: 'linear-gradient(135deg, #2B2114 0%, #18120B 100%)',
    edge: '#C69C6D',
    border: '#D8B685',
    text: '#291E12',
    sub: '#755C3F',
    accent: '#96682E',
    foil: 'rgba(240, 198, 130, 0.55)',
  },
  obsidian: {
    front: 'linear-gradient(135deg, #282436 0%, #17151F 52%, #0D0C13 100%)',
    back: 'linear-gradient(135deg, #1E1B29 0%, #0E0D14 100%)',
    edge: '#D6B07B',
    border: '#4A4260',
    text: '#F6F0E6',
    sub: '#A8A0B8',
    accent: '#D6B07B',
    foil: 'rgba(214, 176, 123, 0.45)',
  },
  gold: {
    front: 'linear-gradient(135deg, #32281D 0%, #1F1912 52%, #120E0A 100%)',
    back: 'linear-gradient(135deg, #272017 0%, #120E0A 100%)',
    edge: '#E3BD82',
    border: '#6E573A',
    text: '#F8F1E5',
    sub: '#C2B29C',
    accent: '#E3BD82',
    foil: 'rgba(235, 196, 132, 0.48)',
  },
}

export default function RotatableCard3D({ coupon, autoSpin = true }) {
  const cardRef = useRef(null)
  const rotation = useRef({ x: 6, y: -14 })
  const dragRef = useRef(null)
  const [spinning, setSpinning] = useState(
    () => autoSpin && !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )

  const theme = CARD_THEMES[coupon.tone] || CARD_THEMES.cream
  const Icon = ITEM_ICONS[coupon.icon] || Gift

  const rotateCard = useCallback((x, y) => {
    const card = cardRef.current
    if (!card) return
    rotation.current = { x, y }
    card.style.transform = `rotateX(${x}deg) rotateY(${y}deg)`
    card.style.setProperty('--foil-x', `${((y % 360 + 360) % 360) / 3.6}%`)
  }, [])

  useEffect(() => {
    if (!spinning) return
    let frame
    let previous = performance.now()
    const animate = (now) => {
      const delta = Math.min(50, now - previous) / 1000
      previous = now
      rotateCard(Math.sin(now * 0.0009) * 8, (rotation.current.y + delta * 22) % 360)
      frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frame)
  }, [rotateCard, spinning])

  const onPointerDown = (event) => {
    if (event.button !== 0 || dragRef.current) return
    event.currentTarget.setPointerCapture(event.pointerId)
    setSpinning(false)
    dragRef.current = {
      id: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      baseX: rotation.current.x,
      baseY: rotation.current.y,
    }
  }

  const onPointerMove = (event) => {
    const drag = dragRef.current
    if (drag?.id !== event.pointerId) return
    const x = Math.max(-35, Math.min(35, drag.baseX - (event.clientY - drag.startY) * 0.35))
    rotateCard(x, drag.baseY + (event.clientX - drag.startX) * 0.65)
  }

  const onPointerUp = (event) => {
    if (dragRef.current?.id === event.pointerId) dragRef.current = null
  }

  return (
    <div className="flex flex-col items-center select-none">
      <div
        className="relative w-full max-w-[310px] h-[188px] cursor-grab active:cursor-grabbing touch-pan-y"
        style={{ perspective: '1100px' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onLostPointerCapture={onPointerUp}
      >
        <div
          ref={cardRef}
          className="relative h-full w-full"
          style={{ transformStyle: 'preserve-3d', transform: 'rotateX(6deg) rotateY(-14deg)' }}
        >
          {/* 模拟金属卡片厚度夹层 */}
          {[-2, -1, 1, 2].map((z) => (
            <div
              key={z}
              className="pointer-events-none absolute inset-0 rounded-[20px]"
              style={{
                transform: `translateZ(${z * 0.8}px)`,
                border: `1px solid ${theme.edge}`,
                opacity: 0.45,
              }}
            />
          ))}

          {/* 正面 */}
          <div
            className="absolute inset-0 rounded-[20px] p-5 overflow-hidden flex flex-col justify-between"
            style={{
              background: theme.front,
              border: `1.5px solid ${theme.border}`,
              color: theme.text,
              backfaceVisibility: 'hidden',
              transform: 'translateZ(2.5px)',
              boxShadow: '0 22px 42px -18px rgba(20, 16, 24, 0.45)',
            }}
          >
            {/* 细斜纹 + 随旋转流动的全息镭射层 */}
            <div className="pointer-events-none absolute inset-0 holo-grain opacity-75" />
            <div
              className="pointer-events-none absolute inset-0 mix-blend-soft-light"
              style={{
                backgroundImage:
                  'linear-gradient(120deg, rgba(255,255,255,0) 15%, rgba(255,235,205,0.65) 36%, rgba(242,196,216,0.45) 50%, rgba(190,224,248,0.42) 64%, rgba(255,255,255,0) 85%)',
                backgroundSize: '220% 220%',
                backgroundPosition: 'var(--foil-x, 96%) 50%',
              }}
            />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle 150px at var(--foil-x, 96%) 40%, ${theme.foil}, transparent 72%)`,
              }}
            />
            {/* 烫金内双线框 */}
            <div
              className="pointer-events-none absolute inset-[7px] rounded-[14px] border opacity-45"
              style={{ borderColor: theme.edge }}
            />

            {/* 顶栏 */}
            <div className="relative z-10 flex items-center justify-between">
              <span
                className="font-serif-display text-[10px] tracking-[0.22em] uppercase font-semibold"
                style={{ color: theme.accent }}
              >
                {coupon.enName || 'QUHAN EDITION'}
              </span>
              <span
                className="text-[9px] tracking-[0.18em] uppercase px-2 py-0.5 rounded-full border"
                style={{ borderColor: `${theme.edge}80`, color: theme.accent }}
              >
                {coupon.used ? 'REDEEMED' : 'OWNED'}
              </span>
            </div>

            {/* 中部主标题 */}
            <div className="relative z-10 flex items-center gap-3.5 my-1">
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border"
                style={{
                  borderColor: `${theme.edge}66`,
                  background: 'rgba(255,255,255,0.22)',
                  color: theme.accent,
                }}
              >
                <Icon className="w-5 h-5 stroke-[1.5]" />
              </div>
              <div className="min-w-0">
                <h4 className="font-serif-cn text-[17px] font-semibold tracking-wide truncate">
                  {coupon.name}
                </h4>
                <p className="text-[11px] mt-0.5 line-clamp-2 leading-snug" style={{ color: theme.sub }}>
                  {coupon.subtitle}
                </p>
              </div>
            </div>

            {/* 底栏防伪号 */}
            <div className="relative z-10 flex items-center justify-between pt-2 border-t border-dashed border-current/15">
              <span className="font-mono text-[10px] tracking-[0.16em]" style={{ color: theme.sub }}>
                {coupon.code}
              </span>
              <span className="font-serif-display text-[11px] tracking-widest" style={{ color: theme.accent }}>
                QUHAN ATELIER
              </span>
            </div>
          </div>

          {/* 背面（旋转 180° 可见） */}
          <div
            className="absolute inset-0 rounded-[20px] p-5 overflow-hidden flex flex-col justify-between text-[#F5EFE6]"
            style={{
              background: theme.back,
              border: `1.5px solid ${theme.edge}`,
              backfaceVisibility: 'hidden',
              transform: 'rotateY(180deg) translateZ(2.5px)',
              boxShadow: '0 22px 42px -18px rgba(14, 12, 20, 0.55)',
            }}
          >
            <div className="pointer-events-none absolute inset-0 holo-grain opacity-60" />
            <div
              className="pointer-events-none absolute inset-[7px] rounded-[14px] border opacity-35"
              style={{ borderColor: theme.edge }}
            />

            <div className="relative z-10 flex items-center justify-between text-[9px] tracking-[0.24em] uppercase text-[#C69C6D]">
              <span>CERTIFICATE OF PRIVILEGE</span>
              <span>NO.{coupon.code}</span>
            </div>

            <div className="relative z-10 text-center px-2">
              <p className="font-serif-cn text-xs leading-relaxed text-[#E7DFD3]">
                {coupon.redeemable === false || coupon.itemId === 'lucky-pts'
                  ? '积分已随抽卡入账，这张闪卡可留作纪念。'
                  : '凭此卡可随时召唤男朋友安排兑现。'}
              </p>
            </div>

            <div className="relative z-10 flex items-center justify-between text-[10px] text-[#9E95A8] pt-2 border-t border-white/10">
              <span>签发日期 · {coupon.obtainedAt}</span>
              <span className="font-serif-display tracking-widest text-[#D6B07B]">VERIFIED</span>
            </div>
          </div>
        </div>
      </div>

      {/* 底部旋转提示与一键翻转/自转控制 */}
      <div className="mt-3.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-[#78716C]">
        <span>按住卡片可 360° 自由旋转</span>
        <span className="text-[#D6CFC7]">·</span>
        <button
          type="button"
          onClick={() => setSpinning((v) => !v)}
          className="inline-flex items-center gap-1 text-[#9C7A54] hover:text-[#1C1917] transition cursor-pointer"
        >
          <RotateCw className="w-3 h-3 stroke-[1.8]" />
          {spinning ? '暂停自转' : '开启自转'}
        </button>
        <button
          type="button"
          onClick={() => {
            setSpinning(false)
            rotateCard(4, (rotation.current.y + 180) % 360)
          }}
          className="text-[#9C7A54] hover:text-[#1C1917] transition cursor-pointer"
        >
          翻转背面
        </button>
      </div>
    </div>
  )
}
