import React from 'react';
import { ShieldCheck, Banknote, Users, Headphones, Check } from 'lucide-react';

export const WhyUs: React.FC = () => {
  const pillars = [
    {
      icon: <ShieldCheck className="w-7 h-7 text-emerald-600" />,
      iconBg: 'bg-emerald-50 text-emerald-600 border-emerald-100',
      title: '100% Verified Stays',
      description:
        'Every hostel undergoes a strict 40-point physical inspection covering CCTV security, hygiene, warden presence, and fire safety.',
      bullets: ['Biometric entry checks', 'Fire safety & CCTV verified', 'Female safety audits'],
    },
    {
      icon: <Banknote className="w-7 h-7 text-accent-coral" />,
      iconBg: 'bg-orange-50 text-accent-coral border-orange-100',
      title: 'Zero Hidden Brokerage',
      description:
        'Pay direct property tariffs without middlemen commission, deceptive maintenance fees, or inflated electricity deposits.',
      bullets: ['Flat transparent rates', 'Official student discounts', 'Flexible deposit terms'],
    },
    {
      icon: <Users className="w-7 h-7 text-blue-600" />,
      iconBg: 'bg-blue-50 text-blue-600 border-blue-100',
      title: 'Vibrant Community',
      description:
        'Live alongside verified university peers, exam batchmates, and fellow explorers with dedicated common study zones.',
      bullets: ['Roommate compatibility matching', 'Silent late-night library', 'Weekly community dinners'],
    },
    {
      icon: <Headphones className="w-7 h-7 text-purple-600" />,
      iconBg: 'bg-purple-50 text-purple-600 border-purple-100',
      title: '24/7 Dedicated Support',
      description:
        'From instant room switch assistance to emergency medical and warden escalations, our resident helpline is always awake.',
      bullets: ['Avg response under 4 mins', 'Direct warden hotlink', 'Parent peace-of-mind alerts'],
    },
  ];

  return (
    <section id="why-us" className="py-16 sm:py-24 bg-white border-y border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-bold uppercase tracking-wider mb-3">
            <span>The Hostel Walah Standard</span>
          </div>
          <h2 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight mb-4">
            Why Book With Hostel Walah?
          </h2>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            Built specifically for students, backpackers, and digital nomads seeking safe, verified stays without broker hassles.
          </p>
        </div>

        {/* 4 Pillars Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
          {pillars.map((pillar) => (
            <div
              key={pillar.title}
              className="bg-surface-bg rounded-2xl p-6 sm:p-7 border border-slate-200 hover:border-accent-coral/40 hover:shadow-lg transition-all duration-200 flex flex-col justify-between"
            >
              <div>
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center border mb-6 shadow-sm ${pillar.iconBg}`}
                >
                  {pillar.icon}
                </div>
                <h3 className="text-xl font-bold text-slate-900 mb-2.5">
                  {pillar.title}
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed mb-6">
                  {pillar.description}
                </p>
              </div>

              <ul className="space-y-2 pt-4 border-t border-slate-200/60">
                {pillar.bullets.map((b) => (
                  <li key={b} className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <Check className="w-3.5 h-3.5 text-accent-coral shrink-0 stroke-[3]" />
                    <span>{b}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
