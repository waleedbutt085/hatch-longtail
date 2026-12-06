export interface HatchFactor {
  delta: number
  text: string
}

export interface ScoredToken {
  key: string
  coinId: string | null
  mint: string | null
  symbol: string
  name: string
  image: string | null
  priceUsd: number | null
  change1h: number | null
  change24h: number | null
  volume24h: number | null
  marketCap: number | null
  fdv: number | null
  reserveUsd: number | null
  poolAgeHours: number | null
  dex?: string | null
  base: number
  raw: number
  score: number
  verdict: string
  verdictLabel: string
  factors: HatchFactor[]
  kind: string
  summary: string
}

export interface SolQuote {
  usd: number | null
  pkr: number | null
  usdChange24h: number | null
  usdPkr: number | null
}

export interface RadarResponse {
  lane: string
  title: string
  tier: string
  onchain: boolean
  available?: boolean
  note: string | null
  via?: 'proxy' | 'direct'
  sol: SolQuote
  items: ScoredToken[]
  attribution: { text: string; url: string }
}

export interface BriefResponse {
  tier: string
  onchain: boolean
  partial: boolean
  partialReason: string | null
  notOnSolana: boolean
  chart: number[]
  risks: { tone: 'good' | 'bad' | 'info'; title: string; detail: string }[]
  security: null | {
    gtScore: number | null
    gtVerified: boolean | null
    mintAuthority: string | null
    freezeAuthority: string | null
    holderCount: number | null
    top10: number | null
    launchpadCompleted: boolean | null
  }
  via?: 'proxy' | 'direct'
  attribution: { text: string; url: string }
  item: ScoredToken & {
    description: string | null
    homepage: string | null
    twitter: string | null
    telegram: string | null
  }
}

export interface SearchResponse {
  items: { coinId: string; symbol: string; name: string; image: string | null; marketCapRank: number | null }[]
  mint?: string | null
  via?: 'proxy' | 'direct'
}

export interface QuoteResponse {
  prices: Record<string, { usd: number | null; usdChange24h: number | null }>
  via?: 'proxy' | 'direct'
}
