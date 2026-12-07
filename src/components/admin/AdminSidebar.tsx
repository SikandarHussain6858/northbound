import React from 'react';
import {
  CalendarCheck,
  Compass,
  Camera,
  Users,
  Wallet,
  Settings,
  ExternalLink,
  LogOut,
  X,
  ShieldCheck
} from 'lucide-react';
import { BrandLogo } from '../BrandLogo';
import { authService } from '../../services/authService';

interface AdminSidebarProps {
  activeRoute: string;
  isOpen: boolean;
  onClose: () => void;
  pendingBookingsCount?: number;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({
  activeRoute,
  isOpen,
  onClose,
  pendingBookingsCount = 0
}) => {
  const adminUser = authService.getAdminUser();

  const navItems = [
    {
      id: 'bookings',
      label: 'Bookings',
      path: '#/admin/bookings',
      icon: CalendarCheck,
      badge: pendingBookingsCount > 0 ? pendingBookingsCount : undefined
    },
    {
      id: 'trips',
      label: 'Trips',
      path: '#/admin/trips',
      icon: Compass
    },
    {
      id: 'past-trips',
      label: 'Past Trips',
      path: '#/admin/past-trips',
      icon: Camera
    },
    {
      id: 'finance',
      label: 'Finance',
      path: '#/admin/finance',
      icon: Wallet
    },
    {
      id: 'audience',
      label: 'Customers',
      path: '#/admin/audience',
      icon: Users
    },
    {
      id: 'settings',
      label: 'Settings',
      path: '#/admin/settings',
      icon: Settings
    }
  ];

  const handleLogout = async () => {
    await authService.logout();
    window.location.hash = '#/admin/login';
  };

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm lg:hidden animate-fadeIn"
        />
      )}

      {/* Sidebar Panel */}
      <aside
        className={`fixed top-0 bottom-0 left-0 z-50 w-64 bg-[#0F162A] text-slate-300 flex flex-col justify-between border-r border-slate-800 transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Top Header */}
        <div>
          <div className="flex items-center justify-between h-20 px-6 border-b border-slate-800">
            <a href="#/admin" className="flex items-center space-x-2.5">
              <BrandLogo variant="light" imgClassName="h-7" />
              <span className="text-[10px] uppercase font-bold tracking-widest bg-white/10 text-white px-2 py-0.5 rounded">
                Admin
              </span>
            </a>

            <button
              onClick={onClose}
              className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Nav List */}
          <div className="px-4 py-6">
            <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-3">
              Management
            </div>
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isDefaultBookings =
                  item.id === 'bookings' && (activeRoute === '#/admin' || activeRoute === '#/admin/');
                const isActive = isDefaultBookings || activeRoute.startsWith(item.path);

                return (
                  <a
                    key={item.id}
                    href={item.path}
                    onClick={() => {
                      if (window.innerWidth < 1024) onClose();
                    }}
                    className={`flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
                      isActive
                        ? 'bg-white text-slate-900 font-semibold shadow-md'
                        : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                    }`}
                  >
                    <div className="flex items-center space-x-3">
                      <Icon className={`w-4 h-4 ${isActive ? 'text-slate-900' : 'text-slate-400'}`} />
                      <span>{item.label}</span>
                    </div>

                    {item.badge !== undefined && (
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-bold ${
                          isActive
                            ? 'bg-rose-500 text-white'
                            : 'bg-rose-500/20 text-rose-400 border border-rose-500/30'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </a>
                );
              })}
            </nav>

            <div className="mt-8 text-[10px] font-bold text-slate-400 uppercase tracking-wider px-3 mb-3">
              Live Site
            </div>
            <a
              href="#"
              className="flex items-center space-x-3 px-3 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:text-white hover:bg-slate-800/60 transition-colors"
            >
              <ExternalLink className="w-4 h-4 text-slate-400" />
              <span>View Public Website</span>
            </a>
          </div>
        </div>

        {/* Bottom Profile & Logout */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/40">
          <div className="flex items-center justify-between px-2 mb-3">
            <div className="flex items-center space-x-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center text-white text-xs font-bold border border-slate-700 flex-shrink-0">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="truncate">
                <p className="text-xs font-semibold text-white truncate">
                  {adminUser?.name || 'Administrator'}
                </p>
                <p className="text-[11px] text-slate-400 truncate">
                  {adminUser?.email || 'admin@northbound.pk'}
                </p>
              </div>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center space-x-2 py-2 px-3 rounded-lg text-xs font-medium text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 transition-colors border border-rose-500/20"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
};
