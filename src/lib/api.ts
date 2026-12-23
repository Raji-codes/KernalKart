import { CustomerOrder, OrderItem, OrderStatus, Product, ProductCategory } from '../types';
import { STORE_PRODUCTS } from '../data/catalog';

const VALID_CATEGORIES = new Set<Exclude<ProductCategory, 'All'>>([
  'Networking',
  'Storage',
  'Peripherals',
  'Audio',
  'Power',
  'Compute',
]);

function generateCorrelationId(): string {
  const bytes = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) {
      bytes[i] = Math.floor(Math.random() * 256);
    }
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `corr-${hex}`;
}

function mapStatus(raw: unknown): OrderStatus {
  const normalized = String(raw || '').trim().toUpperCase();
  switch (normalized) {
    case 'CONFIRMED':
      return 'Confirmed';
    case 'PREPARING':
    case 'PREPARING DISPATCH':
      return 'Preparing Dispatch';
    case 'SHIPPED':
      return 'Shipped';
    case 'DELIVERED':
      return 'Delivered';
    default:
      return 'Order Placed';
  }
}

function normalizeProduct(raw: Record<string, unknown>): Product | null {
  const id = typeof raw.id === 'string' ? raw.id : '';
  const name = typeof raw.name === 'string' ? raw.name : '';
  if (!id || !name) return null;

  const fallback = STORE_PRODUCTS.find((p) => p.id === id);
  const rawCategory = String(raw.category || fallback?.category || 'Peripherals');
  const category = VALID_CATEGORIES.has(rawCategory as Exclude<ProductCategory, 'All'>)
    ? (rawCategory as Exclude<ProductCategory, 'All'>)
    : 'Peripherals';

  const price = Number(raw.price ?? fallback?.price ?? 0);
  const stock = Math.max(0, Math.floor(Number(raw.stock ?? fallback?.stock ?? 0)));
  const specs = Array.isArray(raw.specs)
    ? raw.specs.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
    : fallback?.specs ?? [];

  const imageUrl =
    typeof raw.imageUrl === 'string'
      ? raw.imageUrl
      : typeof raw.image_url === 'string'
        ? raw.image_url
        : fallback?.imageUrl;

  const rawSchematic = raw.schematicType ?? raw.schematic_type ?? fallback?.schematicType;
  const schematicType = rawSchematic === 'ups' || rawSchematic === 'compute' ? rawSchematic : undefined;

  return {
    id,
    sku: typeof raw.sku === 'string' && raw.sku ? raw.sku : fallback?.sku ?? id.toUpperCase(),
    name,
    category,
    price: Number.isFinite(price) && price > 0 ? price : fallback?.price ?? 0,
    stock,
    tagline:
      typeof raw.tagline === 'string' && raw.tagline.trim()
        ? raw.tagline.trim()
        : fallback?.tagline ?? category,
    summary:
      typeof raw.summary === 'string' && raw.summary.trim()
        ? raw.summary.trim()
        : fallback?.summary ?? '',
    specs,
    warranty:
      typeof raw.warranty === 'string' && raw.warranty.trim()
        ? raw.warranty.trim()
        : fallback?.warranty ?? '1-Year Official Warranty',
    imageUrl,
    schematicType,
  };
}

function normalizeOrderItem(raw: Record<string, unknown>): OrderItem {
  const productId = String(raw.productId ?? raw.product_id ?? '');
  const fallback = STORE_PRODUCTS.find((p) => p.id === productId);
  const rawSchematic = raw.schematicType ?? raw.schematic_type ?? fallback?.schematicType;
  return {
    productId: productId || fallback?.id || 'item',
    sku: String(raw.sku ?? fallback?.sku ?? ''),
    name: String(raw.name ?? raw.product_name ?? fallback?.name ?? 'Product'),
    unitPrice: Number(raw.unitPrice ?? raw.unit_price ?? fallback?.price ?? 0),
    quantity: Math.max(1, Math.floor(Number(raw.quantity ?? 1))),
    imageUrl:
      typeof raw.imageUrl === 'string'
        ? raw.imageUrl
        : typeof raw.image_url === 'string'
          ? raw.image_url
          : fallback?.imageUrl,
    schematicType: rawSchematic === 'ups' || rawSchematic === 'compute' ? rawSchematic : undefined,
  };
}

