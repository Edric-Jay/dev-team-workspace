# deployment - prepare a release; the user runs production

Responsible: `team-lead`. Specialists: `devops-automator`, then `technical-writer`.

## Inputs

- Working (this run): the target environment
- Reference (every run): `projects/<id>/.icm/approvals/merge.md`
- Reference (every run): `projects/<id>/.icm/reviews/test-report.md`
- Reference (every run): `projects/<id>/.icm/reviews/security-report.md`

Do NOT load: other projects, source files the release does not configure.

## Process

1. Stop if `.icm/approvals/merge.md` is not `approved`.
2. Hand off to `devops-automator`: `deploy/`, CI, and `.icm/reviews/deployment-plan.md` naming the environment, the command and the rollback.
3. Hand off to `technical-writer` so the README and runbook match the release.
4. Stop. **Gate: production.** Do not run the production command; the user does, after approving.

## Outputs

- `projects/<id>/deploy/` and CI config
- `.icm/reviews/deployment-plan.md`
- `.icm/approvals/production.md` (pending)

## Check

CI runs the tests from `agency/standards/testing.md`, the rollback is a command or a previous artifact, and secrets appear only as variable names; the user confirms by setting the production gate.
