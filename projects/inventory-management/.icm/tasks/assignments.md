# Agency Agent assignments

These are the shared agents named in `registry/agent-assignments.md`. This project does not keep a private copy of any persona.

| Stage | Agent | Write scope | Why this agent |
|-------|-------|-------------|----------------|
| Requirements | product-manager | docs/requirements/ | This stage |
| Architecture | software-architect | docs/architecture/ | After the user accepts requirements |
| Threat model | security-architect | docs/architecture/ | With architecture, before planning |
| Planning | sprint-prioritizer | .icm/tasks/plan.md | After the architecture gate |
| Development | frontend-developer | src/frontend/ | Next.js UI, shadcn, Framer Motion, local storage |
| Testing | test-automation-engineer | tests/ | Automated tests |
| Evidence | evidence-collector | .icm/reviews/ | QA evidence |
| Security review | application-security-engineer | .icm/reviews/security-report.md, .icm/approvals/security.md | After the test report, before code review |
| Code review | code-reviewer | .icm/reviews/ | After security approval |
| Documentation | technical-writer | docs/ | Docs |
| Release | devops-automator | deploy/ | Deployment files only, no production release |

`backend-architect` and `database-optimizer` are not assigned for this version because there is no API and no database. Local storage is a frontend concern.

Task status: `plan.md`. Gate status: `../approvals/`.
