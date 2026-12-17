import test from 'node:test'
import assert from 'node:assert/strict'
import { availableStories, lineup } from '../docs/lineup.mjs'
import { stories } from '../docs/main-stories.mjs'
import { parseReplay } from '../docs/replay.mjs'

test('curated main story hours cover the target and use unique games', () => {
  assert.equal(new Set(stories.map((g) => g.id)).size, 100)
  assert.equal(new Set(stories.map((g) => g.name)).size, 100)
  assert.ok(stories.every((g) => Number.isInteger(g.seconds) && g.seconds > 0))
  assert.ok(stories.reduce((sum, g) => sum + g.seconds, 0) >= 2000 * 3600)
  assert.equal(stories.find((g) => g.id === 620).seconds, 8.6 * 3600)
})

test('excludes annual summary, monthly entries, alternate editions and top games', () => {
  const d = parseReplay(
    JSON.stringify({
      year: 2026,
      playtime_stats: {
        total_stats: { total_playtime_seconds: 1000 },
        game_summary: [{ appid: 620 }, { appid: 489830 }],
        games: [{ appid: 400, stats: { total_playtime_seconds: 100 } }],
        months: [
          {
            rtime_month: Date.UTC(2026, 0, 1) / 1000,
            stats: { total_playtime_seconds: 1000 },
            appid: [{ appid: 427520 }],
            game_summary: [{ appid: 220 }],
          },
        ],
      },
    }),
  )
  const available = availableStories(d)
  for (const id of [620, 72850, 400, 427520, 220]) assert(!available.some((g) => g.id === id))
  assert(available.some((g) => g.id === 70))
})

const pool = [
  { id: 1, seconds: 500 },
  { id: 2, seconds: 800 },
  { id: 3, seconds: 900 },
]
const ordered = () => 0.99
test('spends the budget once and stops at the first unfinished story', () => {
  const games = lineup(pool, 850, ordered)
  assert.deepEqual(
    games.map((g) => [g.id, g.spent, g.left, g.complete]),
    [
      [1, 500, 350, true],
      [2, 350, 0, false],
    ],
  )
  assert.deepEqual(
    lineup(pool, 500, ordered).map((g) => g.id),
    [1],
  )
  assert.equal(lineup(pool, 2400).at(-1).left, 200)
  assert.deepEqual(lineup(pool, 0), [])
  assert.deepEqual(lineup([], 500), [])
})
test('short playtimes get a full game if possible, otherwise one partial game', () => {
  const entries = lineup(pool, 600, () => 0)
  assert.equal(entries[0].id, 1)
  assert.equal(entries[1].spent, 100)
  const [only] = lineup(pool, 70)
  assert.equal(only.complete, false)
  assert.equal(only.spent, 70)
})
test('shuffling changes the order without mutating the catalog', () => {
  const a = lineup(pool, 3000, ordered)
  const b = lineup(pool, 3000, () => 0)
  assert.notDeepEqual(a, b)
  assert.equal(new Set(b.map((g) => g.id)).size, 3)
  assert.deepEqual(
    pool.map((g) => g.id),
    [1, 2, 3],
  )
})
