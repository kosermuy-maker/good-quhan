import React, { useState, useEffect } from 'react'
import { Check, Copy, X, CupSoda, CakeSlice, Feather, Package, Gift, Utensils, Sparkles } from 'lucide-react'
import RotatableCard3D from './RotatableCard3D'

const ITEM_ICONS = {
  cup: CupSoda,
  cake: CakeSlice,
  feather: Feather,
  package: Package,
  gift: Gift,
  utensils: Utensils,
  badge: Sparkles,
}

export default function WalletTab({ coupons, history, onUseCoupon }) {
  const [subTab, setSubTab] = useState('unused')
  const [selectedUid, setSelectedUid] = useState(coupons[0]?.uid || null)
  const [activeVoucher, setActiveVoucher] = useState(null)
  const [copied, setCopied] = useState(false)

  const unusedCoupons = coupons.filter((c) => !c.used)
  const usedCoupons = coupons.filter((c) => c.used)

  useEffect(() => {
    if (unusedCoupons.length > 0 && !unusedCoupons.some((c) => c.uid === selectedUid)) {
      setSelectedUid(unusedCoupons[0].uid)
    }
  }, [unusedCoupons, selectedUid])

  const featuredCoupon = unusedCoupons.find((c) => c.uid === selectedUid) || unusedCoupons[0] || null

  const handleUse = (coupon) => {
    const updated = onUseCoupon(coupon.uid)
    setActiveVoucher(updated || { ...coupon, used: true, usedAt: new Date().toLocaleString('zh-CN') })
    setCopied(false)
  }

  const handleCopyVoucher = async (voucher) => {
    const text = `【QUHAN · 专属立体闪卡核销凭证】\n礼券名称：${voucher.name}\n礼遇说明：${voucher.subtitle}\n防伪编号：${voucher.code}\n核销时间：${voucher.usedAt}\n—— 凭此凭证召唤男朋友火速安排兑现。`
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2200)
    } catch {
      setCopied(true)
    }
  }

  return (
    <div className="space-y-5 pb-6">
      {/* 分段切换 */}
      <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#F2EEE8]/90 border border-[#E7E2DA]">
        {[
          { id: 'unused', label: `珍藏卡册 (${unusedCoupons.length})` },
          { id: 'used', label: `已核销 (${usedCoupons.length})` },
          { id: 'history', label: '积分明细' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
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

                <RotatableCard3D key={featuredCoupon.uid} coupon={featuredCoupon} autoSpin />

                <div className="mt-5 pt-4 border-t border-[#EFEBE5] flex items-center justify-between gap-3">
                  <div className="text-left min-w-0">
                    <p className="text-[11px] text-[#A8A29E]">当前陈列</p>
                    <p className="font-serif-cn text-sm font-semibold text-[#1C1917] truncate">
                      {featuredCoupon.name}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleUse(featuredCoupon)}
                    className="shrink-0 px-4 py-2.5 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-[#FAF8F5] text-xs font-medium active:scale-95 transition cursor-pointer"
                  >
                    核销兑现此卡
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
                          {isSelected ? '展示中' : '查看'}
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
      {subTab === 'used' && (
        <div className="space-y-2.5">
          {usedCoupons.length === 0 ? (
            <div className="rounded-[24px] bg-white border border-[#EAE4DC] p-10 text-center">
              <p className="text-[10px] tracking-[0.2em] uppercase text-[#A8A29E]">ARCHIVE</p>
              <p className="font-serif-cn text-base font-medium text-[#1C1917] mt-1.5">暂无已核销记录</p>
              <p className="text-xs text-[#A8A29E] mt-1">核销过的闪卡会永久归档于此，随时可查看凭证。</p>
            </div>
          ) : (
            usedCoupons.map((c) => {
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
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[#F2EEE8] text-[#9C7A54]">已兑现</span>
                    </div>
                    <p className="text-[10px] text-[#A8A29E] mt-0.5 font-mono">
                      {c.code} · {c.usedAt}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveVoucher(c)
                      setCopied(false)
                    }}
                    className="text-xs font-medium text-[#1C1917] hover:underline shrink-0 cursor-pointer"
                  >
                    看凭证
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

      {/* 核销凭证弹窗（内嵌 360° 立体闪卡） */}
      {activeVoucher && (
        <div className="fixed inset-0 z-50 bg-[#1C1917]/65 backdrop-blur-sm flex items-center justify-center p-5">
          <div className="relative bg-[#FAF8F5] rounded-[28px] p-6 max-w-sm w-full shadow-2xl border border-[#DFCEB8] animate-fade-up text-center">
            <button
              type="button"
              onClick={() => setActiveVoucher(null)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-[#A8A29E] hover:text-[#1C1917] cursor-pointer"
            >
              <X className="w-4 h-4 stroke-[1.6]" />
            </button>

            <p className="text-[10px] tracking-[0.24em] uppercase text-[#9C7A54] mb-4">
              REDEEMED CERTIFICATE · 核销成功
            </p>

            <RotatableCard3D coupon={activeVoucher} autoSpin={false} />

            <button
              type="button"
              onClick={() => handleCopyVoucher(activeVoucher)}
              className="mt-5 w-full py-3 rounded-xl bg-[#1C1917] hover:bg-[#292524] text-[#FAF8F5] text-xs font-medium tracking-wide active:scale-[0.98] transition flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#C69C6D]" />
                  已复制核销凭证，快发微信给男朋友
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 stroke-[1.6]" />
                  复制核销凭证发微信
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
