<p align="center">
  <img src="assets/icon.png" alt="D-Metro" width="96" height="96" />
</p>

<h1 align="center">D-Metro</h1>

<p align="center">
  <b>Your City. Your Metro. Your Journey.</b><br/>
  আপনার শহর। আপনার মেট্রো। আপনার যাত্রা।
</p>

<p align="center">
  <a href="https://github.com/mehedieh/d-metro/releases/latest"><b>⬇️ Download for Android</b></a>
</p>

---

D-Metro is a free Android app for everyone who rides the **Dhaka Metro Rail**. Check fares, find the nearest station, plan a trip from anywhere in the city, and see your MRT Pass / Rapid Pass balance just by tapping the card on your phone, in **বাংলা or English**.

It currently covers **MRT Line-6** (Uttara North ⇄ Motijheel, 16 stations).

> D-Metro is an independent app, **not** an official DMTCL or DTCA product. It doesn't sell tickets or take payments, and it never shows an estimate as if it were live data.

## What you can do

- 💳 **Check your card balance:** Tap your MRT Pass or Rapid Pass on the back of your phone to see the balance and your last ~20 trips. Save several cards with nicknames and get a warning when the balance runs low.
- 🎫 **Know the fare:** Fares for every station pair, from the official fare chart, including the 10% card discount and concessions (65+, persons with disabilities, freedom fighters).
- 🗺️ **Plan a journey:** Search for any place in Dhaka and the app suggests where to board and get off, which direction to go, how many stops, the fare, and how to cover the last stretch on foot or by rickshaw, CNG or bus.
- 📍 **Find the nearest station:** See the closest station, how long it takes to walk there, and when the next trains are expected in each direction.
- 🔔 **Don't miss your stop:** Turn on journey tracking and your phone tells you how many stops are left and vibrates as you near your station.
- 🍽️ **Explore around stations:** Find food, ATMs, hospitals, shopping and more near any station, with walking times.
- 🚆 **Train times:** Estimated next trains from the timetable, clearly labelled as *estimated*.
- 📢 **Service alerts:** Official service updates, always shown with their source and date.
- 📶 **Works offline:** Stations, fares, the timetable, the line map and your saved cards all work without internet.
- 🌙 **Your way:** Light or dark theme and instant switching between বাংলা and English.

## Install

1. Open the **[latest release](https://github.com/mehedieh/d-metro/releases/latest)** on your Android phone.
2. Under **Assets**, tap the `.apk` file to download it.
3. Open the downloaded file. If Android asks, allow your browser or file manager to **install unknown apps**.
4. Tap **Install** and open D-Metro.

To update, download the newer APK from the same page and install it over the old one. Your saved cards and settings are kept.

> **Reading your card needs NFC.** Most modern Android phones have it. Turn it on in **Settings → Connected devices → NFC** (the exact place differs by phone). Everything else in the app works without NFC.

## Recharging your card

D-Metro can't recharge your card. The **Recharge** button opens the official Rapid Pass app or rapidpass.com.bd, and explains the step at a station machine (AVM) needed to activate the top-up. D-Metro never sees your login or payment details.

## Your privacy

- Your location is used only while the app is open. You can also say no and pick stations by hand.
- Your saved cards, places and settings stay on your phone. Journey history is off by default.
- The app only reads your card. It never writes to it or sends card data anywhere.
- No account is needed, and **Settings → Delete all my data** erases everything the app stored.

Read the full **[privacy policy](docs/PRIVACY_POLICY.md)**.

## Questions, bugs and ideas

Found a wrong fare, a bug, or have an idea? **[Open an issue](https://github.com/mehedieh/d-metro/issues)** and describe what happened. Screenshots help.

---

## For developers

D-Metro is built with Expo / React Native and TypeScript, with a small Kotlin module for reading FeliCa cards and an optional Supabase backend for alerts. APKs are built by GitHub Actions, so no Android Studio is needed.

```bash
npm install && npx expo install --fix
npm test                 # unit tests, no device needed
npm run validate:data
npx expo run:android     # needs the Android SDK; NFC needs a dev build, not Expo Go
```

Copy `.env.example` to `.env` to connect a Supabase project, or leave it empty for an offline-only build.

<details>
<summary>Repository layout</summary>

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

</details>

**Docs:** [Architecture](docs/ARCHITECTURE.md) · [Data sources](docs/RESEARCH.md) · [Design system](docs/DESIGN_SYSTEM.md) · [API](docs/API.md) · [NFC](docs/NFC.md) · [Android build](docs/ANDROID_BUILD.md) · [Releasing](docs/RELEASING.md) · [Roadmap](docs/ROADMAP.md)

[![CI](https://github.com/mehedieh/d-metro/actions/workflows/ci.yml/badge.svg)](https://github.com/mehedieh/d-metro/actions/workflows/ci.yml)
[![Android APK](https://github.com/mehedieh/d-metro/actions/workflows/android-apk.yml/badge.svg)](https://github.com/mehedieh/d-metro/actions/workflows/android-apk.yml)
[![Release](https://github.com/mehedieh/d-metro/actions/workflows/android-release.yml/badge.svg)](https://github.com/mehedieh/d-metro/actions/workflows/android-release.yml)

## About

Made by **Mehedi Ackerman** · [GitHub](https://github.com/mehedieh) · [Instagram](https://instagram.com/mehedhk)

Map data © OpenStreetMap contributors (ODbL). Fonts: Inter and Noto Sans Bengali (SIL OFL).
