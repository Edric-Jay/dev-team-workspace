---
name: project-planner
description: Turns accepted requirements into an architecture package and a task sequence. Use when the user asks to plan a project, design architecture, or split work into tasks.
---

# Project planner

1. Confirm the active project. Read its requirements file, including user edits.
2. Delegate `software-architect` to write `docs/architecture/architecture.md` and decision records under `.icm/decisions/`. Use `agency/templates/architecture-template.md`.
3. Delegate `security-architect` for the threat-model section. That agent does not change product code.
4. Write `.icm/approvals/architecture.md` with status `pending`. Stop.
5. After the user sets that gate to `approved`, delegate `sprint-prioritizer` to write `.icm/tasks/plan.md`.
6. Independent frontend, backend, and database tasks may be marked parallel only when their directories differ.
