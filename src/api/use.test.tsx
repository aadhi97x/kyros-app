import AsyncStorage from '@react-native-async-storage/async-storage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { api, ApiError } from './client';
import { forgetKept, useGet } from './use';

jest.mock('expo-router', () => ({ useFocusEffect: jest.fn() }));
jest.mock('./client', () => ({
  ...jest.requireActual<typeof import('./client')>('./client'),
  api: { get: jest.fn() },
}));
const get = api.get as jest.Mock;
const offline = new ApiError('NETWORK', 'No connection.');

/** What a screen sees after asking for something. */
async function ask(keep: boolean) {
  const seen: { data?: unknown; error?: unknown } = {};
  function Screen() {
    const query = useGet('/api/v1/sessions', { keep });
    seen.data = query.data;
    seen.error = query.error;
    return null;
  }
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  let screen!: ReactTestRenderer;
  await act(async () => {
    screen = create(
      <QueryClientProvider client={client}>
        <Screen />
      </QueryClientProvider>,
    );
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
  act(() => screen.unmount());
  return seen;
}

beforeEach(async () => {
  get.mockReset();
  await AsyncStorage.clear();
});

describe('useGet', () => {
  it('shows the kept answer when there is no signal', async () => {
    get.mockResolvedValueOnce(['monday']);
    expect((await ask(true)).data).toEqual(['monday']);
    get.mockRejectedValue(offline);
    expect((await ask(true)).data).toEqual(['monday']);
  });

  it('shows the problem when nothing was kept, or the server said no', async () => {
    get.mockRejectedValue(offline);
    expect((await ask(true)).error).toBe(offline);
    get.mockResolvedValueOnce(['monday']);
    await ask(true);
    const refused = new ApiError('FORBIDDEN', 'Not yours.', 403);
    get.mockRejectedValue(refused);
    expect(await ask(true)).toEqual({ data: undefined, error: refused });
  });

  it('keeps nothing for the next person', async () => {
    get.mockResolvedValueOnce(['monday']);
    await ask(true);
    await forgetKept();
    get.mockRejectedValue(offline);
    expect((await ask(true)).data).toBeUndefined();
  });
});
