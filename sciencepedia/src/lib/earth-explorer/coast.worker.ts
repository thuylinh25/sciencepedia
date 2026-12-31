import { composeCoast, type CoastTile } from "./coast";

/** Ghép ô Landsat ven biển ngoài luồng chính: 10–35 ms một ô, để ở luồng chính là giật khi kéo bản đồ. */
export type CoastJob = { id: number; image: ImageBitmap; tile: CoastTile; size: number; maskUrl: string };
export type CoastResult = { id: number; bitmap: ImageBitmap | null };

const scope = self as unknown as {
  onmessage: ((event: MessageEvent<CoastJob>) => void) | null;
  postMessage(message: CoastResult, transfer?: Transferable[]): void;
};

let mask: Promise<ImageBitmap> | null = null;
let brushes: readonly [OffscreenCanvasRenderingContext2D, OffscreenCanvasRenderingContext2D] | null = null;

async function loadMask(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`sea mask ${response.status}`);
  return createImageBitmap(await response.blob());
}

function blank(size: number) {
  const context = new OffscreenCanvas(size, size).getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("no 2d context");
  return context;
}

scope.onmessage = async ({ data: { id, image, tile, size, maskUrl } }) => {
  try {
    const source = await (mask ??= loadMask(maskUrl));
    brushes ??= [blank(size), blank(size)];
    const upright = composeCoast(brushes, image, { source, width: source.width, height: source.height }, tile, size, true);
    // Trả lại đúng kiểu Cesium đã đưa: lật ngược, alpha chưa nhân.
    const stride = size * 4;
    const turned = new ImageData(size, size);
    for (let row = 0; row < size; row++) {
      turned.data.set(upright.data.subarray(row * stride, (row + 1) * stride), (size - 1 - row) * stride);
    }
    const bitmap = await createImageBitmap(turned, { premultiplyAlpha: "none" });
    scope.postMessage({ id, bitmap }, [bitmap]);
  } catch {
    scope.postMessage({ id, bitmap: null });
  } finally {
    image.close();
  }
};
