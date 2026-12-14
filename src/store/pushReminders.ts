import { todosOn } from './familyTodos'
import { classOccurrences, classTime } from './classSchedule'
import { peopleOf, type AppData } from './model'
import { schoolDay } from './schoolCalendar'
import { changeDetail, changeTitle, schoolChanges } from './schoolHeadsUp'
import { careMeters, pantry } from './konoCare'
import { shellId } from './konoPet'
import { shiftAt, shiftMinutes, shiftsOn } from './workShifts'
import { kidPlans, kidPlanView } from './familyPlans'

/** The next week of lock-screen reminders for the active plan, worked out on the person's own device
 * (so times are in their time zone) and handed to KONO's server queue (migration 0008):
 * - 6:55 AM on Mondays: the week ahead, everything due through Sunday
 * - 7:00 AM: what's due today (assignments and exams), one summary
 * - 7:00 PM: exams and tests tomorrow
 * - 7:05 PM: assignments due tomorrow that aren't done yet
 * - parent mode, 6:00 PM on Sundays: the family's week ahead, per kid (kids' own plans included)
 * - parent mode, 7:15 PM: a kid with their own plan has a test tomorrow
 * - 7:30 PM, rotating schools: which day tomorrow is and its first class, or that there's no school
 * - 6:30 PM a week before a school day off or early release; for other schools, 7:30 PM the evening before too
 * - 15 minutes before each class, and at the start of each planned study block and Plan-my-week session
 * - parent mode with family reminders on: 15 minutes before each timed event
 * - KONO's notes (on unless turned off in Settings › Notifications), 4:30 PM, at most one a day for the
 *   next three days, good news only: a snack earned from finished work is waiting (or, every third day
 *   or so, that KONO found a seashell). Never "hungry" or "misses you": see KONO's promises in Settings.
 * - 7:10 PM before a long work shift (4 hours or more), when something is due that day or the next:
 *   the shift, and what's due, so there's time to get a head start
 * Nothing arrives during a work shift: a reminder that would is sent when the shift ends.
 * Past times are skipped; the list is capped so a busy week can't flood anyone. Each device builds its
 * own list from the plan open on it, so a kid's iPad on the kid's plan gets the kid's reminders. */
export type Reminder = { sendAt: string; title: string; body: string; tag: string }

const MAX = 200
const pad = (n: number) => String(n).padStart(2, '0')
const dateOf = (d: Date) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate())
const at = (date: string, clock: string, minusMinutes = 0) => { const d = new Date(date + 'T' + clock + ':00'); d.setMinutes(d.getMinutes() - minusMinutes); return d }
const list = (titles: string[]) => titles.slice(0, 4).join(', ') + (titles.length > 4 ? ', …' : '')
const cut = (s: string, n: number) => s.length > n ? s.slice(0, n - 1) + '…' : s

/** "15 min", "1 hr", "1 day": how long before an event its reminder comes. */
export const remindLabel = (m: number) => m >= 1440 && m % 1440 === 0 ? (m / 1440 === 1 ? '1 day' : m / 1440 + ' days') : m >= 60 && m % 60 === 0 ? (m / 60 === 1 ? '1 hr' : m / 60 + ' hr') : m + ' min'
const clockBefore = (clock: string, mins: number) => { const t = Math.max(0, Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5)) - mins); return pad(Math.floor(t / 60)) + ':' + pad(t % 60) }

