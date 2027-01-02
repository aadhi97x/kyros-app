import { Platform } from 'react-native';
import { Tabs } from 'expo-router';
import { Icon, type IconName } from './components';
import { colors } from './theme';

export interface TabItem {
  name: string;
  title: string;
  icon: IconName;
  badge?: number;
}

export function TabBar({ tabs, headerRight }: { tabs: TabItem[]; headerRight?: () => React.ReactNode }) {
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerShadowVisible: false,
        headerTintColor: colors.text,
        headerTitleStyle: { fontWeight: '800', fontSize: 22 },
        headerTitleAlign: 'left',
        headerRight,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          // The browser's default is too low for a label under the icon.
          ...(Platform.OS === 'web' ? { height: 68, paddingTop: 4, paddingBottom: 4 } : {}),
        },
        tabBarActiveTintColor: colors.accentText,
        tabBarInactiveTintColor: colors.textMuted,
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      {tabs.map(({ name, title, icon, badge }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarBadge: badge || undefined,
            tabBarIcon: ({ color, focused }) => (
              <Icon name={focused ? icon : (`${icon}-outline` as IconName)} color={color} size={23} />
            ),
          }}
        />
      ))}
    </Tabs>
  );
}
