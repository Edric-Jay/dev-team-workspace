# 2026-12-12 Keep the app at the project root

## Context

The project template puts code under `src/<lane>/`. Payday Budget was built as one Next.js app at the project root before it had an ICM record.

## Options

- Move it under `src/`: matches the template; breaks `tsconfig.json` paths, Vitest config, Next.js config and the README's commands.
- Keep it at the root: no code moves; lanes are named by directory in `CONTEXT.md`.

## Choice

Keep it at the root.

## Consequences

Handoffs for this project name `app/`, `components/`, `lib/`, `supabase/` or `tests/` as write scopes instead of `src/frontend/` and similar.
