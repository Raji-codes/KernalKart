import { useState } from 'react';
import {
  Play,
  Square,
  RotateCcw,
  AlertTriangle,
  ArrowRight,
  Copy,
  Check,
  Search,
} from 'lucide-react';
import { PlatformSnapshot, ServiceHealth } from '../types';
import {
  computeP95,
  deriveServicesHealth,
  formatPrometheusMetrics,
} from '../lib/platformEngine';

interface SystemHealthViewProps {
  snapshot: PlatformSnapshot;
  logFilterQuery: string;
  onLogFilterChange: (q: string) => void;
  onToggleWorker: () => void;
  onSendDemoOrder: (poison: boolean) => void;
  onRedriveDlq: () => void;
  onResetDemo: () => void;
}

function readinessTextColor(readiness: ServiceHealth['readiness']): string {
  if (readiness === 'READY') return 'text-[#16A34A]';
  if (readiness === 'DEGRADED') return 'text-[#D97706]';
  return 'text-[#DC2626]';
}

export function SystemHealthView({
  snapshot,
  logFilterQuery,
  onLogFilterChange,
  onToggleWorker,
  onSendDemoOrder,
  onRedriveDlq,
  onResetDemo,
}: SystemHealthViewProps) {
  const [inspectTab, setInspectTab] = useState<'logs' | 'metrics'>('logs');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [copiedMetrics, setCopiedMetrics] = useState(false);

  const services = deriveServicesHealth(snapshot);
  const p95 = computeP95(snapshot.metrics.latencySamplesMs);
  const errorRate =
    snapshot.metrics.requestsTotal > 0
      ? ((snapshot.metrics.errorsTotal / snapshot.metrics.requestsTotal) * 100).toFixed(2)
      : '0.00';

  const metricsText = formatPrometheusMetrics(snapshot);

  const filteredLogs = snapshot.logs.filter((entry) => {
    if (serviceFilter !== 'all' && entry.service !== serviceFilter) return false;
    if (!logFilterQuery.trim()) return true;
    const q = logFilterQuery.trim().toLowerCase();
    return (
      entry.correlationId.toLowerCase().includes(q) ||
      (entry.orderId && entry.orderId.toLowerCase().includes(q)) ||
      entry.message.toLowerCase().includes(q)
    );
  });

  const handleCopyMetrics = async () => {
    try {
      await navigator.clipboard.writeText(metricsText);
      setCopiedMetrics(true);
      window.setTimeout(() => setCopiedMetrics(false), 1600);
    } catch {
      // clipboard fallback ignored
    }
  };

  const workerPacketActive = snapshot.packets.some((p) => p.stage === 'worker');
  const queuePacketActive = snapshot.packets.some((p) => p.stage === 'queue');
  const dlqPacketActive = snapshot.packets.some((p) => p.stage === 'dlq');

  return (
    <div className="space-y-10 pb-20">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-slate-200 pb-6">
        <div>
          <p className="text-xs font-medium text-slate-500">
            {snapshot.apiMode === 'LIVE_API'
              ? 'Telemetry source: Live backend probes'
              : 'Telemetry source: Standalone local simulation (docker compose not detected)'}
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 mt-1">
            System Health & Queue Resilience
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset state
          </button>
          <button
            type="button"
            onClick={onToggleWorker}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              snapshot.workerRunning
                ? 'bg-slate-900 text-white hover:bg-[#DC2626]'
                : 'bg-[#16A34A] text-white hover:bg-emerald-700'
            }`}
          >
            {snapshot.workerRunning ? (
              <>
                <Square className="w-3.5 h-3.5" />
                Stop notification-service
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                Restart notification-service
              </>
            )}
          </button>
        </div>
      </div>

      {/* Top KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-6 bg-white border border-slate-200 rounded-lg px-6 py-5">
        <div>
          <div className="text-xs text-slate-500">Orders placed</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
            {snapshot.metrics.ordersPlacedTotal}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Confirmed</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#16A34A] mt-1">
            {snapshot.metrics.ordersConfirmedTotal}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Main queue depth</div>
          <div
            className={`text-2xl font-semibold font-mono tabular-nums mt-1 ${
              snapshot.mainQueue.length > 0 ? 'text-[#D97706]' : 'text-slate-900'
            }`}
          >
            {snapshot.mainQueue.length}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Retry / DLQ</div>
          <div
            className={`text-2xl font-semibold font-mono tabular-nums mt-1 ${
              snapshot.dlq.length > 0
                ? 'text-[#DC2626]'
                : snapshot.retryQueue.length > 0
                  ? 'text-[#D97706]'
                  : 'text-slate-900'
            }`}
          >
            {snapshot.retryQueue.length} / {snapshot.dlq.length}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">p95 latency / Error</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
            {p95}ms <span className="text-sm font-normal text-slate-400">· {errorRate}%</span>
          </div>
        </div>
      </div>

      {/* Interactive Event Queue Flow + Resilience Controls */}
      <section className="bg-white border border-slate-200 rounded-lg p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Event Queue Flow & Failure Demo</h2>
            <p className="text-sm text-slate-600 mt-0.5">
              Stop <span className="font-mono text-xs">notification-service</span> mid-checkout, place orders to prove zero data loss, then restart to drain the backlog.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onSendDemoOrder(false)}
              className="px-3.5 py-2 text-xs font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              Simulate checkout
            </button>
            <button
              type="button"
              onClick={() => onSendDemoOrder(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#DC2626] bg-white border border-red-200 hover:bg-red-50 rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Inject poison event
            </button>
            {snapshot.dlq.length > 0 && (
              <button
                type="button"
                onClick={onRedriveDlq}
                className="px-3.5 py-2 text-xs font-medium text-slate-900 bg-amber-50 border border-amber-300 hover:bg-amber-100 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Redrive DLQ ({snapshot.dlq.length})
              </button>
            )}
          </div>
        </div>

        {/* Clean Pipeline Diagram */}
        <div className="grid grid-cols-1 lg:grid-cols-11 items-center gap-3 pt-2">
          <div className="lg:col-span-2 border border-slate-200 rounded-md p-4 bg-slate-50/70">
            <div className="text-xs text-slate-500">Step 1</div>
            <div className="text-sm font-semibold text-slate-900 mt-1">product-service</div>
            <div className="text-xs font-mono text-slate-500 mt-1">GET /api/products</div>
            <div className="text-xs text-[#16A34A] font-medium mt-2">UP · READY</div>
          </div>

          <div className="hidden lg:flex justify-center text-slate-400">
            <ArrowRight className="w-4 h-4" />
          </div>

          <div className="lg:col-span-2 border border-slate-200 rounded-md p-4 bg-slate-50/70">
            <div className="text-xs text-slate-500">Step 2</div>
            <div className="text-sm font-semibold text-slate-900 mt-1">order-service</div>
            <div className="text-xs font-mono text-slate-500 mt-1">POST /api/orders</div>
            <div className="text-xs text-[#16A34A] font-medium mt-2">PENDING saved</div>
          </div>

          <div className="hidden lg:flex justify-center text-slate-400">
            <ArrowRight className={`w-4 h-4 ${queuePacketActive ? 'text-[#2563EB]' : ''}`} />
          </div>

          <div
            className={`lg:col-span-2 border rounded-md p-4 transition-colors ${
              snapshot.mainQueue.length > 0
                ? 'border-amber-300 bg-amber-50/40'
                : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <div className="text-xs text-slate-500">Step 3</div>
            <div className="text-sm font-semibold text-slate-900 mt-1">RabbitMQ</div>
            <div className="text-xs font-mono text-slate-500 mt-1">order.created</div>
            <div
              className={`text-xs font-mono font-medium tabular-nums mt-2 ${
                snapshot.mainQueue.length > 0 ? 'text-[#D97706]' : 'text-slate-600'
              }`}
            >
              {snapshot.mainQueue.length} queued · {snapshot.retryQueue.length} retry
            </div>
          </div>

          <div className="hidden lg:flex justify-center text-slate-400">
            <ArrowRight className={`w-4 h-4 ${workerPacketActive ? 'text-[#16A34A]' : ''}`} />
          </div>

          <div
            className={`lg:col-span-2 border rounded-md p-4 transition-colors ${
              !snapshot.workerRunning
                ? 'border-red-300 bg-red-50/50'
                : dlqPacketActive
                  ? 'border-amber-300 bg-amber-50/40'
                  : 'border-slate-200 bg-slate-50/70'
            }`}
          >
            <div className="text-xs text-slate-500">Step 4</div>
            <div className="text-sm font-semibold text-slate-900 mt-1">notification-service</div>
            <div className="text-xs font-mono text-slate-500 mt-1">Email ACK worker</div>
            <div
              className={`text-xs font-medium mt-2 ${
                snapshot.workerRunning ? 'text-[#16A34A]' : 'text-[#DC2626]'
              }`}
            >
              {snapshot.workerRunning ? 'UP · Consuming' : 'DOWN · Paused'}
            </div>
          </div>
        </div>

        {/* DLQ Branch Notice */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-slate-100 text-xs">
          <div className="text-slate-600">
            Dead-Letter Exchange: <span className="font-mono text-slate-800">order.dlx</span>
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            Queue: <span className="font-mono text-slate-800">order.created.dlq</span>
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            Max retries: <span className="font-mono tabular-nums">3</span>
          </div>
          <div
            className={`font-mono tabular-nums font-medium ${
              snapshot.dlq.length > 0 ? 'text-[#DC2626]' : 'text-slate-600'
            }`}
          >
            DLQ depth: {snapshot.dlq.length}
            {snapshot.dlq.length > 0 ? ' — Alert: RabbitMQDeadLetterMessages firing' : ' — Nominal'}
          </div>
        </div>
      </section>

      {/* Services Readiness Table */}
      <section className="space-y-4">
        <h2 className="text-base font-semibold text-slate-900">Service Readiness & Probes</h2>
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-5">Service</th>
                  <th className="py-3 px-4">Runtime</th>
                  <th className="py-3 px-4">Liveness (/health)</th>
                  <th className="py-3 px-4">Readiness (/ready)</th>
                  <th className="py-3 px-4 text-right">Replicas</th>
                  <th className="py-3 px-4 text-right">p95</th>
                  <th className="py-3 px-4 text-right">RPS</th>
                  <th className="py-3 px-5 text-right">CPU / Mem</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {services.map((svc) => (
                  <tr key={svc.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3.5 px-5 font-medium text-slate-900 whitespace-nowrap">
                      {svc.name}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-500 whitespace-nowrap">
                      {svc.runtime}
                    </td>
                    <td
                      className={`py-3.5 px-4 font-mono text-xs font-medium whitespace-nowrap ${
                        svc.liveness === 'UP' ? 'text-[#16A34A]' : 'text-[#DC2626]'
                      }`}
                    >
                      {svc.liveness}
                    </td>
                    <td
                      className={`py-3.5 px-4 font-mono text-xs font-medium whitespace-nowrap ${readinessTextColor(
                        svc.readiness
                      )}`}
                    >
                      {svc.readiness}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-right text-slate-700 whitespace-nowrap">
                      {svc.replicas}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-right text-slate-700 whitespace-nowrap">
                      {svc.p95LatencyMs > 0 ? `${svc.p95LatencyMs}ms` : '—'}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs tabular-nums text-right text-slate-700 whitespace-nowrap">
                      {svc.rps.toFixed(1)}
                    </td>
                    <td className="py-3.5 px-5 font-mono text-xs tabular-nums text-right text-slate-600 whitespace-nowrap">
                      {svc.cpuPct}% · {svc.memoryMb}MB
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Structured Logs & Prometheus Metrics Inspector */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md w-fit">
            <button
              type="button"
              onClick={() => setInspectTab('logs')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                inspectTab === 'logs' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Structured JSON Logs
            </button>
            <button
              type="button"
              onClick={() => setInspectTab('metrics')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap ${
                inspectTab === 'metrics' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Prometheus /metrics
            </button>
          </div>

          {inspectTab === 'logs' ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={logFilterQuery}
                  onChange={(e) => onLogFilterChange(e.target.value)}
                  placeholder="Filter by order_id or correlation_id"
                  className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md w-64 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                />
              </div>
              <select
                value={serviceFilter}
                onChange={(e) => setServiceFilter(e.target.value)}
                aria-label="Filter logs by service"
                className="px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              >
                <option value="all">All services</option>
                <option value="product-service">product-service</option>
                <option value="order-service">order-service</option>
                <option value="rabbitmq">rabbitmq</option>
                <option value="notification-service">notification-service</option>
              </select>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleCopyMetrics}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 w-fit"
            >
              {copiedMetrics ? <Check className="w-3.5 h-3.5 text-[#16A34A]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedMetrics ? 'Copied' : 'Copy exposition'}
            </button>
          )}
        </div>

        <div className="bg-[#0F172A] text-slate-200 rounded-lg border border-slate-800 overflow-hidden">
          {inspectTab === 'logs' ? (
            <div className="max-h-80 overflow-y-auto divide-y divide-slate-800/80 font-mono text-xs">
              {filteredLogs.length === 0 ? (
                <div className="p-6 text-slate-400">No log entries match your filter.</div>
              ) : (
                filteredLogs.map((log) => (
                  <div key={log.id} className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-baseline gap-x-3 gap-y-1 hover:bg-slate-900/80">
                    <span className="text-slate-500 shrink-0 tabular-nums">
                      {new Date(log.timestamp).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </span>
                    <span
                      className={`shrink-0 font-medium ${
                        log.level === 'error'
                          ? 'text-red-400'
                          : log.level === 'warn'
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                      }`}
                    >
                      {log.level.toUpperCase()}
                    </span>
                    <span className="text-sky-300 shrink-0">{log.service}</span>
                    {log.orderId && (
                      <span className="text-slate-300 shrink-0">{log.orderId}</span>
                    )}
                    <span className="text-slate-400 shrink-0">{log.correlationId}</span>
                    <span className="text-slate-100 break-words">{log.message}</span>
                  </div>
                ))
              )}
            </div>
          ) : (
            <pre className="p-5 overflow-x-auto font-mono text-xs leading-relaxed text-slate-200">
              {metricsText}
            </pre>
          )}
        </div>
      </section>
    </div>
  );
}
