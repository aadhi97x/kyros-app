import { View } from 'react-native';
import { router } from 'expo-router';
import { useGet } from '@/api/use';
import type { MyClub, StaffDemo } from '@/api/types';
import { useSession } from '@/state/session';
import { Button, Card, Fold, Load, Row, Screen, Tag } from '@/ui/components';
import { openSite } from '@/ui/device';
import { spacing } from '@/ui/theme';
import { day, time } from '@/ui/words';

export default function MoreScreen() {
  const { setSide } = useSession();
  const clubs = useGet<MyClub[]>('/api/v1/clubs', { keep: true });
  const demos = useGet<StaffDemo[]>('/api/v1/coach/demos', { keep: true });
  const now = new Date().toISOString();
  const show = (demo: StaffDemo) => (
    <Row
      key={demo.id}
      title={demo.player.fullName}
      detail={`${day(demo.scheduledAt)}, ${time(demo.scheduledAt)}`}
      right={
        demo.status === 'NO_SHOW' ? (
          <Tag label="Did not come" />
        ) : demo.feedbackRecorded ? (
          <Tag label="Written up" tone="good" />
        ) : demo.scheduledAt < now ? (
          <Tag label="To write up" tone="warn" />
        ) : undefined
      }
      onPress={() => router.push({ pathname: '/demo-notes/[demoId]', params: { demoId: demo.id } })}
    />
  );
  const coming = (demos.data ?? []).filter((demo) => demo.scheduledAt >= now);
  const past = (demos.data ?? []).filter((demo) => demo.scheduledAt < now).reverse();

  return (
    <Screen>
      <Load of={clubs}>
        {(list) =>
          list.map((club) => (
            <Card key={club.id} title={club.name}>
              <Row
                title="Check a parent’s ID"
                detail="Type in the code they show you"
                onPress={() => router.push({ pathname: '/id-check/[clubId]', params: { clubId: club.id } })}
              />
              <Row
                title={club.access === 'OWNER' ? 'Run the club' : 'Club pages'}
                detail={
                  club.access === 'OWNER' ? 'Members, fees, figures and settings, on the web site' : 'Move or add sessions, on the web site'
                }
                onPress={() => void openSite(`/club/${club.id}`)}
              />
            </Card>
          ))
        }
      </Load>
      {(coming.length > 0 || past.length > 0) && (
        <Card title="Demos">
          {coming.map(show)}
          {past.length > 0 && <Fold label="Past demos">{past.map(show)}</Fold>}
        </Card>
      )}
      <Card>
        <Row title="Your account" detail="Name, password, notifications, sign out" onPress={() => router.push('/account')} />
      </Card>
      <View style={{ marginTop: spacing.sm }}>
        <Button
          label="Go to your family"
          variant="secondary"
          onPress={() => {
            setSide('FAMILY');
            router.replace('/(member)/home');
          }}
        />
      </View>
    </Screen>
  );
}
