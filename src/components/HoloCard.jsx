import React, { useRef, useState } from 'react'

const TONE_STYLES = {
  cream: {
    bg: 'bg-gradient-to-br from-[#FFFDF9] via-[#F7EFE4] to-[#EDE0CE]',
    border: 'border-[#DFCEB8]',
    text: 'text-[#1C1917]',
    subtext: 'text-[#6B6257]',
    accent: 'text-[#9A7449]',
    foil: 'rgba(214, 178, 128, 0.38)',
    rainbow:
      'linear-gradient(125deg, rgba(255,255,255,0) 15%, rgba(255,236,204,0.5) 35%, rgba(244,209,218,0.38) 50%, rgba(214,234,248,0.35) 65%, rgba(255,255,255,0) 85%)',
    shadow: '0 18px 36px -18px rgba(154, 116, 73, 0.38)',
  },
  rose: {
    bg: 'bg-gradient-to-br from-[#FFF9F9] via-[#F6E4E7] to-[#EBD0D6]',
    border: 'border-[#E0BCC4]',
    text: 'text-[#281A1E]',
    subtext: 'text-[#735961]',
    accent: 'text-[#A35E6D]',
    foil: 'rgba(217, 152, 166, 0.42)',
    rainbow:
      'linear-gradient(125deg, rgba(255,255,255,0) 15%, rgba(255,222,230,0.55) 35%, rgba(245,216,184,0.4) 52%, rgba(226,214,248,0.38) 68%, rgba(255,255,255,0) 85%)',
    shadow: '0 18px 36px -18px rgba(163, 94, 109, 0.36)',
  },
  stone: {
    bg: 'bg-gradient-to-br from-[#FDFDFC] via-[#ECECE9] to-[#DCDCD6]',
    border: 'border-[#D1D0C8]',
    text: 'text-[#1C1917]',
    subtext: 'text-[#61605A]',
    accent: 'text-[#57534E]',
    foil: 'rgba(255, 255, 255, 0.55)',
    rainbow:
      'linear-gradient(125deg, rgba(255,255,255,0) 15%, rgba(255,255,255,0.65) 38%, rgba(210,226,240,0.4) 55%, rgba(238,225,210,0.38) 70%, rgba(255,255,255,0) 88%)',
    shadow: '0 18px 36px -18px rgba(87, 83, 78, 0.3)',
  },
  amber: {
    bg: 'bg-gradient-to-br from-[#FDF8F0] via-[#F2E0C4] to-[#E5C99E]',
    border: 'border-[#D8B685]',
    text: 'text-[#291E12]',
    subtext: 'text-[#755C3F]',
    accent: 'text-[#96682E]',
    foil: 'rgba(232, 186, 118, 0.45)',
    rainbow:
      'linear-gradient(125deg, rgba(255,255,255,0) 15%, rgba(255,232,186,0.58) 38%, rgba(246,204,196,0.36) 54%, rgba(255,248,225,0.48) 70%, rgba(255,255,255,0) 88%)',
    shadow: '0 18px 36px -18px rgba(150, 104, 46, 0.38)',
  },
  obsidian: {
    bg: 'bg-gradient-to-br from-[#23202D] via-[#17151E] to-[#0E0D14]',
    border: 'border-[#403952]',
    text: 'text-[#F6F0E6]',
    subtext: 'text-[#A8A0B8]',
    accent: 'text-[#D6B07B]',
    foil: 'rgba(214, 176, 123, 0.34)',
    rainbow:
      'linear-gradient(125deg, rgba(255,255,255,0) 12%, rgba(214,176,123,0.35) 32%, rgba(196,158,235,0.32) 48%, rgba(140,210,235,0.28) 64%, rgba(255,255,255,0) 84%)',
    shadow: '0 22px 44px -16px rgba(14, 13, 20, 0.72)',
  },
  gold: {
    bg: 'bg-gradient-to-br from-[#2A231B] via-[#1E1913] to-[#13100C]',
    border: 'border-[#614D34]',
    text: 'text-[#F8F1E5]',
    subtext: 'text-[#C2B29C]',
    accent: 'text-[#E3BD82]',
    foil: 'rgba(227, 189, 130, 0.38)',
    rainbow:
      'linear-gradient(125deg, rgba(255,255,255,0) 15%, rgba(243,210,148,0.42) 38%, rgba(255,242,214,0.35) 52%, rgba(214,158,136,0.28) 68%, rgba(255,255,255,0) 86%)',
    shadow: '0 22px 44px -16px rgba(28, 21, 12, 0.72)',
  },
}

export default function HoloCard({ tone = 'cream', className = '', children }) {
  const cardRef = useRef(null)
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50, active: false })

  const theme = TONE_STYLES[tone] || TONE_STYLES.cream

  const updatePointer = (clientX, clientY) => {
    const el = cardRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const x = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
    const y = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height))
    const ry = (x - 0.5) * 16 // -8deg ~ +8deg
    const rx = (0.5 - y) * 14 // -7deg ~ +7deg
    setTilt({ rx, ry, gx: x * 100, gy: y * 100, active: true })
  }

  const resetTilt = () => {
    setTilt({ rx: 0, ry: 0, gx: 50, gy: 50, active: false })
  }

  return (
    <div
      className="relative"
      style={{ perspective: '1000px' }}
      onMouseMove={(e) => updatePointer(e.clientX, e.clientY)}
      onMouseLeave={resetTilt}
      onTouchMove={(e) => {
        if (e.touches?.[0]) {
          updatePointer(e.touches[0].clientX, e.touches[0].clientY)
        }
      }}
      onTouchEnd={resetTilt}
    >
      <div
        ref={cardRef}
        className={`relative overflow-hidden rounded-[22px] border ${theme.bg} ${theme.border} ${theme.text} transition-transform duration-200 ease-out will-change-transform ${className}`}
        style={{
          transform: `rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg) scale(${tilt.active ? 1.018 : 1})`,
          transformStyle: 'preserve-3d',
          boxShadow: theme.shadow,
        }}
      >
        {/* 细微金属斜纹底纹 */}
        <div className="pointer-events-none absolute inset-0 holo-grain opacity-80" />

        {/* 待机时的优雅缓慢扫光 */}
        <div
          className={`pointer-events-none absolute inset-0 holo-sheen-idle transition-opacity duration-300 ${
            tilt.active ? 'opacity-20' : 'opacity-85'
          }`}
        />

        {/* 随角度移动的 3D 全息镭射层 */}
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-300 mix-blend-soft-light"
          style={{
            opacity: tilt.active ? 0.95 : 0,
            backgroundImage: theme.rainbow,
            backgroundSize: '200% 200%',
            backgroundPosition: `${tilt.gx}% ${tilt.gy}%`,
          }}
        />

        {/* 随光标跟随的金属镜面高光点 */}
        <div
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            opacity: tilt.active ? 1 : 0,
            background: `radial-gradient(circle 160px at ${tilt.gx}% ${tilt.gy}%, ${theme.foil}, transparent 72%)`,
          }}
        />

        {/* 卡片内高定细双线框 */}
        <div
          className="pointer-events-none absolute inset-[6px] rounded-[17px] border opacity-35"
          style={{
            borderColor: tone === 'obsidian' || tone === 'gold' ? '#D6B07B' : '#9A7449',
          }}
        />

        {/* 内容浮起层 */}
        <div className="relative z-10" style={{ transform: 'translateZ(18px)' }}>
          {typeof children === 'function' ? children(theme) : children}
        </div>
      </div>
    </div>
  )
}
