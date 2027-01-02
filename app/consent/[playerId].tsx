import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { api, ApiError } from '@/api/client';
import { useAction, useGet } from '@/api/use';
import type { CatalogCard, ConsentScreenData, IdCheck, PlayerDetail, VerificationStart } from '@/api/types';
import { Button, Card, Chips, confirm, Empty, Field, Load, Notice, Problem, Screen, Tag, Toggle } from '@/ui/components';
import { colors, s, spacing } from '@/ui/theme';
import { date, day } from '@/ui/words';

/**
 * A parent's permission for a child.
 *
 * Each purpose is listed and can be turned down on its own; only what the club
 * cannot work without is fixed. Who the parent is gets checked before anything
 * is recorded: at the club with an ID, or through DigiLocker once that is on.
 */
export default function ConsentScreen() {
  const { playerId, clubId } = useLocalSearchParams<{ playerId: string; clubId?: string }>();
  const path = `/api/v1/players/${playerId}/consent`;
  // While a code is waiting, the coach's entry of it shows here by itself.
  const consent = useGet<ConsentScreenData>(path, { every: 8_000 });
  const agreed = consent.data?.status.satisfied;
  const queryClient = useQueryClient();
  useEffect(() => {
    // The club's half happens on another phone, and opens what was waiting for it.
    if (agreed) void queryClient.invalidateQueries({ predicate: ({ queryKey }) => queryKey[0] !== path });
  }, [agreed, path, queryClient]);
  const player = useGet<PlayerDetail>(`/api/v1/players/${playerId}`);

  return (
    <Screen title="Your permission">
      {player.data && <Text style={s.h1}>{player.data.fullName}</Text>}
      <Load of={consent}>
        {(data) =>
          data.status.satisfied ? (
            <Given path={path} data={data} onward={Boolean(clubId)} />
          ) : data.waitingCheck ? (
            <ShowCode check={data.waitingCheck} path={path} data={data} clubId={clubId} />
          ) : (
            <Ask path={path} data={data} clubId={clubId} />
          )
        }
      </Load>
    </Screen>
  );
}

function ShowCode(props: { check: IdCheck; path: string; data: ConsentScreenData; clubId?: string }) {
  const [again, setAgain] = useState(false);
  if (again) return <Ask {...props} />;
  const { check } = props;
  return (
    <>
      <Card title="Show this at the club">
        <Text style={s.body}>
          Show your ID to the coach or the owner at {check.clubName} and read out this code. They type it in, and you are done.
        </Text>
        <Text
          selectable
          accessibilityLabel={check.code.split('').join(' ')}
          style={{ color: colors.text, fontSize: 44, fontWeight: '800', letterSpacing: 8, textAlign: 'center', paddingVertical: spacing.lg }}
        >
          {check.code}
        </Text>
        <Text style={s.muted}>Works until {day(check.expiresAt)}. Aadhaar, PAN, driving licence, passport or voter ID. Nobody keeps a copy.</Text>
      </Card>
      <Button label="Change what I agree to" variant="secondary" onPress={() => setAgain(true)} />
    </>
  );
}

function Purposes({
  data,
  chosen,
  onChange,
}: {
  data: ConsentScreenData;
  chosen: Record<string, boolean>;
  onChange: (scope: string, on: boolean) => void;
}) {
  return data.purposes.map((purpose) => (
    <Card key={purpose.scope}>
      <View style={s.rowBetween}>
        <Text style={[s.h3, s.grow]}>{purpose.label}</Text>
        {purpose.required ? (
          <Tag label="Needed to join" />
        ) : (
          <Toggle
            label={purpose.label}
            value={chosen[purpose.scope] ?? false}
            onChange={(on) => onChange(purpose.scope, on)}
          />
        )}
      </View>
      <Text style={s.body}>{purpose.explanation}</Text>
      <Text style={s.muted}>Kept: {purpose.retention}</Text>
    </Card>
  ));
}

function Ask({ path, data, clubId }: { path: string; data: ConsentScreenData; clubId?: string }) {
  const [chosen, setChosen] = useState<Record<string, boolean>>({});
  const scopes = data.purposes.filter((purpose) => purpose.required || chosen[purpose.scope]).map((purpose) => purpose.scope);
  return (
    <>
      <Text style={s.body}>
        Choose what the club may do with your child’s information. Anything with a switch is up to you, and you can change it later.
      </Text>
      <Purposes data={data} chosen={chosen} onChange={(scope, on) => setChosen((before) => ({ ...before, [scope]: on }))} />
      {data.verificationMethod === 'MANUAL_OFFLINE' ? (
        <AtTheClub path={path} scopes={scopes} clubId={clubId} />
      ) : (
        <Online path={path} scopes={scopes} />
      )}
    </>
  );
}

