const { getDefaultConfig } = require('expo/metro-config')
const { withUniwindConfig } = require('uniwind/metro') // make sure this import exists
const path = require('path')

/** @type {import('expo/metro-config').MetroConfig} */
const config = getDefaultConfig(__dirname)

// Apply uniwind modifications before exporting
const uniwindConfig = withUniwindConfig(config, {
  // relative path to your global.css file
  cssEntryFile: './src/global.css',
  // optional: path to typings
  dtsFile: './src/uniwind-types.d.ts',
})

// Cache transforms per project; the machine-wide Metro cache can serve stale transforms from other projects.
uniwindConfig.cacheStores = ({ FileStore }) => [
  new FileStore({ root: path.join(__dirname, 'node_modules', '.cache', 'metro') }),
]

const quickBase64Stub = path.join(__dirname, 'stubs', 'native-quick-base64.js')
const mmkvWebStub = path.join(__dirname, 'stubs', 'mmkv-web.js')
const previousResolve = uniwindConfig.resolver.resolveRequest
uniwindConfig.resolver.resolveRequest = (context, moduleName, platform) => {
  const name = String(moduleName)
  if (platform === 'web' && name.includes('NativeQuickBase64')) {
    return { type: 'sourceFile', filePath: quickBase64Stub }
  }
  if (platform === 'web' && (name === 'react-native-mmkv' || name.startsWith('react-native-mmkv/'))) {
    return { type: 'sourceFile', filePath: mmkvWebStub }
  }
  if (typeof previousResolve === 'function') return previousResolve(context, moduleName, platform)
  return context.resolveRequest(context, moduleName, platform)
}

module.exports = uniwindConfig
