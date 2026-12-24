# KernalKart

Cloud-native, event-driven microservices e-commerce platform built to demonstrate resilient async processing, DevSecOps CI/CD pipelines, Kubernetes GitOps with Argo CD, and full-stack observability.
The React storefront intentionally stays minimal and runs standalone in preview mode when backend containers are offline.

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
{service=~"product-service|order-service|notification-service"} | order_id="KK-..."
```

## Kubernetes & GitOps (Kind / k3s + Argo CD)

```bash
# 1. Create Kind cluster exposing ports 80/443 for Ingress
kind create cluster --config deploy/kind/kind-config.yaml

# 2. Install NGINX Ingress Controller & Argo CD
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml
kubectl wait --namespace ingress-nginx --for=condition=ready pod --selector=app.kubernetes.io/component=controller --timeout=120s

kubectl create namespace argocd
kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml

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

# 4. Update repoURL in deploy/argocd/application.yaml & image.repository in deploy/helm/*/values.yaml
#    to your GitHub repo / GHCR images, then apply Argo CD Applications:
kubectl apply -f deploy/argocd/application.yaml

# 5. Check rollout & test HPA autoscaling (requires metrics-server installed in Kind)
kubectl get pods,svc,ingress -n kernalkart
k6 run tests/load-test.js
kubectl get hpa -n kernalkart -w
```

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
