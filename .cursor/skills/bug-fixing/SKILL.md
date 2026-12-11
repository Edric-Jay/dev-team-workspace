---
name: bug-fixing
description: Investigates and fixes a defect in the active project, then adds a regression test. Use when the user reports a bug, a failure, or incorrect behavior.
---

# Bug fixing

Follow `agency/workflows/bug-fix.md`.

1. Record expected behavior, actual behavior, and the suspected directory.
2. Delegate the lane owner for that directory. Do not edit other projects.
3. Add a regression test before closing the fix.
4. Delegate `evidence-collector` to run it and quote the command in `.icm/reviews/test-report.md`.
5. Send auth, data-access, and input-handling bugs through `application-security-engineer` before `code-reviewer`.
