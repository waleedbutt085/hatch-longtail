export function createCoinGecko(options?: {
  apiKey?: string
  cacheMs?: number
  fetch?: typeof fetch
  now?: () => number
  tier?: string
}): {
  brief: (input: { id?: string | null; mint?: string | null }) => Promise<any>
  meta: () => Promise<any>
  quotes: (ids: string) => Promise<any>
  radar: (lane: string) => Promise<any>
  search: (query: string) => Promise<any>
}
