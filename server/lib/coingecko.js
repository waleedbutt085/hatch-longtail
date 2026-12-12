const {
  ATTRIBUTION,
  downsample,
  extractMint,
  num,
  risksFrom,
  scoreMarketSnapshot,
  scoreOnchainSnapshot,
} = require('./score')

const DEMO_ROOT = 'https://api.coingecko.com/api/v3'
const PRO_ROOT = 'https://pro-api.coingecko.com/api/v3'
const PARTIAL_NOTE =
  'This is the free keyless reading: listed price, volume and market cap. Pool liquidity, mint authority, freeze authority and holder concentration appear when the Hatch proxy has a CoinGecko Demo or Analyst key.'

const LANES = {
  movers: { title: 'Movers', category: 'solana-ecosystem', order: 'volume_desc', sort: 'absChange' },
  memes: { title: 'Memes', category: 'solana-meme-coins', order: 'volume_desc' },
  tail: { title: 'Tail', category: 'pump-fun', order: 'volume_desc' },
  pools: { title: 'Pools', onchain: true, path: '/onchain/networks/solana/trending_pools' },
  fresh: { title: 'Fresh', onchain: true, path: '/onchain/networks/solana/new_pools' },
}

const QUOTE_SYMBOLS = new Set(['SOL', 'WSOL', 'USDC', 'USDT', 'USD1'])

function ageHours(iso, now) {
  if (!iso) return null
  const time = Date.parse(iso)
  if (!Number.isFinite(time)) return null
  return (now - time) / 36e5
}

