---
stage: security review
status: drafted
handoff: projects/inventory-management/.icm/handoffs/2026-12-08T071500Z-application-security-engineer.md
---
# Project workflow state - where this project is now

The frontmatter is the only home of this project's stage. Gate status is never copied here: open `.icm/approvals/` or the generated `registry/projects.md`.

The security review is drafted. Code review starts after the user approves the security gate.

## Lanes

| Lane | Write directory | Branch | Status |
|------|-----------------|--------|--------|
| frontend | `src/frontend/` | | idle |
| backend | `src/backend/` | | idle |
| database | `src/db/` | | idle |

Backend and database stay idle: this version has no server and no database. Local storage is a frontend concern.
