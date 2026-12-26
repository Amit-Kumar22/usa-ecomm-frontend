'use client';

import { useCallback, useEffect, useState } from 'react';
import { returnService } from '../services/return.service';
import type { ReturnSettings } from '../types/return.types';

/** Public return rules (cached a minute by the service). policy is null until loaded or on error. */
export function useReturnPolicy() {
  const [policy, setPolicy] = useState<ReturnSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async (force = false) => {
    setLoading(true);
    setError('');
    try {
      setPolicy(await returnService.getReturnPolicy(force));
    } catch (err) {
      setPolicy(null);
      setError(err instanceof Error && err.message ? err.message : 'The return policy could not be loaded.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return { policy, loading, error, reload: () => load(true), enabled: policy?.enabled === true };
}
