---
name: deployment
description: Prepares deployment files and a release plan for the active project. Use when the user asks to deploy, release, or prepare production.
---

# Deployment

Follow `agency/workflows/deployment.md`. Stop if `.icm/approvals/merge.md` is not `approved`. `devops-automator` writes `deploy/`, CI and the deployment plan; `technical-writer` updates the README. Stop at the production gate. Never run a production command.
