import { safeNext } from './after-sign-in';

jest.mock('expo-router', () => ({ router: { replace: jest.fn() } }));

it('goes on only to places inside the app', () => {
  expect(safeNext('/club/abc?batchId=1')).toBe('/club/abc?batchId=1');
  for (const elsewhere of [undefined, '', 'https://evil.example', '//evil.example', '/\\evil.example', 'club/abc']) {
    expect(safeNext(elsewhere)).toBeUndefined();
  }
});
