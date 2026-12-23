import crypto from 'crypto';
import cors from 'cors';
import express, { NextFunction, Request, Response } from 'express';
import { Pool } from 'pg';
import client from 'prom-client';
import { z } from 'zod';

interface Product {
  id: string;
  sku: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  summary: string;
  specs: string[];
}

const SEED_PRODUCTS: Product[] = [
  {
    id: 'prod-edge-gateway-x1',
    sku: 'KK-NET-01',
    name: 'Edge Gateway X1',
    category: 'Networking',
    price: 34999,
    stock: 18,
    summary: 'Fanless CNC aluminum edge router with dual 10GbE SFP+ uplinks and WireGuard hardware acceleration.',
    specs: ['2x 10GbE SFP+ / 4x 2.5GbE', 'ARM Neoverse 8-Core SoC', 'Dual-power input (BIS certified)'],
  },
  {
    id: 'prod-nvme-array-4tb',
    sku: 'KK-STR-04',
    name: 'Vault NVMe Array 4TB',
    category: 'Storage',
    price: 28999,
    stock: 24,
    summary: 'Four-bay external PCIe 4.0 NVMe enclosure engineered with passive fin cooling for sustained sequential reads.',
    specs: ['4x M.2 2280 NVMe Bays', 'USB4 40Gbps Host Link', 'Hardware RAID 0/1/5/10'],
  },
  {
    id: 'prod-mech-keyboard-65',
    sku: 'KK-PER-65',
    name: 'Tactile Key 65 Mechanical',
    category: 'Peripherals',
    price: 16499,
    stock: 32,
    summary: 'Gasket-mounted 65% mechanical keyboard machined from bead-blasted slate aluminum with QMK/VIA firmware.',
    specs: ['CNC 6063 Aluminum Chassis', 'Hot-swap Tactile Switches', 'Detachable Coiled USB-C'],
  },
  {
    id: 'prod-usb4-dock-pro',
    sku: 'KK-PER-08',
    name: 'Caldera USB4 Dock Pro',
    category: 'Peripherals',
    price: 22999,
    stock: 15,
    summary: 'Single-cable workstation dock delivering 96W charging, dual 4K60 display output, and UHS-II card readers.',
    specs: ['96W Power Delivery Pass-Through', '2x Thunderbolt / USB4 Ports', 'SD UHS-II + MicroSD Slots'],
  },
  {
    id: 'prod-poe-switch-16',
    sku: 'KK-NET-16',
    name: 'RackSwitch 16 PoE+',
    category: 'Networking',
    price: 44999,
    stock: 9,
    summary: 'Managed 1U rackmount L2/L3 PoE+ switch with 240W total power budget and four 10G SFP+ fiber uplinks.',
    specs: ['16x 2.5GbE PoE+ (802.3at)', '4x 10G SFP+ Fiber Uplinks', '240W Active Thermal Budget'],
  },
  {
    id: 'prod-anc-headset-studio',
    sku: 'KK-AUD-02',
    name: 'Pulse Studio Wireless',
    category: 'Audio',
    price: 24999,
    stock: 21,
    summary: 'Reference-tuned closed-back wireless headphones with titanium hinges and dual-beamforming boomless mics.',
    specs: ['45mm Dynamic Neodymium Drivers', '38h Battery with USB-C Audio', 'Adaptive Hybrid Noise Control'],
  },
  {
    id: 'prod-ups-battery-1500',
    sku: 'KK-PWR-15',
    name: 'GridGuard 1500VA UPS',
    category: 'Power',
    price: 31999,
    stock: 11,
    summary: 'Pure sine-wave uninterruptible power supply tuned for 230V Indian grids with SNMP monitoring.',
    specs: ['1500VA / 1000W (230V Indian Plugs)', '8x Surge + Battery Outlets', 'NUT & Prometheus Exporter'],
  },
  {
    id: 'prod-mini-compute-node',
    sku: 'KK-CMP-07',
    name: 'ClusterNode Mini i7',
    category: 'Compute',
    price: 64999,
    stock: 7,
    summary: 'Compact homelab Kubernetes node prepped for k3s and Proxmox with dual 2.5GbE NICs and ECC memory support.',
    specs: ['14-Core Mobile Workstation CPU', '64GB DDR5 / Dual M.2 Gen4', 'Dual 2.5GbE + IPMI Console'],
  },
];

