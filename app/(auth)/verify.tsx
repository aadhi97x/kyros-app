import { useState } from 'react';
import { Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { api } from '@/api/client';
import { useAction } from '@/api/use';
import type { AuthSession, OtpChallenge } from '@/api/types';
import { afterSignIn } from '@/state/after-sign-in';
import { useSession } from '@/state/session';
import { Button, Field, Notice, Problem, Screen } from '@/ui/components';
import { s } from '@/ui/theme';

const fillIn = (code?: string) => (process.env.EXPO_PUBLIC_DEV_TOOLS === 'true' ? (code ?? '') : '');

export default function VerifyScreen() {
  const { signIn } = useSession();
  const params = useLocalSearchParams<{
    phone: string;
    purpose?: string;
    /** Ties the code to this sign-up, not to someone else's with our number. */
    challengeId?: string;
    devCode?: string;
    next?: string;
  }>();
  // Each new code comes with its own id, and only that pair works.
  const [challengeId, setChallengeId] = useState(params.challengeId);
  const [code, setCode] = useState(fillIn(params.devCode));

  const verify = useAction(
    async () => {
      const session = await api.post<AuthSession>(
        '/api/v1/auth/verify',
        { phone: params.phone, code, purpose: params.purpose ?? 'signup', challengeId },
        true,
      );
      await signIn(session);
      return session;
    },
    ({ account }) => afterSignIn(account, params.next),
  );
  const resend = useAction(
    () => api.post<OtpChallenge>('/api/v1/auth/resend', { challengeId }, true),
    (sent) => {
      setChallengeId(sent.challengeId);
      setCode(fillIn(sent.devCode));
    },
  );

  return (
    <Screen>
      <Text style={s.h1}>Enter the code</Text>
      <Text style={s.body}>We sent six digits to {params.phone}.</Text>
      <Field
        label="Code"
        value={code}
        onChangeText={setCode}
        keyboardType="number-pad"
        maxLength={6}
        autoComplete="sms-otp"
        style={{ fontSize: 26, letterSpacing: 6, textAlign: 'center' }}
      />
      {resend.result && <Notice tone="plain">A new code is on its way. The earlier one no longer works.</Notice>}
      <Problem>{verify.error ?? resend.error}</Problem>
      <Button label="Continue" onPress={() => verify.run()} loading={verify.busy} disabled={code.length !== 6} />
      <Button label="Send a new code" variant="secondary" onPress={() => resend.run()} loading={resend.busy} disabled={verify.busy} />
    </Screen>
  );
}
