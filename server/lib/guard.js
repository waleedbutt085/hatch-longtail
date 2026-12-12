const { publicBody } = require('./client')

const WINDOW_MS = 60_000
const PER_IP = 24
const GLOBAL = 180
const buckets = new Map()
let globalBucket = { n: 0, reset: 0 }

function clientIp(request) {
  const forwarded = request.headers.get('x-forwarded-for')
  if (forwarded) {
    const first = forwarded.split(',')[0].trim()
    if (first) return first.slice(0, 64)
  }
  const real = request.headers.get('x-real-ip')
  return real ? real.trim().slice(0, 64) : 'unknown'
}

function take(mapKey, limit, now) {
  const row = buckets.get(mapKey)
  if (!row || now >= row.reset) {
    buckets.set(mapKey, { n: 1, reset: now + WINDOW_MS })
    return true
  }
  if (row.n >= limit) return false
  row.n += 1
  return true
}

function guard(request) {
  const now = Date.now()
  if (buckets.size > 5000) buckets.clear()
  if (!globalBucket.reset || now >= globalBucket.reset) globalBucket = { n: 0, reset: now + WINDOW_MS }
  if (globalBucket.n >= GLOBAL) {
    return publicBody(429, { error: 'Too many requests' }, { 'retry-after': '30' })
  }
  globalBucket.n += 1
  if (!take(clientIp(request), PER_IP, now)) {
    return publicBody(429, { error: 'Too many requests' }, { 'retry-after': '30' })
  }
  return null
}

module.exports = { guard }
