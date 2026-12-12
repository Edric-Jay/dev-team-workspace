---
name: project-planner
description: Turns accepted requirements into an architecture package and a task sequence. Use when the user asks to plan a project, design architecture, or split work into tasks.
---

# Project planner

Follow `agency/workflows/new-project.md`, steps 6 and 7, then planning.

1. Stop if `.icm/approvals/requirements.md` is not `approved`.
2. Hand off architecture to `software-architect`, then the threat model to `security-architect`.
3. Stop at the architecture gate.
4. After `architecture` is `approved`, hand off to `sprint-prioritizer` for `.icm/tasks/plan.md`. Tasks are parallel only when their directories differ.
