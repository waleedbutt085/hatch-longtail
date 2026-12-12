const { publicBody } = require('./client')
const { handle, idOf, idsOf, laneOf, mintOf, queryOf } = require('./handle')

const routes = {
  '/v1/meta': (cg) => cg.meta(),
  '/v1/radar': (cg, url) => cg.radar(laneOf(url)),
  '/v1/brief': (cg, url) => cg.brief({ id: idOf(url) || null, mint: mintOf(url) || null }),
  '/v1/quotes': (cg, url) => cg.quotes(idsOf(url)),
  '/v1/search': (cg, url) => cg.search(queryOf(url)),
}

function requestPath(req) {
  const raw = req.url || '/'
  const pathname = raw.split('?')[0]
  if (pathname !== '/api' && pathname !== '/api/') return raw
  const original = req.headers['x-forwarded-uri'] || req.headers['x-invoke-path'] || req.headers['x-original-url']
  if (!original) return raw
  const pathOnly = String(Array.isArray(original) ? original[0] : original).replace(/^https?:\/\/[^/]+/, '')
  return pathOnly.startsWith('/') ? pathOnly : `/${pathOnly}`
}

function toRequest(req) {
  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers)) {
    if (value == null) continue
    if (Array.isArray(value)) value.forEach((item) => headers.append(key, item))
    else headers.set(key, value)
  }
  const host = headers.get('host') || '127.0.0.1'
  const proto = headers.get('x-forwarded-proto') || 'http'
  return new Request(`${proto}://${host}${requestPath(req)}`, { method: req.method, headers })
}

async function send(res, response) {
  const headers = {}
  response.headers.forEach((value, key) => {
    headers[key] = value
  })
  const body = Buffer.from(await response.arrayBuffer())
  res.writeHead(response.status, headers)
  res.end(body)
}

async function handler(req, res) {
  try {
    const request = toRequest(req)
    const url = new URL(request.url)
    if (url.pathname === '/health') {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        return send(res, publicBody(405, { error: 'Method not allowed' }, { allow: 'GET, HEAD, OPTIONS' }))
      }
      return send(res, publicBody(200, { ok: true, service: 'hatch-proxy' }))
    }
    const run = routes[url.pathname]
    if (!run) return send(res, publicBody(404, { error: 'Not found' }))
    return send(res, await handle(request, run))
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Hatch proxy failed'
    return send(res, publicBody(500, { error: message.slice(0, 180) }))
  }
}

module.exports = { handler }
