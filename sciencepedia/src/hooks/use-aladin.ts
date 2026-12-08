"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { ALADIN_SCRIPT_URL, DEFAULT_SURVEY } from "@/lib/sky-data";
import type { AladinFactory, AladinInstance } from "@/types/aladin";

/** Một khung nhìn: tâm ở đâu, rộng bao nhiêu, vẽ bằng survey nào. */
export type SkyView = {
  /** Độ */
  ra: number;
  /** Độ */
  dec: number;
  /** Bề rộng khung nhìn, độ */
  fovDeg: number;
  survey?: string;
  /**
   * Khung nhìn này là BỀ MẶT MỘT THIÊN THỂ, không phải thiên cầu.
   *
   * Aladin đọc khoá `hips_body` trong file properties của HiPS rồi tự chuyển
   * sang hệ toạ độ gắn vào chính thiên thể đó. Ép `cooFrame: "ICRS"` lúc khởi
   * tạo sẽ chặn mất bước chuyển ấy và khung nhìn rơi về thiên cầu, nên cờ này
   * tồn tại để chỗ khởi tạo biết mà đừng ép.
   *
   * Khi bật, `ra`/`dec` được hiểu là kinh độ / vĩ độ trên thiên thể.
   */
  planetary?: boolean;
};

export type AladinStatus = "idle" | "loading" | "ready" | "error";

/**
 * Vì sao khung chết — tách hai nguyên nhân mà thông báo lỗi cũ gộp chung
 * (quét mobile 2026-12-08, L15): thiếu WebGL2 thì thử lại bao nhiêu lần
 * cũng không được và người dùng cần biết phải đổi trình duyệt; lỗi tải
 * script/máy chủ thì ngược lại, thử lại là đúng thuốc.
 */
export type AladinErrorKind = "webgl" | "load";

/** Nền của khung bản đồ. Trùng `bg-[#04060e]` trong `aladin-viewer.tsx` và
 *  `.aladin-fullscreen` trong `globals.css` — ba chỗ phải cùng một màu. */
const ALADIN_BACKGROUND = "rgb(4, 6, 14)";

/**
 * Quá hạn này mà chưa có MỘT ô ảnh HiPS nào về sau lần đổi khung nhìn gần
 * nhất thì coi như máy chủ ảnh đang nghẽn.
 *
 * `status` của hook chỉ nói script Aladin đã nạp và instance đã dựng — nó
 * chuyển "ready" ngay cả khi CDS không trả nổi một tile nào, nên người xem
 * từng đứng trước khung đen + chữ "loading..." của chính Aladin suốt hơn
 * 90 giây mà giao diện của ta không hề biết (đo trên production
 * 2026-10-28: cả Mellinger lẫn DSS2 đều không về). 20 giây đủ dài để một
 * đường truyền chậm bình thường cũng lòi được vài tile đầu, và đủ ngắn để
 * người xem chưa bỏ đi.
 */
export const STALL_AFTER_MS = 20_000;

/**
 * URL của một ô ảnh HiPS luôn chứa đoạn `/Norder<số>/` — bất kể máy chủ nào
 * phục vụ (CDS hay máy chủ HiPS hành tinh). Hai loại request còn lại của
 * Aladin (file `properties`, truy vấn MocServer) KHÔNG tính: chúng về được
 * chỉ chứng minh máy chủ còn sống, không chứng minh ảnh đang chảy.
 */
export function isTileResource(url: string): boolean {
  return /\/Norder\d+\//.test(url);
}

/**
 * Nghẽn = đã quá hạn chờ VÀ tile gần nhất (nếu có) không thuộc về khung
 * nhìn hiện tại. Tile của khung nhìn TRƯỚC vẫn đang chảy dở qua lần đổi
 * khung thì không che được nghẽn của khung mới lâu — chúng tắt nhanh, còn
 * tile của khung mới mà về được dù chỉ một ô thì máy chủ đang đáp ứng.
 */
