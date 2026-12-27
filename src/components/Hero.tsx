import { ArrowDownRight, MapPin } from 'lucide-react';

export function Hero() {
  return (
    <section className="relative isolate flex min-h-[min(78svh,580px)] items-end overflow-hidden bg-[#0F162A] text-white lg:min-h-[min(78svh,750px)]">
      <img
        src="/photos/hunza-passu.jpg"
        alt="The Passu Cones in the Hunza Valley"
        fetchPriority="high"
        className="absolute inset-0 -z-20 h-full w-full object-cover object-center"
      />
      <div className="absolute inset-0 -z-10 bg-gradient-to-r from-slate-950/75 via-slate-950/35 to-transparent" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-b from-slate-950/60 via-transparent to-slate-950/40" />
      <div className="mx-auto flex w-full max-w-[1240px] flex-wrap items-end justify-between gap-8 px-6 pb-8 pt-28 sm:px-8 lg:pb-14">
        <div>
          <h1 className="font-volkhov font-bold tracking-[-0.055em]">
            <span className="block text-[clamp(4.75rem,9.5vw,9rem)] leading-none">Go north.</span>
            <span className="mt-2 block text-[clamp(1.6rem,3.2vw,3rem)] leading-tight tracking-[-0.035em]">The Karakoram is waiting.</span>
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-white/95">
            Small-group expeditions from Islamabad into the mountains of northern Pakistan, led by local guides.
          </p>
          <a href="#upcoming-trips" className="mt-7 inline-flex items-center gap-4 rounded-full bg-white px-6 py-3.5 text-sm font-semibold text-slate-900 hover:bg-slate-100">
            See upcoming trips <ArrowDownRight size={18} />
          </a>
        </div>
        <p className="flex items-center gap-2 text-sm font-medium"><MapPin size={16} /> Passu Cones, Hunza Valley</p>
      </div>
    </section>
  );
}
