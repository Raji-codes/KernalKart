import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import express, { NextFunction, Request, Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const port = Number(process.env.PORT || 3000);

// ---- Catalog & Event-Driven Simulation State (server-side) ----
interface ServerProduct {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  tagline: string;
}

const SERVER_PRODUCTS: ServerProduct[] = [
  { id: 'prod-edge-gateway-x1', sku: 'KK-NET-01', name: 'Edge Gateway X1', category: 'Networking', price: 34999, stock: 18, tagline: 'Fanless dual-10GbE aluminum router' },
  { id: 'prod-nvme-array-4tb', sku: 'KK-STR-04', name: 'Vault NVMe Array 4TB', category: 'Storage', price: 28999, stock: 24, tagline: '4-bay USB4 external SSD enclosure' },
  { id: 'prod-mech-keyboard-65', sku: 'KK-PER-65', name: 'Tactile Key 65 Mechanical', category: 'Peripherals', price: 16499, stock: 32, tagline: 'Gasket-mount 65% aluminum keyboard' },
  { id: 'prod-usb4-dock-pro', sku: 'KK-PER-08', name: 'Caldera USB4 Dock Pro', category: 'Peripherals', price: 22999, stock: 15, tagline: 'Single-cable 96W workstation dock' },
  { id: 'prod-poe-switch-16', sku: 'KK-NET-16', name: 'RackSwitch 16 PoE+', category: 'Networking', price: 44999, stock: 9, tagline: '16-port managed 2.5GbE PoE+ switch' },
  { id: 'prod-anc-headset-studio', sku: 'KK-AUD-02', name: 'Pulse Studio Wireless', category: 'Audio', price: 24999, stock: 21, tagline: 'Reference wireless ANC headphones' },
  { id: 'prod-ups-battery-1500', sku: 'KK-PWR-15', name: 'GridGuard 1500VA UPS', category: 'Power', price: 31999, stock: 11, tagline: 'Pure sine-wave 230V backup unit' },
  { id: 'prod-mini-compute-node', sku: 'KK-CMP-07', name: 'ClusterNode Mini i7', category: 'Compute', price: 64999, stock: 7, tagline: 'Compact 14-core desktop workstation' },
];

type EventStatus = 'PENDING' | 'RETRYING' | 'CONFIRMED' | 'DLQ';

interface ServerLogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  service: 'product-service' | 'order-service' | 'notification-service' | 'rabbitmq';
  correlationId: string;
  orderId?: string;
  message: string;
}

interface QueueItem {
  messageId: string;
  orderId: string;
  correlationId: string;
  productName: string;
  attempts: number;
  poison: boolean;
  nextAttemptAt: number;
}

interface TrackedOrderEvent {
  id: string;
  correlationId: string;
  productName: string;
  totalAmount: number;
  city: string;
  paymentMethod: string;
  status: EventStatus;
  attempts: number;
  createdAt: string;
  lastError?: string;
}

const state = {
  workerRunning: true,
  requestsTotal: 0,
  errorsTotal: 0,
  ordersPlacedTotal: 0,
  ordersConfirmedTotal: 0,
  dlqMessagesTotal: 0,
  latencySamplesMs: [18, 24, 32, 41, 29],
  mainQueue: [] as QueueItem[],
  retryQueue: [] as QueueItem[],
  dlq: [] as QueueItem[],
  events: [] as TrackedOrderEvent[],
  logs: [] as ServerLogEntry[],
};

