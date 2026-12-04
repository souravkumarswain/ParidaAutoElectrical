import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { BRAND_PARTNERS, type BrandPartner } from '../data/partsCatalog';

interface BrandCarouselProps {
  selectedBrand: string;
  onSelectBrand: (brand: string) => void;
}

function LumaxFallbackLogo() {
  return (
    <div className="inline-flex items-center gap-2">
      <svg viewBox="0 0 36 36" className="w-7 h-7 shrink-0" fill="none" aria-hidden="true">
        <rect x="3" y="3" width="30" height="30" rx="8" fill="#eff6ff" stroke="#2563eb" strokeWidth="2" />
        <path d="M12 10v16h12" stroke="#1d4ed8" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="23" cy="13" r="3" fill="#f59e0b" />
      </svg>
      <span className="font-display text-base font-bold tracking-tight text-blue-900">LUMAX</span>
    </div>
  );
}

function BrandLogoFrame({ brand }: { brand: BrandPartner }) {
  const [failed, setFailed] = useState(false);

  if (brand.logoUrl && !failed) {
    return (
      <div className="h-14 w-full rounded-lg bg-white border border-slate-100 flex items-center justify-center px-3 py-2 overflow-hidden">
        <img
          src={brand.logoUrl}
          alt={`${brand.name} logo`}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="max-h-10 max-w-full w-auto object-contain"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div className="h-14 w-full rounded-lg bg-white border border-slate-100 flex items-center justify-center px-3 py-2">
      {brand.id === 'lumax' ? (
        <LumaxFallbackLogo />
      ) : (
        <span className="font-display text-base font-bold text-slate-900">{brand.name}</span>
      )}
    </div>
  );
}

export function BrandCarousel({ selectedBrand, onSelectBrand }: BrandCarouselProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [paused, setPaused] = useState(false);

  const scrollTrack = (direction: 'left' | 'right') => {
    const el = trackRef.current;
    if (!el) return;
    const step = Math.max(260, el.clientWidth * 0.65);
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
    const timer = window.setInterval(() => {
      scrollTrack('right');
    }, 3600);
    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <section
      className="bg-white border-b border-slate-200 py-6"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-label="OEM Electrical Brand Partners"
    >
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-baseline gap-3 flex-wrap">
            <h2 className="font-display text-base sm:text-lg font-bold text-slate-900">
              Authorized OEM Electrical Brands
            </h2>
            {selectedBrand !== 'All' && (
              <button
                type="button"
                onClick={() => onSelectBrand('All')}
                className="text-xs font-semibold text-amber-700 hover:text-amber-800 underline cursor-pointer"
              >
                Clear {selectedBrand} filter
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => scrollTrack('left')}
              aria-label="Scroll brands left"
              className="w-9 h-9 rounded-lg border border-slate-200 inline-flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollTrack('right')}
              aria-label="Scroll brands right"
              className="w-9 h-9 rounded-lg border border-slate-200 inline-flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div
          ref={trackRef}
          className="flex items-stretch gap-4 overflow-x-auto scroll-smooth pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {BRAND_PARTNERS.map((brand) => {
            const isActive = selectedBrand === brand.filterKey;
            return (
              <button
                key={brand.id}
                type="button"
                onClick={() => onSelectBrand(isActive ? 'All' : brand.filterKey)}
                className={`w-[200px] sm:w-[220px] shrink-0 p-3 rounded-xl border text-left transition-all flex flex-col gap-2.5 cursor-pointer ${
                  isActive
                    ? 'border-amber-600 bg-amber-50/70 shadow-xs'
                    : 'border-slate-200 bg-slate-50/70 hover:bg-white hover:border-slate-300'
                }`}
              >
                <BrandLogoFrame brand={brand} />
                <div className="min-w-0 px-0.5">
                  <span className="font-display text-sm font-bold text-slate-900 block truncate">
                    {brand.name}
                  </span>
                  <span className="text-[11px] text-slate-500 block truncate">
                    {brand.specialty}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
