# new-feature - add behavior to the active project

Responsible: `team-lead`. Specialists in order: `sprint-prioritizer` (if the task split changes), the lane owner (`frontend-developer`, `backend-architect` or `database-optimizer`), `test-automation-engineer`, `evidence-collector`, `application-security-engineer`, `code-reviewer`, `technical-writer`.

## Inputs

- Working (this run): the feature request; `projects/<id>/.icm/tasks/plan.md`
- Reference (every run): `projects/<id>/PROJECT.md`
- Reference (every run): `projects/<id>/docs/architecture/architecture.md`
- Reference (every run): `projects/<id>/.icm/approvals/architecture.md`

Do NOT load: other projects, earlier handoffs, earlier review reports.

## Process

1. Stop if `.icm/approvals/architecture.md` is not `approved`.
2. Add a task row to `.icm/tasks/plan.md`: owner, write scope, dependencies.
3. Hand off to the lane owner. Lanes with separate directories may run in the same chat, each with its own handoff.
4. Integrate by reading each lane's report before anyone edits a shared contract. Contract changes go back to architecture.
5. Testing: `test-automation-engineer`, then `evidence-collector` (see `agency/standards/testing.md`).
6. Security review: `application-security-engineer`. Stop. **Gate: security.**
7. After `security` is `approved`, hand off to `code-reviewer`. Stop. **Gate: merge.**

## Outputs

- Code inside the lane write scope, with tests
- `.icm/checks/*.md`, `.icm/reviews/test-report.md`
- `.icm/reviews/security-report.md` and `.icm/approvals/security.md`
- `.icm/reviews/code-review.md` and `.icm/approvals/merge.md`

## Check

Every `.icm/checks/` file for this feature starts with `pass`, including each handoff's scope check; then the user sets the security and merge gates.
