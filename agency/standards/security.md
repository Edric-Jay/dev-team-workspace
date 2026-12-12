# Security standard

## During architecture

`security-architect` writes the threat model and trust boundaries into `docs/architecture/`. Product code stays unchanged.

## During security review

`application-security-engineer` reviews the changed paths and writes `.icm/reviews/security-report.md`. The write scope is that report and `.icm/approvals/security.md`, copied from `agency/templates/approval.md` with `status: pending`.

Inspect:

- Authentication and authorization on new entry points
- Access checks that trust a client-supplied id or role
- Injection in SQL, shell, and templates
- Secrets in source, logs, tests, and committed config
- Server-side enforcement of limits the UI also shows
- Dependencies the change adds that have a known vulnerability

Each finding names the file, the severity (`blocker`, `should-fix`, `note`), and the owning lane. Code review waits until the user sets the security gate to `approved`.
