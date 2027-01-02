import { Text, View } from 'react-native';
import { Stars } from './components';
import { s } from './theme';
import { RATINGS, SKILLS } from './words';

export function RateSkills({ value, onChange }: { value: Record<string, number>; onChange: (value: Record<string, number>) => void }) {
  return SKILLS.map((skill) => {
    const rating = value[skill] ?? 0;
    return (
      <View key={skill} style={s.rowBetween}>
        <View style={s.grow}>
          <Text style={s.body}>{skill}</Text>
          <Text style={s.muted}>{RATINGS[rating - 1] ?? 'Not rated'}</Text>
        </View>
        <Stars
          size={26}
          value={rating}
          onChange={(stars) => {
            const { [skill]: _, ...others } = value;
            // The same star again takes the rating away.
            onChange(stars === rating ? others : { ...others, [skill]: stars });
          }}
        />
      </View>
    );
  });
}
