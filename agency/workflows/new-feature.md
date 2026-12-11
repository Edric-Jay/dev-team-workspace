# New feature

## Trigger

The user asks to add behavior to the active project.

## Required context

Active project id, `PROJECT.md`, `docs/architecture/`, `.icm/workflow-state.md`, and an approved architecture gate.

## Agents

- Responsible: `team-lead`
- Supporting: `sprint-prioritizer` when the work needs a new task split. Then the lane owner: `frontend-developer`, `backend-architect`, or `database-optimizer`. Then `test-automation-engineer`, `evidence-collector`, `application-security-engineer`, `code-reviewer`, and `technical-writer` in that order.

## Inputs

- The feature request
- The accepted architecture and API notes
- The task write scope

## Steps

1. Stop if the architecture gate is not `approved`.
2. Add a task under `.icm/tasks/` with owner, write scope, and dependencies.
3. Delegate implementation to the lane owner. Independent lanes with separate directories may be named in the same chat.
4. Integrate by reading each lane report before either side edits a shared contract. Contract edits go back to architecture.
5. Run the testing workflow steps in `../standards/testing.md`.
6. Run the security review in `../standards/security.md`.
7. After the security gate is approved, delegate `code-reviewer`.
8. Write `.icm/approvals/merge.md` with status `pending`.

## Outputs

- Code inside the lane write scope
- Tests and `.icm/reviews/test-report.md`
- `.icm/reviews/security-report.md` and a pending security gate
- `.icm/reviews/code-review.md` and a pending merge gate

## Acceptance

- The feature matches a success measure in the requirements or an accepted task.
- Tests cited in the evidence report cover the change.
- Security blockers are resolved or explicitly accepted by the user.

## Approval

Security gate before code review. Merge gate before merging to the main branch.
