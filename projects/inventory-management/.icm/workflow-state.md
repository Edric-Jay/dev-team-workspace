# Project workflow state

- Project: inventory-management
- Stage: security review
- Status: drafted
- Handoff: projects/inventory-management/.icm/handoffs/2026-12-08T071500Z-application-security-engineer.md

## Gates

| Gate | Status | File |
|------|--------|------|
| Architecture | approved | `.icm/approvals/architecture.md` |
| Security | pending | `.icm/approvals/security.md` |
| Merge | not-started | `.icm/approvals/merge.md` |
| Production | not-started | `.icm/approvals/production.md` |

## Lanes

| Lane | Branch | Status |
|------|--------|--------|
| frontend | | idle |
| backend | | idle |
| database | | idle |

Backend and database stay idle because this version has no server and no database. Local storage is a frontend concern.
