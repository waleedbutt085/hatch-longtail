import Ionicons from '@expo/vector-icons/Ionicons'
import { useQuery } from '@tanstack/react-query'
import * as Clipboard from 'expo-clipboard'
import { type Href, router } from 'expo-router'
import { useEffect, useState } from 'react'
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { loadRadar, loadSearch } from '@/features/hatch/api'
import { extractMint } from '../../../shared/score.js'
import { formatChange, formatPrice } from '@/features/hatch/format'
import { setFiat, useFiat } from '@/features/hatch/storage'
import { colors } from '@/features/hatch/theme'
import type { ScoredToken } from '@/features/hatch/types'
import { Attribution, Banner, TokenCard } from '@/features/hatch/ui'

const LANES = [
  { id: 'tail', title: 'Tail' },
  { id: 'memes', title: 'Memes' },
  { id: 'movers', title: 'Movers' },
  { id: 'pools', title: 'Pools' },
  { id: 'fresh', title: 'Fresh' },
]

function openToken(item: { coinId?: string | null; mint?: string | null }) {
  if (item.coinId) router.push(`/brief?id=${encodeURIComponent(item.coinId)}` as Href)
  else if (item.mint) router.push(`/brief?mint=${encodeURIComponent(item.mint)}` as Href)
}

