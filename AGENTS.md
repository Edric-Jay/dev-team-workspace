# Dev Team

This file routes. Workspace facts live in `CONTEXT.md`. Project facts live in the active project's `CONTEXT.md`.

## Current work

Read `agency/orchestration/workflow-state.md`. If the project id is empty or ambiguous, ask the user to select one. Then read only that project's `CONTEXT.md` and `.icm/workflow-state.md`.

## Routing

| Task | Workflow | Agent |
|------|----------|-------|
| Create a project | `agency/workflows/new-project.md` | `team-lead` |
| Requirements or architecture plan | `agency/workflows/new-project.md` | `team-lead` |
| Implement a feature | `agency/workflows/new-feature.md` | `team-lead` |
| Fix a bug | `agency/workflows/bug-fix.md` | `team-lead` |
| Refactor | `agency/workflows/refactoring.md` | `team-lead` |
| Deploy | `agency/workflows/deployment.md` | `team-lead` |

The Team Lead names the specialist. Invoke that subagent with the handoff it wrote.

## Rules

- Write only inside the active project.
- A human sets every approval gate.
- Close with completed work, files modified, tests executed, issues encountered, and the next recommended action.
