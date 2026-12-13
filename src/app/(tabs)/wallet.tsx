import Ionicons from '@expo/vector-icons/Ionicons'
import type { Address, Lamports } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { type Href, router } from 'expo-router'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { useGetBalance } from '@/features/wallet/data-access/use-get-balance'
import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useHasSeekerGenesisToken } from '@/features/wallet/data-access/use-has-seeker-genesis-token'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { formatError } from '@/features/wallet/util/format-error'
import { useReceipts } from '@/features/hatch/storage'
import { colors } from '@/features/hatch/theme'
import { Attribution } from '@/features/hatch/ui'

const ONE_SOL = 1_000_000_000n as Lamports
const LAMPORTS_PER_SOL = ONE_SOL

function formatLamports(lamports: Lamports) {
  const fractional = lamports % LAMPORTS_PER_SOL
  const whole = lamports / LAMPORTS_PER_SOL
  if (fractional === 0n) return `${whole.toLocaleString()} SOL`
  const fractionalDisplay = fractional.toString().padStart(9, '0').replace(/0+$/, '')
  return `${whole.toLocaleString()}.${fractionalDisplay} SOL`
}

export default function WalletScreen() {
  const wallet = useMobileWallet()
  const { client, cluster } = useAppCluster()
  const receipts = useReceipts()
  const queryClient = useQueryClient()
  const account = wallet.account
  const skr = useGetPrimarySkrDomain(account?.address ?? null)
  const genesis = useHasSeekerGenesisToken(account?.address ?? null)
  const balance = useGetBalance(account?.address ?? null)
  const canAirdrop = cluster.id === 'solana:devnet' || cluster.id === 'solana:testnet'

  async function connect() {
    try {
      await wallet.connect()
    } catch (error) {
      const text = formatError(error)
      if (text.toLowerCase().includes('cancel')) return
    }
  }

  async function airdrop() {
    if (!account) return
    try {
      const rpc = client.rpc as unknown as {
        requestAirdrop: (address: Address, lamports: Lamports) => { send: () => Promise<string> }
      }
      const signature = await rpc.requestAirdrop(account.address, ONE_SOL).send()
      await queryClient.invalidateQueries({ queryKey: ['get-balance'] })
      return `Requested 1 SOL. Signature ${ellipsify(signature, 6)}.`
    } catch (error) {
      const text = formatError(error)
      return text.includes('8100002') || text.length > 180
        ? 'Devnet faucet refused the airdrop. Signing a receipt still works with 0 SOL.'
        : text
    }
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.titleRow}>
          <Text style={styles.mark}>Wallet</Text>
          <Pressable onPress={() => router.push('/cluster' as Href)} style={styles.cluster}>
            <Text style={styles.clusterText}>{cluster.label}</Text>
          </Pressable>
        </View>
        <Text style={styles.kicker}>
          Connect with Mobile Wallet Adapter. A Seeker name and Genesis Token show up when a public mainnet lookup
          finds them. Otherwise this stays a plain wallet card.
        </Text>

        {account ? (
          <View style={styles.card}>
            <View style={styles.cardTop}>
              <View style={styles.markDot} />
              <Text style={styles.cardKicker}>{account.label ?? 'Connected wallet'}</Text>
              <Pressable accessibilityLabel="Disconnect wallet" onPress={() => void wallet.disconnect()}>
                <Ionicons color={colors.muted} name="power" size={18} />
              </Pressable>
            </View>
            <Text style={styles.address}>{ellipsify(account.address, 6)}</Text>
            <Text style={styles.skr}>
              {!account
                ? ''
                : skr.isLoading
                  ? 'Looking up a .skr name…'
                  : skr.isError
                    ? 'Could not look up a .skr name.'
                    : skr.data
                      ? skr.data
                      : 'No .skr name on this wallet.'}
            </Text>
            {genesis.data ? (
              <View style={styles.badge}>
                <Ionicons color={colors.saffronInk} name="shield-checkmark" size={14} />
                <Text style={styles.badgeText}>Seeker Genesis Token</Text>
              </View>
            ) : (
              <Text style={styles.quiet}>
                {genesis.isLoading
                  ? 'Checking for a Genesis Token…'
                  : genesis.isError
                    ? 'Could not check for a Genesis Token.'
                    : 'No Seeker Genesis Token on this wallet.'}
              </Text>
            )}
            <View style={styles.balanceRow}>
              <Text style={styles.balanceLabel}>Balance</Text>
              <Text style={styles.balance}>
                {balance.data?.value !== undefined
                  ? formatLamports(balance.data.value)
                  : balance.isError
                    ? 'Unavailable'
                    : '…'}
              </Text>
            </View>
            {canAirdrop ? (
              <AirdropButton label={`Airdrop 1 SOL on ${cluster.label}`} onPress={airdrop} />
            ) : null}
          </View>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Not connected</Text>
            <Text style={styles.kicker}>
              On a phone or Seeker, this opens your wallet. On an emulator, install the Fake Wallet first. Signing
              happens on a token brief.
            </Text>
            <Pressable onPress={() => void connect()} style={styles.primary}>
              <Text style={styles.primaryText}>Connect wallet</Text>
            </Pressable>
          </View>
        )}

        <Text style={styles.section}>Watch receipts</Text>
        {receipts.length === 0 ? (
          <Text style={styles.kicker}>None yet. Open a brief and sign. A message signature needs no SOL.</Text>
        ) : (
          receipts.map((receipt) => (
            <View key={receipt.id} style={styles.receipt}>
              <Text style={styles.symbol}>
                {receipt.symbol} · {receipt.kind === 'memo' ? 'Memo' : 'Signed message'}
              </Text>
              <Text style={styles.kicker}>{receipt.text}</Text>
              <Text style={styles.result}>{ellipsify(receipt.result, 10)}</Text>
            </View>
          ))
        )}
        <Attribution />
      </ScrollView>
    </SafeAreaView>
  )
}

