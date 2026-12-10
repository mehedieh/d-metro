# Roadmap & status

Status as of the first commit. ✅ done and tested · 🟡 done, needs device/field verification · ⏳ not started / blocked on data or credentials.

## Phase 1 — Research & foundation ✅
Dataset with sources and verification levels; architecture; design tokens; Supabase schema + RLS (tested); repository and CI.

## Phase 2 — Core metro features ✅
Home, line map + city map, station pages, fare calculator (all 240 pairs tested), location + nearest station, journey planner.

## Phase 3 — Smart card 🟡
FeliCa reader module (Kotlin) + parser (tested with synthetic blocks), multiple cards, low-balance alerts, manual notes, official recharge hand-off. **Needs hardware testing** on real cards (see NFC.md checklist).

## Phase 4 — Explore & navigation ✅/🟡
Live OSM places per station, categories, filters, walk times, plan-route-here, OSRM walking routes. Station-exit recommendations ⏳ (no published data).

## Phase 5 — Live information 🟡
Timetable estimates with explicit states, first/last trains, admin-published alerts, passenger GPS tracking with arrival notifications. Official live feed ⏳ (none exists). Remote push ⏳ (needs a Firebase project + `google-services.json`; local notifications work now).

## Phase 6 — Advanced 🟡
Offline mode, Bangla/English, light/dark/system, accessibility labels, commute statistics. **Home-screen widgets ⏳** — they need a native Android widget module; planned with `react-native-android-widget` after the core is proven on devices.

## Phase 7 — Automated release ✅
CI, APK and release workflows, signing, verification, artifacts, GitHub Releases, docs.

## Phase 8 — QA ⏳
Device matrix, NFC hardware tests, TalkBack pass, slow-network test (Android emulator network throttling), performance profile on a 2–3 GB RAM phone.

## Data tasks for an administrator
- Verify Shahbag coordinates (currently `unverified`).
- Spot-check fares on rapidpass.com.bd → set fare verification to `official`.
- Verify station facilities station by station.
- Add exits and best-exit links for major landmarks.
- Confirm whether the student concession is in effect.
