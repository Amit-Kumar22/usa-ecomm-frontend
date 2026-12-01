'use client';

import { useCallback, useEffect, useState } from 'react';

export function useAdminList<T = any>(fetcher: (token?: string | null) => Promise<unknown>, token?: string | null) {
  const [rows, setRows] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const reload = useCallback(() => {
    setLoading(true);
    setError('');
    fetcher(token)
      .then((raw: any) => setRows(raw?.data ?? raw ?? []))
      .catch((err: any) => { setRows([]); setError(err?.message || 'API pending backend integration'); })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  useEffect(reload, [reload]);
  return { rows, loading, error, reload };
}