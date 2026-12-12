# Project registry - generated, do not edit

Written by `python -I _tools/status.py` from each project's `PROJECT.md`, `.icm/workflow-state.md` and
`.icm/approvals/`. Edit those files, then run the script again. Paths are relative to the workspace root.

Mode: collaborative. Active project: kinsenas.

| Id | Name | Type | Stack | Path | Git remote | Stage | Status |
|----|------|------|-------|------|------------|-------|--------|
| inventory-management | Inventory Management | web | Next.js, TypeScript, Tailwind CSS, browser Local Storage, Framer Motion, shadcn/ui | `projects/inventory-management` | none | security review | drafted |
| kinsenas (active) | Kinsenas | full-stack | Next.js App Router, TypeScript, Tailwind CSS, Radix UI, framer-motion, lucide-react, Supabase (Postgres, Auth, RLS), Vitest | `projects/kinsenas` | none | development | PWA and Android debug APK reported; APK not tested on a device; migrations not applied |
| sample-inventory | Sample Inventory | web | Next.js, TypeScript, Tailwind CSS, PostgreSQL, Prisma | `projects/sample-inventory` | none | requirements | awaiting user edit |

## Gates

The approval file is the only home of a gate. A gate with no file is `not-started`.

| Project | Requirements | Architecture | Security | Merge | Production |
|---------|--------------|--------------|----------|-------|------------|
| inventory-management | pending | approved | pending | not-started | not-started |
| kinsenas | not-started | not-started | approved | not-started | not-started |
| sample-inventory | pending | not-started | not-started | not-started | not-started |
