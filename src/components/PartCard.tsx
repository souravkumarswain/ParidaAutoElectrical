import { CheckCircle2, AlertCircle, XCircle, Star, Plus, Eye } from 'lucide-react';
import type { Part } from '../types';
import { PartVisual } from './PartVisual';

interface PartCardProps {
  part: Part;
  liveRating: number;
  liveReviewCount: number;
  onInspect: (part: Part) => void;
  onAddToCart: (part: Part) => void;
}

export function PartCard({
  part,
  liveRating,
  liveReviewCount,
  onInspect,
  onAddToCart,
}: PartCardProps) {
  const isOutOfStock = part.stockCount <= 0;
  const isLowStock = part.stockCount > 0 && part.stockCount <= 4;

  return (
    <article className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5 hover:shadow-md">
      {/* Product Visual (65% visual emphasis) */}
      <button
        type="button"
        onClick={() => onInspect(part)}
        className="relative aspect-[4/3] w-full bg-slate-100 text-left overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-600"
      >
        <PartVisual part={part} />
      </button>

      {/* Product Specification Content */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col">
        {/* Clean unboxed metadata with typographic separators (no pills) */}
        <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-1.5">
          <span className="truncate font-medium text-slate-600">
            {part.brand} · {part.category}
          </span>
          <span className="inline-flex items-center gap-1 shrink-0 tabular-nums text-slate-700 font-medium">
            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
            {liveRating.toFixed(1)} ({liveReviewCount})
          </span>
        </div>

        <h3 className="font-display text-base font-semibold text-slate-900 leading-snug mb-2">
          <button
            type="button"
            onClick={() => onInspect(part)}
            className="text-left hover:text-amber-700 transition-colors cursor-pointer"
          >
            {part.name}
          </button>
        </h3>

        {/* Key OEM & Model Numbers */}
        <div className="grid grid-cols-2 gap-2 py-2.5 border-y border-slate-100 text-xs mb-3">
          <div>
            <span className="block text-[11px] text-slate-400">Part Number</span>
            <span className="font-mono font-semibold text-slate-800 tabular-nums block truncate">
              {part.partNumber}
            </span>
          </div>
          <div>
            <span className="block text-[11px] text-slate-400">Model Number</span>
            <span className="font-mono font-medium text-slate-700 tabular-nums block truncate">
              {part.model}
            </span>
          </div>
        </div>

        {/* Eligible Vehicles Summary */}
        <p className="text-xs text-slate-600 leading-relaxed mb-4 line-clamp-2">
          <span className="font-semibold text-slate-700">Fits: </span>
          {part.eligibleVehicles.join(' · ')}
        </p>

        {/* Price + Live Stock Status + Actions */}
        <div className="mt-auto pt-2 flex items-end justify-between gap-3">
          <div>
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-lg font-bold text-slate-900 tabular-nums">
                ₹{part.price.toLocaleString('en-IN')}
              </span>
              {part.mrp > part.price && (
                <span className="font-mono text-xs text-slate-400 line-through tabular-nums">
                  ₹{part.mrp.toLocaleString('en-IN')}
                </span>
              )}
            </div>
            <div className="mt-1 flex items-center gap-1 text-xs font-medium tabular-nums">
              {isOutOfStock ? (
                <>
                  <XCircle className="w-3.5 h-3.5 text-red-600 shrink-0" />
                  <span className="text-red-700">Out of Stock</span>
                </>
              ) : isLowStock ? (
                <>
                  <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="text-amber-700">Low Stock · {part.stockCount} left</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span className="text-emerald-700">In Stock · {part.stockCount} units</span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onInspect(part)}
              aria-label={`Inspect ${part.name}`}
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <Eye className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => onAddToCart(part)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500 bg-slate-900 text-white hover:bg-amber-600"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{isOutOfStock ? 'Unavailable' : 'Add to Bag'}</span>
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
