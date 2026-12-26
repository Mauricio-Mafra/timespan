import { PALETTE } from './palette'
import { sampleSchedule, stressSchedules } from './samples'
import type { Schedule } from './types'
import {
  DEFAULT_CALENDAR,
  exceedsMaxSpan,
  isYearMonth,
  parseScheduleJson,
  renderableSchedule,
  sanitizeCalendar,
  sanitizeGantt,
  sanitizeSchedule,
  validateSchedule,
} from './validate'

const phase = (over = {}) => ({
  id: 'p1',
  name: 'P',
  start: '2026-09-14',
  end: '2026-09-25',
  color: '#fff',
  tasks: [],
  ...over,
})
const sched = (phases: ReturnType<typeof phase>[], milestones = []) => ({
  ...sampleSchedule('en'),
  phases,
  milestones,
})

test('end-before-start on phase and task drops them', () => {
  const s = sched([
    phase({
      id: 'bad',
      start: '2026-09-25',
      end: '2026-09-14',
    }),
    phase({
      id: 'ok',
      tasks: [{ id: 'bt', name: 't', start: '2026-09-20', end: '2026-09-15' }],
    }),
  ])
  const codes = validateSchedule(s).map((i) => [i.itemId, i.code, i.severity])
  expect(codes).toContainEqual(['bad', 'end-before-start', 'error'])
  expect(codes).toContainEqual(['bt', 'end-before-start', 'error'])
  const r = renderableSchedule(s)
  expect(r.phases.map((p) => p.id)).toEqual(['ok'])
  expect(r.phases[0]?.tasks).toEqual([])
})
test('task outside phase is one warning and kept', () => {
  const s = sched([
    phase({ tasks: [{ id: 't', name: 't', start: '2026-09-20', end: '2026-10-02' }] }),
  ])
  expect(validateSchedule(s)).toEqual([
    { itemId: 't', code: 'task-outside-phase', severity: 'warning' },
  ])
  expect(renderableSchedule(s).phases[0]?.tasks).toHaveLength(1)
})
test('empty start is missing-date and dropped; empty name still renders', () => {
  const s = sched([phase({ id: 'a', start: '' }), phase({ id: 'b', name: '' })], [
    { id: 'm', name: 'm', date: 'nope' },
  ] as never)
  const issues = validateSchedule(s)
  expect(issues).toContainEqual({
    itemId: 'a',
    field: 'start',
    code: 'missing-date',
    severity: 'error',
  })
  expect(issues).toContainEqual({
    itemId: 'b',
    field: 'name',
    code: 'missing-name',
    severity: 'error',
  })
  expect(issues).toContainEqual({
    itemId: 'm',
    field: 'date',
    code: 'missing-date',
    severity: 'error',
  })
  const r = renderableSchedule(s)
  expect(r.phases.map((p) => p.id)).toEqual(['b'])
  expect(r.milestones).toEqual([])
})
test('parseScheduleJson errors', () => {
  expect(parseScheduleJson('{')).toEqual({ ok: false, error: 'invalid-json' })
  expect(parseScheduleJson('{"version":2}')).toEqual({ ok: false, error: 'unsupported-version' })
  expect(parseScheduleJson('[]')).toEqual({ ok: false, error: 'not-a-schedule' })
  expect(parseScheduleJson('{"version":1}')).toEqual({ ok: false, error: 'not-a-schedule' })
})
test('sample round-trips through JSON', () => {
  const s = sampleSchedule('en')
  expect(parseScheduleJson(JSON.stringify(s))).toEqual({ ok: true, schedule: s })
})
test('all locales and stress schedules round-trip', () => {
  for (const s of [
    ...(['pt-BR', 'en', 'es', 'fr'] as const).map(sampleSchedule),
    ...Object.values(stressSchedules),
  ]) {
    expect(parseScheduleJson(JSON.stringify(s))).toEqual({ ok: true, schedule: s })
  }
})
test('sample pt-BR has no errors', () => {
  expect(validateSchedule(sampleSchedule('pt-BR')).filter((i) => i.severity === 'error')).toEqual(
    [],
  )
})
test('stress schedules are meaningful and valid', () => {
  for (const s of Object.values(stressSchedules))
    expect(validateSchedule(s).filter((i) => i.severity === 'error')).toEqual([])
  const o = stressSchedules.overlap.phases
  const a = o[0]
  const b = o[1]
  expect(a && b && a.end >= b.start).toBe(true)
  expect(stressSchedules.longNames.phases).toHaveLength(8)
  expect(stressSchedules.longNames.phases.every((p) => p.name.length >= 60)).toBe(true)
  expect(stressSchedules.empty.phases).toEqual([])
  expect(PALETTE).toHaveLength(8)
})
test('duplicate ids across collections do not drop valid items', () => {
  const s = {
    ...sched([
      phase({
        id: 'a',
        start: '',
        tasks: [{ id: 'b', name: 't', start: '2026-09-15', end: '2026-09-16' }],
      }),
      phase({ id: 'c', tasks: [{ id: 'a', name: 't', start: '2026-09-15', end: '2026-09-16' }] }),
    ]),
    milestones: [{ id: 'a', name: 'm', date: '2026-09-20' }],
  }
  const r = renderableSchedule(s)
  expect(r.phases.map((p) => p.id)).toEqual(['c'])
  expect(r.phases[0]?.tasks.map((t) => t.id)).toEqual(['a'])
  expect(r.milestones.map((m) => m.id)).toEqual(['a'])
})

