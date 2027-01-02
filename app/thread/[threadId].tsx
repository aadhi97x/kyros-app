import { useState } from 'react';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import * as Crypto from 'expo-crypto';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useHeaderHeight } from '@react-navigation/elements';
import { api } from '@/api/client';
import { useAction, useGet } from '@/api/use';
import type { ChatMessage, ChatThread } from '@/api/types';
import { useSession } from '@/state/session';
import { Button, confirm, Field, LinkText, Load, Problem } from '@/ui/components';
import { colors, radius, s, spacing } from '@/ui/theme';
import { dayKey, time, when } from '@/ui/words';

export default function ThreadScreen() {
  const { threadId, title } = useLocalSearchParams<{ threadId: string; title?: string }>();
  const { account } = useSession();
  const path = `/api/v1/chat/threads/${threadId}`;
  const messages = useGet<ChatMessage[]>(`${path}/messages`, { keep: true, every: 5_000 });
  const thread = useGet<ChatThread[]>('/api/v1/chat/threads', { keep: true }).data?.find(({ id }) => id === threadId);
  const [draft, setDraft] = useState('');
  // The same id until it has arrived, so that trying again cannot post twice.
  const [draftId, setDraftId] = useState(() => Crypto.randomUUID());
  const insets = useSafeAreaInsets();
  const headerHeight = useHeaderHeight();

  const send = useAction(
    () => api.post(`${path}/messages`, { body: draft.trim(), clientMutationId: draftId }),
    () => {
      setDraft('');
      setDraftId(Crypto.randomUUID());
    },
  );
  const mute = useAction((muted: boolean) => api.patch(path, { muted }));
  const remove = useAction((id: string) => api.delete(`/api/v1/chat/messages/${id}`));
  const staff = thread ? thread.myRole !== 'member' : false;

  return (
    <KeyboardAvoidingView
      style={[s.screen, { paddingBottom: insets.bottom }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={headerHeight}
    >
      <Stack.Screen
        options={{
          title: thread?.title ?? title ?? '',
          headerRight: thread
            ? () => (
                <View style={{ paddingHorizontal: Platform.OS === 'web' ? spacing.lg : 0 }}>
                  <LinkText onPress={() => mute.run(!thread.muted)}>{thread.muted ? 'Unmute' : 'Mute'}</LinkText>
                </View>
              )
            : undefined,
        }}
      />
      <Load of={messages}>
        {(list) => {
          // Newest first, which an upside-down list needs.
          const shown = [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          return (
            <FlatList
              data={shown}
              inverted={shown.length > 0}
              keyExtractor={({ id }) => id}
              keyboardShouldPersistTaps="handled"
              style={s.grow}
              contentContainerStyle={{ padding: spacing.lg, gap: spacing.sm, width: '100%', maxWidth: 680, alignSelf: 'center' }}
              ListEmptyComponent={<Text style={s.muted}>No messages yet. Say hello.</Text>}
              renderItem={({ item, index }) => {
                const mine = item.senderAccount.id === account?.id;
                const before = shown[index + 1];
                const newDay = !before || dayKey(before.createdAt) !== dayKey(item.createdAt);
                return (
                  <View style={{ gap: spacing.sm }}>
                    {newDay && <Text style={[s.muted, { textAlign: 'center', paddingTop: spacing.sm }]}>{when(item.createdAt)}</Text>}
                    <Pressable
                      accessibilityHint={mine || staff ? 'Hold to remove' : undefined}
                      onLongPress={
                        mine || staff
                          ? () => confirm('Remove this message?', 'Nobody will see it any more.', 'Remove', () => remove.run(item.id))
                          : undefined
                      }
                      style={{
                        alignSelf: mine ? 'flex-end' : 'flex-start',
                        backgroundColor: mine ? colors.accent : colors.surface,
                        borderWidth: mine ? 0 : 1,
                        borderColor: colors.border,
                        borderRadius: radius.md,
                        paddingHorizontal: spacing.md,
                        paddingVertical: spacing.sm,
                        maxWidth: '84%',
                      }}
                    >
                      {!mine && <Text style={{ color: colors.accentText, fontSize: 13, fontWeight: '600' }}>{item.senderAccount.name}</Text>}
                      <Text style={[s.body, mine && { color: colors.onAccent }]}>{item.body}</Text>
                      <Text style={{ color: mine ? colors.onAccent : colors.textMuted, opacity: 0.8, fontSize: 12, alignSelf: 'flex-end' }}>
                        {time(item.createdAt)}
                      </Text>
                    </Pressable>
                  </View>
                );
              }}
            />
          );
        }}
      </Load>
      <View style={{ padding: spacing.md, gap: spacing.sm, width: '100%', maxWidth: 680, alignSelf: 'center' }}>
        <Problem>{send.error ?? remove.error ?? mute.error}</Problem>
        <View style={[s.row, { alignItems: 'flex-end' }]}>
          <View style={s.grow}>
            <Field label="Message" value={draft} onChangeText={setDraft} maxLength={4000} multiline style={{ minHeight: 48, maxHeight: 140 }} />
          </View>
          <Button label="Send" onPress={() => send.run()} loading={send.busy} disabled={!draft.trim()} />
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}
