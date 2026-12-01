import React, { useState } from 'react'
import { KeyRound, X, Plus, Minus, Lock } from 'lucide-react'

export default function BoyfriendModal({ isOpen, onClose, adminPin, onAdjustPoints, onAddShopItem }) {
  const [pinInput, setPinInput] = useState('')
  const [unlocked, setUnlocked] = useState(false)
  const [pinError, setPinError] = useState(false)

  const [deltaAmount, setDeltaAmount] = useState('50')
  const [deltaReason, setDeltaReason] = useState('今日表现极佳 · 男朋友特批嘉奖')

  const [newName, setNewName] = useState('')
  const [newSub, setNewSub] = useState('')
  const [newCost, setNewCost] = useState('120')

  if (!isOpen) return null

  const handleUnlock = (e) => {
    e.preventDefault()
    if (pinInput.trim() === adminPin) {
      setUnlocked(true)
      setPinError(false)
    } else {
      setPinError(true)
    }
  }

  const handleGrant = (sign) => {
    const num = Math.abs(parseInt(deltaAmount, 10) || 0)
    if (!num) return
    onAdjustPoints(sign * num, deltaReason.trim() || (sign > 0 ? '男朋友特批嘉奖' : '摸鱼抓包小扣分'))
    setDeltaReason('')
  }

  const handleAddItem = (e) => {
    e.preventDefault()
    if (!newName.trim()) return
    onAddShopItem({
      id: `custom-${Date.now()}`,
      codePrefix: 'BESPOKE',
      name: newName.trim(),
      enName: 'CUSTOM PRIVILEGE',
      subtitle: newSub.trim() || '男朋友专属定制礼券',
      cost: Math.max(10, parseInt(newCost, 10) || 100),
      icon: 'gift',
      tone: 'cream',
    })
    setNewName('')
    setNewSub('')
  }

  return (
    <div className="fixed inset-0 z-50 bg-[#1C1917]/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-[26px] p-6 max-w-sm w-full shadow-2xl border border-[#EAE4DC] animate-fade-up max-h-[88dvh] overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <p className="text-[10px] tracking-[0.2em] uppercase text-[#C69C6D]">PRIVATE ACCESS</p>
            <h3 className="font-serif-cn text-base font-semibold text-[#1C1917] flex items-center gap-1.5 mt-0.5">
              <KeyRound className="w-4 h-4 stroke-[1.6] text-[#9C7A54]" />
              男朋友专属控制台
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full bg-[#FAF8F5] text-[#A8A29E] hover:text-[#1C1917] cursor-pointer"
          >
            <X className="w-4 h-4 stroke-[1.6]" />
          </button>
        </div>

        {!unlocked ? (
          <form onSubmit={handleUnlock} className="space-y-4 text-center py-2">
            <div className="w-11 h-11 rounded-full bg-[#FAF8F5] border border-[#EAE4DC] text-[#9C7A54] flex items-center justify-center mx-auto">
              <Lock className="w-4.5 h-4.5 stroke-[1.6]" />
            </div>
            <p className="text-xs text-[#78716C]">
              请输入专属暗号进入（默认暗号：<span className="font-mono font-semibold text-[#1C1917]">520</span>）
            </p>
            <input
              type="password"
              value={pinInput}
              onChange={(e) => {
                setPinInput(e.target.value)
                setPinError(false)
              }}
              placeholder="输入暗号"
              className="w-full text-center tracking-[0.3em] rounded-xl bg-[#FAF8F5] border border-[#EAE4DC] px-3 py-2.5 text-sm focus:outline-none focus:border-[#C69C6D]"
            />
            {pinError && <p className="text-xs text-[#B95D66]">暗号不正确，请重试。</p>}
            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-[#1C1917] text-[#FAF8F5] text-xs font-medium cursor-pointer"
            >
              解锁控制台
            </button>
          </form>
        ) : (
          <div className="space-y-5">
            {/* 手动加减分 */}
            <div className="rounded-2xl bg-[#FAF8F5] border border-[#EAE4DC] p-4 space-y-3">
              <h4 className="text-xs font-semibold text-[#1C1917]">积分奖惩调整</h4>
              <div className="flex gap-2">
                <input
                  type="number"
                  value={deltaAmount}
                  onChange={(e) => setDeltaAmount(e.target.value)}
                  className="w-20 rounded-xl bg-white border border-[#EAE4DC] px-2.5 py-2 text-sm font-medium text-center"
                />
                <input
                  type="text"
                  value={deltaReason}
                  onChange={(e) => setDeltaReason(e.target.value)}
                  placeholder="原因说明"
                  className="flex-1 rounded-xl bg-white border border-[#EAE4DC] px-3 py-2 text-xs"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleGrant(1)}
                  className="py-2.5 rounded-xl bg-[#1C1917] text-[#FAF8F5] text-xs font-medium flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  发放奖励
                </button>
                <button
                  type="button"
                  onClick={() => handleGrant(-1)}
                  className="py-2.5 rounded-xl bg-white border border-[#E2DBD1] text-[#B95D66] text-xs font-medium flex items-center justify-center gap-1 cursor-pointer active:scale-95 transition"
                >
                  <Minus className="w-3.5 h-3.5" />
                  抓包扣分
                </button>
              </div>
            </div>

            {/* 上架定制礼券 */}
            <form onSubmit={handleAddItem} className="rounded-2xl bg-[#FAF8F5] border border-[#EAE4DC] p-4 space-y-3">
              <h4 className="text-xs font-semibold text-[#1C1917]">上架专属定制礼券</h4>
              <input
                type="text"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="礼券名称，如：草莓芭菲约会券"
                className="w-full rounded-xl bg-white border border-[#EAE4DC] px-3 py-2 text-xs"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newSub}
                  onChange={(e) => setNewSub(e.target.value)}
                  placeholder="礼遇描述"
                  className="flex-1 rounded-xl bg-white border border-[#EAE4DC] px-3 py-2 text-xs"
                />
                <input
                  type="number"
                  value={newCost}
                  onChange={(e) => setNewCost(e.target.value)}
                  placeholder="积分"
                  className="w-20 rounded-xl bg-white border border-[#EAE4DC] px-2.5 py-2 text-xs font-medium text-center"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 rounded-xl bg-[#C69C6D] text-white text-xs font-medium cursor-pointer active:scale-95 transition"
              >
                上架至礼券阁
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  )
}
