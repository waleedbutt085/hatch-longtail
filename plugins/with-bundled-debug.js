const { withAndroidManifest, withAppBuildGradle, withGradleProperties } = require('expo/config-plugins')

/** Embed the JS bundle in the debug APK so judges can install it without Metro. */
function withBundledDebug(config) {
  config = withGradleProperties(config, (mod) => {
    const set = (key, value) => {
      const row = mod.modResults.find((item) => item.type === 'property' && item.key === key)
      if (row) row.value = value
      else mod.modResults.push({ type: 'property', key, value })
    }
    set('org.gradle.jvmargs', '-Xmx2048m -XX:MaxMetaspaceSize=512m -Dfile.encoding=UTF-8')
    set('org.gradle.parallel', 'false')
    set('org.gradle.workers.max', '2')
    set('reactNativeArchitectures', 'arm64-v8a,x86_64')
    set('expo.useLegacyPackaging', 'true')
    return mod
  })

  config = withAppBuildGradle(config, (gradle) => {
    if (gradle.modResults.language !== 'groovy') return gradle
    let source = gradle.modResults.contents
    const bundled = 'debuggableVariants = []'
    if (/\/\/\s*debuggableVariants\s*=/.test(source)) {
      source = source.replace(/\/\/\s*debuggableVariants\s*=\s*\[[^\]]*\]/, bundled)
    } else if (/debuggableVariants\s*=/.test(source)) {
      source = source.replace(/debuggableVariants\s*=\s*\[[^\]]*\]/, bundled)
    } else {
      source = source.replace(/react\s*\{/, `react {\n        ${bundled}`)
    }
    gradle.modResults.contents = source
    return gradle
  })

  config = withAndroidManifest(config, (mod) => {
    const application = mod.modResults.manifest.application?.[0]
    if (application) {
      application.$['android:usesCleartextTraffic'] = 'true'
    }
    return mod
  })

  return config
}

module.exports = withBundledDebug
