# CI/CD handoff — Ramez and Abdo

The workflow in `.github/workflows/ci-cd.yml` runs on PRs into `dev`, pushes to
`dev`, and manual dispatches (when GitHub exposes the workflow on its default
branch). Both tests must pass before production deployment. The Docker suite
includes slow sandbox isolation tests. Tests use throwaway SQLite databases.
Actions are pinned to commit SHAs. Full-repository lint is not a required check.

**Production is disabled:** repository variable `PRODUCTION_DEPLOY_ENABLED`
is `false`. Keep it false until Abdo verifies the setup below. The VPS in the
handoff expires on 23 December 2026; renew/migrate it and verify an offsite
backup first. The GitHub workflow does not change live DNS or credentials.

## 1. GitHub (Ramez)

Environment `production` is restricted to the `dev` branch. Both checks
should be required on `dev`; use PRs and merge after checks. For the first
release, configure a required reviewer on the production environment if
available and coordinate approval. The production job uses an isolated
concurrency group and refuses superseded commit SHAs.

[Production environment settings](https://github.com/RamezKhaled77/code-compass/settings/environments)

### Production environment variables

| Name | Value / owner |
| --- | --- |
| `VPS_HOST` | Current VPS IPv4/hostname; update after migration |
| `VPS_PORT` | Current SSH port; update after migration |
| `VPS_DEPLOY_USER` | `cpdeploy` |
| `VERCEL_ORG_ID` | Abdo: linked Vercel project `orgId` |
| `VERCEL_PROJECT_ID` | Abdo: linked Vercel project `projectId` |
| `VERCEL_CLI_VERSION` | Abdo: exact tested Vercel CLI version (major.minor.patch) |

### Production environment secrets

| Name | Value / owner |
| --- | --- |
| `VERCEL_TOKEN` | Abdo: token scoped to the existing Vercel team |
| `VPS_DEPLOY_KEY` | Private half of a new dedicated SSH key, not an admin key |
| `VPS_KNOWN_HOSTS` | Verified SSH host public-key line, including port for nonstandard ports |

Add credentials directly in GitHub's environment settings; do not send them
in chat, commit them, store them in the project, or print them in logs. If
Abdo lacks permission to manage the environment, enter the secrets together
with the repository owner; do not grant unnecessary admin access.

## 2. VPS preparation (Abdo, administrator)

The following helper is **not installed or verified on the real VPS**. Test
in a staging clone first. Confirm actual service, repo, backup, ownership and
health paths match `ops/code-compass-release` and the hosting handoff. The
checkout (including all Git metadata, config and tracked code) and its parent
paths must be trusted and owned/managed by root, with no write access for the
release account or backend user. Do not change ownership blindly.

First take a fresh verified offsite backup. Fetch/review the merged `dev`
revision using your existing admin account, without resetting a dirty tree.
Install reviewed helpers from that revision as root (not automatically from
an incoming release):

```bash
cd /opt/code-compass
# Inspect git status, review the exact commit, and update only by fast-forward.
install -o root -g root -m 0755 ops/code-compass-release /usr/local/sbin/code-compass-release
install -o root -g root -m 0755 ops/code-compass-ssh-command /usr/local/sbin/code-compass-ssh-command
```

Create a dedicated account with no supplementary privileged groups (if it
already exists, inspect and validate its existing configuration instead of
recreating it):

```bash
useradd --system --home-dir /var/lib/code-compass-deploy --shell /bin/bash cpdeploy
install -d -o root -g root -m 0755 /var/lib/code-compass-deploy
install -d -o root -g root -m 0755 /var/lib/code-compass-deploy/.ssh
```

On a trusted administrator workstation, generate a new dedicated key in a
private directory outside the Git checkout (do not reuse personal/root keys):

```bash
ssh-keygen -t ed25519 -C code-compass-ci -f /path/to/private/code-compass-ci
```

A GitHub runner needs an unattended key, so use a dedicated key with an empty
passphrase, protecting the private key as a GitHub environment secret. Transfer
**only the public key** to the VPS admin. Install the following one line in
`/var/lib/code-compass-deploy/.ssh/authorized_keys`, replacing the placeholder
with the new public key. The file must be root-owned, mode 0644. Never put the
private key in this file.

```text
restrict,command="/usr/local/sbin/code-compass-ssh-command" ssh-ed25519 <NEW_PUBLIC_KEY> code-compass-ci
```

Create a dedicated sudoers entry with `visudo -f /etc/sudoers.d/code-compass-deploy`:

```text
cpdeploy ALL=(root) NOPASSWD: /usr/local/sbin/code-compass-release *
```

Use `visudo -c` to validate configuration. The root-owned release helper
accepts exactly one 40-character hexadecimal SHA and checks it against current
`origin/dev`; the forced command accepts only `deploy <SHA>`. Confirm sshd
honors `restrict` (no PTY, forwarding or interactive shell), does not accept
user-controlled shell startup/environment settings for this user, and no
other authorized key exists. The account must not belong to sudo/docker groups.

Obtain the server's SSH host key fingerprint and full public key through the
existing trusted admin session, compare with the workstation's SSH host-key
lookup, then add the exact known_hosts line as `VPS_KNOWN_HOSTS` in GitHub. Do
not disable strict host verification or trust ssh-keyscan alone. Add the new
private key as `VPS_DEPLOY_KEY` directly in GitHub; protect any retained copy.

Test the dedicated account using the key and strict host verification: `id`,
`deploy 123`, an interactive shell, and forwarding must be refused. Test the
valid command for the **currently deployed, current dev** SHA after confirming
health and backups; it should return `Already deployed`. Do not test using a
random new commit on a live production database.

### Release and rollback behavior

The helper locks releases, checks clean root-managed `dev`, verifies the exact
current remote SHA, checks existing health and disk capacity, invokes the
online backup service and validates the fresh backup. It fast-forwards the
checkout, restarts the existing API only when backend files change, and checks
local/public health. On failure it restores the prior tracked code and restarts
as necessary, **never restoring an older database automatically**.

Intentional safety boundary: unattended releases **refuse** changes to known
DB schema entrypoints, backend dependency manifests, Docker configuration or
runner files. Abdo must manually plan/review those releases, handle schema
compatibility, dependencies and runner image rollback, take verified backups,
and deploy the intended `dev` revision before resuming automation. Other
changes still need review for compatibility; the path guard is not a proof
that no schema or runtime change exists. Manual releases must honor the same
`/run/lock/code-compass-release.lock`. Test rollback in staging before reliance.

## 3. Vercel preparation (Abdo)

On the existing `code-compass` Vercel project, verify Production's
`BACKEND_URL=https://api.the-originals.xyz`, project/team IDs and custom domain.
Use a token scoped to the correct team. Verify the exact CLI version supports
`deploy --prod --skip-domain`, `curl`, and `promote` before adding its version
and credentials above. Ensure independent Vercel Git-triggered production
promotion cannot bypass the GitHub Actions checks; keep existing DNS unchanged.

The workflow stages the frontend on Vercel without moving the public domain,
checks that deployment, calls the restricted VPS helper, verifies API health,
then promotes the frontend and rechecks the public endpoints. It does not
provide atomic cross-platform rollback.

## 4. Enable the first release together

After Abdo has verified VPS renewal/migration, offsite backup, secure SSH
access, staging rollback, Vercel settings and all secrets/variables, set the
**repository** variable `PRODUCTION_DEPLOY_ENABLED` from `false` to `true`.
Keep environment branch restriction on `dev`. Trigger a run from `dev` (push
or manual workflow dispatch when available), approve the environment if
configured, and monitor GitHub Actions, Vercel and VPS logs. Verify authenticated
flows and actual Monaco trace functionality. Keep the gate disabled if any
prerequisite fails.

If promotion fails after the VPS update, or public verification fails, disable
the gate, inspect both active revisions and perform the appropriate Vercel
rollback and reviewed VPS code rollback. Never blindly delete or restore live
SQLite data. Future deployments of compatible changes run after green checks.
