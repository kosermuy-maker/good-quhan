import { Armchair, Croissant, Footprints, Shell, Umbrella, Waves, Sailboat } from 'lucide-react'

const stops = [
  ['lagoon', Waves, '鳐鱼浅湾'],
  ['walking', Footprints, '沿海散步'],
  ['bench', Armchair, '灯塔长椅'],
  ['observatory', Shell, '潮间带观察屋'],
  ['shade', Umbrella, '伞下歇一会'],
  ['bread', Croissant, '潮汐面包窗'],
  ['bottle', Sailboat, '瓶中潮汐'],
]

function Ray() {
  return <svg className="chart-ray" aria-hidden="true" viewBox="0 0 110 58" fill="none">
    <path d="M3 39q15-5 33 1t38 0t36-6M10 48q12-3 23 1t30 0" stroke="#98dcd5" opacity=".5"/>
    <g transform="rotate(-14 55 29)" stroke="#fff0bb" strokeWidth="1.4" strokeLinejoin="round">
      <path d="M49 30Q62 56 92 49" strokeLinecap="round"/>
      <path d="M43 15Q35 12 6 20Q28 23 37 34Q49 45 61 33Q71 21 97 13Q76 11 59 14L56 8Q51 14 46 10Z" fill="#73b9b3"/>
      <path d="M14 20Q35 18 42 25T54 32M58 23Q69 16 82 15" stroke="#285c63"/>
    </g>
    <g fill="#fff0bb">{[[35,25],[44,20],[51,21],[61,17],[47,27],[40,24],[55,16],[93,33],[99,25],[88,8]].map(([x,y])=><circle key={x} cx={x} cy={y} r="1.35"/>)}</g>
  </svg>
}

export default function SeaChart({visitor, onChoose, current}) {
  return stops.map(([id, Icon, label]) => visitor && id === 'bread' ? null : (
    <button type="button" key={id} aria-label={label} data-stop={id}
      aria-current={current === id ? 'location' : undefined} onClick={() => onChoose(id)}>
      <Icon size={17} aria-hidden="true"/><span>{label}
        {id === 'lagoon' && <small>走上木栈桥，轻点水面</small>}
      </span>
      {id === 'lagoon' && <Ray/>}
    </button>
  ))
}
