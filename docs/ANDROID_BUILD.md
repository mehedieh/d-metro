# Android build & APK pipeline

D-Metro is built entirely on GitHub-hosted runners with a **native Gradle build** — no Android Studio, no local Gradle, and no paid build service (Expo EAS is not used, so there are no build credits to buy).

## How it works

```
push / tag ─► ci.yml            data validation · 26 unit tests · type-check · lint · DB migrations + RLS
           └► android-apk.yml   (push to main, manual)  ─┐
           └► android-release.yml (tag vX.Y.Z)          ─┴► .github/actions/build-apk
                                                             1 npm ci  (or npm install + expo install --fix)
                                                             2 validate data · test · type-check
                                                             3 expo prebuild --platform android
                                                             4 ./gradlew assembleRelease
                                                             5 apksigner sign  (release key from secrets)
                                                             6 verify: zip integrity, aapt2 package/version/ABIs, apksigner verify, size
                                                             7 dist/D-Metro-vX.Y.Z-<abi>.apk + .sha256
```

| Workflow | Trigger | Output |
|---|---|---|
| `ci.yml` | push to `main`, every pull request, manual | Checks only. Never builds or publishes an APK for PRs. |
| `android-apk.yml` | push to `main` (code changes), manual | `D-Metro-v1.0.0-build.<run>-arm64.apk` artifact, kept 30 days. Manual runs can choose `universal`. |
| `android-release.yml` | tag `vMAJOR.MINOR.PATCH`, manual (existing tag) | Signed universal APK attached to a GitHub Release + artifact (90 days). |

Any failing step stops the job; a broken or unverified APK is never uploaded, and a release is never published without the release signature.

## Download an APK

1. GitHub → **Actions** → **Android APK** → pick a green run.
2. Scroll to **Artifacts** → download `D-Metro-v….apk` (GitHub delivers it inside a .zip; unzip to get the `.apk`).
3. The run's **Summary** shows version, ABIs, size, signing key and SHA-256.

Tagged releases appear under **Releases** with the APK attached directly.

## Trigger a build manually

**Actions → Android APK → Run workflow →** choose branch and `arm64` (fast, modern phones) or `universal` (also 32-bit `armeabi-v7a` budget phones and x86 emulators).

## Configure release signing (one time)

1. Create a keystore (keep it and its passwords safe — losing it means users must uninstall to update):
   ```bash
   keytool -genkeypair -v -keystore dmetro-release.keystore -alias dmetro \
     -keyalg RSA -keysize 4096 -validity 10000
   base64 -w0 dmetro-release.keystore > keystore.b64      # macOS: base64 -i dmetro-release.keystore
   ```
2. GitHub → **Settings → Secrets and variables → Actions → New repository secret**:

   | Secret | Value |
   |---|---|
   | `ANDROID_KEYSTORE_BASE64` | contents of `keystore.b64` |
   | `ANDROID_KEYSTORE_PASSWORD` | keystore password |
   | `ANDROID_KEY_ALIAS` | `dmetro` (or your alias) |
   | `ANDROID_KEY_PASSWORD` | key password |

3. Delete `keystore.b64`. Never commit keystores — `.gitignore` blocks `*.keystore` and `*.jks`.

The workflow decodes the keystore into the runner's temp folder, signs with `apksigner`, and deletes it in the same step. Without these secrets, development APKs are signed with the debug key and named `…-debugsigned.apk` (installable for testing, not for distribution), and the release workflow **fails on purpose** before building.

## Optional: connect the backend

Settings → Secrets and variables → Actions → **Variables** (not secrets — these values are public by design and protected by Row Level Security):

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_ANON_KEY`

Without them the APK is fully offline-capable using `data/metro.json`.

## Create a tagged release

```bash
git tag v1.0.0
git push origin v1.0.0
```

See [RELEASING.md](RELEASING.md) for version rules.

## Android version code

- Development builds: `versionCode` = GitHub run number, `versionName` = `package.json` version.
- Releases: `versionCode = major×1,000,000 + minor×10,000 + patch×100` (v1.2.3 → 1,020,300), so a release always upgrades any development build.
- To change the scheme, edit the *Compute version* step in `android-apk.yml` and *Resolve tag* in `android-release.yml`. `app.config.js` reads `DMETRO_VERSION_NAME` / `DMETRO_VERSION_CODE`.

## Troubleshooting

| Symptom | Fix |
|---|---|
| *Install dependencies* fails with peer-dependency errors | `.npmrc` sets `legacy-peer-deps`. Run `npm install && npx expo install --fix` locally once and **commit `package-lock.json`** — CI then uses `npm ci` for reproducible builds. |
| *Type-check* fails | Run `npm run typecheck` locally; the job prints file and line. |
| Gradle `OutOfMemoryError` / daemon killed | Memory is raised to 4 GB in the build action; for universal builds you can lower ABIs or rerun. |
| `Release signing secrets are not configured` | Add the four secrets above. |
| `versionName … != …` in *Verify APK* | The tag and computed version differ; make sure the tag is `vX.Y.Z`. |
| `Universal APK is missing armeabi-v7a` | `reactNativeArchitectures` was overridden; check the workflow input. |
| Card screen says *not included in this version* | The native module wasn't compiled in. `modules/dmetro-nfc/android/` must be committed (the root `.gitignore` only ignores `/android/`). The *Verify APK* step now fails the build if the module is missing. |
| APK installs but card reading says *not supported* | The phone has no NFC hardware. See [NFC.md](NFC.md). |
| “App not installed” when updating | The new APK is signed with a different key (debug vs release) — uninstall first. |

Logs for each step are expandable in the run; Gradle runs with `--stacktrace`.
