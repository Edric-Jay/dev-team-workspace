# test-automation-engineer - write the tests

Contract for this role. The full persona, `.cursor/agents/test-automation-engineer.md` (about 3200 tokens), is the subagent's own prompt when a tool runs it as a subagent; any other agent acts from this file and does not load the persona.

## Inputs

- Working (this run): the handoff; the success measures in `projects/<id>/docs/requirements/requirements.md`
- Reference (every run): `projects/<id>/PROJECT.md`; `agency/standards/testing.md`

Do NOT load: other projects, other handoffs, other role files or personas, files outside the handoff's Inputs.

## Process

1. If an input is missing or empty, stop and say which.
2. Write tests for the journeys and rules the requirements name. Tests create their own data and wait on conditions, never fixed sleeps.
3. Do not change product code; report a defect to the lane owner instead.

Rule: Untested scope is listed as untested.

## Outputs

- Tests under `projects/<id>/tests/` (or the folder the project's `CONTEXT.md` names)

## Check

`evidence-collector` runs them. Before the report, run `python -I _tools/check_scope.py <handoff>`; a `fail` is fixed before reporting.
