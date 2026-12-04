import React from 'react';

const PLACES = [
  'Hunza',
  'Skardu',
  'Fairy Meadows',
  'Deosai',
  'Khunjerab',
  'Shigar',
  'Attabad Lake',
  'Naltar',
  'Kumrat',
  'Passu',
];

const Peak: React.FC = () => (
  <svg viewBox="0 0 40 24" className="h-5 w-8 sm:h-7 sm:w-11 shrink-0 text-[#0F162A]" aria-hidden="true">
    <path d="M0 24 L14 4 L20 12 L26 6 L40 24 Z" fill="currentColor" />
    <path d="M14 4 L18 10 L15.5 9 L13 11 L11 8.5 Z" fill="#ffffff" />
  </svg>
);

const Track: React.FC<{ hidden?: boolean }> = ({ hidden }) => (
  <div className="flex shrink-0 items-center gap-8 sm:gap-12 pr-8 sm:pr-12" aria-hidden={hidden}>
    {PLACES.map((p, i) => (
      <React.Fragment key={p}>
        <span
          className={`font-volkhov font-bold text-4xl sm:text-6xl whitespace-nowrap ${
            i % 2 === 0 ? 'text-[#0F162A]' : 'text-outline'
          }`}
        >
          {p}
        </span>
        <Peak />
      </React.Fragment>
    ))}
  </div>
);

export const DestinationMarquee: React.FC = () => (
  <section aria-label="Destinations we travel to" className="marquee relative w-full overflow-hidden py-8 sm:py-12 select-none">
    <div className="marquee-track flex w-max">
      <Track />
      <Track hidden />
    </div>
    <div className="pointer-events-none absolute inset-y-0 left-0 w-16 sm:w-32 bg-gradient-to-r from-white to-transparent" />
    <div className="pointer-events-none absolute inset-y-0 right-0 w-16 sm:w-32 bg-gradient-to-l from-white to-transparent" />
  </section>
);

export default DestinationMarquee;
