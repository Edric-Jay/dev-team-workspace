---
project: kinsenas
from: team-lead
to: frontend-developer
stage: development
created: 2026-12-14T13:00:00Z
base: 03f8b00
status: reported
---
# Handoff: frontend-developer - release-signed APK build

The user asked how to build a release APK signed with their own key instead of the debug key. The key and its passwords are the user's to create and keep. This request does not authorize writing secrets, committing, pushing or deploying.

Run by the team-lead acting as frontend-developer in the main session.

## Write scope

`projects/kinsenas/src/android/`
`projects/kinsenas/src/scripts/`
`projects/kinsenas/src/package.json`
`projects/kinsenas/src/.gitignore`
`projects/kinsenas/.icm/`

## Report

- Completed work:
  - `android/app/build.gradle` signs release builds with the key named in `android/keystore.properties` (git-ignored). Passwords can come from the file or from the `KINSENAS_STORE_PASSWORD` and `KINSENAS_KEY_PASSWORD` environment variables.
  - versionName and versionCode now come from package.json (`0.1.0` gives code 100).
  - `npm run apk:release` builds `dist/kinsenas.apk` and `dist/kinsenas-capture.apk`, and refuses to run with a clear message when no key is set up.
  - `keystore.properties.example` explains each field.
  - `.gitignore` covers keystore.properties, `*.jks` and `*.keystore`.
  - proguard keeps `app.kinsenas.**` for the minified release build.
- Tests executed:
  - With a throwaway test key, made in the scratch folder and deleted afterwards (never in the repo): the release build passed for both editions, 10.25 MB each (debug is 15.3 MB). apksigner showed the test certificate, and aapt2 showed versionCode 100, versionName 0.1.0 and 0.1.0-capture.
  - With no keystore.properties, the release command is refused.
  - `npm run apk` (debug) still builds.
- Issues encountered:
  - The release build is minified (R8). Capacitor's own rules keep the plugins and app classes are kept, but it has not been run on a phone yet.
  - A release-signed APK can't install over the current debug-signed install. Switching once needs an uninstall, so back up first.
- Next recommended action: the user creates the key with keytool, fills in keystore.properties, runs `npm run apk:release`, and installs on a phone to check the widget, share, OCR and capture.
