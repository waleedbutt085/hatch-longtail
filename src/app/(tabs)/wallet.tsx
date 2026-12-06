import Ionicons from '@expo/vector-icons/Ionicons'
import type { Address, Lamports } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { useAppCluster } from '@/features/cluster/data-access/cluster-provider'
import { ClusterUiSelect } from '@/features/cluster/ui/cluster-ui-select'
import { ellipsify } from '@/features/wallet/util/ellipsify'
import { formatError } from '@/features/wallet/util/format-error'
import { WalletFeatureAccount } from '@/features/wallet/wallet-feature-account'
import { WalletFeatureBalance } from '@/features/wallet/wallet-feature-balance'
import { WalletUiConnectButton } from '@/features/wallet/ui/wallet-ui-connect-button'
import { useReceipts } from '@/features/hatch/storage'
import { colors } from '@/features/hatch/theme'
import { Attribution } from '@/features/hatch/ui'

const ONE_SOL = 1_000_000_000n as Lamports

export default function WalletScreen() {
  const wallet = useMobileWallet()
  const { client, cluster } = useAppCluster()
  const receipts = useReceipts()
  const queryClient = useQueryClient()
  const [note, setNote] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const canAirdrop = cluster.id === 'solana:devnet' || cluster.id === 'solana:testnet'

  async function airdrop() {
    if (!wallet.account) return
    setBusy(true)
    setNote(null)
    try {
      const account = wallet.account
      const rpc = client.rpc as unknown as {
        requestAirdrop: (address: Address, lamports: Lamports) => { send: () => Promise<string> }
      }
      const signature = await rpc.requestAirdrop(account.address, ONE_SOL).send()
      await queryClient.invalidateQueries({ queryKey: ['get-balance'] })
      setNote(`Requested 1 SOL. Signature ${ellipsify(signature, 6)}.`)
    } catch (error) {
      const text = formatError(error)
      setNote(
        text.includes('8100002') || text.length > 180
          ? 'Devnet faucet refused the airdrop. The public faucet is often rate-limited. Signing a receipt still works with 0 SOL.'
          : text,
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.mark}>Wallet</Text>
        <Text style={styles.kicker}>
          Mobile Wallet Adapter on {cluster.label}. A Seeker shows its .skr name and Genesis Token badge here. An
          emulator uses the Fake Wallet.
        </Text>
        <ClusterUiSelect />
        {wallet.account ? (
          <>
            <WalletFeatureAccount account={wallet.account} disconnect={wallet.disconnect} />
            <WalletFeatureBalance account={wallet.account} />
            {canAirdrop ? (
              <Pressable disabled={busy} onPress={() => void airdrop()} style={styles.secondary}>
                <Ionicons color={colors.saffron} name="water-outline" size={18} />
                <Text style={styles.secondaryText}>{busy ? 'Requesting…' : `Airdrop 1 SOL on ${cluster.label}`}</Text>
              </Pressable>
            ) : null}
          </>
        ) : (
          <View style={styles.connect}>
            <WalletUiConnectButton connect={wallet.connect} size="lg">
              Connect wallet
            </WalletUiConnectButton>
            <Text style={styles.kicker}>
              Judges: install the Fake Wallet, then connect. Signing happens on a token brief.
            </Text>
          </View>
        )}
        {note ? <Text style={styles.note}>{note}</Text> : null}
        <Text style={styles.section}>Watch receipts</Text>
        {receipts.length === 0 ? (
          <Text style={styles.kicker}>
            None yet. Open a brief and sign. The message signature needs no SOL. The memo needs a fee.
          </Text>
        ) : (
          receipts.map((receipt) => (
            <View key={receipt.id} style={styles.card}>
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

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 16, gap: 14 },
  mark: { color: colors.text, fontSize: 34, fontWeight: '700' },
  kicker: { color: colors.muted, lineHeight: 20 },
  connect: { gap: 12 },
  secondary: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 14,
    backgroundColor: colors.raised,
  },
  secondaryText: { color: colors.text, fontWeight: '700' },
  note: { color: colors.text, lineHeight: 20 },
  section: { color: colors.text, fontSize: 18, fontWeight: '800', marginTop: 8 },
  card: {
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
