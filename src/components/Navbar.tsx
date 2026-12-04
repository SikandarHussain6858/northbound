import React, { useEffect, useState } from 'react';
import { BrandLogo } from './BrandLogo';

interface NavbarProps {
  onLoginClick?: () => void;
  onSignUpClick?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({ onLoginClick, onSignUpClick }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedLang, setSelectedLang] = useState('EN');
  const [langDropdownOpen, setLangDropdownOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Solid style when scrolled or when the mobile menu is open
  const solid = scrolled || mobileMenuOpen;
  const ink = solid ? 'text-[#0F162A] hover:text-[#475569]' : 'text-white hover:text-white/75';

  const navLinks = [
    { name: 'Destinations', href: '#destinations' },
    { name: 'Upcoming Trips', href: '#upcoming-trips' },
    { name: 'Past Expeditions', href: '#past-trips' },
    { name: 'How It Works', href: '#booking-steps' },
    { name: 'Reviews', href: '#testimonials' },
  ];

  return (
    <header
      className={`fixed top-0 inset-x-0 z-50 transition-[background-color,box-shadow,padding] duration-500 ${
        solid
          ? 'bg-white/90 backdrop-blur-md shadow-[0_8px_30px_rgba(15,22,42,0.08)] py-3'
          : 'bg-transparent py-6'
      }`}
    >
      <div className="w-full max-w-[1240px] mx-auto px-6 sm:px-8">
        <div className="flex items-center justify-between">
          <a href="#" className="flex-shrink-0 flex items-center">
            <BrandLogo variant={solid ? 'dark' : 'light'} imgClassName="h-[36px] sm:h-[40px]" />
          </a>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center space-x-7 xl:space-x-9">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                className={`group relative font-medium text-[15px] xl:text-[16px] transition-colors ${ink}`}
              >
                {link.name}
                <span className="absolute -bottom-1 left-0 h-[2px] w-full origin-left scale-x-0 bg-current transition-transform duration-300 group-hover:scale-x-100" />
              </a>
            ))}

            <button onClick={onLoginClick} className={`font-medium text-[15px] xl:text-[16px] transition-colors ${ink}`}>
              Login
            </button>

            <button
              onClick={onSignUpClick}
              className={`font-medium text-[15px] xl:text-[16px] px-5 py-2 rounded-full border transition-all ${
                solid
                  ? 'border-[#0F162A] text-[#0F162A] hover:bg-[#0F162A] hover:text-white'
                  : 'border-white/70 text-white hover:bg-white hover:text-[#0F162A]'
              }`}
            >
              Sign up
            </button>

            {/* Language Selector */}
            <div className="relative">
              <button
                onClick={() => setLangDropdownOpen(!langDropdownOpen)}
                className={`flex items-center space-x-1 font-medium text-[15px] xl:text-[16px] transition-colors ${ink}`}
              >
                <span>{selectedLang}</span>
                <img
                  src="/assets/58fc9.svg"
                  alt=""
                  className={`w-[9px] h-[5px] transition-transform ${langDropdownOpen ? 'rotate-180' : ''} ${
                    solid ? '' : 'invert'
                  }`}
                />
              </button>

              {langDropdownOpen && (
                <div className="absolute right-0 mt-2 w-24 bg-white rounded-lg shadow-lg border border-slate-100 py-1 text-sm z-50 animate-fadeIn">
                  {['EN', 'ES', 'FR', 'DE'].map((lang) => (
                    <button
                      key={lang}
                      onClick={() => {
                        setSelectedLang(lang);
                        setLangDropdownOpen(false);
                      }}
                      className={`w-full text-left px-4 py-2 hover:bg-slate-50 font-medium ${
                        selectedLang === lang ? 'text-[#0F162A] font-bold' : 'text-[#475569]'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </nav>

          {/* Mobile Hamburger Button */}
          <div className="lg:hidden flex items-center">
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className={`focus:outline-none p-2 transition-colors ${ink}`}
              aria-label="Toggle menu"
              aria-expanded={mobileMenuOpen}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                {mobileMenuOpen ? (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                ) : (
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                )}
              </svg>
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Menu */}
        {mobileMenuOpen && (
          <div className="lg:hidden mt-4 bg-white rounded-2xl shadow-xl border border-slate-100 p-6 flex flex-col space-y-4 animate-fadeIn">
            {navLinks.map((link) => (
              <a
                key={link.name}
                href={link.href}
                onClick={() => setMobileMenuOpen(false)}
                className="text-[#0F162A] font-medium text-[16px] hover:text-[#475569] transition-colors py-1"
              >
                {link.name}
              </a>
            ))}
            <div className="pt-2 border-t border-slate-100 flex flex-col space-y-3">
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onLoginClick?.();
                }}
                className="text-left text-[#0F162A] font-medium text-[16px] hover:text-[#475569] transition-colors py-1"
              >
                Login
              </button>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  onSignUpClick?.();
                }}
                className="border border-[#0F162A] text-[#0F162A] hover:bg-[#0F162A] hover:text-white font-medium text-[16px] px-5 py-2.5 rounded-full text-center transition-all"
              >
                Sign up
              </button>
            </div>
          </div>
        )}
      </div>
    </header>
  );
};
