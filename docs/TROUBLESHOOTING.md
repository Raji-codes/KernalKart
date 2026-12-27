# Troubleshooting & Fixes Log

Real issues hit while taking **KernalKart** from local Docker Compose to green CI/CD pipelines and a healthy Kind + Argo CD cluster—along with root causes and fixes.

## 1. GHCR Rejected Uppercase Repository Name
- **Symptom:** Docker/GHCR requires lowercase image paths, while the GitHub repo path is `Raji-codes/KernalKart`.
- **Fix:** Lowercased `IMAGE_NAME` in all 4 `.github/workflows/*.yml` files and `image.repository` in all 4 `deploy/helm/*/values.yaml` files to `ghcr.io/raji-codes/kernalkart/<service>`.

## 2. `aquasecurity/trivy-action@0.28.0` Not Found
- **Symptom:** `build-scan-push` failed with `Unable to resolve action aquasecurity/trivy-action@0.28.0`.
- **Fix:** Upgraded all 4 workflows to `aquasecurity/trivy-action@v0.36.0` (and fixed `dockerfile: Dockerfile` → `file: Dockerfile` warning in `frontend.yml`).

## 3. `frontend` Trivy Failure — 3 Alpine `CRITICAL` CVEs
- **Symptom:** Trivy failed on `brotli-libs` (`1.1.0-r2` → `1.1.1-r0`, `CVE-2026-111497`), `libcrypto3` (`3.3.3-r0` → `3.3.7-r0`, `CVE-2026-31789`), and `libssl3`.
- **Fix:** Added `USER root`, `RUN apk upgrade --no-cache`, and switched back to `USER 101` in the root `Dockerfile`. Kept Trivy strict (`exit-code: '1'`, `severity: CRITICAL`).

## 4. `product-service` Trivy Failure — `cross-spawn` `CRITICAL` in Bundled `npm`
- **Symptom:** `node:22-alpine` failed Trivy on `cross-spawn@7.0.6` (`CVE-2026-137199`, fixed in `7.1.0` / `6.0.7`) located inside `/usr/local/lib/node_modules/npm/node_modules/`.
- **Root cause:** The runtime container executes `node dist/server.js` and does not need `npm`, `npx`, `corepack`, or `yarn`—removing them shrinks the image and removes the vulnerability without weakening Trivy.
- **Fix:** Appended cleanup in the same `RUN` layer right after `npm install --omit=dev` in `services/product-service/Dockerfile`:
  ```dockerfile
  && rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /opt/yarn* \
            /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn /usr/local/bin/yarnpkg \
            /root/.npm
  ```

## 5. `CreateContainerConfigError` on Backend Pods in Kind
- **Symptom:** `frontend` started (`1/1 Running`), while `product-service`, `order-service`, and `notification-service` failed with `CreateContainerConfigError`.
- **Root cause:** Their Helm deployments enforce `runAsNonRoot: true`, which requires a **numeric UID**. `frontend` used `USER 101`; the three backend Dockerfiles used non-numeric `USER appuser`.
- **Fix:** Added `runAsUser: 10001` and `runAsGroup: 10001` to the 3 Helm deployment templates and updated all 3 backend Dockerfiles to create UID/GID `10001` and run as `USER 10001`.

## 6. Argo CD Showed `Degraded` Despite Running Pods (`cpu: <unknown>`)
- **Symptom:** `kernalkart-frontend` (and backend apps) showed `Synced` / `Degraded` in Argo CD; `kubectl get hpa` reported `cpu: <unknown>/70%`.
- **Root cause:** Kind clusters do not ship with `metrics-server`, so `HorizontalPodAutoscaler` resources cannot read CPU utilization.
- **Fix:** Installed `metrics-server` and patched it with `--kubelet-insecure-tls`. All 4 HPAs began reporting live CPU percentages and all 6 Argo CD apps flipped to `Synced` / `Healthy`.

## 7. Transient `Errno 111` in `notification-service` Logs
- **Symptom:** Early `notification-service` logs showed `Connect call failed ('...', 5672). Reconnecting after 5 seconds.`
- **Root cause:** RabbitMQ took ~77s to boot after a restart while `notification-service` attempted connections.
- **Outcome:** Expected resilience behavior—`aio_pika.connect_robust` automatically reconnected and authenticated once RabbitMQ opened port `5672`, with zero message loss.
