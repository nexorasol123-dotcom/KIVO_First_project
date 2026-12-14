import type { Artwork } from "./print-sheet";

export async function readPrintArtwork(file: File, { preserveTransparency = false } = {}) {
  const supportedType = ["", "image/png", "image/jpeg"].includes(file.type);
  if (!supportedType || !/\.(?:png|jpe?g)$/i.test(file.name)) {
    throw new Error("Choose a PNG or JPEG file.");
  }
  if (file.size > 20 * 1024 * 1024) throw new Error("Choose an image smaller than 20 MB.");

  const image = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 3600 / Math.max(image.width, image.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare the artwork.");
    if (!preserveTransparency) {
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
    }
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return { name: file.name, canvas };
  } finally {
    image.close();
  }
}

export async function jpegArtwork(canvas: HTMLCanvasElement): Promise<Artwork> {
  const jpeg = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error("Could not prepare the print artwork."));
    }, "image/jpeg", 0.96);
  });
  return { width: canvas.width, height: canvas.height, jpeg: await jpeg.arrayBuffer() };
}

export function downloadPdf(pdf: Blob, name: string) {
  const url = URL.createObjectURL(pdf);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
