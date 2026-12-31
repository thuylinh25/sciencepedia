import type {
  Cartesian3,
  CesiumWidget,
  CustomHeightmapTerrainProvider,
  ImageryLayer,
  PointPrimitiveCollection,
  PolylineCollection,
  Primitive,
  UrlTemplateImageryProvider,
} from "cesium";

import type { CesiumApi } from "@/lib/earth-explorer/cesium-loader";
import {
  createGibsTilingScheme,
  GIBS_MATRIX,
  GIBS_TILE_PIXELS,
  gibsGrid,
  gibsTilesAround,
  gibsUrl,
  type GibsMatrix,
} from "@/lib/earth-explorer/gibs";
import {
  REEF_BOUNDS,
  REEF_LEVELS,
  REEF_TILES,
  REEF_URL,
  reefTileKey,
  SEA_MASK_URL,
  seaMaskWindow,
} from "@/lib/earth-explorer/reefs";
import { createTerrainProvider, detailLevel, ElevationSource, PREFETCH_SPAN } from "@/lib/earth-explorer/terrain";
import type { CountryShape, PlateLine } from "@/lib/earth-explorer/datasets";

/**
 * Lớp bọc DUY NHẤT chạm vào CesiumJS. React chỉ gọi các phương thức ở đây và
 * nhận sự kiện về; không component nào giữ đối tượng của Cesium, nên huỷ
 * engine là sạch toàn bộ WebGL.
 */

export type EnginePoint = {
  id: string;
  lon: number;
  lat: number;
  size: number;
  color: string;
  outline?: string;
};

export type EngineMarker = {
  id: string;
  label: string;
  lon: number;
  lat: number;
  /** Mét, để dấu bám đỉnh núi thay vì chìm vào sườn. */
  height?: number;
  /** Nhỏ hơn = quan trọng hơn: thắng khi hai nhãn chen nhau. */
  rank: number;
  tone: string;
  /** Khoảng cách camera (m) xa nhất mà nhãn còn hiện. */
  maxDistance?: number;
};

export type OverlaySpec =
  | { type: "gibs"; key: string; layer: string; matrix: GibsMatrix; format: "png" | "jpeg"; date?: string; blackIsEmpty?: boolean }
  | { type: "image"; key: string; canvas: HTMLCanvasElement };

export type FlyTarget = {
  lon: number;
  lat: number;
  /** Khoảng cách từ camera tới điểm nhìn, mét. */
  range: number;
  /** Độ cao điểm nhìn, mét. */
  height?: number;
  heading?: number;
  /** Độ; −90 là nhìn thẳng xuống. */
  pitch?: number;
  duration?: number;
};

export type EngineEvents = {
  onPick: (pick: { id: string | null; lon: number | null; lat: number | null }) => void;
  onMarker: (id: string) => void;
  onHover: (position: { lon: number; lat: number } | null) => void;
  onProgress: (pending: number) => void;
  onSpinStop: () => void;
  onError: () => void;
  /** Máy chủ ảnh hoặc địa hình không trả lời (true), rồi hồi phục (false). */
  onTilesDown: (down: boolean) => void;
  /** Camera vừa vào hoặc ra khỏi tầm gần, nơi ngày đêm không được vẽ. */
  onNear: (near: boolean) => void;
};

const BORDER_LIFT = 1500;
/** Dưới độ cao này (m): hiện ảnh Landsat và thôi vẽ ngày đêm. */
const NEAR_HEIGHT = 900_000;

/** Ảnh ghép Landsat 30 m của NASA cho tầm gần. */
const LANDSAT = {
  layer: "Landsat_WELD_CorrectedReflectance_TrueColor_Global_Annual",
  matrix: "31.25m",
  format: "jpeg",
  date: "1999-12-01",
} as const;

const viewKey = (t: FlyTarget) => [t.lon, t.lat, t.range, t.heading ?? 0, t.pitch ?? -90].join();

export class EarthEngine {
  readonly elevation = new ElevationSource((ok) => this.tile("terrain", ok));
  private failures = { image: 0, terrain: 0 };
  private tilesDown = false;
  private stars: PointPrimitiveCollection | null = null;
  private widget: CesiumWidget;
  private scheme;
  private land: CustomHeightmapTerrainProvider;
  private sea: CustomHeightmapTerrainProvider;
  private detail: ImageryLayer;
  private reefs: ImageryLayer;
  private night: ImageryLayer;
  private overlays = new Map<string, ImageryLayer>();
  private overlayKey = "";
  private lighting = false;
  private near: boolean | null = null;
  private prefetching: AbortController | null = null;
  /** Góc nhìn mà chuyến bay gần nhất đã tới nơi. */
  private arrived: { key: string; position: Cartesian3; direction: Cartesian3 } | null = null;
  private points: PointPrimitiveCollection;
  private plates: PolylineCollection;
  private outline: PolylineCollection;
  private borders: Primitive | null = null;
  private bordersDark = false;
  private markerRoot: HTMLDivElement;
  private markers: { spec: EngineMarker; node: HTMLButtonElement; width: number }[] = [];
  private cleanups: (() => void)[] = [];
  private spinning = false;
  private markerView: InstanceType<CesiumApi["Matrix4"]> | undefined;
  private markerSettle = 0;
  private lastTick = 0;
  private visible = true;
  private exaggeration = 1;
  private maxDepth = 0;

