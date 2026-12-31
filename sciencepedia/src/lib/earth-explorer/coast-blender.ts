import { composeCoast, SEA_MASK_URL, type CoastTile } from "./coast";
import type { CoastJob, CoastResult } from "./coast.worker";

type TileImage = ImageBitmap | HTMLImageElement;

/**
 * Ghép ô Landsat ven biển, ưu tiên worker. Trình duyệt không có worker, hoặc Cesium không giải
 * mã được ImageBitmap ở đó, thì làm ở luồng chính. Hỏng cả hai thì trả ảnh gốc: chỉ xấu đi
 * ngoài khơi, đừng làm mất cả lớp ảnh.
 */
export class CoastBlender {
  private worker: Worker | null = null;
  private waiting = new Map<number, (bitmap: ImageBitmap | null) => void>();
  private nextId = 0;
  private mask: Promise<HTMLImageElement | null> | null = null;

  constructor(private readonly size: number) {
    if (typeof Worker === "undefined" || typeof OffscreenCanvas === "undefined") return;
    try {
      this.worker = new Worker(new URL("./coast.worker.ts", import.meta.url));
    } catch {
      return;
    }
    this.worker.onmessage = ({ data }: MessageEvent<CoastResult>) => {
      this.waiting.get(data.id)?.(data.bitmap);
      this.waiting.delete(data.id);
    };
    this.worker.onerror = () => this.close();
  }

  async blend(image: TileImage, tile: CoastTile): Promise<TileImage | HTMLCanvasElement> {
    const isBitmap = typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap;
    const done = (isBitmap && (await this.offThread(image, tile))) || (await this.onMainThread(image, tile, isBitmap));
    if (!done) return image;
    if (isBitmap) image.close();
    return done;
  }

  /** Dừng worker; ô đang chờ rơi về luồng chính. */
  close() {
    this.worker?.terminate();
    this.worker = null;
    for (const finish of this.waiting.values()) finish(null);
    this.waiting.clear();
  }

  private offThread(image: ImageBitmap, tile: CoastTile): Promise<ImageBitmap | null> {
    const { worker, size } = this;
    if (!worker) return Promise.resolve(null);
    return new Promise((resolve) => {
      const id = this.nextId++;
      this.waiting.set(id, resolve);
      // Gửi bản sao, giữ bản gốc: worker hỏng thì còn ảnh để dùng.
      const job: CoastJob = { id, image, tile, size, maskUrl: new URL(SEA_MASK_URL, location.origin).href };
      worker.postMessage(job);
    });
  }

  private async onMainThread(image: TileImage, tile: CoastTile, flipped: boolean): Promise<HTMLCanvasElement | null> {
    const sea = await (this.mask ??= new Promise((resolve) => {
      const picture = new Image();
      picture.onload = () => resolve(picture);
      picture.onerror = () => resolve(null);
      picture.src = SEA_MASK_URL;
    }));
    const blank = () => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = this.size;
      return canvas.getContext("2d", { willReadFrequently: true });
    };
    const ground = blank();
    const shade = blank();
    if (!sea || !ground || !shade) return null;
    const mask = { source: sea, width: sea.naturalWidth, height: sea.naturalHeight };
    ground.putImageData(composeCoast([ground, shade], image, mask, tile, this.size, flipped), 0, 0);
    return ground.canvas;
  }
}
