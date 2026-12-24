import { useId } from 'react'
import { t } from '../i18n/i18n'
import type { Locale } from '../model/types'
import { selectLocale, useStore } from '../store/store'

const W = 28
const H = 20

const LANGUAGES: { value: Locale; name: string }[] = [
  { value: 'pt-BR', name: 'Português (Brasil)' },
  { value: 'en', name: 'English' },
  { value: 'es', name: 'Español' },
  { value: 'fr', name: 'Français' },
]

function Brazil() {
  return (
    <>
      <rect width={W} height={H} fill="#009C3B" />
      <path d="M14 2.2 25.4 10 14 17.8 2.6 10Z" fill="#FFDF00" />
      <circle cx="14" cy="10" r="4.7" fill="#002776" />
      <path d="M9.6 8.9q4.6-1.3 8.8 1.5" fill="none" stroke="#fff" strokeWidth="0.9" />
    </>
  )
}

function Spain() {
  return (
    <>
      <rect width={W} height={H} fill="#AA151B" />
      <rect y="5" width={W} height="10" fill="#F1BF00" />
    </>
  )
}

function France() {
  return (
    <>
      <rect width={W / 3} height={H} fill="#0055A4" />
      <rect x={W / 3} width={W / 3} height={H} fill="#fff" />
      <rect x={(2 * W) / 3} width={W / 3} height={H} fill="#EF4135" />
    </>
  )
}

const STARS = [
  [2.4, 2.2],
  [6, 2.2],
  [9.6, 2.2],
  [4.2, 5.2],
  [7.8, 5.2],
  [2.4, 8.2],
  [6, 8.2],
  [9.6, 8.2],
] as const

function UnitedStates() {
  const h = H / 7
  return (
    <>
      <rect width={W} height={H} fill="#fff" />
      {[0, 2, 4, 6].map((i) => (
        <rect key={i} y={i * h} width={W} height={h} fill="#B22234" />
      ))}
      <rect width="12" height={h * 4} fill="#3C3B6E" />
      {STARS.map(([x, y]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r="0.7" fill="#fff" />
      ))}
    </>
  )
}

function UnitedKingdom() {
  return (
    <>
      <rect width={W} height={H} fill="#012169" />
      <path d={`M0 0 ${W} ${H}M${W} 0 0 ${H}`} stroke="#fff" strokeWidth="3.6" />
      <path d={`M0 0 ${W} ${H}M${W} 0 0 ${H}`} stroke="#C8102E" strokeWidth="1.4" />
      <path d={`M${W / 2} 0V${H}M0 ${H / 2}H${W}`} stroke="#fff" strokeWidth="6" />
      <path d={`M${W / 2} 0V${H}M0 ${H / 2}H${W}`} stroke="#C8102E" strokeWidth="3.4" />
    </>
  )
}

function Flag({ locale }: { locale: Locale }) {
  const uid = `flag${useId().replaceAll(':', '')}`
  const body = `${uid}-body`
  const topLeft = `${uid}-tl`
  const bottomRight = `${uid}-br`
  return (
    <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
      <defs>
        <clipPath id={body}>
          <rect width={W} height={H} rx="3" />
        </clipPath>
        <clipPath id={topLeft}>
          <path d={`M0 0H${W}L0 ${H}Z`} />
        </clipPath>
        <clipPath id={bottomRight}>
          <path d={`M${W} 0V${H}H0Z`} />
        </clipPath>
      </defs>
      <g clipPath={`url(#${body})`}>
        {locale === 'pt-BR' && <Brazil />}
        {locale === 'es' && <Spain />}
        {locale === 'fr' && <France />}
        {locale === 'en' && (
          <>
            <g clipPath={`url(#${topLeft})`}>
              <UnitedStates />
            </g>
            <g clipPath={`url(#${bottomRight})`}>
              <UnitedKingdom />
            </g>
            <path d={`M${W} 0 0 ${H}`} stroke="#fff" strokeWidth="1" />
          </>
        )}
      </g>
      <rect
        x="0.5"
        y="0.5"
        width={W - 1}
        height={H - 1}
        rx="2.5"
        fill="none"
        stroke="#000"
        strokeOpacity="0.35"
      />
    </svg>
  )
}

/** One flag button per language; the app has a single, app-wide language. */
export default function LanguageFlags() {
  const locale = useStore(selectLocale)
  const setLocale = useStore((s) => s.setLocale)
  return (
    <fieldset aria-label={t(locale, 'app.language')} className="language-flags">
      {LANGUAGES.map((l) => (
        <button
          key={l.value}
          type="button"
          className="flag-btn"
          lang={l.value}
          aria-pressed={locale === l.value}
          aria-label={l.name}
          title={l.name}
          onClick={() => setLocale(l.value)}
        >
          <Flag locale={l.value} />
        </button>
      ))}
    </fieldset>
  )
}
