import asyncio
import json
import os
import threading
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer
from typing import Any, Optional

import aio_pika
import psycopg
from prometheus_client import CONTENT_TYPE_LATEST, Counter, Gauge, Histogram, generate_latest

SERVICE_NAME = "notification-service"
RABBITMQ_URL = os.getenv("RABBITMQ_URL", "amqp://guest:guest@rabbitmq:5672/")
DATABASE_URL = os.getenv("DATABASE_URL", "")
METRICS_PORT = int(os.getenv("PORT", "8002"))
MAX_RETRIES = int(os.getenv("MAX_RETRIES", "3"))

# Prometheus Metrics
NOTIFICATIONS_SENT = Counter(
    "kernalkart_notifications_sent_total",
    "Total order confirmation emails logged and acknowledged",
)
NOTIFICATIONS_RETRIED = Counter(
    "kernalkart_notifications_retried_total",
    "Total messages routed to retry queue",
)
NOTIFICATIONS_DLQ = Counter(
    "kernalkart_notifications_dlq_total",
    "Total messages routed to Dead-Letter Queue",
)
PROCESSING_DURATION = Histogram(
    "kernalkart_notification_processing_seconds",
    "Time spent processing order.created messages",
    buckets=(0.01, 0.05, 0.1, 0.25, 0.5, 1.0, 2.5),
)
WORKER_READY = Gauge(
    "kernalkart_notification_worker_up",
    "Readiness state of notification-service AMQP consumer",
)

is_ready = False
db_conn: Optional[psycopg.AsyncConnection] = None


def log_json(level: str, message: str, **fields: Any) -> None:
    payload = {
        "timestamp": datetime.now(timezone.utc).isoformat(),
        "level": level,
        "service": SERVICE_NAME,
        "message": message,
        **fields,
    }
    print(json.dumps(payload), flush=True)


class ObservabilityHandler(BaseHTTPRequestHandler):
    def do_GET(self):  # noqa: N802
        if self.path == "/health":
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(json.dumps({"status": "ok", "service": SERVICE_NAME}).encode("utf-8"))
        elif self.path == "/ready":
            code = 200 if is_ready else 503
            self.send_response(code)
            self.send_header("Content-Type", "application/json")
            self.end_headers()
            self.wfile.write(
                json.dumps({"status": "ready" if is_ready else "not_ready", "service": SERVICE_NAME}).encode("utf-8")
            )
        elif self.path == "/metrics":
            self.send_response(200)
            self.send_header("Content-Type", CONTENT_TYPE_LATEST)
            self.end_headers()
            self.wfile.write(generate_latest())
        else:
            self.send_response(404)
            self.end_headers()

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        return


def start_observability_server() -> None:
    server = HTTPServer(("0.0.0.0", METRICS_PORT), ObservabilityHandler)
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    log_json("info", "Observability HTTP server started", port=METRICS_PORT)


async def update_order_status(order_id: str, status: str) -> None:
    if not db_conn or db_conn.closed:
        return
    async with db_conn.cursor() as cur:
        await cur.execute(
            "UPDATE orders SET status = %s, updated_at = NOW() WHERE id = %s",
            (status, order_id),
        )


