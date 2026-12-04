import React from 'react';

/**
 * Illustrated, layered Karakoram backdrop that morphs between four real peaks
 * and four times of day. Pure SVG + CSS so it never depends on remote images.
 */

const W = 1440;
const H = 420;

interface Peak {
  x: number;
  h: number;
  w: number;
  sharp?: number;
}

export interface MountainSceneData {
  key: string;
  name: string;
  altitude: string;
  region: string;
  time: string;
  sky: [string, string, string];
  glow: string;
  sun: { x: number; y: number; size: number; color: string; moon?: boolean };
  far: string;
  mid: string;
  near: string;
  farPeaks: Peak[];
  seed: number;
  stars?: boolean;
}

// Deterministic PRNG so ridgelines stay identical between renders
function rng(seed: number) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function ridgePath(seed: number, base: number, rough: number, peaks: Peak[]) {
  const r = rng(seed);
  const p0 = r() * 6.28;
  const p1 = r() * 6.28;
  const p2 = r() * 6.28;
  const pts: string[] = [];
  for (let x = -20; x <= W + 20; x += 10) {
    let y = base;
    y -= Math.sin(x / 180 + p0) * rough * 0.5;
    y -= Math.sin(x / 67 + p1) * rough * 0.3;
    y -= Math.sin(x / 23 + p2) * rough * 0.12;
    y -= (r() - 0.5) * rough * 0.18;
    for (const p of peaks) {
      const d = Math.abs(x - p.x) / p.w;
      if (d < 1) y -= p.h * Math.pow(1 - d, p.sharp ?? 1.3);
    }
    pts.push(`${x},${y.toFixed(1)}`);
  }
  return `M-20,${H} L${pts.join(' L')} L${W + 20},${H} Z`;
}

const passuCones: Peak[] = Array.from({ length: 8 }, (_, i) => ({
  x: 760 + i * 46,
  h: 105 + ((i * 37) % 45),
  w: 40,
  sharp: 0.85,
}));

export const MOUNTAIN_SCENES: MountainSceneData[] = [
  {
    key: 'rakaposhi',
    name: 'Rakaposhi',
    altitude: '7,788 m',
    region: 'Nagar Valley, Hunza',
    time: 'Dawn',
    sky: ['#1f2a55', '#8a6a9a', '#f2b48e'],
    glow: '#ffd7a8',
    sun: { x: 70, y: 52, size: 96, color: '#ffe2b8' },
    far: '#9a8cb4',
    mid: '#5a5480',
    near: '#2c2a4c',
    farPeaks: [
      { x: 900, h: 150, w: 280 },
      { x: 1090, h: 90, w: 170 },
    ],
    seed: 11,
  },
  {
    key: 'k2',
    name: 'K2',
    altitude: '8,611 m',
    region: 'Baltoro Glacier, Skardu',
    time: 'Midday',
    sky: ['#0f3f86', '#3f86c8', '#bfe0f4'],
    glow: '#ffffff',
    sun: { x: 18, y: 16, size: 72, color: '#fffbe6' },
    far: '#a9c2d8',
    mid: '#56789a',
    near: '#203a55',
    farPeaks: [
      { x: 760, h: 205, w: 220, sharp: 1.15 },
      { x: 1010, h: 80, w: 150 },
    ],
    seed: 23,
  },
  {
    key: 'nanga',
    name: 'Nanga Parbat',
    altitude: '8,126 m',
    region: 'Fairy Meadows, Diamer',
    time: 'Dusk',
    sky: ['#2a1640', '#b4523f', '#f4a95a'],
    glow: '#ffb877',
    sun: { x: 28, y: 62, size: 130, color: '#ffcf8a' },
    far: '#9b5866',
    mid: '#58304a',
    near: '#26152c',
    farPeaks: [
      { x: 640, h: 165, w: 360, sharp: 1.0 },
      { x: 840, h: 125, w: 210 },
    ],
    seed: 37,
  },
  {
    key: 'passu',
    name: 'Passu Cones',
    altitude: '6,106 m',
    region: 'Gojal, Upper Hunza',
    time: 'Night',
    sky: ['#030817', '#0f1c42', '#2a3d72'],
    glow: '#9fb4ff',
    sun: { x: 78, y: 18, size: 58, color: '#eef2ff', moon: true },
    far: '#45588a',
    mid: '#1f2d52',
    near: '#0c1431',
    farPeaks: passuCones,
    seed: 53,
    stars: true,
  },
];

