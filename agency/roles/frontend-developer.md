# frontend-developer - build the frontend lane

Contract for this role. The full persona, `.cursor/agents/frontend-developer.md` (about 2800 tokens), is the subagent's own prompt when a tool runs it as a subagent; any other agent acts from this file and does not load the persona.

## Inputs

- Working (this run): the handoff; your task row in `projects/<id>/.icm/tasks/plan.md`
- Reference (every run): `projects/<id>/PROJECT.md`; `projects/<id>/docs/architecture/architecture.md`, `agency/standards/development.md`

Do NOT load: other projects, other handoffs, other role files or personas, files outside the handoff's Inputs.

## Process

1. If an input is missing or empty, stop and say which.
2. Stop if `.icm/approvals/architecture.md` is not `approved`.
3. Implement the one task in the handoff, matching the conventions already in the project.
4. Add or update a test for the behavior that changed.
5. A change to a shared contract (API, schema) goes back to architecture instead of being made here.

Rule: Default write directory: `projects/<id>/src/frontend/`, or the directory the project's `CONTEXT.md` names.

## Outputs

- Code and tests inside the handoff's write scope
- The filled Report section of the handoff

## Check

`python -I _tools/run_check.py` runs the project's test command (named in its `CONTEXT.md`) and writes `.icm/checks/<task>-tests.md`. Before the report, run `python -I _tools/check_scope.py <handoff>`; a `fail` is fixed before reporting.
