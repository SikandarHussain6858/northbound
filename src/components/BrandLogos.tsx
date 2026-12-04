import React from 'react';

export const BrandLogos: React.FC = () => {
  const logos = [
    { name: 'Axon', src: '/assets/3dfcc.png', width: 'w-[130px]' },
    { name: 'Jetstar', src: '/assets/48bec.png', width: 'w-[172px]' },
    {
      name: 'Expedia',
      src: '/assets/a76bf.png',
      width: 'w-[162px]',
      isElevated: true,
    },
    { name: 'Qantas', src: '/assets/29a34.png', width: 'w-[162px]' },
    { name: 'Alitalia', src: '/assets/27a0e.png', width: 'w-[94px]' },
  ];

  return (
    <section className="relative w-full max-w-[1240px] mx-auto py-12 px-6 sm:px-8">
      <div className="flex flex-wrap items-center justify-center lg:justify-between gap-8 md:gap-12">
        {logos.map((logo) => (
          <div
            key={logo.name}
            className={`flex items-center justify-center p-4 transition-all duration-300 hover:scale-105 ${
              logo.isElevated
                ? 'bg-white rounded-[10px] shadow-[0px_100px_80px_0px_rgba(15,22,42,0.03),0px_64.815px_46.852px_0px_rgba(15,22,42,0.02),0px_38.519px_25.481px_0px_rgba(15,22,42,0.01),0px_20px_13px_0px_rgba(15,22,42,0.01),0px_8.148px_6.519px_0px_rgba(15,22,42,0.01),0px_1.852px_3.148px_0px_rgba(15,22,42,0)] px-6 py-4 border border-slate-100'
                : 'opacity-50 hover:opacity-100'
            }`}
          >
            <img
              src={logo.src}
              alt={logo.name}
              className={`${logo.width} h-auto max-h-[50px] object-contain transition-all filter grayscale contrast-125 hover:grayscale-0`}
            />
          </div>
        ))}
      </div>
    </section>
  );
};
