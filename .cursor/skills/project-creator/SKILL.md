---
name: project-creator
description: Creates an isolated ICM project in the dev-team agency. Use when the user asks to create a project, initialize a product, or register a new application.
---

# Project creator

Follow `agency/workflows/new-project.md`.

1. Ask for any missing item: name, id, stack, project type, and the user job to be done.
2. Supported types are web, mobile, API, SaaS, desktop, full-stack, and AI application. Record the type in `PROJECT.md`. The same specialist team is assigned either way.
3. Copy `agency/templates/project-template/` to `projects/<id>/`.
4. Fill `PROJECT.md` and `CONTEXT.md`. Add one registry row. Set the active project.
5. Delegate requirements to the `product-manager` subagent. Use `agency/templates/requirements-template.md`.
6. Stop before architecture and before any feature code. The user edits `docs/requirements/requirements.md` first.
