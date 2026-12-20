// The screens table (src/lib/pages.ts), the Worker's list (cloudflare/routes.js), the sitemap and the built pages agree.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { PAGES, PATHS, SITE } from '../src/lib/pages';
import { APP_PATHS, isAppPath } from '../cloudflare/routes.js';

const sitemap = readFileSync(new URL('../public/sitemap.xml', import.meta.url), 'utf8');

describe('routes', () => {
  it('the Worker serves exactly the screens the app has', () => {
    expect([...APP_PATHS].sort()).toEqual([...PATHS].sort());
  });
  it('the sitemap lists exactly those screens', () => {
    const locs = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m => m[1].replace(SITE, '') || '/');
    expect(locs.sort()).toEqual([...PATHS].sort());
    expect(sitemap).toMatch(/^<\?xml version="1.0" encoding="UTF-8"\?>\n<urlset xmlns="http:\/\/www.sitemaps.org\/schemas\/sitemap\/0.9">/);
  });
  it('every screen has a page folder, a title and a description', () => {
    for (const p of PATHS) {
      if (p !== '/') expect(readFileSync(new URL(`../src/app${p}/layout.tsx`, import.meta.url), 'utf8')).toContain(`meta("${p}")`);
      expect(PAGES[p].title.length).toBeGreaterThan(2);
      expect(PAGES[p].description.length).toBeGreaterThan(30);
    }
  });
  it('anything else is not a screen, including the old admin and evaluation pages', () => {
    for (const p of ['/admin', '/login', '/evaluation', '/no-such-page', '/about/x', '/api/x']) expect(isAppPath(p), p).toBe(false);
    expect(isAppPath('/about/')).toBe(true);
  });
});
