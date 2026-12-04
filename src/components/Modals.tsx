import React, { useState } from 'react';
import { BrandLogo } from './BrandLogo';

interface VideoModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const VideoModal: React.FC<VideoModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-3xl bg-[#0F162A] rounded-2xl overflow-hidden shadow-2xl border border-white/10">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black transition-colors"
          aria-label="Close modal"
        >
          ✕
        </button>
        <div className="aspect-video w-full bg-black flex items-center justify-center">
          <iframe
            className="w-full h-full"
            src="https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ?autoplay=1"
            title="Northbound by HBR Expedition Demo"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
      </div>
    </div>
  );
};

interface AuthModalProps {
  isOpen: boolean;
  mode: 'login' | 'signup';
  onClose: () => void;
  onSwitchMode: (mode: 'login' | 'signup') => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  mode,
  onClose,
  onSwitchMode,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    setTimeout(() => {
      setSubmitted(false);
      onClose();
    }, 1500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm animate-fadeIn">
      <div className="relative w-full max-w-md bg-white rounded-[24px] p-8 shadow-2xl border border-slate-100">
        <button
          onClick={onClose}
          className="absolute top-6 right-6 text-slate-400 hover:text-slate-700 text-lg transition-colors"
        >
          ✕
        </button>

        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <BrandLogo variant="dark" imgClassName="h-9" />
          </div>
          <h3 className="font-volkhov font-bold text-2xl text-[#0F162A]">
            {mode === 'login' ? 'Welcome Back!' : 'Start Your Expedition'}
          </h3>
          <p className="text-sm text-[#475569] font-poppins mt-1">
            {mode === 'login'
              ? 'Log in to manage your bookings and explore destinations'
              : 'Join Northbound by HBR for curated journeys worldwide'}
          </p>
        </div>

        {submitted ? (
          <div className="py-8 text-center text-[#0F162A] font-poppins font-medium animate-fadeIn">
            ✓ Successfully authenticated! Welcome aboard Northbound.
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4 font-poppins">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-semibold text-[#0F162A] mb-1 uppercase tracking-wider">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Maria Johnson"
                  className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/40"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#0F162A] mb-1 uppercase tracking-wider">
                Email Address
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/40"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#0F162A] mb-1 uppercase tracking-wider">
                Password
              </label>
              <input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/40"
              />
            </div>

            <button
              type="submit"
              className="w-full bg-[#0F162A] hover:bg-[#1E293B] text-white font-medium py-3.5 rounded-xl shadow-[0px_10px_25px_0px_rgba(15,22,42,0.2)] transition-all mt-4"
            >
              {mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        )}

        <div className="mt-6 text-center text-sm text-[#475569] font-poppins">
          {mode === 'login' ? (
            <>
              Don't have an account?{' '}
              <button
                onClick={() => onSwitchMode('signup')}
                className="text-[#0F162A] font-semibold hover:underline"
              >
                Sign up
              </button>
            </>
          ) : (
            <>
              Already have an account?{' '}
              <button
                onClick={() => onSwitchMode('login')}
                className="text-[#0F162A] font-semibold hover:underline"
              >
                Log in
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
