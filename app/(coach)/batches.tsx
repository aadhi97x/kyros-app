import { Text } from 'react-native';
import { router } from 'expo-router';
import { useGet } from '@/api/use';
import type { CoachBatch } from '@/api/types';
import { Avatar, Card, Empty, Fold, Load, Row, Screen, Tag } from '@/ui/components';
import { s } from '@/ui/theme';
import { plural, timetable } from '@/ui/words';

export default function BatchesScreen() {
  const batches = useGet<CoachBatch[]>('/api/v1/coach/batches', { keep: true });
  return (
    <Screen>
      <Load of={batches}>
        {(list) => (
          <>
            {list.length === 0 && <Empty>You have no batches yet. The club owner gives you one.</Empty>}
            {list.map((batch) => (
              <Card key={batch.id} title={batch.name}>
                <Text style={s.body}>{timetable(batch.schedule)}</Text>
                <Text style={s.muted}>
                  {batch.centre.name}, {batch.players.length} of {plural(batch.capacity, 'place')} taken
                </Text>
                <Fold label={plural(batch.players.length, 'player')}>
                  {batch.players.map((player) => (
                    <Row
                      key={player.id}
                      title={player.fullName}
                      detail={`${player.ageYears} years`}
                      left={<Avatar name={player.fullName} url={player.photoUrl} size={38} />}
                      right={player.paused ? <Tag label="Paused" tone="warn" /> : undefined}
                      onPress={() =>
                        router.push({ pathname: '/squad/[clubId]/[playerId]', params: { clubId: batch.club.id, playerId: player.id } })
                      }
                    />
                  ))}
                </Fold>
                {batch.syllabus.length > 0 && (
                  <Fold label="Training plan">
                    {batch.syllabus.map((module, index) => (
                      <Text key={module.title} style={s.body}>
                        {index + 1}. {module.title}
                        {module.detail ? <Text style={s.muted}>{`\n${module.detail}`}</Text> : null}
                      </Text>
                    ))}
                  </Fold>
                )}
              </Card>
            ))}
          </>
        )}
      </Load>
    </Screen>
  );
}
