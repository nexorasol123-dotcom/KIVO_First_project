export function removeWhitePaper(pixels: Uint8ClampedArray) {
  for (let i = 0; i < pixels.length; i += 4) {
    const low = Math.min(pixels[i], pixels[i + 1], pixels[i + 2]);
    const high = Math.max(pixels[i], pixels[i + 1], pixels[i + 2]);
    if (low > 210 && high - low < 40) {
      const t = Math.min(1, (low - 210) / 35);
      pixels[i + 3] = Math.round(pixels[i + 3] * (1 - t * t * (3 - 2 * t)));
    }
  }
}
export async function readSignature(
  file: File,
  removeBackground: boolean,
): Promise<string> {
  if (
    !["image/png", "image/jpeg"].includes(file.type) ||
    file.size > 2 * 1024 * 1024
  )
    throw new Error("Choose a PNG or JPG signature smaller than 2 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    if (image.naturalWidth * image.naturalHeight > 20_000_000)
      throw new Error("Signature resolution must be under 20 megapixels.");
    const ratio = Math.min(
      1,
      1200 / image.naturalWidth,
      400 / image.naturalHeight,
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare this signature.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (file.type === "image/jpeg" && removeBackground) {
      const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
      removeWhitePaper(pixels.data);
      context.putImageData(pixels, 0, 0);
    }
    const png = canvas.toDataURL("image/png");
    canvas.width = 0;
    canvas.height = 0;
    if (png.length > 2_800_000)
      throw new Error(
        "Signature is too large after conversion. Crop the image and upload again.",
      );
    return png;
  } finally {
    URL.revokeObjectURL(url);
  }
}
