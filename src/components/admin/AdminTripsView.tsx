import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  Plus,
  Search,
  CheckCircle2,
  Eye,
  EyeOff,
  Edit2,
  Trash2,
  Compass,
  Link2,
  Download,
  FileSpreadsheet,
  CalendarCheck,
  Archive,
  Lock,
  Unlock
} from 'lucide-react';
import { api, ApiError } from '../../services/api';
import { Trip, TripStatus } from '../../types/trip';
import {
  TripFormModal,
  ACTIVE_TRIP_DRAFT_STORAGE_KEY,
  clearActiveTripDraftPointer
} from './TripFormModal';
import { TripPreviewModal } from './TripPreviewModal';
import { RowActionMenu, type RowActionItem } from './RowActionMenu';
import { ExportExcelModal } from './ExportExcelModal';

export const AdminTripsView: React.FC = () => {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | TripStatus>('All');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);
  const [modalSessionKey, setModalSessionKey] = useState(0);
  const [initialModalStep, setInitialModalStep] = useState<1 | 2 | 3 | 4 | 5>(1);
  const [restoredFromRefresh, setRestoredFromRefresh] = useState(false);
  const [previewTrip, setPreviewTrip] = useState<Trip | null>(null);
  const [exportModalTrip, setExportModalTrip] = useState<Trip | null>(null);
  const [isExportingExcel, setIsExportingExcel] = useState(false);
  const checkedResumeRef = useRef(false);

  // Deletion Confirmation Modal State
  const [deleteCandidate, setDeleteCandidate] = useState<Trip | null>(null);
  const [forceDeleteWithBookings, setForceDeleteWithBookings] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  const loadTrips = useCallback(async () => {
    try {
      const data = await api.getAdminTrips();
      setTrips(data);

      if (!checkedResumeRef.current) {
        checkedResumeRef.current = true;
        try {
          const rawPointer = sessionStorage.getItem(ACTIVE_TRIP_DRAFT_STORAGE_KEY);
          if (rawPointer) {
            const parsed = JSON.parse(rawPointer) as { tripId?: string; step?: number };
            const matchedDraft = parsed?.tripId
              ? data.find((t) => t.id === parsed.tripId && t.status === 'Draft')
              : undefined;
            if (matchedDraft) {
              const safeStep =
                parsed.step && parsed.step >= 1 && parsed.step <= 5
                  ? (parsed.step as 1 | 2 | 3 | 4 | 5)
                  : 1;
              setEditingTrip(matchedDraft);
              setInitialModalStep(safeStep);
              setRestoredFromRefresh(true);
              setModalSessionKey((k) => k + 1);
              setIsModalOpen(true);
            } else {
              clearActiveTripDraftPointer();
            }
          }
        } catch {
          clearActiveTripDraftPointer();
        }
      }
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to load trips.');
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
    clearActiveTripDraftPointer();
    setEditingTrip(null);
    setInitialModalStep(1);
    setRestoredFromRefresh(false);
    setModalSessionKey((k) => k + 1);
    setIsModalOpen(true);
  };

  const handleEdit = (trip: Trip) => {
    setEditingTrip(trip);
    setInitialModalStep(1);
    setRestoredFromRefresh(false);
    setModalSessionKey((k) => k + 1);
    setIsModalOpen(true);
  };

  const handleDraftSynced = useCallback((savedDraft: Trip) => {
    setTrips((prev) => {
      const exists = prev.some((t) => t.id === savedDraft.id);
      return exists
        ? prev.map((t) => (t.id === savedDraft.id ? savedDraft : t))
        : [savedDraft, ...prev];
    });
  }, []);

  const handleSaveTrip = async (saved: Trip, persistedTripId?: string | null) => {
    try {
      const targetId = persistedTripId || editingTrip?.id;
      if (targetId) {
        await api.updateAdminTrip(targetId, saved);
      } else {
        await api.createAdminTrip(saved);
      }
      await loadTrips();
      showNotice(`Trip "${saved.title}" successfully saved and synchronized!`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save trip.';
      showNotice(msg);
      throw err instanceof Error ? err : new Error(msg);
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

  const handleArchiveTrip = async (trip: Trip) => {
    try {
      await api.updateAdminTripStatus(trip.id, 'Archived');
      await loadTrips();
      showNotice(`Trip "${trip.title}" has been archived and hidden from the public website.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to archive trip.');
    }
  };

  const handleToggleRegistration = async (trip: Trip) => {
    const nextOpen = trip.registrationOpen === false;
    try {
      await api.toggleTripRegistration(trip.id, nextOpen);
      await loadTrips();
      showNotice(
        nextOpen
          ? `Registration reopened for "${trip.title}".`
          : `Registration closed for "${trip.title}". Travelers can still view details, but submissions are paused.`
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to toggle registration status.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteCandidate) return;
    try {
      await api.deleteAdminTrip(deleteCandidate.id, forceDeleteWithBookings);
      await loadTrips();
      showNotice(`Trip "${deleteCandidate.title}" has been deleted.`);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Failed to delete trip.';
      showNotice(msg);
    } finally {
      setDeleteCandidate(null);
      setForceDeleteWithBookings(false);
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
  const archivedCount = trips.filter((t) => t.status === 'Archived').length;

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

      {/* Toolbar: Search + Status Chips + Add New Trip */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search trips by title or destination..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-slate-900/30"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2">
          <div className="flex items-center space-x-1 bg-slate-100 p-1 rounded-xl">
            {[
              { key: 'All', label: `All (${totalTrips})` },
              { key: 'Published', label: `Live (${publishedCount})` },
              { key: 'Draft', label: `Draft (${draftCount})` },
              { key: 'Archived', label: `Archived (${archivedCount})` }
            ].map((tab) => (
              <button
                key={tab.key}
                onClick={() => setStatusFilter(tab.key as 'All' | TripStatus)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap transition-all ${
                  statusFilter === tab.key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            onClick={handleCreateNew}
            className="inline-flex items-center space-x-2 bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold px-4 py-2.5 rounded-xl shadow-xs transition-all active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Trip</span>
          </button>
        </div>
      </div>

      {/* Trips Data Table (5 Clean Columns) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 uppercase tracking-wider font-semibold border-b border-slate-100">
              <tr>
                <th className="px-5 py-3.5">Trip</th>
                <th className="px-5 py-3.5">Registrations &amp; Form</th>
                <th className="px-5 py-3.5">Price</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {filteredTrips.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-10 text-center text-slate-400">
                    <Compass className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    <p className="text-sm font-semibold text-slate-600">No trips found</p>
                    <p className="text-xs text-slate-400 mt-1">
                      Try clearing your search or click "Add New Trip" to create one.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredTrips.map((trip) => {
                  const menuItems: RowActionItem[] = [
                    {
                      label: 'Preview Trip & Form',
                      icon: <Eye className="w-3.5 h-3.5 text-slate-700" />,
                      onClick: () => setPreviewTrip(trip)
                    },
                    {
                      label: 'Copy Booking Link',
                      icon: <Link2 className="w-3.5 h-3.5 text-indigo-600" />,
                      onClick: () => void handleCopyBookingLink(trip)
                    },
                    {
                      label: 'View Registrations Sheet',
                      icon: <CalendarCheck className="w-3.5 h-3.5 text-slate-600" />,
                      onClick: () => {
                        window.location.hash = `#/admin/bookings?tripId=${encodeURIComponent(trip.id)}`;
                      }
                    },
                    {
                      label: 'Export Excel (.xlsx)',
                      icon: <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-700" />,
                      dividerBefore: true,
                      onClick: () => setExportModalTrip(trip)
                    },
                    {
                      label: 'Export CSV',
                      icon: <Download className="w-3.5 h-3.5 text-emerald-600" />,
                      onClick: () => void handleExportManifest(trip)
                    },
                    {
                      label:
                        trip.registrationOpen === false
                          ? 'Reopen Registration'
                          : 'Close Registration',
                      icon:
                        trip.registrationOpen === false ? (
                          <Unlock className="w-3.5 h-3.5 text-emerald-600" />
                        ) : (
                          <Lock className="w-3.5 h-3.5 text-amber-600" />
                        ),
                      dividerBefore: true,
                      onClick: () => void handleToggleRegistration(trip)
                    },
                    {
                      label: trip.status === 'Published' ? 'Unpublish (Draft)' : 'Publish to Website',
                      icon:
                        trip.status === 'Published' ? (
                          <EyeOff className="w-3.5 h-3.5 text-slate-500" />
                        ) : (
                          <Eye className="w-3.5 h-3.5 text-emerald-600" />
                        ),
                      onClick: () => void handleTogglePublish(trip)
                    }
                  ];

                  if (trip.status !== 'Archived') {
                    menuItems.push({
                      label: 'Archive Trip',
                      icon: <Archive className="w-3.5 h-3.5 text-amber-600" />,
                      onClick: () => void handleArchiveTrip(trip)
                    });
                  }

                  menuItems.push({
                    label: 'Delete Trip',
                    icon: <Trash2 className="w-3.5 h-3.5" />,
                    danger: true,
                    dividerBefore: true,
                    onClick: () => {
                      setForceDeleteWithBookings(false);
                      setDeleteCandidate(trip);
                    }
                  });

                  return (
                    <tr key={trip.id} className="hover:bg-slate-50/70 transition-colors">
                      {/* Trip Identity & Dates */}
                      <td className="px-5 py-4">
                        <div className="flex items-center space-x-3.5">
                          <div className="w-11 h-14 rounded-xl bg-slate-900 flex-shrink-0 border border-slate-200/60 overflow-hidden">
                            {trip.image && (
                              <img
                                src={trip.image}
                                alt=""
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                }}
                                className="w-full h-full object-contain"
                              />
                            )}
                          </div>
                          <div>
                            <div className="font-volkhov font-bold text-slate-900 text-sm">
                              {trip.title}
                            </div>
                            <div className="text-slate-500 text-xs mt-0.5">
                              {trip.dates} · {trip.duration}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Registrations & Form Version */}
                      <td className="px-5 py-4 min-w-[160px]">
                        <div className="text-xs font-semibold text-slate-900">
                          {trip.totalSeats > 0
                            ? `${trip.bookedSeats} / ${trip.totalSeats} seats`
                            : `${trip.bookedSeats} registered`}
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 mt-1">
                          <span
                            className={`text-[11px] font-medium ${
                              trip.registrationOpen === false ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          >
                            {trip.registrationOpen === false
                              ? 'Responses Closed'
                              : trip.totalSeats > 0
                              ? `${trip.spotsLeft ?? 0} left`
                              : 'Open capacity'}
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700">
                            Form v{trip.activeFormVersionNumber ?? 1}
                          </span>
                        </div>
                      </td>

                      {/* Price */}
                      <td className="px-5 py-4 font-bold text-slate-900 text-sm whitespace-nowrap">
                        {trip.formattedPrice || `PKR ${trip.pricePerPerson.toLocaleString()}`}
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
                            trip.status === 'Published'
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : trip.status === 'Draft'
                              ? 'bg-slate-100 text-slate-700 border border-slate-200'
                              : 'bg-blue-50 text-blue-800 border border-blue-200'
                          }`}
                        >
                          {trip.status === 'Published' ? 'Live on Website' : trip.status}
                        </span>
                      </td>

                      {/* Actions: Edit + More Menu */}
                      <td className="px-5 py-4 text-right">
                        <div className="flex items-center justify-end space-x-2">
                          <button
                            onClick={() => handleEdit(trip)}
                            className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Edit</span>
                          </button>

                          <RowActionMenu items={menuItems} />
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
        key={modalSessionKey}
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveTrip}
        onDraftSynced={handleDraftSynced}
        initialTrip={editingTrip}
        initialStep={initialModalStep}
        restoredFromRefresh={restoredFromRefresh}
      />

      {/* Trip Preview Modal */}
      <TripPreviewModal
        isOpen={Boolean(previewTrip)}
        onClose={() => setPreviewTrip(null)}
        trip={previewTrip}
      />

      {/* Export Excel Column Picker Modal */}
      <ExportExcelModal
        isOpen={Boolean(exportModalTrip)}
        onClose={() => setExportModalTrip(null)}
        scopeLabel={
          exportModalTrip
            ? `${exportModalTrip.title} · ${exportModalTrip.bookedSeats} booked seat${
                exportModalTrip.bookedSeats === 1 ? '' : 's'
              }`
            : ''
        }
        customColumns={(exportModalTrip?.customFields ?? []).map((f) => ({
          id: `custom:id:${f.id}`,
          label: f.label
        }))}
        isExporting={isExportingExcel}
        onConfirmExport={async (selectedColumns) => {
          if (!exportModalTrip) return;
          setIsExportingExcel(true);
          try {
            await api.downloadTripResponsesExcel(exportModalTrip.id, {
              columns: selectedColumns
            });
            setActionNotice(
              `Exported "${exportModalTrip.title}" Excel (${selectedColumns.length} column${
                selectedColumns.length === 1 ? '' : 's'
              }).`
            );
            setExportModalTrip(null);
          } catch (err) {
            setActionNotice(
              err instanceof Error ? err.message : 'Failed to export trip responses Excel.'
            );
          } finally {
            setIsExportingExcel(false);
          }
        }}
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

            {deleteCandidate.bookedSeats > 0 && (
              <div className="p-3.5 rounded-xl bg-amber-50 border border-amber-200 space-y-2 text-xs">
                <p className="font-semibold text-amber-900">
                  This trip currently has {deleteCandidate.bookedSeats} active registered seat(s).
                </p>
                <label className="flex items-start space-x-2 cursor-pointer text-amber-900">
                  <input
                    type="checkbox"
                    checked={forceDeleteWithBookings}
                    onChange={(e) => setForceDeleteWithBookings(e.target.checked)}
                    className="w-4 h-4 mt-0.5 rounded border-amber-300 text-rose-600"
                  />
                  <span>
                    Also permanently delete all registrations and uploaded files for this trip
                  </span>
                </label>
              </div>
            )}

            <div className="flex items-center justify-end space-x-3 pt-2">
              <button
                onClick={() => {
                  setDeleteCandidate(null);
                  setForceDeleteWithBookings(false);
                }}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                disabled={deleteCandidate.bookedSeats > 0 && !forceDeleteWithBookings}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors disabled:opacity-50"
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
