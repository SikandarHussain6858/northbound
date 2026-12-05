import React, { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

const REVIEWS = [
  {
    id: 1,
    quote:
      'Northbound handled everything on our Hunza & Passu trip—from heated rooms in Karimabad to disciplined driving on the Karakoram Highway. Zero hidden charges.',
    name: 'Muhammad Asad Malik',
    trip: 'Hunza & Khunjerab Autumn',
    city: 'Lahore'
  },
  {
    id: 2,
    quote:
      'Fairy Meadows felt intimidating at first, but our mountain lead paced the trek well and the wooden cabins facing Nanga Parbat were worth every step.',
    name: 'Ayesha & Farhan Khan',
    trip: 'Fairy Meadows & Nanga Parbat',
    city: 'Karachi'
  },
  {
    id: 3,
    quote:
      'Did the 7-day Skardu & Deosai trip with family. Watching sunset over Sheosar Lake at 4,000m and having every permit sorted ahead of time made it effortless.',
    name: 'Dr. Tariq Mansoor',
    trip: 'Skardu & Deosai Plains',
    city: 'Islamabad'
  }
];

export const Testimonials: React.FC = () => {
  const [index, setIndex] = useState(0);
  const current = REVIEWS[index];

  return (
    <section
      id="testimonials"
      className="w-full max-w-[1240px] mx-auto py-16 lg:py-20 px-6 sm:px-8"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-5">
          <h2 className="font-volkhov font-bold text-3xl sm:text-4xl text-[#0F162A]">
            What travelers say
          </h2>
          <p className="mt-2 text-sm sm:text-base text-[#475569]">
            Notes from past groups who traveled north with us.
          </p>

          <div className="mt-6 flex items-center space-x-3">
            <button
              type="button"
              onClick={() => setIndex((i) => (i - 1 + REVIEWS.length) % REVIEWS.length)}
              aria-label="Previous review"
              className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:text-[#0F162A] hover:bg-slate-50 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setIndex((i) => (i + 1) % REVIEWS.length)}
              aria-label="Next review"
              className="p-2.5 rounded-xl border border-slate-200 text-slate-600 hover:text-[#0F162A] hover:bg-slate-50 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <span className="text-xs text-slate-400 pl-2">
              {index + 1} / {REVIEWS.length}
            </span>
          </div>
        </div>

        <div className="lg:col-span-7">
          <blockquote className="bg-slate-50 rounded-3xl p-7 sm:p-10 border border-slate-200/70">
            <p className="font-volkhov text-lg sm:text-xl text-[#0F162A] leading-relaxed">
              “{current.quote}”
            </p>
            <footer className="mt-6 pt-4 border-t border-slate-200/70 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <span className="font-semibold text-[#0F162A]">{current.name}</span>
              <span className="text-slate-500">
                {current.trip} · {current.city}
              </span>
            </footer>
          </blockquote>
        </div>
      </div>
    </section>
  );
};
