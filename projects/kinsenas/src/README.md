# Kinsenas

Kinsenas is a payday-period expense tracker. Each calendar month stores its own payday dates. Income, expenses, limits, rollover, bills, and the plan follow the period between those dates. The default buckets are Needs, Wants, and Savings (50/30/20 of planned take-home), which are separate from categories. The app does not organize the workspace as a calendar month, and it does not repeat one weekly or twice-monthly rule forever.

## Local install

```bash
cd projects/kinsenas/src
npm install
```

## Environment

Copy `.env.example` to `.env.local` and fill in the two public values after you create a Supabase project:

```
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
```

Use the project URL and the anon (public) key. Do not put the service-role key in `.env.local`, in source, or in the browser. This repository does not include a remote Supabase project or any real keys.

Sample workspaces run entirely in the browser. They do not write rows into user tables.

## Database

Apply `supabase/migrations/20261209120000_init.sql` in the Supabase SQL editor, or with the Supabase CLI against a project you provision yourself (`supabase db query --file supabase/migrations/20261209120000_init.sql` or `supabase db push` after linking). The migration enables row level security on every user-owned table and adds select, insert, update, and delete policies that succeed only when `user_id` matches `auth.uid()`.

Those policies were not executed against a database while this app was built. There is no linked database in this workspace.

In the Supabase dashboard:

1. Create a project.
2. Enable the Email provider under Authentication.
3. Add `http://localhost:3000/auth/callback` to the redirect allow list, and set the site URL to `http://localhost:3000`.
4. Run the migration SQL.
5. If email confirmations are enabled, confirm the address before the first sign-in. The app tells you to check your email when sign-up does not return a session.
6. Copy the project URL and anon key into `.env.local`.

New tables are granted to `authenticated` only. The anon role cannot read or write them. The browser still uses the anon key; a signed-in session sends the user JWT, which uses the `authenticated` role.

On first sign-in the app creates a profile, seeds the expense categories Groceries, Dining, Housing, Transport, Health, Shopping, Clothing, Leisure, and Other, the income categories Salary, Freelance, Business, Allowance, Refund, Interest, Gift, and Other income, and adds the Needs, Wants, and Savings buckets. Seeded categories are not financial records, so the base currency stays editable until an account, transaction, bill, bucket limit, payday plan, or savings goal exists. Apply `supabase/migrations/20261209160000_shares_and_salary.sql`, then `supabase/migrations/20261210120000_default_currency_php.sql`, after the earlier migrations. Then apply `supabase/migrations/20261212120000_income_categories_and_bill_schedules.sql`: it adds income categories, bill frequency and duration, skipped bill dates and the one-step bill payment. It rewrites existing rows, so back up the database first. Then apply `supabase/migrations/20261213120000_features_2_to_8.sql`: it adds partial bill payments ("Mark as fully paid"), the debt amount on bills, and the `restore_backup` function used by Settings > Data > Restore backup. It keeps every existing row. Those files were not executed against a database in this workspace. New profiles default to PHP.

## Develop

```bash
npm run dev
```

Open `http://localhost:3000`. Without Supabase keys you can still open a filled or empty sample workspace from the signed-out screen.

## Test

```bash
npm test
```

Tests cover payday periods, transaction rules, rollover, CSV rejection, and a static check of the migration file. They do not call the network or Supabase.

Exporting a split expense writes one CSV row per line. Importing that file creates a separate expense for each line. The import does not recreate the original split transaction.

## Production build

```bash
npm run build
```

Do not deploy from this setup until a human provisions Supabase and reviews the release.

## Install as an app (PWA)

The production site is installable: it has a web manifest (`app/manifest.ts`), icons in `public/icons/` and a service worker (`public/sw.js`) that registers only in production builds. Browsers allow installation only over HTTPS or on `localhost`. Chrome and Edge show "Install app" in the address bar, and Settings > Data shows an "Install app" button when the browser offers it. On iPhone, use Share > Add to Home Screen.

The service worker caches the app shell and static files so the app can open offline. It never caches Supabase data: that is on another origin, and the worker ignores it.

Regenerate the icons (web, Android launcher and splash) after changing the design in `scripts/generate-icons.mjs`:

```bash
npm run icons
```

## Android app

The Android app is a Capacitor shell (`android/`) around a static export of this site. The export holds the Supabase URL and anon key from `.env.local`, the same public values the web bundle already ships.

You need JDK 21 (`JAVA_HOME`) and the Android SDK (`ANDROID_HOME`, or `sdk.dir` in `android/local.properties`). Android Studio installs both.

```bash
npm run build:android   # static export into out/, then copy it into android/
npm run apk             # debug APK at dist/kinsenas-debug.apk
```

The debug APK is signed with the local debug key. You can sideload it, but it can't go on the Play Store. A Play Store release needs a release keystore, kept out of git.

Limits in the app:

- Sign in with email and password works. The links in sign-up confirmation and password reset emails open in the browser, not the app. Confirm or reset on the web, then sign in in the app.
- The app always starts on the sign-in screen and moves on from there. Capacitor sends any path without a file extension to `index.html`, so routes are reached by in-app navigation only.
