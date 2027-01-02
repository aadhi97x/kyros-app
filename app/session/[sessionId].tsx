import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import { useAction } from '@/api/use';
import type { AttendanceMark, CheckInResult, CoachSession } from '@/api/types';
import { enqueueMark, flush, onQueueChange, pendingForSession, refusedMarks } from '@/offline/attendance-queue';
import { Button, Card, Chips, confirm, Empty, Field, Fold, LinkText, Load, Notice, Problem, Screen, Tag } from '@/ui/components';
import { showOnMap, whereAmI } from '@/ui/device';
import { useSessions } from '@/ui/sessions';
import { colors, radius, s, spacing, tones } from '@/ui/theme';
import { day, dayKey, MARKS, plural, span, time } from '@/ui/words';
import { MARK_TONES } from '../player/[playerId]';

export default function SessionScreen() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();
  const sessions = useSessions();
  return (
    <Screen>
      <Load of={sessions}>
        {(all) => {
          const session = all.find(({ id }) => id === sessionId);
          return session ? <Session key={session.id} session={session} /> : <Empty>This session is not in the coming days. Look at it on the web site.</Empty>;
        }}
      </Load>
    </Screen>
  );
}

function Session({ session }: { session: CoachSession }) {
  const off = session.status === 'CANCELLED';
  const now = new Date();
  // From an hour before, so that a coach can start while players arrive.
  const canMark = !off && new Date(session.startsAt).getTime() - 3_600_000 < now.getTime();
  return (
    <>
      <View>
        <Text style={s.h1}>{session.batch.name}</Text>
        <Text style={s.body}>
          {day(session.startsAt)}, {span(session.startsAt, session.endsAt)}
        </Text>
        <LinkText onPress={() => showOnMap(session.centre)}>{session.centre.name}</LinkText>
      </View>
      {off && <Notice tone="bad">{`Called off${session.cancelReason ? `: ${session.cancelReason}` : ''}`}</Notice>}
      {!off && dayKey(session.startsAt) === dayKey() && <CheckIn session={session} />}
      {canMark ? <Attendance session={session} /> : <Coming session={session} />}
      {!off && <Plan session={session} />}
      {!off && new Date(session.startsAt) > now && <CallOff session={session} />}
    </>
  );
}

function CheckIn({ session }: { session: CoachSession }) {
  const checkIn = useAction(async () =>
    api.post<CheckInResult>('/api/v1/coach/check-in', { sessionId: session.id, centreId: session.centre.id, ...(await whereAmI()) }),
  );
  const result = checkIn.result;
  if (session.checkedInAt) return <Notice tone="good">{`You checked in at ${time(session.checkedInAt)}.`}</Notice>;
  if (result?.accepted) {
    return (
      <Notice tone={result.flagged ? 'warn' : 'good'}>
        {result.flagged ? `Checked in, ${Math.round(result.distanceM)} m from the ground. The owner sees this.` : 'You are checked in.'}
      </Notice>
    );
  }
  return (
    <>
      <Button label="I am at the ground" onPress={() => checkIn.run()} loading={checkIn.busy} />
      <Problem>{checkIn.error}</Problem>
    </>
  );
}

type Player = CoachSession['roster'][number];

const openPlayer = (session: CoachSession, player: Player) =>
  router.push({ pathname: '/squad/[clubId]/[playerId]', params: { clubId: session.club.id, playerId: player.playerProfileId } });

function Name({ session, player }: { session: CoachSession; player: Player }) {
  return (
    <>
      <View style={s.rowBetween}>
        <Pressable accessibilityRole="button" onPress={() => openPlayer(session, player)} style={s.grow} hitSlop={6}>
          <Text style={s.h3}>{player.fullName}</Text>
        </Pressable>
        {player.kind === 'TRIAL' && <Tag label="Trial" />}
        {player.paused && <Tag label="Paused" tone="warn" />}
      </View>
      {player.medicalNotes && <Text style={{ color: colors.warn, fontSize: 14 }}>{player.medicalNotes}</Text>}
    </>
  );
}

function Coming({ session }: { session: CoachSession }) {
  const expected = session.roster.filter((player) => player.expected);
  return (
    <Card title={`${plural(expected.length, 'player')} expected`}>
      {expected.map((player) => (
        <View key={player.playerProfileId} style={{ paddingVertical: spacing.xs }}>
          <Name session={session} player={player} />
        </View>
      ))}
    </Card>
  );
}

/**
 * One tap for each player. Every tap is stored on the phone at once and sent
 * in the background, so marking never waits for a signal.
 */
