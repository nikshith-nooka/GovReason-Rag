# Security Policy

## Supported versions

GovReason has no release tags. Only the latest commit on `main` (the one deployed to https://govreason.nikshith.cv) gets fixes.

## Reporting a vulnerability

Please **don't open a public issue or pull request** for a security problem. Report it privately with GitHub's
private vulnerability reporting: [Report a vulnerability](https://github.com/nikshith-nooka/GovReason-Rag/security/advisories/new)
(the repository's **Security** tab, then **Report a vulnerability**). Fixed problems are published as
[GitHub security advisories](https://github.com/nikshith-nooka/GovReason-Rag/security/advisories).

Include the address or API route, what you sent, and what happened. This is a student project with one maintainer:
expect a first answer within a week.

## What is in scope

- The site and its API (`/api/*`, one Cloudflare Worker). It has no accounts, stores nothing on the server and needs no secrets.
- The browser keeps only the theme choice in `localStorage` (see `/your-data`).

## What is already in place

- Headers on every response: Content-Security-Policy (`frame-ancestors 'none'`), HSTS, `X-Content-Type-Options: nosniff`,
  Referrer-Policy, Permissions-Policy.
- API input checks (types, ranges, 2,000-character question, 20 KB body); CORS only for the site's own origin.
- CI: `npm audit` and `pip-audit`, Dependabot, CodeQL, GitHub secret scanning with push protection.
