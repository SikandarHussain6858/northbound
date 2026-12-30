import React, { useState, useEffect } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Calendar,
  Film,
  Camera,
  ExternalLink,
  Users
} from 'lucide-react';
import { usePublicPastTrips } from '../services/api';
import type { PastTrip } from '../types/pastTrip';

function getEmbedInfo(
  rawUrl?: string
): { kind: 'youtube' | 'instagram' | 'video' | 'external'; embedUrl?: string; url: string } | null {
  if (!rawUrl) return null;
  const url = rawUrl.trim();
  if (!url) return null;

  // Support local relative video paths such as /videos/hunza-drone.mp4
  if (/^\/.*\.(mp4|webm|mov)(\?.*)?$/i.test(url)) {
    return { kind: 'video', url };
  }

  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();

    // YouTube / Shorts
    if (host.includes('youtube.com') || host.includes('youtu.be')) {
      let videoId = '';
      if (host.includes('youtu.be')) {
        videoId = parsed.pathname.slice(1).split('/')[0];
      } else if (parsed.pathname.startsWith('/shorts/')) {
        videoId = parsed.pathname.split('/shorts/')[1]?.split('/')[0] || '';
      } else {
        videoId = parsed.searchParams.get('v') || '';
      }
      if (videoId) {
        return { kind: 'youtube', embedUrl: `https://www.youtube.com/embed/${videoId}`, url };
      }
    }

    // Instagram Reel / Post
    if (host.includes('instagram.com')) {
      const match = /\/(reel|reels|p)\/([A-Za-z0-9_-]+)/.exec(parsed.pathname);
      if (match) {
        const type = match[1] === 'p' ? 'p' : 'reel';
        return {
          kind: 'instagram',
          embedUrl: `https://www.instagram.com/${type}/${match[2]}/embed`,
          url
        };
      }
    }

    // Direct MP4 / WebM
    if (/\.(mp4|webm|mov)(\?.*)?$/i.test(parsed.pathname)) {
      return { kind: 'video', url };
    }
  } catch {
    // Fallback to external link
  }

  return { kind: 'external', url };
}

