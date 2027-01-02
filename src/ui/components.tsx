import { useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  Switch,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { Stack } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQueryClient, type UseQueryResult } from '@tanstack/react-query';
import { said } from '@/api/use';
import { colors, radius, s, spacing, tones, type Tone } from './theme';
import { RATINGS } from './words';

export type IconName = React.ComponentProps<typeof Ionicons>['name'];
export const Icon = ({ name, size = 22, color = colors.textMuted }: { name: IconName; size?: number; color?: string }) => (
  <Ionicons name={name} size={size} color={color} />
);

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

/** A scrolling screen. Pulling down loads everything on it again. */
export function Screen({ title, children }: { title?: string; children: ReactNode }) {
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const refresh = async () => {
    setRefreshing(true);
    await queryClient.refetchQueries({ type: 'active' }).catch(() => undefined);
    setRefreshing(false);
  };
  return (
    <ScrollView
      style={s.screen}
      contentContainerStyle={s.content}
      // Without this, the first tap on a button only closes the keyboard.
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.accentText} colors={[colors.accent]} />
      }
    >
      {title !== undefined && <Stack.Screen options={{ title }} />}
      {children}
    </ScrollView>
  );
}

export function Card({ title, children, style }: { title?: string; children: ReactNode; style?: ViewStyle }) {
  return (
    <View style={[s.card, style]}>
      {title && <Text style={s.h2}>{title}</Text>}
      {children}
    </View>
  );
}

/** Shows what came back, a spinner until then, and a way to try again. */
export function Load<T>({ of, children }: { of: UseQueryResult<T>; children: (data: T) => ReactNode }) {
  if (of.data !== undefined) return <>{children(of.data)}</>;
  if (of.isError) {
    return (
      <Card>
        <Text style={s.body}>{said(of.error)}</Text>
        <Button label="Try again" variant="secondary" onPress={() => void of.refetch()} loading={of.isFetching} />
      </Card>
    );
  }
  return <Loading />;
}

export function Loading({ label }: { label?: string }) {
  return (
    <View style={{ padding: spacing.xxl, alignItems: 'center', gap: spacing.md }}>
      <ActivityIndicator color={colors.accentText} accessibilityLabel={label ?? 'Loading'} />
      {label && <Text style={s.muted}>{label}</Text>}
    </View>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <Text style={[s.muted, { paddingVertical: spacing.sm }]}>{children}</Text>;
}

/** A line in a list that opens something. */
export function Row({
  title,
  detail,
  right,
  left,
  onPress,
}: {
  title: string;
  detail?: string | null;
  right?: ReactNode;
  left?: ReactNode;
  onPress?: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={onPress ? 'button' : undefined}
      onPress={onPress}
      disabled={!onPress}
      style={({ pressed }) => [s.row, { gap: spacing.md, paddingVertical: spacing.sm, opacity: pressed ? 0.6 : 1 }]}
    >
      {left}
      <View style={s.grow}>
        <Text style={s.h3}>{title}</Text>
        {detail ? <Text style={s.muted}>{detail}</Text> : null}
      </View>
      {typeof right === 'string' ? <Text style={s.h3}>{right}</Text> : right}
      {onPress && <Icon name="chevron-forward" size={18} />}
    </Pressable>
  );
}

/** The same, standing on its own as a card. */
export function CardRow(props: React.ComponentProps<typeof Row>) {
  return (
    <View style={[s.card, { paddingVertical: spacing.sm }]}>
      <Row {...props} />
    </View>
  );
}

/** Something to open on demand, such as a form. */
export function Fold({ label, children, danger }: { label: string; children: ReactNode; danger?: boolean }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: spacing.md }}>
      <Pressable accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)} style={[s.rowBetween, { paddingVertical: spacing.sm }]}>
        <Text style={[s.link, danger && { color: colors.bad }]}>{label}</Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} size={18} />
      </Pressable>
      {open && children}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Small things
// ---------------------------------------------------------------------------

export function Button({
  label,
  onPress,
  variant = 'primary',
  disabled,
  loading,
  small,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: ViewStyle;
}) {
  const primary = variant === 'primary';
  const color = primary ? colors.onAccent : variant === 'danger' ? colors.bad : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        {
          backgroundColor: primary ? colors.accent : colors.surface,
          borderRadius: radius.sm,
          minHeight: small ? 40 : 50,
          paddingHorizontal: small ? spacing.md : spacing.lg,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: primary ? colors.accent : colors.border,
          opacity: disabled ? 0.45 : pressed ? 0.75 : 1,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={color} />
      ) : (
        <Text style={{ color, fontWeight: '600', fontSize: small ? 14 : 16 }}>{label}</Text>
      )}
    </Pressable>
  );
}

