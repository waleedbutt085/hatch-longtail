import Ionicons from '@expo/vector-icons/Ionicons'
import { Tabs } from 'expo-router/js-tabs'

import { useWatchMonitor } from '@/features/hatch/alerts'
import { colors } from '@/features/hatch/theme'

export default function TabLayout() {
  useWatchMonitor()

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        sceneStyle: { backgroundColor: colors.bg },
        tabBarActiveTintColor: colors.saffron,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.line },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Radar',
          tabBarIcon: ({ color, size }) => <Ionicons color={color as string} name="flame-outline" size={size} />,
        }}
      />
      <Tabs.Screen
        name="scan"
        options={{
          title: 'Scan',
          tabBarIcon: ({ color, size }) => <Ionicons color={color as string} name="scan-outline" size={size} />,
        }}
      />
      <Tabs.Screen
        name="watches"
        options={{
          title: 'Watches',
          tabBarIcon: ({ color, size }) => (
            <Ionicons color={color as string} name="notifications-outline" size={size} />
          ),
        }}
      />
      <Tabs.Screen
        name="wallet"
        options={{
          title: 'Wallet',
          tabBarIcon: ({ color, size }) => <Ionicons color={color as string} name="wallet-outline" size={size} />,
        }}
      />
    </Tabs>
  )
}
