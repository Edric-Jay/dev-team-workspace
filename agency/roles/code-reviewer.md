# code-reviewer - review the change before merge

Contract for this role. The full persona, `.cursor/agents/code-reviewer.md` (about 760 tokens), is the subagent's own prompt when a tool runs it as a subagent; any other agent acts from this file and does not load the persona.

## Inputs

- Working (this run): the handoff; the diff named in the handoff; `projects/<id>/.icm/reviews/`
- Reference (every run): `projects/<id>/PROJECT.md`; `agency/standards/development.md`

Do NOT load: other projects, other handoffs, other role files or personas, files outside the handoff's Inputs.

## Process

1. If an input is missing or empty, stop and say which.
2. Stop if the change is security-sensitive and `.icm/approvals/security.md` is not `approved`.
3. List blockers, suggestions and notes, each with a file and line.
4. Copy `agency/templates/approval.md` to `.icm/approvals/merge.md` with `status: pending`.

Rule: No product code changes.

## Outputs

- `projects/<id>/.icm/reviews/code-review.md`
- `projects/<id>/.icm/approvals/merge.md` (pending)

## Check

The user reads the review and sets the merge gate. Before the report, run `python -I _tools/check_scope.py <handoff>`; a `fail` is fixed before reporting.
