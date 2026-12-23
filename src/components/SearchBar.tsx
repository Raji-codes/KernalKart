import { FormEvent, useEffect, useRef, useState } from 'react';
import { BatteryCharging, Search, Server, X } from 'lucide-react';
import { Product } from '../types';
import { formatINR } from '../data/catalog';

export function matchesProductQuery(product: Product, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    product.name.toLowerCase().includes(q) ||
    product.category.toLowerCase().includes(q) ||
    product.tagline.toLowerCase().includes(q) ||
    product.sku.toLowerCase().includes(q) ||
    product.specs.some((spec) => spec.toLowerCase().includes(q))
  );
}

interface SearchBarProps {
  products: Product[];
  value: string;
  onChange: (value: string) => void;
  onSelectProduct: (product: Product) => void;
  onSubmitSearch: (query: string) => void;
  className?: string;
}

export function SearchBar({
  products,
  value,
  onChange,
  onSelectProduct,
  onSubmitSearch,
  className = '',
}: SearchBarProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const trimmed = value.trim();
  const matches = trimmed
    ? products.filter((product) => matchesProductQuery(product, trimmed))
    : [];
  const previewMatches = matches.slice(0, 5);
  const showDropdown = open && trimmed.length > 0;

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, []);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    setOpen(false);
    inputRef.current?.blur();
    onSubmitSearch(value.trim());
  };

  const handleSelect = (product: Product) => {
    setOpen(false);
    onSelectProduct(product);
  };

  const handleClear = () => {
    onChange('');
    inputRef.current?.focus();
  };

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <form onSubmit={handleSubmit} role="search" aria-label="Search products">
        <Search
          className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          aria-hidden="true"
        />
        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => {
            onChange(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setOpen(false);
              inputRef.current?.blur();
            }
          }}
          placeholder="Search gadgets..."
          aria-label="Search gadgets"
          aria-expanded={showDropdown}
          aria-autocomplete="list"
          className="w-full h-9 pl-9 pr-8 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 bg-slate-50 hover:bg-slate-100/80 focus:bg-white border border-slate-200 focus:border-[#2563EB] rounded-md transition-colors focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20"
        />
        {value && (
          <button
            type="button"
            onClick={handleClear}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 rounded transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </form>

      {showDropdown && (
        <div
          role="listbox"
          aria-label="Matching products"
          className="absolute left-0 right-0 mt-1.5 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden z-50"
        >
          {previewMatches.length === 0 ? (
            <div className="px-4 py-5 text-center space-y-1">
              <p className="text-xs font-medium text-slate-900">No products found</p>
              <p className="text-xs text-slate-500">
                Try another keyword, category, or model name.
              </p>
            </div>
          ) : (
            <>
              <ul className="divide-y divide-slate-100 max-h-80 overflow-y-auto">
                {previewMatches.map((product) => (
                  <li key={product.id} role="option" aria-selected={false}>
                    <button
                      type="button"
                      onClick={() => handleSelect(product)}
                      className="w-full px-3 py-2.5 flex items-center gap-3 text-left hover:bg-slate-50 transition-colors"
                    >
                      <div className="w-10 h-10 rounded bg-[#ECEFF3] border border-slate-200/70 shrink-0 overflow-hidden flex items-center justify-center">
                        {product.imageUrl ? (
                          <img
                            src={product.imageUrl}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        ) : product.schematicType === 'ups' ? (
                          <BatteryCharging className="w-4 h-4 text-slate-500" />
                        ) : (
                          <Server className="w-4 h-4 text-slate-500" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-medium text-slate-900 truncate">
                          {product.name}
                        </div>
                        <div className="text-[11px] text-slate-500 truncate">
                          {product.category}
                          {product.stock <= 0 ? ' · Out of stock' : ''}
                        </div>
                      </div>
                      <div className="text-xs font-medium text-slate-900 tabular-nums shrink-0">
                        {formatINR(product.price)}
                      </div>
                    </button>
                  </li>
                ))}
              </ul>

              <button
                type="button"
                onClick={() => {
                  setOpen(false);
                  onSubmitSearch(trimmed);
                }}
                className="w-full px-3 py-2.5 text-xs font-medium text-[#2563EB] hover:bg-slate-50 border-t border-slate-100 text-center transition-colors"
              >
                {matches.length === 1
                  ? 'View 1 result in Shop'
                  : `View all ${matches.length} results in Shop`}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
