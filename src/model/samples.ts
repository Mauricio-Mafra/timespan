import { PALETTE } from './palette'
import type { Locale, Phase, Schedule } from './types'
import { DEFAULT_CALENDAR, DEFAULT_GANTT } from './validate'

const UPDATED = '2026-12-24T12:00:00.000Z'

const NAMES: Record<Locale, { title: string; phases: string[]; tasks: string[]; mvp: string }> = {
  'pt-BR': {
    title: 'Projeto de exemplo',
    phases: ['Descoberta', 'Design', 'Desenvolvimento', 'Lançamento'],
    tasks: ['Back-end', 'Front-end', 'Testes em paralelo'],
    mvp: 'MVP',
  },
  en: {
    title: 'Sample project',
    phases: ['Discovery', 'Design', 'Development', 'Launch'],
    tasks: ['Back end', 'Front end', 'Parallel testing'],
    mvp: 'MVP',
  },
  es: {
    title: 'Proyecto de ejemplo',
    phases: ['Descubrimiento', 'Diseño', 'Desarrollo', 'Lanzamiento'],
    tasks: ['Back-end', 'Front-end', 'Pruebas en paralelo'],
    mvp: 'MVP',
  },
  fr: {
    title: 'Projet exemple',
    phases: ['Découverte', 'Conception', 'Développement', 'Lancement'],
    tasks: ['Back-end', 'Front-end', 'Tests en parallèle'],
    mvp: 'MVP',
  },
}

export function sampleSchedule(locale: Locale): Schedule {
  const n = NAMES[locale]
  const ranges: [string, string][] = [
    ['2026-09-14', '2026-09-25'],
    ['2026-09-26', '2026-10-10'],
    ['2026-10-11', '2026-11-14'],
    ['2026-11-15', '2026-12-04'],
  ]
  const phases: Phase[] = ranges.map(([start, end], i) => ({
    id: `sample-phase-${i + 1}`,
    name: n.phases[i] ?? '',
    start,
    end,
    color: PALETTE[i] ?? '#000000',
    tasks: [],
  }))
  const dev = phases[2]
  if (dev) {
    dev.tasks = [
      { id: 'sample-task-1', name: n.tasks[0] ?? '', start: '2026-10-11', end: '2026-10-28' },
      { id: 'sample-task-2', name: n.tasks[1] ?? '', start: '2026-10-29', end: '2026-11-14' },
      // deliberately parallel with both tasks above
      { id: 'sample-task-3', name: n.tasks[2] ?? '', start: '2026-10-20', end: '2026-11-05' },
    ]
  }
  return {
    version: 1,
    id: 'sample-schedule',
    title: n.title,
    phases,
    milestones: [{ id: 'sample-milestone-1', name: n.mvp, date: '2026-11-14' }],
    calendar: { ...DEFAULT_CALENDAR },
    gantt: { ...DEFAULT_GANTT },
    updatedAt: UPDATED,
  }
}

function base(
  id: string,
  title: string,
  phases: Phase[],
  milestones: Schedule['milestones'],
): Schedule {
  return {
    version: 1,
    id,
    title,
    phases,
    milestones,
    calendar: { ...DEFAULT_CALENDAR },
    gantt: { ...DEFAULT_GANTT },
    updatedAt: UPDATED,
  }
}

const color = (i: number) => PALETTE[i % PALETTE.length] ?? '#000000'

const long = (s: string) =>
  `${s} with an intentionally very long name to stress label wrapping and truncation`

export const stressSchedules: Record<'overlap' | 'yearBoundary' | 'longNames' | 'empty', Schedule> =
  {
    overlap: base(
      'stress-overlap',
      'Overlap',
      [
        {
          id: 'overlap-phase-1',
          name: 'Alpha',
          start: '2026-09-14',
          end: '2026-09-30',
          color: color(0),
          tasks: [],
        },
        {
          id: 'overlap-phase-2',
          name: 'Beta',
          start: '2026-09-24',
          end: '2026-10-10',
          color: color(1),
          tasks: [],
        },
        {
          id: 'overlap-phase-3',
          name: 'Gamma',
          start: '2026-09-26',
          end: '2026-10-05',
          color: color(2),
          tasks: [],
        },
      ],
      [],
    ),
    yearBoundary: base(
      'stress-year-boundary',
      'Year boundary',
      [
        {
          id: 'year-phase-1',
          name: 'Autumn',
          start: '2026-11-20',
          end: '2026-12-31',
          color: color(0),
          tasks: [{ id: 'year-task-1', name: 'Prep', start: '2026-11-20', end: '2026-12-15' }],
        },
        {
          id: 'year-phase-2',
          name: 'Winter',
          start: '2027-01-01',
          end: '2027-02-10',
          color: color(1),
          tasks: [{ id: 'year-task-2', name: 'Execute', start: '2027-01-05', end: '2027-02-01' }],
        },
      ],
      [{ id: 'year-milestone-1', name: 'New year', date: '2027-01-01' }],
    ),
    longNames: base(
      'stress-long-names',
      long('Schedule title'),
      Array.from({ length: 8 }, (_, i): Phase => {
        const start = `2026-${String(9 + Math.floor(i / 3)).padStart(2, '0')}-${String(1 + (i % 3) * 9).padStart(2, '0')}`
        const end = `2026-${String(9 + Math.floor(i / 3)).padStart(2, '0')}-${String(9 + (i % 3) * 9).padStart(2, '0')}`
        return {
          id: `long-phase-${i + 1}`,
          name: long(`Phase ${i + 1}`),
          start,
          end,
          color: color(i),
          tasks: [{ id: `long-task-${i + 1}`, name: long(`Task ${i + 1}`), start, end }],
        }
      }),
      [{ id: 'long-milestone-1', name: long('Milestone'), date: '2026-10-15' }],
    ),
    empty: base('stress-empty', '', [], []),
  }
