import { analyze } from './insights.mjs'
import { addProfile, addFinish, addWinners, addObsession, addComeback } from './discoveries.mjs'
import { addFlow, addRace } from './charts.mjs'
import { addMosaic } from './mosaic.mjs'
import { wheelNavigation } from './wheel.mjs'
import { marathon } from './marathon.mjs'
import { autoFrame } from './framing.mjs'
import { duration, gameMoments, streakDetails } from './moments.mjs'
import { monthNames, number, share } from './replay.mjs?v=7'
import { sprite } from './card.mjs?v=7'
import { nightSky } from './sky.mjs'

import { node, div, caption, title, line, button, stagger, loadArtwork } from './story-ui.mjs'
function token(key, color) {
  const canvas = node('canvas', 'story-token')
  canvas.width = canvas.height = 64
  sprite(canvas.getContext('2d'), key, 32, 32, color, 4)
  canvas.setAttribute('aria-hidden', 'true')
  return canvas
}
function monthChart(months) {
  const peak = Math.max(...months.map((m) => m?.seconds ?? 0))
  const name = title('')
  const info = line('')
  const bars = div('story-months')
  bars.setAttribute('role', 'group')
  bars.setAttribute('aria-label', 'Monthly playtime')
  function select(i) {
    name.textContent = monthNames[i]
    const month = months[i]
    info.textContent = [
      duration(month.seconds) + ' played',
      month.games != null && number(month.games) + ' games',
      month.sessions != null && number(month.sessions) + ' sessions',
    ]
      .filter(Boolean)
      .join('  ·  ')
    Array.from(bars.children).forEach((bar, j) => bar.setAttribute('aria-pressed', j === i))
  }
  months.forEach((month, i) => {
    const bar = stagger(
      button('story-bar', '', () => select(i)),
      i,
    )
    const label = monthNames[i] + ' · ' + (month ? duration(month.seconds) : 'No data')
    bar.title = label
    bar.setAttribute('aria-label', label)
    bar.disabled = !month
    const fill = div('story-fill')
    fill.style.height = (month?.seconds ? Math.max(3, (month.seconds / peak) * 100) : 1) + '%'
    bar.append(div('story-channel', fill), node('span', '', monthNames[i][0]))
    bars.append(bar)
  })
  const best = months.findIndex((m) => m?.seconds === peak)
  select(best)
  return [
    caption('Your year by month'),
    name,
    info,
    bars,
    line('Your peak was ' + monthNames[best] + '. Select a bar to explore.'),
  ]
}

function facts(rows) {
  return div(
    'story-facts',
    ...rows
      .filter(([, value]) => value != null)
      .map(([label, value]) => div('', node('strong', '', value), label)),
  )
}

function artwork(game, cls, framing) {
  const image = node('img', cls)
  image.alt = ''
  image.crossOrigin = 'anonymous'
  image.referrerPolicy = 'no-referrer'
  image.decoding = 'async'
  image.onload = () => {
    framing.loaded(image)
    image.classList.add('loaded')
  }
  const base =
    'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/' + (game.artId ?? game.id) + '/'
  const alternatives = ['library_600x900.jpg', 'header.jpg']
  image.onerror = () => {
    if (alternatives.length && image.isConnected) image.src = base + alternatives.shift()
    else image.remove()
  }
  image.src = base + 'library_hero.jpg'
  return image
}

