const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const { publicBody } = require('./lib/client')
const { handle, idOf, idsOf, laneOf, mintOf, queryOf } = require('./lib/handle')

function readEnvFile(file) {
  if (!fs.existsSync(file)) return
  for (const line of fs.readFileSync(file, 'utf8').split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const eq = trimmed.indexOf('=')
    if (eq <= 0) continue
    const key = trimmed.slice(0, eq).trim()
    let value = trimmed.slice(eq + 1).trim()
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1)
    }
    if (process.env[key] == null || process.env[key] === '') process.env[key] = value
  }
}

readEnvFile(path.join(__dirname, '.env'))
readEnvFile(path.join(__dirname, '..', '.env'))

const routes = {
  '/v1/meta': (cg) => cg.meta(),
  '/v1/radar': (cg, url) => cg.radar(laneOf(url)),
  '/v1/brief': (cg, url) => cg.brief({ id: idOf(url) || null, mint: mintOf(url) || null }),
  '/v1/quotes': (cg, url) => cg.quotes(idsOf(url)),
  '/v1/search': (cg, url) => cg.search(queryOf(url)),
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
  return new Request(`${proto}://${host}${req.url}`, { method: req.method, headers })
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

const server = http.createServer(async (req, res) => {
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
})

const port = Number(process.env.PORT) || 8787
server.listen(port, '0.0.0.0', () => {
  console.log(`Hatch proxy on http://0.0.0.0:${port}`)
})
