# ADR 0004 — Expo Workflows deploy + Play listing as code

**Date:** 2026-12-24 · **Status:** Accepted

## Context
ADR 0003's GitHub Actions job (`ci.yml` → `deploy-play`) works, but needs
signing and Play keys rebuilt from GitHub secrets, and the Play store listing
(icon, feature graphic, screenshots, text) was only ever edited by hand.

## Decision
- **Expo Workflows:** `.eas/workflows/deploy-play.yml` runs typecheck, tests and
  a listing dry run, then builds and submits on Expo's servers. It uses new
  `eas.json` profiles `build.play` (remote credentials) and `submit.play` (the
  Play key stored on EAS). It's manual only (`npm run play:deploy`) until the
  keys are on EAS, so `main` isn't built twice.
- **Switching main deploys to Expo:** once the upload keystore and the Google
  Service Account key are uploaded with `eas credentials -p android` and the
  GitHub repo is linked in the Expo dashboard, add
  `push: { branches: [main] }` to the workflow and remove `deploy-play` from
  `ci.yml`.
- **Listing as code:** text lives in `store/listing.md`, and Play-ready images
  in `store/play/` (`npm run play:assets` makes them from `assets/icon.png` and
  `store/`). Screenshot order is set in `store/play/listing.json`.
  `scripts/store/play-listing.mjs` uploads everything in one edit with the
  Android Publisher API; it needs no extra dependencies.
  `.github/workflows/play-listing.yml` runs it when those files change on
  main, and CI runs `--dry-run` on every PR.

## Consequences
- The Play service account needs the "Edit store listing" permission.
- Uploading replaces all images of each type on Play. Edits to a published app
  go to Google review.
- Play allows at most 8 phone screenshots; 08-themes and the spares are not
  uploaded.
