---
project: kinsenas
from: team-lead
to: frontend-developer
stage: development
created: 2026-12-12T12:00:00Z
base: 62c2f32
status: reported
---
# Handoff: frontend-developer - installable PWA and Android app

The user asked: "Make it installable (PWA) and make an android app for it, build it and give me the apk file". That request does not authorize committing, pushing, deploying, publishing to a store or setting any gate.

## Inputs

- Working (this run): `projects/kinsenas/src/`
- Reference (every run): `agency/roles/frontend-developer.md`
- Reference (this run): `src/node_modules/next/dist/docs/app/guides/progressive-web-apps.md`, `static-exports.md`

Do NOT load: other projects, other handoffs, the whole `docs/` folder.

## Write scope

`projects/kinsenas/src/`
`projects/kinsenas/.icm/`

## Task

- [x] PWA: manifest, icons, service worker, install button
- [x] Static export target (`KINSENAS_TARGET=android`) without server-only routes
- [x] Capacitor Android project, launcher icons and splash
- [x] Build the APK: after the user approved installing JDK 21 and the Android SDK into the user folder

## Check

`npm test`, `npm run build`, `npm run lint` through `_tools/run_check.py`, then `python -I _tools/check_scope.py projects/kinsenas/.icm/handoffs/2026-12-12T120000Z-frontend-developer.md --base 62c2f32`.

## Report

- Completed work:
  - PWA:
    - web manifest (`app/manifest.ts`) and icons in `public/icons/`, including a maskable icon and an apple-touch icon;
    - service worker `public/sw.js`. It caches only the app shell and static files, never Supabase or any `/auth/` path, and skips RSC requests;
    - `components/pwa.tsx` registers the service worker in production web builds only, and adds an "Install app" button to Settings > Data.
  - Static export: `next.config.ts` exports into `out/` when `KINSENAS_TARGET=android`. Two routes changed to make that possible:
    - the `/auth/callback` route handler is now a client page (`components/auth-callback.tsx`). The browser client holds the PKCE verifier, so the code is exchanged in the browser, and an existing session counts as success;
    - `/accounts/[id]` is now `/accounts/detail?id=`.
  - Android: Capacitor 9.2.0 project in `android/` (`appId` `app.kinsenas`). Launcher icons and splash screens come from `scripts/generate-icons.mjs`.
  - Mobile header: padded for the status bar with `env(safe-area-inset-top)`.
  - New npm scripts: `build:android`, `apk`, `icons`.
  - Lint now ignores `android/**` and `dist/**`.
- Files modified:
  - new: `app/manifest.ts`, `app/auth/callback/page.tsx`, `components/{pwa,auth-callback}.tsx`, `public/sw.js`, `public/icons/*`, `capacitor.config.ts`, `scripts/{build-android,build-apk,generate-icons}.mjs`, `android/`;
  - removed: `app/auth/callback/route.ts`;
  - moved: `app/(workspace)/accounts/[id]` to `accounts/detail`;
  - changed: `components/{screens,shell,providers}.tsx`, `app/layout.tsx`, `next.config.ts`, `eslint.config.mjs`, `package.json`, `package-lock.json`, `.gitignore`, `README.md`.
- Tests executed:
  - `npm test`: 94 passed;
  - `npm run build`: passed;
  - `KINSENAS_TARGET=android next build`: passed, all 13 routes static;
  - `npm run lint`: the same 7 react-hooks errors as before, none new;
  - against `next start`: `/`, `/manifest.webmanifest`, `/sw.js`, `/icons/icon-512.png`, `/auth/callback` and `/accounts/detail` all return 200, and the page links the manifest and the apple-touch icon;
  - `npm run build:android` then `npm run apk`: BUILD SUCCESSFUL. `src/dist/kinsenas-debug.apk` (5.5 MB) is package `app.kinsenas` 1.0, target SDK 37, minimum SDK 26, signed with the Android debug key (checked with apksigner), and bundles the exported site;
  - no Lighthouse or installability audit, no browser check of the service worker, and the APK was not installed on a device or emulator.
- Issues encountered:
  - The APK was first blocked because the machine had no JDK or Android SDK. With the user's approval, Microsoft JDK 21 went to `%LOCALAPPDATA%\Programs\jdk-21` and the Android SDK (platform 37.0, build-tools 37.0.0, platform-tools) to `%LOCALAPPDATA%\Android\Sdk`, with the SDK licenses accepted. The first Gradle build took 12m 30s.
  - In the app, links in confirmation and reset emails open the browser, not the app.
  - Capacitor sends paths without an extension to `index.html`, so a full reload on an inner route shows the root page first.