export function shouldShowStall(
  viewChangedAt: number,
  lastTileAt: number,
  now: number,
): boolean {
  return now - viewChangedAt >= STALL_AFTER_MS && lastTileAt <= viewChangedAt;
}

/**
 * Nạp script Aladin từ CDN — đúng MỘT lần cho cả vòng đời trang.
 *
 * Promise giữ ở mức module chứ không trong state: trang bản đồ bầu trời và
 * khối nhúng trong bài viết có thể cùng tồn tại, và React 19 + StrictMode gọi
 * effect hai lần trong dev. Không có singleton thì mỗi lần như thế là thêm một
 * thẻ `<script>` và một lượt tải ~1 MB.
 */
let aladinPromise: Promise<AladinFactory> | null = null;

export function loadAladin(): Promise<AladinFactory> {
  if (aladinPromise) return aladinPromise;

  aladinPromise = new Promise<AladinFactory>((resolve, reject) => {
    if (typeof window === "undefined") {
      reject(new Error("Aladin chỉ chạy được ở trình duyệt"));
      return;
    }

    // Script đã có sẵn (điều hướng client-side quay lại trang) thì dùng luôn
    if (window.A) {
      const factory = window.A;
      factory.init.then(() => resolve(factory)).catch(reject);
      return;
    }

    /*
     * Dọn thẻ của lượt hỏng trước rồi mới dựng thẻ mới.
     *
     * Bản cũ tìm lại thẻ `<script>` đang có và GẮN THÊM listener vào đó.
     * Với một thẻ đã tải xong hoặc đã lỗi thì `load`/`error` sẽ không bao
     * giờ nổ lần nữa, nên promise của lượt "thử lại" treo vĩnh viễn và khung
     * bản đồ đứng ở "Đang tải bản đồ bầu trời…" — không lỗi, không xong, và
     * không còn nút nào bấm được.
     *
     * Trùng lặp trong cùng một lượt sống của trang đã do `aladinPromise` ở
     * mức module chặn rồi, nên cái cần ở đây chỉ là không để lại rác.
     */
    document.querySelector("script[data-aladin]")?.remove();

    const script = document.createElement("script");

    const onLoad = () => {
      const factory = window.A;
      if (!factory) {
        reject(new Error("Script Aladin đã tải nhưng không thấy đối tượng A"));
        return;
      }
      // `A.init` mới là lúc WebAssembly sẵn sàng. Gọi `A.aladin` trước đó hỏng.
      factory.init.then(() => resolve(factory)).catch(reject);
    };

    script.addEventListener("load", onLoad, { once: true });
    script.addEventListener(
      "error",
      () => reject(new Error("Không tải được Aladin Lite")),
      { once: true },
    );

    /*
     * Nạp qua một module trung gian, KHÔNG trỏ `src` thẳng vào gói.
     *
     * Gói `aladin-lite` trên npm là ES module thuần: nó kết thúc bằng
     * `export{P as default}` và KHÔNG gán `window.A` bao giờ. Trỏ thẳng
     * `<script src>` vào nó thì trình duyệt báo lỗi cú pháp ở `export`,
     * sự kiện `load` vẫn nổ, rồi `window.A` vẫn rỗng — đúng nhánh
     * "đã tải nhưng không thấy đối tượng A" ở trên, và người xem nhận
     * thông báo "máy chủ CDS đang bận" cho một lỗi chẳng liên quan gì tới
     * CDS. Đây là lỗi đã bị báo sau lượt đổi CDN ngày 2026-09-11.
     *
     * Bản UMD mà CDS tự phát thì có gán `window.A`, nhưng máy chủ CDS đo
     * được 57 giây cho 1,8 MB — xem `ALADIN_SCRIPT_URL` trong
     * `lib/sky-data.ts`. Nên đường đúng là giữ CDN nhanh và sửa cách nạp.
     *
     * Module trung gian này chịu được CẢ HAI dạng, nên biến môi trường
     * `NEXT_PUBLIC_ALADIN_SCRIPT_URL` trỏ đi đâu cũng chạy:
     *
     *   · gói ESM  → không gán gì, factory nằm ở `default`
     *   · gói UMD  → vỏ UMD tự gán `globalThis.A`, namespace rỗng
     *
     * `?? window.A` ở cuối là nhánh UMD.
     *
     * Dùng blob chứ không dùng script nội tuyến: blob có `src` nên nó là
     * script NGOÀI, và sự kiện `load`/`error` chạy đúng như mọi script
     * khác. Đường dẫn nhập là URL tuyệt đối nên gốc blob không ảnh hưởng
     * tới việc phân giải, và gói đã nhúng sẵn WebAssembly nên nó không đi
     * xin thêm tệp tương đối nào.
     */
    const loader = `import * as m from ${JSON.stringify(ALADIN_SCRIPT_URL)};
window.A = m.default ?? window.A;`;

    const blobUrl = URL.createObjectURL(
      new Blob([loader], { type: "text/javascript" }),
    );

    script.type = "module";
    script.dataset.aladin = "";
    script.src = blobUrl;
    script.async = true;

    // Giải phóng ngay sau khi trình duyệt đã đọc xong, dù thành hay bại.
    const release = () => URL.revokeObjectURL(blobUrl);
    script.addEventListener("load", release, { once: true });
    script.addEventListener("error", release, { once: true });

    document.head.append(script);
  });

  // Hỏng mạng một lần không được khoá vĩnh viễn: xoá cache để lần bấm "thử
  // lại" tiếp theo được phép tải lại từ đầu.
  aladinPromise.catch(() => {
    aladinPromise = null;
  });

  return aladinPromise;
}

