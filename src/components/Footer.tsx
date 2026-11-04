import React from 'react';
import { Home, Mail, Phone, MapPin, Twitter, Instagram, Linkedin, ArrowUpRight } from 'lucide-react';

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
    'Private Rooms & PGs',
    'Hostel Roommate Matcher',
    'Student Scholarship Discounts',
  ];

  const companyLinks = [
    'About Hostel Walah',
    'Hostel Owner Partner Program',
    'Campus Ambassador Network',
    'Safety & Biometric Standards',
    'Careers (We\'re Hiring!)',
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
    <footer id="top-cities" className="bg-slate-900 text-slate-300 pt-16 pb-12 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main Columns Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-10 pb-12 border-b border-slate-800">
          {/* Column 1: Brand & Contact Info */}
          <div className="lg:col-span-2 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-accent-coral flex items-center justify-center text-white shadow-md">
                <Home className="w-5 h-5 stroke-[2.5]" />
              </div>
              <span className="text-xl font-bold tracking-tight text-white flex items-center gap-1">
                Hostel <span className="text-accent-coral">Walah</span>
              </span>
            </div>
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm">
              India's premier verified hostel marketplace. Connecting students and travelers with transparent, safe, and community-driven accommodations without brokerage.
            </p>

            <div className="space-y-2 text-xs text-slate-400 pt-2">
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-accent-coral shrink-0" />
                <span>Hostel Walah Tech Park, Koramangala 4th Block, Bengaluru</span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-4 h-4 text-accent-coral shrink-0" />
                <span>24/7 Helpline: +91 (011) 4590-HOSTEL</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="w-4 h-4 text-accent-coral shrink-0" />
                <span>care@hostelwalah.com</span>
              </div>
            </div>

            {/* Social Icons */}
            <div className="flex items-center gap-3 pt-3">
              <a
                href="https://twitter.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-accent-coral hover:text-white flex items-center justify-center text-slate-400 transition-colors"
                aria-label="Twitter"
              >
                <Twitter className="w-4 h-4" />
              </a>
              <a
                href="https://instagram.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-accent-coral hover:text-white flex items-center justify-center text-slate-400 transition-colors"
                aria-label="Instagram"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noopener noreferrer"
                className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-accent-coral hover:text-white flex items-center justify-center text-slate-400 transition-colors"
                aria-label="LinkedIn"
              >
                <Linkedin className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Column 2: Top Student Cities */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4 flex items-center gap-1.5">
              <span>Top Cities</span>
            </h4>
            <ul className="space-y-2.5 text-xs text-slate-400">
              {cities.map((city) => (
                <li key={city}>
                  <button
                    type="button"
                    onClick={() => onCitySelect?.(city.split(' ')[0])}
                    className="hover:text-accent-coral transition-colors flex items-center gap-1 text-left"
                  >
                    <span>{city}</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Explore Categories */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              Explore
            </h4>
            <ul className="space-y-2.5 text-xs text-slate-400">
              {quickLinks.map((link) => (
                <li key={link}>
                  <a href="#featured-hostels" className="hover:text-accent-coral transition-colors">
                    {link}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 4: Company & Legal */}
          <div>
            <h4 className="text-sm font-bold text-white uppercase tracking-wider mb-4">
              Company & Legal
            </h4>
            <ul className="space-y-2.5 text-xs text-slate-400 mb-4">
              {companyLinks.map((link) => (
                <li key={link}>
                  <a href="#" className="hover:text-accent-coral transition-colors flex items-center gap-1">
                    <span>{link}</span>
                    {link.includes('Partner') && <ArrowUpRight className="w-3 h-3 text-accent-coral" />}
                  </a>
                </li>
              ))}
            </ul>
            <div className="pt-3 border-t border-slate-800/80">
              <ul className="space-y-1.5 text-[11px] text-slate-500">
                {legalLinks.map((l) => (
                  <li key={l}>
                    <a href="#" className="hover:text-slate-300 transition-colors">
                      {l}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Bottom Copyright Bar */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <p>© {new Date().getFullYear()} Hostel Walah Technologies Pvt. Ltd. All rights reserved.</p>
          <p className="flex items-center gap-2">
            <span>Made with care for student communities across India</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
            <span>100% Verified Secure Marketplace</span>
          </p>
        </div>
      </div>
    </footer>
  );
};
