# Deployment

## Trigger

The user asks to prepare or release the active project.

## Required context

Active project, approved merge gate, test report, and security report.

## Agents

- Responsible: `team-lead`
- Supporting: `devops-automator` for the pipeline and runbook. `technical-writer` updates docs to match the release.

## Inputs

- `.icm/approvals/merge.md` with status `approved`
- `.icm/reviews/test-report.md`
- `.icm/reviews/security-report.md`
- Target environment

## Steps

1. Stop if the merge gate is not `approved`.
2. Delegate `devops-automator` to write `deploy/` and CI config. The plan names the environment, the command, and the rollback.
3. Delegate `technical-writer` for the README and runbook.
4. Write `.icm/approvals/production.md` with status `pending`.
5. Stop. Do not run the production command.

## Outputs

- `projects/<id>/deploy/`
- `.icm/reviews/deployment-plan.md`
- A pending production gate

## Acceptance

- CI runs the tests from the testing standard.
- Rollback is written as a command or a previous artifact.
- Secrets are environment names, not values.

## Approval

The user sets the production gate to `approved` before anyone runs the production release. Preparing the files does not require that gate. Executing production does.
