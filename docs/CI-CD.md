# CI/CD setup (production deployment disabled by default)

The workflow in `.github/workflows/ci-cd.yml` runs on PRs into `dev`, pushes to
`dev`, and manual dispatches. Both jobs must pass before any production job
can run. Tests use disposable databases and Docker, not production. Actions
are pinned to commit SHAs; the Vercel CLI version must be set explicitly.

## Phase 1 — CI

Review the workflow on a branch based on current `dev`, open a PR, and inspect
both checks. Require Frontend checks and Backend and Docker sandbox checks in
branch protection if the repository plan allows it. Do not merge until green.
The Docker suite includes the slow sandbox isolation tests. Full-repository
lint is not yet a required check; resolve existing lint issues separately.

## Phase 2 — production environment (repository owner)

Create a GitHub Actions environment named `production`. Restrict deployment
branches to `dev` and enable required reviewer approval if available on the
repository's plan. Never put credentials in commits, logs, or chat.

Add **environment** secrets: `VERCEL_TOKEN`, `VPS_DEPLOY_KEY`,
`VPS_KNOWN_HOSTS`. Add environment variables: `VERCEL_ORG_ID`,
`VERCEL_PROJECT_ID`, `VERCEL_CLI_VERSION` (exact tested version), `VPS_HOST`,
`VPS_PORT`, `VPS_DEPLOY_USER`. The Vercel team owner must authorize the token
and provide the correct project/team IDs. Verify the Vercel project's
production BACKEND_URL and ensure its independent Git-triggered production
promotion is disabled to avoid bypassing the CI checks.

The deployment user must be a dedicated **non-root** account. Never reuse an
admin SSH key. Verify the VPS SSH host key fingerprint out of band before
installing `VPS_KNOWN_HOSTS`; do not use an unverified ssh-keyscan result.

## Phase 3 — VPS release helper (NOT yet installed)

Before enabling CD, a VPS administrator must install and test a restricted,
root-owned release helper. A dedicated forced-command SSH key must accept
only `deploy <40-character lowercase hexadecimal commit SHA>` and not allow
shell, port forwarding, PTY or agent forwarding. The helper must:

- serialize releases, verify the requested SHA matches the current reviewed
  `origin/dev`, refuse dirty or unexpected repository state, and verify capacity;
- run the existing online SQLite backup service and verify the backup before changes;
- retain the previous revision, Python environment and runner image; deploy
  the exact tested code, update dependencies/runner if necessary, and restart
  the existing systemd service;
- verify local and public API health; roll back code/runtime on failure without
  blindly restoring an older database or deleting live data;
- refuse schema-incompatible releases unless an explicit migration/rollback
  plan exists. Test failure and recovery with an isolated environment first.

The GitHub workflow assumes this helper exists; an ordinary shell account is
not sufficient or acceptable. Keep the deployment gate disabled until verified.

## Phase 4 — controlled first release

The VPS expires on 23 December 2026 per the operations handoff. Renew or migrate
it and confirm a current offsite backup before switching on unattended releases.

Only after all preceding checks pass, set **repository** Actions variable
`PRODUCTION_DEPLOY_ENABLED` to `true`. Run the workflow from `dev` and approve
the production job. The workflow stages Vercel without switching the domain,
checks the staged site, calls the VPS helper, checks API health, promotes the
frontend, and rechecks the public endpoints. Only one production job runs at
once. Do authenticated browser checks after releases.

If a frontend promotion or post-release check fails after the VPS update,
stop further releases (disable the gate); inspect which revision is active on
each platform. Use the Vercel dashboard's rollback and the VPS administrator's
verified rollback procedure as appropriate. Cross-platform rollback is manual;
this is not an atomic deployment. Never restore an old DB automatically.
