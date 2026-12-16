// Build a single static lookup. Fetching the same file for every player
// means even the Pages request paths reveal no app IDs.
import { readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'

const files = process.argv.slice(2)
const sources = files.length
  ? files
  : ['game', 'demo', 'application'].map(
      (type) =>
        'https://raw.githubusercontent.com/Austrum-lab/steam-appdb/master/data/' + type + '.json',
    )
const names = {}
for (const source of sources) {
  const apps = source.startsWith('https:')
    ? await (await fetch(source)).json()
    : JSON.parse(await readFile(source))
  for (const { appid, name } of apps) {
    if (Number.isSafeInteger(appid) && typeof name === 'string' && name.trim())
      names[appid] = name.trim()
  }
}
if (!names[730] || Object.keys(names).length < 100000) throw Error('Incomplete catalog')
await writeFile(
  new URL('../docs/assets/titles.json.gz', import.meta.url),
  gzipSync(JSON.stringify(names), { level: 9 }),
)
console.log('Saved', Object.keys(names).length, 'titles')
