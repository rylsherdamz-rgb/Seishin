# Play Store assets

**Automated upload:** `store/play/` holds the exact files Play gets: a 512×512
icon, the feature graphic and JPEG screenshots. Regenerate them with
`npm run play:assets`, and set the order in `store/play/listing.json` (8
maximum). Text comes from `listing.md`. Pushing changes to main runs
`.github/workflows/play-listing.yml`, which uploads everything. To check
without uploading: `node scripts/store/play-listing.mjs --dry-run`.

Everything for the Seishin store listing, captured from the real app (release
build, Infinix X6812B) over adb with sample data — no personal data.

## Screenshots — `screenshots/`

1116×2232 PNG, status/navigation bars cropped, exactly 2:1 (Play's limit).
Upload in this order (Play shows the first 3–4 most):

| File | Shows |
|---|---|
| 01-calendar.png | Today timeline with tasks strip |
| 03-tasks.png | Tasks grouped Overdue / Today / Upcoming |
| 04-add-task.png | Quick add with date chips |
| 02-agenda.png | Agenda view |
| 05-task-detail.png | Checklist task with progress and reminders |
| 06-notes.png | Coloured notes grid |
| 07-alarm.png | Full-screen event alarm |
| 08-themes.png | Themes and accent colours |
| 11-dark-mode.png | Midnight theme |
| 09-upcoming.png, 10-note.png | Spares |

## Feature graphic — `feature-graphic/feature-graphic.png`

1024×500, 24-bit PNG with no transparency, as Play requires. Upload it under Store listing → Graphics → Feature graphic.
The source is `feature-graphic/feature-graphic.html`, which uses the app icon and screenshots 01 and 03. Re-render with:

    google-chrome-stable --headless=new --hide-scrollbars --allow-file-access-from-files \
      --window-size=1024,500 --virtual-time-budget=5000 --screenshot=/tmp/fg.png \
      "file://$PWD/store/feature-graphic/feature-graphic.html"
    magick /tmp/fg.png -alpha off PNG24:store/feature-graphic/feature-graphic.png

## Promo video — `video/seishin-promo.mp4`

27 s, 1920×1080, 30 fps, with music and sound effects (−16 LUFS). All
motion graphics: the app's real screens (calendar, tasks, notes, alarm,
themes) rebuilt as large animated UI, no screen-recording zooms. Play only
accepts a YouTube link: upload it to YouTube (Unlisted is fine) and paste the
URL in Play Console → Main store listing → Video.

- `video/promo/` — the HyperFrames source, one scene per file in
  `compositions/`. Copy and timing live there; sounds are the `<audio>` tags in
  `index.html`. Re-render: `cd store/video/promo && npx hyperframes render --output ../seishin-promo.mp4`.
- `video/promo/assets/sfx/` — ElevenLabs sound effects and the music bed
  (sound-generation loop; their Music API needs a paid plan).
- `video/raw/` — the original adb screen recordings, kept for reference.

## Re-capturing

1. Back up your real data (Settings → Backup & restore; open the Notes tab first on builds before 2026-10-22).
2. **Disconnect calendar sync** (Connectors) — otherwise demo data is copied into your Google Calendar.
3. `node scripts/demo-backup.mjs` → restore it with *Replace all*.
4. `scripts/store/capture.sh demo-on`, then `shot <name>` / `record <name> <secs>`.
5. Restore your own backup, reconnect calendars.
