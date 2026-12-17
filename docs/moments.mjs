import { monthNames, number } from './replay.mjs?v=7'

export function duration(seconds) {
  if (seconds < 60) return seconds + 's'
  const h = Math.floor(seconds / 3600)
  return (h ? number(h) + 'h ' : '') + Math.floor((seconds % 3600) / 60) + 'm'
}

const day = 86400
const asDate = (seconds) => new Date(seconds * 1000)
const shortDate = (seconds) =>
  asDate(seconds).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

// Per-month totals only describe the streak if its boundaries enclose those
// months exactly. Steam doesn't give session timestamps for partial months.
export function streakDetails({ year, streak, streakStart, months }) {
  if (!streakStart || !streak || streak > 366) return null
  const start = asDate(streakStart)
  const end = asDate(streakStart + day * (streak - 1))
  if (start.getUTCFullYear() !== year || end.getUTCFullYear() !== year) return null
  const calendars = []
  for (let i = start.getUTCMonth(); i <= end.getUTCMonth(); i++) {
    const length = new Date(Date.UTC(year, i + 1, 0)).getUTCDate()
    calendars.push({
      name: monthNames[i],
      index: i,
      length,
      offset: new Date(Date.UTC(year, i, 1)).getUTCDay(),
      from: i === start.getUTCMonth() ? start.getUTCDate() : 1,
      to: i === end.getUTCMonth() ? end.getUTCDate() : length,
    })
  }
  const full = calendars.every((c) => c.from === 1 && c.to === c.length)
  function sum(field) {
    if (!full || calendars.some((c) => months[c.index]?.[field] == null)) return null
    return calendars.reduce((n, c) => n + months[c.index][field], 0)
  }
  return {
    calendars,
    full,
    seconds: sum('seconds'),
    sessions: sum('sessions'),
    dates: shortDate(streakStart) + ' – ' + shortDate(streakStart + day * (streak - 1)),
  }
}

function completeMonths(game) {
  return game.monthly?.reduce((sum, seconds) => sum + (seconds ?? 0), 0) === game.seconds
}

function closeFinish(game, rival) {
  const gap = game.seconds - rival?.seconds
  if (!(gap > 0 && gap < game.seconds * 0.1)) return ''
  const name = rival.name?.length <= 40 ? rival.name : 'your runner-up'
  if (completeMonths(game) && completeMonths(rival)) {
    let margin = 0,
      closest = gap,
      month
    game.monthly.forEach((v, i) => {
      margin += (v ?? 0) - (rival.monthly[i] ?? 0)
      if (v && rival.monthly[i] && margin > 0 && margin < closest) {
        closest = margin
        month = monthNames[i]
      }
    })
    if (month && closest < 3600) {
      const lead = duration(closest) + (closest >= 60 && closest % 60 ? ' ' + (closest % 60) + 's' : '')
      return `At the end of ${month}, this was just ${lead} ahead of ${name}. The final gap was ${duration(gap)}.`
    }
  }
  return `Just ${duration(gap)} separated this one from ${name}.`
}

// Choose the captions together so two titles with similar play patterns can
// highlight different facts. Neither the title nor the app ID determines the copy.
export function gameMoments(games) {
  const used = new Set()
  return games.map((game, index) => {
    const { seconds, sessions, devices = [], firstPlayed, bestRun, runStart, monthly = [] } = game
    if (!seconds) return ''
    const choices = []
    const add = (kind, text) => {
      if (text) choices.push({ kind, text })
    }
    const complete = completeMonths(game)
    const active = monthly.filter((v) => v > 0).length
    const peak = Math.max(0, ...monthly)
    const month = monthNames[monthly.indexOf(peak)]
    const avg = sessions > 1 ? duration(Math.max(1, Math.round(seconds / sessions))) : null
    const [primary, secondary] = devices

    if (index === 0) add('gap', closeFinish(game, games[1]))
    if (
      sessions > 2 &&
      primary?.sessions === sessions - 1 &&
      secondary?.sessions === 1 &&
      devices.length === 2
    ) {
      add(
        'devices',
        `All but one of your ${number(sessions)} sessions were on ${primary.name}. The other was on ${secondary.name}.`,
      )
    }
    if (
      complete &&
      monthly[0] === seconds &&
      firstPlayed &&
      asDate(firstPlayed).getUTCMonth() === 0 &&
      asDate(firstPlayed).getUTCDate() === 1
    ) {
      add(
        'firstDay',
        `You played on New Year’s Day. January alone was enough to put this one at #${index + 1}.`,
      )
    }
    if (bestRun > 1 && runStart) {
      const fromStart = firstPlayed && Math.floor(runStart / day) === Math.floor(firstPlayed / day)
      add(
        'streak',
        fromStart
          ? `You started on ${shortDate(firstPlayed)} and played ${bestRun} days in a row.`
          : `Your longest streak here started on ${shortDate(runStart)} and lasted ${bestRun} days.`,
      )
    }
    if (complete && active === 1 && sessions > 1) {
      add('singleMonth', `All ${number(sessions)} sessions fell in ${month}, averaging ${avg} each.`)
    }
    if (active === 12) add('allYear', 'You played this one every month of the year.')
    if (complete && active > 1) {
      const first = monthly.findIndex((v) => v > 0)
      const last = monthly.findLastIndex((v) => v > 0)
      const breakLength = last - first + 1 - active
      if (breakLength > 0 && active === 2)
        add('return', `You played in ${monthNames[first]}, then came back in ${monthNames[last]}.`)
      if (peak > seconds / 2)
        add(
          'concentrated',
          `You spent more time here in ${month} than in the rest of the year combined.`,
        )
      if (monthly.filter((v) => v === peak).length === 1)
        add('peak', `${month} was your busiest month for this game, with ${duration(peak)} played.`)
      add(
        'span',
        `You played in ${active} different months, from ${monthNames[first]} to ${monthNames[last]}.`,
      )
    }
    if (avg) add('average', `You averaged ${avg} each time you played.`)
    if (firstPlayed)
      add('first', `Your first session of the year with this one was on ${shortDate(firstPlayed)}.`)
    if (primary?.sessions === sessions && sessions > 1 && devices.length === 1)
      add('oneDevice', `Every session was on ${primary.name}.`)
    if (sessions === 1) add('single', 'All that playtime came from a single session.')
    if (complete && active === 1) add('month', `You spent all ${duration(seconds)} in ${month}.`)
    const behind = games[0].seconds - seconds
    if (behind > 0) add('leader', `You spent ${duration(behind)} more on your #1 game.`)
    const ahead = seconds - games[index + 1]?.seconds
    if (ahead > 0 && index > 0) add('next', `This one edged out #${index + 2} by ${duration(ahead)}.`)
    const choice = choices.find(({ kind }) => !used.has(kind))
    if (!choice) return ''
    used.add(choice.kind)
    return choice.text
  })
}
