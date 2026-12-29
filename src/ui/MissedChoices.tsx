import { useState } from 'react';
import { missedFeats, pickMissedFeat, type MissedFeat } from '../lib/bookFeats';
import { choiceOptions, missedAsk, missedCantrips, missedChoices, missedExpertise, pickMissed, pickMissedExpertise, pickMissedLessons, type MissedChoice } from '../lib/levelup';
import { askIssues, noAnswers, raiseIssues } from '../lib/featPicks';
import { cleanFeatPick, featPickIssues, missedLessons, newFeatPick } from '../lib/originFeat';
import { SKILLS } from '../lib/rules';
import { idRules, nameHere } from '../lib/editions';
import type { Character, Feature } from '../lib/types';
import { FeatAsk, RaisePick } from './create/FeatAsk';
import { ChipPick } from './create/parts';
import { OriginFeatPick } from './levelup/OriginFeatPick';
import { Section } from './fields';
import type { Replace } from './types';

/** Choices an older sheet still has to make, because Level up didn't ask for them before v1.102. */
export function MissedChoices({ c, replace }: { c: Character; replace: Replace }) {
  const missed = missedChoices(c);
  const expertise = missedExpertise(c);
  const lessons = missedLessons(c);
  const feats = missedFeats(c);
  if (!missed.length && !expertise && !lessons && !feats.length) return null;
  return (
    <Section title="Choices to make">
      <p className="hint">The app didn’t ask for these before. Pick them once and they’re added to your sheet.</p>
      {feats.map((m) => <LateFeat key={m.feature.id} c={c} m={m} replace={replace} />)}
      {missed.map((m) => <One key={`${m.cls.id}-${m.choice.id}-${m.count}`} c={c} m={m} replace={replace} />)}
      {expertise && <Expertise c={c} count={expertise.count} options={expertise.options} replace={replace} />}
      {lessons && <Lessons key={lessons.id} c={c} invocation={lessons} replace={replace} />}
    </Section>
  );
}

/** A feat whose book asks for more than it did when the feat was taken. */
function LateFeat({ c, m, replace }: { c: Character; m: MissedFeat; replace: Replace }) {
  const [answers, setAnswers] = useState(noAnswers());
  const issues = askIssues(c, m.ask, answers, undefined, c.abilities);
  return (
    <div className="missed">
      <p className="label-caps">{m.feature.name}</p>
      <FeatAsk c={c} ask={m.ask} answers={answers} scores={c.abilities} onChange={setAnswers} />
      {issues.length ? <p className="hint">{issues[0]}</p> : <button type="button" className="primary" onClick={() => replace(pickMissedFeat(c, m, answers))}>Add to sheet</button>}
    </div>
  );
}

function One({ c, m, replace }: { c: Character; m: MissedChoice; replace: Replace }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [spells, setSpells] = useState<string[]>([]);
  const [answers, setAnswers] = useState(noAnswers());
  const ask = missedAsk(m, picked);
  const info = (o: string) => m.choice.options?.find((x) => x.name === o)?.desc ?? '';
  const extra = missedCantrips(c, m, picked);
  const ready = picked.length === m.count && !(ask && (raiseIssues(c, ask, answers, c.abilities).length || askIssues(c, ask, answers, undefined, c.abilities).length)) && (!extra || spells.length === Math.min(extra.count, extra.options.length));
  return (
    <div className="missed">
      <ChipPick label={`${m.choice.label} (${m.cls.name})`} count={m.count} options={choiceOptions(c, m.choice)} selected={picked}
        onChange={(v) => { setPicked(v); setSpells([]); setAnswers(noAnswers()); }} detail={m.choice.kind === 'option' ? (o) => <p className="rule-text">{info(o)}</p> : undefined} />
      {extra && <ChipPick label="Cantrips" count={extra.count} options={extra.options} selected={spells} onChange={setSpells}
        name={(id) => { const s = idRules(c).spells.find((x) => x.id === id); return s ? nameHere(s) : id; }} />}
      {ask && <><RaisePick c={c} ask={ask} answers={answers} scores={c.abilities} onChange={setAnswers} /><FeatAsk c={c} ask={ask} answers={answers} scores={c.abilities} onChange={setAnswers} /></>}
      {ready && <button type="button" className="primary" onClick={() => replace(pickMissed(c, m, picked, spells, answers))}>Add to sheet</button>}
    </div>
  );
}

function Expertise({ c, count, options, replace }: { c: Character; count: number; options: string[]; replace: Replace }) {
  const [picked, setPicked] = useState<string[]>([]);
  return (
    <div className="missed">
      <ChipPick label="Expertise (Ranger)" count={count} options={options} selected={picked} onChange={setPicked}
        name={(id) => SKILLS.find((s) => s.id === id)?.name ?? id} hint="Double your proficiency bonus for this skill." />
      {picked.length === count && <button type="button" className="primary" onClick={() => replace(pickMissedExpertise(c, picked))}>Add to sheet</button>}
    </div>
  );
}

function Lessons({ c, invocation, replace }: { c: Character; invocation: Feature; replace: Replace }) {
  const [pick, setPick] = useState(newFeatPick());
  const ready = !!pick.featId && !featPickIssues(c, pick).length;
  return (
    <div className="missed">
      <OriginFeatPick c={c} pick={pick} onChange={(p) => setPick(cleanFeatPick(c, p))} />
      {ready && <button type="button" className="primary" onClick={() => replace(pickMissedLessons(c, invocation.id, pick))}>Add to sheet</button>}
    </div>
  );
}
