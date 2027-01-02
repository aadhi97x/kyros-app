import { useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '@/api/client';
import { useAction } from '@/api/use';
import type { AuthSession, LoginNeedsVerification } from '@/api/types';
import { afterSignIn } from '@/state/after-sign-in';
import { useSession } from '@/state/session';
import { Button, Field, Fold, Problem, Screen } from '@/ui/components';
import { Logo } from '@/ui/logo';
import { s, spacing } from '@/ui/theme';

export default function SignInScreen() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { signIn } = useSession();
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  const submit = useAction(
    async () => {
      const result = await api.post<AuthSession | LoginNeedsVerification>('/api/v1/auth/login', { phone, password }, true);
      if (!('requiresVerification' in result)) await signIn(result);
      return result;
    },
    (result) => {
      if ('requiresVerification' in result) {
        router.push({
          pathname: '/(auth)/verify',
          params: { phone, purpose: 'signup', challengeId: result.challengeId, devCode: result.devCode ?? '', next: next ?? '' },
        });
      } else {
        afterSignIn(result.account, next);
      }
    },
  );

  return (
    <Screen>
      <View style={{ gap: spacing.md, paddingVertical: spacing.lg }}>
        <Logo />
        <Text style={s.h1}>Sign in</Text>
      </View>
      <Field label="Phone number" value={phone} onChangeText={setPhone} placeholder="98765 43210" keyboardType="phone-pad" autoComplete="tel" />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        autoComplete="current-password"
        onSubmitEditing={() => phone && password && submit.run()}
      />
      <Problem>{submit.error}</Problem>
      <Button label="Sign in" onPress={() => submit.run()} loading={submit.busy} disabled={!phone || !password} />
      <Button
        label="Create an account"
        variant="secondary"
        onPress={() => router.push({ pathname: '/(auth)/sign-up', params: next ? { next } : {} })}
      />
      <Fold label="Forgot your password?">
        <Text style={s.body}>
          Ask your club. They know you, and can have a link sent to your phone that lets you choose a new one.
        </Text>
      </Fold>
    </Screen>
  );
}
