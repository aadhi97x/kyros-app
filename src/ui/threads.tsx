import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '@/api/client';
import { useAction, useGet } from '@/api/use';
import type { ChatThread } from '@/api/types';
import { useSession } from '@/state/session';
import { Avatar, Button, Card, Empty, Load, Problem, Row, Screen, Tag } from './components';
import { s, spacing } from './theme';
import { recent } from './words';

export const openThread = (threadId: string, title: string) =>
  router.push({ pathname: '/thread/[threadId]', params: { threadId, title } });

/** Every conversation, and a way to write to a club privately. */
export function Threads({ clubs = [] }: { clubs?: Array<{ id: string; name: string }> }) {
  const threads = useGet<ChatThread[]>('/api/v1/chat/threads', { keep: true, every: 15_000 });
  const { account } = useSession();
  const write = useAction(
    (club: { id: string; name: string }) => api.post<{ threadId: string }>('/api/v1/chat/threads', { clubId: club.id }),
    ({ threadId }, club) => openThread(threadId, club.name),
  );
  return (
    <Screen>
      <Load of={threads}>
        {(list) => {
          const without = clubs.filter((club) => !list.some((thread) => thread.type === 'DIRECT' && thread.club.id === club.id));
          return (
            <>
              {list.length === 0 && <Empty>No messages yet.</Empty>}
              {list.length > 0 && (
                <Card>
                  {list.map((thread) => (
                    <Row
                      key={thread.id}
                      left={<Avatar name={thread.title} url={thread.club.logoUrl} />}
                      title={thread.title}
                      detail={
                        thread.lastMessage
                          ? `${thread.lastMessage.senderAccount.id === account?.id ? 'You' : thread.lastMessage.senderAccount.name}: ${thread.lastMessage.body.slice(0, 60)}`
                          : thread.club.name
                      }
                      right={
                        <View style={{ alignItems: 'flex-end', gap: spacing.xs }}>
                          {thread.lastMessage && <Text style={s.muted}>{recent(thread.lastMessage.createdAt)}</Text>}
                          {thread.unreadCount > 0 && <Tag label={String(thread.unreadCount)} tone={thread.muted ? 'plain' : 'good'} />}
                        </View>
                      }
                      onPress={() => openThread(thread.id, thread.title)}
                    />
                  ))}
                </Card>
              )}
              <Problem>{write.error}</Problem>
              {without.map((club) => (
                <Button
                  key={club.id}
                  variant="secondary"
                  label={`Write to ${club.name}`}
                  onPress={() => write.run(club)}
                  loading={write.input === club}
                />
              ))}
            </>
          );
        }}
      </Load>
    </Screen>
  );
}
