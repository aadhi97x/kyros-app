import { router, type Href } from 'expo-router';
import type { AuthSession } from '@/api/types';

/** Only a place inside the app, never another site. */
export const safeNext = (next?: string) => (next && /^\/(?![/\\])/.test(next) ? next : undefined);

/** Where somebody goes once they are in. */
export function afterSignIn(account: AuthSession['account'], next?: string): void {
  const place = safeNext(next);
  if (account.needsAccountType) router.replace({ pathname: '/(auth)/account-type', params: place ? { next: place } : {} });
  else router.replace((place ?? '/') as Href);
}
