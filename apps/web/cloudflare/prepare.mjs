// Turns out/ (next build) into a Cloudflare Workers site in .cloudflare/ (gitignored): static files, the Worker with
// the API, the catalogue it reads, headers and the Wrangler settings. See cloudflare/README.md.
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const NAME = 'govreason';
const DOMAIN = 'nikshith.cv';
const headers = {
  'X-Content-Type-Options': 'nosniff',
  'Strict-Transport-Security': 'max-age=31536000',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  // Next.js puts its page data in inline scripts, hence 'unsafe-inline' for scripts. The page only talks to this site.
  'Content-Security-Policy': [
    "default-src 'self'", "script-src 'self' 'unsafe-inline'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:",
    "font-src 'self' data:", "connect-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; '),
};

const web = resolve(import.meta.dirname, '..');
const repo = resolve(web, '../..');
const dist = join(web, 'out');
const out = join(web, '.cloudflare');
const site = join(out, 'public');
const REVALIDATE = 'public, max-age=0, must-revalidate';
const FOREVER = 'public, max-age=31536000, immutable';

if (!existsSync(join(dist, 'index.html')) || !existsSync(join(dist, '404.html'))) throw new Error('No out/index.html or out/404.html: run `next build` first.');

rmSync(out, { recursive: true, force: true });
cpSync(dist, site, { recursive: true });

// no-transform on pages: stops Cloudflare adding its analytics script to them.
const dirs = readdirSync(site, { withFileTypes: true }).filter(d => d.isDirectory() && d.name !== '_next').map(d => d.name);
writeFileSync(join(site, '_headers'), `/*\n  Cache-Control: ${REVALIDATE}, no-transform\n`
  + Object.entries(headers).map(([k, v]) => `  ${k}: ${v}\n`).join('')
  + `\n/_next/static/*\n  ! Cache-Control\n  Cache-Control: ${FOREVER}\n`
  + dirs.map(d => `\n/${d}/*\n  ! Cache-Control\n  Cache-Control: ${REVALIDATE}\n`).join(''));

// The catalogue the API reads, minified (imported by worker.js as text and parsed once at start-up).
writeFileSync(join(out, 'schemes.txt'), JSON.stringify(JSON.parse(readFileSync(join(repo, 'data/processed/schemes.json'), 'utf8'))));
writeFileSync(join(out, 'headers.json'), JSON.stringify(headers));
for (const f of ['worker.js', 'routes.js', 'api.js']) cpSync(join(import.meta.dirname, f), join(out, f));
writeFileSync(join(out, 'wrangler.json'), JSON.stringify({
  name: `nikshith-${NAME}`,
  main: 'worker.js',
  compatibility_date: '2026-12-01',
  workers_dev: true,
  preview_urls: false,
  send_metrics: false,
  rules: [{ type: 'Text', globs: ['**/*.txt'], fallthrough: false }],
  // custom_domain makes the DNS record; the plain route makes sure the zone's wildcard route does not win.
  routes: [{ pattern: `${NAME}.${DOMAIN}`, custom_domain: true }, { pattern: `${NAME}.${DOMAIN}/*`, zone_name: DOMAIN }],
  assets: { directory: './public', binding: 'ASSETS', not_found_handling: 'none', html_handling: 'auto-trailing-slash', run_worker_first: ['/api/*'] },
}, null, 2));
console.log(`.cloudflare/ is ready for ${NAME}.${DOMAIN}.`);
