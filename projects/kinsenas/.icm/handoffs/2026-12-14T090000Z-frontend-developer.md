---
project: kinsenas
from: team-lead
to: frontend-developer
stage: development
created: 2026-12-14T09:00:00Z
base: 03f8b00
status: reported
---
# Handoff: frontend-developer - start-up splash screen

The user asked for a loader in place of the plain "Loading Kinsenas…" text shown while the app starts. They said the app does not get stuck there, so the boot logic stays as it is. This request does not authorize committing, pushing, merging, deploying or changing any gate.

Run by the team-lead acting as frontend-developer in the main session.

## Write scope

`projects/kinsenas/src/components/`
`projects/kinsenas/src/app/`
`projects/kinsenas/.icm/`

## Task

- [x] Splash screen for start-up and for "Opening your workspace".
- [x] Skeleton for the workspace route's Suspense fallback.

## Check

`npm test`, `npm run build`, `npm run lint` through `_tools/run_check.py` (lint: the 7 existing errors); `npm run build:android`, `npm run apk`; then
`python -I _tools/check_scope.py projects/kinsenas/.icm/handoffs/2026-12-14T090000Z-frontend-developer.md --base 03f8b00`

## Report

- Completed work:
  - New `SplashScreen`: the app mark with a slow breathing scale and a halo rippling out, the name and tagline, a short bar sliding along a track, and a status line ("Loading your budget…", then "Opening your workspace…").
  - The loops are CSS, so they run on the first paint from the static HTML, before the JavaScript loads (the slowest part on the APK). Framer Motion swaps the status line. Under reduced motion the mark and halo stay still, and the bar fades instead of moving.
  - The workspace route's Suspense fallback ("Loading…") is now the card skeleton.
  - A timeout and device-copy-first change to the start-up was written by mistake (it was a misreading of the request) and then reverted with `git checkout`. The boot logic is unchanged.
- Files modified: new `src/components/splash.tsx`; changed `src/components/screens.tsx`, `src/app/globals.css`, `src/app/(workspace)/layout.tsx`.
- Tests executed:
  - `npm test` pass, 203 tests; `npm run build` pass; `npm run lint` shows the 7 existing errors only (checks `2026-12-14T090000Z-*`).
  - Static export: `out/index.html` contains the splash. Rendered with its scripts removed at 375 px in light and dark mode, the bar moved (its transform changed between reads) and the mark animated.
  - Served normally, the app replaced the splash with the sign-in screen, with no console errors.
  - Both APKs rebuilt and verified by apksigner.
- Issues encountered: none open.
- Next recommended action: open the APK on a phone to see the splash at real start-up speed.
