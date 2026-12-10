# D-Metro

**Your City. Your Metro. Your Journey.** · **আপনার শহর। আপনার মেট্রো। আপনার যাত্রা।**

[![CI](https://github.com/mehedieh/d-metro/actions/workflows/ci.yml/badge.svg)](https://github.com/mehedieh/d-metro/actions/workflows/ci.yml)
[![Android APK](https://github.com/mehedieh/d-metro/actions/workflows/android-apk.yml/badge.svg)](https://github.com/mehedieh/d-metro/actions/workflows/android-apk.yml)
[![Release](https://github.com/mehedieh/d-metro/actions/workflows/android-release.yml/badge.svg)](https://github.com/mehedieh/d-metro/actions/workflows/android-release.yml)

D-Metro is an independent, bilingual (বাংলা / English) Android companion for Dhaka Metro Rail passengers, starting with **MRT Line-6** (Uttara North ⇄ Motijheel, 16 stations).

> D-Metro is **not** an official DMTCL or DTCA application. It never sells tickets, never handles payments, and never shows estimates as live data.

## What it does

| Area | What works today |
|---|---|
| **Fares** | Every one of the 240 station pairs from the DTCA fare chart; MRT Pass / Rapid Pass 10% discount; active concessions (65+, disability, freedom fighters) with honest rounding notes. One fare engine (`src/core/fare.ts`) feeds every screen. |
| **Map** | Offline line view (tap a station, set from/to) and a city map (MapLibre + OpenFreeMap/OSM tiles) with your position. Kamalapur is drawn dashed as *under construction*. |
| **Nearest station** | Foreground-only location → nearest station, walking estimate, next estimated trains both ways. |
| **Journey planner** | Search any place (Photon/OSM), get the best boarding/alighting pair, direction, stops, fare, wait, and last-mile options (walk / rickshaw / CNG / bus) with times. Walking legs are refined with OSRM routing when online. Prices are shown only when verified — otherwise “Price not available”. |
| **Track my journey** | Follows *your phone's* GPS along the line: next station, stops left, “arriving soon” vibration/notification. Clearly not train tracking. |
| **Smart cards (NFC)** | Reads MRT Pass / Rapid Pass balance and the last ~20 transactions via a read-only Kotlin FeliCa module. Multiple saved cards, nicknames, low-balance warning, manual balance notes (always labelled). |
| **Recharge** | Hands off to the official Rapid Pass app or rapidpass.com.bd, explains the AVM activation step. No credentials ever touch D-Metro. |
| **Explore around stations** | Live OpenStreetMap places within 500 m–1.5 km of any station in 7 categories, filter/sort, walk times, “plan route here”; 7-day offline cache. |
| **Live metro** | Timetable-based estimates per station with three explicit states — *Live* (reserved for an official feed), *Estimated*, *Unavailable*. |
| **Alerts** | Service updates published by admins from a verifiable source (Supabase), shown with source and date. Nothing is generated. |
| **Offline** | Station data, fares, schedule, line map and your saved data work with no connection; last sync time is shown. |
| **Also** | Light/dark/system themes, instant language switch, commute statistics (opt-in, on-device), passenger guide, privacy controls with one-tap data deletion. |

## Get the APK (no Android Studio needed)

1. Push to `main` → open **Actions → Android APK** → the run's **Artifacts** section → download `D-Metro-v1.0.0-build.N-arm64.apk`.
2. Or run it manually: **Actions → Android APK → Run workflow** (choose `arm64` or `universal`).
3. For a public release: `git tag v1.0.0 && git push origin v1.0.0` → a signed universal APK is attached to a GitHub Release.

Full details, signing setup and troubleshooting: **[docs/ANDROID_BUILD.md](docs/ANDROID_BUILD.md)**.

## Repository layout

```
app/                     Expo Router screens (tabs: Home, Map, Journey, Cards, Explore)
src/core/                Pure TypeScript domain logic + tests (fares, schedule, planner, FeliCa, places)
src/{ui,state,services}  Design system, stores, providers (location, routing, NFC, backend)
modules/dmetro-nfc/      Local Expo module (Kotlin) — read-only FeliCa reader
data/metro.json          Bundled, source-annotated dataset (works offline)
supabase/                Migrations (PostGIS, RLS), seed, Edge Function, DB tests
admin/index.html         Lightweight admin dashboard
.github/                 CI, APK and release workflows + composite build action
docs/                    Architecture, research, design system, API, NFC, build, privacy
```

## Develop locally (optional)

```bash
npm install && npx expo install --fix
npm test                 # 26 unit tests, no device needed
npm run validate:data
npx expo run:android     # needs Android SDK; the NFC module requires a dev build, not Expo Go
```

Copy `.env.example` to `.env` to connect a Supabase project; leave it empty for an offline-only build.

## Documentation

[Architecture](docs/ARCHITECTURE.md) · [Research & data sources](docs/RESEARCH.md) · [Design system](docs/DESIGN_SYSTEM.md) · [API](docs/API.md) · [NFC](docs/NFC.md) · [Android build](docs/ANDROID_BUILD.md) · [Releasing](docs/RELEASING.md) · [Roadmap & status](docs/ROADMAP.md) · [Privacy policy](docs/PRIVACY_POLICY.md)

## About

Designed and developed by **Mehedi Ackerman** · [GitHub](https://github.com/mehedieh) · [Instagram](https://instagram.com/mehedhk)

Map data © OpenStreetMap contributors (ODbL). Fonts: Inter and Noto Sans Bengali (SIL OFL).
