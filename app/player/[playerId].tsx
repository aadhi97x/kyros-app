import { useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '@/api/client';
import { useAction, useGet } from '@/api/use';
import type { PlayerDetail, PlayerProgress } from '@/api/types';
import { Avatar, Button, Card, CardRow, confirm, Empty, Fold, Load, Problem, Ratings, Screen, Tag } from '@/ui/components';
import { PlayerForm } from '@/ui/player-form';
import { s, spacing, type Tone } from '@/ui/theme';
import { date, day, MARKS, PERIODS, say } from '@/ui/words';

export const MARK_TONES: Record<string, Tone> = { PRESENT: 'good', LATE: 'warn', ABSENT: 'bad', EXCUSED: 'plain' };

export default function PlayerScreen() {
  const { playerId } = useLocalSearchParams<{ playerId: string }>();
  const path = `/api/v1/players/${playerId}`;
  const player = useGet<PlayerDetail>(path);
  const progress = useGet<PlayerProgress>(`${path}/progress`);
  const [editing, setEditing] = useState(false);
  const remove = useAction(
    () => api.delete(path),
    () => router.replace('/family'),
  );

  return (
    <Screen title={editing ? 'Change details' : ''}>
      <Load of={player}>
        {(data) =>
          editing ? (
            <PlayerForm
              player={data}
              action="Save"
              save={async (input) => {
                await api.patch(path, input);
                setEditing(false);
              }}
            />
          ) : (
            <>
              <View style={[s.row, { gap: spacing.md }]}>
                <Avatar name={data.fullName} url={data.photoUrl} size={72} />
                <View style={s.grow}>
                  <Text style={s.h1}>{data.fullName}</Text>
                  <Text style={s.muted}>{[`${data.ageYears} years`, ...data.positions].join(', ')}</Text>
                </View>
              </View>
              <Button small variant="secondary" label="Change details" onPress={() => setEditing(true)} />
              {data.isMinor && (
                <CardRow
                  title="Your permission"
                  detail="What the club may do, and how to take it back"
                  onPress={() => router.push({ pathname: '/consent/[playerId]', params: { playerId } })}
                />
              )}
              <Load of={progress}>{(result) => <Progress progress={result} />}</Load>
              <Fold label="Remove this player" danger>
                <Text style={s.body}>
                  For a player who has stopped for good. End their memberships first. Their record is taken off your account.
                </Text>
                <Problem>{remove.error}</Problem>
                <Button
                  label={`Remove ${data.fullName}`}
                  variant="danger"
                  loading={remove.busy}
                  onPress={() => confirm(`Remove ${data.fullName}?`, 'This cannot be undone.', 'Remove', () => remove.run())}
                />
              </Fold>
            </>
          )
        }
      </Load>
    </Screen>
  );
}

function Progress({ progress: { attendance, reports } }: { progress: PlayerProgress }) {
  return (
    <>
      <Card title="Attendance">
        {attendance.percent === null ? (
          <Empty>Nothing marked yet.</Empty>
        ) : (
          <>
            <Text style={s.h1}>{attendance.percent}%</Text>
            <Text style={s.muted}>
              Came to {attendance.attended}, missed {attendance.missed}
              {attendance.excused > 0 && `, excused from ${attendance.excused}`}
            </Text>
            <Fold label="Session by session">
              {attendance.recent.map((row) => (
                <View key={row.sessionId} style={s.rowBetween}>
                  <Text style={[s.body, s.grow]}>
                    {day(row.startsAt)}, {row.batchName}
                  </Text>
                  <Tag label={say(MARKS, row.status)} tone={MARK_TONES[row.status]} />
                </View>
              ))}
            </Fold>
          </>
        )}
      </Card>
      <Card title="From the coach">
        {reports.length === 0 && <Empty>No reports yet.</Empty>}
        {reports.map((report, index) => (
          <View key={report.id} style={{ gap: spacing.sm, paddingVertical: spacing.xs }}>
            <Text style={s.h3}>{say(PERIODS, report.period)}</Text>
            <Text style={s.muted}>
              {report.coachName}, {report.clubName}, {date(report.publishedAt ?? report.createdAt)}
            </Text>
            {report.notes && <Text style={s.body}>{report.notes}</Text>}
            {Object.keys(report.skillRatings).length > 0 &&
              (index === 0 ? (
                <Ratings ratings={report.skillRatings} />
              ) : (
                <Fold label="Ratings">
                  <Ratings ratings={report.skillRatings} />
                </Fold>
              ))}
          </View>
        ))}
      </Card>
    </>
  );
}
