// The app's screens. Any other path that is not a file answers 404 (with the app's not-found page).
// Same list as src/lib/pages.ts and public/sitemap.xml; tests/routes.test.ts fails if they differ.
export const APP_PATHS = ['/', '/assistant', '/life-events', '/what-if', '/eligibility', '/schemes', '/timeline', '/compare', '/evidence', '/dashboard', '/about', '/your-data'];

/** Is this path one of the screens? A trailing slash is allowed. */
export const isAppPath = path => APP_PATHS.includes(path.length > 1 ? path.replace(/\/+$/, '') : path);