function AtTheClub({ path, scopes, clubId }: { path: string; scopes: string[]; clubId?: string }) {
  const [text, setText] = useState('');
  const [chosen, setChosen] = useState<string | null>(clubId ?? null);
  const found = useGet<CatalogCard[]>(clubId ? null : '/api/v1/catalog', { query: { q: text.trim() } });
  const clubs = [...new Map((found.data ?? []).map((card) => [card.clubId, { value: card.clubId, label: card.clubName }])).values()];
  const ask = useAction(() => api.post<IdCheck>(`${path}/id-check`, { clubId: chosen, scopes }));
  return (
    <Card title="Show who you are">
      <Text style={s.body}>The law asks for proof that a parent agreed. You get a code to read out at the club when you show your ID.</Text>
      {!clubId && (
        <>
          <Field label="Which club?" value={text} onChangeText={setText} placeholder="Club name" autoCorrect={false} />
          {found.data && clubs.length === 0 ? <Empty>No club found.</Empty> : <Chips options={clubs.slice(0, 8)} value={chosen} onChange={setChosen} />}
        </>
      )}
      <Problem>{ask.error}</Problem>
      <Button label="I agree, give me the code" onPress={() => ask.run()} loading={ask.busy} disabled={!chosen} />
    </Card>
  );
}

/** DigiLocker, or the stand-in used while developing. */
function Online({ path, scopes }: { path: string; scopes: string[] }) {
  const [requestId, setRequestId] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // DigiLocker ends at kyros://consent-callback with what the server found out.
  useEffect(() => {
    const handle = (url: string) => {
      const { path: where, queryParams } = Linking.parse(url);
      if (!where?.includes('consent-callback')) return;
      if (queryParams?.status === 'verified' && typeof queryParams.requestId === 'string') {
        setProblem(null);
        setRequestId(queryParams.requestId);
      } else {
        setProblem(typeof queryParams?.reason === 'string' ? queryParams.reason : 'That did not work. Please try again.');
      }
    };
    const subscription = Linking.addEventListener('url', (event) => handle(event.url));
    void Linking.getInitialURL().then((url) => url && handle(url));
    return () => subscription.remove();
  }, []);

  const verify = useAction(async () => {
    setProblem(null);
    const start = await api.post<VerificationStart>(`${path}/verify`, {});
    if (start.isRedirectFlow && start.redirectUrl) {
      await WebBrowser.openAuthSessionAsync(start.redirectUrl, 'kyros://consent-callback');
      return;
    }
    await api.put(`${path}/verify`, { requestId: start.requestId, payload: start.method === 'MOCK' ? { confirm: true } : {} });
    setRequestId(start.requestId);
  });
  const grant = useAction(
    () => {
      if (!requestId) throw new ApiError('CONSENT_REQUIRED', 'Show who you are first.');
      return api.post(path, { scopes, verificationRequestId: requestId });
    },
    () => router.canGoBack() && router.back(),
  );
  return (
    <Card title="Show who you are">
      <Text style={s.body}>The law asks for proof that a parent agreed. We keep a note that it was checked, never your documents.</Text>
      {requestId ? (
        <Notice tone="good">Checked.</Notice>
      ) : (
        <Button label="Check my ID" variant="secondary" onPress={() => verify.run()} loading={verify.busy} />
      )}
      <Problem>{problem ?? verify.error ?? grant.error}</Problem>
      <Button label="I agree" onPress={() => grant.run()} loading={grant.busy} disabled={!requestId} />
    </Card>
  );
}

function Given({ path, data, onward }: { path: string; data: ConsentScreenData; onward: boolean }) {
  const withdraw = useAction((scopes?: string[]) => api.delete<{ message: string }>(path, scopes ? { scopes } : {}));
  const given = data.purposes.filter((purpose) => data.status.activeScopes.includes(purpose.scope));
  const refused = data.purposes.filter((purpose) => !data.status.activeScopes.includes(purpose.scope));
  return (
    <>
      <Notice tone="good">{`You gave your permission${data.status.grantedAt ? ` on ${date(data.status.grantedAt)}` : ''}.`}</Notice>
      {onward && router.canGoBack() && <Button label="Continue" onPress={() => router.back()} />}
      <Problem>{withdraw.error}</Problem>
      {withdraw.result && <Notice tone="plain">{withdraw.result.message}</Notice>}
      {given.map((purpose) => (
        <Card key={purpose.scope}>
          <Text style={s.h3}>{purpose.label}</Text>
          <Text style={s.muted}>{purpose.explanation}</Text>
          {!purpose.required && (
            <Button
              small
              variant="secondary"
              label="Stop allowing this"
              loading={withdraw.busy && withdraw.input?.[0] === purpose.scope}
              disabled={withdraw.busy}
              onPress={() =>
                confirm('Stop allowing this?', `${purpose.label}. To allow it again you need to show your ID again.`, 'Stop', () =>
                  withdraw.run([purpose.scope]),
                )
              }
            />
          )}
        </Card>
      ))}
      {refused.length > 0 && (
        <Card title="Not allowed">
          {refused.map((purpose) => (
            <Text key={purpose.scope} style={s.body}>
              {purpose.label}
            </Text>
          ))}
        </Card>
      )}
      <Button
        label="Take back all permission"
        variant="danger"
        disabled={withdraw.busy}
        onPress={() =>
          confirm(
            'Take back all permission?',
            'The clubs can no longer train your child, so their memberships end.',
            'Take it back',
            () => withdraw.run(undefined),
          )
        }
      />
    </>
  );
}
