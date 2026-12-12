import Ionicons from '@expo/vector-icons/Ionicons'
import { router } from 'expo-router'
import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { probeProxy } from '@/features/hatch/api'
import { getProxyUrl, setFiat, setProxyUrl, useFiat } from '@/features/hatch/storage'
import { colors } from '@/features/hatch/theme'
import { Attribution, Banner } from '@/features/hatch/ui'

export default function SettingsScreen() {
  const fiat = useFiat()
  const [url, setUrl] = useState(getProxyUrl())
  const [status, setStatus] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function test() {
    setProxyUrl(url)
    setBusy(true)
    setStatus(null)
    try {
      const meta = await probeProxy()
      setStatus(
        meta.onchain
          ? `Proxy is up on the ${meta.tier} tier. Onchain pool briefs are unlocked.`
          : `Proxy is up on the ${meta.tier} tier. ${meta.keyRejected ? 'The key was rejected, so Hatch is on the keyless reading.' : 'Add a Demo or Analyst key on the server for pool security.'}`,
      )
    } catch (error) {
      setStatus(error instanceof Error ? error.message : 'Could not reach the proxy.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <SafeAreaView edges={['top']} style={styles.safe}>
      <View style={styles.top}>
        <Pressable accessibilityLabel="Back" onPress={() => router.back()} style={styles.back}>
          <Ionicons color={colors.text} name="arrow-back" size={20} />
        </Pressable>
        <Text style={styles.title}>Settings</Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>The CoinGecko key lives only on the Hatch proxy. This app never bundles one.</Text>
        <Text style={styles.label}>Proxy URL</Text>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setUrl}
          placeholder="https://hatch-brief.vercel.app"
          placeholderTextColor={colors.faint}
          style={styles.input}
          value={url}
        />
        <Text style={styles.hint}>
          The release app uses https://hatch-brief.vercel.app. A local proxy is still http://10.0.2.2:8787 from an emulator.
        </Text>
        <Pressable
          onPress={() => {
            setProxyUrl(url)
            setStatus('Saved.')
          }}
          style={styles.secondary}
        >
          <Text style={styles.secondaryText}>Save URL</Text>
        </Pressable>
        <Pressable disabled={busy} onPress={() => void test()} style={styles.primary}>
          <Text style={styles.primaryText}>{busy ? 'Checking…' : 'Test proxy'}</Text>
        </Pressable>
        {status ? <Banner text={status} /> : null}
        <Text style={styles.label}>Fiat</Text>
        <View style={styles.row}>
          {(['usd', 'pkr'] as const).map((option) => (
            <Pressable
              key={option}
              onPress={() => setFiat(option)}
              style={[styles.chip, fiat === option && styles.chipOn]}
            >
              <Text style={[styles.chipText, fiat === option && styles.chipTextOn]}>{option.toUpperCase()}</Text>
            </Pressable>
          ))}
        </View>
        <Text style={styles.hint}>
          PKR uses CoinGecko’s tether rate. USD is the default so the brief stays readable for anyone.
        </Text>
        <Text style={styles.kicker}>
          If the proxy is down, Hatch still reads the keyless CoinGecko endpoints from the phone. That tier has no
          onchain security fields.
        </Text>
        <Attribution />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  back: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.raised,
  },
  title: { color: colors.text, fontWeight: '800', fontSize: 18 },
  content: { padding: 16, gap: 12 },
  kicker: { color: colors.muted, lineHeight: 20 },
  label: { color: colors.text, fontWeight: '800', marginTop: 8 },
  input: {
    backgroundColor: colors.raised,
    color: colors.text,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  hint: { color: colors.faint, fontSize: 12, lineHeight: 17 },
  primary: { backgroundColor: colors.saffron, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  primaryText: { color: colors.saffronInk, fontWeight: '800' },
  secondary: { borderRadius: 14, paddingVertical: 14, alignItems: 'center', borderWidth: 1, borderColor: colors.line },
  secondaryText: { color: colors.text, fontWeight: '700' },
  row: { flexDirection: 'row', gap: 8 },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.raised,
  },
  chipOn: { backgroundColor: colors.saffron, borderColor: colors.saffron },
  chipText: { color: colors.muted, fontWeight: '800' },
  chipTextOn: { color: colors.saffronInk },
})
