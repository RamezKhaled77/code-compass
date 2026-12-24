# Production CI/CD

Production URLs: https://the-originals.xyz (Vercel) and https://api.the-originals.xyz (VPS through Cloudflare Tunnel).

The single workflow is .github/workflows/production.yml. PRs into dev run frontend TypeScript, Node tests and Next.js build, plus the complete Python/Docker test suite. Pushes to dev run these checks and automatically release the tested SHA. No deployment happens on a PR or failed tests. Releases are serialized and superseded dev commits are rejected.

## GitHub configuration

The repository owner must restrict the production environment to dev and add two environment secrets: VERCEL_TOKEN (scoped to the correct Vercel team) and VPS_DEPLOY_KEY (dedicated SSH private key, never a root/personal key). No extra variables or deployment enable flag are necessary. Non-secret identifiers, VPS address and port, and the verified SSH host public key are pinned in the workflow. Require trusted reviews and passing checks before merges to dev. Workflow changes on dev can access production secrets; never commit credentials.

## Release

Vercel CLI 62.0.0 stages the application without changing the production domain, verifies / and /api/health, deploys the exact tested SHA via restricted SSH, promotes the tested frontend, and verifies public endpoints. The token is supplied via environment rather than command line.

The VPS uses the existing cpdeploy account with a root-owned restricted authorized_keys entry and /usr/local/bin/code-compass-ci-gate forced command. The gate passes the original request to /usr/local/sbin/code-compass-ci-deploy via a single no-argument sudo command. The root-owned wrapper validates the request and invokes /usr/local/sbin/code-compass-release with a full SHA; it also allows a read-only check. Do not grant broad shell or sudo access. Install reviewed release helper separately from ops/code-compass-release, never directly from unreviewed repo changes.

The release helper verifies the exact current origin/dev, locks releases, verifies checkout ownership and existing health, takes an integrity-checked SQLite snapshot, fast-forwards tracked code and restarts only when backend changes. A failed health check restores prior tracked code and restarts as needed; it never restores an older database automatically.

Changes to backend dependencies, runner, Docker configuration or known schema entrypoints (db.py, problems.py, competition.py, community.py) intentionally require a reviewed manual release. Review all migrations for compatibility. Frontend promotion failure after backend deployment can leave versions temporarily out of sync; inspect logs and retry after remediation. Cross-platform atomic rollback is not guaranteed. Full-repository ESLint is not a required check.

## Temporary hosting and recovery

The current VPS expires December 23, 2026. Renew or migrate before expiry, update the pinned address and host key, and rotate credentials. Keep verified offsite backups. A DPAPI-encrypted SQLite backup was verified on the administrator's Windows workstation; recovery requires the same user account. Maintain a portable encrypted backup for long-term recovery. Production backups and monitoring timers remain unchanged.

Monitor GitHub Actions, Vercel and VPS logs for the first release. Verify actual authenticated and Docker trace behavior. In an emergency, the repository owner can disable the workflow via GitHub Actions and review the active revisions before rollback.
