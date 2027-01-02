import { useState } from 'react';
import { Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '@/api/client';
import { useAction, useGet } from '@/api/use';
import type { DemoSlotsResponse, PlayerProfile } from '@/api/types';
import { Card, Empty, Button, Load, Notice, Problem, Screen } from '@/ui/components';
import { ChoosePlayer } from '@/ui/choose-player';
import { s } from '@/ui/theme';
import { day, inr, plural, span } from '@/ui/words';

export default function DemoScreen() {
  const params = useLocalSearchParams<{ clubId: string; playerId?: string; batchId?: string }>();
  const [playerId, setPlayerId] = useState(params.playerId ?? null);
  const player = useGet<PlayerProfile[]>('/api/v1/players').data?.find(({ id }) => id === playerId);
  const unsigned = player?.consent.required && !player.consent.satisfied;
  const slots = useGet<DemoSlotsResponse>('/api/v1/demos', { query: { clubId: params.clubId } });
  const book = useAction(
    (demoSlotId: string) =>
      api.post<{ id: string; feePaise: number }>('/api/v1/demos', {
        clubId: params.clubId,
        playerProfileId: playerId,
        demoSlotId,
        ...(params.batchId ? { intendedBatchId: params.batchId } : {}),
      }),
    (demo) => {
      router.replace({ pathname: '/join/[clubId]', params: { clubId: params.clubId, playerId: playerId! } });
      if (demo.feePaise > 0) router.push({ pathname: '/pay', params: { demoBookingId: demo.id } });
    },
  );

  return (
    <Screen title="Demo session">
      <ChoosePlayer value={playerId} onChange={setPlayerId} question="Who is coming?" />
      {unsigned && (
        <Card title="Your permission first">
          <Text style={s.body}>A club may only train a child once a parent has agreed and shown who they are.</Text>
          <Button
            label="Continue"
            onPress={() => router.push({ pathname: '/consent/[playerId]', params: { playerId: playerId!, clubId: params.clubId } })}
          />
        </Card>
      )}
      {player && !unsigned && (
        <Load of={slots}>
          {({ demoEnabled, slots: list, feePaise }) => (
            <>
              {feePaise ? <Notice tone="plain">{`A demo costs ${inr(feePaise)}.`}</Notice> : null}
              <Problem>{book.error}</Problem>
              {(!demoEnabled || list.length === 0) && (
                <Empty>No demo sessions are open at the moment. Write to or call the club to ask for one.</Empty>
              )}
              {list.map((slot) => (
                <Card key={slot.id}>
                  <Text style={s.h3}>
                    {day(slot.startsAt)}, {span(slot.startsAt, slot.endsAt)}
                  </Text>
                  <Text style={s.body}>
                    {slot.centre.name}, {slot.centre.address}
                  </Text>
                  <Button
                    small
                    label={`Book, ${plural(slot.placesLeft, 'place')} left`}
                    onPress={() => book.run(slot.id)}
                    loading={book.input === slot.id}
                    disabled={book.busy || slot.placesLeft < 1}
                  />
                </Card>
              ))}
            </>
          )}
        </Load>
      )}
    </Screen>
  );
}