function normalizeOrder(raw: Record<string, unknown>): CustomerOrder {
  const rawItems = Array.isArray(raw.items) ? raw.items : [];
  const items: OrderItem[] =
    rawItems.length > 0
      ? rawItems.map((entry) => normalizeOrderItem((entry ?? {}) as Record<string, unknown>))
      : [normalizeOrderItem(raw)];

  const computedSubtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
  const totalAmount = Number(raw.totalAmount ?? raw.total_amount ?? computedSubtotal);
  const subtotal = Number(raw.subtotal ?? totalAmount);
  const city = String(raw.city ?? 'Bengaluru') || 'Bengaluru';
  const westCities = new Set(['Mumbai', 'Pune', 'Ahmedabad']);

  return {
    id: String(raw.id ?? ''),
    createdAt: String(raw.createdAt ?? raw.created_at ?? new Date().toISOString()),
    status: mapStatus(raw.status),
    customerName: String(raw.customerName ?? raw.customer_name ?? ''),
    customerEmail: String(raw.customerEmail ?? raw.customer_email ?? ''),
    phone: String(raw.phone ?? ''),
    address: String(raw.address ?? ''),
    city,
    pinCode: String(raw.pinCode ?? raw.pin_code ?? ''),
    gstin:
      typeof raw.gstin === 'string' && raw.gstin.trim()
        ? raw.gstin.trim().toUpperCase()
        : undefined,
    paymentMethod: 'COD',
    items,
    subtotal: Number.isFinite(subtotal) ? subtotal : computedSubtotal,
    shippingFee: 0,
    totalAmount: Number.isFinite(totalAmount) ? totalAmount : computedSubtotal,
    dispatchHub: String(
      raw.dispatchHub ??
        raw.dispatch_hub ??
        (westCities.has(city) ? 'Mumbai Fulfillment Centre' : 'Bengaluru Warehouse')
    ),
    estimatedDelivery: String(
      raw.estimatedDelivery ?? raw.estimated_delivery ?? 'Confirmed after order review'
    ),
  };
}

export async function fetchProducts(signal?: AbortSignal): Promise<Product[]> {
  const res = await fetch('/api/products', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) {
    throw new Error(`Unable to load products (${res.status})`);
  }
  const data = (await res.json()) as unknown;
  if (!Array.isArray(data)) {
    throw new Error('Unexpected products response');
  }
  const normalized = data
    .map((entry) => normalizeProduct((entry ?? {}) as Record<string, unknown>))
    .filter((item): item is Product => item !== null);
  return normalized.length > 0 ? normalized : STORE_PRODUCTS;
}

export interface CreateOrderInput {
  items: Array<{ productId: string; quantity: number }>;
  customerName: string;
  customerEmail: string;
  phone: string;
  address: string;
  city: string;
  pinCode: string;
  gstin?: string;
  paymentMethod: 'COD';
}

export async function createOrder(input: CreateOrderInput): Promise<CustomerOrder> {
  const res = await fetch('/api/orders', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'X-Correlation-ID': generateCorrelationId(),
    },
    body: JSON.stringify({
      items: input.items.map((item) => ({
        product_id: item.productId,
        quantity: item.quantity,
      })),
      customer_name: input.customerName,
      customer_email: input.customerEmail,
      phone: input.phone,
      address: input.address,
      city: input.city,
      pin_code: input.pinCode,
      gstin: input.gstin || undefined,
      payment_method: input.paymentMethod,
    }),
  });

  const payload = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    const detail =
      typeof payload.error === 'string'
        ? payload.error
        : typeof payload.detail === 'string'
          ? payload.detail
          : 'Unable to place your order right now. Please try again.';
    throw new Error(detail);
  }
  return normalizeOrder(payload);
}

export async function fetchOrders(signal?: AbortSignal): Promise<CustomerOrder[]> {
  const res = await fetch('/api/orders', {
    method: 'GET',
    headers: { Accept: 'application/json' },
    signal,
  });
  if (!res.ok) {
    throw new Error(`Unable to load orders (${res.status})`);
  }
  const data = (await res.json()) as unknown;
  if (!Array.isArray(data)) {
    throw new Error('Unexpected orders response');
  }
  return data
    .map((entry) => normalizeOrder((entry ?? {}) as Record<string, unknown>))
    .filter((order) => Boolean(order.id));
}
