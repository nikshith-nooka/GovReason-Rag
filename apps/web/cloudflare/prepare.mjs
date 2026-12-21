// Turns out/ (next build) into a Cloudflare Workers site in .cloudflare/ (gitignored): static files, the Worker with
// the API, the catalogue it reads, headers and the Wrangler settings. See cloudflare/README.md.
import { cpSync, existsSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { createHash } from 'node:crypto';

const NAME = 'govreason';
const DOMAIN = 'nikshith.cv';
const headers = {
  'X-Content-Type-Options': 'nosniff',
  'Strict-Transport-Security': 'max-age=31536000',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  // No 'unsafe-inline': each page gets the hashes of its own inline scripts and style attributes (see csp() below).
  'Content-Security-Policy': csp([], []),
};

// Next.js puts page data in inline <script>s, different on every page, and next/image writes style="color:transparent".
function csp(scripts, styles) {
  return [
    "default-src 'self'", `script-src 'self'${scripts.map(h => ` '${h}'`).join('')}`,
    `style-src 'self'${styles.length ? " 'unsafe-hashes'" : ''}${styles.map(h => ` '${h}'`).join('')}`, "img-src 'self' data:",
    "font-src 'self' data:", "connect-src 'self'", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'none'",
  ].join('; ');
}
const sha = text => `sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}`;
const unescapeAttr = v => v.replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
function pageCsp(html) {
  const scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(m => sha(m[1]));
  const styles = [...html.matchAll(/\sstyle="([^"]*)"/g)].map(m => sha(unescapeAttr(m[1])));
  return csp([...new Set(scripts)], [...new Set(styles)]);
}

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
  + Object.entries(headers).filter(([k]) => k !== 'Content-Security-Policy').map(([k, v]) => `  ${k}: ${v}\n`).join('')
  + `\n/_next/static/*\n  ! Cache-Control\n  Cache-Control: ${FOREVER}\n`
  + dirs.map(d => `\n/${d}/*\n  ! Cache-Control\n  Cache-Control: ${REVALIDATE}\n`).join('')
  // Each page's own CSP. Files get none (a CSP only matters on documents); the API sends the strict one (headers.json).
  + readdirSync(site, { recursive: true }).filter(f => f.endsWith('.html')).map(f => {
    const path = '/' + relative(site, join(site, f)).replace(/\\/g, '/').replace(/(^|\/)index\.html$/, '$1').replace(/\.html$/, '');
    return `\n${path}\n  Content-Security-Policy: ${pageCsp(readFileSync(join(site, f), 'utf8'))}\n`;
  }).join(''));

// The catalogue the API reads, minified (imported by worker.js as text and parsed once at start-up).
writeFileSync(join(out, 'schemes.txt'), JSON.stringify(JSON.parse(readFileSync(join(repo, 'data/processed/schemes.json'), 'utf8'))));
writeFileSync(join(out, 'headers.json'), JSON.stringify(headers));
for (const f of ['worker.js', 'routes.js', 'api.js', 'extras.js', 'indic.js']) cpSync(join(import.meta.dirname, f), join(out, f));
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
