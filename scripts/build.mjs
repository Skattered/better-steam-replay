import { mkdir, readFile, writeFile, copyFile, readdir, rm } from 'node:fs/promises'

const source = new URL('../docs/', import.meta.url)
const output = new URL('../dist/steamreplay/', import.meta.url)

// Keep personal snapshots, local tooling, the Worker and its config out of the static asset tree.
await rm(output, { recursive: true, force: true })
await mkdir(new URL('assets/', output), { recursive: true })
const files = (await readdir(source, { withFileTypes: true }))
  .filter((entry) => entry.isFile() && /\.(css|mjs)$/.test(entry.name))
  .map((entry) => entry.name)
for (const name of [
  'mark.svg',
  'sunset.png',
  'inter.woff2',
  'jersey10.woff2',
  'inter-OFL.txt',
  'jersey10-OFL.txt',
  'titles.json.gz',
  'genres.json.gz',
  'headers.json.gz',
  'genres-license.txt',
]) {
  files.push('assets/' + name)
}
await Promise.all(files.map((name) => copyFile(new URL(name, source), new URL(name, output))))
let html = await readFile(new URL('index.html', source), 'utf8')
// Wrangler's built-in live reload injects inline code, blocked by the app's CSP.
// Keep the local watcher external and out of production builds.
if (process.env.WRANGLER_COMMAND === 'dev') {
  const buildId = String(Date.now())
  html = html.replace('</head>', '<script type="module" src="dev-refresh.mjs"></script></head>')
  await writeFile(new URL('dev-version.txt', output), buildId)
  await writeFile(
    new URL('dev-refresh.mjs', output),
    `
    setInterval(async()=>{
      try {
        const response=await fetch('dev-version.txt',{cache:'no-store'})
        if(response.ok && await response.text() !== '${buildId}') location.reload()
      } catch { /* Waiting for a local rebuild. */ }
    },1000)
  `,
  )
}
await writeFile(
  new URL('index.html', output),
  html.replace('<html lang="en">', '<html lang="en" data-replay-api="api/replay">'),
)
await writeFile(
  new URL('../_headers', output),
  `/steamreplay/*
  Cache-Control: no-cache
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  X-Frame-Options: SAMEORIGIN
`,
)
console.log('Built /steamreplay/ with ' + (files.length + 1) + ' public files')
