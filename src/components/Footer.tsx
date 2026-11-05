import React from 'react';
import { Home, Mail, Phone, MapPin, Twitter, Instagram, Linkedin, ShieldCheck } from 'lucide-react';

interface FooterProps {
  onCitySelect?: (cityName: string) => void;
}

export const Footer: React.FC<FooterProps> = ({ onCitySelect }) => {
  const cities = [
    'Delhi (North & South Campus)',
    'Bengaluru (Koramangala & HSR)',
    'Pune (FC Road & Viman Nagar)',
    'Kota (Landmark City & Kunhari)',
    'Mumbai (Powai IIT & Andheri)',
    'Dehradun (Rajpur Road)',
    'Hyderabad (Gachibowli & Madhapur)',
  ];

  const quickLinks = [
    'Find Student Hostels',
    'Backpacker Stays',
    'Female-Only Residencies',
    'Private Rooms & Studio PGs',
    'Hostel Roommate Matcher',
    'Student Scholarship Discounts',
  ];

  const companyLinks = [
    'About Hostel Walah',
    'Hostel Owner Partner Program',
    'Campus Ambassador Network',
    'Safety & Biometric Standards',
    'Careers (We are hiring!)',
    'Press & Media Kit',
  ];

  const legalLinks = [
    'Terms of Service',
    'Privacy Policy',
    'Student Cancellation Policy',
    'Refund & Security Deposit Policy',
    'Dispute Resolution',
  ];

  return (
    <footer id="top-cities" className="bg-slate-900 text-slate-300 pt-12 sm:pt-16 pb-12 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main Columns Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 pb-12 border-b border-slate-800">
          {/* Column 1: Brand & Contact Info */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-slate-800 flex items-center justify-center text-white border border-slate-700">
                <Home className="w-5 h-5 stroke-[2]" />
              </div>
              <span className="text-xl font-semibold tracking-tight text-white flex items-center">
                Hostel Walah<span className="text-accent-coral font-bold ml-0.5">.</span>
              </span>
            </div>
            <p className="text-sm font-normal text-slate-400 leading-relaxed max-w-sm">
              India's student & backpacker hostel network. Transparent rents, verified room photos, published curfews, and zero broker commission.
            </p>

            <div className="space-y-2 text-sm font-normal text-slate-400 pt-1">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-slate-500 shrink-0" />
                <span>Koramangala 4th Block, Bengaluru, KA 560034</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-slate-500 shrink-0" />
                <span>Student Support: +91 (011) 4590-HOSTEL</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-slate-500 shrink-0" />
                <span>care@hostelwalah.com</span>
              </div>
            </div>

            {/* Social Icons (Neutral hover, no coral) */}
            <div className="flex items-center gap-3 pt-2">
              <a
                href="https://twitter.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 hover:text-white flex items-center justify-center text-slate-400 transition-colors"
                aria-label="Twitter"
              >
                <Twitter className="w-4 h-4" />
              </a>
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 hover:text-white flex items-center justify-center text-slate-400 transition-colors"
                aria-label="Instagram"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 hover:text-white flex items-center justify-center text-slate-400 transition-colors"
                aria-label="LinkedIn"
              >
                <Linkedin className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Column 2: Popular Student Cities */}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white mb-4">
              Explore by City
            </h3>
            <ul className="space-y-2.5 text-sm font-normal">
              {cities.map((city) => (
                <li key={city}>
                  <button
                    type="button"
                    onClick={() => onCitySelect?.(city)}
                    className="text-left text-slate-400 hover:text-white transition-colors"
                  >
                    {city}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Accommodation Types */}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white mb-4">
              Student Stays
            </h3>
            <ul className="space-y-2.5 text-sm font-normal">
              {quickLinks.map((link) => (
                <li key={link}>
                  <a href="#featured-hostels" className="text-slate-400 hover:text-white transition-colors">
                    {link}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Platform & Trust */}
          <div>
            <h3 className="text-sm font-semibold uppercase tracking-wider text-white mb-4">
              Hostel Walah
            </h3>
            <ul className="space-y-2.5 text-sm font-normal">
              {companyLinks.map((link) => (
                <li key={link}>
                  <a href="#why-us" className="text-slate-400 hover:text-white transition-colors">
                    {link}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Bar: Copyright & Legal */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-normal text-slate-500">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-500" />
            <span>© {new Date().getFullYear()} Hostel Walah Marketplace Pvt. Ltd. All rights reserved.</span>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            {legalLinks.map((legal) => (
              <a key={legal} href="#" className="hover:text-slate-300 transition-colors">
                {legal}
              </a>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
};
