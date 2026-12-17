import { lookup } from './catalog.mjs'
import { treemap } from './treemap.mjs'
import { caption, title, button, node, line, div } from './story-ui.mjs'
import { duration } from './moments.mjs'
import { number, share } from './replay.mjs?v=7'

const palette = ['#5350a5', '#964673', '#236767', '#6d429c', '#80464a', '#304980']
const width = 1920,
  height = 1260

function paint(ctx, box, img) {
  const { game, x, y, w, h } = box
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  ctx.fillStyle = palette[game.id % palette.length]
  ctx.fillRect(x, y, w, h)
  if (img) {
    const scale = Math.max(w / img.width, h / img.height)
    ctx.drawImage(
      img,
      x + (w - img.width * scale) / 2,
      y + (h - img.height * scale) / 2,
      img.width * scale,
      img.height * scale,
    )
  }
  const size = Math.min(38, h * 0.26, w * 0.12)
  if (size >= 10 && (!img || (w > 195 && h > 85))) {
    const shade = ctx.createLinearGradient(0, y + h - size * 3, 0, y + h)
    shade.addColorStop(0, 'transparent')
    shade.addColorStop(1, '#060518f5')
    ctx.fillStyle = shade
    ctx.fillRect(x, y, w, h)
    ctx.fillStyle = '#fff'
    ctx.font = '700 ' + size + 'px Inter, sans-serif'
    let name = Array.from(game.name)
    while (name.length > 1 && ctx.measureText(name.join('') + '…').width > w - size) name.pop()
    ctx.fillText(
      name.join('') + (name.join('') === game.name ? '' : '…'),
      x + size * 0.4,
      y + h - size * 0.42,
    )
  } else if (!img && w > 8 && h > 8) {
    ctx.fillStyle = '#ffffffbb'
    ctx.font = 'bold ' + Math.min(h * 0.65, w * 0.55, 58) + 'px Inter, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(Array.from(game.name)[0], x + w / 2, y + h / 2)
  }
  ctx.strokeStyle = '#0e0c23'
  ctx.lineWidth = Math.min(w / 8, h / 8, 4)
  ctx.strokeRect(x, y, w, h)
  ctx.restore()
}

function loadImage(url) {
  return new Promise((resolve) => {
    const image = new Image()
    image.crossOrigin = 'anonymous'
    image.referrerPolicy = 'no-referrer'
    image.onload = () => {
      clearTimeout(timer)
      resolve(image)
    }
    image.onerror = () => {
      clearTimeout(timer)
      resolve(null)
    }
    const timer = setTimeout(() => {
      image.src = ''
      resolve(null)
    }, 6000)
    image.src = url
  })
}

export function addMosaic(page, data) {
  const { ranked, complete } = data.library
  if (!ranked.length || !complete) return
  const boxes = treemap(ranked, width, height)
  const canvas = node('canvas', 'quilt')
  canvas.width = width
  canvas.height = height
  canvas.tabIndex = 0
  canvas.setAttribute(
    'aria-label',
    'Game mosaic sized by playtime. Use left and right arrow keys to inspect each title.',
  )
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const detail = line('Bigger tiles mean more playtime. Select one to see the game.')
  const status = node('span', 'quilt-status')
  const save = button('discovery-action', 'Download mosaic', download)
  const section = page(
    'Game mosaic',
    'discovery mosaic',
    caption('Your year in games'),
    title(number(boxes.length) + (boxes.length === 1 ? ' title' : ' titles')),
    canvas,
    detail,
    div('quilt-actions', save, status),
  )
  let headers
  let cursor = 0,
    running = 0,
    loaded = 0,
    finished = 0,
    visible = false,
    current = -1
  function inspect(i) {
    current = i
    const g = boxes[i].game
    detail.textContent =
      g.name + ' · ' + duration(g.seconds) + ' · ' + share((g.seconds / data.seconds) * 100)
  }
  canvas.onclick = (event) => {
    const r = canvas.getBoundingClientRect()
    const px = ((event.clientX - r.left) * width) / r.width,
      py = ((event.clientY - r.top) * height) / r.height
    const index = boxes.findIndex((b) => px >= b.x && px < b.x + b.w && py >= b.y && py < b.y + b.h)
    if (index >= 0) inspect(index)
  }
  canvas.onkeydown = (e) => {
    if (!['ArrowRight', 'ArrowLeft'].includes(e.key)) return
    e.preventDefault()
    inspect(
      (Math.max(0, current) + (e.key === 'ArrowLeft' ? -1 : current < 0 ? 0 : 1) + boxes.length) %
        boxes.length,
    )
  }
  function progress() {
    save.disabled = finished !== boxes.length
    status.textContent =
      finished === boxes.length
        ? loaded < finished
          ? finished - loaded + ' tiles use labels'
          : 'Artwork ready'
        : 'Loading art · ' + finished + ' / ' + boxes.length
  }
  async function load(box) {
    const id = box.game.artId ?? box.game.id
    const base = 'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/' + id + '/'
    const path = (await headers)[id]
    const cover = path || 'header.jpg'
    const large = box.w >= 225 || box.h >= 225
    const image =
      (await loadImage(base + (large ? 'library_hero.jpg' : cover))) ||
      (await loadImage(base + (large ? cover : 'library_hero.jpg')))
    if (image) {
      paint(ctx, box, image)
      loaded++
      image.onload = image.onerror = null
      image.removeAttribute('src')
    }
    finished++
    running--
    progress()
    pump()
  }
  function pump() {
    while (visible && running < 5 && cursor < boxes.length) {
      running++
      load(boxes[cursor++])
    }
  }
  section.enter = () => {
    visible = true
    headers ??= lookup('headers').catch(() => ({}))
    if (!cursor) for (const box of boxes) paint(ctx, box)
    progress()
    pump()
  }
  section.leave = () => {
    visible = false
  }
  function download() {
    const poster = node('canvas', '')
    poster.width = width
    poster.height = height + 150
    const out = poster.getContext('2d')
    out.fillStyle = '#100e26'
    out.fillRect(0, 0, width, poster.height)
    out.font = '90px Jersey,monospace'
    out.fillStyle = '#ffcd8e'
    out.fillText('STEAM REPLAY ' + data.year, 45, 99)
    out.textAlign = 'right'
    out.fillStyle = '#fff'
    out.font = 'bold 41px Inter,sans-serif'
    out.fillText(number(boxes.length) + ' titles   ·   ' + duration(data.seconds), width - 45, 90)
    out.drawImage(canvas, 0, 150)
    poster.toBlob((blob) => {
      if (!blob) {
        status.textContent = 'PNG export failed'
        return
      }
      const a = node('a', '')
      a.href = URL.createObjectURL(blob)
      a.download = 'steam-mosaic-' + data.year + '.png'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 30000)
    })
  }
}
