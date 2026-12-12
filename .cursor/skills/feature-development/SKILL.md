---
name: feature-development
description: Implements a feature inside the active project using the owning Agency Agent. Use when the user asks to build, add, or implement a feature.
---

# Feature development

Follow `agency/workflows/new-feature.md`. Stop if `.icm/approvals/architecture.md` is not `approved`. Ask the `team-lead` subagent for the handoff, then run the lane owner it names. Each step ends with `python -I _tools/check_scope.py <handoff>`; testing, security review and code review follow, and the security and merge gates stay `pending` for the user.
