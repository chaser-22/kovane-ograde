# Monte Kov

The website of Monte Kov, Danilovgrad (fences, gates and wrought-iron furniture), in Montenegrin: a portfolio of the firm's work with an interactive 3D opening, a 3D house tour, the photographs on a swinging rail and an inquiry the visitor sends by e-mail or copies. The 3D Gate Studio is a separate project, `monte-kov-studio`.

## Develop locally

Use Node.js 22.13+ on the 22.x release line, or Node.js 24 and later, with npm.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Checks: `npm run typecheck`, `npm run lint`, `npm run build`.

## Add or change photographs

1. Save the picture as WebP in `public/work/<id>.webp`, long side about 1600 px, with its metadata removed.
2. Add a line to `lib/works.ts`: id, category (`kapije`, `ograde`, `stepenista`, `namjestaj`), pixel width and height, and a short description of what is visible.

The list's order is the gallery's order; the first 12 show before "Prikažite još". Category cover photos are set in the same file. ## The 3D opening

Scrolling forges, cools and opens a gate between two stone pillars (`lib/forge/gate.ts`), then opens a circle onto `public/hero/01.webp`. Timing, camera and lighting are in `lib/forge/scene.ts`; captions in `components/Forge.tsx`. Visitors who prefer reduced motion, or without WebGL, get that photograph and the headline instead.

## The house tour

A model house carries a gate, fences, a balcony, stairs and terrace furniture (`lib/yard/`). Camera positions are the `poses` in `lib/yard/scene.ts`, the three times of day are `hours`, and the words are in `components/Yard.tsx`, which shows real photographs beside each part. All surfaces are drawn in code, so there are no model or texture downloads.

## Other edits

- **Contact details:** `lib/company.ts`. The share image `app/opengraph-image.png` is a photograph with the logo.
- **Title and description:** `app/layout.tsx`.

## Assets

Photographs and logo are the firm's, taken from its Instagram page with permission; replace them with original files when available, as those on Instagram are compressed. Three.js is MIT licensed; GSAP and Lenis are used under their own licences.
