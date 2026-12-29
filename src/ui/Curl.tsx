import { useId } from 'react';

/**
 * The close button of a window: its top right corner curls over like a page (Omer's pick, project files action-icons/close/corner/).
 * It must be the window's first child, and the window's heading row needs the class `curl-head` for the room. The window's paper
 * leaves the corner out along the same curve (`--paper` in styles.css), so what is behind it shows, and all of it scrolls with the content.
 */
export function Curl({ onClose }: { onClose: () => void }) {
  const id = useId().replace(/:/g, '');
  const flap = 'M0 0C26 14.900 47.100 36 62 62 45.900 53.300 27.300 49.600 12.400 52.100 6.200 53.300 5 49.600 6.800 44.600 11.800 28.500 8.700 13.600 0 0z';
  return (
    <div className="curl">
      <button type="button" aria-label="Close" title="Close" onClick={onClose}>
        <svg viewBox="0 0 62 62" aria-hidden="true">
          <defs>
            <linearGradient id={`${id}g`} gradientUnits="userSpaceOnUse" x1="33" y1="29" x2="7.400" y2="53.300">
              <stop className="c-lo" offset="0" /><stop className="c-mid" offset=".12" /><stop className="c-hi" offset=".34" /><stop className="c-mid" offset=".62" /><stop className="c-lo" offset="1" />
            </linearGradient>
            <filter id={`${id}f`} x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3.2" /></filter>
            <clipPath id={`${id}c`}><path d="M0 0C26 14.900 47.100 36 62 62V99H-40V0z" /></clipPath>
          </defs>
          <g clipPath={`url(#${id}c)`}><path className="c-shadow" d={flap} transform="translate(-3 5)" filter={`url(#${id}f)`} /></g>
          <path className="c-flap" d={flap} fill={`url(#${id}g)`} />
          <path className="c-cross" d="M18.600 31c3.700 4.700 8.400 8.100 12.400 12.400M31 31.400c-4.700 3.700-8.400 8.100-12.600 12.200" />
        </svg>
      </button>
    </div>
  );
}
