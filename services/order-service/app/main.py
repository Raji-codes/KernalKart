import json
import os
import time
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional

import aio_pika
import httpx
import psycopg
from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, Response
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Gauge, Histogram, generate_latest
from pydantic import BaseModel, EmailStr, Field

SERVICE_NAME = "order-service"
DATABASE_URL = os.getenv("DATABASE_URL", "")
RABBITMQ_URL = os.getenv("RABBITMQ_URL", "amqp://guest:guest@rabbitmq:5672/")
PRODUCT_SERVICE_URL = os.getenv("PRODUCT_SERVICE_URL", "http://product-service:3001").rstrip("/")
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv("CORS_ORIGINS", "http://localhost:8080,http://localhost:3000").split(",")
    if origin.strip()
]

# Prometheus Metrics
HTTP_REQUESTS_TOTAL = Counter(
    "kernalkart_http_requests_total",
    "Total HTTP requests handled by order-service",
    ["service", "method", "route", "status"],
)
HTTP_REQUEST_DURATION = Histogram(
    "kernalkart_http_request_duration_seconds",
    "HTTP request latency histogram for order-service",
    ["service", "method", "route"],
    buckets=(0.005, 0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5),
)
ORDERS_PLACED_TOTAL = Counter(
    "kernalkart_orders_placed_total",
    "Total orders accepted by order-service",
)
QUEUE_DEPTH_GAUGE = Gauge(
    "kernalkart_rabbitmq_queue_depth",
    "Observed queue depth reported by order-service",
    ["queue"],
)

# Runtime State
db_conn: Optional[psycopg.AsyncConnection] = None
rabbit_conn: Optional[aio_pika.RobustConnection] = None
rabbit_channel: Optional[aio_pika.abc.AbstractChannel] = None
memory_orders: Dict[str, Dict[str, Any]] = {}


def log_json(level: str, message: str, **fields: Any) -> None:
    payload = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "level": level,
        "service": SERVICE_NAME,
        "message": message,
        **fields,
    }
    print(json.dumps(payload), flush=True)


async def init_db() -> None:
    global db_conn
    if not DATABASE_URL:
        log_json("warn", "DATABASE_URL not set; using in-memory order store fallback")
        return
    try:
        db_conn = await psycopg.AsyncConnection.connect(DATABASE_URL, autocommit=True)
        await db_conn.execute(
            """
            CREATE TABLE IF NOT EXISTS orders (
                id TEXT PRIMARY KEY,
                correlation_id TEXT NOT NULL,
                product_id TEXT NOT NULL,
                product_name TEXT NOT NULL,
                sku TEXT NOT NULL,
                quantity INTEGER NOT NULL,
                unit_price NUMERIC(10, 2) NOT NULL,
                total_amount NUMERIC(10, 2) NOT NULL,
                customer_email TEXT NOT NULL,
                status TEXT NOT NULL,
                customer_name TEXT NOT NULL DEFAULT '',
                phone TEXT NOT NULL DEFAULT '',
                address TEXT NOT NULL DEFAULT '',
                city TEXT NOT NULL DEFAULT '',
                pin_code TEXT NOT NULL DEFAULT '',
                gstin TEXT,
                payment_method TEXT NOT NULL DEFAULT 'COD',
                dispatch_hub TEXT NOT NULL DEFAULT 'Bengaluru Warehouse',
                items JSONB NOT NULL DEFAULT '[]'::jsonb,
                created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
            );
            ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_name TEXT NOT NULL DEFAULT '';
            ALTER TABLE orders ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '';
            ALTER TABLE orders ADD COLUMN IF NOT EXISTS address TEXT NOT NULL DEFAULT '';
            ALTER TABLE orders ADD COLUMN IF NOT EXISTS city TEXT NOT NULL DEFAULT '';
            ALTER TABLE orders ADD COLUMN IF NOT EXISTS pin_code TEXT NOT NULL DEFAULT '';
            ALTER TABLE orders ADD COLUMN IF NOT EXISTS gstin TEXT;
            ALTER TABLE orders ADD COLUMN IF NOT EXISTS payment_method TEXT NOT NULL DEFAULT 'COD';
            ALTER TABLE orders ADD COLUMN IF NOT EXISTS dispatch_hub TEXT NOT NULL DEFAULT 'Bengaluru Warehouse';
            ALTER TABLE orders ADD COLUMN IF NOT EXISTS items JSONB NOT NULL DEFAULT '[]'::jsonb;
            """
        )
        log_json("info", "Connected to PostgreSQL and ensured orders table exists")
    except Exception as exc:
        db_conn = None
        log_json("warn", "PostgreSQL unavailable; falling back to in-memory store", error=str(exc))


