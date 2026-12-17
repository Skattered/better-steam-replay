import { caption, title, div, node, line, button, stagger, gameArt } from './story-ui.mjs'
import { number, monthNames, share } from './replay.mjs?v=7'
import { duration } from './moments.mjs'

export function exactTime(seconds) {
  return duration(seconds) + (seconds >= 60 ? ' ' + (seconds % 60) + 's' : '')
}

export function addProfile(page, analysis) {
  const { profile: p, personality } = analysis
  const facts = [
    [p.newGames, 'New to you'],
    [p.single, 'Played once'],
    [p.short, 'Under 15 minutes'],
    [p.oneMonth, 'Played in only one month'],
    [p.demoTime ? duration(p.demoTime) : null, 'Time in demos'],
  ].filter(([n]) => n != null)
  if (facts.length < 3) return
  const tiles = facts.map(([n, label], i) =>
    stagger(div('trait', node('strong', '', number(n)), label), i),
  )
  page(
    'Play style',
    'discovery profile',
    caption('Your play style'),
    title(personality),
    div('traits', ...tiles),
    line('Based on how you split your time across titles.'),
  )
}

export function addFinish(page, { finish }) {
  if (!finish) return
  const { a, b, gap, rank } = finish
  function competitor(game, place) {
    return div(
      'competitor',
      gameArt(game),
      node('span', 'medal', '#' + place),
      node('strong', '', game.name),
      node('span', 'timecode', exactTime(game.seconds)),
    )
  }
  const lead =
    gap === 0 ? 'A tie' : gap < 60 ? gap + (gap === 1 ? ' second' : ' seconds') : exactTime(gap)
  page(
    'Photo finish',
    'discovery finish',
    caption('Photo finish'),
    title(lead),
    line(
      gap
        ? 'That’s all that separated these two in your playtime rankings.'
        : 'Exactly the same playtime, down to the second.',
    ),
    div('duel', competitor(a, rank), competitor(b, gap ? rank + 1 : rank)),
  )
}

export function addWinners(page, { winners }) {
  const known = winners.filter(Boolean)
  if (!known.length) return
  const detail = line('')
  detail.setAttribute('aria-live', 'polite')
  const grid = div('winners')
  const counts = new Map()
  function select(w) {
    Array.from(grid.children).forEach((item, i) => item.setAttribute('aria-pressed', i === w.index))
    detail.textContent =
      monthNames[w.index] +
      ' · ' +
      w.game.name +
      ' · ' +
      duration(w.seconds) +
      ' · ' +
      share(w.share) +
      (w.tied ? ' (tied)' : '')
  }
  winners.forEach((w, i) => {
    const month = monthNames[i]
    if (!w) {
      grid.append(div('winner missing', month.slice(0, 3), ' —'))
      return
    }
    counts.set(w.game, (counts.get(w.game) ?? 0) + 1)
    const tile = button('winner', '', () => select(w))
    tile.append(
      gameArt(w.game),
      node('span', 'winner-month', month.slice(0, 3)),
      node('strong', '', w.game.name),
      node('span', 'winner-time', duration(w.seconds)),
    )
    tile.setAttribute(
      'aria-label',
      month + ' · ' + w.game.name + ' · ' + exactTime(w.seconds) + (w.tied ? ' (tied)' : ''),
    )
    grid.append(stagger(tile, i))
  })
  const [most, times] = [...counts].sort((a, b) => b[1] - a[1])[0]
  const description = known.some((w) => w.tied)
    ? 'One title per month. Ties are marked when selected.'
    : times > 1
      ? most.name + ' took ' + times + ' of ' + known.length + ' months.'
      : 'A different winner every month with data.'
  detail.textContent = description
  page(
    'Monthly winners',
    'discovery monthly-winners',
    caption('Most played each month'),
    title('Game of the month'),
    grid,
    detail,
  )
}

export function addObsession(page, { obsession: w }) {
  if (!w) return
  const ring = div('obsession-ring', node('span', '', share(w.share)))
  ring.style.setProperty('--percent', w.share + '%')
  page(
    'Biggest obsession',
    'discovery obsession',
    caption('Your biggest obsession'),
    title(monthNames[w.index]),
    div('obsession-shot', gameArt(w.game), ring),
    node('h3', 'feature-name', w.game.name),
    line(duration(w.seconds) + ' played. Your biggest share of any single month.'),
  )
}

export function addComeback(page, { comeback }) {
  if (!comeback) return
  const { from, to, gap, game } = comeback
  const timeline = div('comeback-timeline')
  game.monthly.forEach((v, i) => {
    const cell = div(
      i === from || i === to ? 'bookend' : v ? 'played' : '',
      node('span', ''),
      monthNames[i][0],
    )
    cell.title = monthNames[i] + (v ? ' · ' + duration(v) : '')
    timeline.append(stagger(cell, i))
  })
  page(
    'The comeback',
    'discovery comeback',
    caption('The comeback'),
    title(gap + (gap === 1 ? ' month away' : ' months away')),
    div('comeback-art', gameArt(game), node('h3', 'feature-name', game.name)),
    timeline,
    line(
      'You played in ' +
        monthNames[from] +
        ', then came back in ' +
        monthNames[to] +
        ' for ' +
        exactTime(game.monthly[to]) +
        '.',
    ),
  )
}
