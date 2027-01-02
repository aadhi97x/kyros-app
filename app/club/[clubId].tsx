import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useGet } from '@/api/use';
import type { ClubBatch, ClubDetail, ClubReviews } from '@/api/types';
import { Avatar, Button, Card, Empty, LinkText, Load, Row, Screen, Stars, Tag } from '@/ui/components';
import { callNumber, showOnMap, whatsApp } from '@/ui/device';
import { WriteReview } from '@/ui/review';
import { s, spacing } from '@/ui/theme';
import { BILLING, date, inr, LEVELS, plural, say, timetable } from '@/ui/words';

export default function ClubScreen() {
  const { clubId } = useLocalSearchParams<{ clubId: string }>();
  const club = useGet<ClubDetail>(`/api/v1/clubs/${clubId}`);
  return (
    <Screen>
      <Load of={club}>{(data) => <Club club={data} />}</Load>
    </Screen>
  );
}

function Club({ club }: { club: ClubDetail }) {
  const join = (batchId?: string) =>
    router.push({ pathname: '/join/[clubId]', params: { clubId: club.id, ...(batchId ? { batchId } : {}) } });
  const { demoEnabled, demoRequiredBeforeEnrollment, demoFeePaise, memberPicksBatch } = club.config;

  return (
    <>
      <View style={[s.row, { gap: spacing.md }]}>
        <Avatar name={club.name} url={club.logoUrl} size={60} />
        <View style={s.grow}>
          <Text style={s.h1}>{club.name}</Text>
          <Text style={s.muted}>
            {[...new Set(club.centres.map((centre) => centre.city))].join(', ')}
            {club.ratingCount > 0 && `  ★ ${club.rating.toFixed(1)} (${club.ratingCount})`}
          </Text>
        </View>
      </View>
      {club.description && <Text style={s.body}>{club.description}</Text>}

      {(!demoEnabled || !demoRequiredBeforeEnrollment) && <Button label="Join this club" onPress={() => join()} />}
      {demoEnabled && (
        <Button
          label={demoFeePaise ? `Book a demo session, ${inr(demoFeePaise)}` : 'Book a free demo session'}
          variant={demoRequiredBeforeEnrollment ? 'primary' : 'secondary'}
          onPress={() => router.push({ pathname: '/demo/[clubId]', params: { clubId: club.id } })}
        />
      )}
      {club.contactPhone && (
        <View style={[s.row, { gap: spacing.xl }]}>
          <LinkText onPress={() => callNumber(club.contactPhone!)}>{`Call ${club.contactPhone}`}</LinkText>
          <LinkText onPress={() => whatsApp(club.contactPhone!)}>WhatsApp</LinkText>
        </View>
      )}

      <Text style={[s.h2, { marginTop: spacing.sm }]}>Batches</Text>
      {club.batches.length === 0 && <Empty>No batches are open at the moment.</Empty>}
      {club.batches.map((batch) => (
        <Batch key={batch.id} batch={batch} onJoin={memberPicksBatch && !demoRequiredBeforeEnrollment ? () => join(batch.id) : undefined} />
      ))}

      <Card title={club.centres.length > 1 ? 'Grounds' : 'Ground'}>
        {club.centres.map((centre) => (
          <Row
            key={centre.id}
            title={centre.name}
            detail={`${centre.address}, ${centre.city}${centre.amenities.length ? `\n${centre.amenities.join(', ')}` : ''}`}
            onPress={() => showOnMap(centre)}
          />
        ))}
      </Card>

      <Rules club={club} />
      <Reviews clubId={club.id} />
    </>
  );
}

function Batch({ batch, onJoin }: { batch: ClubBatch; onJoin?: () => void }) {
  return (
    <Card>
      <View style={s.rowBetween}>
        <Text style={[s.h3, s.grow]}>{batch.name}</Text>
        <Tag label={batch.spotsLeft > 0 ? `${plural(batch.spotsLeft, 'place')} left` : 'Full'} tone={batch.spotsLeft > 0 ? 'good' : 'warn'} />
      </View>
      <Text style={s.body}>{timetable(batch.schedule)}</Text>
      <Text style={s.muted}>
        Ages {batch.minAge} to {batch.maxAge}, {say(LEVELS, batch.skillLevel).toLowerCase()}, {batch.centre.name}
      </Text>
      {batch.coach && (
        <Text style={s.muted}>
          Coach {batch.coach.name}
          {batch.coach.qualification && `, ${batch.coach.qualification}`}
        </Text>
      )}
      {batch.entryRules && <Text style={s.muted}>{batch.entryRules}</Text>}
      {batch.packages.map((pkg) => (
        <View key={pkg.id} style={{ paddingTop: spacing.xs }}>
          <View style={s.rowBetween}>
            <Text style={[s.body, s.grow, { fontWeight: '600' }]}>{pkg.tierName}</Text>
            <Text style={s.body}>
              {inr(pkg.pricePaise)} {say(BILLING, pkg.billingType)}
            </Text>
          </View>
          {(pkg.description || pkg.inclusions.length > 0) && (
            <Text style={s.muted}>{[pkg.description, ...pkg.inclusions].filter(Boolean).join(', ')}</Text>
          )}
          {pkg.registrationFeePaise > 0 && <Text style={s.muted}>{inr(pkg.registrationFeePaise)} once, to register</Text>}
        </View>
      ))}
      {onJoin && <Button small variant="secondary" label={batch.spotsLeft > 0 ? 'Join this batch' : 'Join the waitlist'} onPress={onJoin} />}
    </Card>
  );
}

/** The club's own rules, in words, before anybody pays. */
function Rules({ club: { config } }: { club: ClubDetail }) {
  const lines = [
    config.partPaymentAllowed && `The first fee can be paid in ${config.partPaymentSplits} parts.`,
    config.pauseAllowed
      ? `A membership can be paused for at least ${plural(config.pauseMinDays, 'day')}, up to ${plural(config.pauseMaxDaysPerYear, 'day')} a year.`
      : 'Memberships cannot be paused.',
    config.cancellationNoticeDays > 0
      ? `Leaving takes ${plural(config.cancellationNoticeDays, 'day')} of notice.`
      : 'You can leave at any time.',
    config.refundIfNeverAttended &&
      `You get your money back if you have not trained and leave within ${plural(config.neverAttendedWindowDays, 'day')}.`,
    config.approvalRequired && 'The club looks at each new player before they start.',
  ].filter((line): line is string => Boolean(line));
  return (
    <Card title="Good to know">
      {lines.map((line) => (
        <Text key={line} style={s.body}>
          {line}
        </Text>
      ))}
    </Card>
  );
}

function Reviews({ clubId }: { clubId: string }) {
  const reviews = useGet<ClubReviews>(`/api/v1/clubs/${clubId}/reviews`);
  return (
    <Load of={reviews}>
      {({ reviews: list, canReview }) =>
        list.length === 0 && !canReview ? null : (
          <Card title="Reviews">
            {list.map((review) => (
              <View key={review.id} style={{ gap: 2, paddingVertical: spacing.xs }}>
                <Stars value={review.rating} size={16} />
                {review.comment && <Text style={s.body}>{review.comment}</Text>}
                <Text style={s.muted}>
                  {review.mine ? 'You' : review.authorName}, {date(review.createdAt)}
                </Text>
              </View>
            ))}
            {canReview && <WriteReview path={`/api/v1/clubs/${clubId}/reviews`} mine={list.find((review) => review.mine)} />}
          </Card>
        )
      }
    </Load>
  );
}
