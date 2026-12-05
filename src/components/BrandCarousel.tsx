import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { BRAND_PARTNERS, type BrandPartner } from '../data/partsCatalog';

interface BrandCarouselProps {
  selectedBrand: string;
  onSelectBrand: (brand: string) => void;
}

function BrandLogoVisual({ brand }: { brand: BrandPartner }) {
  const [failed, setFailed] = useState(false);

  if (brand.logoUrl && !failed) {
    return (
      <div className="h-14 w-full flex items-center justify-center px-2">
        <img
          src={brand.logoUrl}
          alt={`${brand.name} logo`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="max-h-11 max-w-full w-auto object-contain transition-transform duration-200 group-hover:scale-105"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div className="h-14 w-full flex items-center justify-center px-2">
      <span className="font-display text-base font-bold text-[#0b3b8c]">{brand.name}</span>
    </div>
  );
}

export function BrandCarousel({ selectedBrand, onSelectBrand }: BrandCarouselProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);

  const scrollTrack = (direction: 'left' | 'right') => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(240, el.clientWidth * 0.6);
    if (direction === 'right') {
      if (el.scrollLeft + el.clientWidth >= el.scrollWidth - 8) {
        el.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: step, behavior: 'smooth' });
      }
    } else {
      if (el.scrollLeft <= 8) {
        el.scrollTo({ left: el.scrollWidth, behavior: 'smooth' });
      } else {
        el.scrollBy({ left: -step, behavior: 'smooth' });
      }
    }
  };

  useEffect(() => {
    if (paused) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }
    const timer = window.setInterval(() => {
      scrollTrack('right');
    }, 3400);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <section
      className="bg-slate-50/90 border-b border-slate-200 py-8 sm:py-9"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={() => setPaused(true)}
      aria-label="OEM Electrical Brand Partners"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="flex items-end justify-between gap-4 mb-5">
          <div>
            <p className="text-xs font-semibold text-[#ea580c] tracking-wide mb-1">
              Authorized OEM Partners
            </p>
            <div className="flex items-baseline gap-3 flex-wrap">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900">
                Shop by Genuine Electrical Brand
              </h2>
              {selectedBrand !== 'All' && (
                <button
                  type="button"
                  onClick={() => onSelectBrand('All')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#0b3b8c] hover:text-[#ea580c] underline underline-offset-2 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Clear {selectedBrand} filter
                </button>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => scrollTrack('left')}
              aria-label="Scroll brands left"
              className="w-10 h-10 rounded-xl bg-white border border-slate-200 inline-flex items-center justify-center text-[#0b3b8c] hover:border-[#0b3b8c] hover:bg-blue-50/40 transition-colors cursor-pointer shadow-2xs"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollTrack('right')}
              aria-label="Scroll brands right"
              className="w-10 h-10 rounded-xl bg-white border border-slate-200 inline-flex items-center justify-center text-[#0b3b8c] hover:border-[#0b3b8c] hover:bg-blue-50/40 transition-colors cursor-pointer shadow-2xs"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="relative">
          {/* Soft Horizontal Edge Fades */}
          <div
            aria-hidden="true"
            className="hidden sm:block pointer-events-none absolute inset-y-0 left-0 w-6 bg-gradient-to-r from-slate-50/90 to-transparent z-10"
          />
          <div
            aria-hidden="true"
            className="hidden sm:block pointer-events-none absolute inset-y-0 right-0 w-6 bg-gradient-to-l from-slate-50/90 to-transparent z-10"
          />

          <div
            ref={trackRef}
            className="flex items-stretch gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory py-1.5 px-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {BRAND_PARTNERS.map((brand) => {
              const isActive = selectedBrand === brand.filterKey;
              return (
                <button
                  key={brand.id}
                  type="button"
                  onClick={() => onSelectBrand(isActive ? 'All' : brand.filterKey)}
                  className={`group relative snap-start w-[196px] sm:w-[218px] shrink-0 rounded-2xl bg-white p-4 text-left transition-all duration-200 flex flex-col cursor-pointer ${
                    isActive
                      ? 'border-2 border-[#0b3b8c] ring-2 ring-[#0b3b8c]/15 shadow-[0_8px_20px_-8px_rgba(11,59,140,0.28)]'
                      : 'border border-slate-200/90 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-[0_10px_24px_-8px_rgba(11,59,140,0.16)]'
                  }`}
                >
                  <BrandLogoVisual brand={brand} />

                  <div className="mt-3 pt-3 border-t border-slate-100 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`font-display text-sm font-bold truncate ${
                          isActive ? 'text-[#0b3b8c]' : 'text-slate-900'
                        }`}
                      >
                        {brand.name}
                      </span>
                      {isActive && (
                        <span className="text-[11px] font-semibold text-[#ea580c] shrink-0">
                          Active
                        </span>
                      )}
                    </div>
                    <span className="text-xs text-slate-500 block truncate mt-0.5">
                      {brand.specialty}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
