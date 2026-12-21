/** @type {import('tailwindcss').Config} */
import plugin from 'tailwindcss/plugin.js';

// GovReason pastel theme (Fluent-style redesign, issue #31): warm white, charcoal text, a violet accent and four pastels
// (lavender, lilac, blush, peach) for the bento cards. Each scale has a light and a dark version; the dark one runs the
// other way (50 is darkest), so `bg-blue-600 text-white` is an accent button with light text in light mode and dark text
// in dark mode. Old Tailwind colour names point at these scales: slate/gray = neutral, blue/indigo/purple = accent,
// red/rose = danger, green/emerald = ok, yellow/amber/orange = warn, white = card surface, snow = fixed white.
// tests/contrast.test.ts checks the pairs the screens use against WCAG AA in both modes, the gradient button included.
const S = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
export const PALETTE = {
  light: {
    neutral: ['#FBFAF8', '#F4F2EF', '#E9E6E1', '#D6D2CC', '#6E6A75', '#625E69', '#524E5A', '#3B3842', '#2A2730', '#1E1B22', '#121016'],
    accent: ['#F6F2FF', '#F0E9FF', '#E5D5FF', '#CDB8F4', '#8C6AD8', '#6A3FCF', '#6A3FCF', '#5A31B8', '#47268F', '#321B66', '#1F1040'],
    danger: ['#FCE9E6', '#F9D5CF', '#F2B1A7', '#E8877A', '#C8402F', '#B42318', '#B42318', '#96190F', '#7A150D', '#5E110B', '#3A0A06'],
    ok: ['#E8F4E9', '#D1EAD3', '#A7D6AB', '#72BC78', '#3D8F44', '#2E7D32', '#2E7D32', '#23652A', '#1C5021', '#153D19', '#0B220E'],
    warn: ['#FDF5E2', '#FAE9C0', '#F4D488', '#EABA4D', '#B8780A', '#9A5B00', '#8A5200', '#734405', '#5E3807', '#482B07', '#2B1903'],
    surface: '#FFFFFF',
    // Bento pastels (backgrounds only; text on them is neutral-600 or darker, checked in the contrast test).
    pastel: { lavender: '#F0E9FF', lilac: '#E5D5FF', blush: '#F9DFE8', peach: '#F7E7D8' },
  },
  dark: {
    neutral: ['#121016', '#1C1A22', '#29262F', '#3A3641', '#9A95A3', '#A6A1AE', '#B0ABB8', '#C9C5CF', '#DEDBE2', '#F0EEF3', '#F8F7FA'],
    accent: ['#1D1830', '#251E3D', '#342A57', '#4A3D7A', '#9C84E6', '#B29CF0', '#B29CF0', '#C6B5F5', '#DACFF9', '#ECE6FC', '#F6F2FE'],
    danger: ['#401C18', '#4E221D', '#6A2E27', '#8F3E33', '#F07A6A', '#FF8A7A', '#FF8A7A', '#FFA396', '#FFC0B6', '#FFDCD6', '#FFEEEB'],
    ok: ['#14261A', '#1A3322', '#22472D', '#2F6A3E', '#4FB466', '#59C25F', '#59C25F', '#7AD07F', '#A0DFA3', '#C7EEC9', '#E4F7E5'],
    warn: ['#2E2208', '#3B2C0B', '#553F0F', '#7A5A14', '#E0A52A', '#F2B84A', '#F2B84A', '#F6C970', '#F9DA9A', '#FCEBC6', '#FEF6E4'],
    surface: '#1A1820',
    pastel: { lavender: '#221C33', lilac: '#2B2245', blush: '#2F1E2A', peach: '#2E241C' },
  },
};
// The gradient pill (Ask GovReason, primary actions): the same in both modes, with white text. Every stop keeps white
// text at 4.5:1 or more (tests/contrast.test.ts).
export const GRADIENT = ['#8A4FC8', '#6A3FCF', '#5A44C8'];

const ALIASES = {
  neutral: ['slate', 'gray', 'zinc', 'neutral', 'stone'],
  accent: ['blue', 'indigo', 'cyan', 'teal', 'sky', 'purple', 'violet', 'accent'],
  danger: ['red', 'rose', 'pink', 'danger'],
  ok: ['green', 'emerald', 'lime', 'ok'],
  warn: ['yellow', 'amber', 'orange', 'warn'],
};

const channels = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)).join(' ');
const rgb = name => `rgb(var(--${name}) / <alpha-value>)`;
const vars = mode => {
  const out = { '--surface': channels(PALETTE[mode].surface) };
  for (const [name, hex] of Object.entries(PALETTE[mode].pastel)) out[`--${name}`] = channels(hex);
  for (const scale of Object.keys(ALIASES)) PALETTE[mode][scale].forEach((hex, i) => (out[`--${scale}-${S[i]}`] = channels(hex)));
  return out;
};

const colors = { transparent: 'transparent', current: 'currentColor', inherit: 'inherit', black: '#000', white: rgb('surface'), snow: '#fff' };
for (const name of Object.keys(PALETTE.light.pastel)) colors[name] = rgb(name);
for (const [scale, names] of Object.entries(ALIASES)) {
  const shades = Object.fromEntries(S.map(s => [s, rgb(`${scale}-${s}`)]));
  for (const n of names) colors[n] = shades;
}

export default {
  content: ['./src/**/*.{ts,tsx}'],
  darkMode: 'class',
  theme: {
    colors,
    extend: {
      // Geist (self-hosted, OFL) with a size-adjusted Arial fallback (globals.css) so the swap does not move the layout.
      fontFamily: {
        sans: ['"Geist Variable"', '"Geist Fallback"', 'system-ui', 'sans-serif'],
        display: ['"Geist Variable"', '"Geist Fallback"', 'system-ui', 'sans-serif'],
        serif: ['"Geist Variable"', '"Geist Fallback"', 'system-ui', 'sans-serif'],
        mono: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      // Softer corners everywhere (cards 24-28px, fields 12-14px), and very light shadows.
      borderRadius: { md: '0.625rem', lg: '0.875rem', xl: '1rem', '2xl': '1.25rem', '3xl': '1.75rem' },
      boxShadow: {
        xs: '0 1px 2px rgb(40 24 80 / 0.04)',
        sm: '0 1px 2px rgb(40 24 80 / 0.04), 0 2px 8px rgb(40 24 80 / 0.04)',
        DEFAULT: '0 2px 6px rgb(40 24 80 / 0.05), 0 8px 24px rgb(40 24 80 / 0.05)',
        md: '0 4px 12px rgb(40 24 80 / 0.06), 0 12px 32px rgb(40 24 80 / 0.06)',
        lg: '0 8px 24px rgb(40 24 80 / 0.08), 0 24px 48px rgb(40 24 80 / 0.08)',
        glow: '0 6px 20px rgb(106 63 207 / 0.28)',
      },
      backgroundImage: { grad: `linear-gradient(100deg, ${GRADIENT.join(', ')})` },
    },
  },
  plugins: [plugin(({ addBase }) => addBase({ ':root, .light': vars('light'), '.dark': vars('dark'), '.dark .light': vars('light') }))],
};
