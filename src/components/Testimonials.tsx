import React from 'react';
import { Star, ShieldCheck, Quote } from 'lucide-react';

export const Testimonials: React.FC = () => {
  const reviews = [
    {
      name: 'Priya Sharma',
      role: 'B.Com (Hons), SRCC · Delhi University',
      hostel: 'North Campus Scholar Den',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
      rating: 5,
      stayDuration: 'Stayed 10 months',
      review:
        'Moving from Jaipur to Delhi for college was terrifying. My biggest dread was paying ₹15,000 to a broker or ending up with an unpredictable curfew. The room was exactly as verified on the site, mess aunty makes warm aloo parathas on weekends, and the 10:30 PM biometric pass gave my parents complete peace of mind.',
    },
    {
      name: 'Tanmay Bhosale',
      role: 'Computer Engineering, COEP Tech · Pune',
      hostel: 'Grace Girls / Boys Residency Network',
      avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
      rating: 5,
      stayDuration: 'Stayed 1 academic year',
      review:
        'Saved ₹12,000 in broker commission in Shivajinagar. The dedicated silent study room with LAN cables by each desk was a lifesaver during campus placement season. My floor was all engineering seniors, so we actually had quiet hours from 11 PM to 7 AM.',
    },
    {
      name: 'Liam Henderson',
      role: 'Solo Backpacker · Melbourne, Australia',
      hostel: 'Koramangala Nomad Social · Bengaluru',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
      rating: 5,
      stayDuration: 'Stayed 3 weeks',
      review:
        'Most backpacker hostels look nothing like the glossy pictures online. Here, the privacy curtains on bunks actually shut, the lockers easily fit my 75L backpack, and the filtered drinking water station was sparkling clean. The community rooftop chai sessions made making friends effortless.',
    },
  ];

  return (
    <section id="reviews" className="py-12 sm:py-16 bg-surface-bg border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-800 border border-slate-200 text-xs font-semibold uppercase tracking-wider mb-3">
            <Star className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
            <span>Unfiltered Resident Feedback</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mb-3">
            Real experiences from students & travelers
          </h2>
          <p className="text-base font-normal text-slate-600 leading-relaxed">
            From first-year college moves to long-term workations across India.
          </p>
        </div>

        {/* Testimonials Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {reviews.map((rev) => (
            <div
              key={rev.name}
              className="bg-white rounded-2xl p-6 border border-slate-200 shadow-xs flex flex-col justify-between relative"
            >
              <Quote className="w-8 h-8 text-slate-100 absolute top-6 right-6" />

              <div className="relative z-10">
                {/* Star Rating */}
                <div className="flex items-center gap-1 mb-3">
                  {[...Array(rev.rating)].map((_, i) => (
                    <Star key={i} className="w-4 h-4 fill-amber-500 text-amber-500" />
                  ))}
                  <span className="text-xs font-semibold text-slate-700 ml-1.5">{rev.stayDuration}</span>
                </div>

                <p className="text-sm font-normal text-slate-700 leading-relaxed mb-6">
                  "{rev.review}"
                </p>
              </div>

              {/* Author Footer */}
              <div className="pt-4 border-t border-slate-100 flex items-center gap-3 relative z-10">
                <img
                  src={rev.avatar}
                  alt={rev.name}
                  className="w-11 h-11 rounded-full object-cover ring-1 ring-slate-200"
                />
                <div>
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-sm font-semibold text-slate-900">{rev.name}</h4>
                    <span className="inline-flex text-[10px] font-semibold text-emerald-800 bg-emerald-50 px-1.5 py-0.5 rounded-md flex items-center gap-0.5">
                      <ShieldCheck className="w-3 h-3 text-emerald-600" />
                      Verified
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 font-normal">{rev.role}</p>
                  <p className="text-xs font-semibold text-slate-700 mt-0.5">
                    {rev.hostel}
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