export function LinkText({ children, onPress }: { children: ReactNode; onPress: () => void }) {
  return (
    <Text accessibilityRole="link" onPress={onPress} style={s.link}>
      {children}
    </Text>
  );
}

export function Tag({ label, tone = 'plain' }: { label: string; tone?: Tone }) {
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        backgroundColor: tones[tone].background,
        borderRadius: 7,
        paddingHorizontal: spacing.sm,
        paddingVertical: 3,
      }}
    >
      <Text style={{ color: tones[tone].text, fontSize: 13, fontWeight: '600' }}>{label}</Text>
    </View>
  );
}

/** What went wrong, next to the button that was pressed. */
export function Problem({ children }: { children?: string | null }) {
  if (!children) return null;
  return (
    <Text accessibilityRole="alert" style={{ color: colors.bad, fontSize: 15, lineHeight: 21 }}>
      {children}
    </Text>
  );
}

/** Something the person should see before anything else on the screen. */
export function Notice({ tone = 'warn', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <View style={{ backgroundColor: tones[tone].background, borderRadius: radius.sm, padding: spacing.md, gap: spacing.xs }}>
      {typeof children === 'string' ? (
        <Text style={{ color: tones[tone].text, fontSize: 15, lineHeight: 21 }}>{children}</Text>
      ) : (
        children
      )}
    </View>
  );
}

export function Avatar({ name, url, size = 44 }: { name: string; url?: string | null; size?: number }) {
  const shape = { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.surfaceAlt };
  if (url) return <Image source={{ uri: url }} style={shape} accessibilityIgnoresInvertColors />;
  const initials = name.split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('');
  return (
    <View style={[shape, { alignItems: 'center', justifyContent: 'center' }]} accessibilityElementsHidden>
      <Text style={{ color: colors.textMuted, fontWeight: '700', fontSize: size * 0.36 }}>{initials}</Text>
    </View>
  );
}

export function Stars({ value, onChange, size = 30 }: { value: number; onChange?: (value: number) => void; size?: number }) {
  return (
    <View style={s.row} accessibilityLabel={onChange ? undefined : `${value} of 5`}>
      {[1, 2, 3, 4, 5].map((star) => {
        const icon = <Icon name={star <= value ? 'star' : 'star-outline'} size={size} color={colors.accentText} />;
        return onChange ? (
          <Pressable key={star} accessibilityRole="button" accessibilityLabel={`${star} of 5`} onPress={() => onChange(star)} hitSlop={6}>
            {icon}
          </Pressable>
        ) : (
          <View key={star}>{icon}</View>
        );
      })}
    </View>
  );
}

/** Ratings of each skill, as shown to families and staff. */
export function Ratings({ ratings }: { ratings: Record<string, number> }) {
  return (
    <View style={{ gap: spacing.sm }}>
      {Object.entries(ratings).map(([skill, rating]) => (
        <View key={skill} style={{ gap: spacing.xs }}>
          <View style={s.rowBetween}>
            <Text style={s.body}>{skill}</Text>
            <Text style={s.muted}>{RATINGS[rating - 1]}</Text>
          </View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.surfaceAlt }}>
            <View style={{ height: 6, borderRadius: 3, width: `${rating * 20}%`, backgroundColor: colors.accent }} />
          </View>
        </View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Entering things
// ---------------------------------------------------------------------------

export function Field({ label, hint, style, ...input }: TextInputProps & { label: string; hint?: string }) {
  return (
    <View>
      <Text style={s.label}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.textMuted}
        {...input}
        style={[s.input, input.multiline && { minHeight: 96, textAlignVertical: 'top' }, style]}
      />
      {hint && <Text style={[s.muted, { marginTop: spacing.xs }]}>{hint}</Text>}
    </View>
  );
}

interface Choice<V> {
  value: V;
  label: string;
}

/** Pick one. Pressing the chosen one again clears it when `clearable`. */
export function Chips<V extends string | number>({
  label,
  options,
  value,
  onChange,
  clearable,
}: {
  label?: string;
  options: Array<Choice<V>>;
  value: V | null | undefined;
  onChange: (value: V | null) => void;
  clearable?: boolean;
}) {
  return (
    <View>
      {label && <Text style={s.label}>{label}</Text>}
      <View style={s.wrap}>
        {options.map((option) => (
          <Chip
            key={option.value}
            label={option.label}
            on={option.value === value}
            onPress={() => onChange(clearable && option.value === value ? null : option.value)}
          />
        ))}
      </View>
    </View>
  );
}

/** Pick any number. */
export function ManyChips<V extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label?: string;
  options: Array<Choice<V>>;
  value: V[];
  onChange: (value: V[]) => void;
}) {
  return (
    <View>
      {label && <Text style={s.label}>{label}</Text>}
      <View style={s.wrap}>
        {options.map((option) => {
          const on = value.includes(option.value);
          return (
            <Chip
              key={option.value}
              label={option.label}
              on={on}
              onPress={() => onChange(on ? value.filter((item) => item !== option.value) : [...value, option.value])}
            />
          );
        })}
      </View>
    </View>
  );
}

