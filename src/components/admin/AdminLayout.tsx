import React, { useState, useEffect, useCallback } from 'react';
import { AdminSidebar } from './AdminSidebar';
import { AdminHeader } from './AdminHeader';
import { AdminLogin } from './AdminLogin';
import { authService, useAuth } from '../../services/authService';
import { api } from '../../services/api';

export const ADMIN_BOOKINGS_UPDATED_EVENT = 'northbound-admin-bookings-updated';

interface AdminLayoutProps {
  activeRoute: string;
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ activeRoute, children }) => {
  const { isAuthenticated } = useAuth();
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [pendingBookingsCount, setPendingBookingsCount] = useState(0);

  const loadCounts = useCallback(async () => {
    if (!authService.isAuthenticated()) return;
    try {
      const res = await api.getAdminBookings();
      setPendingBookingsCount(res.counts.pending);
    } catch {
      // 401 is handled automatically by api.ts via AUTH_EXPIRED_EVENT
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) return;
    void api.adminMe().catch(() => {
      // Invalid/expired token triggers AUTH_EXPIRED_EVENT
    });
    void loadCounts();

    const handleUpdated = () => {
      void loadCounts();
    };
    window.addEventListener(ADMIN_BOOKINGS_UPDATED_EVENT, handleUpdated);
    return () => window.removeEventListener(ADMIN_BOOKINGS_UPDATED_EVENT, handleUpdated);
  }, [isAuthenticated, loadCounts]);

  // Route Guard: If not authenticated, force display of AdminLogin
  if (!isAuthenticated) {
    return <AdminLogin onLoginSuccess={() => (window.location.hash = activeRoute || '#/admin')} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 font-poppins flex flex-col selection:bg-slate-900 selection:text-white">
      {/* Persistent Desktop Sidebar & Mobile Drawer */}
      <AdminSidebar
        activeRoute={activeRoute}
        isOpen={mobileSidebarOpen}
        onClose={() => setMobileSidebarOpen(false)}
        pendingBookingsCount={pendingBookingsCount}
      />

      {/* Main Content Area */}
      <div className="lg:pl-64 flex flex-col flex-1 min-w-0">
        <AdminHeader
          activeRoute={activeRoute}
          onMenuToggle={() => setMobileSidebarOpen(!mobileSidebarOpen)}
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-fadeIn">
          {children}
        </main>
      </div>
    </div>
  );
};
