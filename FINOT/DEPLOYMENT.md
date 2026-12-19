# Finot Initiative — 2026 Admissions Experience

## GitHub Pages 404 fix for `nt-12354.github.io/FINOT/`

That 404 is GitHub saying that the published Pages site for the `FINOT` repository does not contain `index.html`. It is not an in-app routing error; this experience uses hash stage URLs, so it does not need a server rewrite rule.

Use one of these publishing methods:

1. **GitHub Actions (recommended).** Commit and push this project to the repository named `FINOT`, including `.github/workflows/deploy-pages.yml`. In GitHub, open **Settings → Pages → Build and deployment → Source** and choose **GitHub Actions**. Push to `main` (or run the workflow manually). The workflow runs `npm ci`, builds with `--base=./`, and publishes `dist/`.
2. **Branch `/docs` folder.** A relative-path production copy has already been generated in `docs/`. Commit and push it, then go to **Settings → Pages → Source → Deploy from a branch**, choose your default branch and the `/docs` folder, and save. The site will be available at `https://nt-12354.github.io/FINOT/`.
3. If the repository is not actually named `FINOT`, either rename it to `FINOT` or use the Actions/relative build in `docs/`; relative paths make the artifact work from any project subpath.

After publishing, hard-refresh with Ctrl/Cmd+Shift+R. GitHub Pages is static hosting, so the deployed Pages site uses the built-in one-way hash verification and browser PDF fallback. The Express server, HTTP-only sessions, rate limiting, and server-generated PDF require a Node host as described below.

## Production architecture

The authoritative experience is the Express service in `server.mjs`. It serves the built Vite application from `dist/` and provides:

- `POST /api/access` — full-name-only verification against `server/applicants.json`
- `GET /api/session` — restores a verified refresh/back-navigation session
- `POST /api/reveal` — marks the session as revealed and returns the personalized letter
- `GET /api/letter.pdf` — generates the personalized PDF only after reveal
- `POST /api/exit` — destroys the HTTP-only session

The roster contains exactly the 11 supplied names. Names are normalized with Unicode NFC, trimmed, and internal whitespace is collapsed before case-insensitive matching. There is no father-name field, no email field, and no other identity input.

## Run the real backend

Use Node.js 20.19+ or 22.12+.

```bash
npm ci
npm run build
NODE_ENV=production PORT=3000 HOST=127.0.0.1 node server.mjs
```

Put HTTPS termination (Caddy, nginx, or a managed load balancer) in front of `127.0.0.1:3000`. Forward `X-Forwarded-For` and set `TRUST_PROXY=1` when the proxy is on the same host. The access endpoint allows 12 attempts per IP per 10 minutes; PDF generation allows 30 per 10 minutes. Sessions are random 256-bit tokens, HTTP-only, `SameSite=Strict`, and expire after 20 minutes. No applicant data is written to browser storage.

Full-name matching alone is not strong authentication. The design intentionally follows the requested simple applicant link, but for stronger privacy in production, add an institutional SSO or one-time access-code layer before `/api/access` and keep the service behind HTTPS.

## Static preview fallback

The hosted build can also be opened as a static site. In that mode, `src/admissions.ts` uses precomputed one-way SHA-256 verifiers from `src/rosterHashes.ts`; it does not contain the plaintext roster. The personalized PDF is generated in the browser with jsPDF. Run the Express service for the required server-side roster, rate limiting, protected session, and server-generated PDF.

If a hosting platform runs only `npm run build` and serves `dist/index.html`, the static fallback remains fully walkable. For the privacy model requested in the brief, deploy `server.mjs` as the web process rather than publishing only `dist/`.

## Supplied assets

The original uploaded binaries were not present in the implementation workspace. The project therefore contains local recreations:

- `public/finot.svg` — vector version of the head/profile puzzle emblem, used in the header, suspense scene, celebration, letter, and PDF.
- `public/umbrella.svg` — vector interpretation of the supplied colorful puzzle-umbrella / NEHEMIAH emblem, used in the identification story panel and letter masthead.
- `public/community.jpg` — a locally generated recreation of the supplied outdoor coloring-session photograph.

Before final launch, replace these three files with the exact approved Finot/Nehemiah source assets using the same filenames, then rebuild and restart. The celebration uses custom Finot puzzle-piece shapes and brand colors from the supplied marks. If an official Finot confetti animation/image asset is supplied, replace `fireFinotCelebration` in `src/celebrate.ts` with that asset while preserving the reveal timing.
