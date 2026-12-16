import test from 'node:test'
import assert from 'node:assert/strict'
import { cropPosition, detailColumns } from '../docs/framing.mjs'

// Synthetic artwork with one detailed patch against a blank background.
const width = 200,
  height = 60
function pattern(focus) {
  const pixels = new Uint8ClampedArray(width * height * 4)
  for (let y = 15; y < 45; y++) {
    for (let x = focus - 12; x < focus + 12; x++) {
      const offset = (y * width + x) * 4
      if ((Math.floor(x / 3) + Math.floor(y / 4)) % 2) pixels.fill(255, offset, offset + 3)
    }
  }
  return detailColumns(pixels, width, height)
}
test('a portrait crop centers subjects on either side of a wide image', () => {
  for (const center of [28, 100, 161]) {
    const columns = pattern(center)
    for (const fraction of [0.16, 0.25, 0.45]) {
      const left = cropPosition(columns, fraction) * (1 - fraction)
      assert(left <= center / width && left + fraction >= center / width)
      if (fraction === 0.16) assert(Math.abs(left + fraction / 2 - center / width) < 0.025)
    }
  }
})
test('keeps the center for a blank image or an image that fits', () => {
  assert.equal(cropPosition(new Float32Array(width), 0.3), 0.5)
  assert.equal(cropPosition(pattern(30), 1), 0.5)
  assert.equal(cropPosition(pattern(170), 1.7), 0.5)
})
