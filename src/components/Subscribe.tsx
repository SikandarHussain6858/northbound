import React, { useState } from 'react';
import { api } from '../services/api';

export const Subscribe: React.FC = () => {
  const [email, setEmail] = useState('');
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || isSubmitting) return;
    try {
      setIsSubmitting(true);
      await api.subscribeNewsletter(email.trim());
      setIsSubscribed(true);
      setTimeout(() => {
        setIsSubscribed(false);
        setEmail('');
      }, 4000);
    } catch {
      // Keep input for retry
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section id="subscribe" className="relative w-full max-w-[1240px] mx-auto py-16 px-6 sm:px-8">
      {/* Decorative Plus Grid in Bottom-Right Corner */}
      <div className="absolute -bottom-2 -right-2 pointer-events-none select-none opacity-40 sm:opacity-80">
        <div className="grid grid-cols-4 gap-3 text-xs sm:text-base font-bold text-[#E2E8F0]">
          {Array.from({ length: 16 }).map((_, idx) => (
            <span
              key={idx}
              className={
                idx === 2
                  ? 'text-[#0F162A]'
                  : idx === 12
                  ? 'text-[#475569]'
                  : 'text-[#E2E8F0]'
              }
            >
              +
            </span>
          ))}
        </div>
      </div>

      {/* Main Banner Container */}
      <div className="relative bg-[#0F162A]/[0.04] border border-[#0F162A]/10 rounded-tl-[20px] rounded-tr-[80px] sm:rounded-tr-[129px] rounded-bl-[20px] rounded-br-[20px] p-8 sm:p-14 lg:p-20 overflow-hidden">
        {/* Floating Paper Airplane Send Icon on Top Right */}
        <div className="absolute top-0 right-0 sm:top-[-2px] sm:right-[-2px] w-[50px] sm:w-[70px] h-[50px] sm:h-[70px] z-20 pointer-events-none">
          <img
            src="/assets/northbound-send.svg"
            alt=""
            className="w-full h-full object-contain drop-shadow-md"
          />
        </div>

        {/* Decorative Ring Background Shapes */}
        <div className="absolute -bottom-20 -left-20 w-[350px] h-[350px] pointer-events-none select-none opacity-10 filter grayscale">
          <img src="/assets/7a332.svg" alt="" className="w-full h-full object-contain" />
        </div>
        <div className="absolute -top-16 -right-16 w-[300px] h-[300px] pointer-events-none select-none opacity-10 filter grayscale">
          <img src="/assets/ac280.svg" alt="" className="w-full h-full object-contain" />
        </div>

        {/* Content */}
        <div className="relative z-10 max-w-[860px] mx-auto text-center">
          <h2 className="font-poppins font-semibold text-2xl sm:text-3xl lg:text-[33px] leading-snug sm:leading-[54px] text-[#0F162A] mb-10 sm:mb-14">
            Subscribe to get exclusive itineraries, latest expeditions, and <br className="hidden md:inline" />
            special offers from Northbound by HBR
          </h2>

          {isSubscribed ? (
            <div className="bg-[#0F162A] text-white rounded-xl px-6 py-4 max-w-md mx-auto text-center font-medium animate-fadeIn shadow-lg">
              🎉 Thank you for subscribing to Northbound by HBR! We will be in touch soon.
            </div>
          ) : (
            <form
              onSubmit={handleSubmit}
              className="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6 max-w-[620px] mx-auto"
            >
              {/* Email Input Field */}
              <div className="relative w-full sm:w-[420px]">
                <div className="absolute inset-y-0 left-0 pl-6 flex items-center pointer-events-none">
                  <img
                    src="/assets/a24bf.svg"
                    alt="mail"
                    className="w-5 h-4 object-contain opacity-70"
                  />
                </div>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your email address"
                  className="w-full bg-white text-[#0F162A] placeholder-[#475569]/60 pl-16 pr-6 py-4 sm:py-5 rounded-[10px] font-poppins text-sm sm:text-base outline-none focus:ring-2 focus:ring-[#0F162A]/30 border border-slate-200/80 shadow-sm"
                />
              </div>

              {/* Subscribe Button */}
              <button
                type="submit"
                className="w-full sm:w-auto bg-[#0F162A] hover:bg-[#1E293B] text-white font-opensans font-semibold text-[17px] px-8 sm:px-10 py-4 sm:py-5 rounded-[10px] shadow-[0px_10px_25px_0px_rgba(15,22,42,0.2)] hover:shadow-lg transition-all hover:scale-[1.02] active:scale-[0.98] whitespace-nowrap"
              >
                Subscribe
              </button>
            </form>
          )}
        </div>
      </div>
    </section>
  );
};