function addGames(page, data, go, framing) {
  const top = data.games.slice(0, 5)
  const notes = gameMoments(top)
  const targets = new Map()
  const accents = ['#ffd37d', '#98d8ff', '#8ee7de', '#ff98c5', '#bfabff']
  // The sample only has titles. Real Replay entries also have Steam app IDs.
  for (let i = top.length - 1; i >= 0; i--) {
    const game = top[i]
    if (!game.id) continue
    const name = title(game.name)
    name.classList.toggle('long-title', game.name.length > 19)
    const sessionText =
      game.sessions == null
        ? ''
        : number(game.sessions) + (game.sessions === 1 ? ' session' : ' sessions')
    const note = notes[i]
    const info = div(
      'spotlight-info',
      div(
        'spotlight-rank',
        node('span', '', '#' + (i + 1)),
        i === 0 ? 'Most played game' : 'Most played',
      ),
      name,
      div(
        'spotlight-stats',
        node('strong', '', duration(game.seconds)),
        sessionText && node('span', '', sessionText),
        data.seconds
          ? node('span', '', share((100 * game.seconds) / data.seconds) + ' of your year')
          : '',
      ),
      note ? line(note) : '',
    )
    const section = page(game.name, 'story-spotlight', info)
    targets.set(game.id, section)
    section.style.setProperty('--game', accents[i])
    section.prepend(artwork(game, 'spotlight-image', framing), div('spotlight-shade'))
  }
  const ranks = top.map((game, i) => {
    const meter = div('story-meter')
    meter.style.width = (100 * game.seconds) / (top[0].seconds || 1) + '%'
    const entry = targets.has(game.id)
      ? button('story-rank', '', () => go(targets.get(game.id).index))
      : div('story-rank')
    if (game.id) {
      entry.setAttribute('aria-label', 'View ' + game.name)
      entry.append(div('story-thumb', artwork(game, 'thumb-image', framing)))
    }
    entry.append(
      node('span', 'story-place', '0' + (i + 1)),
      node('strong', '', game.name),
      node('span', '', duration(game.seconds)),
      div('story-track', meter),
    )
    return stagger(entry, i)
  })
  page(
    'Top games',
    'story-games',
    caption('Most played'),
    title('Your top ' + (top.length === 5 ? 'five' : top.length)),
    div('story-ranks', ...ranks),
  )
}

function addStreak(page, data) {
  const stats = streakDetails(data)
  const children = [
    caption('Longest play streak'),
    title(number(data.streak) + ' day' + (data.streak === 1 ? '' : 's')),
  ]
  if (stats) {
    const months = stats.calendars
    if (stats.full && months.length === 2) {
      children.push(line('Every single day in ' + months[0].name + ' and ' + months[1].name + '.'))
    } else children.push(line(stats.dates))
    if (months.length <= 2) {
      const calendars = div('streak-calendars')
      let index = 0
      for (const month of months) {
        const grid = div('streak-grid')
        grid.setAttribute('aria-hidden', 'true')
        for (const day of 'SMTWTFS') grid.append(node('span', 'weekday', day))
        for (let i = 0; i < month.offset; i++) grid.append(node('span', ''))
        for (let i = 1; i <= month.length; i++) {
          const lit = i >= month.from && i <= month.to
          const cell = node('span', lit ? 'lit' : 'off', i)
          if (lit) stagger(cell, index++)
          grid.append(cell)
        }
        calendars.append(div('streak-month', node('strong', '', month.name), grid))
      }
      children.push(calendars)
    }
    children.push(
      facts([
        ['Games', data.streakGames],
        ['Time played', stats.seconds === null ? null : duration(stats.seconds)],
        ['Sessions', stats.sessions],
      ]),
    )
  }
  page('Play streak', 'story-milestones', token('flame', '#ff7444'), ...children)
}

function addAchievements(page, data) {
  const rewards = div('rare-rewards')
  if (data.rare && data.rare <= 60) {
    rewards.setAttribute('aria-hidden', 'true')
    for (let i = 0; i < data.rare; i++) rewards.append(stagger(node('span', 'rare-gem'), i))
  }
  const detail =
    data.rare && data.achievementGames
      ? 'Across ' +
        number(data.achievementGames) +
        ' games, you earned ' +
        number(data.rare) +
        ' rare ' +
        (data.rare === 1 ? 'achievement.' : 'achievements.')
      : data.achievementGames
        ? 'Unlocked across ' + number(data.achievementGames) + ' games.'
        : ''
  page(
    'Achievements',
    'story-achievements',
    token('trophy', '#ffca65'),
    caption('Achievements unlocked'),
    title(number(data.achievements)),
    line(detail),
    rewards,
  )
}

