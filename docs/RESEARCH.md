# Research & data-source report

Research date: **10 December 2026**. Every dataset in `data/metro.json` carries its source id, reliability and last-verified date; this document explains the choices.

## Reliability levels

| Level | Meaning |
|---|---|
| `official` | Published by DMTCL, DTCA or another government body. |
| `secondary-reporting-official` | National media quoting an official circular or announcement. |
| `secondary` | Reference sites (Wikipedia, timetable aggregators). |
| `community` | Open-source projects; used only for cross-checking. |
| `unverified` | Editorial approximation — flagged in the app until an admin verifies it. |

## Findings

### Network status
- **16 operational stations**, Uttara North (G1) → Motijheel (G16), 20.1 km elevated (DMTCL figures via Wikipedia).
- **Kamalapur (G17) is under construction.** In Oct 2026 the project director put civil works at 84.85% with opening expected **July 2027** (Dhaka Tribune / BSS, 17 Oct 2026). Earlier targets (Jan, Mar, Apr 2027) slipped. D-Metro shows it dashed, excludes it from routing and fares, and the network builder refuses any dataset that places a non-operational station on the route.

### Coordinates
- 15 stations from their Wikipedia articles (`wiki-stations`).
- **Shahbag** had no coordinates in its article; an editorial approximation (23.7385, 90.3958) is used and marked `unverified`. **Action for admins:** verify with an on-site GPS reading or OSM and update via the dashboard.

### Fares (`fares.version = dtca-2022-09`)
- Basis: Tk 5/km, minimum Tk 20, maximum Tk 100, effective since commercial opening (DTCA circular, Sep 2022).
- The 16×16 matrix was cross-checked: rows from Uttara North and Motijheel match mapa-metro.com, and the full matrix matches the MRT Buddy open-source table (GPL-3.0; used for comparison only, no code copied). The matrix is symmetric and monotonic (tested).
- rapidpass.com.bd/fare-matrix is an interactive calculator; its values could not be machine-read. **Action:** spot-check a few pairs there and set `verification` to `official`.
- **MRT Pass / Rapid Pass: 10% off** every trip (DTCA notification, Sep 2022; repeated on rapidpass.com.bd).
- **Concessions (from 25 May 2026):** 25% for citizens 65+ (show NID) and persons with disabilities (raised from 15%); free single-trip tickets for war-wounded freedom fighters — single journey tickets, counter sale only (Dhaka Tribune, 24 May 2026). How fractional fares (e.g. 75% of Tk 30) are rounded isn't published, so D-Metro shows "≈" and a note.
- **Students:** a 25% discount was *announced* by the minister in May 2026, but no implementation notice was found. Stored as `active: false`.
- Paid-area limit: 75 minutes, Tk 100 penalty (secondary source).

### Schedule
- Sat–Thu: from Uttara North 06:30–21:50; from Motijheel 07:15–22:30. Friday: 15:00–21:50 and 15:20–22:30 (trainjatri.com, updated 24 Aug 2026; mapa-metro agrees). Hours were extended in Oct 2025 and by 20 minutes at night in June 2026.
- **Headways are not published as a timetable.** A feature article (Dec 2026) mentions 8-minute intervals for much of the day; D-Metro uses 8 min daytime and 10 min at the shoulders and on Fridays, labelled as estimates.
- End-to-end ride ≈ 34 minutes (secondary).
- Exceptions: no service on Eid day (2026); special Ramadan and holiday timetables are announced each time → handled through admin alerts.

### Live train positions
No public DMTCL real-time feed or API was found. The app's `official-live` state is reserved for a future official feed; until then departures are `estimated`.

### Cards & NFC
- MRT Pass (DMTCL) and Rapid Pass (DTCA) are Sony **FeliCa** cards. Several independent open-source readers (MRT Buddy, MRTap, mrt_card_reader, an ESP32/PN532 sketch) and a Dec 2026 developer write-up agree that the trip log sits in service **0x220F**, readable with *Read Without Encryption* — no keys or authentication. See [NFC.md](NFC.md).
- Station codes on the card (Motijheel 10 … Uttara North 90, plus Hatirjheel bus stops) are in `cardStationCodes`.

### Recharge
- Official channels: the **Rapid Pass** Android app by DTCA (`com.bd.rapidpass.app`, launched Jan 2026) and rapidpass.com.bd (sign in). Both handle Rapid Pass **and** MRT Pass.
- Reported limits at launch: Tk 100–2,000 per top-up (another source says up to Tk 5,000 — the app shows "see the official app for current limits").
- **AVM activation is required:** after paying online, tap the card on an Add Value Machine at any station.
- In person: station ticket offices/machines, 50+ DBBL branches and agent points (rapidpass.com.bd).

### International apps reviewed — ideas adopted

| App | Adopted |
|---|---|
| Citymapper | Multimodal "total time" with leg chips; honest "walk is faster" result. |
| Google Maps transit | Next departures on station pages; route alternatives. |
| Apple Maps | Bottom sheets for station details; calm typography. |
| Singapore MyTransport / SimplyGo | Card balance + history in one place; low-balance alerts. |
| Tokyo Metro app | Station facilities and exit info structure (exits data pending for Dhaka). |
| TfL Go | Clear service-status banner at the top of Home; step-free info slot. |

### Gaps (honest list)
- Station **exit-level** data (which gate for which landmark) is not published; the schema (`station_exits`, `nearby_places.best_exit_id`) is ready.
- Station **facility** lists are generic until verified per station (`facilitiesVerified: false`).
- **Rickshaw/CNG/bus prices** are not shown: rickshaw fares are negotiated and CNG meters are rarely used. Admins can publish verified ranges with a source (`transport_connections`).
- Station **photographs** are not bundled (licensing); the schema can hold image URLs with attribution later.

## Sources

| Id | Source |
|---|---|
| wiki-mrt6 | https://en.wikipedia.org/wiki/MRT_Line_6 |
| wiki-stations | https://en.wikipedia.org/wiki/List_of_Dhaka_Metro_Rail_stations (+ individual station articles) |
| dmtcl-wiki-length | https://en.wikipedia.org/wiki/Dhaka_Mass_Transit_Company_Limited |
| dhakatribune-kamalapur-2026-10 | https://www.dhakatribune.com/bangladesh/422331/metro-rail-s-motijheel-to-kamalapur-expected-to |
| dtca-fare-2022 | https://thefinancialexpress.com.bd/home/metro-rail-fare-chart-published-1662693869 |
| tbs-discount-2022 | https://www.tbsnews.net/bangladesh/transport/metro-rail-commuters-get-10-discount-paying-fares-smart-cards-492718 |
| dhakatribune-concession-2026 | https://www.dhakatribune.com/bangladesh/dhaka/411029/metro-rail-to-offer-25%25-discount-to-elderly |
| mapa-metro | https://mapa-metro.com/en/bangladesh/dhaka/dhaka-metro-map.htm |
| trainjatri-schedule | https://www.trainjatri.com/metro-rail-schedule |
| rapidpass-home | https://rapidpass.com.bd/en |
| fe-rapidpass-app | https://thefinancialexpress.com.bd/national/users-can-now-recharge-rapid-pass-cards-via-mobile-app |
| mrt-buddy-fares | https://github.com/aniruddha-adhikary/mrt-buddy |
| (FeliCa) | https://newagedevs.com/blog/dhaka-transit-data-nobody-could-query · FeliCa Card User's Manual (Sony) |
