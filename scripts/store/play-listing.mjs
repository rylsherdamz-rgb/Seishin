#!/usr/bin/env node
// Push the Google Play store listing (text, icon, feature graphic, phone
// screenshots) from the repo to Play Console through the Android Publisher API.
//
//   node scripts/store/play-listing.mjs --dry-run   # check limits and sizes, no network
//   node scripts/store/play-listing.mjs             # upload and commit one edit
//
// Text comes from store/listing.md, images from store/play/ (made by
// scripts/store/prepare-play-assets.sh), screenshot order from
// store/play/listing.json. The service-account key is read from
// $GOOGLE_SERVICE_ACCOUNT_JSON or ./google-service-account.json; the account
// needs "Edit store listing" permission in Play Console.
import { createSign } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("../..", import.meta.url).pathname;
const PLAY = join(ROOT, "store/play");
const API = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications";
const UPLOAD = "https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications";
const dryRun = process.argv.includes("--dry-run");

const fail = (msg) => {
  console.error(`::error::${msg}`);
  process.exit(1);
};

// ---- Listing text from store/listing.md ("## App name (max 30)" sections) ----
const md = readFileSync(join(ROOT, "store/listing.md"), "utf8");
const section = (heading) => {
  const m = md.match(new RegExp(`^## ${heading}[^\\n]*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, "m"));
  if (!m) fail(`store/listing.md has no "## ${heading}" section`);
  return m[1].trim();
};
const listing = {
  title: section("App name"),
  shortDescription: section("Short description"),
  fullDescription: section("Full description"),
};
for (const [key, max] of [["title", 30], ["shortDescription", 80], ["fullDescription", 4000]]) {
  const len = [...listing[key]].length;
  if (len > max) fail(`${key} is ${len} characters, Play allows ${max}`);
}

// ---- Images ----
const config = JSON.parse(readFileSync(join(PLAY, "listing.json"), "utf8"));
const pkg = config.packageName;
const lang = config.language;

const size = (file) => {
  const b = readFileSync(file);
  if (b.readUInt32BE(0) === 0x89504e47) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20), type: "image/png" };
  if (b.readUInt16BE(0) === 0xffd8) {
    for (let i = 2; i < b.length; ) {
      const marker = b.readUInt16BE(i);
      if (marker >= 0xffc0 && marker <= 0xffcf && ![0xffc4, 0xffc8, 0xffcc].includes(marker))
        return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5), type: "image/jpeg" };
      i += 2 + b.readUInt16BE(i + 2);
    }
  }
  fail(`${file} is not a PNG or JPEG`);
};
const image = (rel, check) => {
  const file = join(PLAY, rel);
  if (!existsSync(file)) fail(`missing ${file}; run scripts/store/prepare-play-assets.sh`);
  const s = size(file);
  const problem = check(s);
  if (problem) fail(`${rel}: ${problem} (${s.w}x${s.h})`);
  return { file, ...s };
};
const images = {
  icon: [image("icon.png", (s) => (s.w === 512 && s.h === 512 ? null : "icon must be 512x512"))],
  featureGraphic: [image("feature-graphic.png", (s) => (s.w === 1024 && s.h === 500 ? null : "feature graphic must be 1024x500"))],
  phoneScreenshots: config.phoneScreenshots.map((rel) =>
    image(rel, ({ w, h }) => {
      if (Math.min(w, h) < 320 || Math.max(w, h) > 3840) return "sides must be 320-3840 px";
      if (Math.max(w, h) > 2 * Math.min(w, h)) return "aspect ratio is over 2:1";
      return null;
    }),
  ),
};
if (images.phoneScreenshots.length < 2 || images.phoneScreenshots.length > 8)
  fail(`Play needs 2-8 phone screenshots, listing.json has ${images.phoneScreenshots.length}`);

console.log(`${pkg} [${lang}] "${listing.title}"`);
console.log(`  short: ${[...listing.shortDescription].length}/80, full: ${[...listing.fullDescription].length}/4000`);
for (const [type, list] of Object.entries(images)) console.log(`  ${type}: ${list.map((i) => `${i.w}x${i.h}`).join(", ")}`);
if (dryRun) {
  console.log("Dry run OK, nothing uploaded.");
  process.exit(0);
}

// ---- Auth: service-account JWT → OAuth access token ----
const keyJson = process.env.GOOGLE_SERVICE_ACCOUNT_JSON || (existsSync(join(ROOT, "google-service-account.json")) && readFileSync(join(ROOT, "google-service-account.json"), "utf8"));
if (!keyJson) fail("set GOOGLE_SERVICE_ACCOUNT_JSON or add ./google-service-account.json");
const key = JSON.parse(keyJson);
const b64url = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const unsigned = `${b64url({ alg: "RS256", typ: "JWT" })}.${b64url({
  iss: key.client_email,
  scope: "https://www.googleapis.com/auth/androidpublisher",
  aud: key.token_uri || "https://oauth2.googleapis.com/token",
  iat: now,
  exp: now + 3600,
})}`;
const signature = createSign("RSA-SHA256").update(unsigned).sign(key.private_key).toString("base64url");
const tokenRes = await fetch(key.token_uri || "https://oauth2.googleapis.com/token", {
  method: "POST",
  headers: { "content-type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${unsigned}.${signature}` }),
});
if (!tokenRes.ok) fail(`Google sign-in failed: ${tokenRes.status} ${await tokenRes.text()}`);
const { access_token } = await tokenRes.json();

const call = async (method, url, body, type = "application/json") => {
  const res = await fetch(url, {
    method,
    headers: { authorization: `Bearer ${access_token}`, ...(body ? { "content-type": type } : {}) },
    body: body && type === "application/json" ? JSON.stringify(body) : body,
  });
  if (!res.ok) fail(`${method} ${url.replace(/\?.*/, "")} → ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
};

// ---- One edit: text, then replace each image set, then commit ----
const edit = await call("POST", `${API}/${pkg}/edits`, {});
const base = `${API}/${pkg}/edits/${edit.id}`;
try {
  await call("PUT", `${base}/listings/${lang}`, { language: lang, ...listing });
  console.log("✓ listing text");
  for (const [type, list] of Object.entries(images)) {
    await call("DELETE", `${base}/listings/${lang}/${type}`);
    for (const img of list)
      await call("POST", `${UPLOAD}/${pkg}/edits/${edit.id}/listings/${lang}/${type}?uploadType=media`, readFileSync(img.file), img.type);
    console.log(`✓ ${type} (${list.length})`);
  }
  await call("POST", `${base}:commit`);
  console.log(`Committed edit ${edit.id}. Changes to a published app go to Google review.`);
} catch (err) {
  await fetch(base, { method: "DELETE", headers: { authorization: `Bearer ${access_token}` } }).catch(() => {});
  throw err;
}
