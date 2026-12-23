import { Product } from '../types';

export const INDIAN_CITIES = [
  'Bengaluru',
  'Mumbai',
  'Hyderabad',
  'Delhi NCR',
  'Pune',
  'Chennai',
] as const;

export const SEED_PRODUCTS: Product[] = [
  {
    id: 'prod-edge-gateway-x1',
    sku: 'KK-NET-01',
    name: 'Edge Gateway X1',
    category: 'Networking',
    price: 34999,
    stock: 18,
    summary: 'Fanless CNC aluminum edge router with dual 10GbE SFP+ uplinks and WireGuard hardware acceleration for Indian studios and labs.',
    specs: ['2x 10GbE SFP+ / 4x 2.5GbE', 'ARM Neoverse 8-Core SoC', 'Dual-power input (BIS certified)'],
    imageUrl: '/src/assets/images/product_edge_gateway_1798019652451.jpg',
  },
  {
    id: 'prod-nvme-array-4tb',
    sku: 'KK-STR-04',
    name: 'Vault NVMe Array 4TB',
    category: 'Storage',
    price: 28999,
    stock: 24,
    summary: 'Four-bay external PCIe 4.0 NVMe enclosure engineered with passive fin cooling for high-speed video and backup workflows.',
    specs: ['4x M.2 2280 NVMe Bays', 'USB4 40Gbps Host Link', 'Hardware RAID 0/1/5/10'],
    imageUrl: '/src/assets/images/product_nvme_array_1798019653817.jpg',
  },
  {
    id: 'prod-mech-keyboard-65',
    sku: 'KK-PER-65',
    name: 'Tactile Key 65 Mechanical',
    category: 'Peripherals',
    price: 16499,
    stock: 32,
    summary: 'Gasket-mounted 65% mechanical keyboard machined from bead-blasted slate aluminum with QMK/VIA custom firmware.',
    specs: ['CNC 6063 Aluminum Chassis', 'Hot-swap Tactile Switches', 'Detachable Coiled USB-C'],
    imageUrl: '/src/assets/images/product_mech_keyboard_1798019654100.jpg',
  },
  {
    id: 'prod-usb4-dock-pro',
    sku: 'KK-PER-08',
    name: 'Caldera USB4 Dock Pro',
    category: 'Peripherals',
    price: 22999,
    stock: 15,
    summary: 'Single-cable workstation dock delivering 96W charging, dual 4K60 display output, and UHS-II SD card readers.',
    specs: ['96W Power Delivery Pass-Through', '2x Thunderbolt / USB4 Ports', 'SD UHS-II + MicroSD Slots'],
    imageUrl: '/src/assets/images/product_usb4_dock_1798019653792.jpg',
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
    imageUrl: '/src/assets/images/product_poe_switch_1798019655432.jpg',
  },
  {
    id: 'prod-anc-headset-studio',
    sku: 'KK-AUD-02',
    name: 'Pulse Studio Wireless',
    category: 'Audio',
    price: 24999,
    stock: 21,
    summary: 'Reference-tuned closed-back wireless headphones with titanium hinges and dual-beamforming boomless microphones.',
    specs: ['45mm Dynamic Neodymium Drivers', '38h Battery with USB-C Audio', 'Adaptive Hybrid Noise Control'],
    imageUrl: '/src/assets/images/product_anc_headset_1798019655735.jpg',
  },
  {
    id: 'prod-ups-battery-1500',
    sku: 'KK-PWR-15',
    name: 'GridGuard 1500VA UPS',
    category: 'Power',
    price: 31999,
    stock: 11,
    summary: 'Pure sine-wave uninterruptible power supply tuned for 230V Indian grids with SNMP monitoring and auto shutdown hooks.',
    specs: ['1500VA / 1000W (230V Indian Plugs)', '8x Surge + Battery Outlets', 'NUT & Prometheus Exporter'],
    schematicType: 'ups',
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
    schematicType: 'compute',
  },
];

export interface BlueprintSection {
  id: string;
  label: string;
  filePath: string;
  description: string;
  code: string;
}

