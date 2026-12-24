export function Diamond({
  cx,
  cy,
  r,
  fill,
  stroke,
  title,
}: {
  cx: number
  cy: number
  r: number
  fill: string
  stroke?: string
  title?: string
}) {
  return (
    <path
      data-milestone=""
      d={`M${cx} ${cy - r}L${cx + r} ${cy}L${cx} ${cy + r}L${cx - r} ${cy}Z`}
      fill={fill}
      stroke={stroke}
      strokeWidth={stroke ? 1.5 : undefined}
      strokeLinejoin="round"
    >
      {title && <title>{title}</title>}
    </path>
  )
}
