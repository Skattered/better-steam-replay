import assert from 'node:assert/strict'
import test from 'node:test'
import { wheelNavigation } from '../docs/wheel.mjs'

function recorder(fade = 680) {
  const moves = []
  const scroll = wheelNavigation((direction) => moves.push(direction), fade)
  return { scroll, moves }
}

test('a momentum spike cannot queue a second pane during the fade', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const flag of [true, undefined]) {
    const { scroll, moves } = recorder()
    scroll(15, 0, false)
    scroll(38, 14, false)
    for (const [time, delta] of [
      [46, 65],
      [99, 18],
      [138, 9],
      [182, 28],
      [223, 10],
      [271, 4],
    ]) {
      scroll(delta, time, flag)
    }
    t.mock.timers.tick(2000)
    assert.deepEqual(moves, [1])
  }
})

test('browser-reported inertia is ignored even after a pause, then fresh input works immediately', () => {
  const { scroll, moves } = recorder()
  scroll(80, 0, false)
  scroll(160, 960, true)
  scroll(-110, 1375, true)
  assert.deepEqual(moves, [1])
  scroll(20, 1390, false)
  assert.deepEqual(moves, [1, 1])
})

test('unflagged flicks with late rebounds and direction changes stay on one pane', () => {
  const { scroll, moves } = recorder()
  const deltas = [
    3, 5, 12, 33, 67, 94, 71, 60, 48, 37, 26, 22, 18, 12, 9, 7, 6, 9, 9, 38, 7, -35, 6, 3, 1,
  ]
  deltas.forEach((d, i) => scroll(d, i * 52))
  assert.deepEqual(moves, [1])
  scroll(-41, 1460)
  assert.deepEqual(moves, [1, -1])
})

test('continuous wheel ticks cannot auto-repeat, including in reduced motion', () => {
  for (const ms of [680, 0]) {
    const { scroll, moves } = recorder(ms)
    for (let i = 0; i < 24; i++) scroll(90, i * 165)
    assert.deepEqual(moves, [1])
    scroll(90, 4000)
    assert.deepEqual(moves, [1, 1])
  }
})

test('small ticks accumulate and trailing noise does not delay the next push', () => {
  const { scroll, moves } = recorder()
  scroll(4, 0)
  scroll(4, 40)
  for (let t = 60; t < 1200; t += 20) scroll(1, t)
  scroll(45, 1200)
  assert.deepEqual(moves, [1, 1])
})

test('input during a fade does not advance after the user stops', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { scroll, moves } = recorder()
  scroll(90, 0)
  scroll(90, 300)
  scroll(90, 550)
  t.mock.timers.tick(2000)
  assert.deepEqual(moves, [1])
  scroll(90, 850)
  assert.deepEqual(moves, [1, 1])
})

test('pushing against a boundary does not block the opposite direction', () => {
  const moves = []
  const scroll = wheelNavigation((direction) => {
    moves.push(direction)
    return false
  }, 680)
  scroll(-120, 0)
  scroll(120, 55)
  assert.deepEqual(moves, [-1, 1])
})

test('a stationary pointer can step through every pane in either direction', () => {
  const { scroll, moves } = recorder()
  let now = 0
  for (const sign of [1, -1]) {
    for (let i = 0; i < 22; i++) {
      scroll(sign * 38, now)
      scroll(sign * 550, now + 16)
      now += 750
    }
  }
  assert.deepEqual(moves, [...Array(22).fill(1), ...Array(22).fill(-1)])
})

test('a late first delivery still gets the full visible fade', () => {
  const { scroll, moves } = recorder()
  scroll(45, 10, false, 420)
  scroll(32, 745, false, 750)
  assert.deepEqual(moves, [1])
  scroll(45, 1250, false, 1250)
  assert.deepEqual(moves, [1, 1])
})
