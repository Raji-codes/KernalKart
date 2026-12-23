import {
  FlowPacket,
  LogEntry,
  OrderRecord,
  PlatformSnapshot,
  Product,
  QueueMessage,
  ServiceHealth,
  TraceSpan,
} from '../types';
import { INDIAN_CITIES, SEED_PRODUCTS } from '../data/catalog';

const STORAGE_KEY = 'kernalkart_platform_state_v1';

export function formatINR(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function uid(prefix: string): string {
  const rand = Math.random().toString(16).slice(2, 8);
  return `${prefix}-${Date.now().toString(36).slice(-4)}${rand}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function createInitialSnapshot(): PlatformSnapshot {
  const seededOrders: OrderRecord[] = [
    {
      id: 'KK-9041',
      correlationId: 'corr-a48f21c0',
      productId: 'prod-edge-gateway-x1',
      productName: 'Edge Gateway X1',
      sku: 'KK-NET-01',
      quantity: 1,
      unitPrice: 34999,
      totalAmount: 34999,
      customerEmail: 'arjun.nair@kernalkart.in',
      city: 'Bengaluru',
      paymentMethod: 'UPI',
      status: 'CONFIRMED',
      attempts: 1,
      poison: false,
      createdAt: new Date(Date.now() - 1000 * 60 * 14).toISOString(),
      updatedAt: new Date(Date.now() - 1000 * 60 * 14 + 1450).toISOString(),
      confirmedAt: new Date(Date.now() - 1000 * 60 * 14 + 1450).toISOString(),
      spans: [
        {
          service: 'product-service',
          operation: 'GET /api/products/prod-edge-gateway-x1',
          startOffsetMs: 0,
          durationMs: 18,
          status: 'ok',
          detail: 'Validated SKU KK-NET-01 and stock (18 available in Bengaluru hub)',
        },
        {
          service: 'order-service',
          operation: 'POST /api/orders',
          startOffsetMs: 22,
          durationMs: 46,
          status: 'ok',
          detail: 'Persisted order KK-9041 with status=PENDING in Postgres (UPI · ₹34,999)',
        },
        {
          service: 'rabbitmq',
          operation: 'PUBLISH order.created',
          startOffsetMs: 68,
          durationMs: 12,
          status: 'ok',
          detail: 'Durable message routed to queue order.created',
        },
        {
          service: 'notification-service',
          operation: 'CONSUME order.created',
          startOffsetMs: 110,
          durationMs: 310,
          status: 'ok',
          detail: 'Simulated confirmation email sent and message acknowledged',
        },
      ],
    },
    {
      id: 'KK-9042',
      correlationId: 'corr-b92d77e4',
      productId: 'prod-poe-switch-16',
      productName: 'RackSwitch 16 PoE+',
      sku: 'KK-NET-16',
      quantity: 1,
      unitPrice: 44999,
      totalAmount: 44999,
      customerEmail: 'priya.menon@stackcraft.in',
      city: 'Mumbai',
      paymentMethod: 'Card',
      status: 'CONFIRMED',
      attempts: 1,
      poison: false,
      createdAt: new Date(Date.now() - 1000 * 60 * 6).toISOString(),
      updatedAt: new Date(Date.now() - 1000 * 60 * 6 + 1180).toISOString(),
      confirmedAt: new Date(Date.now() - 1000 * 60 * 6 + 1180).toISOString(),
      spans: [
        {
          service: 'product-service',
          operation: 'GET /api/products/prod-poe-switch-16',
          startOffsetMs: 0,
          durationMs: 15,
          status: 'ok',
          detail: 'Validated SKU KK-NET-16 and stock (9 available in Mumbai hub)',
        },
        {
          service: 'order-service',
          operation: 'POST /api/orders',
          startOffsetMs: 19,
          durationMs: 39,
          status: 'ok',
          detail: 'Persisted order KK-9042 with status=PENDING in Postgres (Card · ₹44,999)',
        },
        {
          service: 'rabbitmq',
          operation: 'PUBLISH order.created',
          startOffsetMs: 58,
          durationMs: 9,
          status: 'ok',
          detail: 'Durable message routed to queue order.created',
        },
        {
          service: 'notification-service',
          operation: 'CONSUME order.created',
          startOffsetMs: 96,
          durationMs: 265,
          status: 'ok',
          detail: 'Simulated confirmation email sent and message acknowledged',
        },
      ],
    },
  ];

  const seededLogs: LogEntry[] = [
    {
      id: uid('log'),
      timestamp: new Date(Date.now() - 1000 * 60 * 6).toISOString(),
      level: 'info',
      service: 'product-service',
      correlationId: 'corr-b92d77e4',
      orderId: 'KK-9042',
      message: 'Product lookup succeeded',
      meta: { sku: 'KK-NET-16', latency_ms: 15, hub: 'Mumbai' },
    },
    {
      id: uid('log'),
      timestamp: new Date(Date.now() - 1000 * 60 * 6 + 60).toISOString(),
      level: 'info',
      service: 'order-service',
      correlationId: 'corr-b92d77e4',
      orderId: 'KK-9042',
      message: 'Order persisted as PENDING and event published',
      meta: { routing_key: 'order.created', total_inr: 44999, payment: 'Card' },
    },
    {
      id: uid('log'),
      timestamp: new Date(Date.now() - 1000 * 60 * 6 + 380).toISOString(),
      level: 'info',
      service: 'notification-service',
      correlationId: 'corr-b92d77e4',
      orderId: 'KK-9042',
      message: 'Confirmation email logged and delivery acknowledged',
      meta: { recipient: 'priya.menon@stackcraft.in', attempt: 1 },
    },
  ];

  return {
    orders: seededOrders,
    mainQueue: [],
    retryQueue: [],
    dlq: [],
    logs: seededLogs,
    workerRunning: true,
    apiMode: 'STANDALONE',
    metrics: {
      requestsTotal: 148,
      errorsTotal: 0,
      ordersPlacedTotal: 2,
      ordersConfirmedTotal: 2,
      notificationsAckedTotal: 2,
      dlqMessagesTotal: 0,
      latencySamplesMs: [18, 24, 39, 46, 29, 34, 42, 51, 22, 31, 68, 44],
    },
    packets: [],
  };
}

export function loadPersistedSnapshot(): PlatformSnapshot {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSnapshot();
    const parsed = JSON.parse(raw) as PlatformSnapshot;
    if (!Array.isArray(parsed.orders) || !Array.isArray(parsed.logs)) {
      return createInitialSnapshot();
    }
    return {
      ...parsed,
      packets: [],
    };
  } catch {
    return createInitialSnapshot();
  }
}

export function saveSnapshot(snapshot: PlatformSnapshot): void {
  try {
    const trimmed: PlatformSnapshot = {
      ...snapshot,
      orders: snapshot.orders.slice(0, 40),
      logs: snapshot.logs.slice(0, 120),
      packets: [],
    };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage quota errors
  }
}

export async function probeLiveBackend(): Promise<{
  mode: 'LIVE_API' | 'STANDALONE';
  products: Product[];
}> {
  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 900);
    const res = await fetch('/api/products', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    });
    window.clearTimeout(timeout);
    if (!res.ok) throw new Error('Backend unavailable');
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) throw new Error('Not JSON');
    const data = await res.json();
    const list: Product[] = Array.isArray(data) ? data : Array.isArray(data?.items) ? data.items : [];
    if (list.length === 0) throw new Error('Empty catalog');
    return { mode: 'LIVE_API', products: list };
  } catch {
    return { mode: 'STANDALONE', products: SEED_PRODUCTS };
  }
}

export function createOrderState(
  prev: PlatformSnapshot,
  product: Product,
  options?: {
    email?: string;
    city?: string;
    paymentMethod?: 'UPI' | 'Card' | 'NetBanking' | 'COD';
    poison?: boolean;
    quantity?: number;
  }
): { next: PlatformSnapshot; order: OrderRecord } {
  const quantity = Math.max(1, options?.quantity ?? 1);
  const poison = Boolean(options?.poison);
  const email = (options?.email || 'orders@kernalkart.in').trim();
  const city = options?.city || INDIAN_CITIES[prev.metrics.ordersPlacedTotal % INDIAN_CITIES.length];
  const paymentMethod = options?.paymentMethod || 'UPI';
  const orderNumber = 9043 + prev.metrics.ordersPlacedTotal - 2;
  const orderId = `KK-${orderNumber}`;
  const correlationId = `corr-${Math.random().toString(16).slice(2, 10)}`;
  const timestamp = nowIso();
  const productLatency = 12 + Math.floor(Math.random() * 14);
  const orderLatency = 32 + Math.floor(Math.random() * 28);
  const brokerLatency = 6 + Math.floor(Math.random() * 11);
  const totalAmount = Math.round(product.price * quantity);

  const spans: TraceSpan[] = [
    {
      service: 'product-service',
      operation: `GET /api/products/${product.id}`,
      startOffsetMs: 0,
      durationMs: productLatency,
      status: 'ok',
      detail: `Validated ${product.sku} (${product.stock} in stock, dispatch from ${city} hub)`,
    },
    {
      service: 'order-service',
      operation: 'POST /api/orders',
      startOffsetMs: productLatency + 4,
      durationMs: orderLatency,
      status: 'ok',
      detail: `Saved ${orderId} as PENDING in Postgres (${paymentMethod} · ${formatINR(totalAmount)})`,
    },
    {
      service: 'rabbitmq',
      operation: 'PUBLISH order.created',
      startOffsetMs: productLatency + orderLatency + 4,
      durationMs: brokerLatency,
      status: 'ok',
      detail: prev.workerRunning
        ? 'Event routed to queue order.created'
        : 'Queued durably (notification-service offline)',
    },
    {
      service: 'notification-service',
      operation: 'CONSUME order.created',
      startOffsetMs: productLatency + orderLatency + brokerLatency + 24,
      durationMs: 0,
      status: 'pending',
      detail: prev.workerRunning
        ? 'Awaiting consumer delivery...'
        : 'Worker stopped — waiting in queue until restart',
    },
  ];

  const order: OrderRecord = {
    id: orderId,
    correlationId,
    productId: product.id,
    productName: product.name,
    sku: product.sku,
    quantity,
    unitPrice: product.price,
    totalAmount,
    customerEmail: email,
    city,
    paymentMethod,
    status: 'PENDING',
    attempts: 0,
    poison,
    createdAt: timestamp,
    updatedAt: timestamp,
    spans,
  };

  const message: QueueMessage = {
    messageId: uid('msg'),
    orderId,
    correlationId,
    productName: product.name,
    routingKey: 'order.created',
    attempts: 0,
    poison,
    enqueuedAt: timestamp,
    nextAttemptAt: Date.now() + (poison ? 900 : 1200),
  };

  const newLogs: LogEntry[] = [
    {
      id: uid('log'),
      timestamp,
      level: 'info' as const,
      service: 'rabbitmq' as const,
      correlationId,
      orderId,
      message: 'Published order.created event to durable exchange',
      meta: { routing_key: 'order.created', persistent: true, poison },
    },
    {
      id: uid('log'),
      timestamp,
      level: 'info' as const,
      service: 'order-service' as const,
      correlationId,
      orderId,
      message: 'Order accepted and saved with PENDING status',
      meta: { product_id: product.id, total_inr: totalAmount, city, payment: paymentMethod, latency_ms: orderLatency },
    },
    {
      id: uid('log'),
      timestamp,
      level: 'info' as const,
      service: 'product-service' as const,
      correlationId,
      orderId,
      message: 'Product validated for checkout',
      meta: { sku: product.sku, stock: product.stock, latency_ms: productLatency },
    },
  ];

  const nowMs = Date.now();
  const packets: FlowPacket[] = [
    { id: uid('pkt'), stage: 'product', label: orderId, createdAt: nowMs },
    { id: uid('pkt'), stage: 'order', label: orderId, createdAt: nowMs },
    { id: uid('pkt'), stage: 'queue', label: orderId, createdAt: nowMs },
  ];

  const next: PlatformSnapshot = {
    ...prev,
    orders: [order, ...prev.orders],
    mainQueue: [...prev.mainQueue, message],
    logs: [...newLogs, ...prev.logs].slice(0, 120),
    metrics: {
      ...prev.metrics,
      requestsTotal: prev.metrics.requestsTotal + 2,
      ordersPlacedTotal: prev.metrics.ordersPlacedTotal + 1,
      latencySamplesMs: [...prev.metrics.latencySamplesMs.slice(-40), productLatency + orderLatency],
    },
    packets: [...prev.packets.slice(-8), ...packets],
  };

  return { next, order };
}

export function tickWorker(prev: PlatformSnapshot): PlatformSnapshot {
  const now = Date.now();
  const activePackets = prev.packets.filter((p) => now - p.createdAt < 1800);

  if (!prev.workerRunning) {
    return activePackets.length === prev.packets.length ? prev : { ...prev, packets: activePackets };
  }

  let mainQueue = [...prev.mainQueue];
  let retryQueue = [...prev.retryQueue];
  let dlq = [...prev.dlq];
  let orders = [...prev.orders];
  let logs = [...prev.logs];
  let metrics = { ...prev.metrics };
  const newPackets: FlowPacket[] = [];

  // Move ready retry messages back into main queue
  const stillRetrying: QueueMessage[] = [];
  for (const msg of retryQueue) {
    if (msg.nextAttemptAt <= now) {
      mainQueue.push({ ...msg, routingKey: 'order.created' });
    } else {
      stillRetrying.push(msg);
    }
  }
  retryQueue = stillRetrying;

  // Process one due message per tick for visible queue drain animation
  const dueIndex = mainQueue.findIndex((m) => m.nextAttemptAt <= now);
  if (dueIndex !== -1) {
    const [msg] = mainQueue.splice(dueIndex, 1);
    const attempt = msg.attempts + 1;
    const timestamp = nowIso();

    if (msg.poison && attempt <= 3) {
      if (attempt < 3) {
        const delayMs = attempt * 1500;
        retryQueue.push({
          ...msg,
          attempts: attempt,
          routingKey: 'order.created.retry',
          nextAttemptAt: now + delayMs,
          reason: 'Simulated downstream SMTP timeout',
        });

        orders = orders.map((o) => {
          if (o.id !== msg.orderId) return o;
          return {
            ...o,
            status: 'RETRYING',
            attempts: attempt,
            updatedAt: timestamp,
            lastError: `SMTP 503 timeout on attempt ${attempt}/3 (retrying in ${(delayMs / 1000).toFixed(1)}s)`,
            spans: o.spans.map((s) =>
              s.service === 'notification-service'
                ? {
                    ...s,
                    status: 'retrying',
                    durationMs: 180 * attempt,
                    detail: `Attempt ${attempt}/3 failed; requeued to order.created.retry`,
                  }
                : s
            ),
          };
        });

        logs = [
          {
            id: uid('log'),
            timestamp,
            level: 'warn' as const,
            service: 'notification-service' as const,
            correlationId: msg.correlationId,
            orderId: msg.orderId,
            message: `Delivery failed on attempt ${attempt}/3; routed to retry queue`,
            meta: { backoff_ms: delayMs, queue: 'order.created.retry' },
          },
          ...logs,
        ].slice(0, 120);

        metrics = { ...metrics, errorsTotal: metrics.errorsTotal + 1 };
        newPackets.push({ id: uid('pkt'), stage: 'worker', label: `retry #${attempt}`, createdAt: now });
      } else {
        // Exhausted retries -> DLQ
        dlq.push({
          ...msg,
          attempts: attempt,
          routingKey: 'order.created.dlq',
          reason: 'Exceeded max retry count (3)',
        });

        orders = orders.map((o) => {
          if (o.id !== msg.orderId) return o;
          return {
            ...o,
            status: 'DLQ',
            attempts: attempt,
            updatedAt: timestamp,
            lastError: 'Exhausted 3 retries — parked in order.created.dlq',
            spans: o.spans.map((s) =>
              s.service === 'notification-service'
                ? {
                    ...s,
                    status: 'error',
                    durationMs: 620,
                    detail: 'Max retries exceeded; moved to Dead-Letter Queue (order.created.dlq)',
                  }
                : s
            ),
          };
        });

        logs = [
          {
            id: uid('log'),
            timestamp,
            level: 'error' as const,
            service: 'rabbitmq' as const,
            correlationId: msg.correlationId,
            orderId: msg.orderId,
            message: 'Message dead-lettered after 3 failed attempts',
            meta: { dlq: 'order.created.dlq', x_death_count: 3 },
          },
          ...logs,
        ].slice(0, 120);

        metrics = {
          ...metrics,
          errorsTotal: metrics.errorsTotal + 1,
          dlqMessagesTotal: metrics.dlqMessagesTotal + 1,
        };
        newPackets.push({ id: uid('pkt'), stage: 'dlq', label: msg.orderId, createdAt: now });
      }
    } else {
      // Successful confirmation
      const workerLatency = 190 + Math.floor(Math.random() * 140);
      orders = orders.map((o) => {
        if (o.id !== msg.orderId) return o;
        return {
          ...o,
          status: 'CONFIRMED',
          attempts: attempt,
          updatedAt: timestamp,
          confirmedAt: timestamp,
          lastError: undefined,
          spans: o.spans.map((s) =>
            s.service === 'notification-service'
              ? {
                  ...s,
                  status: 'ok',
                  durationMs: workerLatency,
                  detail: `Simulated email sent to ${o.customerEmail} and ACKed`,
                }
              : s
          ),
        };
      });

      logs = [
        {
          id: uid('log'),
          timestamp,
          level: 'info' as const,
          service: 'notification-service' as const,
          correlationId: msg.correlationId,
          orderId: msg.orderId,
          message: 'Confirmation email logged and message ACKed',
          meta: { attempt, latency_ms: workerLatency, status: 'CONFIRMED' },
        },
        ...logs,
      ].slice(0, 120);

      metrics = {
        ...metrics,
        ordersConfirmedTotal: metrics.ordersConfirmedTotal + 1,
        notificationsAckedTotal: metrics.notificationsAckedTotal + 1,
        latencySamplesMs: [...metrics.latencySamplesMs.slice(-40), workerLatency],
      };
      newPackets.push({ id: uid('pkt'), stage: 'worker', label: msg.orderId, createdAt: now });
    }
  } else {
    return activePackets.length === prev.packets.length ? prev : { ...prev, packets: activePackets };
  }

  return {
    ...prev,
    orders,
    mainQueue,
    retryQueue,
    dlq,
    logs,
    metrics,
    packets: [...activePackets.slice(-6), ...newPackets],
  };
}

