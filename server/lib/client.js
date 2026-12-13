const { createHash } = require('node:crypto')
const { createCoinGecko } = require('./coingecko')

const UPSTREAM_PER_HOUR = 600
let client = null
let stamp = ''
let upstream = 0
let windowStart = 0

function getClient() {
  const apiKey = String(process.env.COINGECKO_API_KEY || '').trim()
  const tier = String(process.env.COINGECKO_API_TIER || 'analyst').trim() || 'analyst'
  const nextStamp = createHash('sha256').update(apiKey).update('\0').update(tier).digest('hex')
  if (client && stamp === nextStamp) return client
  client = createCoinGecko({
    apiKey,
    tier,
    cacheMs: 60_000,
    fetch: async (url, options) => {
      const now = Date.now()
      if (now - windowStart > 3_600_000) {
        windowStart = now
        upstream = 0
      }
      upstream += 1
      if (upstream > UPSTREAM_PER_HOUR) {
        return new Response(JSON.stringify({ error: 'Hourly data budget reached' }), {
          status: 429,
          headers: { 'content-type': 'application/json' },
        })
      }
      return fetch(url, options)
    },
  })
  stamp = nextStamp
  return client
}

function publicBody(status, body, headers) {
  const copy = body && typeof body === 'object' ? { ...body } : { error: 'Hatch proxy failed' }
  delete copy.keyError
  delete copy.body
  const payload = JSON.parse(JSON.stringify(copy).replace(/CG-[A-Za-z0-9_-]{4,}/g, '[redacted]'))
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'access-control-allow-origin': '*',
      'access-control-allow-methods': 'GET, HEAD, OPTIONS',
      'access-control-allow-headers': 'content-type',
      'content-type': 'application/json; charset=utf-8',
      'cache-control': status === 200 ? 'public, max-age=20' : 'no-store',
      'x-content-type-options': 'nosniff',
      ...headers,
    },
  })
}

module.exports = { getClient, publicBody }
