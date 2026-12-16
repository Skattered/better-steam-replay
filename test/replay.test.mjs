import assert from 'node:assert/strict'
import test from 'node:test'
import { parseReplay, replayLink, hours, share } from '../docs/replay.mjs'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'

const id = '76561197960265729'
const url = 'https://store.steampowered.com/replay/' + id + '/2026'
const playtime_stats = {
  total_stats: {
    total_playtime_seconds: 7201,
    total_sessions: 8,
    windows_playtime_percentagex100: 7245,
    deck_playtime_percentagex100: 2755,
    controller_playtime_percentagex100: 3700,
    vr_playtime_percentagex100: 41,
  },
  games: [
    { appid: 1, stats: { total_playtime_seconds: 1100 } },
    { appid: 2, stats: { total_playtime_seconds: 5000 } },
  ],
  game_summary: [{ appid: 1 }, { appid: 2 }, { appid: 3 }, { appid: 4 }],
  months: [
    {
      rtime_month: Date.UTC(2026, 11, 1) / 1000,
      stats: { total_playtime_seconds: 7101, total_sessions: 7 },
      game_summary: [{ appid: 1 }, { appid: 2 }],
    },
    {
      rtime_month: Date.UTC(2026, 0, 1) / 1000,
      stats: { total_playtime_seconds: 100, total_sessions: 1 },
    },
  ],
  summary_stats: { total_achievements: 0 },
  playtime_streak: { longest_consecutive_days: 2 },
}
const stats = { account_id: 1, year: 2026, playtime_stats }
const text = JSON.stringify({ response: { stats } })

test('preserves SteamID64 precision and only forwards the ID and year', () => {
  const expected = {
    year: 2026,
    account: 1,
    href:
      'https://api.steampowered.com/ISaleFeatureService/GetUserYearInReview/v1/?steamid=' +
      id +
      '&year=2026',
  }
  for (const link of [
    url + '/?l=german&key=unused',
    url.replace('replay', 'yearinreview'),
    url.replace('/2026', '?year=2026'),
  ]) {
    assert.deepEqual(replayLink(link), expected)
  }
})
test('decodes Steam Share links and the store redirect without following them', () => {
  // Synthetic account 0x123abc exercises both numeric and letter hex digits.
  const full = url.replace(id, String(76561197960265728n + 0x123abcn))
  for (const link of [
    'https://s.team/y26/cdfpqr?l=english\u00a0',
    's.team/y26/cdfpqr/',
    'https://store.steampowered.com/yearinreview/cdfpqr/2026/accountshortcode?l=english',
  ]) {
    assert.deepEqual(replayLink(link), replayLink(full))
  }
  assert.equal(replayLink('https://s.team/y25/wwwwwwww?year=2026').year, 2025)
  assert.equal(replayLink('https://s.team/y25/wwwwwwww').account, 4294967295)
  assert.equal(parseReplay(text, replayLink('https://s.team/y26/c')).year, 2026)
})
test('rejects invalid, private shortcut, and lookalike links', () => {
  for (const link of [
    'https://s.team.example.com/y26/cdfpqr',
    'https://s.team/y26/invalid',
    'https://s.team/y21/cdfpqr',
    'https://s.team/y26/ccccccccc',
    'https://s.team/y26/b',
    'https://s.team/p/cdfpqr',
    url.replace(id, 'my'),
    url.replace(id, '123'),
    url.replace('.com', '.com.example.com'),
    url.replace('/2026', ''),
    url.replace('/2026', '/2020'),
  ]) {
    assert.throws(() => replayLink(link))
  }
})
test('uses exact seconds and counts the full summary instead of the top games list', () => {
  const data = parseReplay(text, replayLink(url))
  assert.equal(data.seconds, 7201)
  assert.equal(data.gameCount, 4)
  assert.deepEqual(
    data.games.map(({ id, seconds }) => ({ id, seconds })),
    [
      { id: 2, seconds: 5000 },
      { id: 1, seconds: 1100 },
    ],
  )
  assert.equal(data.achievements, 0)
  assert.equal(data.streak, 2)
  assert.equal(data.sessions, 8)
  assert.deepEqual(data.platforms, [
    { name: 'Windows', percent: 72.45 },
    { name: 'Steam Deck', percent: 27.55 },
  ])
})
test('places UTC months correctly even with sparse or out-of-order data', () => {
  const data = parseReplay(text)
  assert.equal(data.months.length, 12)
  assert.equal(data.months[0].seconds, 100)
  assert.equal(data.months[1], null)
  assert.deepEqual(data.months[11], { seconds: 7101, sessions: 7, games: 2 })
})
test('partial responses do not invent stats or round tiny times down to zero', () => {
  const data = parseReplay(
    JSON.stringify({ year: 2026, playtime_stats: { total_stats: { total_playtime_seconds: 1 } } }),
  )
  assert.equal(data.gameCount, null)
  assert.equal(data.achievements, null)
  assert.equal(data.games.length, 0)
  assert.equal(hours(1), '<0.1')
  assert.equal(hours(5400), '1.5')
  assert.equal(share(0.03), '<0.1%')
})
test('detects year, owner, privacy and malformed response errors', () => {
  assert.throws(() => parseReplay(text, { year: 2025, account: 1 }), /different/)
  assert.throws(() => parseReplay(text, { year: 2026, account: 2 }), /different/)
  assert.throws(() => parseReplay('{"response":{}}'), /public/)
  assert.throws(() => parseReplay('{'), /complete JSON/)
})
test('decodes local game titles', () => {
  const catalog = JSON.parse(
    gunzipSync(readFileSync(new URL('../docs/assets/titles.json.gz', import.meta.url))),
  )
  assert.equal(catalog[730], 'Counter-Strike 2')
  assert.equal(catalog[413150], 'Stardew Valley')
})
