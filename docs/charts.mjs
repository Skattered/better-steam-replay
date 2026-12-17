import { raceFrames, flowSeries } from './insights.mjs'
import { caption, title, div, node, line, button, gameArt } from './story-ui.mjs'
import { monthNames, share } from './replay.mjs?v=7'
import { duration } from './moments.mjs'

const colors = ['#7addcf', '#baa0ff', '#ff9f76', '#ffd471', '#83b6ff', '#eb86b6', '#86869f']
const monthLabel = (i) => monthNames[i].slice(0, 3)

export function addRace(page, library, reduced) {
  const frames = raceFrames(library)
  if (frames.length < 2) return
  const track = div('race-track'),
    rows = new Map(),
    label = title('January')
  track.style.setProperty('--count', Math.max(...frames.map((f) => f.leaders.length)))
  for (const frame of frames)
    for (const { game } of frame.leaders) {
      if (rows.has(game)) continue
      const bar = div('race-bar')
      bar.style.backgroundColor = colors[rows.size % colors.length]
      const time = node('strong', '')
      const row = div(
        'race-row',
        gameArt(game),
        div('race-info', node('span', '', game.name), bar),
        time,
      )
      track.append(row)
      rows.set(game, { row, time, bar })
    }
  let index = 0,
    timer,
    playing = false
  const play = button('discovery-action', 'Play', () => {
    if (playing) pause()
    else {
      if (index === frames.length - 1) seek(0)
      run()
    }
  })
  const slider = node('input', 'race-slider')
  slider.type = 'range'
  slider.min = 0
  slider.max = frames.length - 1
  slider.setAttribute('aria-label', 'Cumulative playtime through month')
  slider.oninput = () => {
    pause()
    seek(Number(slider.value))
  }
  function seek(i) {
    index = i
    const { index: month, leaders } = frames[i]
    label.textContent = monthNames[month]
    slider.value = i
    slider.setAttribute('aria-valuetext', label.textContent)
    play.textContent = playing ? 'Pause' : index === frames.length - 1 ? 'Replay' : 'Play'
    for (const [game, { row, bar, time }] of rows) {
      const pos = leaders.findIndex((item) => item.game === game)
      row.style.setProperty('--place', pos < 0 ? 5 : pos)
      row.classList.toggle('ranked', pos >= 0)
      row.setAttribute('aria-hidden', pos < 0)
      if (pos < 0) continue
      bar.style.width = (100 * leaders[pos].seconds) / leaders[0].seconds + '%'
      time.textContent = duration(leaders[pos].seconds)
      row.setAttribute('aria-label', pos + 1 + '. ' + game.name + ', ' + time.textContent)
    }
  }
  function pause() {
    clearInterval(timer)
    playing = false
    play.textContent = index === frames.length - 1 ? 'Replay' : 'Play'
  }
  function run() {
    playing = true
    play.textContent = 'Pause'
    timer = setInterval(() => {
      seek(index + 1)
      if (index === frames.length - 1) pause()
    }, 1400)
  }
  seek(0)
  const pane = page(
    'Leaderboard race',
    'discovery race',
    caption('The race for first'),
    label,
    line('Total playtime since the start of the year'),
    track,
    div(
      'race-controls',
      play,
      node('span', '', monthLabel(frames[0].index)),
      slider,
      node('span', '', monthLabel(frames.at(-1).index)),
    ),
  )
  let started = false
  pane.enter = () => {
    if (!started && !reduced.matches) run()
    started = true
  }
  pane.leave = pause
}

