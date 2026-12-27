import { addBlades, lacksBlades, payPsi, psiPools, psiPowers, spendPsi, type PsiPool, type PsiPower } from '../../lib/psionics';
import type { Character } from '../../lib/types';
import { Die, useDice } from '../dice/Dice';
import { Section } from '../fields';
import type { TabProps } from '../types';

/** Psionic Energy dice (Omer chose A + B from project files psionic/): the dice, and a line for each thing they do. */
export function Psionics({ c, replace }: { c: Character; replace: TabProps['replace'] }) {
  const pools = psiPools(c);
  return <>{pools.map((p) => <Pool key={p.id} c={c} pool={p} replace={replace} title={pools.length > 1 ? `Psionic dice, ${p.kind === 'soulknife' ? 'Soulknife' : 'Psi Warrior'}` : 'Psionic dice'} />)}</>;
}

const buttonText = (p: PsiPower, pool: PsiPool): string => {
  if (p.type === 'regain') return 'Regain';
  if (p.type === 'spend') return 'Spend a die';
  if (p.type === 'uses') return p.cost ? `Use, ${p.cost} ${p.cost === 1 ? 'die' : 'dice'}` : 'Use';
  return `Roll ${p.dice === `1d${pool.sides}` ? `d${pool.sides}` : p.dice}`;
};

function Pool({ c, pool, replace, title }: { c: Character; pool: PsiPool; replace: TabProps['replace']; title: string }) {
  const { roll } = useDice();
  const go = (p: PsiPower) => {
    // A bonus die is paid on the card, once the roll succeeded.
    if (p.type !== 'bonus') replace(payPsi(c, pool, p.id));
    if (p.type === 'bonus' || p.type === 'roll') roll({ kind: 'damage', label: p.name, damage: p.dice, psi: { pool: pool.id, power: p.id, bonus: p.type === 'bonus' } });
  };
  return (
    <Section title={title} actions={<span className="muted small psi-left">{pool.left} of {pool.max} left</span>}>
      <div className="psi-dice" role="group" aria-label={`Psionic dice, d${pool.sides}`}>
        {Array.from({ length: pool.max }, (_, i) => {
          const spent = i >= pool.left;
          return (
            <button key={i} type="button" className={spent ? 'psi-die spent' : 'psi-die'} aria-pressed={!spent} aria-label={spent ? `Die ${i + 1}, spent. Tap to get it back` : `Die ${i + 1}. Tap to spend it`} onClick={() => replace(spendPsi(c, pool, spent ? -1 : 1))}>
              <Die sides={pool.sides} value={pool.sides} size={42} tone={spent ? 'dim' : 'psi'} />
              {spent && <svg className="psi-x" viewBox="0 0 40 40" aria-hidden><path d="M6 7 C15 17 25 26 35 35 M34 6 C26 16 15 27 5 34" /></svg>}
            </button>
          );
        })}
      </div>
      {psiPowers(c, pool).map((p) => (
        <div key={p.id} className="psi-row">
          <div className="grow"><b>{p.name}</b><small>{p.hint}{p.blocked && ` (${p.blocked})`}</small></div>
          <button type="button" className="ghost" aria-label={`${p.name}: ${buttonText(p, pool)}`} disabled={!!p.blocked} onClick={() => go(p)}>{buttonText(p, pool)}</button>
        </div>
      ))}
      {pool.kind === 'soulknife' && lacksBlades(c) && (
        <div className="psi-row">
          <div className="grow"><b>Psychic Blades</b><small>not among your attacks yet</small></div>
          <button type="button" className="ghost accent" onClick={() => replace(addBlades(c))}>Add them</button>
        </div>
      )}
    </Section>
  );
}
