# Verification Log

Real command outputs recorded against the local **Kind** Kubernetes cluster (`kernalkart` namespace) managed by **Argo CD**.

## 1. Argo CD GitOps Sync (6 / 6 Healthy)

```text
$ kubectl get applications -n argocd
NAME                              SYNC STATUS   HEALTH STATUS
kernalkart-frontend               Synced        Healthy
kernalkart-infra                  Synced        Healthy
kernalkart-ingress                Synced        Healthy
kernalkart-notification-service   Synced        Healthy
kernalkart-order-service          Synced        Healthy
kernalkart-product-service        Synced        Healthy
```

Sync waves in `deploy/argocd/application.yaml`:
- `-1`: `kernalkart-infra` (PostgreSQL `product-db`, PostgreSQL `order-db`, RabbitMQ StatefulSets + Services + PVCs)
- `0`: `product-service`, `order-service`, `notification-service`, `frontend` Helm releases
- `1`: `kernalkart-ingress` (NGINX Ingress routing `/api/products`, `/api/orders`, and `/`)

## 2. Pod Rollout (11 / 11 Running)

```text
$ kubectl get pods -n kernalkart
NAME                                    READY   STATUS    RESTARTS      AGE
frontend-79fcfd78cc-jtgt2               1/1     Running   0             25m
frontend-79fcfd78cc-mnkrz               1/1     Running   0             25m
notification-service-6df4bf66ff-2gf96   1/1     Running   0             81s
notification-service-6df4bf66ff-5d227   1/1     Running   0             69s
order-db-0                              1/1     Running   0             25m
order-service-5598758db7-ql67c          1/1     Running   0             69s
order-service-5598758db7-w2ff9          1/1     Running   0             81s
product-db-0                            1/1     Running   0             25m
product-service-684c9854c9-582jn        1/1     Running   0             69s
product-service-684c9854c9-jk5fz        1/1     Running   0             81s
rabbitmq-0                              1/1     Running   1 (20m ago)   25m
```

## 3. Horizontal Pod Autoscalers (Live CPU Metrics)

```text
$ kubectl get hpa -n kernalkart
NAME                       REFERENCE                         TARGETS       MINPODS   MAXPODS   REPLICAS   AGE
frontend-hpa               Deployment/frontend               cpu: 2%/70%   2         6         2          28m
notification-service-hpa   Deployment/notification-service   cpu: 1%/65%   2         6         2          28m
order-service-hpa          Deployment/order-service          cpu: 2%/65%   2         10        2          28m
product-service-hpa        Deployment/product-service        cpu: 9%/65%   2         8         2          28m
```

Live autoscaling verified (`product-service-hpa` under sustained `GET /api/products` load, screenshot at [`docs/images/hpa-autoscaling.png`](images/hpa-autoscaling.png)):

```text
product-service-hpa   Deployment/product-service   cpu: 11%/65%   2   8   2
product-service-hpa   Deployment/product-service   cpu: 172%/65%  2   8   2
product-service-hpa   Deployment/product-service   cpu: 458%/65%  2   8   2
product-service-hpa   Deployment/product-service   cpu: 405%/65%  2   8   4
product-service-hpa   Deployment/product-service   cpu: 442%/65%  2   8   8
product-service-hpa   Deployment/product-service   cpu: 241%/65%  2   8   8
product-service-hpa   Deployment/product-service   cpu: 159%/65%  2   8   8
```

`REPLICAS` scaled automatically from `2 → 4 → 8` (`MAXPODS`) as CPU surged to `458%/65%`, then stabilized down to `159%/65%` once all 8 pods shared the load.

## 4. RabbitMQ Plugins & Broker Connections

RabbitMQ started with `rabbitmq_management` and `rabbitmq_prometheus` enabled (listeners on `5672`, `15672`, `15692`) and accepted authenticated AMQP connections from all 4 backend pods (`2 × order-service`, `2 × notification-service`).

```text
Management plugin: HTTP (non-TLS) listener started on port 15672
Prometheus metrics: HTTP (non-TLS) listener started on port 15692
started TCP listener on [::]:5672
Server startup complete; 5 plugins started.
```

## 5. End-to-End Async Order Trace (`KK-DD0A55`)

Request sent through **NGINX Ingress** (`http://localhost/api/orders`):

```json
{
  "id": "KK-DD0A55",
  "correlation_id": "corr-46a2aac6",
  "product_id": "prod-edge-gateway-x1",
  "product_name": "Edge Gateway X1",
  "sku": "KK-NET-01",
  "quantity": 1,
  "unit_price": 34999.0,
  "total_amount": 34999.0,
  "city": "Bengaluru",
  "payment_method": "COD",
  "dispatch_hub": "Bengaluru Warehouse",
  "status": "PENDING",
  "created_at": "2026-12-27T13:29:56.238218+00:00"
}
```

**`order-service` structured log** (SKU validated against `product-service`, stored in `order-db`, published to RabbitMQ):

```json
{"timestamp":"2026-12-27T13:29:56.300637+00:00","level":"info","service":"order-service","message":"Order created and event published","order_id":"KK-DD0A55","correlation_id":"corr-46a2aac6","routing_key":"order.created","total_amount":34999.0}
{"timestamp":"2026-12-27T13:29:56.302688+00:00","level":"info","service":"order-service","message":"HTTP request completed","correlation_id":"corr-46a2aac6","traceparent":null,"method":"POST","path":"/api/orders","status":201,"latency_ms":296.2}
```

**`notification-service` structured log** (consumed `order.created`, updated status to `CONFIRMED`):

```json
{"timestamp":"2026-12-27T13:29:56.505955+00:00","level":"info","service":"notification-service","message":"Confirmation email sent and order confirmed","order_id":"KK-DD0A55","correlation_id":"corr-46a2aac6","traceparent":"","recipient":"test@kernalkart.in","attempt":1,"latency_ms":180.9}
```

**Observed async handoff latency:** `13:29:56.300` → `13:29:56.505` (**~205 ms**).