// Cubic segments share their control points in X and stay between adjacent
// values in Y, keeping the stacked boundaries from crossing.
function edge(points) {
  let d = points[0].join(' ')
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i],
      [px, py] = points[i - 1],
      mid = (px + x) / 2
    d += ' C' + mid + ' ' + py + ' ' + mid + ' ' + y + ' ' + x + ' ' + y
  }
  return d
}
const svgNS = 'http://www.w3.org/2000/svg'
function ribbonChart(rows, months) {
  const svg = document.createElementNS(svgNS, 'svg')
  svg.setAttribute('viewBox', '0 0 1200 300')
  svg.setAttribute('preserveAspectRatio', 'none')
  svg.setAttribute('aria-hidden', 'true')
  const bottom = Array(12).fill(300)
  const stacks = Array.from({ length: 12 }, (_, i) => rows.reduce((n, r) => n + r.values[i], 0))
  const paths = []
  for (const [index, row] of rows.entries()) {
    const path = document.createElementNS(svgNS, 'path')
    let d = ''
    for (let i = 0; i < months.length; ) {
      const base = [],
        top = []
      const first = months[i]
      let m
      do {
        m = months[i++]
        const x = m * 100 + 50
        base.push([x, bottom[m]])
        bottom[m] -= (300 * row.values[m]) / stacks[m]
        top.push([x, bottom[m]])
      } while (i < months.length && months[i] === m + 1)
      d +=
        'M' +
        first * 100 +
        ' ' +
        base[0][1] +
        ' L' +
        edge(base) +
        ' L' +
        (m + 1) * 100 +
        ' ' +
        base.at(-1)[1] +
        ' V' +
        top.at(-1)[1] +
        ' L' +
        edge(top.reverse()) +
        ' L' +
        first * 100 +
        ' ' +
        top.at(-1)[1] +
        ' Z'
    }
    path.setAttribute('d', d)
    path.setAttribute('fill', colors[index])
    svg.append(path)
    paths.push(path)
  }
  return { svg, paths }
}

export function addFlow(page, library, platforms = false) {
  const options = platforms ? ['platforms'] : ['genres', 'games']
  const modes = options
    .map((mode) => ({ mode, ...flowSeries(library, mode) }))
    .filter((item) => item.months?.length > 1)
  if (!modes.length) return
  const switcher = div('flow-switch'),
    chart = div('flow-chart'),
    legend = div('flow-legend')
  const focus = line(''),
    foot = node('p', 'flow-note')
  const heading = platforms ? 'Where you played' : 'Your gaming phases'
  let current
  function display({ mode, rows, months }) {
    for (const b of switcher.children) b.setAttribute('aria-pressed', b.dataset.mode === mode)
    const { svg, paths } = ribbonChart(rows, months)
    const marker = div('flow-marker')
    const selectors = monthNames.map((name, i) => {
      const b = button('flow-month', name[0], () => choose(i))
      b.disabled = !months.includes(i)
      b.setAttribute('aria-label', name)
      b.title = name
      return b
    })
    const choices = rows.map((r, i) => {
      const dot = node('i', '')
      dot.style.backgroundColor = colors[i]
      const b = button('flow-key', '', () => highlight(i))
      b.append(dot, node('span', '', r.name), node('strong', ''))
      b.title = r.name
      return b
    })
    let selected = -1
    function highlight(i) {
      selected = selected === i ? -1 : i
      paths.forEach((p, j) => {
        p.style.opacity = selected < 0 || j === selected ? 1 : 0.2
        choices[j].setAttribute('aria-pressed', j === selected)
      })
      choose(current)
    }
    function choose(month) {
      current = month
      marker.style.left = ((month + 0.5) / 12) * 100 + '%'
      selectors.forEach((b, i) => b.setAttribute('aria-pressed', month === i))
      const values = rows.map((r) => r.values[month])
      const dominant = selected < 0 ? values.indexOf(Math.max(...values)) : selected
      const total = library.months[month].seconds
      const percent = (v) => (!v ? '0%' : share(platforms ? v : (100 * v) / total))
      choices.forEach((b, i) => (b.lastChild.textContent = percent(values[i])))
      focus.textContent =
        monthNames[month] +
        ' · ' +
        rows[dominant].name +
        ' · ' +
        (platforms ? percent(values[dominant]) : duration(values[dominant]))
    }
    chart.replaceChildren(svg, marker, ...selectors)
    legend.replaceChildren(...choices)
    foot.textContent =
      mode === 'genres'
        ? 'One estimated category per title, based on Steam genres and tags.'
        : mode === 'games'
          ? 'Top five by total playtime. The other titles are grouped together.'
          : 'Each band shows a device’s share of that month’s playtime.'
    const peak = months.reduce((a, b) =>
      rows[0].values[b] / (platforms ? 1 : library.months[b].seconds) >
      rows[0].values[a] / (platforms ? 1 : library.months[a].seconds)
        ? b
        : a,
    )
    choose(months.includes(current) ? current : peak)
  }
  if (modes.length > 1)
    for (const option of modes) {
      const b = button('discovery-action', option.mode === 'genres' ? 'Genres' : 'Games', () =>
        display(option),
      )
      b.dataset.mode = option.mode
      switcher.append(b)
    }
  display(modes[0])
  page(
    heading,
    'discovery flow',
    caption(platforms ? 'Monthly platform mix' : 'Playtime by month'),
    title(heading),
    switcher,
    focus,
    chart,
    legend,
    foot,
  )
}
