import React, { useEffect, useRef, useState } from 'react'
import { CupSoda, CakeSlice, Feather, Package, Gift, Utensils, Lock, ArrowRight, Sparkles, X } from 'lucide-react'
import HoloCard from './HoloCard'
import RotatableCard3D from './RotatableCard3D'
import Modal from './Modal'
import RewardTarget from './RewardTarget'
import { GACHA_COST } from '../data/presets'
import { GACHA_GAME_FUND_PERCENT, GACHA_MILK_TEA_PERCENT, GACHA_RARITY_PERCENT } from '../utils/journal'

const ITEM_ICONS = {
  cup: CupSoda,
  cake: CakeSlice,
  feather: Feather,
  package: Package,
  gift: Gift,
  utensils: Utensils,
  badge: Sparkles,
}

export default function ShopTab({ drawOnly, frozen, points, shopItems, onRedeem, onGachaDraw, onGachaReveal }) {
  const [confirmItem, setConfirmItem] = useState(null)
  const [redeeming, setRedeeming] = useState(false)
  const [gachaStage, setGachaStage] = useState('idle')
  const [gachaResult, setGachaResult] = useState(null)
  const drawTimer = useRef(null)
  const drawing = useRef(false)
  const milkTea = shopItems.find((item) => item.id === 'milk-tea')

  useEffect(() => () => clearTimeout(drawTimer.current), [])

  const handleConfirm = async () => {
    if (frozen || !confirmItem || redeeming) return
    setRedeeming(true)
    await onRedeem(confirmItem.id)
    setConfirmItem(null)
    setRedeeming(false)
  }

  const handleStartGacha = async () => {
    if (frozen || points < GACHA_COST || drawing.current) return
    drawing.current = true
    setGachaStage('drawing')
    const result = await onGachaDraw()
    if (!result) {
      drawing.current = false
      setGachaStage('idle')
      return
    }

    const reveal = () => {
      drawing.current = false
      setGachaResult(result)
      setGachaStage('reveal')
      onGachaReveal(result)
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) reveal()
    else drawTimer.current = setTimeout(reveal, 820)
  }

  return (
    <div className="space-y-5 pb-6">
      {!drawOnly && milkTea && (
        <RewardTarget
          frozen={frozen} points={points}
          item={milkTea}
          onAction={() => setConfirmItem(milkTea)}
          actionLabel={frozen ? '积分已冻结' : points >= milkTea.cost ? '兑换奶茶券' : '攒分中'}
          disabled={frozen || points < milkTea.cost}
        />
      )}

      {/* 黑金高定积分抽卡祈愿机 */}
      {drawOnly && <HoloCard tone="obsidian" className="p-5">
        <div className="flex items-start justify-between">
          <div>
            <p className="text-[10px] tracking-[0.24em] uppercase text-[#D6B07B]">STARLIGHT GACHA · 积分抽卡</p>
            <h3 className="font-serif-cn text-lg font-semibold text-[#F6F0E6] mt-1">星芒闪卡祈愿池</h3>
          </div>
          <div className="text-right">
            <span className="font-serif-display text-2xl font-medium text-[#F6F0E6] tabular-nums">{points}</span>
            <span className="block text-[9px] tracking-[0.18em] uppercase text-[#A8A0B8]">可用积分</span>
          </div>
        </div>

        <p className="text-xs text-[#BEB6CC] mt-2 leading-relaxed">
          每抽 {GACHA_COST} 分，随机获得一张闪卡。抽中单杯或双杯奶茶卡的概率合计 {GACHA_MILK_TEA_PERCENT}%。游戏基金券 {GACHA_GAME_FUND_PERCENT}%，刀刀、逆水寒二选一。
        </p>

        <div className="mt-4 flex items-center gap-2.5">
          <button
            type="button"
            disabled={frozen || points < GACHA_COST}
            onClick={handleStartGacha}
            className={`flex-1 py-3 px-4 rounded-xl text-xs font-semibold tracking-wide transition flex items-center justify-center gap-1.5 cursor-pointer ${
              !frozen && points >= GACHA_COST
                ? 'bg-gradient-to-r from-[#D6B07B] via-[#E8C996] to-[#C69C6D] text-[#14121A] shadow-md active:scale-[0.98]'
                : 'bg-white/10 text-[#7A738A] cursor-not-allowed'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            {frozen ? '积分已冻结' : points >= GACHA_COST ? `消耗 ${GACHA_COST} 积分 · 抽取立体闪卡` : `还差 ${GACHA_COST - points} 积分即可抽卡`}
          </button>
        </div>

        <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-[10px] text-[#9A92A8]">
          <span>{Object.entries(GACHA_RARITY_PERCENT).map(([rarity, percent]) => `${rarity} ${percent}%`).join(' · ')}</span>

        </div>
      </HoloCard>}

      {/* 直接兑换：3D 立体闪卡阁 */}
      <div hidden={drawOnly} className="space-y-3.5">
        <div className="flex items-end justify-between px-1">
          <div>
            <p className="text-[9px] tracking-[0.18em] uppercase text-[#A8A29E]">DIRECT EXCHANGE</p>
            <h3 className="font-serif-cn text-base font-semibold text-[#1C1917] mt-0.5">直兑甜品与特权闪卡</h3>
          </div>

        </div>

        {shopItems.filter((item) => item.id !== milkTea?.id).map((item) => {
          const canAfford = points >= item.cost
          const pct = Math.min(100, Math.round((points / item.cost) * 100))
          const Icon = ITEM_ICONS[item.icon] || Gift
          const isDark = item.tone === 'obsidian' || item.tone === 'gold'

          return (
            <HoloCard key={item.id} tone={item.tone || 'cream'} className="p-4.5">
              {(theme) => (
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`font-serif-display text-xs tracking-[0.16em] font-semibold ${theme.accent}`}>
                        {item.codePrefix || '礼券'}
                      </span>
                      <span className={`h-2.5 w-[1px] ${isDark ? 'bg-white/20' : 'bg-black/15'}`} />
                      <span className={`text-[9px] tracking-[0.14em] uppercase truncate ${theme.subtext}`}>
                        {item.enName || 'EXCLUSIVE PASS'}
                      </span>
                    </div>
                    {item.tag && (
                      <span
                        className={`text-[9px] tracking-widest px-2 py-0.5 rounded-full border shrink-0 ${
                          isDark
                            ? 'border-[#D6B07B]/40 text-[#D6B07B] bg-white/[0.04]'
                            : 'border-[#C69C6D]/40 text-[#8F6A3F] bg-white/55'
                        }`}
                      >
                        {item.tag}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 border ${
                        isDark
                          ? 'bg-white/[0.06] border-[#D6B07B]/35 text-[#E3BD82]'
                          : 'bg-white/75 border-white text-[#9A7449]'
                      }`}
                    >
                      <Icon className="w-5 h-5 stroke-[1.4]" />
                    </div>

                    <div className="flex-1 min-w-0">
                      <h4 className="font-serif-cn text-[15px] font-semibold tracking-wide truncate">{item.name}</h4>
                      <p className={`text-[11px] mt-0.5 leading-relaxed line-clamp-2 ${theme.subtext}`}>
                        {item.subtitle}
                      </p>
                    </div>
                  </div>

                  <div
                    className={`mt-3.5 pt-3 border-t border-dashed flex items-center justify-between gap-3 ${
                      isDark ? 'border-white/15' : 'border-black/10'
                    }`}
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-baseline gap-1.5 mb-1">
                        <span className={`font-serif-display text-base font-semibold leading-none tabular-nums ${theme.accent}`}>
                          {item.cost}
                        </span>
                        <span className={`text-[9px] tracking-[0.14em] uppercase ${theme.subtext}`}>PTS</span>
                        {!canAfford && (
                          <span className={`text-[10px] ml-1 ${theme.subtext}`}>· 差 {item.cost - points}</span>
                        )}
                      </div>
                      <div className={`h-1 w-full rounded-full overflow-hidden ${isDark ? 'bg-white/10' : 'bg-black/8'}`}>
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: isDark ? '#D6B07B' : '#9A7449',
                          }}
                        />
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={frozen || !canAfford}
                      onClick={() => setConfirmItem(item)}
                      className={`shrink-0 px-3.5 py-2 rounded-xl text-xs font-medium transition cursor-pointer flex items-center gap-1 ${
                        !frozen && canAfford
                          ? isDark
                            ? 'bg-[#D6B07B] text-[#14121A] hover:bg-[#e2be8b] active:scale-95'
                            : 'bg-[#1C1917] text-[#FAF8F5] hover:bg-[#292524] active:scale-95'
                          : isDark
                          ? 'bg-white/8 text-[#7B748B] cursor-not-allowed'
                          : 'bg-white/60 text-[#A8A29E] cursor-not-allowed'
                      }`}
                    >
                      {frozen ? '积分已冻结' : canAfford ? (
                        <>
                          解锁兑换
                          <ArrowRight className="w-3 h-3" />
                        </>
                      ) : (
                        <>
                          <Lock className="w-3 h-3 stroke-[1.6]" />
                          锁定中
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}
            </HoloCard>
          )
        })}
      </div>

      {/* 直兑确认弹窗 */}
      {confirmItem && (
        <Modal label="确认兑换礼券" onClose={() => setConfirmItem(null)} dismissible={!redeeming} className="max-w-xs bg-white p-6 text-center">
            <h4 className="font-serif-cn text-lg font-semibold text-[#1C1917] mt-1.5">{confirmItem.name}</h4>
            <p className="text-xs text-[#78716C] mt-2 leading-relaxed">
              消耗 <span className="font-semibold text-[#1C1917]">{confirmItem.cost} 积分</span>，礼券将收入珍藏卡册。
            </p>
            {frozen && <p role="status" className="mt-2 text-xs text-[#3d6578]">积分已冻结，无法兑换。</p>}
            {points < confirmItem.cost && <p role="status" className="mt-2 text-xs text-[#9F4655]">余额已更新，还差 {confirmItem.cost - points} 分。</p>}
            <div className="flex gap-2.5 mt-5">
              <button
                type="button"
                onClick={() => setConfirmItem(null)}
                disabled={redeeming}
                className="flex-1 py-2.5 rounded-xl bg-[#F5F1EB] text-[#78716C] text-xs font-medium cursor-pointer"
              >
                再想想
              </button>
              <button
                type="button"
                onClick={handleConfirm}
                disabled={frozen || redeeming || points < confirmItem.cost}
                className="flex-1 py-2.5 rounded-xl bg-[#1C1917] text-[#FAF8F5] text-xs font-medium cursor-pointer"
              >
                立即解锁
              </button>
            </div>
        </Modal>
      )}

      {/* 全屏高定 3D 抽卡揭晓舞台 */}
      {gachaStage !== 'idle' && (
        <Modal
          label={gachaStage === 'drawing' ? '正在揭晓闪卡' : '抽卡结果'}
          onClose={() => setGachaStage('idle')}
          dismissible={gachaStage !== 'drawing'}
          className="draw-dialog max-w-sm border-0 bg-transparent"
        >
          {gachaStage === 'drawing' ? (
            <div className="draw-stage py-12 text-center" role="status">
              <div className="draw-sealed-card mx-auto flex h-52 w-36 items-center justify-center rounded-2xl">
                <Sparkles className="size-9 text-[#F5D398]" aria-hidden="true" />
              </div>
              <p className="font-serif-cn text-sm text-[#E7DFD3] mt-6 tracking-wider">正在揭晓闪卡…</p>
            </div>
          ) : (
            gachaResult && (
              <div className="draw-reveal relative bg-[#FAF8F5] rounded-[28px] p-5 sm:p-6 w-full text-center border border-[#DFCEB8]" data-rarity={gachaResult.rarity}>
                <button
                  type="button"
                  onClick={() => setGachaStage('idle')}
                  aria-label="关闭抽卡结果"
                  className="absolute top-4 right-4 p-1.5 rounded-full text-[#A8A29E] hover:text-[#1C1917] cursor-pointer"
                >
                  <X className="w-4 h-4 stroke-[1.6]" />
                </button>

                <span
                  className={`inline-block text-[10px] tracking-[0.26em] uppercase px-3 py-1 rounded-full font-semibold mb-3 ${
                    gachaResult.rarity === 'SSR'
                      ? 'bg-[#18161F] text-[#E3BD82] border border-[#E3BD82]/60'
                      : gachaResult.rarity === 'SR'
                      ? 'bg-[#F5DDE3] text-[#A35E6D]'
                      : 'bg-[#EFECE6] text-[#78716C]'
                  }`}
                >
                  {gachaResult.rarity} · {gachaResult.rarityLabel}
                </span>

                <div className="my-2">
                  <RotatableCard3D coupon={gachaResult.coupon} autoSpin />
                </div>

                {gachaResult.bonusPoints > 0 && (
                  <p className="text-xs font-medium text-[#9C7A54] mt-3">
                    额外触发欧气彩蛋：已返还 +{gachaResult.bonusPoints} 积分！
                  </p>
                )}

                <div className="flex gap-2.5 mt-5">
                  <button
                    type="button"
                    onClick={() => setGachaStage('idle')}
                    className="flex-1 py-2.5 rounded-xl bg-[#F2EEE8] text-[#57534E] text-xs font-medium cursor-pointer"
                  >
                    收下闪卡
                  </button>
                  {!frozen && points >= GACHA_COST && (
                    <button
                      type="button"
                      onClick={handleStartGacha}
                      className="flex-1 py-2.5 rounded-xl bg-[#1C1917] text-[#FAF8F5] text-xs font-medium cursor-pointer"
                    >
                      再抽一次 ({GACHA_COST})
                    </button>
                  )}
                </div>
              </div>
            )
          )}
        </Modal>
      )}
    </div>
  )
}
