import { HOUSE_VIEWS } from '../data/moonlightHouse'

export default function HouseFloorNav({ floor, onChange }) {
  return (
    <nav aria-label="楼层视角" className="house-floor-nav">
      {HOUSE_VIEWS.map(([id, label]) => (
        <button key={id} type="button" aria-pressed={floor === id} onClick={() => onChange(id)}>{label}</button>
      ))}
    </nav>
  )
}
