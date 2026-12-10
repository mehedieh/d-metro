import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { CardReport, Lang, LatLon, TripRecord } from '@/core';

export type ThemePref = 'system' | 'light' | 'dark';

export interface SavedPlace extends LatLon {
  id: string;
  label: string;
  kind: 'home' | 'work' | 'university' | 'favourite';
}

export interface RecentSearch extends LatLon {
  label: string;
  at: string;
}

export interface SavedCard {
  /** Full IDm stays on-device only; UI always shows it masked. */
  idm: string;
  nickname: string;
  kind: CardReport['cardKind'];
  lastReport: CardReport | null;
  manualBalance: { amountBdt: number; at: string } | null;
  lowBalanceThresholdBdt: number;
}

export type ProductId = 'sjt' | 'mrt-pass' | 'rapid-pass';

export interface ActiveTrip {
  fromId: string;
  toId: string;
  startedAt: string;
  departureMinutes: number;
  product: ProductId;
}

export interface CommuteRoute {
  fromId: string;
  toId: string;
  label: 'office' | 'home' | 'university' | 'other';
}

export interface NotificationPrefs {
  alerts: boolean;
  lowBalance: boolean;
  arrival: boolean;
  commute: boolean;
}

interface State {
  lang: Lang | null; // null until chosen; falls back to device locale
  theme: ThemePref;
  notifications: NotificationPrefs;
  historyOptIn: boolean;
  places: SavedPlace[];
  recents: RecentSearch[];
  favouriteRoutes: { fromId: string; toId: string }[];
  cards: SavedCard[];
  trips: TripRecord[];
  fareFrom: string | null;
  fareTo: string | null;
  /** Metro Passport: stationId → ISO date of the first stamp. Stored on this phone only. */
  stamps: Record<string, string>;
  activeTrip: ActiveTrip | null;
  commute: CommuteRoute | null;
  defaultProduct: ProductId;

  setLang(l: Lang): void;
  setTheme(t: ThemePref): void;
  setNotification(k: keyof NotificationPrefs, v: boolean): void;
  setHistoryOptIn(v: boolean): void;
  upsertPlace(p: SavedPlace): void;
  removePlace(id: string): void;
  addRecent(r: Omit<RecentSearch, 'at'>): void;
  toggleFavouriteRoute(fromId: string, toId: string): void;
  setFareStations(from: string | null, to: string | null): void;
  upsertCardFromScan(report: CardReport): SavedCard;
  updateCard(idm: string, patch: Partial<SavedCard>): void;
  removeCard(idm: string): void;
  logTrip(t: TripRecord): void;
  addStamps(ids: string[]): void;
  startTrip(t: ActiveTrip): void;
  endTrip(): void;
  setCommute(c: CommuteRoute | null): void;
  setDefaultProduct(p: ProductId): void;
  wipeAll(): void;
}

const initial = {
  lang: null as Lang | null,
  theme: 'system' as ThemePref,
  notifications: { alerts: true, lowBalance: true, arrival: true, commute: false },
  historyOptIn: false,
  places: [] as SavedPlace[],
  recents: [] as RecentSearch[],
  favouriteRoutes: [] as { fromId: string; toId: string }[],
  cards: [] as SavedCard[],
  trips: [] as TripRecord[],
  fareFrom: null as string | null,
  fareTo: null as string | null,
  stamps: {} as Record<string, string>,
  activeTrip: null as ActiveTrip | null,
  commute: null as CommuteRoute | null,
  defaultProduct: 'rapid-pass' as ProductId,
};

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      ...initial,
      setLang: (lang) => set({ lang }),
      setTheme: (theme) => set({ theme }),
      setNotification: (k, v) => set({ notifications: { ...get().notifications, [k]: v } }),
      setHistoryOptIn: (historyOptIn) => set(historyOptIn ? { historyOptIn } : { historyOptIn, trips: [] }),
      upsertPlace: (p) => set({ places: [...get().places.filter((x) => x.id !== p.id), p] }),
      removePlace: (id) => set({ places: get().places.filter((x) => x.id !== id) }),
      addRecent: (r) =>
        set({
          recents: [{ ...r, at: new Date().toISOString() }, ...get().recents.filter((x) => x.label !== r.label)].slice(0, 8),
        }),
      toggleFavouriteRoute: (fromId, toId) => {
        const exists = get().favouriteRoutes.some((r) => r.fromId === fromId && r.toId === toId);
        set({
          favouriteRoutes: exists
            ? get().favouriteRoutes.filter((r) => !(r.fromId === fromId && r.toId === toId))
            : [...get().favouriteRoutes, { fromId, toId }].slice(-6),
        });
      },
      setFareStations: (fareFrom, fareTo) => set({ fareFrom, fareTo }),
      upsertCardFromScan: (report) => {
        const existing = get().cards.find((c) => c.idm === report.idm);
        const card: SavedCard = existing
          ? { ...existing, kind: report.cardKind !== 'unknown' ? report.cardKind : existing.kind, lastReport: report }
          : { idm: report.idm, nickname: '', kind: report.cardKind, lastReport: report, manualBalance: null, lowBalanceThresholdBdt: 100 };
        set({ cards: [...get().cards.filter((c) => c.idm !== report.idm), card] });
        return card;
      },
      updateCard: (idm, patch) => set({ cards: get().cards.map((c) => (c.idm === idm ? { ...c, ...patch } : c)) }),
      removeCard: (idm) => set({ cards: get().cards.filter((c) => c.idm !== idm) }),
      logTrip: (t) => {
        if (!get().historyOptIn) return; // history is strictly opt-in
        set({ trips: [t, ...get().trips].slice(0, 1000) });
      },
      addStamps: (ids) => {
        const now = new Date().toISOString();
        const next = { ...get().stamps };
        for (const id of ids) if (!next[id]) next[id] = now;
        set({ stamps: next });
      },
      startTrip: (activeTrip) => set({ activeTrip }),
      endTrip: () => set({ activeTrip: null }),
      setCommute: (commute) => set({ commute }),
      setDefaultProduct: (defaultProduct) => set({ defaultProduct }),
      wipeAll: () => set({ ...initial }),
    }),
    {
      name: 'dmetro-store-v1',
      storage: createJSONStorage(() => AsyncStorage),
      version: 1,
    },
  ),
);
