// Small stroke icons shared by the editor controls.
const paths = {
  help: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2M12 17h.01',
  github:
    'M9 22v-3c-3 1-4 0-5-2l-1-1m12 6v-3.5c0-1-.2-1.6-1-2.3 4.5-.5 7-2 7-7 0-1.4-.5-2.4-1.5-3.4.3-1.1.4-2-.2-3.5-1 0-2.5.5-4 1.5a14 14 0 0 0-6.6 0C7 2.8 5.6 2.3 4.7 2.3c-.6 1.5-.5 2.4-.2 3.5C3.5 6.8 3 7.8 3 9.2c0 5 2.5 6.5 7 7-.8.7-1 1.3-1 2.3V22',
  file: 'M14 2H5v7m14 3V7l-5-5v5h5M5 19v3h14V12M2 14h11m-4-4 4 4-4 4',
  sliders:
    'M3 7h3m4 0h11M3 17h10m4 0h4M10 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  link: 'M9 15l6-6M7 12l-3 3a4 4 0 0 0 6 6l3-3m-2-12 3-3a4 4 0 0 1 6 6l-3 3',
  external: 'M14 3h7v7m0-7L10 14M9 5H5q-2 0-2 2v12q0 2 2 2h12q2 0 2-2v-4',
  sparkles:
    'M10 3c1.5 7 2 8 8 9-6 1-6.5 2-8 9-1.5-7-2-8-8-9 6-1 6.5-2 8-9M19 2v5m-2.5-2.5h5M19 17v4m-2-2h4',
  reset: 'M3 4v6h6M3 10a9 9 0 1 1 2 8',
  lock: 'M6 10h12q2 0 2 2v8q0 2-2 2H6q-2 0-2-2v-8q0-2 2-2M7 10V7a5 5 0 0 1 10 0v3m-5 5v2',
  expand: 'M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6',
  share: 'M12 15V2m-5 5 5-5 5 5M6 10H4q-1 0-1 1v9q0 1 1 1h16q1 0 1-1v-9q0-1-1-1h-2',
  download: 'M12 3v12m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4',
  chart: 'M4 20v-9m7 9V4m7 16v-6',
  close: 'M6 6l12 12M6 18 18 6',
}
for (const icon of document.querySelectorAll('[data-icon]')) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  for (const [key, val] of Object.entries({
    width: 17,
    height: 17,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': 1.8,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
    'aria-hidden': true,
  }))
    svg.setAttribute(key, val)
  const path = document.createElementNS(svg.namespaceURI, 'path')
  path.setAttribute('d', paths[icon.dataset.icon])
  svg.append(path)
  icon.append(svg)
}