// Pre-compute all geometry once at module load
const GEOMETRY = MOUNTAIN_SCENES.map((s) => {
  const maxH = Math.max(...s.farPeaks.map((p) => p.h));
  return {
    far: ridgePath(s.seed, 250, 60, s.farPeaks),
    farTop: 250 - maxH - 30,
    mid: ridgePath(s.seed + 1, 300, 50, [
      { x: 260 + ((s.seed * 37) % 420), h: 70, w: 230 },
      { x: 1180 - ((s.seed * 13) % 300), h: 55, w: 190 },
    ]),
    near: ridgePath(s.seed + 2, 352, 30, [{ x: (s.seed * 53) % 1440, h: 42, w: 320 }]),
  };
});

const FOREGROUND = ridgePath(7, 404, 12, []);

const STARS = (() => {
  const r = rng(99);
  return Array.from({ length: 110 }, () => ({
    x: r() * 100,
    y: r() * 55,
    s: r() * 1.6 + 0.4,
    d: r() * 4,
  }));
})();

const SNOW = (() => {
  const r = rng(321);
  return Array.from({ length: 42 }, () => ({
    left: r() * 100,
    size: r() * 3 + 1.5,
    dur: r() * 10 + 9,
    delay: -r() * 18,
    op: r() * 0.5 + 0.35,
  }));
})();

const layerStyle = (mx: number, sy: number): React.CSSProperties => ({
  transform: `translate3d(calc(var(--mx, 0) * ${mx}px), calc(var(--sy, 0) * ${sy}px), 0)`,
});

interface MountainSceneProps {
  active: number;
}

