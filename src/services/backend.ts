import { config, fetchJson, hasBackend } from './config';
import type { Localized, MetroDataset } from '@/core';

// Thin PostgREST client. We only read public, RLS-protected views; no user accounts are needed.

function rest<T>(path: string): Promise<T> {
  return fetchJson<T>(`${config.supabaseUrl}/rest/v1/${path}`, {
    headers: { apikey: config.supabaseAnonKey, Authorization: `Bearer ${config.supabaseAnonKey}` },
  });
}

export interface PublishedDataset {
  version: string;
  published_at: string;
  payload: MetroDataset;
}

/** Latest dataset snapshot published by an administrator. */
export async function fetchLatestDataset(): Promise<PublishedDataset | null> {
  if (!hasBackend()) return null;
  const rows = await rest<PublishedDataset[]>('dataset_snapshots?select=version,published_at,payload&order=published_at.desc&limit=1');
  return rows[0] ?? null;
}

export type AlertSeverity = 'info' | 'minor' | 'major' | 'closure';

export interface ServiceAlert {
  id: string;
  title: Localized;
  body: Localized;
  severity: AlertSeverity;
  station_ids: string[];
  starts_at: string | null;
  ends_at: string | null;
  published_at: string;
  source_url: string | null;
  source_name: string;
  is_official: boolean;
}

export async function fetchActiveAlerts(): Promise<ServiceAlert[] | null> {
  if (!hasBackend()) return null;
  return rest<ServiceAlert[]>('active_service_alerts?select=*&order=published_at.desc&limit=50');
}
