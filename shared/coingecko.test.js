const test = require('node:test')
const assert = require('node:assert/strict')
const { createCoinGecko } = require('./coingecko')

function json(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    async text() {
      return JSON.stringify(body)
    },
  }
}

const prices = {
  solana: { usd: 61.5, pkr: 17000, usd_24h_change: 3.2 },
  tether: { usd: 1, pkr: 278, usd_24h_change: 0 },
}

test('keyless radar uses listed markets and refuses onchain lanes', async () => {
  const seen = []
  const cg = createCoinGecko({
    apiKey: '',
    tier: 'keyless',
    fetch: async (url) => {
      const href = String(url)
      seen.push(href)
      if (href.includes('/simple/price')) return json(prices)
      if (href.includes('/coins/markets') && href.includes('category=pump-fun')) {
        return json([
          {
            id: 'ava-ai',
            symbol: 'ava',
            name: 'Ava AI',
            image: 'https://example.com/ava.png',
            current_price: 0.015,
            total_volume: 1_200_000,
            market_cap: 15_000_000,
            fully_diluted_valuation: 15_000_000,
            price_change_percentage_24h: 12,
            price_change_percentage_1h_in_currency: 1.5,
          },
        ])
      }
      throw new Error(`unexpected ${href}`)
    },
  })

  const tail = await cg.radar('tail')
  assert.equal(tail.tier, 'keyless')
  assert.equal(tail.onchain, false)
  assert.equal(tail.items[0].symbol, 'AVA')
  assert.equal(tail.items[0].kind, 'market')
  assert.ok(tail.items[0].score > 48)
  assert.equal(tail.attribution.url, 'https://www.coingecko.com/en/api')

  const pools = await cg.radar('pools')
  assert.equal(pools.available, false)
  assert.equal(pools.items.length, 0)
  assert.ok(seen.every((href) => !href.includes('/onchain/')))
})

test('an analyst key unlocks pool parsing and drops wrapped-SOL quotes', async () => {
  const pool = {
    id: 'solana_pool',
    type: 'pool',
    attributes: {
      address: 'Pool111',
      name: 'NEW / SOL',
      base_token_price_usd: '0.002',
      pool_created_at: '2026-12-06T18:00:00Z',
      fdv_usd: '400000',
      market_cap_usd: '400000',
      price_change_percentage: { h1: '4', h24: '11' },
      transactions: { h24: { buys: 40, sells: 20, buyers: 30, sellers: 18 } },
      volume_usd: { h24: '25000' },
      reserve_in_usd: '30000',
    },
    relationships: {
      base_token: { data: { id: 'solana_mint', type: 'token' } },
      quote_token: { data: { id: 'solana_sol', type: 'token' } },
      dex: { data: { id: 'raydium', type: 'dex' } },
    },
  }
  const wrapped = {
    ...pool,
    id: 'solana_wsol_pool',
    relationships: {
      ...pool.relationships,
      base_token: { data: { id: 'solana_sol', type: 'token' } },
    },
  }
  const cg = createCoinGecko({
    apiKey: 'analyst-test',
    tier: 'auto',
    now: () => Date.parse('2026-12-06T20:00:00Z'),
    fetch: async (url) => {
      const href = String(url)
      if (href.startsWith('https://pro-api.coingecko.com/api/v3/key')) return json({ plan: 'analyst' })
      if (href.includes('/simple/price')) return json(prices)
      if (href.includes('/trending_pools')) {
        return json({
          data: [wrapped, pool],
          included: [
            {
              id: 'solana_mint',
              type: 'token',
              attributes: {
                address: 'Mint111111111111111111111111111111111111',
                name: 'Newtail',
                symbol: 'NEW',
                image_url: null,
              },
            },
            { id: 'solana_sol', type: 'token', attributes: { address: 'So111', name: 'Wrapped SOL', symbol: 'SOL' } },
            { id: 'raydium', type: 'dex', attributes: { name: 'Raydium' } },
          ],
        })
      }
      throw new Error(`unexpected ${href}`)
    },
  })

  const radar = await cg.radar('pools')
  assert.equal(radar.tier, 'analyst')
  assert.equal(radar.available, true)
  assert.equal(radar.items.length, 1)
  assert.equal(radar.items[0].symbol, 'NEW')
  assert.equal(radar.items[0].dex, 'Raydium')
  assert.equal(radar.items[0].kind, 'onchain')
  assert.equal(radar.items[0].poolAgeHours, 2)
})

test('brief falls back to a listed contract when onchain is locked', async () => {
  const cg = createCoinGecko({
    apiKey: '',
    tier: 'keyless',
    fetch: async (url) => {
      const href = String(url)
      if (href.includes('/coins/solana/contract/')) {
        return json({
          id: 'bonk',
          symbol: 'bonk',
          name: 'Bonk',
          asset_platform_id: 'solana',
          platforms: { solana: 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' },
          description: { en: 'A dog coin.' },
          links: {
            homepage: ['https://bonkcoin.com'],
            twitter_screen_name: 'bonk_inu',
            telegram_channel_identifier: '',
          },
          image: { large: 'https://example.com/bonk.png' },
          market_data: {
            current_price: { usd: 0.000002 },
            price_change_percentage_24h: 5,
            price_change_percentage_1h_in_currency: { usd: -0.4 },
            total_volume: { usd: 2_000_000 },
            market_cap: { usd: 100_000_000 },
            fully_diluted_valuation: { usd: 110_000_000 },
          },
        })
      }
      if (href.includes('/market_chart'))
        return json({
          prices: [
            [1, 1],
            [2, 1.2],
            [3, 1.1],
          ],
        })
      throw new Error(`unexpected ${href}`)
    },
  })

  const brief = await cg.brief({ mint: 'solana:DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263' })
  assert.equal(brief.item.symbol, 'BONK')
  assert.equal(brief.item.mint, 'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263')
  assert.equal(brief.partial, true)
  assert.equal(brief.onchain, false)
  assert.equal(brief.chart.length, 3)
  assert.equal(brief.item.twitter, 'bonk_inu')
  assert.ok(brief.risks.some((risk) => risk.title === 'Partial brief'))
})
