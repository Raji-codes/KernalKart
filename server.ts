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
  summary: string;
  specs: string[];
  warranty: string;
  imageUrl?: string;
  schematicType?: 'ups' | 'compute';
}

const SERVER_PRODUCTS: ServerProduct[] = [
  {
    id: 'prod-edge-gateway-x1',
    sku: 'KK-NET-01',
    name: 'Edge Gateway X1',
    category: 'Networking',
    price: 34999,
    stock: 18,
    tagline: 'Fanless dual-10GbE aluminum router',
    summary:
      'Engineered in a silent CNC-machined aluminum enclosure with dual 10GbE SFP+ uplinks and built-in VPN acceleration for home offices, studios, and high-speed fiber connections.',
    specs: [
      '2x 10GbE SFP+ & 4x 2.5GbE RJ45 ports',
      'ARM Neoverse 8-core networking processor',
      'Silent fanless thermal housing',
      'Dual redundant power input (BIS certified)',
    ],
    warranty: '2-Year Official Warranty',
    imageUrl: '/src/assets/images/product_edge_gateway_1798019652451.jpg',
  },
  {
    id: 'prod-nvme-array-4tb',
    sku: 'KK-STR-04',
    name: 'Vault NVMe Array 4TB',
    category: 'Storage',
    price: 28999,
    stock: 24,
    tagline: '4-bay USB4 external SSD enclosure',
    summary:
      'Four-bay PCIe 4.0 NVMe storage enclosure built with passive machined cooling fins for quiet, sustained read/write speeds during 4K/8K editing and daily backups.',
    specs: [
      '4x M.2 2280 NVMe bays',
      'USB4 40Gbps host connectivity',
      'Hardware RAID 0 / 1 / 5 / 10 support',
      'Brushed aluminum heatsink chassis',
    ],
    warranty: '2-Year Official Warranty',
    imageUrl: '/src/assets/images/product_nvme_array_1798019653817.jpg',
  },
  {
    id: 'prod-mech-keyboard-65',
    sku: 'KK-PER-65',
    name: 'Tactile Key 65 Mechanical',
    category: 'Peripherals',
    price: 16499,
    stock: 32,
    tagline: 'Gasket-mount 65% aluminum keyboard',
    summary:
      'Machined from bead-blasted slate aluminum with smooth factory-lubed tactile switches, sound-dampening gasket mount, and full key remapping support.',
    specs: [
      'CNC 6063 anodized aluminum case',
      'Hot-swappable 5-pin tactile switches',
      'PBT dye-sub keycaps in slate & charcoal',
      'Detachable braided coiled USB-C cable',
    ],
    warranty: '1-Year Official Warranty',
    imageUrl: '/src/assets/images/product_mech_keyboard_1798019654100.jpg',
  },
  {
    id: 'prod-usb4-dock-pro',
    sku: 'KK-PER-08',
    name: 'Caldera USB4 Dock Pro',
    category: 'Peripherals',
    price: 22999,
    stock: 15,
    tagline: 'Single-cable 96W workstation dock',
    summary:
      'Streamline your laptop desk setup with one chamfered silver aluminum hub delivering 96W charging, dual 4K60 external displays, and high-speed SD UHS-II card slots.',
    specs: [
      '96W USB Power Delivery pass-through',
      '2x Thunderbolt / USB4 downstream ports',
      'Dual 4K 60Hz display output',
      'SD UHS-II & MicroSD card readers',
    ],
    warranty: '1-Year Official Warranty',
    imageUrl: '/src/assets/images/product_usb4_dock_1798019653792.jpg',
  },
  {
    id: 'prod-poe-switch-16',
    sku: 'KK-NET-16',
    name: 'RackSwitch 16 PoE+',
    category: 'Networking',
    price: 44999,
    stock: 9,
    tagline: '16-port managed 2.5GbE PoE+ switch',
    summary:
      'Compact 1U satin steel managed switch engineered for creators, small studios, and smart homes running Wi-Fi access points, IP cameras, and NAS workstations.',
    specs: [
      '16x 2.5GbE PoE+ ports (802.3at)',
      '4x 10G SFP+ fiber uplinks',
      '240W total PoE power budget',
      'Rack ears & desk feet included',
    ],
    warranty: '2-Year Official Warranty',
    imageUrl: '/src/assets/images/product_poe_switch_1798019655432.jpg',
  },
  {
    id: 'prod-anc-headset-studio',
    sku: 'KK-AUD-02',
    name: 'Pulse Studio Wireless',
    category: 'Audio',
    price: 24999,
    stock: 21,
    tagline: 'Reference wireless ANC headphones',
    summary:
      'Balanced studio acoustics meet all-day comfort. Brushed titanium hinges, plush memory-foam earcups, adaptive noise cancellation, and 38 hours of battery life.',
    specs: [
      '45mm dynamic neodymium drivers',
      'Up to 38 hours playback + USB-C audio',
      'Adaptive hybrid noise cancellation',
      'Dual-beamforming voice isolation mics',
    ],
    warranty: '1-Year Official Warranty',
    imageUrl: '/src/assets/images/product_anc_headset_1798019655735.jpg',
  },
  {
    id: 'prod-ups-battery-1500',
    sku: 'KK-PWR-15',
    name: 'GridGuard 1500VA UPS',
    category: 'Power',
    price: 31999,
    stock: 11,
    tagline: 'Pure sine-wave 230V backup unit',
    summary:
      'Keep your workstation, Wi-Fi router, and storage drives safe through power cuts and voltage fluctuations with pure sine-wave backup designed for 230V Indian sockets.',
    specs: [
      '1500VA / 1000W pure sine-wave output',
      '8x Indian surge & battery outlets',
      'Automatic voltage regulation (230V)',
      'Front LCD load & runtime display',
    ],
    warranty: '2-Year Warranty (1-Year Battery)',
    schematicType: 'ups',
  },
  {
    id: 'prod-mini-compute-node',
    sku: 'KK-CMP-07',
    name: 'ClusterNode Mini i7',
    category: 'Compute',
    price: 64999,
    stock: 7,
    tagline: 'Compact 14-core desktop workstation',
    summary:
      'Desktop-class performance in a sleek compact footprint featuring 64GB DDR5 memory, dual PCIe 4.0 SSD slots, and dual 2.5GbE ports for software, media, and studio tasks.',
    specs: [
      '14-core mobile workstation processor',
      '64GB DDR5 memory (expandable)',
      'Dual M.2 NVMe Gen4 storage slots',
      'Dual 2.5GbE Ethernet & USB4 ports',
    ],
    warranty: '2-Year Official Warranty',
    schematicType: 'compute',
  },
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

interface StoredOrderItem {
  productId: string;
  sku: string;
  name: string;
  unitPrice: number;
  quantity: number;
  imageUrl?: string;
  schematicType?: 'ups' | 'compute';
}

interface StoredCustomerOrder {
  id: string;
  correlationId: string;
  createdAt: string;
  updatedAt: string;
  status: EventStatus;
  customerName: string;
  customerEmail: string;
  phone: string;
  address: string;
  city: string;
  pinCode: string;
  gstin?: string;
  paymentMethod: 'COD';
  items: StoredOrderItem[];
  subtotal: number;
  shippingFee: number;
  totalAmount: number;
  dispatchHub: string;
  estimatedDelivery: string;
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
  orders: [] as StoredCustomerOrder[],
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
  correlationId?: string;
  productName: string;
  totalAmount: number;
  city: string;
  paymentMethod: string;
  poison?: boolean;
}): TrackedOrderEvent {
  const correlationId = opts.correlationId || `corr-${crypto.randomBytes(4).toString('hex')}`;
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
  const customerOrder = state.orders.find((o) => o.id === msg.orderId);

  if (msg.poison && attempt <= 3) {
    if (attempt < 3) {
      const backoffMs = attempt * 1400;
      state.retryQueue.push({ ...msg, attempts: attempt, nextAttemptAt: now + backoffMs });
      if (order) {
        order.status = 'RETRYING';
        order.attempts = attempt;
        order.lastError = `SMTP timeout on attempt ${attempt}/3`;
      }
      if (customerOrder) {
        customerOrder.status = 'RETRYING';
        customerOrder.updatedAt = new Date().toISOString();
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
      if (customerOrder) {
        customerOrder.status = 'DLQ';
        customerOrder.updatedAt = new Date().toISOString();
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
    if (customerOrder) {
      customerOrder.status = 'CONFIRMED';
      customerOrder.updatedAt = new Date().toISOString();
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

  app.get('/api/orders', (_req, res) => {
    res.json(state.orders.slice(0, 100));
  });

  app.get('/api/orders/:id', (req, res) => {
    const found = state.orders.find((o) => o.id === req.params.id);
    if (!found) {
      res.status(404).json({ error: 'Order not found' });
      return;
    }
    res.json(found);
  });

  app.post('/api/orders', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawItems = Array.isArray(body.items) ? body.items : null;
    const singleProductId = typeof body.product_id === 'string' ? body.product_id : null;

    const requested: Array<{ productId: string; quantity: number }> = [];
    if (rawItems && rawItems.length > 0) {
      for (const entry of rawItems.slice(0, 25)) {
        const obj = (entry ?? {}) as Record<string, unknown>;
        const productId =
          typeof obj.product_id === 'string'
            ? obj.product_id
            : typeof obj.productId === 'string'
              ? obj.productId
              : '';
        const qty = Math.floor(Number(obj.quantity ?? 1));
        if (!productId || !Number.isFinite(qty) || qty < 1 || qty > 50) {
          res.status(400).json({ error: 'Invalid order item payload' });
          return;
        }
        requested.push({ productId, quantity: qty });
      }
    } else if (singleProductId) {
      const qty = Math.floor(Number(body.quantity ?? 1));
      if (!Number.isFinite(qty) || qty < 1 || qty > 50) {
        res.status(400).json({ error: 'Invalid order quantity' });
        return;
      }
      requested.push({ productId: singleProductId, quantity: qty });
    } else {
      res.status(400).json({ error: 'Please include at least one item in your order' });
      return;
    }

    const resolvedItems: StoredOrderItem[] = [];
    let subtotal = 0;
    for (const item of requested) {
      const catalogItem = SERVER_PRODUCTS.find((p) => p.id === item.productId);
      if (!catalogItem) {
        res.status(404).json({ error: `Product not found: ${item.productId}` });
        return;
      }
      if (catalogItem.stock < item.quantity) {
        res.status(409).json({ error: `Insufficient stock for ${catalogItem.name}` });
        return;
      }
      subtotal += catalogItem.price * item.quantity;
      resolvedItems.push({
        productId: catalogItem.id,
        sku: catalogItem.sku,
        name: catalogItem.name,
        unitPrice: catalogItem.price,
        quantity: item.quantity,
        imageUrl: catalogItem.imageUrl,
        schematicType: catalogItem.schematicType,
      });
    }

    const rawCorr = typeof req.headers['x-correlation-id'] === 'string' ? req.headers['x-correlation-id'] : '';
    const correlationId = rawCorr && /^[a-zA-Z0-9-]{4,64}$/.test(rawCorr)
      ? rawCorr
      : `corr-${crypto.randomBytes(4).toString('hex')}`;
    res.setHeader('X-Correlation-ID', correlationId);

    const city = typeof body.city === 'string' && body.city.trim() ? body.city.trim().slice(0, 64) : 'Bengaluru';
    const pinCode =
      typeof body.pin_code === 'string'
        ? body.pin_code.trim().slice(0, 10)
        : typeof body.pinCode === 'string'
          ? body.pinCode.trim().slice(0, 10)
          : '';
    const customerName =
      typeof body.customer_name === 'string'
        ? body.customer_name.trim().slice(0, 120)
        : typeof body.customerName === 'string'
          ? body.customerName.trim().slice(0, 120)
          : '';
    const customerEmail =
      typeof body.customer_email === 'string'
        ? body.customer_email.trim().slice(0, 160)
        : typeof body.customerEmail === 'string'
          ? body.customerEmail.trim().slice(0, 160)
          : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim().slice(0, 24) : '';
    const address = typeof body.address === 'string' ? body.address.trim().slice(0, 300) : '';
    const gstinRaw = typeof body.gstin === 'string' ? body.gstin.trim().toUpperCase().slice(0, 15) : '';
    const westCities = new Set(['Mumbai', 'Pune', 'Ahmedabad']);
    const dispatchHub = westCities.has(city) ? 'Mumbai Fulfillment Centre' : 'Bengaluru Warehouse';
    const nowIso = new Date().toISOString();
    const orderId = `KK-${1043 + state.ordersPlacedTotal}`;
    const poison = Boolean(body.simulate_failure);

    const order: StoredCustomerOrder = {
      id: orderId,
      correlationId,
      createdAt: nowIso,
      updatedAt: nowIso,
      status: 'PENDING',
      customerName,
      customerEmail,
      phone,
      address,
      city,
      pinCode,
      gstin: gstinRaw || undefined,
      paymentMethod: 'COD',
      items: resolvedItems,
      subtotal,
      shippingFee: 0,
      totalAmount: subtotal,
      dispatchHub,
      estimatedDelivery: 'Confirmed after order review',
    };

    state.orders.unshift(order);
    if (state.orders.length > 100) state.orders = state.orders.slice(0, 100);

    enqueueOrderEvent({
      id: order.id,
      correlationId,
      productName: resolvedItems[0].name,
      totalAmount: order.totalAmount,
      city: order.city,
      paymentMethod: 'COD',
      poison,
    });

    res.status(201).json(order);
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
        const customerOrder = state.orders.find((o) => o.id === item.orderId);
        if (customerOrder) {
          customerOrder.status = 'PENDING';
          customerOrder.updatedAt = new Date().toISOString();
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
