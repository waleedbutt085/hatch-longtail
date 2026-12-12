import { createMMKV } from 'react-native-mmkv'
import { useSyncExternalStore } from 'react'

const db = createMMKV({ id: 'hatch-prefs' })
const listeners = new Set<() => void>()

const PROXY_KEY = 'proxyUrl'
const FIAT_KEY = 'fiat'
const WATCHES_KEY = 'watches'
const RECEIPTS_KEY = 'receipts'

export const DEFAULT_PROXY_URL = process.env.EXPO_PUBLIC_API_BASE_URL || 'https://hatch-brief.vercel.app'

export type Fiat = 'usd' | 'pkr'
export type WatchDirection = 'above' | 'below'

export interface HatchWatch {
  id: string
  coinId: string | null
  mint: string | null
  symbol: string
  name: string
  image: string | null
  direction: WatchDirection
  targetPriceUsd: number
  createdPriceUsd: number
  lastPriceUsd: number | null
  alerted: boolean
  createdAt: number
}

export interface HatchReceipt {
  id: string
  kind: 'message' | 'memo'
  symbol: string
  mint: string | null
  score: number
  text: string
  result: string
  cluster: string
  createdAt: number
}

let proxyDownUntil = 0
let snapshot = 0

function emit() {
  snapshot += 1
  listeners.forEach((listener) => listener())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function getProxyUrl() {
  const stored = db.getString(PROXY_KEY)
  if (stored == null) return DEFAULT_PROXY_URL
  return stored.trim()
}

export function setProxyUrl(url: string) {
  db.set(PROXY_KEY, url.trim())
  proxyDownUntil = 0
  emit()
}

export function proxyIsCoolingDown() {
  return Date.now() < proxyDownUntil
}

export function markProxyDown() {
  proxyDownUntil = Date.now() + 60_000
}

export function markProxyUp() {
  proxyDownUntil = 0
}

export function getFiat(): Fiat {
  return db.getString(FIAT_KEY) === 'pkr' ? 'pkr' : 'usd'
}

export function setFiat(fiat: Fiat) {
  db.set(FIAT_KEY, fiat)
  emit()
}

export function useFiat() {
  return useSyncExternalStore(subscribe, getFiat, getFiat)
}

let watchesCache: { raw: string; value: HatchWatch[] } = { raw: '', value: [] }
let receiptsCache: { raw: string; value: HatchReceipt[] } = { raw: '', value: [] }

function cachedJson<T>(
  key: string,
  cache: { raw: string; value: T },
  write: (next: { raw: string; value: T }) => void,
): T {
  const raw = db.getString(key) ?? ''
  if (cache.raw === raw) return cache.value
  let value = cache.value
  try {
    value = raw ? (JSON.parse(raw) as T) : Array.isArray(cache.value) ? ([] as T) : cache.value
  } catch {
    value = Array.isArray(cache.value) ? ([] as T) : cache.value
  }
  const next = { raw, value }
  write(next)
  return value
}

export function getWatches(): HatchWatch[] {
  return cachedJson(WATCHES_KEY, watchesCache, (next) => {
    watchesCache = next
  })
}

export function setWatches(watches: HatchWatch[]) {
  const raw = JSON.stringify(watches)
  db.set(WATCHES_KEY, raw)
  watchesCache = { raw, value: watches }
  emit()
}

export function upsertWatch(watch: HatchWatch) {
  const watches = getWatches().filter((item) => item.id !== watch.id)
  setWatches([watch, ...watches].slice(0, 30))
}

export function removeWatch(id: string) {
  setWatches(getWatches().filter((item) => item.id !== id))
}

export function useWatches() {
  return useSyncExternalStore(subscribe, getWatches, getWatches)
}

export function getReceipts(): HatchReceipt[] {
  return cachedJson(RECEIPTS_KEY, receiptsCache, (next) => {
    receiptsCache = next
  })
}

export function addReceipt(receipt: HatchReceipt) {
  const receipts = [receipt, ...getReceipts()].slice(0, 8)
  const raw = JSON.stringify(receipts)
  db.set(RECEIPTS_KEY, raw)
  receiptsCache = { raw, value: receipts }
  emit()
}

export function useReceipts() {
  return useSyncExternalStore(subscribe, getReceipts, getReceipts)
}

export function usePrefsVersion() {
  return useSyncExternalStore(
    subscribe,
    () => snapshot,
    () => snapshot,
  )
}