const CreateProductSchema = z.object({
  id: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/).optional(),
  sku: z.string().min(2).max(32),
  name: z.string().min(2).max(120),
  category: z.enum(['Networking', 'Storage', 'Peripherals', 'Audio', 'Power', 'Compute']),
  price: z.number().positive().max(100000),
  stock: z.number().int().min(0).max(100000),
  summary: z.string().min(4).max(500),
  specs: z.array(z.string().min(1).max(120)).max(8).default([]),
});

function logJson(
  level: 'info' | 'warn' | 'error',
  message: string,
  fields: Record<string, unknown> = {}
): void {
  const payload = {
    timestamp: new Date().toISOString(),
    level,
    service: 'product-service',
    message,
    ...fields,
  };
  process.stdout.write(`${JSON.stringify(payload)}\n`);
}

// Prometheus metrics setup
const register = new client.Registry();
client.collectDefaultMetrics({ register });

const httpRequestsTotal = new client.Counter({
  name: 'kernalkart_http_requests_total',
  help: 'Total HTTP requests handled by product-service',
  labelNames: ['service', 'method', 'route', 'status'],
  registers: [register],
});

const httpRequestDuration = new client.Histogram({
  name: 'kernalkart_http_request_duration_seconds',
  help: 'HTTP request latency histogram for product-service',
  labelNames: ['service', 'method', 'route'],
  buckets: [0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0],
  registers: [register],
});

const port = Number(process.env.PORT || 3001);
const databaseUrl = process.env.DATABASE_URL || '';
const allowedOrigins = (process.env.CORS_ORIGINS || 'http://localhost:8080,http://localhost:3000')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

let pool: Pool | null = null;
let usingFallback = true;
const memoryProducts = new Map<string, Product>(SEED_PRODUCTS.map((p) => [p.id, p]));

