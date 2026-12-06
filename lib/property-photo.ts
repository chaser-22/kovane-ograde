import { paintModel, type IronModel, type View } from "./iron-model";

export type Placement = { x: number; y: number; size: number; tilt: number };
export type PropertyPhoto = { source: HTMLCanvasElement; width: number; height: number };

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
  return { source: canvas, width: canvas.width, height: canvas.height };
}

export function paintProperty(context: CanvasRenderingContext2D, photo: PropertyPhoto, placement: Placement, model: IronModel, view: View) {
  const {width, height} = photo;
  context.drawImage(photo.source, 0, 0);
  const modelWidth = width * placement.size / 100;
  const modelHeight = modelWidth * model.height / model.width;
  context.save();
  context.translate(width * placement.x / 100, height * placement.y / 100);
  context.rotate(placement.tilt * Math.PI / 180);
  context.fillStyle = "rgba(35, 29, 21, .22)";
  context.beginPath();
  context.ellipse(0, -modelHeight * .05, modelWidth * .42 * Math.max(.18, Math.abs(Math.cos(view.yaw * Math.PI / 180))), Math.max(1, modelHeight * .022), 0, 0, Math.PI * 2);
  context.fill();
  context.translate(-modelWidth / 2, -modelHeight);
  paintModel(context, model, view, modelWidth, modelHeight);
  context.restore();
  const fontSize = Math.max(8, Math.min(width, height) * .026);
  context.fillStyle = "#171916dc";
  context.fillRect(0, height - fontSize * 2.45, width, fontSize * 2.45);
  context.fillStyle = "#f5f2eb";
  context.font = `${fontSize}px sans-serif`;
  context.fillText("Kovane Ograde MNE · Konceptualni prikaz", fontSize, height - fontSize * .83);
}

export function previewPng(photo: PropertyPhoto, placement: Placement, model: IronModel, view: View) {
  const canvas = document.createElement("canvas");
  canvas.width = photo.width;
  canvas.height = photo.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas unavailable");
  paintProperty(context, photo, placement, model, view);
  return canvas.toDataURL("image/png");
}
