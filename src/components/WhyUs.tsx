import React from 'react';
import { ShieldCheck, Banknote, Users, Headphones, Check } from 'lucide-react';

export const WhyUs: React.FC = () => {
  const pillars = [
    {
      icon: <ShieldCheck className="w-6 h-6 text-emerald-700" />,
      iconBg: 'bg-emerald-50 border-emerald-200',
      title: 'Physical 40-Point Audit',
      description:
        'We walk each property in person: verifying biometric turnstiles, testing 4th-floor water geysers in winter, and checking fire safety exits before listing.',
      bullets: ['Biometric gate & CCTV verified', 'Working hot water geysers', 'Female resident safety audits'],
    },
    {
      icon: <Banknote className="w-6 h-6 text-slate-800" />,
      iconBg: 'bg-slate-100 border-slate-200',
      title: 'Zero Broker Commission',
      description:
        'Direct property rates with no middleman broker fee (saving ₹8,000–₹15,000). Electricity sub-meter rates and deposit refund timelines clearly defined.',
      bullets: ['Direct landlord & warden tariffs', 'Official college student discounts', 'Strict deposit refund timeline'],
    },
    {
      icon: <Users className="w-6 h-6 text-blue-700" />,
      iconBg: 'bg-blue-50 border-blue-200',
      title: 'Authentic Mess Menus',
      description:
        'Weekly meal rotations published upfront: breakfast, packed lunch for campus, and freshly cooked dinner. Clear veg and non-veg Sunday schedules.',
      bullets: ['Sample weekly menu viewable', 'RO drinking water on all floors', 'Self-cooking kitchen access'],
    },
    {
      icon: <Headphones className="w-6 h-6 text-indigo-700" />,
      iconBg: 'bg-indigo-50 border-indigo-200',
      title: 'Study & Sleep Alignment',
      description:
        'Match with batchmates preparing for similar academic milestones (NEET, JEE, UPSC, GATE, placements) so your sleep schedules actually align.',
      bullets: ['Late-night quiet hours (11 PM - 7 AM)', 'Dedicated silent study rooms', 'Direct resident warden hotlink'],
    },
  ];

  return (
    <section id="why-us" className="py-12 sm:py-16 bg-white border-y border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading */}
        <div className="text-center max-w-3xl mx-auto mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-100 text-slate-800 text-xs font-semibold uppercase tracking-wider mb-3">
            <span>The Ground Truth Standard</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight mb-3">
            Built for what students and travelers actually need
          </h2>
          <p className="text-base font-normal text-slate-600 leading-relaxed">
            Finding a hostel shouldn't feel like a gamble with unverified brokers or deceptive photo angles.
          </p>
        </div>

        {/* 4 Pillars Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {pillars.map((pillar) => (
            <div
              key={pillar.title}
              className="bg-surface-bg rounded-2xl p-6 border border-slate-200 hover:border-slate-300 hover:shadow-xs transition-all flex flex-col justify-between"
            >
              <div>
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center border mb-5 ${pillar.iconBg}`}
                >
                  {pillar.icon}
                </div>
                <h3 className="text-xl font-semibold text-slate-900 mb-2">
                  {pillar.title}
                </h3>
                <p className="text-sm font-normal text-slate-600 leading-relaxed mb-6">
                  {pillar.description}
                </p>
              </div>

              <ul className="space-y-2 pt-4 border-t border-slate-200">
                {pillar.bullets.map((b) => (
                  <li key={b} className="flex items-center gap-2 text-xs font-semibold text-slate-700">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 stroke-[2.5]" />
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
