import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { api } from '@/api/client';
import { useAction, useGet } from '@/api/use';
import type { AppNotification } from '@/api/types';
import { useSession } from '@/state/session';
import { Empty, Load, Screen } from '@/ui/components';
import { colors, s, spacing } from '@/ui/theme';
import { recent } from '@/ui/words';

/** Where a piece of news leads. Null when it has said everything already. */
export function leadsTo({ type, data }: Pick<AppNotification, 'type' | 'data'>, staff: boolean): Href | null {
  const { clubId, batchId, playerId, membershipId, instalmentId, bookingId, demoBookingId, assessmentId, threadId, sessionId } = data;
  if (threadId) return { pathname: '/thread/[threadId]', params: { threadId } };
  if (type === 'CONSENT_REQUIRED') {
    if (playerId) return { pathname: '/consent/[playerId]', params: { playerId } };
    return clubId ? { pathname: '/id-check/[clubId]', params: { clubId } } : null;
  }
  if (type.startsWith('DEMO') && clubId) {
    return playerId ? { pathname: '/join/[clubId]', params: { clubId, playerId } } : null;
  }
  if (assessmentId && playerId) return { pathname: '/player/[playerId]', params: { playerId } };
  if ((type === 'WAITLIST_PROMOTED' || type === 'ENROLLMENT_APPROVED') && clubId && playerId) {
    return { pathname: '/join/[clubId]', params: { clubId, playerId, ...(batchId ? { batchId } : {}) } };
  }
  if (instalmentId && (type === 'INSTALMENT_DUE' || type === 'PAYMENT_REMINDER')) {
    return { pathname: '/pay', params: { instalmentId } };
  }
  // News for staff about a family's membership is handled on the web site.
  if (membershipId && !clubId) return { pathname: '/membership/[membershipId]', params: { membershipId } };
  if (bookingId) return '/turf';
  if (sessionId) return staff ? { pathname: '/session/[sessionId]', params: { sessionId } } : '/home';
  if (demoBookingId) return null;
  return null;
}

export default function NewsScreen() {
  const { isStaff } = useSession();
  const news = useGet<AppNotification[]>('/api/v1/notifications', { keep: true });
  const seen = useAction(() => api.patch('/api/v1/notifications', {}));
  // Opening the list is reading it. What was new stays marked until it is left.
  const [fresh, setFresh] = useState<ReadonlySet<string> | null>(null);
  if (news.data && !fresh) setFresh(new Set(news.data.filter(({ readAt }) => !readAt).map(({ id }) => id)));
  const unread = fresh !== null && fresh.size > 0;
  const { run } = seen;
  useEffect(() => {
    if (unread) run();
  }, [unread, run]);

  return (
    <Screen title="News">
      <Load of={news}>
        {(list) => (
          <>
            {list.length === 0 && <Empty>Nothing yet.</Empty>}
            {list.map((item) => {
              const href = leadsTo(item, isStaff);
              return (
                <Pressable
                  key={item.id}
                  accessibilityRole={href ? 'button' : undefined}
                  disabled={!href}
                  onPress={() => href && router.push(href)}
                  style={({ pressed }) => [
                    s.card,
                    { gap: 2, paddingVertical: spacing.md, opacity: pressed ? 0.7 : 1 },
                    fresh?.has(item.id) && { borderLeftWidth: 4, borderLeftColor: colors.accent },
                  ]}
                >
                  <View style={s.rowBetween}>
                    <Text style={[s.h3, s.grow]}>{item.title}</Text>
                    <Text style={s.muted}>{recent(item.createdAt)}</Text>
                  </View>
                  <Text style={s.body}>{item.body}</Text>
                </Pressable>
              );
            })}
          </>
        )}
      </Load>
    </Screen>
  );
}
