import { Platform } from 'react-native'
import { createMMKV, type MMKV } from 'react-native-mmkv'

function memoryKv(): MMKV {
  const values = new Map<string, string>()
  return {
    getString(key: string) {
      return values.get(key)
    },
    set(key: string, value: string | number | boolean) {
      values.set(key, String(value))
    },
    remove(key: string) {
      values.delete(key)
    },
  } as MMKV
}

/** Native MMKV on Android. A memory map on web, including the server render, where MMKV refuses localStorage. */
export function openKv(id: string): MMKV {
  if (Platform.OS === 'web' || process.env.EXPO_OS === 'web') return memoryKv()
  try {
    const native = createMMKV({ id })
    native.getString('__hatch_probe__')
    return native
  } catch {
    return memoryKv()
  }
}
