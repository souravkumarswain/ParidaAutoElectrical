import { useState } from 'react';
import { PackageCheck, Search, MessageCircle, Clock, CheckCircle2, Truck, XCircle } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { Order, OrderStatus, StoreConfig } from '../types';

interface OrderTrackerViewProps {
  user: User | null;
  orders: Order[];
  storeConfig: StoreConfig;
  onSignIn: () => Promise<void>;
}

function StatusBadge({ status }: { status: OrderStatus }) {
  if (status === 'New') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
        <Clock className="w-3.5 h-3.5" />
        New · Owner Notified
      </span>
    );
  }
  if (status === 'Confirmed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
        <PackageCheck className="w-3.5 h-3.5" />
        Confirmed
      </span>
    );
  }
  if (status === 'Dispatched') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-700">
        <Truck className="w-3.5 h-3.5" />
        Dispatched
      </span>
    );
  }
  if (status === 'Completed') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5" />
        Delivered
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700">
      <XCircle className="w-3.5 h-3.5" />
      Cancelled
    </span>
  );
}

export function OrderTrackerView({ user, orders, storeConfig, onSignIn }: OrderTrackerViewProps) {
  const [lookupTerm, setLookupTerm] = useState('');

  const filtered = orders.filter((ord) => {
    const q = lookupTerm.trim().toLowerCase();
    if (!q) return true;
    return (
      ord.orderNumber.toLowerCase().includes(q) ||
      ord.customerPhone.includes(q) ||
      ord.items.some((i) => i.partNumber.toLowerCase().includes(q) || i.name.toLowerCase().includes(q))
    );
  });

  return (
    <section className="py-10 min-h-[60vh]">
      <div className="max-w-[1000px] mx-auto px-4 sm:px-6 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              Track Your Parts Orders
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Real-time dispatch updates linked to your verified account and mobile number.
            </p>
          </div>
          {user && (
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={lookupTerm}
                onChange={(e) => setLookupTerm(e.target.value)}
                placeholder="Order #, mobile, or part #..."
                className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-amber-600 min-h-[42px]"
              />
            </div>
          )}
        </div>

        {!user ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Sign in to View Live Order Status
            </h2>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Customer order details and mobile numbers are protected. Sign in with Google to view
              your order history and dispatch updates.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-5 py-3 bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold rounded-lg min-h-[44px] cursor-pointer"
            >
              Sign in with Google
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-2">
            <p className="font-display font-semibold text-slate-900">No matching orders found</p>
            <p className="text-sm text-slate-500">
              Once you submit a parts inquiry from the bag, it appears here with live status updates.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filtered.map((ord) => {
              const waHref = `https://wa.me/${storeConfig.ownerWhatsapp}?text=${encodeURIComponent(
                `Hi Parida Auto Electrical, following up on Order ${ord.orderNumber} (Mobile: ${ord.customerPhone}).`
              )}`;

              return (
                <article
                  key={ord.id}
                  className="bg-white border border-slate-200 rounded-xl p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                    <div>
                      <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                        {ord.orderNumber}
                      </span>
                      <span className="mx-2 text-slate-300">·</span>
                      <span className="text-xs text-slate-500 font-mono tabular-nums">
                        +{ord.customerPhone}
                      </span>
                      <span className="mx-2 text-slate-300">·</span>
                      <span className="text-xs text-slate-500">{ord.fulfillmentType}</span>
                    </div>
                    <StatusBadge status={ord.status} />
                  </div>

                  <div className="space-y-2">
                    {ord.items.map((item, idx) => (
                      <div
                        key={`${ord.id}-${idx}`}
                        className="flex items-center justify-between text-sm gap-4"
                      >
                        <div className="min-w-0">
                          <span className="font-medium text-slate-900">{item.name}</span>{' '}
                          <span className="font-mono text-xs text-slate-500">
                            ({item.partNumber})
                          </span>{' '}
                          <span className="text-xs text-slate-500">× {item.qty}</span>
                        </div>
                        <span className="font-mono font-semibold text-slate-900 tabular-nums shrink-0">
                          ₹{(item.price * item.qty).toLocaleString('en-IN')}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-xs text-slate-500 truncate max-w-md">
                      {ord.deliveryAddress}
                    </p>
                    <div className="flex items-center gap-4">
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 hover:text-emerald-800"
                      >
                        <MessageCircle className="w-4 h-4" />
                        WhatsApp Support
                      </a>
                      <span className="font-mono text-base font-bold text-slate-900 tabular-nums">
                        Total: ₹{ord.totalAmount.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
