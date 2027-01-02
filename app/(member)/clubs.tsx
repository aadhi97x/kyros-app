import { useDeferredValue, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useAction, useGet } from '@/api/use';
import type { CatalogCard, PlayerProfile } from '@/api/types';
import { Avatar, Button, Card, Chips, Empty, Field, Fold, Load, ManyChips, Problem, Row, Screen, Tag } from '@/ui/components';
import { whereAmI } from '@/ui/device';
import { s } from '@/ui/theme';
import { BATCH_TYPES, BILLING, choices, DAYS, inr, LEVELS, MODES, plural, say, timetable } from '@/ui/words';

const PRICES = [1000, 2000, 3000, 5000].map((rupees) => ({ value: rupees * 100, label: `Up to ${inr(rupees * 100)}` }));
const TIMES = [
  { value: 'morning', label: 'Before noon' },
  { value: 'afternoon', label: 'Noon to 5 pm' },
  { value: 'evening', label: 'After 5 pm' },
];
const HOURS: Record<string, { startAfterMinute?: number; startBeforeMinute?: number }> = {
  morning: { startBeforeMinute: 719 },
  afternoon: { startAfterMinute: 720, startBeforeMinute: 1019 },
  evening: { startAfterMinute: 1020 },
};
const SORTS = [
  { value: 'PRICE_ASC', label: 'Lowest fee' },
  { value: 'RATING', label: 'Best rated' },
];

export default function ClubsScreen() {
  const [text, setText] = useState('');
  const q = useDeferredValue(text.trim());
  const [place, setPlace] = useState<{ latitude: number; longitude: number } | null>(null);
  const near = useAction(whereAmI, setPlace);
  const [age, setAge] = useState<number | null>(null);
  const [mode, setMode] = useState<string | null>(null);
  const [level, setLevel] = useState<string | null>(null);
  const [type, setType] = useState<string | null>(null);
  const [days, setDays] = useState<number[]>([]);
  const [hours, setHours] = useState<string | null>(null);
  const [price, setPrice] = useState<number | null>(null);
  const [sort, setSort] = useState<string | null>(null);
  const [space, setSpace] = useState<string | null>(null);

  const players = useGet<PlayerProfile[]>('/api/v1/players', { keep: true });
  const found = useGet<CatalogCard[]>('/api/v1/catalog', {
    query: {
      q,
      lat: place?.latitude,
      lng: place?.longitude,
      radiusKm: place ? 30 : undefined,
      age,
      mode,
      skillLevel: level,
      batchType: type,
      days: days.join(','),
      maxPricePaise: price,
      hasSpace: space ? true : undefined,
      sort: sort ?? (place ? 'DISTANCE' : undefined),
      ...(hours ? HOURS[hours] : {}),
    },
  });
  const used = [age, mode, level, type, hours, price, sort, space].filter((value) => value !== null).length + (days.length ? 1 : 0);

  return (
    <Screen>
      <Field label="Search" value={text} onChangeText={setText} placeholder="Club, area or city" autoCorrect={false} returnKeyType="search" />
      <Button
        small
        variant="secondary"
        label={place ? 'Show clubs everywhere' : 'Near me'}
        loading={near.busy}
        onPress={() => (place ? setPlace(null) : near.run())}
      />
      <Problem>{near.error}</Problem>
      <Fold label={used ? `Filters (${used})` : 'Filters'}>
        {(players.data?.length ?? 0) > 0 && (
          <Chips
            label="Right age for"
            options={[...new Map(players.data!.map((player) => [player.ageYears, { value: player.ageYears, label: player.fullName }])).values()]}
            value={age}
            onChange={setAge}
            clearable
          />
        )}
        <ManyChips label="Days" options={DAYS.map((label, value) => ({ value, label }))} value={days} onChange={setDays} />
        <Chips label="Time" options={TIMES} value={hours} onChange={setHours} clearable />
        <Chips label="Training" options={choices(MODES)} value={mode} onChange={setMode} clearable />
        <Chips label="Level" options={choices(LEVELS)} value={level} onChange={setLevel} clearable />
        <Chips label="Kind of batch" options={choices(BATCH_TYPES)} value={type} onChange={setType} clearable />
        <Chips label="Fee" options={PRICES} value={price} onChange={setPrice} clearable />
        <Chips label="Places" options={[{ value: 'yes', label: 'Only with places left' }]} value={space} onChange={setSpace} clearable />
        <Chips label="Show first" options={SORTS} value={sort} onChange={setSort} clearable />
      </Fold>

      <Load of={found}>
        {(cards) => {
          const clubs = [...new Map(cards.map((card) => [card.clubId, cards.filter(({ clubId }) => clubId === card.clubId)])).values()];
          if (clubs.length === 0) return <Empty>{used || q || place ? 'Nothing matches. Try fewer filters.' : 'No clubs yet.'}</Empty>;
          return clubs.map((batches) => <Club key={batches[0]!.clubId} batches={batches} />);
        }}
      </Load>
    </Screen>
  );
}

function Club({ batches }: { batches: CatalogCard[] }) {
  const club = batches[0]!;
  const open = () => router.push({ pathname: '/club/[clubId]', params: { clubId: club.clubId } });
  return (
    <Card>
      <Row
        title={club.clubName}
        detail={[
          club.city,
          club.distanceKm !== null && `${club.distanceKm.toFixed(1)} km away`,
          club.ratingCount > 0 && `★ ${club.rating.toFixed(1)} (${club.ratingCount})`,
        ]
          .filter(Boolean)
          .join(', ')}
        left={<Avatar name={club.clubName} url={club.clubLogoUrl} />}
        onPress={open}
      />
      {batches.slice(0, 3).map((batch) => (
        <View key={batch.batchId} style={{ gap: 2 }}>
          <View style={s.rowBetween}>
            <Text style={[s.h3, s.grow]}>{batch.batchName}</Text>
            <Tag label={batch.hasSpace ? plural(batch.spotsLeft, 'place') : 'Full'} tone={batch.hasSpace ? 'good' : 'warn'} />
          </View>
          <Text style={s.muted}>
            Ages {batch.minAge} to {batch.maxAge}, {say(LEVELS, batch.skillLevel).toLowerCase()}
            {batch.fromPricePaise !== null && `, from ${inr(batch.fromPricePaise)} ${say(BILLING, batch.billingType)}`}
          </Text>
          <Text style={s.muted}>{timetable(batch.schedule)}</Text>
        </View>
      ))}
      {batches.length > 3 && <Text style={s.muted}>and {plural(batches.length - 3, 'more batch', 'more batches')}</Text>}
    </Card>
  );
}
