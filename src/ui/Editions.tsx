import type { Edition } from '../lib/types';
import { bookName } from '../lib/library';
import { rowsOf, versionsOf } from '../lib/editions';

/** Small mark for something of the other edition. `also`: this edition has it too, and the other has its own version. */
export function EdTag({ edition, also }: { edition?: Edition; also?: Edition | false }) {
  if (edition) return <span className="tag ed-tag" title={`From the ${edition} rules`}>{edition}</span>;
  return also ? <span className="tag ed-tag ed-soft" title={`There is a ${also} version too`}>+{also}</span> : null;
}

interface Versioned { id: string; name: string; edition?: Edition; book?: string }

/** "2024 (yours)" and "2014" under a title: the versions of one thing. Nothing when there is only one. */
export function VersionTabs<T extends Versioned>({ own, versions, value, onPick }: { own: Edition; versions: T[]; value: T; onPick: (x: T) => void }) {
  if (versions.length < 2) return null;
  const on = (x: T) => x.id === value.id && x.edition === value.edition;
  const same = (x: T) => versions.filter((y) => y.edition === x.edition).length > 1;
  return (
    <div className="ed-ver" role="group" aria-label="Version">
      {versions.map((x) => (
        <button key={`${x.edition ?? ''}${x.id}`} type="button" className={on(x) ? 'on' : ''} aria-pressed={on(x)} onClick={() => onPick(x)}>
          {x.edition ?? `${own} (yours)`}{same(x) && <small> {x.book ? bookName(x.book) : 'free rules'}</small>}
        </button>
      ))}
    </div>
  );
}

export { rowsOf, versionsOf };
/** "(2024 list, with 2014)" */
export const listNote = (own: Edition, both: boolean | undefined): string => `${own} list${both ? `, with ${own === '2024' ? '2014' : '2024'}` : ''}`;
