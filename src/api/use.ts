/** Reading from and writing to the API inside screens. */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, ApiError } from './client';

type Query = Record<string, string | number | boolean | undefined | null>;

/** What went wrong, in words a person can use. */
export const said = (error: unknown): string =>
  error instanceof ApiError ? error.message : 'Something went wrong. Please try again.';

const KEPT = 'kyros.kept:';

/** Keeps the last answer on the phone and gives it back when there is no signal. */
async function getKept<T>(name: string, path: string, query?: Query): Promise<T> {
  const key = KEPT + name;
  try {
    const fresh = await api.get<T>(path, query);
    await AsyncStorage.setItem(key, JSON.stringify(fresh)).catch(() => undefined);
    return fresh;
  } catch (error) {
    if (!(error instanceof ApiError && error.isOffline)) throw error;
    const kept = await AsyncStorage.getItem(key);
    if (kept === null) throw error;
    return JSON.parse(kept) as T;
  }
}

/** Called on sign-out: what one family or club saw is not for the next person. */
export async function forgetKept(): Promise<void> {
  const keys = (await AsyncStorage.getAllKeys()).filter((key) => key.startsWith(KEPT));
  await AsyncStorage.multiRemove(keys);
}

export function useGet<T>(
  path: string | null,
  options: { query?: Query; /** True, or a name for when the query changes by the day. */ keep?: boolean | string; every?: number } = {},
) {
  const query = useQuery({
    queryKey: [path, options.query ?? {}],
    queryFn: () =>
      options.keep
        ? getKept<T>(typeof options.keep === 'string' ? options.keep : path!, path!, options.query)
        : api.get<T>(path!, options.query),
    enabled: path !== null,
    refetchInterval: options.every,
    // Otherwise the library waits for a signal instead of asking for the kept answer.
    networkMode: 'always',
    retry: (count, error) => count < 2 && error instanceof ApiError && error.isRetryable && !error.isOffline,
  });
  // A screen left open underneath another catches up when somebody returns to it.
  const { isStale, refetch } = query;
  const due = useRef(false);
  useEffect(() => {
    due.current = path !== null && isStale;
  }, [path, isStale]);
  useFocusEffect(
    useCallback(() => {
      if (due.current) void refetch({ cancelRefetch: false });
    }, [refetch]),
  );
  return query;
}

/** Does something, then loads what is on screen again. */
export function useAction<Input = void, Result = unknown>(
  work: (input: Input) => Promise<Result>,
  done?: (result: Result, input: Input) => void,
) {
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: work,
    networkMode: 'always',
    onSuccess: (result, input) => {
      void queryClient.invalidateQueries();
      done?.(result, input);
    },
  });
  return {
    run: mutation.mutate,
    busy: mutation.isPending,
    /** What is being worked on, so that a list shows it on the right line. */
    input: mutation.isPending ? mutation.variables : undefined,
    result: mutation.data,
    error: mutation.error ? said(mutation.error) : null,
  };
}
