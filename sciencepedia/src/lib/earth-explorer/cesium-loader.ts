import type * as CesiumModule from "cesium";

export type CesiumApi = typeof CesiumModule;

/**
 * Phiên bản CesiumJS đang phát từ `public/cesium/<phiên bản>/`. Đường dẫn
 * mang phiên bản nên đệm được vĩnh viễn (`public/_headers`, `next.config.ts`).
 * `cesium-loader.test.ts` khoá hằng này vào `package.json`.
 */
export const CESIUM_VERSION = "1.148.1";
export const CESIUM_BASE_URL = `/cesium/${CESIUM_VERSION}/`;

declare global {
  interface Window {
    CESIUM_BASE_URL?: string;
    Cesium?: CesiumApi;
  }
}

let pending: Promise<CesiumApi> | null = null;

/**
 * Nạp engine bằng thẻ <script>, KHÔNG `import("cesium")`: để webpack thấy nó
 * là 6 MB lọt vào bundle, kể cả bundle server của Cloudflare Worker vốn có
 * trần dung lượng. Mọi nơi khác chỉ được `import type` từ "cesium".
 */
export function loadCesium(): Promise<CesiumApi> {
  if (window.Cesium) return Promise.resolve(window.Cesium);
  pending ??= new Promise<CesiumApi>((resolve, reject) => {
    window.CESIUM_BASE_URL = CESIUM_BASE_URL;
    const script = document.createElement("script");
    script.src = `${CESIUM_BASE_URL}Cesium.js`;
    script.async = true;
    script.onload = () => {
      // Thẻ <script> sống mãi trong <head>: giữ hàm xử lý là giữ luôn phạm vi
      // của lần gọi đầu — tức cả engine đầu tiên — không bao giờ được dọn.
      script.onload = script.onerror = null;
      if (window.Cesium) resolve(window.Cesium);
      else reject(new Error("Cesium.js đã tải nhưng không khởi tạo được"));
    };
    script.onerror = () => {
      script.onload = script.onerror = null;
      script.remove();
      reject(new Error("Không tải được Cesium.js"));
    };
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    // Cho phép bấm "Tải lại cảnh" thử lại thay vì nhớ mãi lần hỏng.
    pending = null;
    throw error;
  });
  return pending;
}
