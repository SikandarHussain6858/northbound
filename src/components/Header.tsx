import React, { useState } from 'react';
import { Home, Menu, X, Building2, UserCircle, PhoneCall } from 'lucide-react';

interface HeaderProps {
  onExploreClick?: () => void;
  onWhyUsClick?: () => void;
  onReviewsClick?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onExploreClick,
  onWhyUsClick,
  onReviewsClick,
}) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isListModalOpen, setIsListModalOpen] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-50 w-full bg-white/90 backdrop-blur-md border-b border-slate-200 transition-all duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-20">
            {/* Brand Logo */}
            <a href="#" className="flex items-center gap-2.5 group">
              <div className="w-10 h-10 rounded-xl bg-accent-coral flex items-center justify-center text-white shadow-md shadow-accent-coral/25 group-hover:scale-105 transition-transform duration-200">
                <Home className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div className="flex flex-col">
                <span className="text-xl font-bold tracking-tight text-slate-900 flex items-center gap-1">
                  Hostel <span className="text-accent-coral">Walah</span>
                  <span className="inline-block w-1.5 h-1.5 rounded-full bg-accent-coral"></span>
                </span>
                <span className="text-[11px] font-medium text-slate-500 uppercase tracking-wider">
                  Verified Stays
                </span>
              </div>
            </a>

            {/* Desktop Navigation Links */}
            <nav className="hidden md:flex items-center gap-8">
              <button
                onClick={onExploreClick}
                className="text-sm font-semibold text-slate-700 hover:text-accent-coral transition-colors"
              >
                Explore Hostels
              </button>
              <a
                href="#top-cities"
                className="text-sm font-semibold text-slate-700 hover:text-accent-coral transition-colors"
              >
                Top Cities
              </a>
              <button
                onClick={onWhyUsClick}
                className="text-sm font-semibold text-slate-700 hover:text-accent-coral transition-colors"
              >
                Why Hostel Walah
              </button>
              <button
                onClick={onReviewsClick}
                className="text-sm font-semibold text-slate-700 hover:text-accent-coral transition-colors"
              >
                Student Reviews
              </button>
            </nav>

            {/* Desktop Action Buttons */}
            <div className="hidden md:flex items-center gap-3">
              <button
                onClick={() => setIsListModalOpen(true)}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 border border-slate-300 rounded-xl hover:bg-slate-50 hover:border-slate-400 transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-accent-coral focus:ring-offset-2"
              >
                <Building2 className="w-4 h-4 text-slate-500" />
                List Your Hostel
              </button>
              <button
                onClick={() => alert('Sign In / Registration modal will open')}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100 rounded-xl transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-accent-coral focus:ring-offset-2"
              >
                <UserCircle className="w-4 h-4 text-slate-600" />
                Sign In
              </button>
            </div>

            {/* Mobile Hamburger Button */}
            <div className="flex md:hidden items-center gap-2">
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-expanded={isMobileMenuOpen}
                aria-label="Toggle navigation menu"
                className="p-2 rounded-xl text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-accent-coral"
              >
                {isMobileMenuOpen ? (
                  <X className="w-6 h-6" />
                ) : (
                  <Menu className="w-6 h-6" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-b border-slate-200 bg-white px-4 pt-3 pb-6 space-y-3 animate-fadeIn">
            <nav className="flex flex-col gap-2">
              <button
                onClick={() => {
                  onExploreClick?.();
                  setIsMobileMenuOpen(false);
                }}
                className="text-left px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-accent-coral"
              >
                Explore Hostels
              </button>
              <a
                href="#top-cities"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-left px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-accent-coral"
              >
                Top Cities
              </a>
              <button
                onClick={() => {
                  onWhyUsClick?.();
                  setIsMobileMenuOpen(false);
                }}
                className="text-left px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-accent-coral"
              >
                Why Hostel Walah
              </button>
              <button
                onClick={() => {
                  onReviewsClick?.();
                  setIsMobileMenuOpen(false);
                }}
                className="text-left px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50 hover:text-accent-coral"
              >
                Student Reviews
              </button>
            </nav>

            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2.5">
              <button
                onClick={() => {
                  setIsListModalOpen(true);
                  setIsMobileMenuOpen(false);
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 border border-slate-300 rounded-xl hover:bg-slate-50"
              >
                <Building2 className="w-4 h-4 text-slate-500" />
                List Your Hostel
              </button>
              <button
                onClick={() => {
                  alert('Sign In modal will open');
                  setIsMobileMenuOpen(false);
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-xl hover:bg-slate-800"
              >
                <UserCircle className="w-4 h-4" />
                Sign In
              </button>
            </div>
          </div>
        )}
      </header>

      {/* "List Your Hostel" Dialog Modal */}
      {isListModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 relative animate-scaleUp">
            <button
              onClick={() => setIsListModalOpen(false)}
              className="absolute top-4 right-4 p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-xl bg-accent-coral/10 text-accent-coral flex items-center justify-center">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-xl font-bold text-slate-900">Partner with Hostel Walah</h3>
                <p className="text-xs text-slate-500">Fill your beds with verified students & travelers</p>
              </div>
            </div>
            <div className="space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed">
                Join over 1,200+ hostel owners who get verified bookings, zero hidden commission fees, and automated guest KYC verification.
              </p>
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200/80 flex items-center gap-3">
                <PhoneCall className="w-5 h-5 text-accent-coral shrink-0" />
                <span className="text-xs text-slate-700">
                  Speak directly with our Onboarding Team: <strong>+91 (011) 4590-HOSTEL</strong>
                </span>
              </div>
              <button
                onClick={() => {
                  alert('Thank you for expressing interest! Our partner onboarding specialist will reach out shortly.');
                  setIsListModalOpen(false);
                }}
                className="w-full py-3 bg-accent-coral hover:bg-accent-coral-hover text-white font-semibold rounded-xl text-sm shadow-md shadow-accent-coral/20 transition-all duration-150"
              >
                Request Host Onboarding Callback
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
