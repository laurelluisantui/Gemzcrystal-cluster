/** Original wordmark & banner collage art for The In Crowd (no third-party imagery). */

export function CrownDoodle({ className = '', color = '#F49AC2' }: { className?: string; color?: string }) {
  return (
    <svg viewBox="0 0 80 48" className={className} aria-hidden="true">
      <path
        d="M6 42 L8 10 L24 28 L38 4 L50 28 L70 10 L72 42 Z"
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeLinejoin="round"
        strokeLinecap="round"
      />
      <path d="M4 46 Q40 40 76 46" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

export function Wordmark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="select-none text-center" aria-label="Lashes Bayou presents The In Crowd">
      <div className={`font-display tracking-tight text-white ${compact ? 'text-lg' : 'text-[1.9rem] leading-none'}`}>
        Lashes Bayou<sup className="text-[0.5em] align-super">™</sup>
      </div>
      <div className="mt-1 text-[0.6rem] tracking-[0.35em] text-white/70">PRESENTS</div>
      <div className="relative mx-auto mt-2 w-fit">
        <CrownDoodle className={`absolute -left-3 ${compact ? '-top-5 w-9' : '-top-7 w-14'} -rotate-12`} />
        <div
          className={`font-hand text-pink -rotate-6 ${compact ? 'text-2xl leading-6' : 'text-[2.6rem] leading-[2.6rem]'}`}
          style={{ textShadow: '0 0 1px #D72570' }}
        >
          THE IN
          <br />
          <span className="pl-4">CROWD.</span>
        </div>
      </div>
      {!compact && (
        <div className="mt-5 text-[0.7rem] leading-5 tracking-[0.3em] text-white/80">
          THE PRIVATE
          <br />
          BEAUTY CLUB
        </div>
      )}
    </div>
  );
}

const SKIN = ['#8D5524', '#C68642', '#6B3E26', '#A0662F'];
const HATS = ['#F49AC2', '#EF8F4B', '#8FB8E8', '#F49AC2'];

/** Compact collage banner: abstract club "girls" in cowgirl hats + zebra + tagline note. */
export function CollageBanner() {
  return (
    <div className="relative h-28 overflow-hidden rounded-b-3xl bg-pink-soft md:h-32" role="img" aria-label="Collage banner: four stylised club members in pastel cowgirl hats, palm doodles and the note Good hair, good lashes, good company">
      <svg viewBox="0 0 900 140" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full">
        <defs>
          <pattern id="dots" width="14" height="14" patternUnits="userSpaceOnUse">
            <circle cx="2" cy="2" r="1.4" fill="#D72570" opacity=".25" />
          </pattern>
          <pattern id="zebraB" width="40" height="40" patternUnits="userSpaceOnUse" patternTransform="rotate(30)">
            <rect width="40" height="40" fill="#F8E9D9" />
            <path d="M0 6 C10 2 20 12 40 6 L40 14 C20 20 10 10 0 14 Z M0 26 C12 22 24 32 40 26 L40 32 C24 38 12 28 0 32 Z" fill="#171717" />
          </pattern>
        </defs>
        <rect width="900" height="140" fill="#F7B7D2" />
        <rect width="900" height="140" fill="url(#dots)" />
        {/* palm doodles */}
        {[30, 330, 560].map((x, i) => (
          <g key={i} stroke="#3E4A06" strokeWidth="3" fill="#B6D84A" opacity=".85">
            <path d={`M${x} 140 Q${x + 6} 90 ${x + 2} 50`} fill="none" />
            <path d={`M${x + 2} 52 q-30 -6 -40 10 q24 -4 40 -10 Z`} />
            <path d={`M${x + 2} 52 q30 -10 42 6 q-24 -2 -42 -6 Z`} />
            <path d={`M${x + 2} 52 q-8 -30 -30 -34 q18 14 30 34 Z`} />
          </g>
        ))}
        {/* four stylised figures */}
        {SKIN.map((skin, i) => {
          const x = 120 + i * 105;
          return (
            <g key={i}>
              <path d={`M${x - 34} 140 Q${x} 92 ${x + 34} 140 Z`} fill={i % 2 ? '#D72570' : '#F49AC2'} stroke="#171717" strokeWidth="2.5" />
              <rect x={x - 7} y="86" width="14" height="16" fill={skin} />
              <ellipse cx={x} cy="70" rx="20" ry="24" fill={skin} stroke="#171717" strokeWidth="2.5" />
              <path d={`M${x - 22} 68 q-4 30 6 46 M${x + 22} 68 q4 30 -6 46`} stroke="#2A1A12" strokeWidth="7" fill="none" strokeLinecap="round" />
              <rect x={x - 15} y="64" width="12" height="8" rx="3" fill="#171717" />
              <rect x={x + 3} y="64" width="12" height="8" rx="3" fill="#171717" />
              <path d={`M${x - 3} 68 h6`} stroke="#171717" strokeWidth="2" />
              <path d={`M${x - 6} 82 q6 5 12 0`} stroke="#B01A5A" strokeWidth="3" fill="none" strokeLinecap="round" />
              <circle cx={x - 21} cy="80" r="5" fill="none" stroke="#E7B93C" strokeWidth="2.5" />
              <circle cx={x + 21} cy="80" r="5" fill="none" stroke="#E7B93C" strokeWidth="2.5" />
              <ellipse cx={x} cy="50" rx="40" ry="8" fill={HATS[i]} stroke="#171717" strokeWidth="2.5" />
              <path d={`M${x - 20} 50 Q${x - 18} 20 ${x - 6} 30 Q${x} 22 ${x + 6} 30 Q${x + 18} 20 ${x + 20} 50 Z`} fill={HATS[i]} stroke="#171717" strokeWidth="2.5" />
              <path d={`M${x - 19} 44 h38`} stroke="#fff" strokeWidth="3" opacity=".7" />
            </g>
          );
        })}
        {/* lips doodle */}
        <g transform="translate(560 26) rotate(-10)">
          <path d="M0 14 C8 4 16 3 22 8 C28 3 36 4 44 14 C30 18 14 18 0 14 Z" fill="#D72570" stroke="#171717" strokeWidth="2" />
          <path d="M0 14 C10 28 34 28 44 14" fill="#EF6243" stroke="#171717" strokeWidth="2" />
        </g>
        {/* sparkles */}
        <path d="M620 96 l4 10 l10 4 l-10 4 l-4 10 l-4 -10 l-10 -4 l10 -4 Z" fill="#fff" />
        <path d="M95 20 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z" fill="#fff" />
        {/* zebra edge */}
        <rect x="850" y="0" width="50" height="140" fill="url(#zebraB)" />
      </svg>
      {/* tagline note */}
      <div className="absolute right-6 top-3 hidden rotate-[-8deg] sm:block md:right-24">
        <div className="font-hand text-[1.05rem] leading-5 text-ink md:text-xl md:leading-6">
          GOOD HAIR
          <br />
          GOOD LASHES
          <br />
          GOOD COMPANY. <span className="text-pink-hot">♥</span>
        </div>
      </div>
    </div>
  );
}

