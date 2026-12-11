---
name: deployment
description: Prepares deployment files and a release plan for the active project. Use when the user asks to deploy, release, or prepare production.
---

# Deployment

Follow `agency/workflows/deployment.md`.

1. Stop if the merge gate is not `approved`.
2. Delegate `devops-automator` to write `deploy/`, CI, and `.icm/reviews/deployment-plan.md`.
3. Delegate `technical-writer` so the README matches the release.
4. Write `.icm/approvals/production.md` with status `pending`.
5. Do not run a production command. The user sets the production gate to `approved` first.