  constructor(
    private C: CesiumApi,
    container: HTMLElement,
    private events: EngineEvents,
    private options: { lowPower: boolean; reducedMotion: boolean },
  ) {
    const { lowPower } = options;
    this.scheme = createGibsTilingScheme(C);
    const samples = lowPower ? 33 : 65;
    this.land = createTerrainProvider(C, this.elevation, { seafloor: false, samples });
    this.sea = createTerrainProvider(C, this.elevation, { seafloor: true, samples });

    const host = document.createElement("div");
    host.className = "absolute inset-0 [&_canvas]:block [&_canvas]:size-full [&_canvas]:touch-none [&_.cesium-widget]:size-full";
    container.appendChild(host);

    // Không dùng Cesium ion nên bỏ logo của nó; CesiumJS được ghi công ở
    // hộp Nguồn dữ liệu. `cesiumCredit` là thuộc tính công khai.
    C.CreditDisplay.cesiumCredit = new C.Credit("CesiumJS");

    this.widget = new C.CesiumWidget(host, {
      baseLayer: this.gibsLayer({
        layer: "BlueMarble_ShadedRelief_Bathymetry",
        matrix: "500m",
        format: "jpeg",
      }),
      terrainProvider: this.land,
      // Ghi công hiện ở dòng nguồn của trang (luôn thấy, đọc được bằng
      // trình đọc màn hình) thay cho khung mặc định của Cesium.
      creditContainer: document.createElement("div"),
      requestRenderMode: true,
      maximumRenderTimeChange: Infinity,
      // MSAA để lại một hàng chấm đen dọc vành khí quyển; khử răng cưa bằng
      // FXAA bên dưới vừa sạch vừa nhẹ hơn.
      msaaSamples: 1,
      // Nền sao kèm Cesium là JPEG nhoè; thay bằng sao thật ở setStars().
      skyBox: false,
      showRenderLoopErrors: false,
      useBrowserRecommendedResolution: false,
      contextOptions: { webgl: { powerPreference: "high-performance" } },
    });
    const cap = lowPower ? 1.25 : window.innerWidth < 820 ? 1.5 : 2;
    this.widget.resolutionScale = Math.min(1, cap / window.devicePixelRatio);

    const { scene } = this.widget;
    const { globe } = scene;
    scene.postProcessStages.fxaa.enabled = true;
    this.widget.camera.frustum.far = 1e10;
    globe.baseColor = C.Color.fromCssColorString("#0b1c33");
    globe.maximumScreenSpaceError = lowPower ? 3 : 2;
    globe.tileCacheSize = lowPower ? 60 : 160;
    // Không tải thêm các cấp thô nằm dưới cảnh đã nét: chẳng ai thấy chúng, mà
    // chúng giành kết nối với ô đang cần và giữ vòng "Đang tải ảnh" quay mãi.
    globe.preloadAncestors = false;
    globe.showGroundAtmosphere = true;
    globe.dynamicAtmosphereLighting = true;
    scene.verticalExaggerationRelativeHeight = 0;
    if (scene.moon) scene.moon.show = false;
    if (scene.skyAtmosphere) {
      scene.skyAtmosphere.brightnessShift = -0.1;
      scene.skyAtmosphere.saturationShift = -0.1;
    }
    scene.screenSpaceCameraController.minimumZoomDistance = 900;
    scene.screenSpaceCameraController.maximumZoomDistance = 6e7;
    scene.screenSpaceCameraController.inertiaSpin = 0.88;

    this.detail = scene.imageryLayers.addImageryProvider(
      this.fadeOffshore(this.gibsProvider(LANDSAT)),
    );
    this.cutBlack(this.detail);
    this.detail.show = false;
    this.reefs = scene.imageryLayers.addImageryProvider(this.reefProvider());
    this.reefs.show = false;

    this.night = this.gibsLayer({
      layer: "VIIRS_Black_Marble",
      matrix: "500m",
      format: "png",
      date: "2016-01-01",
    });
    scene.imageryLayers.add(this.night);
    // Chỉ hiện ở nửa đêm; nâng sáng vì Cesium còn nhân thêm bóng tối lên nó.
    this.night.dayAlpha = 0;
    this.night.nightAlpha = 1;
    this.night.brightness = 3.2;

    this.plates = scene.primitives.add(new C.PolylineCollection());
    this.outline = scene.primitives.add(new C.PolylineCollection());
    this.points = scene.primitives.add(new C.PointPrimitiveCollection());

    this.markerRoot = document.createElement("div");
    this.markerRoot.className = "pointer-events-none absolute inset-0 overflow-hidden";
    container.appendChild(this.markerRoot);

    this.bindEvents();
    this.setLighting(true);
    this.home(0);
  }

  /* ------------------------------------------------------------ dựng lớp ảnh */

