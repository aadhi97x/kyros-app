import { Tabs } from 'expo-router';
import { Text } from 'react-native';
import { colors } from '@/ui/theme';

function TabIcon({ glyph, focused }: { glyph: string; focused: boolean }) {
  return (
    <Text style={{ fontSize: 20, opacity: focused ? 1 : 0.45 }} accessibilityElementsHidden>
      {glyph}
    </Text>
  );
}

export default function MemberLayout() {
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        tabBarStyle: { backgroundColor: colors.surface, borderTopColor: colors.border },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textMuted,
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen
        name="discover"
        options={{
          title: 'Discover',
          tabBarIcon: ({ focused }) => <TabIcon glyph="⚽" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="memberships"
        options={{
          title: 'Memberships',
          tabBarIcon: ({ focused }) => <TabIcon glyph="🎫" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="chat"
        options={{
          title: 'Chat',
          tabBarIcon: ({ focused }) => <TabIcon glyph="💬" focused={focused} />,
        }}
      />
      <Tabs.Screen
        name="family"
        options={{
          title: 'Family',
          tabBarIcon: ({ focused }) => <TabIcon glyph="👤" focused={focused} />,
        }}
      />

      {/* Opened from the tabs above, so they get no button of their own. */}
      <Tabs.Screen name="club/[clubId]" options={{ title: 'Club', href: null }} />
      <Tabs.Screen name="enroll" options={{ title: 'Enrol', href: null }} />
      <Tabs.Screen name="demo/[clubId]" options={{ title: 'Book a demo', href: null }} />
      <Tabs.Screen name="consent/[playerId]" options={{ title: 'Consent', href: null }} />
      <Tabs.Screen name="thread/[threadId]" options={{ title: 'Chat', href: null }} />
    </Tabs>
  );
}
