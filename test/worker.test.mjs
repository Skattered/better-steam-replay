import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { handle } from '../worker/index.mjs'
import { loadReplay } from '../docs/import.mjs'
import { replayLink, parseReplay } from '../docs/replay.mjs'

const origin = 'https://skatte.red'
const endpoint = origin + '/steamreplay/api/replay'
const id = '76561197960265729'
const payload = { steamid: id, year: 2025 }
const stub = { IMPORT_LIMIT: { limit: async () => ({ success: true }) } }
function request(body = payload, headers = {}) {
  return new Request(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin, ...headers },
    body: JSON.stringify(body),
  })
}

test('production only claims the two Replay paths and never the hostname', () => {
  const config = JSON.parse(readFileSync(new URL('../wrangler.jsonc', import.meta.url)))
  assert.equal(config.name, 'better-steam-replay')
  assert.equal(config.workers_dev, false)
  assert.deepEqual(config.routes, [
    { pattern: 'skatte.red/steamreplay', zone_name: 'skatte.red' },
    { pattern: 'skatte.red/steamreplay/*', zone_name: 'skatte.red' },
  ])
  assert.equal(config.assets.directory, './dist')
})

test('slash redirect preserves the path prefix and unmatched URLs stay separate', async () => {
  const redirect = await handle(new Request(origin + '/steamreplay'), {})
  assert.equal(redirect.status, 308)
  assert.equal(redirect.headers.get('location'), origin + '/steamreplay/')
  for (const path of ['/', '/steamreplay-other', '/steamreplay/api/other', '/__preview/replay.json']) {
    assert.equal((await handle(new Request(origin + path), {})).status, 404)
  }
  assert.equal((await handle(new Request(endpoint), {})).status, 405)
})

test('short Replay link passes only the exact ID and year through the Worker to Steam', async () => {
  const link = replayLink('https://s.team/y25/c?l=english&unused=1')
  const body = {
    response: {
      stats: {
        year: 2025,
        account_id: 1,
        playtime_stats: { total_stats: { total_playtime_seconds: 3900 } },
      },
    },
  }
  const text = await loadReplay('api/replay', link, async (path, options) => {
    assert.equal(path, 'api/replay')
    assert.equal(options.credentials, 'omit')
    assert.deepEqual(JSON.parse(options.body), payload)
    const input = request(payload, { cookie: 'session=synthetic', authorization: 'Bearer synthetic' })
    const res = await handle(input, stub, async (url, init) => {
      assert.equal(
        url,
        'https://api.steampowered.com/ISaleFeatureService/GetUserYearInReview/v1/?steamid=' +
          id +
          '&year=2025',
      )
      assert.deepEqual(init.headers, { Accept: 'application/json' })
      assert.equal(init.method, 'GET')
      assert.equal(init.redirect, 'manual')
      assert.equal(init.cache, 'no-store')
      return Response.json(body, {
        headers: { 'Set-Cookie': 'abc=1', 'Access-Control-Allow-Origin': '*' },
      })
    })
    assert.match(res.headers.get('cache-control'), /no-store/)
    assert.equal(res.headers.get('set-cookie'), null)
    assert.equal(res.headers.get('access-control-allow-origin'), null)
    return res
  })
  assert.equal(parseReplay(text, link).seconds, 3900)
})

test('malformed, oversized, cross-site and unrelated requests never contact Steam', async () => {
  let calls = 0
  const send = (req) =>
    handle(req, stub, async () => {
      calls++
      return Response.json({})
    })
  for (const bad of [
    null,
    {},
    { ...payload, url: 'https://example.com' },
    { ...payload, year: '2025' },
    { ...payload, year: 2021 },
    { ...payload, steamid: '0'.repeat(17) },
    { ...payload, steamid: id + '?key=value' },
    { ...payload, steamid: '1'.repeat(256) },
  ]) {
    assert.equal((await send(request(bad))).status, 400)
  }
  assert.equal((await send(request(payload, { origin: 'https://example.com' }))).status, 403)
  assert.equal((await send(request(payload, { 'content-type': 'text/plain' }))).status, 415)
  const malformed = new Request(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{',
  })
  assert.equal((await send(malformed)).status, 400)
  assert.equal(calls, 0)
})

test('limits imports before sending requests and handles Steam failures', async () => {
  let called = false
  const blocked = await handle(
    request(),
    { IMPORT_LIMIT: { limit: async () => ({ success: false }) } },
    async () => {
      called = true
    },
  )
  assert.equal(called, false)
  assert.equal(blocked.status, 429)
  assert.equal(blocked.headers.get('retry-after'), '60')
  for (const [result, status] of [
    [new Response('html'), 502],
    [Response.redirect('https://example.com'), 502],
    [new Response('', { status: 403 }), 404],
    [new Response('', { status: 429 }), 429],
    [new DOMException('timeout', 'TimeoutError'), 504],
    [new Error('down'), 502],
  ]) {
    const res = await handle(request(), stub, async () => {
      if (result instanceof Error) throw result
      return result
    })
    assert.equal(res.status, status)
    assert.ok((await res.json()).error)
  }
})

test('client handles offline, non-JSON, private and rate-limited responses', async () => {
  const link = replayLink('https://s.team/y25/c')
  await assert.rejects(
    loadReplay('api/replay', link, async () => {
      throw Error()
    }),
    /connection/,
  )
  await assert.rejects(
    loadReplay('api/replay', link, async () => new Response('html')),
    /manual import/,
  )
  await assert.rejects(
    loadReplay('api/replay', link, async () => new Response('limit', { status: 429 })),
    /many requests/,
  )
  const empty = await loadReplay('api/replay', link, async () => Response.json({ response: {} }))
  assert.throws(() => parseReplay(empty, link), /public/)
})
