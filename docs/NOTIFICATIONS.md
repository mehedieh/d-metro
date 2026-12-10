# Notifications

## Working now (local notifications, no server needed)
- **Arrival reminders** — fired by passenger journey tracking when you are within ~900 m of your stop and on arrival.
- **Low card balance** — after a scan, when the balance is below the threshold you set for that card.
- Channels: `journey` (high importance, vibration), `card`, `alerts`. Each category can be switched off in Settings.

## Service-disruption push (needs one-time setup)
Alerts are already published from the admin dashboard and shown in the app (Home + Service updates, refreshed every 5 minutes while open). To push them to closed apps:

1. Create a Firebase project, add an Android app with package `com.mehedieh.dmetro`, download `google-services.json`.
2. Store it as a base64 repository secret and write it to the project root in the build action before `expo prebuild`; set `android.googleServicesFile` in `app.config.js`.
3. Register Expo push tokens (opt-in) in a new `push_tokens` table and send from a Supabase Edge Function triggered when an alert is published.

D-Metro never generates alerts itself; every push must come from an alert with a recorded source.
