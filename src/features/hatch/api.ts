import { createCoinGecko } from '../../../shared/coingecko.js'
import { getProxyUrl, markProxyDown, markProxyUp, proxyIsCoolingDown } from '@/features/hatch/storage'
import type { BriefResponse, QuoteResponse, RadarResponse, SearchResponse } from '@/features/hatch/types'

const direct = createCoinGecko({ tier: 'keyless' })

export class HatchError extends Error {}

const PROXY_TIMEOUT_MS = 15_000

async function fromProxy(path: string) {
  const base = getProxyUrl().replace(/\/$/, '')
  if (!base) throw new HatchError('No proxy URL')
  if (proxyIsCoolingDown()) throw new HatchError('Proxy cooling down')
  let response: Response | undefined
  let lastError: unknown
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      response = await fetch(`${base}${path}`, { signal: AbortSignal.timeout(PROXY_TIMEOUT_MS) })
      lastError = undefined
      break
    } catch (error) {
      lastError = error
    }
  }
  if (!response) {
    markProxyDown()
    throw new HatchError(lastError instanceof Error ? lastError.message : 'Proxy unreachable')
  }
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    markProxyDown()
    throw new HatchError(body?.error || `Proxy returned ${response.status}`)
  }
  markProxyUp()
  return body
}

async function withFallback<T>(path: string, directCall: () => Promise<T>): Promise<T & { via: 'proxy' | 'direct' }> {
  try {
    const body = await fromProxy(path)
    return { ...body, via: 'proxy' }
  } catch {
    const body = await directCall()
    return { ...body, via: 'direct' }
  }
}

export async function loadRadar(lane: string): Promise<RadarResponse> {
  return withFallback(`/v1/radar?lane=${encodeURIComponent(lane)}`, () => direct.radar(lane))
}

export async function loadBrief(input: { id?: string | null; mint?: string | null }): Promise<BriefResponse> {
  const params = new URLSearchParams()
  if (input.id) params.set('id', input.id)
  if (input.mint) params.set('mint', input.mint)
  return withFallback(`/v1/brief?${params.toString()}`, () => direct.brief({ id: input.id, mint: input.mint }))
}

export async function loadQuotes(ids: string): Promise<QuoteResponse> {
  return withFallback(`/v1/quotes?ids=${encodeURIComponent(ids)}`, () => direct.quotes(ids))
}

export async function loadSearch(query: string): Promise<SearchResponse> {
  return withFallback(`/v1/search?q=${encodeURIComponent(query)}`, () => direct.search(query))
}

export async function probeProxy() {
  const base = getProxyUrl().replace(/\/$/, '')
  if (!base) throw new HatchError('Add the Hatch proxy URL first.')
  markProxyUp()
  const health = await fetch(`${base}/health`, { signal: AbortSignal.timeout(PROXY_TIMEOUT_MS) })
  if (!health.ok) throw new HatchError(`Health check returned ${health.status}`)
  const metaResponse = await fetch(`${base}/v1/meta`, { signal: AbortSignal.timeout(PROXY_TIMEOUT_MS) })
  const meta = await metaResponse.json().catch(() => ({}))
  if (!metaResponse.ok) throw new HatchError(meta?.error || 'The proxy could not read its CoinGecko tier.')
  markProxyUp()
  return meta as {
    tier: string
    onchain: boolean
    keyRejected: boolean
    note: string | null
  }
}
