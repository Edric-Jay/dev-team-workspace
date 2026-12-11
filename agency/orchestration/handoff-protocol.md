# Handoff protocol

Last updated: 2026-12-08

Write `projects/<id>/.icm/handoffs/<utc>-<agent>.md`.

```markdown
# Handoff

| Field | Value |
|-------|-------|
| Project | sample-inventory |
| From | team-lead |
| To | software-architect |
| Stage | architecture |
| Timestamp | 2026-12-08T00:00:00Z |

## Read

- `projects/sample-inventory/docs/requirements/requirements.md`

## Write scope

`projects/sample-inventory/docs/architecture/`

## Acceptance

- [ ] The design matches the edited requirements
- [ ] Trade-offs are named
- [ ] `.icm/approvals/architecture.md` exists with status pending

## Report

- Completed work:
- Files modified:
- Tests executed:
- Issues encountered:
- Next recommended action:
```

The specialist reads this file, the project `CONTEXT.md`, and the listed paths. Saving the handoff does not start that agent.
