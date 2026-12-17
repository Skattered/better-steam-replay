// Post the resolved identity only. The share URL, tracking parameters and
// pasted JSON never need to leave the page.
export async function loadReplay(path, expected, request = fetch) {
  const steamid = new URL(expected.href).searchParams.get('steamid')
  let response, text
  try {
    response = await request(path, {
      method: 'POST',
      credentials: 'omit',
      referrerPolicy: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ steamid, year: expected.year }),
      signal: AbortSignal.timeout(20000),
    })
    text = await response.text()
  } catch {
    throw Error('Could not load the Replay. Check your connection or try manual import.')
  }
  if (!response.ok) {
    let message
    try {
      message = JSON.parse(text).error
    } catch {
      /* Network error pages can be HTML. */
    }
    if (typeof message === 'string') throw Error(message)
    throw Error(
      response.status === 429
        ? 'Too many requests. Try again later.'
        : 'Replay service unavailable. Try manual import.',
    )
  }
  if (!response.headers.get('content-type')?.includes('application/json')) {
    throw Error('The Replay service is unavailable. Try manual import.')
  }
  if (!text.trimStart().startsWith('{')) throw Error('Steam returned unreadable data. Try again.')
  return text
}
