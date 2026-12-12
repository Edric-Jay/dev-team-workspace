# Dev Team workspace - how the agency works

One shared team, many isolated projects. The active project in `agency/orchestration/workflow-state.md` decides which project's files are loaded.

## Layers

| Layer | Where | What it holds |
|-------|-------|---------------|
| Team | `.cursor/agents/`, `agency/roles/` | Specialist personas (verbatim upstream copies) and their short contracts |
| Factory | `agency/standards/`, `agency/templates/` | Rules and templates, stable across projects |
| Orchestration | `agency/orchestration/`, `agency/workflows/` | Routing, handoffs, the active project |
| Tools | `_tools/` | Scripts for status, scope checks, test checks, links |
| Project | `projects/<id>/` | Requirements, architecture, code, tasks, decisions, history |

A specialist loads its role contract, the handoff, and the paths the handoff lists. Another project's files stay unread. One step's context stays under about 8,000 tokens.

## Pipeline and gates

Requirements, architecture, planning, development, integration, testing, security review, code review, release.

| Gate | File in `projects/<id>/.icm/approvals/` | Blocks |
|------|------------------------------------------|--------|
| Requirements | `requirements.md` | Architecture |
| Architecture | `architecture.md` | Planning and code |
| Security | `security.md` | Code review |
| Merge | `merge.md` | Merging to the main branch |
| Production | `production.md` | Running a production release |

The approval file is the only home of a gate: frontmatter `status:` is `pending`, `approved` or `rejected`, and only the user changes it.

## Checks

Every handoff ends at one check. Script checks write `projects/<id>/.icm/checks/<name>.md`, first line `pass` or `fail: <why>`; a `fail` stops the stage. Every specialist step ends with `_tools/check_scope.py`; test, build and lint steps use `_tools/run_check.py`.

## Modes

Collaborative is the default and stops before each new stage. Manual waits for the user to name the specialist. Autonomous (and one-pass prompts) continue low-risk work in this chat without review pauses. Gates stop every mode.

## Status: one home per fact

| Fact | Its only home |
|------|---------------|
| Mode, active project | `agency/orchestration/workflow-state.md` frontmatter |
| Project id, name, type, stack, remote | `projects/<id>/PROJECT.md` frontmatter |
| Project stage, current handoff | `projects/<id>/.icm/workflow-state.md` frontmatter |
| Gate status | `projects/<id>/.icm/approvals/<gate>.md` |
| Task status | `projects/<id>/.icm/tasks/plan.md` |
| Overview of all of the above | `registry/projects.md`, generated, never hand-edited |

## Adding a specialist

Copy the persona verbatim from the upstream repository, <https://github.com/msitarzewski/agency-agents>, into `.cursor/agents/`. Write its contract in `agency/roles/` and add a row to `registry/agent-assignments.md`.

## Where project code lives

Project code stays in this repository under `projects/<id>/` by default. A product that needs its own release cycle moves to its own repository; record the URL as `remote:` in its `PROJECT.md`, and keep its `PROJECT.md`, `CONTEXT.md` and `.icm/` here.
