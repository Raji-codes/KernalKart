import { useState } from 'react';
import { X, ArrowRight } from 'lucide-react';
import { OrderRecord, OrderStatus } from '../types';
import { formatINR } from '../lib/platformEngine';

interface OrdersViewProps {
  orders: OrderRecord[];
  onGoToStorefront: () => void;
  onInspectLogs: (correlationId: string) => void;
}

const STATUS_FILTERS: Array<'ALL' | OrderStatus> = ['ALL', 'PENDING', 'RETRYING', 'CONFIRMED', 'DLQ'];

function statusColorClass(status: OrderStatus): string {
  switch (status) {
    case 'CONFIRMED':
      return 'text-[#16A34A]';
    case 'PENDING':
      return 'text-[#D97706]';
    case 'RETRYING':
      return 'text-[#D97706]';
    case 'DLQ':
      return 'text-[#DC2626]';
  }
}

export function OrdersView({ orders, onGoToStorefront, onInspectLogs }: OrdersViewProps) {
  const [filter, setFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  const filtered = filter === 'ALL' ? orders : orders.filter((o) => o.status === filter);
  const liveSelected = selectedOrder ? orders.find((o) => o.id === selectedOrder.id) ?? selectedOrder : null;

  const counts = {
    total: orders.length,
    confirmed: orders.filter((o) => o.status === 'CONFIRMED').length,
    pending: orders.filter((o) => o.status === 'PENDING' || o.status === 'RETRYING').length,
    dlq: orders.filter((o) => o.status === 'DLQ').length,
  };

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Order Tracker</h1>
          <p className="text-sm text-slate-600 mt-1">
            Follow each checkout from PENDING persistence to asynchronous CONFIRMED delivery.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md overflow-x-auto">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s}
              onClick={() => setFilter(s)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                filter === s ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Summary metrics strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 bg-white border border-slate-200 rounded-lg px-6 py-5">
        <div>
          <div className="text-xs text-slate-500">Total orders</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-slate-900 mt-1">
            {counts.total}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Confirmed</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#16A34A] mt-1">
            {counts.confirmed}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">In-flight / Retrying</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#D97706] mt-1">
            {counts.pending}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500">Dead-Letter Queue</div>
          <div className="text-2xl font-semibold font-mono tabular-nums text-[#DC2626] mt-1">
            {counts.dlq}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg py-16 px-6 text-center space-y-4">
          <p className="text-sm text-slate-600">No orders match the current status filter.</p>
          <button
            onClick={onGoToStorefront}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors"
          >
            Place an order
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3 px-5">Order ID</th>
                  <th className="py-3 px-4">Correlation ID</th>
                  <th className="py-3 px-4">Product</th>
                  <th className="py-3 px-4">Hub / Pay</th>
                  <th className="py-3 px-4 text-right">Amount (INR)</th>
                  <th className="py-3 px-4">Attempts</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filtered.map((order) => (
                  <tr
                    key={order.id}
                    onClick={() => setSelectedOrder(order)}
                    className="hover:bg-slate-50 cursor-pointer transition-colors"
                  >
                    <td className="py-3.5 px-5 font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                      {order.id}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-[#2563EB] whitespace-nowrap">
                      {order.correlationId}
                    </td>
                    <td className="py-3.5 px-4 text-slate-800 whitespace-nowrap">
                      {order.productName}
                      {order.poison && (
                        <span className="ml-2 text-xs text-[#DC2626]">(simulated error)</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 whitespace-nowrap">
                      {order.city || 'Bengaluru'} · {order.paymentMethod || 'UPI'}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-right text-slate-900 whitespace-nowrap">
                      {formatINR(order.totalAmount)}
                    </td>
                    <td className="py-3.5 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {order.attempts} / 3
                    </td>
                    <td className={`py-3.5 px-4 font-medium whitespace-nowrap ${statusColorClass(order.status)}`}>
                      {order.status}
                    </td>
                    <td className="py-3.5 px-5 text-right font-mono text-xs text-slate-500 tabular-nums whitespace-nowrap">
                      {new Date(order.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                        second: '2-digit',
                      })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Trace Detail Slide-over Drawer */}
      {liveSelected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/30 backdrop-blur-[1px]">
          <button
            type="button"
            aria-label="Close trace panel"
            className="flex-1 cursor-default"
            onClick={() => setSelectedOrder(null)}
          />
          <aside className="w-full max-w-lg bg-white h-full border-l border-slate-200 flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-semibold text-slate-900 font-mono tabular-nums">
                  {liveSelected.id}
                </h2>
                <p className="text-xs font-mono text-slate-500 mt-0.5">{liveSelected.correlationId}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedOrder(null)}
                aria-label="Close"
                className="p-1.5 text-slate-500 hover:text-slate-900 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              <div className="grid grid-cols-2 gap-4 pb-5 border-b border-slate-100 text-sm">
                <div>
                  <div className="text-xs text-slate-500">Product</div>
                  <div className="font-medium text-slate-900 mt-0.5">{liveSelected.productName}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Status</div>
                  <div className={`font-semibold mt-0.5 ${statusColorClass(liveSelected.status)}`}>
                    {liveSelected.status}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Recipient</div>
                  <div className="font-mono text-xs text-slate-700 mt-1">{liveSelected.customerEmail}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Total (Incl. GST)</div>
                  <div className="font-mono tabular-nums text-slate-900 mt-0.5">
                    {formatINR(liveSelected.totalAmount)} · {liveSelected.paymentMethod || 'UPI'}
                  </div>
                </div>
              </div>

              {liveSelected.lastError && (
                <div className="bg-red-50 border border-red-200 rounded-md px-4 py-3 text-xs text-[#DC2626]">
                  {liveSelected.lastError}
                </div>
              )}

              <div className="space-y-4">
                <div className="text-xs font-medium text-slate-900">
                  Distributed Trace Spans (OpenTelemetry hook)
                </div>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
                  {liveSelected.spans.map((span, idx) => (
                    <div key={`${span.service}-${idx}`} className="p-4 space-y-1.5">
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-sm font-medium text-slate-900">{span.service}</span>
                        <span
                          className={`text-xs font-mono tabular-nums ${
                            span.status === 'ok'
                              ? 'text-[#16A34A]'
                              : span.status === 'error'
                                ? 'text-[#DC2626]'
                                : 'text-[#D97706]'
                          }`}
                        >
                          {span.status.toUpperCase()}
                          {span.durationMs > 0 ? ` · ${span.durationMs}ms` : ''}
                        </span>
                      </div>
                      <div className="text-xs font-mono text-slate-600">{span.operation}</div>
                      <div className="text-xs text-slate-500">{span.detail}</div>
                    </div>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onInspectLogs(liveSelected.correlationId);
                  setSelectedOrder(null);
                }}
                className="w-full py-2.5 px-4 text-sm font-medium text-white bg-slate-900 hover:bg-[#2563EB] rounded-md transition-colors"
              >
                Filter JSON logs by {liveSelected.correlationId}
              </button>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
