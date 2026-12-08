export type Placement = { x: number; y: number; size: number; tilt: number };
export type PropertyPhoto = { source: HTMLCanvasElement; width: number; height: number };

export const defaultPlacement: Placement = { x: 56, y: 82, size: 63, tilt: 0 };

async function decodePhoto(source: string) {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

/** Reads a photograph into memory, scaled down. Nothing is uploaded or stored. */
export async function loadPropertyPhoto(source: string): Promise<PropertyPhoto> {
  const image = await decodePhoto(source);
  const scale = Math.min(1, 1500 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { source: canvas, width: canvas.width, height: canvas.height };
}
