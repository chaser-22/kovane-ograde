# Monte Kov — agent instructions

Website of Monte Kov, Danilovgrad (fences, gates, wrought-iron furniture): a portfolio of the firm's real work. Copy is Montenegrin Latin with correct č ć š ž đ. Next.js App Router, TypeScript, plain CSS, GSAP, Lenis, Three.js. No backend.
Page: 3D forged gate → 3D photo ring → gallery → services → inquiry. The 3D Gate Studio lives in its own repository, `monte-kov-studio`; don't bring it back here.

## Design
- Dark forge: near-black, ember orange and bronze. Immersive and interactive, 3D where it serves the work; the firm's photographs stay the proof.
- Colour and type tokens are in `app/styles/base.css`. Cormorant Garamond headlines, Manrope body, self-hosted.
- Must hold at 390, 768 and 1440 px without sideways scroll, by keyboard and with reduced motion. Content never depends on animation.
- The 3D gate is an illustration, labelled as such; never present it as the firm's work.

## No invented facts
- Never invent projects, locations, prices, testimonials, years of experience, certifications, contacts or capabilities.
- Gallery photographs are the firm's own, used with its permission. Describe only what is visible in them.
- Strip metadata (GPS) from any new photograph.
- Store no customer data or secrets, and never claim something was sent when it wasn't.

## Where things live
- `app/page.tsx` section order · `app/layout.tsx` title and search data · `app/styles/` one file per area
- `components/`: `Header`, `Forge` (3D opening), `Ring`, `Gallery`, `Viewer`, `Services`, `Inquiry` (also joins it to Gallery), `Footer`, `Brand`, `Cursor`, `Motion`
- `lib/forge/` 3D opening: `gate` geometry, `scene` renderer · `lib/use-scene.ts` scene loop
- `lib/works.ts` gallery list · `lib/company.ts` contacts · `public/work/` gallery images · `public/hero/` large images (the first is behind the 3D gate)

## Working rules
- After code changes: `npm run typecheck` and `npm run lint`. Before a commit: `npm run build`.
- Work on a feature branch. No merge or production deploy without review.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
