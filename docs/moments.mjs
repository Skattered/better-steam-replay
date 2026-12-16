import { monthNames, number } from './replay.mjs?v=4'

export function duration(seconds) {
  if (seconds < 60) return seconds + 's'
  const h = Math.floor(seconds / 3600)
  return (h ? number(h) + 'h ' : '') + Math.floor((seconds % 3600) / 60) + 'm'
}

// Equatorial circumference in miles, rounded to the nearest mile.
export function worldLaps(seconds, mph) {
  const miles = Math.round((seconds * mph) / 3600)
  const laps = Math.floor(miles / 24901)
  return { miles, laps, remaining: miles % 24901 }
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

export function gameMoment(game, runnerUp) {
  const { seconds, sessions, deckSessions, windowsSessions, firstPlayed, bestRun, runStart, monthly } =
    game
  const gap = seconds - runnerUp?.seconds
  if (gap > 0 && gap < seconds * 0.1) {
    const rival = runnerUp.name
    const complete =
      game.monthly?.reduce((s, v) => s + (v ?? 0), 0) === seconds &&
      runnerUp.monthly?.reduce((s, v) => s + (v ?? 0), 0) === runnerUp.seconds
    if (complete) {
      let margin = 0,
        closest = gap,
        month
      monthly.forEach((v, i) => {
        margin += (v ?? 0) - (runnerUp.monthly[i] ?? 0)
        if (v && runnerUp.monthly[i] && margin > 0 && margin < closest) {
          closest = margin
          month = monthNames[i]
        }
      })
      if (month && closest < 3600) {
        const lead =
          duration(closest) + (closest >= 60 && closest % 60 ? ' ' + (closest % 60) + 's' : '')
        return (
          'At the end of ' +
          month +
          ', the lead over ' +
          rival +
          ' was just ' +
          lead +
          '. The final gap was ' +
          duration(gap) +
          '.'
        )
      }
    }
    return 'A photo finish. ' + rival + ' finished just ' + duration(gap) + ' behind.'
  }
  if (sessions > 10 && deckSessions === sessions - 1 && windowsSessions === 1) {
    return 'Your Steam Deck got ' + number(deckSessions) + ' sessions. Windows got one.'
  }
  if (monthly?.[0] === seconds && firstPlayed && asDate(firstPlayed).getUTCDate() === 1) {
    return 'You fired it up on New Year’s Day. January alone earned it a spot in your top five.'
  }
  if (
    bestRun > 1 &&
    runStart &&
    firstPlayed &&
    Math.floor(runStart / day) === Math.floor(firstPlayed / day)
  ) {
    return (
      'You started ' +
      (game.id === 1588550 ? 'climbing ' : '') +
      'on ' +
      shortDate(firstPlayed) +
      ' and kept going for ' +
      bestRun +
      ' days straight.'
    )
  }
  if (!monthly) return ''
  const peak = Math.max(...monthly)
  if (peak <= 0) return ''
  const month = monthNames[monthly.indexOf(peak)]
  if (peak === seconds && sessions > 1)
    return 'A one-month obsession. All ' + number(sessions) + ' sessions happened in ' + month + '.'
  return month + ' was your biggest month here, with ' + duration(peak) + ' played.'
}
