import assert from 'node:assert/strict'
import test from 'node:test'
import { wheelSteps, wheelNavigation } from '../docs/wheel.mjs'

test('continuous wheel movement holds one pane until the user pauses', () => {
  const step = wheelSteps()
  const moves = Array.from({ length: 24 }, (_, i) => step(90, i * 165))
  assert.deepEqual(moves.filter(Boolean), [1])
  assert.equal(step(90, 4000), 1)
})

test('a noisy trackpad tail including a rebound never starts another step', () => {
  const step = wheelSteps()
  const deltas = [
    3, 5, 12, 33, 67, 94, 71, 60, 48, 37, 26, 22, 18, 12, 9, 7, 6, 9, 9, 15, 7, -10, 6, 3, 1,
  ]
  assert.deepEqual(deltas.map((delta, i) => step(delta, i * 52)).filter(Boolean), [1])
  assert.equal(step(-41, 1460), -1)
})

test('small ticks accumulate but trailing noise does not delay the next push', () => {
  const step = wheelSteps()
  assert.equal(step(4, 0), 0)
  assert.equal(step(4, 40), 1)
  for (let t = 60; t < 1200; t += 20) assert.equal(step(1, t), 0)
  assert.equal(step(45, 1200), 1)
})

test('a fresh push interrupts a tail with no quiet gap', () => {
  const step = wheelSteps()
  const deltas = [90, 150, 75, 40, 28, 18, 11, 9, 8, 6, 6, 5, 4, 6, 15, 51, 112, 50]
  assert.deepEqual(deltas.map((delta, i) => step(delta, i * 22)).filter(Boolean), [1, 1])
})

test('a quick second gesture waits for the fade and does not stack up', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const moves = []
  const nav = wheelNavigation((direction) => moves.push(direction), 680)
  nav.scroll(90, 0)
  nav.scroll(90, 300)
  nav.scroll(90, 550)
  assert.deepEqual(moves, [1])
  t.mock.timers.tick(680)
  assert.deepEqual(moves, [1, 1])
  t.mock.timers.tick(2000)
  assert.deepEqual(moves, [1, 1])
  nav.scroll(-90, 3000)
  nav.scroll(-90, 3300)
  nav.cancel()
  t.mock.timers.tick(1000)
  assert.deepEqual(moves, [1, 1, -1])
})

test('pushing against a boundary does not block the opposite direction', () => {
  const moves = []
  const nav = wheelNavigation((direction) => {
    moves.push(direction)
    return false
  }, 680)
  nav.scroll(-120, 0)
  nav.scroll(120, 55)
  assert.deepEqual(moves, [-1, 1])
})

test('a steady pointer can step through every pane in either direction', () => {
  const step = wheelSteps()
  let now = 0
  for (const sign of [1, -1]) {
    for (let i = 0; i < 14; i++) {
      assert.equal(step(sign * 38, now), sign)
      assert.equal(step(sign * 550, now + 16), 0)
      now += 750
    }
  }
})
