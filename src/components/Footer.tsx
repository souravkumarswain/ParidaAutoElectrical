import { MapPin, Phone, Mail, MessageCircle, Facebook, Instagram, Youtube } from 'lucide-react';
import type { StoreConfig } from '../types';

interface FooterProps {
  storeConfig: StoreConfig;
  onNavigateCatalog: () => void;
  onNavigateOrders: () => void;
  onNavigateAdmin: () => void;
}

export function Footer({
  storeConfig,
  onNavigateCatalog,
  onNavigateOrders,
  onNavigateAdmin,
}: FooterProps) {
  return (
    <footer className="bg-slate-950 text-slate-300 border-t border-slate-800">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pb-10 border-b border-slate-800">
          {/* Parida Auto Electrical Official Logo */}
          <div className="md:col-span-5 space-y-4">
            <div className="inline-flex items-center bg-white rounded-xl px-4 py-2.5 border border-slate-200/80 shadow-xs">
              <img
                src="/assets/aistudio/PARIDA_Auto_Electrical_Logo_74d75035.png"
                alt={storeConfig.shopName}
                referrerPolicy="no-referrer"
                className="h-16 sm:h-20 w-auto max-w-[260px] object-contain"
              />
            </div>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              Genuine alternators, starter assemblies, headlamps, sensors, and wiring relays for
              workshops and field technicians.
            </p>
          </div>

          {/* Contact Phone & Address */}
          <div className="md:col-span-4 space-y-3 text-sm">
            <h3 className="font-display text-sm font-semibold text-white">
              Workshop &amp; Counter Address
            </h3>
            <div className="flex items-start gap-2.5 text-slate-300">
              <MapPin className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <span>{storeConfig.address}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <Phone className="w-4 h-4 text-amber-400 shrink-0" />
              <a
                href={`tel:${storeConfig.ownerPhone.replace(/\s+/g, '')}`}
                className="font-mono text-white hover:text-amber-400 transition-colors tabular-nums"
              >
                {storeConfig.ownerPhone}
              </a>
            </div>
            <div className="flex items-center gap-2.5">
              <Mail className="w-4 h-4 text-amber-400 shrink-0" />
              <a
                href={`mailto:${storeConfig.ownerEmail}`}
                className="text-slate-300 hover:text-amber-400 transition-colors break-all"
              >
                {storeConfig.ownerEmail}
              </a>
            </div>
          </div>

          {/* Quick Links & Social Media */}
          <div className="md:col-span-3 space-y-4 text-sm">
            <h3 className="font-display text-sm font-semibold text-white">
              Navigation &amp; Social
            </h3>
            <ul className="space-y-2 text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={onNavigateCatalog}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Electrical Parts Catalog
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onNavigateOrders}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Track Customer Order
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={onNavigateAdmin}
                  className="hover:text-white transition-colors cursor-pointer"
                >
                  Owner Inventory Console
                </button>
              </li>
            </ul>

            <div className="flex items-center gap-2.5 pt-1">
              <a
                href={`https://wa.me/${storeConfig.ownerWhatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Parida Auto Electrical on WhatsApp"
                className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 inline-flex items-center justify-center text-slate-300 hover:text-white hover:border-amber-600 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
              </a>
              <a
                href="https://www.instagram.com/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Parida Auto Electrical on Instagram"
                className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 inline-flex items-center justify-center text-slate-300 hover:text-white hover:border-amber-600 transition-colors"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="https://www.facebook.com/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Parida Auto Electrical on Facebook"
                className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 inline-flex items-center justify-center text-slate-300 hover:text-white hover:border-amber-600 transition-colors"
              >
                <Facebook className="w-4 h-4" />
              </a>
              <a
                href="https://www.youtube.com/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Parida Auto Electrical on YouTube"
                className="w-10 h-10 rounded-lg bg-slate-900 border border-slate-800 inline-flex items-center justify-center text-slate-300 hover:text-white hover:border-amber-600 transition-colors"
              >
                <Youtube className="w-4 h-4" />
              </a>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} {storeConfig.shopName}. All rights reserved.</p>
          <p>Mon–Sat · 09:00 AM – 08:30 PM IST</p>
        </div>
      </div>
    </footer>
  );
}
