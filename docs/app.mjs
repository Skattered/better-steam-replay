import { lookup } from './catalog.mjs'
import { loadReplay } from './import.mjs'
import './icons.mjs'
import { playStory } from './story.mjs?v=7'
import { render, themes } from './card.mjs?v=7'
import { replayLink, parseReplay, number, monthNames, share } from './replay.mjs?v=7'

const $ = (id) => document.getElementById(id)
const sample = {
  year: 2026,
  playedIds: [1245620, 1086940, 1091500, 1145350, 413150],
  seconds: 1184 * 3600,
  gameCount: 47,
  achievements: 326,
  streak: 28,
  sessions: 871,
  games: [
    ['Elden Ring', 312],
    ['Baldur’s Gate 3', 241],
    ['Cyberpunk 2077', 168],
    ['Hades II', 124],
    ['Stardew Valley', 89],
  ].map(([name, h]) => ({ name, seconds: h * 3600 })),
  months: [74, 108, 62, 85, 132, 64, 96, 126, 85, 104, 168, 80].map((h, i) => ({
    seconds: h * 3600,
    games: [7, 8, 6, 9, 13, 8, 9, 11, 8, 12, 14, 10][i],
    sessions: [56, 74, 52, 66, 89, 49, 62, 98, 64, 79, 123, 59][i],
  })),
  platforms: [
    { name: 'Windows', percent: 72 },
    { name: 'Steam Deck', percent: 23 },
    { name: 'Linux', percent: 5 },
  ],
}
let data = sample,
  theme = themes[0]
const art = new Image()
art.src = 'assets/sunset.png'
const fonts = [document.fonts.load('64px Jersey'), document.fonts.load('600 16px Inter')]
const ready = Promise.allSettled([art.decode(), ...fonts])
const card = $('card')
const sections = ['games', 'platforms', 'months']

function design() {
  const titles = Array.from($('editors').children, (el) => el.value.trim())
  const visible = Object.fromEntries(sections.map((key) => [key, $(key).checked]))
  return { theme, titles, name: $('name').value.trim(), ...visible }
}
function draw() {
  render(card, art, data, design())
}
ready.then(draw)

function tab(custom) {
  $('import').hidden = custom
  $('custom').hidden = !custom
  $('custom-tab').setAttribute('aria-pressed', custom)
  $('import-tab').setAttribute('aria-pressed', !custom)
}
$('custom-tab').onclick = () => tab(true)
$('import-tab').onclick = () => tab(false)
$('help').onclick = $('find').onclick = () => $('instructions').showModal()
for (const dialog of document.querySelectorAll('dialog')) {
  dialog.onclick = (e) => {
    if (e.target === dialog) dialog.close()
  }
}

function chooseTheme(value) {
  theme = value
  for (const button of $('themes').children)
    button.setAttribute('aria-pressed', button.textContent === theme.name)
  draw()
}
for (const value of themes) {
  const button = document.createElement('button')
  button.textContent = value.name
  button.onclick = () => chooseTheme(value)
  button.setAttribute('aria-pressed', value === theme)
  $('themes').append(button)
}
function editors() {
  $('editors').replaceChildren()
  $('titles').hidden = !data.games.length
  data.games.slice(0, 5).forEach((game, i) => {
    const input = document.createElement('input')
    input.maxLength = 100
    input.setAttribute('aria-label', 'Game ' + (i + 1) + (game.id ? ' (Steam app ' + game.id + ')' : ''))
    input.placeholder = game.name
    input.value = game.name
    $('editors').append(input)
  })
}
$('custom').oninput = draw
$('reset').onclick = () => {
  $('name').value = ''
  for (const key of sections) $(key).checked = true
  editors()
  chooseTheme(themes[0])
}

function duration(seconds) {
  if (seconds == null) return '—'
  return (
    number(Math.floor(seconds / 3600)) +
    'h ' +
    Math.floor((seconds % 3600) / 60) +
    'm ' +
    (seconds % 60) +
    's'
  )
}
function summary() {
  const root = $('summary')
  root.replaceChildren()
  function note(text) {
    const p = document.createElement('p')
    p.textContent = text
    root.append(p)
  }
  function table(headers, rows) {
    const table = document.createElement('table')
    for (const [index, values] of [headers, ...rows].entries()) {
      const tr = table.insertRow()
      for (const val of values) {
        const cell = document.createElement(index ? 'td' : 'th')
        cell.textContent = val ?? '—'
        tr.append(cell)
      }
    }
    root.append(table)
  }
  note(
    [
      data.year + ' · ' + duration(data.seconds),
      data.gameCount != null && data.gameCount + ' games',
      data.achievements != null && data.achievements + ' achievements',
      data.streak != null && data.streak + ' day streak',
      data.sessions != null && data.sessions + ' sessions',
    ]
      .filter(Boolean)
      .join(' · '),
  )
  note(data.platforms.map((p) => p.name + ' ' + share(p.percent)).join(' · '))
  if (data.games.length)
    table(
      ['Top games', 'Playtime'],
      data.games.map((g) => [g.name, duration(g.seconds)]),
    )
  note('Unreported values appear as a dash.')
  table(
    ['Month', 'Playtime', 'Games', 'Sessions'],
    data.months.map((m, i) => [monthNames[i], duration(m?.seconds), m?.games, m?.sessions]),
  )
}
editors()
summary()

