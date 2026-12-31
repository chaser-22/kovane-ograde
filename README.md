# Monte Kov

The website of Monte Kov, Danilovgrad (fences, gates and wrought-iron furniture), in Montenegrin: a portfolio of the firm's work that opens by scrolling through a 3D gate, shows the four kinds of work, a 3D swipe gallery and a house tour and ends with an inquiry the visitor sends by e-mail or copies. The 3D Gate Studio is a separate project, `monte-kov-studio`.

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

A loading screen with the badge (`components/Loader.tsx`) stays until the entrance is ready (about a second, four at most), then the headline rises line by line. Scrolling swings the gate open and walks through it to the house (`components/Entrance.tsx`, camera and timing in `lib/entrance/entrance.ts`). Reduced motion and browsers without WebGL get a still picture of the same view; the stills in `public/showroom/` match the first 3D frame.

## The four kinds of work

`components/Services.tsx` shows each kind of work large; the pictures and words come from `categories` in `lib/works.ts`.

## The gallery

The photographs turn as a ring in depth (`components/Flow.tsx`): swipe, drag, the arrows or the keyboard bring the next one to the front, and tapping it opens it full screen. "Sve fotografije odjednom" lays them all out as a grid instead.

## The house tour

A white model house carries a gate, fences, a balcony, stairs and terrace furniture (`lib/yard/`). Scrolling carries the camera from one kind of work to the next and colours it; there is nothing to click. The stops are the `poses` in `lib/yard/scene.ts`. Reduced motion shows the whole house standing still with every kind listed. There are no model or texture downloads.

## Other edits

- **Contact details:** `lib/company.ts`. The share image `app/opengraph-image.png` is a photograph with the logo.
- **Title and description:** `app/layout.tsx`.

## Assets

Photographs and logo are the firm's, taken from its Instagram page with permission; replace them with original files when available, as those on Instagram are compressed. Three.js is MIT licensed; GSAP and Lenis are used under their own licences.
