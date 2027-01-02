import { useState } from 'react';
import { Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '@/api/client';
import { useAction } from '@/api/use';
import type { SignupResponse } from '@/api/types';
import { afterSignIn } from '@/state/after-sign-in';
import { useSession } from '@/state/session';
import { Button, Chips, Field, Problem, Screen } from '@/ui/components';
import { openSite } from '@/ui/device';
import { s } from '@/ui/theme';
import { WHO } from './account-type';

export default function SignUpScreen() {
  const { next } = useLocalSearchParams<{ next?: string }>();
  const { signIn } = useSession();
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [who, setWho] = useState<string | null>(null);

  const submit = useAction(
    async () => {
      const result = await api.post<SignupResponse>(
        '/api/v1/auth/signup',
        { name: name.trim(), phone, password, ...(who ? { accountType: who } : {}) },
        true,
      );
      if (result.session) await signIn(result.session);
      return result;
    },
    ({ session, otp, requiresClaim }) => {
      if (session) return afterSignIn(session.account, next);
      router.push({
        pathname: '/(auth)/verify',
        params: {
          phone,
          purpose: requiresClaim ? 'claim' : 'signup',
          challengeId: otp?.challengeId ?? '',
          devCode: otp?.devCode ?? '',
          next: next ?? '',
        },
      });
    },
  );

  return (
    <Screen>
      <Text style={s.h1}>Create an account</Text>
      <Field label="Your name" value={name} onChangeText={setName} autoComplete="name" autoCapitalize="words" maxLength={100} />
      <Field label="Phone number" value={phone} onChangeText={setPhone} placeholder="98765 43210" keyboardType="phone-pad" autoComplete="tel" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" hint="At least 8 characters." />
      <Chips label="Who plays?" options={WHO} value={who} onChange={setWho} />
      <Problem>{submit.error}</Problem>
      <Button
        label="Create account"
        onPress={() => submit.run()}
        loading={submit.busy}
        disabled={name.trim().length < 2 || !phone || password.length < 8 || !who}
      />
      <Text style={s.muted}>
        By creating an account you accept the{' '}
        <Text accessibilityRole="link" style={s.link} onPress={() => void openSite('/terms')}>
          terms
        </Text>{' '}
        and have read the{' '}
        <Text accessibilityRole="link" style={s.link} onPress={() => void openSite('/privacy')}>
          privacy notice
        </Text>
        .
      </Text>
    </Screen>
  );
}
