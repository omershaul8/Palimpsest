/** Pen drawings on a 48 × 48 sheet (Omer's pick, project files action-icons/round2/): a wash, the lines, and the finer lines. */
export const DRAWN = {
  add: {
    wash: 'M24 5c11 0 19 8 19 19s-8 19-19 19S5 35 5 24 13 5 24 5z',
    ink: 'M25 4.300C13.500 3.800 4.600 12.500 4.500 23.800 4.400 35.500 13 43.600 24 43.700c11.500 0 19.700-8.600 19.600-19.800C43.500 13 35.500 5 23 4.600M24.200 14.500c-.3 6.500-.2 12.800.1 19.200M14.500 24.200c6.500.3 12.800.2 19.200-.2',
    fine: '',
  },
  edit: {
    wash: 'M43 4C31 4 21 9 16.500 17.500 14 22.500 13.300 27.500 13.800 32c7 .8 14.200-1.500 19-6.200l-5-.3 8.300-3.700C40.300 16.800 42.600 10.500 43 4z',
    ink: 'M43 4C31 4 21 9 16.500 17.500 14 22.500 13.300 27.500 13.800 32c7 .8 14.200-1.500 19-6.200l-5-.3 8.300-3.700C40.300 16.800 42.600 10.500 43 4zM37 9.500C27 15.500 17 27 8.500 40.500l-2.700 3.700 4.600-1.500M15.500 43.500c4.500-2.500 7 .6 11 0s6-1.500 12-1.300',
    fine: 'M35 16.300l-6.300.7M22.300 13.300l1.200 5.200',
  },
  remove: {
    wash: 'M10.500 16h27l-2.300 25.500c-.2 1.500-1 2.300-2.500 2.300H15.300c-1.500 0-2.300-.8-2.500-2.300z',
    ink: 'M10.800 17l2.200 24.300c.2 1.700 1.100 2.500 2.700 2.500 5.500.3 11 .3 16.600 0 1.600 0 2.500-.8 2.700-2.500L37.200 17M6.500 13.800c11.500 1.300 23.500 1 35-.6M18.500 13.900l.3-5.500c.1-1.600 1-2.500 2.600-2.600l5-.2c1.600 0 2.600.8 2.700 2.400l.4 5.400',
    fine: 'M18.300 21.500l1 16.500M24 21.800V38M29.700 21.500l-1 16.500',
  },
  // A magnifying glass over two written lines: where the numbers come from.
  look: {
    wash: 'M20 6c8-.6 14.300 5.400 14.300 13.500S28.300 34 20 34 6 28 6 20 12 6.500 20 6z',
    ink: 'M21 5.700C12.500 5.200 6.200 11.300 6 19.500 5.800 28 12 33.900 20 34c8.300.1 14.200-6 14.200-14C34.200 12.300 28.500 6.500 19.600 6M30.300 30.600c4 3.700 7.500 7.600 11.200 12.200',
    fine: 'M13.500 17c4.400-.6 8.700-.5 13 0M14.500 23c3-.4 5.800-.4 8.700-.1',
  },
  // For panels that are part of the page; windows close with their corner (Curl.tsx).
  close: { wash: '', ink: 'M13 13c7 8.400 15 14.600 22 22M35 13.600C26.600 20.800 20 27.600 12.600 35.200', fine: '' },
} as const;

/** A button that is only a drawing. `label` says what it does, for screen readers and on mouse-over. */
export function ActButton({ act, label, onClick }: { act: keyof typeof DRAWN; label: string; onClick: () => void }) {
  const d = DRAWN[act];
  return (
    <button type="button" className={`act act-${act}`} aria-label={label} title={label} onClick={onClick}>
      <svg viewBox="0 0 48 48" aria-hidden="true">{d.wash && <path className="wash" d={d.wash} />}<path d={d.ink} />{d.fine && <path className="fine" d={d.fine} />}</svg>
    </button>
  );
}
