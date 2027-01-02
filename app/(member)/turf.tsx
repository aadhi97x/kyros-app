import { useDeferredValue, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { api } from '@/api/client';
import { useAction, useGet } from '@/api/use';
import type { Booking, VenueCard } from '@/api/types';
import { Button, Card, confirm, Empty, Field, Fold, LinkText, Load, Notice, Problem, Screen, Tag } from '@/ui/components';
import { showOnMap, whereAmI } from '@/ui/device';
import { radius, s, type Tone } from '@/ui/theme';
import { inr, say, span, SURFACES, time, when } from '@/ui/words';

export default function TurfScreen() {
  const [text, setText] = useState('');
  const q = useDeferredValue(text.trim());
  const [place, setPlace] = useState<{ latitude: number; longitude: number } | null>(null);
  const near = useAction(whereAmI, setPlace);
  const bookings = useGet<Booking[]>('/api/v1/bookings', { keep: true });
  const venues = useGet<VenueCard[]>('/api/v1/venues', { query: { q, lat: place?.latitude, lng: place?.longitude } });

  const now = new Date().toISOString();
  const coming = (bookings.data ?? [])
    .filter((booking) => booking.endsAt > now && ['HELD', 'CONFIRMED'].includes(booking.status))
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const past = (bookings.data ?? []).filter((booking) => !coming.includes(booking));

  return (
    <Screen>
      {coming.map((booking) => (
        <BookingCard key={booking.id} booking={booking} />
      ))}

      <Field label="Find a turf" value={text} onChangeText={setText} placeholder="Name, area or city" autoCorrect={false} returnKeyType="search" />
      <Button
        small
        variant="secondary"
        label={place ? 'Show turfs everywhere' : 'Near me'}
        loading={near.busy}
        onPress={() => (place ? setPlace(null) : near.run())}
      />
      <Problem>{near.error}</Problem>
      <Load of={venues}>
        {(list) =>
          list.length === 0 ? (
            <Empty>{q || place ? 'No turf matches.' : 'No turfs yet.'}</Empty>
          ) : (
            list.map((venue) => (
              <Pressable
                key={venue.id}
                accessibilityRole="button"
                onPress={() => router.push({ pathname: '/turf/[venueId]', params: { venueId: venue.id } })}
                style={({ pressed }) => [s.card, pressed && { opacity: 0.7 }]}
              >
                {venue.photoUrl && (
                  <Image source={{ uri: venue.photoUrl }} style={{ width: '100%', aspectRatio: 16 / 9, borderRadius: radius.sm }} />
                )}
                <View style={s.rowBetween}>
                  <Text style={[s.h2, s.grow]}>{venue.name}</Text>
                  <Text style={s.h3}>{inr(venue.hourlyRatePaise)} an hour</Text>
                </View>
                <Text style={s.muted}>
                  {[
                    venue.city,
                    venue.distanceKm !== null && `${venue.distanceKm.toFixed(1)} km away`,
                    say(SURFACES, venue.surface),
                    venue.sizeLabel,
                    venue.ratingCount > 0 && `★ ${venue.rating.toFixed(1)} (${venue.ratingCount})`,
                  ]
                    .filter(Boolean)
                    .join(', ')}
                </Text>
              </Pressable>
            ))
          )
        }
      </Load>

      {past.length > 0 && (
        <Fold label="Earlier bookings">
          {past.slice(0, 30).map((booking) => (
            <BookingCard key={booking.id} booking={booking} />
          ))}
        </Fold>
      )}
    </Screen>
  );
}

const STATUS: Record<Booking['status'], [string, Tone]> = {
  HELD: ['Not confirmed yet', 'warn'],
  CONFIRMED: ['Booked', 'good'],
  COMPLETED: ['Played', 'plain'],
  CANCELLED: ['Cancelled', 'bad'],
  EXPIRED: ['Ran out', 'plain'],
};

function BookingCard({ booking }: { booking: Booking }) {
  const cancel = useAction(() => api.delete<{ refundPaise: number }>(`/api/v1/bookings/${booking.id}`, {}));
  const [label, tone] = STATUS[booking.status];
  const free = new Date(booking.freeCancelUntil) > new Date();
  return (
    <Card>
      <View style={s.rowBetween}>
        <Text style={[s.h3, s.grow]}>{booking.venue.name}</Text>
        <Tag label={label} tone={tone} />
      </View>
      <Text style={s.body}>
        {when(booking.startsAt)}, {span(booking.startsAt, booking.endsAt)}
      </Text>
      <Text style={s.muted}>
        {inr(booking.amountPaise)}
        {booking.payment === 'PAID' && ', paid'}
        {booking.payment === 'AT_GROUND' && booking.status !== 'CANCELLED' && ', pay at the ground'}
        {booking.payment === 'BEING_CHECKED' && ', payment being checked'}
      </Text>
      {booking.cancellationReason && <Text style={s.muted}>{booking.cancellationReason}</Text>}
      {booking.status === 'HELD' && booking.payment === 'OWED' && booking.holdExpiresAt && (
        <>
          <Notice>{`Kept for you until ${time(booking.holdExpiresAt)}.`}</Notice>
          <Button label="Pay now" onPress={() => router.push({ pathname: '/pay', params: { bookingId: booking.id } })} />
        </>
      )}
      {['HELD', 'CONFIRMED'].includes(booking.status) && (
        <LinkText onPress={() => showOnMap(booking.venue)}>{`${booking.venue.address}, ${booking.venue.city}`}</LinkText>
      )}
      <Problem>{cancel.error}</Problem>
      {booking.canCancel && (
        <Button
          small
          variant="secondary"
          label="Cancel this booking"
          loading={cancel.busy}
          onPress={() =>
            confirm(
              'Cancel this booking?',
              !booking.paid
                ? 'The time becomes free for somebody else.'
                : free
                  ? 'You get your money back.'
                  : 'It is too late for a refund.',
              'Cancel booking',
              () => cancel.run(),
            )
          }
        />
      )}
    </Card>
  );
}