async function initDatabase(): Promise<void> {
  if (!databaseUrl) {
    logJson('warn', 'DATABASE_URL not configured; starting with in-memory product catalog fallback');
    usingFallback = true;
    return;
  }

  try {
    pool = new Pool({ connectionString: databaseUrl, max: 10, connectionTimeoutMillis: 3000 });
    await pool.query(`
      CREATE TABLE IF NOT EXISTS products (
        id TEXT PRIMARY KEY,
        sku TEXT NOT NULL UNIQUE,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        price NUMERIC(10, 2) NOT NULL,
        stock INTEGER NOT NULL DEFAULT 0,
        summary TEXT NOT NULL,
        specs JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
    `);

    for (const item of SEED_PRODUCTS) {
      await pool.query(
        `INSERT INTO products (id, sku, name, category, price, stock, summary, specs)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)
         ON CONFLICT (id) DO NOTHING`,
        [item.id, item.sku, item.name, item.category, item.price, item.stock, item.summary, JSON.stringify(item.specs)]
      );
    }

    usingFallback = false;
    logJson('info', 'Connected to PostgreSQL and verified seeded product catalog');
  } catch (err) {
    usingFallback = true;
    logJson('warn', 'PostgreSQL unavailable; falling back to in-memory catalog', {
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

const app = express();
app.use(express.json({ limit: '100kb' }));
app.use(
  cors({
    origin: allowedOrigins,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'X-Correlation-ID', 'traceparent'],
  })
);

// Correlation ID + OpenTelemetry traceparent propagation hook + structured access logging
app.use((req: Request, res: Response, next: NextFunction) => {
  const correlationId = String(req.headers['x-correlation-id'] || `corr-${crypto.randomBytes(4).toString('hex')}`);
  const traceparent = typeof req.headers['traceparent'] === 'string' ? req.headers['traceparent'] : undefined;
  res.setHeader('X-Correlation-ID', correlationId);
  if (traceparent) res.setHeader('traceparent', traceparent);
  res.locals.correlationId = correlationId;

  const start = process.hrtime.bigint();
  res.on('finish', () => {
    const durationSec = Number(process.hrtime.bigint() - start) / 1e9;
    const route = req.route?.path || req.path;
    httpRequestsTotal.inc({
      service: 'product-service',
      method: req.method,
      route,
      status: String(res.statusCode),
    });
    httpRequestDuration.observe(
      { service: 'product-service', method: req.method, route },
      durationSec
    );
    if (req.path !== '/health' && req.path !== '/metrics') {
      logJson(res.statusCode >= 500 ? 'error' : 'info', 'HTTP request completed', {
        correlation_id: correlationId,
        traceparent,
        method: req.method,
        path: req.path,
        status: res.statusCode,
        latency_ms: Math.round(durationSec * 1000),
      });
    }
  });
  next();
});

app.get('/health', (_req: Request, res: Response) => {
  res.status(200).json({ status: 'ok', service: 'product-service' });
});

app.get('/ready', async (_req: Request, res: Response) => {
  if (!usingFallback && pool) {
    try {
      await pool.query('SELECT 1');
      return res.status(200).json({ status: 'ready', storage: 'postgres' });
    } catch {
      return res.status(503).json({ status: 'not_ready', storage: 'postgres' });
    }
  }
  return res.status(200).json({ status: 'ready', storage: 'in_memory_fallback' });
});

app.get('/metrics', async (_req: Request, res: Response) => {
  res.setHeader('Content-Type', register.contentType);
  res.send(await register.metrics());
});

app.get('/api/products', async (_req: Request, res: Response) => {
  if (!usingFallback && pool) {
    try {
      const result = await pool.query(
        'SELECT id, sku, name, category, price::float8 AS price, stock, summary, specs FROM products ORDER BY name ASC'
      );
      return res.json(result.rows);
    } catch (err) {
      logJson('error', 'Failed to query products from Postgres; serving fallback', {
        correlation_id: res.locals.correlationId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }
  return res.json(Array.from(memoryProducts.values()));
});

app.get('/api/products/:id', async (req: Request, res: Response) => {
  const productId = String(req.params.id);
  if (!usingFallback && pool) {
    try {
      const result = await pool.query(
        'SELECT id, sku, name, category, price::float8 AS price, stock, summary, specs FROM products WHERE id = $1',
        [productId]
      );
      if (result.rows.length === 0) {
        return res.status(404).json({ error: 'Product not found' });
      }
      return res.json(result.rows[0]);
    } catch (err) {
      logJson('error', 'Database lookup failed', {
        correlation_id: res.locals.correlationId,
        product_id: productId,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  const product = memoryProducts.get(productId);
  if (!product) {
    return res.status(404).json({ error: 'Product not found' });
  }
  return res.json(product);
});

app.post('/api/products', async (req: Request, res: Response) => {
  const parsed = CreateProductSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: 'Invalid product payload', details: parsed.error.flatten() });
  }

  const data = parsed.data;
  const id = data.id || `prod-${crypto.randomBytes(4).toString('hex')}`;
  const product: Product = { ...data, id };

  if (!usingFallback && pool) {
    try {
      await pool.query(
        `INSERT INTO products (id, sku, name, category, price, stock, summary, specs)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb)`,
        [product.id, product.sku, product.name, product.category, product.price, product.stock, product.summary, JSON.stringify(product.specs)]
      );
      return res.status(201).json(product);
    } catch (err) {
      logJson('error', 'Failed to insert product into Postgres', {
        correlation_id: res.locals.correlationId,
        error: err instanceof Error ? err.message : String(err),
      });
      return res.status(409).json({ error: 'Product could not be created (possible duplicate ID or SKU)' });
    }
  }

  if (memoryProducts.has(product.id)) {
    return res.status(409).json({ error: 'Product ID already exists' });
  }
  memoryProducts.set(product.id, product);
  return res.status(201).json(product);
});

async function start(): Promise<void> {
  await initDatabase();
  app.listen(port, '0.0.0.0', () => {
    logJson('info', 'product-service listening', { port, fallback_mode: usingFallback });
  });
}

start();
