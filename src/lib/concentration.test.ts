import { describe, expect, it } from 'vitest';
import { acceptEnd, castEnds, concQuestion, creaturesEnd, endConcentration, joinsCasting, undoEnd, watchConcentration } from './concentration';
import { newCharacter } from './character';
import { applyDamage, longRest, shortRest } from './rules';
import type { Character, Follower } from './types';

const beast = (name: string, spell: string, n = 1): Follower => ({
  id: name, name, kind: 'summon', edition: undefined, block: { name } as Follower['block'], hp: { max: 11, current: 11, temp: 0 }, conditions: [], notes: '',
  ...(n > 1 ? { group: Array.from({ length: n }, () => ({ current: 11, temp: 0 })) } : {}), spell: { name: spell, level: 3, concentration: true },
});
const holding = (spell: string, followers: Follower[] = [], duration = 'Up to 1 hour', higher = ''): Character => {
  const c = structuredClone(newCharacter('2014'));
  c.hp = { max: 20, current: 20, temp: 0 };
  c.spellcasting.concentration = spell; c.followers = followers;
  c.spells = [{ id: 's', name: spell, level: 3, concentration: true, ritual: false, prepared: true, duration, higher } as Character['spells'][number]];
  return c;
};
const change = (c: Character, fn: (d: Character) => void) => { const d = structuredClone(c); fn(d); return watchConcentration(c, d); };

describe('what ends concentration', () => {
  it('a condition that leaves you incapacitated, and undo keeps it on', () => {
    const c = holding('Bless');
    const n = change(c, (d) => { d.conditions = ['Stunned']; });
    expect(n.spellcasting.concentration).toBe('');
    expect(n.concEnded).toMatchObject({ spell: 'Bless', why: 'condition', detail: 'Stunned' });
    const back = watchConcentration(n, undoEnd(n, n.concEnded!));
    expect(back.spellcasting.concentration).toBe('Bless');
    expect(back.concEnded).toBeUndefined();
    expect(change(c, (d) => { d.conditions = ['Poisoned']; }).spellcasting.concentration).toBe('Bless');
  });
  it('0 HP', () => { const c = holding('Bless'); expect(watchConcentration(c, applyDamage(c, 30)).concEnded).toMatchObject({ spell: 'Bless', why: 'hp' }); });
  it('rests, but a short rest leaves spells that can last longer', () => {
    const ends = (c: Character, r: (c: Character) => Character) => watchConcentration(c, r(c)).spellcasting.concentration === '';
    expect(ends(holding('Bless', [], 'Up to 1 minute'), shortRest)).toBe(true);
    expect(ends(holding('Fly', [], 'Up to 10 minutes'), shortRest)).toBe(true);
    expect(ends(holding('Hex', [], 'up to 1 hour', '3-4 (up to 8 hours)'), shortRest)).toBe(false);
    expect(ends(holding('Suggestion', [], 'Up to 8 hours'), shortRest)).toBe(false);
    expect(ends(holding('Suggestion', [], 'Up to 8 hours'), longRest)).toBe(true);
  });
  it('says nothing more when you stopped it yourself or saw the failed save, unless creatures are left', () => {
    for (const why of ['stop', 'save'] as const) {
      expect(concQuestion(change(holding('Bless'), (d) => endConcentration(d, why)))).toBeNull();
      expect(concQuestion(change(holding('Conjure Animals', [beast('Wolf', 'Conjure Animals', 8)]), (d) => endConcentration(d, why)))).toMatchObject({ why });
    }
  });
});

describe('the creatures', () => {
  const wolves = () => holding('Conjure Animals', [beast('Wolf', 'Conjure Animals', 8)]);
  it('go, or come back with Undo', () => {
    const c = wolves(), n = change(c, (d) => endConcentration(d, 'save'));
    expect(creaturesEnd(n, 'Conjure Animals', true)).toBe('The 8 wolves vanish.');
    expect(acceptEnd(n, n.concEnded!).followers).toEqual([]);
    const back = watchConcentration(n, undoEnd(n, n.concEnded!));
    expect(back.followers).toHaveLength(1);
    expect(back.spellcasting.concentration).toBe('Conjure Animals');
  });
  it('2014 Conjure Elemental: turns on you when broken, vanishes when you stop', () => {
    const c = holding('Conjure Elemental', [beast('Fire Elemental', 'Conjure Elemental')]);
    const lost = change(c, (d) => endConcentration(d, 'save'));
    const after = watchConcentration(lost, acceptEnd(lost, lost.concEnded!));
    expect(after.followers![0].spell).toMatchObject({ concentration: false, turned: true });
    expect(concQuestion(after)).toBeNull();
    const stopped = change(c, (d) => endConcentration(d, 'stop'));
    expect(creaturesEnd(stopped, 'Conjure Elemental', false)).toBe('The fire elemental vanishes.');
    expect(acceptEnd(stopped, stopped.concEnded!).followers).toEqual([]);
  });
  it('asks to stop when the last one is gone, and forgets it when one is healed', () => {
    const c = wolves();
    const dead = change(c, (d) => { d.followers![0].group!.forEach((x) => { x.current = 0; }); });
    expect(dead.concEnded).toMatchObject({ why: 'gone', detail: 'Your last wolf is gone' });
    expect(dead.spellcasting.concentration).toBe('Conjure Animals');
    expect(change(dead, (d) => { d.followers![0].group![0].current = 5; }).concEnded).toBeUndefined();
    const kept = watchConcentration(dead, undoEnd(dead, dead.concEnded!));
    expect([kept.concEnded, kept.spellcasting.concentration]).toEqual([undefined, 'Conjure Animals']);
    const stopped = watchConcentration(dead, acceptEnd(dead, dead.concEnded!));
    expect([stopped.concEnded, stopped.spellcasting.concentration, stopped.followers]).toEqual([undefined, '', []]);
    expect(change(c, (d) => { d.followers = []; }).concEnded).toMatchObject({ why: 'gone' });
  });
  it('casting another concentration spell says what is lost', () => {
    expect(castEnds(wolves(), { name: 'Entangle', concentration: true })).toEqual({ spell: 'Conjure Animals', text: 'Your 8 wolves vanish.' });
    expect(castEnds(wolves(), { name: 'Cure Wounds', concentration: false })).toBeNull();
    expect(castEnds(holding('Bless'), { name: 'Bless', concentration: true })).toBeNull();
    expect(castEnds(wolves(), { name: 'Conjure Animals', concentration: true })).not.toBeNull();
  });
});

describe('a second casting of the same spell', () => {
  it('without a slot only joins while the first casting has room', () => {
    const one = holding('Conjure Elemental', [beast('Fire Elemental', 'Conjure Elemental')]);
    expect(joinsCasting(one, 'Conjure Elemental', 1, 1)).toBe(false);
    expect(castEnds(one, { name: 'Conjure Elemental', concentration: true })?.text).toBe('Your fire elemental stays and turns on you. It vanishes an hour after you summoned it.');
    const five = holding('Conjure Animals', [beast('Wolf', 'Conjure Animals', 5)]);
    expect(joinsCasting(five, 'Conjure Animals', 3, 8)).toBe(true);
    expect(joinsCasting(five, 'Conjure Animals', 8, 8)).toBe(false);
    expect(joinsCasting(holding('Animate Objects', [beast('Table', 'Animate Objects')]), 'Animate Objects', 10, 10)).toBe(true);
    expect(joinsCasting(holding('Bless'), 'Conjure Elemental', 1, 1)).toBe(false);
  });
});