async def init_rabbitmq() -> None:
    global rabbit_conn, rabbit_channel
    try:
        rabbit_conn = await aio_pika.connect_robust(RABBITMQ_URL)
        rabbit_channel = await rabbit_conn.channel()

        # Dead-letter exchange & queue setup
        dlx = await rabbit_channel.declare_exchange("order.dlx", aio_pika.ExchangeType.DIRECT, durable=True)
        dlq = await rabbit_channel.declare_queue("order.created.dlq", durable=True)
        await dlq.bind(dlx, routing_key="order.created.dlq")

        # Main order.created queue with dead-letter routing
        await rabbit_channel.declare_queue(
            "order.created",
            durable=True,
            arguments={
                "x-dead-letter-exchange": "order.dlx",
                "x-dead-letter-routing-key": "order.created.dlq",
            },
        )
        # Retry queue with TTL looping back to main queue
        await rabbit_channel.declare_queue(
            "order.created.retry",
            durable=True,
            arguments={
                "x-message-ttl": 5000,
                "x-dead-letter-exchange": "",
                "x-dead-letter-routing-key": "order.created",
            },
        )
        log_json("info", "Connected to RabbitMQ and declared order.created + retry + DLQ topology")
    except Exception as exc:
        rabbit_conn = None
        rabbit_channel = None
        log_json("warn", "RabbitMQ unavailable during startup", error=str(exc))


@asynccontextmanager
async def lifespan(_app: FastAPI):
    await init_db()
    await init_rabbitmq()
    yield
    if rabbit_conn and not rabbit_conn.is_closed:
        await rabbit_conn.close()
    if db_conn and not db_conn.closed:
        await db_conn.close()


app = FastAPI(title="KernalKart Order Service", version="1.0.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type", "X-Correlation-ID", "traceparent"],
)


class OrderItemRequest(BaseModel):
    product_id: str = Field(..., min_length=2, max_length=80, pattern=r"^[a-z0-9-]+$")
    quantity: int = Field(default=1, ge=1, le=50)


class CreateOrderRequest(BaseModel):
    product_id: Optional[str] = Field(default=None, min_length=2, max_length=80, pattern=r"^[a-z0-9-]+$")
    quantity: int = Field(default=1, ge=1, le=50)
    items: Optional[List[OrderItemRequest]] = Field(default=None, max_length=25)
    customer_name: str = Field(default="", max_length=120)
    customer_email: EmailStr = "orders@kernalkart.in"
    phone: str = Field(default="", max_length=24)
    address: str = Field(default="", max_length=300)
    city: str = Field(default="Bengaluru", max_length=64)
    pin_code: str = Field(default="", max_length=10)
    gstin: Optional[str] = Field(default=None, max_length=15)
    payment_method: str = Field(default="COD", max_length=20)
    simulate_failure: bool = False


@app.middleware("http")
async def observability_middleware(request: Request, call_next):
    correlation_id = request.headers.get("x-correlation-id") or f"corr-{uuid.uuid4().hex[:8]}"
    traceparent = request.headers.get("traceparent")
    request.state.correlation_id = correlation_id
    request.state.traceparent = traceparent

    start = time.perf_counter()
    response = await call_next(request)
    duration = time.perf_counter() - start

    route = request.url.path
    HTTP_REQUESTS_TOTAL.labels(
        service=SERVICE_NAME, method=request.method, route=route, status=str(response.status_code)
    ).inc()
    HTTP_REQUEST_DURATION.labels(service=SERVICE_NAME, method=request.method, route=route).observe(duration)

    response.headers["X-Correlation-ID"] = correlation_id
    if traceparent:
        response.headers["traceparent"] = traceparent

    if route not in ("/health", "/metrics"):
        log_json(
            "error" if response.status_code >= 500 else "info",
            "HTTP request completed",
            correlation_id=correlation_id,
            traceparent=traceparent,
            method=request.method,
            path=route,
            status=response.status_code,
            latency_ms=round(duration * 1000, 1),
        )
    return response


