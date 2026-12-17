import test from 'node:test'
import assert from 'node:assert/strict'
import { parseReplay } from '../docs/replay.mjs'
import { analyze, flowSeries, raceFrames } from '../docs/insights.mjs'
import { treemap } from '../docs/treemap.mjs'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'

const month = (m, times, deck) => ({
  rtime_month: Date.UTC(2024, m, 1) / 1000,
  stats: { total_playtime_seconds: times.reduce((s, v) => s + v, 0) },
  relative_monthly_stats: {
    deck_playtime_percentagex100: deck,
    windows_playtime_percentagex100: 10000 - deck,
  },
  appid: times
    .map((seconds, i) => ({ appid: i + 1, stats: { total_playtime_seconds: seconds } }))
    .filter((g) => g.stats.total_playtime_seconds),
})
function library(change = () => {}) {
  const p = {
    total_stats: { total_playtime_seconds: 18000 },
    games: [{ appid: 1, stats: { total_playtime_seconds: 8500 } }],
    game_summary: [
      { appid: 1, total_sessions: 4, demo: false, new_this_year: true },
      { appid: 2, total_sessions: 2, demo: true, new_this_year: false },
      { appid: 3, total_sessions: 1, demo: false, new_this_year: true },
    ],
    months: [
      month(2, [500, 0, 0], 7000),
      month(0, [8000, 400, 0], 5000),
      month(1, [0, 0, 1200], 10000),
      month(3, [0, 7900, 0], 400),
    ],
  }
  change(p)
  return parseReplay(JSON.stringify({ year: 2024, playtime_stats: p })).library
}

test('full monthly records recover exact times outside the top list', () => {
  const l = library()
  assert(l.complete)
  assert.deepEqual(
    l.ranked.map((g) => g.seconds),
    [8500, 8300, 1200],
  )
  const a = analyze(l)
  assert.equal(a.winners[0].game.id, 1)
  assert.equal(a.winners[1].game.id, 3)
  assert.equal(a.winners[4], null)
  assert.equal(a.finish.gap, 200)
  assert.equal(a.comeback.gap, 2)
  assert.equal(a.comeback.game.id, 2)
  assert.equal(a.obsession.share, 100)
  assert.deepEqual(a.profile, { single: 1, newGames: 2, short: 0, oneMonth: 1, demoTime: 8300 })
})

test('race uses cumulative seconds in chronological order', () => {
  const frames = raceFrames(library())
  assert.deepEqual(
    frames.map((f) => f.index),
    [0, 1, 2, 3],
  )
  assert.deepEqual(
    frames.at(-1).leaders.map((g) => g.seconds),
    [8500, 8300, 1200],
  )
  assert.equal(frames[2].leaders[0].seconds, 8500)
})

test('incomplete and conflicting totals do not create a false comeback, ranking or leader', () => {
  const l = library((p) => p.months[1].appid.pop())
  assert(!l.complete)
  assert.equal(analyze(l).winners[0], null)
  assert.equal(analyze(l).comeback, undefined)
  assert.equal(analyze(l).profile.oneMonth, undefined)
  assert.deepEqual(raceFrames(l), [])
  assert(!library((p) => p.games[0].stats.total_playtime_seconds++).complete)
})

test('unclassified titles retain their time and hardware uses monthly percentages', () => {
  const l = library()
  l.games[0].genre = 'RPG'
  const genre = flowSeries(l, 'genres')
  assert.equal(genre.rows.find((r) => r.name === 'Unclassified').total, 9500)
  const platform = flowSeries(l, 'platforms')
  assert.deepEqual(
    platform.rows.find((r) => r.name === 'Steam Deck').values.slice(0, 4),
    [50, 100, 70, 4],
  )
  for (const mode of ['genres', 'games']) {
    const series = flowSeries(l, mode)
    for (const i of series.months)
      assert.equal(
        series.rows.reduce((n, r) => n + r.values[i], 0),
        l.months[i].seconds,
      )
  }
})

test('mosaic rectangles fit the canvas and preserve relative playtime', () => {
  const games = Array.from({ length: 180 }, (_, i) => ({ id: i, seconds: i * i + 1 }))
  const total = games.reduce((s, g) => s + g.seconds, 0)
  const boxes = treemap(games, 1920, 1260)
  assert.equal(boxes.length, games.length)
  for (const [i, box] of boxes.entries()) {
    const { game, x, y, w, h } = box
    assert.ok(Math.abs((w * h) / (1920 * 1260) - game.seconds / total) < 1e-10)
    assert.ok(x >= 0 && y >= 0 && x + w <= 1920.0001 && y + h <= 1260.0001)
    for (const b of boxes.slice(i + 1))
      assert(
        x + w <= b.x + 1e-6 || b.x + b.w <= x + 1e-6 || y + h <= b.y + 1e-6 || b.y + b.h <= y + 1e-6,
      )
  }
  assert.deepEqual(treemap([], 500, 400), [])
})

test('static category mapping includes racing, simulation and incremental titles', () => {
  const index = JSON.parse(
    gunzipSync(readFileSync(new URL('../docs/assets/genres.json.gz', import.meta.url))),
  )
  assert(Object.keys(index).length > 100000)
  assert.equal(index[805550], 'Racing')
  assert(Object.values(index).includes('Idle & incremental'))
  assert(Object.values(index).includes('Simulation'))
})
