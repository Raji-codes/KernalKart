import { ArrowRight } from 'lucide-react';
import { Product, ProductCategory } from '../types';
import { formatINR } from '../data/catalog';
import { ProductVisual } from './ProductVisual';

interface CategoriesViewProps {
  products: Product[];
  onOpenCategory: (category: Exclude<ProductCategory, 'All'>) => void;
}

const CATEGORY_META: Array<{
  category: Exclude<ProductCategory, 'All'>;
  description: string;
}> = [
  {
    category: 'Networking',
    description: 'High-speed routers, managed PoE+ switches, and fiber-ready gear for home offices and studios.',
  },
  {
    category: 'Storage',
    description: 'Quiet, aluminum USB4 NVMe enclosures designed for fast backups and media editing.',
  },
  {
    category: 'Peripherals',
    description: 'Mechanical keyboards and single-cable desktop docks built to simplify daily setups.',
  },
  {
    category: 'Audio',
    description: 'Reference wireless headphones with adaptive noise control and clear voice isolation.',
  },
  {
    category: 'Power',
    description: 'Pure sine-wave 230V uninterruptible power backup tailored for Indian electrical grids.',
  },
  {
    category: 'Compute',
    description: 'Compact desktop workstations engineered for software, creative, and multitasking workloads.',
  },
];

export function CategoriesView({ products, onOpenCategory }: CategoriesViewProps) {
  return (
    <div className="space-y-10 pb-24">
      <div className="border-b border-slate-200 pb-6">
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Categories</h1>
        <p className="text-sm text-slate-600 mt-1">
          Explore our curated range of tech gadgets organized by setup and everyday use.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {CATEGORY_META.map(({ category, description }) => {
          const items = products.filter((p) => p.category === category);
          const lead = items[0];
          const minPrice = items.length > 0 ? Math.min(...items.map((i) => i.price)) : 0;

          return (
            <button
              key={category}
              type="button"
              onClick={() => onOpenCategory(category)}
              className="group text-left bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col hover:border-slate-300 transition-colors"
            >
              {lead && <ProductVisual product={lead} />}
              <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {items.length} {items.length === 1 ? 'gadget' : 'gadgets'}
                    </span>
                    {minPrice > 0 && (
                      <span className="font-mono tabular-nums">From {formatINR(minPrice)}</span>
                    )}
                  </div>
                  <h2 className="text-lg font-semibold text-slate-900 group-hover:text-[#2563EB] transition-colors">
                    {category}
                  </h2>
                  <p className="text-xs text-slate-600 leading-relaxed">{description}</p>
                </div>

                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-900 group-hover:text-[#2563EB] transition-colors pt-2 border-t border-slate-100">
                  Browse {category}
                  <ArrowRight className="w-3.5 h-3.5" />
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