function chapters(data, card, finish, go, framing, backlog, reduced) {
  const pages = []
  function page(label, kind, ...children) {
    const section = node('section', 'story-page ' + kind, div('story-content', ...children))
    section.setAttribute('aria-label', label)
    section.index = pages.length
    pages.push(section)
    return section
  }
  const digits = Array.from(String(data.year), (d, i) => stagger(node('span', '', d), i))
  const year = node('h2', 'story-year', ...digits)
  year.setAttribute('aria-label', String(data.year))
  page('Start', 'story-intro', caption('Your year on Steam'), year)

  const count = node('span', 'story-counter', number(Math.floor(data.seconds / 3600)))
  const time =
    data.seconds >= 3600
      ? [
          count,
          node('span', 'story-unit', 'h '),
          Math.floor((data.seconds % 3600) / 60),
          node('span', 'story-unit', 'm'),
        ]
      : [duration(data.seconds)]
  const total = node('h2', 'story-number', ...time)
  const stats = [
    data.gameCount != null && number(data.gameCount) + ' games',
    data.sessions != null && number(data.sessions) + ' sessions',
  ]
    .filter(Boolean)
    .join(' · ')
  const heading = div('playtime-heading', caption(stats || 'Time in game'), total)
  if (backlog) {
    backlog.view.prepend(heading)
    page('Playtime', 'story-time story-backlog', backlog.view)
  } else {
    page('Playtime', 'story-time', token('clock', '#93edff'), heading)
  }
  const highlights = data.library && analyze(data.library)
  if (highlights) addProfile(page, highlights)
  if (data.games.length) addGames(page, data, go, framing)
  if (highlights) {
    addFinish(page, highlights)
    addRace(page, data.library, reduced)
  }
  if (data.months.some((m) => m?.seconds)) page('Months', 'story-calendar', ...monthChart(data.months))

  if (highlights) {
    addWinners(page, highlights)
    addObsession(page, highlights)
    addFlow(page, data.library)
    addComeback(page, highlights)
  }
  if (data.platforms.length) {
    const lead = data.platforms[0]
    const sessions = data.devices?.find((d) => d.name === lead.name)?.sessions
    const rows = data.platforms.map((p, i) => {
      const bar = div('story-meter')
      bar.style.width = p.percent + '%'
      return stagger(
        div(
          'story-platform',
          node('span', '', p.name),
          div('story-track', bar),
          node('strong', '', share(p.percent)),
        ),
        i,
      )
    })
    page(
      'Platforms',
      'story-devices',
      token('games', '#87f1d2'),
      caption('Where you played'),
      title(lead.name),
      line(
        sessions && data.sessions > 1
          ? `${number(sessions)} of your ${number(data.sessions)} sessions ${sessions === 1 ? 'was' : 'were'} on ${lead.name}.`
          : share(lead.percent) + ' of your playtime',
      ),
      div('story-platforms', ...rows),
    )
  }
  if (data.library) addFlow(page, data.library, true)
  if (data.streak) addStreak(page, data)
  if (data.achievements) addAchievements(page, data)

  if (data.library) addMosaic(page, data)
  const recap = node('canvas', 'story-recap')
  recap.width = card.width
  recap.height = card.height
  recap.getContext('2d').drawImage(card, 0, 0)
  recap.setAttribute('aria-label', data.year + ' recap card preview')
  page(
    'Your card',
    'story-end',
    caption('Your ' + data.year + ' recap'),
    recap,
    button('story-finish', 'Customize & share →', finish),
  )
  return pages
}

function bindGestures(dialog, wheel, step) {
  // Keep the listener on a stable target as the pane under the cursor becomes inert.
  const controller = new AbortController()
  window.addEventListener(
    'wheel',
    (event) => {
      if (!dialog.open || event.ctrlKey || event.metaKey) return
      event.preventDefault()
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? dialog.clientHeight : 1
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
      wheel.scroll(event.deltaY * unit, event.timeStamp)
    },
    { capture: true, passive: false, signal: controller.signal },
  )
  dialog.addEventListener('close', () => controller.abort(), { once: true })

  let start = null
  dialog.addEventListener(
    'touchstart',
    (event) => {
      start =
        event.touches.length === 1 && !event.target.closest('input, select') ? event.touches[0] : null
    },
    { passive: true },
  )
  dialog.addEventListener(
    'touchmove',
    (event) => {
      if (!start || event.touches.length !== 1) return
      const dx = start.clientX - event.touches[0].clientX
      const dy = start.clientY - event.touches[0].clientY
      if (Math.abs(dy) < 36 || Math.abs(dy) <= Math.abs(dx)) return
      if (event.cancelable) event.preventDefault()
      start = null
      step(Math.sign(dy))
    },
    { passive: false },
  )
  dialog.ontouchcancel = dialog.ontouchend = () => {
    start = null
  }
}

