import { FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Lock,
  Play,
  Square,
  AlertTriangle,
  LogOut,
  ArrowLeft,
  Copy,
  Check,
} from 'lucide-react';
import { formatINR } from '../data/catalog';

interface AdminConsoleViewProps {
  onReturnToStore: () => void;
}

interface TelemetryService {
  name: string;
  runtime: string;
  liveness: 'UP' | 'DOWN';
  readiness: 'READY' | 'DEGRADED' | 'NOT_READY';
  replicas: string;
  p95Ms: number;
  rps: number;
}

interface TelemetryEvent {
  id: string;
  correlationId: string;
  productName: string;
  totalAmount: number;
  city: string;
  paymentMethod: string;
  status: 'PENDING' | 'RETRYING' | 'CONFIRMED' | 'DLQ';
  attempts: number;
  createdAt: string;
  lastError?: string;
}

interface TelemetryLog {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  service: string;
  correlationId: string;
  orderId?: string;
  message: string;
}

interface TelemetryPayload {
  workerRunning: boolean;
  mainQueueDepth: number;
  retryQueueDepth: number;
  dlqDepth: number;
  ordersPlacedTotal: number;
  ordersConfirmedTotal: number;
  requestsTotal: number;
  errorsTotal: number;
  errorRatePct: number;
  p95LatencyMs: number;
  events: TelemetryEvent[];
  logs: TelemetryLog[];
  prometheusMetrics: string;
  services: TelemetryService[];
}

interface AuthStatus {
  configured: boolean;
  needsClaim: boolean;
  source: 'env' | 'claimed' | 'none';
  authenticated: boolean;
}