  private gibsProvider(spec: { layer: string; matrix: GibsMatrix; format: "png" | "jpeg"; date?: string }) {
    const { C } = this;
    const provider = new C.UrlTemplateImageryProvider({
      url: gibsUrl(spec.layer, spec.matrix, spec.format, spec.date),
      tilingScheme: this.scheme,
      tileWidth: GIBS_TILE_PIXELS,
      tileHeight: GIBS_TILE_PIXELS,
      maximumLevel: GIBS_MATRIX[spec.matrix],
      // Landsat là JPEG nhưng được làm mờ ngoài khơi (fadeOffshore) nên cần kênh trong suốt.
      hasAlphaChannel: spec.format === "png" || spec === LANDSAT,
      enablePickFeatures: false,
    });
    // 4xx là "ô này không có ảnh", bình thường với GIBS; chỉ đứt mạng và 5xx
    // mới là máy chủ hỏng.
    provider.errorEvent.addEventListener((failure: { error?: { statusCode?: number } }) => {
      const status = failure.error?.statusCode;
      if (status === undefined || status >= 500) this.tile("image", false);
    });
    const request = provider.requestImage.bind(provider);
    provider.requestImage = (...args) => {
      const pending = request(...args);
      pending?.then(
        () => this.tile("image", true),
        () => {},
      );
      return pending;
    };
    return provider;
  }

  /** Ô Landsat chạm Biển Đông thì mờ dần từ bờ ra khơi (xem SEA_MASK_BOUNDS). */
  private fadeOffshore(provider: UrlTemplateImageryProvider) {
    let mask: Promise<HTMLImageElement | null> | null = null;
    const loadMask = () =>
      (mask ??= new Promise((resolve) => {
        const image = new Image();
        image.onload = () => resolve(image);
        // Thiếu mặt nạ thì chỉ xấu đi ngoài khơi; đừng làm mất cả lớp ảnh.
        image.onerror = () => resolve(null);
        image.src = SEA_MASK_URL;
      }));
    const request = provider.requestImage.bind(provider);
    provider.requestImage = (x, y, level, ...rest) => {
      const pending = request(x, y, level, ...rest);
      const { size } = gibsGrid(level);
      const tile = { west: -180 + x * size, east: -180 + (x + 1) * size, north: 90 - y * size, south: 90 - (y + 1) * size };
      if (!pending || !seaMaskWindow(tile, { width: 1, height: 1 }, 1)) return pending;
      return Promise.all([pending, loadMask()]).then(([loaded, sea]) => {
        const place = sea && seaMaskWindow(tile, { width: sea.naturalWidth, height: sea.naturalHeight }, GIBS_TILE_PIXELS);
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = GIBS_TILE_PIXELS;
        const brush = canvas.getContext("2d");
        if (!place || !brush) return loaded;
        const image = loaded as ImageBitmap | HTMLImageElement;
        // Cesium giải mã ImageBitmap lật ngược sẵn cho WebGL; canvas thì nó tự lật lúc nạp.
        const flipped = typeof ImageBitmap !== "undefined" && image instanceof ImageBitmap;
        if (flipped) brush.setTransform(1, 0, 0, -1, 0, GIBS_TILE_PIXELS);
        brush.drawImage(image, 0, 0, GIBS_TILE_PIXELS, GIBS_TILE_PIXELS);
        brush.setTransform(1, 0, 0, 1, 0, 0);
        brush.globalCompositeOperation = "destination-out";
        brush.imageSmoothingQuality = "high";
        const [sx, sy, sw, sh] = place.from;
        const [dx, dy, dw, dh] = place.to;
        brush.drawImage(sea, sx, sy, sw, sh, dx, dy, dw, dh);
        if (flipped) (image as ImageBitmap).close();
        return canvas;
      });
    };
    return provider;
  }

  private reefProvider() {
    const { C } = this;
    const provider = new C.UrlTemplateImageryProvider({
      url: REEF_URL,
      tilingScheme: this.scheme,
      tileWidth: GIBS_TILE_PIXELS,
      tileHeight: GIBS_TILE_PIXELS,
      minimumLevel: REEF_LEVELS.min,
      maximumLevel: REEF_LEVELS.max,
      rectangle: C.Rectangle.fromDegrees(...REEF_BOUNDS),
      hasAlphaChannel: true,
      enablePickFeatures: false,
    });
    // Phần lớn ô là biển sâu, không có tệp: trả ô trong suốt, khỏi hỏi máy chủ.
    const empty = document.createElement("canvas");
    empty.width = empty.height = 1;
    const request = provider.requestImage.bind(provider);
    provider.requestImage = (x, y, level, ...rest) =>
      REEF_TILES.has(reefTileKey(level, x, y)) ? request(x, y, level, ...rest) : Promise.resolve(empty);
    return provider;
  }

  private tile(kind: "image" | "terrain", ok: boolean) {
    this.failures[kind] = ok ? 0 : this.failures[kind] + 1;
    const down = Math.max(this.failures.image, this.failures.terrain) >= 4;
    if (down === this.tilesDown) return;
    this.tilesDown = down;
    this.events.onTilesDown(down);
  }

  /** Bản ghép Landsat dán màu đen lên biển và chỗ không có ảnh: khoét đi. */
  private cutBlack(layer: ImageryLayer) {
    layer.colorToAlpha = this.C.Color.BLACK;
    layer.colorToAlphaThreshold = 0.02;
  }

  private gibsLayer(spec: Parameters<EarthEngine["gibsProvider"]>[0]): ImageryLayer {
    return new this.C.ImageryLayer(this.gibsProvider(spec));
  }

