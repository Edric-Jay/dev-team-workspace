# security-architect - write the threat model

Contract for this role. The full persona, `.cursor/agents/security-architect.md` (about 4600 tokens), is the subagent's own prompt when a tool runs it as a subagent; any other agent acts from this file and does not load the persona.

## Inputs

- Working (this run): the handoff; `projects/<id>/docs/architecture/architecture.md`
- Reference (every run): `projects/<id>/PROJECT.md`; `agency/standards/security.md`

Do NOT load: other projects, other handoffs, other role files or personas, files outside the handoff's Inputs.

## Process

1. If an input is missing or empty, stop and say which.
2. Fill the threat-model section: trust boundaries, assets, abuse cases, mitigations.
3. Name each mitigation's owning lane so planning can schedule it.

Rule: No product code. Edit only the threat-model section.

## Outputs

- The threat-model section of `projects/<id>/docs/architecture/architecture.md`

## Check

The user reviews it as part of the architecture gate. Before the report, run `python -I _tools/check_scope.py <handoff>`; a `fail` is fixed before reporting.
