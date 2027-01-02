import { useState } from 'react';
import { Text, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { api } from '@/api/client';
import { useAction, useGet } from '@/api/use';
import type { StaffPlayer } from '@/api/types';
import { Avatar, Button, Card, Chips, Empty, Field, Fold, LinkText, Load, Notice, Problem, Ratings, Screen, Tag } from '@/ui/components';
import { callNumber, whatsApp } from '@/ui/device';
import { RateSkills } from '@/ui/rate-skills';
import { s, spacing } from '@/ui/theme';
import { openThread } from '@/ui/threads';
import { choices, date, day, FEET, MARKS, PERIODS, say } from '@/ui/words';
import { MARK_TONES } from '../../player/[playerId]';

/** A player, as the coach and the owner may see them. */
export default function SquadPlayerScreen() {
  const { clubId, playerId } = useLocalSearchParams<{ clubId: string; playerId: string }>();
  const player = useGet<StaffPlayer>(`/api/v1/clubs/${clubId}/players/${playerId}`, { keep: true });
  return (
    <Screen>
      <Load of={player}>{(data) => <Player player={data} clubId={clubId} />}</Load>
    </Screen>
  );
}

function Player({ player, clubId }: { player: StaffPlayer; clubId: string }) {
  const write = useAction(
    () => api.post<{ threadId: string }>('/api/v1/chat/threads', { clubId, accountId: player.parentId }),
    ({ threadId }) => openThread(threadId, player.parentName),
  );
  const publish = useAction((id: string) => api.post(`/api/v1/assessments/${id}/publish`));
  const training = player.batches.filter(({ status }) => status === 'ACTIVE' || status === 'PAUSED');
  const phone = (number: string) => (
    <View style={[s.row, { gap: spacing.xl }]}>
      <LinkText onPress={() => callNumber(number)}>{`Call ${number}`}</LinkText>
      <LinkText onPress={() => whatsApp(number)}>WhatsApp</LinkText>
    </View>
  );

  return (
    <>
      <View style={[s.row, { gap: spacing.md }]}>
        <Avatar name={player.fullName} url={player.photoUrl} size={72} />
        <View style={s.grow}>
          <Text style={s.h1}>{player.fullName}</Text>
          <Text style={s.muted}>
            {[`${player.ageYears} years`, ...player.positions, player.preferredFoot && `${say(FEET, player.preferredFoot).toLowerCase()} foot`]
              .filter(Boolean)
              .join(', ')}
          </Text>
        </View>
      </View>

      <Card title={player.isMinor ? 'Parent' : 'Contact'}>
        <Text style={s.body}>{player.parentName}</Text>
        {phone(player.parentPhone)}
        <Problem>{write.error}</Problem>
        <Button small variant="secondary" label="Write a message" onPress={() => write.run()} loading={write.busy} />
      </Card>

      <Card title="Health and emergencies">
        {player.medicalShared ? (
          <>
            <Text style={s.body}>{player.medicalNotes ?? 'Nothing noted.'}</Text>
            {player.emergencyPhone && (
              <>
                <Text style={s.body}>
                  {player.emergencyName}
                  {player.emergencyRelation && ` (${player.emergencyRelation})`}
                </Text>
                {phone(player.emergencyPhone)}
              </>
            )}
          </>
        ) : (
          <Text style={s.muted}>The parent has not agreed to share this.</Text>
        )}
      </Card>

      <Card title="Attendance">
        {player.attendances.length === 0 && <Empty>Nothing marked yet.</Empty>}
        {player.attendances.slice(0, 5).map((row) => (
          <View key={row.sessionId} style={s.rowBetween}>
            <Text style={[s.body, s.grow]}>
              {day(row.startsAt)}, {row.batchName}
            </Text>
            <Tag label={say(MARKS, row.status)} tone={MARK_TONES[row.status]} />
          </View>
        ))}
      </Card>

      <Card title="Reports">
        {!player.mayAssess && <Text style={s.muted}>The parent has not agreed to ratings and reports.</Text>}
        {player.mayAssess && training.length > 0 && <WriteReport playerId={player.id} batches={training} />}
        <Problem>{publish.error}</Problem>
        {player.reports.map((report) => (
          <View key={report.id} style={{ gap: spacing.sm, paddingVertical: spacing.sm }}>
            <View style={s.rowBetween}>
              <Text style={[s.h3, s.grow]}>{say(PERIODS, report.period)}</Text>
              <Tag label={report.publishedAt ? 'Sent' : 'Not sent'} tone={report.publishedAt ? 'good' : 'warn'} />
            </View>
            <Text style={s.muted}>
              {report.coachName}, {date(report.createdAt)}
            </Text>
            {report.notes && <Text style={s.body}>{report.notes}</Text>}
            {Object.keys(report.skillRatings).length > 0 && (
              <Fold label="Ratings">
                <Ratings ratings={report.skillRatings} />
              </Fold>
            )}
            {!report.publishedAt && (
              <Button small variant="secondary" label="Send to the family" onPress={() => publish.run(report.id)} loading={publish.input === report.id} />
            )}
          </View>
        ))}
      </Card>
    </>
  );
}

function WriteReport({ playerId, batches }: { playerId: string; batches: StaffPlayer['batches'] }) {
  const [batchId, setBatchId] = useState<string | null>(batches[0]!.id);
  const [period, setPeriod] = useState<string | null>('SESSION');
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [notes, setNotes] = useState('');
  const [done, setDone] = useState<string | null>(null);
  const save = useAction(
    (publish: boolean) => api.post(`/api/v1/players/${playerId}/assessments`, { batchId, period, skillRatings: ratings, notes: notes.trim(), publish }),
    (_, publish) => {
      setRatings({});
      setNotes('');
      setDone(publish ? 'Sent to the family.' : 'Saved. The family does not see it yet.');
    },
  );
  const empty = !notes.trim() && Object.keys(ratings).length === 0;
  return (
    <Fold label="Write a report">
      {batches.length > 1 && (
        <Chips label="Batch" options={batches.map(({ id, name }) => ({ value: id, label: name }))} value={batchId} onChange={setBatchId} />
      )}
      <Chips label="What for" options={choices(PERIODS)} value={period} onChange={setPeriod} />
      <RateSkills value={ratings} onChange={setRatings} />
      <Field label="Words for the family" value={notes} onChangeText={setNotes} multiline maxLength={4000} />
      <Problem>{save.error}</Problem>
      {done && empty && <Notice tone="good">{done}</Notice>}
      <Button label="Send to the family" onPress={() => save.run(true)} loading={save.input === true} disabled={empty || save.busy} />
      <Button label="Save for later" variant="secondary" onPress={() => save.run(false)} loading={save.input === false} disabled={empty || save.busy} />
    </Fold>
  );
}
