pass

# Check run

- Command: `npm run build`
- Folder: `projects/kinsenas/src`
- Started: 2026-12-12T06:49:50Z
- Exit code: 0

## Output (last 80 lines)

```text

> kinsenas@0.1.0 build
> next build

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.local
✓ Running next.config.ts took 39ms

  Creating an optimized production build ...
✓ Compiled successfully in 2.1s
  Running TypeScript ...
  Finished TypeScript in 3.7s ...
  Collecting page data using 11 workers ...
  Generating static pages using 11 workers (0/13) ...
  Generating static pages using 11 workers (3/13) 
  Generating static pages using 11 workers (6/13) 
  Generating static pages using 11 workers (9/13) 
✓ Generating static pages using 11 workers (13/13) in 422ms
  Finalizing page optimization ...

Route (app)
┌ ○ /
├ ○ /_not-found
├ ○ /accounts
├ ƒ /accounts/[id]
├ ƒ /auth/callback
├ ○ /auth/reset
├ ○ /budgets
├ ○ /overview
├ ○ /planner
├ ○ /report
├ ○ /settings
└ ○ /transactions


○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand
```