  /**
   * Lớp dữ liệu phủ lên nền. Một lớp: phủ kín. Hai lớp: chia đôi bằng thanh
   * trượt (trái = trước, phải = sau). Lớp cũ chỉ gỡ sau khi lớp mới vào, để
   * kéo thanh thời gian không nháy về nền.
   */
  setOverlays(specs: OverlaySpec[]) {
    const { C } = this;
    const key = specs.map((s) => s.key).join("|");
    if (key === this.overlayKey) return;
    this.overlayKey = key;
    const layers = this.widget.scene.imageryLayers;
    const previous = this.overlays;
    this.overlays = new Map();
    specs.forEach((spec, index) => {
      const side = specs.length === 2 ? (index === 0 ? C.SplitDirection.LEFT : C.SplitDirection.RIGHT) : C.SplitDirection.NONE;
      const layer =
        spec.type === "gibs"
          ? this.gibsLayer(spec)
          : new C.ImageryLayer(
              new C.SingleTileImageryProvider({
                url: spec.canvas.toDataURL("image/png"),
                rectangle: C.Rectangle.MAX_VALUE,
                tileWidth: spec.canvas.width,
                tileHeight: spec.canvas.height,
              }),
              // Giữ nguyên ô vuông 2° của số liệu, không vuốt mịn thành
              // độ chi tiết mà dữ liệu không có.
              {
                magnificationFilter: C.TextureMagnificationFilter.NEAREST,
                minificationFilter: C.TextureMinificationFilter.LINEAR,
              },
            );
      if (spec.type === "gibs" && spec.blackIsEmpty) this.cutBlack(layer);
      layer.splitDirection = side;
      layers.add(layer);
      this.overlays.set(spec.key, layer);
    });
    // Lớp cũ nằm dưới cho tới khi ô ảnh của lớp mới về đủ (tối đa 2,5 giây).
    const started = performance.now();
    const drop = () => {
      if (this.widget.isDestroyed()) return;
      const waited = performance.now() - started;
      const ready = waited > 350 && this.widget.scene.globe.tilesLoaded;
      if (specs.length === 1 && previous.size === 1 && !ready && waited < 2500) {
        window.setTimeout(drop, 120);
        return;
      }
      for (const layer of previous.values()) layers.remove(layer, true);
      this.updateDetail();
      this.render();
    };
    drop();
    this.render();
  }

  setSplit(position: number) {
    this.widget.scene.splitPosition = position;
    this.render();
  }

  /** Ảnh Landsat 30 m: chỉ bật khi camera đủ gần, ở xa nó thừa và lộ vệt ghép. */
  private updateDetail() {
    const { height } = this.widget.camera.positionCartographic;
    // Trong bầu khí quyển ban ngày thì không thấy sao.
    if (this.stars) this.stars.show = height > 150_000;
    const near = height < NEAR_HEIGHT;
    this.applyLighting(near);
    const show = near && this.overlays.size === 0 && this.widget.terrainProvider === this.land;
    if (this.detail.show !== show) {
      this.detail.show = show;
      this.reefs.show = show;
      this.render();
    }
  }

  setLighting(on: boolean) {
    this.lighting = on;
    this.applyLighting(this.widget.camera.positionCartographic.height < NEAR_HEIGHT);
  }

  /**
   * Ngày đêm chỉ vẽ khi nhìn từ xa. Sát mặt đất, ảnh đèn đêm 500 m phóng to
   * thành mảng trắng cháy còn địa hình thì tối đen, không xem được gì.
   */
  private applyLighting(near: boolean) {
    if (near !== this.near) {
      this.near = near;
      this.events.onNear(near);
    }
    const on = this.lighting && !near;
    const { globe } = this.widget.scene;
    if (globe.enableLighting === on && this.night.show === on) return;
    globe.enableLighting = on;
    this.night.show = on;
    this.render();
  }

  /** Lớp dữ liệu phải đúng màu chú giải: tắt mọi thứ pha thêm màu lên mặt đất. */
  setDataView(on: boolean) {
    const { scene } = this.widget;
    scene.globe.showGroundAtmosphere = !on;
    scene.fog.enabled = !on;
    this.render();
  }

  /** Tháo nước: đáy biển thật, tô theo độ sâu bằng đúng thang của chú giải. */
  setSeafloor(on: boolean, ramp: string[], maxDepth: number) {
    const { C } = this;
    const { globe } = this.widget.scene;
    const next = on ? this.sea : this.land;
    if (this.widget.terrainProvider !== next) this.widget.terrainProvider = next;
    if (on) {
      const canvas = document.createElement("canvas");
      canvas.width = 1024;
      canvas.height = 1;
      const context = canvas.getContext("2d");
      if (context) {
        const gradient = context.createLinearGradient(0, 0, 1022, 0);
        ramp.forEach((color, i) => gradient.addColorStop(i / (ramp.length - 1), color));
        context.fillStyle = gradient;
        context.fillRect(0, 0, 1022, 1); // 2 điểm cuối trong suốt = đất liền
      }
      const material = C.Material.fromType("ElevationRamp");
      material.uniforms.image = canvas;
      globe.material = material;
    } else {
      globe.material = undefined;
    }
    this.maxDepth = on ? maxDepth : 0;
    this.scaleRamp();
    this.updateDetail();
    this.render();
  }