/** 9:30 PM to 6:30 AM: no study or KONO pushes (see KONO's promises in Settings). */
export const QUIET_FROM = 21 * 60 + 30, QUIET_TO = 6 * 60 + 30
export const inQuietHours = (d: Date) => { const m = d.getHours() * 60 + d.getMinutes(); return m >= QUIET_FROM || m < QUIET_TO }
export function buildReminders(data: AppData, now: Date, days = 7): Reminder[] {
  // On a kid's device, the family plan's things for them count too (practices, appointments, tests).
  if (data.profiles.find(p => p.id === data.activeProfileId)?.kidId) data = kidPlanView(data, data.activeProfileId).data
  // Turning reminders on for a device is the opt-in, so the in-app reminder toggle doesn't gate these.
  const profileId = data.activeProfileId, settings = data.settings
  // A kid's own plan is a student plan: no family reminders in it, whatever the account's setting.
  const parentMode = settings.parentMode === true && !data.profiles.find(p => p.id === profileId)?.kidId
  const kidOwn = parentMode ? kidPlans(data, profileId) : []
  const out: Reminder[] = []
  const add = (time: Date, title: string, body: string, tag: string) => {
    const shift = shiftAt(data, time), when = shift ? at(shift.date, shift.end) : time
    // Quiet hours (KONO's promises): no study nudges between 9:30 PM and 6:30 AM. Class and event
    // reminders still come, since those are times someone chose.
    if (!/^(class|event|fam-event|rotation)-/.test(tag) && inQuietHours(when)) return
    if (when > now) out.push({ sendAt: when.toISOString(), title: cut(title, 120), body: cut(body, 300), tag: cut(tag, 120) })
  }
  const tasks = data.tasks.filter(t => t.profileId === profileId && !t.done), exams = data.exams.filter(e => e.profileId === profileId && !e.done)
  const subject = (id: string) => data.subjects.find(s => s.id === id)?.name
  for (let i = 0; i < days; i++) {
    const day = new Date(now); day.setDate(now.getDate() + i)
    const date = dateOf(day), next = new Date(day); next.setDate(day.getDate() + 1)
    if (day.getDay() === 1) {
      // Monday morning: the whole week at a glance, so nothing due on Thursday is a surprise.
      const sunday = new Date(day); sunday.setDate(day.getDate() + 6)
      const last = dateOf(sunday), inWeek = (d: string) => d >= date && d <= last
      const weekday = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short' })
      const weekTasks = tasks.filter(t => inWeek(t.due)), weekExams = exams.filter(e => inWeek(e.due))
      const items = [...weekTasks, ...weekExams].sort((a, b) => a.due.localeCompare(b.due)).map(x => x.title + ' (' + weekday(x.due) + ')')
      const count = (n: number, one: string, many: string) => n ? n + ' ' + (n === 1 ? one : many) : ''
      if (items.length) add(at(date, '06:55'), 'This week: ' + [count(weekTasks.length, 'assignment', 'assignments'), count(weekExams.length, 'exam', 'exams')].filter(Boolean).join(', '), list(items), 'week-' + date)
    }
    const due = [...tasks.filter(t => t.due === date).map(t => t.title), ...exams.filter(e => e.due === date).map(e => e.title)]
    if (due.length) add(at(date, '07:00'), due.length === 1 ? 'Due today: ' + due[0] : due.length + ' things due today', list(due), 'due-' + date)
    // Family to-dos with today as their day (a repeating one on each of its turns), in the morning.
    const chores = todosOn(data, profileId, date).map(t => t.title)
    if (chores.length) add(at(date, '08:00'), chores.length === 1 ? 'To-do today: ' + chores[0] : chores.length + ' to-dos today', list(chores), 'todo-' + date)
    const tomorrow = exams.filter(e => e.due === dateOf(next))
    if (tomorrow.length) add(at(date, '19:00'), tomorrow.length === 1 ? 'Tomorrow: ' + tomorrow[0].title : tomorrow.length + ' exams or tests tomorrow', tomorrow.length === 1 ? (subject(tomorrow[0].subjectId) ?? 'Good luck — a little review tonight helps.') : list(tomorrow.map(e => e.title)), 'exam-' + date)
    // Homework the night before: still-open assignments due tomorrow (done ones drop off when the queue is rebuilt).
    // The evening before a long shift: what's due around it, while there's still time tonight.
    const shifts = shiftsOn(data, dateOf(next)), after = new Date(next); after.setDate(next.getDate() + 1)
    if (shifts.reduce((sum, s) => sum + shiftMinutes(s), 0) >= 240) {
      const soon = [...tasks, ...exams].filter(x => x.due === dateOf(next) || x.due === dateOf(after)).map(x => x.title)
      if (soon.length) add(at(date, '19:10'), 'Long shift tomorrow 💼', shifts.map(s => s.job + ' ' + classTime(s.start) + '–' + classTime(s.end)).join(', ') + '. Due by ' + after.toLocaleDateString(undefined, { weekday: 'short' }) + ': ' + list(soon) + '. A head start tonight helps.', 'shift-' + dateOf(next))
    }
    const homework = tasks.filter(t => t.due === dateOf(next))
    if (homework.length) add(at(date, '19:05'), homework.length === 1 ? 'Due tomorrow: ' + homework[0].title : homework.length + ' assignments due tomorrow', homework.length === 1 ? (subject(homework[0].subjectId) ?? 'Still open. A few minutes tonight gets it done.') : list(homework.map(t => t.title)), 'homework-' + date)
    // Parent mode: Sunday evening, what each kid has coming up Monday–Sunday (untagged work counts as the family's).
    if (parentMode) for (const { kid, plan } of kidOwn) {
      const tests = data.exams.filter(e => e.profileId === plan.id && !e.done && e.due === dateOf(next))
      if (tests.length) add(at(date, '19:15'), (kid.emoji ? kid.emoji + ' ' : '') + kid.name + (tests.length === 1 ? ' has a test tomorrow' : ' has ' + tests.length + ' tests tomorrow'), list(tests.map(e => e.title)), 'kid-test-' + kid.id + '-' + date)
    }
    if (parentMode && day.getDay() === 0) {
      const first = dateOf(next), last = new Date(next); last.setDate(next.getDate() + 6)
      const inWeek = (d: string) => d >= first && d <= dateOf(last)
      const weekday = (d: string) => new Date(d + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'short' })
      const borrowed = <T extends { profileId: string; done: boolean }>(list: T[]) => kidOwn.flatMap(({ kid, plan }) => list.filter(x => x.profileId === plan.id && !x.done).map(x => ({ ...x, kidId: kid.id })))
      const items = [...[...tasks, ...borrowed(data.tasks)].filter(t => inWeek(t.due)).map(t => ({ ...t, exam: false })), ...[...exams, ...borrowed(data.exams)].filter(e => inWeek(e.due)).map(e => ({ ...e, exam: true }))]
      if (items.length) {
        const kids = data.kids.filter(k => k.profileId === profileId)
        const who = (kidId?: string) => kids.find(k => k.id === kidId)
        const groups = [...kids.map(k => ({ name: (k.emoji ? k.emoji + ' ' : '') + k.name, list: items.filter(i => peopleOf(i).includes(k.id)) })), { name: kids.length ? 'Everyone' : '', list: items.filter(i => !peopleOf(i).some(id => who(id))) }].filter(g => g.list.length)
        const tests = items.filter(i => i.exam).sort((a, b) => a.due.localeCompare(b.due)).map(i => i.title + ' (' + weekday(i.due) + ')')
        const counts = groups.map(g => (g.name ? g.name + ': ' : '') + g.list.length + ' due').join(' · ')
        add(at(date, '18:00'), 'Family week ahead', counts + (tests.length ? ' · Tests: ' + list(tests) : ''), 'family-week-' + date)
      }
    }
    // School days off and early releases: a week ahead so there's time to plan, and the evening before
    // (rotating schools already get both from the 7:30 PM line below: "No school tomorrow", "Tomorrow is Day 3 · Early release").
    const weekOut = new Date(day); weekOut.setDate(day.getDate() + 7)
    for (const c of schoolChanges(data, profileId, dateOf(weekOut), dateOf(weekOut))) add(at(date, '18:30'), 'Next week: ' + changeTitle(c), changeDetail(c) || 'From your school calendar.', 'school-week-' + c.key)
    for (const c of schoolChanges(data, profileId, dateOf(next), dateOf(next))) {
      const season = data.studySeasons.find(s => c.key.startsWith(s.id + ':'))
      if (season?.school?.pattern !== 'weekly') continue
      add(at(date, '19:30'), c.kind === 'off' ? (c.days > 1 ? 'No school tomorrow through ' + new Date(c.end + 'T12:00:00').toLocaleDateString(undefined, { weekday: 'long' }) : 'No school tomorrow') : 'Early release tomorrow', changeDetail(c) || 'From your school calendar.', 'school-eve-' + c.key)
    }
    // A rotating school (Day 1–7, A/E…): nobody can work out tomorrow's day in their head, so say it the evening before.
    for (const s of data.studySeasons.filter(s => s.profileId === profileId && s.active && s.school && s.school.pattern !== 'weekly')) {
      const day2 = dateOf(next), t = schoolDay(s, day2)
      if (!t) continue
      if (t.closed) {
        // Only a day off that would have been a school day: weekends and summer need no reminder.
        if (t.exception && s.school!.weekdays.includes(next.getDay()) && day2 <= s.school!.lastClassDate) add(at(date, '19:30'), 'No school tomorrow', t.exception.label || s.school!.name, 'rotation-' + s.id + '-' + date)
        continue
      }
      if (!t.cycleDay) continue
      const first = classOccurrences(data, day2).filter(c => c.season.id === s.id && c.block.kind === 'study' && !c.timePending).map(c => ({ c, start: c.displayStart ?? c.block.start })).sort((a, b) => a.start.localeCompare(b.start))[0]
      add(at(date, '19:30'), 'Tomorrow is ' + t.cycleDay + (t.special && t.exception ? ' · ' + t.exception.label : ''), first ? 'First class: ' + first.c.block.label + ' at ' + classTime(first.start) : s.school!.name, 'rotation-' + s.id + '-' + date)
    }
    for (const c of classOccurrences(data, date)) {
      const start = c.displayStart ?? c.block.start
      if (c.timePending || c.block.kind === 'break' || c.block.skippedDates?.includes(date) || !start) continue
      add(at(date, start, 15), (c.block.kind === 'study' ? 'Class in 15 min: ' : 'In 15 min: ') + c.block.label, [classTime(start), c.block.location].filter(Boolean).join(' · '), 'class-' + c.block.id + '-' + date)
    }
    for (const t of tasks.filter(t => t.due === date && t.plannedTime)) add(at(date, t.plannedTime!), 'Time to start: ' + t.title, t.estimatedMinutes ? `Planned for about ${t.estimatedMinutes} minutes.` : 'This is the time you planned for it.', 'block-' + t.id)
    for (const e of data.calendarEvents.filter(e => e.profileId === profileId && !e.done && e.date === date && e.time && e.planFor)) add(at(date, e.time!), 'Study time: ' + e.title, [e.endTime ? classTime(e.time!) + '–' + classTime(e.endTime) : classTime(e.time!), e.notes.split('\n')[0]].filter(Boolean).join(' · '), 'study-' + e.id)
    // Every timed event: its own "Remind me" (EntryEditor), 15 minutes before unless it says otherwise; off is -1.
    for (const e of data.calendarEvents.filter(e => e.profileId === profileId && !e.done && e.date === date && e.time && !e.planFor && e.remind !== -1)) {
      const before = e.remind ?? 15, leave = e.travelMinutes ? 'Leave by ' + classTime(clockBefore(e.time!, e.travelMinutes)) : ''
      add(at(date, e.time!, before), (before === 0 ? 'Now: ' : 'In ' + remindLabel(before) + ': ') + e.title, [classTime(e.time!) + (e.endTime ? '–' + classTime(e.endTime) : ''), e.location, leave].filter(Boolean).join(' · '), 'event-' + e.id)
    }
  }
  // KONO's notes: worked out from the care log alone, so they can be looked ahead.
  const care = data.konoCare?.[profileId]?.log ?? []
  if (settings.konoNotes !== false && care.length) {
    const ownTasks = data.tasks.filter(t => t.profileId === profileId)
    for (let i = 0; i < 3; i++) {
      const day = new Date(now); day.setDate(now.getDate() + i)
      const when = at(dateOf(day), '16:30'), meters = careMeters(care, ownTasks, when)
      if (meters.asleep) continue
      // Good news only (KONO's promises: no guilt, no "KONO misses you"). A snack from finished work
      // that's still in the tray, or, every third day or so, a seashell (store/konoPet › the day's seashell).
      const earned = pantry(ownTasks, care, when).length
      if (earned) add(when, 'A snack is ready for KONO 🍙', 'You earned it with your finished work. Stop by whenever you like.', 'kono-' + dateOf(day))
      else if (Number(dateOf(day).slice(8)) % 3 === 0 && !care.some(e => e.id === shellId(dateOf(day)))) add(when, 'KONO found a seashell 🐚', 'It’s waiting for you on the beach. Open KONO’s corner › Today to pick it up.', 'kono-' + dateOf(day))
    }
  }
  return out.sort((a, b) => a.sendAt.localeCompare(b.sendAt)).slice(0, MAX)
}
