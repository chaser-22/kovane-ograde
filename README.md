# Monte Kov

The website of Monte Kov, Danilovgrad (fences, gates and wrought-iron furniture), in Montenegrin. It is built around one idea, **Beyond the Gate**: a gate that opens as you scroll, the firm's services, a Gate Studio and an inquiry the visitor sends by e-mail or copies.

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
| Services (`#usluge`) | `components/Services.tsx` | |
| Studio (`#studio`) | `components/Studio.tsx`, `components/studio/` | `lib/showroom/scene.ts` |
| Inquiry (`#kontakt`) | `components/Inquiry.tsx` | |
| Footer | `components/Footer.tsx` | |

- **Contact:** phone, e-mail, address and Instagram are in `lib/company.ts`; every part of the page and the search-engine data in `app/layout.tsx` read from it. The share image, `app/opengraph-image.png`, has the name, services and town drawn into it, so replace it if those change.
- **Logo:** `public/brand/monte-kov.webp` on the page; `app/icon.png` and `app/apple-icon.png` for browser and phone icons.
- **Designs:** products, styles, finishes, parts, size limits and the rules for what fits what are in `lib/catalog.ts` (see below); the shared gate geometry is in `lib/showroom/forge.ts`.
- **Page title and description:** `app/layout.tsx`.

## Gate Studio

A visitor picks one of four products and only sees the choices that belong to it:

| Product | Its own choices |
| --- | --- |
| Kolska kapija (driveway gate) | Swing or sliding, and the side it slides to; size |
| Pješačka kapija (pedestrian gate) | Hinge side; size |
| Ograda (fence) | 1–6 fields, on the ground or on a low wall; no handle, hinges, opening or top crest |
| Komplet ulaz (complete entrance) | Both gates in one line with 0–2 fence fields each side, optionally on a wall |

By style: **Klasična** offers bar tips, ornaments, bronze rings and (gates only) a crest; **Moderna** offers vertical or horizontal bars and simple ornaments; **Privatnost** is solid slats, so it offers only the gap between them. Upright bars can also be changed one at a time by tapping them on the model.

`rules()` in `lib/catalog.ts` decides which controls appear and `resolve()` drops anything that does not fit before the model is built. **To change what the firm offers, edit that file only.** The products, parts and size limits there are assumptions for the concept visualization and need the firm's confirmation.

**Kopiraj link** puts the whole design into the address (`#dizajn=…`), so it can be sent in a message and reopened. Nothing is stored on a server.

## Motion

`lib/use-scene.ts` runs the scroll-driven 3D entrance: it creates the scene when the section is near, draws only while it is visible and lowers resolution on slow devices. Smooth scrolling (Lenis) and text and drawing reveals (GSAP) are in `components/Motion.tsx`, driven by `data-*` attributes in the markup.

In the Studio, `components/studio/Stage.tsx` eases every camera, size and opening change with time-based springs, stretches the model into a new size, sweeps in a new look and dissolves smaller changes. `lib/showroom/forge.ts` keeps its materials between changes, so a change never recompiles shaders.

Visitors who prefer reduced motion get a still entrance, which is also used if WebGL cannot start. Headlines and links do not depend on an animation to appear.

## Property visualization

The Studio's **Na kući** tab accepts JPG, PNG and WebP files up to 15 MB, or the built-in villa photograph. Drag the concept into place, pinch or use the slider to size it, and keep changing the design while looking at the photo. The file is decoded in the browser and stays in memory. **Zatražite ponudu** carries the full specification, a link to the design and an optional PNG into the inquiry. The inquiry opens the visitor's own e-mail app with the message filled in, or copies the text; a PNG has to be attached by hand. There is no backend and nothing is stored.

## Assets

The logo was supplied by the firm. The gate geometry and the service drawings were authored for this project. The limestone texture and the Adriatic architectural photographs are AI-generated concept imagery. Three.js is MIT licensed; GSAP and Lenis are used under their own licences. Replace concepts with client-approved material before presenting anything as actual work.

| File in `public/showroom` | Used for |
| --- | --- |
| `villa-hd.webp` | Backdrop of the 3D entrance |
| `entrance.webp`, `entrance-tablet.webp`, `entrance-mobile.webp` | Entrance still for wide, squarish or tablet, and phone screens: shown while 3D loads, for reduced motion and without WebGL |
| `concept-*.webp` | Style thumbnails in the Studio |
| `limestone.webp` | Stone texture |

The stills must match the first frame of the 3D scene, or the picture jumps when the scene fades in. To re-capture them, use the `window.__entrance` handle available in development: call `resize(2200, 1000)` (tablet `1464, 1200`, phone `780, 1760`; each is the widest or tallest screen of its group, so keep these shapes), set `since = 0`, call `render({ progress: 0, time: 0, dt: 0.016, x: 0, y: 0 })`, then `canvas.toDataURL("image/webp", 0.82)` in the same task. The screen shapes that use each still are in `app/styles/entrance.css` and `components/Entrance.tsx`.

The screenshots in `docs/showroom` show the earlier design.

The longer page, with the collection, craft and concept-photo sections, is kept on the `backup/full-page` branch.
