import { Card, Empty, Load, Screen } from '@/ui/components';
import { SessionRow } from '@/ui/session-row';
import { useSessions } from '@/ui/sessions';
import { dayKey, when } from '@/ui/words';

export default function ScheduleScreen() {
  const sessions = useSessions();
  return (
    <Screen>
      <Load of={sessions}>
        {(all) => {
          const days = [...new Set(all.map((session) => dayKey(session.startsAt)))].filter((key) => key >= dayKey());
          if (days.length === 0) return <Empty>No training is planned.</Empty>;
          return days.map((key) => {
            const these = all.filter((session) => dayKey(session.startsAt) === key);
            return (
              <Card key={key} title={when(these[0]!.startsAt)}>
                {these.map((session) => (
                  <SessionRow key={session.id} session={session} />
                ))}
              </Card>
            );
          });
        }}
      </Load>
    </Screen>
  );
}
