import React from 'react';
import { Facebook, Instagram, Twitter } from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { usePublicSettings } from '../services/api';

interface FooterProps {
  onTrackBookingClick?: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onTrackBookingClick }) => {
  const settings = usePublicSettings();

  return (
    <footer className="w-full max-w-[1240px] mx-auto pt-16 pb-12 px-6 sm:px-8 border-t border-slate-200/80">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-12">
        {/* Col 1: Brand & Bio */}
        <div className="lg:col-span-4">
          <a href="#" className="inline-block mb-4">
            <BrandLogo variant="dark" imgClassName="h-[36px] sm:h-[40px]" />
          </a>
          <p className="text-[#475569] font-poppins text-sm leading-relaxed max-w-[280px]">
            {settings.introduction}
          </p>
        </div>

        {/* Col 2: Explore */}
        <div className="lg:col-span-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
            Explore
          </h4>
          <ul className="space-y-2.5 font-poppins font-medium text-sm text-[#475569]">
            <li>
              <a href="#upcoming-trips" className="hover:text-[#0F162A] transition-colors">
                Upcoming Trips
              </a>
            </li>
            <li>
              <a href="#past-trips" className="hover:text-[#0F162A] transition-colors">
                Past Trips
              </a>
            </li>
            <li>
              <a href="#booking-steps" className="hover:text-[#0F162A] transition-colors">
                How It Works
              </a>
            </li>
            <li>
              <a href="#testimonials" className="hover:text-[#0F162A] transition-colors">
                Reviews
              </a>
            </li>
            {onTrackBookingClick && (
              <li>
                <button
                  type="button"
                  onClick={onTrackBookingClick}
                  className="hover:text-[#0F162A] transition-colors text-left"
                >
                  Track Booking
                </button>
              </li>
            )}
          </ul>
        </div>

        {/* Col 3: Contact */}
        <div className="lg:col-span-3">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
            Contact
          </h4>
          <ul className="space-y-2.5 font-poppins font-medium text-sm text-[#475569]">
            <li>
              <a href={`mailto:${settings.contactEmail}`} className="hover:text-[#0F162A] transition-colors break-all">
                {settings.contactEmail}
              </a>
            </li>
            <li>
              <a href={`tel:${settings.supportPhone}`} className="hover:text-[#0F162A] transition-colors">
                {settings.supportPhone}
              </a>
            </li>
            <li>
              <a
                href={`https://wa.me/${settings.whatsappNumber.replace(/[^0-9]/g, '')}`}
                target="_blank"
                rel="noreferrer"
                className="hover:text-[#0F162A] transition-colors"
              >
                WhatsApp: {settings.whatsappNumber}
              </a>
            </li>
          </ul>
        </div>

        {/* Col 4: Social */}
        <div className="lg:col-span-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
            Follow Us
          </h4>
          <div className="flex items-center space-x-2.5">
            <a
              href={settings.socialLinks.facebook || 'https://facebook.com'}
              target="_blank"
              rel="noreferrer"
              className="w-10 h-10 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-[#0F162A] hover:border-slate-300 transition-colors flex items-center justify-center"
              aria-label="Facebook"
            >
              <Facebook className="w-4 h-4" />
            </a>

            <a
              href={settings.socialLinks.instagram || 'https://instagram.com'}
              target="_blank"
              rel="noreferrer"
              className="w-10 h-10 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-[#0F162A] hover:border-slate-300 transition-colors flex items-center justify-center"
              aria-label="Instagram"
            >
              <Instagram className="w-4 h-4" />
            </a>

            <a
              href={settings.socialLinks.twitter || 'https://twitter.com'}
              target="_blank"
              rel="noreferrer"
              className="w-10 h-10 rounded-xl border border-slate-200 bg-white text-slate-600 hover:text-[#0F162A] hover:border-slate-300 transition-colors flex items-center justify-center"
              aria-label="Twitter"
            >
              <Twitter className="w-4 h-4" />
            </a>
          </div>
        </div>
      </div>

      {/* Copyright & Admin Portal Link */}
      <div className="pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between text-xs text-[#475569] gap-3">
        <p className="font-poppins font-medium">
          All rights reserved © {new Date().getFullYear()} {settings.companyName}
        </p>
        <a
          href="#/admin/login"
          className="text-slate-400 hover:text-[#0F162A] font-medium transition-colors"
        >
          Admin Portal
        </a>
      </div>
    </footer>
  );
};
