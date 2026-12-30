import React, { useState, useEffect, useRef } from 'react';
import { CalendarDays, ArrowRight, Play, Pause, X } from 'lucide-react';
import { usePublicTrips } from '../services/api';
import { HERO_MEDIA_SLIDES } from '../data/heroMedia';

interface HeroProps {
  onFindOutMore?: () => void;
  onBookTrip?: (name: string, price: string) => void;
}

interface NetworkInformationLike {
  saveData?: boolean;
}

export const Hero: React.FC<HeroProps> = ({ onFindOutMore, onBookTrip }) => {
  const { trips } = usePublicTrips();
  const [ambientIndex, setAmbientIndex] = useState(0);
  const [selectedTripIndex, setSelectedTripIndex] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [isTripRailHovered, setIsTripRailHovered] = useState(false);
  const [isInView, setIsInView] = useState(true);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [saveData, setSaveData] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.matchMedia('(max-width: 767px)').matches : false
  );
  const [isVideoModalOpen, setIsVideoModalOpen] = useState(false);
  const [readyVideoIds, setReadyVideoIds] = useState<Record<string, boolean>>({});
  const [failedVideoIds, setFailedVideoIds] = useState<Record<string, boolean>>({});

  const sectionRef = useRef<HTMLElement | null>(null);
  const videoRefs = useRef<Record<string, HTMLVideoElement | null>>({});
  const prevActiveSlideIdRef = useRef<string | null>(null);

  const imageSlides = HERO_MEDIA_SLIDES.filter((slide) => slide.type === 'image');
  const visibleSlides =
    isMobileViewport && imageSlides.length > 0 ? imageSlides : HERO_MEDIA_SLIDES;
  const primaryVideoSlide = HERO_MEDIA_SLIDES.find((slide) => slide.type === 'video') || null;

  const publishedTrips = trips.filter((t) => t.status === 'Published');
  const hasPublishedTrips = publishedTrips.length > 0;
  const heroTrips = hasPublishedTrips ? publishedTrips.slice(0, 4) : [];
  const safeAmbientIndex = ambientIndex < visibleSlides.length ? ambientIndex : 0;
  const activeSlide = visibleSlides[safeAmbientIndex];
  const safeTripIndex = selectedTripIndex < heroTrips.length ? selectedTripIndex : 0;
  const activeTrip = hasPublishedTrips ? heroTrips[safeTripIndex] : null;

  const effectivePaused = userPaused || isTripRailHovered || !isInView || isVideoModalOpen;
  const activeSlideIsVideo =
    activeSlide.type === 'video' &&
    !prefersReducedMotion &&
    !saveData &&
    !failedVideoIds[activeSlide.id];

  // Detect reduced motion, Data Saver, and mobile viewport
  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const mobileQuery = window.matchMedia('(max-width: 767px)');

    const updateMediaPrefs = () => {
      setPrefersReducedMotion(motionQuery.matches);
      setIsMobileViewport(mobileQuery.matches);
      const navWithConnection = navigator as Navigator & {
        connection?: NetworkInformationLike;
      };
      setSaveData(Boolean(navWithConnection.connection?.saveData));
    };

    updateMediaPrefs();
    motionQuery.addEventListener('change', updateMediaPrefs);
    mobileQuery.addEventListener('change', updateMediaPrefs);

    return () => {
      motionQuery.removeEventListener('change', updateMediaPrefs);
      mobileQuery.removeEventListener('change', updateMediaPrefs);
    };
  }, []);

  // Close mobile drone video modal on Escape
  useEffect(() => {
    if (!isVideoModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsVideoModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isVideoModalOpen]);

  // Pause hero video when scrolled out of view
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        setIsInView(entry.isIntersecting);
      },
      { threshold: 0.15 }
    );
    observer.observe(el);

    return () => observer.disconnect();
  }, []);

  // Auto-advance timer for image slides (or video slides in fallback/reduced-motion mode)
  useEffect(() => {
    if (visibleSlides.length <= 1 || effectivePaused || activeSlideIsVideo) return;

    const timeout = window.setTimeout(() => {
      setAmbientIndex((prev) => (prev + 1) % visibleSlides.length);
    }, activeSlide.durationMs ?? 5500);

    return () => window.clearTimeout(timeout);
  }, [
    activeSlide.durationMs,
    activeSlideIsVideo,
    effectivePaused,
    safeAmbientIndex,
    visibleSlides.length
  ]);

  // Synchronize HTMLVideoElement play/pause state with active slide
  useEffect(() => {
    const slideChanged = prevActiveSlideIdRef.current !== activeSlide.id;
    prevActiveSlideIdRef.current = activeSlide.id;

    visibleSlides.forEach((slide) => {
      const videoEl = videoRefs.current[slide.id];
      if (!videoEl) return;

      const isCurrent = slide.id === activeSlide.id;
      if (isCurrent && activeSlideIsVideo) {
        videoEl.muted = true;
        if (slideChanged) {
          videoEl.currentTime = 0;
        }
        if (effectivePaused) {
          videoEl.pause();
        } else {
          videoEl.play().catch(() => {});
        }
      } else {
        videoEl.pause();
      }
    });
  }, [activeSlide.id, activeSlideIsVideo, effectivePaused, visibleSlides]);

  const scrollToSubscribe = () => {
    document.getElementById('subscribe')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section
      ref={sectionRef}
      className="relative w-full min-h-[100svh] lg:min-h-[760px] overflow-hidden bg-[#0F162A] text-white flex flex-col justify-between"
    >
      {/* Full-Screen Hybrid Drone Video (Desktop/Tablet) + Aerial Photography Backdrop */}
      <div className="absolute inset-0 z-0">
        {visibleSlides.map((slide, idx) => {
          const isCurrent = idx === safeAmbientIndex;
          const canRenderVideo =
            slide.type === 'video' &&
            !prefersReducedMotion &&
            !saveData &&
            !failedVideoIds[slide.id];
          const isVideoReady = Boolean(readyVideoIds[slide.id]);
          const mp4Src = isMobileViewport && slide.mobileSrc ? slide.mobileSrc : slide.src;

          return (
            <div
              key={slide.id}
              className={`absolute inset-0 transition-all duration-700 ease-out ${
                isCurrent ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.04] pointer-events-none'
              }`}
            >
              <img
                src={slide.type === 'video' ? slide.poster : slide.src}
                alt={slide.label}
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
                className="w-full h-full object-cover"
              />

              {canRenderVideo && (
                <video
                  ref={(el) => {
                    videoRefs.current[slide.id] = el;
                  }}
                  muted
                  playsInline
                  autoPlay={isCurrent && !effectivePaused}
                  loop={visibleSlides.length === 1}
                  preload={isCurrent ? 'auto' : 'metadata'}
                  poster={slide.poster}
                  onCanPlay={() => {
                    setReadyVideoIds((prev) =>
                      prev[slide.id] ? prev : { ...prev, [slide.id]: true }
                    );
                  }}
                  onEnded={() => {
                    if (isCurrent && visibleSlides.length > 1) {
                      setAmbientIndex((prev) => (prev + 1) % visibleSlides.length);
                    }
                  }}
                  onError={() => {
                    setFailedVideoIds((prev) =>
                      prev[slide.id] ? prev : { ...prev, [slide.id]: true }
                    );
                  }}
                  className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-700 ${
                    isVideoReady ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  {slide.webmSrc && <source src={slide.webmSrc} type="video/webm" />}
                  <source src={mp4Src} type="video/mp4" />
                </video>
              )}
            </div>
          );
        })}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0F162A] via-[#0F162A]/45 to-[#0F162A]/55" />
      </div>

      {/* Main Content */}
      <div className="relative z-10 w-full max-w-[1240px] mx-auto px-6 sm:px-8 pt-28 sm:pt-36 pb-8 sm:pb-10 flex-1 flex flex-col justify-between">
        <div className="max-w-[700px] my-auto py-6 sm:py-8">
          <h1 className="font-volkhov font-bold text-[40px] leading-[1.04] sm:text-6xl lg:text-[78px] tracking-[-0.02em] text-white">
            Go north.
            <span className="block mt-1">The Karakoram is waiting.</span>
          </h1>

          <p className="mt-4 sm:mt-5 max-w-[500px] text-sm sm:text-lg leading-relaxed text-white/85">
            Small-group expeditions from Islamabad to Hunza, Skardu, Fairy Meadows, and Kumrat—with local mountain leads, warm stays, and every permit handled.
          </p>

          <div className="mt-7 sm:mt-8 flex flex-wrap items-center gap-3 sm:gap-5">
            <button
              type="button"
              onClick={onFindOutMore}
              className="bg-white text-[#0F162A] hover:bg-slate-100 font-semibold text-sm sm:text-base px-7 py-3.5 rounded-full shadow-lg transition-transform hover:-translate-y-0.5 active:translate-y-0"
            >
              See upcoming trips
            </button>

            {primaryVideoSlide && (
              <button
                type="button"
                onClick={() => setIsVideoModalOpen(true)}
                className="md:hidden bg-white/15 hover:bg-white/25 text-white border border-white/25 backdrop-blur-md font-semibold text-sm px-5 py-3.5 rounded-full inline-flex items-center gap-2 transition-colors"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Watch drone video</span>
              </button>
            )}
          </div>
        </div>

        {/* Minimal Editorial Media Control Bar */}
        <div className="flex items-center justify-end mb-3">
          <div className="inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-white/10 backdrop-blur-md border border-white/15 text-xs text-white/90">
            {visibleSlides.length > 1 && (
              <div className="flex items-center gap-1.5">
                {visibleSlides.map((slide, idx) => {
                  const isCurrent = idx === safeAmbientIndex;
                  return (
                    <button
                      key={slide.id}
                      type="button"
                      onClick={() => setAmbientIndex(idx)}
                      aria-label={`Show slide ${idx + 1}`}
                      aria-current={isCurrent ? 'true' : undefined}
                      className={`h-1.5 rounded-full transition-all duration-300 ${
                        isCurrent ? 'w-5 bg-white' : 'w-1.5 bg-white/40 hover:bg-white/70'
                      }`}
                    />
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => setUserPaused((prev) => !prev)}
              aria-label={userPaused ? 'Play hero media' : 'Pause hero media'}
              className="p-1 rounded-full hover:bg-white/15 text-white transition-colors"
            >
              {userPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>

        {/* Bottom Interactive Switcher Rail */}
        <div className="pt-5 sm:pt-6 border-t border-white/15">
          {hasPublishedTrips ? (
            <>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
                <span className="text-xs font-medium text-white/70">
                  Upcoming departures — select a trip to reserve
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
                className="flex overflow-x-auto snap-x snap-mandatory gap-2.5 pb-1 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:overflow-visible sm:pb-0"
                onMouseEnter={() => setIsTripRailHovered(true)}
                onMouseLeave={() => setIsTripRailHovered(false)}
              >
                {heroTrips.map((trip, idx) => {
                  const isSelected = idx === safeTripIndex;
                  return (
                    <button
                      key={trip.id}
                      type="button"
                      onMouseEnter={() => setSelectedTripIndex(idx)}
                      onClick={() => {
                        setSelectedTripIndex(idx);
                        onBookTrip?.(trip.title, trip.formattedPrice || 'PKR 89,000');
                      }}
                      className={`min-w-[235px] sm:min-w-0 snap-start shrink-0 text-left p-3.5 rounded-2xl border transition-all duration-300 backdrop-blur-md ${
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
                            trip.registrationOpen === false
                              ? isSelected
                                ? 'text-amber-700'
                                : 'text-amber-300'
                              : !trip.unlimitedCapacity && (trip.spotsLeft ?? 0) <= 0
                              ? isSelected
                                ? 'text-rose-700'
                                : 'text-rose-300'
                              : isSelected
                              ? 'text-emerald-700'
                              : 'text-emerald-300'
                          }`}
                        >
                          {trip.registrationOpen === false
                            ? 'Closed'
                            : !trip.unlimitedCapacity && (trip.spotsLeft ?? 0) <= 0
                            ? 'Sold out'
                            : 'Open'}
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
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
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
          )}
        </div>
      </div>

      {/* Native 16:9 Drone Video Modal (triggered from mobile) */}
      {isVideoModalOpen && primaryVideoSlide && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setIsVideoModalOpen(false)}
        >
          <div
            className="relative w-full max-w-3xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsVideoModalOpen(false)}
              aria-label="Close drone video"
              className="absolute -top-12 right-0 p-2 rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
            <video
              src={primaryVideoSlide.src}
              poster={primaryVideoSlide.poster}
              controls
              autoPlay
              playsInline
              className="w-full aspect-video rounded-2xl bg-black shadow-2xl object-contain"
            />
          </div>
        </div>
      )}
    </section>
  );
};