function AirdropButton({ label, onPress }: { label: string; onPress: () => Promise<string | undefined> }) {
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<string | null>(null)
  return (
    <View style={styles.airdrop}>
      <Pressable
        disabled={busy}
        onPress={() => {
          setBusy(true)
          void onPress()
            .then((text) => setNote(text ?? null))
            .finally(() => setBusy(false))
        }}
        style={styles.secondary}
      >
        <Ionicons color={colors.saffron} name="water-outline" size={18} />
        <Text style={styles.secondaryText}>{busy ? 'Requesting…' : label}</Text>
      </Pressable>
      {note ? <Text style={styles.kicker}>{note}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 14 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  mark: { color: colors.text, fontSize: 34, fontWeight: '700' },
  cluster: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  clusterText: { color: colors.saffron, fontWeight: '800' },
  kicker: { color: colors.muted, lineHeight: 20 },
  card: {
    backgroundColor: colors.raised,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 16,
    gap: 10,
  },
  cardTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  markDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.saffron },
  cardKicker: { color: colors.muted, flex: 1, fontWeight: '700' },
  cardTitle: { color: colors.text, fontSize: 22, fontWeight: '800' },
  address: { color: colors.text, fontSize: 28, fontWeight: '700', fontVariant: ['tabular-nums'] },
  skr: { color: colors.saffron, fontSize: 18, fontWeight: '800' },
  quiet: { color: colors.muted, lineHeight: 20 },
  badge: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: colors.saffron,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  badgeText: { color: colors.saffronInk, fontWeight: '800' },
  balanceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 4 },
  balanceLabel: { color: colors.muted, fontWeight: '700' },
  balance: { color: colors.text, fontSize: 22, fontWeight: '800' },
  airdrop: { gap: 8 },
  primary: { backgroundColor: colors.saffron, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  primaryText: { color: colors.saffronInk, fontWeight: '800', fontSize: 16 },
  secondary: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 12,
    backgroundColor: colors.inset,
  },
  secondaryText: { color: colors.text, fontWeight: '700' },
  section: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 8 },
  receipt: {
    backgroundColor: colors.raised,
    borderRadius: 16,
    padding: 14,
    gap: 6,
    borderWidth: 1,
    borderColor: colors.line,
  },
  symbol: { color: colors.text, fontWeight: '800' },
  result: { color: colors.saffron, fontVariant: ['tabular-nums'] },
})
