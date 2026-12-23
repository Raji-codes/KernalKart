import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';

export const options = {
  stages: [
    { duration: '30s', target: 20 },
    { duration: '1m', target: 80 },
    { duration: '1m', target: 140 },
    { duration: '30s', target: 0 },
  ],
  thresholds: {
    http_req_failed: ['rate<0.02'],
    http_req_duration: ['p(95)<300'],
  },
};

export default function () {
  const productsRes = http.get(`${BASE_URL}/api/products`);
  check(productsRes, {
    'GET /api/products status 200': (r) => r.status === 200,
  });

  const payload = JSON.stringify({
    product_id: 'prod-edge-gateway-x1',
    quantity: 1,
    customer_email: 'loadtest@kernalkart.in',
  });

  const orderRes = http.post(`${BASE_URL}/api/orders`, payload, {
    headers: {
      'Content-Type': 'application/json',
      'X-Correlation-ID': `corr-k6-${__VU}-${__ITER}`,
    },
  });

  check(orderRes, {
    'POST /api/orders status 201': (r) => r.status === 201,
    'order starts PENDING': (r) => {
      try {
        return JSON.parse(r.body).status === 'PENDING';
      } catch {
        return false;
      }
    },
  });

  sleep(0.25);
}
