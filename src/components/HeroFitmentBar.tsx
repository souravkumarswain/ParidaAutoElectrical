import { Search, SlidersHorizontal, RotateCcw } from 'lucide-react';
import { PART_CATEGORIES, VEHICLE_MAKES, VEHICLE_YEARS } from '../data/partsCatalog';
import type { PartCategory } from '../types';

interface HeroFitmentBarProps {
  searchQuery: string;
  onSearchChange: (val: string) => void;
  selectedMake: string;
  onMakeChange: (val: string) => void;
  selectedYear: string;
  onYearChange: (val: string) => void;
  selectedCategory: PartCategory | 'All';
  onCategoryChange: (val: PartCategory | 'All') => void;
  inStockOnly: boolean;
  onInStockOnlyChange: (val: boolean) => void;
  totalMatching: number;
  totalInStockUnits: number;
  onResetFilters: () => void;
  onBrowseCatalog: () => void;
}

export function HeroFitmentBar({
  searchQuery,
  onSearchChange,
  selectedMake,
  onMakeChange,
  selectedYear,
  onYearChange,
  selectedCategory,
  onCategoryChange,
  inStockOnly,
  onInStockOnlyChange,
  totalMatching,
  totalInStockUnits,
  onResetFilters,
  onBrowseCatalog,
}: HeroFitmentBarProps) {
  const hasFilters =
    searchQuery.trim() !== '' ||
    selectedMake !== 'All' ||
    selectedYear !== 'All' ||
    selectedCategory !== 'All' ||
    inStockOnly;

  return (
    <section className="bg-slate-900 text-white border-b border-slate-800">
      {/* Split-Screen Storefront Hero */}
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 pt-8 pb-8 lg:py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium text-amber-400 tracking-wide mb-3">
              Parida Auto Electrical · Genuine Electric Parts &amp; Lighting Inventory
            </p>
            <h1
              className="font-display font-bold text-white leading-[1.12] tracking-tight mb-4"
              style={{ fontSize: 'clamp(2rem, 3.6vw, 3.25rem)', textWrap: 'balance' }}
            >
              OEM Auto Electrical Parts, Ready for Dispatch
            </h1>
            <p className="text-slate-300 text-sm sm:text-base leading-relaxed max-w-xl mb-6">
              Lookup alternators, starter motors, projector headlamps, sensors, and relay kits by
              OEM part number, vehicle make, and model year. Reserve stock in real time and send
              orders directly to our owner via WhatsApp and email.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={onBrowseCatalog}
                className="px-5 py-3 bg-amber-600 hover:bg-amber-500 text-white font-semibold text-sm rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer min-h-[44px]"
              >
                Browse Live Inventory
              </button>
              <span className="text-xs sm:text-sm text-slate-400 tabular-nums">
                {totalInStockUnits.toLocaleString('en-IN')} OEM units stocked across 8 electrical groups
              </span>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-56 sm:h-72 lg:h-full min-h-[260px] rounded-xl overflow-hidden border border-slate-800 bg-slate-800">
              <img
                src="/src/assets/images/hero_auto_electrical_1796389950439.jpg"
                alt="Parida Auto Electrical OEM alternator, starter motor, and projector headlamp assembly"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent" />
              <div className="absolute bottom-3 left-4 right-4 flex items-center justify-between text-xs text-slate-200">
                <span>Bosch · Valeo · Lumax · Uno Minda · Lucas-TVS</span>
                <span className="font-mono text-amber-300">12V / 24V OEM Spec</span>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Vehicle Make, Year & Part Number Lookup Bar */}
        <div
          id="fitment-bar"
          className="mt-8 bg-white text-slate-900 rounded-xl border border-slate-200 p-4 sm:p-5 shadow-sm"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-5 relative">
              <label htmlFor="part-search" className="sr-only">
                Search by part name, part number, model number, or brand
              </label>
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="part-search"
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Search part name, OEM part no. (e.g. 31400M68K00), or model..."
                className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-600 focus:border-amber-600 min-h-[44px]"
              />
            </div>

            <div className="lg:col-span-3">
              <label htmlFor="vehicle-make" className="sr-only">
                Filter by Vehicle Make
              </label>
              <select
                id="vehicle-make"
                value={selectedMake}
                onChange={(e) => onMakeChange(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600 min-h-[44px]"
              >
                <option value="All">All Vehicle Makes</option>
                {VEHICLE_MAKES.map((make) => (
                  <option key={make} value={make}>
                    {make}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label htmlFor="vehicle-year" className="sr-only">
                Filter by Model Year
              </label>
              <select
                id="vehicle-year"
                value={selectedYear}
                onChange={(e) => onYearChange(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-600 min-h-[44px] tabular-nums"
              >
                <option value="All">All Model Years</option>
                {VEHICLE_YEARS.map((yr) => (
                  <option key={yr} value={String(yr)}>
                    {yr}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2 flex items-center gap-2">
              <button
                type="button"
                onClick={() => onInStockOnlyChange(!inStockOnly)}
                className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs sm:text-sm font-medium rounded-lg border transition-colors whitespace-nowrap min-h-[44px] cursor-pointer ${
                  inStockOnly
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                <span>In Stock Only</span>
              </button>
              {hasFilters && (
                <button
                  type="button"
                  onClick={onResetFilters}
                  title="Reset all filters"
                  aria-label="Reset all filters"
                  className="inline-flex items-center justify-center w-11 h-11 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100 shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>

          {/* Interactive Category Filter Segmented Bar */}
          <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0 max-w-full">
              <button
                type="button"
                onClick={() => onCategoryChange('All')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  selectedCategory === 'All'
                    ? 'bg-slate-900 text-white'
                    : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                }`}
              >
                All Electrical ({totalMatching})
              </button>
              {PART_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => onCategoryChange(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-amber-600 text-white'
                      : 'bg-slate-100 text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