function checkLink(showError) {
  const link = $('api')
  link.removeAttribute('href')
  link.setAttribute('aria-disabled', true)
  $('link-error').textContent = ''
  try {
    const parsed = replayLink($('link').value)
    link.href = parsed.href
    link.setAttribute('aria-disabled', false)
    return parsed
  } catch (error) {
    if (showError) $('link-error').textContent = error.message
  }
}
$('link').oninput = () => checkLink(false)
$('link').onblur = () => checkLink(!!$('link').value)
$('api').onclick = (e) => {
  if (!checkLink(true)) {
    e.preventDefault()
    $('link').focus()
  }
}
$('api').onkeydown = (e) => {
  if (e.key === 'Enter' && !$('api').hasAttribute('href')) $('api').click()
}
$('json').oninput = () => {
  $('data-error').textContent = ''
}

async function resolveNames(replay) {
  const games = [...replay.library.games, ...replay.games]
  if (!games.length) return
  const [names, genres] = await Promise.all([
    lookup('titles').catch(() => null),
    lookup('genres').catch(() => ({})),
  ])
  for (const game of games) {
    game.name = names?.[game.id] || 'App ' + game.id
    game.genre = genres[game.id]
  }
  // Some demos have no library image. Only borrow the parent game's art
  // when its name has one unambiguous match in the local catalog.
  const parents = new Map()
  const parentName = (game) =>
    game.name
      .replace(/\s+(?:[-–—:]\s*)?(?:demo|playtest)$/i, '')
      .trim()
      .toLowerCase()
  const demos = replay.library.games.filter((g) => g.demo && parentName(g) !== g.name.toLowerCase())
  for (const g of demos) parents.set(parentName(g), null)
  if (names && parents.size) {
    for (const id in names) {
      const name = names[id].toLowerCase()
      if (parents.has(name)) parents.set(name, parents.get(name) === null ? Number(id) : false)
    }
    for (const g of demos) g.artId = parents.get(parentName(g)) || g.id
    const artById = new Map(demos.map((g) => [g.id, g.artId]))
    for (const g of replay.games) g.artId = artById.get(g.id)
  }
  if (!names)
    $('notice').textContent = 'Title lookup unavailable. You can edit game names under Customize.'
}

const endpoint = document.documentElement.dataset.replayApi
const automatic = Boolean(endpoint)
$('load').hidden = !automatic
$('manual').open = !automatic
$('automatic-help').hidden = $('fallback-help').hidden = !automatic
$('manual-help').hidden = $('copy-help').hidden = automatic
if (automatic) $('privacy').textContent = 'Public data via Cloudflare. No Replay saved.'

let busy = false
function setBusy(value, source) {
  busy = value
  $('generate').disabled = $('load').disabled = value
  $('json').readOnly = $('link').readOnly = value
  $('replay-form').setAttribute('aria-busy', value)
  $('load').querySelector('span').textContent = value && source === 'link' ? 'Loading…' : 'Load Replay'
  $('generate').querySelector('span').textContent =
    value && source === 'json' ? 'Generating…' : 'Generate recap'
  $('import-status').textContent = value ? 'Loading Replay…' : ''
}

async function importReplay(source) {
  if (busy) return
  const viaLink = source === 'link'
  const expected = checkLink(viaLink || !!$('link').value)
  if (!expected && (viaLink || $('link').value)) return $('link').focus()
  $('data-error').textContent = ''
  $('notice').textContent = ''
  setBusy(true, source)
  try {
    const text = viaLink ? await loadReplay(endpoint, expected) : $('json').value
    const parsed = parseReplay(text, expected)
    $('import-status').textContent = 'Loading game titles…'
    await resolveNames(parsed)
    data = parsed
    $('badge').textContent = 'Your data'
    $('json').value = ''
    $('titles').open = data.games.slice(0, 5).some((g) => g.name === 'App ' + g.id)
    editors()
    summary()
    tab(true)
    draw()
  } catch (error) {
    if (!viaLink) $('manual').open = true
    $(viaLink ? 'link-error' : 'data-error').textContent = error.message
    return
  } finally {
    setBusy(false, source)
  }
  await openStory()
}

$('replay-form').onsubmit = (event) => {
  event.preventDefault()
  if (automatic) importReplay('link')
  else if (checkLink(true)) $('api').focus()
}
$('generate').onclick = () => importReplay('json')

async function openStory() {
  await ready
  if (!document.querySelector('dialog[open]')) playStory(data, card)
}
$('play-story').onclick = openStory

async function png() {
  await ready
  const file = await new Promise((resolve) => card.toBlob(resolve, 'image/png'))
  if (!file) throw Error('PNG export failed')
  const name = 'steam-replay-' + data.year + (data === sample ? '-sample' : '') + '.png'
  return new File([file], name, { type: 'image/png' })
}
if (
  navigator.share &&
  navigator.canShare?.({ files: [new File([''], 'replay.png', { type: 'image/png' })] })
) {
  $('share').hidden = false
  $('share').onclick = async () => {
    try {
      await navigator.share({ files: [await png()] })
    } catch (error) {
      if (error.name !== 'AbortError')
        $('notice').textContent = 'Sharing unavailable. Download the PNG to share it manually.'
    }
  }
}
$('save').onclick = async () => {
  const a = document.createElement('a')
  const file = await png()
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
$('expand').onclick = async () => {
  const zoom = $('zoom')
  const img = zoom.querySelector('img')
  img.src = URL.createObjectURL(await png())
  zoom.onclose = () => URL.revokeObjectURL(img.src)
  zoom.showModal()
}
