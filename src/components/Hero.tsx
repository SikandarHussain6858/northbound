import React, { useState, useEffect } from 'react';
import { Play, CalendarDays, ArrowRight } from 'lucide-react';
import { usePublicTrips } from '../services/api';

interface HeroProps {
  onFindOutMore?: () => void;
  onPlayDemo?: () => void;
  onBookTrip?: (name: string, price: string) => void;
}

const AMBIENT_HERO_PHOTOS = [
  {
    id: 'passu',
    label: 'Hunza & Passu Cones',
    region: 'Karakoram Highway',
    image: '/photos/hunza-passu.jpg'
  },
  {
    id: 'skardu',
    label: 'Skardu & Shangrila',
    region: 'Baltistan',
    image: '/photos/skardu-kachura.jpg'
  },
  {
    id: 'fairy-meadows',
    label: 'Fairy Meadows',
    region: 'Nanga Parbat Base',
    image: '/photos/fairy-meadows.jpg'
  },
  {
    id: 'kumrat',
    label: 'Kumrat Valley',
    region: 'Upper Dir',
    image: '/photos/kumrat-valley.jpg'
  }
];

export const Hero: React.FC<HeroProps> = ({ onFindOutMore, onPlayDemo, onBookTrip }) => {
  const { trips } = usePublicTrips();
  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);

  const publishedTrips = trips.filter((t) => t.status === 'Published');
  const hasPublishedTrips = publishedTrips.length > 0;
  const heroTrips = hasPublishedTrips ? publishedTrips.slice(0, 4) : [];
  const slideCount = hasPublishedTrips ? heroTrips.length : AMBIENT_HERO_PHOTOS.length;
  const safeIndex = activeIndex < slideCount ? activeIndex : 0;
  const activeTrip = hasPublishedTrips ? heroTrips[safeIndex] : null;

  useEffect(() => {
    if (slideCount <= 1 || isPaused) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slideCount);
    }, 5500);
    return () => window.clearInterval(timer);
  }, [slideCount, isPaused]);

  const scrollToSubscribe = () => {
    document.getElementById('subscribe')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="relative w-full min-h-[100svh] lg:min-h-[760px] overflow-hidden bg-[#0F162A] text-white flex flex-col justify-between">
      {/* Full-Screen Real Photography Backdrop with Crossfade + Scale Settle */}
      <div className="absolute inset-0 z-0">
        {(hasPublishedTrips ? heroTrips : AMBIENT_HERO_PHOTOS).map((slide, idx) => {
          const isCurrent = idx === safeIndex;
          const altText = 'title' in slide ? slide.title : slide.label;
          return (
            <div
              key={slide.id}
              className={`absolute inset-0 transition-all duration-700 ease-out ${
                isCurrent ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.04] pointer-events-none'
              }`}
            >
              <img
                src={slide.image || '/photos/hunza-passu.jpg'}
                alt={altText}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = '/photos/hunza-passu.jpg';
                }}
                className="w-full h-full object-cover"
              />
            </div>
          );
        })}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F162A] via-[#0F162A]/45 to-[#0F162A]/55" />
      </div>

      {/* Main Content */}
      <div className="relative z-10 w-full max-w-[1240px] mx-auto px-6 sm:px-8 pt-32 sm:pt-36 pb-10 flex-1 flex flex-col justify-between">
        <div className="max-w-[700px] my-auto py-8">
          <h1 className="font-volkhov font-bold text-[42px] leading-[1.04] sm:text-6xl lg:text-[78px] tracking-[-0.02em] text-white">
            Go north.
            <span className="block mt-1">The Karakoram is waiting.</span>
          </h1>

          <p className="mt-5 max-w-[500px] text-base sm:text-lg leading-relaxed text-white/85">
            Small-group expeditions from Islamabad to Hunza, Skardu, Fairy Meadows, and Kumrat—with local mountain leads, warm stays, and every permit handled.
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={onFindOutMore}
              className="bg-white text-[#0F162A] hover:bg-slate-100 font-semibold text-sm sm:text-base px-7 py-3.5 rounded-full shadow-lg transition-transform hover:-translate-y-0.5 active:translate-y-0"
            >
              See upcoming trips
            </button>

            <button
              type="button"
              onClick={onPlayDemo}
              className="group inline-flex items-center gap-3 text-sm sm:text-base font-medium text-white/90 hover:text-white transition-colors"
            >
              <span className="flex h-11 w-11 items-center justify-center rounded-full border border-white/40 bg-white/10 backdrop-blur-sm transition-transform group-hover:scale-105">
                <Play className="h-4 w-4 fill-white translate-x-[1px]" />
              </span>
              <span>Watch expedition film</span>
            </button>
          </div>
        </div>

        {/* Bottom Interactive Switcher Rail */}
        <div className="pt-6 border-t border-white/15">
          {hasPublishedTrips ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <span className="text-xs font-medium text-white/70">
                  Hover or select an upcoming trip to preview
                </span>
                {activeTrip && (
                  <button
                    type="button"
                    onClick={() =>
                      onBookTrip?.(
                        activeTrip.title,
                        activeTrip.formattedPrice || 'PKR 89,000'
                      )
                    }
                    className="inline-flex items-center space-x-1.5 text-xs font-semibold text-white hover:text-emerald-300 transition-colors self-start sm:self-auto"
                  >
                    <span>Reserve {activeTrip.destination} ({activeTrip.formattedPrice})</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5"
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
              >
                {heroTrips.map((trip, idx) => {
                  const isSelected = idx === safeIndex;
                  return (
                    <button
                      key={trip.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => {
                        setActiveIndex(idx);
                        onBookTrip?.(trip.title, trip.formattedPrice || 'PKR 89,000');
                      }}
                      className={`text-left p-3.5 rounded-2xl border transition-all duration-300 backdrop-blur-md ${
                        isSelected
                          ? 'bg-white text-[#0F162A] border-white shadow-xl'
                          : 'bg-white/10 text-white border-white/15 hover:bg-white/20'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-volkhov font-bold text-sm truncate">
                          {trip.destination}
                        </span>
                        <span
                          className={`text-[11px] font-semibold shrink-0 ${
                            isSelected ? 'text-emerald-700' : 'text-emerald-300'
                          }`}
                        >
                          {trip.spotsLeft} left
                        </span>
                      </div>
                      <div
                        className={`mt-1.5 flex items-center justify-between text-[11px] ${
                          isSelected ? 'text-slate-600' : 'text-white/75'
                        }`}
                      >
                        <span className="inline-flex items-center gap-1 truncate">
                          <CalendarDays className="w-3 h-3 shrink-0" />
                          <span className="truncate">{trip.dates}</span>
                        </span>
                        <span className="font-semibold shrink-0 ml-2">{trip.formattedPrice}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <span className="text-xs font-medium text-white/80">
                  New departures announcing soon — stay connected for early access
                </span>
                <button
                  type="button"
                  onClick={scrollToSubscribe}
                  className="inline-flex items-center space-x-1.5 text-xs font-semibold text-white hover:text-emerald-300 transition-colors self-start sm:self-auto"
                >
                  <span>Stay connected</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5"
                onMouseEnter={() => setIsPaused(true)}
                onMouseLeave={() => setIsPaused(false)}
              >
                {AMBIENT_HERO_PHOTOS.map((photo, idx) => {
                  const isSelected = idx === safeIndex;
                  return (
                    <button
                      key={photo.id}
                      type="button"
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => setActiveIndex(idx)}
                      className={`text-left p-3.5 rounded-2xl border transition-all duration-300 backdrop-blur-md ${
                        isSelected
                          ? 'bg-white text-[#0F162A] border-white shadow-xl'
                          : 'bg-white/10 text-white border-white/15 hover:bg-white/20'
                      }`}
                    >
                      <div className="font-volkhov font-bold text-sm truncate">
                        {photo.label}
                      </div>
                      <div
                        className={`mt-1 text-[11px] truncate ${
                          isSelected ? 'text-slate-600' : 'text-white/75'
                        }`}
                      >
                        {photo.region}
                      </div>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </section>
  );
};
