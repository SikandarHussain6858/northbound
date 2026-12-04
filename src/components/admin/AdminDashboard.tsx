import React from 'react';
import {
  Compass,
  CalendarCheck,
  Clock,
  CheckCircle,
  PlusCircle,
  Eye,
  ExternalLink,
  ChevronRight,
  CreditCard,
  Wallet
} from 'lucide-react';
import { AdminStatCard } from './AdminStatCard';
import { useDashboardStats, useTrips, useBookings, useSettings } from '../../data/store';

export const AdminDashboard: React.FC = () => {
  const stats = useDashboardStats();
  const trips = useTrips();
  const bookings = useBookings();
  const settings = useSettings();

  const recentBookings = bookings.slice(0, 5);
  const activeTrips = trips.slice(0, 4);

  return (
    <div className="space-y-8 animate-fadeIn font-poppins">
      {/* Welcome Banner */}
      <div className="bg-[#0F162A] text-white rounded-3xl p-6 sm:p-8 relative overflow-hidden shadow-lg border border-slate-800">
        <div className="relative z-10 max-w-2xl">
          <div className="inline-flex items-center space-x-2 px-3 py-1 bg-white/10 rounded-full text-xs font-semibold text-slate-300 mb-3 backdrop-blur-md">
            <span>{settings.companyName}</span>
            <span>·</span>
            <span>Internal Management</span>
          </div>
          <h2 className="font-volkhov font-bold text-2xl sm:text-3xl text-white mb-2">
            Operations & Expedition Hub
          </h2>
          <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
            Monitor real-time reservations, publish northern itineraries, and track customer bank payments across your Karakoram & Himalayan expeditions.
          </p>

          <div className="flex flex-wrap items-center gap-3 mt-6">
            <a
              href="#/admin/trips"
              className="inline-flex items-center space-x-2 bg-white text-slate-900 hover:bg-slate-100 text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-sm transition-all"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Create New Trip</span>
            </a>
            <a
              href="#/admin/bookings"
              className="inline-flex items-center space-x-2 bg-slate-800 hover:bg-slate-700 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl border border-slate-700 transition-all"
            >
              <Eye className="w-4 h-4 text-slate-300" />
              <span>Review Bookings ({stats.pendingBookings} Pending)</span>
            </a>
            <a
              href="#/admin/finance"
              className="inline-flex items-center space-x-2 bg-slate-800 hover:bg-slate-700 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl border border-slate-700 transition-all"
            >
              <Wallet className="w-4 h-4 text-emerald-400" />
              <span>Finance & Profit/Loss</span>
            </a>
            <a
              href="#"
              className="inline-flex items-center space-x-2 text-xs sm:text-sm text-slate-300 hover:text-white px-3 py-2.5 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Preview Live Website</span>
            </a>
          </div>
        </div>

        {/* Decorative background aura */}
        <div className="absolute -right-20 -bottom-20 w-80 h-80 bg-white/5 rounded-full blur-2xl pointer-events-none" />
      </div>

      {/* Required 5 Metric Cards (+ Bonus Revenue Card) */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-bold text-slate-900 uppercase tracking-wider text-xs">
            Performance Metrics
          </h3>
          <span className="text-xs text-slate-500">Live system sync</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4 sm:gap-5">
          {/* 1. Total Trips */}
          <AdminStatCard
            title="Total Trips"
            value={stats.totalTrips}
            subtitle="Curated expeditions"
            icon={Compass}
            iconBgColor="bg-slate-100"
            iconColor="text-slate-900"
            onClick={() => (window.location.hash = '#/admin/trips')}
          />

          {/* 2. Upcoming Trips */}
          <AdminStatCard
            title="Upcoming Trips"
            value={stats.upcomingTrips}
            subtitle="Active departures"
            icon={Compass}
            badge="Published"
            badgeColor="bg-emerald-50 text-emerald-800 border border-emerald-200"
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-700"
            onClick={() => (window.location.hash = '#/admin/trips')}
          />

          {/* 3. Total Bookings */}
          <AdminStatCard
            title="Total Bookings"
            value={stats.totalBookings}
            subtitle="All customer orders"
            icon={CalendarCheck}
            iconBgColor="bg-indigo-50"
            iconColor="text-indigo-700"
            onClick={() => (window.location.hash = '#/admin/bookings')}
          />

          {/* 4. Pending Bookings */}
          <AdminStatCard
            title="Pending Bookings"
            value={stats.pendingBookings}
            subtitle={stats.pendingBookings > 0 ? "Requires review" : "All cleared"}
            icon={Clock}
            badge={stats.pendingBookings > 0 ? "Action Required" : "Zero pending"}
            badgeColor={stats.pendingBookings > 0 ? "bg-amber-100 text-amber-900 border border-amber-300" : "bg-slate-100 text-slate-600"}
            iconBgColor="bg-amber-50"
            iconColor="text-amber-800"
            onClick={() => (window.location.hash = '#/admin/bookings')}
          />

          {/* 5. Confirmed Bookings */}
          <AdminStatCard
            title="Confirmed Bookings"
            value={stats.confirmedBookings}
            subtitle="Seats locked in"
            icon={CheckCircle}
            badge="Verified"
            badgeColor="bg-emerald-50 text-emerald-800"
            iconBgColor="bg-emerald-50"
            iconColor="text-emerald-700"
            onClick={() => (window.location.hash = '#/admin/bookings')}
          />

          {/* 6. Revenue Collected (Bonus Financial Summary) */}
          <AdminStatCard
            title="Revenue Logged"
            value={stats.formattedRevenue}
            subtitle="Paid reservations"
            icon={CreditCard}
            badge="PKR"
            badgeColor="bg-slate-100 text-slate-800"
            iconBgColor="bg-blue-50"
            iconColor="text-blue-700"
            onClick={() => (window.location.hash = '#/admin/finance')}
          />
        </div>
      </div>

      {/* Grid: Recent Bookings & Upcoming Expeditions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Recent Bookings Table (7 cols) */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h4 className="font-volkhov font-bold text-lg text-slate-900">
                  Recent Customer Bookings
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Latest reservation requests and confirmations
                </p>
              </div>
              <a
                href="#/admin/bookings"
                className="text-xs font-semibold text-slate-900 hover:text-slate-700 flex items-center space-x-1"
              >
                <span>View All ({stats.totalBookings})</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
                  <tr>
                    <th className="px-5 py-3">Reference</th>
                    <th className="px-5 py-3">Customer</th>
                    <th className="px-5 py-3">Expedition</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {recentBookings.map((b) => (
                    <tr
                      key={b.id}
                      onClick={() => (window.location.hash = `#/admin/bookings?id=${b.id}`)}
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer group"
                    >
                      <td className="px-5 py-3.5 font-mono text-slate-800 font-bold group-hover:text-slate-950">
                        {b.bookingReference}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="text-slate-900 font-semibold">{b.customerName}</div>
                        <div className="text-slate-400 text-[11px]">{b.phoneNumber}</div>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700 max-w-[150px] truncate">
                        {b.tripTitle}
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                            b.bookingStatus === 'Confirmed'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : b.bookingStatus === 'Pending'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-rose-50 text-rose-800 border border-rose-200'
                          }`}
                        >
                          {b.bookingStatus}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-bold text-slate-900">
                        {b.formattedAmount}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="p-4 bg-slate-50 border-t border-slate-100 text-center">
            <a
              href="#/admin/bookings"
              className="text-xs text-slate-600 hover:text-slate-900 font-medium"
            >
              Manage & triage customer bookings →
            </a>
          </div>
        </div>

        {/* Right Column: Active Expeditions Snapshot (5 cols) */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-5 sm:p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h4 className="font-volkhov font-bold text-lg text-slate-900">
                  Expedition Inventory
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Available seats and departure status
                </p>
              </div>
              <a
                href="#/admin/trips"
                className="text-xs font-semibold text-slate-900 hover:text-slate-700 flex items-center space-x-1"
              >
                <span>Manage Trips</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </a>
            </div>

            <div className="p-5 divide-y divide-slate-100 space-y-4">
              {activeTrips.map((trip) => {
                const occupancyRate = Math.round((trip.bookedSeats / trip.totalSeats) * 100);

                return (
                  <div key={trip.id} className="pt-3 first:pt-0">
                    <div className="flex items-start justify-between mb-1.5">
                      <div className="max-w-[240px]">
                        <h5 className="font-bold text-slate-900 text-xs sm:text-sm truncate">
                          {trip.title}
                        </h5>
                        <p className="text-[11px] text-slate-500">{trip.dates}</p>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          trip.status === 'Published'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {trip.status}
                      </span>
                    </div>

                    {/* Progress Bar of booked seats */}
                    <div className="mt-2">
                      <div className="flex items-center justify-between text-[11px] text-slate-500 mb-1">
                        <span>
                          Seats: <strong className="text-slate-800">{trip.bookedSeats} / {trip.totalSeats}</strong> booked
                        </span>
                        <span className="font-semibold text-slate-700">{occupancyRate}%</span>
                      </div>
                      <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            occupancyRate >= 80 ? 'bg-amber-500' : 'bg-slate-900'
                          }`}
                          style={{ width: `${occupancyRate}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-4 bg-slate-50 border-t border-slate-100 text-center">
            <a
              href="#/admin/trips"
              className="inline-flex items-center space-x-1 text-xs font-semibold text-slate-900 hover:text-slate-700"
            >
              <span>View complete expedition catalog</span>
              <ChevronRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