function createCoinGecko({
  fetch: fetchImpl = fetch,
  apiKey = '',
  tier = 'auto',
  now = () => Date.now(),
  cacheMs = 45_000,
} = {}) {
  const cache = new Map()
  let authPromise = null

  async function fetchJson(url, headers) {
    const key = `${url} ${JSON.stringify(headers || {})}`
    const hit = cache.get(key)
    const time = now()
    if (hit && time - hit.at < cacheMs) return hit.body

    const response = await fetchImpl(url, { headers: { accept: 'application/json', ...(headers || {}) } })
    const text = await response.text()
    let body = null
    try {
      body = text ? JSON.parse(text) : null
    } catch {
      body = { raw: text.slice(0, 180) }
    }
    if (!response.ok) {
      const message = body?.status?.error_message || body?.error || response.statusText || 'request failed'
      const error = new Error(`CoinGecko ${response.status}: ${message}`)
      error.status = response.status
      error.body = body
      throw error
    }
    cache.set(key, { at: time, body })
    return body
  }

  async function resolveAuth() {
    if (!authPromise)
      authPromise = detectAuth().catch((error) => {
        authPromise = null
        throw error
      })
    return authPromise
  }

  async function detectAuth() {
    const key = String(apiKey || '').trim()
    if (!key || tier === 'keyless') {
      return { tier: 'keyless', root: DEMO_ROOT, headers: {}, onchain: false, keyRejected: false }
    }

    const tryPro = tier === 'auto' || tier === 'analyst' || tier === 'pro'
    if (tryPro) {
      try {
        await fetchJson(`${PRO_ROOT}/key`, { 'x-cg-pro-api-key': key })
        return {
          tier: 'analyst',
          root: PRO_ROOT,
          headers: { 'x-cg-pro-api-key': key },
          onchain: true,
          keyRejected: false,
        }
      } catch (error) {
        if (tier === 'analyst' || tier === 'pro') {
          return {
            tier: 'keyless',
            root: DEMO_ROOT,
            headers: {},
            onchain: false,
            keyRejected: true,
            keyError: error.message,
          }
        }
      }
    }

    if (tier === 'auto' || tier === 'demo') {
      try {
        await fetchJson(`${DEMO_ROOT}/ping`, { 'x-cg-demo-api-key': key })
        await fetchJson(`${DEMO_ROOT}/onchain/networks/solana/trending_pools?page=1&include=base_token`, {
          'x-cg-demo-api-key': key,
        })
        return {
          tier: 'demo',
          root: DEMO_ROOT,
          headers: { 'x-cg-demo-api-key': key },
          onchain: true,
          keyRejected: false,
        }
      } catch (error) {
        return {
          tier: 'keyless',
          root: DEMO_ROOT,
          headers: {},
          onchain: false,
          keyRejected: true,
          keyError: error.message,
        }
      }
    }

    return { tier: 'keyless', root: DEMO_ROOT, headers: {}, onchain: false, keyRejected: false }
  }

  async function solPrice(auth) {
    const body = await fetchJson(
      `${auth.root}/simple/price?ids=solana,tether&vs_currencies=usd,pkr&include_24hr_change=true`,
      auth.headers,
    )
    const sol = body?.solana || {}
    const tether = body?.tether || {}
    const usd = num(tether.usd) || 1
    return {
      usd: num(sol.usd),
      pkr: num(sol.pkr),
      usdChange24h: num(sol.usd_24h_change),
      usdPkr: num(tether.pkr) != null ? num(tether.pkr) / usd : null,
    }
  }

  function marketItem(coin) {
    const draft = {
      coinId: coin.id || null,
      mint: coin.platforms?.solana || null,
      symbol: String(coin.symbol || '').toUpperCase(),
      name: coin.name || 'Unknown',
      image: coin.image || null,
      priceUsd: num(coin.current_price),
      change1h: num(coin.price_change_percentage_1h_in_currency),
      change24h: num(coin.price_change_percentage_24h),
      volume24h: num(coin.total_volume),
      marketCap: num(coin.market_cap),
      fdv: num(coin.fully_diluted_valuation),
      reserveUsd: null,
      poolAgeHours: null,
    }
    const scored = scoreMarketSnapshot(draft)
    return { key: coin.id, ...draft, ...scored }
  }

  function includedMap(list) {
    const map = new Map()
    for (const item of list || []) map.set(item.id, item)
    return map
  }

  function poolItem(pool, included, time) {
    const attributes = pool.attributes || {}
    const base = included.get(pool.relationships?.base_token?.data?.id)
    const dex = included.get(pool.relationships?.dex?.data?.id)
    const baseAttributes = base?.attributes || {}
    const symbol = String(baseAttributes.symbol || String(attributes.name || '').split('/')[0] || '')
      .trim()
      .toUpperCase()
    if (!symbol || QUOTE_SYMBOLS.has(symbol)) return null
    const draft = {
      coinId: baseAttributes.coingecko_coin_id || null,
      mint: baseAttributes.address || null,
      symbol,
      name: baseAttributes.name || attributes.name || symbol,
      image: baseAttributes.image_url || null,
      priceUsd: num(attributes.base_token_price_usd),
      change1h: num(attributes.price_change_percentage?.h1),
      change24h: num(attributes.price_change_percentage?.h24),
      volume24h: num(attributes.volume_usd?.h24),
      marketCap: num(attributes.market_cap_usd),
      fdv: num(attributes.fdv_usd),
      reserveUsd: num(attributes.reserve_in_usd),
      poolAgeHours: ageHours(attributes.pool_created_at, time),
      buys24h: num(attributes.transactions?.h24?.buys),
      sells24h: num(attributes.transactions?.h24?.sells),
      dex: dex?.attributes?.name || null,
      poolAddress: attributes.address || null,
    }
    const scored = scoreOnchainSnapshot(draft)
    return { key: draft.mint || attributes.address || symbol, ...draft, ...scored }
  }

  async function meta() {
    const auth = await resolveAuth()
    return {
      service: 'hatch-proxy',
      tier: auth.tier,
      onchain: auth.onchain,
      keyRejected: auth.keyRejected,
      keyError: auth.keyError || null,
      attribution: ATTRIBUTION,
      lanes: Object.entries(LANES).map(([id, lane]) => ({
        id,
        title: lane.title,
        requiresOnchain: Boolean(lane.onchain),
        available: lane.onchain ? auth.onchain : true,
      })),
      note: auth.onchain ? null : PARTIAL_NOTE,
    }
  }

  async function radar(laneId) {
    const lane = LANES[laneId] || LANES.tail
    const id = LANES[laneId] ? laneId : 'tail'
    const auth = await resolveAuth()
    const sol = await solPrice(auth).catch(() => ({ usd: null, pkr: null, usdChange24h: null, usdPkr: null }))
    const base = {
      lane: id,
      title: lane.title,
      tier: auth.tier,
      onchain: auth.onchain,
      sol,
      attribution: ATTRIBUTION,
      note: auth.onchain ? null : PARTIAL_NOTE,
    }

    if (lane.onchain && !auth.onchain) {
      return { ...base, available: false, items: [] }
    }

    if (lane.onchain) {
      try {
        const body = await fetchJson(
          `${auth.root}${lane.path}?include=base_token,quote_token,dex&duration=1h&page=1`,
          auth.headers,
        )
        const included = includedMap(body.included)
        const items = (body.data || [])
          .map((pool) => poolItem(pool, included, now()))
          .filter(Boolean)
          .slice(0, 20)
        return { ...base, available: true, items }
      } catch (error) {
        return { ...base, available: false, items: [], note: error.message }
      }
    }

    const body = await fetchJson(
      `${auth.root}/coins/markets?vs_currency=usd&category=${lane.category}&order=${lane.order}&per_page=40&page=1&sparkline=false&price_change_percentage=1h,24h`,
      auth.headers,
    )
    let items = (Array.isArray(body) ? body : []).map(marketItem).filter((item) => item.symbol && item.priceUsd != null)
    if (lane.sort === 'absChange') {
      items.sort((a, b) => Math.abs(b.change24h || 0) - Math.abs(a.change24h || 0))
    }
    items = items.slice(0, 20)
    return { ...base, available: true, items }
  }

  function fromCoin(coin) {
    const market = coin.market_data || {}
    const links = coin.links || {}
    const homepage = Array.isArray(links.homepage) ? links.homepage.find(Boolean) || null : null
    return {
      coinId: coin.id,
      mint: coin.platforms?.solana || null,
      symbol: String(coin.symbol || '').toUpperCase(),
      name: coin.name,
      image: coin.image?.large || coin.image?.small || null,
      description: coin.description?.en
        ? String(coin.description.en)
            .replace(/<[^>]+>/g, '')
            .trim()
        : null,
      homepage,
      twitter: links.twitter_screen_name || null,
      telegram: links.telegram_channel_identifier || null,
      priceUsd: num(market.current_price?.usd),
      change1h: num(market.price_change_percentage_1h_in_currency?.usd),
      change24h: num(market.price_change_percentage_24h),
      volume24h: num(market.total_volume?.usd),
      marketCap: num(market.market_cap?.usd),
      fdv: num(market.fully_diluted_valuation?.usd),
      assetPlatform: coin.asset_platform_id || null,
    }
  }

  function securityFrom(info) {
    const attributes = info?.data?.attributes
    if (!attributes) return null
    return {
      gtScore: num(attributes.gt_score),
      gtVerified: attributes.gt_verified ?? null,
      mintAuthority: attributes.mint_authority ?? null,
      freezeAuthority: attributes.freeze_authority ?? null,
      holderCount: num(attributes.holders?.count),
      top10: num(attributes.holders?.distribution_percentage?.top_10),
      devHolding: num(attributes.developer_holding_percentage),
      honeypot: attributes.is_honeypot ?? null,
      launchpadCompleted: attributes.launchpad_details?.completed ?? null,
      name: attributes.name || null,
      symbol: attributes.symbol ? String(attributes.symbol).toUpperCase() : null,
      image: attributes.image_url || null,
      description: attributes.description || null,
      twitter: attributes.twitter_handle || null,
      telegram: attributes.telegram_handle || null,
      homepage: Array.isArray(attributes.websites) ? attributes.websites.find(Boolean) || null : null,
      coinId: attributes.coingecko_coin_id || null,
      mint: attributes.address || null,
    }
  }

  function tokenMarket(body, time) {
    const attributes = body?.data?.attributes || {}
    const included = includedMap(body?.included)
    const pool = (body?.included || []).find((item) => item.type === 'pool')
    const parsedPool = pool ? poolItem(pool, included, time) : null
    return {
      priceUsd: num(attributes.price_usd) ?? parsedPool?.priceUsd ?? null,
      change1h: num(attributes.price_change_percentage?.h1) ?? parsedPool?.change1h ?? null,
      change24h: num(attributes.price_change_percentage?.h24) ?? parsedPool?.change24h ?? null,
      volume24h: num(attributes.volume_usd?.h24) ?? parsedPool?.volume24h ?? null,
      marketCap: num(attributes.market_cap_usd) ?? parsedPool?.marketCap ?? null,
      fdv: num(attributes.fdv_usd) ?? parsedPool?.fdv ?? null,
      reserveUsd: num(attributes.total_reserve_in_usd) ?? parsedPool?.reserveUsd ?? null,
      poolAgeHours: parsedPool?.poolAgeHours ?? null,
      buys24h: parsedPool?.buys24h ?? null,
      sells24h: parsedPool?.sells24h ?? null,
      poolAddress: parsedPool?.poolAddress ?? null,
      dex: parsedPool?.dex ?? null,
      name: attributes.name || parsedPool?.name || null,
      symbol: attributes.symbol ? String(attributes.symbol).toUpperCase() : parsedPool?.symbol || null,
      image: attributes.image_url || parsedPool?.image || null,
      coinId: attributes.coingecko_coin_id || parsedPool?.coinId || null,
      mint: attributes.address || parsedPool?.mint || null,
    }
  }

  async function brief({ id, mint } = {}) {
    const auth = await resolveAuth()
    const wantedMint = extractMint(mint) || (mint ? String(mint).trim() : null)
    let coin = null
    if (wantedMint && !id) {
      try {
        coin = await fetchJson(
          `${auth.root}/coins/solana/contract/${encodeURIComponent(wantedMint)}?localization=false&tickers=false&community_data=false&developer_data=false&sparkline=false`,
          auth.headers,
        )
      } catch (error) {
        if (error.status !== 404) throw error
      }
    } else if (id) {
      coin = await fetchJson(
        `${auth.root}/coins/${encodeURIComponent(id)}?localization=false&tickers=false&community_data=false&developer_data=false&sparkline=false`,
        auth.headers,
      )
    }

    const listed = coin ? fromCoin(coin) : null
    const resolvedMint = wantedMint || listed?.mint || null
    let security = null
    let chain = null
    let onchainError = null

    if (auth.onchain && resolvedMint) {
      const [infoResult, tokenResult] = await Promise.all([
        fetchJson(
          `${auth.root}/onchain/networks/solana/tokens/${encodeURIComponent(resolvedMint)}/info`,
          auth.headers,
        ).catch((error) => {
          onchainError = error.message
          return null
        }),
        fetchJson(
          `${auth.root}/onchain/networks/solana/tokens/${encodeURIComponent(resolvedMint)}?include=top_pools`,
          auth.headers,
        ).catch((error) => {
          onchainError = onchainError || error.message
          return null
        }),
      ])
      security = securityFrom(infoResult)
      chain = tokenResult ? tokenMarket(tokenResult, now()) : null
    }

    if (!listed && !security && !chain) {
      const error = new Error('CoinGecko has no Solana listing for that address yet.')
      error.status = 404
      throw error
    }

    const marketInput = {
      volume24h: listed?.volume24h ?? chain?.volume24h,
      marketCap: listed?.marketCap ?? chain?.marketCap,
      fdv: listed?.fdv ?? chain?.fdv,
      change1h: listed?.change1h ?? chain?.change1h,
      change24h: listed?.change24h ?? chain?.change24h,
    }
    const hasChain = Boolean(chain?.reserveUsd != null || security)
    const onchainInput = hasChain
      ? {
          reserveUsd: chain?.reserveUsd,
          volume24h: chain?.volume24h ?? marketInput.volume24h,
          change1h: chain?.change1h ?? marketInput.change1h,
          change24h: chain?.change24h ?? marketInput.change24h,
          poolAgeHours: chain?.poolAgeHours,
          buys24h: chain?.buys24h,
          sells24h: chain?.sells24h,
          gtScore: security?.gtScore,
          mintAuthority: security?.mintAuthority,
          freezeAuthority: security?.freezeAuthority,
          top10: security?.top10,
          devHolding: security?.devHolding,
          honeypot: security?.honeypot,
          holderCount: security?.holderCount,
        }
      : null
    const scored = onchainInput ? scoreOnchainSnapshot(onchainInput) : scoreMarketSnapshot(marketInput)
    const partialReason = onchainInput ? null : onchainError || (auth.onchain ? null : PARTIAL_NOTE)
    const coinId = listed?.coinId || security?.coinId || chain?.coinId || null
    let chart = []
    if (coinId) {
      try {
        const chartBody = await fetchJson(
          `${auth.root}/coins/${encodeURIComponent(coinId)}/market_chart?vs_currency=usd&days=1`,
          auth.headers,
        )
        chart = downsample(chartBody.prices || [])
      } catch {
        chart = []
      }
    }

    const notOnSolana = Boolean(listed && !resolvedMint && listed.assetPlatform && listed.assetPlatform !== 'solana')

    return {
      tier: auth.tier,
      onchain: Boolean(onchainInput),
      partial: !onchainInput,
      partialReason,
      notOnSolana,
      attribution: ATTRIBUTION,
      chart,
      risks: risksFrom(scored, notOnSolana ? 'CoinGecko lists this asset, but not with a Solana mint.' : partialReason),
      security,
      item: {
        key: coinId || resolvedMint || 'token',
        coinId,
        mint: resolvedMint,
        symbol: listed?.symbol || security?.symbol || chain?.symbol || '?',
        name: listed?.name || security?.name || chain?.name || 'Unknown token',
        image: listed?.image || security?.image || chain?.image || null,
        description: listed?.description || security?.description || null,
        homepage: listed?.homepage || security?.homepage || null,
        twitter: listed?.twitter || security?.twitter || null,
        telegram: listed?.telegram || security?.telegram || null,
        priceUsd: listed?.priceUsd ?? chain?.priceUsd ?? null,
        change1h: marketInput.change1h ?? null,
        change24h: marketInput.change24h ?? null,
        volume24h: marketInput.volume24h ?? null,
        marketCap: marketInput.marketCap ?? null,
        fdv: marketInput.fdv ?? null,
        reserveUsd: chain?.reserveUsd ?? null,
        poolAgeHours: chain?.poolAgeHours ?? null,
        dex: chain?.dex ?? null,
        ...scored,
      },
    }
  }

  async function quotes(ids) {
    const list = String(ids || '')
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean)
      .slice(0, 40)
    if (list.length === 0) return { prices: {} }
    const auth = await resolveAuth()
    const body = await fetchJson(
      `${auth.root}/simple/price?ids=${encodeURIComponent(list.join(','))}&vs_currencies=usd&include_24hr_change=true`,
      auth.headers,
    )
    const prices = {}
    for (const id of list) {
      const row = body?.[id]
      if (!row) continue
      prices[id] = { usd: num(row.usd), usdChange24h: num(row.usd_24h_change) }
    }
    return { tier: auth.tier, prices }
  }

  async function search(query) {
    const q = String(query || '').trim()
    if (q.length < 2) return { items: [] }
    const mint = extractMint(q)
    if (mint && mint.length >= 32 && !q.includes(' ')) return { items: [], mint }
    const auth = await resolveAuth()
    const body = await fetchJson(`${auth.root}/search?query=${encodeURIComponent(q)}`, auth.headers)
    const items = (body.coins || []).slice(0, 8).map((coin) => ({
      coinId: coin.id,
      symbol: String(coin.symbol || '').toUpperCase(),
      name: coin.name,
      image: coin.thumb || coin.large || null,
      marketCapRank: coin.market_cap_rank ?? null,
    }))
    return { items, mint: mint && mint.length >= 32 ? mint : null }
  }

  return { brief, meta, quotes, radar, search }
}

module.exports = { DEMO_ROOT, LANES, PARTIAL_NOTE, PRO_ROOT, createCoinGecko }
