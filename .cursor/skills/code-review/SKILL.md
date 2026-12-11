---
name: code-review
description: Reviews the active project's change for correctness, security, and maintainability. Use when the user asks for a code review or a merge review.
---

# Code review

1. Stop if a security-sensitive change has no approved security gate.
2. Delegate `code-reviewer`. Write scope is `.icm/reviews/code-review.md` and `.icm/approvals/merge.md`.
3. The review lists blockers, suggestions, and notes. Product code stays unchanged.
4. Write the merge gate with status `pending`.
5. The user merges to the main branch after setting that gate to `approved`.