async def handle_message(channel: aio_pika.abc.AbstractChannel, message: aio_pika.abc.AbstractIncomingMessage) -> None:
    start = datetime.now(timezone.utc)
    headers = dict(message.headers or {})
    retry_count = int(headers.get("x-retry-count", 0))
    traceparent = str(headers.get("traceparent", ""))

    try:
        payload = json.loads(message.body.decode("utf-8"))
        order_id = str(payload.get("order_id", "unknown"))
        correlation_id = str(payload.get("correlation_id", message.correlation_id or "unknown"))
        recipient = str(payload.get("customer_email", "orders@kernalkart.in"))
        simulate_failure = bool(payload.get("simulate_failure", False))

        if simulate_failure:
            raise RuntimeError("Simulated downstream SMTP 503 failure")

        # Simulate confirmation email dispatch
        await asyncio.sleep(0.15)
        await update_order_status(order_id, "CONFIRMED")

        duration_s = (datetime.now(timezone.utc) - start).total_seconds()
        PROCESSING_DURATION.observe(duration_s)
        NOTIFICATIONS_SENT.inc()
        await message.ack()

        log_json(
            "info",
            "Confirmation email sent and order confirmed",
            order_id=order_id,
            correlation_id=correlation_id,
            traceparent=traceparent,
            recipient=recipient,
            attempt=retry_count + 1,
            latency_ms=round(duration_s * 1000, 1),
        )
    except Exception as exc:
        next_retry = retry_count + 1
        order_id = "unknown"
        correlation_id = message.correlation_id or "unknown"
        try:
            parsed = json.loads(message.body.decode("utf-8"))
            order_id = str(parsed.get("order_id", order_id))
            correlation_id = str(parsed.get("correlation_id", correlation_id))
        except Exception:
            pass

        if next_retry < MAX_RETRIES:
            retry_msg = aio_pika.Message(
                body=message.body,
                content_type="application/json",
                delivery_mode=aio_pika.DeliveryMode.PERSISTENT,
                correlation_id=correlation_id,
                headers={"x-retry-count": next_retry, "traceparent": traceparent},
            )
            await channel.default_exchange.publish(retry_msg, routing_key="order.created.retry")
            await update_order_status(order_id, "RETRYING")
            NOTIFICATIONS_RETRIED.inc()
            await message.ack()
            log_json(
                "warn",
                "Message processing failed; scheduled retry",
                order_id=order_id,
                correlation_id=correlation_id,
                attempt=next_retry,
                max_retries=MAX_RETRIES,
                error=str(exc),
            )
        else:
            await update_order_status(order_id, "DLQ")
            NOTIFICATIONS_DLQ.inc()
            # Reject without requeue so RabbitMQ routes to order.created.dlq via order.dlx
            await message.reject(requeue=False)
            log_json(
                "error",
                "Exhausted retries; message routed to Dead-Letter Queue",
                order_id=order_id,
                correlation_id=correlation_id,
                dlq="order.created.dlq",
                attempts=next_retry,
                error=str(exc),
            )


async def main() -> None:
    global is_ready, db_conn
    start_observability_server()

    if DATABASE_URL:
        try:
            db_conn = await psycopg.AsyncConnection.connect(DATABASE_URL, autocommit=True)
            log_json("info", "Connected to order PostgreSQL for status updates")
        except Exception as exc:
            log_json("warn", "Order PostgreSQL unavailable; proceeding with AMQP logs only", error=str(exc))

    connection = await aio_pika.connect_robust(RABBITMQ_URL)
    async with connection:
        channel = await connection.channel()
        await channel.set_qos(prefetch_count=5)

        dlx = await channel.declare_exchange("order.dlx", aio_pika.ExchangeType.DIRECT, durable=True)
        dlq = await channel.declare_queue("order.created.dlq", durable=True)
        await dlq.bind(dlx, routing_key="order.created.dlq")

        queue = await channel.declare_queue(
            "order.created",
            durable=True,
            arguments={
                "x-dead-letter-exchange": "order.dlx",
                "x-dead-letter-routing-key": "order.created.dlq",
            },
        )
        await channel.declare_queue(
            "order.created.retry",
            durable=True,
            arguments={
                "x-message-ttl": 5000,
                "x-dead-letter-exchange": "",
                "x-dead-letter-routing-key": "order.created",
            },
        )

        is_ready = True
        WORKER_READY.set(1)
        log_json("info", "Listening for order.created events")

        async with queue.iterator() as queue_iter:
            async for message in queue_iter:
                await handle_message(channel, message)


if __name__ == "__main__":
    asyncio.run(main())