export function Chip({ label, on, onPress, disabled }: { label: string; on: boolean; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: on, disabled }}
      onPress={onPress}
      disabled={disabled}
      style={{
        minHeight: 40,
        justifyContent: 'center',
        paddingHorizontal: spacing.md,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: on ? colors.accent : colors.border,
        backgroundColor: on ? colors.accent : colors.surface,
        opacity: disabled ? 0.4 : 1,
      }}
    >
      <Text
        style={{
          color: on ? colors.onAccent : colors.text,
          fontSize: 15,
          fontWeight: '500',
          textDecorationLine: disabled ? 'line-through' : 'none',
        }}
      >
        {label}
      </Text>
    </Pressable>
  );
}

/** Typed rather than spun: a birthday is years away from today. */
export function DateField({ label, value, onChange, hint }: { label: string; value: string; onChange: (key: string) => void; hint?: string }) {
  const [year = '', month = '', dayOfMonth = ''] = value.split('-');
  const set = (next: { y?: string; m?: string; d?: string }) =>
    onChange([next.y ?? year, next.m ?? month, next.d ?? dayOfMonth].join('-'));
  const box = (name: string, part: string, max: number, change: (text: string) => void, width: number) => (
    <TextInput
      accessibilityLabel={`${label}, ${name.toLowerCase()}`}
      placeholder={name}
      placeholderTextColor={colors.textMuted}
      value={part}
      onChangeText={(text) => change(text.replace(/\D/g, ''))}
      keyboardType="number-pad"
      maxLength={max}
      style={[s.input, { width, textAlign: 'center' }]}
    />
  );
  return (
    <View>
      <Text style={s.label}>{label}</Text>
      <View style={s.row}>
        {box('Day', dayOfMonth, 2, (d) => set({ d }), 72)}
        {box('Month', month, 2, (m) => set({ m }), 80)}
        {box('Year', year, 4, (y) => set({ y }), 92)}
      </View>
      {hint && <Text style={[s.muted, { marginTop: spacing.xs }]}>{hint}</Text>}
    </View>
  );
}

/** What `DateField` holds as 2027-01-02, or null when it is not a real date. */
export function realDate(value: string): string | null {
  const [year = '', month = '', dayOfMonth = ''] = value.split('-');
  if (year.length !== 4 || !month || !dayOfMonth) return null;
  const key = `${year}-${month.padStart(2, '0')}-${dayOfMonth.padStart(2, '0')}`;
  const at = new Date(`${key}T00:00:00Z`);
  return !Number.isNaN(at.getTime()) && at.toISOString().startsWith(key) ? key : null;
}

/** Asks before something that is hard to undo. */
export function confirm(title: string, message: string, action: string, go: () => void): void {
  if (Platform.OS === 'web') {
    if (globalThis.confirm(`${title}\n\n${message}`)) go();
    return;
  }
  Alert.alert(title, message, [
    { text: 'Go back', style: 'cancel' },
    { text: action, style: 'destructive', onPress: go },
  ]);
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (on: boolean) => void }) {
  // The browser's version has its own name for the colour of the knob when on.
  const web = { activeThumbColor: '#ffffff' } as object;
  return (
    <Switch
      accessibilityLabel={label}
      value={value}
      onValueChange={onChange}
      trackColor={{ true: colors.accent, false: colors.border }}
      thumbColor="#ffffff"
      {...(Platform.OS === 'web' ? web : {})}
    />
  );
}
