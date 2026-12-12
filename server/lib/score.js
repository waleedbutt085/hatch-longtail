/** Hatch score. Pure functions so the proxy, the app fallback, and the tests share one formula. */

const ATTRIBUTION = {
  text: 'Data provided by CoinGecko',
  url: 'https://www.coingecko.com/en/api',
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value))
}

function num(value) {
  if (value == null || value === '') return null
  const parsed = typeof value === 'number' ? value : Number(value)
  return Number.isFinite(parsed) ? parsed : null
}

function money(value) {
  if (value == null || !Number.isFinite(value)) return 'an unknown amount'
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs >= 1e9) return `${sign}$${(abs / 1e9).toFixed(1)}B`
  if (abs >= 1e6) return `${sign}$${(abs / 1e6).toFixed(1)}M`
  if (abs >= 1e3) return `${sign}$${(abs / 1e3).toFixed(abs >= 1e4 ? 0 : 1)}k`
  if (abs >= 1) return `${sign}$${abs.toFixed(0)}`
  return `${sign}$${abs.toPrecision(2)}`
}

function verdictOf(score) {
  if (score >= 72) return { verdict: 'watch', verdictLabel: 'Worth a watch' }
  if (score >= 48) return { verdict: 'look', verdictLabel: 'Look closer' }
  if (score >= 28) return { verdict: 'thin', verdictLabel: 'Thin ice' }
  return { verdict: 'skip', verdictLabel: "Don't ape" }
}

function summarize(label, factors) {
  const ranked = [...factors].sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta))
  const top = ranked[0]
  if (!top) return `${label}. CoinGecko did not return enough to say more.`
  return `${label}. ${top.text}.`
}

function finish(base, factors, kind) {
  const raw = base + factors.reduce((sum, factor) => sum + factor.delta, 0)
  const score = clamp(Math.round(raw), 0, 100)
  const verdict = verdictOf(score)
  return {
    base,
    raw: Math.round(raw),
    score,
    ...verdict,
    factors,
    kind,
    summary: summarize(verdict.verdictLabel, factors),
  }
}

function pushChange(factors, change, label) {
  if (change == null) return
  const abs = Math.abs(change)
  const pretty = `${change > 0 ? '+' : ''}${change.toFixed(0)}%`
  if (abs >= 80) factors.push({ delta: -10, text: `${label} move is violent (${pretty})` })
  else if (abs >= 35) factors.push({ delta: -4, text: `${label} move is large (${pretty})` })
}

function scoreMarketSnapshot(input) {
  const factors = []
  const volume = num(input.volume24h)
  const marketCap = num(input.marketCap)
  const fdv = num(input.fdv)
  const change24h = num(input.change24h)
  const change1h = num(input.change1h)

  if (volume == null) factors.push({ delta: -6, text: '24h volume was not reported' })
  else if (volume >= 1_000_000) factors.push({ delta: 12, text: `24h volume is ${money(volume)}` })
  else if (volume >= 100_000) factors.push({ delta: 7, text: `24h volume is ${money(volume)}` })
  else if (volume >= 10_000) factors.push({ delta: 2, text: `24h volume is only ${money(volume)}` })
  else if (volume > 0) factors.push({ delta: -8, text: `24h volume is thin (${money(volume)})` })
  else factors.push({ delta: -16, text: 'No 24h volume' })

  if (marketCap == null || marketCap <= 0) factors.push({ delta: -4, text: 'Market cap is missing or zero' })
  else if (marketCap >= 25_000_000) factors.push({ delta: 8, text: `Market cap is ${money(marketCap)}` })
  else if (marketCap >= 1_000_000) factors.push({ delta: 4, text: `Market cap is ${money(marketCap)}` })
  else if (marketCap < 250_000) factors.push({ delta: -4, text: `Market cap is tiny (${money(marketCap)})` })

  if (marketCap && fdv && marketCap > 0) {
    const ratio = fdv / marketCap
    if (ratio >= 20) factors.push({ delta: -10, text: `FDV is ${ratio.toFixed(0)}× the circulating cap` })
    else if (ratio >= 8) factors.push({ delta: -5, text: `FDV is ${ratio.toFixed(1)}× the circulating cap` })
    else if (ratio <= 1.5) factors.push({ delta: 4, text: 'FDV sits close to the circulating cap' })
  }

  pushChange(factors, change24h, '24h')
  pushChange(factors, change1h, '1h')

  if (change24h != null && change24h >= 8 && volume != null && volume >= 100_000) {
    factors.push({ delta: 4, text: 'Price is up and volume is real' })
  }

  return finish(52, factors, 'market')
}

function authorityOff(value) {
  if (value == null) return null
  const text = String(value).trim().toLowerCase()
  if (!text || text === 'null' || text === 'none') return null
  return text === 'no' || text === 'false' || text === 'disabled'
}

