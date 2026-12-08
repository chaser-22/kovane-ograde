# Monte Kov

The website of Monte Kov, Danilovgrad (fences, gates and wrought-iron furniture), in Montenegrin. It is built around one idea, **Beyond the Gate**: a gate that opens as you scroll, the firm's services, three design concepts, the path from sketch to steel, a Gate Studio and an inquiry the visitor sends by e-mail or copies.

## Develop locally

Use Node.js 22.13+ on the 22.x release line, or Node.js 24 and later, with npm.

```sh
npm ci
npm run dev
```

Open http://localhost:3000.

```sh
npm run typecheck
npm run lint
npm run build
npm start
```

## Page order and where to edit

`app/page.tsx` lists the sections in order. Styles live in `app/styles/`, with colour and type tokens in `base.css`.

| Section | Copy and markup | 3D scene |
| --- | --- | --- |
| Header and mobile menu | `components/Header.tsx` | |
| Entrance (hero) | `components/Entrance.tsx` | `lib/showroom/entrance.ts`, `masonry.ts` |
| Manifest | `components/Manifest.tsx` | |
| Services (`#usluge`) | `components/Services.tsx` | |
| Collection (`#radovi`) | `components/Collection.tsx` | `lib/showroom/collection.ts` |
| Craft (`#izrada`) | `components/Craft.tsx` | `lib/showroom/craft.ts` |
| Beyond | `components/Beyond.tsx` | |
| Studio (`#studio`) | `components/Studio.tsx`, `ModelViewport.tsx` | `lib/showroom/scene.ts` |
| Inquiry (`#kontakt`) | `components/Inquiry.tsx` | |
| Footer | `components/Footer.tsx` | |

- **Contact:** phone, e-mail, address and Instagram are in `lib/company.ts`; every part of the page and the search-engine data in `app/layout.tsx` read from it. The share image, `app/opengraph-image.png`, has the name, services and town drawn into it, so replace it if those change.
- **Logo:** `public/brand/monte-kov.webp` on the page; `app/icon.png` and `app/apple-icon.png` for browser and phone icons.
- **Designs:** styles and finishes are in `lib/catalog.ts`; the shared gate geometry is in `lib/showroom/forge.ts`. Studio dimensions are for concept visualization.
- **Page title and description:** `app/layout.tsx`.

## Motion

`lib/use-scene.ts` runs each scroll-driven 3D section: it creates the scene when the section is near, draws only while it is visible and lowers resolution on slow devices. Smooth scrolling (Lenis) and text and image reveals (GSAP) are in `components/Motion.tsx`, driven by `data-*` attributes in the markup.

Visitors who prefer reduced motion get a still entrance, a three-card collection and a plain list of craft steps. The same layout is used if WebGL cannot start. Headlines and links do not depend on an animation to appear.

## Property visualization

The Studio accepts JPG, PNG and WebP files up to 15 MB, or the built-in villa photograph. Position, scale and tilt the concept on the photo. The file is decoded in the browser and stays in memory. **Pripremite upit za ovaj dizajn** carries the settings and an optional PNG export into the inquiry. The inquiry opens the visitor's own e-mail app with the message filled in, or copies the text; a PNG has to be attached by hand. There is no backend and nothing is stored.

## Assets

The logo was supplied by the firm. The gate geometry and the service drawings were authored for this project. The limestone texture and the Adriatic architectural and workshop photographs are AI-generated concept imagery. Three.js is MIT licensed; GSAP and Lenis are used under their own licences. Replace concepts with client-approved material before presenting anything as actual work.

| File in `public/showroom` | Used for |
| --- | --- |
| `villa-hd.webp` | Backdrop of the 3D entrance |
| `entrance.webp`, `entrance-mobile.webp` | Entrance still shown while 3D loads, for reduced motion and without WebGL |
| `concept-*.webp` | Style thumbnails and the still collection |
| `limestone.webp` | Stone texture |
| `part-*.webp` | Studio element buttons |

To re-capture the two entrance stills after changing the scene, use the `window.__entrance` handle available in development: call `resize(1920, 1080)` (or `780, 1688`), `render(...)`, then `canvas.toDataURL("image/webp")` in the same task.

The screenshots in `docs/showroom` show the earlier design.
