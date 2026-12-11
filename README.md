# Dev Team

A multi-project development agency for Cursor. Agency Agents are shared. Each product keeps its own requirements, architecture, code, and history.

Open this `dev-team` folder as the Cursor project so `.cursor/agents`, `.cursor/rules`, and `.cursor/skills` load.

## Run a project

1. Ask for a new project, or set the active id in `agency/orchestration/workflow-state.md`.
2. The Team Lead writes a handoff under that project's `.icm/handoffs/`.
3. Ask Cursor to run the named specialist.
4. Edit the stage output before the next stage. Architecture, security, merge, and production stay `pending` until you change them.

`projects/sample-inventory` is a demonstration stopped after requirements. Implementation has not started.

## Separate repositories

A product with its own release cycle should be its own Git repository. Record the remote in `registry/projects.md`. The agency repository holds the team and the project context. You can open the product repository as a second Cursor root, and the isolation rule still limits writes to the active project.

## Layout

| Path | Role |
|------|------|
| `.cursor/agents/` | Shared specialists, copied from `../agency-agents`, plus `team-lead` |
| `.cursor/skills/` | Project creation, planning, features, bugs, review, testing, deployment |
| `agency/` | Routing, workflows, templates, standards |
| `projects/` | Isolated product workspaces |
| `registry/` | Project index and role assignments |

Specialist files are unchanged copies. See `THIRD-PARTY-NOTICES.md`.