function pushLog(entry: Omit<ServerLogEntry, 'id' | 'timestamp'>): void {
  state.logs.unshift({
    id: `log-${crypto.randomBytes(4).toString('hex')}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (state.logs.length > 120) {
    state.logs = state.logs.slice(0, 120);
  }
}

function enqueueOrderEvent(opts: {
  id: string;
  productName: string;
  totalAmount: number;
  city: string;
  paymentMethod: string;
  poison?: boolean;
}): TrackedOrderEvent {
  const correlationId = `corr-${crypto.randomBytes(4).toString('hex')}`;
  const poison = Boolean(opts.poison);
  const event: TrackedOrderEvent = {
    id: opts.id,
    correlationId,
    productName: opts.productName,
    totalAmount: opts.totalAmount,
    city: opts.city,
    paymentMethod: opts.paymentMethod,
    status: 'PENDING',
    attempts: 0,
    createdAt: new Date().toISOString(),
  };

  state.events.unshift(event);
  if (state.events.length > 50) state.events = state.events.slice(0, 50);

  state.mainQueue.push({
    messageId: `msg-${crypto.randomBytes(4).toString('hex')}`,
    orderId: event.id,
    correlationId,
    productName: opts.productName,
    attempts: 0,
    poison,
    nextAttemptAt: Date.now() + 900,
  });

  state.requestsTotal += 2;
  state.ordersPlacedTotal += 1;
  state.latencySamplesMs.push(28 + Math.floor(Math.random() * 35));
  if (state.latencySamplesMs.length > 40) state.latencySamplesMs.shift();

  pushLog({
    level: 'info',
    service: 'product-service',
    correlationId,
    orderId: event.id,
    message: `Validated ${opts.productName} for dispatch (${opts.city})`,
  });
  pushLog({
    level: 'info',
    service: 'order-service',
    correlationId,
    orderId: event.id,
    message: `Order persisted as PENDING (${opts.paymentMethod} · INR ${opts.totalAmount})`,
  });
  pushLog({
    level: 'info',
    service: 'rabbitmq',
    correlationId,
    orderId: event.id,
    message: state.workerRunning
      ? 'Published order.created to durable queue'
      : 'Buffered order.created durably (worker paused)',
  });

  return event;
}

// Background consumer tick on server (1s interval)
const workerTimer = setInterval(() => {
  if (!state.workerRunning) return;
  const now = Date.now();

  const remainingRetry: QueueItem[] = [];
  for (const item of state.retryQueue) {
    if (item.nextAttemptAt <= now) {
      state.mainQueue.push(item);
    } else {
      remainingRetry.push(item);
    }
  }
  state.retryQueue = remainingRetry;

  const dueIdx = state.mainQueue.findIndex((m) => m.nextAttemptAt <= now);
  if (dueIdx === -1) return;

  const [msg] = state.mainQueue.splice(dueIdx, 1);
  const attempt = msg.attempts + 1;
  const order = state.events.find((e) => e.id === msg.orderId);

  if (msg.poison && attempt <= 3) {
    if (attempt < 3) {
      const backoffMs = attempt * 1400;
      state.retryQueue.push({ ...msg, attempts: attempt, nextAttemptAt: now + backoffMs });
      if (order) {
        order.status = 'RETRYING';
        order.attempts = attempt;
        order.lastError = `SMTP timeout on attempt ${attempt}/3`;
      }
      state.errorsTotal += 1;
      pushLog({
        level: 'warn',
        service: 'notification-service',
        correlationId: msg.correlationId,
        orderId: msg.orderId,
        message: `Delivery failed on attempt ${attempt}/3; routed to order.created.retry`,
      });
    } else {
      state.dlq.push({ ...msg, attempts: attempt });
      if (order) {
        order.status = 'DLQ';
        order.attempts = attempt;
        order.lastError = 'Exhausted 3 retries — parked in order.created.dlq';
      }
      state.errorsTotal += 1;
      state.dlqMessagesTotal += 1;
      pushLog({
        level: 'error',
        service: 'rabbitmq',
        correlationId: msg.correlationId,
        orderId: msg.orderId,
        message: 'Exceeded max retries (3); moved to order.created.dlq',
      });
    }
  } else {
    if (order) {
      order.status = 'CONFIRMED';
      order.attempts = attempt;
      order.lastError = undefined;
    }
    state.ordersConfirmedTotal += 1;
    state.latencySamplesMs.push(140 + Math.floor(Math.random() * 95));
    if (state.latencySamplesMs.length > 40) state.latencySamplesMs.shift();
    pushLog({
      level: 'info',
      service: 'notification-service',
      correlationId: msg.correlationId,
      orderId: msg.orderId,
      message: 'Confirmation email logged and message ACKed',
    });
  }
}, 1000);
workerTimer.unref();

// ---- Server-Side Protected Admin Auth (scrypt + Bearer session in memory) ----
const SESSION_TTL_MS = 2 * 60 * 60 * 1000;
let claimedPasscodeHash: string | null = null;
const activeSessions = new Map<string, number>();

function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasscodeHash(passcode: string, stored: string): boolean {
  const [salt, keyHex] = stored.split(':');
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const expected = Buffer.from(keyHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyEnvPasscode(candidate: string, envPasscode: string): boolean {
  const a = Buffer.from(candidate, 'utf8');
  const b = Buffer.from(envPasscode, 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  return token || null;
}

function isValidSession(token: string | null): boolean {
  if (!token) return false;
  const expiresAt = activeSessions.get(token);
  if (!expiresAt) return false;
  if (Date.now() > expiresAt) {
    activeSessions.delete(token);
    return false;
  }
  return true;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const token = getBearerToken(req);
  if (!isValidSession(token)) {
    res.status(401).json({ error: 'Admin authentication required' });
    return;
  }
  next();
}

function computeP95(samples: number[]): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95))];
}

function buildPrometheusText(): string {
  const p95Sec = (computeP95(state.latencySamplesMs) / 1000).toFixed(3);
  return `# HELP kernalkart_http_requests_total Total HTTP requests handled across services.
# TYPE kernalkart_http_requests_total counter
kernalkart_http_requests_total{service="product-service",status="2xx"} ${Math.round(state.requestsTotal * 0.6)}
kernalkart_http_requests_total{service="order-service",status="2xx"} ${Math.round(state.requestsTotal * 0.4)}
kernalkart_http_requests_total{service="notification-service",status="5xx"} ${state.errorsTotal}

# HELP kernalkart_orders_placed_total Total orders accepted by order-service.
# TYPE kernalkart_orders_placed_total counter
kernalkart_orders_placed_total ${state.ordersPlacedTotal}

# HELP kernalkart_orders_confirmed_total Total orders confirmed by notification-service.
# TYPE kernalkart_orders_confirmed_total counter
kernalkart_orders_confirmed_total ${state.ordersConfirmedTotal}

# HELP kernalkart_http_request_duration_seconds Request latency p95 summary.
# TYPE kernalkart_http_request_duration_seconds gauge
kernalkart_http_request_duration_seconds{quantile="0.95"} ${p95Sec}

# HELP kernalkart_rabbitmq_queue_depth Unacknowledged messages by queue.
# TYPE kernalkart_rabbitmq_queue_depth gauge
kernalkart_rabbitmq_queue_depth{queue="order.created"} ${state.mainQueue.length}
kernalkart_rabbitmq_queue_depth{queue="order.created.retry"} ${state.retryQueue.length}
kernalkart_rabbitmq_queue_depth{queue="order.created.dlq"} ${state.dlq.length}

# HELP kernalkart_notification_worker_up Consumer worker liveness status.
# TYPE kernalkart_notification_worker_up gauge
kernalkart_notification_worker_up ${state.workerRunning ? 1 : 0}`;
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  // Basic request counter
  app.use((req, _res, next) => {
    if (req.path.startsWith('/api/')) {
      state.requestsTotal += 1;
    }
    next();
  });

  // Public health & readiness endpoints
  app.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'kernelkart-web' });
  });

  app.get('/ready', (_req, res) => {
    res.json({ status: 'ready', worker: state.workerRunning ? 'up' : 'paused' });
  });

  // Public storefront APIs
  app.get('/api/products', (_req, res) => {
    res.json(SERVER_PRODUCTS);
  });

  app.get('/api/products/:id', (req, res) => {
    const found = SERVER_PRODUCTS.find((p) => p.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Product not found' });
      return;
    }
    res.json(found);
  });

  app.post('/api/orders', (req, res) => {
    const { orderId, items, city, paymentMethod, totalAmount } = req.body ?? {};
    const firstProductName =
      Array.isArray(items) && items.length > 0 && typeof items[0]?.name === 'string'
        ? items[0].name
        : 'Tech Gadget';
    const safeAmount = Number.isFinite(Number(totalAmount)) ? Number(totalAmount) : 0;
    const safeCity = typeof city === 'string' ? city.slice(0, 48) : 'Bengaluru';
    const safePayment = typeof paymentMethod === 'string' ? paymentMethod.slice(0, 20) : 'COD';
    const safeId =
      typeof orderId === 'string' && /^KK-\d{3,8}$/.test(orderId)
        ? orderId
        : `KK-${1043 + state.ordersPlacedTotal}`;

    const tracked = enqueueOrderEvent({
      id: safeId,
      productName: firstProductName.slice(0, 100),
      totalAmount: safeAmount,
      city: safeCity,
      paymentMethod: safePayment,
      poison: false,
    });
    res.status(201).json(tracked);
  });

  // ---- Admin Auth Routes ----
  app.get('/api/admin/status', (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    const configured = Boolean(envPasscode) || Boolean(claimedPasscodeHash);
    const authenticated = isValidSession(getBearerToken(req));
    res.json({
      configured,
      needsClaim: !configured,
      source: envPasscode ? 'env' : claimedPasscodeHash ? 'claimed' : 'none',
      authenticated,
    });
  });

  app.post('/api/admin/claim', (req, res) => {
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPasscode || claimedPasscodeHash) {
      res.status(409).json({ error: 'Admin passcode is already configured' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 8 || passcode.length > 128) {
      res.status(400).json({ error: 'Choose a passcode between 8 and 128 characters' });
      return;
    }
    claimedPasscodeHash = hashPasscode(passcode);
    const token = crypto.randomBytes(32).toString('hex');
    activeSessions.set(token, Date.now() + SESSION_TTL_MS);
    res.status(201).json({ token, expiresInMs: SESSION_TTL_MS });
  });

  app.post('/api/admin/login', (req, res) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode) {
      res.status(400).json({ error: 'Passcode is required' });
      return;
    }
    const envPasscode = (process.env.ADMIN_PASSCODE || '').trim();
    let valid = false;
    if (envPasscode) {
      valid = verifyEnvPasscode(passcode, envPasscode);
    } else if (claimedPasscodeHash) {
      valid = verifyPasscodeHash(passcode, claimedPasscodeHash);
    } else {
      res.status(409).json({ error: 'No admin passcode configured yet' });
      return;
    }
    if (!valid) {
      res.status(401).json({ error: 'Invalid passcode' });
      return;
    }
    const token = crypto.randomBytes(32).toString('hex');
    activeSessions.set(token, Date.now() + SESSION_TTL_MS);
    res.json({ token, expiresInMs: SESSION_TTL_MS });
  });

  app.post('/api/admin/logout', (req, res) => {
    const token = getBearerToken(req);
    if (token) activeSessions.delete(token);
    res.json({ ok: true });
  });

  // ---- Protected Admin / Developer Telemetry & Controls ----
  app.get('/api/admin/telemetry', requireAdmin, (_req, res) => {
    const p95 = computeP95(state.latencySamplesMs);
    const errorRate =
      state.requestsTotal > 0
        ? Number(((state.errorsTotal / state.requestsTotal) * 100).toFixed(2))
        : 0;
    res.json({
      workerRunning: state.workerRunning,
      mainQueueDepth: state.mainQueue.length,
      retryQueueDepth: state.retryQueue.length,
      dlqDepth: state.dlq.length,
      ordersPlacedTotal: state.ordersPlacedTotal,
      ordersConfirmedTotal: state.ordersConfirmedTotal,
      requestsTotal: state.requestsTotal,
      errorsTotal: state.errorsTotal,
      errorRatePct: errorRate,
      p95LatencyMs: p95,
      events: state.events.slice(0, 30),
      logs: state.logs.slice(0, 80),
      prometheusMetrics: buildPrometheusText(),
      services: [
        { name: 'product-service', runtime: 'Node.js · Express · TS', liveness: 'UP', readiness: 'READY', replicas: '2 / 2', p95Ms: Math.max(14, Math.round(p95 * 0.28)), rps: 14.2 },
        { name: 'order-service', runtime: 'Python · FastAPI', liveness: 'UP', readiness: 'READY', replicas: '2 / 2', p95Ms: Math.max(32, Math.round(p95 * 0.54)), rps: 8.6 },
        {
          name: 'notification-service',
          runtime: 'Python · AMQP Worker',
          liveness: state.workerRunning ? 'UP' : 'DOWN',
          readiness: state.workerRunning ? (state.dlq.length > 0 ? 'DEGRADED' : 'READY') : 'NOT_READY',
          replicas: state.workerRunning ? '2 / 2' : '0 / 2',
          p95Ms: state.workerRunning ? p95 : 0,
          rps: state.workerRunning ? 6.4 : 0,
        },
        { name: 'PostgreSQL (x2)', runtime: 'postgres:16-alpine', liveness: 'UP', readiness: 'READY', replicas: '2 / 2', p95Ms: 9, rps: 22.8 },
        {
          name: 'RabbitMQ Broker',
          runtime: 'rabbitmq:3.13-management',
          liveness: 'UP',
          readiness: state.dlq.length > 0 || state.mainQueue.length >= 4 ? 'DEGRADED' : 'READY',
          replicas: '1 / 1',
          p95Ms: 11,
          rps: 12.1,
        },
      ],
    });
  });

  app.post('/api/admin/worker', requireAdmin, (req, res) => {
    const running = typeof req.body?.running === 'boolean' ? req.body.running : !state.workerRunning;
    state.workerRunning = running;
    pushLog({
      level: running ? 'info' : 'warn',
      service: 'notification-service',
      correlationId: 'corr-worker-toggle',
      message: running
        ? 'notification-service restarted — resuming order.created queue consumption'
        : 'notification-service stopped — incoming orders remain durably queued',
    });
    res.json({ workerRunning: state.workerRunning });
  });

  app.post('/api/admin/simulate', requireAdmin, (req, res) => {
    const poison = Boolean(req.body?.poison);
    const product = SERVER_PRODUCTS[Math.floor(Math.random() * SERVER_PRODUCTS.length)];
    const event = enqueueOrderEvent({
      id: `KK-${1043 + state.ordersPlacedTotal}`,
      productName: product.name,
      totalAmount: product.price,
      city: 'Bengaluru',
      paymentMethod: 'COD',
      poison,
    });
    res.status(201).json(event);
  });

  app.post('/api/admin/dlq/redrive', requireAdmin, (_req, res) => {
    const count = state.dlq.length;
    if (count > 0) {
      const now = Date.now();
      state.dlq.forEach((item, idx) => {
        state.mainQueue.push({
          ...item,
          attempts: 0,
          poison: false,
          nextAttemptAt: now + 800 * (idx + 1),
        });
        const order = state.events.find((e) => e.id === item.orderId);
        if (order) {
          order.status = 'PENDING';
          order.attempts = 0;
          order.lastError = undefined;
        }
      });
      state.dlq = [];
      pushLog({
        level: 'info',
        service: 'rabbitmq',
        correlationId: 'corr-dlq-redrive',
        message: `Redrove ${count} message(s) from order.created.dlq to order.created`,
      });
    }
    res.json({ redriven: count });
  });

  // Frontend Vite middleware (dev) or static dist (prod)
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build missing');
      }
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(JSON.stringify({ service: 'kernelkart-web', level: 'info', message: `Server listening on :${port}` }));
  });
}

createApp();
