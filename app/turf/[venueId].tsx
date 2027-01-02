import { useState } from 'react';
import { Image, ScrollView, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { api } from '@/api/client';
import { useAction, useGet } from '@/api/use';
import type { MyClub, VenueDetail } from '@/api/types';
import { useSession } from '@/state/session';
import { Button, Card, Chip, Chips, Empty, LinkText, Load, Problem, Screen, Stars, Tag } from '@/ui/components';
import { showOnMap } from '@/ui/device';
import { WriteReview } from '@/ui/review';
import { radius, s, spacing } from '@/ui/theme';
import { addDays, date, dayKey, inr, plural, say, span, SURFACES, time, when } from '@/ui/words';

type Slot = VenueDetail['slots'][number];

export default function TurfScreen() {
  const params = useLocalSearchParams<{ venueId: string; day?: string }>();
  const [day, setDay] = useState(params.day && params.day >= dayKey() ? params.day : dayKey());
  const venue = useGet<VenueDetail>(`/api/v1/venues/${params.venueId}`, { query: { day } });
  const { account } = useSession();
  const clubs = useGet<MyClub[]>(account ? '/api/v1/clubs' : null);
  const owned = (clubs.data ?? []).filter((club) => club.access === 'OWNER');

  // The turf stays on screen while another day loads.
  const [shown, setShown] = useState<VenueDetail>();
  if (venue.data && venue.data !== shown) setShown(venue.data);

  return (
    <Screen>
      {shown ? (
        <Turf
          key={shown.id}
          venue={shown}
          day={day}
          setDay={setDay}
          loading={venue.data === undefined}
          clubs={owned}
        />
      ) : (
        <Load of={venue}>{() => null}</Load>
      )}
    </Screen>
  );
}

function Turf({
  venue,
  day,
  setDay,
  loading,
  clubs,
}: {
  venue: VenueDetail;
  day: string;
  setDay: (day: string) => void;
  loading: boolean;
  clubs: MyClub[];
}) {
  const { account } = useSession();
  const [chosen, setChosen] = useState<Slot[]>([]);
  const [clubId, setClubId] = useState<string | null>(null);
  const first = chosen[0];
  const last = chosen.at(-1);
  const hours = first && last ? (Date.parse(last.endsAt) - Date.parse(first.startsAt)) / 3_600_000 : 0;

  const book = useAction(
    () =>
      api.post<{ id: string }>('/api/v1/bookings', {
        venueId: venue.id,
        startsAt: first!.startsAt,
        endsAt: last!.endsAt,
        ...(clubId ? { clubId } : {}),
      }),
    ({ id }) => {
      setChosen([]);
      router.push({ pathname: '/pay', params: { bookingId: id } });
    },
  );

  const tap = (slot: Slot) => {
    if (chosen.includes(slot)) return setChosen(chosen.slice(0, chosen.indexOf(slot)));
    if (last && slot.startsAt === last.endsAt) return setChosen([...chosen, slot]);
    setChosen([slot]);
  };
  const days = Array.from({ length: venue.bookingWindowDays + 1 }, (_, index) => addDays(dayKey(), index));
  const now = new Date().toISOString();
  const coming = venue.slots.filter((slot) => slot.startsAt > now);
  const free = coming.filter((slot) => slot.free);

  return (
    <>
      {venue.photos.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {venue.photos.map((photo) => (
            <Image key={photo} source={{ uri: photo }} style={{ width: 300, height: 180, borderRadius: radius.md }} />
          ))}
        </ScrollView>
      )}
      <Text style={s.h1}>{venue.name}</Text>
      <LinkText onPress={() => showOnMap(venue)}>{`${venue.address}, ${venue.city}`}</LinkText>
      <Text style={s.body}>
        {[
          `${inr(venue.hourlyRatePaise)} an hour`,
          say(SURFACES, venue.surface),
          venue.sizeLabel,
          venue.ratingCount > 0 && `★ ${venue.rating.toFixed(1)} (${venue.ratingCount})`,
        ]
          .filter(Boolean)
          .join(', ')}
      </Text>
      {venue.description && <Text style={s.body}>{venue.description}</Text>}
      {venue.amenities.length > 0 && (
        <View style={s.wrap}>
          {venue.amenities.map((amenity) => (
            <Tag key={amenity} label={amenity} />
          ))}
        </View>
      )}

      <Card title="Book">
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          {days.map((key) => (
            <Chip
              key={key}
              label={when(`${key}T06:30:00Z`)}
              on={key === day}
              onPress={() => {
                setChosen([]);
                setDay(key);
              }}
            />
          ))}
        </ScrollView>
        {loading ? (
          <Text style={s.muted}>Looking for free times</Text>
        ) : free.length === 0 ? (
          <Empty>Nothing is free that day.</Empty>
        ) : (
          <View style={s.wrap}>
            {coming.map((slot) => (
              <Chip key={slot.startsAt} label={time(slot.startsAt)} on={chosen.includes(slot)} disabled={!slot.free} onPress={() => tap(slot)} />
            ))}
          </View>
        )}
        <Text style={s.muted}>
          {chosen.length === 0
            ? `Each slot is ${venue.slotMinutes} minutes. Choose the next one too to play longer.`
            : `${span(first!.startsAt, last!.endsAt)}, ${inr(Math.round(venue.hourlyRatePaise * hours))}`}
        </Text>
        {chosen.length > 0 && clubs.length > 0 && (
          <Chips
            label="Who is it for?"
            options={[{ value: '', label: 'Me' }, ...clubs.map((club) => ({ value: club.id, label: club.name }))]}
            value={clubId ?? ''}
            onChange={(value) => setClubId(value || null)}
          />
        )}
        <Problem>{book.error}</Problem>
        {account ? (
          <Button label="Book" onPress={() => book.run()} loading={book.busy} disabled={chosen.length === 0} />
        ) : (
          <Button
            label="Sign in to book"
            onPress={() => router.push({ pathname: '/(auth)/sign-in', params: { next: `/turf/${venue.id}?day=${day}` } })}
          />
        )}
        <Text style={s.muted}>
          {venue.cancellationHours > 0
            ? `Your money back if you cancel ${plural(venue.cancellationHours, 'hour')} before.`
            : 'Your money back if you cancel before it starts.'}
          {!venue.autoConfirm && ' If you pay at the ground, the turf confirms the booking first.'}
        </Text>
      </Card>

      {(venue.reviews.length > 0 || account) && (
        <Card title="Reviews">
          {venue.reviews.length === 0 && <Empty>No reviews yet.</Empty>}
          {venue.reviews.map((review) => (
            <View key={review.id} style={{ gap: 2, paddingVertical: spacing.xs }}>
              <Stars value={review.rating} size={16} />
              {review.comment && <Text style={s.body}>{review.comment}</Text>}
              <Text style={s.muted}>
                {review.authorName}, {date(review.createdAt)}
              </Text>
            </View>
          ))}
          {account && <WriteReview path={`/api/v1/venues/${venue.id}/reviews`} />}
        </Card>
      )}
    </>
  );
}
