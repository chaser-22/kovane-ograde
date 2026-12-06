export type PropertyPhoto = { source: string; width: number; height: number };

export async function decodePhoto(source: string) {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

export async function loadPropertyPhoto(source: string): Promise<PropertyPhoto> {
  const image = await decodePhoto(source);
  const scale = Math.min(1, 1500 / Math.max(image.naturalWidth, image.naturalHeight));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return { source: canvas.toDataURL("image/jpeg", .9), width: canvas.width, height: canvas.height };
}

export async function downloadPreview(markup: string, width: number, height: number) {
  const url = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml;charset=utf-8" }));
  try {
    const image = await decodePhoto(url);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas unavailable");
    context.drawImage(image, 0, 0, width, height);
    const link = document.createElement("a");
    link.href = canvas.toDataURL("image/png");
    link.download = "kovane-ograde-koncept.png";
    link.click();
  } finally {
    URL.revokeObjectURL(url);
  }
}
