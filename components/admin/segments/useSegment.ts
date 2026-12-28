'use client';

import { useCallback, useEffect, useState } from 'react';
import { adminSegmentService } from '../../../services/admin/admin-segment.service';
import { adminSegmentError } from '../../../lib/admin-segments';
import type { Segment } from '../../../types/admin-segment.types';

/** One saved segment, read fresh. A null id reads nothing. */
export function useSegment(segmentId: string | null, token: string | null, onAuthError: (err: unknown) => boolean) {
  const [segment, setSegment] = useState<Segment | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!segmentId || !token) return undefined;
    const controller = new AbortController();
    setError('');
    adminSegmentService.getSegmentById(segmentId, token, controller.signal)
      .then((res) => { if (!controller.signal.aborted) setSegment(res); })
      .catch((err) => { if (!controller.signal.aborted && !onAuthError(err)) setError(adminSegmentError(err, 'details')); });
    return () => controller.abort();
  }, [segmentId, token, attempt, onAuthError]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { segment, error, retry };
}
