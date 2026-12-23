import React, { useState } from 'react'
import { Check, Copy, X, CupSoda, CakeSlice, Feather, Package, Gift, Utensils, Sparkles } from 'lucide-react'
import RotatableCard3D from './RotatableCard3D'
import Modal from './Modal'
import { GAME_FUND_GAMES, GAME_FUND_ITEM_ID } from '../data/presets'
import { ownVoucher } from '../utils/frost'

const ITEM_ICONS = {
  cup: CupSoda,
  cake: CakeSlice,
  feather: Feather,
  package: Package,
  gift: Gift,
  utensils: Utensils,
  badge: Sparkles,
}

export default function WalletTab({ coupons, history, onUseCoupon, initialCouponUid }) {
  const [subTab, setSubTab] = useState('unused')
  const [selectedUid, setSelectedUid] = useState(initialCouponUid ?? coupons[0]?.uid ?? null)
  const [activeVoucher, setActiveVoucher] = useState(null)
  const [copyStatus, setCopyStatus] = useState('idle')
  const [confirmCoupon, setConfirmCoupon] = useState(null)
  const [game, setGame] = useState('')
  const [usingCoupon, setUsingCoupon] = useState(false)

  const unusedCoupons = coupons.filter(ownVoucher)
  const usedCoupons = coupons.filter((coupon) => coupon.used)
  const collectibles = coupons.filter((coupon) => !coupon.used && !ownVoucher(coupon))
  const archive = subTab === 'used' ? usedCoupons : collectibles
  const featuredCoupon = unusedCoupons.find((coupon) => coupon.uid === selectedUid) ?? unusedCoupons[0]
  const choosingGame = confirmCoupon?.itemId === GAME_FUND_ITEM_ID
  const redeemedGame = activeVoucher?.game && GAME_FUND_GAMES[activeVoucher.game]
  const voucherText = activeVoucher?.used
    ? [
        '【QUHAN · 闪卡核销凭证】',
        `礼券名称：${activeVoucher.name}`,
        `礼遇说明：${activeVoucher.subtitle}`,
        ...(redeemedGame ? [`兑现游戏：${redeemedGame}`] : []),
        `礼券编号：${activeVoucher.code}`,
        `核销时间：${activeVoucher.usedAt}`,
      ].join('\n')
    : ''

  const showVoucher = (coupon) => {
    setActiveVoucher(coupon)
    setCopyStatus('idle')
  }

  const handleUse = async () => {
    if (!confirmCoupon || usingCoupon || (choosingGame && !game)) return
    setUsingCoupon(true)
    const updated = await onUseCoupon(confirmCoupon.uid, choosingGame ? game : undefined)
    setUsingCoupon(false)
    setConfirmCoupon(null)
    if (updated) showVoucher(updated)
  }

  const handleCopyVoucher = async () => {
    try {
      await navigator.clipboard.writeText(voucherText)
      setCopyStatus('copied')
    } catch {
      setCopyStatus('manual')
    }
  }

  return (
    <div className="space-y-5 pb-6">
      {/* 分段切换 */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[#F2EEE8]/90 border border-[#E7E2DA]">
        {[
          { id: 'unused', label: `持有 (${unusedCoupons.length})` },
          { id: 'used', label: `已用 (${usedCoupons.length})` },
          { id: 'collectibles', label: `收藏 (${collectibles.length})` },
          { id: 'history', label: '积分明细' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            aria-pressed={subTab === tab.id}
            onClick={() => setSubTab(tab.id)}
            className={`py-2 rounded-xl text-xs font-medium transition cursor-pointer ${
              subTab === tab.id ? 'bg-white text-[#1C1917] shadow-xs' : 'text-[#78716C] hover:text-[#1C1917]'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 360° 立体闪卡收藏展台 */}
      {subTab === 'unused' && (
        <div className="space-y-4">
          {!featuredCoupon ? (
            <div className="rounded-[24px] bg-white border border-[#EAE4DC] p-10 text-center">
              <p className="text-[10px] tracking-[0.2em] uppercase text-[#C69C6D]">CARD VAULT</p>
              <p className="font-serif-cn text-base font-medium text-[#1C1917] mt-1.5">卡册暂时空置</p>
              <p className="text-xs text-[#A8A29E] mt-1">完成今日契约或专注结界，去闪卡阁解锁你的第一张立体闪卡吧。</p>
            </div>
          ) : (
            <>
              {/* 主展台：360° 可旋转立体双面闪卡 */}
              <div className="rounded-[24px] bg-gradient-to-b from-[#F5EFE6]/90 via-white to-[#FAF8F5] border border-[#E7E2DA] p-5 text-center shadow-[0_14px_36px_-22px_rgba(120,100,80,0.22)]">
                <p className="text-[10px] tracking-[0.24em] uppercase text-[#9C7A54] mb-4">
                  3D COLLECTIBLE VAULT · 珍藏闪卡展台
                </p>

                {featuredCoupon.frozen && <p className="mx-auto mb-3 w-fit rounded-full border border-[#a2c5d0] bg-[#e7f5f8] px-3 py-1 text-xs text-[#21485c]">❄ 暂时封存 · 礼券仍在你的卡册</p>}
                <RotatableCard3D key={featuredCoupon.uid} coupon={featuredCoupon} autoSpin />

                <div className="mt-5 pt-4 border-t border-[#EFEBE5] flex items-center justify-between gap-3">
                  <div className="text-left min-w-0">
                    <p className="text-[11px] text-[#85756A]">{featuredCoupon.source === 'winter-tree' ? '冬日来信 · 圣诞树点灯奖励' : featuredCoupon.source === 'achievement' ? '月光成就册 · 16 星奖励' : '当前陈列'}</p>
                    <p className="font-serif-cn text-sm font-semibold text-[#1C1917] truncate">
                      {featuredCoupon.name}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={featuredCoupon.frozen}
                    onClick={() => {
                      setGame('')
                      setConfirmCoupon(featuredCoupon)
                    }}
                    className="shrink-0 px-4 py-2.5 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-[#FAF8F5] text-xs font-medium active:scale-95 transition cursor-pointer"
                  >
                    {featuredCoupon.frozen ? '解冻后可使用' : '核销兑现此卡'}
                  </button>
                </div>
              </div>

              {/* 卡册切换槽位 */}
              <div>
                <div className="flex items-center justify-between px-1 mb-2.5">
                  <span className="text-[10px] tracking-[0.18em] uppercase text-[#A8A29E]">
                    ALL OWNED CARDS ({unusedCoupons.length})
                  </span>
                  <span className="text-[11px] text-[#9C7A54]">点击切换展台展示</span>
                </div>
                <div className="space-y-2">
                  {unusedCoupons.map((c) => {
                    const Icon = ITEM_ICONS[c.icon] || Gift
                    const isSelected = c.uid === featuredCoupon.uid
                    return (
                      <button
                        key={c.uid}
                        type="button"
                        onClick={() => setSelectedUid(c.uid)}
                        className={`w-full text-left rounded-2xl p-3.5 border transition flex items-center gap-3 cursor-pointer ${
                          isSelected
                            ? 'bg-[#18161F] text-[#F5EFE6] border-[#C69C6D]/60 shadow-sm'
                            : 'bg-white text-[#1C1917] border-[#E7E2DA] hover:border-[#C69C6D]'
                        }`}
                      >
                        <div
                          className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                            isSelected
                              ? 'bg-white/10 border-[#C69C6D]/40 text-[#D6B07B]'
                              : 'bg-[#FAF8F5] border-[#EAE4DC] text-[#9C7A54]'
                          }`}
                        >
                          <Icon className="w-4.5 h-4.5 stroke-[1.5]" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-serif-cn text-sm font-semibold truncate">{c.name}</h4>
                          <p className={`text-[11px] truncate mt-0.5 ${isSelected ? 'text-[#A8A0B8]' : 'text-[#78716C]'}`}>
                            {c.code} · {c.obtainedAt}
                          </p>
                        </div>
                        <span
                          className={`text-[10px] tracking-widest uppercase px-2 py-0.5 rounded-full ${
                            isSelected ? 'bg-[#C69C6D] text-[#18161F] font-semibold' : 'bg-[#F5F1EB] text-[#9C7A54]'
                          }`}
                        >
                          {c.frozen ? '❄ 暂时封存' : isSelected ? '展示中' : '查看'}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* 已核销 */}
      {(subTab === 'used' || subTab === 'collectibles') && (
        <div className="space-y-2.5">
          {archive.length === 0 ? (
            <div className="rounded-[24px] bg-white border border-[#EAE4DC] p-10 text-center">
              <p className="text-[10px] tracking-[0.2em] uppercase text-[#A8A29E]">ARCHIVE</p>
              <p className="font-serif-cn text-base font-medium text-[#1C1917] mt-1.5">{subTab === 'used' ? '暂无已核销礼券' : '暂无纪念闪卡'}</p>
              <p className="text-xs text-[#A8A29E] mt-1">{subTab === 'used' ? '核销后可在这里查看凭证。' : '抽到的积分返利纪念卡会收入这里。'}</p>
            </div>
          ) : (
            archive.map((c) => {
              const Icon = ITEM_ICONS[c.icon] || Gift
              return (
                <div
                  key={c.uid}
                  className="rounded-2xl bg-white/85 p-3.5 border border-[#EAE4DC] flex items-center gap-3"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#F5F1EB] flex items-center justify-center text-[#A8A29E] shrink-0">
                    <Icon className="w-4.5 h-4.5 stroke-[1.5]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="font-serif-cn text-sm font-medium text-[#78716C] truncate">{c.name}</h4>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F2EEE8] text-[#9C7A54]">{c.used ? '已核销' : '纪念卡'}</span>
                    </div>
                    <p className="text-[10px] text-[#A8A29E] mt-0.5 font-mono">
                      {c.code} · {c.usedAt ?? c.obtainedAt}{c.game && ` · ${GAME_FUND_GAMES[c.game]}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => showVoucher(c)}
                    className="text-xs font-medium text-[#1C1917] hover:underline shrink-0 cursor-pointer"
                  >
                    {c.used ? '看凭证' : '查看闪卡'}
                  </button>
                </div>
              )
            })
          )}
        </div>
      )}

      {/* 积分流水 */}
      {subTab === 'history' && (
        <div className="rounded-[24px] bg-white border border-[#EAE4DC] p-5">
          <div className="mb-3">
            <p className="text-[10px] tracking-[0.18em] uppercase text-[#A8A29E]">POINTS LEDGER</p>
            <h4 className="font-serif-cn text-base font-semibold text-[#1C1917] mt-0.5">近期积分流水</h4>
          </div>
          {history.length === 0 ? (
            <p className="text-xs text-[#A8A29E] text-center py-6">暂无记录</p>
          ) : (
            <div className="divide-y divide-[#F2EEE8]">
              {history.map((item) => (
                <div key={item.id} className="flex items-center justify-between py-2.5">
                  <div className="min-w-0 pr-3">
                    <p className="text-xs font-medium text-[#292524] truncate">{item.reason}</p>
                    <p className="text-[10px] text-[#A8A29E] mt-0.5">{item.time}</p>
                  </div>
                  <span
                    className={`font-serif-display text-base font-semibold shrink-0 tabular-nums ${
                      item.delta >= 0 ? 'text-[#9C7A54]' : 'text-[#B95D66]'
                    }`}
                  >
                    {item.delta >= 0 ? `+${item.delta}` : item.delta}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {confirmCoupon && (
        <Modal
          label="确认核销礼券"
          onClose={() => setConfirmCoupon(null)}
          dismissible={!usingCoupon}
          className="max-w-xs bg-white p-6 text-center"
        >
          <h4 className="font-serif-cn text-lg font-semibold text-[#1C1917]">核销「{confirmCoupon.name}」？</h4>
          <p className="mt-2 text-xs leading-relaxed text-[#78716C]">确认后会生成核销凭证，礼券会移到已用卡册。</p>
          {choosingGame && <fieldset className="mt-4 space-y-2 rounded-xl border border-[#EAE4DC] p-3 text-left text-sm">
            <legend className="px-1 font-medium">选择兑现游戏</legend>
            {Object.entries(GAME_FUND_GAMES).map(([id, label]) => <label key={id} className="flex min-h-8 items-center gap-2">
              <input type="radio" name="game-fund" value={id} checked={game === id} onChange={() => setGame(id)} disabled={usingCoupon} />
              {label}
            </label>)}
          </fieldset>}
          <div className="mt-5 flex gap-2.5">
            <button
              type="button"
              onClick={() => setConfirmCoupon(null)}
              disabled={usingCoupon}
              className="flex-1 rounded-xl bg-[#F2EEE8] py-2.5 text-xs font-medium text-[#57534E]"
            >
              暂不核销
            </button>
            <button
              type="button"
              onClick={handleUse}
              disabled={usingCoupon || (choosingGame && !game)}
              className="flex-1 rounded-xl bg-[#1C1917] py-2.5 text-xs font-medium text-[#FAF8F5]"
            >
              确认核销
            </button>
          </div>
        </Modal>
      )}

      {activeVoucher && (
        <Modal
          label={activeVoucher.used ? '礼券核销凭证' : '纪念闪卡'}
          onClose={() => setActiveVoucher(null)}
          className="max-w-sm bg-[#FAF8F5] p-5 text-center sm:p-6"
        >
          <button
            type="button"
            aria-label="关闭闪卡"
            onClick={() => setActiveVoucher(null)}
            className="absolute right-4 top-4 rounded-full p-1.5 text-[#78716C] hover:text-[#1C1917]"
          >
            <X className="size-4" />
          </button>

          <h4 className="mb-4 font-serif-cn text-base font-semibold text-[#6C4E33]">
            {activeVoucher.used ? '礼券核销凭证' : '纪念闪卡'}
          </h4>
          <RotatableCard3D coupon={activeVoucher} autoSpin={false} />
          {redeemedGame && <p className="mt-3 text-sm text-[#6C4E33]">兑现游戏 · {redeemedGame}</p>}

          {activeVoucher.used && (
            <button
              type="button"
              onClick={handleCopyVoucher}
              className="mt-5 flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1C1917] py-3 text-xs font-medium text-[#FAF8F5] transition hover:bg-[#292524]"
            >
              {copyStatus === 'copied'
                ? <><Check className="size-4 text-[#C69C6D]" /> 已复制核销凭证</>
                : <><Copy className="size-4" /> 复制核销凭证</>}
            </button>
          )}
          {copyStatus === 'manual' && (
            <label className="mt-3 block text-left text-xs text-[#57534E]">
              自动复制不可用，请手动复制下方凭证
              <textarea
                readOnly
                rows={5}
                value={voucherText}
                onFocus={(event) => event.currentTarget.select()}
                className="mt-2 w-full rounded-xl border border-[#EAE4DC] bg-white p-2"
              />
            </label>
          )}
        </Modal>
      )}
    </div>
  )
}
