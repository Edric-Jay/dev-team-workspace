# Build a Production-Ready Application

> **Usage notes (not part of the prompt)**
> - Best for: New application.
> - Open the intended project in Cursor **Agent mode**. Replace bracketed placeholders before submitting.
> - The prompt is temporary: it does not require changing `.cursor/`, `AGENTS.md`, ICM configuration or Agency Agents definitions.
> - One-pass means no *requested* intermediate review pauses, not a guarantee of a single model call or uninterrupted execution. Cursor permissions and higher-priority rules still apply. Approval gates are not review pauses: a gate that is not `approved` still stops the run.
> - For multi-project workspaces, specify the project path explicitly.

## Copy/paste prompt

```text
MODE: AUTONOMOUS ONE-PASS
PROJECT: [PROJECT NAME]
TASK: Build [APP DESCRIPTION] using [TECH STACK].

CONTEXT AND AGENTS:
- Read the active project's existing instructions and relevant ICM stage context.
- Use installed Agency Agents when supported and useful; otherwise execute the stages directly.
- Do not claim agents were invoked unless they actually were.
- Do not modify Cursor rules, skills, agent definitions, or agency workspace configuration.
- Do not touch unrelated projects.
- Leave the ICM record: a handoff under `.icm/handoffs/`, reports under `.icm/reviews/`, and the check files written by `python _tools/check_scope.py` and `python _tools/run_check.py`.

IMPLEMENTATION:
Implement architecture, database, authentication/authorization, backend APIs, business logic, polished responsive frontend, validation, error handling, loading/empty states, tests, security checks, environment examples, deployment configuration and documentation. Use real integrations where available; do not fabricate working services.

EXECUTION:
- Inspect before editing. Make reasonable choices using existing project conventions.
- Skip the pauses between stages, but stop at any gate in `.icm/approvals/` that is not `approved`. Never set a gate yourself.
- Automatically fix issues you can safely resolve.
- Keep changes scoped to the task and preserve existing functionality and data.
- Do not deploy to production, perform destructive external actions, or bypass mandatory permissions.
- If blocked by credentials, permissions, missing services or ambiguous high-impact choices, report the blocker honestly.

VALIDATION:
Verify build, tests, core user flows, accessibility and security basics; list anything not production-ready.

FINAL RESPONSE:
Provide one final report: completed work, files changed (if any), checks actually run and results, and outstanding limitations.
START NOW.
```

## Adaptation notes

- Replace the task with precise acceptance criteria, affected pages, and constraints.
- If this is an existing application, keep its stack and UI design system unless the task explicitly requires changing them.
- Do not assume tests, browser tools, or subagents are available; verify before claiming use.
