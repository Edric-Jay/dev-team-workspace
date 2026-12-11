# New project

## Trigger

The user asks to create a product or to start requirements for a new id.

## Required context

`agency/templates/project-template/`, `registry/projects.md`, and the name plus stack the user provides. If the name or stack is missing, ask before creating directories.

## Agents

- Responsible: `team-lead`
- Supporting: `product-manager`, then `software-architect` and `security-architect` after the user accepts the requirements

## Inputs

- Project name and id
- Users and the job to be done
- Technology stack
- Project type: web, mobile, API, SaaS, desktop, full-stack, or AI application

## Steps

1. Slug the id with lowercase letters, numbers, and hyphens. Stop if `registry/projects.md` already has that id.
2. Copy `agency/templates/project-template/` to `projects/<id>/`.
3. Fill `PROJECT.md` and `CONTEXT.md` from the answers.
4. Register the row.
5. Set the active project in `agency/orchestration/workflow-state.md`.
6. Delegate requirements to `product-manager`. The artifact is `docs/requirements/requirements.md`.
7. Stop. The user edits that file.
8. After the user accepts it, delegate architecture to `software-architect` and the threat model to `security-architect`.
9. Write `.icm/approvals/architecture.md` with status `pending`. Stop before planning or coding.

## Outputs

- `projects/<id>/` from the template
- Registry row
- Requirements artifact
- After acceptance, an architecture package and a pending architecture gate

## Acceptance

- The id is unique.
- Requirements name users, scope, success measures, and open questions.
- No source feature is implemented before the architecture gate is approved.

## Approval

The user accepts the requirements text, then later sets the architecture gate to `approved` before implementation.