export function redriveDlq(prev: PlatformSnapshot): PlatformSnapshot {
  if (prev.dlq.length === 0) return prev;
  const now = Date.now();
  const timestamp = nowIso();
  const redriven: QueueMessage[] = prev.dlq.map((m, idx) => ({
    ...m,
    routingKey: 'order.created',
    attempts: 0,
    poison: false,
    nextAttemptAt: now + 900 * (idx + 1),
    reason: undefined,
  }));

  const redrivenIds = new Set(redriven.map((m) => m.orderId));
  const orders = prev.orders.map((o) =>
    redrivenIds.has(o.id)
      ? {
          ...o,
          status: 'PENDING' as const,
          poison: false,
          attempts: 0,
          updatedAt: timestamp,
          lastError: undefined,
        }
      : o
  );

  const newLog: LogEntry = {
    id: uid('log'),
    timestamp,
    level: 'info',
    service: 'rabbitmq',
    correlationId: 'corr-dlq-redrive',
    message: `Redrove ${redriven.length} message(s) from order.created.dlq to order.created`,
    meta: { count: redriven.length },
  };

  return {
    ...prev,
    orders,
    mainQueue: [...prev.mainQueue, ...redriven],
    dlq: [],
    logs: [newLog, ...prev.logs].slice(0, 120),
  };
}

