import { useState } from 'react';
import { Server, BatteryCharging } from 'lucide-react';
import { Product } from '../types';

interface ProductVisualProps {
  product: Product;
  className?: string;
}

export function ProductVisual({ product, className = '' }: ProductVisualProps) {
  const [imageError, setImageError] = useState(false);

  if (product.imageUrl && !imageError) {
    return (
      <div className={`relative w-full aspect-[4/3] bg-[#ECEFF3] overflow-hidden ${className}`}>
        <img
          src={product.imageUrl}
          alt={product.name}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImageError(true)}
          className="w-full h-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
        />
      </div>
    );
  }

  // Intentional architectural SVG hardware schematics for slots 7 & 8 (or fallback)
  return (
    <div className={`relative w-full aspect-[4/3] bg-[#EAECEF] flex items-center justify-center p-6 overflow-hidden ${className}`}>
      {product.schematicType === 'ups' ? (
        <svg viewBox="0 0 320 200" className="w-full h-full max-w-[260px]" role="img" aria-label={product.name}>
          <rect x="36" y="48" width="248" height="114" rx="8" fill="#1E293B" />
          <rect x="48" y="60" width="224" height="90" rx="4" fill="#0F172A" />
          <rect x="64" y="78" width="64" height="54" rx="3" fill="#1E293B" stroke="#334155" strokeWidth="1.5" />
          <line x1="74" y1="96" x2="118" y2="96" stroke="#2563EB" strokeWidth="3" strokeLinecap="round" />
          <line x1="74" y1="108" x2="108" y2="108" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
          <line x1="74" y1="118" x2="98" y2="118" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
          {[0, 1, 2, 3].map((col) => (
            <g key={col} transform={`translate(${150 + col * 28}, 78)`}>
              <rect x="0" y="0" width="20" height="22" rx="2" fill="#1E293B" stroke="#475569" strokeWidth="1" />
              <line x1="6" y1="6" x2="6" y2="13" stroke="#94A3B8" strokeWidth="1.5" />
              <line x1="14" y1="6" x2="14" y2="13" stroke="#94A3B8" strokeWidth="1.5" />
              <circle cx="10" cy="17" r="1.5" fill="#94A3B8" />
              <rect x="0" y="30" width="20" height="22" rx="2" fill="#1E293B" stroke="#475569" strokeWidth="1" />
              <line x1="6" y1="36" x2="6" y2="43" stroke="#94A3B8" strokeWidth="1.5" />
              <line x1="14" y1="36" x2="14" y2="43" stroke="#94A3B8" strokeWidth="1.5" />
              <circle cx="10" cy="47" r="1.5" fill="#94A3B8" />
            </g>
          ))}
          <rect x="44" y="162" width="32" height="6" rx="2" fill="#334155" />
          <rect x="244" y="162" width="32" height="6" rx="2" fill="#334155" />
          <text x="160" y="34" textAnchor="middle" fill="#475569" fontSize="11" fontFamily="JetBrains Mono, monospace">
            1500VA · PURE SINE WAVE
          </text>
        </svg>
      ) : product.schematicType === 'compute' ? (
        <svg viewBox="0 0 320 200" className="w-full h-full max-w-[260px]" role="img" aria-label={product.name}>
          <rect x="52" y="54" width="216" height="98" rx="10" fill="#334155" />
          <rect x="58" y="60" width="204" height="86" rx="7" fill="#1E293B" />
          <rect x="74" y="74" width="172" height="16" rx="2" fill="#0F172A" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => (
            <rect key={i} x={80 + i * 13.5} y="78" width="5" height="8" rx="1" fill="#475569" />
          ))}
          <rect x="74" y="106" width="28" height="22" rx="2" fill="#0F172A" stroke="#475569" strokeWidth="1.2" />
          <rect x="110" y="106" width="28" height="22" rx="2" fill="#0F172A" stroke="#475569" strokeWidth="1.2" />
          <rect x="148" y="111" width="22" height="12" rx="2" fill="#0F172A" stroke="#475569" strokeWidth="1.2" />
          <rect x="178" y="111" width="22" height="12" rx="2" fill="#0F172A" stroke="#475569" strokeWidth="1.2" />
          <circle cx="222" cy="117" r="4" fill="#2563EB" />
          <circle cx="238" cy="117" r="3" fill="#64748B" />
          <text x="160" y="34" textAnchor="middle" fill="#475569" fontSize="11" fontFamily="JetBrains Mono, monospace">
            14-CORE · DUAL 2.5GbE · 64GB DDR5
          </text>
        </svg>
      ) : (
        <div className="flex flex-col items-center justify-center gap-3 text-slate-500">
          {product.category === 'Power' ? (
            <BatteryCharging className="w-8 h-8 stroke-[1.5]" />
          ) : (
            <Server className="w-8 h-8 stroke-[1.5]" />
          )}
          <span className="text-xs font-mono text-slate-600">{product.sku}</span>
        </div>
      )}
    </div>
  );
}
