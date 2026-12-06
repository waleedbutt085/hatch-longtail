const fs = require('node:fs')
const http = require('node:http')
const path = require('node:path')
const { createCoinGecko } = require('../shared/coingecko')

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

const port = Number(process.env.PORT || 8787)
const cg = createCoinGecko({
  apiKey: process.env.COINGECKO_API_KEY || '',
  tier: process.env.COINGECKO_API_TIER || 'auto',
})

function send(res, status, body) {
  const payload = JSON.stringify(body)
  res.writeHead(status, {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET, OPTIONS',
    'access-control-allow-headers': 'content-type',
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  })
  res.end(payload)
}

const server = http.createServer(async (req, res) => {
  if (!req.url) return send(res, 400, { error: 'Missing URL' })
  if (req.method === 'OPTIONS') return send(res, 204, {})
  const url = new URL(req.url, 'http://127.0.0.1')
  try {
    if (url.pathname === '/health') return send(res, 200, { ok: true, service: 'hatch-proxy' })
    if (url.pathname === '/v1/meta') return send(res, 200, await cg.meta())
    if (url.pathname === '/v1/radar') return send(res, 200, await cg.radar(url.searchParams.get('lane') || 'tail'))
    if (url.pathname === '/v1/brief') {
      return send(res, 200, await cg.brief({ id: url.searchParams.get('id'), mint: url.searchParams.get('mint') }))
    }
    if (url.pathname === '/v1/quotes') return send(res, 200, await cg.quotes(url.searchParams.get('ids')))
    if (url.pathname === '/v1/search') return send(res, 200, await cg.search(url.searchParams.get('q') || ''))
    return send(res, 404, { error: 'Not found' })
  } catch (error) {
    const status = error.status === 404 ? 404 : 502
    return send(res, status, { error: error.message || 'Hatch proxy failed' })
  }
})

server.listen(port, '0.0.0.0', () => {
  const tier = process.env.COINGECKO_API_KEY ? process.env.COINGECKO_API_TIER || 'auto' : 'keyless'
  console.log(`Hatch proxy on http://127.0.0.1:${port} (tier hint: ${tier})`)
  console.log('The API key stays here. The Android app never receives it.')
})
