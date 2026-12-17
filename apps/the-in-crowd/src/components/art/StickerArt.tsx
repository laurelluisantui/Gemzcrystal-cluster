import type { StickerKind } from '@/data/types';

/** Original hand-drawn-style sticker art (inline SVG, no third-party assets). */
export const STICKER_LABELS: Record<StickerKind, string> = {
  heart: 'Heart',
  crown: 'Crown',
  cherries: 'Cherries',
  bow: 'Bow',
  star: 'Star',
  lips: 'Lips',
  nails: 'Nail polish',
  hair: 'Hair comb',
  makeup: 'Lipstick',
  camera: 'Camera',
  trade: 'Trade arrows',
  sparkle: 'Sparkle',
};

export const STICKER_KINDS = Object.keys(STICKER_LABELS) as StickerKind[];

const ink = '#171717';
const sw = 3;

export function StickerArt({ kind, size = 56 }: { kind: StickerKind; size?: number }) {
  return (
    <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true" focusable="false" style={{ overflow: 'visible' }}>
      {art[kind]}
    </svg>
  );
}

const art: Record<StickerKind, JSX.Element> = {
  heart: (
    <g strokeLinejoin="round" strokeLinecap="round">
      <path d="M32 54 C10 38 6 26 12 17 C18 9 28 11 32 20 C36 11 46 9 52 17 C58 26 54 38 32 54 Z" fill="none" stroke="#D72570" strokeWidth={sw + 1} />
      <path d="M30 50 C12 37 10 27 15 20" fill="none" stroke="#F49AC2" strokeWidth={2} />
    </g>
  ),
  crown: (
    <g strokeLinejoin="round" strokeLinecap="round" fill="none">
      <path d="M8 46 L10 18 L22 32 L32 12 L42 32 L54 18 L56 46 Z" stroke="#D72570" strokeWidth={sw + 0.5} />
      <path d="M8 52 Q32 56 56 52" stroke="#D72570" strokeWidth={sw} />
      <circle cx="10" cy="15" r="3" fill="#F49AC2" stroke="#D72570" strokeWidth={2} />
      <circle cx="32" cy="9" r="3" fill="#F49AC2" stroke="#D72570" strokeWidth={2} />
      <circle cx="54" cy="15" r="3" fill="#F49AC2" stroke="#D72570" strokeWidth={2} />
    </g>
  ),
  cherries: (
    <g strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 40 C24 26 32 14 44 8 M40 42 C40 28 42 18 44 8" fill="none" stroke="#3E4A06" strokeWidth={sw} />
      <path d="M44 8 C52 6 58 10 58 14 C50 16 46 13 44 8 Z" fill="#DDF477" stroke={ink} strokeWidth={2} />
      <circle cx="20" cy="46" r="11" fill="#EF6243" stroke={ink} strokeWidth={sw} />
      <circle cx="42" cy="48" r="11" fill="#D72570" stroke={ink} strokeWidth={sw} />
      <path d="M15 42 q3 -4 7 -3 M37 44 q3 -4 7 -3" stroke="#fff" strokeWidth={2.5} fill="none" />
    </g>
  ),
  bow: (
    <g strokeLinejoin="round" strokeLinecap="round" stroke={ink} strokeWidth={sw}>
      <path d="M32 30 C22 16 6 16 8 28 C10 40 24 38 32 32 Z" fill="#F49AC2" />
      <path d="M32 30 C42 16 58 16 56 28 C54 40 40 38 32 32 Z" fill="#F49AC2" />
      <path d="M29 34 L20 56 L27 52 L31 58 L33 36 M35 34 L44 56 L37 52 L33 58" fill="#F7B7D2" />
      <rect x="27" y="25" width="10" height="11" rx="4" fill="#D72570" />
    </g>
  ),
  star: (
    <path
      d="M32 6 L39 24 L58 25 L43 37 L48 56 L32 45 L16 56 L21 37 L6 25 L25 24 Z"
      fill="#DDF477"
      stroke={ink}
      strokeWidth={sw}
      strokeLinejoin="round"
    />
  ),
  lips: (
    <g stroke={ink} strokeWidth={sw} strokeLinejoin="round">
      <path d="M4 32 C14 18 24 16 32 22 C40 16 50 18 60 32 C50 34 40 33 32 33 C24 33 14 34 4 32 Z" fill="#D72570" />
      <path d="M4 32 C14 50 50 50 60 32 C50 34 40 35 32 35 C24 35 14 34 4 32 Z" fill="#EF6243" />
      <path d="M18 40 q14 6 28 0" stroke="#fff" strokeWidth={2} fill="none" strokeLinecap="round" />
    </g>
  ),
  nails: (
    <g stroke={ink} strokeWidth={sw} strokeLinejoin="round">
      <rect x="26" y="4" width="12" height="18" rx="3" fill={ink} />
      <rect x="24" y="20" width="16" height="6" rx="2" fill="#C9BAF5" />
      <path d="M18 28 H46 C50 28 52 32 52 36 V52 C52 57 48 60 44 60 H20 C16 60 12 57 12 52 V36 C12 32 14 28 18 28 Z" fill="#F49AC2" />
      <path d="M20 36 v14" stroke="#fff" strokeWidth={3} strokeLinecap="round" />
    </g>
  ),
  hair: (
    <g stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round">
      <rect x="6" y="14" width="52" height="14" rx="5" fill="#C9BAF5" transform="rotate(-12 32 21)" />
      {Array.from({ length: 9 }, (_, i) => (
        <path key={i} d={`M${12 + i * 5} ${30 - i * 1.1} l${2} ${20}`} transform="rotate(-12 32 21)" fill="none" />
      ))}
    </g>
  ),
  makeup: (
    <g stroke={ink} strokeWidth={sw} strokeLinejoin="round">
      <rect x="20" y="34" width="24" height="24" rx="3" fill="#171717" />
      <rect x="22" y="24" width="20" height="12" rx="2" fill="#DDF477" />
      <path d="M24 24 V12 C24 8 30 4 40 6 V24 Z" fill="#D72570" />
    </g>
  ),
  camera: (
    <g stroke={ink} strokeWidth={sw} strokeLinejoin="round">
      <path d="M8 20 H20 L24 12 H40 L44 20 H56 C58 20 60 22 60 24 V50 C60 52 58 54 56 54 H8 C6 54 4 52 4 50 V24 C4 22 6 20 8 20 Z" fill="#F7B7D2" />
      <circle cx="32" cy="36" r="11" fill="#fff" />
      <circle cx="32" cy="36" r="5" fill={ink} />
      <circle cx="50" cy="28" r="2.5" fill="#DDF477" />
    </g>
  ),
  trade: (
    <g stroke={ink} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" fill="none">
      <circle cx="32" cy="32" r="27" fill="#DDF477" />
      <path d="M18 26 H44 L38 19 M46 38 H20 L26 45" stroke="#D72570" strokeWidth={sw + 1} />
    </g>
  ),
  sparkle: (
    <g stroke="#D72570" strokeWidth={sw} strokeLinejoin="round" fill="#F7B7D2">
      <path d="M26 6 C28 22 30 24 46 26 C30 28 28 30 26 46 C24 30 22 28 6 26 C22 24 24 22 26 6 Z" />
      <path d="M48 36 C49 45 50 46 58 47 C50 48 49 49 48 58 C47 49 46 48 38 47 C46 46 47 45 48 36 Z" />
    </g>
  ),
};
