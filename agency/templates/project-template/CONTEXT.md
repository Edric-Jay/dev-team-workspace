# [Project name] - project router

Load this file only when `agency/orchestration/workflow-state.md` names this project. Stage: `.icm/workflow-state.md`. Gates: `.icm/approvals/`.

## Inputs by stage

Paths are relative to this folder. The handoff adds the working inputs for one task.

| Stage | Working (this run) | Reference (every run) | Gate that must be `approved` first |
|-------|--------------------|------------------------|-------------------------------------|
| Requirements | `docs/requirements/requirements.md` | `PROJECT.md` | none |
| Architecture | `docs/architecture/` | `docs/requirements/requirements.md` | requirements |
| Planning | `.icm/tasks/plan.md` | `docs/architecture/architecture.md` | architecture |
| Development | the handoff, your task row in `.icm/tasks/plan.md` | `docs/architecture/architecture.md`, `PROJECT.md` | architecture |
| Testing, review, release | the handoff's Inputs | `docs/requirements/requirements.md` | see `agency/workflows/` |

Do NOT load: other projects, earlier handoffs, `.icm/reviews/` from earlier runs unless the handoff lists them.

## Write scope

The handoff names it. It never leaves this folder. `python -I _tools/check_scope.py <handoff>` enforces it.

## Stack

[Copy the stack from PROJECT.md. Do not borrow a stack from another project.]

## Commands

- Test: [command, run from this folder]
- Build: [command]
