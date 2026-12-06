import '../global.css'

import { Stack } from 'expo-router/stack'

import { AppProviders } from '@/features/core/data-access/app-providers'
import { useTheme } from '@/features/shell/data-access/use-theme'
import { colors } from '@/features/hatch/theme'

export default function RootLayout() {
  return (
    <AppProviders>
      <RootStack />
    </AppProviders>
  )
}

function RootStack() {
  const { backgroundColor, foregroundColor, tintColor } = useTheme()

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: colors.bg },
        headerShown: false,
      }}
    >
      <Stack.Screen name="(tabs)" />
      <Stack.Screen name="brief" />
      <Stack.Screen name="settings" />
      <Stack.Screen
        name="cluster"
        options={{
          headerShown: true,
          title: 'Cluster',
          headerStyle: { backgroundColor },
          headerTintColor: tintColor,
          headerTitleStyle: { color: foregroundColor },
          headerShadowVisible: false,
        }}
      />
    </Stack>
  )
}
