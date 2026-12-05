import { useState } from 'react';
import { Menu, ShoppingBag, X } from 'lucide-react';

export type ActiveSection = 'catalog' | 'fitment' | 'reviews' | 'orders' | 'admin';

interface HeaderProps {
  cartCount: number;
  activeView: ActiveSection;
  onNavigate: (section: ActiveSection) => void;
  onOpenCart: () => void;
}

export function Header({ cartCount, activeView, onNavigate, onOpenCart }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const navItems: { id: ActiveSection; label: string }[] = [
    { id: 'catalog', label: 'Catalog' },
    { id: 'fitment', label: 'Vehicle Fitment' },
    { id: 'reviews', label: 'Reviews' },
    { id: 'orders', label: 'Track Order' },
    { id: 'admin', label: 'Admin' },
  ];

  const handleNavClick = (id: ActiveSection) => {
    setMobileMenuOpen(false);
    onNavigate(id);
  };

  return (
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200 shadow-[0_2px_16px_-4px_rgba(11,59,140,0.12)]">
      {/* Signature Brand Accent Stripe */}
      <div
        aria-hidden="true"
        className="h-[3px] w-full bg-gradient-to-r from-[#0b3b8c] via-[#1d4ed8] to-[#f97316]"
      />

      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-16 sm:h-[74px] flex items-center justify-between gap-8">
        {/* Zone 1: Brand Logo */}
        <a
          href="#catalog"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('catalog');
          }}
          aria-label="Parida Auto Electrical — Home"
          className="inline-flex items-center shrink-0 py-1 transition-transform duration-200 hover:scale-[1.02]"
        >
          <img
            src="/assets/aistudio/PARIDA_Auto_Electrical_Logo_74d75035.png"
            alt="Parida Auto Electrical"
            referrerPolicy="no-referrer"
            className="h-12 sm:h-14 w-auto max-w-[205px] object-contain mix-blend-multiply brightness-[1.01]"
          />
        </a>

        {/* Zone 2: 5 concise single-line text nav links with full-height active bar */}
        <nav className="hidden md:flex items-stretch h-full gap-7 text-[15px] font-medium text-slate-600">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`inline-flex items-center whitespace-nowrap shrink-0 border-b-[3px] transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#0b3b8c] border-[#f97316] font-semibold'
                    : 'border-transparent hover:text-[#0b3b8c] hover:border-blue-200'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action + mobile menu button */}
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Parts Bag (${cartCount})`}
            className={`relative inline-flex items-center justify-center w-11 h-11 sm:w-auto sm:h-auto sm:gap-2 sm:px-5 sm:py-2.5 text-xs sm:text-sm font-semibold text-white rounded-xl transition-all whitespace-nowrap shrink-0 sm:min-h-[42px] cursor-pointer shadow-xs ${
              cartCount > 0
                ? 'bg-[#ea580c] hover:bg-[#c2410c]'
                : 'bg-[#0b3b8c] hover:bg-[#082c6b]'
            }`}
          >
            <ShoppingBag
              className={`w-5 h-5 sm:w-4 sm:h-4 shrink-0 ${
                cartCount > 0 ? 'text-white' : 'text-orange-300'
              }`}
            />
            <span className="hidden sm:inline tabular-nums">Parts Bag ({cartCount})</span>
            {cartCount > 0 && (
              <span className="sm:hidden absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#0b3b8c] text-white text-[10px] font-bold flex items-center justify-center tabular-nums border-2 border-white">
                {cartCount}
              </span>
            )}
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-11 h-11 rounded-xl border border-slate-200 text-[#0b3b8c] hover:bg-slate-50 cursor-pointer"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Field-Technician Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-200 bg-white px-4 py-3 space-y-1">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full text-left px-3.5 py-3 rounded-xl text-sm font-medium transition-colors min-h-[44px] ${
                  isActive
                    ? 'bg-[#0b3b8c] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      )}
    </header>
  );
}
