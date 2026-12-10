# D-Metro design system

Inspired by the clean card-based transit mockups shared as reference and by the Dhaka MRT-6 identity (green line colour, green-white-red train livery) — but its own language: calm neutrals, one confident green, red reserved for the journey you're on.

## Colour (`src/theme/tokens.ts`)

| Token | Light | Dark | Use |
|---|---|---|---|
| `primary` | `#00704A` | `#2FBF85` | Actions, selected states |
| `line6` | `#006747` | `#2FBF85` | The MRT-6 line itself |
| `accent` | `#D7263D` | `#FF5A6E` | Your selected journey, destination |
| `bg` / `surface` | `#F4F6F5` / `#FFFFFF` | `#0B1311` / `#121C19` | Canvas / cards |
| `warning` | `#B26B00` | `#F0B450` | "Estimated" badges |
| `info` | `#2B5FD9` | `#7EA2FF` | "Saved data", user location |

Dark mode is tuned separately: greens are lifted for contrast on near-black green surfaces, shadows replaced by borders. All text pairs meet WCAG AA.

## Type

- Latin: **Inter** (SF Pro is licensed for Apple platforms only, so it can't ship in an Android APK).
- Bangla: **Noto Sans Bengali**, applied automatically when the language is বাংলা; line heights grow 18% so matras never clip.
- Scale: display 30/36 · title 22/28 · headline 18/24 · body 15/22 · callout 14/20 · caption 12/16 · micro 11/14. Text follows the system font size up to 1.6×.

## Spacing & shape

4-pt base (`xs 4 · sm 8 · md 12 · lg 16 · xl 20 · xxl 28`). Radii: 10 / 14 / 20 / 28. Minimum touch target 44×44 (most controls 48–56).

## Components (`src/ui`)

`Text`, `Card`, `Button` (primary/secondary/ghost/danger), `Chip`, `Segmented`, `Row`, `InfoBadge`, `Notice`, `Stat`, `Skeleton`, `EmptyState`, `Sheet` (animated bottom sheet), `Screen` (safe areas, offline banner, pull-to-refresh), `StationPickerField` + searchable sheet, `StationCode` (G1…G16 chip), `LineSchematic` (SVG, highlights journeys, dashes planned stations), `CityMap`, `FareResult`.

## Truth badges

| Badge | When |
|---|---|
| **Live** (green) | Only for an official operator feed — unused until one exists. |
| **Estimated** (amber) | Timetable-based departures, ride times, walking times. |
| **Saved data** (blue) | Last card scan, cached places, offline data. |
| **Entered by you** (grey) | Manual balance notes. |
| **Not available** (grey) | No reliable information. |

## Motion & feedback

Spring-animated sheets, pulsing skeletons, press-scale on cards, haptics on selection, success/error haptics on card scans. All animations use the native driver.

## Accessibility

Every interactive element has a role and label; tab bar and headers are announced; live regions announce scan prompts; colour is never the only signal (badges have text and icons).
