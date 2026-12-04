import React, { useState } from 'react';

interface Peak {
  name: string;
  altitude: string;
  range: string;
  image: string;
  description: string;
}

const PEAKS: Peak[] = [
  {
    name: 'K2 (Godwin-Austen)',
    altitude: '8,611m',
    range: 'Karakoram Range',
    image: 'https://images.unsplash.com/photo-1588661751307-e0708577ebbe?auto=format&fit=crop&w=800&q=80',
    description: 'The King of Mountains, second highest peak on Earth and the crown of Gilgit-Baltistan.'
  },
  {
    name: 'Nanga Parbat',
    altitude: '8,126m',
    range: 'Western Himalayas',
    image: 'https://images.unsplash.com/photo-1544735716-392fe2489ffa?auto=format&fit=crop&w=800&q=80',
    description: 'The majestic Killer Mountain, rising straight from the lush Fairy Meadows alpine plains.'
  },
  {
    name: 'Passu Sar & Cathedral',
    altitude: '7,478m',
    range: 'Batura Muztagh',
    image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=800&q=80',
    description: 'Iconic serrated needle cones of the Upper Hunza valley alongside the Passu glacier.'
  }
];

export const Karakoram3DViewer: React.FC = () => {
  const [activePeak, setActivePeak] = useState(0);
  const [rotateX, setRotateX] = useState(0);
  const [rotateY, setRotateY] = useState(0);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    setRotateY((x / rect.width) * 15);
    setRotateX((-y / rect.height) * 15);
  };

  const handleMouseLeave = () => {
    setRotateX(0);
    setRotateY(0);
  };

  const peak = PEAKS[activePeak];

  return (
    <div className="w-full bg-[#0F162A] text-white py-16 px-6 sm:px-10 rounded-3xl my-12 relative overflow-hidden shadow-2xl border border-white/10">
      <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-5 space-y-4">
          <span className="text-xs font-bold uppercase tracking-widest text-emerald-400 bg-emerald-950/60 px-3 py-1 rounded-full border border-emerald-500/30">
            Interactive 3D Peak View
          </span>
          <h3 className="text-3xl sm:text-4xl font-volkhov font-bold text-white">
            {peak.name}
          </h3>
          <div className="flex items-center space-x-4 text-sm text-slate-300">
            <span className="bg-white/10 px-3 py-1 rounded-lg">Alt: {peak.altitude}</span>
            <span className="bg-white/10 px-3 py-1 rounded-lg">{peak.range}</span>
          </div>
          <p className="text-slate-300 text-sm leading-relaxed">
            {peak.description}
          </p>

          <div className="pt-2 flex flex-wrap gap-2">
            {PEAKS.map((p, idx) => (
              <button
                key={p.name}
                onClick={() => setActivePeak(idx)}
                className={`text-xs px-3 py-1.5 rounded-lg transition-all ${
                  idx === activePeak
                    ? 'bg-white text-[#0F162A] font-bold shadow'
                    : 'bg-white/10 text-slate-300 hover:bg-white/20'
                }`}
              >
                {p.name.split(' ')[0]}
              </button>
            ))}
          </div>
        </div>

        <div className="lg:col-span-7 flex justify-center perspective-[1000px]">
          <div
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            style={{
              transform: `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg)`,
              transition: 'transform 0.15s ease-out'
            }}
            className="relative w-full max-w-md aspect-video sm:aspect-[4/3] rounded-2xl overflow-hidden shadow-[0_25px_50px_rgba(0,0,0,0.5)] border-2 border-white/20 cursor-grab active:cursor-grabbing group"
          >
            <img
              src={peak.image}
              alt={peak.name}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent flex flex-col justify-end p-6">
              <span className="text-xs uppercase tracking-wider text-slate-400">Interactive Tilt</span>
              <p className="text-lg font-bold text-white">{peak.name}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Karakoram3DViewer;
