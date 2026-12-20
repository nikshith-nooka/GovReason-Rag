/** @type {import('tailwindcss').Config} */
import plugin from 'tailwindcss/plugin.js';

// Ledger theme, GovReason accent (#3A4AA8 light, #7F8BD3 dark). Each scale has a light and a dark version; the dark
// one runs the other way (50 is darkest), so `bg-blue-600 text-white` is an accent button with light text in light
// mode and dark text in dark mode. Old Tailwind colour names point at these scales: slate/gray = neutral,
// blue/indigo = accent, red/rose = danger, green/emerald = ok, yellow/amber/orange = warn, white = card surface,
// snow = fixed white. tests/contrast.test.ts checks the pairs the screens use against WCAG AA in both modes.
const S = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
export const PALETTE = {
  light: {
    neutral: ['#F7F7F5', '#EFEFEC', '#E3E4E1', '#C9CBC7', '#636873', '#585D67', '#4A4F59', '#353941', '#23262C', '#16181D', '#0E0F12'],
    accent: ['#EEF0FA', '#DDE1F4', '#BCC3EA', '#939DDB', '#5E6BC2', '#3A4AA8', '#3A4AA8', '#2F3C8A', '#25306D', '#1C2452', '#11163A'],
    danger: ['#FCE9E6', '#F9D5CF', '#F2B1A7', '#E8877A', '#C8402F', '#B42318', '#B42318', '#96190F', '#7A150D', '#5E110B', '#3A0A06'],
    ok: ['#E8F4E9', '#D1EAD3', '#A7D6AB', '#72BC78', '#3D8F44', '#2E7D32', '#2E7D32', '#23652A', '#1C5021', '#153D19', '#0B220E'],
    warn: ['#FDF5E2', '#FAE9C0', '#F4D488', '#EABA4D', '#B8780A', '#9A5B00', '#8A5200', '#734405', '#5E3807', '#482B07', '#2B1903'],
    surface: '#FFFFFF',
  },
  dark: {
    neutral: ['#111317', '#1E2127', '#2A2E35', '#3A3F47', '#959BA6', '#A0A5AF', '#A9AEB8', '#C4C8CF', '#DADCE0', '#ECEDEF', '#F6F6F7'],
    accent: ['#171A2B', '#1E2238', '#2A2F4F', '#3B4270', '#6E79C4', '#7F8BD3', '#7F8BD3', '#9CA5DE', '#BAC1E8', '#D8DCF2', '#EDEFF9'],
    danger: ['#401C18', '#4E221D', '#6A2E27', '#8F3E33', '#F07A6A', '#FF8A7A', '#FF8A7A', '#FFA396', '#FFC0B6', '#FFDCD6', '#FFEEEB'],
    ok: ['#14261A', '#1A3322', '#22472D', '#2F6A3E', '#4FB466', '#59C25F', '#59C25F', '#7AD07F', '#A0DFA3', '#C7EEC9', '#E4F7E5'],
    warn: ['#2E2208', '#3B2C0B', '#553F0F', '#7A5A14', '#E0A52A', '#F2B84A', '#F2B84A', '#F6C970', '#F9DA9A', '#FCEBC6', '#FEF6E4'],
    surface: '#181B20',
  },
};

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
  for (const scale of Object.keys(ALIASES)) PALETTE[mode][scale].forEach((hex, i) => (out[`--${scale}-${S[i]}`] = channels(hex)));
  return out;
};

const colors = { transparent: 'transparent', current: 'currentColor', inherit: 'inherit', black: '#000', white: rgb('surface'), snow: '#fff' };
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
      fontFamily: {
        sans: ['"IBM Plex Sans Variable"', '"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        display: ['"IBM Plex Sans Variable"', '"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        serif: ['"IBM Plex Sans Variable"', '"IBM Plex Sans"', 'system-ui', 'sans-serif'],
        mono: ['"IBM Plex Mono"', 'ui-monospace', 'monospace'],
      },
    },
  },
  plugins: [plugin(({ addBase }) => addBase({ ':root, .light': vars('light'), '.dark': vars('dark'), '.dark .light': vars('light') }))],
};
