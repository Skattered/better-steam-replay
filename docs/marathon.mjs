import { availableStories, lineup } from './lineup.mjs'
import { duration } from './moments.mjs'

function elapsed(seconds) {
  return seconds < 60 ? duration(seconds) : duration(Math.round(seconds / 60) * 60)
}

function percent(entry) {
  const n = (100 * entry.spent) / entry.seconds
  if (n < 1) return '<1%'
  return n > 99 ? '>99%' : Math.round(n) + '%'
}

// Keep the whole lineup visible, even if a shuffle deals lots of short games.
function fitShelf(shelf) {
  const n = shelf.childElementCount
  if (!n) return
  const gap = parseFloat(getComputedStyle(shelf).gap)
  const { width: w, height: h } = shelf.getBoundingClientRect()
  let best = 0
  for (let cols = 1; cols <= n; cols++) {
    const rows = Math.ceil(n / cols)
    best = Math.max(best, Math.min((w + gap) / cols - gap, (((h + gap) / rows - gap) * 2) / 3))
  }
  shelf.style.setProperty('--cover', Math.max(1, Math.min(154, Math.floor(best - 0.05))) + 'px')
}

export function marathon(data, reduced) {
  const pool = availableStories(data)
  if (!pool.length || !data.seconds) return null
  const view = document.createElement('div')
  view.className = 'marathon'
  view.innerHTML = `
    <p class="marathon-question">What else could you beat in that time?</p>
    <div class="marathon-score">
      <span><b class="finished"></b> finished</span>
      <span class="remaining"></span>
    </div>
    <div class="marathon-meter"><div></div></div>
    <div class="marathon-shelf" role="group" aria-label="Game lineup"></div>
    <div class="marathon-info" aria-live="off"><strong></strong><span></span></div>
    <div class="marathon-controls">
      <button type="button" class="marathon-reveal">Show result</button>
      <button type="button" class="marathon-shuffle">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-3.5M14 9c1-2 2-3 4-3h3m-3-3 3 3-3 3"/></svg>
        Shuffle
      </button>
    </div>
    <small class="marathon-credit">Main story estimates from HowLongToBeat via <a href="https://doi.org/10.5281/zenodo.10797761" target="_blank" rel="noreferrer">PlayMyData</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></small>
  `
  const get = (selector) => view.querySelector(selector)
  const shelf = get('.marathon-shelf'),
    meter = get('.marathon-meter div')
  const finished = get('.finished'),
    remaining = get('.remaining')
  const info = get('.marathon-info strong'),
    detail = get('.marathon-info span')
  const reveal = get('.marathon-reveal'),
    shuffle = get('.marathon-shuffle')
  let entries = [],
    timer,
    index = -1,
    selected,
    running = false
  const observer = new ResizeObserver(() => fitShelf(shelf))
  observer.observe(shelf)

  function showGame(i) {
    const entry = entries[i]
    selected?.removeAttribute('aria-pressed')
    selected = shelf.children[i]
    selected.setAttribute('aria-pressed', 'true')
    info.textContent = entry.name
    detail.textContent = entry.complete
      ? elapsed(entry.seconds) + ' to beat the main story'
      : elapsed(entry.spent) +
        ' of ' +
        elapsed(entry.seconds) +
        ' · About ' +
        percent(entry) +
        ' of the main story time'
  }

  function makeCover(entry, i) {
    const cover = document.createElement('button')
    cover.type = 'button'
    cover.className = 'marathon-cover'
    cover.disabled = true
    cover.title = entry.name + ' · ' + elapsed(entry.seconds)
    cover.setAttribute('aria-label', cover.title)
    const fallback = document.createElement('span')
    fallback.textContent = entry.name
    const image = new Image()
    image.alt = ''
    image.referrerPolicy = 'no-referrer'
    image.crossOrigin = 'anonymous'
    image.decoding = 'async'
    image.onload = () => image.classList.add('loaded')
    image.onerror = () => image.remove()
    image.src =
      'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/' +
      entry.id +
      '/library_600x900.jpg'
    cover.append(fallback, image)
    if (!entry.complete) {
      const partial = document.createElement('b')
      partial.textContent = percent(entry)
      cover.append(partial)
      cover.classList.add('partial')
    }
    cover.onclick = () => {
      if (running) finish()
      showGame(i)
    }
    return cover
  }

  function score(count, left) {
    finished.textContent = count
    remaining.textContent = left ? duration(left) + ' left' : duration(data.seconds) + ' spent'
    meter.style.transform = 'scaleX(' + left / data.seconds + ')'
  }
  function uncover(i) {
    const cover = shelf.children[i]
    cover.classList.add('revealed')
    cover.disabled = false
  }
  function finish() {
    clearTimeout(timer)
    running = false
    for (let i = index + 1; i < entries.length; i++) uncover(i)
    index = entries.length - 1
    const end = entries[index]
    score(index + Number(end.complete), end.left)
    info.parentNode.setAttribute('aria-live', 'polite')
    showGame(index)
    if (end.complete) {
      info.textContent = end.left ? 'You cleared the whole collection!' : 'A perfect fit!'
      detail.textContent =
        elapsed(data.seconds - end.left) +
        ' across ' +
        entries.length +
        ' main ' +
        (entries.length === 1 ? 'story' : 'stories')
    } else {
      info.textContent = percent(end) + ' of ' + end.name
      detail.textContent =
        'You’d have ' +
        elapsed(end.spent) +
        ' for a main story estimated at ' +
        elapsed(end.seconds) +
        '.'
    }
    reveal.textContent = 'Play again'
    reveal.disabled = reduced.matches
  }
  function tick() {
    const next = index + 1
    if (next === entries.length - 1 || reduced.matches) return finish()
    index = next
    uncover(index)
    showGame(index)
    score(index + 1, entries[index].left)
    timer = setTimeout(tick, Math.max(115, Math.min(640, 6800 / entries.length)))
  }
  function play() {
    clearTimeout(timer)
    running = true
    info.parentNode.setAttribute('aria-live', 'off')
    index = -1
    selected?.removeAttribute('aria-pressed')
    for (const cover of shelf.children) {
      cover.classList.remove('revealed')
      cover.disabled = true
    }
    reveal.textContent = 'Show result'
    reveal.disabled = false
    score(0, data.seconds)
    info.textContent = duration(data.seconds) + ' to spend'
    detail.textContent = 'Skipping titles in your ' + data.year + ' Replay'
    if (reduced.matches) finish()
    else timer = setTimeout(tick, 1250)
  }
  function deal() {
    const previous = entries[0]?.id
    entries = lineup(pool, data.seconds)
    // Avoid a shuffle that starts with the same cover when other choices fit.
    for (let i = 0; i < 5 && entries[0].id === previous; i++) entries = lineup(pool, data.seconds)
    shelf.replaceChildren(...entries.map(makeCover))
    fitShelf(shelf)
    play()
  }
  reveal.onclick = () => (running ? finish() : play())
  shuffle.onclick = deal
  return {
    view,
    active(visible) {
      if (visible && !entries.length) deal()
      if (!visible && running) finish()
    },
    stop() {
      clearTimeout(timer)
      observer.disconnect()
    },
  }
}