export const BLUEPRINT_SECTIONS: BlueprintSection[] = [
  {
    id: 'compose',
    label: 'Local Stack',
    filePath: 'docker-compose.yml',
    description: 'Run all KernalKart microservices, two isolated PostgreSQL instances, RabbitMQ management UI, Prometheus, Grafana, and Jaeger.',
    code: `# Boot the full event-driven stack locally
cp .env.example .env
docker compose up --build -d

# Verify service readiness endpoints
curl -sf http://localhost:3001/ready | jq
curl -sf http://localhost:8001/ready | jq
curl -sf http://localhost:8002/ready | jq

# Dashboards & UIs
# Storefront:          http://localhost:8080
# RabbitMQ Management: http://localhost:15672
# Prometheus:          http://localhost:9090
# Grafana:             http://localhost:3000
# Jaeger Tracing:      http://localhost:16686`,
  },
  {
    id: 'gitops',
    label: 'Kind + Argo CD',
    filePath: 'deploy/argocd/application.yaml',
    description: 'Provision a local Kind cluster, install Argo CD and NGINX Ingress, and sync all Helm charts automatically with self-healing.',
    code: `# Create cluster and deploy ingress controller
kind create cluster --name kernalkart
kubectl apply -f https://raw.githubusercontent.com/kubernetes/ingress-nginx/main/deploy/static/provider/kind/deploy.yaml

# Install Argo CD and apply the root GitOps application
kubectl create namespace argocd
kubectl apply -n argocd -f https://raw.githubusercontent.com/argoproj/argo-cd/stable/manifests/install.yaml
kubectl apply -f deploy/argocd/application.yaml

# Trigger HPA autoscaling via k6 load test
k6 run tests/load-test.js
kubectl get hpa -n kernalkart -w`,
  },
  {
    id: 'cicd',
    label: 'DevSecOps CI',
    filePath: '.github/workflows/order-service.yml',
    description: 'Path-filtered GitHub Actions rebuild only changed services with Gitleaks secret scanning, Trivy CRITICAL failure gates, and GHCR pushes.',
    code: `on:
  push:
    branches: [main]
    paths:
      - 'services/order-service/**'
      - '.github/workflows/order-service.yml'

jobs:
  security-build-push:
    runs-on: ubuntu-latest
    steps:
      - uses: gitleaks/gitleaks-action@v2
      - uses: docker/build-push-action@v6
        with:
          context: services/order-service
          load: true
          tags: ghcr.io/\${{ github.repository }}/order-service:\${{ github.sha }}
      - uses: aquasecurity/trivy-action@0.28.0
        with:
          image-ref: ghcr.io/\${{ github.repository }}/order-service:\${{ github.sha }}
          severity: CRITICAL
          exit-code: '1'`,
  },
  {
    id: 'failure-demo',
    label: 'Failure Demo',
    filePath: 'README.md#failure-demo',
    description: 'Prove asynchronous decoupling by stopping notification-service mid-checkout, verifying zero dropped orders, and watching the queue drain on restart.',
    code: `# 1. Stop the consumer worker mid-checkout
docker compose stop notification-service

# 2. Place orders while the worker is offline
curl -X POST http://localhost:8001/api/orders \\
  -H "Content-Type: application/json" \\
  -d '{"product_id":"prod-edge-gateway-x1","quantity":1,"customer_email":"orders@kernalkart.in"}'

# 3. Verify HTTP 201 succeeds with status=PENDING and RabbitMQ holds messages
curl -s http://localhost:8001/api/orders | jq '.[0] | {id, status, correlation_id}'

# 4. Restart the worker and watch backlog drain -> CONFIRMED
docker compose start notification-service
docker compose logs -f notification-service`,
  },
  {
    id: 'postmortem',
    label: 'Postmortem',
    filePath: 'README.md#incident-postmortem-template',
    description: 'Blameless incident postmortem template tailored for queue backlog and DLQ alert investigations.',
    code: `## Incident Summary
- Date / Duration: YYYY-MM-DD (HH:MM - HH:MM IST)
- Severity: SEV-2 (Delayed order confirmations; zero data loss)
- Triggering Alert: RabbitMQDeadLetterMessages > 0

## Timeline
- HH:MM — Alert fired via Alertmanager to on-call channel.
- HH:MM — Confirmed order-service kept accepting checkouts (PENDING).
- HH:MM — Identified root cause in notification-service worker / downstream SMTP.
- HH:MM — Restored worker and redrove messages from order.created.dlq.

## Corrective Actions
- [ ] Add canary synthetic checkout validating PENDING -> CONFIRMED < 10s
- [ ] Tune HPA target CPU utilization and prefetch_count for burst drains
- [ ] Automate dead-letter inspection runbook before redrive`,
  },
];
