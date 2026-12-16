// A low-resolution sky keeps stars aligned with the pixel artwork at any device scale.
export function nightSky(canvas, reduced) {
  const ctx = canvas.getContext('2d')
  const stars = Array.from({ length: 270 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    phase: Math.random() * Math.PI * 2,
    depth: 0.3 + Math.random() * 0.7,
    bright: i % 15 === 0,
    color: ['#fdf1ff', '#a9adff', '#fbbfff', '#ffe8b1'][i % 4],
  }))
  let progress = 0,
    frame,
    last = -100
  function resize() {
    const unit = Math.max(2, canvas.clientWidth / 820)
    canvas.width = Math.round(canvas.clientWidth / unit)
    canvas.height = Math.round(canvas.clientHeight / unit)
    paint(0)
  }
  function paint(t) {
    const { width: w, height: h } = canvas
    ctx.clearRect(0, 0, w, h)
    const n = Math.min(stars.length, Math.round((w * h) / 970))
    for (let i = 0; i < n; i++) {
      const s = stars[i]
      const pulse = Math.sin(t * 1.6 * s.depth + s.phase)
      const y = Math.floor(((s.y + 2 - ((t * 0.002 * s.depth) % 1)) % 1) * h)
      const x = Math.floor(s.x * w + Math.sin(t * 0.3 + s.phase) * 2)
      const horizon = progress < 0.12 || progress > 0.91 ? 0.65 : 0.95
      ctx.globalAlpha = (0.61 + pulse * 0.32) * s.depth * Math.max(0, Math.min(1, (horizon - y / h) * 5))
      ctx.fillStyle = s.color
      ctx.fillRect(x, y, 1, 1)
      if (s.bright && pulse > -0.45) {
        const radius = pulse > 0.76 ? 3 : 1
        ctx.fillRect(x - radius, y, 2 * radius + 1, 1)
        ctx.fillRect(x, y - radius, 1, 2 * radius + 1)
      }
    }
    if (!reduced.matches) {
      const cycle = Math.floor(t / 5)
      const age = t % 5
      const start = (cycle % 2 ? 0.5 : 0.93) * w
      if (age < 1.1) {
        for (let i = 0; i < 48; i++) {
          const position = age - i * 0.005
          if (position < 0) continue
          ctx.globalAlpha = Math.max(0, 1 - i / 48) * Math.max(0, 1 - age / 1.1)
          ctx.fillStyle = i < 5 ? '#fff9e4' : '#e1beff'
          ctx.fillRect(Math.round(start - position * 225), Math.round(h * 0.08 + position * 95), 2, 1)
        }
      }
      // Fireflies hover near the foreground trees.
      for (let i = 0; i < 30; i++) {
        const s = stars[i]
        ctx.fillStyle = '#ffcd7b'
        ctx.globalAlpha = (0.4 + 0.4 * Math.sin(t * 1.2 + s.phase)) * (1 - Math.sin(Math.PI * progress))
        ctx.fillRect(
          Math.floor(s.x * w + Math.sin(t * 0.6 + s.phase) * 8),
          Math.floor(h * (0.76 + s.y * 0.23) + Math.sin(t + s.phase) * 5),
          1,
          1,
        )
      }
    }
    ctx.globalAlpha = 1
  }
  function tick(now) {
    if (now - last >= 32) {
      paint(now / 1000)
      last = now
    }
    frame = requestAnimationFrame(tick)
  }
  function start() {
    cancelAnimationFrame(frame)
    if (reduced.matches) paint(0)
    else frame = requestAnimationFrame(tick)
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  reduced.addEventListener('change', start)
  start()
  return {
    chapter(value) {
      progress = value
    },
    stop() {
      observer.disconnect()
      cancelAnimationFrame(frame)
      reduced.removeEventListener('change', start)
    },
  }
}
