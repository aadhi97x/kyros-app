import { useGet } from '@/api/use';
import type { CoachSession } from '@/api/types';
import { addDays, dayKey } from './words';

/**
 * The coach's sessions with everybody in them, from a few days ago to ten days
 * ahead. Kept on the phone, so that a session opens and is marked with no signal.
 */
export const useSessions = () =>
  useGet<CoachSession[]>('/api/v1/sessions', {
    query: { from: addDays(dayKey(), -3), to: addDays(dayKey(), 10) },
    keep: 'sessions',
  });
