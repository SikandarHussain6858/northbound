import React, { useState } from 'react';

export const BookingSteps: React.FC = () => {
  const [isLiked, setIsLiked] = useState(false);

  const steps = [
    {
      id: 1,
      title: 'Choose Northern Valley',
      description: 'Select your route across Hunza, Skardu, Fairy Meadows, or Swat customized by native mountain guides.',
      bgColor: 'bg-[#0F162A]',
      icon: '/assets/e96a4.svg',
    },
    {
      id: 2,
      title: 'Secure Your Seat',
      description: 'Instant confirmation with transparent PKR pricing, verified hotels, and flexible rescheduling policies.',
      bgColor: 'bg-[#1E293B]',
      icon: '/assets/90283.svg',
    },
    {
      id: 3,
      title: 'Depart from Islamabad / Lahore',
      description: 'Meet our executive coasters & 4x4 Prados with high-altitude leads for an unforgettable Karakoram journey.',
      bgColor: 'bg-[#334155]',
      icon: '/assets/c46a6.svg',
    },
  ];

  return (
    <section id="booking-steps" className="relative w-full max-w-[1240px] mx-auto py-16 lg:py-24 px-6 sm:px-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 lg:gap-8 items-center">
        {/* Left Column: 3 Steps */}
        <div className="lg:col-span-6">
          <p className="text-[#475569] font-semibold text-base sm:text-[18px] uppercase tracking-wider mb-2">
            Seamless Expedition Planning
          </p>
          <h2 className="font-volkhov font-bold text-3xl sm:text-4xl md:text-[50px] leading-tight text-[#0F162A] capitalize mb-8">
            Book your Northern expedition in 3 easy steps
          </h2>

          <div className="space-y-8 max-w-[480px]">
            {steps.map((step) => (
              <div key={step.id} className="flex items-start space-x-5 group">
                <div
                  className={`w-[48px] h-[48px] rounded-[13px] ${step.bgColor} flex-shrink-0 flex items-center justify-center shadow-md transition-transform group-hover:scale-110`}
                >
                  <img
                    src={step.icon}
                    alt={step.title}
                    className="w-5 h-5 object-contain filter brightness-200 invert"
                  />
                </div>
                <div>
                  <h3 className="font-poppins font-bold text-[16px] text-[#0F162A] mb-1">
                    {step.title}
                  </h3>
                  <p className="font-poppins text-[16px] text-[#475569] leading-[22px]">
                    {step.description}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Interactive Trip Cards */}
        <div className="lg:col-span-6 relative flex justify-center lg:justify-end">
          {/* Ambient Glow Background */}
          <div className="absolute -top-16 -right-16 w-[420px] h-[420px] pointer-events-none select-none -z-10 opacity-30 filter grayscale">
            <img
              src="/assets/d7076.svg"
              alt=""
              className="w-full h-full object-contain"
            />
          </div>

          <div className="relative w-full max-w-[400px]">
            {/* Main Trip Card: Hunza */}
            <div className="bg-white rounded-[26px] p-6 shadow-[0px_100px_80px_0px_rgba(15,22,42,0.03),0px_64.815px_46.852px_0px_rgba(15,22,42,0.03),0px_38.519px_25.481px_0px_rgba(15,22,42,0.02),0px_20px_13px_0px_rgba(15,22,42,0.02),0px_8.148px_6.519px_0px_rgba(15,22,42,0.01),0px_1.852px_3.148px_0px_rgba(15,22,42,0)] border border-slate-100 transition-all hover:shadow-xl">
              {/* Trip Image */}
              <div className="w-full h-[161px] rounded-[24px] overflow-hidden mb-6 bg-slate-900">
                <img
                  src="https://images.unsplash.com/photo-1588668214407-6ea9a6d8c272?auto=format&fit=crop&w=800&q=80"
                  alt="Expedition To Hunza"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/assets/9b93e.png';
                  }}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Title & Dates */}
              <h3 className="font-poppins font-medium text-[18px] text-[#0F162A] tracking-[0.27px] mb-2">
                Expedition To Hunza & Passu
              </h3>
              <div className="flex items-center text-[#475569] font-poppins font-medium text-[16px] tracking-[-0.08px] mb-5">
                <span>18-25 October</span>
                <span className="mx-2 text-slate-300">|</span>
                <span>by Northbound Lead</span>
              </div>

              {/* Action Icons: Leaf, Map, Send */}
              <div className="flex items-center space-x-4 mb-6">
                <button
                  className="w-9 h-9 rounded-full bg-[#F1F5F9] hover:bg-[#0F162A] hover:text-white flex items-center justify-center transition-colors group"
                  title="Eco-Certified Mountain Travel"
                >
                  <img src="/assets/f6f6d.svg" alt="Leaf" className="w-4 h-4 object-contain" />
                </button>
                <button
                  className="w-9 h-9 rounded-full bg-[#F1F5F9] hover:bg-[#0F162A] hover:text-white flex items-center justify-center transition-colors group"
                  title="Karakoram Highway Route"
                >
                  <img src="/assets/18203.svg" alt="Map" className="w-4 h-4 object-contain" />
                </button>
                <button
                  className="w-9 h-9 rounded-full bg-[#F1F5F9] hover:bg-[#0F162A] hover:text-white flex items-center justify-center transition-colors group"
                  title="Share Expedition"
                >
                  <img src="/assets/df798.svg" alt="Send" className="w-4 h-4 object-contain" />
                </button>
              </div>

              {/* People going + Heart Icon */}
              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center space-x-3 text-[#475569] font-poppins font-medium text-[16px] tracking-[-0.32px]">
                  <img
                    src="/assets/af1e1.svg"
                    alt="Building"
                    className="w-4 h-4 object-contain"
                  />
                  <span>18 explorers booked</span>
                </div>

                <button
                  onClick={() => setIsLiked(!isLiked)}
                  className="p-1 transition-transform active:scale-125 focus:outline-none"
                  title="Like"
                >
                  <img
                    src="/assets/0a141.svg"
                    alt="Heart"
                    className={`w-5 h-5 object-contain transition-all ${
                      isLiked ? 'filter drop-shadow-[0_0_8px_rgba(15,22,42,0.6)] brightness-75' : 'opacity-70 hover:opacity-100'
                    }`}
                  />
                </button>
              </div>
            </div>

            {/* Floating Ongoing Trip Card */}
            <div className="absolute -bottom-8 -right-4 sm:-right-8 bg-white rounded-[18px] p-4 shadow-[0px_100px_80px_0px_rgba(15,22,42,0.04),0px_64.815px_46.852px_0px_rgba(15,22,42,0.03),0px_38.519px_25.481px_0px_rgba(15,22,42,0.02),0px_20px_13px_0px_rgba(15,22,42,0.02),0px_8.148px_6.519px_0px_rgba(15,22,42,0.01),0px_1.852px_3.148px_0px_rgba(15,22,42,0)] border border-slate-100 w-[240px] sm:w-[263px] flex items-start space-x-3.5 animate-fadeIn">
              {/* Skardu Thumbnail with Progress Halo */}
              <div className="relative w-[50px] h-[50px] rounded-full flex-shrink-0 flex items-center justify-center overflow-hidden border border-slate-100 bg-slate-900">
                <img
                  src="https://images.unsplash.com/photo-1627894483216-2138af692e32?auto=format&fit=crop&w=200&q=80"
                  alt="Skardu Safari"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = '/assets/8bbef.png';
                  }}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Ongoing Details */}
              <div className="flex-1">
                <p className="font-poppins font-medium text-[14px] text-[#475569] tracking-[-0.49px]">
                  Ongoing Expedition
                </p>
                <h4 className="font-poppins font-medium text-[17px] text-[#0F162A] tracking-[-0.27px] mb-2">
                  Skardu & Deosai Safari
                </h4>

                {/* Progress */}
                <div className="mb-2">
                  <span className="font-poppins font-bold text-[14px] text-[#0F162A]">65%</span>
                  <span className="font-poppins font-medium text-[14px] text-[#475569]"> completed</span>
                </div>

                {/* Progress Bar */}
                <div className="w-full h-[5px] bg-[#F1F5F9] rounded-[30px] overflow-hidden">
                  <div className="w-[65%] h-full bg-[#0F162A] rounded-[30px]" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
