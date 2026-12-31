# Monte Kov — agent instructions

Website of Monte Kov, Danilovgrad (fences, gates, wrought-iron furniture): a portfolio of the firm's real work. Copy is Montenegrin Latin with correct č ć š ž đ. Next.js App Router, TypeScript, plain CSS, GSAP, Lenis, Three.js. No backend.
Page: a scroll-through 3D gate entrance (the one the first website had) → four kinds of work → 3D swipe gallery (all photos at once on request) → white house model toured by scrolling → how to order → inquiry. The 3D Gate Studio lives in its own repository, `monte-kov-studio`; don't bring it back here.

## Design
- A light, clean gallery for black iron: warm paper, ink and one ember accent. Professional and calm; the firm's photographs stay the proof.
- 3D is the gate entrance and, lower down, the house model; photographs carry the rest. Nothing in 3D is pressed, clicked or follows the mouse (the owner asked for this): scrolling moves the entrance and the house tour; the house has nothing to click. The gallery ring is swiped, dragged or stepped with arrows.
- Colour and type tokens are in `app/styles/base.css`. Cormorant Garamond headlines, Manrope body, self-hosted.
- Must hold at 390, 768 and 1440 px, and on a phone on its side (667×375), without sideways scroll, by keyboard and with reduced motion. Content never depends on animation.
- The entrance and the house are illustrations, labelled as such; never present them as the firm's work.
- Keep it smooth: animate `transform` and `opacity` only, avoid animated filters and backdrop blur, and build GPU resources (`prepare`) before a scene is first shown.

## No invented facts
- Never invent projects, locations, prices, testimonials, years of experience, certifications, contacts or capabilities.
- Gallery photographs are the firm's own, used with its permission. Describe only what is visible in them.
- Strip metadata (GPS) from any new photograph.
- Store no customer data or secrets, and never claim something was sent when it wasn't.

## Where things live
- `app/page.tsx` section order · `app/layout.tsx` title and search data · `app/styles/` one file per area
- `components/`: `Loader` (loading screen), `Header`, `Entrance`, `Services` (four kinds of work), `Gallery` and `Flow` (the ring), `Yard` (house tour), `Order`, `Viewer`, `Inquiry` (also joins the sections), `Footer`, `Brand`, `Motion`
- `lib/entrance/` gate entrance: `entrance` (camera and timing), `forge`, `masonry`, `kit`, `use-entrance`; stills and textures in `public/showroom/`
- `lib/yard/` house model: `house`, `ironwork`, `iron` shapes, render `kit`, `scene` · `lib/use-scene.ts` scene loop · `lib/motion.ts` scrolling and view-transition morphs
- `lib/works.ts` gallery list · `lib/company.ts` contacts · `public/work/` gallery images · `public/showroom/` entrance stills and textures 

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
