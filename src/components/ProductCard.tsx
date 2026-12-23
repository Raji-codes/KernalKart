import { Check } from 'lucide-react';
import { Product } from '../types';
import { formatINR } from '../data/catalog';
import { ProductVisual } from './ProductVisual';

interface ProductCardProps {
  product: Product;
  added: boolean;
  onSelect: (product: Product) => void;
  onAddToCart: (product: Product) => void;
}

export function ProductCard({
  product,
  added,
  onSelect,
  onAddToCart,
}: ProductCardProps) {
  const isLowStock = product.stock <= 10;

  return (
    <article className="group flex flex-col bg-white border border-slate-200 rounded-lg overflow-hidden transition-transform duration-200 hover:-translate-y-0.5">
      <button
        type="button"
        onClick={() => onSelect(product)}
        className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:ring-inset"
      >
        <ProductVisual product={product} />
      </button>

      <div className="p-4 flex flex-col flex-1 justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="text-slate-500">{product.category}</span>
            <span
              className={`font-medium whitespace-nowrap ${
                product.stock === 0
                  ? 'text-[#DC2626]'
                  : isLowStock
                    ? 'text-[#D97706]'
                    : 'text-[#16A34A]'
              }`}
            >
              {product.stock === 0
                ? 'Out of stock'
                : isLowStock
                  ? `Only ${product.stock} left`
                  : 'In stock'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onSelect(product)}
            className="text-left block w-full focus-visible:outline-none"
          >
            <h3 className="text-[15px] font-semibold text-slate-900 group-hover:text-[#2563EB] transition-colors truncate">
              {product.name}
            </h3>
          </button>
          <p className="text-xs text-slate-500 line-clamp-1">{product.tagline}</p>
        </div>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div>
            <span className="text-[15px] font-semibold text-slate-900 font-mono tabular-nums block">
              {formatINR(product.price)}
            </span>
            <span className="text-[11px] text-slate-500">Incl. 18% GST</span>
          </div>
          <button
            type="button"
            disabled={product.stock === 0}
            onClick={() => onAddToCart(product)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
              added
                ? 'bg-[#16A34A] text-white'
                : 'bg-slate-900 text-white hover:bg-[#2563EB]'
            }`}
          >
            {added ? (
              <>
                <Check className="w-3.5 h-3.5" />
                Added
              </>
            ) : (
              'Add to Cart'
            )}
          </button>
        </div>
      </div>
    </article>
  );
}
