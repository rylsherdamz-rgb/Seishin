# Seishin — Project State

## Status
Serverless Expo/RN life-management app; Android-first dev builds, MMKV storage.

## Current Focus
- 2026-12-23: Model gallery (download/pause/resume/switch/delete curated GGUFs) + iOS prep (system theme, native appearance, compact tab bar, simulator/EAS profiles). Uncommitted; needs on-device QA.
- 2026-11-21: PR #1 review — alarm plugin verified via prebuild; hardened inexact-alarm path (no lost alarms), FGS start rules, ringtone fallback. Needs a local release compile + device test before merge.
- 2026-10-16: Ported WIP prefs onto main's theme store (12/24h clock, week start, text size, density, start tab), new paged onboarding, TierBadge. Fixed backup restore not re-arming event alarms. Typecheck + 175 tests green; 7 commits unpushed.
- 2026-10-13: Production hardening — CI green again (TS 6 types), NIM key in SecureStore, llama.rn job queue, dead music deps removed, SDK 57 patches aligned (Hermes fix). Needs a new dev build.
- 2026-10-09: Merged feature branch to main. One close-safe `Sheet` for every bottom sheet (fixes floating empty sheets); live sync (60 s open / 15 min closed). Local theme/widgets WIP parked on `wip/local-theme-widgets`.
- 2026-08-24: Agentic OS initialized (kernel + @dev/@designer + /daily-sync).
- 2026-10-09: Smart capture + persistent reminders + connectors (ADR 0002). Needs a new dev build (expo-calendar).
- 2026-10-07: Calendar redesign (timeline/agenda/upcoming, quick add) + runtime theming (ADR 0001).

## Open Threads
- Expo Workflows deploy (ADR 0004): upload the Android keystore and the Google Service Account key with `eas credentials -p android`, link the GitHub repo in the Expo dashboard, then turn on the push trigger and remove `deploy-play` from ci.yml. Give the Play service account "Edit store listing".
- Model gallery QA: download, pause, kill app, resume; Use while another model is loaded; delete active model; low-space message; Import .gguf.
- iOS: simulator Release build runs (scene-lifecycle plugin required with Xcode 27). Still to see on screen: sheets with keyboard, a real model download/pause/resume, llama.rn load on a real iPhone.
- iOS first build (done 2026-12-24): `npm run ios` on this Mac or `npm run ios:sim:build`; then check tab bar, sheets, date pickers in dark themes, llama.rn load on device. Store release needs an Apple Developer account ($99/yr).
- PR #1 merge gate: local `bundleRelease` compiles; alarms ring with app killed, after reboot, and with "Alarms & reminders" access off; no Play deobfuscation warning.
- Play policy: USE_EXACT_ALARM + USE_FULL_SCREEN_INTENT + specialUse FGS each need a Play Console declaration; if USE_EXACT_ALARM is rejected, drop it and keep SCHEDULE_EXACT_ALARM.
- On-device QA after new build: NIM key survives upgrade (migrated to SecureStore); Smart capture while agent chat is generating.
- Remaining `npm audit` items are build-toolchain; runtime `query-string` (expo-router) waits for the next SDK.
- On-device QA: local agent tool calls with the real GGUF (add task/event/note, multi-step), Stop button mid-tool.
- On-device QA: open/close every sheet (calendar +, event form, item detail, note actions, note add/more/YouTube, agent attach, settings model, inbox) — no empty sheet left behind.
- On-device QA: text size / density scaling (calc(var()) in NativeWind), Monday week start in grid + Month widget, onboarding personalise page. `wip/local-theme-widgets` can be deleted once verified.
- On-device QA of dark themes inside native bottom sheets / date pickers.
- On-device QA: calendar sync with a real Google account; reminder actions with app killed.
