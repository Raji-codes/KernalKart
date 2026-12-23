export type ProductCategory = 'All' | 'Networking' | 'Storage' | 'Peripherals' | 'Audio' | 'Power' | 'Compute';

export interface Product {
  id: string;
  sku: string;
  name: string;
  category: Exclude<ProductCategory, 'All'>;
  price: number;
  stock: number;
  summary: string;
  specs: string[];
  imageUrl?: string;
  schematicType?: 'ups' | 'compute';
}

export type OrderStatus = 'PENDING' | 'RETRYING' | 'CONFIRMED' | 'DLQ';

export interface TraceSpan {
  service: string;
  operation: string;
  startOffsetMs: number;
  durationMs: number;
  status: 'ok' | 'pending' | 'retrying' | 'error';
  detail: string;
}

export interface OrderRecord {
  id: string;
  correlationId: string;
  productId: string;
  productName: string;
  sku: string;
  quantity: number;
  unitPrice: number;
  totalAmount: number;
  customerEmail: string;
  city?: string;
  paymentMethod?: 'UPI' | 'Card' | 'NetBanking' | 'COD';
  status: OrderStatus;
  attempts: number;
  poison: boolean;
  createdAt: string;
  updatedAt: string;
  confirmedAt?: string;
  lastError?: string;
  spans: TraceSpan[];
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  service: 'product-service' | 'order-service' | 'notification-service' | 'rabbitmq';
  correlationId: string;
  orderId?: string;
  message: string;
  meta?: Record<string, string | number | boolean>;
}

export interface QueueMessage {
  messageId: string;
  orderId: string;
  correlationId: string;
  productName: string;
  routingKey: 'order.created' | 'order.created.retry' | 'order.created.dlq';
  attempts: number;
  poison: boolean;
  enqueuedAt: string;
  nextAttemptAt: number;
  reason?: string;
}

export interface ServiceHealth {
  id: 'product-service' | 'order-service' | 'notification-service' | 'postgres' | 'rabbitmq';
  name: string;
  runtime: string;
  endpoint: string;
  liveness: 'UP' | 'DOWN';
  readiness: 'READY' | 'DEGRADED' | 'NOT_READY';
  mode: 'LIVE_API' | 'STANDALONE';
  replicas: string;
  p95LatencyMs: number;
  rps: number;
  errorRatePct: number;
  cpuPct: number;
  memoryMb: number;
}

export interface FlowPacket {
  id: string;
  stage: 'product' | 'order' | 'queue' | 'worker' | 'dlq';
  label: string;
  createdAt: number;
}

export type ActiveTab = 'storefront' | 'orders' | 'health' | 'blueprints';

export interface PlatformSnapshot {
  orders: OrderRecord[];
  mainQueue: QueueMessage[];
  retryQueue: QueueMessage[];
  dlq: QueueMessage[];
  logs: LogEntry[];
  workerRunning: boolean;
  apiMode: 'LIVE_API' | 'STANDALONE';
  metrics: {
    requestsTotal: number;
    errorsTotal: number;
    ordersPlacedTotal: number;
    ordersConfirmedTotal: number;
    notificationsAckedTotal: number;
    dlqMessagesTotal: number;
    latencySamplesMs: number[];
  };
  packets: FlowPacket[];
}
