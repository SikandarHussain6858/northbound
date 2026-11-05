import React, { useState } from 'react';
import { Home, Menu, X, Building2, UserCircle, CheckCircle2, ShieldCheck, LogOut } from 'lucide-react';

interface HeaderProps {
  onExploreClick?: () => void;
  onWhyUsClick?: () => void;
  onReviewsClick?: () => void;
  user?: { name: string; role: string } | null;
  onSignOut?: () => void;
  onSignInSuccess?: (name: string, role: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  onExploreClick,
  onWhyUsClick,
  onReviewsClick,
  user,
  onSignOut,
  onSignInSuccess,
}) => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isListModalOpen, setIsListModalOpen] = useState(false);
  const [isSignInModalOpen, setIsSignInModalOpen] = useState(false);

  // Sign In Modal State
  const [signInPhone, setSignInPhone] = useState('');
  const [signInRole, setSignInRole] = useState<'student' | 'owner'>('student');
  const [otpSent, setOtpSent] = useState(false);
  const [otpValue, setOtpValue] = useState('');
  const [signInError, setSignInError] = useState('');

  // Host Listing Form State
  const [hostName, setHostName] = useState('');
  const [hostPhone, setHostPhone] = useState('');
  const [hostCity, setHostCity] = useState('Delhi');
  const [hostType, setHostType] = useState('Student PG / Hostel');
  const [hostBedCount, setHostBedCount] = useState('20-50 beds');
  const [hostSubmitted, setHostSubmitted] = useState(false);

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (signInPhone.trim().length < 10) {
      setSignInError('Please enter a valid 10-digit mobile number');
      return;
    }
    setSignInError('');
    setOtpSent(true);
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (otpValue.trim() !== '1234' && otpValue.trim().length !== 4) {
      setSignInError('Please enter code 1234 (demo code)');
      return;
    }
    const displayName = signInRole === 'student' ? 'Aarav Sharma' : 'Rakesh Sharma (Warden)';
    const displayRole = signInRole === 'student' ? 'Student · Delhi Univ' : 'Hostel Owner';
    onSignInSuccess?.(displayName, displayRole);
    setIsSignInModalOpen(false);
    setOtpSent(false);
    setOtpValue('');
    setSignInPhone('');
    setSignInError('');
  };

  const handleHostSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!hostName || !hostPhone) return;
    setHostSubmitted(true);
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full bg-white/95 backdrop-blur-md border-b border-slate-200 transition-all duration-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            {/* Brand Identity */}
            <a href="#" className="flex items-center gap-3 group focus:outline-none">
              <div className="w-10 h-10 rounded-xl bg-slate-900 flex items-center justify-center text-white shadow-sm group-hover:bg-slate-800 transition-colors">
                <Home className="w-5 h-5 stroke-[2]" />
              </div>
              <div className="flex flex-col">
                <span className="text-xl font-semibold tracking-tight text-slate-900 flex items-center">
                  Hostel Walah<span className="text-accent-coral font-bold ml-0.5">.</span>
                </span>
                <span className="text-xs font-normal text-slate-500">
                  Verified Student & Backpacker Stays
                </span>
              </div>
            </a>

            {/* Desktop Navigation Links */}
            <nav className="hidden md:flex items-center gap-8">
              <button
                type="button"
                onClick={onExploreClick}
                className="text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-coral"
              >
                Explore Stays
              </button>
              <a
                href="#top-cities"
                className="text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-coral"
              >
                Popular Cities
              </a>
              <button
                type="button"
                onClick={onWhyUsClick}
                className="text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-coral"
              >
                The 40-Point Audit
              </button>
              <button
                type="button"
                onClick={onReviewsClick}
                className="text-sm font-semibold text-slate-600 hover:text-slate-900 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-coral"
              >
                Resident Stories
              </button>
            </nav>

            {/* Desktop Action Buttons */}
            <div className="hidden md:flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setHostSubmitted(false);
                  setIsListModalOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 border border-slate-300 rounded-xl hover:bg-slate-50 hover:text-slate-900 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-coral"
              >
                <Building2 className="w-4 h-4 text-slate-500" />
                <span>List Your Hostel</span>
              </button>

              {user ? (
                <div className="flex items-center gap-2 pl-2">
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-100 text-slate-800 text-sm font-semibold">
                    <UserCircle className="w-4 h-4 text-slate-600" />
                    <span>{user.name}</span>
                  </div>
                  <button
                    type="button"
                    onClick={onSignOut}
                    title="Sign Out"
                    className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsSignInModalOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100 rounded-xl transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-coral"
                >
                  <UserCircle className="w-4 h-4 text-slate-600" />
                  <span>Sign In</span>
                </button>
              )}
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
                {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {isMobileMenuOpen && (
          <div className="md:hidden border-b border-slate-200 bg-white px-4 pt-3 pb-6 space-y-3">
            <nav className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  onExploreClick?.();
                  setIsMobileMenuOpen(false);
                }}
                className="text-left px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Explore Stays
              </button>
              <a
                href="#top-cities"
                onClick={() => setIsMobileMenuOpen(false)}
                className="text-left px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Popular Cities
              </a>
              <button
                type="button"
                onClick={() => {
                  onWhyUsClick?.();
                  setIsMobileMenuOpen(false);
                }}
                className="text-left px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                The 40-Point Audit
              </button>
              <button
                type="button"
                onClick={() => {
                  onReviewsClick?.();
                  setIsMobileMenuOpen(false);
                }}
                className="text-left px-3 py-2 rounded-lg text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Resident Stories
              </button>
            </nav>

            <div className="pt-3 border-t border-slate-100 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setIsListModalOpen(true);
                  setIsMobileMenuOpen(false);
                }}
                className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 border border-slate-300 rounded-xl hover:bg-slate-50"
              >
                <Building2 className="w-4 h-4 text-slate-500" />
                <span>List Your Hostel</span>
              </button>

              {user ? (
                <div className="flex items-center justify-between px-3 py-2 bg-slate-100 rounded-xl text-sm font-semibold text-slate-800">
                  <span>Signed in as {user.name}</span>
                  <button onClick={onSignOut} className="text-xs text-rose-600 font-bold">
                    Sign Out
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIsSignInModalOpen(true);
                    setIsMobileMenuOpen(false);
                  }}
                  className="w-full flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-slate-900 rounded-xl hover:bg-slate-800"
                >
                  <UserCircle className="w-4 h-4" />
                  <span>Sign In</span>
                </button>
              )}
            </div>
          </div>
        )}
      </header>

      {/* "List Your Hostel" Interactive Dialog Modal */}
      {isListModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 relative">
            <button
              type="button"
              onClick={() => setIsListModalOpen(false)}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>

            {!hostSubmitted ? (
              <form onSubmit={handleHostSubmit}>
                <div className="flex items-center gap-3 mb-4">
                  <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-900 flex items-center justify-center">
                    <Building2 className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-2xl font-semibold text-slate-900">Partner With Hostel Walah</h3>
                    <p className="text-sm font-normal text-slate-500">Zero commission. Verified campus students only.</p>
                  </div>
                </div>

                <div className="space-y-4 text-sm">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Your Full Name / Manager Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Ramesh Chandra"
                      value={hostName}
                      onChange={(e) => setHostName(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-accent-coral text-slate-900"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        Contact Mobile (+91)
                      </label>
                      <input
                        type="tel"
                        required
                        placeholder="98765 43210"
                        value={hostPhone}
                        onChange={(e) => setHostPhone(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-accent-coral text-slate-900"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        Property City
                      </label>
                      <select
                        value={hostCity}
                        onChange={(e) => setHostCity(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-accent-coral text-slate-900 bg-white"
                      >
                        <option value="Delhi">Delhi NCR</option>
                        <option value="Bengaluru">Bengaluru</option>
                        <option value="Pune">Pune</option>
                        <option value="Kota">Kota</option>
                        <option value="Mumbai">Mumbai</option>
                        <option value="Dehradun">Dehradun</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        Accommodation Type
                      </label>
                      <select
                        value={hostType}
                        onChange={(e) => setHostType(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-accent-coral text-slate-900 bg-white"
                      >
                        <option value="Student PG / Hostel">Student PG / Hostel</option>
                        <option value="Backpacker Hostel">Backpacker Hostel</option>
                        <option value="Girls Only Residency">Girls Only Residency</option>
                        <option value="Private Studio PG">Private Studio PG</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        Total Bed Capacity
                      </label>
                      <select
                        value={hostBedCount}
                        onChange={(e) => setHostBedCount(e.target.value)}
                        className="w-full px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-accent-coral text-slate-900 bg-white"
                      >
                        <option value="10-25 beds">10-25 beds</option>
                        <option value="25-50 beds">25-50 beds</option>
                        <option value="50-100 beds">50-100 beds</option>
                        <option value="100+ beds">100+ beds</option>
                      </select>
                    </div>
                  </div>

                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs text-slate-600 flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Free on-site 40-point hygiene & security audit included before listing goes live.</span>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-sm transition-colors"
                  >
                    Schedule Free Property Audit
                  </button>
                </div>
              </form>
            ) : (
              <div className="text-center py-4 space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6" />
                </div>
                <h3 className="text-2xl font-semibold text-slate-900">Audit Request Received!</h3>
                <p className="text-sm font-normal text-slate-600 max-w-sm mx-auto">
                  Thank you, <strong>{hostName}</strong>. Our {hostCity} regional campus manager will call you at{' '}
                  <strong>+91 {hostPhone}</strong> within 2 business hours to schedule your on-site verification.
                </p>
                <div className="p-3 bg-slate-50 rounded-xl text-xs text-slate-500">
                  Direct helpline: +91 (011) 4590-HOSTEL (Mon–Sat, 9 AM – 7 PM)
                </div>
                <button
                  type="button"
                  onClick={() => setIsListModalOpen(false)}
                  className="px-6 py-2.5 bg-slate-900 text-white rounded-xl text-sm font-semibold hover:bg-slate-800"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* "Sign In" Interactive Dialog Modal */}
      {isSignInModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 relative">
            <button
              type="button"
              onClick={() => {
                setIsSignInModalOpen(false);
                setOtpSent(false);
                setSignInError('');
              }}
              className="absolute top-4 right-4 p-2 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              aria-label="Close modal"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 rounded-xl bg-slate-100 text-slate-900 flex items-center justify-center">
                <UserCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-2xl font-semibold text-slate-900">Sign In to Hostel Walah</h3>
                <p className="text-sm font-normal text-slate-500">Manage bookings & resident preferences</p>
              </div>
            </div>

            {/* Role Switcher */}
            <div className="grid grid-cols-2 p-1 bg-slate-100 rounded-xl mb-4 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setSignInRole('student')}
                className={`py-2 rounded-lg transition-all ${
                  signInRole === 'student' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Student / Traveler
              </button>
              <button
                type="button"
                onClick={() => setSignInRole('owner')}
                className={`py-2 rounded-lg transition-all ${
                  signInRole === 'owner' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Hostel Owner / Warden
              </button>
            </div>

            {!otpSent ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Mobile Phone Number
                  </label>
                  <div className="flex rounded-xl border border-slate-300 overflow-hidden focus-within:ring-2 focus-within:ring-accent-coral">
                    <span className="px-3 py-2 bg-slate-50 text-slate-600 text-sm font-semibold border-r border-slate-300 flex items-center">
                      +91
                    </span>
                    <input
                      type="tel"
                      required
                      maxLength={10}
                      placeholder="98765 43210"
                      value={signInPhone}
                      onChange={(e) => setSignInPhone(e.target.value.replace(/\D/g, ''))}
                      className="w-full px-3 py-2 text-sm text-slate-900 focus:outline-none"
                    />
                  </div>
                  {signInError && <p className="text-xs text-rose-600 mt-1">{signInError}</p>}
                </div>

                <p className="text-xs text-slate-500 leading-relaxed">
                  We will send a 4-digit verification code. Zero spam, ever.
                </p>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-sm transition-colors"
                >
                  Get Verification Code
                </button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-4">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-sm font-semibold text-slate-700">
                      Enter 4-Digit Code
                    </label>
                    <button
                      type="button"
                      onClick={() => setOtpSent(false)}
                      className="text-xs text-slate-500 hover:text-slate-900"
                    >
                      Change number (+91 {signInPhone})
                    </button>
                  </div>
                  <input
                    type="text"
                    maxLength={4}
                    autoFocus
                    placeholder="1234"
                    value={otpValue}
                    onChange={(e) => setOtpValue(e.target.value)}
                    className="w-full text-center tracking-widest text-xl font-bold py-2 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-accent-coral text-slate-900"
                  />
                  <p className="text-[11px] text-slate-400 text-center mt-1">Hint: enter demo code 1234</p>
                  {signInError && <p className="text-xs text-rose-600 mt-1">{signInError}</p>}
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl text-sm transition-colors"
                >
                  Verify & Sign In
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
};
