# ADR 0003 — EAS → Google Play deploy pipeline

**Date:** 2026-11-02 (revised 2026-12-02) · **Status:** Accepted

## Context
Play releases were built with `eas build` and uploaded to Play Console by
hand. `release.yml` already turns EAS APK builds into GitHub Releases
(sideloading), but nothing shipped the AAB to Play.

## Decision
`.github/workflows/ci.yml`:
- `check` (typecheck + jest, UTC and Asia/Manila) gates everything.
- `deploy-play` runs on every push to `main` (except `**.md` / `data/**`)
  and on manual runs: `eas build --profile production --wait` (AAB, remote
  `versionCode` autoIncrement), then `eas submit --id` → Play **internal**
  track as a **draft**.
- Signing reuses `scripts/ci/eas-credentials.sh` and the `SEISHIN_UPLOAD_*`
  secrets (same as `release.yml`). The Play service account comes from
  `GOOGLE_SERVICE_ACCOUNT_JSON`. All credential files are deleted after.
- `releaseStatus: "draft"` while the app is unpublished (Play rejects
  non-draft releases on draft apps). Change it to `"completed"` after the
  first production review passes.
- Deploys never cancel each other (versionCode is bumped once a build starts);
  only PR runs cancel in-progress CI.
- APKs for testing stay in `release.yml` (manual run or `v*` tag).

## Consequences
- Every merge to main costs one EAS Android build.
- Required secrets: `EXPO_TOKEN`, `SEISHIN_UPLOAD_KEYSTORE_BASE64`,
  `SEISHIN_UPLOAD_STORE_PASSWORD`, `SEISHIN_UPLOAD_KEY_ALIAS`,
  `SEISHIN_UPLOAD_KEY_PASSWORD`, `GOOGLE_SERVICE_ACCOUNT_JSON`.
- Google Play requires the first AAB to be uploaded manually in Play Console
  before the API (and so `eas submit`) can upload builds.
- Promotion internal → closed/production stays a manual Play Console step.