@app.get("/health")
async def health() -> Dict[str, str]:
    return {"status": "ok", "service": SERVICE_NAME}


@app.get("/ready")
async def ready():
    db_ok = True
    if db_conn and not db_conn.closed:
        try:
            async with db_conn.cursor() as cur:
                await cur.execute("SELECT 1")
        except Exception:
            db_ok = False
    mq_ok = bool(rabbit_channel and not rabbit_channel.is_closed)
    status_code = 200 if (db_ok and mq_ok) else 503
    return JSONResponse(
        status_code=status_code,
        content={
            "status": "ready" if status_code == 200 else "degraded",
            "database": "postgres" if (db_conn and db_ok) else "in_memory_fallback",
            "rabbitmq": "connected" if mq_ok else "disconnected",
        },
    )


@app.get("/metrics")
async def metrics() -> Response:
    return Response(content=generate_latest(), media_type=CONTENT_TYPE_LATEST)


@app.post("/api/orders", status_code=201)
async def create_order(payload: CreateOrderRequest, request: Request):
    correlation_id = request.state.correlation_id
    traceparent = request.state.traceparent
    headers = {"X-Correlation-ID": correlation_id}
    if traceparent:
        headers["traceparent"] = traceparent

    requested_items: List[OrderItemRequest] = []
    if payload.items and len(payload.items) > 0:
        requested_items = payload.items
    elif payload.product_id:
        requested_items = [OrderItemRequest(product_id=payload.product_id, quantity=payload.quantity)]
    else:
        raise HTTPException(status_code=400, detail="Either items or product_id is required")

    # 1. Validate every item against product-service and compute authoritative total
    resolved_items: List[Dict[str, Any]] = []
    total_amount = 0.0
    async with httpx.AsyncClient(timeout=3.0) as client:
        for req_item in requested_items:
            try:
                product_res = await client.get(
                    f"{PRODUCT_SERVICE_URL}/api/products/{req_item.product_id}",
                    headers=headers,
                )
            except httpx.HTTPError as exc:
                log_json("error", "Failed to reach product-service", correlation_id=correlation_id, error=str(exc))
                raise HTTPException(status_code=503, detail="Product service unavailable")

            if product_res.status_code == 404:
                raise HTTPException(status_code=404, detail=f"Product not found: {req_item.product_id}")
            if product_res.status_code >= 400:
                raise HTTPException(status_code=502, detail="Product lookup failed")

            product = product_res.json()
            unit_price = float(product["price"])
            total_amount += unit_price * req_item.quantity
            resolved_items.append(
                {
                    "product_id": product["id"],
                    "sku": product["sku"],
                    "name": product["name"],
                    "unit_price": unit_price,
                    "quantity": req_item.quantity,
                    "image_url": product.get("image_url") or product.get("imageUrl"),
                    "schematic_type": product.get("schematic_type") or product.get("schematicType"),
                }
            )

    total_amount = round(total_amount, 2)
    first_item = resolved_items[0]
    west_cities = {"Mumbai", "Pune", "Ahmedabad"}
    dispatch_hub = "Mumbai Fulfillment Centre" if payload.city in west_cities else "Bengaluru Warehouse"
    order_id = f"KK-{uuid.uuid4().hex[:6].upper()}"
    now_iso = datetime.now(timezone.utc).isoformat()
    payment_method = "COD"

    order = {
        "id": order_id,
        "correlation_id": correlation_id,
        "product_id": first_item["product_id"],
        "product_name": first_item["name"],
        "sku": first_item["sku"],
        "quantity": sum(item["quantity"] for item in resolved_items),
        "unit_price": first_item["unit_price"],
        "total_amount": total_amount,
        "customer_name": payload.customer_name.strip(),
        "customer_email": str(payload.customer_email),
        "phone": payload.phone.strip(),
        "address": payload.address.strip(),
        "city": payload.city.strip() or "Bengaluru",
        "pin_code": payload.pin_code.strip(),
        "gstin": payload.gstin.strip().upper() if payload.gstin else None,
        "payment_method": payment_method,
        "dispatch_hub": dispatch_hub,
        "items": resolved_items,
        "status": "PENDING",
        "created_at": now_iso,
        "updated_at": now_iso,
    }

    # 2. Persist order with PENDING status (parameterized SQL)
    if db_conn and not db_conn.closed:
        async with db_conn.cursor() as cur:
            await cur.execute(
                """
                INSERT INTO orders (
                    id, correlation_id, product_id, product_name, sku,
                    quantity, unit_price, total_amount, customer_email, status,
                    customer_name, phone, address, city, pin_code, gstin,
                    payment_method, dispatch_hub, items
                ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)
                """,
                (
                    order["id"],
                    order["correlation_id"],
                    order["product_id"],
                    order["product_name"],
                    order["sku"],
                    order["quantity"],
                    order["unit_price"],
                    order["total_amount"],
                    order["customer_email"],
                    order["status"],
                    order["customer_name"],
                    order["phone"],
                    order["address"],
                    order["city"],
                    order["pin_code"],
                    order["gstin"],
                    order["payment_method"],
                    order["dispatch_hub"],
                    json.dumps(order["items"]),
                ),
            )
    else:
        memory_orders[order_id] = order

    # 3. Publish durable order.created event to RabbitMQ
    event_body = {
        "event": "order.created",
        "order_id": order_id,
        "correlation_id": correlation_id,
        "product_name": order["product_name"],
        "sku": order["sku"],
        "quantity": order["quantity"],
        "total_amount": total_amount,
        "customer_email": order["customer_email"],
        "items": resolved_items,
        "simulate_failure": payload.simulate_failure,
        "traceparent": traceparent,
        "timestamp": now_iso,
    }

    if rabbit_channel and not rabbit_channel.is_closed:
        message = aio_pika.Message(
            body=json.dumps(event_body).encode("utf-8"),
            content_type="application/json",
            delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
            correlation_id=correlation_id,
            headers={"x-retry-count": 0, "traceparent": traceparent or ""},
        )
        await rabbit_channel.default_exchange.publish(message, routing_key="order.created")
        QUEUE_DEPTH_GAUGE.labels(queue="order.created").inc()
    else:
        log_json("warn", "RabbitMQ channel unavailable; order persisted as PENDING", order_id=order_id, correlation_id=correlation_id)

    ORDERS_PLACED_TOTAL.inc()
    log_json(
        "info",
        "Order created and event published",
        order_id=order_id,
        correlation_id=correlation_id,
        routing_key="order.created",
        total_amount=total_amount,
    )
    return order