export const MountainScene: React.FC<MountainSceneProps> = ({ active }) => {
  const renderRidge = (layer: 'far' | 'mid' | 'near') =>
    MOUNTAIN_SCENES.map((s, i) => {
      const g = GEOMETRY[i];
      const isActive = i === active;
      return (
        <svg
          key={s.key}
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="xMidYMax slice"
          className="absolute inset-0 w-full h-full transition-[opacity,transform] duration-[1800ms] ease-out"
          style={{
            opacity: isActive ? 1 : 0,
            transform: isActive ? 'translateY(0)' : `translateY(${layer === 'far' ? 36 : 20}px)`,
          }}
          aria-hidden="true"
        >
          {layer === 'far' && (
            <defs>
              <linearGradient
                id={`snow-${s.key}`}
                gradientUnits="userSpaceOnUse"
                x1="0"
                x2="0"
                y1={g.farTop}
                y2={g.farTop + 170}
              >
                <stop offset="0" stopColor="#ffffff" stopOpacity={s.stars ? 0.75 : 0.97} />
                <stop offset="0.32" stopColor={s.far} stopOpacity="1" />
                <stop offset="1" stopColor={s.far} />
              </linearGradient>
            </defs>
          )}
          <path
            d={g[layer]}
            fill={layer === 'far' ? `url(#snow-${s.key})` : s[layer]}
          />
        </svg>
      );
    });

  return (
    <div className="absolute inset-0 overflow-hidden" aria-hidden="true">
      {/* Sky gradients */}
      {MOUNTAIN_SCENES.map((s, i) => (
        <div
          key={s.key}
          className="absolute inset-0 transition-opacity duration-[2200ms] ease-in-out"
          style={{
            opacity: i === active ? 1 : 0,
            background: `linear-gradient(180deg, ${s.sky[0]} 0%, ${s.sky[1]} 52%, ${s.sky[2]} 100%)`,
          }}
        />
      ))}

      {/* Stars (night scenes) */}
      <svg
        className="absolute inset-0 w-full h-full transition-opacity duration-[2200ms]"
        style={{ opacity: MOUNTAIN_SCENES[active].stars ? 1 : 0 }}
      >
        {STARS.map((st, i) => (
          <circle
            key={i}
            cx={`${st.x}%`}
            cy={`${st.y}%`}
            r={st.s}
            fill="#ffffff"
            className="twinkle"
            style={{ animationDelay: `${st.d}s` }}
          />
        ))}
      </svg>

      {/* Sun / moon */}
      <div className="absolute inset-0" style={layerStyle(-6, 0.45)}>
        {MOUNTAIN_SCENES.map((s, i) => {
          const isActive = i === active;
          return (
            <div
              key={s.key}
              className="absolute rounded-full transition-[opacity,transform] duration-[2400ms] ease-out"
              style={{
                left: `${s.sun.x}%`,
                top: `${s.sun.y}%`,
                width: s.sun.size,
                height: s.sun.size,
                opacity: isActive ? 1 : 0,
                transform: `translate(-50%, -50%) translateY(${isActive ? 0 : 60}px)`,
                background: s.sun.moon
                  ? s.sun.color
                  : `radial-gradient(circle, ${s.sun.color} 0%, ${s.sun.color} 45%, ${s.glow}00 72%)`,
                boxShadow: s.sun.moon
                  ? `inset -${s.sun.size * 0.28}px ${s.sun.size * 0.1}px 0 0 ${s.sky[0]}, 0 0 60px 8px ${s.glow}55`
                  : `0 0 160px 60px ${s.glow}55`,
              }}
            />
          );
        })}
      </div>

      {/* Drifting clouds */}
      <div className="absolute inset-0 pointer-events-none" style={layerStyle(-10, 0.3)}>
        <div className="cloud absolute top-[16%] h-24 w-[38rem] rounded-full bg-white/20 blur-3xl" style={{ animationDuration: '80s', animationDelay: '-20s' }} />
        <div className="cloud absolute top-[30%] h-16 w-[28rem] rounded-full bg-white/25 blur-2xl" style={{ animationDuration: '110s', animationDelay: '-70s' }} />
        <div className="cloud absolute top-[42%] h-20 w-[44rem] rounded-full bg-white/15 blur-3xl" style={{ animationDuration: '140s', animationDelay: '-40s' }} />
      </div>

      {/* Readability vignette behind headline */}
      <div
        className="absolute inset-0"
        style={{ background: 'linear-gradient(100deg, rgba(5,10,30,0.5) 0%, rgba(5,10,30,0.18) 45%, rgba(5,10,30,0) 70%)' }}
      />

      {/* Ridgelines, back to front, each with its own parallax depth */}
      <div className="absolute -inset-x-[4%] bottom-0 h-[64%]" style={layerStyle(-14, 0.32)}>
        {renderRidge('far')}
      </div>
      <div className="absolute -inset-x-[4%] bottom-0 h-[64%]" style={layerStyle(-26, 0.18)}>
        {renderRidge('mid')}
      </div>
      <div className="absolute -inset-x-[4%] bottom-0 h-[64%]" style={layerStyle(-40, 0.08)}>
        {renderRidge('near')}
      </div>

      {/* Snowfall */}
      <div className="absolute inset-0 pointer-events-none">
        {SNOW.map((f, i) => (
          <span
            key={i}
            className="snowflake"
            style={{
              left: `${f.left}%`,
              width: f.size,
              height: f.size,
              opacity: f.op,
              animationDuration: `${f.dur}s`,
              animationDelay: `${f.delay}s`,
            }}
          />
        ))}
      </div>

      {/* Constant white foreground hill that melts into the page */}
      <div className="absolute -inset-x-[4%] bottom-0 h-[64%]">
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" className="absolute inset-0 w-full h-full">
          <path d={FOREGROUND} fill="#ffffff" />
        </svg>
      </div>
    </div>
  );
};

export default MountainScene;
