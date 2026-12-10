import * as Location from 'expo-location';
import { useCallback, useEffect, useRef, useState } from 'react';
import { isInsideDhakaBounds, type LatLon } from '@/core';

export type LocationStatus = 'unknown' | 'granted' | 'denied' | 'unavailable';

/**
 * Foreground-only location. D-Metro never requests background location; the subscription
 * ends when the screen using it unmounts.
 */
export function useCurrentLocation(opts: { auto?: boolean } = {}) {
  const [status, setStatus] = useState<LocationStatus>('unknown');
  const [position, setPosition] = useState<(LatLon & { accuracy: number | null }) | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async (ask = true) => {
    try {
      const perm = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
      if (perm.status !== 'granted') {
        setStatus(perm.status === 'denied' ? 'denied' : 'unknown');
        return null;
      }
      setStatus('granted');
      const last = await Location.getLastKnownPositionAsync({ maxAge: 120_000 });
      if (last) setPosition({ lat: last.coords.latitude, lon: last.coords.longitude, accuracy: last.coords.accuracy ?? null });
      const fresh = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      const p = { lat: fresh.coords.latitude, lon: fresh.coords.longitude, accuracy: fresh.coords.accuracy ?? null };
      setPosition(p);
      setError(null);
      return p;
    } catch (e) {
      setStatus((s) => (s === 'granted' ? s : 'unavailable'));
      setError(e instanceof Error ? e.message : String(e));
      return null;
    }
  }, []);

  useEffect(() => {
    if (opts.auto) refresh(false);
  }, [opts.auto, refresh]);

  return { status, position, error, refresh, inDhaka: position ? isInsideDhakaBounds(position) : null };
}

/** Live position updates while `active` is true. Used only for passenger journey tracking. */
export function useWatchPosition(active: boolean) {
  const [position, setPosition] = useState<LatLon | null>(null);
  const sub = useRef<Location.LocationSubscription | null>(null);
  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (!active) return;
      const perm = await Location.requestForegroundPermissionsAsync();
      if (perm.status !== 'granted' || cancelled) return;
      sub.current = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High, distanceInterval: 50, timeInterval: 5000 },
        (loc) => setPosition({ lat: loc.coords.latitude, lon: loc.coords.longitude }),
      );
    })();
    return () => {
      cancelled = true;
      sub.current?.remove();
      sub.current = null;
    };
  }, [active]);
  return position;
}
