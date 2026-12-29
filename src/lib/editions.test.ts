import { describe, expect, it } from 'vitest';
import { addFeat, allFeats, findFeats, newPicked, removeFeat } from './addFeat';
import { newCharacter, normalizeCharacter } from './character';
import { everyVersion, followEdition, guestRules, idRules, listRules, nameKey, otherVersion, rowsOf, spellIs, switchVersion, versionsOf } from './editions';
import { creatures, findMonsters, fromMonster, summon, summonSpells } from './followers';
import { addSrdItem, catalog, srdItem } from './items';
import { repairLevels } from './levelup';
import { attackDamage, abilityScore } from './rules';
import { SRD } from './srd';
import { addSpell, findSpells, hasSpell, srdSpell } from './spells';
import type { Character, Edition } from './types';

const hero = (edition: Edition = '2024'): Character => ({ ...newCharacter(edition), bothEditions: true, classes: [{ name: 'Wizard', level: 5, hitDie: 6, hitDiceUsed: 0 }] });
const spell = (c: Character, id: string) => everyVersion(c).spells.find((s) => s.id === id)!;

describe('both editions', () => {
  it('changes nothing while the switch is off', () => {
    const c = { ...hero(), bothEditions: undefined };
    for (const f of [listRules, everyVersion, idRules]) expect(f(c)).toBe(SRD['2024']);
    expect(allFeats(c).every((f) => !f.edition)).toBe(true);
  });

  it('gives every guest an id of its own that leads back to it, in both directions', () => {
    for (const e of ['2014', '2024'] as const) {
      const all = everyVersion(hero(e));
      for (const list of [all.spells, all.gear, all.weapons, all.armor, all.levelFeats]) expect(new Set(list.map((x) => x.id)).size).toBe(list.length);
      const ids = new Set(all.gear.map((g) => g.id));
      const missing = guestRules(hero(e)).gear.flatMap((g) => [...g.contents.map((p) => p.id), ...(g.magic?.bases ?? [])]).filter((id) => !ids.has(id));
      expect(missing).toEqual([]);
      for (const g of guestRules(hero(e)).gear) expect(srdItem(all, g.id)?.edition).toBe(e === '2014' ? '2024' : '2014');
    }
  });

  it('lets Level up and feats pick only the names this edition lacks', () => {
    const ids = listRules(hero()).spells.map((s) => s.id);
    expect(ids).toContain('2014:feeblemind');
    expect(ids).not.toContain('2014:sleep');
    expect(listRules(hero()).weapons).toBe(SRD['2024'].weapons);
  });

  it('has one row per name, with the versions on its page', () => {
    const c = hero(), srd = everyVersion(c);
    const rows = rowsOf(findSpells(srd, c, { q: 'sleep', level: null, mineOnly: false, book: null }), srd.spells);
    expect(rows.map((r) => [r.x.id, r.also])).toEqual([['sleep', true]]);
    expect(versionsOf(rows[0].x, srd.spells).map((s) => s.id)).toEqual(['sleep', '2014:sleep']);
    const only = rowsOf(findSpells(srd, c, { q: 'feeblemind', level: null, mineOnly: false, book: null }), srd.spells);
    expect(only.map((r) => [r.x.id, r.also])).toEqual([['2014:feeblemind', false]]);
    const items = catalog(srd);
    const names = rowsOf(items, items).filter((r) => r.x.edition).map((r) => nameKey(r.x.name));
    expect(new Set(names).size).toBe(names.length);
    // Renamed only, and a crossbow is the same in both.
    expect(rowsOf(items, items).filter((r) => /^alchemist's fire/i.test(r.x.name)).map((r) => [r.x.name, r.also])).toEqual([["Alchemist's Fire", true]]);
    expect(items.some((i) => i.id === '2014:crossbow-light')).toBe(false);
    // A longsword is the same in both.
    expect(items.some((i) => i.id === '2014:longsword')).toBe(false);
  });

  it('keeps one version of a spell and switches between them', () => {
    const c0 = addSpell(hero(), { ...srdSpell(spell(hero(), 'sleep')), source: 'Wizard' });
    const c1 = { ...c0, spells: c0.spells.map((s) => ({ ...s, prepared: false, notes: 'mine' })) };
    const guest = spell(c1, '2014:sleep');
    expect(addSpell(c1, srdSpell(guest)).spells).toHaveLength(1);
    const old = otherVersion(c1, guest)!;
    const c2 = switchVersion(c1, old.id, guest);
    expect(c2.spells).toEqual([expect.objectContaining({ id: old.id, srdId: '2014:sleep', ownId: 'sleep', edition: '2014', prepared: false, notes: 'mine', source: 'Wizard', concentration: false })]);
    expect(hasSpell(c2, 'sleep') && spellIs(c2.spells[0], 'sleep')).toBe(true);
    // Checked again when the app opens: still there, once, also with the switch off.
    const again = repairLevels(normalizeCharacter({ ...c2, bothEditions: undefined, locked: true } as Character));
    expect(again.spells).toHaveLength(1);
    expect(again.spells[0]).toMatchObject({ srdId: '2014:sleep', ownId: 'sleep', edition: '2014', source: 'Wizard' });
    const back = switchVersion(c2, old.id, spell(c2, 'sleep'));
    expect(back.spells[0]).toMatchObject({ srdId: 'sleep', source: 'Wizard' });
    expect(back.spells[0].edition ?? back.spells[0].ownId).toBeUndefined();
  });

  it('ends concentration when the other version has none', () => {
    let c = addSpell(hero(), srdSpell(spell(hero(), 'sleep')));
    c = { ...c, spellcasting: { ...c.spellcasting, concentration: 'Sleep' } };
    expect(switchVersion(c, c.spells[0].id, spell(c, '2014:sleep')).spellcasting.concentration).toBe('');
  });

  it('lets a 2024 character take the 2014 Grappler, and gives everything back', () => {
    const c = { ...hero(), locked: true };
    const both = findFeats(c, { q: 'grappler', type: null, book: null, fits: false }).map((r) => r.feat);
    expect(both.map((f) => f.edition)).toEqual([undefined, '2014']);
    const n = addFeat(c, both[1], newPicked(), 'f1');
    expect(n.features.find((f) => f.id === 'f1')).toMatchObject({ name: 'Grappler', edition: '2014' });
    expect(removeFeat(n, 'f1').features).toEqual(c.features);
  });

  it('gives a 2014 character the 2024 feats with their own rules', () => {
    const c = { ...hero('2014'), locked: true };
    const alert = allFeats(c).find((f) => f.name === 'Alert' && f.edition === '2024')!;
    const n = repairLevels(addFeat(c, alert, newPicked(), 'f1'));
    expect(n.features.find((f) => f.id === 'f1')?.edition).toBe('2024');
    expect(allFeats(c).some((f) => f.id.startsWith('2024:style:'))).toBe(true);
    const mi = allFeats(c).find((f) => f.name === 'Magic Initiate' && f.edition)!;
    expect(mi).toBeDefined();
  });

  it('adds items of the other edition that work', () => {
    const c = hero(), srd = everyVersion(c);
    const belt = srd.gear.find((g) => g.edition && /gauntlets of ogre power/i.test(g.name));
    const id = belt?.id ?? guestRules(c).gear.find((g) => g.extra?.modifiers?.length)!.id;
    const n = addSrdItem(c, srd, id, 1, {});
    expect(n.items[0]).toMatchObject({ srdId: id, edition: '2014' });
    if (belt) expect(abilityScore({ ...n, items: n.items.map((i) => ({ ...i, equipped: true, attuned: true })) }, 'str')).toBe(19);
    const blade = guestRules(c).gear.find((g) => g.magic?.bases?.includes('longsword'))!;
    const armed = addSrdItem(c, srd, blade.id, 1, { base: 'longsword' });
    expect(attackDamage(armed, armed.attacks[0].id)).toMatch(/1d8/);
    expect(armed.items[0].weapon?.mastery).toBe('Sap');
  });

  it('offers creatures and summons of both', () => {
    const c = hero();
    const rows = rowsOf(findMonsters('2024', { q: 'goblin' }, true), creatures('2024', true)).map((r) => [r.x.name, r.x.edition]);
    expect(rows).toContainEqual(['Goblin', '2014']);
    const wolves = versionsOf(findMonsters('2024', { q: 'wolf' }, true).find((m) => m.name === 'Wolf')!, creatures('2024', true));
    expect(wolves.map((m) => m.edition)).toEqual([undefined, '2014']);
    expect(fromMonster(wolves[1], 'companion')).toMatchObject({ srdId: 'wolf', edition: '2014' });
    const steed = { ...summonSpells('2014').find((s) => s.id === 'find-steed')!, edition: '2014' as const };
    expect(summon(c, steed, 2, 'warhorse', 'Fey')).toMatchObject({ edition: '2014', block: { type: 'fey' } });
  });

  it('makes guests at home when a blank sheet changes its rules', () => {
    const c = addSpell(hero(), srdSpell(spell(hero(), '2014:sleep')));
    const n = followEdition(c, '2014');
    expect(n.spells[0].srdId).toBe('sleep');
    expect(n.spells[0].edition ?? n.spells[0].ownId).toBeUndefined();
  });
});
