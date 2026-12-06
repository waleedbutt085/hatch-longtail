import Ionicons from '@expo/vector-icons/Ionicons'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useQuery } from '@tanstack/react-query'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { router, useLocalSearchParams } from 'expo-router'
import { useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, Image, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { loadBrief } from '@/features/hatch/api'
import { ensureAlertPermission } from '@/features/hatch/alerts'
import { formatAge, formatChange, formatCompact, formatPrice } from '@/features/hatch/format'
import { addReceipt, upsertWatch, useFiat } from '@/features/hatch/storage'
import { colors, verdictColor } from '@/features/hatch/theme'
import { Attribution, Banner, ScoreRing, Sparkline } from '@/features/hatch/ui'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { executeWalletSignAndSendTransaction } from '@/features/wallet/util/execute-wallet-sign-and-send-transaction'
import { executeWalletSignMessage } from '@/features/wallet/util/execute-wallet-sign-message'
import { formatError } from '@/features/wallet/util/format-error'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'

function receiptText(input: { symbol: string; mint: string | null; score: number; verdictLabel: string }) {
  const mint = input.mint ?? 'listed'
  return `Hatch watch ${input.symbol} score ${input.score} ${input.verdictLabel} ${mint}`
}

export default function BriefScreen() {
  const params = useLocalSearchParams<{ id?: string; mint?: string }>()
  const id = typeof params.id === 'string' ? params.id : undefined
  const mint = typeof params.mint === 'string' ? params.mint : undefined
  const fiat = useFiat()
  const wallet = useMobileWallet()
  const { client, cluster } = useAppCluster()
  const brief = useQuery({
    queryKey: ['brief', id, mint],
    queryFn: () => loadBrief({ id, mint }),
    enabled: Boolean(id || mint),
  })
  const [copied, setCopied] = useState(false)
  const [status, setStatus] = useState<string | null>(null)
  const [pending, setPending] = useState<'message' | 'memo' | null>(null)
  const [more, setMore] = useState(false)
  const hummed = useRef<string | null>(null)
  const item = brief.data?.item
  const usdPkr = null

  useEffect(() => {
    if (!item) return
    const key = `${item.key}:${item.score}`
    if (hummed.current === key) return
    hummed.current = key
    const warning = item.verdict === 'skip' || item.verdict === 'thin'
    void Haptics.notificationAsync(
      warning ? Haptics.NotificationFeedbackType.Warning : Haptics.NotificationFeedbackType.Success,
    )
  }, [item])

  const targetUp = useMemo(() => (item?.priceUsd ? item.priceUsd * 1.25 : null), [item?.priceUsd])
  const targetDown = useMemo(() => (item?.priceUsd ? item.priceUsd * 0.8 : null), [item?.priceUsd])

  async function watch(direction: 'above' | 'below', target: number) {
    if (!item?.priceUsd) return
    await ensureAlertPermission()
    upsertWatch({
      id: item.coinId || item.mint || item.symbol,
      coinId: item.coinId,
      mint: item.mint,
      symbol: item.symbol,
      name: item.name,
      image: item.image,
      direction,
      targetPriceUsd: target,
      createdPriceUsd: item.priceUsd,
      lastPriceUsd: item.priceUsd,
      alerted: false,
      createdAt: Date.now(),
    })
    setStatus(
      direction === 'above'
        ? 'Armed. Hatch will ping you if it rises 25%.'
        : 'Armed. Hatch will ping you if it drops 20%.',
    )
  }

  async function sign(kind: 'message' | 'memo') {
    if (!item || !wallet.account) return
    setPending(kind)
    setStatus(null)
    const text = receiptText(item)
    try {
      if (kind === 'message') {
        const signed = await executeWalletSignMessage({ text, signMessages: wallet.signMessages })
        addReceipt({
          id: `${Date.now()}`,
          kind,
          symbol: item.symbol,
          mint: item.mint,
          score: item.score,
          text,
          result: signed,
          cluster: cluster.label,
          createdAt: Date.now(),
        })
        setStatus('Wallet signed the watch receipt.')
      } else {
        const signature = await executeWalletSignAndSendTransaction({
          account: wallet.account,
          client,
          getTransactionSigner: wallet.getTransactionSigner,
          text,
        })
        addReceipt({
          id: `${Date.now()}`,
          kind,
          symbol: item.symbol,
          mint: item.mint,
          score: item.score,
          text,
          result: signature,
          cluster: cluster.label,
          createdAt: Date.now(),
        })
        setStatus(`Memo landed on ${cluster.label}.`)
      }
    } catch (error) {
      setStatus(formatError(error))
    } finally {
      setPending(null)
    }
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.top}>
        <Pressable accessibilityLabel="Back" onPress={() => router.back()} style={styles.back}>
          <Ionicons color={colors.text} name="arrow-back" size={20} />
        </Pressable>
        <Text style={styles.topTitle}>{item?.symbol ?? 'Brief'}</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {brief.isLoading ? <ActivityIndicator color={colors.saffron} style={{ marginTop: 40 }} /> : null}
        {brief.isError ? (
          <Banner
            tone="bad"
            text={brief.error instanceof Error ? brief.error.message : 'CoinGecko could not brief that token.'}
          />
        ) : null}
        {item && brief.data ? (
          <>
            <View style={styles.identity}>
              {item.image ? (
                <Image source={{ uri: item.image }} style={styles.avatar} />
              ) : (
                <View style={styles.avatar} />
              )}
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item.name}</Text>
                <Text style={styles.symbol}>{item.symbol}</Text>
              </View>
            </View>
            {item.mint ? (
              <Pressable
                onPress={() => {
                  void Clipboard.setStringAsync(item.mint || '')
                  setCopied(true)
                }}
                style={styles.mint}
              >
                <Text style={styles.mintText}>{ellipsify(item.mint, 8)}</Text>
                <Text style={styles.mintCopy}>{copied ? 'Copied' : 'Copy'}</Text>
              </Pressable>
            ) : null}
            {brief.data.notOnSolana ? (
              <Banner tone="bad" text="CoinGecko lists this asset, but not with a Solana mint." />
            ) : null}
            <View style={styles.scoreRow}>
              <ScoreRing score={item.score} verdict={item.verdict} />
              <View style={{ flex: 1, gap: 6 }}>
                <Text style={[styles.verdict, { color: verdictColor(item.verdict) }]}>{item.verdictLabel}</Text>
                <Text style={styles.summary}>{item.summary}</Text>
                <Text style={styles.kind}>{item.kind === 'market' ? 'Listed-market brief' : 'Onchain brief'}</Text>
              </View>
            </View>
            <Text style={styles.price}>{formatPrice(item.priceUsd, fiat, usdPkr)}</Text>
            <View style={styles.stats}>
              <Stat label="1h" value={formatChange(item.change1h)} />
              <Stat label="24h" value={formatChange(item.change24h)} />
              <Stat label="Volume" value={formatCompact(item.volume24h)} />
              <Stat label="MCap" value={formatCompact(item.marketCap)} />
              <Stat label="FDV" value={formatCompact(item.fdv)} />
              <Stat
                label="Pool"
                value={item.reserveUsd != null ? formatCompact(item.reserveUsd) : formatAge(item.poolAgeHours)}
              />
            </View>
            {brief.data.chart.length > 1 ? (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Last day</Text>
                <Sparkline up={(item.change24h || 0) >= 0} values={brief.data.chart} />
              </View>
            ) : null}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>What moved the score</Text>
              <Text style={styles.math}>
                Starts at {item.base}. Factors sum to {item.raw}. Shown score is {item.score}.
              </Text>
              {item.factors.map((factor) => (
                <View key={factor.text} style={styles.factor}>
                  <Text style={[styles.delta, { color: factor.delta >= 0 ? colors.mint : colors.coral }]}>
                    {factor.delta > 0 ? `+${factor.delta}` : factor.delta}
                  </Text>
                  <Text style={styles.factorText}>{factor.text}</Text>
                </View>
              ))}
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Read it in plain language</Text>
              {brief.data.risks.map((risk) => (
                <View key={risk.title} style={styles.risk}>
                  <View
                    style={[
                      styles.dot,
                      {
                        backgroundColor:
                          risk.tone === 'bad' ? colors.coral : risk.tone === 'good' ? colors.mint : colors.info,
                      },
                    ]}
                  />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.factorText}>{risk.title}</Text>
                    <Text style={styles.math}>{risk.detail}</Text>
                  </View>
                </View>
              ))}
            </View>
            {item.description ? (
              <Pressable onPress={() => setMore((value) => !value)} style={styles.card}>
                <Text style={styles.cardTitle}>CoinGecko description</Text>
                <Text numberOfLines={more ? undefined : 4} style={styles.summary}>
                  {item.description}
                </Text>
              </Pressable>
            ) : null}
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Pocket alert</Text>
              <Text style={styles.summary}>
                Hatch checks while the app is open and when you come back, then raises a phone notification.
              </Text>
              <View style={styles.actions}>
                <Pressable
                  disabled={!targetUp}
                  onPress={() => targetUp && void watch('above', targetUp)}
                  style={styles.secondary}
                >
                  <Text style={styles.secondaryText}>Alert +25%</Text>
                </Pressable>
                <Pressable
                  disabled={!targetDown}
                  onPress={() => targetDown && void watch('below', targetDown)}
                  style={styles.secondary}
                >
                  <Text style={styles.secondaryText}>Alert −20%</Text>
                </Pressable>
              </View>
            </View>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Sign the watch</Text>
              <Text style={styles.summary}>
                Connect with Mobile Wallet Adapter, then sign a receipt. On {cluster.label} you can also anchor a memo
                if the wallet can pay the fee.
              </Text>
              {wallet.account ? (
                <View style={styles.actions}>
                  <Pressable disabled={pending != null} onPress={() => void sign('message')} style={styles.primary}>
                    <Text style={styles.primaryText}>{pending === 'message' ? 'Waiting…' : 'Sign receipt'}</Text>
                  </Pressable>
                  <Pressable disabled={pending != null} onPress={() => void sign('memo')} style={styles.secondary}>
                    <Text style={styles.secondaryText}>{pending === 'memo' ? 'Waiting…' : 'Anchor memo'}</Text>
                  </Pressable>
                </View>
              ) : (
                <WalletUiConnectButton connect={wallet.connect}>Connect wallet</WalletUiConnectButton>
              )}
            </View>
            <View style={styles.links}>
              {item.homepage ? <LinkChip label="Site" url={item.homepage} /> : null}
              {item.twitter ? <LinkChip label="X" url={`https://x.com/${item.twitter.replace('@', '')}`} /> : null}
              {item.telegram ? (
                <LinkChip
                  label="Telegram"
                  url={item.telegram.startsWith('http') ? item.telegram : `https://t.me/${item.telegram}`}
                />
              ) : null}
            </View>
            {status ? <Banner text={status} /> : null}
            {brief.data.via === 'direct' ? (
              <Banner text="Read on the keyless tier because the Hatch proxy was unreachable." />
            ) : null}
            <Text style={styles.math}>
              Not a buy or sell signal. A reading of CoinGecko data, on your phone, before you sign anything else.
            </Text>
            <Attribution />
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  )
}

