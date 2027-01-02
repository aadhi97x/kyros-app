import { View } from 'react-native';
import { router } from 'expo-router';
import { useGet } from '@/api/use';
import type { MembershipsResponse, PlayerProfile } from '@/api/types';
import { useSession } from '@/state/session';
import { Avatar, Button, Card, Empty, Load, Row, Screen, Tag } from '@/ui/components';
import { spacing, type Tone } from '@/ui/theme';
import { inr, MEMBERSHIP, say } from '@/ui/words';

export const statusTone = (status: string): Tone =>
  status === 'ACTIVE' ? 'good' : status === 'CANCELLED' || status === 'EXPIRED' ? 'plain' : 'warn';

export default function FamilyScreen() {
  const { isStaff, setSide } = useSession();
  const players = useGet<PlayerProfile[]>('/api/v1/players', { keep: true });
  const memberships = useGet<MembershipsResponse>('/api/v1/memberships', { keep: true });

  return (
    <Screen>
      <Load of={players}>
        {(list) => (
          <>
            {list.length === 0 && <Empty>Nobody here yet. Add yourself or your child.</Empty>}
            {list.map((player) => (
              <Card key={player.id}>
                <Row
                  title={player.fullName}
                  detail={[`${player.ageYears} years`, ...player.positions].join(', ')}
                  left={<Avatar name={player.fullName} url={player.photoUrl} />}
                  onPress={() => router.push({ pathname: '/player/[playerId]', params: { playerId: player.id } })}
                />
                {(memberships.data?.players.find(({ id }) => id === player.id)?.memberships ?? []).map((membership) => (
                  <Row
                    key={membership.id}
                    title={membership.club.name}
                    detail={membership.batch.name}
                    right={<Tag label={say(MEMBERSHIP, membership.status)} tone={statusTone(membership.status)} />}
                    onPress={() => router.push({ pathname: '/membership/[membershipId]', params: { membershipId: membership.id } })}
                  />
                ))}
              </Card>
            ))}
          </>
        )}
      </Load>
      <Button label="Add a player" variant="secondary" onPress={() => router.push('/player/new')} />

      <Card style={{ marginTop: spacing.md }}>
        <Row
          title="Payments and receipts"
          detail={memberships.data?.walletBalancePaise ? `${inr(memberships.data.walletBalancePaise)} in your wallet` : null}
          onPress={() => router.push('/payments')}
        />
        <Row title="Your account" detail="Name, password, notifications, sign out" onPress={() => router.push('/account')} />
      </Card>
      {isStaff && (
        <View>
          <Button
            label="Go to your club"
            variant="secondary"
            onPress={() => {
              setSide('CLUB');
              router.replace('/(coach)/today');
            }}
          />
        </View>
      )}
    </Screen>
  );
}