  /** Shader nhận độ cao ĐÃ phóng đại, nên thang màu phải phóng theo. */
  private scaleRamp() {
    const { material } = this.widget.scene.globe;
    if (material && this.maxDepth > 0) {
      material.uniforms.minimumHeight = -this.maxDepth * this.exaggeration;
      // Hai điểm ảnh trong suốt phải nằm TRÊN mực biển: đặt đỉnh thang đúng 0 m
      // thì mọi thềm nông dưới ~20 m bị bỏ tô.
      material.uniforms.maximumHeight = this.maxDepth * (2 / 1022) * this.exaggeration;
    }
  }

  setExaggeration(value: number) {
    this.exaggeration = value;
    this.widget.scene.verticalExaggeration = value;
    this.scaleRamp();
    this.render();
  }

  /* ------------------------------------------------------------ vectơ */

  setPoints(points: EnginePoint[]) {
    const { C } = this;
    this.points.removeAll();
    const colors = new Map<string, InstanceType<CesiumApi["Color"]>>();
    const color = (css: string) => {
      let c = colors.get(css);
      if (!c) colors.set(css, (c = C.Color.fromCssColorString(css)));
      return c;
    };
    // Màn hình hẹp: quả cầu nhỏ hơn, chấm giữ nguyên cỡ thì che kín nó.
    const shrink = this.widget.canvas.clientWidth < 700 ? 0.65 : 1;
    for (const p of points) {
      this.points.add({
        id: p.id,
        position: C.Cartesian3.fromDegrees(p.lon, p.lat, 0),
        pixelSize: p.size * shrink,
        color: color(p.color),
        outlineColor: color(p.outline ?? "rgba(2,6,23,0.65)"),
        outlineWidth: 1,
        scaleByDistance: new C.NearFarScalar(2e6, 1.3, 5e7, 0.35),
      });
    }
    this.render();
  }

  setPlates(lines: PlateLine[], colorOf: (line: PlateLine) => string) {
    const { C } = this;
    this.plates.removeAll();
    for (const line of lines) {
      this.plates.add({
        positions: this.arc(line.p),
        width: 2.2,
        material: C.Material.fromType("Color", {
          color: C.Color.fromCssColorString(colorOf(line)),
        }),
      });
    }
    this.render();
  }

