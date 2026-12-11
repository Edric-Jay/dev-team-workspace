---
name: feature-development
description: Implements a feature inside the active project using the owning Agency Agent. Use when the user asks to build, add, or implement a feature.
---

# Feature development

Follow `agency/workflows/new-feature.md`.

1. Load only the active project. Stop if the architecture gate is not `approved`.
2. Ask the `team-lead` subagent for the handoff and write scope.
3. Delegate the lane owner. A same-chat parallel delegation is allowed only for `src/frontend`, `src/backend`, and `src/db` when the plan says those tasks are independent.
4. Match the stack and conventions in `PROJECT.md`.
5. Hand off to the testing skill, then security review, then the code-review skill.
6. Leave the merge gate `pending`.
