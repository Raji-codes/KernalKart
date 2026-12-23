import { useEffect, useState } from 'react';
import { ActiveTab, OrderRecord, PlatformSnapshot, Product } from './types';
import { SEED_PRODUCTS } from './data/catalog';
import {
  createInitialSnapshot,
  createOrderState,
  loadPersistedSnapshot,
  probeLiveBackend,
  redriveDlq,
  saveSnapshot,
  tickWorker,
} from './lib/platformEngine';
import { StorefrontView } from './components/StorefrontView';
import { OrdersView } from './components/OrdersView';
import { SystemHealthView } from './components/SystemHealthView';
import { BlueprintsView } from './components/BlueprintsView';

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('storefront');
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [snapshot, setSnapshot] = useState<PlatformSnapshot>(() => loadPersistedSnapshot());
  const [lastPlacedOrderId, setLastPlacedOrderId] = useState<string | null>(null);
  const [logFilterQuery, setLogFilterQuery] = useState('');

  // Probe live backend gateway once on mount; remain in standalone mode when containers aren't running
  useEffect(() => {
    let cancelled = false;
    probeLiveBackend().then(({ mode, products: fetched }) => {
      if (cancelled) return;
      if (mode === 'LIVE_API' && fetched.length > 0) {
        setProducts(fetched);
      }
      setSnapshot((prev) => ({ ...prev, apiMode: mode }));
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist snapshot to localStorage for seamless standalone reload
  useEffect(() => {
    saveSnapshot(snapshot);
  }, [snapshot]);

  // Background RabbitMQ consumer worker loop (1s interval)
  useEffect(() => {
    const id = window.setInterval(() => {
      setSnapshot((prev) => tickWorker(prev));
    }, 900);
    return () => window.clearInterval(id);
  }, []);

  const handlePlaceOrder = (
    product: Product,
    options?: {
      email?: string;
      city?: string;
      paymentMethod?: 'UPI' | 'Card' | 'NetBanking' | 'COD';
      poison?: boolean;
    }
  ) => {
    setSnapshot((prev) => {
      const { next, order } = createOrderState(prev, product, options);
      setLastPlacedOrderId(order.id);
      return next;
    });
  };

  const handleSendDemoOrder = (poison: boolean) => {
    const randomProduct = products[Math.floor(Math.random() * products.length)] ?? SEED_PRODUCTS[0];
    handlePlaceOrder(randomProduct, {
      email: poison ? 'poison-test@kernalkart.in' : 'chaos@kernalkart.in',
      poison,
    });
  };

  const handleToggleWorker = () => {
    setSnapshot((prev) => {
      const nextRunning = !prev.workerRunning;
      const timestamp = new Date().toISOString();
      return {
        ...prev,
        workerRunning: nextRunning,
        logs: [
          {
            id: `log-${Date.now().toString(36)}`,
            timestamp,
            level: (nextRunning ? 'info' : 'warn') as 'info' | 'warn',
            service: 'notification-service' as const,
            correlationId: 'corr-worker-toggle',
            message: nextRunning
              ? 'notification-service restarted — resuming consumption of order.created'
              : 'notification-service stopped — incoming orders remain durably queued in RabbitMQ',
            meta: { queue_depth: prev.mainQueue.length },
          },
          ...prev.logs,
        ].slice(0, 120),
      };
    });
  };

  const handleRedriveDlq = () => {
    setSnapshot((prev) => redriveDlq(prev));
  };

  const handleResetDemo = () => {
    const fresh = createInitialSnapshot();
    setLastPlacedOrderId(null);
    setLogFilterQuery('');
    setSnapshot({ ...fresh, apiMode: snapshot.apiMode });
  };

  const handleInspectLogs = (correlationId: string) => {
    setLogFilterQuery(correlationId);
    setActiveTab('health');
  };

  const lastPlacedOrder: OrderRecord | null = lastPlacedOrderId
    ? snapshot.orders.find((o) => o.id === lastPlacedOrderId) ?? null
    : null;

  const navItems: Array<{ id: ActiveTab; label: string }> = [
    { id: 'storefront', label: 'Storefront' },
    { id: 'orders', label: 'Orders' },
    { id: 'health', label: 'System Health' },
    { id: 'blueprints', label: 'Blueprints' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F8F9FB] text-[#0F172A]">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('storefront')}
            className="text-lg font-semibold tracking-tight text-slate-900 font-display whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] rounded"
          >
            KernalKart
          </button>

          {/* Zone 2: Clean single-line text navigation */}
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 ${
                  activeTab === item.id
                    ? 'text-slate-900 border-[#2563EB]'
                    : 'text-slate-600 border-transparent hover:text-slate-900'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: Single primary action */}
          <button
            type="button"
            onClick={() => setActiveTab('health')}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-[#2563EB] rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Resilience Demo
          </button>
        </div>

        {/* Compact mobile navigation row */}
        <nav className="md:hidden border-t border-slate-100 px-4 flex items-center gap-5 overflow-x-auto h-11" aria-label="Mobile navigation">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`text-xs font-medium whitespace-nowrap shrink-0 py-1 border-b-2 ${
                activeTab === item.id
                  ? 'text-slate-900 border-[#2563EB]'
                  : 'text-slate-600 border-transparent'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1280px] w-full mx-auto px-6 pt-8">
        {activeTab === 'storefront' && (
          <StorefrontView
            products={products}
            apiMode={snapshot.apiMode}
            workerRunning={snapshot.workerRunning}
            lastPlacedOrder={lastPlacedOrder}
            onPlaceOrder={(p, options) => handlePlaceOrder(p, options)}
            onOpenHealth={() => setActiveTab('health')}
            onOpenOrders={() => setActiveTab('orders')}
            onDismissBanner={() => setLastPlacedOrderId(null)}
          />
        )}

        {activeTab === 'orders' && (
          <OrdersView
            orders={snapshot.orders}
            onGoToStorefront={() => setActiveTab('storefront')}
            onInspectLogs={handleInspectLogs}
          />
        )}

        {activeTab === 'health' && (
          <SystemHealthView
            snapshot={snapshot}
            logFilterQuery={logFilterQuery}
            onLogFilterChange={setLogFilterQuery}
            onToggleWorker={handleToggleWorker}
            onSendDemoOrder={handleSendDemoOrder}
            onRedriveDlq={handleRedriveDlq}
            onResetDemo={handleResetDemo}
          />
        )}

        {activeTab === 'blueprints' && <BlueprintsView />}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white">
        <div className="max-w-[1280px] mx-auto px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <span>KernalKart — India's Event-Driven Tech Gadgets Store</span>
          <div className="flex items-center gap-5">
            <button type="button" onClick={() => setActiveTab('blueprints')} className="hover:text-slate-900 transition-colors">
              Architecture
            </button>
            <button type="button" onClick={() => setActiveTab('health')} className="hover:text-slate-900 transition-colors">
              System Health
            </button>
            <button type="button" onClick={() => setActiveTab('orders')} className="hover:text-slate-900 transition-colors">
              Orders
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
