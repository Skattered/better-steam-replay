import { libraryFrom } from './insights.mjs'
const steamBase = 76561197960265728n
const api = 'https://api.steampowered.com/ISaleFeatureService/GetUserYearInReview/v1/'
const badLink = 'Paste a Steam Replay share link like s.team/y26/… or the full Steam Store Replay URL.'

// Steam encodes the 32-bit account ID with a custom hexadecimal alphabet.
// Resolve it locally so short links need no cross-origin request.
function decodeAccount(code) {
  const alphabet = 'bcdfghjkmnpqrtvw'
  let account = 0n
  for (const char of code.toLowerCase()) {
    const digit = alphabet.indexOf(char)
    if (digit < 0) throw Error(badLink)
    account = account * 16n + BigInt(digit)
  }
  return String(steamBase + account)
}

export function replayLink(input) {
  const text = input.trim()
  let url
  try {
    url = new URL(/^(?:store\.steampowered\.com|s\.team)\//i.test(text) ? 'https://' + text : text)
  } catch {
    throw Error(badLink)
  }
  if (!['https:', 'http:'].includes(url.protocol)) throw Error(badLink)
  let steamid, year
  if (url.hostname === 's.team') {
    const short = /^\/y(\d{2})\/([a-z]{1,8})\/?$/i.exec(url.pathname)
    if (!short) throw Error(badLink)
    year = '20' + short[1]
    steamid = decodeAccount(short[2])
  } else if (url.hostname === 'store.steampowered.com') {
    const redirected = /^\/(?:replay|yearinreview)\/([a-z]{1,8})\/(\d{4})\/accountshortcode\/?$/i.exec(
      url.pathname,
    )
    const full = /^\/(?:replay|yearinreview)\/(\d{17})(?:\/(\d{4}))?\/?$/i.exec(url.pathname)
    if (redirected) {
      steamid = decodeAccount(redirected[1])
      year = redirected[2]
    } else if (full) {
      steamid = full[1]
      year = full[2] || url.searchParams.get('year')
    }
  }
  if (!steamid) throw Error(badLink)
  const account = BigInt(steamid) - steamBase
  if (account <= 0n || account > 4294967295n || !/^20\d\d$/.test(year) || Number(year) < 2022)
    throw Error(badLink)
  return {
    year: Number(year),
    account: Number(account),
    href: api + '?' + new URLSearchParams({ steamid, year }),
  }
}

function count(n) {
  return Number.isSafeInteger(n) && n >= 0 ? n : null
}
function list(value) {
  return Array.isArray(value) ? value : []
}
function gameIds(summary, details) {
  return new Set([...list(summary), ...list(details)].map((g) => count(g?.appid)).filter(Boolean))
}

const platformKeys = {
  windows: 'Windows',
  deck: 'Steam Deck',
  macos: 'macOS',
  linux: 'Linux',
  steam_machine: 'Steam Machine',
}

function platformSessions(stats) {
  return Object.entries(platformKeys)
    .map(([key, name]) => ({ name, sessions: count(stats?.[key + '_sessions']) }))
    .filter((platform) => platform.sessions > 0)
    .sort((a, b) => b.sessions - a.sessions)
}

export function parseReplay(text, expected) {
  let json
  try {
    json = JSON.parse(text)
  } catch {
    throw Error('Paste the complete JSON from Steam, including the opening and closing braces.')
  }
  const stats = json?.response?.stats ?? json?.stats ?? json
  const data = stats?.playtime_stats
  const total = data?.total_stats
  const year = count(stats?.year)
  const seconds = count(total?.total_playtime_seconds)
  if (!year || year < 2022 || year > 2099 || seconds === null) {
    throw Error(
      'No Replay playtime found. Check the year and make sure your Steam Replay is public, then reopen the link.',
    )
  }
  if (
    expected &&
    (year !== expected.year ||
      (stats.account_id != null && Number(stats.account_id) !== expected.account))
  ) {
    throw Error(
      'This JSON belongs to a different account or year. Check your link or clear it to import the JSON alone.',
    )
  }
  // The annual ranking has exact times. Keep the monthly breakdown for each ranked game.
  const games = list(data.games)
    .map((game) => ({
      id: count(game?.appid),
      seconds: count(game?.stats?.total_playtime_seconds),
      sessions: count(game?.stats?.total_sessions),
      devices: platformSessions(game?.stats),
      firstPlayed: count(game?.rtime_first_played),
      runStart: count(game?.playtime_streak?.rtime_start),
      bestRun: count(game?.playtime_streak?.longest_consecutive_days),
      monthly: Array(12).fill(null),
    }))
    .filter((g) => g.id && g.seconds != null)
    .sort((a, b) => b.seconds - a.seconds)

  const playedIds = gameIds(data.game_summary, data.games)
  const ranked = new Map(games.map((game) => [game.id, game]))
  const months = Array(12).fill(null)
  for (const entry of list(data.months)) {
    const date = new Date(entry?.rtime_month * 1000)
    const time = count(entry?.stats?.total_playtime_seconds)
    if (date.getUTCFullYear() !== year || time === null) continue
    const monthIds = gameIds(entry.game_summary, entry.appid)
    for (const id of monthIds) playedIds.add(id)
    for (const detail of list(entry.appid)) {
      const game = ranked.get(detail?.appid)
      if (game) game.monthly[date.getUTCMonth()] = count(detail?.stats?.total_playtime_seconds)
    }
    months[date.getUTCMonth()] = {
      seconds: time,
      sessions: count(entry.stats.total_sessions),
      games: monthIds.size || null,
    }
  }

  // Steam's x100 fields are hundredths of a percent. VR and controllers
  // describe input modes, so don't mix them into OS/device shares.
  const platforms = Object.entries(platformKeys)
    .map(([key, name]) => ({
      name,
      percent: count(total[key + '_playtime_percentagex100']) / 100,
    }))
    .filter((p) => p.percent > 0 && p.percent <= 100)
    .sort((a, b) => b.percent - a.percent)

  const replay = {
    year,
    seconds,
    games,
    platforms,
    months,
    playedIds: [...playedIds],
    gameCount: playedIds.size || null,
    achievements: count(data.summary_stats?.total_achievements),
    streak: count(data.playtime_streak?.longest_consecutive_days),
    streakStart: count(data.playtime_streak?.rtime_start),
    streakGames: gameIds(data.playtime_streak?.streak_games).size || null,
    rare: count(data.summary_stats?.total_rare_achievements),
    achievementGames: count(data.summary_stats?.total_games_with_achievements),
    sessions: count(total.total_sessions),
    devices: platformSessions(total),
  }
  replay.library = libraryFrom(data, replay, platformKeys)
  return replay
}

export const number = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 1 })
export const hours = (s) => (s > 0 && s < 180 ? '<0.1' : number(s / 3600))
export const share = (n) => (n < 0.1 ? '<0.1%' : number(n) + '%')
export const monthNames =
  'January February March April May June July August September October November December'.split(' ')
