---
name: project-creator
description: Creates an isolated ICM project in the dev-team agency. Use when the user asks to create a project, initialize a product, or register a new application.
---

# Project creator

Follow `agency/workflows/new-project.md`, steps 1 to 5.

1. Ask for any missing item: name, id, stack, project type (web, mobile, API, SaaS, desktop, full-stack, AI application) and the job to be done.
2. Copy `agency/templates/project-template/` to `projects/<id>/`. Fill `PROJECT.md` frontmatter and `CONTEXT.md`.
3. Set `active_project:` and run `python -I _tools/status.py`.
4. Hand off requirements to `product-manager` (contract: `agency/roles/product-manager.md`).
5. Stop at the requirements gate. The user edits `docs/requirements/requirements.md` and sets `.icm/approvals/requirements.md`.
