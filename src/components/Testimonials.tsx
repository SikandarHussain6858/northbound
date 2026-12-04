import React, { useState } from 'react';

export const Testimonials: React.FC = () => {
  const [currentIndex, setCurrentIndex] = useState(0);

  const testimonials = [
    {
      id: 1,
      quote:
        '“Northbound by HBR exceeded every expectation on our Hunza & Passu expedition. From heated luxury glamping facing the Cones to safe, disciplined driving across the Karakoram Highway, their team is unmatched.”',
      name: 'Muhammad Asad Malik',
      role: 'Alpine Photographer & Filmmaker, Lahore',
      avatar: '/assets/8bfd3.png',
    },
    {
      id: 2,
      quote:
        '“Fairy Meadows and the trek to Nanga Parbat basecamp felt intimidating at first, but Northbound’s certified mountain leads, friendly porters, and cozy pine cottages made the entire journey pure bliss.”',
      name: 'Ayesha & Farhan Khan',
      role: 'Adventure Explorers, Karachi',
      avatar: '/assets/8bfd3.png',
    },
    {
      id: 3,
      quote:
        '“Did the 7-day Skardu & Deosai expedition with our family. Camping under millions of stars at Sheosar Lake (4,000m) and enjoying hot Balti trout dinners will remain an unforgettable life memory.”',
      name: 'Dr. Tariq Mansoor',
      role: 'High Altitude Expedition Member, Islamabad',
      avatar: '/assets/8bfd3.png',
    },
  ];

  const handleNext = () => {
    setCurrentIndex((prev) => (prev + 1) % testimonials.length);
  };

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev - 1 + testimonials.length) % testimonials.length);
  };

  const current = testimonials[currentIndex];
  const nextIndex = (currentIndex + 1) % testimonials.length;
  const nextTestimonial = testimonials[nextIndex];

  return (
    <section className="relative w-full max-w-[1240px] mx-auto py-16 lg:py-24 px-6 sm:px-8">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-16 lg:gap-8 items-center">
        {/* Left Column: Heading & Dots */}
        <div className="lg:col-span-5">
          <p className="text-[#475569] font-semibold text-base sm:text-[18px] uppercase tracking-wider mb-2">
            Testimonials
          </p>
          <h2 className="font-volkhov font-bold text-3xl sm:text-4xl md:text-[50px] leading-tight text-[#0F162A] capitalize mb-10">
            What explorers say <br className="hidden sm:inline" />
            about Northbound.
          </h2>

          {/* Interactive Navigation Dots */}
          <div className="flex items-center space-x-4">
            {testimonials.map((_, idx) => (
              <button
                key={idx}
                onClick={() => setCurrentIndex(idx)}
                className={`h-3 rounded-full transition-all duration-300 ${
                  currentIndex === idx
                    ? 'w-7 bg-[#0F162A]'
                    : 'w-3 bg-[#E2E8F0] hover:bg-slate-400'
                }`}
                aria-label={`Go to slide ${idx + 1}`}
              />
            ))}
          </div>
        </div>

        {/* Right Column: Stacked Cards & Up/Down Arrows */}
        <div className="lg:col-span-7 relative flex items-center justify-center lg:justify-end">
          <div className="relative w-full max-w-[540px] pr-8 sm:pr-12">
            {/* Background Shadow Card (Behind) */}
            <div className="absolute top-16 left-8 sm:left-12 right-0 bg-transparent border-2 border-slate-100 rounded-[10px] p-7 sm:p-9 shadow-[0px_100px_40px_rgba(15,22,42,0.02),0px_64.815px_23.426px_rgba(15,22,42,0.02),0px_38.519px_12.741px_rgba(15,22,42,0.01)] -z-10 transition-all duration-500">
              <p className="text-[#475569] font-poppins text-sm sm:text-base leading-[28px] sm:leading-[32px] mb-6 opacity-60">
                {nextTestimonial.quote}
              </p>
              <div>
                <h4 className="font-poppins font-semibold text-base sm:text-[18px] text-[#0F162A] opacity-60">
                  {nextTestimonial.name}
                </h4>
                <p className="font-poppins font-medium text-xs sm:text-[14px] text-[#475569] opacity-60">
                  {nextTestimonial.role}
                </p>
              </div>
            </div>

            {/* Foreground Main Active Card */}
            <div className="relative bg-white rounded-[10px] p-7 sm:p-9 shadow-[0px_100px_80px_0px_rgba(15,22,42,0.03),0px_64.815px_46.852px_0px_rgba(15,22,42,0.03),0px_38.519px_25.481px_0px_rgba(15,22,42,0.02),0px_20px_13px_0px_rgba(15,22,42,0.02),0px_8.148px_6.519px_0px_rgba(15,22,42,0.01),0px_1.852px_3.148px_0px_rgba(15,22,42,0)] z-10 transition-all duration-500 border border-slate-100">
              {/* Avatar on Top Left */}
              <div className="absolute -top-7 -left-7 w-[68px] h-[68px] rounded-full overflow-hidden border-2 border-white shadow-md bg-slate-100">
                <img
                  src={current.avatar}
                  alt={current.name}
                  className="w-full h-full object-cover"
                />
              </div>

              {/* Quote */}
              <p className="text-[#334155] font-poppins font-medium text-sm sm:text-base leading-[28px] sm:leading-[32px] mb-8">
                {current.quote}
              </p>

              {/* Author & Location */}
              <div>
                <h4 className="font-poppins font-semibold text-base sm:text-[18px] text-[#0F162A]">
                  {current.name}
                </h4>
                <p className="font-poppins font-medium text-xs sm:text-[14px] text-[#475569]">
                  {current.role}
                </p>
              </div>
            </div>
          </div>

          {/* Up & Down Arrows */}
          <div className="flex flex-col space-y-8 pl-4 sm:pl-6 select-none">
            <button
              onClick={handlePrev}
              className="p-2 text-slate-400 hover:text-[#0F162A] transition-colors focus:outline-none"
              aria-label="Previous testimonial"
            >
              <svg className="w-5 h-5 rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            <button
              onClick={handleNext}
              className="p-2 text-slate-400 hover:text-[#0F162A] transition-colors focus:outline-none"
              aria-label="Next testimonial"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
