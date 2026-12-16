// Separate gesture detection from animation timing. Continuous ticks stay
// together, but a strong new push can interrupt a low-speed momentum tail.
export function wheelSteps() {
  let lastEvent = -Infinity
  let lastMotion = -Infinity
  let lastPush = null
  let travel = 0
  let direction = 0

  return (delta, now) => {
    if (!delta) return 0
    const size = Math.abs(delta)
    const quiet = now - lastEvent >= 190
    const settled = lastMotion < lastEvent && now - lastMotion >= 110 && size >= 3
    const freshPush = lastPush != null && lastPush < lastEvent && size >= 24 && now - lastPush >= 120
    const reverse = size >= 24 && Math.sign(delta) !== direction

    lastEvent = now
    if (size >= 3) lastMotion = now
    if (quiet || settled || reverse) lastPush = null
    if (size >= 24) lastPush = now

    if (direction && !quiet && !settled && !freshPush && !reverse) return 0
    if (direction || quiet || travel * delta < 0) travel = 0
    direction = 0
    travel += delta
    if (Math.abs(travel) < 8) return 0
    direction = Math.sign(travel)
    return direction
  }
}

// Remember at most one follow-up. Momentum never starts or extends this timer.
export function wheelNavigation(step, fadeMs) {
  const gesture = wheelSteps()
  let timer,
    pending = 0

  function advance(direction) {
    if (!step(direction) || !fadeMs) return
    timer = setTimeout(() => {
      timer = undefined
      const next = pending
      pending = 0
      if (next) advance(next)
    }, fadeMs)
  }

  return {
    scroll(delta, now) {
      const direction = gesture(delta, now)
      if (!direction) return
      if (timer !== undefined) pending = direction
      else advance(direction)
    },
    cancel() {
      clearTimeout(timer)
      timer = undefined
      pending = 0
    },
  }
}
