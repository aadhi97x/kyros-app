import { useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '@/api/client';
import { getTokens } from '@/api/tokens';
import { useAction } from '@/api/use';
import type { AccountSummary } from '@/api/types';
import { pendingCount } from '@/offline/attendance-queue';
import { useSession } from '@/state/session';
import { useMe } from '@/ui/bell';
import { Button, Card, confirm, Field, Fold, Load, Notice, Problem, Row, Screen, Toggle } from '@/ui/components';
import { openSite } from '@/ui/device';
import { s } from '@/ui/theme';

const SWITCHES: Array<[keyof AccountSummary['notificationPrefs'], string]> = [
  ['sessions', 'Training times and changes'],
  ['payments', 'Fees and receipts'],
  ['attendance', 'Attendance'],
  ['reports', 'Reports from the coach'],
];

export default function AccountScreen() {
  const me = useMe();
  return (
    <Screen title="Your account">
      <Load of={me}>{(account) => <Account account={account} />}</Load>
    </Screen>
  );
}

function Account({ account }: { account: AccountSummary }) {
  const { signOut } = useSession();
  const [name, setName] = useState(account.name);
  const [email, setEmail] = useState(account.email ?? '');
  const save = useAction(() => api.patch('/api/v1/accounts/me', { name: name.trim(), email: email.trim() }));
  const prefs = useAction((notificationPrefs: Partial<AccountSummary['notificationPrefs']>) =>
    api.patch<AccountSummary>('/api/v1/accounts/me', { notificationPrefs }),
  );
  const leave = async () => {
    await signOut();
    router.replace('/(auth)/sign-in');
  };

  return (
    <>
      <Card>
        <Field label="Name" value={name} onChangeText={setName} autoComplete="name" maxLength={100} />
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" maxLength={200} />
        <View>
          <Text style={s.label}>Phone</Text>
          <Text style={s.body}>{account.phone}</Text>
        </View>
        <Problem>{save.error}</Problem>
        {save.result !== undefined && <Notice tone="good">Saved.</Notice>}
        <Button label="Save" onPress={() => save.run()} loading={save.busy} disabled={name.trim().length < 2} />
      </Card>

      <Card title="Tell me about">
        {SWITCHES.map(([key, label]) => (
          <View key={key} style={s.rowBetween}>
            <Text style={[s.body, s.grow]}>{label}</Text>
            <Toggle
              label={label}
              value={prefs.input?.[key] ?? prefs.result?.notificationPrefs[key] ?? account.notificationPrefs[key]}
              onChange={(on) => prefs.run({ [key]: on })}
            />
          </View>
        ))}
        <Problem>{prefs.error}</Problem>
      </Card>

      <Fold label="Change password">
        <ChangePassword />
      </Fold>

      <Card>
        <Row title="Help" onPress={() => void openSite('/help')} />
        <Row title="Privacy" onPress={() => void openSite('/privacy')} />
        <Row title="Terms" onPress={() => void openSite('/terms')} />
      </Card>

      <Button
        label="Sign out"
        variant="secondary"
        onPress={async () => {
          const waiting = await pendingCount();
          if (waiting === 0) return leave();
          confirm(
            'Attendance is still waiting',
            'Some marks have not reached the club yet. Sign out only after you have had a signal.',
            'Sign out anyway',
            () => void leave(),
          );
        }}
      />
      <Fold label="Delete my account" danger>
        <DeleteAccount done={leave} />
      </Fold>
    </>
  );
}

function ChangePassword() {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [changed, setChanged] = useState(false);
  const change = useAction(
    async () => api.post('/api/v1/auth/password', { currentPassword: current, newPassword: next, refreshToken: (await getTokens())?.refreshToken }),
    () => {
      setCurrent('');
      setNext('');
      setChanged(true);
    },
  );
  return (
    <Card>
      <Field label="Password now" value={current} onChangeText={setCurrent} secureTextEntry autoComplete="current-password" />
      <Field label="New password" value={next} onChangeText={setNext} secureTextEntry autoComplete="new-password" hint="At least 8 characters. Other phones are signed out." />
      <Problem>{change.error}</Problem>
      {changed && <Notice tone="good">Your password is changed.</Notice>}
      <Button label="Change password" onPress={() => change.run()} loading={change.busy} disabled={!current || next.length < 8} />
    </Card>
  );
}

function DeleteAccount({ done }: { done: () => Promise<void> }) {
  const [password, setPassword] = useState('');
  const remove = useAction(
    () => api.delete('/api/v1/accounts/me', { password }),
    () => void done(),
  );
  return (
    <Card>
      <Text style={s.body}>
        Your memberships end now, and your data is erased after a week. Receipts are kept for as long as tax law asks.
      </Text>
      <Field label="Your password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="current-password" />
      <Problem>{remove.error}</Problem>
      <Button
        label="Delete my account"
        variant="danger"
        loading={remove.busy}
        disabled={!password}
        onPress={() => confirm('Delete your account?', 'This cannot be undone.', 'Delete', () => remove.run())}
      />
    </Card>
  );
}
