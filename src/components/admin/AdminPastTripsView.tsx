import React, { useState, useEffect, useCallback } from 'react';
import {
  Camera,
  Plus,
  Edit2,
  Trash2,
  Film,
  MapPin,
  Calendar,
  Users,
  Upload,
  X,
  Image as ImageIcon
} from 'lucide-react';
import type { PastTrip } from '../../types/pastTrip';
import { api, ApiError } from '../../services/api';
import { fileToOptimizedDataUrl } from '../../utils/imageUtils';

export const AdminPastTripsView: React.FC = () => {
  const [pastTrips, setPastTrips] = useState<PastTrip[]>([]);
  const [loading, setLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleteCandidate, setDeleteCandidate] = useState<PastTrip | null>(null);

  // Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<PastTrip | null>(null);
  const [title, setTitle] = useState('');
  const [location, setLocation] = useState('');
  const [dateLabel, setDateLabel] = useState('');
  const [participantsCount, setParticipantsCount] = useState('');
  const [summary, setSummary] = useState('');
  const [coverImage, setCoverImage] = useState('');
  const [galleryImages, setGalleryImages] = useState<string[]>([]);
  const [reelUrl, setReelUrl] = useState('');
  const [sortOrder, setSortOrder] = useState('0');
  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadingGallery, setUploadingGallery] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice(null), 4000);
  };

  const loadPastTrips = useCallback(async () => {
    try {
      setLoading(true);
      const data = await api.getAdminPastTrips();
      setPastTrips(data);
    } catch (err) {
      showNotice(err instanceof ApiError ? err.message : 'Failed to load past trips.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPastTrips();
  }, [loadPastTrips]);

  const openCreateModal = () => {
    setEditing(null);
    setTitle('');
    setLocation('');
    setDateLabel('');
    setParticipantsCount('');
    setSummary('');
    setCoverImage('');
    setGalleryImages([]);
    setReelUrl('');
    setSortOrder('0');
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (item: PastTrip) => {
    setEditing(item);
    setTitle(item.title);
    setLocation(item.location);
    setDateLabel(item.dateLabel);
    setParticipantsCount(item.participantsCount ? String(item.participantsCount) : '');
    setSummary(item.summary);
    setCoverImage(item.coverImage);
    setGalleryImages(item.galleryImages || []);
    setReelUrl(item.reelUrl || '');
    setSortOrder(String(item.sortOrder ?? 0));
    setFormError('');
    setIsModalOpen(true);
  };

  const handleCoverUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    setUploadingCover(true);
    try {
      const dataUrl = await fileToOptimizedDataUrl(file, 1200, 0.82);
      const uploaded = await api.uploadAdminMedia(dataUrl, file.name);
      setCoverImage(uploaded.url);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Failed to upload cover photo.');
    } finally {
      setUploadingCover(false);
      e.target.value = '';
    }
  };

  const handleGalleryUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;
    setFormError('');
    setUploadingGallery(true);
    try {
      const uploadedUrls: string[] = [];
      for (const file of files) {
        const dataUrl = await fileToOptimizedDataUrl(file, 1200, 0.82);
        const uploaded = await api.uploadAdminMedia(dataUrl, file.name);
        uploadedUrls.push(uploaded.url);
      }
      setGalleryImages((prev) => [...prev, ...uploadedUrls]);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Failed to upload gallery photo(s).');
    } finally {
      setUploadingGallery(false);
      e.target.value = '';
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!title.trim() || !location.trim() || !dateLabel.trim() || !summary.trim() || !coverImage.trim()) {
      setFormError('Please fill in Title, Location, Date, Summary, and upload or paste a Cover Photo.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: title.trim(),
        location: location.trim(),
        dateLabel: dateLabel.trim(),
        summary: summary.trim(),
        coverImage: coverImage.trim(),
        galleryImages,
        reelUrl: reelUrl.trim() || undefined,
        participantsCount: participantsCount.trim() ? Number(participantsCount) : undefined,
        sortOrder: sortOrder.trim() ? Number(sortOrder) : 0
      };

      if (editing) {
        await api.updateAdminPastTrip(editing.id, payload);
        showNotice(`Updated "${payload.title}".`);
      } else {
        await api.createAdminPastTrip(payload);
        showNotice(`Added "${payload.title}" to Past Trips.`);
      }
      setIsModalOpen(false);
      await loadPastTrips();
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Failed to save past trip.');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteCandidate) return;
    try {
      await api.deleteAdminPastTrip(deleteCandidate.id);
      showNotice(`Deleted "${deleteCandidate.title}".`);
      await loadPastTrips();
    } catch (err) {
      showNotice(err instanceof ApiError ? err.message : 'Failed to delete past trip.');
    } finally {
      setDeleteCandidate(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
        <div>
          <h2 className="font-volkhov font-bold text-lg text-[#0F162A]">
            Past Trips Archive ({pastTrips.length})
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Showcase completed expeditions with photos and a Trip Reel on the public website.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-[#0F162A] hover:bg-[#1E293B] text-white text-xs sm:text-sm font-semibold shadow-sm transition-colors"
        >
          <Plus className="w-4 h-4" />
          <span>Add Past Trip</span>
        </button>
      </div>

      {notice && (
        <div className="rounded-xl bg-slate-900 text-white px-4 py-3 text-xs sm:text-sm font-medium shadow-md">
          {notice}
        </div>
      )}

      {/* List / Grid */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-72 rounded-2xl bg-slate-100 animate-pulse border border-slate-200/60" />
          ))}
        </div>
      ) : pastTrips.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 p-12 text-center space-y-3">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-slate-100 text-slate-500 flex items-center justify-center">
            <Camera className="w-6 h-6" />
          </div>
          <h3 className="font-volkhov font-bold text-lg text-[#0F162A]">No Past Trips Yet</h3>
          <p className="text-xs sm:text-sm text-slate-500 max-w-md mx-auto">
            Add your first completed expedition with photos and an optional Instagram/YouTube reel to display on the homepage.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-[#0F162A] text-white text-xs font-semibold hover:bg-[#1E293B]"
          >
            <Plus className="w-4 h-4" />
            <span>Add Past Trip</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {pastTrips.map((item) => {
            const totalPhotos = 1 + (item.galleryImages?.length || 0);
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200/80 overflow-hidden shadow-xs flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-48 bg-slate-900">
                    <img
                      src={item.coverImage}
                      alt={item.title}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute top-3 left-3 flex items-center gap-1.5">
                      <span className="px-2.5 py-1 rounded-full bg-black/70 backdrop-blur-md text-white text-[11px] font-semibold">
                        {totalPhotos} {totalPhotos === 1 ? 'photo' : 'photos'}
                      </span>
                      {item.reelUrl && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-600/90 text-white text-[11px] font-semibold">
                          <Film className="w-3 h-3" />
                          <span>Reel</span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-5 space-y-2">
                    <h3 className="font-volkhov font-bold text-base text-[#0F162A] line-clamp-1">
                      {item.title}
                    </h3>
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{item.location}</span>
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" />
                        <span>{item.dateLabel}</span>
                      </span>
                      {item.participantsCount && (
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" />
                          <span>{item.participantsCount} travelers</span>
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                      {item.summary}
                    </p>
                  </div>
                </div>

                <div className="px-5 py-3 border-t border-slate-100 flex items-center justify-end gap-2 bg-slate-50/50">
                  <button
                    type="button"
                    onClick={() => openEditModal(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteCandidate(item)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-100">
            <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between z-10">
              <h3 className="font-volkhov font-bold text-lg text-[#0F162A]">
                {editing ? 'Edit Past Trip' : 'Add Past Trip'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-5">
              {formError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Trip Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g., Autumn in Hunza & Passu Cones"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Location / Region *
                  </label>
                  <input
                    type="text"
                    required
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="e.g., Upper Hunza, Gilgit-Baltistan"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Date / Season *
                  </label>
                  <input
                    type="text"
                    required
                    value={dateLabel}
                    onChange={(e) => setDateLabel(e.target.value)}
                    placeholder="e.g., Oct 2025"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Travelers Count (Optional)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={participantsCount}
                    onChange={(e) => setParticipantsCount(e.target.value)}
                    placeholder="e.g., 14"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Display Order (0 = first)
                  </label>
                  <input
                    type="number"
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/20"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Trip Story / Highlights *
                </label>
                <textarea
                  required
                  rows={3}
                  value={summary}
                  onChange={(e) => setSummary(e.target.value)}
                  placeholder="Share highlights from this expedition..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/20"
                />
              </div>

              {/* Cover Photo */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Cover Photo *
                </label>
                <div className="flex flex-col sm:flex-row gap-3">
                  <label className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer shrink-0">
                    <Upload className="w-4 h-4" />
                    <span>{uploadingCover ? 'Uploading...' : 'Upload Photo'}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleCoverUpload}
                      disabled={uploadingCover}
                      className="hidden"
                    />
                  </label>
                  <input
                    type="text"
                    value={coverImage}
                    onChange={(e) => setCoverImage(e.target.value)}
                    placeholder="Or paste image URL"
                    className="flex-1 px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#0F162A]/20"
                  />
                </div>
                {coverImage && (
                  <img
                    src={coverImage}
                    alt="Cover preview"
                    className="h-36 w-full object-cover rounded-xl border border-slate-200"
                  />
                )}
              </div>

              {/* Extra Gallery Photos */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Additional Gallery Photos ({galleryImages.length})
                  </label>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer">
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>{uploadingGallery ? 'Uploading...' : 'Add Photos'}</span>
                    <input
                      type="file"
                      multiple
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleGalleryUpload}
                      disabled={uploadingGallery}
                      className="hidden"
                    />
                  </label>
                </div>
                {galleryImages.length > 0 && (
                  <div className="grid grid-cols-4 gap-2">
                    {galleryImages.map((img, idx) => (
                      <div key={`${img}-${idx}`} className="relative group h-20 rounded-lg overflow-hidden border border-slate-200">
                        <img src={img} alt={`Gallery ${idx + 1}`} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => setGalleryImages((prev) => prev.filter((_, i) => i !== idx))}
                          className="absolute top-1 right-1 p-1 rounded-full bg-black/70 text-white opacity-90 hover:opacity-100"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Reel / Video Link */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Trip Reel / Video URL (Optional)
                </label>
                <input
                  type="url"
                  value={reelUrl}
                  onChange={(e) => setReelUrl(e.target.value)}
                  placeholder="https://www.instagram.com/reel/... or YouTube / MP4 link"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F162A]/20"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Supports Instagram Reels, YouTube / Shorts, or direct .mp4 video URLs.
                </p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || uploadingCover || uploadingGallery}
                  className="px-5 py-2 rounded-xl bg-[#0F162A] hover:bg-[#1E293B] text-white text-xs sm:text-sm font-semibold disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Past Trip'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteCandidate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-100 space-y-4">
            <h4 className="font-volkhov font-bold text-lg text-slate-900">Delete Past Trip?</h4>
            <p className="text-sm text-slate-600">
              Are you sure you want to remove <strong>"{deleteCandidate.title}"</strong> from the Past Trips archive?
            </p>
            <div className="flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDeleteCandidate(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void confirmDelete()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-semibold"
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
