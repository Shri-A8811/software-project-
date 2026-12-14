import React from 'react';
import { Sprout } from 'lucide-react';
import heroHarvestImg from '../assets/hero-farmers-harvest.jpg';

interface WheatStalkSpec {
  x: number;
  height: number;
  lean: number;
  delay: string;
  dur: string;
  deep?: boolean;
  tone?: string;
}

const FOREGROUND_WHEAT: WheatStalkSpec[] = [
  { x: 24, height: 84, lean: -6, delay: '-0.6s', dur: '5.3s', tone: '#D97706' },
  { x: 48, height: 98, lean: -2, delay: '-2.1s', dur: '6.7s', deep: true, tone: '#EAB308' },
  { x: 76, height: 76, lean: 4, delay: '-1.4s', dur: '4.9s', tone: '#CA8A04' },
  { x: 106, height: 90, lean: -4, delay: '-3.2s', dur: '7.3s', deep: true, tone: '#D97706' },
  { x: 138, height: 68, lean: 5, delay: '-0.9s', dur: '5.9s', tone: '#EAB308' },
  { x: 454, height: 74, lean: -5, delay: '-2.7s', dur: '6.1s', tone: '#EAB308' },
  { x: 484, height: 94, lean: -2, delay: '-1.1s', dur: '7.1s', deep: true, tone: '#D97706' },
  { x: 514, height: 82, lean: 3, delay: '-3.8s', dur: '5.7s', tone: '#CA8A04' },
  { x: 544, height: 102, lean: 5, delay: '-0.4s', dur: '8.1s', deep: true, tone: '#EAB308' },
  { x: 572, height: 78, lean: 7, delay: '-2.3s', dur: '4.7s', tone: '#D97706' },
];

const SUN_MOTES = [
  { left: '16%', top: '24%', size: 6, dur: '7.9s', delay: '-1.2s' },
  { left: '34%', top: '16%', size: 5, dur: '9.3s', delay: '-3.5s' },
  { left: '58%', top: '22%', size: 7, dur: '8.3s', delay: '-2.1s' },
  { left: '74%', top: '34%', size: 5, dur: '10.1s', delay: '-4.4s' },
  { left: '84%', top: '18%', size: 6, dur: '7.1s', delay: '-0.8s' },
  { left: '44%', top: '42%', size: 4, dur: '8.9s', delay: '-5.2s' },
];

