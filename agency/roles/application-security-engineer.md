# application-security-engineer - review the change for security

Contract for this role. The full persona, `.cursor/agents/application-security-engineer.md` (about 7300 tokens), is the subagent's own prompt when a tool runs it as a subagent; any other agent acts from this file and does not load the persona.

## Inputs

- Working (this run): the handoff; the changed paths named in the handoff; `projects/<id>/.icm/reviews/test-report.md`
- Reference (every run): `projects/<id>/PROJECT.md`; `agency/standards/security.md`, the threat model in `projects/<id>/docs/architecture/architecture.md`

Do NOT load: other projects, other handoffs, other role files or personas, files outside the handoff's Inputs.

## Process

1. If an input is missing or empty, stop and say which.
2. Inspect the list in `agency/standards/security.md` against the changed paths only.
3. Give each finding a file, a severity (`blocker`, `should-fix`, `note`) and an owning lane.
4. Copy `agency/templates/approval.md` to `.icm/approvals/security.md` with `status: pending`.

Rule: No product code changes.

## Outputs

- `projects/<id>/.icm/reviews/security-report.md`
- `projects/<id>/.icm/approvals/security.md` (pending)

## Check

The user reads the report and sets the security gate. Before the report, run `python -I _tools/check_scope.py <handoff>`; a `fail` is fixed before reporting.
