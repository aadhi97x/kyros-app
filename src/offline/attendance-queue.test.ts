import AsyncStorage from '@react-native-async-storage/async-storage';
import { api, ApiError } from '@/api/client';
import {
  enqueueMark,
  flush,
  refusedMarks,
  onQueueChange,
  pendingForSession,
  pendingMarks,
} from './attendance-queue';

jest.mock('@react-native-async-storage/async-storage', () =>
  jest.requireActual('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-crypto', () => {
  let count = 0;
  return { randomUUID: () => `mark-${(count += 1)}` };
});

const post = jest.spyOn(api, 'post');

/** What the server answers when it has dealt with the given marks. */
function answer(ids: string[], rejected: string[] = []) {
  return {
    applied: ids.length - rejected.length,
    duplicates: 0,
    superseded: 0,
    rejected: rejected.map((clientMutationId) => ({ clientMutationId, reason: 'Not in batch' })),
    acknowledgedMutationIds: ids,
  };
}

const mark = (playerProfileId: string, sessionId = 's1') =>
  enqueueMark({ sessionId, playerProfileId, status: 'PRESENT' });

beforeEach(async () => {
  post.mockReset();
  await AsyncStorage.clear();
});

describe('attendance queue', () => {
  it('keeps a mark on the device without using the network', async () => {
    await mark('p1');
    expect(await pendingForSession('s1')).toEqual(new Map([['p1', 'PRESENT']]));
    expect(post).not.toHaveBeenCalled();
  });

  it('replaces an earlier mark for the same player with a new mutation', async () => {
    const first = await mark('p1');
    const second = await enqueueMark({ sessionId: 's1', playerProfileId: 'p1', status: 'LATE' });
    expect(second.clientMutationId).not.toBe(first.clientMutationId);
    expect(await pendingMarks()).toEqual([second]);
  });

  it('sends one request per session and drops what the server acknowledged', async () => {
    const a = await mark('p1', 's1');
    const b = await mark('p2', 's1');
    const c = await mark('p1', 's2');
    post
      .mockResolvedValueOnce(answer([a.clientMutationId, b.clientMutationId]))
      .mockResolvedValueOnce(answer([c.clientMutationId]));

    expect(await flush()).toEqual({ synced: 3, rejected: [], remaining: 0, offline: false });
    expect(post.mock.calls.map(([path]) => path)).toEqual([
      '/api/v1/sessions/s1/attendance',
      '/api/v1/sessions/s2/attendance',
    ]);
    expect(await pendingMarks()).toEqual([]);
  });

  it('drops rejected marks so they cannot block the queue', async () => {
    const { clientMutationId } = await mark('p1');
    post.mockResolvedValueOnce(answer([clientMutationId], [clientMutationId]));
    const result = await flush();
    expect(result.rejected).toHaveLength(1);
    // Kept until the coach has seen it.
    expect(await refusedMarks()).toMatchObject([{ sessionId: 's1', reason: 'Not in batch' }]);
    expect(result.remaining).toBe(0);
  });

  it('keeps marks the server did not acknowledge and counts the attempt', async () => {
    const a = await mark('p1');
    const b = await mark('p2');
    post.mockResolvedValueOnce(answer([a.clientMutationId]));
    await flush();
    expect(await pendingMarks()).toEqual([{ ...b, attempts: 1, lastError: expect.any(String) }]);
  });

  it('keeps everything and stops at the first session when offline', async () => {
    await mark('p1', 's1');
    await mark('p1', 's2');
    post.mockRejectedValue(new ApiError('NETWORK', 'No connection.'));
    expect(await flush()).toMatchObject({ synced: 0, remaining: 2, offline: true });
    expect(post).toHaveBeenCalledTimes(1);
    expect((await pendingMarks()).map((item) => item.attempts)).toEqual([0, 0]);
  });

  it('keeps marks and counts the attempt when the server fails', async () => {
    await mark('p1');
    post.mockRejectedValueOnce(new ApiError('INTERNAL', 'Broken.', 500));
    expect(await flush()).toMatchObject({ remaining: 1, offline: false });
    expect((await pendingMarks())[0]).toMatchObject({ attempts: 1, lastError: 'Broken.' });
  });

  it('keeps a mark tapped while a sync is running', async () => {
    const first = await mark('p1');
    let tapped: unknown;
    post.mockImplementationOnce(async () => {
      tapped = await mark('p2');
      return answer([first.clientMutationId]);
    });
    expect(await flush()).toMatchObject({ synced: 1, remaining: 1 });
    expect(await pendingMarks()).toEqual([tapped]);
  });

  it('keeps a correction tapped while the mark it replaces is syncing', async () => {
    const first = await mark('p1');
    post.mockImplementationOnce(async () => {
      await enqueueMark({ sessionId: 's1', playerProfileId: 'p1', status: 'LATE' });
      return answer([first.clientMutationId]);
    });
    await flush();
    expect(await pendingForSession('s1')).toEqual(new Map([['p1', 'LATE']]));
  });

  it('keeps a mark tapped while a sync is failing', async () => {
    await mark('p1');
    post.mockImplementationOnce(async () => {
      await mark('p2');
      throw new ApiError('INTERNAL', 'Broken.', 500);
    });
    await flush();
    expect((await pendingMarks()).map((item) => [item.playerProfileId, item.attempts])).toEqual([
      ['p1', 1],
      ['p2', 0],
    ]);
  });

  it('keeps every mark when several are tapped at once', async () => {
    await Promise.all(['p1', 'p2', 'p3'].map((player) => mark(player)));
    expect(await pendingMarks()).toHaveLength(3);
  });

  it('tells the screens when marks are waiting and when they have synced', async () => {
    const seen: number[] = [];
    const stop = onQueueChange((pending) => seen.push(pending));
    const { clientMutationId } = await mark('p1');
    post.mockResolvedValueOnce(answer([clientMutationId]));
    await flush();
    stop();
    await mark('p2');
    expect(seen).toEqual([1, 0]);
  });

  it('shares one flush between callers', async () => {
    const { clientMutationId } = await mark('p1');
    post.mockResolvedValue(answer([clientMutationId]));
    await Promise.all([flush(), flush()]);
    expect(post).toHaveBeenCalledTimes(1);
  });
});