function Attendance({ session }: { session: CoachSession }) {
  const queryClient = useQueryClient();
  const [tapped, setTapped] = useState<Map<string, AttendanceMark>>(new Map());
  const [waiting, setWaiting] = useState(0);
  const [problem, setProblem] = useState<string | null>(null);

  useEffect(() => {
    let open = true;
    void pendingForSession(session.id).then((queued) => open && setTapped((now) => new Map([...queued, ...now])));
    const stop = onQueueChange(() =>
      void pendingForSession(session.id).then((queued) => {
        if (open) setWaiting(queued.size);
      }),
    );
    return () => {
      open = false;
      stop();
    };
  }, [session.id]);

  const send = async () => {
    const { synced, rejected } = await flush();
    if (rejected.length > 0) {
      const mine = (await refusedMarks()).filter((mark) => mark.sessionId === session.id);
      setTapped((now) => {
        const left = new Map(now);
        for (const { playerProfileId } of mine) left.delete(playerProfileId);
        return left;
      });
      setProblem(mine.at(-1)?.reason ?? null);
    }
    if (synced > 0) void queryClient.invalidateQueries({ queryKey: ['/api/v1/sessions'] });
  };
  const mark = async (players: Player[], status: AttendanceMark) => {
    setProblem(null);
    setTapped((now) => new Map([...now, ...players.map((player) => [player.playerProfileId, status] as const)]));
    for (const { playerProfileId } of players) await enqueueMark({ sessionId: session.id, playerProfileId, status });
    await send().catch(() => undefined);
  };

  const closed = session.marksCloseAt !== null && session.marksCloseAt < new Date().toISOString();
  const markOf = (player: Player) => tapped.get(player.playerProfileId) ?? player.currentMark;
  const expected = session.roster.filter((player) => player.expected || markOf(player));
  const others = session.roster.filter((player) => !expected.includes(player));
  const unmarked = expected.filter((player) => !markOf(player));
  const line = (player: Player) => (
    <View key={player.playerProfileId} style={{ gap: spacing.sm, paddingVertical: spacing.sm }}>
      <Name session={session} player={player} />
      <View style={[s.row, { gap: 6 }]}>
        {(Object.keys(MARKS) as AttendanceMark[]).map((value) => {
          const on = markOf(player) === value;
          const tone = tones[MARK_TONES[value]!];
          return (
            <Pressable
              key={value}
              accessibilityRole="button"
              accessibilityState={{ selected: on, disabled: closed }}
              disabled={closed}
              accessibilityLabel={`${player.fullName}, ${MARKS[value]}`}
              onPress={() => void mark([player], value)}
              style={{
                flex: 1,
                height: 44,
                borderRadius: radius.sm,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: on ? tone.background : colors.surface,
                borderWidth: on ? 2 : 1,
                borderColor: on ? tone.text : colors.border,
              }}
            >
              <Text style={{ color: on ? tone.text : colors.textMuted, fontWeight: on ? '700' : '500', fontSize: 14 }}>{MARKS[value]}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );

  return (
    <Card title={unmarked.length === 0 && expected.length > 0 ? 'Attendance, all marked' : 'Attendance'}>
      {waiting > 0 && <Notice>{`${plural(waiting, 'mark')} saved on this phone. They are sent when there is a signal.`}</Notice>}
      <Problem>{problem}</Problem>
      {closed && <Text style={s.muted}>It is too late to change this. The club owner still can.</Text>}
      {!closed && unmarked.length > 1 && (
        <Button
          small
          variant="secondary"
          label={unmarked.length === expected.length ? 'Everybody is here' : `The other ${unmarked.length} are here`}
          onPress={() => void mark(unmarked, 'PRESENT')}
        />
      )}
      {expected.length === 0 && <Empty>Nobody is expected at this session.</Empty>}
      {expected.map(line)}
      {others.length > 0 && <Fold label={`Not expected (${others.length})`}>{others.map(line)}</Fold>}
    </Card>
  );
}

function Plan({ session }: { session: CoachSession }) {
  const [topic, setTopic] = useState(session.syllabusModule ?? '');
  const [notes, setNotes] = useState(session.notes ?? '');
  const [saved, setSaved] = useState(false);
  const save = useAction(
    () => api.patch(`/api/v1/sessions/${session.id}`, { syllabusModule: topic.trim() || null, notes: notes.trim() || null }),
    () => setSaved(true),
  );
  return (
    <Card title="Plan and notes">
      {session.syllabus.length > 0 && (
        <Chips
          label="From the training plan"
          options={session.syllabus.map((title) => ({ value: title, label: title }))}
          value={topic}
          onChange={(value) => setTopic(value ?? '')}
          clearable
        />
      )}
      <Field label="Topic" value={topic} onChangeText={setTopic} maxLength={120} hint="Families see this with the training time." />
      <Field label="Notes, for staff only" value={notes} onChangeText={setNotes} multiline maxLength={2000} />
      <Problem>{save.error}</Problem>
      {saved && !save.busy && !save.error && <Notice tone="good">Saved.</Notice>}
      <Button small variant="secondary" label="Save" onPress={() => save.run()} loading={save.busy} />
    </Card>
  );
}

function CallOff({ session }: { session: CoachSession }) {
  const [reason, setReason] = useState('');
  const cancel = useAction(() => api.delete(`/api/v1/sessions/${session.id}`, { reason: reason.trim() }));
  return (
    <Fold label="Call this session off" danger>
      <Field label="Why?" value={reason} onChangeText={setReason} placeholder="Heavy rain" maxLength={300} />
      <Problem>{cancel.error}</Problem>
      <Button
        label="Call it off"
        variant="danger"
        loading={cancel.busy}
        disabled={!reason.trim()}
        onPress={() => confirm('Call this session off?', 'Every family gets a message.', 'Call it off', () => cancel.run())}
      />
    </Fold>
  );
}
