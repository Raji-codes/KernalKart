# KernalKart

[![CI/CD product-service](https://github.com/Raji-codes/KernalKart/actions/workflows/product-service.yml/badge.svg)](https://github.com/Raji-codes/KernalKart/actions/workflows/product-service.yml)
[![CI/CD order-service](https://github.com/Raji-codes/KernalKart/actions/workflows/order-service.yml/badge.svg)](https://github.com/Raji-codes/KernalKart/actions/workflows/order-service.yml)
[![CI/CD notification-service](https://github.com/Raji-codes/KernalKart/actions/workflows/notification-service.yml/badge.svg)](https://github.com/Raji-codes/KernalKart/actions/workflows/notification-service.yml)
[![CI/CD frontend](https://github.com/Raji-codes/KernalKart/actions/workflows/frontend.yml/badge.svg)](https://github.com/Raji-codes/KernalKart/actions/workflows/frontend.yml)

Cloud-native, event-driven microservices e-commerce platform built to demonstrate resilient async order processing, DevSecOps CI/CD pipelines, Kubernetes GitOps with Argo CD, and full-stack observability.
The React storefront stays strictly consumer-facing and runs standalone in preview mode when backend services are offline.

## Verified Status

| Area | Status | Evidence |
| --- | --- | --- |
| **CI/CD Pipelines (GHCR)** | 4 / 4 passing | Gitleaks secret scan + strict Trivy (`CRITICAL`, `exit-code: '1'`) + image push to `ghcr.io/raji-codes/kernalkart/*` |
| **Docker Compose Observability** | 13 / 13 containers healthy | Prometheus, Alertmanager, Loki, Promtail, Grafana, Jaeger, RabbitMQ metrics + app services |
| **Argo CD GitOps (Kind)** | 6 / 6 `Synced` / `Healthy` | Sync-wave ordering: infra (`-1`) → microservices & frontend (`0`) → NGINX Ingress (`1`) |
| **Kubernetes Workloads** | 11 / 11 pods `1/1 Running` | Non-root UID/GID `10001`, `readOnlyRootFilesystem: true`, dropped Linux capabilities |
| **Autoscaling (HPA)** | Verified (`2 → 4 → 8` pods) | `metrics-server` active; `product-service-hpa` scaled from `2` to `8` (`MAXPODS`) at `458%/65%` CPU and stabilized at `159%/65%` |
| **End-to-End Async Order Flow** | Verified (~205 ms handoff) | Order `KK-DD0A55` (`corr-46a2aac6`): `POST /api/orders` (`201`, `296 ms`) → RabbitMQ → `notification-service` (`CONFIRMED`, `181 ms`) |

## Architecture

```mermaid
flowchart LR
  Client[Browser / React UI] --> Ingress[NGINX Ingress]
  Ingress -->|/api/products| Product[product-service<br/>Node.js + Express]
  Ingress -->|/api/orders| Order[order-service<br/>Python FastAPI]
  Product --> ProductDB[(PostgreSQL: products)]
  Order -->|Validate SKU| Product
  Order --> OrderDB[(PostgreSQL: orders)]
  Order -->|order.created| MQ[[RabbitMQ<br/>+ Retry & DLQ]]
  MQ --> Worker[notification-service<br/>Python Worker]
  Worker -->|Update CONFIRMED| OrderDB
  Product & Order & Worker --> Prom[Prometheus + Alertmanager]
  Product & Order & Worker --> Logs[Promtail + Loki]
  Prom & Logs --> Grafana[Grafana Dashboards & Explore]
  Product & Order & Worker --> Jaeger[Jaeger / OTel]
```

## Documentation

- **[`docs/VERIFICATION.md`](docs/VERIFICATION.md)** — Real command outputs from Kind, Argo CD, HPAs, RabbitMQ, and the `KK-DD0A55` end-to-end order trace.
- **[`docs/SECURITY.md`](docs/SECURITY.md)** — CI/CD security gates (Gitleaks, Trivy), container hardening, GitOps secret handling, and server-side checkout integrity.
- **[`docs/TROUBLESHOOTING.md`](docs/TROUBLESHOOTING.md)** — Real issues encountered during CI/CD and Kubernetes deployment, with root causes and fixes.

## Screenshots

### Storefront — Home, Categories & Confirmed Orders

![KernelKart Storefront Home](docs/images/storefront.png)

![KernelKart Categories](docs/images/storefront-categories.png)

![KernelKart Confirmed Orders](docs/images/orders-confirmed.png)

### Argo CD GitOps — All 6 Applications `Synced` & `Healthy`

![Argo CD 6/6 Synced and Healthy](docs/images/argocd-healthy.png)

### Kubernetes Pods & Horizontal Pod Autoscalers (`11/11 Running`, live CPU metrics)

![Kubernetes Pods and HPAs](docs/images/k8s-pods-hpa.png)

### Live HPA Autoscaling Under Load (`product-service`: `2 → 4 → 8` replicas)

![Live HPA Autoscaling](docs/images/hpa-autoscaling.png)

### CI/CD Pipelines — All 4 Workflows Passing (Gitleaks + Strict Trivy `CRITICAL` + GHCR)

![CI/CD product-service](docs/images/ci-cd-product-service.png)
![CI/CD order-service](docs/images/ci-cd-order-service.png)
![CI/CD notification-service](docs/images/ci-cd-notification-service.png)
![CI/CD frontend](docs/images/ci-cd-frontend.png)

### RabbitMQ Event Broker — Durable Queues, Retry & DLQ (`order.created`, `order.created.retry`, `order.created.dlq`)

![RabbitMQ Queues in Kind](docs/images/rabbitmq-queues.png)

## Quick Start (Docker Compose)

```bash
cp .env.example .env
# Populate DB, RabbitMQ, and Grafana credentials inside .env
docker compose up --build -d
```

Endpoints:
- Storefront: `http://localhost:8080`
- Product Service: `http://localhost:3001/ready`
- Order Service: `http://localhost:8001/ready`
- Notification Worker Metrics: `http://localhost:8002/metrics`
- RabbitMQ Management: `http://localhost:15672`
- RabbitMQ Prometheus Metrics: `http://localhost:15692/metrics`
- Prometheus: `http://localhost:9090`
- Alertmanager: `http://localhost:9093`
- Loki: `http://localhost:3100/ready`
- Grafana: `http://localhost:3000` (Prometheus, Loki, and Alertmanager pre-provisioned)
- Jaeger UI: `http://localhost:16686`

Useful Loki LogQL query in Grafana Explore (trace one order across all services):
```logql
{service=~"product-service|order-service|notification-service"} | order_id="KK-DD0A55"
```

## Kubernetes & GitOps (Kind + Argo CD)

```bash
# 1. Create Kind cluster exposing ports 80/443 for Ingress
kind create cluster --config deploy/kind/kind-config.yaml

# 2. Install NGINX Ingress Controller, Argo CD, and metrics-server
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml
kubectl wait --namespace ingress-nginx --for=condition=ready pod --selector=app.kubernetes.io/component=controller --timeout=120s

kubectl create namespace argocd
kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl wait --namespace argocd --for=condition=available deployment --all --timeout=180s

kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml
kubectl patch deployment metrics-server -n kube-system --type='json' \
  -p='[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'

# 3. Create namespace & runtime secrets (never committed to git)
kubectl create namespace kernalkart

kubectl create secret generic product-db-secret -n kernalkart \
  --from-literal=POSTGRES_USER=<PRODUCT_DB_USER> \
  --from-literal=POSTGRES_PASSWORD=<PRODUCT_DB_PASSWORD>

kubectl create secret generic order-db-secret -n kernalkart \
  --from-literal=POSTGRES_USER=<ORDER_DB_USER> \
  --from-literal=POSTGRES_PASSWORD=<ORDER_DB_PASSWORD>

kubectl create secret generic rabbitmq-secret -n kernalkart \
  --from-literal=RABBITMQ_DEFAULT_USER=<RABBITMQ_USER> \
  --from-literal=RABBITMQ_DEFAULT_PASS=<RABBITMQ_PASSWORD>

kubectl create secret generic product-service-secret -n kernalkart \
  --from-literal=DATABASE_URL="postgresql://<PRODUCT_DB_USER>:<PRODUCT_DB_PASSWORD>@product-db:5432/products"

kubectl create secret generic order-service-secret -n kernalkart \
  --from-literal=DATABASE_URL="postgresql://<ORDER_DB_USER>:<ORDER_DB_PASSWORD>@order-db:5432/orders" \
  --from-literal=RABBITMQ_URL="amqp://<RABBITMQ_USER>:<RABBITMQ_PASSWORD>@rabbitmq:5672/"

kubectl create secret generic notification-service-secret -n kernalkart \
  --from-literal=DATABASE_URL="postgresql://<ORDER_DB_USER>:<ORDER_DB_PASSWORD>@order-db:5432/orders" \
  --from-literal=RABBITMQ_URL="amqp://<RABBITMQ_USER>:<RABBITMQ_PASSWORD>@rabbitmq:5672/"

# 4. Deploy via Argo CD (make sure your GHCR packages are Public or add imagePullSecrets)
kubectl apply -f deploy/argocd/application.yaml

# 5. Verify rollout & autoscaling
kubectl get applications -n argocd
kubectl get pods -n kernalkart
kubectl get hpa -n kernalkart
```

Storefront is served at `http://localhost` via NGINX Ingress (no `hosts` file edit required).

## Failure Demo (Resilience Walkthrough)

1. Stop the consumer worker mid-checkout:
   ```bash
   docker compose stop notification-service
   ```
2. Place an order while the worker is offline:
   ```bash
   curl -i -X POST http://localhost:8001/api/orders \
     -H "Content-Type: application/json" \
     -d '{"product_id":"prod-edge-gateway-x1","quantity":1,"customer_email":"ops@kernalkart.in"}'
   ```
3. Confirm `order-service` returns `HTTP 201` with `status: "PENDING"` and RabbitMQ durably buffers the `order.created` event.
4. Restart `notification-service` and watch the queue drain and orders flip to `CONFIRMED`:
   ```bash
   docker compose start notification-service
   docker compose logs -f notification-service
   ```
5. To verify the Dead-Letter Queue (`order.created.dlq`), send the same request with `"simulate_failure": true` and watch it retry 3 times before dead-lettering and triggering `RabbitMQDeadLetterMessages`.

## Incident Postmortem Template

- **Date / Duration:** YYYY-MM-DD (HH:MM–HH:MM UTC)
- **Severity:** SEV-2 (Delayed order confirmations; zero data loss)
- **Triggering Alert:** `RabbitMQDeadLetterMessages > 0`
- **Customer Impact:** Checkout succeeded (`PENDING`), confirmation emails delayed.
- **Root Cause:** Downstream failure or worker unavailability causing retry exhaustion.
- **Timeline:**
  - `HH:MM` — Alert fired from Prometheus/Alertmanager.
  - `HH:MM` — Confirmed `order-service` remained healthy and queued orders durably.
  - `HH:MM` — Resolved worker issue and redrove `order.created.dlq`.
- **Action Items:**
  - Add synthetic canary verifying `PENDING -> CONFIRMED` within 10s.
  - Tune HPA thresholds and RabbitMQ `prefetch_count` for burst drain speed.
  - Automate DLQ payload inspection before redrive.
