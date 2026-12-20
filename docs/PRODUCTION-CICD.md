# Production CI/CD

Production: https://the-originals.xyz (Vercel) and https://api.the-originals.xyz (VPS via Cloudflare Tunnel).

- Pull requests into dev run frontend and backend checks without deployment secrets.
- Pushes to dev run those checks, then request deployment of that exact commit, backend first, followed by Vercel and public health checks.
- GitHub environment production must allow only dev. The repository owner must add environment secrets VPS_DEPLOY_KEY (dedicated restricted SSH private key) and VERCEL_TOKEN (short-lived least-privilege Vercel access token). Never commit secrets. Restrict changes to dev and workflow files to trusted maintainers; require review and passing checks before merging.
- Server uses the root-owned /usr/local/sbin/code-compass-ci-deploy via forced SSH command for cpdeploy. No general shell access. The host public key is pinned in the workflow.
- Backend application changes receive a database snapshot before restart. A failed local health check rolls code back and restarts the old version; database changes are NOT rolled back automatically. Review database migrations for backward compatibility. A frontend-only change does not restart the backend.
- Changes to backend/requirements.txt, backend/runner, backend/Dockerfile.api or backend/docker-compose.yml intentionally block automated deployment. Manually review, stage and test dependencies/images and deploy them before resuming automation.
- A Vercel failure after the backend succeeds can leave versions temporarily out of sync; inspect Actions and Vercel logs, fix and push or rerun. Do not blindly restore database snapshots.
- The current temporary VPS expires December 23, 2026; renew/migrate the server, update the host key and endpoint, and rotate credentials before expiry.