export function AdminConsoleView({ onReturnToStore }: AdminConsoleViewProps) {
  // Token held strictly in React memory — never stored in localStorage/sessionStorage
  const [token, setToken] = useState<string | null>(null);
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [telemetry, setTelemetry] = useState<TelemetryPayload | null>(null);
  const [inspectTab, setInspectTab] = useState<'events' | 'logs' | 'metrics' | 'infra'>('events');
  const [logSearch, setLogSearch] = useState('');
  const [copied, setCopied] = useState(false);

  const checkStatus = useCallback(async (currentToken: string | null) => {
    try {
      const res = await fetch('/api/admin/status', {
        headers: currentToken ? { Authorization: `Bearer ${currentToken}` } : {},
      });
      if (!res.ok) return;
      const data = (await res.json()) as AuthStatus;
      setAuthStatus(data);
      if (currentToken && !data.authenticated) {
        setToken(null);
      }
    } catch {
      // backend unreachable
    }
  }, []);

  useEffect(() => {
    checkStatus(token);
  }, [token, checkStatus]);

  const fetchTelemetry = useCallback(async () => {
    if (!token) return;
    try {
      const res = await fetch('/api/admin/telemetry', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        setToken(null);
        setTelemetry(null);
        return;
      }
      if (!res.ok) return;
      setTelemetry((await res.json()) as TelemetryPayload);
    } catch {
      // ignore transient poll error
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    fetchTelemetry();
    const id = window.setInterval(fetchTelemetry, 1200);
    return () => window.clearInterval(id);
  }, [token, fetchTelemetry]);

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setSubmitting(true);
    const endpoint = authStatus?.needsClaim ? '/api/admin/claim' : '/api/admin/login';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data?.error || 'Authentication failed');
      } else {
        setToken(data.token);
        setPasscode('');
      }
    } catch {
      setAuthError('Unable to reach authentication server');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (token) {
      await fetch('/api/admin/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    }
    setToken(null);
    setTelemetry(null);
  };

  const handleToggleWorker = async () => {
    if (!token || !telemetry) return;
    await fetch('/api/admin/worker', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ running: !telemetry.workerRunning }),
    });
    fetchTelemetry();
  };

  const handleSimulate = async (poison: boolean) => {
    if (!token) return;
    await fetch('/api/admin/simulate', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ poison }),
    });
    fetchTelemetry();
  };

  const handleRedrive = async () => {
    if (!token) return;
    await fetch('/api/admin/dlq/redrive', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
    fetchTelemetry();
  };

  const handleCopyMetrics = async () => {
    if (!telemetry) return;
    try {
      await navigator.clipboard.writeText(telemetry.prometheusMetrics);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  // Unauthenticated gate (Claim on first run or Sign In)
  if (!token) {
    const needsClaim = authStatus?.needsClaim ?? false;
    return (
      <div className="max-w-md mx-auto py-16 space-y-6">
        <button
          type="button"
          onClick={onReturnToStore}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to KernelKart store
        </button>

        <div className="bg-white border border-slate-200 rounded-lg p-7 space-y-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-500">
              <Lock className="w-3.5 h-3.5" />
              Protected Operations Console
            </div>
            <h1 className="text-xl font-semibold text-slate-900">
              {needsClaim ? 'Set Admin Passcode' : 'Admin Sign In'}
            </h1>
            <p className="text-xs text-slate-600 leading-relaxed">
              {needsClaim
                ? 'No admin passcode is configured yet. Create a passcode (min 8 characters) to lock this developer and monitoring console.'
                : 'Enter the admin passcode to access live service health, queue controls, logs, and metrics.'}
            </p>
          </div>

          {authError && (
            <div className="px-3 py-2 text-xs text-[#DC2626] bg-red-50 border border-red-200 rounded-md">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="admin-passcode" className="block text-xs font-medium text-slate-700">
                Passcode
              </label>
              <input
                id="admin-passcode"
                type="password"
                required
                minLength={needsClaim ? 8 : 1}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder={needsClaim ? 'Minimum 8 characters' : 'Enter admin passcode'}
                className="w-full px-3 py-2 text-sm border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-2.5 px-4 text-sm font-medium text-white bg-slate-900 hover:bg-[#2563EB] rounded-md transition-colors disabled:opacity-60"
            >
              {submitting
                ? 'Verifying...'
                : needsClaim
                  ? 'Set Passcode & Open Console'
                  : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredLogs = (telemetry?.logs ?? []).filter((entry) => {
    if (!logSearch.trim()) return true;
    const q = logSearch.trim().toLowerCase();
    return (
      entry.correlationId.toLowerCase().includes(q) ||
      (entry.orderId && entry.orderId.toLowerCase().includes(q)) ||
      entry.service.toLowerCase().includes(q) ||
      entry.message.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-slate-200 pb-6">
        <div className="space-y-1">
          <button
            type="button"
            onClick={onReturnToStore}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-900 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to storefront
          </button>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Admin & Developer Console
          </h1>
          <p className="text-xs text-slate-500">
            Microservices telemetry, RabbitMQ queue resilience controls, Prometheus metrics, and GitOps blueprints.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {telemetry && (
            <>
              <button
                type="button"
                onClick={handleToggleWorker}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  telemetry.workerRunning
                    ? 'bg-slate-900 text-white hover:bg-[#DC2626]'
                    : 'bg-[#16A34A] text-white hover:bg-emerald-700'
                }`}
              >
                {telemetry.workerRunning ? (
                  <>
                    <Square className="w-3.5 h-3.5" />
                    Pause notification worker
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5" />
                    Restart notification worker
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => handleSimulate(false)}
                className="px-3.5 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
              >
                Simulate order event
              </button>
              <button
                type="button"
                onClick={() => handleSimulate(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#DC2626] bg-white border border-red-200 hover:bg-red-50 rounded-md transition-colors whitespace-nowrap"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                Inject poison event
              </button>
              {telemetry.dlqDepth > 0 && (
                <button
                  type="button"
                  onClick={handleRedrive}
                  className="px-3.5 py-2 text-xs font-medium text-slate-900 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-md transition-colors whitespace-nowrap"
                >
                  Redrive DLQ ({telemetry.dlqDepth})
                </button>
              )}
            </>
          )}
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-600 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {telemetry && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-6 bg-white border border-slate-200 rounded-lg px-6 py-5">
            <div>
              <div className="text-xs text-slate-500">Orders placed</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                {telemetry.ordersPlacedTotal}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Confirmed</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-[#16A34A] mt-1">
                {telemetry.ordersConfirmedTotal}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Queue depth</div>
              <div className={`text-2xl font-semibold font-mono tabular-nums mt-1 ${telemetry.mainQueueDepth > 0 ? 'text-[#D97706]' : 'text-slate-900'}`}>
                {telemetry.mainQueueDepth}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">Retry / DLQ</div>
              <div className={`text-2xl font-semibold font-mono tabular-nums mt-1 ${telemetry.dlqDepth > 0 ? 'text-[#DC2626]' : 'text-slate-900'}`}>
                {telemetry.retryQueueDepth} / {telemetry.dlqDepth}
              </div>
            </div>
            <div>
              <div className="text-xs text-slate-500">p95 / Error rate</div>
              <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
                {telemetry.p95LatencyMs}ms <span className="text-sm font-normal text-slate-400">· {telemetry.errorRatePct}%</span>
              </div>
            </div>
          </div>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-900">Service Health & Probes</h2>
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                    <th className="py-3 px-5">Service</th>
                    <th className="py-3 px-4">Runtime</th>
                    <th className="py-3 px-4">Liveness</th>
                    <th className="py-3 px-4">Readiness</th>
                    <th className="py-3 px-4 text-right">Replicas</th>
                    <th className="py-3 px-4 text-right">p95</th>
                    <th className="py-3 px-5 text-right">RPS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {telemetry.services.map((svc) => (
                    <tr key={svc.name}>
                      <td className="py-3 px-5 font-medium text-slate-900 whitespace-nowrap">{svc.name}</td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">{svc.runtime}</td>
                      <td className={`py-3 px-4 font-mono text-xs font-medium ${svc.liveness === 'UP' ? 'text-[#16A34A]' : 'text-[#DC2626]'}`}>
                        {svc.liveness}
                      </td>
                      <td className={`py-3 px-4 font-mono text-xs font-medium ${svc.readiness === 'READY' ? 'text-[#16A34A]' : svc.readiness === 'DEGRADED' ? 'text-[#D97706]' : 'text-[#DC2626]'}`}>
                        {svc.readiness}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-right text-slate-700">{svc.replicas}</td>
                      <td className="py-3 px-4 font-mono text-xs tabular-nums text-right text-slate-700">{svc.p95Ms > 0 ? `${svc.p95Ms}ms` : '—'}</td>
                      <td className="py-3 px-5 font-mono text-xs tabular-nums text-right text-slate-700">{svc.rps.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                {(['events', 'logs', 'metrics', 'infra'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setInspectTab(tab)}
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors capitalize whitespace-nowrap ${
                      inspectTab === tab ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab === 'infra' ? 'Repo & GitOps' : tab}
                  </button>
                ))}
              </div>

              {inspectTab === 'logs' && (
                <input
                  type="text"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder="Filter order_id or correlation_id..."
                  className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md w-60 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              )}

              {inspectTab === 'metrics' && (
                <button
                  type="button"
                  onClick={handleCopyMetrics}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-md text-slate-700 hover:bg-slate-50"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              )}
            </div>

            {inspectTab === 'events' && (
              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                      <th className="py-3 px-5">Order ID</th>
                      <th className="py-3 px-4">Correlation ID</th>
                      <th className="py-3 px-4">Product</th>
                      <th className="py-3 px-4">Amount</th>
                      <th className="py-3 px-4">Attempts</th>
                      <th className="py-3 px-5">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {telemetry.events.map((ev) => (
                      <tr key={`${ev.id}-${ev.correlationId}`}>
                        <td className="py-3 px-5 font-mono text-xs font-medium text-slate-900">{ev.id}</td>
                        <td className="py-3 px-4 font-mono text-xs text-[#2563EB]">{ev.correlationId}</td>
                        <td className="py-3 px-4 text-xs text-slate-700">{ev.productName}</td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums">{formatINR(ev.totalAmount)}</td>
                        <td className="py-3 px-4 font-mono text-xs tabular-nums">{ev.attempts} / 3</td>
                        <td className={`py-3 px-5 text-xs font-semibold ${ev.status === 'CONFIRMED' ? 'text-[#16A34A]' : ev.status === 'DLQ' ? 'text-[#DC2626]' : 'text-[#D97706]'}`}>
                          {ev.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {inspectTab === 'logs' && (
              <div className="bg-[#0F172A] text-slate-200 rounded-lg max-h-80 overflow-y-auto divide-y divide-slate-800/80 font-mono text-xs">
                {filteredLogs.map((log) => (
                  <div key={log.id} className="px-4 py-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <span className="text-slate-500 tabular-nums">
                      {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                    </span>
                    <span className={log.level === 'error' ? 'text-red-400' : log.level === 'warn' ? 'text-amber-400' : 'text-emerald-400'}>
                      {log.level.toUpperCase()}
                    </span>
                    <span className="text-sky-300">{log.service}</span>
                    {log.orderId && <span className="text-slate-300">{log.orderId}</span>}
                    <span className="text-slate-400">{log.correlationId}</span>
                    <span className="text-slate-100">{log.message}</span>
                  </div>
                ))}
              </div>
            )}

            {inspectTab === 'metrics' && (
              <pre className="bg-[#0F172A] text-slate-200 rounded-lg p-5 font-mono text-xs leading-relaxed overflow-x-auto">
                {telemetry.prometheusMetrics}
              </pre>
            )}

            {inspectTab === 'infra' && (
              <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
                {[
                  ['services/product-service/', 'Node.js + Express + TS · PostgreSQL + in-memory fallback · /health /ready /metrics'],
                  ['services/order-service/', 'Python FastAPI · PostgreSQL · RabbitMQ publisher (order.created)'],
                  ['services/notification-service/', 'Python AMQP worker · Retry x3 + Dead-Letter Queue (order.created.dlq)'],
                  ['docker-compose.yml', 'Full stack with Postgres x2, RabbitMQ, Prometheus, Grafana, Jaeger'],
                  ['.github/workflows/', 'Path-filtered CI/CD with Gitleaks, Trivy CRITICAL gate, GHCR push'],
                  ['deploy/helm/ & deploy/argocd/', 'Helm charts with HPA/Probes + NGINX Ingress + Argo CD self-healing'],
                  ['observability/ & tests/', 'Prometheus alerts, Grafana dashboard JSON, k6 load test script'],
                ].map(([pathLabel, desc]) => (
                  <div key={pathLabel} className="px-5 py-3.5 flex flex-col sm:flex-row sm:justify-between gap-1">
                    <span className="font-mono font-medium text-slate-900">{pathLabel}</span>
                    <span className="text-slate-600">{desc}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
