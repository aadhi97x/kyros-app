import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '@/api/client';
import { useAction, useGet } from '@/api/use';
import type { MembershipsResponse, PlayerProfile, ScheduleEntry } from '@/api/types';
import { useMe } from '@/ui/bell';
import { Button, Card, CardRow, confirm, Empty, LinkText, Load, Problem, Row, Screen, Tag } from '@/ui/components';
import { showOnMap } from '@/ui/device';
import { s, spacing, type Tone } from '@/ui/theme';
import { dayKey, inr, span, time, when } from '@/ui/words';

export default function HomeScreen() {
  const me = useMe();
  const players = useGet<PlayerProfile[]>('/api/v1/players', { keep: true });
  const memberships = useGet<MembershipsResponse>('/api/v1/memberships', { keep: true });
  const schedule = useGet<ScheduleEntry[]>('/api/v1/schedule', { keep: true });

  const invitation = me.data?.invitation;
  const joined = (memberships.data?.players ?? []).flatMap(({ memberships: list, ...player }) =>
    list.map((membership) => ({ player, membership })),
  );
  const owed = joined.flatMap(({ player, membership }) =>
    membership.instalments
      .filter((fee) => !fee.paidAt && ['ACTIVE', 'PAUSED', 'PENDING_PAYMENT', 'PENDING_APPROVAL'].includes(membership.status))
      .map((fee) => ({ player, membership, fee })),
  );
  const unsigned = (players.data ?? []).filter((player) => player.consent.required && !player.consent.satisfied);

  return (
    <Screen>
      {me.data && <Text style={s.h1}>Hello, {me.data.name.split(' ')[0]}</Text>}

      {invitation && (
        <Card title={`Join ${invitation.club.name}`}>
          <Text style={s.body}>The club has invited you. Joining takes a few minutes.</Text>
          <Button
            label="Continue"
            onPress={() =>
              router.push({
                pathname: '/join/[clubId]',
                params: {
                  clubId: invitation.club.id,
                  ...(invitation.batchId ? { batchId: invitation.batchId } : {}),
                  ...(invitation.packageId ? { packageId: invitation.packageId } : {}),
                },
              })
            }
          />
        </Card>
      )}

      {players.data?.length === 0 && (
        <Card title="Who plays?">
          <Text style={s.body}>Add yourself or your child to join a club.</Text>
          <Button label="Add a player" onPress={() => router.push('/player/new')} />
        </Card>
      )}

      {unsigned.map((player) => (
        <CardRow
          key={player.id}
          title={`Your permission for ${player.fullName}`}
          detail="Needed before a club can train a child"
          onPress={() => router.push({ pathname: '/consent/[playerId]', params: { playerId: player.id } })}
        />
      ))}

      {(memberships.data?.joining ?? []).map((row) => (
        <CardRow
          key={row.clubId + row.playerId}
          title={row.step === 'DEMO_DONE' ? `Next step at ${row.clubName}` : row.clubName}
          detail={
            row.step === 'WAITLIST'
              ? `${row.playerName} is on the waitlist`
              : row.step === 'DEMO_DONE'
                ? `${row.playerName} has done the demo`
                : `Demo for ${row.playerName}, ${when(row.at!)} at ${time(row.at!)}`
          }
          onPress={() => router.push({ pathname: '/join/[clubId]', params: { clubId: row.clubId, playerId: row.playerId } })}
        />
      ))}

      {joined
        .filter(({ membership }) => membership.status === 'PENDING_APPROVAL')
        .map(({ player, membership }) => (
          <CardRow
            key={membership.id}
            title={membership.club.name}
            detail={`The club still has to say yes to ${player.fullName}`}
            onPress={() => router.push({ pathname: '/membership/[membershipId]', params: { membershipId: membership.id } })}
          />
        ))}

      {owed.length > 0 && (
        <Card title="To pay">
          {owed.map(({ player, membership, fee }) => (
            <Row
              key={fee.id}
              title={`${fee.label} for ${player.fullName}`}
              detail={
                fee.beingChecked
                  ? 'The club is checking your payment'
                  : `${membership.club.name}, due ${when(fee.dueDate).toLowerCase()}`
              }
              right={
                <View style={{ alignItems: 'flex-end', gap: spacing.xs }}>
                  <Text style={s.h3}>{inr(fee.amountPaise)}</Text>
                  {fee.overdue && !fee.beingChecked && <Tag label="Late" tone="bad" />}
                </View>
              }
              onPress={() => router.push({ pathname: '/pay', params: { instalmentId: fee.id } })}
            />
          ))}
        </Card>
      )}

      <Text style={[s.h2, { marginTop: spacing.sm }]}>Coming up</Text>
      <Load of={schedule}>{(entries) => <Schedule entries={entries} several={(players.data?.length ?? 0) > 1} />}</Load>
    </Screen>
  );
}

