import { View } from 'react-native';
import { colors } from './theme';

/** The Kyros mark: a centre circle on the halfway line. */
export function Logo({ size = 56 }: { size?: number }) {
  const line = size * 0.075;
  return (
    <View
      accessibilityLabel="Kyros"
      style={{ width: size, height: size, borderRadius: size / 4, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}
    >
      <View style={{ position: 'absolute', width: line, height: size * 0.79, backgroundColor: '#ffffff' }} />
      <View style={{ width: size * 0.49, height: size * 0.49, borderRadius: size, borderWidth: line, borderColor: '#ffffff' }} />
    </View>
  );
}
