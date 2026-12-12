# Approvals - one file per gate, set only by the user

Gates: `requirements.md`, `architecture.md`, `security.md`, `merge.md`, `production.md`. An agent creates a gate file by copying `agency/templates/approval.md` when the stage's artifact is ready, with `status: pending`. Only the user changes `status:` to `approved` or `rejected`. A gate with no file is `not-started`.