export function playStory(data, card) {
  const dialog = node('dialog', 'story')
  dialog.setAttribute('aria-label', data.year + ' Steam Replay')
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const scene = node('canvas', 'story-sky')
  const track = div('story-scroll')
  track.tabIndex = 0
  const framing = autoFrame()
  const backlog = marathon(data, reduced)
  const pages = chapters(data, card, finish, go, framing, backlog, reduced)
  track.append(...pages)
  const last = pages.length - 1
  let active = -1,
    closing = false
  const steps = pages.map((page, i) => {
    const step = button('story-step', '', () => go(i))
    step.title = page.getAttribute('aria-label')
    step.setAttribute('aria-label', step.title)
    return step
  })
  const brand = node('img', '')
  brand.src = 'assets/mark.svg'
  brand.alt = ''
  const jump = node('select', '')
  jump.setAttribute('aria-label', 'Jump to a chapter')
  pages.forEach((p, i) => jump.add(new Option(i + 1 + ' · ' + p.getAttribute('aria-label'), i)))
  jump.onchange = () => go(Number(jump.value))
  const skip = button('story-skip', 'Skip to card →', finish)
  const next = button('story-next', '', () => go(active === last ? 0 : active + 1))
  const hud = div(
    'story-hud',
    div('story-jump', div('story-brand', brand, 'Steam Replay'), jump),
    div('story-steps', ...steps),
    skip,
  )
  dialog.append(div('story-landscape'), div('story-shade'), scene, track, hud, next)
  document.body.append(dialog)
  dialog.showModal()
  track.focus({ preventScroll: true })
  const sky = nightSky(scene, reduced)
  let countFrame
  const counter = dialog.querySelector('.story-counter')
  function countTime() {
    if (!counter || reduced.matches) return
    const start = performance.now() + 215
    const total = Math.floor(data.seconds / 3600)
    function frame(now) {
      const f = Math.min(1, Math.max(0, (now - start) / 1050))
      counter.textContent = number(Math.round(total * (1 - (1 - f) ** 3)))
      if (f < 1) countFrame = requestAnimationFrame(frame)
    }
    frame(start)
  }
  const wheel = wheelNavigation((direction) => go(active + direction, true), reduced.matches ? 0 : 680)
  function go(index, fromWheel = false) {
    if (!fromWheel) wheel.cancel()
    const target = Math.max(0, Math.min(last, index))
    if (closing || target === active) return false
    pages[active]?.leave?.()
    active = target
    jump.value = String(active)
    sky.chapter(active / last)
    dialog.style.setProperty('--night', active === 0 ? 0 : active === last ? 0.64 : 1)
    pages.forEach((page, i) => {
      page.classList.toggle('arrived', i === active)
      page.inert = i !== active
      if (i === active) steps[i].setAttribute('aria-current', 'step')
      else steps[i].removeAttribute('aria-current')
      steps[i].classList.toggle('past', i < active)
    })
    loadArtwork(pages[active])
    pages[active].enter?.()
    dialog.dataset.chapter = pages[active].classList[1]
    backlog?.active(pages[active].classList.contains('story-backlog'))
    skip.textContent = active === last ? 'Open editor →' : 'Skip to card →'
    next.textContent = active === 0 ? 'Scroll to begin' : active === last ? '↑ Back to start' : ''
    next.classList.toggle('restart', active === last)
    next.setAttribute('aria-label', active === last ? 'Back to start' : 'Next chapter')
    cancelAnimationFrame(countFrame)
    if (active === 1) countTime()
    return true
  }
  function finish() {
    if (closing) return
    closing = true
    wheel.cancel()
    dialog.classList.add('leaving')
    setTimeout(() => dialog.close(), reduced.matches ? 0 : 360)
  }
  dialog.oncancel = (e) => {
    e.preventDefault()
    finish()
  }
  dialog.onclose = () => {
    wheel.cancel()
    pages[active]?.leave?.()
    sky.stop()
    framing.stop()
    backlog?.stop()
    cancelAnimationFrame(countFrame)
    dialog.remove()
    document.getElementById('play-story').focus({ preventScroll: true })
    if (matchMedia('(max-width:850px)').matches)
      document.getElementById('preview-label').scrollIntoView({ block: 'start' })
  }
  dialog.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input, select')) return
    const keys = {
      ArrowDown: active + 1,
      ArrowUp: active - 1,
      PageDown: active + 1,
      PageUp: active - 1,
      Home: 0,
      End: last,
    }
    if (e.key === ' ' && e.target === track) keys[' '] = active + (e.shiftKey ? -1 : 1)
    if (Object.hasOwn(keys, e.key)) {
      e.preventDefault()
      if (!e.repeat) go(keys[e.key])
    }
  }
  bindGestures(dialog, wheel, (direction) => go(active + direction))
  go(0)
}
