import { useState } from 'react';
import { Text } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { api } from '@/api/client';
import { useAction } from '@/api/use';
import { Button, Card, Chips, Field, Notice, Problem, Screen } from '@/ui/components';
import { s } from '@/ui/theme';

const DOCUMENTS = ['Aadhaar', 'PAN', 'Driving licence', 'Passport', 'Voter ID'].map((value) => ({ value, label: value }));
interface People {
  parentName: string;
  playerName: string;
}

/** Staff look at a parent's ID and type in the code the parent reads out. */
export default function IdCheckScreen() {
  const { clubId } = useLocalSearchParams<{ clubId: string }>();
  const path = `/api/v1/clubs/${clubId}/id-check`;
  const [code, setCode] = useState('');
  const [people, setPeople] = useState<People | null>(null);
  const [document, setDocument] = useState<string | null>(null);
  const [done, setDone] = useState<People | null>(null);
  const find = useAction(() => api.get<People>(path, { code }), setPeople);
  const check = useAction(
    () => api.post<People>(path, { code, documentType: document }),
    (who) => {
      setDone(who);
      setPeople(null);
      setCode('');
      setDocument(null);
    },
  );
  return (
    <Screen title="Check a parent’s ID">
      {done && <Notice tone="good">{`${done.parentName}’s permission for ${done.playerName} is recorded.`}</Notice>}
      <Card>
        <Text style={s.body}>The parent opens Kyros, agrees there, and reads out a code. They show you their ID.</Text>
        <Field
          label="Code"
          value={code}
          onChangeText={(text) => {
            setCode(text.replace(/\D/g, ''));
            setPeople(null);
          }}
          keyboardType="number-pad"
          maxLength={6}
          style={{ fontSize: 26, letterSpacing: 6, textAlign: 'center' }}
        />
        <Problem>{find.error}</Problem>
        {!people && <Button label="Find" onPress={() => find.run()} loading={find.busy} disabled={code.length !== 6} />}
      </Card>
      {people && (
        <Card title={people.parentName}>
          <Text style={s.body}>Parent of {people.playerName}. Does the name and the face on the ID match?</Text>
          <Chips label="Which ID did they show?" options={DOCUMENTS} value={document} onChange={setDocument} />
          <Problem>{check.error}</Problem>
          <Button label="It matches" onPress={() => check.run()} loading={check.busy} disabled={!document} />
          <Text style={s.muted}>Do not keep a copy or a photo of the ID.</Text>
        </Card>
      )}
    </Screen>
  );
}
