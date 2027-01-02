import { useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '@/api/client';
import { useAction, useGet } from '@/api/use';
import type { ClubDetail, StaffDemo } from '@/api/types';
import { Button, Card, Chips, confirm, Empty, Field, LinkText, Load, Notice, Problem, Screen } from '@/ui/components';
import { callNumber, whatsApp } from '@/ui/device';
import { RateSkills } from '@/ui/rate-skills';
import { s, spacing } from '@/ui/theme';
import { day, dayKey, inr, time } from '@/ui/words';

export default function DemoNotesScreen() {
  const { demoId } = useLocalSearchParams<{ demoId: string }>();
  const demos = useGet<StaffDemo[]>('/api/v1/coach/demos', { keep: true });
  return (
    <Screen title="Demo">
      <Load of={demos}>
        {(list) => {
          const demo = list.find(({ id }) => id === demoId);
          return demo ? <Demo demo={demo} /> : <Empty>This demo is no longer on the list.</Empty>;
        }}
      </Load>
    </Screen>
  );
}

function Demo({ demo }: { demo: StaffDemo }) {
  // Whole years between two days written as YYYY-MM-DD.
  const [now, born] = [dayKey(), dayKey(demo.player.dateOfBirth)];
  const age = Number(now.slice(0, 4)) - Number(born.slice(0, 4)) - (now.slice(5) < born.slice(5) ? 1 : 0);
  return (
    <>
      <View>
        <Text style={s.h1}>{demo.player.fullName}</Text>
        <Text style={s.muted}>{[`${age} years`, ...demo.player.positions].join(', ')}</Text>
      </View>
      <Card>
        <Text style={s.h3}>
          {day(demo.scheduledAt)}, {time(demo.scheduledAt)}
        </Text>
        {demo.centreName && <Text style={s.body}>{demo.centreName}</Text>}
        {demo.intendedBatchName && <Text style={s.body}>Hopes to join {demo.intendedBatchName}</Text>}
        {demo.player.medicalNotes && <Notice>{demo.player.medicalNotes}</Notice>}
        {demo.feePaise > 0 && <Text style={s.body}>{`${inr(demo.feePaise)}, ${demo.feePaid ? 'paid' : 'not paid yet'}`}</Text>}
        <Text style={s.body}>{demo.parentName}</Text>
        <View style={[s.row, { gap: spacing.xl }]}>
          <LinkText onPress={() => callNumber(demo.parentPhone)}>{`Call ${demo.parentPhone}`}</LinkText>
          <LinkText onPress={() => whatsApp(demo.parentPhone)}>WhatsApp</LinkText>
        </View>
      </Card>
      {new Date(demo.scheduledAt) < new Date() && <Feedback demo={demo} />}
    </>
  );
}

function Feedback({ demo }: { demo: StaffDemo }) {
  const club = useGet<ClubDetail>(`/api/v1/clubs/${demo.club.id}`, { keep: true });
  const [words, setWords] = useState(demo.feedback ?? '');
  const [ratings, setRatings] = useState<Record<string, number>>({});
  const [batchId, setBatchId] = useState(demo.recommendedBatchId);
  const [packageId, setPackageId] = useState(demo.recommendedPackageId);
  const packages = club.data?.batches.find(({ id }) => id === batchId)?.packages ?? [];
  const send = useAction(
    (status: 'COMPLETED' | 'NO_SHOW') =>
      api.post(`/api/v1/demos/${demo.id}/feedback`, {
        status,
        coachFeedback: words.trim(),
        ...(Object.keys(ratings).length ? { skillRatings: ratings } : {}),
        ...(batchId ? { recommendedBatchId: batchId } : {}),
        ...(packageId ? { recommendedPackageId: packageId } : {}),
      }),
    () => (router.canGoBack() ? router.back() : router.replace('/')),
  );
  return (
    <Card title={demo.feedbackRecorded ? 'What you wrote' : 'How did it go?'}>
      <Field label="Words for the family" value={words} onChangeText={setWords} multiline maxLength={4000} />
      <RateSkills value={ratings} onChange={setRatings} />
      {club.data && (
        <Chips
          label="Suggested batch"
          options={club.data.batches.map(({ id, name }) => ({ value: id, label: name }))}
          value={batchId}
          onChange={(id) => {
            setBatchId(id);
            setPackageId(null);
          }}
          clearable
        />
      )}
      {packages.length > 0 && (
        <Chips
          label="Suggested fee"
          options={packages.map((pkg) => ({ value: pkg.id, label: `${pkg.tierName}, ${inr(pkg.pricePaise)}` }))}
          value={packageId}
          onChange={setPackageId}
          clearable
        />
      )}
      <Problem>{send.error}</Problem>
      <Button label="Send to the family" onPress={() => send.run('COMPLETED')} loading={send.input === 'COMPLETED'} disabled={!words.trim() || send.busy} />
      {!demo.feedbackRecorded && (
        <Button
          label="They did not come"
          variant="secondary"
          loading={send.input === 'NO_SHOW'}
          disabled={send.busy}
          onPress={() => confirm('They did not come?', 'The family is told and can book another demo.', 'Yes', () => send.run('NO_SHOW'))}
        />
      )}
    </Card>
  );
}
