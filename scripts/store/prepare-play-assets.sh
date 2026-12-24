#!/usr/bin/env bash
# macOS: turn the source art into the exact files Google Play accepts, in store/play/.
#   icon            512x512 PNG (from assets/icon.png)
#   feature graphic 1024x500 24-bit PNG (copied as-is)
#   screenshots     JPEG, no transparency (Play rejects PNGs with alpha)
# Re-run after changing assets/icon.png, the feature graphic or any screenshot.
set -euo pipefail
cd "$(dirname "$0")/../.."
out=store/play
rm -rf "$out/screenshots"; mkdir -p "$out/screenshots"
sips -z 512 512 assets/icon.png --out "$out/icon.png" >/dev/null
cp store/feature-graphic/feature-graphic.png "$out/feature-graphic.png"
for f in store/screenshots/*.png; do
  sips -s format jpeg -s formatOptions 92 "$f" --out "$out/screenshots/$(basename "${f%.png}").jpg" >/dev/null
done
ls -la "$out" "$out/screenshots"