def _serialize_order_row(cols: List[str], row: Any) -> Dict[str, Any]:
    record = dict(zip(cols, row))
    if record.get("created_at"):
        record["created_at"] = record["created_at"].isoformat()
    if record.get("updated_at"):
        record["updated_at"] = record["updated_at"].isoformat()
    if not record.get("items"):
        record["items"] = [
            {
                "product_id": record["product_id"],
                "sku": record["sku"],
                "name": record["product_name"],
                "unit_price": record["unit_price"],
                "quantity": record["quantity"],
            }
        ]
    return record


ORDER_SELECT_COLUMNS = """
    id, correlation_id, product_id, product_name, sku,
    quantity, unit_price::float8 AS unit_price, total_amount::float8 AS total_amount,
    customer_email, status, customer_name, phone, address, city, pin_code,
    gstin, payment_method, dispatch_hub, items, created_at, updated_at
"""


@app.get("/api/orders", response_model=List[Dict[str, Any]])
async def list_orders():
    if db_conn and not db_conn.closed:
        async with db_conn.cursor() as cur:
            await cur.execute(
                f"""
                SELECT {ORDER_SELECT_COLUMNS}
                FROM orders
                ORDER BY created_at DESC
                LIMIT 100
                """
            )
            rows = await cur.fetchall()
            cols = [desc.name for desc in cur.description]
            return [_serialize_order_row(cols, row) for row in rows]
    return list(reversed(list(memory_orders.values())))


@app.get("/api/orders/{order_id}")
async def get_order(order_id: str):
    if db_conn and not db_conn.closed:
        async with db_conn.cursor() as cur:
            await cur.execute(
                f"""
                SELECT {ORDER_SELECT_COLUMNS}
                FROM orders
                WHERE id = %s
                """,
                (order_id,),
            )
            row = await cur.fetchone()
            if not row:
                raise HTTPException(status_code=404, detail="Order not found")
            cols = [desc.name for desc in cur.description]
            return _serialize_order_row(cols, row)
    order = memory_orders.get(order_id)
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")
    return order
