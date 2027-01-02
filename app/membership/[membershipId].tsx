import { useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '@/api/client';
import { useAction, useGet } from '@/api/use';
import type { Membership, MembershipsResponse, PackageChoice } from '@/api/types';
import { Button, Card, Chip, Chips, confirm, DateField, Empty, Field, Fold, LinkText, Load, Notice, Problem, realDate, Row, Screen, Tag } from '@/ui/components';
import { openThread } from '@/ui/threads';
import { s, spacing } from '@/ui/theme';
import { addDays, BILLING, choices, date, dayKey, inr, MEMBERSHIP, PAUSE_REASONS, plural, say } from '@/ui/words';
import { statusTone } from '../(member)/family';

export default function MembershipScreen() {
  const { membershipId } = useLocalSearchParams<{ membershipId: string }>();
  const all = useGet<MembershipsResponse>('/api/v1/memberships', { keep: true });
  return (
    <Screen>
      <Load of={all}>
        {({ players }) => {
          for (const player of players) {
            const membership = player.memberships.find(({ id }) => id === membershipId);
            if (membership) return <Details membership={membership} playerName={player.fullName} playerId={player.id} />;
          }
          return <Empty>This membership is no longer on your account.</Empty>;
        }}
      </Load>
    </Screen>
  );
}

function Details({ membership, playerName, playerId }: { membership: Membership; playerName: string; playerId: string }) {
  const path = `/api/v1/memberships/${membership.id}`;
  const active = membership.status === 'ACTIVE';
  const paused = membership.status === 'PAUSED';
  const over = membership.status === 'CANCELLED' || membership.status === 'EXPIRED';
  const message = useAction(
    () => api.post<{ threadId: string }>('/api/v1/chat/threads', { clubId: membership.club.id }),
    ({ threadId }) => openThread(threadId, membership.club.name),
  );
  const drop = useAction((instalmentId: string) => api.delete(`${path}/charges`, { instalmentId }));
  const topUp = useAction(
    () => api.post<{ instalmentId: string }>(`${path}/charges`),
    ({ instalmentId }) => router.push({ pathname: '/pay', params: { instalmentId } }),
  );
  const resume = useAction(() => api.delete(`${path}/pause`));
  const pauses = membership.pauseHistory.filter((pause) => !pause.resumedAt && pause.endDate > new Date().toISOString());

  return (
    <>
      <View>
        <Text style={s.h1}>{membership.club.name}</Text>
        <Text style={s.body}>
          {playerName}, {membership.batch.name}
        </Text>
      </View>
      <Tag label={say(MEMBERSHIP, membership.status)} tone={statusTone(membership.status)} />

      <Card>
        <Text style={s.h3}>{membership.package.tierName}</Text>
        <Text style={s.body}>
          {inr(membership.package.pricePaise)} {say(BILLING, membership.package.billingType)}
        </Text>
        {membership.creditsRemaining !== null && (
          <Text style={s.body}>{plural(membership.creditsRemaining, 'session')} left</Text>
        )}
        {membership.startDate && <Text style={s.muted}>Since {date(membership.startDate)}</Text>}
        {membership.currentPeriodEnd && active && !membership.endsOn && (
          <Text style={s.muted}>Paid until {date(membership.currentPeriodEnd)}</Text>
        )}
        {membership.endsOn && !over && <Notice>{`Ends on ${date(membership.endsOn)}.`}</Notice>}
        {membership.status === 'PENDING_APPROVAL' && <Notice>The club is looking at this. You will hear from them.</Notice>}
        {membership.creditsRemaining !== null && active && (
          <>
            <Problem>{topUp.error}</Problem>
            <Button label="Buy more sessions" variant="secondary" onPress={() => topUp.run()} loading={topUp.busy} />
          </>
        )}
      </Card>

      {membership.instalments.length > 0 && (
        <Card title="Fees">
          <Problem>{drop.error}</Problem>
          {[...membership.instalments].reverse().map((fee) => (
            <View key={fee.id}>
              <Row
                title={fee.label}
                detail={
                  fee.paidAt
                    ? `Paid on ${date(fee.paidAt)}`
                    : fee.beingChecked
                      ? 'The club is checking your payment'
                      : `Due ${date(fee.dueDate)}${fee.creditPaise ? `, ${inr(fee.creditPaise)} from your wallet` : ''}`
                }
                right={
                  <View style={{ alignItems: 'flex-end', gap: spacing.xs }}>
                    <Text style={s.h3}>{inr(fee.amountPaise)}</Text>
                    {fee.overdue && !fee.beingChecked && <Tag label="Late" tone="bad" />}
                  </View>
                }
                onPress={fee.paidAt || over ? undefined : () => router.push({ pathname: '/pay', params: { instalmentId: fee.id } })}
              />
              {!fee.paidAt && !fee.beingChecked && !over && (fee.kind === 'UPGRADE' || fee.kind === 'CREDITS') && (
                <LinkText onPress={() => drop.run(fee.id)}>I have changed my mind</LinkText>
              )}
            </View>
          ))}
        </Card>
      )}

      <Problem>{message.error}</Problem>
      {!over && <Button label="Write to the club" variant="secondary" onPress={() => message.run()} loading={message.busy} />}
      <Button
        label="Attendance and reports"
        variant="secondary"
        onPress={() => router.push({ pathname: '/player/[playerId]', params: { playerId } })}
      />

      {pauses.map((pause) => (
        <Card key={pause.id} title="Pause">
          <Text style={s.body}>
            {date(pause.startDate)} to {date(pause.endDate)}
          </Text>
          {paused && (
            <>
              <Problem>{resume.error}</Problem>
              <Button
                label="Come back now"
                variant="secondary"
                loading={resume.busy}
                onPress={() =>
                  confirm('Come back now?', 'Days you have not used are taken back from your credit or end date.', 'Come back', () => resume.run())
                }
              />
            </>
          )}
        </Card>
      ))}

      {active && !membership.endsOn && (
        <>
          <Fold label="Change package">
            <ChangePackage path={path} />
          </Fold>
          {membership.policies.pauseAllowed && pauses.length === 0 && (
            <Fold label="Pause for a while">
              <Pause path={path} policies={membership.policies} />
            </Fold>
          )}
        </>
      )}
      {(active || paused) && !membership.endsOn && (
        <Fold label="Leave the club" danger>
          <Leave path={path} />
        </Fold>
      )}
    </>
  );
}

function ChangePackage({ path }: { path: string }) {
  const choicesHere = useGet<PackageChoice[]>(`${path}/package`);
  const change = useAction(
    (packageId: string) => api.post<{ applied: boolean; instalmentId: string | null; summary: string }>(`${path}/package`, { packageId }),
    ({ instalmentId }) => {
      if (instalmentId) router.push({ pathname: '/pay', params: { instalmentId } });
    },
  );
  return (
    <>
      {change.result && !change.result.instalmentId && <Notice tone="good">{change.result.summary}</Notice>}
      <Problem>{change.error}</Problem>
      <Load of={choicesHere}>
        {(list) =>
          list.length === 0 ? (
            <Empty>The club has no other package for this player.</Empty>
          ) : (
            list.map((choice) => (
              <Card key={choice.packageId}>
                <View style={s.rowBetween}>
                  <Text style={[s.h3, s.grow]}>{choice.tierName}</Text>
                  <Text style={s.body}>
                    {inr(choice.pricePaise)} {say(BILLING, choice.billingType)}
                  </Text>
                </View>
                {choice.movesToBatch && <Text style={s.muted}>Moves to {choice.movesToBatch.name}</Text>}
                {choice.inclusions.length > 0 && <Text style={s.muted}>{choice.inclusions.join(', ')}</Text>}
                <Text style={s.body}>{choice.summary}</Text>
                {choice.hasSpace ? (
                  <Button
                    small
                    label={choice.amountDuePaise ? `Change and pay ${inr(choice.amountDuePaise)}` : 'Change to this'}
                    loading={change.input === choice.packageId}
                    disabled={change.busy}
                    onPress={() =>
                      confirm(`Change to ${choice.tierName}?`, choice.summary, 'Change', () => change.run(choice.packageId))
                    }
                  />
                ) : (
                  <Tag label="That batch is full" tone="warn" />
                )}
              </Card>
            ))
          )
        }
      </Load>
    </>
  );
}

function Pause({ path, policies }: { path: string; policies: Membership['policies'] }) {
  const first = addDays(dayKey(), policies.pauseNoticeDays);
  const [from, setFrom] = useState(first);
  const [until, setUntil] = useState(addDays(first, Math.max(policies.pauseMinDays, 7)));
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [proof, setProof] = useState(false);
  const [asked, setAsked] = useState('');
  const start = realDate(from);
  const end = realDate(until);
  const send = useAction((preview: boolean) =>
    api.post<{ summary: string }>(`${path}/pause`, {
      reason,
      reasonNote: note.trim() || undefined,
      // The start of each day in India.
      startDate: `${start}T00:00:00+05:30`,
      endDate: `${end}T00:00:00+05:30`,
      hasProof: proof,
      preview,
    }),
  );
  const ready = Boolean(reason && start && end);
  // An answer is only for the dates it was given for.
  const plan = [reason, start, end, proof].join();
  return (
    <>
      <Text style={s.muted}>
        At least {plural(policies.pauseMinDays, 'day')}, up to {plural(policies.pauseMaxDaysPerYear, 'day')} a year
        {policies.pauseNoticeDays > 0 && `, asked for ${plural(policies.pauseNoticeDays, 'day')} ahead`}.
      </Text>
      <Chips
        label="Why?"
        options={choices(PAUSE_REASONS).filter(({ value }) => policies.pauseAcceptedReasons.includes(value))}
        value={reason}
        onChange={setReason}
      />
      <DateField label="First day away" value={from} onChange={setFrom} />
      <DateField label="Back on" value={until} onChange={setUntil} />
      <Field label="Anything the club should know" value={note} onChangeText={setNote} maxLength={500} multiline />
      {(reason === 'INJURY' || reason === 'ILLNESS') && (
        <Chip label="I have a doctor’s note to show the club" on={proof} onPress={() => setProof(!proof)} />
      )}
      <Problem>{send.error}</Problem>
      <AskFirst
        label="Pause"
        ready={ready}
        busy={send.busy}
        summary={asked === plan ? send.result?.summary : undefined}
        ask={() => {
          setAsked(plan);
          send.run(true);
        }}
        go={() => send.run(false)}
      />
    </>
  );
}

function Leave({ path }: { path: string }) {
  const [reason, setReason] = useState('');
  const send = useAction((preview: boolean) =>
    api.post<{ summary: string }>(`${path}/cancel`, { reason: reason.trim() || undefined, preview }),
  );
  return (
    <>
      <Field label="Why are you leaving? (optional)" value={reason} onChangeText={setReason} maxLength={500} multiline />
      <Problem>{send.error}</Problem>
      <AskFirst label="Leave the club" danger ready busy={send.busy} summary={send.result?.summary} ask={() => send.run(true)} go={() => send.run(false)} />
    </>
  );
}

/** Shows what would happen before it does. */
function AskFirst(props: {
  label: string;
  danger?: boolean;
  ready: boolean;
  busy: boolean;
  summary?: string;
  ask: () => void;
  go: () => void;
}) {
  if (!props.summary) {
    return <Button label="See what happens" variant="secondary" onPress={props.ask} loading={props.busy} disabled={!props.ready} />;
  }
  return (
    <>
      <Notice>{props.summary}</Notice>
      <Button label={props.label} variant={props.danger ? 'danger' : 'primary'} onPress={props.go} loading={props.busy} disabled={!props.ready} />
    </>
  );
}
