const test = require('node:test')
const assert = require('node:assert/strict')
const { extractMint, scoreMarketSnapshot, scoreOnchainSnapshot } = require('./score')

test('a violent move on thin volume scores worse than a deep liquid market', () => {
  const thin = scoreMarketSnapshot({
    volume24h: 500,
    marketCap: 40_000,
    fdv: 2_000_000,
    change24h: 180,
    change1h: 40,
  })
  const deep = scoreMarketSnapshot({
    volume24h: 4_000_000,
    marketCap: 80_000_000,
    fdv: 90_000_000,
    change24h: 6,
    change1h: 1,
  })
  assert.ok(thin.score < deep.score)
  assert.equal(thin.verdict, 'skip')
  assert.equal(deep.verdict, 'watch')
  assert.ok(thin.factors.some((factor) => factor.text.includes('violent')))
})

test('mint authority still on is a hard penalty and off is a credit', () => {
  const live = scoreOnchainSnapshot({
    reserveUsd: 40_000,
    volume24h: 20_000,
    poolAgeHours: 48,
    mintAuthority: 'MintAuthority11111111111111111111111111111',
    freezeAuthority: 'no',
  })
  const dead = scoreOnchainSnapshot({
    reserveUsd: 40_000,
    volume24h: 20_000,
    poolAgeHours: 48,
    mintAuthority: 'no',
    freezeAuthority: 'no',
  })
  assert.ok(dead.score - live.score >= 20)
  assert.ok(live.factors.some((factor) => factor.text.includes('Mint authority is still on')))
})

test('a honeypot flag collapses the score', () => {
  const scored = scoreOnchainSnapshot({
    reserveUsd: 200_000,
    volume24h: 50_000,
    poolAgeHours: 24 * 30,
    mintAuthority: 'no',
    freezeAuthority: 'no',
    gtScore: 80,
    honeypot: true,
  })
  assert.ok(scored.score < 28)
  assert.equal(scored.verdict, 'skip')
})

test('scores stay inside 0 to 100 and the factors explain the raw total', () => {
  const scored = scoreMarketSnapshot({ volume24h: 0, marketCap: 0, change24h: -90, change1h: -40 })
  const raw = scored.base + scored.factors.reduce((sum, factor) => sum + factor.delta, 0)
  assert.equal(scored.raw, Math.round(raw))
  assert.ok(scored.score >= 0 && scored.score <= 100)
  assert.equal(scored.score, Math.max(0, Math.min(100, scored.raw)))
  assert.equal(scored.verdict, 'skip')
})

test('extracts a Solana mint from a pay link, a bare address, and a chat paste', () => {
  const mint = 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263'
  assert.equal(extractMint(`solana:${mint}?amount=1`), mint)
  assert.equal(extractMint(mint), mint)
  assert.equal(extractMint(`ape this ${mint} now`), mint)
  assert.equal(extractMint('not a mint'), null)
  assert.equal(extractMint(''), null)
})
