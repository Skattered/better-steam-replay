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
const stagger = (el, i) => {
  el.style.setProperty('--i', i)
  return el
}
export { node, div, caption, title, line, button, stagger }

export function gameArt(game, cls = 'discovery-art') {
  const img = node('img', cls)
  img.crossOrigin = 'anonymous'
  img.alt = ''
  img.decoding = 'async'
  img.referrerPolicy = 'no-referrer'
  img.dataset.app = game.artId ?? game.id
  img.onerror = () => {
    if (img.src.endsWith('library_hero.jpg')) img.src = img.src.replace('library_hero.jpg', 'header.jpg')
    else img.remove()
  }
  return img
}

export function loadArtwork(root) {
  for (const image of root.querySelectorAll('img[data-app]:not([src])')) {
    image.src =
      'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/' +
      image.dataset.app +
      '/library_hero.jpg'
  }
}
