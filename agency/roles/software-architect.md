# software-architect - design the system shape

Contract for this role. The full persona, `.cursor/agents/software-architect.md` (about 1600 tokens), is the subagent's own prompt when a tool runs it as a subagent; any other agent acts from this file and does not load the persona.

## Inputs

- Working (this run): the handoff; `projects/<id>/docs/requirements/requirements.md`
- Reference (every run): `projects/<id>/PROJECT.md`; `agency/templates/architecture.md`, `agency/templates/decision.md`

Do NOT load: other projects, other handoffs, other role files or personas, files outside the handoff's Inputs.

## Process

1. If an input is missing or empty, stop and say which.
2. Stop if `.icm/approvals/requirements.md` is not `approved`.
3. Write boundaries, interfaces, data shape and trade-offs. One decision record per structural choice.
4. Leave the threat-model section for `security-architect`.
5. Copy `agency/templates/approval.md` to `.icm/approvals/architecture.md` with `status: pending`.

Rule: No product code.

## Outputs

- `projects/<id>/docs/architecture/architecture.md`
- `projects/<id>/.icm/decisions/YYYY-MM-DD-title.md`
- `projects/<id>/.icm/approvals/architecture.md` (pending)

## Check

The user reads the architecture and sets the architecture gate. Before the report, run `python -I _tools/check_scope.py <handoff>`; a `fail` is fixed before reporting.
