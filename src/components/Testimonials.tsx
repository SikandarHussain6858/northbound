import React from 'react';
import { Star, ShieldCheck, Quote } from 'lucide-react';

export const Testimonials: React.FC = () => {
  const reviews = [
    {
      name: 'Priya Sharma',
      role: 'DU SRCC Student · Delhi',
      hostel: 'North Campus Scholar Den',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      rating: 5,
      stayDuration: 'Stayed 10 months',
      review:
        'Moving from Jaipur to Delhi for college was terrifying until I found this hostel on Hostel Walah. No brokers taking 1 month deposit as brokerage! The 4-time mess food is genuinely like home, and biometric security gave my parents complete peace of mind.',
    },
    {
      name: 'Rohan Mehta',
      role: 'COEP Tech Engineering · Pune',
      hostel: 'Grace Executive Residency',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
      rating: 5,
      stayDuration: 'Stayed 1 year',
      review:
        'The roommate compatibility feature was 100% accurate — my roommate is also preparing for GATE. High-speed 300Mbps fiber wifi and 24/7 power backup meant zero disruption during campus placement coding tests.',
    },
    {
      name: 'Alexandre Dubois',
      role: 'Solo Backpacker · France',
      hostel: 'Koramangala Nomad Social',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
      rating: 5,
      stayDuration: 'Stayed 3 weeks',
      review:
        'Hostel Walah is by far the easiest way to book clean, social backpacker hostels in India. The community rooftop events, clean bunks with personal charging points, and instant check-in made my Bangalore trip unforgettable!',
    },
  ];

  return (
    <section id="reviews" className="py-16 sm:py-24 bg-surface-bg">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-xs font-bold uppercase tracking-wider mb-3">
            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
            <span>Real Student Stories</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-4">
            Loved by 25,000+ Students & Travelers
          </h2>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            Read genuine experiences from residents living in Hostel Walah properties across India.
          </p>
        </div>

        {/* Testimonials Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
          {reviews.map((rev) => (
            <div
              key={rev.name}
              className="bg-white rounded-3xl p-6 sm:p-8 border border-slate-200/90 shadow-sm hover:shadow-xl transition-all duration-200 flex flex-col justify-between relative"
            >
              <Quote className="w-10 h-10 text-orange-100 absolute top-6 right-6 -z-0" />

              <div className="relative z-10">
                {/* Star Rating */}
                <div className="flex items-center gap-1 mb-4">
                  {[...Array(rev.rating)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-500 text-amber-500" />
                  ))}
                  <span className="text-xs font-bold text-slate-700 ml-2">5.0 / 5.0</span>
                </div>

                <p className="text-sm text-slate-700 leading-relaxed mb-6 italic">
                  "{rev.review}"
                </p>
              </div>

              {/* Author Footer */}
              <div className="pt-4 border-t border-slate-100 flex items-center gap-3.5 relative z-10">
                <img
                  src={rev.avatar}
                  alt={rev.name}
                  className="w-12 h-12 rounded-full object-cover ring-2 ring-accent-coral/20"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-sm font-bold text-slate-900">{rev.name}</h4>
                    <span className="inline-flex text-[10px] font-bold text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded flex items-center gap-0.5">
                      <ShieldCheck className="w-3 h-3 text-emerald-600" />
                      Verified
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{rev.role}</p>
                  <p className="text-[11px] font-semibold text-accent-coral mt-0.5">
                    Stayed at {rev.hostel}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