const PLACES: Record<ScheduleEntry['attendance'], [string, Tone] | null> = {
  GOING: null,
  BOOKED: ['Booked', 'good'],
  TRIAL: ['Trial', 'good'],
  AWAY: ['Paused', 'warn'],
  FULL: ['Full', 'plain'],
  CAN_BOOK: null,
  NO_CREDITS: ['No sessions left', 'warn'],
};

function Schedule({ entries, several }: { entries: ScheduleEntry[]; several: boolean }) {
  const book = useAction(({ sessionId, player }: ScheduleEntry) =>
    api.post(`/api/v1/sessions/${sessionId}/booking`, { playerProfileId: player.id }),
  );
  const release = useAction(({ sessionId, player }: ScheduleEntry) =>
    api.delete(`/api/v1/sessions/${sessionId}/booking`, { playerProfileId: player.id }),
  );

  if (entries.length === 0) {
    return (
      <Card>
        <Empty>No training in the next two weeks.</Empty>
        <LinkText onPress={() => router.push('/clubs')}>Find a club</LinkText>
      </Card>
    );
  }
  const line = (entry: ScheduleEntry, next = false) => {
    const place = entry.cancelled ? (['Called off', 'bad'] as const) : PLACES[entry.attendance];
    const detail = entry.cancelled
      ? entry.cancelReason
      : [entry.topic, next && entry.coachName && `Coach ${entry.coachName}`].filter(Boolean).join(', ');
    return (
      <View key={`${entry.sessionId}${entry.player.id}`} style={{ gap: 2, paddingVertical: spacing.xs }}>
        <View style={s.rowBetween}>
          <Text style={[s.h3, s.grow]}>
            {when(entry.startsAt)}, {span(entry.startsAt, entry.endsAt)}
          </Text>
          {place && <Tag label={place[0]} tone={place[1]} />}
        </View>
        <Text style={s.body}>
          {entry.batch.name}
          {several ? `, ${entry.player.fullName}` : ''}
        </Text>
        {detail ? <Text style={s.muted}>{detail}</Text> : null}
        {next && !entry.cancelled && <LinkText onPress={() => showOnMap(entry.centre)}>{entry.centre.name}</LinkText>}
        {!entry.cancelled && entry.attendance === 'CAN_BOOK' && (
          <Button small label="Book a place" onPress={() => book.run(entry)} loading={book.input === entry} disabled={book.busy} />
        )}
        {!entry.cancelled && entry.attendance === 'BOOKED' && (
          <Button
            small
            variant="secondary"
            label="Give up the place"
            loading={release.input === entry}
            disabled={release.busy}
            onPress={() =>
              confirm(
                'Give up this place?',
                'The session goes back into your pack if it starts more than four hours from now.',
                'Give it up',
                () => release.run(entry),
              )
            }
          />
        )}
        {!entry.cancelled && entry.attendance === 'NO_CREDITS' && entry.membershipId && (
          <Button
            small
            variant="secondary"
            label="Buy more sessions"
            onPress={() => router.push({ pathname: '/membership/[membershipId]', params: { membershipId: entry.membershipId! } })}
          />
        )}
      </View>
    );
  };
  // Every child's turn on the first day, with where to be; the rest in brief.
  const first = entries.filter((entry) => dayKey(entry.startsAt) === dayKey(entries[0]!.startsAt));
  const later = entries.filter((entry) => !first.includes(entry));
  return (
    <>
      <Problem>{book.error ?? release.error}</Problem>
      <Card>{first.map((entry) => line(entry, true))}</Card>
      {later.length > 0 && <Card title="After that">{later.map((entry) => line(entry))}</Card>}
    </>
  );
}
