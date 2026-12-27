# Security & Hardening

Security controls enforced across CI/CD, container builds, Kubernetes manifests, and checkout APIs.

## 1. CI/CD Supply-Chain Gates

Each of the 4 workflows (`.github/workflows/{product-service,order-service,notification-service,frontend}.yml`) runs two sequential jobs on push/PR:

1. **`secret-scan`:** Runs `gitleaks/gitleaks-action@v2` over full git history (`fetch-depth: 0`) to block accidentally committed secrets.
2. **`build-scan-push`:** Builds the Docker image locally, runs `aquasecurity/trivy-action@v0.36.0` with:
   - `severity: CRITICAL`
   - `ignore-unfixed: true`
   - `exit-code: '1'` (blocks pushing vulnerable images to GHCR)
   - Only pushes tagged images (`:<sha>` and `:latest`) to `ghcr.io/raji-codes/kernalkart/<service>` on `main` after Trivy passes.

## 2. Container Image Hardening

- **Multi-stage builds** across all 4 Dockerfiles (build tools never ship in the runtime image).
- **Explicit non-root numeric UID/GID:**
  - `frontend`: `USER 101` (nginx-unprivileged)
  - `product-service`, `order-service`, `notification-service`: `USER 10001`
- **OS patching at build time:** `apk upgrade --no-cache` on Alpine images (`frontend`, `product-service`) to resolve fixed base-image CVEs.
- **Minimal attack surface:** `product-service` removes bundled `npm`, `npx`, `corepack`, `yarn`, and `/root/.npm` in the runtime layer immediately after `npm install --omit=dev`.

## 3. Kubernetes Pod Security

The 3 backend Helm deployments enforce:

- `runAsNonRoot: true`
- `runAsUser: 10001` / `runAsGroup: 10001`
- `seccompProfile.type: RuntimeDefault`
- `allowPrivilegeEscalation: false`
- `readOnlyRootFilesystem: true`
- `capabilities.drop: ["ALL"]`

## 4. Secrets Management (GitOps-Safe)

- `.env` is ignored by Git; only placeholder names live in `.env.example`.
- Helm charts (`product-service`, `order-service`, `notification-service`) support `existingSecret`, so Argo CD never overwrites cluster secrets with empty values from Git.
- Database and RabbitMQ credentials are injected at runtime via `kubectl create secret generic ...` (compatible with External Secrets Operator or Sealed Secrets in production).

## 5. Checkout & API Integrity

- **Server-side pricing:** `order-service` fetches authoritative SKU prices from `product-service` and calculates `total_amount` on the server—client-submitted totals are ignored.
- **Strict payment scope:** Checkout enforces Cash on Delivery (`COD`).