/** A polaroid with an original drawn lash-eye illustration. */
export function EyePolaroid({ className = '' }: { className?: string }) {
  return (
    <div className={`polaroid ${className}`} role="img" aria-label="Pinned polaroid doodle of a lashed eye">
      <svg viewBox="0 0 120 80" className="block h-full w-full rounded-sm bg-[#E9C9B5]">
        <path d="M10 46 Q60 6 110 46 Q60 70 10 46 Z" fill="#fff" stroke="#3A2416" strokeWidth="3" />
        <circle cx="60" cy="42" r="15" fill="#5A3420" />
        <circle cx="60" cy="42" r="7" fill="#171717" />
        <circle cx="64" cy="37" r="3" fill="#fff" />
        {Array.from({ length: 11 }, (_, i) => {
          const t = i / 10;
          const x = 14 + t * 92;
          const y = 46 - Math.sin(Math.PI * t) * 34;
          return <path key={i} d={`M${x} ${y} q${(t - 0.5) * 10} -14 ${(t - 0.5) * 20} -18`} stroke="#171717" strokeWidth="2.5" fill="none" strokeLinecap="round" />;
        })}
        <path d="M14 22 Q60 -6 106 22" stroke="#3A2416" strokeWidth="5" fill="none" strokeLinecap="round" opacity=".7" />
      </svg>
    </div>
  );
}

/** Pinned polaroid of an original pink-heel-on-zebra doodle. */
export function HeelPolaroid({ className = '' }: { className?: string }) {
  return (
    <div className={`polaroid ${className}`} role="img" aria-label="Pinned polaroid doodle of pink heels on zebra print">
      <svg viewBox="0 0 100 110" className="block h-full w-full rounded-sm">
        <rect width="100" height="110" fill="#EFE3CF" />
        {Array.from({ length: 9 }, (_, i) => (
          <path key={i} d={`M-10 ${i * 13} C20 ${i * 13 - 8} 40 ${i * 13 + 10} 110 ${i * 13 - 4}`} stroke="#3A2A1E" strokeWidth="4" fill="none" />
        ))}
        <path d="M30 110 L46 46 L54 46 L44 110 Z" fill="#C8875A" stroke="#171717" strokeWidth="1.5" />
        <path d="M56 110 L58 50 L66 50 L64 110 Z" fill="#B97A50" stroke="#171717" strokeWidth="1.5" />
        <path d="M40 40 Q50 28 62 40 L70 52 L36 54 Z" fill="#F49AC2" stroke="#171717" strokeWidth="2" />
        <path d="M66 50 L74 70" stroke="#D72570" strokeWidth="3" strokeLinecap="round" />
        <path d="M54 42 Q66 30 76 44 L82 58 L52 56 Z" fill="#F49AC2" stroke="#171717" strokeWidth="2" />
        <path d="M80 56 L86 76" stroke="#D72570" strokeWidth="3" strokeLinecap="round" />
      </svg>
    </div>
  );
}
