---
stage: development
status: built outside the pipeline; record added 2026-12-12
handoff: none
---
# Project workflow state - where this project is now

The frontmatter is the only home of this project's stage. Gate status is never copied here: open `.icm/approvals/` or the generated `registry/projects.md`.

The app was built with the one-pass prompts in `.icm/prompts/` before the workspace asked one-pass runs to leave a record, so it has no handoffs, reviews, architecture document or gate history. The record starts here.

Next step for the user: read `docs/requirements/requirements.md` and set the requirements gate. Then either have `software-architect` write `docs/architecture/architecture.md` from the existing code, or accept the code as the architecture. New features wait for the architecture gate.

## Lanes

This project breaks the template's `src/` layout on purpose: it is a single Next.js app at the project root, and moving it would break its config and import paths.

| Lane | Write directory | Branch | Status |
|------|-----------------|--------|--------|
| frontend | `app/`, `components/`, `lib/ui/` | | idle |
| domain | `lib/domain/` | | idle |
| database | `supabase/`, `lib/supabase/` | | idle |
| tests | `tests/` | | idle |
