import { useEffect } from 'react';
import { router } from 'expo-router';
import { Text } from 'react-native';
import { useGet } from '@/api/use';
import type { PlayerProfile } from '@/api/types';
import { Avatar, Button, Card, Load, Row } from './components';
import { s } from './theme';

/** Who this is about. Chosen by itself when there is only one player. */
export function ChoosePlayer({
  value,
  onChange,
  question,
}: {
  value: string | null;
  onChange: (playerId: string | null) => void;
  question: string;
}) {
  const players = useGet<PlayerProfile[]>('/api/v1/players');
  const only = players.data?.length === 1 ? players.data[0]!.id : null;
  useEffect(() => {
    if (!value && only) onChange(only);
  }, [value, only, onChange]);

  return (
    <Load of={players}>
      {(list) => {
        const chosen = list.find((player) => player.id === value);
        if (chosen) {
          return (
            <Card>
              <Row
                title={chosen.fullName}
                detail={`${chosen.ageYears} years`}
                left={<Avatar name={chosen.fullName} url={chosen.photoUrl} />}
                right={list.length > 1 ? <Text style={s.link}>Change</Text> : undefined}
                onPress={list.length > 1 ? () => onChange(null) : undefined}
              />
            </Card>
          );
        }
        return (
          <Card title={list.length ? question : 'Who plays?'}>
            {list.map((player) => (
              <Row
                key={player.id}
                title={player.fullName}
                detail={`${player.ageYears} years`}
                left={<Avatar name={player.fullName} url={player.photoUrl} />}
                onPress={() => onChange(player.id)}
              />
            ))}
            <Button label="Add a player" variant={list.length ? 'secondary' : 'primary'} onPress={() => router.push('/player/new')} />
          </Card>
        );
      }}
    </Load>
  );
}
