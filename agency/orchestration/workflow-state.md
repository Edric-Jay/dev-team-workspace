---
mode: collaborative
active_project: kinsenas
---
# Workspace state - which project is active

The frontmatter is the only home of the mode and the active project. The user, or the Team Lead when the user asks to switch, edits it. Then run `python -I _tools/status.py`.

Everything else about a project lives in that project: its stage and current handoff in `projects/<id>/.icm/workflow-state.md`, its gates in `projects/<id>/.icm/approvals/`. The generated overview is `registry/projects.md`.

Modes: `collaborative` (stop before each new stage), `manual` (wait for the user to name the specialist), `autonomous` (continue low-risk work in this chat). Gates stop every mode.
