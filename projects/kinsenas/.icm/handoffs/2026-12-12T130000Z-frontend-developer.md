---
project: kinsenas
from: team-lead
to: frontend-developer
stage: development
created: 2026-12-12T13:00:00Z
base: effe58d
status: reported
---
# Handoff: frontend-developer - smooth the animations

The user asked: "Animation looks broken/rough and not smooth, inspect all animations and fix it". Continues the redesign (100500Z). Does not authorize committing, pushing, merging, deploying or changing any gate. Run by the team-lead acting as frontend-developer in the main session.

## Write scope

`projects/kinsenas/src/app/globals.css`
`projects/kinsenas/src/components/`
`projects/kinsenas/.icm/`

## Task

- [x] Inspect every animation and transition
- [x] Fix the broken and rough ones, keeping reduced-motion support
- [x] Check in the browser; run test, build and lint

## Report

- Completed work:
  - **Dialog jump (the main bug):** the pop-in keyframes moved the dialog with `transform: translate(-50%, …)` while Tailwind 4 already centred it with the separate `translate` property. The two added up, so every dialog slid in from up-left and snapped into place when the animation ended. Dialogs are now centred with `inset-0 m-auto h-fit`, and the animation only fades and scales (8px rise, 97% to 100%, 220ms, ease-out).
  - **Exit animations:** dialogs, sheets, the dropdown menu and overlays now animate out. Parents unmount dialogs as soon as `onOpenChange(false)` runs, so `useExitThenClose` in `ui.tsx` shows the close first and reports it after the exit (150ms for dialogs, 210ms for sheets). Closes started by the app itself (for example after saving) still close at once.
  - **Sheet:** slides up from the bottom edge (300ms) and back down (200ms).
  - **Menu:** grows from its trigger using Radix's transform origin.
  - **Blur:** removed the backdrop blur from the overlay and from the dialog's sticky header, because both repainted every frame during the fade. The overlay keeps its dim colour.
  - **Button press:** transitions `translate`, the property Tailwind 4's `active:translate-y-px` actually sets, so the press eases instead of jumping.
  - **Switch:** the thumb glides and the track colour fades.
  - **Progress bars:** ease to a new value (500ms).
  - **Page content:** fades and rises once when it replaces the skeleton. The old `motion.section` (with `initial={false}`, so it never animated) was replaced with a plain `section`, and the unused `framer-motion` import was dropped from `screens.tsx`.
  - **Scroll:** `overscroll-contain` on dialogs and sheets stops scroll chaining to the page behind.
  - All keyframes animate only opacity and transform. The existing `prefers-reduced-motion` rule still turns motion off.
- Files modified: `src/app/globals.css`, `src/components/ui.tsx`, `src/components/screens.tsx`.
- Tests executed:
  - `npm test`: pass, 129 (`checks/2026-12-12T130000Z-test.md`).
  - `npm run build`: pass (`checks/2026-12-12T130000Z-build.md`).
  - `npm run lint`: the 7 existing errors only (`checks/2026-12-12T130000Z-lint.md`).
  - `tsc --noEmit`: clean.
  - Browser (Chromium 156, a separate background tab in sample mode, so the user's tab was not touched), with each animation paused and stepped through using the Web Animations API:
    - Dialog: eases in, its last frame equals its resting position, and it is centred (48px above and below at 1280x800).
    - Exits: fade-out and pop-out play, then the dialog unmounts and reopens normally.
    - Sheet: rises from the bottom edge, and its exit plays.
    - Menu: grows from its corner, and its exit plays.
- Issues encountered: a background tab throttles frames and timers, so live frame timing was not measured; only the stepped positions were checked.
- Next recommended action: the user checks the feel on a phone and on a slower device.
