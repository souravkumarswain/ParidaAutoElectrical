import { useState, type FormEvent } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  MessageCircle,
  Mail,
  CheckCircle2,
  Phone,
  ShoppingBag,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { CartItem, NotificationResult, StoreConfig } from '../types';

interface CheckoutDrawerProps {
  open: boolean;
  items: CartItem[];
  user: User | null;
  storeConfig: StoreConfig;
  onClose: () => void;
  onUpdateQty: (partId: string, nextQty: number) => void;
  onRemoveItem: (partId: string) => void;
  onSignIn: () => Promise<void>;
  onPlaceOrder: (payload: {
    customerName: string;
    customerPhone: string;
    workshopName: string;
    deliveryAddress: string;
    fulfillmentType: 'Delivery' | 'Store Pickup';
    marketingOptIn: boolean;
    notes: string;
  }) => Promise<NotificationResult>;
}

export function CheckoutDrawer({
  open,
  items,
  user,
  storeConfig,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onSignIn,
  onPlaceOrder,
}: CheckoutDrawerProps) {
  const [customerName, setCustomerName] = useState(user?.displayName || '');
  const [customerPhone, setCustomerPhone] = useState('');
  const [workshopName, setWorkshopName] = useState('');
  const [fulfillmentType, setFulfillmentType] = useState<'Delivery' | 'Store Pickup'>('Delivery');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [marketingOptIn, setMarketingOptIn] = useState(true);
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [confirmed, setConfirmed] = useState<NotificationResult | null>(null);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.part.price * item.qty, 0);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');

    const sanitizedPhone = customerPhone.replace(/[^0-9]/g, '');
    if (sanitizedPhone.length < 10 || sanitizedPhone.length > 15) {
      setError('Enter a valid 10–15 digit mobile number for order tracking & updates.');
      return;
    }

    const effectiveName = (customerName || user?.displayName || '').trim();
    if (effectiveName.length < 2) {
      setError('Please enter your full name.');
      return;
    }

    const effectiveAddress =
      fulfillmentType === 'Store Pickup'
        ? deliveryAddress.trim() || `Counter Pickup — ${storeConfig.address}`
        : deliveryAddress.trim();

    if (effectiveAddress.length < 3) {
      setError('Please provide a delivery address or select Store Pickup.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await onPlaceOrder({
        customerName: effectiveName.slice(0, 100),
        customerPhone: sanitizedPhone,
        workshopName: workshopName.trim().slice(0, 100),
        deliveryAddress: effectiveAddress.slice(0, 300),
        fulfillmentType,
        marketingOptIn,
        notes: notes.trim().slice(0, 300),
      });
      setConfirmed(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Order could not be submitted.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Parts Bag and Order Checkout"
    >
      <div className="bg-white w-full max-w-lg h-full flex flex-col border-l border-slate-200 shadow-2xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <ShoppingBag className="w-5 h-5 text-amber-600" />
            <h2 className="font-display text-lg font-bold text-slate-900">
              {confirmed ? 'Order Dispatched to Owner' : 'Parts Bag & Order Inquiry'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              setConfirmed(null);
              onClose();
            }}
            aria-label="Close parts bag"
            className="w-10 h-10 rounded-lg border border-slate-200 inline-flex items-center justify-center text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-6">
          {confirmed ? (
            <div className="space-y-5">
              <div className="p-5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2">
                <div className="flex items-center gap-2 text-emerald-800 font-semibold">
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                  <span>Order {confirmed.orderNumber} Confirmed</span>
                </div>
                <p className="text-sm text-emerald-900 leading-relaxed">
                  Real-time inventory has been reserved and your order has been logged in our
                  owner&apos;s live notification console. No online payment required — send your
                  order summary directly via WhatsApp or Email below for instant dispatch.
                </p>
                <div className="pt-1 text-xs text-emerald-800 space-y-0.5">
                  <p>
                    Server Email Alert:{' '}
                    <span className="font-semibold">
                      {confirmed.emailDispatched ? 'Sent automatically via SMTP' : 'Ready for 1-tap Email'}
                    </span>
                  </p>
                  <p>
                    Live Owner Console:{' '}
                    <span className="font-semibold">Received in Admin Notifications</span>
                  </p>
                </div>
              </div>

              <div className="space-y-3">
                <a
                  href={confirmed.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-emerald-700 hover:bg-emerald-600 text-white font-semibold text-sm rounded-xl transition-colors min-h-[48px]"
                >
                  <MessageCircle className="w-5 h-5" />
                  Notify Owner on WhatsApp Now
                </a>

                <a
                  href={confirmed.mailtoUrl}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-sm rounded-xl transition-colors min-h-[48px]"
                >
                  <Mail className="w-5 h-5 text-amber-400" />
                  Send Order Details via Email
                </a>
              </div>

              <button
                type="button"
                onClick={() => {
                  setConfirmed(null);
                  onClose();
                }}
                className="w-full py-3 text-sm font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                Continue Browsing Parts
              </button>
            </div>
          ) : items.length === 0 ? (
            <div className="py-16 text-center space-y-3">
              <ShoppingBag className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="font-display font-semibold text-slate-900">Your parts bag is empty</p>
              <p className="text-sm text-slate-500 max-w-xs mx-auto">
                Filter by vehicle make and year or search by OEM part number to add parts.
              </p>
            </div>
          ) : (
            <>
              {/* Line Items */}
              <div className="space-y-3">
                {items.map(({ part, qty }) => (
                  <div
                    key={part.id}
                    className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-start justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-mono text-xs font-semibold text-amber-700 tabular-nums">
                        {part.partNumber} · {part.brand}
                      </p>
                      <h3 className="text-sm font-semibold text-slate-900 truncate">{part.name}</h3>
                      <p className="font-mono text-sm font-bold text-slate-900 mt-1 tabular-nums">
                        ₹{(part.price * qty).toLocaleString('en-IN')}
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        aria-label={`Decrease quantity for ${part.name}`}
                        onClick={() => onUpdateQty(part.id, qty - 1)}
                        className="w-9 h-9 rounded-lg border border-slate-200 bg-white inline-flex items-center justify-center text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-7 text-center font-mono text-sm font-semibold tabular-nums">
                        {qty}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase quantity for ${part.name}`}
                        disabled={qty >= part.stockCount}
                        onClick={() => onUpdateQty(part.id, qty + 1)}
                        className="w-9 h-9 rounded-lg border border-slate-200 bg-white inline-flex items-center justify-center text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${part.name}`}
                        onClick={() => onRemoveItem(part.id)}
                        className="w-9 h-9 rounded-lg border border-slate-200 bg-white inline-flex items-center justify-center text-red-600 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {/* Order Total Summary */}
              <div className="p-4 rounded-xl bg-slate-900 text-white flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-400 block">Estimated Total (Pay on Confirmation)</span>
                  <span className="text-xs text-amber-300">Direct WhatsApp &amp; Email Dispatch</span>
                </div>
                <span className="font-mono text-xl font-bold tabular-nums">
                  ₹{subtotal.toLocaleString('en-IN')}
                </span>
              </div>

              {/* Seamless Checkout Form (No Online Payment) */}
              {!user ? (
                <div className="p-5 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                  <h3 className="font-display font-bold text-slate-900 text-base">
                    Quick Sign-In to Reserve Stock &amp; Track Order
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">
                    Sign in with Google in one tap so we can attach your order tracking ID,
                    reserve live inventory, and notify the owner via WhatsApp &amp; Email.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="w-full py-3 px-4 bg-amber-600 hover:bg-amber-500 text-white font-semibold text-sm rounded-lg min-h-[44px] cursor-pointer"
                  >
                    Sign in with Google to Continue
                  </button>
                </div>
              ) : (
                <form id="checkout-form" onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label htmlFor="chk-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                      Mobile Number (Required for Order Tracking &amp; WhatsApp Updates)
                    </label>
                    <div className="relative">
                      <Phone className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="chk-phone"
                        type="tel"
                        required
                        inputMode="numeric"
                        value={customerPhone}
                        onChange={(e) => setCustomerPhone(e.target.value)}
                        placeholder="e.g. 9861045210"
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-amber-600 min-h-[44px]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="chk-name" className="block text-xs font-semibold text-slate-700 mb-1">
                        Full Name
                      </label>
                      <input
                        id="chk-name"
                        type="text"
                        required
                        maxLength={100}
                        value={customerName || user.displayName || ''}
                        onChange={(e) => setCustomerName(e.target.value)}
                        placeholder="Technician or Owner Name"
                        className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600 min-h-[44px]"
                      />
                    </div>
                    <div>
                      <label htmlFor="chk-workshop" className="block text-xs font-semibold text-slate-700 mb-1">
                        Garage / Workshop (Optional)
                      </label>
                      <input
                        id="chk-workshop"
                        type="text"
                        maxLength={100}
                        value={workshopName}
                        onChange={(e) => setWorkshopName(e.target.value)}
                        placeholder="e.g. Sri Sai Motors"
                        className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600 min-h-[44px]"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Fulfillment Method
                    </span>
                    <div className="grid grid-cols-2 gap-2">
                      {(['Delivery', 'Store Pickup'] as const).map((mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setFulfillmentType(mode)}
                          className={`py-2.5 px-3 text-xs font-semibold rounded-lg border min-h-[44px] cursor-pointer ${
                            fulfillmentType === mode
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-slate-50 text-slate-700 border-slate-200'
                          }`}
                        >
                          {mode}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label htmlFor="chk-address" className="block text-xs font-semibold text-slate-700 mb-1">
                      {fulfillmentType === 'Store Pickup'
                        ? 'Pickup Note / Location Reference'
                        : 'Workshop / Delivery Address'}
                    </label>
                    <textarea
                      id="chk-address"
                      rows={2}
                      required={fulfillmentType === 'Delivery'}
                      maxLength={300}
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder={
                        fulfillmentType === 'Store Pickup'
                          ? `Counter pickup at ${storeConfig.address}`
                          : 'Street, Landmark, City, PIN Code'
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600"
                    />
                  </div>

                  <div>
                    <label htmlFor="chk-notes" className="block text-xs font-semibold text-slate-700 mb-1">
                      Vehicle Chassis / Fitment Notes (Optional)
                    </label>
                    <input
                      id="chk-notes"
                      type="text"
                      maxLength={300}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="e.g. 2020 Swift K12M, urgent bay requirement"
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600 min-h-[44px]"
                    />
                  </div>

                  <label className="flex items-start gap-2.5 text-xs text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={marketingOptIn}
                      onChange={(e) => setMarketingOptIn(e.target.checked)}
                      className="mt-0.5 rounded border-slate-300 text-amber-600 focus:ring-amber-600"
                    />
                    <span>
                      Receive WhatsApp order status updates, OEM restock alerts, and seasonal
                      workshop offers on my mobile number.
                    </span>
                  </label>

                  {error && <p className="text-xs text-red-700 font-medium">{error}</p>}
                </form>
              )}
            </>
          )}
        </div>

        {/* Sticky Footer CTA */}
        {!confirmed && items.length > 0 && user && (
          <div className="p-4 sm:p-5 border-t border-slate-200 bg-white">
            <button
              type="submit"
              form="checkout-form"
              disabled={submitting}
              className="w-full py-3.5 px-5 bg-amber-600 hover:bg-amber-500 disabled:bg-slate-300 text-white font-semibold text-sm rounded-xl transition-colors min-h-[48px] cursor-pointer"
            >
              {submitting
                ? 'Reserving Stock & Notifying Owner...'
                : `Confirm Order Inquiry · ₹${subtotal.toLocaleString('en-IN')}`}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
