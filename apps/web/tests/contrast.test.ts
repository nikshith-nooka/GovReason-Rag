import { describe, it, expect } from 'vitest';
import { PALETTE } from '../tailwind.config.mjs';

// WCAG 2.x contrast of the text and fill pairs the screens use, in both modes (AA: 4.5 for text).
const S = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

type Mode = 'light' | 'dark';
const SCALE: Record<string, keyof typeof PALETTE.light> = { slate: 'neutral', blue: 'accent', red: 'danger', emerald: 'ok', amber: 'warn' };
const color = (mode: Mode, name: string) => {
  if (name === 'white') return PALETTE[mode].surface;
  const [scale, step] = name.split('-');
  return (PALETTE[mode][SCALE[scale]] as string[])[S.indexOf(Number(step))];
};

// [text, background] pairs used on the screens (class names as written in src/).
const PAIRS: [string, string][] = [
  ...['slate-600', 'slate-700', 'slate-900'].flatMap(t => [[t, 'white'], [t, 'slate-50'], [t, 'slate-100']] as [string, string][]),
  ...['blue-600', 'blue-700'].flatMap(t => [[t, 'white'], [t, 'slate-50'], [t, 'blue-50']] as [string, string][]),
  ['white', 'blue-600'], ['white', 'blue-700'],
  ...['red-600', 'red-700'].flatMap(t => [[t, 'white'], [t, 'red-50']] as [string, string][]),
  ...['emerald-600', 'emerald-700'].flatMap(t => [[t, 'white'], [t, 'emerald-50']] as [string, string][]),
  ...['amber-700', 'amber-800'].flatMap(t => [[t, 'white'], [t, 'amber-50'], [t, 'amber-100']] as [string, string][]),
];

describe('Ledger GovReason palette meets WCAG AA', () => {
  for (const mode of ['light', 'dark'] as Mode[]) {
    it(`${mode}: every text pair is at least 4.5:1`, () => {
      const failing = PAIRS.map(([t, b]) => [`${t} on ${b}`, ratio(color(mode, t), color(mode, b))] as const).filter(([, r]) => r < 4.5);
      expect(failing.map(([n, r]) => `${n} ${r.toFixed(2)}`)).toEqual([]);
    });
  }
  it('uses the GovReason accent and the shared error colours', () => {
    expect([PALETTE.light.accent[6], PALETTE.dark.accent[6]]).toEqual(['#3A4AA8', '#7F8BD3']);
    expect([PALETTE.light.danger[6], PALETTE.dark.danger[6]]).toEqual(['#B42318', '#FF8A7A']);
    expect([PALETTE.light.neutral[0], PALETTE.light.surface, PALETTE.dark.neutral[0], PALETTE.dark.surface]).toEqual(['#F7F7F5', '#FFFFFF', '#111317', '#181B20']);
  });
});
