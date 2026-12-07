'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { errorMessage } from '../lib/shipping';
import { adminShippingService } from '../services/admin/admin-shipping.service';
import type { ShippingZone } from '../types/shipping.types';

export interface UseShippingZonesResult {
  zones: ShippingZone[];
  loading: boolean;
  error: string;
  refresh: () => void;
}

export function useShippingZones(): UseShippingZonesResult {
  const { accessToken } = useAuth();
  const [zones, setZones] = useState<ShippingZone[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!accessToken) {
      setZones([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');

    adminShippingService
      .getShippingZones(accessToken, controller.signal)
      .then((list) => {
        if (active) setZones(list);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setZones([]);
        setError(errorMessage(cause, 'Failed to load shipping zones.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [accessToken, reloadKey]);

  const refresh = useCallback(() => setReloadKey((key) => key + 1), []);

  return { zones, loading, error, refresh };
}

export interface UseShippingZoneDetailResult {
  zone: ShippingZone | null;
  loading: boolean;
  error: string;
  reload: () => void;
}

export function useShippingZoneDetail(
  zoneId: string | null,
  refreshKey = 0,
): UseShippingZoneDetailResult {
  const { accessToken } = useAuth();
  const [zone, setZone] = useState<ShippingZone | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!zoneId) {
      setZone(null);
      setError('');
      setLoading(false);
      return;
    }
    if (!accessToken) {
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    setLoading(true);
    setError('');

    adminShippingService
      .getShippingZoneById(zoneId, accessToken, controller.signal)
      .then((response) => {
        if (active) setZone(response);
      })
      .catch((cause: unknown) => {
        if (!active || controller.signal.aborted) return;
        setError(errorMessage(cause, 'Failed to load shipping zone details.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [zoneId, accessToken, reloadKey, refreshKey]);

  const reload = useCallback(() => setReloadKey((key) => key + 1), []);

  return { zone, loading, error, reload };
}
