import { useState } from 'react';
import { Text } from 'react-native';
import { router, useLocalSearchParams, type Href } from 'expo-router';
import { api } from '@/api/client';
import { useAction } from '@/api/use';
import { safeNext } from '@/state/after-sign-in';
import { Button, Chips, Problem, Screen } from '@/ui/components';
import { s } from '@/ui/theme';

export const WHO = [
  { value: 'GUARDIAN', label: 'My child' },
  { value: 'ADULT_PLAYER', label: 'I do' },
];

/** For accounts made before this was asked at sign-up. */
export default function AccountTypeScreen() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const [who, setWho] = useState<string | null>(null);
  const save = useAction(
    () => api.patch('/api/v1/accounts/me', { type: who }),
    () => router.replace((safeNext(next) ?? '/') as Href),
  );
  return (
    <Screen>
      <Text style={s.h1}>Who plays?</Text>
      <Chips options={WHO} value={who} onChange={setWho} />
      <Problem>{save.error}</Problem>
      <Button label="Continue" onPress={() => save.run()} loading={save.busy} disabled={!who} />
    </Screen>
  );
}