export default function RadarScreen() {
  const [lane, setLane] = useState('tail')
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const fiat = useFiat()
  const radar = useQuery({ queryKey: ['radar', lane], queryFn: () => loadRadar(lane) })
  const search = useQuery({
    queryKey: ['search', query],
    queryFn: () => loadSearch(query),
    enabled: query.length >= 2,
  })

  useEffect(() => {
    const timer = setTimeout(() => setQuery(draft.trim()), 350)
    return () => clearTimeout(timer)
  }, [draft])

  const usdPkr = radar.data?.sol?.usdPkr ?? null
  const pastedMint = extractMint(draft)
  const items = radar.data?.available === false ? [] : (radar.data?.items ?? [])

  async function pasteClipboard() {
    const text = await Clipboard.getStringAsync()
    const mint = extractMint(text)
    if (mint) router.push(`/brief?mint=${encodeURIComponent(mint)}` as Href)
    else setDraft(text.trim().slice(0, 80))
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <FlatList
        contentContainerStyle={styles.list}
        data={items}
        keyExtractor={(item) => item.key}
        keyboardShouldPersistTaps="handled"
        ListEmptyComponent={
          radar.isLoading ? (
            <ActivityIndicator color={colors.saffron} style={styles.spinner} />
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>
                {radar.isError ? 'CoinGecko did not answer' : 'Nothing in this lane'}
              </Text>
              <Text style={styles.emptyBody}>
                {radar.isError
                  ? radar.error instanceof Error
                    ? radar.error.message
                    : 'Pull to try again.'
                  : radar.data?.available === false
                    ? 'Pools and fresh mints need a CoinGecko key on the Hatch proxy. Tail, Memes and Movers still run on the free tier.'
                    : 'Pull to refresh.'}
              </Text>
            </View>
          )
        }
        ListFooterComponent={<Attribution />}
        ListHeaderComponent={
          <View style={styles.header}>
            <View style={styles.titleRow}>
              <View>
                <Text style={styles.mark}>Hatch</Text>
                <View style={styles.rule} />
              </View>
              <View style={styles.titleActions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setFiat(fiat === 'usd' ? 'pkr' : 'usd')}
                  style={styles.fiat}
                >
                  <Text style={styles.fiatText}>{fiat === 'usd' ? 'USD' : 'PKR'}</Text>
                </Pressable>
                <Pressable
                  accessibilityLabel="Settings"
                  accessibilityRole="button"
                  onPress={() => router.push('/settings' as Href)}
                  style={styles.iconBtn}
                >
                  <Ionicons color={colors.text} name="settings-outline" size={20} />
                </Pressable>
              </View>
            </View>
            <Text style={styles.kicker}>Solana, before you touch it.</Text>
            {radar.data?.sol?.usd != null ? (
              <Text style={styles.sol}>
                SOL {formatPrice(radar.data.sol.usd, fiat, usdPkr)} {formatChange(radar.data.sol.usdChange24h)}
              </Text>
            ) : null}
            <View style={styles.searchRow}>
              <TextInput
                autoCapitalize="none"
                autoCorrect={false}
                onChangeText={setDraft}
                placeholder="Search or paste a contract"
                placeholderTextColor={colors.faint}
                style={styles.search}
                value={draft}
              />
              <Pressable
                accessibilityLabel="Read clipboard"
                accessibilityRole="button"
                onPress={() => void pasteClipboard()}
                style={styles.iconBtn}
              >
                <Ionicons color={colors.saffron} name="clipboard-outline" size={20} />
              </Pressable>
            </View>
            {pastedMint ? (
              <Pressable onPress={() => openToken({ mint: pastedMint })} style={styles.pasteHit}>
                <Text style={styles.pasteHitText}>
                  Open contract {pastedMint.slice(0, 4)}…{pastedMint.slice(-4)}
                </Text>
              </Pressable>
            ) : null}
            {search.data && query.length >= 2 && !pastedMint ? (
              <View style={styles.searchHits}>
                {search.data.mint ? (
                  <Pressable onPress={() => openToken({ mint: search.data?.mint })} style={styles.hit}>
                    <Text style={styles.hitSymbol}>Contract</Text>
                    <Text style={styles.hitName}>{search.data.mint}</Text>
                  </Pressable>
                ) : null}
                {search.data.items.map((item) => (
                  <Pressable key={item.coinId} onPress={() => openToken({ coinId: item.coinId })} style={styles.hit}>
                    <Text style={styles.hitSymbol}>{item.symbol}</Text>
                    <Text numberOfLines={1} style={styles.hitName}>
                      {item.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            ) : null}
            <View style={styles.lanes}>
              {LANES.map((item) => {
                const active = item.id === lane
                return (
                  <Pressable
                    key={item.id}
                    onPress={() => setLane(item.id)}
                    style={[styles.lane, active && styles.laneOn]}
                  >
                    <Text style={[styles.laneText, active && styles.laneTextOn]}>{item.title}</Text>
                  </Pressable>
                )
              })}
            </View>
            {radar.data?.note ? <Banner text={radar.data.note} /> : null}
            {radar.data?.via === 'direct' ? (
              <Banner text="Proxy offline, so this phone is on the keyless CoinGecko tier. Point Settings at your Hatch proxy to use a Demo or Analyst key." />
            ) : null}
          </View>
        }
        refreshControl={
          <RefreshControl
            refreshing={radar.isRefetching}
            tintColor={colors.saffron}
            onRefresh={() => void radar.refetch()}
          />
        }
        renderItem={({ item }: { item: ScoredToken }) => (
          <TokenCard fiat={fiat} item={item} usdPkr={usdPkr} onPress={() => openToken(item)} />
        )}
      />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  list: { paddingHorizontal: 16, paddingBottom: 24 },
  header: { gap: 12, paddingTop: 8, paddingBottom: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' },
  mark: { color: colors.text, fontSize: 40, fontWeight: '700', letterSpacing: -1 },
  rule: { height: 4, width: 42, borderRadius: 4, backgroundColor: colors.saffron, marginTop: 2 },
  titleActions: { flexDirection: 'row', gap: 8 },
  fiat: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.raised,
  },
  fiatText: { color: colors.saffron, fontWeight: '700', fontSize: 13 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  kicker: { color: colors.muted, fontSize: 16 },
  sol: { color: colors.text, fontSize: 14, fontWeight: '600' },
  searchRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  search: {
    flex: 1,
    backgroundColor: colors.raised,
    color: colors.text,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  pasteHit: { backgroundColor: colors.saffron, borderRadius: 12, padding: 12 },
  pasteHitText: { color: colors.saffronInk, fontWeight: '700' },
  searchHits: {
    backgroundColor: colors.raised,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    overflow: 'hidden',
  },
  hit: { paddingHorizontal: 14, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.line },
  hitSymbol: { color: colors.text, fontWeight: '700' },
  hitName: { color: colors.muted, fontSize: 13 },
  lanes: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  lane: {
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: colors.raised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  laneOn: { backgroundColor: colors.saffron, borderColor: colors.saffron },
  laneText: { color: colors.muted, fontWeight: '700', fontSize: 13 },
  laneTextOn: { color: colors.saffronInk },
  spinner: { marginTop: 32 },
  empty: { paddingVertical: 28, gap: 6 },
  emptyTitle: { color: colors.text, fontSize: 18, fontWeight: '700' },
  emptyBody: { color: colors.muted, lineHeight: 20 },
})
