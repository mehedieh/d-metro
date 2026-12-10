import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import bundled from '../../data/metro.json';
import { createNetwork, validateDataset, type MetroDataset, type Network } from '@/core';
import { fetchLatestDataset } from '@/services/backend';
import { hasBackend } from '@/services/config';

const CACHE_KEY = 'dmetro-dataset-cache-v1';

export type DatasetSource = 'bundled' | 'cache' | 'remote';

interface DatasetState {
  net: Network;
  source: DatasetSource;
  lastSync: string | null;
  syncing: boolean;
  syncError: string | null;
  backendConfigured: boolean;
  sync(): Promise<void>;
}

const Ctx = createContext<DatasetState | null>(null);

const bundledDataset = bundled as unknown as MetroDataset;
const bundledNetwork = createNetwork(bundledDataset);

/** Accepts a dataset only if it validates and builds a network; otherwise keeps the current one. */
function tryBuild(ds: MetroDataset): Network | null {
  try {
    if (ds.schemaVersion !== bundledDataset.schemaVersion) return null;
    if (validateDataset(ds).length > 0) return null;
    return createNetwork(ds);
  } catch {
    return null;
  }
}

export function DatasetProvider({ children }: { children: ReactNode }) {
  const [net, setNet] = useState<Network>(bundledNetwork);
  const [source, setSource] = useState<DatasetSource>('bundled');
  const [lastSync, setLastSync] = useState<string | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  // 1) Load a previously downloaded dataset, if any (offline-first).
  useEffect(() => {
    AsyncStorage.getItem(CACHE_KEY)
      .then((raw) => {
        if (!raw) return;
        const cached = JSON.parse(raw) as { dataset: MetroDataset; syncedAt: string };
        const built = tryBuild(cached.dataset);
        // Never let an older cache override newer bundled data shipped in an app update.
        if (built && cached.dataset.dataVersion >= bundledDataset.dataVersion) {
          setNet(built);
          setSource('cache');
        }
        setLastSync(cached.syncedAt);
      })
      .catch(() => undefined);
  }, []);

  const sync = useCallback(async () => {
    if (!hasBackend()) return;
    setSyncing(true);
    setSyncError(null);
    try {
      const latest = await fetchLatestDataset();
      const now = new Date().toISOString();
      if (latest) {
        const built = tryBuild(latest.payload);
        if (!built) throw new Error('Published dataset failed validation; keeping current data.');
        if (latest.payload.dataVersion >= net.dataset.dataVersion) {
          setNet(built);
          setSource('remote');
          await AsyncStorage.setItem(CACHE_KEY, JSON.stringify({ dataset: latest.payload, syncedAt: now }));
        }
      }
      setLastSync(now);
    } catch (e) {
      setSyncError(e instanceof Error ? e.message : String(e));
    } finally {
      setSyncing(false);
    }
  }, [net]);

  // 2) Background refresh on launch.
  useEffect(() => {
    sync();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const value = useMemo(
    () => ({ net, source, lastSync, syncing, syncError, backendConfigured: hasBackend(), sync }),
    [net, source, lastSync, syncing, syncError, sync],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useDataset(): DatasetState {
  const v = useContext(Ctx);
  if (!v) throw new Error('useDataset outside DatasetProvider');
  return v;
}

export const useNetwork = (): Network => useDataset().net;
