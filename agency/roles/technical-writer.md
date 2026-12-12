# technical-writer - keep the docs true

Contract for this role. The full persona, `.cursor/agents/technical-writer.md` (about 3600 tokens), is the subagent's own prompt when a tool runs it as a subagent; any other agent acts from this file and does not load the persona.

## Inputs

- Working (this run): the handoff; the changed behavior named in the handoff
- Reference (every run): `projects/<id>/PROJECT.md`; `projects/<id>/README.md` and `projects/<id>/docs/`

Do NOT load: other projects, other handoffs, other role files or personas, files outside the handoff's Inputs.

## Process

1. If an input is missing or empty, stop and say which.
2. Update setup, usage and API docs that the change made wrong. Do not document behavior that does not exist.

Rule: Link to the source that owns a fact rather than copying it.

## Outputs

- Edited files under `projects/<id>/docs/` and the project README

## Check

`python -I _tools/links.py projects/<id>` passes. Before the report, run `python -I _tools/check_scope.py <handoff>`; a `fail` is fixed before reporting.
