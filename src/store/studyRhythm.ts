import { addDays } from './studyScheduler'

/** The study rhythm: a forgiving stand-in for a days-in-a-row streak (KONO's promises: no streak to
 * lose). A study day is a day with something finished (sanctuary completionDates). The goal is
 * WEEK_TARGET study days in a week, Monday to Sunday, so rest days are built in, and the lifetime
 * count of study days only ever goes up. */
export const WEEK_TARGET = 4
/** Lifetime study-day counts worth a small celebration. */
export const STUDY_DAY_MILESTONES = [10, 25, 50, 100, 150, 200, 300, 365, 500]

export type Rhythm = { thisWeek: number; target: number; met: boolean; lifetime: number; weekDays: { date: string; studied: boolean }[] }

export const mondayOf = (day: string) => addDays(day, -((new Date(day + 'T12:00:00').getDay() + 6) % 7))
export const studied = (completionDates: Record<string, number>, day: string) => (completionDates[day] ?? 0) > 0

export function studyRhythm(completionDates: Record<string, number>, today: string): Rhythm {
  const monday = mondayOf(today)
  const weekDays = Array.from({ length: 7 }, (_, i) => { const date = addDays(monday, i); return { date, studied: date <= today && studied(completionDates, date) } })
  const thisWeek = weekDays.filter(d => d.studied).length
  const lifetime = Object.keys(completionDates).filter(d => d <= today && studied(completionDates, d)).length
  return { thisWeek, target: WEEK_TARGET, met: thisWeek >= WEEK_TARGET, lifetime, weekDays }
}

/** Study days in each Monday-to-Sunday week (by Monday), for stickers. */
export function bestWeek(completionDates: Record<string, number>, keep: (day: string) => boolean = () => true) {
  const weeks = new Map<string, number>()
  for (const d of Object.keys(completionDates)) if (studied(completionDates, d) && keep(d)) weeks.set(mondayOf(d), (weeks.get(mondayOf(d)) ?? 0) + 1)
  return Math.max(0, ...weeks.values())
}

/** What finishing something now adds to the rhythm: the first finish of a day is a new study day, which
 * can complete the week's rhythm or reach a lifetime milestone. */
export function rhythmMoment(completionDates: Record<string, number>, today: string): { newDay: boolean; weekMet: boolean; lifetime: number; milestone: boolean } {
  const before = studyRhythm(completionDates, today)
  if (studied(completionDates, today)) return { newDay: false, weekMet: false, lifetime: before.lifetime, milestone: false }
  const lifetime = before.lifetime + 1
  return { newDay: true, weekMet: before.thisWeek + 1 === WEEK_TARGET, lifetime, milestone: STUDY_DAY_MILESTONES.includes(lifetime) }
}

export const rhythmLabel = (r: Pick<Rhythm, 'thisWeek' | 'target'>) => r.thisWeek + '/' + r.target + ' days this week'
