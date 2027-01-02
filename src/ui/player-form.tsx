import { useState } from 'react';
import { Text, View } from 'react-native';
import { useAction } from '@/api/use';
import type { PlayerDetail } from '@/api/types';
import { Avatar, Button, Chips, DateField, Field, Fold, ManyChips, Problem, realDate } from './components';
import { pickPicture } from './device';
import { s, spacing } from './theme';
import { choices, dayKey, FEET, GENDERS, POSITIONS } from './words';

/** What is known about a player. Only the name and the birthday are asked for. */
export function PlayerForm({ player, action, save }: { player?: PlayerDetail; action: string; save: (input: object) => Promise<unknown> }) {
  const [name, setName] = useState(player?.fullName ?? '');
  const [born, setBorn] = useState(player ? dayKey(player.dateOfBirth) : '');
  const [gender, setGender] = useState<string | null>(player?.gender ?? null);
  const [positions, setPositions] = useState(player?.positions ?? []);
  const [foot, setFoot] = useState<string | null>(player?.preferredFoot ?? null);
  const [height, setHeight] = useState(player?.heightCm?.toString() ?? '');
  const [weight, setWeight] = useState(player?.weightKg?.toString() ?? '');
  const [medical, setMedical] = useState(player?.medicalNotes ?? '');
  const [helper, setHelper] = useState(player?.emergencyName ?? '');
  const [helperPhone, setHelperPhone] = useState(player?.emergencyPhone ?? '');
  const [relation, setRelation] = useState(player?.emergencyRelation ?? '');
  const [photo, setPhoto] = useState<{ file: string; url: string } | null>(null);

  const choose = useAction(() => pickPicture('PLAYER_PHOTO'), (picked) => picked && setPhoto(picked));
  const dateOfBirth = realDate(born);
  const send = useAction(() =>
    save({
      fullName: name.trim(),
      dateOfBirth,
      gender: gender ?? 'UNDISCLOSED',
      positions,
      preferredFoot: foot,
      heightCm: Number(height) || null,
      weightKg: Number(weight) || null,
      medicalNotes: medical.trim() || null,
      emergencyName: helper.trim() || null,
      emergencyPhone: helperPhone.trim() || null,
      emergencyRelation: relation.trim() || null,
      ...(photo ? { photo: photo.file } : {}),
    }),
  );

  return (
    <View style={{ gap: spacing.lg }}>
      <View style={[s.row, { gap: spacing.md }]}>
        <Avatar name={name || '?'} url={photo?.url ?? player?.photoUrl} size={72} />
        <Button small variant="secondary" label={photo || player?.photoUrl ? 'Change photo' : 'Add a photo'} onPress={() => choose.run()} loading={choose.busy} />
      </View>
      <Problem>{choose.error}</Problem>
      <Field label="Full name" value={name} onChangeText={setName} autoCapitalize="words" maxLength={100} />
      <DateField label="Date of birth" value={born} onChange={setBorn} />
      <ManyChips label="Position" options={POSITIONS.map((value) => ({ value, label: value }))} value={positions} onChange={setPositions} />
      <Chips label="Stronger foot" options={choices(FEET)} value={foot} onChange={setFoot} clearable />
      <Field
        label="Health"
        value={medical}
        onChangeText={setMedical}
        placeholder="Asthma, allergies, old injuries"
        hint="For a child, the coach sees this only if you allow it."
        multiline
        maxLength={2000}
      />
      <Text style={s.h3}>In an emergency, call</Text>
      <Field label="Name" value={helper} onChangeText={setHelper} maxLength={100} />
      <Field label="Phone" value={helperPhone} onChangeText={setHelperPhone} keyboardType="phone-pad" maxLength={20} />
      <Field label="Who they are" value={relation} onChangeText={setRelation} placeholder="Mother, uncle, friend" maxLength={50} />
      <Fold label="More">
        <Chips label="Gender" options={choices(GENDERS)} value={gender} onChange={setGender} />
        <Field label="Height in cm" value={height} onChangeText={setHeight} keyboardType="number-pad" maxLength={3} />
        <Field label="Weight in kg" value={weight} onChangeText={setWeight} keyboardType="number-pad" maxLength={3} />
      </Fold>
      <Problem>{send.error}</Problem>
      <Button label={action} onPress={() => send.run()} loading={send.busy} disabled={name.trim().length < 2 || !dateOfBirth} />
    </View>
  );
}
