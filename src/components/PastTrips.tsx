import React, { useState } from 'react';
import { Camera, Star, Award, CheckCircle2, Compass, ExternalLink } from 'lucide-react';

export const PastTrips: React.FC = () => {
  const [activeStory, setActiveStory] = useState<any | null>(null);

  const stats = [
    { label: 'Completed Expeditions', value: '180+' },
    { label: 'Northern Valleys Explored', value: '16' },
    { label: 'Passionate Explorers', value: '2,400+' },
    { label: 'Safety & Satisfaction', value: '99.8%' },
  ];

  const pastExpeditions = [
    {
      id: 'k2-concordia',
      title: 'K2 Base Camp & Concordia Glacial Trek',
      season: 'Completed August 2025',
      duration: '14 Days',
      explorersCount: '12 Explorers',
      rating: '5.0',
      reviewsCount: 16,
      photosCount: 194,
      image: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=800&q=80',
      fallbackImage: '/assets/6194b.png',
      summary:
        'Traversed the mighty Baltoro Glacier, camped at the throne of mountain gods Concordia, and watched sunrise reflect off K2, Broad Peak, and the Gasherbrums.',
      guide: 'Subedar Ali Raza (High Altitude Mountain Specialist)',
      highlightStory:
        'Standing at Concordia, surrounded by four 8,000-meter giants in complete 360-degree silence, was an experience that redefined our relationship with wilderness.',
    },
    {
      id: 'deosai-sheosar',
      title: 'Deosai Plains & Sheosar Lake 4x4 Safari',
      season: 'Completed July 2025',
      duration: '6 Days',
      explorersCount: '14 Explorers',
      rating: '4.9',
      reviewsCount: 14,
      photosCount: 168,
      image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80',
      fallbackImage: '/assets/f23d0.png',
      summary:
        'Crossed the world\'s second-highest plateau in specialized Prados, camped beside crystal-clear Sheosar Lake at 4,142m, and spotted wild Himalayan brown bears.',
      guide: 'Jamil Karim (Gilgit-Baltistan Expedition Lead)',
      highlightStory:
        'Waking up at 4,000 meters to mirror-calm Sheosar Lake reflecting Nanga Parbat in the distance while wild alpine flowers carpeted the boundless plateau.',
    },
    {
      id: 'kalash-chilam',
      title: 'Kalash Valley Chilam Joshi Festival & Chitral',
      season: 'Completed May 2025',
      duration: '7 Days',
      explorersCount: '10 Explorers',
      rating: '5.0',
      reviewsCount: 10,
      photosCount: 220,
      image: 'https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=800&q=80',
      fallbackImage: '/assets/9b93e.png',
      summary:
        'Immersed in the ancient polytheistic culture of the Kalash people during the colorful spring Chilam Joshi festival, coupled with scenic Lowari pass drives.',
      guide: 'Yasir Shah (Chitral Cultural Anthropologist & Guide)',
      highlightStory:
        'Dancing alongside Kalash elders beneath the snow peaks of Tirich Mir with traditional drum rhythms, walnut bread, and warm local hospitality.',
    },
  ];

  return (
    <section id="past-trips" className="relative w-full max-w-[1240px] mx-auto py-16 lg:py-24 px-6 sm:px-8">
      {/* Header */}
      <div className="text-center max-w-3xl mx-auto mb-16">
        <p className="text-[#475569] font-semibold text-base sm:text-[18px] uppercase tracking-wider mb-2">
          Expedition Archive
        </p>
        <h2 className="font-volkhov font-bold text-3xl sm:text-4xl md:text-[50px] leading-tight text-[#0F162A] capitalize mb-4">
          Our Past Expeditions
        </h2>
        <p className="text-[#475569] font-poppins text-base sm:text-[16px] leading-[26px]">
          Every journey through the Karakoram and Himalayas leaves unforgettable footprints. Explore highlights and photo recaps from recent expeditions led by <strong>Northbound by HBR</strong>.
        </p>
      </div>

      {/* Metrics Counter Bar */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 bg-[#0F162A] text-white rounded-[24px] p-8 sm:p-10 mb-16 shadow-[0px_20px_40px_rgba(15,22,42,0.15)]">
        {stats.map((stat, i) => (
          <div key={i} className="text-center px-4">
            <div className="font-volkhov font-bold text-3xl sm:text-4xl lg:text-5xl text-white mb-2">
              {stat.value}
            </div>
            <div className="text-xs sm:text-sm text-slate-300 font-medium tracking-wide">
              {stat.label}
            </div>
          </div>
        ))}
      </div>

      {/* Past Trips Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        {pastExpeditions.map((exp) => (
          <div
            key={exp.id}
            className="group bg-white rounded-[24px] overflow-hidden border border-slate-100 shadow-[0px_100px_80px_0px_rgba(15,22,42,0.02),0px_64.815px_46.852px_0px_rgba(15,22,42,0.02),0px_38.519px_25.481px_0px_rgba(15,22,42,0.01),0px_20px_13px_0px_rgba(15,22,42,0.01)] hover:shadow-2xl transition-all duration-300 flex flex-col justify-between"
          >
            {/* Image Header with Season & Gallery Count */}
            <div className="relative h-[240px] overflow-hidden bg-slate-900">
              <img
                src={exp.image}
                alt={exp.title}
                onError={(e) => {
                  (e.target as HTMLImageElement).src = exp.fallbackImage;
                }}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 opacity-90"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />

              {/* Photos Badge */}
              <div className="absolute top-4 right-4 bg-white/90 backdrop-blur-md text-[#0F162A] text-xs font-semibold px-3 py-1.5 rounded-full flex items-center space-x-1.5 shadow-sm">
                <Camera className="w-3.5 h-3.5" />
                <span>{exp.photosCount} photos</span>
              </div>

              {/* Completed Season */}
              <div className="absolute top-4 left-4 bg-[#0F162A]/80 backdrop-blur-md text-white text-xs font-medium px-3 py-1.5 rounded-full border border-white/20">
                {exp.season}
              </div>

              {/* Rating at bottom */}
              <div className="absolute bottom-4 left-4 right-4 flex items-center justify-between text-white text-xs">
                <div className="flex items-center space-x-1 bg-black/40 backdrop-blur-md px-2.5 py-1 rounded-lg">
                  <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
                  <span className="font-bold">{exp.rating}</span>
                  <span className="text-slate-300">({exp.reviewsCount} reviews)</span>
                </div>
                <span className="font-medium text-slate-200">{exp.explorersCount}</span>
              </div>
            </div>

            {/* Content Body */}
            <div className="p-6 sm:p-7 flex flex-col flex-1 justify-between">
              <div>
                <h3 className="font-volkhov font-bold text-xl text-[#0F162A] mb-3">
                  {exp.title}
                </h3>
                <p className="text-xs sm:text-sm text-[#475569] leading-relaxed mb-6 font-poppins">
                  {exp.summary}
                </p>

                {/* Guide attribution */}
                <div className="bg-slate-50 rounded-xl p-3.5 border border-slate-100 mb-6 flex items-center space-x-3">
                  <Award className="w-5 h-5 text-[#0F162A] flex-shrink-0" />
                  <div className="text-xs">
                    <span className="text-slate-400 block font-medium">Expedition Leader</span>
                    <span className="text-[#0F162A] font-semibold">{exp.guide}</span>
                  </div>
                </div>
              </div>

              {/* Action: Open Story Modal */}
              <div className="pt-4 border-t border-slate-100 flex items-center justify-between">
                <span className="text-xs text-emerald-700 font-medium flex items-center">
                  <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                  All Explorers Returned Safely
                </span>

                <button
                  onClick={() => setActiveStory(exp)}
                  className="inline-flex items-center space-x-1 text-xs sm:text-sm font-semibold text-[#0F162A] hover:text-slate-700 transition-colors group"
                >
                  <span>Read Recap</span>
                  <ExternalLink className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Recap Modal if selected */}
      {activeStory && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-[24px] max-w-xl w-full p-6 sm:p-8 shadow-2xl relative border border-slate-100">
            <button
              onClick={() => setActiveStory(null)}
              className="absolute top-5 right-5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center text-sm font-bold transition-colors"
            >
              ✕
            </button>

            <div className="flex items-center space-x-2 text-xs font-semibold text-[#0F162A] uppercase tracking-wider mb-2">
              <Compass className="w-4 h-4" />
              <span>Northbound Field Report · {activeStory.season}</span>
            </div>

            <h3 className="font-volkhov font-bold text-2xl text-[#0F162A] mb-4">
              {activeStory.title}
            </h3>

            <div className="w-full h-48 rounded-xl overflow-hidden mb-5 bg-slate-900">
              <img
                src={activeStory.image}
                alt={activeStory.title}
                className="w-full h-full object-cover"
              />
            </div>

            <p className="text-sm text-slate-700 italic border-l-4 border-[#0F162A] pl-4 py-1 mb-6 bg-slate-50 rounded-r-lg font-poppins">
              "{activeStory.highlightStory}"
            </p>

            <div className="grid grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl text-center text-xs mb-6">
              <div>
                <span className="text-slate-400 block">Duration</span>
                <span className="font-bold text-[#0F162A]">{activeStory.duration}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Explorers</span>
                <span className="font-bold text-[#0F162A]">{activeStory.explorersCount}</span>
              </div>
              <div>
                <span className="text-slate-400 block">Rating</span>
                <span className="font-bold text-amber-600">★ {activeStory.rating} / 5.0</span>
              </div>
            </div>

            <button
              onClick={() => setActiveStory(null)}
              className="w-full bg-[#0F162A] hover:bg-[#1E293B] text-white py-3 rounded-xl font-medium text-sm transition-colors"
            >
              Close Expedition Report
            </button>
          </div>
        </div>
      )}
    </section>
  );
};
