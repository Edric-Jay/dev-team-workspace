pass

# Check run

- Command: `npm run build`
- Folder: `projects/kinsenas/src`
- Started: 2026-12-12T06:28:05Z
- Exit code: 0

## Output (last 80 lines)

```text

> kinsenas@0.1.0 build
> next build

▲ Next.js 16.5.1 (Turbopack)
- Environments: .env.local
✓ Running next.config.ts took 46ms

  Creating an optimized production build ...
✓ Compiled successfully in 900ms
  Running TypeScript ...
  Finished TypeScript in 2.4s ...
  Collecting page data using 11 workers ...
  Generating static pages using 11 workers (0/12) ...
  Generating static pages using 11 workers (3/12) 
  Generating static pages using 11 workers (6/12) 
  Generating static pages using 11 workers (9/12) 
✓ Generating static pages using 11 workers (12/12) in 434ms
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
├ ○ /settings
└ ○ /transactions


○  (Static)   prerendered as static content
ƒ  (Dynamic)  server-rendered on demand
```
