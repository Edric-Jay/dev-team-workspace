# Development standard

## Scope

- Change only the active project, and only the handoff write scope inside it.
- Follow the stack recorded in that project's `PROJECT.md`.
- Leave unrelated formatting out of the change.

## Git

Trunk-based. `main` stays deployable.

- Branch from the latest mainline of that project's repository.
- Names: `feat/<id>-<topic>`, `fix/<id>-<topic>`, `refactor/<id>-<topic>`, `test/<id>-<topic>`, `docs/<id>-<topic>`, `chore/<id>-<topic>`.
- Parallel lanes use `feat/<id>-frontend`, `feat/<id>-backend`, and `feat/<id>-database`.
- Commits use Conventional Commits and each commit can be reverted on its own.
- Do not force-push a shared branch.
- Merging to the main branch waits for the merge gate.

## Code

- Handle errors with enough context to act on them.
- Validate input at the trust boundary.
- Parameterize SQL.
- Set a timeout on an external call.
- Keep secrets in the environment.

## Tests and docs

- Add or update a test for the behavior that changed.
- Update the project README or `docs/` when setup, usage, or the API changes.
- Record a structural choice in `.icm/decisions/YYYY-MM-DD-title.md`, copied from `agency/templates/decision.md`.
- Before the report, run `python -I _tools/check_scope.py <handoff>`. A change outside the write scope fails the step.
