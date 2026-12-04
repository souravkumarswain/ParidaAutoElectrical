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
    <header className="sticky top-0 z-40 bg-white border-b border-slate-200">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Brand Logo */}
        <a
          href="#catalog"
          onClick={(e) => {
            e.preventDefault();
            handleNavClick('catalog');
          }}
          aria-label="Parida Auto Electrical — Home"
          className="inline-flex items-center shrink-0"
        >
          <img
            src="/assets/aistudio/PARIDA_Auto_Electrical_Logo_74d75035.png"
            alt="Parida Auto Electrical"
            referrerPolicy="no-referrer"
            className="h-10 sm:h-12 w-auto max-w-[180px] object-contain mix-blend-multiply brightness-[1.01]"
          />
        </a>

        {/* Zone 2: 5 concise single-line text nav links */}
        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors cursor-pointer ${
                  isActive
                    ? 'text-slate-900 border-amber-600 font-semibold'
                    : 'border-transparent hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action + mobile menu button */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenCart}
            className="inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-white bg-slate-900 rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[40px] cursor-pointer"
          >
            <ShoppingBag className="w-4 h-4 text-amber-400 shrink-0" />
            <span className="tabular-nums">Parts Bag ({cartCount})</span>
          </button>

          <button
            type="button"
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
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
                className={`w-full text-left px-3 py-3 rounded-lg text-sm font-medium transition-colors min-h-[44px] ${
                  isActive
                    ? 'bg-slate-900 text-white'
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
