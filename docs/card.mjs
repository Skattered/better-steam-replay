import { hours, number, share, monthNames } from './replay.mjs?v=7'

export const themes = [
  {
    name: 'Sunset',
    hue: 0,
    base: '#101025',
    colors: ['#b19aff', '#ff956f', '#65dcd3', '#ffd075', '#fa84bf'],
  },
  {
    name: 'Aurora',
    hue: 155,
    base: '#081928',
    colors: ['#5ce6d2', '#c394ff', '#7cbaff', '#ffad90', '#ff8ac8'],
  },
  {
    name: 'Glacier',
    hue: 225,
    base: '#0e1430',
    colors: ['#75bfff', '#ff9cba', '#a495ff', '#72f1de', '#ffe17d'],
  },
]

// Each sprite uses the theme accent, a highlight and a shadow.
const sprites = {
  clock: [
    '    aaaaa    ',
    '  aa.....aa  ',
    ' a...w.....a ',
    ' a...w.....a ',
    'a....w......a',
    'a....w......a',
    'a....www....a',
    'a.......w...a',
    'a...........a',
    ' a.........a ',
    ' a.........a ',
    '  aa.....aa  ',
    '    aaaaa    ',
  ],
  games: [
    '  aaa     aaa  ',
    ' aaaaaaaaaaaaa ',
    ' aaaaaaaaaaaaa ',
    'aaa.aaaaaaa.aaa',
    'aa...aaaa.aaaaa',
    'aaa.aaaaaaaaaaa',
    'aaaaaaaaaaaaaaa',
    'aaaaa     aaaaa',
    'aaaa       aaaa',
    ' aa         aa ',
  ],
  trophy: [
    '  aaaaaaaaa  ',
    '  awwaaaaaa  ',
    'aaawaaaaaamaa',
    'a.awaaaaaam.a',
    'a.aaaaaaaam.a',
    ' aaaaaaaamaa ',
    '  amaaaaama  ',
    '    mmmmm    ',
    '      a      ',
    '      a      ',
    '    aaaaa    ',
    '   aaaaaaa   ',
    '   mmmmmmm   ',
  ],
  flame: [
    '      a     ',
    '      aa    ',
    '     aaa    ',
    '    aaaaa   ',
    '    aaaaa  a',
    ' a aaaaaa aa',
    ' aaaaaaaaaaa',
    'aaaaaaaaaaaa',
    'aaaaaawwaaaa',
    'aaaawwwwaaaa',
    'aaaawwwwwaaa',
    ' aaawwwwwaa ',
    '  aawwwwaa  ',
    '    aaaa    ',
  ],
  sessions: ['  aaa  ', ' a   a ', 'a  w  a', 'a  ww a', 'a     a', ' a   a ', '  aaa  '],
}

export function sprite(ctx, key, cx, cy, color, unit = 2) {
  const grid = sprites[key]
  const colors = { a: color, w: key === 'flame' ? '#ffdf78' : '#fff8e1', m: '#d98c35' }
  grid.forEach((row, y) =>
    [...row].forEach((v, x) => {
      if (!colors[v]) return
      ctx.fillStyle = colors[v]
      ctx.fillRect(cx + (x - grid[0].length / 2) * unit, cy + (y - grid.length / 2) * unit, unit, unit)
    }),
  )
}

