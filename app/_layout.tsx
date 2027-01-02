import { useEffect } from 'react';
import { AppState, Platform, View } from 'react-native';
import { router, Stack, useGlobalSearchParams, usePathname, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { focusManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SessionProvider, useSession } from '@/state/session';
import { flush } from '@/offline/attendance-queue';
import { LinkText } from '@/ui/components';
import { colors, isDark, spacing } from '@/ui/theme';

const queryClient = new QueryClient({ defaultOptions: { queries: { staleTime: 15_000 } } });

/** Open to somebody who has not signed in: links to them are shared. */
const OPEN = ['(auth)', 'club', 'turf', undefined];

/** Sends people who are not signed in to sign in, and then back to where they were going. */
function Gate({ children }: { children: React.ReactNode }) {
  const { account, loading } = useSession();
  const segments = useSegments();
  const path = usePathname();
  const params = useGlobalSearchParams();
  const closed = !loading && !account && !OPEN.includes(segments[0]);

  useEffect(() => {
    if (!closed) return;
    const query = new URLSearchParams(
      Object.entries(params).filter((entry): entry is [string, string] => typeof entry[1] === 'string' && !path.includes(entry[1])),
    ).toString();
    // The address can change a moment before the account arrives, right after
    // signing in, and that must not send the person back.
    const timer = setTimeout(
      () => router.replace({ pathname: '/(auth)/sign-in', params: { next: query ? `${path}?${query}` : path } }),
      50,
    );
    return () => clearTimeout(timer);
    // Only when it closes: the address changes while leaving.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closed]);

  return <>{children}</>;
}

export default function RootLayout() {
  // Sends waiting attendance marks whenever there may be a signal again. Sending
  // twice is harmless, because the server knows each mark by its id.
  useEffect(() => {
    const send = () =>
      void flush()
        .then(async ({ synced }) => {
          if (synced > 0) await queryClient.invalidateQueries();
        })
        .catch(() => undefined);
    send();
    const timer = setInterval(send, 60_000);
    const state = AppState.addEventListener('change', (next) => {
      focusManager.setFocused(next === 'active');
      if (next === 'active') send();
    });
    return () => {
      clearInterval(timer);
      state.remove();
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <StatusBar style={isDark ? 'light' : 'dark'} />
        <Gate>
          <Stack
            screenOptions={({ navigation }) => ({
              headerStyle: { backgroundColor: colors.bg },
              headerTintColor: colors.text,
              headerTitleStyle: { fontWeight: '700' },
              headerShadowVisible: false,
              headerBackButtonDisplayMode: 'minimal',
              contentStyle: { backgroundColor: colors.bg },
              title: '',
              // Opened from a link there is nothing to go back to.
              headerLeft: navigation.canGoBack() ? undefined : Home,
            })}
          >
            <Stack.Screen name="index" options={{ headerShown: false }} />
            <Stack.Screen name="(auth)" options={{ headerShown: false }} />
            <Stack.Screen name="(member)" options={{ headerShown: false }} />
            <Stack.Screen name="(coach)" options={{ headerShown: false }} />
          </Stack>
        </Gate>
      </SessionProvider>
    </QueryClientProvider>
  );
}

function Home() {
  return (
    <View style={{ paddingHorizontal: Platform.OS === 'web' ? spacing.lg : 0 }}>
      <LinkText onPress={() => router.replace('/')}>Home</LinkText>
    </View>
  );
}