export const PastTrips: React.FC = () => {
  const { pastTrips, loading } = usePublicPastTrips();
  const [selectedTrip, setSelectedTrip] = useState<PastTrip | null>(null);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [activeTab, setActiveTab] = useState<'photos' | 'reel'>('photos');

  const activePhotos = selectedTrip
    ? [selectedTrip.coverImage, ...(selectedTrip.galleryImages || [])].filter(Boolean)
    : [];

  useEffect(() => {
    if (!selectedTrip || activeTab !== 'photos' || activePhotos.length <= 1) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedTrip(null);
      if (e.key === 'ArrowRight') setPhotoIndex((i) => (i + 1) % activePhotos.length);
      if (e.key === 'ArrowLeft')
        setPhotoIndex((i) => (i - 1 + activePhotos.length) % activePhotos.length);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedTrip, activeTab, activePhotos.length]);

  const openTrip = (trip: PastTrip, initialTab: 'photos' | 'reel' = 'photos') => {
    setSelectedTrip(trip);
    setPhotoIndex(0);
    setActiveTab(initialTab);
  };

  const embedInfo = selectedTrip ? getEmbedInfo(selectedTrip.reelUrl) : null;

  return (
    <section id="past-trips" className="w-full bg-[#0F162A] text-white py-20 lg:py-28">
      <div className="max-w-[1240px] mx-auto px-6 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div className="max-w-xl">
            <h2 className="font-volkhov font-bold text-3xl sm:text-4xl md:text-[46px] leading-tight text-white">
              Past Trips &amp; Stories
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-300">
              Photos, highlights, and reels from our completed Northern Pakistan expeditions.
            </p>
          </div>
          {pastTrips.length > 0 && (
            <span className="text-xs text-slate-400">
              {pastTrips.length} {pastTrips.length === 1 ? 'expedition' : 'expeditions'} · Click any trip to view photos &amp; reel
            </span>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-[340px] rounded-2xl bg-slate-800/60 animate-pulse border border-white/10"
              />
            ))}
          </div>
        ) : pastTrips.length === 0 ? (
          <div className="rounded-3xl border border-white/10 bg-white/5 p-10 sm:p-14 text-center max-w-2xl mx-auto space-y-3">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-white/10 text-white flex items-center justify-center">
              <Camera className="w-6 h-6" />
            </div>
            <h3 className="font-volkhov font-bold text-xl sm:text-2xl text-white">
              Expedition Archive Coming Soon
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Photos and reels from our completed trips will be shared here soon.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {pastTrips.map((trip) => {
              const photoCount = 1 + (trip.galleryImages?.length || 0);
              return (
                <article
                  key={trip.id}
                  onClick={() => openTrip(trip, 'photos')}
                  className="group cursor-pointer rounded-2xl overflow-hidden bg-slate-900/90 border border-white/10 hover:border-white/25 transition-all flex flex-col justify-between shadow-lg"
                >
                  <div>
                    <div className="relative h-60 overflow-hidden bg-slate-950">
                      <img
                        src={trip.coverImage}
                        alt={trip.title}
                        className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                      <div className="absolute top-3.5 left-3.5 flex items-center gap-2">
                        <span className="px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md text-[11px] font-semibold text-white">
                          {trip.dateLabel}
                        </span>
                        <span className="px-2.5 py-1 rounded-full bg-black/65 backdrop-blur-md text-[11px] font-medium text-slate-200">
                          {photoCount} {photoCount === 1 ? 'photo' : 'photos'}
                        </span>
                      </div>
                      {trip.reelUrl && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openTrip(trip, 'reel');
                          }}
                          className="absolute top-3.5 right-3.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/90 hover:bg-emerald-500 text-white text-[11px] font-semibold shadow-md transition-colors"
                        >
                          <Film className="w-3 h-3" />
                          <span>Watch Reel</span>
                        </button>
                      )}
                      <div className="absolute bottom-3.5 left-4 right-4">
                        <h3 className="font-volkhov font-bold text-lg text-white leading-snug">
                          {trip.title}
                        </h3>
                        <p className="text-xs text-slate-300 mt-1 flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 shrink-0" />
                          <span>{trip.location}</span>
                        </p>
                      </div>
                    </div>

                    <div className="p-5">
                      <p className="text-xs sm:text-sm text-slate-300 leading-relaxed line-clamp-2">
                        {trip.summary}
                      </p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Past Trip Detail Lightbox / Reel Modal */}
      {selectedTrip && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSelectedTrip(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-[#0F162A] rounded-3xl overflow-hidden border border-white/15 shadow-2xl max-h-[92vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header Bar */}
            <div className="px-5 sm:px-6 py-4 border-b border-white/10 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-volkhov font-bold text-lg sm:text-xl text-white truncate">
                  {selectedTrip.title}
                </h3>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300 mt-0.5">
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5" />
                    <span>{selectedTrip.location}</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{selectedTrip.dateLabel}</span>
                  </span>
                  {selectedTrip.participantsCount && (
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5" />
                      <span>{selectedTrip.participantsCount} travelers</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {embedInfo && (
                  <div className="flex items-center bg-white/10 p-1 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setActiveTab('photos')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        activeTab === 'photos'
                          ? 'bg-white text-[#0F162A]'
                          : 'text-slate-200 hover:text-white'
                      }`}
                    >
                      Photos ({activePhotos.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('reel')}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        activeTab === 'reel'
                          ? 'bg-emerald-500 text-white'
                          : 'text-slate-200 hover:text-white'
                      }`}
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>Watch Reel</span>
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => setSelectedTrip(null)}
                  aria-label="Close"
                  className="p-2 rounded-full bg-white/10 text-white hover:bg-white/20"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Media Area */}
            <div className="relative bg-black flex-1 min-h-[280px] sm:min-h-[400px] flex items-center justify-center overflow-hidden">
              {activeTab === 'reel' && embedInfo ? (
                embedInfo.kind === 'youtube' || embedInfo.kind === 'instagram' ? (
                  <iframe
                    src={embedInfo.embedUrl}
                    title={`${selectedTrip.title} Reel`}
                    className="w-full h-[420px] sm:h-[480px] border-0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                  />
                ) : embedInfo.kind === 'video' ? (
                  <video
                    src={embedInfo.url}
                    controls
                    playsInline
                    preload="metadata"
                    className="w-full max-h-[480px] object-contain"
                  />
                ) : (
                  <div className="p-10 text-center space-y-3">
                    <Film className="w-10 h-10 text-emerald-400 mx-auto" />
                    <p className="text-sm text-slate-300">
                      Open this expedition&apos;s reel in a new tab.
                    </p>
                    <a
                      href={embedInfo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs sm:text-sm font-semibold"
                    >
                      <span>Open Trip Reel</span>
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  </div>
                )
              ) : (
                <>
                  <img
                    src={activePhotos[photoIndex] || selectedTrip.coverImage}
                    alt={`${selectedTrip.title} photo ${photoIndex + 1}`}
                    className="w-full max-h-[480px] object-contain"
                  />
                  {activePhotos.length > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setPhotoIndex((i) => (i - 1 + activePhotos.length) % activePhotos.length)
                        }
                        aria-label="Previous photo"
                        className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/65 text-white hover:bg-black/85"
                      >
                        <ChevronLeft className="w-5 h-5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setPhotoIndex((i) => (i + 1) % activePhotos.length)}
                        aria-label="Next photo"
                        className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/65 text-white hover:bg-black/85"
                      >
                        <ChevronRight className="w-5 h-5" />
                      </button>
                    </>
                  )}
                </>
              )}
            </div>

            {/* Footer Summary */}
            <div className="p-5 sm:p-6 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                {selectedTrip.summary}
              </p>
              {embedInfo && (
                <a
                  href={embedInfo.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-300 hover:text-emerald-200 shrink-0"
                >
                  <span>Open Reel Link</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
