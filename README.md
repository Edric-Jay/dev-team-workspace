# Dev Team

A multi-project development agency built as an ICM workspace: folders, markdown and a few scripts do the orchestration. Specialists are shared; each product keeps its own requirements, architecture, code and history.

It runs in Cursor (which loads `.cursor/agents`, `.cursor/rules` and `.cursor/skills`), in Claude Code (`CLAUDE.md` points to `AGENTS.md`), and in any agent that reads `AGENTS.md`. Open this folder as the project root.

## Run a project

1. Ask for a new project, or set `active_project:` in `agency/orchestration/workflow-state.md`.
2. The Team Lead writes a handoff under that project's `.icm/handoffs/`.
3. Run the named specialist. It ends with a scope check in `.icm/checks/`.
4. Edit the stage output before the next stage. Requirements, architecture, security, merge and production gates stay `pending` until you change them.
5. `python -I _tools/status.py` refreshes `registry/projects.md`, the overview of every project and gate.

## Layout

| Path | Role |
|------|------|
| `AGENTS.md`, `CLAUDE.md` | Entry file and its pointer for Claude Code |
| `CONTEXT.md` | How the workspace works: layers, gates, checks, where each fact lives |
| `.cursor/agents/` | Specialist personas, verbatim from upstream, plus `team-lead` |
| `.cursor/rules/`, `.cursor/skills/` | Cursor pointers into the workflows |
| `agency/roles/` | Short contract per specialist: inputs, outputs, check |
| `agency/workflows/` | One contract per kind of work |
| `agency/orchestration/` | Active project, routing, handoff protocol |
| `agency/standards/`, `agency/templates/` | Rules and templates, stable across projects |
| `agency/prompts/` | Copy-paste prompts |
| `_tools/` | `status.py`, `check_scope.py`, `run_check.py`, `links.py` |
| `projects/` | Isolated product workspaces |
| `registry/` | Generated project index, and role assignments |
| `_archive/` | Retired projects, kept for history |

## Projects

- `inventory-management`: local-storage Next.js app, at security review.
- `kinsenas`: Supabase-backed Next.js payday budget app (continues the retired payday-budget, now in `_archive/`).
- `sample-inventory`: demonstration, stopped after requirements.

Specialist files are unchanged copies. See `THIRD-PARTY-NOTICES.md`.
