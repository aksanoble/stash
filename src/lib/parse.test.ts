import { describe, expect, it } from 'vitest'
import { parseQuickAdd } from './parse'
import { nextOccurrence } from './recurrence'

const ref = new Date(2026, 11, 9, 10, 0)
const q = (s: string, projects: string[] = []) => parseQuickAdd(s, projects, ref)

describe('one-off dates', () => {
  it.each([
    ['Buy milk today', '2026-12-09', null],
    ['Buy milk tod', '2026-12-09', null],
    ['Buy milk tomorrow', '2026-12-10', null],
    ['Buy milk tom', '2026-12-10', null],
    ['Buy milk tomorrow at 5pm', '2026-12-10', '17:00'],
    ['Buy milk tom 5pm', '2026-12-10', '17:00'],
    ['Buy milk friday', '2026-12-11', null],
    ['Buy milk in 3 days', '2026-12-12', null],
    ['Buy milk jan 27', '2027-01-27', null],
    ['Buy milk next week', '2026-12-14', null],
    ['Buy milk end of month', '2026-12-31', null],
    ['Buy milk this weekend', '2026-12-12', null],
    ['Buy milk 6pm', '2026-12-09', '18:00'],
    ['Buy milk at 9am', '2026-12-10', '09:00'],
  ])('%s', (input, due, time) => {
    const r = q(input)
    expect(r.title).toBe('Buy milk')
    expect(r.due).toBe(due)
    expect(r.time).toBe(time)
  })

  it('leaves names like Tom alone', () => {
    const r = q('Call Tom')
    expect(r.title).toBe('Call Tom')
    expect(r.due).toBeNull()
  })
})

describe('recurring', () => {
  it.each([
    ['Standup every day', 'daily', 1, '2026-12-09'],
    ['Standup daily', 'daily', 1, '2026-12-09'],
    ['Standup every weekday', 'weekly', 1, '2026-12-09'],
    ['Standup every monday', 'weekly', 1, '2026-12-14'],
    ['Standup every mon, fri', 'weekly', 1, '2026-12-11'],
    ['Standup every other week', 'weekly', 2, '2026-12-09'],
    ['Standup every 3 days', 'daily', 3, '2026-12-09'],
    ['Standup every 15th', 'monthly', 1, '2026-12-15'],
    ['Standup every last day', 'monthly', 1, '2026-12-31'],
    ['Standup every 3rd friday', 'monthly', 1, '2026-12-18'],
    ['Standup every jan 27', 'yearly', 1, '2027-01-27'],
    ['Standup every quarter', 'monthly', 3, '2026-12-09'],
  ])('%s', (input, freq, interval, due) => {
    const r = q(input)
    expect(r.title).toBe('Standup')
    expect(r.recurrence?.freq).toBe(freq)
    expect(r.recurrence?.interval).toBe(interval)
    expect(r.due).toBe(due)
  })

  it('parses time and start', () => {
    const r = q('Gym every mon at 7am starting jan 5')
    expect(r.title).toBe('Gym')
    expect(r.time).toBe('07:00')
    expect(r.due).toBe('2027-01-11')
  })

  it('every! is completion based', () => {
    const r = q('Water plants every! 3 days')
    expect(r.recurrence?.fromCompletion).toBe(true)
    expect(nextOccurrence(r.recurrence!, '2026-12-09', '2026-12-11')).toBe('2026-12-14')
  })

  it('every is schedule based and skips overdue', () => {
    const r = q('Pay rent every day')
    expect(nextOccurrence(r.recurrence!, '2026-12-01', '2026-12-09')).toBe('2026-12-10')
    const w = q('Review every monday')
    expect(nextOccurrence(w.recurrence!, '2026-12-14', '2026-12-15')).toBe('2026-12-21')
  })

  it('after N days', () => {
    const r = q('Haircut after 30 days')
    expect(r.recurrence?.fromCompletion).toBe(true)
    expect(r.recurrence?.interval).toBe(30)
  })

  it('until ends recurrence', () => {
    const r = q('Pills every day until dec 12')
    expect(nextOccurrence(r.recurrence!, '2026-12-12', '2026-12-12')).toBeNull()
  })
})

describe('tokens', () => {
  it('project, priority and date', () => {
    const r = q('Ship release #Work p1 tomorrow', ['Work'])
    expect(r).toMatchObject({ title: 'Ship release', projectName: 'Work', priority: 1, due: '2026-12-10' })
  })

  it('multi-word existing project', () => {
    const r = q('Plan trip #Side Projects friday', ['Side Projects'])
    expect(r.projectName).toBe('Side Projects')
    expect(r.title).toBe('Plan trip')
  })

  it('partial name matches an existing project', () => {
    expect(q('Read #boo', ['Work', 'Books'])).toMatchObject({ title: 'Read', projectName: 'Books' })
    expect(q('Call #proj', ['Side Projects'])).toMatchObject({ title: 'Call', projectName: 'Side Projects' })
    expect(q('Ship #ork', ['Work'])).toMatchObject({ title: 'Ship', projectName: 'Work' })
  })

  it('prefers a prefix match over a substring match', () => {
    expect(q('x #wo', ['Homework', 'Work']).projectName).toBe('Work')
  })

  it('unknown project creates nothing and stays in the title', () => {
    expect(q('Read #zzz', ['Work'])).toMatchObject({ title: 'Read #zzz', projectName: null })
  })
})

describe('picker recurrences re-parse to the same rule', () => {
  it.each([
    ['every day', 'daily', 1],
    ['every wednesday', 'weekly', 1],
    ['every weekday', 'weekly', 1],
    ['every 9th', 'monthly', 1],
    ['every dec 9', 'yearly', 1],
    ['every! 2 weeks', 'weekly', 2],
    ['every 3 months until 31 Dec 2027', 'monthly', 3],
  ])('%s', (text, freq, interval) => {
    const r = q(`Task ${text}`)
    expect(r.title).toBe('Task')
    expect(r.recurrence?.freq).toBe(freq)
    expect(r.recurrence?.interval).toBe(interval)
  })
})
