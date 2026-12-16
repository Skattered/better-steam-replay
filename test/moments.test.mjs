import test from 'node:test'
import assert from 'node:assert/strict'
import { streakDetails, gameMoments } from '../docs/moments.mjs'

test('streak boundaries respect leap years and partial months', () => {
  const span = {
    year: 2024,
    streakStart: Date.UTC(2024, 1, 1) / 1000,
    streak: 60,
    months: [null, { seconds: 9000, sessions: 51 }, { seconds: 3700, sessions: 43 }],
  }
  const full = streakDetails(span)
  assert.equal(full.calendars[0].length, 29)
  assert.equal(full.sessions, 94)
  assert.equal(full.seconds, 12700)
  assert.equal(streakDetails({ ...span, streak: 59 }).sessions, null)
  assert.equal(streakDetails({ ...span, streakStart: null }), null)
})
test('close finishes use cumulative time only for complete monthly records', () => {
  const top = { seconds: 58000, monthly: [12000, 46000] }
  const rival = { name: 'Rival', seconds: 54000, monthly: [11513, 42487] }
  assert.match(gameMoments([top, rival])[0], /January.*8m 7s/)
  assert.doesNotMatch(gameMoments([top, { ...rival, monthly: [11513, null] }])[0], /January/)
})

test('the same play history gets the same caption regardless of title or genre', () => {
  const firstPlayed = Date.UTC(2026, 2, 2) / 1000
  const history = { seconds: 7200, firstPlayed, bestRun: 4, runStart: firstPlayed }
  const [text] = gameMoments([{ ...history, id: 1588550, name: 'Cairn' }])
  assert.match(text, /Mar 2.*4 days/)
  assert.equal(gameMoments([{ ...history, id: 70, name: 'Half-Life' }])[0], text)
  assert.doesNotMatch(text, /climb/i)
})
test('five similar games highlight five different things', () => {
  const game = {
    seconds: 14400,
    monthly: [10800, 3600],
    sessions: 4,
    firstPlayed: Date.UTC(2025, 0, 4) / 1000,
    bestRun: 2,
    runStart: Date.UTC(2025, 0, 5) / 1000,
  }
  const notes = gameMoments(Array(5).fill(game))
  assert.equal(new Set(notes.filter(Boolean)).size, 5)
})
test('platforms and partial Replays do not require specific hardware or full month data', () => {
  assert.match(
    gameMoments([
      {
        seconds: 2400,
        sessions: 6,
        devices: [
          { name: 'macOS', sessions: 5 },
          { name: 'Linux', sessions: 1 },
        ],
      },
    ])[0],
    /macOS.*Linux/,
  )
  const [note] = gameMoments([{ seconds: 7200, sessions: 2, monthly: [3600, null] }])
  assert.match(note, /averaged/)
  assert.doesNotMatch(note, /January/)
  assert.deepEqual(gameMoments([{ seconds: 12 }]), [''])
})
