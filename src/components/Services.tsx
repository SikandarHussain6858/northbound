import React, { useState } from 'react';

export const Services: React.FC = () => {
  const [activeCardIndex, setActiveCardIndex] = useState<number>(1); // Card 1 ("Scenic Flights") is active by default in design

  const services = [
    {
      title: 'Mountain Weather Radar',
      description: 'Live meteorological radar across Babusar Pass, Lowari Tunnel & Khunjerab for safe mountain passage.',
      icon: '/assets/aacca.svg',
      iconType: 'svg',
    },
    {
      title: 'Scenic Northern Flights',
      description: 'Guaranteed scenic flight bookings to Gilgit & Skardu with guaranteed luxury 4x4 road backup.',
      icon: '/assets/d4ff6.svg',
      iconType: 'svg',
      isDefaultActive: true,
    },
    {
      title: 'Heritage Fort Stays',
      description: 'Exclusive suites in Serena Shigar Fort, Khaplu Palace, and boutique cottages facing Passu Cones.',
      icon: '/assets/fe8d8.png',
      iconType: 'img',
    },
    {
      title: '4x4 Off-Road Safaris',
      description: 'Fleet of overland Toyota Prados & Land Cruisers piloted by licensed native mountain drivers.',
      icon: '/assets/c0a12.svg',
      iconType: 'svg',
    },
  ];

  return (
    <section id="services" className="relative w-full max-w-[1240px] mx-auto py-16 px-6 sm:px-8">
      {/* Decorative Plus Grid in Top-Right Corner */}
      <div className="absolute top-4 right-6 pointer-events-none select-none opacity-40 sm:opacity-80">
        <div className="grid grid-cols-5 gap-3 sm:gap-4 text-xs sm:text-base font-bold text-[#E2E8F0]">
          {Array.from({ length: 25 }).map((_, idx) => (
            <span
              key={idx}
              className={
                idx === 0
                  ? 'text-[#0F162A]'
                  : idx === 11
                  ? 'text-[#475569]'
                  : 'text-[#E2E8F0]'
              }
            >
              +
            </span>
          ))}
        </div>
      </div>

      {/* Header */}
      <div className="text-center mb-16 sm:mb-20">
        <p className="text-[#475569] font-semibold text-base sm:text-[18px] uppercase tracking-wider mb-2">
          Expedition Services
        </p>
        <h2 className="font-volkhov font-bold text-3xl sm:text-4xl md:text-[50px] leading-tight text-[#0F162A] capitalize">
          We Offer The Best Expedition Experience
        </h2>
      </div>

      {/* 4 Service Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 lg:gap-6 relative">
        {services.map((service, index) => {
          const isActive = activeCardIndex === index;

          return (
            <div
              key={service.title}
              onMouseEnter={() => setActiveCardIndex(index)}
              className="relative group transition-all duration-300"
            >
              {/* Offset Accent Shape for Active Card */}
              {isActive && (
                <div className="absolute -bottom-7 -left-7 w-[95px] h-[95px] bg-[#0F162A] rounded-tl-[30px] rounded-br-[10px] -z-10 transition-all duration-300" />
              )}

              {/* Main Card */}
              <div
                className={`relative z-10 h-full flex flex-col items-center text-center px-6 py-10 rounded-[36px] transition-all duration-300 cursor-pointer ${
                  isActive
                    ? 'bg-white shadow-[0px_100px_80px_0px_rgba(15,22,42,0.03),0px_64.815px_46.852px_0px_rgba(15,22,42,0.03),0px_38.519px_25.481px_0px_rgba(15,22,42,0.02),0px_20px_13px_0px_rgba(15,22,42,0.02),0px_8.148px_6.519px_0px_rgba(15,22,42,0.01),0px_1.852px_3.148px_0px_rgba(15,22,42,0)] -translate-y-2'
                    : 'bg-transparent hover:bg-white hover:shadow-lg'
                }`}
              >
                {/* Icon Container with Warm Badge Background */}
                <div className="relative w-20 h-20 mb-7 flex items-center justify-center">
                  <div className="absolute w-[50px] h-[49px] bg-[#F1F5F9] rounded-tl-[18px] rounded-tr-[5px] rounded-bl-[5px] rounded-br-[10px] -right-1 -bottom-1 -z-0" />
                  <div className="relative z-10 flex items-center justify-center w-full h-full">
                    {service.iconType === 'img' ? (
                      <img
                        src={service.icon}
                        alt={service.title}
                        className="max-h-[68px] w-auto object-contain"
                      />
                    ) : (
                      <img
                        src={service.icon}
                        alt={service.title}
                        className="max-h-[64px] w-auto object-contain"
                      />
                    )}
                  </div>
                </div>

                {/* Content */}
                <h3 className="font-poppins font-semibold text-[20px] text-[#0F162A] mb-3">
                  {service.title}
                </h3>
                <p className="font-poppins text-[15px] sm:text-[16px] text-[#475569] leading-[26px]">
                  {service.description}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
