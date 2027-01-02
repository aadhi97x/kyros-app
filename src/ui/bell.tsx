import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useGet } from '@/api/use';
import type { AccountSummary, ChatThread } from '@/api/types';
import { Icon } from './components';
import { colors, spacing } from './theme';

export const useMe = () => useGet<AccountSummary>('/api/v1/accounts/me', { keep: true, every: 60_000 });
export const useUnreadMessages = () =>
  (useGet<ChatThread[]>('/api/v1/chat/threads', { keep: true, every: 60_000 }).data ?? []).reduce(
    (sum, thread) => sum + (thread.muted ? 0 : thread.unreadCount),
    0,
  );

export function Bell() {
  const unread = useMe().data?.unreadNotifications ?? 0;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={unread ? `News, ${unread} unread` : 'News'}
      onPress={() => router.push('/news')}
      hitSlop={10}
      style={{ marginRight: spacing.lg }}
    >
      <Icon name={unread ? 'notifications' : 'notifications-outline'} size={25} color={colors.text} />
      {unread > 0 && (
        <View
          style={{
            position: 'absolute',
            top: -4,
            right: -6,
            minWidth: 18,
            height: 18,
            paddingHorizontal: 4,
            borderRadius: 9,
            backgroundColor: colors.accent,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Text style={{ color: colors.onAccent, fontSize: 11, fontWeight: '700' }}>{unread > 99 ? '99+' : unread}</Text>
        </View>
      )}
    </Pressable>
  );
}
