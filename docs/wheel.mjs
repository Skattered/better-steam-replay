// A Mac trackpad can continue sending wheel events long after finger release.
// Never schedule a pane change. Only a live gesture can advance the story.
export function wheelNavigation(step, fadeMs) {
  let lastEvent = -Infinity
  let lastMotion = -Infinity
  let readyAt = -Infinity
  let consumed = false
  let travel = 0

  return (delta, now, momentum, deliveredAt = now) => {
    // Browsers with WheelEvent.momentum identify the entire inertial phase,
    // including late spikes, direction changes and gaps in delivery.
    if (momentum) {
      travel = 0
      consumed = false
      return
    }
    if (!delta) return

    const size = Math.abs(delta)
    const quiet = now - lastEvent >= 190
    // Some trackpads keep sending tiny ticks even as the next swipe begins.
    // Ignore that noise without depending on the pointer changing targets.
    const settled = now - lastMotion >= 130 && lastMotion < lastEvent && size >= 3
    lastEvent = now
    if (size >= 3) lastMotion = now

    if (quiet || settled) {
      travel = 0
      consumed = false
    }
    if (consumed) return
    if (travel * delta < 0) travel = 0
    travel += delta
    if (Math.abs(travel) < 8) return

    // A burst that began during a fade cannot spill into the next pane.
    const direction = Math.sign(travel)
    travel = 0
    consumed = true
    if (now < readyAt) return
    // If rendering delayed delivery, the visible fade only starts now.
    if (step(direction)) readyAt = Math.max(now, deliveredAt) + fadeMs
    else consumed = false // Allow an immediate reversal at either end.
  }
}
