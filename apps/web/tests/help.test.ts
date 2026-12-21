// The help assistant on 20 questions a visitor might ask (written before measuring). null = should say "I don't know".
import { describe, expect, it } from 'vitest';
import { answerHelp, HELP } from '../src/lib/help';

const QUESTIONS: [string, string | null][] = [
  ['What is this website for?', 'what'],
  ['Is the result an official government decision?', 'official'],
  ['How does it find the right scheme for me?', 'search'],
  ['Does it use ChatGPT or some AI model?', 'llm'],
  ['How accurate are the answers?', 'accuracy'],
  ['What does "May be eligible" mean?', 'verdict'],
  ['Why does it keep saying more information needed?', 'missing'],
  ['Do you save my personal data?', 'data'],
  ['How do I create an account?', 'account'],
  ['Can I ask in Hindi?', 'language'],
  ['Does it work without internet?', 'offline'],
  ['Where do the citations come from?', 'sources'],
  ['How many schemes are covered?', 'count'],
  ['Can I compare two schemes side by side?', 'compare'],
  ['Why are the version dates all the same?', 'versions'],
  ['Which documents do I need?', 'documents'],
  ['I found a bug, how do I report it?', 'report'],
  ['How do I switch to dark mode?', 'theme'],
  ['Who made this?', 'author'],
  ['What is the capital of France?', null],
];

describe('help assistant', () => {
  it('answers about this app only, from its own text', () => {
    const got = QUESTIONS.map(([q, want]) => [q, want, answerHelp(q)?.id ?? null] as const);
    const right = got.filter(([, want, id]) => want === id).length;
    console.log(`help accuracy: ${right}/${QUESTIONS.length}`, got.filter(([, w, id]) => w !== id));
    expect(right).toBeGreaterThanOrEqual(18);
  });
  it('every answer is non-empty and every link is a site page or GitHub', () => {
    for (const e of HELP) {
      expect(e.answer.length).toBeGreaterThan(20);
      if (e.link) expect(e.link[0]).toMatch(/^\/|^https:\/\/github\.com\/nikshith-nooka\/GovReason-Rag/);
    }
  });
});