/**
 * Aladin Lite v3 vẽ bằng WebGL2. Máy không có thì không có cách nào hạ cấp —
 * phải nói thẳng với người đọc thay vì để một khung đen im lặng.
 */
export function supportsWebGL2(): boolean {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2"));
  } catch {
    return false;
  }
}

/**
 * Bề rộng khung nhìn cần đặt cho Aladin, tính theo tỉ lệ khung hiện tại.
 *
 * Aladin nhận `fov` là bề RỘNG. Với bản đồ bầu trời điều đó vô hại, nhưng quả
 * cầu hành tinh là một đĩa tròn: khung càng bẹt thì chiều cao càng ít độ, và
 * đĩa bị cắt mất hai cực. Thẻ trong lưới là hình vuông nên nhìn đúng, rồi bấm
 * nút toàn màn hình là khung thành 2:1 và Mặt Trời cụt trên cụt dưới.
 *
 * Nên ở chế độ thiên thể, `fovDeg` được hiểu là bề CAO và bề rộng suy ra từ tỉ
 * lệ khung. Quả cầu giữ nguyên kích thước biểu kiến, vuông hay bẹt cũng vậy.
 */
/**
 * Chiều CAO khung nhìn tối đa cho bản đồ bầu trời, tính bằng độ.
 *
 * Phép chiếu SIN vẽ bầu trời thành một ĐĨA: quá một mức nào đó thì mép đĩa lọt
 * vào khung và bốn góc khung thành khoảng đen. Trên máy tính chuyện này không
 * xảy ra vì khung nằm ngang; trên điện thoại thì khung dọc, chiều cao gấp rưỡi
 * chiều ngang, nên chính chiều cao là chiều chạm mép trước.
 *
 * 90° chọn theo một điểm đo thật: ở khung 90°×129,5° (điện thoại, mục tiêu Tâm
 * Dải Ngân Hà) mép đĩa hiện rõ và người dùng báo "ảnh hiển thị khuyết". 90° để
 * lại biên an toàn rộng dưới ngưỡng đó mà vẫn còn là một khung nhìn rất rộng.
 */
const MAX_SKY_HEIGHT_FOV = 90;

/**
 * Khung nhìn ban đầu, đã chỉnh theo HÌNH DẠNG của khung chứa.
 *
 * `fovDeg` trong dữ liệu là bề RỘNG mong muốn, và nó được chọn khi nhìn một
 * khung nằm ngang. Cùng con số đó đặt vào khung dọc của điện thoại sẽ cho một
 * chiều cao lớn hơn nhiều — 90° ngang thành 129,5° dọc — và đó là chỗ hỏng.
 */
