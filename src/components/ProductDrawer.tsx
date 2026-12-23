import { useState } from 'react';
import { Minus, Plus, X, Truck, ShieldCheck } from 'lucide-react';
import { Product } from '../types';
import { formatINR } from '../data/catalog';
import { ProductVisual } from './ProductVisual';

interface ProductDrawerProps {
  product: Product | null;
  onClose: () => void;
  onAddToBag: (product: Product, quantity: number) => void;
  onBuyNow: (product: Product, quantity: number) => void;
}

export function ProductDrawer({
  product,
  onClose,
  onAddToBag,
  onBuyNow,
}: ProductDrawerProps) {
  const [quantity, setQuantity] = useState(1);

  if (!product) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-[1px]">
      <button
        type="button"
        aria-label="Close product details"
        className="flex-1 cursor-default"
        onClick={onClose}
      />
      <aside className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col overflow-y-auto">
        <div className="sticky top-0 z-10 bg-white flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <span className="text-xs font-medium text-slate-500">
            {product.category}
            <span className="mx-2 text-slate-300" aria-hidden="true">·</span>
            <span className="font-mono">{product.sku}</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 text-slate-500 hover:text-slate-900 transition-colors rounded"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <ProductVisual product={product} />

        <div className="p-6 space-y-6 flex-1 flex flex-col justify-between">
          <div className="space-y-5">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                {product.name}
              </h2>
              <p className="text-sm text-slate-500 mt-1">{product.tagline}</p>
              <div className="flex items-baseline gap-2.5 mt-3">
                <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                  {formatINR(product.price)}
                </span>
                <span className="text-xs text-slate-500">Inclusive of 18% GST</span>
              </div>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">{product.summary}</p>

            <div className="grid grid-cols-1 gap-3 py-4 border-y border-slate-100 text-xs text-slate-600">
              <div className="flex items-center gap-2.5">
                <Truck className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Delivery timeline confirmed by city and PIN code after ordering</span>
              </div>
              <div className="flex items-center gap-2.5">
                <ShieldCheck className="w-4 h-4 text-slate-400 shrink-0" />
                <span>{product.warranty}</span>
              </div>
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-semibold text-slate-900">Key Specifications</h3>
              <ul className="divide-y divide-slate-100 text-sm text-slate-600">
                {product.specs.map((spec) => (
                  <li key={spec} className="py-2">
                    {spec}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-sm font-medium text-slate-700">Quantity</span>
              <div className="inline-flex items-center border border-slate-200 rounded-md">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-10 text-center text-sm font-mono tabular-nums text-slate-900">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  className="p-2 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-slate-200 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => {
                onAddToBag(product, quantity);
                setQuantity(1);
                onClose();
              }}
              className="py-2.5 px-4 text-sm font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap"
            >
              Add to Cart
            </button>
            <button
              type="button"
              onClick={() => {
                onBuyNow(product, quantity);
                setQuantity(1);
                onClose();
              }}
              className="py-2.5 px-4 text-sm font-medium text-white bg-[#2563EB] hover:bg-[#1D4ED8] rounded-md transition-colors whitespace-nowrap"
            >
              Buy Now
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