function LinkChip({ label, url }: { label: string; url: string }) {
  return (
    <Pressable onPress={() => void Linking.openURL(url)} style={styles.secondary}>
      <Text style={styles.secondaryText}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 6,
  },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.raised,
  },
  topTitle: { color: colors.text, fontWeight: '700', fontSize: 16 },
  content: { padding: 16, gap: 12, paddingBottom: 40 },
  identity: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  avatar: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.inset },
  name: { color: colors.text, fontSize: 22, fontWeight: '700' },
  symbol: { color: colors.muted, fontSize: 14 },
  mint: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.raised,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.line,
  },
  mintText: { color: colors.text, fontVariant: ['tabular-nums'] },
  mintCopy: { color: colors.saffron, fontWeight: '700' },
  scoreRow: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  verdict: { fontSize: 22, fontWeight: '800' },
  summary: { color: colors.muted, lineHeight: 20 },
  kind: { color: colors.faint, fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.6 },
  price: { color: colors.text, fontSize: 36, fontWeight: '700' },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  stat: {
    width: '31%',
    backgroundColor: colors.raised,
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.line,
  },
  statLabel: { color: colors.faint, fontSize: 12 },
  statValue: { color: colors.text, fontWeight: '700', marginTop: 4 },
  card: {
    backgroundColor: colors.raised,
    borderRadius: 18,
    padding: 14,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.line,
  },
  cardTitle: { color: colors.text, fontWeight: '800', fontSize: 16 },
  math: { color: colors.faint, fontSize: 12, lineHeight: 17 },
  factor: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
  delta: { width: 36, fontWeight: '800' },
  factorText: { color: colors.text, flex: 1, lineHeight: 20 },
  risk: { flexDirection: 'row', gap: 10 },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 6 },
  actions: { flexDirection: 'row', gap: 8 },
  primary: { flex: 1, backgroundColor: colors.saffron, borderRadius: 12, paddingVertical: 12, alignItems: 'center' },
  primaryText: { color: colors.saffronInk, fontWeight: '800' },
  secondary: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.line,
  },
  secondaryText: { color: colors.text, fontWeight: '700' },
  links: { flexDirection: 'row', gap: 8 },
})
