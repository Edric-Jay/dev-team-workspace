# Handoff protocol - how work passes between agents

1. The Team Lead copies `agency/templates/handoff.md` to `projects/<id>/.icm/handoffs/<utc>-<agent>.md`, for example `2026-12-08T062000Z-frontend-developer.md`.
2. It commits or stashes unrelated changes first, because uncommitted files always count against the write scope. It fills the frontmatter, including `base:` (the commit the work starts from, from `git rev-parse HEAD`, or `none`), the Inputs (exact paths, working vs reference), one write scope and one check.
3. It sets `handoff:` and `stage:` in `projects/<id>/.icm/workflow-state.md`.
4. Saving the handoff does not start the agent. The user, or a same-chat delegation, runs it.
5. The specialist reads the handoff, its role contract in `agency/roles/`, and the listed Inputs only.
6. Before reporting, the specialist runs `python -I _tools/check_scope.py <handoff> --base <base>`, fills the Report section, and sets `status: reported`.
7. The Team Lead reads the report and the check files, then writes the next handoff when the user asks to continue.

Handoffs written before 2026-12-12 use a table instead of frontmatter. They stay as history and `check_scope.py` still reads their `## Write scope`.
