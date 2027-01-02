import { router } from 'expo-router';
import { api } from '@/api/client';
import type { PlayerCreated } from '@/api/types';
import { Screen } from '@/ui/components';
import { PlayerForm } from '@/ui/player-form';

export default function NewPlayerScreen() {
  return (
    <Screen title="Add a player">
      <PlayerForm
        action="Add player"
        save={async (input) => {
          const player = await api.post<PlayerCreated>('/api/v1/players', input);
          if (router.canGoBack()) router.back();
          else router.replace({ pathname: '/player/[playerId]', params: { playerId: player.id } });
        }}
      />
    </Screen>
  );
}
