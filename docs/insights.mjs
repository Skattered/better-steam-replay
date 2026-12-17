// Time-based comparisons only use exact seconds. A missing month or a truncated
// monthly list must never turn into a claim that someone stopped playing.
const sum = (values) => values.reduce((a, b) => a + b, 0)
const valid = (n) => Number.isSafeInteger(n) && n >= 0
const list = (v) => (Array.isArray(v) ? v : [])
const ordered = (a, b) => b.seconds - a.seconds || a.id - b.id

export function libraryFrom(raw, replay, platformKeys) {
  const summaries = new Map(list(raw.game_summary).map((g) => [g?.appid, g]))
  const annual = new Map(replay.games.map((g) => [g.id, g]))
  const games = replay.playedIds.map((id) => {
    const g = summaries.get(id)
    return {
      id,
      monthly: Array(12).fill(null),
      seconds: annual.get(id)?.seconds ?? null,
      sessions: valid(g?.total_sessions) ? g.total_sessions : (annual.get(id)?.sessions ?? null),
      demo: g?.demo,
      fresh: g?.new_this_year,
    }
  })
  const byId = new Map(games.map((g) => [g.id, g]))
  const months = Array(12).fill(null)
  for (const report of list(raw.months)) {
    const date = new Date(report?.rtime_month * 1000),
      i = date.getUTCMonth()
    if (date.getUTCFullYear() !== replay.year || !replay.months[i]) continue
    const { seconds } = replay.months[i]
    const entries = []
    let invalid = false
    for (const row of list(report.appid)) {
      const game = byId.get(row?.appid)
      const time = row?.stats?.total_playtime_seconds
      if (!game || !valid(time) || game.monthly[i] !== null) {
        invalid = true
        continue
      }
      game.monthly[i] = time
      if (time) entries.push({ game, seconds: time })
    }
    entries.sort((a, b) => b.seconds - a.seconds || a.game.id - b.game.id)
    const complete = !invalid && sum(entries.map((e) => e.seconds)) === seconds
    const platforms = {}
    for (const [key, label] of Object.entries(platformKeys)) {
      const value = report.relative_monthly_stats?.[key + '_playtime_percentagex100']
      if (valid(value) && value <= 10000 && value > 0) platforms[label] = value / 100
    }
    months[i] = { index: i, seconds, entries, complete, platforms }
  }
  const complete =
    months.some(Boolean) &&
    months.every((m) => !m || m.complete) &&
    sum(months.map((m) => m?.seconds ?? 0)) === replay.seconds &&
    games.every((g) => g.seconds == null || sum(g.monthly) === g.seconds)
  if (complete) for (const game of games) game.seconds = sum(game.monthly)
  const ranked = games.filter((g) => g.seconds > 0).sort(ordered)
  return { games, months, ranked, complete }
}

export function analyze({ games, months, ranked, complete }) {
  const winners = months.map((m) => {
    if (!m?.complete || !m.entries.length) return null
    const best = m.entries[0]
    return {
      ...best,
      index: m.index,
      share: (100 * best.seconds) / m.seconds,
      tied: m.entries[1]?.seconds === best.seconds,
    }
  })
  const obsession = winners
    .filter((w) => w && !w.tied)
    .sort((a, b) => b.share - a.share || b.seconds - a.seconds)[0]
  // Choose a meaningful close call near the top of the table. Ignore tiny
  // differences between quick trials at the bottom of a large library.
  let finish
  for (let i = 1; i < Math.min(20, ranked.length); i++) {
    const a = ranked[i - 1],
      b = ranked[i],
      gap = a.seconds - b.seconds
    if (b.seconds < 3600 || gap > a.seconds * 0.1) continue
    if (!finish || gap < finish.gap) finish = { a, b, gap, rank: i }
  }
  let comeback
  if (complete)
    for (const game of ranked) {
      let from = -1
      game.monthly.forEach((time, to) => {
        if (!time) return
        const gap = to - from - 1
        if (from >= 0 && gap >= 1 && (!comeback || gap > comeback.gap))
          comeback = { game, from, to, gap }
        from = to
      })
    }
  const profile = {}
  if (games.length) {
    if (games.every((g) => valid(g.sessions)))
      profile.single = games.filter((g) => g.sessions === 1).length
    if (games.every((g) => typeof g.fresh === 'boolean'))
      profile.newGames = games.filter((g) => g.fresh).length
    if (complete) {
      profile.oneMonth = games.filter((g) => g.monthly.filter(Boolean).length === 1).length
      profile.short = ranked.filter((g) => g.seconds < 900).length
      if (games.every((g) => typeof g.demo === 'boolean'))
        profile.demoTime = sum(games.filter((g) => g.demo).map((g) => g.seconds))
    }
  }
  const fraction = (key) => profile[key] / games.length
  const personality =
    fraction('single') >= 0.33 || fraction('short') >= 0.3
      ? 'The sampler'
      : fraction('newGames') >= 0.75
        ? 'The explorer'
        : ranked[0]?.seconds > sum(ranked.map((g) => g.seconds)) * 0.5
          ? 'The specialist'
          : fraction('oneMonth') >= 0.65
            ? 'The collector'
            : 'The regular'
  return { winners, obsession, finish, comeback, profile, personality }
}

export function raceFrames(library, limit = 5) {
  if (!library.complete) return []
  const totals = new Map()
  const frames = []
  for (const m of library.months) {
    if (!m) continue
    for (const { game, seconds } of m.entries) totals.set(game, (totals.get(game) ?? 0) + seconds)
    const leaders = Array.from(totals, ([game, seconds]) => ({ game, seconds }))
      .sort((a, b) => b.seconds - a.seconds || a.game.id - b.game.id)
      .slice(0, limit)
    if (leaders.length) frames.push({ index: m.index, leaders })
  }
  return frames
}

// Each band gets one contribution per title. Keep unclassified time separate.
export function flowSeries(library, mode) {
  const totals = new Map()
  const add = (key, i, value) => {
    if (!totals.has(key)) totals.set(key, Array(12).fill(0))
    totals.get(key)[i] += value
  }
  for (const m of library.months) {
    if (!m?.seconds) continue
    if (mode === 'platforms') {
      for (const [key, value] of Object.entries(m.platforms)) add(key, m.index, value)
    } else {
      if (!m.complete) continue
      for (const { game, seconds } of m.entries) {
        const key = mode === 'genres' ? game.genre || 'Unclassified' : game
        add(key, m.index, seconds)
      }
    }
  }
  const rows = Array.from(totals, ([key, values]) => ({
    key,
    name: key.name ?? key,
    values,
    total: sum(values),
  })).sort((a, b) => b.total - a.total)
  const unknown = rows.find((r) => r.key === 'Unclassified')
  const known = rows.filter((r) => r !== unknown)
  if (!known.length) return { rows: [], months: [] }
  const top = known.slice(0, 5)
  if (known.length > 5) {
    const rest = known.slice(5)
    top.push({ name: 'Other', values: library.months.map((_, i) => sum(rest.map((r) => r.values[i]))) })
  }
  if (unknown) top.push(unknown)
  const months = library.months
    .filter((m) => m?.seconds && top.some((r) => r.values[m.index] > 0))
    .map((m) => m.index)
  return { rows: top, months }
}
