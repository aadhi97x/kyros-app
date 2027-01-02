import { router } from 'expo-router';
import type { CoachSession } from '@/api/types';
import { Row, Tag } from './components';
import { plural, time } from './words';

export function SessionRow({ session }: { session: CoachSession }) {
  const expected = session.roster.filter((player) => player.expected).length;
  const over = new Date(session.endsAt) < new Date();
  const closed = session.marksCloseAt !== null && new Date(session.marksCloseAt) < new Date();
  const tag =
    session.status === 'CANCELLED' ? (
      <Tag label="Called off" tone="bad" />
    ) : session.attendanceComplete ? (
      <Tag label="Marked" tone="good" />
    ) : over && expected > 0 && !closed ? (
      <Tag label="Not marked" tone="warn" />
    ) : undefined;
  return (
    <Row
      title={`${time(session.startsAt)}, ${session.batch.name}`}
      detail={`${session.centre.name}, ${plural(expected, 'player')}${session.syllabusModule ? `\n${session.syllabusModule}` : ''}`}
      right={tag}
      onPress={() => router.push({ pathname: '/session/[sessionId]', params: { sessionId: session.id } })}
    />
  );
}
