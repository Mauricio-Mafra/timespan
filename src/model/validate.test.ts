import { PALETTE } from './palette'
import { sampleSchedule, stressSchedules } from './samples'
import { parseScheduleJson, renderableSchedule, validateSchedule } from './validate'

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
