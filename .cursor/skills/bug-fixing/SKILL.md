---
name: bug-fixing
description: Investigates and fixes a defect in the active project, then adds a regression test. Use when the user reports a bug, a failure, or incorrect behavior.
---

# Bug fixing

Follow `agency/workflows/bug-fix.md`. Record expected and actual behavior first. The fix comes with a regression test whose check file from `_tools/run_check.py` starts with `pass`. Auth, data-access and input-handling bugs go through the security gate before code review.
