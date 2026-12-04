import React from 'react';
import { BrandLogo } from './BrandLogo';
import { useSettings } from '../data/store';

export const Footer: React.FC = () => {
  const settings = useSettings();
  return (
    <footer className="relative w-full max-w-[1240px] mx-auto pt-16 pb-12 px-6 sm:px-8 overflow-hidden">
      {/* Decorative Bottom-Right Swirl Blur */}
      <div className="absolute -bottom-16 -right-16 pointer-events-none select-none -z-10 opacity-40 filter grayscale">
        <img
          src="/assets/6635d.svg"
          alt=""
          className="w-[380px] h-auto object-contain transform rotate-180 -scale-y-100"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 lg:gap-8 pb-16">
        {/* Col 1: Brand & Bio */}
        <div className="lg:col-span-3">
          <a href="#" className="inline-block mb-4">
            <BrandLogo variant="dark" imgClassName="h-[38px] sm:h-[42px]" />
          </a>
          <p className="text-[#475569] font-poppins font-medium text-[13px] leading-[1.6] max-w-[240px]">
            {settings.introduction}
          </p>
        </div>

        {/* Col 2: Company */}
        <div className="lg:col-span-2">
          <h4 className="font-poppins font-bold text-[#0F162A] text-[21px] mb-6">
            Company
          </h4>
          <ul className="space-y-3 font-poppins font-medium text-[18px] text-[#475569]">
            <li>
              <a href="#about" className="hover:text-[#0F162A] transition-colors">
                About
              </a>
            </li>
            <li>
              <a href="#careers" className="hover:text-[#0F162A] transition-colors">
                Careers
              </a>
            </li>
            <li>
              <a href="#mobile" className="hover:text-[#0F162A] transition-colors">
                Mobile
              </a>
            </li>
          </ul>
        </div>

        {/* Col 3: Contact */}
        <div className="lg:col-span-2">
          <h4 className="font-poppins font-bold text-[#0F162A] text-[21px] mb-6">
            Contact
          </h4>
          <ul className="space-y-3 font-poppins font-medium text-[15px] text-[#475569]">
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
                className="hover:text-emerald-600 transition-colors"
              >
                WhatsApp: {settings.whatsappNumber}
              </a>
            </li>
          </ul>
        </div>

        {/* Col 4: More */}
        <div className="lg:col-span-2">
          <h4 className="font-poppins font-bold text-[#0F162A] text-[21px] mb-6">
            More
          </h4>
          <ul className="space-y-3 font-poppins font-medium text-[18px] text-[#475569]">
            <li>
              <a href="#airlinefees" className="hover:text-[#0F162A] transition-colors">
                Airline fees
              </a>
            </li>
            <li>
              <a href="#airline" className="hover:text-[#0F162A] transition-colors">
                Airlines
              </a>
            </li>
            <li>
              <a href="#tips" className="hover:text-[#0F162A] transition-colors">
                Low fare tips
              </a>
            </li>
          </ul>
        </div>

        {/* Col 5: Social & App Store */}
        <div className="lg:col-span-3">
          {/* Social Icons */}
          <div className="flex items-center space-x-4 mb-6">
            {/* Facebook */}
            <a
              href={settings.socialLinks.facebook || 'https://facebook.com'}
              target="_blank"
              rel="noreferrer"
              className="w-[41px] h-[41px] flex items-center justify-center transition-transform hover:scale-110"
              aria-label="Facebook"
            >
              <img src="/assets/16dcd.svg" alt="Facebook" className="w-full h-full object-contain" />
            </a>

            {/* Instagram with Gradient Background */}
            <a
              href={settings.socialLinks.instagram || 'https://instagram.com'}
              target="_blank"
              rel="noreferrer"
              className="relative w-[45px] h-[45px] flex items-center justify-center transition-transform hover:scale-110"
              aria-label="Instagram"
            >
              <img
                src="/assets/9249f.png"
                alt=""
                className="absolute inset-0 w-full h-full object-contain"
              />
              <img
                src="/assets/6805f.svg"
                alt="Instagram"
                className="relative z-10 w-4 h-4 object-contain"
              />
            </a>

            {/* Twitter */}
            <a
              href={settings.socialLinks.twitter || 'https://twitter.com'}
              target="_blank"
              rel="noreferrer"
              className="w-[41px] h-[41px] flex items-center justify-center transition-transform hover:scale-110"
              aria-label="Twitter"
            >
              <img src="/assets/e238a.svg" alt="Twitter" className="w-full h-full object-contain" />
            </a>
          </div>

          <p className="font-poppins font-medium text-[20px] text-[#0F162A] tracking-[0.1px] mb-4">
            Discover our app
          </p>

          {/* App download badges */}
          <div className="flex items-center space-x-3">
            {/* Google Play */}
            <a
              href="#google-play"
              className="h-[35px] w-[107px] inline-block transition-transform hover:scale-105"
            >
              <img
                src="/assets/f1bcb.svg"
                alt="Google Play"
                className="w-full h-full object-contain"
              />
            </a>

            {/* Apple App Store */}
            <a
              href="#app-store"
              className="bg-[#0F162A] hover:bg-[#1E293B] h-[35px] w-[100px] rounded-[17.5px] px-3 flex items-center justify-center space-x-1.5 transition-transform hover:scale-105 shadow-sm"
            >
              <img
                src="/assets/70ad2.svg"
                alt="Apple"
                className="h-4 w-auto object-contain"
              />
              <img
                src="/assets/ef643.svg"
                alt="App Store"
                className="h-3 w-auto object-contain"
              />
            </a>
          </div>
        </div>
      </div>

      {/* Copyright & Admin Portal Link */}
      <div className="pt-8 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between text-xs text-[#475569] gap-3">
        <p className="font-poppins font-medium">
          All rights reserved © {settings.companyName}
        </p>
        <a
          href="#/admin/login"
          className="text-slate-400 hover:text-[#0F162A] font-medium transition-colors flex items-center space-x-1"
        >
          <span>Admin Portal</span>
        </a>
      </div>
    </footer>
  );
};
