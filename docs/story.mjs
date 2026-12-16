import { duration, gameMoment, streakDetails, worldLaps } from './moments.mjs'
import { monthNames, number, share } from './replay.mjs?v=4'
import { sprite } from './card.mjs?v=4'
import { nightSky } from './sky.mjs'

function node(tag, cls, ...children) {
  const el = document.createElement(tag)
  el.className = cls
  el.append(...children)
  return el
}
const div = (cls, ...children) => node('div', cls, ...children)
const caption = (text) => node('p', 'story-kicker', text)
const title = (text) => node('h2', 'story-title', text)
const line = (text) => node('p', 'story-copy', text)
function button(cls, text, fn) {
  const b = node('button', cls, text)
  b.type = 'button'
  b.onclick = fn
  return b
}
function token(key, color) {
  const canvas = node('canvas', 'story-token')
  canvas.width = canvas.height = 64
  sprite(canvas.getContext('2d'), key, 32, 32, color, 4)
  canvas.setAttribute('aria-hidden', 'true')
  return canvas
}
const stagger = (el, i) => {
  el.style.setProperty('--i', i)
  return el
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

function raceDistance(data) {
  const car = node('img', 'story-car')
  car.src = 'assets/endurance.svg'
  car.alt = ''
  const copy = line('')
  copy.setAttribute('aria-live', 'polite')
  const speed = node('input', 'story-speed')
  speed.type = 'range'
  speed.min = 10
  speed.max = 250
  speed.step = 5
  speed.value = 200
  speed.setAttribute('aria-label', 'Driving speed in miles per hour')
  const reading = node('output', '')
  function changeSpeed() {
    const mph = Number(speed.value)
    const { miles, laps, remaining } = worldLaps(data.seconds, mph)
    reading.textContent = mph + ' mph'
    speed.setAttribute('aria-valuetext', reading.textContent)
    const distance = node('strong', '', number(miles) + ' miles')
    const lead = 'If you drove at ' + mph + ' mph for that long, you’d cover '
    if (!laps) {
      copy.replaceChildren(
        lead,
        distance,
        '. That’s ' + number((miles / 24901) * 100) + '% of a lap around Earth.',
      )
    } else {
      const lapText = node(
        'strong',
        '',
        laps + (laps === 1 ? ' full lap' : ' full laps') + ' around Earth',
      )
      copy.replaceChildren(
        lead,
        distance,
        '. That’s ',
        lapText,
        remaining ? ' and ' + number(remaining) + ' miles into lap ' + (laps + 1) + '.' : '.',
      )
    }
  }
  speed.oninput = changeSpeed
  changeSpeed()
  return [car, div('story-distance', copy, div('story-throttle', speed, reading))]
}

function artwork(game, cls) {
  const image = node('img', cls)
  image.alt = ''
  image.crossOrigin = 'anonymous'
  image.referrerPolicy = 'no-referrer'
  image.decoding = 'async'
  image.onload = () => image.classList.add('loaded')
  image.onerror = () => image.remove()
  image.src =
    'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/' + game.id + '/library_hero.jpg'
  return image
}

function addGames(page, data, go) {
  const top = data.games.slice(0, 5)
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
    const note = gameMoment(game, i === 0 ? top[1] : null)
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
    section.prepend(artwork(game, 'spotlight-image'), div('spotlight-shade'))
  }
  const ranks = top.map((game, i) => {
    const meter = div('story-meter')
    meter.style.width = (100 * game.seconds) / (top[0].seconds || 1) + '%'
    const entry = targets.has(game.id)
      ? button('story-rank', '', () => go(targets.get(game.id).index))
      : div('story-rank')
    if (game.id) {
      entry.setAttribute('aria-label', 'View ' + game.name)
      entry.append(div('story-thumb', artwork(game, 'thumb-image')))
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

function chapters(data, card, finish, go) {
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
  page(
    'Playtime',
    'story-time',
    ...(data.seconds >= 3600 ? [] : [token('clock', '#93edff')]),
    caption('Time in game'),
    node('h2', 'story-number', ...time),
    ...(data.seconds >= 3600 ? raceDistance(data) : []),
    facts([
      ['Games played', data.gameCount != null ? number(data.gameCount) : null],
      ['Sessions', data.sessions != null ? number(data.sessions) : null],
    ]),
  )
  if (data.games.length) addGames(page, data, go)
  if (data.months.some((m) => m?.seconds)) page('Months', 'story-calendar', ...monthChart(data.months))

  if (data.platforms.length) {
    const lead = data.platforms[0]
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
        lead.name === 'Steam Deck' && data.deckSessions && data.sessions
          ? 'You picked up your Deck for ' +
              number(data.deckSessions) +
              ' of ' +
              number(data.sessions) +
              ' sessions.'
          : share(lead.percent) + ' of your playtime',
      ),
      div('story-platforms', ...rows),
    )
  }
  if (data.streak) addStreak(page, data)
  if (data.achievements) addAchievements(page, data)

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

export function playStory(data, card) {
  const dialog = node('dialog', 'story')
  dialog.setAttribute('aria-label', data.year + ' Steam Replay')
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const scene = node('canvas', 'story-sky')
  const track = div('story-scroll')
  track.tabIndex = 0
  const pages = chapters(data, card, finish, go)
  // Only empty snap targets move. The visible chapters share one pinned stage.
  const stops = pages.map((_, i) => stagger(div('story-stop'), i))
  track.append(div('story-stage', ...pages), ...stops)
  const last = pages.length - 1
  let active = -1,
    closing = false
  function go(index) {
    const target = stops[Math.max(0, Math.min(last, index))]
    track.scrollTo({ top: target.offsetTop, behavior: 'instant' })
  }
  const steps = pages.map((page, i) => {
    const step = button('story-step', '', () => go(i))
    step.title = page.getAttribute('aria-label')
    step.setAttribute('aria-label', step.title)
    return step
  })
  const brand = node('img', '')
  brand.src = 'assets/mark.svg'
  brand.alt = ''
  const skip = button('story-skip', 'Skip to card →', finish)
  const next = button('story-next', '', () => go(active === last ? 0 : active + 1))
  const hud = div(
    'story-hud',
    div('story-brand', brand, 'Steam Replay'),
    div('story-steps', ...steps),
    skip,
  )
  dialog.append(div('story-landscape'), div('story-shade'), scene, track, hud, next)
  document.body.append(dialog)
  dialog.showModal()
  track.focus({ preventScroll: true })
  const sky = nightSky(scene, reduced)
  let countFrame, updateFrame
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
  function update() {
    updateFrame = null
    const step = stops[1].offsetTop
    const nearest = Math.min(last, Math.max(0, Math.round(track.scrollTop / step)))
    if (nearest === active) return
    active = nearest
    sky.chapter(active / last)
    dialog.style.setProperty('--night', active === 0 ? 0 : active === last ? 0.64 : 1)
    pages.forEach((page, i) => {
      page.classList.toggle('arrived', i === active)
      page.inert = i !== active
      if (i === active) steps[i].setAttribute('aria-current', 'step')
      else steps[i].removeAttribute('aria-current')
      steps[i].classList.toggle('past', i < active)
    })
    dialog.dataset.chapter = pages[active].classList[1]
    skip.textContent = active === last ? 'Open editor →' : 'Skip to card →'
    next.textContent = active === 0 ? 'Scroll to begin' : active === last ? '↑ Back to start' : ''
    next.classList.toggle('restart', active === last)
    next.setAttribute('aria-label', active === last ? 'Back to start' : 'Next chapter')
    cancelAnimationFrame(countFrame)
    if (active === 1) countTime()
  }
  function schedule() {
    if (!updateFrame) updateFrame = requestAnimationFrame(update)
  }
  function finish() {
    if (closing) return
    closing = true
    dialog.classList.add('leaving')
    setTimeout(() => dialog.close(), reduced.matches ? 0 : 360)
  }
  dialog.oncancel = (e) => {
    e.preventDefault()
    finish()
  }
  dialog.onclose = () => {
    sky.stop()
    window.removeEventListener('resize', schedule)
    cancelAnimationFrame(countFrame)
    cancelAnimationFrame(updateFrame)
    dialog.remove()
    document.getElementById('play-story').focus({ preventScroll: true })
    if (matchMedia('(max-width:850px)').matches)
      document.getElementById('preview-label').scrollIntoView({ block: 'start' })
  }
  dialog.onkeydown = (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || e.target.matches('input')) return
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
      go(keys[e.key])
    }
  }
  track.addEventListener('scroll', schedule, { passive: true })
  window.addEventListener('resize', schedule)
  update()
}
