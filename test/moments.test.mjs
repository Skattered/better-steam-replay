import test from 'node:test'
import assert from 'node:assert/strict'
import { worldLaps, streakDetails, gameMoment } from '../docs/moments.mjs'

test('distance comparison counts whole laps and leftover miles', () => {
  assert.deepEqual(worldLaps(3600 * 250, 200), { miles: 50000, laps: 2, remaining: 198 })
  assert.equal(worldLaps(3600 * 250, 100).laps, 1)
})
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
  assert.match(gameMoment(top, rival), /January.*8m 7s/)
  assert.doesNotMatch(gameMoment(top, { ...rival, monthly: [11513, null] }), /January/)
})