describe('parseScheduleJson sanitizing', () => {
  const base = () => JSON.parse(JSON.stringify(sampleSchedule('en')))
  const parse = (o: unknown) => {
    const r = parseScheduleJson(JSON.stringify(o))
    if (!r.ok) throw new Error(r.error)
    return r.schedule
  }

  test('strips unknown props, including an own __proto__ key', () => {
    const o = base()
    o.phases = [
      {
        ...phase({ color: '#0F5BBF', extra: 1 }),
        tasks: [{ id: 't', name: 'T', start: '2026-09-14', end: '2026-09-15', evil: true }],
      },
    ]
    o.milestones = [{ id: 'm', name: 'M', date: '2026-09-14', evil: true }]
    const text = JSON.stringify(o).replace('"extra":1', '"__proto__":{"polluted":1},"extra":1')
    const r = parseScheduleJson(text)
    if (!r.ok) throw new Error(r.error)
    const p = r.schedule.phases[0]
    expect(Object.keys(p as object).sort()).toEqual(
      ['color', 'end', 'id', 'name', 'start', 'tasks'].sort(),
    )
    expect(Object.hasOwn(p as object, '__proto__')).toBe(false)
    expect(Object.keys(p?.tasks[0] as object).sort()).toEqual(['end', 'id', 'name', 'start'])
    expect(Object.keys(r.schedule.milestones[0] as object).sort()).toEqual(['date', 'id', 'name'])
  })

  test('invalid colors fall back to the palette, valid ones are kept', () => {
    const o = base()
    o.phases = [
      phase({ id: 'a', color: 'red' }),
      phase({ id: 'b', color: 'url(javascript:1)' }),
      phase({ id: 'c', color: '#0f5bbf' }),
      phase({ id: 'd', color: '#fff' }),
    ]
    const colors = parse(o).phases.map((p) => p.color)
    expect(colors).toEqual([PALETTE[0], PALETTE[1], '#0F5BBF', PALETTE[3]])
  })
})

