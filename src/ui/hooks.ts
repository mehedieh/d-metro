import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { fetchActiveAlerts } from '@/services/backend';
import { hasBackend } from '@/services/config';
import { useStore, type SavedCard } from '@/state/store';
import type { InfoState } from '@/core';

/** Re-renders every `ms` so countdowns and service status stay current. */
export function useNow(ms = 30_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), ms);
    return () => clearInterval(id);
  }, [ms]);
  return now;
}

export function useAlerts() {
  return useQuery({
    queryKey: ['alerts'],
    queryFn: async () => (await fetchActiveAlerts()) ?? [],
    enabled: hasBackend(),
    refetchInterval: 5 * 60 * 1000,
  });
}

/**
 * The balance to display for a card, with its provenance. A scan is "cached" once the
 * moment has passed — it is the balance at read time, never a live account balance.
 */
export function cardBalance(card: SavedCard): { amount: number | null; state: InfoState; at: string | null } {
  const scan = card.lastReport;
  const manual = card.manualBalance;
  if (scan && scan.balanceBdt !== null && (!manual || scan.readAt >= manual.at)) {
    return { amount: scan.balanceBdt, state: 'cached', at: scan.readAt };
  }
  if (manual) return { amount: manual.amountBdt, state: 'manual', at: manual.at };
  return { amount: null, state: 'unavailable', at: null };
}

export function usePrimaryCard(): SavedCard | null {
  const cards = useStore((s) => s.cards);
  if (!cards.length) return null;
  return [...cards].sort((a, b) => (cardBalance(b).at ?? '').localeCompare(cardBalance(a).at ?? ''))[0];
}
