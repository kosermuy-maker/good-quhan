import React from 'react'

export default function QuhanMascot({ mode = 'evil', isPoking = false, onPoke, size = 132 }) {
  const isEvil = mode === 'evil'
  const isAngel = mode === 'angel'
  const isFocus = mode === 'focus'

  return (
    <button
      type="button"
      onClick={onPoke}
      aria-label="轻触小驱寒"
      className="relative group focus:outline-none select-none cursor-pointer"
      style={{ width: size, height: size }}
    >
      <svg
        viewBox="0 0 180 180"
        className={`relative z-10 w-full h-full transition-transform duration-300 ${
          isPoking ? 'animate-soft-pop' : 'animate-float-gentle'
        }`}
      >
        <defs>
          <radialGradient id="editorialAngel" cx="42%" cy="32%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#F5ECE4" />
          </radialGradient>
          <radialGradient id="editorialEvil" cx="42%" cy="32%" r="70%">
            <stop offset="0%" stopColor="#2D2838" />
            <stop offset="100%" stopColor="#1B1823" />
          </radialGradient>
          <radialGradient id="editorialFocus" cx="42%" cy="32%" r="70%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#EFECE6" />
          </radialGradient>
        </defs>

        {/* 外圈精致装饰细轨 */}
        <circle
          cx="90"
          cy="94"
          r="76"
          fill="none"
          stroke={isEvil ? '#C69C6D' : '#D6C7B8'}
          strokeWidth="0.9"
          strokeDasharray={isFocus ? '3 6' : 'none'}
          opacity={isEvil ? '0.42' : '0.65'}
        />

        {/* 四角星芒装饰 */}
        <path
          d="M 28 52 Q 32 52 32 48 Q 32 52 36 52 Q 32 52 32 56 Q 32 52 28 52 Z"
          fill={isEvil ? '#D4AF37' : '#C69C6D'}
          opacity="0.85"
        />
        <path
          d="M 144 46 Q 147 46 147 43 Q 147 46 150 46 Q 147 46 147 49 Q 147 46 144 46 Z"
          fill={isEvil ? '#E8B4BC' : '#C9828D'}
          opacity="0.8"
        />

        {/* 邪恶形态：香槟金纤细小恶魔双角与弯尾 */}
        {isEvil && (
          <g>
            <path
              d="M 55 58 C 44 38, 52 26, 62 32 C 60 40, 64 48, 70 52 Z"
              fill="#2D2838"
              stroke="#C69C6D"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M 125 58 C 136 38, 128 26, 118 32 C 120 40, 116 48, 110 52 Z"
              fill="#2D2838"
              stroke="#C69C6D"
              strokeWidth="1.6"
              strokeLinejoin="round"
            />
            <path
              d="M 136 122 C 156 120, 160 102, 152 92"
              fill="none"
              stroke="#C69C6D"
              strokeWidth="1.6"
              strokeLinecap="round"
            />
            <path d="M 152 88 L 157 95 L 148 94 Z" fill="#C69C6D" />
          </g>
        )}

        {/* 乖巧形态：极简香槟金光环与小羽翼 */}
        {isAngel && (
          <g>
            <ellipse
              cx="90"
              cy="31"
              rx="24"
              ry="6"
              fill="none"
              stroke="#C69C6D"
              strokeWidth="2.2"
            />
            <path
              d="M 42 98 C 22 86, 20 110, 38 115 C 28 118, 30 128, 44 123"
              fill="#FFFFFF"
              stroke="#D6C7B8"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M 138 98 C 158 86, 160 110, 142 115 C 152 118, 150 128, 136 123"
              fill="#FFFFFF"
              stroke="#D6C7B8"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        )}

        {/* 团子主体轮廓 */}
        <path
          d="M 42 102 C 40 65, 60 48, 90 48 C 120 48, 140 65, 138 102 C 136 135, 119 148, 90 148 C 61 148, 44 135, 42 102 Z"
          fill={isEvil ? 'url(#editorialEvil)' : isFocus ? 'url(#editorialFocus)' : 'url(#editorialAngel)'}
          stroke={isEvil ? '#C69C6D' : '#44403C'}
          strokeWidth={isEvil ? '1.6' : '1.5'}
        />

        {/* 细腻腮红 */}
        <ellipse
          cx="60"
          cy="108"
          rx="8"
          ry="4.2"
          fill={isEvil ? '#C9828D' : '#D99B9B'}
          opacity={isEvil ? '0.35' : '0.42'}
        />
        <ellipse
          cx="120"
          cy="108"
          rx="8"
          ry="4.2"
          fill={isEvil ? '#C9828D' : '#D99B9B'}
          opacity={isEvil ? '0.35' : '0.42'}
        />

        {/* 邪恶态表情：优雅傲娇眯眼 + 精致坏笑 */}
        {isEvil && (
          <g>
            <path d="M 60 87 L 75 91" stroke="#E7D7C1" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M 120 87 L 105 91" stroke="#E7D7C1" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="69" cy="98" r="4.2" fill="#F5EFE6" />
            <circle cx="111" cy="98" r="4.2" fill="#F5EFE6" />
            <circle cx="70.5" cy="97" r="1.4" fill="#1B1823" />
            <circle cx="112.5" cy="97" r="1.4" fill="#1B1823" />
            <path d="M 81 113 Q 90 119 99 113" fill="none" stroke="#E7D7C1" strokeWidth="1.8" strokeLinecap="round" />
            {/* 纤细新月印记 */}
            <path d="M 88 62 A 5 5 0 1 0 94 69 A 3.8 3.8 0 1 1 88 62 Z" fill="#C69C6D" opacity="0.85" />
          </g>
        )}

        {/* 乖巧态表情：温柔弯眼 + 轻微笑意 */}
        {isAngel && (
          <g>
            <path d="M 62 98 Q 69 91 76 98" fill="none" stroke="#292524" strokeWidth="2" strokeLinecap="round" />
            <path d="M 104 98 Q 111 91 118 98" fill="none" stroke="#292524" strokeWidth="2" strokeLinecap="round" />
            <path
              d="M 83 111 Q 86.5 115 90 111.5 Q 93.5 115 97 111"
              fill="none"
              stroke="#292524"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </g>
        )}

        {/* 专注态表情：极简金丝圆眼镜 + 沉静阅读 */}
        {isFocus && (
          <g>
            <circle cx="70" cy="97" r="10.5" fill="none" stroke="#C69C6D" strokeWidth="1.8" />
            <circle cx="110" cy="97" r="10.5" fill="none" stroke="#C69C6D" strokeWidth="1.8" />
            <line x1="80.5" y1="97" x2="99.5" y2="97" stroke="#C69C6D" strokeWidth="1.8" />
            <circle cx="70" cy="97" r="3.2" fill="#292524" />
            <circle cx="110" cy="97" r="3.2" fill="#292524" />
            <line x1="85" y1="114" x2="95" y2="114" stroke="#292524" strokeWidth="1.8" strokeLinecap="round" />
            {/* 极简翻开的书页 */}
            <path
              d="M 68 130 Q 79 127 90 132 Q 101 127 112 130 L 112 145 Q 101 142 90 147 Q 79 142 68 145 Z"
              fill="#FAF8F5"
              stroke="#78716C"
              strokeWidth="1.4"
              strokeLinejoin="round"
            />
            <line x1="90" y1="132" x2="90" y2="147" stroke="#78716C" strokeWidth="1.2" />
          </g>
        )}
      </svg>
    </button>
  )
}