function fovForFrame(element: HTMLElement, view: SkyView): number {
  const { width, height } = element.getBoundingClientRect();
  if (!width || !height) return view.fovDeg;

  if (view.planetary) {
    // Aladin chặn cứng ở 180° trong phép chiếu cầu, nên khung càng bẹt thì
    // càng không cứu được bằng fov — đó là lý do khung toàn màn hình của bề
    // mặt thiên thể bị CSS ép về vuông (`.aladin-body-view` trong
    // `globals.css`).
    return Math.min(180, view.fovDeg * Math.max(1, width / height));
  }

  /*
   * Khung nằm ngang thì `width / height` > 1 và trần này lớn hơn mọi `fovDeg`
   * đang có, nên máy tính không đổi gì cả. Chỉ khung dọc mới bị siết.
   *
   * Siết bề RỘNG chứ không siết bề cao, vì `fov` mà Aladin nhận là bề rộng.
   * Sàn 15° để một khung cực hẹp cũng không rơi xuống mức phóng vô nghĩa.
   */
  // Sàn đặt trên chính CÁI TRẦN, không đặt trên kết quả: đặt nhầm chỗ thì
  // mọi mục tiêu phóng gần (M31 ở 3°, hố đen M87 ở 0,4°) đều bị kéo về 15° và
  // bản đồ mở ra ở sai mức phóng hoàn toàn.
  const widthCap = Math.max(15, MAX_SKY_HEIGHT_FOV * (width / height));
  return Math.min(view.fovDeg, widthCap);
}

type UseAladinOptions = {
  /** Chỉ tạo instance khi cờ này bật — đây là cái chốt của lazy loading */
  enabled: boolean;
  /** Khung nhìn ban đầu. Đổi sau đó thì dùng `goTo`, không dựng lại cảnh. */
  initialView: SkyView;
  /**
   * Mở thẳng ở chế độ toàn màn hình.
   *
   * Dùng được vì "toàn màn hình" của Aladin không phải Fullscreen API của
   * trình duyệt — nó chỉ gắn lớp `aladin-fullscreen` để đặt khung thành
   * `position: fixed`. Không có cử chỉ người dùng nào bị đòi hỏi, nên bật
   * ngay lúc khởi tạo là hợp lệ. Xem quy tắc CSS cùng tên trong globals.css.
   */
  fullscreen?: boolean;
};

/**
 * Vòng đời một instance Aladin gắn vào `containerRef`.
 *
 * Instance được tạo MỘT lần khi `enabled` bật, không dựng lại theo prop: dựng
 * lại có nghĩa là tải lại toàn bộ ô tile của vùng trời đang xem. Đổi mục tiêu
 * đi qua `goTo`, đổi survey đi qua `setSurvey` — cả hai đều là lệnh trên
 * instance đang sống.
 */
