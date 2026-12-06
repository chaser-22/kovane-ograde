# Kovane Ograde MNE

Phase 1 is a Montenegrin-language website prototype. It includes a scroll-driven gate entrance, three design concepts, a Gate Studio and a copyable inquiry.

## Develop locally

Use Node.js 22.13+ on the 22.x release line, or Node.js 24 and later, with npm.

```sh
npm ci
npm run dev
```

Open http://localhost:3000. Use the existing checkout for development.

```sh
npm run typecheck
npm run lint
npm run build
npm start
```

## Edit the prototype

- Update collection and craftsmanship copy in `components/Portfolio.tsx` and the entrance copy in `components/Entrance.tsx`. Update page metadata in `app/layout.tsx`.
- Replace the generated villa concept under `public/concepts/` with approved brand imagery when available. Update the desktop and mobile references in `app/globals.css`. The hero includes a static SVG fallback for the interactive entrance.
- Update the style and finish catalog in `lib/catalog.ts` and the 3D geometry in `lib/iron-model.ts`. Static collection illustrations live in `components/GateDrawing.tsx`. Studio dimensions are for concept visualization.
- Update the Instagram destination in `components/Portfolio.tsx` once the client confirms their contact details. The inquiry runs in the browser, copies text for manual sending, and uses no backend or persistent storage.

## Property visualization

The Studio accepts JPG, PNG, and WebP files up to 15 MB, or you can use the built-in villa photograph. Position, scale, and tilt the concept on the photo. The file is decoded in the browser and stays in memory. Selecting **Pripremite upit za ovaj dizajn** carries the settings and an optional PNG export into the inquiry. Copy the inquiry and attach the downloaded PNG in an Instagram message.

The catalog and generated property and workshop scenes are illustrative. Replace them with client-approved materials before presenting them as actual work. The placement controls create a manually aligned visual approximation.

## 3D showroom

The entrance and Studio use the same centimetre-scale solid model and perspective camera. Scrolling rotates each gate leaf around its hinge and moves the camera through the opening. The Studio renders on demand with Canvas 2D using projected, shaded mesh faces. It runs without a GPU-specific browser API or external service.

In **Dizajn**, choose a gate or assemble up to four fence panels. Select a panel to edit its style and ornament individually. **Elementi** offers post caps and scroll or diamond inserts. Drag the model or use the camera sliders to inspect it. **Fotografija** places the current model on a local property image. Drag to position, adjust scale and viewing angle, and prepare the inquiry to download the composed PNG.
