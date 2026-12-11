import React, { useState } from 'react';
import { Mail, CheckCircle2, AlertCircle } from 'lucide-react';
import { api } from '../services/api';

export const Subscribe: React.FC = () => {
  const [email, setEmail] = useState('');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || isSubmitting) return;
    setError('');
    try {
      setIsSubmitting(true);
      await api.subscribeNewsletter(email.trim());
      setIsSubscribed(true);
      setTimeout(() => {
        setIsSubscribed(false);
        setEmail('');
      }, 4500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to subscribe right now. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="subscribe" className="w-full max-w-[1240px] mx-auto py-16 lg:py-24 px-6 sm:px-8">
      <div className="rounded-3xl bg-slate-50 border border-slate-200/80 px-6 py-12 sm:px-12 sm:py-16 lg:px-16">
        <div className="max-w-2xl mx-auto text-center">
          <h2 className="font-volkhov font-bold text-3xl sm:text-4xl text-[#0F162A] leading-tight">
            Get notified when new trips open
          </h2>
          <p className="mt-3 text-sm sm:text-base text-[#475569] leading-relaxed">
            Early access to upcoming Northern Pakistan departures and curated itineraries from Northbound by HBR.
          </p>

          {isSubscribed ? (
            <div className="mt-8 bg-[#0F162A] text-white rounded-xl px-5 py-4 max-w-md mx-auto text-sm font-medium flex items-center justify-center space-x-2.5 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>You&apos;re on the list. We&apos;ll notify you before new trips open.</span>
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 max-w-xl mx-auto"
            >
              <div className="relative flex-1">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your email address"
                  aria-label="Email address"
                  className="w-full bg-white text-[#0F162A] placeholder-slate-400 pl-10 pr-4 py-3.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/40"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="bg-[#0F162A] hover:bg-[#1E293B] text-white font-semibold text-sm px-7 py-3.5 rounded-xl transition-colors whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Subscribing...' : 'Subscribe'}
              </button>
            </form>
          )}

          {error && (
            <div className="mt-4 inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
