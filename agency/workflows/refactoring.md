# refactoring - restructure code without changing behavior

Responsible: `team-lead`. Specialists: the lane owner for the directory, `evidence-collector`, `code-reviewer`.

## Inputs

- Working (this run): the directory to restructure and the behavior that must not change
- Reference (every run): the existing tests named in `projects/<id>/CONTEXT.md`
- Reference (every run): `projects/<id>/PROJECT.md`

Do NOT load: other projects, directories outside the write scope.

## Process

1. Run the tests first with `_tools/run_check.py --out .icm/checks/refactor-before.md`. If the behavior has no tests, add them before moving code.
2. Hand off the restructure to the lane owner. No new capability in the same change.
3. Run the same tests to `.icm/checks/refactor-after.md`.
4. Hand off to `code-reviewer`. Stop. **Gate: merge.**

## Outputs

- Restructured code inside the write scope
- `.icm/checks/refactor-before.md` and `.icm/checks/refactor-after.md`

## Check

Both check files run the same command and `refactor-after.md` starts with `pass`.
