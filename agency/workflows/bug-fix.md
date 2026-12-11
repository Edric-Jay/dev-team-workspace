# Bug fix

## Trigger

The user reports a defect in the active project.

## Required context

Active project, the failing behavior, and the files or test that show it. If the project is ambiguous, ask.

## Agents

- Responsible: `team-lead`
- Supporting: the lane owner for the failing layer, then `test-automation-engineer` and `evidence-collector`. `application-security-engineer` joins when the defect touches auth, data access, or input handling. `code-reviewer` reviews before merge.

## Inputs

- Expected behavior and actual behavior
- Reproduction steps or a failing test
- The suspected write scope

## Steps

1. Record the bug as a task. Do not expand the write scope beyond the suspected layer until the failing path is confirmed.
2. Delegate the fix to that lane owner.
3. Add a regression test and have `evidence-collector` run it.
4. If the bug is security-sensitive, run the security review before code review.
5. Delegate `code-reviewer` and write a pending merge gate.

## Outputs

- The fix inside the lane write scope
- A regression test
- An evidence report that quotes the command

## Acceptance

- The reported behavior is covered by the new or updated test.
- The evidence report shows that test passing.
- Unrelated projects and unrelated files are unchanged.

## Approval

Merge gate before merging. Security gate first when the bug touches auth, data access, or input handling.
