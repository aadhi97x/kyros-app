import { useState } from 'react';
import { Text } from 'react-native';
import { api } from '@/api/client';
import { useAction } from '@/api/use';
import { Button, Field, Fold, Problem, Stars } from './components';
import { s } from './theme';

export function WriteReview({ path, mine }: { path: string; mine?: { rating: number; comment: string | null } }) {
  const [rating, setRating] = useState(mine?.rating ?? 0);
  const [comment, setComment] = useState(mine?.comment ?? '');
  const save = useAction(() => api.put(path, { rating, comment }));
  return (
    <Fold label={mine ? 'Change your review' : 'Write a review'}>
      <Stars value={rating} onChange={setRating} />
      <Field label="What was it like?" value={comment} onChangeText={setComment} multiline maxLength={1000} />
      <Problem>{save.error}</Problem>
      {save.result !== undefined && <Text style={s.muted}>Saved.</Text>}
      <Button label="Save review" onPress={() => save.run()} loading={save.busy} disabled={rating === 0} />
    </Fold>
  );
}
