import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create } from 'react-test-renderer';
import type { AuthAccount } from '@/api/types';
import { SessionProvider, useSession } from './session';

const mockStore = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (key: string) => mockStore.get(key) ?? null,
  setItemAsync: async (key: string, value: string) => void mockStore.set(key, value),
  deleteItemAsync: async (key: string) => void mockStore.delete(key),
}));

const coach: AuthAccount = {
  id: 'a1',
  name: 'Coach',
  phone: '+919800000003',
  role: 'COACH',
  roles: ['COACH', 'MEMBER'],
  type: 'UNSET',
  needsAccountType: false,
};

// No expiry timer, which would keep the test process waiting.
const queries = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });

/** Starts the app's session from whatever is stored on the phone. */
async function launch() {
  let session!: ReturnType<typeof useSession>;
  function Probe() {
    session = useSession();
    return null;
  }
  await act(async () => {
    create(
      <QueryClientProvider client={queries}>
        <SessionProvider>
          <Probe />
        </SessionProvider>
      </QueryClientProvider>,
    );
  });
  return () => session;
}

it('remembers who is signed in after a restart, and forgets on sign-out', async () => {
  const first = await launch();
  await act(() =>
    first().signIn({
      accessToken: 'access',
      refreshToken: 'refresh',
      expiresAt: '2027-01-01T00:00:00.000Z',
      account: coach,
    }),
  );

  const restarted = await launch();
  expect(restarted()).toMatchObject({ loading: false, isStaff: true, account: coach });

  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
  queries.setQueryData(['players'], ['someone’s child']);
  await act(() => restarted().signOut());
  expect(queries.getQueryData(['players'])).toBeUndefined();
  expect(mockStore.size).toBe(0);
  expect((await launch())()).toMatchObject({ loading: false, isStaff: false, account: null });
});

it('notices a role gained while signed in, also on a phone updated from an older app', async () => {
  const { roles: _, ...stored } = { ...coach, role: 'MEMBER' as const };
  const first = await launch();
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
  await act(() =>
    first().signIn({
      accessToken: 'access',
      refreshToken: 'refresh',
      expiresAt: '2027-01-01T00:00:00.000Z',
      account: stored as AuthAccount,
    }),
  );
  expect((await launch())()).toMatchObject({ isStaff: false, account: stored });

  const now = { ...stored, roles: ['MEMBER', 'COACH'] };
  jest.spyOn(globalThis, 'fetch').mockImplementation(async () => Response.json({ data: now }));
  expect((await launch())()).toMatchObject({ isStaff: true });
  // And remembered for the next start without a connection.
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('offline'));
  expect((await launch())()).toMatchObject({ isStaff: true });
});
