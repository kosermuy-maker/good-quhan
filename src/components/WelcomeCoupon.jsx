import { BookOpen, CupSoda, X } from 'lucide-react'
import Modal from './Modal'

export default function WelcomeCoupon({ coupon, onClose }) {
  const title = '首次入场礼 · 奶茶券 ×1'
  return (
    <Modal label={title} onClose={onClose} className="max-w-sm bg-[#FAF8F5] px-6 py-8 text-center">
      <button type="button" aria-label="关闭入场礼" onClick={onClose}
        className="absolute right-2 top-2 grid size-11 place-items-center rounded-full text-[#796958]">
        <X size={18} />
      </button>
      <h2 className="font-serif-cn text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-[#796958]">已免费放入你的卡册</p>
      <div className="relative mx-auto mt-6 grid justify-items-center gap-3" aria-hidden="true">
        <div className="welcome-ticket relative grid w-48 gap-3 overflow-hidden rounded-2xl border border-[#CFB28D] bg-linear-to-br from-[#FFFDF9] to-[#EDDECA] px-3 py-6 shadow-md"
          onAnimationEnd={event => {
            if (event.target === event.currentTarget && event.animationName === 'welcome-ticket-arrival') onClose()
          }}>
          <CupSoda size={38} strokeWidth={1.3} className="mx-auto text-[#9A7449]" />
          <span className="font-serif-cn font-semibold">{coupon.name}</span>
          <span className="border-t border-dashed border-[#CFB28D] pt-2 font-mono text-xs tracking-widest text-[#796958]">{coupon.code}</span>
        </div>
        <BookOpen size={24} strokeWidth={1.4} className="text-[#9A7449]" />
      </div>
    </Modal>
  )
}