  /** Chèn điểm giữa để nét ôm mặt cầu thay vì đâm xuyên lòng đất. */
  private arc(flat: number[], lift = 0) {
    const { C } = this;
    const out: number[] = [];
    for (let i = 0; i < flat.length; i += 2) {
      if (i > 0) {
        const dx = flat[i] - flat[i - 2];
        const dy = flat[i + 1] - flat[i - 1];
        const steps = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 1.5);
        for (let s = 1; s < steps; s++) {
          out.push(flat[i - 2] + (dx * s) / steps, flat[i - 1] + (dy * s) / steps, lift);
        }
      }
      out.push(flat[i], flat[i + 1], lift);
    }
    return C.Cartesian3.fromDegreesArrayHeights(out);
  }

  /** `dark`: nét sẫm cho các lớp dữ liệu màu sáng. */
  setBorders(countries: CountryShape[] | null, dark = false) {
    const { C } = this;
    if (!countries) {
      if (this.borders) this.borders.show = false;
      this.render();
      return;
    }
    if (this.borders && this.bordersDark !== dark) {
      this.widget.scene.primitives.remove(this.borders);
      this.borders = null;
    }
    if (!this.borders) {
      this.bordersDark = dark;
      const color = C.ColorGeometryInstanceAttribute.fromColor(
        C.Color.fromCssColorString(dark ? "rgba(15,23,42,0.6)" : "rgba(255,255,255,0.42)"),
      );
      const instances = countries.flatMap((country) =>
        country.r.map(
          (ring) =>
            new C.GeometryInstance({
              geometry: new C.SimplePolylineGeometry({
                positions: this.arc(ring, BORDER_LIFT),
                arcType: C.ArcType.NONE,
              }),
              attributes: { color },
            }),
        ),
      );
      this.borders = this.widget.scene.primitives.add(
        new C.Primitive({
          geometryInstances: instances,
          appearance: new C.PerInstanceColorAppearance({ flat: true, translucent: true }),
          allowPicking: false,
        }),
      ) as Primitive;
      // Dựng hình ở worker: xin khung tới khi xong, nếu không nó không hiện
      // cho tới lần người xem động tay vào quả cầu.
      const timer = window.setInterval(() => {
        if (this.widget.isDestroyed() || this.borders?.ready) window.clearInterval(timer);
        if (!this.widget.isDestroyed()) this.render();
      }, 120);
      this.cleanups.push(() => window.clearInterval(timer));
    }
    this.borders.show = true;
    this.render();
  }

  highlight(country: CountryShape | null) {
    const { C } = this;
    this.outline.removeAll();
    for (const ring of country?.r ?? []) {
      this.outline.add({
        positions: this.arc(ring, BORDER_LIFT),
        width: 2.5,
        material: C.Material.fromType("Color", {
          color: C.Color.fromCssColorString("#ffd84d"),
        }),
      });
    }
    this.render();
  }

  /** Bầu trời sao thật: đúng vị trí và độ sáng tương đối, quay theo Trái Đất. */
  setStars(flat: number[]) {
    const { C } = this;
    const { scene } = this.widget;
    const stars: PointPrimitiveCollection = scene.primitives.add(new C.PointPrimitiveCollection());
    this.stars = stars;
    for (let i = 0; i < flat.length; i += 3) {
      const light = Math.max(0, Math.min(1, (5.5 - flat[i + 2]) / 6));
      stars.add({
        position: C.Cartesian3.fromSpherical(
          new C.Spherical(C.Math.toRadians(flat[i]), C.Math.toRadians(90 - flat[i + 1]), 5e9),
        ),
        pixelSize: 1.4 + light * 2.4,
        color: C.Color.WHITE.withAlpha(0.4 + light * 0.6),
      });
    }
    let turned = -Infinity;
    this.cleanups.push(
      scene.preUpdate.addEventListener(() => {
        const now = performance.now();
        if (now - turned < 30_000) return;
        turned = now;
        const matrix = C.Transforms.computeTemeToPseudoFixedMatrix(C.JulianDate.now());
        if (matrix) C.Matrix4.fromRotationTranslation(matrix, C.Cartesian3.ZERO, stars.modelMatrix);
      }),
    );
    this.render();
  }

  /* ------------------------------------------------------------ dấu mốc HTML */

  setMarkers(specs: EngineMarker[], selected: string | null) {
    this.markerRoot.replaceChildren();
    this.markers = [...specs]
      .sort((a, b) => (a.id === selected ? -1 : b.id === selected ? 1 : a.rank - b.rank))
      .map((spec) => {
        const node = document.createElement("button");
        node.type = "button";
        node.className = "earth-marker";
        node.dataset.selected = String(spec.id === selected);
        node.style.setProperty("--tone", spec.tone);
        node.setAttribute("aria-label", spec.label);
        const dot = document.createElement("span");
        dot.className = "earth-marker-dot";
        const text = document.createElement("span");
        text.className = "earth-marker-label";
        text.textContent = spec.label;
        node.append(dot, text);
        node.addEventListener("click", () => this.events.onMarker(spec.id));
        this.markerRoot.appendChild(node);
        return { spec, node, width: node.offsetWidth };
      });
    this.placeMarkers();
    this.render();
  }

  /** Một lượt tránh đè cho mọi nhãn: hạng cao đặt trước, nhãn chen thì ẩn. */
  private placeMarkers() {
    if (this.markers.length === 0 || this.widget.isDestroyed()) return;
    const { C } = this;
    const { scene, camera } = this.widget;
    // Đang chuyển động: toạ độ lẻ, lớp nhãn trượt mượt. Đứng yên: khớp điểm
    // ảnh thật cho chữ nét, nhờ một lượt đặt lại sau khung hình cuối.
    const moving = !C.Matrix4.equals(camera.viewMatrix, this.markerView);
    if (moving) {
      this.markerView = C.Matrix4.clone(camera.viewMatrix, this.markerView);
      window.clearTimeout(this.markerSettle);
      this.markerSettle = window.setTimeout(() => this.placeMarkers(), 180);
    }
    const dpr = window.devicePixelRatio || 1;
    const snap = (value: number) => (moving ? value : Math.round(value * dpr) / dpr);
    const occluder = new C.EllipsoidalOccluder(C.Ellipsoid.WGS84, camera.positionWC);
    const width = scene.canvas.clientWidth;
    const height = scene.canvas.clientHeight;
    const boxes: [number, number, number, number][] = [];
    for (const { spec, node, width: labelWidth } of this.markers) {
      const position = C.Cartesian3.fromDegrees(spec.lon, spec.lat, (spec.height ?? 0) * this.exaggeration);
      const far = C.Cartesian3.distance(camera.positionWC, position);
      const point =
        far < (spec.maxDistance ?? Infinity) && occluder.isPointVisible(position)
          ? scene.cartesianToCanvasCoordinates(position)
          : undefined;
      let show = Boolean(point && point.x > 0 && point.x < width && point.y > 0 && point.y < height);
      if (show && point) {
        const box: [number, number, number, number] = [point.x - 10, point.y - 13, point.x + labelWidth, point.y + 13];
        show = !boxes.some((b) => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1]);
        if (show) {
          boxes.push(box);
          node.style.transform = `translate(${snap(point.x)}px, ${snap(point.y)}px)`;
        }
      }
      if (node.hidden === show) node.hidden = !show;
    }
  }

  /* ------------------------------------------------------------ camera */

  /** Khoảng cách để trọn đĩa Trái Đất lọt cạnh hẹp của sân khấu. */
  private fitRange(): number {
    const { canvas } = this.widget.scene;
    const aspect = Math.max(0.1, canvas.clientWidth / Math.max(1, canvas.clientHeight));
    const frustum = this.widget.camera.frustum as { fov?: number };
    const half = (frustum.fov ?? Math.PI / 3) / 2; // fov của Cesium là cạnh DÀI
    const narrow = Math.atan(Math.tan(half) * Math.min(aspect, 1 / aspect));
    return 6_378_137 / Math.sin(narrow * 0.9);
  }

  /** Điểm Mặt Trời chiếu thẳng đỉnh đầu lúc này. */
  private subsolarLongitude(): number {
    const { C } = this;
    const now = C.JulianDate.now();
    const inertial = C.Simon1994PlanetaryPositions.computeSunPositionInEarthInertialFrame(now);
    const matrix = C.Transforms.computeTemeToPseudoFixedMatrix(now);
    if (!matrix) return 105;
    const fixed = C.Matrix3.multiplyByVector(matrix, inertial, new C.Cartesian3());
    return C.Math.toDegrees(C.Cartographic.fromCartesian(fixed).longitude);
  }

  /**
   * Góc mở đầu: gần Việt Nam nhất có thể nhưng vẫn thấy phần lớn nửa ngày —
   * mở trang lúc nửa đêm mà gặp một quả cầu đen thì hỏng ấn tượng đầu.
   */
  home(duration = 2.2) {
    const sun = this.subsolarLongitude();
    const delta = ((106 - sun + 540) % 360) - 180;
    const lon = sun + Math.max(-48, Math.min(48, delta));
    this.view({ lon, lat: 14, range: this.fitRange(), duration });
  }

  /** Nhìn toàn cầu với tâm cho trước. */
  globeAt(lon: number, lat: number, duration = 2.6) {
    this.view({ lon, lat, range: this.fitRange(), duration });
  }

  private view(t: { lon: number; lat: number; range: number; duration: number }) {
    this.stopSpin();
    const destination = this.C.Cartesian3.fromDegrees(t.lon, t.lat, t.range - 6_378_137);
    if (t.duration <= 0 || this.options.reducedMotion) {
      this.widget.camera.cancelFlight();
      this.widget.camera.setView({ destination });
    } else {
      this.widget.camera.flyTo({ destination, duration: t.duration });
    }
    this.render();
  }

  /** Nút "Bay tới": đang đứng đúng góc đó thì đổi hướng nhìn, đừng đứng im. */
  revisit(target: FlyTarget) {
    const { C, arrived } = this;
    const { camera } = this.widget;
    const there =
      arrived !== null &&
      arrived.key === viewKey(target) &&
      C.Cartesian3.distance(arrived.position, camera.positionWC) < target.range * 0.02 &&
      C.Cartesian3.angleBetween(arrived.direction, camera.directionWC) < 0.03;
    if (!there) {
      this.flyTo(target);
      return;
    }
    const pitch = target.pitch ?? -90;
    this.flyTo({
      ...target,
      heading: (target.heading ?? 0) + 60,
      // Nhìn thẳng xuống mà chỉ xoay thì giống lật bản đồ: nghiêng thêm cho thấy địa hình.
      pitch: pitch < -80 ? -55 : pitch,
    });
  }

  /**
   * Xin sẵn ô của nơi sắp tới ngay lúc cất cánh: chuyến bay vài giây là đủ cho
   * chúng về. Ảnh chỉ cần nằm trong bộ đệm HTTP, lát nữa Cesium xin đúng địa chỉ đó.
   */
  private prefetch({ lon, lat, range }: FlyTarget) {
    this.prefetching?.abort();
    if (range > NEAR_HEIGHT) return;
    this.elevation.prefetch(lon, lat, range);
    if (this.overlays.size > 0 || this.widget.terrainProvider !== this.land) return;
    const { signal } = (this.prefetching = new AbortController());
    const template = gibsUrl(LANDSAT.layer, LANDSAT.matrix, LANDSAT.format, LANDSAT.date);
    const deepest = detailLevel(range / 2, GIBS_MATRIX[LANDSAT.matrix]);
    const half = (range * PREFETCH_SPAN) / 111_000;
    for (const level of [deepest, deepest - 1, deepest - 2]) {
      for (const url of gibsTilesAround(template, level, lon, lat, half)) {
        fetch(url, { signal }).then((response) => response.blob()).catch(() => {});
      }
    }
  }

  flyTo(target: FlyTarget) {
    this.stopSpin();
    this.arrived = null;
    this.prefetch(target);
    const { C } = this;
    const { camera } = this.widget;
    const center = C.Cartesian3.fromDegrees(target.lon, target.lat, (target.height ?? 0) * this.exaggeration);
    const from = camera.positionWC;
    const travel = C.Cartesian3.distance(from, center);
    camera.flyToBoundingSphere(new C.BoundingSphere(center, 1), {
      offset: new C.HeadingPitchRange(
        C.Math.toRadians(target.heading ?? 0),
        C.Math.toRadians(target.pitch ?? -90),
        target.range,
      ),
      complete: () => {
        this.arrived = {
          key: viewKey(target),
          position: C.Cartesian3.clone(camera.positionWC),
          direction: C.Cartesian3.clone(camera.directionWC),
        };
      },
      duration: this.options.reducedMotion
        ? 0
        : (target.duration ?? Math.max(1.8, Math.min(4.5, 1.4 + travel / 9e6))),
    });
    this.render();
  }

  zoom(factor: number) {
    const { camera } = this.widget;
    const { height } = camera.positionCartographic;
    const amount = height * Math.abs(1 - factor);
    if (factor < 1) camera.zoomIn(Math.min(amount, Math.max(0, height - 1500)));
    else if (height < 5.5e7) camera.zoomOut(amount);
    this.render();
  }

  /** Bàn phím: xoay quả cầu quanh tâm, bước nhỏ dần khi lại gần. */
  nudge(x: number, y: number) {
    const { camera } = this.widget;
    const angle = Math.min(0.2, camera.positionCartographic.height / 6e7);
    if (x) camera.rotateRight(-x * angle);
    if (y) camera.rotateUp(-y * angle);
    this.render();
  }

  /** Trả về trạng thái thật: người chọn giảm chuyển động thì không tự xoay. */
  setSpin(on: boolean): boolean {
    this.spinning = on && !this.options.reducedMotion;
    this.lastTick = 0;
    this.render();
    return this.spinning;
  }

  private stopSpin() {
    if (!this.spinning) return;
    this.spinning = false;
    this.events.onSpinStop();
  }

  /** Ngoài màn hình hoặc tab ẩn thì dừng hẳn vòng vẽ. */
  setVisible(on: boolean) {
    this.visible = on;
    this.widget.useDefaultRenderLoop = on;
    if (on) this.render();
  }

  resize() {
    this.widget.resize();
    this.render();
  }

  render() {
    if (!this.widget.isDestroyed()) this.widget.scene.requestRender();
  }

  /* ------------------------------------------------------------ sự kiện */

  private listen<K extends keyof HTMLElementEventMap>(
    node: HTMLElement,
    type: K,
    handler: (event: HTMLElementEventMap[K]) => void,
  ) {
    node.addEventListener(type, handler, { passive: true });
    this.cleanups.push(() => node.removeEventListener(type, handler));
  }

  private toLonLat(x: number, y: number): { lon: number; lat: number } | null {
    const { C } = this;
    const { scene, camera } = this.widget;
    const hit = camera.pickEllipsoid(new C.Cartesian2(x, y), scene.globe.ellipsoid);
    if (!hit) return null;
    const c = C.Cartographic.fromCartesian(hit);
    return { lon: C.Math.toDegrees(c.longitude), lat: C.Math.toDegrees(c.latitude) };
  }

  private bindEvents() {
    const { C, widget } = this;
    const { scene } = widget;
    const canvas = scene.canvas as HTMLCanvasElement;

    widget.screenSpaceEventHandler.removeInputAction(C.ScreenSpaceEventType.LEFT_DOUBLE_CLICK);
    widget.screenSpaceEventHandler.setInputAction(
      (event: { position: InstanceType<CesiumApi["Cartesian2"]> }) => {
        const picked = scene.pick(event.position, 9, 9) as { id?: unknown } | undefined;
        const at = this.toLonLat(event.position.x, event.position.y);
        this.events.onPick({
          id: typeof picked?.id === "string" ? picked.id : null,
          lon: at?.lon ?? null,
          lat: at?.lat ?? null,
        });
      },
      C.ScreenSpaceEventType.LEFT_CLICK,
    );

    let pending = 0;
    this.listen(canvas, "pointermove", (event) => {
      if (event.pointerType !== "mouse" || pending) return;
      const rect = canvas.getBoundingClientRect();
      const [x, y] = [event.clientX - rect.left, event.clientY - rect.top];
      pending = window.setTimeout(() => {
        pending = 0;
        if (!widget.isDestroyed()) this.events.onHover(this.toLonLat(x, y));
      }, 80);
    });
    this.listen(canvas, "pointerleave", () => this.events.onHover(null));
    const moved = () => this.stopSpin();
    this.listen(canvas, "pointerdown", moved);
    this.listen(canvas, "wheel", moved);

    this.cleanups.push(
      scene.globe.tileLoadProgressEvent.addEventListener((n: number) => {
        this.events.onProgress(n);
        this.render();
      }),
      scene.renderError.addEventListener(() => this.events.onError()),
      scene.preRender.addEventListener(() => this.updateDetail()),
      scene.postRender.addEventListener(() => this.placeMarkers()),
      widget.clock.onTick.addEventListener(() => {
        if (!this.spinning || !this.visible) return;
        const now = performance.now();
        // 3°/giây: đủ thấy Trái Đất đang quay, chưa đủ để chóng mặt.
        const step = this.lastTick ? Math.min(0.05, (now - this.lastTick) / 1000) * 3 : 0;
        this.lastTick = now;
        widget.camera.rotate(C.Cartesian3.UNIT_Z, C.Math.toRadians(step));
        this.render();
      }),
    );
  }

  destroy() {
    for (const run of this.cleanups.splice(0)) run();
    window.clearTimeout(this.markerSettle);
    this.prefetching?.abort();
    this.elevation.close();
    this.markerRoot.remove();
    if (!this.widget.isDestroyed()) {
      const canvas = this.widget.canvas as HTMLCanvasElement;
      const gl = canvas.getContext("webgl2");
      const host = this.widget.container.parentElement ? this.widget.container : null;
      // CesiumWidget.destroy() (1.148) quên huỷ bộ nghe sự kiện của chính nó;
      // canvas còn được Cesium giữ nên mỗi lần rời trang rò cả widget (~6 MB).
      this.widget.screenSpaceEventHandler.destroy();
      this.widget.destroy();
      // Trả context ngay: trình duyệt di động chỉ cho vài context cùng sống.
      gl?.getExtension("WEBGL_lose_context")?.loseContext();
      (host as HTMLElement | null)?.remove();
    }
  }
}
