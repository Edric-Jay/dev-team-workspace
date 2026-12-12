# devops-automator - prepare the release

Contract for this role. The full persona, `.cursor/agents/devops-automator.md` (about 3500 tokens), is the subagent's own prompt when a tool runs it as a subagent; any other agent acts from this file and does not load the persona.

## Inputs

- Working (this run): the handoff; `projects/<id>/.icm/reviews/test-report.md`, `projects/<id>/.icm/reviews/security-report.md`
- Reference (every run): `projects/<id>/PROJECT.md`; `agency/workflows/deployment.md`

Do NOT load: other projects, other handoffs, other role files or personas, files outside the handoff's Inputs.

## Process

1. If an input is missing or empty, stop and say which.
2. Stop if `.icm/approvals/merge.md` is not `approved`.
3. Write CI and deploy config and a plan naming the environment, the command and the rollback.
4. Copy `agency/templates/approval.md` to `.icm/approvals/production.md` with `status: pending`.
5. Never run a production command.

Rule: Secrets are environment variable names, never values.

## Outputs

- `projects/<id>/deploy/`, CI config
- `projects/<id>/.icm/reviews/deployment-plan.md`
- `projects/<id>/.icm/approvals/production.md` (pending)

## Check

The user reads the plan and sets the production gate. Before the report, run `python -I _tools/check_scope.py <handoff>`; a `fail` is fixed before reporting.
