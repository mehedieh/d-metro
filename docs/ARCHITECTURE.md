# Architecture

## Principles

1. **Never present an estimate as fact.** Every number that could be mistaken for live data carries an `InfoState` (`official-live`, `estimated`, `cached`, `manual`, `unavailable`) and a visible badge.
2. **One source of truth per fact.** Fares come only from `quoteFare()`; schedule estimates only from `schedule.ts`; station data only from the active dataset.
3. **Offline first.** The app ships a validated dataset and works without a network; the backend can only *replace* it with a newer dataset that passes the same validation.
4. **Privacy by default.** Location is foreground-only; journey history is opt-in and on-device; card identifiers are masked on screen.

## Layers

```
┌──────────────────────────── app/ (Expo Router screens) ────────────────────────────┐
│ Home · Map · Journey · Cards · Explore · Station · Fare · Live · Alerts · Settings │
└───────────────┬───────────────────────────────┬──────────────────────────────────┘
                │ src/ui (design system)         │ src/state
                │ primitives, sheet, schematic,  │ AppProvider (theme+i18n), DatasetProvider,
                │ city map (WebView+MapLibre)    │ zustand store (persisted, on-device)
                └───────────────┬────────────────┴───────────────┐
                                │ src/services                    │
                                │ location · geo-providers ·      │ modules/dmetro-nfc (Kotlin)
                                │ backend (PostgREST) · nfc ·     │ read-only FeliCa reader
                                │ notifications                   │
                                └───────────────┬─────────────────┘
                                                │ src/core  — pure TypeScript, no RN imports
                                                │ network · fare · schedule · journey · lastmile
                                                │ tracking · felica · places · stats · format
```

`src/core` has no React Native dependencies and uses explicit `.ts` imports, so the **same files** run in Metro and in Node's built-in test runner (`node --experimental-strip-types --test`). That is how CI tests fares, timetables, routing and NFC parsing without a device.

## Technology choices

| Need | Choice | Why |
|---|---|---|
| App | React Native 0.81, Expo SDK 54, TypeScript, Expo Router | Fast iteration; prebuild gives a plain Gradle project for CI. |
| Server state | TanStack Query | Caching, retries, background refresh for alerts/places/geocoding. |
| Client state | Zustand + AsyncStorage persist | Tiny, typed, survives restarts. |
| Animation | React Native `Animated` (native driver) | Reanimated 4 needs the worklets plugin and adds build risk; current motion (sheets, skeletons, press states) doesn't need it. Swap in later if gesture-driven sheets are added. |
| Maps | MapLibre GL JS in a WebView: Standard (OpenFreeMap), 3D buildings (OpenFreeMap Liberty, tilted), 3D Satellite (Esri World Imagery + OSM building extrusions) | No API key or billing account, no native map SDK. "Open in Google Maps" hands off to Google for Street View / Google 3D. Apple Maps isn't available on Android. Swapping to the Google Maps SDK needs an API key (see below). |
| Offline places | `data/places.json`, refreshed from Overpass in CI before each build | Explore works offline and when public Overpass servers are overloaded. |
| Geocoding | Photon (komoot) | OSM-based, allows type-ahead, Dhaka bounding box. |
| Walking routes | OSRM foot profile (FOSSGIS server) | Real street routing; falls back to a labelled straight-line × 1.35 estimate. |
| Places | Overpass API (two mirrors) | Live OSM POIs, 7-day device cache. |
| NFC | Local Expo module in Kotlin (`NfcAdapter.enableReaderMode`, `NfcF.transceive`) | Reliability over convenience; Expo Go can't do FeliCa. |
| Backend | Supabase (Postgres + PostGIS, RLS, Edge Functions) | Free tier, SQL, row-level security, no custom server to run. |
| CI/CD | GitHub Actions, native Gradle | No paid build service. |

### Provider abstraction

`src/services/geo-providers.ts` defines `Geocoder`, `WalkRouter` and `PlacesProvider` interfaces. Swapping to Google Maps Platform or OpenRouteService means writing one adapter and changing `providers` — screens don't change. Usage policies respected: a descriptive User-Agent, debounced search (≥3 characters, 450 ms), cached places, attribution shown on every screen that uses OSM data.

## Data flow: dataset updates without a new APK

```
admin edits tables ─► Edge Function publish-dataset ─► dataset_snapshots (versioned JSON)
                                                             │  GET /rest/v1/dataset_snapshots?order=published_at.desc&limit=1
app launch ─► DatasetProvider ─► validateDataset() + createNetwork() ─► accept only if valid and newer
                    │                                                     └► cache in AsyncStorage
                    └─ fallback: cached snapshot ─► bundled data/metro.json
```

A malformed or older snapshot is ignored; the app keeps the last good data. The schema version must match or the snapshot is rejected.

## Journey planning algorithm

1. Take the 3 nearest stations to the origin and the destination.
2. For each pair (≤ 9), compute access leg + average wait (half the headway) + ride time + egress leg.
3. Each leg picks the sensible mode for its distance (walk ≤ 1.2 km; otherwise the fastest of rickshaw/CNG/bus within their distance bands — assumptions in `lastmile.ts`).
4. Rank by total minutes, then fare. Show alternatives within 10 minutes.
5. If both ends share a nearest station and are < 3 km apart, recommend walking/direct travel instead.

## Ride-time model

`endToEndMinutes` (34, secondary source) is spread proportionally along chainage, with a floor of 2 minutes per hop. Chainage is the geodesic between station coordinates, scaled so the total equals the official 20.1 km. Both are labelled estimates.

## Security

- No secrets in the app: only the Supabase URL and anon key, protected by RLS.
- Recharge opens the official app (`expo-intent-launcher`) or the official site in a Custom Tab (real address bar).
- The NFC module sends only Read Without Encryption (0x06) to an unauthenticated service; it never writes or authenticates.
- WebView map: HTML is generated locally with JSON-escaped data, top-level navigation is blocked, no multiple windows.
- Admin writes require the `editor`/`admin` role via RLS; publishing requires `admin`; every change goes to `audit_log`.