export function useAladin({
  enabled,
  initialView,
  fullscreen = false,
}: UseAladinOptions) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<AladinInstance | null>(null);
  /**
   * Khảo sát ĐANG hiển thị.
   *
   * Có ref này chỉ để trả lời đúng một câu: lệnh đổi khảo sát sắp gửi có thật
   * sự đổi gì không. Xem `setSurveyOn` bên dưới để biết vì sao câu đó quan
   * trọng đến thế.
   */
  const appliedSurveyRef = useRef<string | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const classObserverRef = useRef<MutationObserver | null>(null);

  const [status, setStatus] = useState<AladinStatus>("idle");
  const [errorKind, setErrorKind] = useState<AladinErrorKind | null>(null);
  /** Máy chủ ảnh đang nghẽn theo nghĩa của `shouldShowStall` — xem ở trên. */
  const [stalled, setStalled] = useState(false);
  /** Mốc lần đổi khung nhìn gần nhất (nạp lần đầu, `goTo`, đổi khảo sát). */
  const viewChangedAtRef = useRef(0);
  /** Mốc tile HiPS gần nhất hoàn tất tải, theo đồng hồ của PerformanceObserver. */
  const lastTileAtRef = useRef(0);
  const [isFullscreen, setIsFullscreen] = useState(fullscreen);
  const fullscreenRef = useRef(fullscreen);
  const [attempt, setAttempt] = useState(0);

  // Khung nhìn ban đầu đọc qua ref: nó chỉ có ý nghĩa ở lần dựng đầu tiên, và
  // đưa vào mảng phụ thuộc sẽ khiến mỗi lần cha render lại là một lần dựng lại.
  const initialViewRef = useRef(initialView);
  initialViewRef.current = initialView;

  useEffect(() => {
    if (!enabled) return;

    const container = containerRef.current;
    if (!container) return;

    if (!supportsWebGL2()) {
      setErrorKind("webgl");
      setStatus("error");
      return;
    }

    let cancelled = false;
    setErrorKind(null);
    setStatus("loading");

    loadAladin()
      .then((factory) => {
        if (cancelled || !containerRef.current) return;

        const view = initialViewRef.current;

        const instance = factory.aladin(container, {
          survey: view.survey ?? DEFAULT_SURVEY,
          fov: fovForFrame(container, view),
          fullScreen: fullscreenRef.current,
          // Xem chú thích `planetary` ở SkyView: bề mặt thiên thể phải để
          // Aladin tự chọn hệ toạ độ theo `hips_body`.
          ...(view.planetary ? {} : { cooFrame: "ICRS" as const }),
          // Cùng màu với `bg-[#04060e]` của khung ngoài và với lớp phủ toàn
          // màn hình. Không đặt thì canvas xoá bằng xám mặc định của Aladin và
          // khung nổi lên thành một ô sáng giữa giao diện tối.
          backgroundColor: ALADIN_BACKGROUND,
          // Vòng ngắm chỉ có nghĩa khi đang nhắm vào một điểm trên trời. Đặt
          // lên giữa quả cầu hành tinh thì nó chỉ là vệt bẩn giữa màn hình.
          showReticle: !view.planetary,
          showZoomControl: true,
          /*
           * Tắt nút toàn màn hình của Aladin.
           *
           * Thư viện ảnh đã mở thẳng ở chế độ toàn màn hình ngay khi bấm vào
           * bìa, nên cái nút này chỉ còn một việc: thoát ra khung nhỏ trong
           * thẻ — trạng thái không ai muốn tới, vì đã bấm để xem to thì không
           * bấm tiếp để xem nhỏ. Đường quay lại là breadcrumb.
           *
           * Nó cũng là nút duy nhất trong khung do Aladin tự vẽ, nên nó không
           * theo kiểu dáng của các nút còn lại và luôn lệch một nhịp.
           */
          showFullscreenControl: false,
          showLayersControl: false,
          showGotoControl: false,
          showShareControl: false,
          showSimbadPointerControl: false,
          showProjectionControl: false,
          showSettingsControl: false,
          showContextMenu: false,
          // Trên bề mặt hành tinh, ô này vẫn in RA/Dec của thiên cầu — một
          // con số không liên quan gì tới chỗ con trỏ đang chỉ trên quả cầu.
          // Thà không hiện còn hơn hiện sai.
          showCooLocation: !view.planetary,
          showFrame: false,
        });

        instance.gotoRaDec(view.ra, view.dec);

        instanceRef.current = instance;
        appliedSurveyRef.current = view.survey ?? DEFAULT_SURVEY;
        // Khung nhìn đầu tiên cũng là một lần đổi khung nhìn cho đồng hồ
        // nghẽn: từ khoảnh khắc này tile bắt đầu được xin.
        viewChangedAtRef.current = performance.now();
        setStalled(false);
        setStatus("ready");

        // Toàn màn hình đổi tỉ lệ khung mà không dựng lại instance, nên bề
        // rộng phải tính lại. Aladin cũng quan sát chính div này để dựng lại
        // canvas; hai observer không giẫm lên nhau vì `setFoV` chỉ đổi độ, và
        // không đổi kích thước phần tử — không có vòng lặp bố cục.
        if (view.planetary && typeof ResizeObserver !== "undefined") {
          /* Tỉ lệ khung của lần chỉnh gần nhất.

             Observer nổ cho MỌI lần đổi kích thước, kể cả đổi thuần chiều
             cao khi thanh địa chỉ trên điện thoại trượt đi. Với những lần
             ấy thì không có gì phải tính lại, mà mỗi lần gọi `setFoV` là
             một lần Aladin dựng lại cảnh — đủ để thành rung nếu chúng dồn
             lại. Chỉ tỉ lệ đổi mới đáng chạm vào FOV. */
          let lastRatio = 0;

          const observer = new ResizeObserver(() => {
            const live = instanceRef.current;
            if (!live) return;

            const { width, height } = container.getBoundingClientRect();
            if (!width || !height) return;

            const ratio = width / height;
            if (Math.abs(ratio - lastRatio) < 0.01) return;
            lastRatio = ratio;

            /* Giữ NGUYÊN mức phóng người xem đang đặt, chỉ tính lại bề rộng
               theo tỉ lệ khung mới.

               Bản cũ gọi `fovForFrame(container, view)` — tức tính lại từ
               `view.fovDeg`, giá trị BAN ĐẦU. Mọi lần khung đổi kích thước
               đều ném mức phóng người xem vừa đặt và kéo về mặc định. Với bề
               mặt thiên thể thì `fovDeg` là 180, nên phóng to bao nhiêu cũng
               bị bật ngược về "nhìn trọn quả cầu".

               Và khung đổi kích thước nhiều hơn ta tưởng: bấm nút tự quay làm
               nhãn nút đổi chữ, hàng điều khiển xuống dòng, khung co lại một
               nhịp — đủ để observer nổ. Trên điện thoại, thanh địa chỉ trượt
               đi khi cuộn cũng đổi chiều cao khung. Đó là lỗi "phóng to rồi
               thu nhỏ rồi bấm tự quay thì hỏng" đã bị báo.

               `getFov()` trả [rộng, cao] tính bằng độ. Đại lượng cần giữ là
               chiều NHỎ hơn: nó quyết định kích thước biểu kiến của quả cầu,
               còn chiều lớn hơn chỉ là phần lề thừa của khung bẹt.

               Phép này luỹ đẳng — khung không đổi tỉ lệ thì kết quả bằng đúng
               giá trị đang có, nên không có vòng lặp observer. */
            const [fovWidth, fovHeight] = live.getFov();
            const held = Math.min(fovWidth, fovHeight);
            if (!held || !Number.isFinite(held)) return;

            live.setFoV(Math.min(180, held * Math.max(1, ratio)));
          });
          observer.observe(container);
          resizeObserverRef.current = observer;
        }

        /**
         * Aladin bật/tắt toàn màn hình bằng cách gắn lớp `aladin-fullscreen`
         * lên chính div này, không phát sự kiện nào ra ngoài. Theo dõi thuộc
         * tính `class` là đường duy nhất để React biết — và React cần biết để
         * đặt nút quay lại cho đúng chỗ: trong thẻ thì tuyệt đối, ở toàn màn
         * hình thì cố định và nằm trên lớp phủ.
         */
        if (typeof MutationObserver !== "undefined") {
          const sync = () =>
            setIsFullscreen(container.classList.contains("aladin-fullscreen"));

          const classObserver = new MutationObserver(sync);
          classObserver.observe(container, {
            attributes: true,
            attributeFilter: ["class"],
          });
          classObserverRef.current = classObserver;
          sync();
        }
      })
      .catch(() => {
        if (!cancelled) {
          setErrorKind("load");
          setStatus("error");
        }
      });

    return () => {
      cancelled = true;

      resizeObserverRef.current?.disconnect();
      resizeObserverRef.current = null;

      classObserverRef.current?.disconnect();
      classObserverRef.current = null;
      setIsFullscreen(false);

      instanceRef.current?.destroy?.();
      instanceRef.current = null;

      // Aladin nhét canvas và thanh công cụ vào container bằng DOM thuần.
      // React tưởng div này rỗng nên không dọn giúp; không dọn tay thì lần
      // effect thứ hai của StrictMode chồng thêm một bản đồ nữa lên bản cũ.
      container.replaceChildren();
    };
  }, [enabled, attempt]);

  /*
   * Đồng hồ nghẽn tile.
   *
   * PerformanceObserver nhìn MỌI resource của trang, nên một tile do bất kỳ
   * khung Aladin nào trên trang tải về cũng tính là "máy chủ đang đáp ứng" —
   * đúng bản chất của sự cố: nghẽn là nghẽn ở máy chủ, không phải ở một
   * khung. Không có PerformanceObserver (trình duyệt quá cũ) thì tính năng
   * tắt lặng lẽ: thà không có thông báo còn hơn thông báo bừa.
   *
   * Chỉ chạy khi `ready`: trước đó đã có lớp phủ loading/error riêng.
   */
  useEffect(() => {
    if (status !== "ready") return;
    if (typeof PerformanceObserver === "undefined") return;

    const observer = new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!isTileResource(entry.name)) continue;
        lastTileAtRef.current = performance.now();
        setStalled(false);
      }
    });
    observer.observe({ type: "resource" });

    const timer = window.setInterval(() => {
      if (
        shouldShowStall(
          viewChangedAtRef.current,
          lastTileAtRef.current,
          performance.now(),
        )
      ) {
        setStalled(true);
      }
    }, 2_000);

    return () => {
      observer.disconnect();
      window.clearInterval(timer);
    };
  }, [status]);

  const goTo = useCallback((view: SkyView) => {
    const instance = instanceRef.current;
    if (!instance) return;

    viewChangedAtRef.current = performance.now();
    setStalled(false);
    instance.gotoRaDec(view.ra, view.dec);
    if (containerRef.current) {
      instance.setFoV(fovForFrame(containerRef.current, view));
    }

    /*
     * Chỉ gửi lệnh đổi khảo sát khi khảo sát THẬT SỰ đổi.
     *
     * Đây là bản sửa cho lỗi "ảnh bầu trời vỡ thành hình thoi", tái hiện được
     * và đã dựng lại bằng Chrome điều khiển từ xa: mở trang, bấm thẻ Thiên hà
     * M87, và khung đứng nguyên ở lớp xem trước order 3 — không tự khỏi sau
     * 20 giây, trong khi mở thẳng `?object=m87` thì nét trong 3 giây.
     *
     * Nguyên nhân: `applyTarget` luôn đặt `survey` cho khung nhìn mới, kể cả
     * khi nó bằng đúng khảo sát đang xem (phần lớn thiên thể không khai
     * `survey` riêng nên rơi về `DEFAULT_SURVEY`). `goTo` vì thế gọi
     * `setBaseImageLayer` ở ĐÚNG khoảnh khắc `setFoV` vừa nhảy từ 90° xuống
     * 0,4° — Aladin dựng lại lớp HiPS từ đầu trong lúc phép bay còn dở, và
     * lớp mới không bao giờ xin tiếp tile ở độ phân giải cần thiết.
     *
     * Bài học rộng hơn: một lệnh "đặt lại giá trị đang có" trông vô hại vì nó
     * luỹ đẳng về KẾT QUẢ, nhưng nó không luỹ đẳng về CHI PHÍ và về trạng
     * thái trung gian. Với một thư viện đồ hoạ đang chạy dở một chuyển động,
     * chi phí ấy chính là lỗi.
     */
    if (view.survey && view.survey !== appliedSurveyRef.current) {
      setSurveyOn(instance, view.survey);
      appliedSurveyRef.current = view.survey;
    }
  }, []);

  /**
   * Đổi tâm khung nhìn mà KHÔNG chạm vào mức phóng.
   *
   * `goTo` gọi cả `setFoV`, hợp khi nhảy tới một mục tiêu mới nhưng sai khi
   * dùng cho chuyển động liên tục: mỗi khung nó sẽ kéo mức phóng về giá trị
   * tính từ khung nhìn ban đầu, tức là giật lại mọi thao tác phóng to của
   * người xem, mỗi vài chục mili giây một lần.
   */
  const panTo = useCallback((ra: number, dec: number) => {
    instanceRef.current?.gotoRaDec(ra, dec);
  }, []);

  /** Tâm khung nhìn hiện tại, để chuyển động tiếp tục từ đúng chỗ đang đứng. */
  const centre = useCallback((): [number, number] | null => {
    return instanceRef.current?.getRaDec() ?? null;
  }, []);

  /**
   * Bề rộng khung nhìn hiện tại, đơn vị độ — chiều NHỎ hơn trong hai chiều.
   *
   * Chuyển động tự quay cần biết số này: quay 0,18° mỗi nhịp trên một khung
   * rộng 180° gần như không thấy, nhưng trên một khung đã phóng tới 10° thì
   * cùng bước ấy là một cú nhảy 2% bề ngang mỗi 60 ms. Bước phải tỉ lệ với
   * mức phóng thì tốc độ TRÔI TRÊN MÀN HÌNH mới không đổi.
   */
  const fov = useCallback((): number | null => {
    const pair = instanceRef.current?.getFov();
    if (!pair) return null;
    const value = Math.min(pair[0], pair[1]);
    return Number.isFinite(value) && value > 0 ? value : null;
  }, []);

  const setSurvey = useCallback((surveyId: string) => {
    const instance = instanceRef.current;
    if (!instance || surveyId === appliedSurveyRef.current) return;

    viewChangedAtRef.current = performance.now();
    setStalled(false);
    setSurveyOn(instance, surveyId);
    appliedSurveyRef.current = surveyId;
  }, []);

  /** Dựng lại từ đầu sau khi lỗi — dùng cho nút "thử lại". */
  const retry = useCallback(() => setAttempt((value) => value + 1), []);

  /**
   * Bật/tắt toàn màn hình.
   *
   * Gắn thẳng lớp `aladin-fullscreen` lên container — đúng cái Aladin tự làm
   * khi người ta bấm nút của nó. KHÔNG gọi một method nào của instance: Aladin
   * đổi tên method giữa các bản v3 (xem `setSurveyOn`), và `src/types/aladin.ts`
   * không khai báo method toàn màn hình nào, nên gọi bừa là đặt cược vào một
   * API không có hợp đồng.
   *
   * Gắn lớp thì đi qua đúng đường đã có sẵn và đã kiểm: `ResizeObserver` tính
   * lại khung nhìn theo tỉ lệ khung mới, `MutationObserver` cập nhật
   * `isFullscreen` cho React. Cả hai đều đang chạy sẵn cho nút của Aladin.
   *
   * KHÔNG dùng Fullscreen API của trình duyệt: nó đòi cử chỉ người dùng, bị
   * iframe chặn, và trên iOS Safari thì không có cho phần tử thường. Lớp CSS
   * `position: fixed` phủ kín viewport cho kết quả giống hệt ở mọi nơi.
   */
  const toggleFullscreen = useCallback(() => {
    containerRef.current?.classList.toggle("aladin-fullscreen");
  }, []);

  return {
    containerRef,
    status,
    errorKind,
    stalled,
    isFullscreen,
    toggleFullscreen,
    goTo,
    panTo,
    centre,
    fov,
    setSurvey,
    retry,
  } as const;
}

/**
 * CDS đổi tên method này giữa các bản v3 và chúng ta bám kênh `latest`, nên
 * gọi cái nào có. Không có cái nào thì bỏ qua: giữ nguyên survey cũ vẫn hơn
 * ném lỗi làm chết cả khung bản đồ.
 */
function setSurveyOn(instance: AladinInstance, surveyId: string): void {
  if (typeof instance.setBaseImageLayer === "function") {
    instance.setBaseImageLayer(surveyId);
    return;
  }
  instance.setImageSurvey?.(surveyId);
}
