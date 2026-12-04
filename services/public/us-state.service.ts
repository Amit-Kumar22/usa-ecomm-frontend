import { apiFetch } from '../../lib/api';
import type { UsState } from '../../types/us-state.types';

let statesPromise: Promise<UsState[]> | null = null;

function extractStates(raw: unknown): UsState[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === 'object' && Array.isArray((raw as { data?: unknown }).data)) {
    return (raw as { data: UsState[] }).data;
  }
  return [];
}

export const usStateService = {
  list(): Promise<UsState[]> {
    if (!statesPromise) {
      statesPromise = apiFetch<UsState[] | { data?: UsState[] }>(
        '/api/v1/public/us-states',
        { cache: 'no-store' },
      )
        .then(extractStates)
        .catch((error: unknown) => {
          statesPromise = null;
          throw error;
        });
    }
    return statesPromise;
  },

  async shippable(): Promise<UsState[]> {
    const states = await usStateService.list();
    return states
      .filter((state) => state?.shippable === true && Boolean(state.code) && Boolean(state.name))
      .map((state) => ({ ...state, code: state.code.trim().toUpperCase() }))
      .sort((a, b) => a.name.localeCompare(b.name));
  },
};
