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

const EXAMPLE_MINT = 'So11111111111111111111111111111111111111112'

export default function ScanScreen() {
  const [permission, requestPermission] = useCameraPermissions()
  const [cameraOn, setCameraOn] = useState(false)
  const [draft, setDraft] = useState('')
  const [hint, setHint] = useState<string | null>(null)
  const [clip, setClip] = useState<string | null>(null)
  const locked = useRef(false)

  useFocusEffect(
    useCallback(() => {
      locked.current = false
      void Clipboard.getStringAsync()
        .then((text) => setClip(extractMint(text)))
        .catch(() => setClip(null))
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

  async function openCamera() {
    if (!permission?.granted) {
      const next = await requestPermission()
      if (!next.granted) {
        setHint('Camera stays off until you allow it. Paste a contract instead.')
        return
      }
    }
    setHint(null)
    setCameraOn(true)
  }

  const showCamera = cameraOn && permission?.granted

  return (
    <SafeAreaView edges={['top']} style={styles.root}>
      <Text style={styles.mark}>Scan</Text>
      <Text style={styles.kicker}>A contract from a sticker, a chat, or another phone. Paste it, or open the camera.</Text>

      {showCamera ? (
        <View style={styles.cameraLive}>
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
          <View pointerEvents="none" style={styles.corners}>
            <View style={[styles.corner, styles.cornerTl]} />
            <View style={[styles.corner, styles.cornerTr]} />
            <View style={[styles.corner, styles.cornerBl]} />
            <View style={[styles.corner, styles.cornerBr]} />
          </View>
          <Pressable onPress={() => setCameraOn(false)} style={styles.closeCamera}>
            <Text style={styles.closeCameraText}>Close camera</Text>
          </Pressable>
        </View>
      ) : (
        <View style={styles.finder}>
          <View style={styles.finderMark}>
            <Ionicons color={colors.saffron} name="scan-outline" size={42} />
            <View style={[styles.corner, styles.cornerTl]} />
            <View style={[styles.corner, styles.cornerTr]} />
            <View style={[styles.corner, styles.cornerBl]} />
            <View style={[styles.corner, styles.cornerBr]} />
          </View>
          <Text style={styles.finderTitle}>No live preview until you ask</Text>
          <Text style={styles.finderBody}>
            The camera stays off so this screen is never an empty black box. Paste a mint, try the example, or open the
            camera for a QR.
          </Text>
          <Pressable onPress={() => void openCamera()} style={styles.secondary}>
            <Ionicons color={colors.saffron} name="camera-outline" size={18} />
            <Text style={styles.secondaryText}>
              {permission?.granted ? 'Open camera' : 'Allow camera, then scan'}
            </Text>
          </Pressable>
        </View>
      )}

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
        onSubmitEditing={submitDraft}
        placeholder="Paste a contract address"
        placeholderTextColor={colors.faint}
        style={styles.input}
        value={draft}
      />
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      <Pressable onPress={submitDraft} style={styles.primary}>
        <Text style={styles.primaryText}>Inspect</Text>
      </Pressable>
      <Pressable onPress={() => openMint(EXAMPLE_MINT)} style={styles.example}>
        <Text style={styles.exampleLabel}>Example</Text>
        <Text style={styles.exampleName}>Wrapped SOL</Text>
        <Text style={styles.exampleMint}>So111…1112</Text>
      </Pressable>
      <Attribution compact />
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingHorizontal: 16, paddingBottom: 12, gap: 10 },
  mark: { color: colors.text, fontSize: 34, fontWeight: '700' },
  kicker: { color: colors.muted, lineHeight: 20 },
  finder: {
    backgroundColor: colors.raised,
    borderRadius: 22,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 18,
    gap: 10,
    alignItems: 'center',
  },
  finderMark: {
    width: 148,
    height: 148,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  corner: { position: 'absolute', width: 28, height: 28, borderColor: colors.saffron },
  cornerTl: { top: 0, left: 0, borderTopWidth: 3, borderLeftWidth: 3, borderTopLeftRadius: 10 },
  cornerTr: { top: 0, right: 0, borderTopWidth: 3, borderRightWidth: 3, borderTopRightRadius: 10 },
  cornerBl: { bottom: 0, left: 0, borderBottomWidth: 3, borderLeftWidth: 3, borderBottomLeftRadius: 10 },
  cornerBr: { bottom: 0, right: 0, borderBottomWidth: 3, borderRightWidth: 3, borderBottomRightRadius: 10 },
  finderTitle: { color: colors.text, fontSize: 18, fontWeight: '800', textAlign: 'center' },
  finderBody: { color: colors.muted, textAlign: 'center', lineHeight: 20 },
  cameraLive: {
    height: 280,
    borderRadius: 22,
    overflow: 'hidden',
    backgroundColor: colors.inset,
    borderWidth: 1,
    borderColor: colors.line,
  },
  corners: { ...StyleSheet.absoluteFill, margin: 28 },
  closeCamera: {
    position: 'absolute',
    bottom: 12,
    alignSelf: 'center',
    backgroundColor: colors.saffron,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  closeCameraText: { color: colors.saffronInk, fontWeight: '800' },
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
  secondary: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 12,
    paddingHorizontal: 14,
    backgroundColor: colors.inset,
  },
  secondaryText: { color: colors.text, fontWeight: '700' },
  example: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.raised,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
    padding: 12,
  },
  exampleLabel: { color: colors.saffron, fontWeight: '800', fontSize: 12, letterSpacing: 0.6 },
  exampleName: { color: colors.text, fontWeight: '700', flex: 1 },
  exampleMint: { color: colors.muted, fontVariant: ['tabular-nums'] },
})
