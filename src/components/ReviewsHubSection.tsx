import { useEffect, useState } from 'react';
import {
  Monitor,
  Smartphone,
  Tablet,
  Wrench,
  Star,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import type { DeviceType, Part, Review } from '../types';

interface ReviewsHubSectionProps {
  reviews: Review[];
  parts: Part[];
  openMobileSignal?: number;
  onInspectPart: (part: Part) => void;
}

const DEVICE_TABS: ('All' | DeviceType)[] = [
  'All',
  'Mobile',
  'Field Technician App',
  'Tablet',
  'Desktop',
];

function DeviceBadge({ deviceType }: { deviceType: DeviceType }) {
  if (deviceType === 'Mobile') return <Smartphone className="w-3.5 h-3.5 text-slate-500" />;
  if (deviceType === 'Tablet') return <Tablet className="w-3.5 h-3.5 text-slate-500" />;
  if (deviceType === 'Field Technician App') return <Wrench className="w-3.5 h-3.5 text-amber-600" />;
  return <Monitor className="w-3.5 h-3.5 text-slate-500" />;
}

export function ReviewsHubSection({
  reviews,
  parts,
  openMobileSignal = 0,
  onInspectPart,
}: ReviewsHubSectionProps) {
  const [deviceFilter, setDeviceFilter] = useState<'All' | DeviceType>('All');
  const [mobileExpanded, setMobileExpanded] = useState(false);

  useEffect(() => {
    if (openMobileSignal > 0) {
      setMobileExpanded(true);
    }
  }, [openMobileSignal]);

  const filteredReviews =
    deviceFilter === 'All' ? reviews : reviews.filter((r) => r.deviceType === deviceFilter);

  const partMap = new Map(parts.map((p) => [p.id, p]));

  return (
    <section id="reviews" className="py-6 md:py-12 border-t border-slate-200 bg-white">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
        {/* Mobile Collapsible Toggle Button */}
        <div className="md:hidden">
          <button
            type="button"
            aria-expanded={mobileExpanded}
            onClick={() => setMobileExpanded((prev) => !prev)}
            className="w-full flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-left transition-colors min-h-[48px] cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <Star className="w-4 h-4 fill-amber-500 text-amber-500 shrink-0" />
              <div className="min-w-0">
                <span className="block font-display text-sm font-bold text-[#0b3b8c] truncate">
                  Verified Customer Reviews
                </span>
                <span className="block text-xs text-slate-500 tabular-nums">
                  {reviews.length} workshop &amp; technician reviews
                </span>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0b3b8c] shrink-0">
              {mobileExpanded ? (
                <>
                  <span>Hide</span>
                  <ChevronUp className="w-4 h-4" />
                </>
              ) : (
                <>
                  <span>Show Reviews</span>
                  <ChevronDown className="w-4 h-4" />
                </>
              )}
            </span>
          </button>
        </div>

        <div className={mobileExpanded ? 'block pt-5 md:pt-0' : 'hidden md:block'}>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
                Verified Reviews Across All Devices
              </h2>
            <p className="text-sm text-slate-600 mt-1">
              Fitment feedback logged by workshop buyers and mobile field technicians on phones,
              tablets, and service bay desktops.
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full">
            {DEVICE_TABS.map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setDeviceFilter(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  deviceFilter === tab
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredReviews.slice(0, 6).map((rev) => {
            const linkedPart = partMap.get(rev.partId);
            return (
              <article
                key={rev.id}
                className="p-5 rounded-xl border border-slate-200 bg-slate-50 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 mb-2">
                    <span className="inline-flex items-center gap-1.5 font-medium text-slate-700">
                      <DeviceBadge deviceType={rev.deviceType} />
                      {rev.deviceType}
                    </span>
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-900 tabular-nums">
                      <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                      {rev.rating.toFixed(1)}
                    </span>
                  </div>

                  <p className="text-sm text-slate-800 leading-relaxed mb-3">“{rev.comment}”</p>
                </div>

                <div className="pt-3 border-t border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900">{rev.authorName}</span>
                    {rev.verifiedBuyer && (
                      <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verified Fitment
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500">{rev.vehicleUsed}</p>
                  {linkedPart && (
                    <button
                      type="button"
                      onClick={() => onInspectPart(linkedPart)}
                      className="text-xs font-mono font-semibold text-amber-700 hover:text-amber-800 hover:underline cursor-pointer text-left block pt-1"
                    >
                      {linkedPart.partNumber} · {linkedPart.name}
                    </button>
                  )}
                </div>
              </article>
            );
          })}
          </div>
        </div>
      </div>
    </section>
  );
}
