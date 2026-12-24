import type { Ref } from 'react'
import type { Schedule } from '../../model/types'

// Stub: replaced by the real calendar in Feature 5.
export default function CalendarView({
  schedule,
  ref,
}: {
  schedule: Schedule
  ref?: Ref<SVGSVGElement>
}) {
  return (
    <svg
      data-testid="calendar-svg"
      role="img"
      aria-label={schedule.title}
      ref={ref}
      viewBox="0 0 1123 200"
      xmlns="http://www.w3.org/2000/svg"
    >
      <text x="16" y="32">
        {schedule.title}
      </text>
    </svg>
  )
}
