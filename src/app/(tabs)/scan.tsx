import Ionicons from '@expo/vector-icons/Ionicons'
import { CameraView, useCameraPermissions } from 'expo-camera'
import * as Clipboard from 'expo-clipboard'
import * as Haptics from 'expo-haptics'
import { type Href, router, useFocusEffect } from 'expo-router'
import { useCallback, useRef, useState } from 'react'
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'

import { extractMint } from '../../../shared/score.js'
import { colors } from '@/features/hatch/theme'
import { Attribution } from '@/features/hatch/ui'

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions()
  const [draft, setDraft] = useState('')
  const [hint, setHint] = useState<string | null>(null)
  const [clip, setClip] = useState<string | null>(null)
  const locked = useRef(false)

  useFocusEffect(
    useCallback(() => {
      locked.current = false
      void Clipboard.getStringAsync().then((text) => {
        const mint = extractMint(text)
        setClip(mint)
      })
    }, []),
  )

  function openMint(mint: string) {
    router.push(`/brief?mint=${encodeURIComponent(mint)}` as Href)
  }

  function submitDraft() {
    const mint = extractMint(draft)
    if (!mint) {
      setHint('That is not a Solana address. Paste the contract, or a solana: link.')
      return
    }
    setHint(null)
    openMint(mint)
  }

  return (
    <View style={styles.root}>
      <View style={styles.cameraWrap}>
        {permission?.granted ? (
          <CameraView
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            facing="back"
            onBarcodeScanned={({ data }) => {
              if (locked.current) return
              const mint = extractMint(data)
              if (!mint) return
              locked.current = true
              void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
              openMint(mint)
            }}
            style={StyleSheet.absoluteFill}
          />
        ) : (
          <View style={styles.permission}>
            <Ionicons color={colors.saffron} name="camera-outline" size={36} />
            <Text style={styles.permissionTitle}>Camera reads the QR</Text>
            <Text style={styles.permissionBody}>
              Point it at a token QR from a sticker, a meetup, or another phone.
            </Text>
            <Pressable onPress={() => void requestPermission()} style={styles.primary}>
              <Text style={styles.primaryText}>Allow camera</Text>
            </Pressable>
          </View>
        )}
        <SafeAreaView edges={['top']} pointerEvents="none" style={styles.overlay}>
          <Text style={styles.overlayTitle}>Scan before you buy</Text>
          <View style={styles.frame} />
        </SafeAreaView>
      </View>
      <View style={styles.sheet}>
        {clip ? (
          <Pressable onPress={() => openMint(clip)} style={styles.clip}>
            <Ionicons color={colors.saffronInk} name="clipboard-outline" size={16} />
            <Text style={styles.clipText}>Clipboard has a contract · inspect it</Text>
          </Pressable>
        ) : null}
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          onChangeText={setDraft}
          placeholder="Paste a contract address"
          placeholderTextColor={colors.faint}
          style={styles.input}
          value={draft}
        />
        {hint ? <Text style={styles.hint}>{hint}</Text> : null}
        <Pressable onPress={submitDraft} style={styles.primary}>
          <Text style={styles.primaryText}>Inspect</Text>
        </Pressable>
        <Attribution compact />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  cameraWrap: { flex: 1.15, backgroundColor: '#000', overflow: 'hidden' },
  overlay: { ...StyleSheet.absoluteFill, alignItems: 'center', paddingTop: 12 },
  overlayTitle: { color: '#fff', fontWeight: '700', fontSize: 16, textShadowColor: '#000', textShadowRadius: 8 },
  frame: { marginTop: 28, width: 220, height: 220, borderRadius: 24, borderWidth: 3, borderColor: colors.saffron },
  permission: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 10,
    backgroundColor: colors.bg,
  },
  permissionTitle: { color: colors.text, fontSize: 22, fontWeight: '700' },
  permissionBody: { color: colors.muted, textAlign: 'center', lineHeight: 20 },
  sheet: { padding: 16, gap: 10, backgroundColor: colors.bg },
  clip: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    backgroundColor: colors.saffron,
    borderRadius: 12,
    padding: 12,
  },
  clipText: { color: colors.saffronInk, fontWeight: '700', flex: 1 },
  input: {
    backgroundColor: colors.raised,
    color: colors.text,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  hint: { color: colors.coral, fontSize: 13 },
  primary: { backgroundColor: colors.saffron, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  primaryText: { color: colors.saffronInk, fontWeight: '800', fontSize: 16 },
})
