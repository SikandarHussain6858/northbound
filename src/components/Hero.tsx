import React, { useEffect, useRef, useState } from 'react';
import { Play, CalendarDays, Users, ChevronDown } from 'lucide-react';
import { MountainScene, MOUNTAIN_SCENES } from './MountainScene';
import { usePublicTrips } from '../services/api';

interface HeroProps {
  onFindOutMore?: () => void;
  onPlayDemo?: () => void;
  onBookTrip?: (name: string, price: string) => void;
}

const SCENE_MS = 7000;

export const Hero: React.FC<HeroProps> = ({ onFindOutMore, onPlayDemo, onBookTrip }) => {
  const [active, setActive] = useState(0);
  const sectionRef = useRef<HTMLElement>(null);
  const frame = useRef<number | null>(null);
  const { trips } = usePublicTrips();

  // Auto-advance the mountain scenes; restarting whenever the user picks one
  useEffect(() => {
    const id = window.setTimeout(
      () => setActive((a) => (a + 1) % MOUNTAIN_SCENES.length),
      SCENE_MS
    );
    return () => window.clearTimeout(id);
  }, [active]);

  // Scroll-linked parallax
  useEffect(() => {
    const onScroll = () => {
      const el = sectionRef.current;
      if (!el) return;
      el.style.setProperty('--sy', String(Math.min(window.scrollY, 1000)));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Pointer-linked parallax (desktop)
  const handlePointer = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return;
    const el = sectionRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const mx = (e.clientX - rect.left) / rect.width - 0.5;
    const my = (e.clientY - rect.top) / rect.height - 0.5;
    if (frame.current) cancelAnimationFrame(frame.current);
    frame.current = requestAnimationFrame(() => {
      el.style.setProperty('--mx', mx.toFixed(3));
      el.style.setProperty('--my', my.toFixed(3));
    });
  };

  const today = new Date().toISOString().slice(0, 10);
  const nextTrip = trips
    .filter((t) => t.status === 'Published' && t.departureDate >= today)
    .sort((a, b) => a.departureDate.localeCompare(b.departureDate))[0];

  const scene = MOUNTAIN_SCENES[active];

  return (
    <section
      ref={sectionRef}
      onPointerMove={handlePointer}
      className="relative w-full min-h-[100svh] lg:min-h-[760px] overflow-hidden bg-[#0c1431] text-white"
    >
      <MountainScene active={active} />

      <div className="relative z-10 w-full max-w-[1240px] mx-auto px-6 sm:px-8 pt-36 sm:pt-40 pb-[30vh] sm:pb-[26vh] min-h-[100svh] lg:min-h-[760px] flex flex-col justify-between">
        {/* Headline block */}
        <div className="max-w-[720px]">
          <h1 className="font-volkhov font-bold text-[44px] leading-[1.02] sm:text-7xl lg:text-[88px] tracking-[-0.03em]">
            <span className="block overflow-hidden pb-1">
              <span className="block hero-line" style={{ animationDelay: '150ms' }}>
                Go north.
              </span>
            </span>
            <span className="block overflow-hidden pb-2">
              <span className="block hero-line" style={{ animationDelay: '320ms' }}>
                The Karakoram is waiting.
              </span>
            </span>
          </h1>

          <p
            className="fade-up mt-6 max-w-[500px] text-base sm:text-lg leading-relaxed text-white/80"
            style={{ animationDelay: '650ms' }}
          >
            Small-group trips from Islamabad to Hunza, Skardu, Fairy Meadows and Deosai, with
            local guides, warm stays and every permit sorted.
          </p>

          <div className="fade-up mt-9 flex flex-wrap items-center gap-6" style={{ animationDelay: '850ms' }}>
            <button
              onClick={onFindOutMore}
              className="group relative overflow-hidden bg-white text-[#0F162A] font-semibold text-base sm:text-[17px] px-7 py-4 rounded-full shadow-[0_20px_40px_rgba(0,0,0,0.25)] transition-transform hover:-translate-y-0.5 active:translate-y-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
            >
              <span className="relative z-10">See upcoming trips</span>
              <span className="absolute inset-0 -translate-x-full group-hover:translate-x-0 bg-[#e8eef8] transition-transform duration-500 ease-out" />
            </button>

            <button
              onClick={onPlayDemo}
              className="group flex items-center gap-3 font-medium text-white/90 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white rounded-full"
            >
              <span className="relative flex h-14 w-14 items-center justify-center rounded-full border border-white/40 bg-white/10 backdrop-blur-sm transition-transform group-hover:scale-110">
                <span className="absolute inset-0 rounded-full border border-white/40 animate-ping-slow" />
                <Play className="h-5 w-5 fill-white translate-x-[1px]" />
              </span>
              Watch the drone film
            </button>
          </div>
        </div>

        {/* Bottom row: live next departure + scene caption */}
        <div className="mt-14 flex flex-col-reverse gap-8 md:flex-row md:items-end md:justify-between">
          {nextTrip ? (
            <div
              className="fade-up w-full max-w-[380px] rounded-2xl border border-white/20 bg-white/10 p-5 backdrop-blur-md shadow-[0_20px_50px_rgba(0,0,0,0.25)]"
              style={{ animationDelay: '1100ms' }}
            >
              <div className="flex items-center justify-between">
                <p className="text-sm text-white/70">Next departure</p>
                <span className="flex items-center gap-1.5 text-xs text-emerald-300">
                  <span className="relative flex h-2 w-2">
                    <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75 animate-ping" />
                    <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-400" />
                  </span>
                  Booking open
                </span>
              </div>
              <p className="mt-1.5 font-volkhov text-xl font-bold leading-snug">{nextTrip.title}</p>
              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-white/80">
                <span className="flex items-center gap-1.5">
                  <CalendarDays className="h-4 w-4" />
                  {nextTrip.dates}
                </span>
                <span className="flex items-center gap-1.5">
                  <Users className="h-4 w-4" />
                  {nextTrip.spotsLeft} seats left
                </span>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-sm">
                  <span className="font-semibold text-white">{nextTrip.formattedPrice}</span>
                  <span className="text-white/60"> per person</span>
                </span>
                <button
                  onClick={() => onBookTrip?.(nextTrip.destination, nextTrip.formattedPrice)}
                  className="rounded-full bg-white px-4 py-2 text-sm font-semibold text-[#0F162A] transition hover:bg-[#e8eef8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
                >
                  Reserve a seat
                </button>
              </div>
            </div>
          ) : (
            <span />
          )}

          {/* Scene caption + progress */}
          <div className="md:text-right" aria-live="polite">
            <div key={scene.key} className="caption-in">
              <p className="font-volkhov text-3xl sm:text-4xl font-bold">{scene.name}</p>
              <p className="mt-1 text-sm text-white/75">
                {scene.altitude}, {scene.region}
              </p>
              <p className="text-xs text-white/55">{scene.time} view</p>
            </div>
            <div className="mt-4 flex gap-2 md:justify-end">
              {MOUNTAIN_SCENES.map((s, i) => (
                <button
                  key={s.key}
                  onClick={() => setActive(i)}
                  aria-label={`Show ${s.name}`}
                  aria-current={i === active}
                  className="group py-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white rounded"
                >
                  <span className="relative block h-[3px] w-10 sm:w-12 overflow-hidden rounded-full bg-white/30 group-hover:bg-white/50">
                    {i < active && <span className="absolute inset-0 bg-white" />}
                    {i === active && (
                      <span
                        key={`p-${active}`}
                        className="scene-progress absolute inset-0 bg-white"
                        style={{ animationDuration: `${SCENE_MS}ms` }}
                      />
                    )}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Scroll cue */}
      <button
        onClick={onFindOutMore}
        aria-label="Scroll to trips"
        className="absolute bottom-6 left-1/2 z-10 -translate-x-1/2 text-[#0F162A]/60 hover:text-[#0F162A] animate-bounce-slow"
      >
        <ChevronDown className="h-6 w-6" />
      </button>
    </section>
  );
};
