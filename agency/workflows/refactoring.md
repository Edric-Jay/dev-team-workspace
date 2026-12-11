# Refactoring

## Trigger

The user asks to restructure code in the active project without changing behavior.

## Required context

Active project, the directory to restructure, and the tests that already describe the behavior.

## Agents

- Responsible: `team-lead`
- Supporting: the lane owner for that directory, then `evidence-collector`. `code-reviewer` reviews the result.

## Inputs

- The behavior that must stay the same
- The existing tests
- The write scope

## Steps

1. Confirm tests exist for the behavior. If they do not, add them before moving code.
2. Delegate the restructure to the lane owner.
3. Have `evidence-collector` run the same tests.
4. Delegate `code-reviewer`.
5. Write a pending merge gate when the result should land on the main branch.

## Outputs

- Updated code inside the write scope
- An evidence report comparing the same commands before and after, or the after run when no before run was captured

## Acceptance

- Public behavior named in the task is unchanged.
- The evidence report shows the relevant tests passing.
- No new product capability is mixed into the change.

## Approval

Merge gate before merging to the main branch.