export function computeP95(samples: number[]): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  return sorted[idx];
}

export function deriveServicesHealth(snapshot: PlatformSnapshot): ServiceHealth[] {
  const mode = snapshot.apiMode;
  const p95 = computeP95(snapshot.metrics.latencySamplesMs);
  const errorRate =
    snapshot.metrics.requestsTotal > 0
      ? Number(((snapshot.metrics.errorsTotal / snapshot.metrics.requestsTotal) * 100).toFixed(2))
      : 0;
  const backlog = snapshot.mainQueue.length + snapshot.retryQueue.length;

  return [
    {
      id: 'product-service',
      name: 'product-service',
      runtime: 'Node.js · Express · TS',
      endpoint: '/api/products',
      liveness: 'UP',
      readiness: 'READY',
      mode,
      replicas: '2 / 2',
      p95LatencyMs: Math.max(18, Math.round(p95 * 0.28)),
      rps: 14.2,
      errorRatePct: 0,
      cpuPct: 16,
      memoryMb: 112,
    },
    {
      id: 'order-service',
      name: 'order-service',
      runtime: 'Python · FastAPI',
      endpoint: '/api/orders',
      liveness: 'UP',
      readiness: 'READY',
      mode,
      replicas: '2 / 2',
      p95LatencyMs: Math.max(38, Math.round(p95 * 0.56)),
      rps: 8.6,
      errorRatePct: 0,
      cpuPct: 22,
      memoryMb: 168,
    },
    {
      id: 'notification-service',
      name: 'notification-service',
      runtime: 'Python · AMQP Worker',
      endpoint: '/ready (worker)',
      liveness: snapshot.workerRunning ? 'UP' : 'DOWN',
      readiness: snapshot.workerRunning
        ? snapshot.dlq.length > 0
          ? 'DEGRADED'
          : 'READY'
        : 'NOT_READY',
      mode,
      replicas: snapshot.workerRunning ? '2 / 2' : '0 / 2',
      p95LatencyMs: snapshot.workerRunning ? Math.max(145, p95) : 0,
      rps: snapshot.workerRunning ? 6.4 : 0,
      errorRatePct: errorRate,
      cpuPct: snapshot.workerRunning ? 19 : 0,
      memoryMb: snapshot.workerRunning ? 94 : 0,
    },
    {
      id: 'postgres',
      name: 'PostgreSQL (x2)',
      runtime: 'postgres:16-alpine',
      endpoint: '5432 / ap-south-1 (Mumbai)',
      liveness: 'UP',
      readiness: 'READY',
      mode,
      replicas: '2 / 2',
      p95LatencyMs: 9,
      rps: 22.8,
      errorRatePct: 0,
      cpuPct: 14,
      memoryMb: 284,
    },
    {
      id: 'rabbitmq',
      name: 'RabbitMQ Broker',
      runtime: 'rabbitmq:3.13-management',
      endpoint: '5672 / order.created + DLQ',
      liveness: 'UP',
      readiness: snapshot.dlq.length > 0 || backlog >= 4 ? 'DEGRADED' : 'READY',
      mode,
      replicas: '1 / 1',
      p95LatencyMs: 11,
      rps: 12.1,
      errorRatePct: 0,
      cpuPct: 12,
      memoryMb: 236,
    },
  ];
}

