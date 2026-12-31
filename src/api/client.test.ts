import { api } from './client';
import { clearTokens, getTokens, setTokens } from './tokens';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    setItemAsync: async (key: string, value: string) => void store.set(key, value),
    getItemAsync: async (key: string) => store.get(key) ?? null,
    deleteItemAsync: async (key: string) => void store.delete(key),
  };
});

const fetchMock = jest.fn();
global.fetch = fetchMock;

const reply = (status: number, body: unknown) => ({
  ok: status < 400,
  status,
  json: async () => body,
});
const expired = reply(401, { error: { code: 'TOKEN_EXPIRED', message: 'Expired.' } });

/** Requests made so far, as `[path, authorization]`. */
const requests = () =>
  fetchMock.mock.calls.map(([url, init]) => [
    new URL(url as string).pathname,
    (init as { headers: Record<string, string> }).headers.authorization,
  ]);

beforeEach(async () => {
  fetchMock.mockReset();
  await setTokens({ accessToken: 'old', refreshToken: 'refresh-1' });
});

describe('api client', () => {
  it('sends the access token and unwraps the data', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, { data: [1, 2] }));
    await expect(api.get('/api/v1/players')).resolves.toEqual([1, 2]);
    expect(requests()).toEqual([['/api/v1/players', 'Bearer old']]);
  });

  it('sends no token on anonymous requests', async () => {
    fetchMock.mockResolvedValueOnce(reply(200, { data: [] }));
    await api.get('/api/v1/catalog', undefined, true);
    expect(requests()).toEqual([['/api/v1/catalog', undefined]]);
  });

  it('turns an error response into an ApiError', async () => {
    fetchMock.mockResolvedValueOnce(
      reply(409, { error: { code: 'BATCH_AT_CAPACITY', message: 'Full.' } }),
    );
    await expect(api.post('/api/v1/enrollment', {})).rejects.toMatchObject({
      code: 'BATCH_AT_CAPACITY',
      status: 409,
      message: 'Full.',
    });
  });

  it('reports a failed connection as offline', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(api.get('/api/v1/players')).rejects.toMatchObject({ isOffline: true });
  });

  it('refreshes an expired token once and repeats the request', async () => {
    fetchMock
      .mockResolvedValueOnce(expired)
      .mockResolvedValueOnce(reply(200, { data: { accessToken: 'new', refreshToken: 'refresh-2' } }))
      .mockResolvedValueOnce(reply(200, { data: 'ok' }));

    await expect(api.get('/api/v1/players')).resolves.toBe('ok');
    expect(requests()).toEqual([
      ['/api/v1/players', 'Bearer old'],
      ['/api/v1/auth/refresh', undefined],
      ['/api/v1/players', 'Bearer new'],
    ]);
    expect(await getTokens()).toEqual({ accessToken: 'new', refreshToken: 'refresh-2' });
  });

  it('refreshes only once when several requests expire together', async () => {
    fetchMock.mockImplementation(async (url: string, init: { headers: Record<string, string> }) => {
      if (url.endsWith('/auth/refresh')) {
        return reply(200, { data: { accessToken: 'new', refreshToken: 'refresh-2' } });
      }
      return init.headers.authorization === 'Bearer new' ? reply(200, { data: 'ok' }) : expired;
    });

    await Promise.all([api.get('/a'), api.get('/b'), api.get('/c')]);
    expect(requests().filter(([path]) => path === '/api/v1/auth/refresh')).toHaveLength(1);
  });

  it('signs out when the refresh token is refused', async () => {
    fetchMock.mockResolvedValueOnce(expired).mockResolvedValueOnce(reply(401, {}));
    await expect(api.get('/api/v1/players')).rejects.toMatchObject({ code: 'TOKEN_EXPIRED' });
    expect(await getTokens()).toBeNull();
  });

  it('stays signed in when the refresh fails for lack of a connection', async () => {
    fetchMock.mockResolvedValueOnce(expired).mockRejectedValueOnce(new TypeError('offline'));
    await expect(api.get('/api/v1/players')).rejects.toBeDefined();
    expect(await getTokens()).not.toBeNull();
  });

  afterAll(clearTokens);
});
