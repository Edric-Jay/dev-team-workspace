---
name: code-review
description: Reviews the active project's change for correctness, security, and maintainability. Use when the user asks for a code review or a merge review.
---

# Code review

Hand off to `code-reviewer` (contract: `agency/roles/code-reviewer.md`). It stops if a security-sensitive change has no `approved` security gate, writes `.icm/reviews/code-review.md`, and creates `.icm/approvals/merge.md` as `pending`. Product code stays unchanged. The user merges after approving the merge gate.