function scoreOnchainSnapshot(input) {
  const factors = []
  const reserve = num(input.reserveUsd)
  const volume = num(input.volume24h)
  const age = num(input.poolAgeHours)
  const buys = num(input.buys24h)
  const sells = num(input.sells24h)
  const gtScore = num(input.gtScore)
  const top10 = num(input.top10)
  const devHolding = num(input.devHolding)
  const holderCount = num(input.holderCount)

  if (reserve == null) factors.push({ delta: -4, text: 'Pool liquidity was not reported' })
  else if (reserve >= 100_000) factors.push({ delta: 16, text: `About ${money(reserve)} sits in the pool` })
  else if (reserve >= 25_000) factors.push({ delta: 10, text: `About ${money(reserve)} sits in the pool` })
  else if (reserve >= 5_000) factors.push({ delta: 2, text: `Pool liquidity is only about ${money(reserve)}` })
  else factors.push({ delta: -14, text: `Pool liquidity is thin (${money(reserve)})` })

  if (volume != null && reserve != null && reserve > 0) {
    const turnover = volume / reserve
    if (turnover > 30) factors.push({ delta: -8, text: 'Volume is enormous next to the pool' })
    else if (turnover >= 0.25) factors.push({ delta: 6, text: 'Volume and liquidity are in a sane range' })
    else if (volume < 1_000) factors.push({ delta: -6, text: 'Almost no 24h pool volume' })
  } else if (volume != null && volume < 1_000) {
    factors.push({ delta: -6, text: 'Almost no 24h pool volume' })
  }

  if (age == null) {
    // Age is a strong tell when we have it. Missing age is not a crime.
  } else if (age >= 24 * 14) factors.push({ delta: 8, text: 'The pool is more than two weeks old' })
  else if (age >= 24) factors.push({ delta: 3, text: 'The pool is at least a day old' })
  else if (age < 1) factors.push({ delta: -8, text: 'The pool is less than an hour old' })
  else factors.push({ delta: -3, text: 'The pool is younger than a day' })

  if (buys != null && sells != null && buys + sells >= 8) {
    if (sells > buys * 2.2) factors.push({ delta: -8, text: 'Sells are dominating buys over 24h' })
    else if (buys > sells * 1.4 && (reserve || 0) >= 10_000) {
      factors.push({ delta: 4, text: 'Buys are leading and the pool is not empty' })
    }
  }

  pushChange(factors, num(input.change24h), '24h')
  pushChange(factors, num(input.change1h), '1h')

  if (gtScore != null) {
    const delta = clamp(Math.round((gtScore - 55) / 4), -12, 12)
    if (delta !== 0) factors.push({ delta, text: `GeckoTerminal trust score is ${Math.round(gtScore)}` })
  }

  const mintOff = authorityOff(input.mintAuthority)
  if (mintOff === true) factors.push({ delta: 8, text: 'Mint authority is off, so supply cannot be inflated' })
  else if (mintOff === false)
    factors.push({ delta: -14, text: 'Mint authority is still on, so supply can be inflated' })

  const freezeOff = authorityOff(input.freezeAuthority)
  if (freezeOff === true) factors.push({ delta: 4, text: 'Freeze authority is off' })
  else if (freezeOff === false)
    factors.push({ delta: -10, text: 'Freeze authority is still on, so accounts can be frozen' })

  if (top10 != null) {
    if (top10 >= 70) factors.push({ delta: -12, text: `Top 10 wallets hold ${top10.toFixed(0)}% of supply` })
    else if (top10 >= 45) factors.push({ delta: -5, text: `Top 10 wallets hold ${top10.toFixed(0)}% of supply` })
    else factors.push({ delta: 4, text: `Top 10 wallets hold ${top10.toFixed(0)}%, not extremely concentrated` })
  }

  if (devHolding != null && devHolding >= 10) {
    factors.push({
      delta: devHolding >= 20 ? -10 : -6,
      text: `The deployer still holds about ${devHolding.toFixed(0)}%`,
    })
  }

  if (holderCount != null && holderCount < 50)
    factors.push({ delta: -6, text: `Only ${Math.round(holderCount)} holders` })
  else if (holderCount != null && holderCount >= 2_000) {
    factors.push({ delta: 4, text: `${Math.round(holderCount).toLocaleString('en-US')} holders` })
  }

  const honeypot = input.honeypot
  const flagged = honeypot === true || honeypot === 'true'
  if (flagged) factors.push({ delta: -40, text: 'Flagged as a honeypot' })

  const scored = finish(46, factors, 'onchain')
  if (!flagged) return scored
  const score = Math.min(scored.score, 8)
  return {
    ...scored,
    score,
    ...verdictOf(score),
    summary: "Don't ape. CoinGecko flagged this as a honeypot.",
  }
}

function risksFrom(scored, partialReason) {
  const risks = []
  for (const factor of scored.factors) {
    if (factor.delta <= -8)
      risks.push({ tone: 'bad', title: factor.text, detail: `${factor.delta} on the Hatch score` })
    else if (factor.delta >= 8) {
      risks.push({ tone: 'good', title: factor.text, detail: `+${factor.delta} on the Hatch score` })
    }
  }
  if (partialReason) risks.push({ tone: 'info', title: 'Partial brief', detail: partialReason })
  if (risks.length === 0) {
    risks.push({
      tone: 'info',
      title: 'No loud red flag in this reading',
      detail: 'That is not a buy. It means CoinGecko did not return an extreme number.',
    })
  }
  return risks.slice(0, 6)
}

const BASE58_RE = /[1-9A-HJ-NP-Za-km-z]{32,44}/

function extractMint(text) {
  if (!text) return null
  const trimmed = String(text).trim()
  const pay = trimmed.match(/solana:([1-9A-HJ-NP-Za-km-z]{32,44})/i)
  if (pay) return pay[1]
  if (/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(trimmed)) return trimmed
  const found = trimmed.match(BASE58_RE)
  return found ? found[0] : null
}

function downsample(pairs, max = 48) {
  const values = (pairs || [])
    .map((pair) => (Array.isArray(pair) ? num(pair[1]) : num(pair)))
    .filter((value) => value != null)
  if (values.length <= max) return values
  const out = []
  const step = (values.length - 1) / (max - 1)
  for (let index = 0; index < max; index += 1) out.push(values[Math.round(index * step)])
  return out
}

module.exports = {
  ATTRIBUTION,
  authorityOff,
  clamp,
  downsample,
  extractMint,
  finish,
  money,
  num,
  risksFrom,
  scoreMarketSnapshot,
  scoreOnchainSnapshot,
  summarize,
  verdictOf,
}
