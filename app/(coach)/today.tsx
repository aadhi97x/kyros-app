import { useEffect, useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { useGet } from '@/api/use';
import type { StaffDemo } from '@/api/types';
import { forgetRefusedMarks, onQueueChange, pendingCount, refusedMarks, type RefusedMark } from '@/offline/attendance-queue';
import { Button, Card, CardRow, Empty, Load, Notice, Row, Screen } from '@/ui/components';
import { SessionRow } from '@/ui/session-row';
import { useSessions } from '@/ui/sessions';
import { s } from '@/ui/theme';
import { day, dayKey, plural, time } from '@/ui/words';

export default function TodayScreen() {
  const sessions = useSessions();
  const demos = useGet<StaffDemo[]>('/api/v1/coach/demos', { keep: true });
  const [waiting, setWaiting] = useState(0);
  const [refused, setRefused] = useState<RefusedMark[]>([]);

  useEffect(() => {
    const look = () => void refusedMarks().then(setRefused);
    look();
    void pendingCount().then(setWaiting);
    return onQueueChange((count) => {
      setWaiting(count);
      look();
    });
  }, []);

  const now = new Date().toISOString();
  const demosToday = (demos.data ?? []).filter((demo) => dayKey(demo.scheduledAt) === dayKey() && demo.status === 'CONFIRMED');
  const toWrite = (demos.data ?? []).filter((demo) => demo.scheduledAt < now && !demo.feedbackRecorded && demo.status !== 'NO_SHOW');

  return (
    <Screen>
      <Text style={s.h1}>{day(now)}</Text>
      {waiting > 0 && <Notice>{`${plural(waiting, 'mark')} saved on this phone. They are sent when there is a signal.`}</Notice>}
      {refused.length > 0 && (
        <Card title={`${plural(refused.length, 'mark')} not accepted`}>
          {refused.map((mark, index) => {
            const session = sessions.data?.find(({ id }) => id === mark.sessionId);
            const player = session?.roster.find(({ playerProfileId }) => playerProfileId === mark.playerProfileId);
            return (
              <Text key={index} style={s.body}>
                {player?.fullName ?? 'A player'}
                {session && `, ${session.batch.name} on ${day(session.startsAt)}`}: {mark.reason}
              </Text>
            );
          })}
          <Button
            small
            variant="secondary"
            label="I have seen this"
            onPress={() => void forgetRefusedMarks().then(() => setRefused([]))}
          />
        </Card>
      )}

      <Load of={sessions}>
        {(all) => {
          const today = all.filter((session) => dayKey(session.startsAt) === dayKey());
          const unmarked = all.filter(
            (session) =>
              dayKey(session.startsAt) < dayKey() &&
              (!session.marksCloseAt || session.marksCloseAt > now) &&
              session.status !== 'CANCELLED' &&
              !session.attendanceComplete &&
              session.roster.some((player) => player.expected),
          );
          const next = all.find((session) => session.startsAt > now && dayKey(session.startsAt) > dayKey() && session.status !== 'CANCELLED');
          return (
            <>
              <Card title="Training">
                {today.length === 0 && <Empty>No training today.</Empty>}
                {today.map((session) => (
                  <SessionRow key={session.id} session={session} />
                ))}
              </Card>
              {today.length === 0 && next && (
                <Card title={`Next, ${day(next.startsAt)}`}>
                  <SessionRow session={next} />
                </Card>
              )}
              {unmarked.length > 0 && (
                <Card title="Attendance still to mark">
                  {unmarked.map((session) => (
                    <Row
                      key={session.id}
                      title={session.batch.name}
                      detail={`${day(session.startsAt)}, ${time(session.startsAt)}`}
                      onPress={() => router.push({ pathname: '/session/[sessionId]', params: { sessionId: session.id } })}
                    />
                  ))}
                </Card>
              )}
            </>
          );
        }}
      </Load>

      {demosToday.map((demo) => (
        <CardRow
          key={demo.id}
          title={`${time(demo.scheduledAt)}, demo for ${demo.player.fullName}`}
          detail={demo.centreName}
          onPress={() => router.push({ pathname: '/demo-notes/[demoId]', params: { demoId: demo.id } })}
        />
      ))}
      {toWrite.length > 0 && (
        <Card title="Demos to write up">
          {toWrite.map((demo) => (
            <Row
              key={demo.id}
              title={demo.player.fullName}
              detail={day(demo.scheduledAt)}
              onPress={() => router.push({ pathname: '/demo-notes/[demoId]', params: { demoId: demo.id } })}
            />
          ))}
        </Card>
      )}
    </Screen>
  );
}
