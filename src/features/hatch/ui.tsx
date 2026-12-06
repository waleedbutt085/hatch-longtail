import { Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native'
import Svg, { Circle, Polyline } from 'react-native-svg'

import { formatChange, formatCompact, formatPrice } from '@/features/hatch/format'
import type { Fiat } from '@/features/hatch/storage'
import { colors, verdictColor } from '@/features/hatch/theme'
import type { ScoredToken } from '@/features/hatch/types'

export function Attribution({ compact = false }: { compact?: boolean }) {
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => void Linking.openURL('https://www.coingecko.com/en/api')}
      style={styles.attr}
    >
      <Text style={[styles.attrText, compact && styles.attrCompact]}>Data provided by CoinGecko</Text>
    </Pressable>
  )
}

export function Banner({ text, tone = 'info' }: { text: string; tone?: 'info' | 'bad' }) {
  return (
    <View style={[styles.banner, tone === 'bad' && styles.bannerBad]}>
      <Text style={styles.bannerText}>{text}</Text>
    </View>
  )
}

export function ScoreRing({ score, verdict }: { score: number; verdict: string }) {
  const size = 116
  const stroke = 9
  const radius = (size - stroke) / 2
  const circ = 2 * Math.PI * radius
  const offset = circ * (1 - Math.max(0, Math.min(100, score)) / 100)
  const color = verdictColor(verdict)
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg height={size} width={size} style={StyleSheet.absoluteFill}>
        <Circle cx={size / 2} cy={size / 2} fill="none" r={radius} stroke={colors.line} strokeWidth={stroke} />
        <Circle
          cx={size / 2}
          cy={size / 2}
          fill="none"
          origin={`${size / 2}, ${size / 2}`}
          r={radius}
          rotation={-90}
          stroke={color}
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={offset}
          strokeLinecap="round"
          strokeWidth={stroke}
        />
      </Svg>
      <Text style={styles.scoreValue}>{score}</Text>
    </View>
  )
}

export function Sparkline({ values, up }: { values: number[]; up: boolean }) {
  if (values.length < 2) return null
  const width = 320
  const height = 84
  const min = Math.min(...values)
  const max = Math.max(...values)
  const span = max - min || 1
  const step = width / (values.length - 1)
  const points = values
    .map((value, index) => {
      const x = index * step
      const y = height - 8 - ((value - min) / span) * (height - 16)
      return `${x},${y}`
    })
    .join(' ')
  return (
    <Svg height={height} width="100%" viewBox={`0 0 ${width} ${height}`}>
      <Polyline
        fill="none"
        points={points}
        stroke={up ? colors.mint : colors.coral}
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={3}
      />
    </Svg>
  )
}

export function TokenCard({
  fiat,
  item,
  onPress,
  usdPkr,
}: {
  fiat: Fiat
  item: ScoredToken
  onPress: () => void
  usdPkr: number | null
}) {
  const color = verdictColor(item.verdict)
  const change = item.change24h
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
    >
      <View style={styles.cardTop}>
        {item.image ? (
          <Image source={{ uri: item.image }} style={styles.avatar} />
        ) : (
          <View style={styles.avatarFallback} />
        )}
        <View style={styles.cardTitle}>
          <Text numberOfLines={1} style={styles.symbol}>
            {item.symbol}
          </Text>
          <Text numberOfLines={1} style={styles.name}>
            {item.name}
          </Text>
        </View>
        <View style={styles.priceCol}>
          <Text style={styles.price}>{formatPrice(item.priceUsd, fiat, usdPkr)}</Text>
          <Text style={[styles.change, { color: (change || 0) >= 0 ? colors.mint : colors.coral }]}>
            {formatChange(change)}
          </Text>
        </View>
      </View>
      <View style={styles.cardBottom}>
        <Text style={styles.meta}>Vol {formatCompact(item.volume24h)}</Text>
        <Text style={styles.meta}>
          {item.reserveUsd != null ? `Pool ${formatCompact(item.reserveUsd)}` : `MCap ${formatCompact(item.marketCap)}`}
        </Text>
        <View style={[styles.pill, { borderColor: color }]}>
          <Text style={[styles.pillText, { color }]}>
            {item.score} · {item.verdictLabel}
          </Text>
        </View>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  attr: { paddingVertical: 14, alignItems: 'center' },
  attrText: { color: colors.saffron, fontSize: 13, fontWeight: '600', textDecorationLine: 'underline' },
  attrCompact: { fontSize: 12 },
  banner: { backgroundColor: '#1C2430', borderRadius: 14, padding: 12, borderWidth: 1, borderColor: '#314056' },
  bannerBad: { backgroundColor: '#2A1712', borderColor: '#5C2E24' },
  bannerText: { color: colors.text, fontSize: 13, lineHeight: 18 },
  scoreValue: { color: colors.text, fontSize: 34, fontWeight: '700' },
  card: {
    backgroundColor: colors.raised,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 10,
  },
  pressed: { opacity: 0.86 },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.inset },
  avatarFallback: { width: 42, height: 42, borderRadius: 21, backgroundColor: colors.inset },
  cardTitle: { flex: 1, gap: 2 },
  symbol: { color: colors.text, fontSize: 17, fontWeight: '700' },
  name: { color: colors.muted, fontSize: 13 },
  priceCol: { alignItems: 'flex-end', gap: 2 },
  price: { color: colors.text, fontSize: 15, fontWeight: '700' },
  change: { fontSize: 13, fontWeight: '700' },
  cardBottom: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 },
  meta: { color: colors.faint, fontSize: 12, flexShrink: 1 },
  pill: { marginLeft: 'auto', borderWidth: 1, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  pillText: { fontSize: 11, fontWeight: '700' },
})