export function render(canvas, art, data, options) {
  const { theme, name, titles, games, months, platforms } = options
  const { base, colors } = theme
  const white = '#faf9ff',
    muted = '#b2b1c9',
    line = '#ffffff21'
  const right = platforms || months
  const split = games && right
  const height = !games && !right ? 386 : !games && !(months && platforms) ? 580 : 720
  canvas.width = 1600
  canvas.height = height * 2
  const ctx = canvas.getContext('2d')
  ctx.scale(2, 2)

  function rect(x, y, w, h, color, radius = 0) {
    ctx.fillStyle = color
    if (!radius) return ctx.fillRect(x, y, w, h)
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, radius)
    ctx.fill()
  }
  function label(
    text,
    x,
    y,
    size,
    weight = 500,
    color = white,
    align = 'left',
    width = 800,
    font = 'Inter',
  ) {
    ctx.font = weight + ' ' + size + 'px ' + font + ', sans-serif'
    ctx.fillStyle = color
    ctx.textAlign = align
    const chars = Array.from(String(text))
    if (ctx.measureText(text).width > width) {
      while (chars.length && ctx.measureText(chars.join('') + '…').width > width) chars.pop()
      text = chars.join('') + '…'
    }
    ctx.fillText(text, x, y)
  }
  function heading(title, x, y) {
    label(title, x, y, 17, 750)
  }
  rect(0, 0, 800, height, base)
  if (art.naturalWidth) {
    ctx.save()
    ctx.filter = 'hue-rotate(' + theme.hue + 'deg)'
    ctx.drawImage(art, 0, 0, 800, 267)
    ctx.restore()
    const fade = ctx.createLinearGradient(0, 182, 0, 267)
    fade.addColorStop(0, base + '00')
    fade.addColorStop(1, base)
    rect(0, 182, 800, 85, fade)
  }
  ctx.shadowColor = '#0d0a25'
  ctx.shadowOffsetY = 7
  const shift = name ? 10 : 0
  label('STEAM REPLAY', 42, 111 - shift, 66, 400, white, 'left', 490, 'Jersey')
  label(data.year, 40, 198 - shift, 116, 400, colors[1], 'left', 380, 'Jersey')
  if (name) label(name, 45, 224, 22, 700, white, 'left', 375)
  ctx.shadowOffsetY = 0
  ctx.shadowColor = 'transparent'

  const stats = [
    ['clock', 'Hours played', hours(data.seconds), colors[0]],
    ['games', 'Games played', data.gameCount, colors[2]],
    ['trophy', 'Achievements', data.achievements, '#ffcf5f'],
    ['flame', 'Day streak', data.streak, '#ff825c'],
    ['sessions', 'Sessions', data.sessions, colors[1]],
  ]
    .filter((item) => item[2] != null)
    .slice(0, 4)
  const cell = 748 / stats.length
  stats.forEach(([key, caption, n, accent], i) => {
    const cx = 26 + cell * (i + 0.5)
    const value = typeof n === 'number' ? number(n) : n
    if (i) rect(cx - cell / 2, 282, 1, 56, line)
    const size = value.length > 7 ? 26 : 32
    ctx.font = '800 ' + size + 'px Inter'
    const width = ctx.measureText(value).width
    sprite(ctx, key, cx - width / 2 - 6, 297, accent, key === 'sessions' ? 4 : 2)
    label(value, cx + 20, 308, size, 800, white, 'center')
    label(caption, cx, 335, 15, 500, muted, 'center')
  })
  if (!games && !right) return
  rect(40, 369, 720, 1, line)
  if (split) rect(412, 401, 1, 279, line)
  if (games) {
    const end = split ? 378 : 760
    heading('TOP GAMES', 40, 415)
    if (!data.games.length) label('No game times reported', 40, 465, 16, 500, muted)
    data.games.slice(0, 5).forEach((game, i) => {
      const y = 457 + i * 50
      label('0' + (i + 1), 40, y, 15, 700, colors[0])
      label(titles[i] || game.name, 76, y, 16, 600, white, 'left', end - 76 - 86)
      label(hours(game.seconds) + ' h', end, y, 15, 550, muted, 'right')
      rect(76, y + 12, end - 76, 6, '#ffffff17', 3)
      const ratio = game.seconds / (data.games[0].seconds || 1)
      if (ratio) rect(76, y + 12, (end - 76) * ratio, 6, colors[0], 3)
    })
  }
  const x = split ? 447 : 40
  const w = 760 - x
  const column = games && !(months && platforms)
  const top = column ? 466 : 415
  if (platforms) {
    heading('PLATFORMS', x, top)
    const total = data.platforms.reduce((n, p) => n + p.percent, 0)
    if (!total) label('No platform data reported', x, top + 43, 16, 500, muted)
    // Use independent bars if Steam reports overlapping platform shares.
    const overlap = total > 100.1
    let start = x
    let left = x,
      row = top + 60
    data.platforms.forEach((p, i) => {
      const text = p.name + ' ' + share(p.percent)
      ctx.font = '500 14px Inter'
      const space = ctx.measureText(text).width + 31
      if (left + space - 15 > 760) {
        left = x
        row += 22
      }
      rect(left, row - 10, 9, 9, colors[i], 3)
      label(text, left + 15, row, 14, 500, white)
      left += space
      const width = w * (overlap ? 1 / data.platforms.length : p.percent / Math.max(100, total))
      if (overlap) rect(start, top + 19, width - 3, 12, '#ffffff15', 3)
      rect(start, top + 19, Math.max(1, width * (overlap ? p.percent / 100 : 1) - 2), 12, colors[i], 3)
      start += width
    })
  }
  if (months) {
    const y = platforms ? 552 : top
    const peak = Math.max(0, ...data.months.map((m) => m?.seconds || 0))
    heading('MONTHLY PLAYTIME', x, y)
    if (!data.months.some(Boolean)) label('No monthly data reported', x, y + 45, 16, 500, muted)
    else {
      if (peak) {
        const best = monthNames[data.months.findIndex((m) => m?.seconds === peak)]
        label(best.slice(0, 3) + ' · ' + hours(peak) + ' h', 760, y, 14, 600, colors[1], 'right')
      }
      const step = w / 12
      data.months.forEach((m, i) => {
        const bar = m?.seconds ? Math.max(3, (84 * m.seconds) / peak) : 2
        const color = !m?.seconds ? line : m.seconds === peak ? colors[1] : colors[0]
        rect(x + i * step + 3, y + 104 - bar, step - 6, bar, color, [4, 4, 0, 0])
        label(monthNames[i][0], x + (i + 0.5) * step, y + 128, 13, 600, muted, 'center')
      })
    }
  }
}
