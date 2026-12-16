import { replayLink } from '../docs/replay.mjs'

const headers = {
  'Cache-Control': 'private, no-store',
  'X-Content-Type-Options': 'nosniff',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Content-Type': 'application/json; charset=utf-8',
}
function failure(status, error, extra) {
  return Response.json({ error }, { status, headers: { ...headers, ...extra } })
}

// The body contains only the Steam ID and year. Reject oversized streams even
// if there is no Content-Length header.
async function target(request) {
  if (Number(request.headers.get('content-length')) > 128) return null
  let text = ''
  const decoder = new TextDecoder()
  let size = 0
  for await (const chunk of request.body) {
    size += chunk.length
    if (size > 128) return null
    text += decoder.decode(chunk, { stream: true })
  }
  const payload = JSON.parse(text + decoder.decode())
  const { steamid, year } = payload
  if (
    Object.keys(payload).length !== 2 ||
    typeof steamid !== 'string' ||
    !/^\d{17}$/.test(steamid) ||
    !Number.isInteger(year) ||
    year > new Date().getUTCFullYear()
  )
    return null
  return replayLink('https://store.steampowered.com/replay/' + steamid + '/' + year).href
}

export async function handle(request, env, upstream = fetch) {
  const url = new URL(request.url)
  if (url.pathname === '/steamreplay' && ['GET', 'HEAD'].includes(request.method)) {
    url.pathname += '/'
    return Response.redirect(url.href, 308)
  }
  if (url.pathname !== '/steamreplay/api/replay') return failure(404, 'Not found.')
  if (request.method !== 'POST') return failure(405, 'Use POST.', { Allow: 'POST' })
  const origin = request.headers.get('origin')
  if ((origin && origin !== url.origin) || request.headers.get('sec-fetch-site') === 'cross-site')
    return failure(403, 'Open Replay Studio to import a Replay.')
  if (request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json')
    return failure(415, 'Expected JSON.')
  const endpoint = await target(request).catch(() => null)
  if (!endpoint) return failure(400, 'Check the Steam Replay link and year.')
  const client = request.headers.get('CF-Connecting-IP') || 'local'
  const { success } = await env.IMPORT_LIMIT.limit({ key: 'steamreplay:' + client })
  if (!success) return failure(429, 'Too many imports. Try again in a minute.', { 'Retry-After': '60' })

  try {
    // Never forward incoming cookies, headers, query parameters or redirects.
    const result = await upstream(endpoint, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      redirect: 'manual',
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    })
    if (result.status === 429)
      return failure(429, 'Steam is busy. Try again in a minute.', { 'Retry-After': '60' })
    if (result.status === 403 || result.status === 404)
      return failure(404, 'Check that your Replay is public and the year is correct.')
    if (!result.ok || !result.headers.get('content-type')?.toLowerCase().includes('application/json'))
      return failure(502, 'Steam could not return Replay data. Try again or use manual import.')
    // Stream directly. The browser validates the account, year and stats.
    return new Response(result.body, { headers })
  } catch (error) {
    if (error.name === 'TimeoutError' || error.name === 'AbortError')
      return failure(504, 'Steam took too long to respond. Try again.')
    return failure(502, 'Could not reach Steam. Try again or use manual import.')
  }
}

export default {
  fetch(request, env) {
    return handle(request, env)
  },
}
