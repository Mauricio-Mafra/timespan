/** Clock mark: a light-blue arc highlights a span of time over a faded dial. Decorative. */
export default function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" focusable="false">
      <circle
        cx="16"
        cy="16"
        r="12"
        fill="none"
        stroke="#fff"
        strokeOpacity={0.35}
        strokeWidth={2.5}
      />
      <path
        d="M16 4 A12 12 0 0 1 26.39 22"
        fill="none"
        stroke="#A8D4F5"
        strokeWidth={3.5}
        strokeLinecap="round"
      />
      <path d="M16 16V9M16 16l4.5 2.6" stroke="#fff" strokeWidth={2.5} strokeLinecap="round" />
      <circle cx="16" cy="16" r="1.8" fill="#fff" />
    </svg>
  )
}
