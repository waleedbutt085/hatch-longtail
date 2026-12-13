function createMMKV() {
  const values = new Map()
  return {
    getString(key) {
      return values.get(key)
    },
    set(key, value) {
      values.set(key, String(value))
    },
    remove(key) {
      values.delete(key)
    },
  }
}

class MMKV {}

export { MMKV, createMMKV }