export const AgrarianHeroVisual: React.FC = () => {
  return (
    <div className="relative rounded-[28px] border border-[#E4DCC6] bg-[#FAF7EE] shadow-[0_22px_52px_-24px_rgba(20,83,45,0.24)] overflow-hidden">
      {/* Editorial Sunlit Harvest Artwork */}
      <div className="relative h-[340px] sm:h-[420px] w-full overflow-hidden">
        <img
          src={heroHarvestImg}
          alt="Indian farmers in sunlit terraced fields carrying wheat, maize, tomatoes, and greens at sunrise"
          className="w-full h-full object-cover object-center animate-field-breath"
        />

        {/* Soft bottom haze blending artwork into foreground crops */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1F4A2B]/32 via-transparent to-amber-100/10"
        />

        {/* Drifting Morning Sun Motes */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          {SUN_MOTES.map((mote, i) => (
            <span
              key={i}
              className="animate-sun-mote absolute rounded-full bg-amber-200/80 blur-[0.5px]"
              style={
                {
                  left: mote.left,
                  top: mote.top,
                  width: `${mote.size}px`,
                  height: `${mote.size}px`,
                  '--mote-dur': mote.dur,
                  '--mote-delay': mote.delay,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        {/* Swaying Botanical Wheat & Maize Leaves Overlay */}
        <svg
          aria-hidden="true"
          viewBox="0 0 600 130"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-x-0 bottom-0 w-full h-[108px] sm:h-[128px]"
        >
          {/* Curved Maize Leaves framing bottom corners */}
          <g
            className="animate-crop-deep"
            style={{ '--sway-dur': '6.7s', '--sway-delay': '-1.3s' } as React.CSSProperties}
          >
            <path d="M8 130 Q34 78 72 62 Q42 94 26 130 Z" fill="#15803D" opacity="0.88" />
            <path d="M52 130 Q84 82 124 72 Q90 98 70 130 Z" fill="#4D7C0F" opacity="0.85" />
          </g>
          <g
            className="animate-crop-deep"
            style={{ '--sway-dur': '7.1s', '--sway-delay': '-2.9s' } as React.CSSProperties}
          >
            <path d="M592 130 Q562 76 520 58 Q550 92 572 130 Z" fill="#15803D" opacity="0.88" />
            <path d="M542 130 Q510 84 468 74 Q504 100 524 130 Z" fill="#4D7C0F" opacity="0.85" />
          </g>

          {/* Botanical Golden Wheat Spikes */}
          {FOREGROUND_WHEAT.map((stalk, idx) => {
            const topY = 130 - stalk.height;
            const tipX = stalk.x + stalk.lean;
            const ctrlX = stalk.x + stalk.lean * 0.45;
            return (
              <g
                key={idx}
                className={stalk.deep ? 'animate-crop-deep' : 'animate-crop-gentle'}
                style={
                  {
                    '--sway-dur': stalk.dur,
                    '--sway-delay': stalk.delay,
                  } as React.CSSProperties
                }
              >
                {/* Stem */}
                <path
                  d={`M ${stalk.x} 130 Q ${ctrlX} ${(130 + topY) / 2} ${tipX} ${topY}`}
                  stroke="#92400E"
                  strokeWidth="1.6"
                  fill="none"
                  opacity="0.82"
                />
                {/* Alternating Wheat Kernels */}
                {[0, 7, 14, 21].map((offset) => {
                  const ky = topY + 6 + offset;
                  const kx = tipX - stalk.lean * (offset / stalk.height) * 0.6;
                  return (
                    <g key={offset} fill={stalk.tone || '#D97706'} stroke="#92400E" strokeWidth="0.45">
                      <ellipse cx={kx - 3.2} cy={ky} rx="2.6" ry="4.8" transform={`rotate(-26 ${kx - 3.2} ${ky})`} />
                      <ellipse cx={kx + 3.2} cy={ky + 2} rx="2.6" ry="4.8" transform={`rotate(26 ${kx + 3.2} ${ky + 2})`} />
                    </g>
                  );
                })}
                {/* Crown Grain & Fine Awns */}
                <ellipse cx={tipX} cy={topY + 1} rx="2.3" ry="4.6" fill={stalk.tone || '#EAB308'} />
                <line x1={tipX} y1={topY - 2} x2={tipX + stalk.lean * 0.35} y2={topY - 14} stroke="#B45309" strokeWidth="0.7" opacity="0.75" />
                <line x1={tipX - 3} y1={topY + 4} x2={tipX - 7} y2={topY - 9} stroke="#B45309" strokeWidth="0.65" opacity="0.65" />
                <line x1={tipX + 3} y1={topY + 4} x2={tipX + 7} y2={topY - 8} stroke="#B45309" strokeWidth="0.65" opacity="0.65" />
              </g>
            );
          })}
        </svg>

        {/* Warm Cream Harvest Seal */}
        <div className="absolute bottom-3.5 left-3.5 inline-flex items-center gap-2 px-3.5 py-2 rounded-full bg-[#FAF8F2]/92 backdrop-blur-sm border border-[#E4DCC6] text-xs font-semibold text-[#122119] shadow-sm">
          <Sprout className="w-3.5 h-3.5 text-[#15803D] shrink-0" aria-hidden="true" />
          <span>Kisan Harvest · Zero Mandi Queue</span>
        </div>
      </div>
    </div>
  );
};
