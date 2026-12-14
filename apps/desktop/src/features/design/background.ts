import * as ort from "onnxruntime-web/wasm";
let session: Promise<ort.InferenceSession> | undefined;
async function bytes(url: string): Promise<ArrayBuffer> {
  if (location.protocol === "file:" && window.printflow?.readModel)
    return new Uint8Array(await window.printflow.readModel()).buffer;
  const response = await fetch(url);
  if (!response.ok)
    throw new Error("Bundled segmentation model could not be loaded.");
  return response.arrayBuffer();
}
export async function removeBackground(
  original: string,
  progress: (text: string) => void,
): Promise<string> {
  progress("Loading local U²-Net model…");
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = {
    wasm: new URL("runtime/ort-wasm-simd-threaded.wasm", document.baseURI).href,
    mjs: new URL("runtime/ort-wasm-simd-threaded.mjs", document.baseURI).href,
  };
  if (location.protocol === "file:" && window.printflow?.readRuntime)
    ort.env.wasm.wasmBinary = new Uint8Array(
      await window.printflow.readRuntime(),
    );
  session ??= bytes(new URL("models/u2netp.onnx", document.baseURI).href)
    .then((buffer) =>
      ort.InferenceSession.create(buffer, {
        executionProviders: ["wasm"],
        graphOptimizationLevel: "all",
      }),
    )
    .catch((error) => {
      session = undefined;
      throw error;
    });
  const model = await session;
  const image = new Image();
  image.src = original;
  await image.decode();
  const c = document.createElement("canvas");
  c.width = c.height = 320;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("Image processing unavailable.");
  ctx.drawImage(image, 0, 0, 320, 320);
  const data = ctx.getImageData(0, 0, 320, 320).data,
    input = new Float32Array(3 * 320 * 320);
  let max = 1;
  for (let i = 0; i < data.length; i += 4)
    max = Math.max(max, data[i], data[i + 1], data[i + 2]);
  const means = [0.485, 0.456, 0.406],
    std = [0.229, 0.224, 0.225];
  for (let i = 0; i < 320 * 320; i++)
    for (let ch = 0; ch < 3; ch++)
      input[ch * 320 * 320 + i] =
        (data[i * 4 + ch] / max - means[ch]) / std[ch];
  progress("Detecting the product locally…");
  await new Promise((r) => setTimeout(r, 20));
  const out = await model.run({
    [model.inputNames[0]]: new ort.Tensor("float32", input, [1, 3, 320, 320]),
  });
  const mask = out[model.outputNames[0]].data as Float32Array;
  let lo = Infinity,
    hi = -Infinity;
  for (const x of mask) {
    lo = Math.min(lo, x);
    hi = Math.max(hi, x);
  }
  const pixels = ctx.createImageData(320, 320);
  for (let i = 0; i < 320 * 320; i++) {
    pixels.data[i * 4] = pixels.data[i * 4 + 1] = pixels.data[i * 4 + 2] = 255;
    pixels.data[i * 4 + 3] = Math.round(
      Math.max(0, Math.min(1, (mask[i] - lo) / Math.max(0.00001, hi - lo))) *
        255,
    );
  }
  ctx.putImageData(pixels, 0, 0);
  progress("Preparing transparent PNG…");
  const output = document.createElement("canvas");
  output.width = image.naturalWidth;
  output.height = image.naturalHeight;
  const target = output.getContext("2d");
  if (!target) throw new Error("Image processing unavailable.");
  target.drawImage(image, 0, 0);
  target.globalCompositeOperation = "destination-in";
  target.drawImage(c, 0, 0, output.width, output.height);
  return output.toDataURL("image/png");
}
export async function readImage(file: File): Promise<string> {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 12 * 1024 * 1024
  )
    throw new Error("Choose a JPG, PNG or WebP image up to 12 MB.");
  const bitmap = await createImageBitmap(file);
  if (bitmap.width * bitmap.height > 24000000) {
    bitmap.close();
    throw new Error("Choose an image below 24 megapixels.");
  }
  const ratio = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height)),
    canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return canvas.toDataURL("image/png");
}
