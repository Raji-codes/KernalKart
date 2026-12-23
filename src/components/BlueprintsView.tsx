import { useState } from 'react';
import { Copy, Check } from 'lucide-react';
import { BLUEPRINT_SECTIONS } from '../data/catalog';

const REPO_TREE = [
  { path: 'services/product-service/', detail: 'Node.js + Express + TypeScript, PostgreSQL + in-memory fallback, /health /ready /metrics' },
  { path: 'services/order-service/', detail: 'Python FastAPI, PostgreSQL, RabbitMQ publisher, OpenTelemetry + JSON logging' },
  { path: 'services/notification-service/', detail: 'Python worker consuming order.created with retry + Dead-Letter Queue (DLQ)' },
  { path: 'docker-compose.yml', detail: 'All services, Postgres x2, RabbitMQ Management, Prometheus, Grafana, Jaeger' },
  { path: '.github/workflows/', detail: 'Path-filtered CI/CD with Gitleaks, Trivy CRITICAL gate, Docker build & GHCR push' },
  { path: 'deploy/helm/', detail: 'Charts for every service (Deployment, Service, ConfigMap, Secret, Probes, HPA)' },
  { path: 'deploy/ingress/nginx-ingress.yaml', detail: 'Routes /api/products, /api/orders, and /' },
  { path: 'deploy/argocd/application.yaml', detail: 'GitOps Application with automated sync, prune, and self-healing' },
  { path: 'observability/', detail: 'Prometheus scrape config, Alertmanager rules, pre-built Grafana dashboard JSON' },
  { path: 'tests/load-test.js', detail: 'k6 load test ramping concurrency to trigger HPA autoscaling' },
];

