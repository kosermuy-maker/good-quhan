import { memo, useId } from 'react'

// A paper panorama behind the transparent canvas. Keep the hills out on the
// margins: the centre is negative space for the cutaway, even in portrait.
export default memo(function HarbourSky() {
  const id = useId()
  const ref = name => '#' + id + name
  return (
    <div className="study-model-sky" aria-hidden="true">
      <span className="harbour-orb" />
      <svg viewBox="0 0 1000 900" preserveAspectRatio="none" width="100%" height="100%">
        <defs>
          <g id={id + 'cloud'}>
            <path fill="var(--cloud)" d="M0 70Q21 65 39 65C41 53 57 47 74 51Q82 32 105 35C110 8 148 -7 176 9Q192 16 196 33C219 28 230 37 236 55Q262 50 274 64L310 68Q168 81 0 70Z"/>
            <path fill="var(--haze)" opacity=".42" d="M24 69Q60 66 92 57Q113 39 136 49Q175 18 207 56Q238 53 255 68Z"/>
            <path fill="var(--cloud)" d="M56 82l102 -4 65 3 -42 2zM224 87l54 -4 23 3z"/>
          </g>
          <path id={id + 'tern'} fill="var(--ink)" d="M0 0Q9 -3 16 4Q22 -5 35 -4Q22 -1 17 9Q11 2 0 0Z"/>
          <g id={id + 'sail'}>
            <path fill="var(--ink)" d="M-21 0H20L13 6H-13Z"/>
            <path fill="#fff4d6" d="M0 -45L-1 -3H-18Q-5 -21 0 -45Z"/>
            <path fill="#ef9777" d="M3 -37L17 -3H3Z"/>
            <path fill="var(--glint)" d="M-40 7H28L0 9ZM-11 12H16L6 14Z"/>
          </g>
          <linearGradient id={id + 'water'} x2="0" y2="1">
            <stop stopColor="var(--water)"/><stop offset="1" stopColor="var(--shore)"/>
          </linearGradient>
          <g id={id + 'villa'}>
            <path fill="#ffe6ba" d="M1 0V-16L10 -22 24 -16V0Z"/>
            <path fill="#ac6766" d="M-2 -15L8 -24H19L27 -15Z"/>
            <path fill="#756889" d="M5 -10H9V-5H5ZM14 0V-10H19V0Z"/>
          </g>
          <g id={id + 'village'}>
            <path fill="var(--headland)" d="M0 0L20 -9 37 -14 50 -24 70 -26 106 -13 151 -11 191 -4 197 0Z"/>
            <g fill="var(--ink)" opacity=".7">
              <ellipse cx="17" cy="-20" rx="3" ry="16"/><ellipse cx="23" cy="-22" rx="3" ry="21"/>
              <ellipse cx="78" cy="-29" rx="3" ry="18"/><ellipse cx="87" cy="-25" rx="3" ry="15"/>
              <ellipse cx="131" cy="-19" rx="4" ry="19"/><ellipse cx="139" cy="-14" rx="3" ry="13"/>
            </g>
            <use href={ref('villa')} transform="translate(42 -16) scale(.85)"/>
            <use href={ref('villa')} transform="translate(59 -11) scale(.9)"/>
            <use href={ref('villa')} transform="translate(24 -3) scale(.97)"/>
            <use href={ref('villa')} transform="translate(77 -4) scale(.75)"/>
            <use href={ref('villa')} transform="translate(93 -8) scale(.73)"/>
            <use href={ref('villa')} transform="translate(110 -3) scale(.85)"/>
            <use href={ref('villa')} transform="translate(142 -3) scale(.62)"/>
            <path fill="var(--headland)" d="M0 0V-5L32 -7 60 -12 83 -6 103 -8 134 -3 162 -8 209 0Z"/>
          </g>
          <radialGradient id={id + 'sunlight'}>
            <stop stopColor="var(--glint)" stopOpacity=".85"/><stop offset="1" stopColor="var(--glint)" stopOpacity="0"/>
          </radialGradient>
          <path id={id + 'ripples'} fill="var(--glint)" d="M0 0l60 -1 84 1 -70 3ZM94 13l87 -3 45 3 -63 1ZM33 32l48 -2 21 2 -63 3ZM119 54l67 -4 47 3 -78 2ZM15 62l35 -2 8 2Z"/>
        </defs>
        <path className="harbour-rays" fill="var(--glint)" opacity=".13"
          d="M799 215L62 539H303ZM810 213L422 532H580ZM792 219L315 527H381Z"/>
        <g opacity=".87">
          <use href={ref('cloud')} transform="translate(-70 192) scale(1.12)"/>
          <use href={ref('cloud')} transform="translate(1045 251) scale(-1.2 1.14)"/>
          <use href={ref('cloud')} transform="translate(364 84) scale(.54 .5)" opacity=".65"/>
          <use href={ref('cloud')} transform="translate(1037 129) scale(-.83 .77)" opacity=".8"/>
        </g>
        <g opacity=".76">
          <use href={ref('tern')} transform="translate(270 190) rotate(9)"/>
          <use href={ref('tern')} transform="translate(313 166) scale(.68) rotate(-10)"/>
          <use href={ref('tern')} transform="translate(246 160) scale(.48)"/>
        </g>
        <path fill="var(--ridge)" opacity=".4" d="M0 406L56 425 118 397 143 403 168 420 182 418 256 462 298 473 350 496H620L730 435 755 436 827 405 857 401 910 362 937 356 1000 371V535H0Z"/>
        <path fill="var(--ridge)" opacity=".64" d="M0 422L70 436 88 450 123 459 205 471 303 517H691L783 459 872 449 891 438 913 438 940 409 1000 387V540H0Z"/>
        <path fill="var(--headland)" d="M0 469L31 474 53 490 104 496 136 514 213 526H770L834 499 885 497 908 485 944 481 952 467 1000 451V534H0Z"/>
        <path fill={'url(' + ref('water') + ')'} d="M0 526H1000V900H0Z"/>
        <use href={ref('village')} transform="translate(-12 526) scale(1.04)" opacity=".91"/>
        <use href={ref('village')} transform="translate(1015 526) scale(-.97 .87)" opacity=".9"/>
        <ellipse cx="818" cy="537" rx="174" ry="245" fill={'url(' + ref('sunlight') + ')'}/>
        <path fill="var(--glint)" d="M0 526H1000V527L850 529 847 532 958 534 682 533 267 530 104 535 0 530Z"/>
        <g opacity=".36" fill="var(--water)">
          <path d="M0 571Q184 526 355 579T733 575T1000 587V633Q812 563 591 611T0 613Z"/>
          <path d="M0 762Q153 786 328 739T633 774T1000 762V830Q860 785 607 830T0 822Z"/>
        </g>
        <g opacity=".63">
          {[0,1,2,3,4,5,6].map(i => <g key={i}>
            <use href={ref('ripples')} transform={`translate(${i % 2 ? -54 : 4} ${542 + 49*i}) scale(${.72 + i * .13} .66)`} />
            <use href={ref('ripples')} transform={`translate(${i % 2 ? 1004 : 1056} ${543 + 49*i}) scale(${-.88 - i*.116} .62)`} />
          </g>)}
        </g>
        <path fill="var(--glint)" opacity=".62" d="M75 800Q196 772 303 791Q178 777 75 800M502 851Q733 797 916 849Q732 805 502 851M365 878Q644 826 712 872Q619 837 365 878"/>
        <use href={ref('sail')} transform="translate(59 602) scale(.86)"/>
        <use href={ref('sail')} transform="translate(948 577) scale(-.52 .52)"/>
      </svg>
    </div>
  )
})