describe('half-typed years and span cap', () => {
  const base = sampleSchedule('en')
  const mk = (start: string, end: string): Schedule => ({
    ...base,
    phases: [{ id: 'p', name: 'P', color: '#1D6FB8', start, end, tasks: [] }],
    milestones: [],
  })
  it('drops a 0002 phase from the renderable schedule and reports an issue', () => {
    const s = mk('0002-09-14', '2026-09-25')
    expect(renderableSchedule(s).phases).toHaveLength(0)
    expect(validateSchedule(s)).toContainEqual(
      expect.objectContaining({ itemId: 'p', field: 'start', code: 'missing-date' }),
    )
  })
  it('flags spans over 120 months', () => {
    expect(exceedsMaxSpan(mk('2026-01-01', '2040-01-01'))).toBe(true)
    expect(exceedsMaxSpan(mk('2026-01-01', '2036-01-01'))).toBe(false)
  })
  it('sanitizeSchedule strips extra props and fixes bad colors', () => {
    const dirty = { ...mk('2026-01-01', '2026-02-01'), extra: 1 } as unknown as Schedule
    ;(dirty.phases[0] as { color: string }).color = 'red'
    const clean = sanitizeSchedule(dirty)
    expect(clean).not.toHaveProperty('extra')
    expect(clean.phases[0]?.color).toMatch(/^#[0-9A-F]{6}$/)
  })
})

test('legacy per-schedule locale is accepted and stripped', () => {
  const legacy = { ...sampleSchedule('fr'), locale: 'fr' }
  const r = parseScheduleJson(JSON.stringify(legacy))
  expect(r.ok).toBe(true)
  if (r.ok) expect('locale' in r.schedule).toBe(false)
  // an unknown legacy value is ignored too, not a reason to reject
  expect(parseScheduleJson(JSON.stringify({ ...legacy, locale: 'xx' })).ok).toBe(true)
})

describe('calendar settings', () => {
  const custom = {
    dayStyle: 'highlighter',
    monthsPerRow: 3,
    from: '2026-01',
    until: '2026-12',
  } as const

  test('sanitizeCalendar defaults and round-trip', () => {
    expect(sanitizeCalendar(undefined)).toEqual(DEFAULT_CALENDAR)
    expect(sanitizeCalendar({ ...custom })).toEqual(custom)
    expect(
      sanitizeCalendar({ dayStyle: 'x', monthsPerRow: 7, from: '2026-13', until: '1899-05' }),
    ).toEqual(DEFAULT_CALENDAR)
  })
  test('sanitizeCalendar falls back per field', () => {
    expect(sanitizeCalendar({ ...custom, monthsPerRow: 9 })).toEqual({ ...custom, monthsPerRow: 4 })
  })
  test('isYearMonth', () => {
    expect(isYearMonth('2199-12')).toBe(true)
    expect(isYearMonth('2200-01')).toBe(false)
    expect(isYearMonth('2026-1')).toBe(false)
    expect(isYearMonth(2026)).toBe(false)
  })
  test('sanitizeSchedule fills a missing calendar', () => {
    const { calendar: _c, ...rest } = sampleSchedule('en')
    expect(sanitizeSchedule(rest as unknown as Schedule).calendar).toEqual(DEFAULT_CALENDAR)
  })
  test('sanitizeGantt falls back to the default per field', () => {
    for (const v of [undefined, { weekLabels: 'bogus' }, 42]) {
      expect(sanitizeGantt(v)).toEqual({ weekLabels: 'month' })
    }
    expect(sanitizeGantt({ weekLabels: 'project' })).toEqual({ weekLabels: 'project' })
  })
  test('sanitizeSchedule fills a missing gantt', () => {
    const { gantt: _g, ...rest } = sampleSchedule('en')
    expect(sanitizeSchedule(rest as unknown as Schedule).gantt).toEqual({ weekLabels: 'month' })
  })
  test('parseScheduleJson accepts v1 JSON without calendar', () => {
    const { calendar: _c, ...rest } = sampleSchedule('en')
    const r = parseScheduleJson(JSON.stringify(rest))
    expect(r.ok && r.schedule.calendar).toEqual(DEFAULT_CALENDAR)
  })
  test('export then import keeps a non-default calendar', () => {
    const s = { ...sampleSchedule('en'), calendar: { ...custom } }
    const r = parseScheduleJson(JSON.stringify(s))
    expect(r.ok && r.schedule.calendar).toEqual(custom)
  })
})
