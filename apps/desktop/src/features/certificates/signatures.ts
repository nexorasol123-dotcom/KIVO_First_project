import { extractSignature } from "./signatureExtraction";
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
      1600 / image.naturalWidth,
      1600 / image.naturalHeight,
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * ratio));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * ratio));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Could not prepare this signature.");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const cropped = extractSignature(
      context.getImageData(0, 0, canvas.width, canvas.height).data,
      canvas.width,
      canvas.height,
      removeBackground,
    );
    canvas.width = cropped.width;
    canvas.height = cropped.height;
    context.putImageData(
      new ImageData(
        new Uint8ClampedArray(cropped.pixels),
        cropped.width,
        cropped.height,
      ),
      0,
      0,
    );
    const output = document.createElement("canvas");
    const outputRatio = Math.min(1, 1200 / cropped.width, 400 / cropped.height);
    output.width = Math.max(1, Math.round(cropped.width * outputRatio));
    output.height = Math.max(1, Math.round(cropped.height * outputRatio));
    const outputContext = output.getContext("2d");
    if (!outputContext) throw new Error("Could not prepare this signature.");
    outputContext.drawImage(canvas, 0, 0, output.width, output.height);
    const png = output.toDataURL("image/png");
    output.width = 0;
    output.height = 0;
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
