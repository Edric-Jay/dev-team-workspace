# Task dispatcher - sequential and same-chat parallel work

The dispatcher is this document plus the Team Lead. No agent polls a task board or runs in the background.

## Sequential work

1. The Team Lead writes one handoff with one owner and one write scope.
2. The user runs that agent, or asks the Team Lead to delegate it in the same chat.
3. The specialist stops after its report.
4. The next handoff is written only when the user asks to continue. Collaborative mode also stops at each gate.

## Same-chat parallel work

Only for development lanes whose directories do not overlap:

- `frontend-developer` writes `projects/<id>/src/frontend/`
- `backend-architect` writes `projects/<id>/src/backend/`
- `database-optimizer` writes `projects/<id>/src/db/`

A project whose `CONTEXT.md` names other lane directories uses those. Each lane gets its own handoff and branch. Integration is a later sequential step.

A lane is done only when its subagent wrote a report and a passing scope check in this workspace. Do not describe unrun work as running.
