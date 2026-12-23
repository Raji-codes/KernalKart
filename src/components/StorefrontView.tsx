import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { Product, ProductCategory } from '../types';
import { formatINR } from '../data/catalog';
import { ProductCard } from './ProductCard';

interface StorefrontViewProps {
  products: Product[];
  onAddToCart: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
  onOpenShop: (category?: ProductCategory) => void;
}

const FEATURED_CATEGORIES: Array<{ category: Exclude<ProductCategory, 'All'>; blurb: string }> = [
  { category: 'Networking', blurb: 'High-speed routers and managed switches' },
  { category: 'Storage', blurb: 'Fast USB4 NVMe drives and backups' },
  { category: 'Peripherals', blurb: 'Mechanical keyboards and single-cable docks' },
  { category: 'Audio', blurb: 'Studio headphones for focus and calls' },
];

export function StorefrontView({
  products,
  onAddToCart,
  onSelectProduct,
  onOpenShop,
}: StorefrontViewProps) {
  const [addedId, setAddedId] = useState<string | null>(null);

  const heroProduct = products[0];
  const featuredProducts = products.slice(0, 4);
  const spotlightProduct = products.find((p) => p.id === 'prod-anc-headset-studio') ?? products[1];

  const handleQuickAdd = (product: Product) => {
    onAddToCart(product);
    setAddedId(product.id);
    window.setTimeout(() => {
      setAddedId((prev) => (prev === product.id ? null : prev));
    }, 1200);
  };

  return (
    <div className="space-y-20 pb-24">
      {/* Section 1: Hero */}
      <section className="space-y-10 pt-2">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between py-2">
            <div className="space-y-5">
              <p className="text-xs font-medium text-slate-500 tracking-wide">
                Curated tech gadgets for India
                <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
                Inclusive of 18% GST
              </p>
              <h1 className="text-[clamp(2.35rem,4.1vw,3.6rem)] font-semibold tracking-tight leading-[1.06] text-slate-900 text-balance max-w-xl">
                Technology That Moves You Forward.
              </h1>
              <p className="text-base text-slate-600 leading-relaxed max-w-[50ch]">
                Discover reliable everyday gadgets built for cleaner desks, faster workflows, and
                sharper focus—priced clearly in INR with Cash on Delivery ordering.
              </p>
            </div>

            <div className="pt-8 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onOpenShop('All')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Shop Gadgets
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => spotlightProduct && onSelectProduct(spotlightProduct)}
                className="px-5 py-2.5 text-sm font-medium text-slate-900 bg-white border border-slate-200 hover:border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                View Featured Audio
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            {heroProduct && (
              <div className="h-full min-h-[320px] rounded-lg overflow-hidden bg-[#ECEFF3] border border-slate-200 relative group">
                <img
                  src={heroProduct.imageUrl}
                  alt={heroProduct.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/75 via-slate-950/35 to-transparent p-6 flex items-end justify-between gap-4">
                  <div>
                    <div className="text-xs text-slate-200">{heroProduct.tagline}</div>
                    <div className="text-lg font-semibold text-white mt-0.5">{heroProduct.name}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectProduct(heroProduct)}
                    className="px-4 py-2 text-xs font-medium text-slate-950 bg-white hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 tabular-nums"
                  >
                    Shop · {formatINR(heroProduct.price)}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 pt-6 border-t border-slate-200">
          <div>
            <div className="text-sm font-semibold text-slate-900">Transparent Pricing</div>
            <div className="text-xs text-slate-500 mt-1">All prices listed in INR, inclusive of 18% GST</div>
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900">Cash on Delivery</div>
            <div className="text-xs text-slate-500 mt-1">Place your order now and pay upon delivery</div>
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900">Detailed Specifications</div>
            <div className="text-xs text-slate-500 mt-1">Clear hardware details and stock availability</div>
          </div>
          <div>
            <div className="text-sm font-semibold text-slate-900">Manufacturer Warranty</div>
            <div className="text-xs text-slate-500 mt-1">1 to 2-year warranty listed per product</div>
          </div>
        </div>
      </section>

      {/* Section 2: Featured Gadgets */}
      <section className="space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900">Featured Gadgets</h2>
            <p className="text-sm text-slate-600 mt-1">
              Selected hardware available for immediate order across India.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenShop('All')}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors whitespace-nowrap shrink-0"
          >
            View all {products.length} products
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-8">
          {featuredProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              added={addedId === product.id}
              onSelect={onSelectProduct}
              onAddToCart={handleQuickAdd}
            />
          ))}
        </div>
      </section>

      {/* Section 3: Browse by Category */}
      <section className="space-y-6">
        <h2 className="text-xl font-semibold tracking-tight text-slate-900">Browse by Category</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURED_CATEGORIES.map(({ category, blurb }) => {
            const count = products.filter((p) => p.category === category).length;
            return (
              <button
                key={category}
                type="button"
                onClick={() => onOpenShop(category)}
                className="text-left bg-white border border-slate-200 hover:border-slate-300 rounded-lg p-5 transition-colors group"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-base font-semibold text-slate-900 group-hover:text-[#2563EB] transition-colors">
                    {category}
                  </span>
                  <span className="text-xs text-slate-400 font-mono tabular-nums">
                    {count} {count === 1 ? 'item' : 'items'}
                  </span>
                </div>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{blurb}</p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Section 4: Spotlight */}
      {spotlightProduct && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch pt-8 border-t border-slate-200">
          <div className="lg:col-span-5 rounded-lg overflow-hidden bg-[#ECEFF3] border border-slate-200 min-h-[280px]">
            <img
              src={spotlightProduct.imageUrl}
              alt={spotlightProduct.name}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="lg:col-span-7 flex flex-col justify-center space-y-6 py-2">
            <div className="space-y-3">
              <p className="text-xs font-medium text-slate-500">Why KernelKart</p>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 text-balance max-w-lg">
                Thoughtfully chosen hardware for Indian homes and modern workspaces.
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed max-w-[56ch]">
                Every gadget in our catalogue is tested for durability, backed by honest warranty
                support from Bengaluru, and priced clearly without surprise shipping or checkout
                fees.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-4 border-t border-slate-200">
              <div className="space-y-1">
                <div className="text-xs font-mono text-slate-400">01</div>
                <div className="text-sm font-semibold text-slate-900">Built for 230V India</div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  BIS-certified power adapters and surge-safe backup tailored to Indian sockets.
                </p>
              </div>
              <div className="space-y-1">
                <div className="text-xs font-mono text-slate-400">02</div>
                <div className="text-sm font-semibold text-slate-900">Straightforward Checkout</div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Order with Cash on Delivery—no card details collected online.
                </p>
              </div>
              <div className="space-y-1">
                <div className="text-xs font-mono text-slate-400">03</div>
                <div className="text-sm font-semibold text-slate-900">GSTIN Ready</div>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Optionally add your GSTIN at checkout to include it on your order summary.
                </p>
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
