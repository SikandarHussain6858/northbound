import React from 'react';

interface DestinationProps {
  onSelectDestination?: (name: string, price: string) => void;
}

export const Destinations: React.FC<DestinationProps> = ({ onSelectDestination }) => {
  const destinations = [
    {
      id: 'hunza',
      name: 'Hunza Valley & Passu',
      province: 'Gilgit-Baltistan',
      price: 'PKR 85,000',
      duration: '7 Days / 6 Nights',
      image: 'https://images.unsplash.com/photo-1588668214407-6ea9a6d8c272?auto=format&fit=crop&w=800&q=80',
      fallbackImage: '/assets/9b93e.png',
      tag: 'Attabad & Passu Cones',
    },
    {
      id: 'skardu',
      name: 'Skardu & Deosai Plains',
      province: 'Gilgit-Baltistan',
      price: 'PKR 115,000',
      duration: '8 Days / 7 Nights',
      image: 'https://images.unsplash.com/photo-1627894483216-2138af692e32?auto=format&fit=crop&w=800&q=80',
      fallbackImage: '/assets/f23d0.png',
      tag: 'Shangrila & Cold Desert',
    },
    {
      id: 'fairy-meadows',
      name: 'Fairy Meadows & Nanga Parbat',
      province: 'Diamer · Gilgit',
      price: 'PKR 95,000',
      duration: '6 Days / 5 Nights',
      image: 'https://images.unsplash.com/photo-1596701062351-8c2c14d1fdd0?auto=format&fit=crop&w=800&q=80',
      fallbackImage: '/assets/6194b.png',
      tag: 'Basecamp & Reflection Lake',
    },
  ];

  return (
    <section id="destinations" className="relative w-full max-w-[1240px] mx-auto py-16 px-6 sm:px-8">
      {/* Header */}
      <div className="text-center mb-16">
        <p className="text-[#475569] font-semibold text-base sm:text-[18px] uppercase tracking-wider mb-2">
          Top Rated Northern Valleys
        </p>
        <h2 className="font-volkhov font-bold text-3xl sm:text-4xl md:text-[50px] leading-tight text-[#0F162A] capitalize">
          Pakistan's Crown Jewels
        </h2>
      </div>

      {/* Cards Container with Right Decorative Swirl */}
      <div className="relative">
        {/* Decorative Swirl on right behind Fairy Meadows card */}
        <div className="absolute -bottom-8 -right-8 pointer-events-none select-none hidden lg:block z-0">
          <img
            src="/assets/34078.svg"
            alt=""
            className="w-24 h-auto opacity-40 filter grayscale"
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 lg:gap-10 relative z-10">
          {destinations.map((dest) => (
            <div
              key={dest.id}
              onClick={() => onSelectDestination?.(dest.name, dest.price)}
              className="group bg-white rounded-[24px] overflow-hidden shadow-[0px_100px_80px_0px_rgba(15,22,42,0.02),0px_64.815px_46.852px_0px_rgba(15,22,42,0.02),0px_38.519px_25.481px_0px_rgba(15,22,42,0.01),0px_20px_13px_0px_rgba(15,22,42,0.01),0px_8.148px_6.519px_0px_rgba(15,22,42,0.01),0px_1.852px_3.148px_0px_rgba(15,22,42,0)] hover:shadow-2xl transition-all duration-300 transform hover:-translate-y-2 cursor-pointer flex flex-col border border-slate-100"
            >
              {/* Image Container */}
              <div className="relative w-full h-[320px] sm:h-[350px] overflow-hidden bg-slate-900">
                <img
                  src={dest.image}
                  alt={dest.name}
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = dest.fallbackImage;
                  }}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 opacity-95"
                />
                <div className="absolute top-4 left-4 bg-[#0F162A]/80 backdrop-blur-md text-white text-xs font-semibold px-3 py-1.5 rounded-full border border-white/20">
                  {dest.tag}
                </div>
              </div>

              {/* Card Bottom Details */}
              <div className="p-6 bg-white rounded-b-[24px] flex flex-col justify-between flex-1">
                <div className="flex items-center justify-between text-[#0F162A] font-semibold text-[18px] mb-1">
                  <span className="font-poppins">{dest.name}</span>
                  <span className="font-poppins font-bold text-[#0F162A]">{dest.price}</span>
                </div>
                <p className="text-xs text-slate-400 font-medium mb-4">{dest.province}</p>

                <div className="flex items-center space-x-3 text-[#475569] font-medium text-[16px] pt-3 border-t border-slate-100">
                  <img
                    src="/assets/2b4eb.svg"
                    alt="navigation"
                    className="w-5 h-5 object-contain"
                  />
                  <span>{dest.duration}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
