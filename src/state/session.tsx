/**
 * Session context.
 *
 * Holds who is signed in and which "side" of the product they see. Spec 1: the
 * owner and coach share one binary and the dashboard renders by role — the same
 * is true here for member vs coach.
 */

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/api/client';
import {
  clearTokens,
  getStoredAccount,
  getTokens,
  setStoredAccount,
  setTokens,
} from '@/api/tokens';
import type { AccountSummary, AuthAccount, AuthSession } from '@/api/types';

interface SessionValue {
  account: AuthAccount | null;
  loading: boolean;
  signIn: (session: AuthSession) => Promise<void>;
  signOut: () => Promise<void>;
  /** Coaches and owners get the club-side tabs. */
  isStaff: boolean;
}

function isStaff(account: AuthAccount | null): boolean {
  if (!account) return false;
  // Accounts stored by an earlier version of the app have only `role`.
  const roles = account.roles ?? [account.role];
  return roles.includes('COACH') || roles.includes('CLUB_OWNER');
}

const SessionContext = createContext<SessionValue | null>(null);

export function SessionProvider({ children }: { children: React.ReactNode }) {
  const [account, setAccount] = useState<AuthAccount | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    (async () => {
      // Without tokens there is nobody to restore.
      const stored = (await getTokens()) ? await getStoredAccount() : null;
      if (!cancelled) {
        setAccount(stored);
        setLoading(false);
      }
      if (!stored) return;

      // Roles change while someone stays signed in: a parent starts coaching.
      try {
        const { name, role, roles, type } = await api.get<AccountSummary>('/api/v1/accounts/me');
        const current = { ...stored, name, role, roles, type };
        // Signed out, or in as someone else, while we waited.
        if (cancelled || (await getStoredAccount())?.id !== stored.id) return;
        await setStoredAccount(current);
        setAccount(current);
      } catch {
        // Most likely no connection, which is no reason to sign anyone out.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const signIn = useCallback(async (session: AuthSession) => {
    await setTokens({ accessToken: session.accessToken, refreshToken: session.refreshToken });
    await setStoredAccount(session.account);
    setAccount(session.account);
  }, []);

  const queryClient = useQueryClient();

  const signOut = useCallback(async () => {
    const tokens = await getTokens();
    if (tokens?.refreshToken) {
      // Best effort — revoking server-side is good hygiene, but a failure here
      // must not trap the user in a session they asked to leave.
      try {
        await api.delete('/api/v1/auth/refresh', { refreshToken: tokens.refreshToken });
      } catch {
        // ignored deliberately
      }
    }
    await clearTokens();
    // The next person to sign in on this phone must not see this family's data.
    queryClient.clear();
    setAccount(null);
  }, [queryClient]);

  const value = useMemo<SessionValue>(
    () => ({
      account,
      loading,
      signIn,
      signOut,
      isStaff: isStaff(account),
    }),
    [account, loading, signIn, signOut],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used inside a SessionProvider.');
  return context;
}
