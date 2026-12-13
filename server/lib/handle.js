const { getClient, publicBody } = require('./client')
const { guard } = require('./guard')

const LANES = new Set(['movers', 'memes', 'tail', 'pools', 'fresh'])

function clip(value, max) {
  return String(value || '').trim().slice(0, max)
}

async function handle(request, run) {
  if (request.method === 'OPTIONS') {
    return new Response(null, {
      status: 204,
      headers: {
        allow: 'GET, HEAD, OPTIONS',
        'access-control-allow-origin': '*',
        'access-control-allow-methods': 'GET, HEAD, OPTIONS',
        'access-control-allow-headers': 'content-type',
      },
    })
  }
  if (request.method !== 'GET') {
    return publicBody(405, { error: 'Method not allowed' }, { allow: 'GET, OPTIONS' })
  }
  const limited = guard(request)
  if (limited) return limited
  try {
    const url = new URL(request.url)
    if (url.search.length > 240) return publicBody(400, { error: 'Query too long' })
    const body = await run(getClient(), url)
    return publicBody(200, body)
  } catch (error) {
    const status = error && error.status === 404 ? 404 : 502
    const message = error instanceof Error ? error.message : 'Hatch proxy failed'
    return publicBody(status, { error: message.slice(0, 180) })
  }
}

function laneOf(url) {
  const lane = clip(url.searchParams.get('lane'), 16)
  return LANES.has(lane) ? lane : 'tail'
}

function idOf(url) {
  const id = clip(url.searchParams.get('id'), 80)
  return /^[A-Za-z0-9_-]+$/.test(id) ? id : ''
}

function mintOf(url) {
  const mint = clip(url.searchParams.get('mint'), 64)
  return /^[1-9A-HJ-NP-Za-km-z]+$/.test(mint) ? mint : ''
}

function queryOf(url) {
  return clip(url.searchParams.get('q'), 64)
}

function idsOf(url) {
  return clip(url.searchParams.get('ids'), 200)
    .split(',')
    .map((item) => item.trim())
    .filter((item) => /^[A-Za-z0-9_-]{1,80}$/.test(item))
    .slice(0, 8)
    .join(',')
}

module.exports = { handle, idOf, idsOf, laneOf, mintOf, queryOf }
