# Monte Kov

The website of Monte Kov, Danilovgrad (fences, gates and wrought-iron furniture), in Montenegrin: a portfolio of the firm's work with a gate that goes from drawing to iron, a white model house, a wall of photographs and an inquiry the visitor sends by e-mail or copies. The 3D Gate Studio is a separate project, `monte-kov-studio`.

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

The list's order is the gallery's order; the first 12 show before "Prikažite još". Category cover photos are set in the same file.

## The opening

A gate is drawn in fine lines and turns to iron; scrolling forges the second leaf, opens both and walks through to `public/hero/01.webp`. Geometry is in `lib/forge/gate.ts`, timing and camera in `lib/forge/scene.ts`, captions in `components/Hero.tsx`. Visitors who prefer reduced motion, or without WebGL, get that photograph and the headline instead.

## The house model

A white model house carries a gate, fences, a balcony, stairs and terrace furniture (`lib/yard/`). Choosing a kind of work moves the camera to it and colours it; visitors can also turn the model. Camera positions are the `poses` in `lib/yard/scene.ts` and the words are in `components/Yard.tsx`, which shows real photographs of each kind. There are no model or texture downloads.

## Other edits

- **Contact details:** `lib/company.ts`. The share image `app/opengraph-image.png` is a photograph with the logo.
- **Title and description:** `app/layout.tsx`.

## Assets

Photographs and logo are the firm's, taken from its Instagram page with permission; replace them with original files when available, as those on Instagram are compressed. Three.js is MIT licensed; GSAP and Lenis are used under their own licences.
