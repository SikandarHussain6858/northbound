import React, { useState, useEffect, useCallback } from 'react';
import {
  Plus,
  MapPin,
  Search,
  CheckCircle2,
  Eye,
  EyeOff,
  Edit2,
  Trash2,
  Compass,
  Wallet,
  Link2,
  Download
} from 'lucide-react';
import { api, ApiError } from '../../services/api';
import { Trip, TripStatus } from '../../types/trip';
import type { TripProfitLoss } from '../../types/finance';
import { TripFormModal } from './TripFormModal';

export const AdminTripsView: React.FC = () => {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [tripProfitLossList, setTripProfitLossList] = useState<TripProfitLoss[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | TripStatus>('All');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);

  // Deletion Confirmation Modal State
  const [deleteCandidate, setDeleteCandidate] = useState<Trip | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const loadTrips = useCallback(async () => {
    try {
      const [data, finance] = await Promise.all([
        api.getAdminTrips(),
        api.getFinanceOverview().catch(() => null)
      ]);
      setTrips(data);
      if (finance?.tripProfitLoss) {
        setTripProfitLossList(finance.tripProfitLoss);
      }
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to load expeditions.');
    }
  }, []);

  useEffect(() => {
    void loadTrips();
  }, [loadTrips]);

  const filteredTrips = trips.filter((t) => {
    const matchesSearch =
      t.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.destination.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.location.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === 'All' || t.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const handleCreateNew = () => {
    setEditingTrip(null);
    setIsModalOpen(true);
  };

  const handleEdit = (trip: Trip) => {
    setEditingTrip(trip);
    setIsModalOpen(true);
  };

  const handleSaveTrip = async (saved: Trip) => {
    try {
      if (editingTrip) {
        await api.updateAdminTrip(editingTrip.id, saved);
      } else {
        await api.createAdminTrip(saved);
      }
      await loadTrips();
      showNotice(`Trip "${saved.title}" successfully saved and synchronized!`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to save trip.');
    }
  };

  const handleTogglePublish = async (trip: Trip) => {
    const newStatus: TripStatus = trip.status === 'Published' ? 'Draft' : 'Published';
    try {
      await api.updateAdminTripStatus(trip.id, newStatus);
      await loadTrips();
      showNotice(
        `Trip "${trip.title}" is now ${newStatus}. ${
          newStatus === 'Published'
            ? 'It is now visible on the public website.'
            : 'It has been hidden from the public website.'
        }`
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to update trip status.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteCandidate) return;
    try {
      await api.deleteAdminTrip(deleteCandidate.id);
      await loadTrips();
      showNotice(`Trip "${deleteCandidate.title}" has been deleted.`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to delete trip.';
      showNotice(msg);
    } finally {
      setDeleteCandidate(null);
    }
  };

  const handleCopyBookingLink = async (trip: Trip) => {
    const url = `${window.location.origin}/?trip=${encodeURIComponent(trip.id)}`;
    try {
      await navigator.clipboard.writeText(url);
      showNotice(`Copied booking link for "${trip.title}": ${url}`);
    } catch {
      showNotice(`Booking link: ${url}`);
    }
  };

  const handleExportManifest = async (trip: Trip) => {
    try {
      await api.downloadTripManifestCsv(trip.id);
      showNotice(`Exported passenger manifest CSV for "${trip.title}".`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to export manifest CSV.');
    }
  };

  const showNotice = (msg: string) => {
    setActionNotice(msg);
    setTimeout(() => setActionNotice(null), 4000);
  };

  const totalTrips = trips.length;
  const publishedCount = trips.filter((t) => t.status === 'Published').length;
  const draftCount = trips.filter((t) => t.status === 'Draft').length;

  return (
    <div className="space-y-6 animate-fadeIn font-poppins">
      {/* Notice Banner */}
      {actionNotice && (
        <div className="p-4 rounded-2xl bg-[#0F162A] text-white text-xs sm:text-sm flex items-center justify-between shadow-lg border border-slate-700 animate-fadeIn">
          <div className="flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
            <span>{actionNotice}</span>
          </div>
          <button
            onClick={() => setActionNotice(null)}
            className="text-slate-400 hover:text-white text-sm px-2"
          >
            ✕
          </button>
        </div>
      )}

      {/* Top Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="font-volkhov font-bold text-2xl text-slate-900">
            Trip & Expedition Management
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Published trips automatically appear on the live website. Manage capacity, dates & itineraries.
          </p>
        </div>

        <button
          onClick={handleCreateNew}
          className="inline-flex items-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold px-4 py-3 rounded-xl shadow-md transition-all active:scale-95 self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add New Trip</span>
        </button>
      </div>

      {/* Filters & Search Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search trips by destination, title, or valley..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
          />
        </div>

        {/* Status Filter Chips */}
        <div className="flex items-center space-x-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { key: 'All', label: `All (${totalTrips})` },
            { key: 'Published', label: `Published (${publishedCount})` },
            { key: 'Draft', label: `Draft (${draftCount})` }
          ].map((tab) => (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key as any)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                statusFilter === tab.key
                  ? 'bg-slate-900 text-white shadow-xs'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Trips Data Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
              <tr>
                <th className="px-5 py-4">Trip Details</th>
                <th className="px-5 py-4">Dates & Duration</th>
                <th className="px-5 py-4">Seats & Occupancy</th>
                <th className="px-5 py-4">Tariff / Person</th>
                <th className="px-5 py-4">Trip Finances & Profit</th>
                <th className="px-5 py-4">Status</th>
                <th className="px-5 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredTrips.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-10 text-center text-slate-400">
                    <Compass className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-slate-600">No expeditions found</p>
                    <p className="text-xs text-slate-400 mt-1">Try resetting search or create a new trip.</p>
                  </td>
                </tr>
              ) : (
                filteredTrips.map((trip) => {
                  const occupancy = Math.round((trip.bookedSeats / trip.totalSeats) * 100);
                  const pl = tripProfitLossList.find((p) => p.tripId === trip.id);

                  return (
                    <tr
                      key={trip.id}
                      onClick={() => {
                        window.location.hash = `#/admin/bookings?tripId=${encodeURIComponent(trip.id)}`;
                      }}
                      title="Click to view bookings for this trip"
                      className="hover:bg-slate-50/80 transition-colors cursor-pointer"
                    >
                      {/* Trip Identity & Image */}
                      <td className="px-5 py-4">
                        <div className="flex items-center space-x-3.5">
                          <img
                            src={trip.image}
                            alt=""
                            onError={(e) => {
                              if (trip.fallbackImage) {
                                (e.target as HTMLImageElement).src = trip.fallbackImage;
                              }
                            }}
                            className="w-14 h-14 rounded-2xl object-cover bg-slate-100 flex-shrink-0 border border-slate-200/60 shadow-xs"
                          />
                          <div>
                            <div className="font-volkhov font-bold text-slate-900 text-sm">
                              {trip.title}
                            </div>
                            <div className="flex items-center text-slate-500 text-xs mt-0.5 space-x-1">
                              <MapPin className="w-3.5 h-3.5 text-slate-400" />
                              <span>{trip.location}</span>
                            </div>
                            {trip.badge && (
                              <span
                                className={`inline-block text-[10px] font-semibold px-2 py-0.5 rounded-full mt-1.5 border ${trip.badgeColor}`}
                              >
                                {trip.badge}
                              </span>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* Dates & Duration */}
                      <td className="px-5 py-4 text-slate-700">
                        <div className="font-semibold text-slate-900">{trip.dates}</div>
                        <div className="text-slate-400 text-xs mt-0.5">{trip.duration}</div>
                      </td>

                      {/* Seats & Occupancy Bar */}
                      <td className="px-5 py-4 min-w-[140px]">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-slate-900">
                            {trip.bookedSeats} / {trip.totalSeats} booked
                          </span>
                          <span className="text-slate-500 font-medium">{occupancy}%</span>
                        </div>
                        <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              occupancy >= 80 ? 'bg-amber-500' : 'bg-slate-900'
                            }`}
                            style={{ width: `${occupancy}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-amber-700 font-semibold block mt-1">
                          {trip.spotsLeft} seats remaining
                        </span>
                      </td>

                      {/* Price */}
                      <td className="px-5 py-4 font-bold text-slate-900 text-sm">
                        {trip.formattedPrice || `PKR ${trip.pricePerPerson.toLocaleString()}`}
                      </td>

                      {/* Trip Finances & Profit */}
                      <td className="px-5 py-4 min-w-[160px]">
                        {pl ? (
                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-xs">
                              <span className="text-slate-500">Collected:</span>
                              <span className="font-bold text-emerald-700 font-volkhov">
                                PKR {pl.totalCollected.toLocaleString()}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[11px] text-slate-500">
                              <span>Costs:</span>
                              <span className="text-rose-700 font-medium">
                                PKR {pl.totalExpenses.toLocaleString()}
                              </span>
                            </div>
                            <div className="flex items-center justify-between text-[11px] pt-1 border-t border-slate-100">
                              <span className="text-slate-500">Net Profit:</span>
                              <span
                                className={`font-bold px-1.5 py-0.5 rounded text-[10px] ${
                                  pl.netCashProfit >= 0
                                    ? 'bg-emerald-50 text-emerald-800'
                                    : 'bg-rose-50 text-rose-800'
                                }`}
                              >
                                PKR {pl.netCashProfit.toLocaleString()}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <span className="text-slate-400 text-xs">No ledger data</span>
                        )}
                      </td>

                      {/* Status & Quick Toggle */}
                      <td className="px-5 py-4">
                        <div className="space-y-1.5">
                          <span
                            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                              trip.status === 'Published'
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : trip.status === 'Draft'
                                ? 'bg-slate-100 text-slate-700 border border-slate-200'
                                : 'bg-blue-50 text-blue-800 border border-blue-200'
                            }`}
                          >
                            {trip.status}
                          </span>

                          <div>
                            <button
                              onClick={() => handleTogglePublish(trip)}
                              className="text-[11px] text-slate-500 hover:text-slate-900 flex items-center space-x-1"
                              title={trip.status === 'Published' ? 'Unpublish trip' : 'Publish trip'}
                            >
                              {trip.status === 'Published' ? (
                                <>
                                  <EyeOff className="w-3 h-3 text-slate-400" />
                                  <span>Unpublish</span>
                                </>
                              ) : (
                                <>
                                  <Eye className="w-3 h-3 text-emerald-600" />
                                  <span className="text-emerald-700 font-semibold">Publish</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end space-x-1.5">
                          <button
                            onClick={() => handleCopyBookingLink(trip)}
                            title="Copy Direct Booking Link"
                            className="p-1.5 text-slate-500 hover:text-indigo-700 hover:bg-indigo-50 rounded-lg transition-colors"
                          >
                            <Link2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleExportManifest(trip)}
                            title="Export Passenger Manifest CSV"
                            className="p-1.5 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => {
                              window.location.hash = `#/admin/finance?tripId=${trip.id}`;
                            }}
                            title="Manage Isolated Trip Finances"
                            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold border border-emerald-200 transition-colors shadow-2xs"
                          >
                            <Wallet className="w-3.5 h-3.5 text-emerald-700" />
                            <span>Finances</span>
                          </button>

                          <button
                            onClick={() => handleEdit(trip)}
                            title="Edit Trip Details"
                            className="p-2 rounded-xl text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors border border-slate-200/80"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>

                          <button
                            onClick={() => setDeleteCandidate(trip)}
                            title="Delete / Archive Trip"
                            className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors border border-slate-200/80"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Trip Form Modal */}
      <TripFormModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveTrip}
        initialTrip={editingTrip}
      />

      {/* Delete Confirmation Dialog */}
      {deleteCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <div className="flex items-center space-x-3 text-rose-600">
              <div className="p-3 bg-rose-50 rounded-xl">
                <Trash2 className="w-6 h-6" />
              </div>
              <h4 className="font-volkhov font-bold text-lg text-slate-900">
                Delete Expedition?
              </h4>
            </div>

            <p className="text-sm text-slate-600 leading-relaxed">
              Are you sure you want to remove <strong>"{deleteCandidate.title}"</strong>?
              This will remove the trip from the admin catalog and unpublish it from the public website.
            </p>

            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                onClick={() => setDeleteCandidate(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
