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
  tagline: string;
  summary: string;
  specs: string[];
  warranty: string;
  image_url?: string;
  schematic_type?: 'ups' | 'compute';
}

const SEED_PRODUCTS: Product[] = [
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
    image_url: '/src/assets/images/product_edge_gateway_1798019652451.jpg',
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
    image_url: '/src/assets/images/product_nvme_array_1798019653817.jpg',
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
    image_url: '/src/assets/images/product_mech_keyboard_1798019654100.jpg',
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
    image_url: '/src/assets/images/product_usb4_dock_1798019653792.jpg',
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
    image_url: '/src/assets/images/product_poe_switch_1798019655432.jpg',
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
    image_url: '/src/assets/images/product_anc_headset_1798019655735.jpg',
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
    schematic_type: 'ups',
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
    schematic_type: 'compute',
  },
];

const CreateProductSchema = z.object({
  id: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/).optional(),
  sku: z.string().min(2).max(32),
  name: z.string().min(2).max(120),
  category: z.enum(['Networking', 'Storage', 'Peripherals', 'Audio', 'Power', 'Compute']),
  price: z.number().positive().max(1000000),
  stock: z.number().int().min(0).max(100000),
  tagline: z.string().min(2).max(140).default('Curated tech hardware'),
  summary: z.string().min(4).max(500),
  specs: z.array(z.string().min(1).max(120)).max(8).default([]),
  warranty: z.string().min(2).max(80).default('1-Year Official Warranty'),
  image_url: z.string().max(300).optional(),
  schematic_type: z.enum(['ups', 'compute']).optional(),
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
        tagline TEXT NOT NULL DEFAULT '',
        summary TEXT NOT NULL,
        specs JSONB NOT NULL DEFAULT '[]'::jsonb,
        warranty TEXT NOT NULL DEFAULT '1-Year Official Warranty',
        image_url TEXT,
        schematic_type TEXT,
        created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      );
      ALTER TABLE products ADD COLUMN IF NOT EXISTS tagline TEXT NOT NULL DEFAULT '';
      ALTER TABLE products ADD COLUMN IF NOT EXISTS warranty TEXT NOT NULL DEFAULT '1-Year Official Warranty';
      ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url TEXT;
      ALTER TABLE products ADD COLUMN IF NOT EXISTS schematic_type TEXT;
    `);

    for (const item of SEED_PRODUCTS) {
      await pool.query(
        `INSERT INTO products (id, sku, name, category, price, stock, tagline, summary, specs, warranty, image_url, schematic_type)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12)
         ON CONFLICT (id) DO UPDATE SET
           tagline = COALESCE(NULLIF(products.tagline, ''), EXCLUDED.tagline),
           warranty = COALESCE(NULLIF(products.warranty, ''), EXCLUDED.warranty),
           image_url = COALESCE(products.image_url, EXCLUDED.image_url),
           schematic_type = COALESCE(products.schematic_type, EXCLUDED.schematic_type)`,
        [
          item.id,
          item.sku,
          item.name,
          item.category,
          item.price,
          item.stock,
          item.tagline,
          item.summary,
          JSON.stringify(item.specs),
          item.warranty,
          item.image_url ?? null,
          item.schematic_type ?? null,
        ]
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
        `SELECT id, sku, name, category, price::float8 AS price, stock, tagline, summary, specs,
                warranty, image_url, schematic_type
         FROM products ORDER BY name ASC`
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
        `SELECT id, sku, name, category, price::float8 AS price, stock, tagline, summary, specs,
                warranty, image_url, schematic_type
         FROM products WHERE id = $1`,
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
        `INSERT INTO products (id, sku, name, category, price, stock, tagline, summary, specs, warranty, image_url, schematic_type)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12)`,
        [
          product.id,
          product.sku,
          product.name,
          product.category,
          product.price,
          product.stock,
          product.tagline,
          product.summary,
          JSON.stringify(product.specs),
          product.warranty,
          product.image_url ?? null,
          product.schematic_type ?? null,
        ]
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
