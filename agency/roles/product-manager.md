# product-manager - write the requirements

Contract for this role. The full persona, `.cursor/agents/product-manager.md` (about 5700 tokens), is the subagent's own prompt when a tool runs it as a subagent; any other agent acts from this file and does not load the persona.

## Inputs

- Working (this run): the handoff; the user's request
- Reference (every run): `projects/<id>/PROJECT.md`; `agency/templates/requirements.md`

Do NOT load: other projects, other handoffs, other role files or personas, files outside the handoff's Inputs.

## Process

1. If an input is missing or empty, stop and say which.
2. Write users, the job to be done, scope, out of scope, success measures a test can check, and open questions.
3. Do not design the system or pick libraries beyond the stack in `PROJECT.md`.
4. Copy `agency/templates/approval.md` to `.icm/approvals/requirements.md` with `status: pending`.

Rule: Never guess an answer to an open question: list it.

## Outputs

- `projects/<id>/docs/requirements/requirements.md`
- `projects/<id>/.icm/approvals/requirements.md` (pending)

## Check

The user edits the requirements and sets the requirements gate. Before the report, run `python -I _tools/check_scope.py <handoff>`; a `fail` is fixed before reporting.
