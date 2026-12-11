# Dev Team workspace

Last updated: 2026-12-08

This folder is the agency. It holds one shared team and many isolated projects. The active project id in `agency/orchestration/workflow-state.md` decides which context is loaded.

## Layers

| Layer | Where | What it holds |
|-------|-------|----------------|
| Agency | `.cursor/agents/`, `agency/standards/` | Shared specialists and factory rules |
| Orchestration | `agency/orchestration/`, `agency/workflows/` | Routing, handoffs, gates, global state |
| Project | `projects/<id>/` | Requirements, architecture, code, tasks, decisions, history |

A specialist reads the active project's `CONTEXT.md`, the handoff, and the files those two name. Another project's files stay unread.

## Pipeline

Requirements, architecture, planning, development, integration, testing, security review, code review, human approval, deployment.

Frontend, backend, and database work may be delegated in the same chat when the plan gives them different directories. Every other step names one specialist.

## Gates

The user changes `pending` to `approved` or `rejected` in the project's `.icm/` approval file. Agents do not.

| Gate | Blocks |
|------|--------|
| Architecture | Planning and coding |
| Security | Code review |
| Merge | Merge to the main branch |
| Production | Production release |

## Modes

Collaborative is the default. Manual waits for a named specialist. Autonomous continues low-risk work inside the active project in the current chat. The four gates still wait for the user.

## Registry

`registry/projects.md` is the index. `registry/agent-assignments.md` maps roles to agent files. Adding a specialist means copying one file from `../agency-agents/` into `.cursor/agents/` and adding a row. The copy stays verbatim.
