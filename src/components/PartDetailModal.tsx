import { useState, type FormEvent } from 'react';
import {
  X,
  CheckCircle2,
  AlertCircle,
  XCircle,
  Star,
  Plus,
  Minus,
  Smartphone,
  Tablet,
  Monitor,
  Wrench,
  ShieldCheck,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { DeviceType, Part, Review } from '../types';
import { PartVisual } from './PartVisual';

interface PartDetailModalProps {
  part: Part;
  reviews: Review[];
  liveRating: number;
  liveReviewCount: number;
  user: User | null;
  onSignIn: () => Promise<void>;
  onClose: () => void;
  onAddToCart: (part: Part, qty: number) => void;
  onSubmitReview: (payload: {
    partId: string;
    vehicleUsed: string;
    deviceType: DeviceType;
    rating: number;
    comment: string;
  }) => Promise<void>;
}

function detectDeviceType(): DeviceType {
  if (typeof window === 'undefined') return 'Desktop';
  const w = window.innerWidth;
  if (w < 640) return 'Mobile';
  if (w < 1024) return 'Tablet';
  return 'Desktop';
}

function DeviceIcon({ deviceType }: { deviceType: DeviceType }) {
  if (deviceType === 'Mobile') return <Smartphone className="w-3.5 h-3.5 text-slate-500" />;
  if (deviceType === 'Tablet') return <Tablet className="w-3.5 h-3.5 text-slate-500" />;
  if (deviceType === 'Field Technician App') return <Wrench className="w-3.5 h-3.5 text-amber-600" />;
  return <Monitor className="w-3.5 h-3.5 text-slate-500" />;
}

export function PartDetailModal({
  part,
  reviews,
  liveRating,
  liveReviewCount,
  user,
  onSignIn,
  onClose,
  onAddToCart,
  onSubmitReview,
}: PartDetailModalProps) {
  const [qty, setQty] = useState(1);
  const [rating, setRating] = useState(5);
  const [vehicleUsed, setVehicleUsed] = useState('');
  const [deviceType, setDeviceType] = useState<DeviceType>(detectDeviceType);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewSuccess, setReviewSuccess] = useState(false);

  const isOutOfStock = part.stockCount <= 0;
  const maxOrderQty = Math.max(1, part.stockCount);

  const handleReviewSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setReviewError('');
    setReviewSuccess(false);

    if (vehicleUsed.trim().length < 2) {
      setReviewError('Enter the vehicle make/year this part was fitted on.');
      return;
    }
    if (comment.trim().length < 3) {
      setReviewError('Please add a brief fitment or performance note.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitReview({
        partId: part.id,
        vehicleUsed: vehicleUsed.trim().slice(0, 80),
        deviceType,
        rating,
        comment: comment.trim().slice(0, 600),
      });
      setVehicleUsed('');
      setComment('');
      setRating(5);
      setReviewSuccess(true);
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Unable to submit review.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label={part.name}
    >
      <div className="bg-white w-full max-w-4xl max-h-[92vh] sm:rounded-2xl rounded-t-2xl overflow-y-auto border border-slate-200 shadow-xl">
        {/* Top Modal Bar */}
        <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-xs border-b border-slate-200 px-5 py-4 flex items-center justify-between gap-4">
          <div className="min-w-0">
            <p className="text-xs text-slate-500 truncate">
              {part.brand} · {part.category} · Ref {part.catalogRef}
            </p>
            <h2 className="font-display text-lg font-bold text-slate-900 truncate">{part.name}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close part specifications"
            className="w-10 h-10 rounded-lg border border-slate-200 inline-flex items-center justify-center text-slate-600 hover:bg-slate-100 shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-8">
          {/* Contiguous Purchase Module */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 items-start">
            <div className="md:col-span-5 aspect-[4/3] rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
              <PartVisual part={part} />
            </div>

            <div className="md:col-span-7 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-2xl font-bold text-slate-900 tabular-nums">
                    ₹{part.price.toLocaleString('en-IN')}
                  </span>
                  {part.mrp > part.price && (
                    <span className="font-mono text-sm text-slate-400 line-through tabular-nums">
                      ₹{part.mrp.toLocaleString('en-IN')}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-sm font-medium tabular-nums">
                  {isOutOfStock ? (
                    <>
                      <XCircle className="w-4 h-4 text-red-600" />
                      <span className="text-red-700">Out of Stock</span>
                    </>
                  ) : part.stockCount <= 4 ? (
                    <>
                      <AlertCircle className="w-4 h-4 text-amber-600" />
                      <span className="text-amber-700">Low Stock ({part.stockCount} left)</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                      <span className="text-emerald-700">In Stock ({part.stockCount} units)</span>
                    </>
                  )}
                </div>
              </div>

              <p className="text-sm text-slate-600 leading-relaxed">{part.description}</p>

              {/* Specification Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-3 border-y border-slate-200 text-xs">
                <div>
                  <span className="text-slate-400 block">OEM Part No.</span>
                  <span className="font-mono font-semibold text-slate-900 tabular-nums">
                    {part.partNumber}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Model No.</span>
                  <span className="font-mono font-medium text-slate-800 tabular-nums">
                    {part.model}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Electrical Spec</span>
                  <span className="font-medium text-slate-800">{part.voltage}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Warranty</span>
                  <span className="font-medium text-slate-800">{part.warranty}</span>
                </div>
              </div>

              {/* Eligible Vehicles */}
              <div>
                <h3 className="text-xs font-semibold text-slate-500 mb-1.5">
                  Eligible Vehicles ({part.eligibleYears[0]}–{part.eligibleYears[part.eligibleYears.length - 1]})
                </h3>
                <ul className="space-y-1 text-sm text-slate-700">
                  {part.eligibleVehicles.map((vehicle) => (
                    <li key={vehicle} className="flex items-center gap-2">
                      <span className="text-amber-600">·</span>
                      <span>{vehicle}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Quantity & Add to Bag CTA */}
              <div className="pt-2 flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={qty <= 1 || isOutOfStock}
                    onClick={() => setQty((q) => Math.max(1, q - 1))}
                    className="w-10 h-11 inline-flex items-center justify-center text-slate-700 hover:bg-slate-200/70 disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="w-10 text-center font-mono text-sm font-semibold tabular-nums">
                    {isOutOfStock ? 0 : qty}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={qty >= maxOrderQty || isOutOfStock}
                    onClick={() => setQty((q) => Math.min(maxOrderQty, q + 1))}
                    className="w-10 h-11 inline-flex items-center justify-center text-slate-700 hover:bg-slate-200/70 disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={isOutOfStock}
                  onClick={() => {
                    onAddToCart(part, qty);
                    onClose();
                  }}
                  className="flex-1 min-w-[200px] px-5 py-3 bg-slate-900 hover:bg-amber-600 disabled:bg-slate-200 disabled:text-slate-500 text-white text-sm font-semibold rounded-lg transition-colors min-h-[44px] cursor-pointer"
                >
                  {isOutOfStock
                    ? 'Currently Out of Stock'
                    : `Add ${qty} to Parts Bag · ₹${(part.price * qty).toLocaleString('en-IN')}`}
                </button>
              </div>
            </div>
          </div>

          {/* Device-Aware User Reviews Section */}
          <div className="pt-6 border-t border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <h3 className="font-display text-base font-bold text-slate-900">
                  Technician &amp; Owner Reviews
                </h3>
                <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 tabular-nums">
                  <Star className="w-4 h-4 fill-amber-500 text-amber-500" />
                  <span>{liveRating.toFixed(1)}</span>
                  <span className="text-slate-400 font-normal">({liveReviewCount})</span>
                </div>
              </div>

              {reviews.length === 0 ? (
                <p className="text-sm text-slate-500 py-6 border border-dashed border-slate-200 rounded-xl text-center">
                  No fitment reviews logged yet for this part number. Share your workshop fitment feedback.
                </p>
              ) : (
                <div className="space-y-3">
                  {reviews.map((rev) => (
                    <div
                      key={rev.id}
                      className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 text-xs text-slate-600">
                          <span className="font-semibold text-slate-900">{rev.authorName}</span>
                          <span aria-hidden="true">·</span>
                          <span>{rev.vehicleUsed}</span>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <DeviceIcon deviceType={rev.deviceType} />
                            {rev.deviceType}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-0.5 font-semibold text-slate-900 tabular-nums">
                            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                            {rev.rating}/5
                          </span>
                        </div>
                      </div>
                      <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>
                      {rev.verifiedBuyer && (
                        <p className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-700">
                          <ShieldCheck className="w-3.5 h-3.5" />
                          Verified Workshop Fitment
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Write a Review Form */}
            <div className="lg:col-span-5">
              <div className="p-4 sm:p-5 rounded-xl bg-slate-50 border border-slate-200">
                <h4 className="font-display text-sm font-bold text-slate-900 mb-3">
                  Submit Fitment Review
                </h4>

                {!user ? (
                  <div className="space-y-3">
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Sign in with Google to submit a verified fitment review from your mobile,
                      tablet, or desktop workstation.
                    </p>
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="w-full px-4 py-2.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold rounded-lg min-h-[44px] cursor-pointer"
                    >
                      Sign in with Google to Review
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleReviewSubmit} className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-600 mb-1">
                        Star Rating
                      </label>
                      <div className="flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((starVal) => (
                          <button
                            key={starVal}
                            type="button"
                            onClick={() => setRating(starVal)}
                            className="p-1.5 rounded-md hover:bg-slate-200/60 cursor-pointer"
                            aria-label={`Rate ${starVal} stars`}
                          >
                            <Star
                              className={`w-5 h-5 ${
                                starVal <= rating
                                  ? 'fill-amber-500 text-amber-500'
                                  : 'text-slate-300'
                              }`}
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label htmlFor="review-vehicle" className="block text-xs font-medium text-slate-600 mb-1">
                        Vehicle Fitted (Make, Model &amp; Year)
                      </label>
                      <input
                        id="review-vehicle"
                        type="text"
                        required
                        maxLength={80}
                        value={vehicleUsed}
                        onChange={(e) => setVehicleUsed(e.target.value)}
                        placeholder="e.g. 2020 Maruti Swift VXi"
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600 min-h-[40px]"
                      />
                    </div>

                    <div>
                      <label htmlFor="review-device" className="block text-xs font-medium text-slate-600 mb-1">
                        Device Used
                      </label>
                      <select
                        id="review-device"
                        value={deviceType}
                        onChange={(e) => setDeviceType(e.target.value as DeviceType)}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600 min-h-[40px]"
                      >
                        <option value="Mobile">Mobile</option>
                        <option value="Tablet">Tablet</option>
                        <option value="Desktop">Desktop</option>
                        <option value="Field Technician App">Field Technician App</option>
                      </select>
                    </div>

                    <div>
                      <label htmlFor="review-comment" className="block text-xs font-medium text-slate-600 mb-1">
                        Fitment &amp; Performance Notes
                      </label>
                      <textarea
                        id="review-comment"
                        required
                        rows={3}
                        maxLength={600}
                        value={comment}
                        onChange={(e) => setComment(e.target.value)}
                        placeholder="Coupler match, voltage output, beam pattern, delivery experience..."
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                      />
                    </div>

                    {reviewError && <p className="text-xs text-red-700 font-medium">{reviewError}</p>}
                    {reviewSuccess && (
                      <p className="text-xs text-emerald-700 font-medium">
                        Review published to live catalog.
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full px-4 py-2.5 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-300 text-white text-xs font-semibold rounded-lg min-h-[44px] cursor-pointer"
                    >
                      {submitting ? 'Submitting Review...' : 'Post Verified Review'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
