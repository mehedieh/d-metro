# Versioning & releases

D-Metro follows [Semantic Versioning](https://semver.org): `vMAJOR.MINOR.PATCH`.

| Change | Bump | Example |
|---|---|---|
| Bug fix, data correction | PATCH | v1.0.0 → v1.0.1 |
| New feature, backwards compatible | MINOR | v1.0.1 → v1.1.0 |
| Breaking change (e.g. dataset `schemaVersion` bump) | MAJOR | v1.1.0 → v2.0.0 |

Data-only changes (fares, schedules, alerts) don't need a release — publish them from the admin dashboard.

## Checklist

1. `main` is green in **CI** and **Android APK**.
2. Update `version` in `package.json` to match the tag (dev builds use it as their versionName).
3. Update `data/metro.json` `dataVersion` if bundled data changed, then `npm run seed:sql`.
4. Commit, then:
   ```bash
   git tag v1.1.0
   git push origin main v1.1.0
   ```
5. **Android Release** builds a signed universal APK, verifies it, and creates the GitHub Release with notes generated from commits since the previous tag, plus a `.sha256` file.
6. Install the release APK on a real phone and run the smoke test: Home loads, fare Uttara North → Motijheel shows ৳100 / ৳90, card scan works, language switch works.

To rebuild an existing tag (e.g. after adding signing secrets): **Actions → Android Release → Run workflow** with the tag.
