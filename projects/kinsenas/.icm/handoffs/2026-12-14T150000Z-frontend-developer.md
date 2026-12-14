---
project: kinsenas
from: team-lead
to: frontend-developer
stage: development
created: 2026-12-14T15:00:00Z
base: 03f8b00
status: reported
---
# Handoff: frontend-developer - APK download button and in-app update notice (GitHub Releases)

The user asked for a download button for the APK, shown on the web and in the PWA and hosted on GitHub Releases, and for an "Update available" notice inside the APK. Creating releases on GitHub is the user's step. This request does not authorize publishing, committing, pushing or deploying.

Run by the team-lead acting as frontend-developer in the main session.

## Write scope

`projects/kinsenas/src/components/`, `src/lib/`, `src/tests/`, `src/scripts/`, `src/next.config.ts`, `projects/kinsenas/.icm/`

## Report

- Completed work:
  - `lib/domain/release.ts` picks the newest Kinsenas release: tags `kinsenas-v<version>`, published (not draft or prerelease), with a `kinsenas.apk` asset. Other projects' releases in the repo are ignored. It also compares versions by number and formats file sizes.
  - `lib/release.ts` reads the releases from the GitHub API, which allows browser requests (a release file doesn't), and reuses a lookup for 6 hours. It also detects where the app is running: the APK, Android web or PWA, or elsewhere. APP_VERSION comes from package.json through next.config.ts.
  - `components/app-release.tsx`:
    - The banner above every page offers "Get the Kinsenas Android app" to Android web and PWA users until dismissed.
    - Inside the APK, the banner says "Kinsenas X is available" when a newer release exists, until it is installed or that version is skipped. The capture edition gets the capture APK and a USB note.
    - New Settings → App group with an "Android app" card. In the APK it shows the version and a "Check for updates" button (with a pending state). Elsewhere it shows "Download APK" and a "How to install" section.
  - `npm run apk:release` prints the tag to use.
- Tests executed:
  - New `tests/release.test.ts`; `npm test` pass, 206 tests. `npm run build` pass; lint at the 7 existing errors.
  - Browser:
    - The real GitHub API call succeeded from the page (200, 0 releases yet).
    - With a made-up cached release at 375 px with an Android user agent, the banner showed "Download APK (10.3 MB)", and × hid it and stored the choice.
    - The Settings card showed the download and install steps.
    - Test storage was cleaned up.
  - Static export contains the version. Debug APKs build.
- Issues encountered:
  - The in-APK update notice can't run in a desktop browser. Its version check is unit-tested, but it is not seen on a phone until two releases exist.
  - The GitHub API allows 60 unauthenticated calls an hour per network, which is why lookups are reused for 6 hours.
- Next recommended action: the user publishes release kinsenas-v0.1.0 with both APKs, then bumps the version to check the update notice on the phone.
