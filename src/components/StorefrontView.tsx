import { useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import { OrderRecord, Product, ProductCategory } from '../types';
import { INDIAN_CITIES } from '../data/catalog';
import { formatINR } from '../lib/platformEngine';
import { ProductVisual } from './ProductVisual';

interface CheckoutOptions {
  email?: string;
  city?: string;
  paymentMethod?: 'UPI' | 'Card' | 'NetBanking' | 'COD';
}

interface StorefrontViewProps {
  products: Product[];
  apiMode: 'LIVE_API' | 'STANDALONE';
  workerRunning: boolean;
  lastPlacedOrder: OrderRecord | null;
  onPlaceOrder: (product: Product, options?: CheckoutOptions) => void;
  onOpenHealth: () => void;
  onOpenOrders: () => void;
  onDismissBanner: () => void;
}

const CATEGORIES: ProductCategory[] = [
  'All',
  'Networking',
  'Storage',
  'Peripherals',
  'Audio',
  'Power',
  'Compute',
];

const PAYMENT_METHODS: Array<'UPI' | 'Card' | 'NetBanking' | 'COD'> = [
  'UPI',
  'Card',
  'NetBanking',
  'COD',
];

export function StorefrontView({
  products,
  apiMode,
  workerRunning,
  lastPlacedOrder,
  onPlaceOrder,
  onOpenHealth,
  onOpenOrders,
  onDismissBanner,
}: StorefrontViewProps) {
  const [category, setCategory] = useState<ProductCategory>('All');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [checkoutEmail, setCheckoutEmail] = useState('orders@kernalkart.in');
  const [selectedCity, setSelectedCity] = useState<string>(INDIAN_CITIES[0]);
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'Card' | 'NetBanking' | 'COD'>('UPI');
  const [justOrderedId, setJustOrderedId] = useState<string | null>(null);

  const visibleProducts =
    category === 'All' ? products : products.filter((item) => item.category === category);

  const heroProduct = products[0];

  const handleQuickOrder = (product: Product, options?: CheckoutOptions) => {
    onPlaceOrder(product, options);
    setJustOrderedId(product.id);
    window.setTimeout(() => {
      setJustOrderedId((prev) => (prev === product.id ? null : prev));
    }, 1400);
  };

  return (
    <div className="space-y-16 pb-20">
      {/* Compact post-order confirmation strip */}
      {lastPlacedOrder && (
        <div className="bg-white border border-slate-200 rounded-lg px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-700">
            <span className="font-semibold text-slate-900 font-mono tabular-nums">
              {lastPlacedOrder.id}
            </span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span>{lastPlacedOrder.productName}</span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-slate-900">
              {formatINR(lastPlacedOrder.totalAmount)}
            </span>
            {lastPlacedOrder.city && (
              <>
                <span className="text-slate-300" aria-hidden="true">·</span>
                <span>{lastPlacedOrder.city}</span>
              </>
            )}
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span className="font-mono text-xs text-slate-500">{lastPlacedOrder.correlationId}</span>
            <span className="text-slate-300" aria-hidden="true">·</span>
            <span
              className={`font-medium ${
                lastPlacedOrder.status === 'CONFIRMED'
                  ? 'text-[#16A34A]'
                  : lastPlacedOrder.status === 'DLQ'
                    ? 'text-[#DC2626]'
                    : 'text-[#D97706]'
              }`}
            >
              {lastPlacedOrder.status}
              {!workerRunning && lastPlacedOrder.status === 'PENDING' && ' (held in queue)'}
            </span>
          </div>
          <div className="flex items-center gap-4 shrink-0">
            <button
              onClick={onOpenOrders}
              className="text-sm font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
            >
              Track order
            </button>
            <button
              onClick={onDismissBanner}
              aria-label="Dismiss order confirmation"
              className="text-slate-400 hover:text-slate-700 transition-colors p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Minimal Architectural Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch pt-2">
        <div className="lg:col-span-6 flex flex-col justify-between py-2">
          <div className="space-y-6">
            <p className="text-xs font-medium text-slate-500 tracking-wide">
              {apiMode === 'LIVE_API' ? 'Connected to live API gateway' : 'Standalone preview mode'}
              <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
              India (INR · GST inclusive)
            </p>
            <h1 className="text-[clamp(2.25rem,3.8vw,3.35rem)] font-semibold tracking-tight leading-[1.08] text-slate-900 text-balance max-w-xl">
              Precision tech gadgets. Resilient microservices across India.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-[54ch]">
              Built exclusively for networking, storage, audio, and homelab tech gadgets in India.
              Order in one click to trace live events from checkout through RabbitMQ and PostgreSQL.
            </p>
          </div>

          <div className="pt-8 space-y-8">
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#catalog"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Browse tech gadgets
                <ArrowRight className="w-4 h-4" />
              </a>
              <button
                onClick={onOpenHealth}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Inspect system health
              </button>
            </div>

            <div className="grid grid-cols-3 gap-6 pt-6 border-t border-slate-200">
              <div>
                <div className="text-xs text-slate-500">Dispatch Hubs</div>
                <div className="text-sm font-medium text-slate-900 mt-1">Bengaluru · Mumbai</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Payments</div>
                <div className="text-sm font-medium text-slate-900 mt-1">UPI · Cards · COD</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Observability</div>
                <div className="text-sm font-medium text-slate-900 mt-1">Prometheus · Jaeger</div>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          {heroProduct && (
            <div className="h-full min-h-[300px] rounded-lg overflow-hidden bg-[#ECEFF3] border border-slate-200 relative group">
              <img
                src={heroProduct.imageUrl}
                alt={heroProduct.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/75 via-slate-950/35 to-transparent p-6 flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs text-slate-200">Featured gadget · {heroProduct.sku}</div>
                  <div className="text-lg font-semibold text-white mt-0.5">{heroProduct.name}</div>
                </div>
                <button
                  onClick={() => handleQuickOrder(heroProduct)}
                  className="px-4 py-2 text-xs font-medium text-slate-950 bg-white hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums"
                >
                  Order {formatINR(heroProduct.price)}
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Catalog Grid Section */}
      <section id="catalog" className="space-y-8 scroll-mt-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-slate-200 pb-6">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Tech Gadgets Catalog</h2>
            <p className="text-sm text-slate-600 mt-1">
              8 curated tech gadgets priced in INR (inclusive of 18% GST) with free Pan-India shipping.
            </p>
          </div>

          <div
            className="flex items-center gap-1 overflow-x-auto p-1 bg-slate-100 rounded-md"
            role="tablist"
            aria-label="Filter gadgets by category"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                role="tab"
                aria-selected={category === cat}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  category === cat
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
          {visibleProducts.map((product) => {
            const ordered = justOrderedId === product.id;
            return (
              <article
                key={product.id}
                className="group flex flex-col bg-white border border-slate-200 rounded-lg overflow-hidden transition-transform duration-200 hover:-translate-y-0.5"
              >
                <button
                  type="button"
                  onClick={() => setSelectedProduct(product)}
                  className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-inset"
                >
                  <ProductVisual product={product} />
                </button>

                <div className="p-4 flex flex-col flex-1 justify-between gap-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{product.category}</span>
                      <span className="font-mono tabular-nums">{product.stock} in stock</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedProduct(product)}
                      className="text-left block w-full focus-visible:outline-none"
                    >
                      <h3 className="text-[15px] font-semibold text-slate-900 group-hover:text-[#2563EB] transition-colors truncate">
                        {product.name}
                      </h3>
                    </button>
                    <p className="text-xs text-slate-500 font-mono">{product.sku}</p>
                  </div>

                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
                    <div>
                      <span className="text-[15px] font-semibold text-slate-900 font-mono tabular-nums block">
                        {formatINR(product.price)}
                      </span>
                      <span className="text-[11px] text-slate-500">Incl. GST</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleQuickOrder(product)}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                        ordered
                          ? 'bg-[#16A34A] text-white'
                          : 'bg-slate-900 text-white hover:bg-[#2563EB]'
                      }`}
                    >
                      {ordered ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Queued
                        </>
                      ) : (
                        'Place Order'
                      )}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Product Detail Slide-Over Drawer */}
      {selectedProduct && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/30 backdrop-blur-[1px]">
          <button
            type="button"
            aria-label="Close gadget details"
            className="flex-1 cursor-default"
            onClick={() => setSelectedProduct(null)}
          />
          <aside className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col overflow-y-auto">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
              <span className="text-xs font-mono text-slate-500">{selectedProduct.sku}</span>
              <button
                type="button"
                onClick={() => setSelectedProduct(null)}
                aria-label="Close"
                className="p-1.5 text-slate-500 hover:text-slate-900 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <ProductVisual product={selectedProduct} />

            <div className="p-6 space-y-6 flex-1 flex flex-col justify-between">
              <div className="space-y-5">
                <div>
                  <div className="text-xs text-slate-500">
                    {selectedProduct.category}
                    <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                    <span className="tabular-nums">{selectedProduct.stock} units in India warehouses</span>
                  </div>
                  <h3 className="text-2xl font-semibold tracking-tight text-slate-900 mt-1">
                    {selectedProduct.name}
                  </h3>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-xl font-semibold text-slate-900 font-mono tabular-nums">
                      {formatINR(selectedProduct.price)}
                    </span>
                    <span className="text-xs text-slate-500">Inclusive of 18% GST · Free Pan-India delivery</span>
                  </div>
                </div>

                <p className="text-sm text-slate-600 leading-relaxed">{selectedProduct.summary}</p>

                <div className="space-y-2.5 pt-4 border-t border-slate-100">
                  <div className="text-xs font-medium text-slate-900">Hardware Specifications</div>
                  <ul className="space-y-2 text-sm text-slate-600">
                    {selectedProduct.specs.map((spec) => (
                      <li key={spec} className="flex items-center justify-between border-b border-slate-100 pb-2">
                        <span>{spec}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                  <div className="space-y-1.5">
                    <label htmlFor="delivery-city" className="block text-xs font-medium text-slate-700">
                      Delivery city
                    </label>
                    <select
                      id="delivery-city"
                      value={selectedCity}
                      onChange={(e) => setSelectedCity(e.target.value)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    >
                      {INDIAN_CITIES.map((city) => (
                        <option key={city} value={city}>
                          {city}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1.5">
                    <label htmlFor="payment-method" className="block text-xs font-medium text-slate-700">
                      Payment method
                    </label>
                    <select
                      id="payment-method"
                      value={paymentMethod}
                      onChange={(e) =>
                        setPaymentMethod(e.target.value as 'UPI' | 'Card' | 'NetBanking' | 'COD')
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
                    >
                      {PAYMENT_METHODS.map((pm) => (
                        <option key={pm} value={pm}>
                          {pm === 'COD' ? 'Cash on Delivery' : pm}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="space-y-2">
                  <label htmlFor="checkout-email" className="block text-xs font-medium text-slate-700">
                    Order confirmation email
                  </label>
                  <input
                    id="checkout-email"
                    type="email"
                    value={checkoutEmail}
                    onChange={(e) => setCheckoutEmail(e.target.value)}
                    placeholder="orders@kernalkart.in"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB] focus:border-transparent"
                  />
                  <p className="text-xs text-slate-500">
                    Published inside the <span className="font-mono">order.created</span> event payload.
                  </p>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-200 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    handleQuickOrder(selectedProduct, {
                      email: checkoutEmail,
                      city: selectedCity,
                      paymentMethod,
                    });
                    setSelectedProduct(null);
                  }}
                  className="w-full py-2.5 px-4 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors tabular-nums"
                >
                  Place Order — {formatINR(selectedProduct.price)} ({paymentMethod})
                </button>
                {!workerRunning && (
                  <p className="text-xs text-[#D97706] text-center">
                    notification-service is paused — order will save as PENDING in RabbitMQ.
                  </p>
                )}
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
