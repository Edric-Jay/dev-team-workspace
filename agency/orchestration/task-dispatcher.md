# Task dispatcher

Last updated: 2026-12-08

The dispatcher is this document plus the Team Lead. Cursor 3.33 does not poll a task board or run agents in the background.

## Sequential work

1. The Team Lead writes one handoff with one owner and one write scope.
2. The user asks to run that subagent, or asks the Team Lead to delegate it in the same chat.
3. The specialist stops after the report.
4. The next handoff is written only when the user asks to continue. In collaborative mode the Team Lead also waits at each gate.

## Same-chat parallel work

Use this only for development lanes whose directories do not overlap:

- `frontend-developer` writes `projects/<id>/src/frontend/`
- `backend-architect` writes `projects/<id>/src/backend/`
- `database-optimizer` writes `projects/<id>/src/db/`

The Team Lead may name all three in one chat when the plan says those tasks are independent. Each still gets its own handoff and branch. Integration is a later sequential step.

Do not mark a lane done unless that subagent has written its report in this workspace.
