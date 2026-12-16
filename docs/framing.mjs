// Score a small copy once, then choose a visible window for each display size.
// Fine edges find detail. Wider differences also pick up simple illustrated shapes.
export function detailColumns(rgba, width, height) {
  const columns = new Float32Array(width)
  const stride = 4 * width
  for (let y = 2; y < height - 2; y++) {
    const weight = 0.25 + 0.75 * Math.sin((Math.PI * y) / height)
    for (let x = 2; x < width - 2; x++) {
      const i = y * stride + x * 4
      let detail = 0
      for (let channel = i; channel < i + 3; channel++) {
        detail +=
          Math.abs(rgba[channel - 4] - rgba[channel + 4]) +
          Math.abs(rgba[channel - stride] - rgba[channel + stride]) +
          0.5 * Math.abs(rgba[channel - 8] - rgba[channel + 8]) +
          0.5 * Math.abs(rgba[channel - 2 * stride] - rgba[channel + 2 * stride])
      }
      // Cap isolated sharp lines so that a single edge can't dominate a whole scene.
      columns[x] += Math.max(0, Math.min(110, detail / 3 - 9)) * weight
    }
  }
  return columns
}

// CSS object-position is a fraction of the cropped-off width, not the source width.
export function cropPosition(columns, fraction) {
  const window = Math.max(1, Math.round(columns.length * fraction))
  const excess = columns.length - window
  if (excess < 2) return 0.5
  const weights = Array.from({ length: window }, (_, x) => {
    const offset = (2 * x + 1) / window - 1
    return 1 - offset ** 2
  })
  let best = 0
  let position = 0.5
  for (let left = 0; left <= excess; left++) {
    let score = 0
    for (let x = 0; x < window; x++) score += columns[left + x] * weights[x]
    const center = (left + window / 2) / columns.length
    score *= 1 - 0.35 * (center * 2 - 1) ** 2
    if (score > best) {
      best = score
      position = left / excess
    }
  }
  return position
}

export function autoFrame() {
  const maps = new Map()
  const observer = new ResizeObserver((entries) => {
    for (const { target: image, contentRect } of entries) {
      if (!contentRect.height || !contentRect.width) continue
      const fraction =
        (contentRect.width * image.naturalHeight) / (contentRect.height * image.naturalWidth)
      image.style.objectPosition = cropPosition(maps.get(image.src), fraction) * 100 + '% 50%'
    }
  })
  return {
    loaded(image) {
      try {
        if (!maps.has(image.src)) {
          const canvas = document.createElement('canvas')
          const w = (canvas.width = 224)
          const h = (canvas.height = 72)
          const ctx = canvas.getContext('2d')
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(image, 0, 0, w, h)
          maps.set(image.src, detailColumns(ctx.getImageData(0, 0, w, h).data, w, h))
        }
        if (image.isConnected) observer.observe(image)
      } catch {
        // If canvas reads are restricted, keep the browser's centered framing.
      }
    },
    stop() {
      observer.disconnect()
    },
  }
}
