'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { errorMessage, errorStatus } from '../lib/issues';
import { orderIssueService } from '../services/order-issue.service';
import type { Issue } from '../types/issue.types';

export function useOrderIssues(orderId: string | null, refreshKey = 0) {
  const { accessToken } = useAuth();
  const [issues, setIssues] = useState<Issue[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!orderId) {
      setIssues([]);
      setLoading(false);
      setError('');
      return;
    }
    if (!accessToken) {
      setIssues([]);
      setLoading(false);
      setError('Please sign in again to view issue reports.');
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');

    orderIssueService
      .getIssues(orderId, accessToken, controller.signal)
      .then((response) => {
        if (active) setIssues(response);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setIssues([]);
        const status = errorStatus(cause);
        setError(status === 401
          ? 'Your session has expired. Please sign in again to view issue reports.'
          : status === 404
            ? 'Issue reports are not available for this order.'
            : errorMessage(cause, 'Failed to load issue reports.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, orderId, refreshKey, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { issues, loading, error, reload };
}

export interface OrderIssuePhotoState {
  status: 'loading' | 'ready' | 'error';
  url?: string;
  error?: string;
}

export function useOrderIssuePhotos(
  orderId: string | null | undefined,
  photoIds: string[] | null | undefined,
) {
  const { accessToken } = useAuth();
  const [photos, setPhotos] = useState<Record<string, OrderIssuePhotoState>>({});
  const [reloadKey, setReloadKey] = useState(0);

  const photoKey = (photoIds ?? []).join('|');
  const ids = useMemo(
    () => Array.from(new Set((photoIds ?? []).filter(Boolean))),
    [photoKey],
  );

  useEffect(() => {
    if (!orderId || ids.length === 0) {
      setPhotos({});
      return;
    }
    if (!accessToken) {
      setPhotos(Object.fromEntries(ids.map((id) => [
        id,
        { status: 'error' as const, error: 'Please sign in again to load this photo.' },
      ])));
      return;
    }

    const controller = new AbortController();
    let active = true;
    const objectUrls: string[] = [];

    setPhotos(Object.fromEntries(ids.map((id) => [id, { status: 'loading' as const }])));

    ids.forEach((id) => {
      orderIssueService
        .getPhoto(orderId, id, accessToken, controller.signal)
        .then((blob) => {
          if (!active) return;
          const url = URL.createObjectURL(blob);
          objectUrls.push(url);
          setPhotos((current) => ({
            ...current,
            [id]: { status: 'ready', url },
          }));
        })
        .catch((cause: unknown) => {
          if (!active || controller.signal.aborted) return;
          const status = errorStatus(cause);
          setPhotos((current) => ({
            ...current,
            [id]: {
              status: 'error',
              error: status === 401
                ? 'Your session has expired. Please sign in again to view this photo.'
                : status === 404
                  ? 'This photo is no longer available.'
                  : errorMessage(cause, 'This photo is unavailable.'),
            },
          }));
        });
    });

    return () => {
      active = false;
      controller.abort();
      objectUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [orderId, ids, accessToken, reloadKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { photos, reload };
}
