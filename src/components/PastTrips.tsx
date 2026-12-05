import React, { useState, useEffect } from 'react';
import { X, ChevronLeft, ChevronRight, MapPin } from 'lucide-react';

interface FieldPhoto {
  id: string;
  src: string;
  title: string;
  location: string;
  elevation: string;
  note: string;
  span?: string;
}

const FIELD_PHOTOS: FieldPhoto[] = [
  {
    id: 'passu',
    src: '/photos/hunza-passu.jpg',
    title: 'First Light on Tupopdan (Passu Cones)',
    location: 'Upper Hunza',
    elevation: '6,106 m',
    note: 'Dawn breaking over the granite spires above Passu village along the Karakoram Highway.',
    span: 'md:col-span-2 md:row-span-2'
  },
  {
    id: 'attabad',
    src: '/photos/attabad-lake.jpg',
    title: 'Morning Calm at Attabad',
    location: 'Gojal, Hunza',
    elevation: '2,559 m',
    note: 'Wooden boats moored in glacial turquoise water before the morning crossing.'
  },
  {
    id: 'fairy',
    src: '/photos/fairy-meadows.jpg',
    title: 'Nanga Parbat from the Pine Trail',
    location: 'Fairy Meadows, Diamer',
    elevation: '3,300 m',
    note: 'Trekkers ascending through the pine forest toward the Raikhot face of Nanga Parbat.'
  },
  {
    id: 'baltoro',
    src: '/photos/baltoro-k2.jpg',
    title: 'High Camp Facing Trango Towers',
    location: 'Baltoro Glacier, Baltistan',
    elevation: '4,650 m',
    note: 'Expedition tents pitched on snowfields looking down-valley toward the Trango massif.'
  },
  {
    id: 'kumrat',
    src: '/photos/kumrat-valley.jpg',
    title: 'Panjkora River Valley',
    location: 'Upper Dir, Khyber Pakhtunkhwa',
    elevation: '2,400 m',
    note: 'Glacial meltwater winding past terraced fields and cedar slopes.'
  }
];

export const PastTrips: React.FC = () => {
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') setLightboxIndex((i) => (i === null ? null : (i + 1) % FIELD_PHOTOS.length));
      if (e.key === 'ArrowLeft')
        setLightboxIndex((i) => (i === null ? null : (i - 1 + FIELD_PHOTOS.length) % FIELD_PHOTOS.length));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIndex]);

  const activePhoto = lightboxIndex !== null ? FIELD_PHOTOS[lightboxIndex] : null;

  return (
    <section id="past-trips" className="w-full bg-[#0F162A] text-white py-20 lg:py-28">
      <div className="max-w-[1240px] mx-auto px-6 sm:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-12">
          <div className="max-w-xl">
            <h2 className="font-volkhov font-bold text-3xl sm:text-4xl md:text-[46px] leading-tight text-white">
              Field Notes from the North
            </h2>
            <p className="mt-2 text-sm sm:text-base text-slate-300">
              Unfiltered moments from our routes across Hunza, Baltistan, Diamer, and Upper Dir. Click any frame to inspect.
            </p>
          </div>
          <span className="text-xs text-slate-400">
            5 field frames · Click to open gallery
          </span>
        </div>

        {/* Asymmetric Photo Mosaic */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 auto-rows-[220px] sm:auto-rows-[240px]">
          {FIELD_PHOTOS.map((photo, idx) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => setLightboxIndex(idx)}
              className={`group relative rounded-2xl overflow-hidden bg-slate-900 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                photo.span || ''
              }`}
            >
              <img
                src={photo.src}
                alt={photo.title}
                className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent opacity-85 group-hover:opacity-100 transition-opacity" />
              <div className="absolute bottom-3.5 left-4 right-4">
                <p className="font-volkhov font-bold text-sm sm:text-base text-white leading-snug">
                  {photo.title}
                </p>
                <p className="text-[11px] text-slate-300 mt-0.5 flex items-center gap-1">
                  <MapPin className="w-3 h-3 shrink-0" />
                  <span>
                    {photo.location} · {photo.elevation}
                  </span>
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {/* Interactive Photo Lightbox */}
      {activePhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative max-w-4xl w-full bg-[#0F162A] rounded-3xl overflow-hidden border border-white/15 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close photo"
              className="absolute top-4 right-4 z-10 p-2 rounded-full bg-black/60 text-white hover:bg-black/80"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="relative aspect-[16/10] bg-black">
              <img
                src={activePhoto.src}
                alt={activePhoto.title}
                className="w-full h-full object-contain"
              />
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((i) =>
                    i === null ? 0 : (i - 1 + FIELD_PHOTOS.length) % FIELD_PHOTOS.length
                  )
                }
                aria-label="Previous photo"
                className="absolute left-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/60 text-white hover:bg-black/80"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  setLightboxIndex((i) => (i === null ? 0 : (i + 1) % FIELD_PHOTOS.length))
                }
                aria-label="Next photo"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-black/60 text-white hover:bg-black/80"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="font-volkhov font-bold text-lg sm:text-xl text-white">
                  {activePhoto.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 mt-1">{activePhoto.note}</p>
              </div>
              <span className="text-xs font-semibold text-emerald-300 shrink-0">
                {activePhoto.location} ({activePhoto.elevation})
              </span>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
