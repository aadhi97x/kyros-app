import { Appearance, StyleSheet } from 'react-native';

const light = {
  bg: '#f6f8f6',
  surface: '#ffffff',
  surfaceAlt: '#eef2ef',
  border: '#dbe3dd',
  text: '#10201a',
  textMuted: '#5a6b62',
  accent: '#15803d',
  onAccent: '#ffffff',
  accentText: '#15803d',
  goodBg: '#dcfce7',
  good: '#166534',
  warnBg: '#fef3c7',
  warn: '#92400e',
  badBg: '#fee2e2',
  bad: '#b91c1c',
};

const dark: typeof light = {
  bg: '#0a120e',
  surface: '#121d17',
  surfaceAlt: '#1a2720',
  border: '#26362d',
  text: '#e6efe9',
  textMuted: '#97a99f',
  accent: '#15803d',
  onAccent: '#ffffff',
  accentText: '#4ade80',
  goodBg: '#12361f',
  good: '#86efac',
  warnBg: '#3b2a0b',
  warn: '#fcd34d',
  badBg: '#401616',
  bad: '#fca5a5',
};

/** The same colours as the web site. Follows the phone, read when the app starts. */
export const isDark = Appearance.getColorScheme() === 'dark';
export const colors = isDark ? dark : light;

export type Tone = 'good' | 'warn' | 'bad' | 'plain';
export const tones: Record<Tone, { background: string; text: string }> = {
  good: { background: colors.goodBg, text: colors.good },
  warn: { background: colors.warnBg, text: colors.warn },
  bad: { background: colors.badBg, text: colors.bad },
  plain: { background: colors.surfaceAlt, text: colors.textMuted },
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, pill: 999 } as const;

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  content: {
    padding: spacing.lg,
    gap: spacing.md,
    paddingBottom: spacing.xxl * 2,
    // In a browser on a computer.
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  h1: { color: colors.text, fontSize: 28, lineHeight: 34, fontWeight: '800', letterSpacing: -0.4 },
  h2: { color: colors.text, fontSize: 19, lineHeight: 25, fontWeight: '700' },
  h3: { color: colors.text, fontSize: 16, lineHeight: 22, fontWeight: '600' },
  body: { color: colors.text, fontSize: 15, lineHeight: 22 },
  muted: { color: colors.textMuted, fontSize: 14, lineHeight: 20 },
  link: { color: colors.accentText, fontSize: 15, lineHeight: 22, fontWeight: '600' },
  label: { color: colors.text, fontSize: 14, lineHeight: 20, fontWeight: '600', marginBottom: spacing.xs },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    color: colors.text,
    fontSize: 16,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: spacing.md,
  },
  grow: { flex: 1 },
});
