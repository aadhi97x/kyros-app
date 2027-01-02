import { useGet } from '@/api/use';
import type { PlayerProfile } from '@/api/types';
import { Threads } from '@/ui/threads';

export default function MessagesScreen() {
  const players = useGet<PlayerProfile[]>('/api/v1/players', { keep: true });
  const clubs = (players.data ?? [])
    .flatMap((player) => player.memberships)
    .filter(({ status }) => status === 'ACTIVE' || status === 'PAUSED')
    .map(({ batch }) => batch.club);
  return <Threads clubs={[...new Map(clubs.map((club) => [club.id, club])).values()]} />;
}
