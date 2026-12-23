import { useState } from 'react';
import { ArrowRight, X, Package } from 'lucide-react';
import { CustomerOrder, OrderStatus } from '../types';
import { formatINR } from '../data/catalog';

interface OrdersViewProps {
  orders: CustomerOrder[];
  onShopNow: () => void;
}

function statusClass(status: OrderStatus): string {
  switch (status) {
    case 'Delivered':
    case 'Confirmed':
      return 'text-[#16A34A]';
    case 'Shipped':
      return 'text-[#2563EB]';
    case 'Preparing Dispatch':
      return 'text-[#D97706]';
    case 'Order Placed':
      return 'text-slate-700';
  }
}

export function OrdersView({ orders, onShopNow }: OrdersViewProps) {
  const [selectedOrder, setSelectedOrder] = useState<CustomerOrder | null>(null);

  return (
    <div className="space-y-8 pb-24">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Your Orders</h1>
        <p className="text-sm text-slate-600 mt-1">
          Review your placed orders, item details, and Cash on Delivery summaries.
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg py-16 px-6 text-center space-y-4">
          <Package className="w-8 h-8 text-slate-300 mx-auto stroke-[1.5]" />
          <p className="text-sm font-medium text-slate-900">You haven’t placed any orders yet</p>
          <p className="text-xs text-slate-500">
            Once you check out, your receipts and delivery tracking will appear here.
          </p>
          <button
            type="button"
            onClick={onShopNow}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors"
          >
            Shop gadgets
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 bg-slate-50/70">
                  <th className="py-3.5 px-5">Order ID</th>
                  <th className="py-3.5 px-4">Date</th>
                  <th className="py-3.5 px-4">Items</th>
                  <th className="py-3.5 px-4">Delivering To</th>
                  <th className="py-3.5 px-4">Payment</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {orders.map((order) => {
                  const itemSummary =
                    order.items.length === 1
                      ? `${order.items[0].name}${order.items[0].quantity > 1 ? ` × ${order.items[0].quantity}` : ''}`
                      : `${order.items[0].name} + ${order.items.length - 1} more`;
                  return (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrder(order)}
                      className="hover:bg-slate-50 cursor-pointer transition-colors"
                    >
                      <td className="py-4 px-5 font-mono font-medium text-slate-900 tabular-nums whitespace-nowrap">
                        {order.id}
                      </td>
                      <td className="py-4 px-4 text-xs text-slate-500 whitespace-nowrap tabular-nums">
                        {new Date(order.createdAt).toLocaleDateString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </td>
                      <td className="py-4 px-4 text-slate-800 whitespace-nowrap">{itemSummary}</td>
                      <td className="py-4 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {order.city} — {order.pinCode}
                      </td>
                      <td className="py-4 px-4 text-xs text-slate-600 whitespace-nowrap">
                        {order.paymentMethod === 'COD' ? 'Cash on Delivery' : order.paymentMethod}
                      </td>
                      <td className={`py-4 px-4 text-xs font-semibold whitespace-nowrap ${statusClass(order.status)}`}>
                        {order.status}
                      </td>
                      <td className="py-4 px-5 text-right font-mono font-semibold tabular-nums text-slate-900 whitespace-nowrap">
                        {formatINR(order.totalAmount)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Order Receipt & Shipment Summary Drawer */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-[1px]">
          <button
            type="button"
            aria-label="Close order receipt"
            className="flex-1 cursor-default"
            onClick={() => setSelectedOrder(null)}
          />
          <aside className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col overflow-y-auto">
            <div className="sticky top-0 bg-white px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-slate-900 font-mono tabular-nums">
                  {selectedOrder.id}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Placed{' '}
                  {new Date(selectedOrder.createdAt).toLocaleDateString('en-IN', {
                    day: 'numeric',
                    month: 'long',
                    year: 'numeric',
                  })}
                </p>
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
              <div className="pb-5 border-b border-slate-100 space-y-1">
                <div className={`text-sm font-semibold ${statusClass(selectedOrder.status)}`}>
                  {selectedOrder.status}
                </div>
                <div className="text-xs text-slate-600">{selectedOrder.estimatedDelivery}</div>
                <div className="text-xs text-slate-500">Dispatched from {selectedOrder.dispatchHub}</div>
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-semibold text-slate-900">Items Ordered</h3>
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-md">
                  {selectedOrder.items.map((item) => (
                    <div key={item.productId} className="p-3.5 flex items-center justify-between gap-4 text-sm">
                      <div className="min-w-0">
                        <div className="font-medium text-slate-900 truncate">{item.name}</div>
                        <div className="text-xs text-slate-500">
                          Qty {item.quantity} · {formatINR(item.unitPrice)} each
                        </div>
                      </div>
                      <span className="font-mono font-medium tabular-nums text-slate-900 shrink-0">
                        {formatINR(item.unitPrice * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2 text-sm border-y border-slate-100 py-4">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatINR(selectedOrder.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Shipping</span>
                  <span className="text-slate-600 text-xs">Confirmed by PIN code</span>
                </div>
                <div className="flex justify-between text-xs text-slate-500">
                  <span>Included GST (18% CGST + SGST)</span>
                  <span className="font-mono tabular-nums">
                    {formatINR(Math.round((selectedOrder.totalAmount * 18) / 118))}
                  </span>
                </div>
                <div className="flex justify-between font-semibold text-slate-900 pt-2 border-t border-slate-100">
                  <span>Total Payable on Delivery</span>
                  <span className="font-mono tabular-nums">{formatINR(selectedOrder.totalAmount)}</span>
                </div>
              </div>

              <div className="space-y-2 text-xs text-slate-600">
                <div className="font-semibold text-slate-900">Shipping Address</div>
                <div>{selectedOrder.customerName}</div>
                <div>{selectedOrder.address}</div>
                <div>
                  {selectedOrder.city} — {selectedOrder.pinCode}
                </div>
                <div>{selectedOrder.phone}</div>
                <div>{selectedOrder.customerEmail}</div>
                {selectedOrder.gstin && (
                  <div className="pt-1 font-mono text-slate-700">GSTIN: {selectedOrder.gstin}</div>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
