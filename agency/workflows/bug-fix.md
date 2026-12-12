# bug-fix - fix a defect with a regression test

Responsible: `team-lead`. Specialists: the lane owner for the failing layer, `test-automation-engineer`, `evidence-collector`, `application-security-engineer` (auth, data access or input handling only), `code-reviewer`.

## Inputs

- Working (this run): expected behavior, actual behavior, reproduction steps or a failing test
- Reference (every run): `projects/<id>/PROJECT.md`
- Reference (every run): `projects/<id>/docs/architecture/architecture.md`

Do NOT load: other projects, layers the failing path does not touch.

## Process

1. Record the bug as a task in `.icm/tasks/plan.md`. Keep the write scope to the suspected layer until the failing path is confirmed.
2. Hand off the fix and a regression test to the lane owner.
3. `evidence-collector` runs the test with `_tools/run_check.py`.
4. Auth, data-access or input-handling bug: security review. Stop. **Gate: security.**
5. Hand off to `code-reviewer`. Stop. **Gate: merge.**

## Outputs

- The fix and a regression test inside the write scope
- `.icm/checks/*.md` and `.icm/reviews/test-report.md`

## Check

The regression test's check file starts with `pass`, and it failed before the fix (quoted in the test report).
