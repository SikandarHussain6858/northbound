import React from 'react';
import { Menu, LogOut, CheckCircle2 } from 'lucide-react';
import { authService } from '../../services/authService';

interface AdminHeaderProps {
  onMenuToggle: () => void;
  activeRoute: string;
}

export const AdminHeader: React.FC<AdminHeaderProps> = ({ onMenuToggle, activeRoute }) => {
  const getPageMeta = (): { title: string; subtitle: string } => {
    if (activeRoute.startsWith('#/admin/trips')) {
      return {
        title: 'Trips',
        subtitle: 'Create trips, manage seats, and share booking links'
      };
    }
    if (activeRoute.startsWith('#/admin/past-trips')) {
      return {
        title: 'Past Trips',
        subtitle: 'Manage completed trip stories, photo galleries, and reels'
      };
    }
    if (activeRoute.startsWith('#/admin/audience')) {
      return {
        title: 'Customers',
        subtitle: 'Past travelers, newsletter subscribers, and trip announcements'
      };
    }
    if (activeRoute.startsWith('#/admin/finance')) {
      return {
        title: 'Finance',
        subtitle: 'Track payments collected, trip expenses, and net profit'
      };
    }
    if (activeRoute.startsWith('#/admin/settings')) {
      return {
        title: 'Settings',
        subtitle: 'Company profile, contact info, and bank transfer details'
      };
    }
    return {
      title: 'Bookings',
      subtitle: 'Review new seat requests and confirm payments'
    };
  };

  const { title: pageTitle, subtitle } = getPageMeta();

  const formattedDate = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });

  const handleLogout = async () => {
    await authService.logout();
    window.location.hash = '#/admin/login';
  };

  return (
    <header className="sticky top-0 z-30 bg-white border-b border-slate-200/80 px-4 sm:px-8 py-4 flex items-center justify-between shadow-xs">
      <div className="flex items-center space-x-4">
        {/* Mobile Menu Trigger */}
        <button
          onClick={onMenuToggle}
          className="lg:hidden p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors"
          aria-label="Open navigation sidebar"
        >
          <Menu className="w-5 h-5" />
        </button>

        {/* Single Clear Page Title & Subtitle */}
        <div>
          <h1 className="font-volkhov font-bold text-lg sm:text-xl text-slate-900 leading-tight">
            {pageTitle}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5 hidden sm:block">
            {subtitle}
          </p>
        </div>
      </div>

      {/* Right Controls */}
      <div className="flex items-center space-x-3 sm:space-x-4">
        {/* Live System Indicator */}
        <div className="hidden sm:flex items-center space-x-1.5 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full border border-emerald-200/60 text-xs font-semibold">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>System Live</span>
        </div>

        {/* Date Display */}
        <span className="hidden md:inline text-xs font-medium text-slate-500">
          {formattedDate}
        </span>

        {/* Quick Logout Button */}
        <button
          onClick={handleLogout}
          title="Sign out of admin"
          className="p-2 sm:px-3 sm:py-1.5 rounded-lg text-slate-600 hover:text-rose-600 hover:bg-rose-50 text-xs font-medium transition-colors border border-slate-200/60 flex items-center space-x-1.5"
        >
          <LogOut className="w-4 h-4" />
          <span className="hidden sm:inline">Logout</span>
        </button>
      </div>
    </header>
  );
};