export function formatPrometheusMetrics(snapshot: PlatformSnapshot): string {
  const p95Seconds = (computeP95(snapshot.metrics.latencySamplesMs) / 1000).toFixed(3);
  const queueDepth = snapshot.mainQueue.length;
  const retryDepth = snapshot.retryQueue.length;
  const dlqDepth = snapshot.dlq.length;
  const workerUp = snapshot.workerRunning ? 1 : 0;

  return `# HELP kernalkart_http_requests_total Total HTTP requests handled across services.
# TYPE kernalkart_http_requests_total counter
kernalkart_http_requests_total{service="product-service",status="2xx"} ${Math.round(snapshot.metrics.requestsTotal * 0.6)}
kernalkart_http_requests_total{service="order-service",status="2xx"} ${Math.round(snapshot.metrics.requestsTotal * 0.4)}
kernalkart_http_requests_total{service="notification-service",status="5xx"} ${snapshot.metrics.errorsTotal}

# HELP kernalkart_orders_placed_total Total orders accepted by order-service.
# TYPE kernalkart_orders_placed_total counter
kernalkart_orders_placed_total ${snapshot.metrics.ordersPlacedTotal}

# HELP kernalkart_orders_confirmed_total Total orders confirmed by notification-service.
# TYPE kernalkart_orders_confirmed_total counter
kernalkart_orders_confirmed_total ${snapshot.metrics.ordersConfirmedTotal}

# HELP kernalkart_http_request_duration_seconds Request latency p95 summary.
# TYPE kernalkart_http_request_duration_seconds gauge
kernalkart_http_request_duration_seconds{quantile="0.95"} ${p95Seconds}

# HELP kernalkart_rabbitmq_queue_depth Current unacknowledged messages by queue.
# TYPE kernalkart_rabbitmq_queue_depth gauge
kernalkart_rabbitmq_queue_depth{queue="order.created"} ${queueDepth}
kernalkart_rabbitmq_queue_depth{queue="order.created.retry"} ${retryDepth}
kernalkart_rabbitmq_queue_depth{queue="order.created.dlq"} ${dlqDepth}

# HELP kernalkart_notification_worker_up Liveness status of notification-service consumer.
# TYPE kernalkart_notification_worker_up gauge
kernalkart_notification_worker_up ${workerUp}`;
}
