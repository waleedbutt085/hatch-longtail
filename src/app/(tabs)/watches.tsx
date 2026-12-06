import Ionicons from '@expo/vector-icons/Ionicons'
import { type Href, router } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { checkWatches } from '@/features/hatch/alerts'
import { formatPrice } from '@/features/hatch/format'
import { removeWatch, useFiat, useWatches } from '@/features/hatch/storage'
import { colors, verdictColor } from '@/features/hatch/theme'
import { Attribution } from '@/features/hatch/ui'

export default function WatchesScreen() {
  const watches = useWatches()
  const fiat = useFiat()
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)

  async function check() {
    setBusy(true)
    setNote(null)
    try {
      await checkWatches()
      setNote('Checked against CoinGecko. Alerts fire while Hatch is open, and again when you come back.')
    } catch (error) {
      setNote(error instanceof Error ? error.message : 'Could not check watches.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.mark}>Watches</Text>
        <Text style={styles.kicker}>A line in the sand. Hatch pings the phone when price crosses it.</Text>
        <Pressable disabled={busy} onPress={() => void check()} style={styles.primary}>
          <Text style={styles.primaryText}>{busy ? 'Checking…' : 'Check now'}</Text>
        </Pressable>
        {note ? <Text style={styles.note}>{note}</Text> : null}
        {watches.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons color={colors.saffron} name="notifications-outline" size={28} />
            <Text style={styles.emptyTitle}>No watches yet</Text>
            <Text style={styles.emptyBody}>
              Open a token brief and set an alert. The check runs in the foreground and when you return to Hatch.
            </Text>
          </View>
        ) : (
          watches.map((watch) => (
            <Pressable
              key={watch.id}
              onPress={() => {
                if (watch.coinId) router.push(`/brief?id=${encodeURIComponent(watch.coinId)}` as Href)
                else if (watch.mint) router.push(`/brief?mint=${encodeURIComponent(watch.mint)}` as Href)
              }}
              style={styles.card}
            >
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.symbol}>{watch.symbol}</Text>
                  <Text style={styles.meta}>
                    {watch.direction === 'above' ? 'Above' : 'Below'} {formatPrice(watch.targetPriceUsd, fiat, null)}
                  </Text>
                  <Text style={styles.meta}>
                    Last {formatPrice(watch.lastPriceUsd ?? watch.createdPriceUsd, 'usd', null)}
                  </Text>
                </View>
                <Text style={{ color: watch.alerted ? colors.mint : colors.amber, fontWeight: '700' }}>
                  {watch.alerted ? 'Alerted' : 'Armed'}
                </Text>
                <Pressable
                  accessibilityLabel={`Remove ${watch.symbol}`}
                  onPress={() => removeWatch(watch.id)}
                  style={styles.trash}
                >
                  <Ionicons color={colors.coral} name="trash-outline" size={18} />
                </Pressable>
              </View>
            </Pressable>
          ))
        )}
        <Text style={[styles.meta, { color: verdictColor('look') }]}>
          Notifications stay on this phone. No server stores your watches.
        </Text>
        <Attribution />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 12 },
  mark: { color: colors.text, fontSize: 34, fontWeight: '700' },
  kicker: { color: colors.muted, fontSize: 15, lineHeight: 21 },
  primary: { backgroundColor: colors.saffron, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  primaryText: { color: colors.saffronInk, fontWeight: '800', fontSize: 16 },
  note: { color: colors.muted, lineHeight: 20 },
  empty: {
    backgroundColor: colors.raised,
    borderRadius: 18,
    padding: 18,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.line,
  },
  emptyTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  emptyBody: { color: colors.muted, lineHeight: 20 },
  card: { backgroundColor: colors.raised, borderRadius: 16, padding: 14, borderWidth: 1, borderColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  symbol: { color: colors.text, fontSize: 18, fontWeight: '700' },
  meta: { color: colors.muted, fontSize: 13, marginTop: 2 },
  trash: { padding: 6 },
})
