// Recursively split the heavier dimension near half of the remaining playtime.
// Keep fractional boundaries until painting so small titles retain their area.
export function treemap(games, width, height) {
  const items = games.filter((g) => g.seconds > 0).sort((a, b) => b.seconds - a.seconds)
  if (!items.length) return []
  const sums = [0]
  for (const g of items) sums.push(sums.at(-1) + g.seconds)
  const boxes = []
  function split(start, end, x, y, w, h) {
    if (end - start === 1) {
      boxes.push({ game: items[start], x, y, w, h })
      return
    }
    const total = sums[end] - sums[start]
    let cut = start + 1
    while (cut < end - 1 && sums[cut] + sums[cut + 1] < 2 * sums[start] + total) cut++
    const ratio = (sums[cut] - sums[start]) / total
    if (w >= h) {
      split(start, cut, x, y, w * ratio, h)
      split(cut, end, x + w * ratio, y, w * (1 - ratio), h)
    } else {
      split(start, cut, x, y, w, h * ratio)
      split(cut, end, x, y + h * ratio, w, h * (1 - ratio))
    }
  }
  split(0, items.length, 0, 0, width, height)
  return boxes
}
