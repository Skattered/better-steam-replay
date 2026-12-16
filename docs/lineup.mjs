import { stories } from './main-stories.mjs'

// Compare against games played anywhere in the Replay, not just the annual top ten.
export function availableStories(data) {
  const played = new Set(data.playedIds ?? data.games.map((game) => game.id))
  return stories.filter((game) => !played.has(game.id) && !game.editions.some((id) => played.has(id)))
}

export function lineup(pool, seconds, random = Math.random) {
  const deck = pool.slice()
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[deck[i], deck[j]] = [deck[j], deck[i]]
  }
  // Give shorter Replays a complete game when any one would fit.
  const first = deck.findIndex((game) => game.seconds <= seconds)
  if (first > 0) [deck[0], deck[first]] = [deck[first], deck[0]]
  let left = seconds
  const entries = []
  for (const game of deck) {
    if (!left) break
    const spent = Math.min(left, game.seconds)
    left -= spent
    entries.push({ ...game, spent, left, complete: spent === game.seconds })
  }
  return entries
}
