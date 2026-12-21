// Serves the static site and the API. Cloudflare serves existing files itself and calls this Worker for /api/*
// and for anything that matched no file.
import SCHEMES from './schemes.txt';
import HEADERS from './headers.json';
import { isAppPath } from './routes.js';
import { createApi, HttpError } from './api.js';
import { createExtras } from './extras.js';

// Parsed once per Worker instance, at start-up (not per request).
const api = createApi(JSON.parse(SCHEMES));
const extras = createExtras(api);
const ORIGINS = new Set(['https://govreason.nikshith.cv']);

function json(status, body, request) {
  const headers = { ...HEADERS, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
  const origin = request.headers.get('Origin');
  if (origin && ORIGINS.has(origin)) Object.assign(headers, { 'Access-Control-Allow-Origin': origin, Vary: 'Origin' });
  return new Response(JSON.stringify(body), { status, headers });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      const origin = request.headers.get('Origin');
      if (request.method === 'OPTIONS') {
        if (!origin || !ORIGINS.has(origin)) return new Response(null, { status: 403, headers: HEADERS });
        return new Response(null, { status: 204, headers: { ...HEADERS, 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'GET, POST', 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Max-Age': '600', Vary: 'Origin' } });
      }
      // A browser on another site may not post to the API.
      if (request.method === 'POST' && origin && !ORIGINS.has(origin) && origin !== url.origin) return json(403, { detail: 'Origin not allowed.' }, request);
      try {
        const [status, body] = (await extras.handle(request)) ?? await api.handle(request);
        return json(status, body, request);
      } catch (e) {
        if (e instanceof HttpError) return json(e.status, { detail: e.detail }, request);
        console.error(e);
        return json(500, { detail: 'Internal error.' }, request);
      }
    }
    // A missing file must be a 404, not the app's page.
    if (/\.[^/]*$/.test(url.pathname)) return new Response('Not found', { status: 404, headers: HEADERS });
    if (isAppPath(url.pathname)) return env.ASSETS.fetch(request);
    // An unknown address: the app's not-found page with a real 404 status, never cached.
    // '/404' (not '/404.html': the asset server redirects .html addresses to the bare path).
    const page = await env.ASSETS.fetch(new Request(new URL('/404', url), request));
    const headers = new Headers(page.headers);
    headers.set('Cache-Control', 'no-store, no-transform');
    headers.set('Content-Type', 'text/html; charset=utf-8');
    return new Response(page.body, { status: 404, headers });
  },
};
