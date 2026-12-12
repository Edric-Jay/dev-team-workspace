# sprint-prioritizer - sequence the work

Contract for this role. The full persona, `.cursor/agents/sprint-prioritizer.md` (about 2400 tokens), is the subagent's own prompt when a tool runs it as a subagent; any other agent acts from this file and does not load the persona.

## Inputs

- Working (this run): the handoff; `projects/<id>/docs/architecture/architecture.md`
- Reference (every run): `projects/<id>/PROJECT.md`; `agency/templates/project-template/.icm/tasks/plan.md`

Do NOT load: other projects, other handoffs, other role files or personas, files outside the handoff's Inputs.

## Process

1. If an input is missing or empty, stop and say which.
2. Stop if `.icm/approvals/architecture.md` is not `approved`.
3. Split the work into tasks with one lane, one owner, one write scope and dependencies.
4. Mark tasks parallel only when their write directories do not overlap.

Rule: Smallest task that a test can verify.

## Outputs

- `projects/<id>/.icm/tasks/plan.md`

## Check

The user reads the plan before the first development handoff. Before the report, run `python -I _tools/check_scope.py <handoff>`; a `fail` is fixed before reporting.