export function BlueprintsView() {
  const [activeId, setActiveId] = useState(BLUEPRINT_SECTIONS[0].id);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeSection =
    BLUEPRINT_SECTIONS.find((s) => s.id === activeId) ?? BLUEPRINT_SECTIONS[0];

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <div className="space-y-10 pb-20">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
          Architecture & Repository Blueprints
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Every microservice, Dockerfile, Helm chart, Argo CD manifest, GitHub Actions workflow, and Prometheus alert rule is included directly in this repository.
        </p>
      </div>

      {/* System Architecture Diagram (clean inline SVG matching Mermaid spec in README.md) */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">Event-Driven Topology</h2>
          <span className="text-xs font-mono text-slate-500">README.md</span>
        </div>
        <div className="overflow-x-auto">
          <svg
            viewBox="0 0 920 260"
            className="w-full min-w-[720px] h-auto"
            role="img"
            aria-label="KernalKart microservices architecture diagram"
          >
            <defs>
              <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 0 L 10 5 L 0 10 z" fill="#64748B" />
              </marker>
            </defs>

            {/* Nodes */}
            <rect x="20" y="92" width="136" height="68" rx="6" fill="#F8FAFC" stroke="#CBD5E1" />
            <text x="88" y="122" textAnchor="middle" fill="#0F172A" fontSize="13" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">NGINX Ingress</text>
            <text x="88" y="140" textAnchor="middle" fill="#64748B" fontSize="11" fontFamily="JetBrains Mono, monospace">React + Vite UI</text>

            <rect x="220" y="28" width="164" height="68" rx="6" fill="#FFFFFF" stroke="#CBD5E1" />
            <text x="302" y="58" textAnchor="middle" fill="#0F172A" fontSize="13" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">product-service</text>
            <text x="302" y="76" textAnchor="middle" fill="#64748B" fontSize="11" fontFamily="JetBrains Mono, monospace">Node.js · /api/products</text>

            <rect x="220" y="154" width="164" height="68" rx="6" fill="#FFFFFF" stroke="#2563EB" />
            <text x="302" y="184" textAnchor="middle" fill="#0F172A" fontSize="13" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">order-service</text>
            <text x="302" y="202" textAnchor="middle" fill="#64748B" fontSize="11" fontFamily="JetBrains Mono, monospace">FastAPI · /api/orders</text>

            <rect x="448" y="28" width="142" height="58" rx="6" fill="#F8FAFC" stroke="#CBD5E1" />
            <text x="519" y="54" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">product-db</text>
            <text x="519" y="70" textAnchor="middle" fill="#64748B" fontSize="10" fontFamily="JetBrains Mono, monospace">PostgreSQL 16</text>

            <rect x="448" y="154" width="142" height="68" rx="6" fill="#FFFBEB" stroke="#D97706" />
            <text x="519" y="184" textAnchor="middle" fill="#0F172A" fontSize="13" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">RabbitMQ</text>
            <text x="519" y="202" textAnchor="middle" fill="#92400E" fontSize="10" fontFamily="JetBrains Mono, monospace">order.created + DLQ</text>

            <rect x="654" y="154" width="176" height="68" rx="6" fill="#FFFFFF" stroke="#CBD5E1" />
            <text x="742" y="184" textAnchor="middle" fill="#0F172A" fontSize="13" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">notification-service</text>
            <text x="742" y="202" textAnchor="middle" fill="#64748B" fontSize="11" fontFamily="JetBrains Mono, monospace">Python Worker · Retry x3</text>

            <rect x="654" y="28" width="246" height="58" rx="6" fill="#F8FAFC" stroke="#CBD5E1" />
            <text x="777" y="54" textAnchor="middle" fill="#0F172A" fontSize="12" fontWeight="600" fontFamily="Plus Jakarta Sans, sans-serif">Prometheus · Grafana · Jaeger</text>
            <text x="777" y="70" textAnchor="middle" fill="#64748B" fontSize="10" fontFamily="JetBrains Mono, monospace">/metrics · /health · /ready · OTel</text>

            {/* Connectors */}
            <line x1="156" y1="112" x2="218" y2="68" stroke="#64748B" strokeWidth="1.4" markerEnd="url(#arrow)" />
            <line x1="156" y1="142" x2="218" y2="184" stroke="#64748B" strokeWidth="1.4" markerEnd="url(#arrow)" />
            <line x1="384" y1="58" x2="446" y2="58" stroke="#64748B" strokeWidth="1.4" markerEnd="url(#arrow)" />
            <line x1="302" y1="154" x2="302" y2="98" stroke="#64748B" strokeWidth="1.2" strokeDasharray="4 3" markerEnd="url(#arrow)" />
            <line x1="384" y1="188" x2="446" y2="188" stroke="#2563EB" strokeWidth="1.6" markerEnd="url(#arrow)" />
            <line x1="590" y1="188" x2="652" y2="188" stroke="#D97706" strokeWidth="1.6" markerEnd="url(#arrow)" />
          </svg>
        </div>
      </section>

      {/* Runbook Tabs */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
            {BLUEPRINT_SECTIONS.map((section) => (
              <button
                key={section.id}
                type="button"
                onClick={() => setActiveId(section.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  activeId === section.id
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {section.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => handleCopy(activeSection.code, activeSection.id)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            {copiedId === activeSection.id ? (
              <Check className="w-3.5 h-3.5 text-[#16A34A]" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            {copiedId === activeSection.id ? 'Copied' : 'Copy snippet'}
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <p className="text-sm text-slate-600">{activeSection.description}</p>
            <span className="text-xs font-mono text-slate-500 shrink-0">{activeSection.filePath}</span>
          </div>
          <pre className="p-5 bg-[#0F172A] text-slate-200 font-mono text-xs leading-relaxed overflow-x-auto">
            {activeSection.code}
          </pre>
        </div>
      </section>

      {/* Monorepo Directory Index */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Repository Contents</h2>
        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100">
          {REPO_TREE.map((item) => (
            <div key={item.path} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-baseline justify-between gap-2">
              <span className="font-mono text-xs font-medium text-slate-900 shrink-0">{item.path}</span>
              <span className="text-sm text-slate-600 sm:text-right">{item.detail}</span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
