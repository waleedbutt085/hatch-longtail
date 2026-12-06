import * as Notifications from 'expo-notifications'
import { useEffect, useRef } from 'react'
import { AppState } from 'react-native'
import type { Href } from 'expo-router'
import { router } from 'expo-router'

import { loadQuotes } from '@/features/hatch/api'
import { formatPrice } from '@/features/hatch/format'
import { getWatches, setWatches, type HatchWatch } from '@/features/hatch/storage'

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
})

let channelReady = false

async function ensureChannel() {
  if (channelReady) return
  await Notifications.setNotificationChannelAsync('hatch-alerts', {
    name: 'Hatch alerts',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 220, 120, 220],
  })
  channelReady = true
}

export async function ensureAlertPermission() {
  await ensureChannel()
  const current = await Notifications.getPermissionsAsync()
  if (current.granted) return true
  const asked = await Notifications.requestPermissionsAsync()
  return asked.granted
}

function crossed(previous: number, next: number, target: number, direction: HatchWatch['direction']) {
  if (direction === 'above') return previous < target && next >= target
  return previous > target && next <= target
}

async function notify(watch: HatchWatch, price: number) {
  await ensureChannel()
  await Notifications.scheduleNotificationAsync({
    content: {
      title: `${watch.symbol} crossed your Hatch line`,
      body: `Now ${formatPrice(price, 'usd', null)}. Open the brief before you touch it.`,
      data: { coinId: watch.coinId, mint: watch.mint },
    },
    trigger: null,
  })
}

export async function checkWatches() {
  const watches = getWatches()
  const ids = [...new Set(watches.map((watch) => watch.coinId).filter((id): id is string => Boolean(id)))]
  if (ids.length === 0) return
  const quotes = await loadQuotes(ids.join(','))
  let changed = false
  const next = watches.map((watch) => {
    const price = watch.coinId ? quotes.prices[watch.coinId]?.usd : null
    if (price == null) return watch
    const previous = watch.lastPriceUsd ?? watch.createdPriceUsd
    const hit = !watch.alerted && crossed(previous, price, watch.targetPriceUsd, watch.direction)
    if (hit) void notify(watch, price).catch(() => undefined)
    changed = true
    return { ...watch, lastPriceUsd: price, alerted: watch.alerted || hit }
  })
  if (changed) setWatches(next)
}

export function useWatchMonitor() {
  const appState = useRef(AppState.currentState)

  useEffect(() => {
    void checkWatches().catch(() => undefined)
    const timer = setInterval(() => void checkWatches().catch(() => undefined), 45_000)
    const subscription = AppState.addEventListener('change', (state) => {
      if (appState.current?.match(/inactive|background/) && state === 'active') {
        void checkWatches().catch(() => undefined)
      }
      appState.current = state
    })
    const response = Notifications.addNotificationResponseReceivedListener((event) => {
      const data = event.notification.request.content.data as { coinId?: string | null; mint?: string | null }
      if (data?.coinId) router.push(`/brief?id=${encodeURIComponent(data.coinId)}` as Href)
      else if (data?.mint) router.push(`/brief?mint=${encodeURIComponent(data.mint)}` as Href)
    })
    return () => {
      clearInterval(timer)
      subscription.remove()
      response.remove()
    }
  }, [])
}
