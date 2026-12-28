import { post } from '../talk/ask';
import type { Run } from '../sim/run';
import type { Language } from '../talk/customers';
import { readPaper, readPlan, type CityQuestion, type Paper, type PlanAnswer, type RunFacts } from './protocol';

export const factsOf = (run: Run, night: boolean): RunFacts => ({
  free: run.free, night, timeLeft: Math.round(run.timeLeft), delivered: run.delivered, streak: run.streak, crates: run.van.crates, taka: run.taka, ...run.tally, minutes: Math.max(1, Math.round(run.elapsed / 60)),
});

/** Asks the AI what the city should do next. Null means: the simple rules choose. */
export async function askPlan(run: Run, night: boolean, language: Language): Promise<PlanAnswer | null> {
  const options = run.director.options();
  if (!options.length) return null;
  const question: CityQuestion = { wants: 'plan', language, facts: factsOf(run, night), before: run.director.history.slice(-6), options };
  return readPlan(await post('/api/city', question, 7000), options);
}

export async function askPaper(facts: RunFacts, run: Run, language: Language): Promise<Paper | null> {
  const question: CityQuestion = { wants: 'paper', language, facts, before: run.director.history.slice(-40) };
  return readPaper(await post('/api/city', question, 7000), facts);
}
