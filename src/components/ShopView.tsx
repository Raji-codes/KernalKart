import { useState } from 'react';
import { Search, X } from 'lucide-react';
import { Product, ProductCategory, SortOption } from '../types';
import { ProductCard } from './ProductCard';
import { matchesProductQuery } from './SearchBar';

interface ShopViewProps {
  products: Product[];
  initialCategory: ProductCategory;
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onCategoryChange: (cat: ProductCategory) => void;
  onAddToCart: (product: Product) => void;
  onSelectProduct: (product: Product) => void;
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

export function ShopView({
  products,
  initialCategory,
  searchQuery,
  onSearchChange,
  onCategoryChange,
  onAddToCart,
  onSelectProduct,
}: ShopViewProps) {
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [addedId, setAddedId] = useState<string | null>(null);

  const filtered = products
    .filter((item) => {
      if (initialCategory !== 'All' && item.category !== initialCategory) return false;
      if (inStockOnly && item.stock <= 0) return false;
      return matchesProductQuery(item, searchQuery);
    })
    .sort((a, b) => {
      switch (sortBy) {
        case 'price-asc':
          return a.price - b.price;
        case 'price-desc':
          return b.price - a.price;
        case 'name-asc':
          return a.name.localeCompare(b.name);
        case 'stock-desc':
          return b.stock - a.stock;
        default:
          return 0;
      }
    });

  const handleQuickAdd = (product: Product) => {
    onAddToCart(product);
    setAddedId(product.id);
    window.setTimeout(() => {
      setAddedId((prev) => (prev === product.id ? null : prev));
    }, 1200);
  };

  return (
    <div className="space-y-8 pb-24">
      <div className="border-b border-slate-200 pb-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              {initialCategory === 'All' ? 'All Tech Gadgets' : initialCategory}
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Showing {filtered.length} of {products.length} products · Inclusive of 18% GST
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-none sm:w-64">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search gadgets..."
                aria-label="Search gadgets"
                className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-slate-200 rounded-md focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 rounded transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort products"
              className="px-3 py-2 text-sm bg-white border border-slate-200 rounded-md text-slate-700 focus:outline-none focus:ring-2 focus:ring-[#2563EB]"
            >
              <option value="featured">Sort: Featured</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name-asc">Name: A to Z</option>
              <option value="stock-desc">Availability</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4">
          <div
            className="flex items-center gap-1 overflow-x-auto p-1 bg-slate-100 rounded-md max-w-full"
            role="tablist"
            aria-label="Filter gadgets by category"
          >
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                role="tab"
                aria-selected={initialCategory === cat}
                onClick={() => onCategoryChange(cat)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  initialCategory === cat
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="rounded border-slate-300 text-[#2563EB] focus:ring-[#2563EB]"
            />
            In stock only
          </label>
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg py-16 text-center space-y-3">
          <p className="text-sm font-medium text-slate-900">No gadgets found</p>
          <p className="text-xs text-slate-500">
            Try clearing your search or choosing another category.
          </p>
          <button
            type="button"
            onClick={() => {
              onSearchChange('');
              setSortBy('featured');
              setInStockOnly(false);
              onCategoryChange('All');
            }}
            className="px-4 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-[#2563EB] rounded-md transition-colors"
          >
            Clear filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-10">
          {filtered.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              added={addedId === product.id}
              onSelect={onSelectProduct}
              onAddToCart={handleQuickAdd}
            />
          ))}
        </div>
      )}
    </div>
  );
}
