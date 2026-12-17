import { setTimeout as pause } from 'node:timers/promises'
import { gunzipSync } from 'node:zlib'

const production = 'https://skatte.red'
const base = process.argv[2] || production
if (base !== production && base !== 'http://127.0.0.1:8793') throw Error('Unknown site')

async function check(path, status, options) {
  const response = await fetch(base + path, {
    redirect: 'manual',
    signal: AbortSignal.timeout(10000),
    ...options,
  })
  if (response.status !== status)
    throw Error(path + ' returned ' + response.status + ' instead of ' + status)
  return response
}

async function verify() {
  const path = '/steamreplay/'
  const html = await (await check(path, 200)).text()
  if (!html.includes('data-replay-api="api/replay"'))
    throw Error('Missing Replay app or API configuration')
  const redirect = await check('/steamreplay', 308)
  if (new URL(redirect.headers.get('location'), base).href !== base + path)
    throw Error('Unexpected redirect')
  const app = await check(path + 'app.mjs', 200)
  if (!app.headers.get('content-type')?.includes('javascript')) throw Error('Incorrect module MIME type')
  const catalog = await check(path + 'assets/titles.json.gz', 200)
  const bytes = Buffer.from(await catalog.arrayBuffer())
  if (!JSON.parse(bytes[0] === 31 ? gunzipSync(bytes) : bytes)[730]) throw Error('Missing game catalog')
  // An invalid body checks routing and validation without sending a player's ID.
  const api = await check(path + 'api/replay', 400, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: base },
    body: '{}',
  })
  if (!(await api.json()).error) throw Error('Missing API validation response')
  if (base === production) {
    const home = await check('/', 200)
    if ((await home.text()).includes('data-replay-api="api/replay"'))
      throw Error('Unexpected homepage change')
  }
}
for (let attempt = 1; ; attempt++) {
  try {
    await verify()
    console.log('Verified ' + base + '/steamreplay/')
    break
  } catch (error) {
    if (base !== production || attempt === 6) throw error
    console.log(error.message + '. Retrying after route propagation.')
    await pause(10000)
  }
}
