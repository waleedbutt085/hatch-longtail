#!/usr/bin/env bash
# Builds a debug APK with the JS bundle embedded, so it runs without Metro.
set -euo pipefail
cd "$(dirname "$0")/.."

export JAVA_HOME="${JAVA_HOME:-/usr/lib/jvm/java-21-openjdk-amd64}"
export ANDROID_HOME="${ANDROID_HOME:-${ANDROID_SDK_ROOT:-$HOME/Android/Sdk}}"
export ANDROID_SDK_ROOT="$ANDROID_HOME"
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/platform-tools:$ANDROID_HOME/cmdline-tools/latest/bin:$PATH"

if [[ ! -x "$ANDROID_HOME/platform-tools/adb" ]]; then
  echo "Android SDK not found at $ANDROID_HOME. Install platform-tools and build-tools 35, then retry."
  exit 1
fi

npx expo prebuild -p android --no-install
cd android
# arm64 for phones and Seekers, x86_64 for the emulator.
# Release is the APK judges install: the debug variant is the Expo dev client and waits for Metro.
# It is signed with the debug keystore (see app/build.gradle) so it installs with adb and no private key.
./gradlew assembleRelease --no-daemon -PreactNativeArchitectures=arm64-v8a,x86_64
mkdir -p ../artifacts
cp -f app/build/outputs/apk/release/app-release.apk ../artifacts/hatch.apk
echo "Wrote artifacts/hatch.apk"
