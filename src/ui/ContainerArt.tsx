import { useId } from 'react';
import type { ContainerIcon } from '../lib/types';

/** Ink drawings of the containers on a 48 × 52 sheet: the outline (which fills up from `bottom` to `top`) and the lines on it. */
const DRAWINGS: Record<ContainerIcon, { top: number; bottom: number; shape: string; lines: string; star?: string }> = {
  backpack: { top: 9, bottom: 49, shape: 'M10 22C10 13 15 9 24 9s14 4 14 13v24q0 3-3 3H13q-3 0-3-3z',
    lines: 'M19 9c0-7 10-7 10 0M10 24c6 5 22 5 28 0M18 27v5M30 27v5M15 36h18v8H15zM10 32c-5 1-5 12 0 13M38 32c5 1 5 12 0 13' },
  sack: { top: 17, bottom: 48.5, shape: 'M18 17C7 24 3 47 13 48.5h22C45 47 41 24 30 17z',
    lines: 'M18 17c-3-4-5-7-3-9 3 2 6-1 9 1 3-2 6 1 9-1 2 2 0 5-3 9M16.5 17h15M24 31l8-1.5 1.5 8-8 1.5zM14 33c-1 4-1 7 0 10' },
  pouch: { top: 21, bottom: 47, shape: 'M9 21h30v18q0 8-8 8H17q-8 0-8-8z',
    lines: 'M9 21c0 15 30 15 30 0M15 21v-8h5v8M28 21v-8h5v8M21.6 35.5a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0' },
  basket: { top: 25, bottom: 47, shape: 'M6 25h36l-5 20q-.5 2-3 2H14q-2.5 0-3-2z',
    lines: 'M4 25h40M11 25C11 4 37 4 37 25M8 32h32M9.5 39.5h29M16 25l2 22M24 25v22M32 25l-2 22' },
  chest: { top: 12, bottom: 46, shape: 'M5 25C5 15 9 12 14 12h20c5 0 9 3 9 13v21H5z',
    lines: 'M5 27h38M20.5 23.5h7v8h-7zM12.5 12.5V46M35.5 12.5V46' },
  barrel: { top: 8, bottom: 48, shape: 'M13 8h22c6 12 6 28 0 40H13C7 36 7 20 13 8z',
    lines: 'M9.5 18h29M9.5 38h29M19.5 8c-2 13-2 27 0 40M28.5 8c2 13 2 27 0 40' },
  crate: { top: 13, bottom: 47, shape: 'M7 13h34v34H7z',
    lines: 'M7 21h34M7 39h34M12 21v18M36 21v18M13 38l22-16' },
  saddlebags: { top: 24, bottom: 47, shape: 'M4 24h16v18q0 5-5 5H9q-5 0-5-5zM28 24h16v18q0 5-5 5h-6q-5 0-5-5z',
    lines: 'M4 24C4 8 44 8 44 24M20 24c0-5 8-5 8 0M4 24c0 9 16 9 16 0M28 24c0 9 16 9 16 0M12 31v5M36 31v5' },
  quiver: { top: 14.5, bottom: 47, shape: 'M12 19l17-4.5 6 28q-6 6-14 4z',
    lines: 'M15.5 18L12 5M21 16.5L18.5 3M26 15L24.5 4M9.5 8.5L12 5l3.5 2M16 6.5L18.5 3l3.5 2.5M22 7.5L24.5 4l3.5 2.5M13.5 26l17-4.5M18.5 40.5l16-4.2M30 19c12 3 13 16 5 22' },
  'bolt-case': { top: 17, bottom: 47.5, shape: 'M13 17h22v27q0 3.5-3.5 3.5h-15Q13 47.5 13 44z',
    lines: 'M13 17q0-7 5-7h12q5 0 5 7M11 17h26M21.5 14h5v7h-5zM18.5 27v14M24 27v14M29.5 27v14M16.5 30l2-3 2 3M22 30l2-3 2 3M27.5 30l2-3 2 3' },
  'map-case': { top: 6, bottom: 47, shape: 'M7.5 36L30.5 9.5q3.5-3 8 .8t1.2 8.2L16.5 45q-4 3-8-.8t-1-8.2z',
    lines: 'M27.5 13q7 1 8.5 9M11.5 31.5q7 1 8.5 9M9 34C2 17 14 5 29 11' },
  'magic-bag': { top: 17, bottom: 48.5, shape: 'M18 17C7 24 3 47 13 48.5h22C45 47 41 24 30 17z',
    lines: 'M18 17c-3-4-5-7-3-9 3 2 6-1 9 1 3-2 6 1 9-1 2 2 0 5-3 9M16.5 17h15',
    star: 'M24 24l2.5 6.5 6.5 2.5-6.5 2.5L24 42l-2.5-6.5L15 33l6.5-2.5z' },
};

/** A container's drawing. `level` = how full it is, 0 to 1; leave it out for a container without a limit, or in the picker. */
export function ContainerArt({ icon, level }: { icon: ContainerIcon; level?: number }) {
  const d = DRAWINGS[icon], clip = `box${useId().replace(/:/g, '')}`;
  // A little always shows once something is inside.
  const y = level === undefined ? d.top : d.bottom - (d.bottom - d.top) * (level > 0 ? Math.max(0.07, Math.min(1, level)) : 0);
  return (
    <svg className="box-art" viewBox="0 0 48 52" aria-hidden>
      <clipPath id={clip}><path d={d.shape} /></clipPath>
      <g clipPath={`url(#${clip})`}><rect className="lvl" width="48" height="52" style={{ transform: `translateY(${Math.round(y * 10) / 10}px)` }} /></g>
      <path className="edge" d={d.shape} /><path d={d.lines} />
      {d.star && <path className="star" d={d.star} />}
    </svg>
  );
}
