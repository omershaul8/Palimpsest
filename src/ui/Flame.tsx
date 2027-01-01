const SHAPE = 'M12 3c1 4 6 6 6 11a6 6 0 0 1-12 0c0-2 1-3.5 2-4.5.3 1.6 1 2.3 2 2.5-.6-3.4.2-6.5 2-9z';

/** The flame of a rage. */
export const Flame = () => <svg className="flame" viewBox="0 0 24 24" aria-hidden><path d={SHAPE} /></svg>;

const RING: [deg: number, size: number][] = [[46, 0.7], [60, 0.8], [74, 0.72], [88, 0.62]];

/** "Raging" and small flames round the portrait, where a concentration spell's name goes (Omer chose 2 from project files rage/main-page.png). */
export function RageRing() {
  const flames = RING.flatMap(([deg, size]) => [[-deg, size], [deg, size]]);
  return (
    <span className="mv-conc mv-rage" aria-hidden>
      <svg viewBox="0 0 146 216" preserveAspectRatio="xMidYMin meet">
        <path id="rage-arch" d="M-6 110 V73 A79 79 0 0 1 152 73 V110" fill="none" />
        <text fontSize={17}><textPath href="#rage-arch" startOffset="50%" textAnchor="middle">Raging</textPath></text>
        {flames.map(([deg, size], i) => {
          const a = (deg * Math.PI) / 180;
          return <g key={deg} transform={`translate(${73 + 75 * Math.sin(a)} ${73 - 75 * Math.cos(a)}) rotate(${deg}) scale(${size}) translate(-12 -20)`}><path style={{ animationDelay: `${-0.7 * i}s` }} d={SHAPE} /></g>;
        })}
      </svg>
    </span>
  );
}
