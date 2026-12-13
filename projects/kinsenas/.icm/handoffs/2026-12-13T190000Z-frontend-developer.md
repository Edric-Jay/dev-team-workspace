---
project: kinsenas
from: team-lead
to: frontend-developer
stage: development
created: 2026-12-13T19:00:00Z
base: 0794f15
status: reported
---
# Handoff: frontend-developer - button pending states, page skeletons, Framer Motion animations

The user said buttons and other controls have no loading states, asked for a loading UI or skeleton ("choose what's better"), and asked to use Framer Motion if it wasn't already used. This request does not authorize committing, pushing, merging, deploying or changing any gate.

Run by the team-lead acting as frontend-developer in the main session.

## Write scope

`projects/kinsenas/src/components/`
`projects/kinsenas/src/app/globals.css`
`projects/kinsenas/src/lib/`
`projects/kinsenas/.icm/`

## Task

- [x] Pending state on every async button and form submit.
- [x] Skeletons shaped like each page, with a shimmer that respects reduced motion.
- [x] Framer Motion (already a dependency with MotionConfig reducedMotion="user", but unused) for page, list, chip and math-key changes.

## Check

`npm test`, `npm run build`, `npm run lint` through `_tools/run_check.py` (lint: the 7 existing errors); `npm run build:android`, `npm run apk`; then
`python -I _tools/check_scope.py projects/kinsenas/.icm/handoffs/2026-12-13T190000Z-frontend-developer.md --base 0794f15`

## Report

- Completed work:
  - Chose both, each where it fits: skeletons for page loads (the layout is known, so placeholders hold its shape and nothing jumps) and spinners inside buttons for actions.
  - `Button`: when its onClick returns a promise, it shows a centered spinner over the hidden label (the width stays the same), and is disabled with `aria-busy` and a screen-reader "Working…" until the promise settles, so it can't be pressed twice. A `pending` prop does the same for form submits. `usePending()` runs an action and reports whether it is still running. Every `onClick={() => void action()}` now returns the promise (32 places: saves, deletes, imports, restore, bill actions, capture actions). Form submits with this state: sign-in/create account, add category, payee rule, PDF password.
  - Skeletons (`components/skeletons.tsx`): overview (hero, bill rows, cards), list (search, tabs, ledger rows, used by Transactions and Account) and cards (default). A shimmer sweep replaces the static pulse and stops under reduced motion. The skeleton fades in only after 150 ms, so a quick load shows no flash, and the content then rises in (AnimatePresence).
  - Motion: ledger rows open in when added or duplicated and fold away when deleted. The selected chip's highlight slides between choices (layoutId). The math keys expand and collapse. Page content fades and rises in. MotionConfig's reducedMotion="user" drops the movement for people who ask for less motion.
- Files modified: new `src/components/skeletons.tsx`; changed `src/components/ui.tsx` (Button, Spinner, usePending, ChipGroup, MoneyInput, Skeleton), `screens.tsx`, `dialogs.tsx`, `payee-rules-card.tsx`, `capture.tsx`, `backup.tsx`, `src/app/globals.css`.
- Tests executed:
  - `npm test` pass, 203 tests; `npm run build` pass; `npm run lint` shows the 7 existing errors only (checks `2026-12-13T190000Z-*`).
  - Browser (sample mode, 375 px, light and dark), with a temporary 800 ms delay on sample saves that has since been removed:
    - Save in Add expense showed the spinner, disabled with aria-busy, and closed when done.
    - Add category kept the button's width with the spinner.
  - With a temporary forced loading state (also removed), the overview and list skeletons matched their pages in light and dark.
  - A deleted row was caught mid-fold (23 px tall, 0.42 opacity) and then removed.
  - Both APKs rebuilt and verified by apksigner.
- Issues encountered:
  - `usePending` was first placed after an early return in the import dialog (rules of hooks). It was moved up, caught by eslint.
  - `sed` touched the timestamps of four files without changing them; the git index was refreshed.
  - Plain `<button>`s, such as the swipe tray, close at once and show no spinner. Switches (reminders, capture) don't show a pending state.
- Next recommended action: try it signed in (Supabase), where saves take real time and the spinners matter most.
