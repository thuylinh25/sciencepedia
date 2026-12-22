"use client";

// Client: toàn bộ trạng thái của trình xem (hệ đang bật, cấu trúc đang chọn,
// độ tách) đổi theo từng thao tác chuột/chạm. Component vẫn được SSR: tiêu đề,
// khung và thông báo "đang tải" có trong HTML đầu tiên. Chỉ cảnh WebGL là
// `ssr: false`, nạp động bên dưới.

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Eye,
  EyeOff,
  Info,
  LayoutGrid,
  Layers3,
  Pause,
  RotateCcw,
  RotateCw,
  Scan,
  ScanEye,
  Search,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import { cn } from "@/lib/utils";
import { ToolBreadcrumb } from "@/components/tools/tool-breadcrumb";
import {
  DEFAULT_VISIBLE,
  ORGAN_PRESET,
  CONCEPT_COUNT,
  effectivePeel,
  peelToExplode,
  PIECE_COUNT,
  TOTAL_PART_COUNT,
  SYSTEM_IDS,
  atlasSchema,
  correctSystems,
  type Atlas,
  type Concept,
  type SceneState,
  type SystemId,
  type View,
} from "@/lib/human-atlas/anatomy";
import { ANATOMY_DATA_FILE, anatomyDataUrl, atlasDataUrl } from "@/lib/human-atlas/assets";
import {
  anatomyDataSchema,
  type AnatomyData,
} from "@/lib/human-atlas/structures";
import { decodeModelResponse } from "@/lib/human-atlas/model-download";
import { ATLAS_PROVENANCE } from "@/lib/human-atlas/provenance";
import {
  REMOVED_SYSTEMS,
  SYSTEM_ORDER,
  SYSTEM_REAPPLY_EVENT,
  isBrowsableSystem,
} from "@/lib/human-atlas/systems";
import { displayName } from "@/lib/human-atlas/names-vi";
import {
  buildSearchIndex,
  resolveStructure,
  structureSlug,
  type SearchIndex,
} from "@/lib/human-atlas/search";
import type { StructureArticle } from "@/lib/human-atlas/structure-links";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { AtlasErrorBoundary } from "@/components/human-atlas/atlas-error-boundary";
import { AtlasCoachMarks } from "@/components/human-atlas/coach-marks";
import { FpsMeter } from "@/components/human-atlas/fps-meter";
import { PANEL } from "@/components/human-atlas/panel";
import { StructureSearch } from "@/components/human-atlas/structure-search";
import { StructuresPanel } from "@/components/human-atlas/structures-panel";
import { SystemsPanel } from "@/components/human-atlas/systems-panel";

import { ViewsGallery } from "@/components/human-atlas/views-gallery";
import { isSystemView, isUsableView, overviewFor, viewById, viewParts } from "@/lib/human-atlas/views";
import { viewStructures, type AnatomicalStructure } from "@/lib/human-atlas/atlas-model";
import { withSupplements } from "@/lib/human-atlas/supplements";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import type { SceneError } from "@/components/human-atlas/anatomy-scene";
import { useContentActivity } from "@/hooks/use-content-activity";
import { useSlowConnection } from "@/lib/hooks/use-slow-connection";
import { useAutoRotate } from "@/lib/hooks/use-auto-rotate";

/**
 * three.js (~600 KB) và cảnh chỉ tải khi trang này chạy ở trình duyệt:
 * `ssr: false` + `import()` động tách chúng thành chunk riêng, nên trang chủ
 * và trang bài viết không mang theo một byte nào của atlas.
 */
const AnatomyScene = dynamic(() => import("@/components/human-atlas/anatomy-scene"), {
  ssr: false,
});

/**
 * Bảng chi tiết kéo theo ~250 KB JSON mô tả (`descriptions.generated.json`,
 * `group-descriptions.generated.json`) mà chỉ cần khi người đọc chọn một cấu
 * trúc. Tách khỏi chunk của trang; tải sẵn ở nền khi atlas đã dùng được (xem
 * `usable`), nên lần chọn đầu không phải chờ.
 */
const loadStructureDetail = () => import("@/components/human-atlas/structure-detail");
const StructureDetail = dynamic(() => loadStructureDetail().then((m) => m.StructureDetail), {
  ssr: false,
});

const VIEWS: { id: View; key: "threeQuarter" | "front" | "side" | "back" }[] = [
  { id: "three-quarter", key: "threeQuarter" },
  { id: "front", key: "front" },
  { id: "side", key: "side" },
  { id: "back", key: "back" },
];

const initial: SceneState = {
  explode: 0,
  visible: DEFAULT_VISIBLE,
  selected: [],
  isolate: false,
  // Nhìn thẳng: hộp bao chiếu lên màn đúng bằng chiều cao cơ thể, nên khung
  // mặc định to nhất có thể mà không cắt đầu/chân. Nhìn ¾ vẫn có ở cột camera.
  view: "front",
  // Cổng tự xoay mở sẵn; hook useAutoRotate quyết định mặc định thật
  // theo giảm chuyển động/Save-Data (xem effectiveRotate).
  rotate: true,
  reset: 0,
  focus: 0,
};

type Failure = SceneError | "catalog";

/**
 * Danh mục đã parse, giữ qua các lần mount: đổi vi ↔ en là một route khác, viewer
 * mount lại — không cần tải và chạy Zod lại trên 1,3 MB JSON. Hỏng thì bỏ, để
 * "Thử lại" tải mới. Không giữ HÌNH HỌC ở đây: hàng trăm MB sau giải nén mà giữ
 * khi rời trang là rò bộ nhớ; khối hình học đã có đệm HTTP `immutable`.
 */
let catalogCache: Promise<Atlas> | null = null;
function cachedCatalog(): Promise<Atlas> {
  catalogCache ??= loadCatalog().catch((error: unknown) => {
    catalogCache = null;
    throw error;
  });
  return catalogCache;
}

async function loadCatalog(): Promise<Atlas> {
  // Bản gzip nhẹ hơn 6 lần (220 KB so với 1,3 MB); trình duyệt thiếu
  // DecompressionStream thì lấy bản thô.
  const compressed = typeof DecompressionStream !== "undefined";
  // Không gắn AbortSignal: lời hứa dùng chung giữa các lần mount (`cachedCatalog`).
  const response = await fetch(atlasDataUrl(compressed ? "atlas.json.gz" : "atlas.json"));
  const buffer = await decodeModelResponse(response, null, compressed);
  const parsed = atlasSchema.safeParse(JSON.parse(new TextDecoder().decode(buffer)));
  if (!parsed.success) throw new Error(`atlas.json sai cấu trúc: ${parsed.error.message}`);
  return withSupplements(correctSystems(parsed.data));
}

/**
 * Dữ liệu FMA (tên Latin, đồng nghĩa, cha, TA98) — lớp làm giàu, không bắt
 * buộc. Tải SAU danh mục và không chặn gì: hỏng hay chưa phát hành
 * (`ANATOMY_DATA_FILE` null) thì atlas chạy y như trước, chỉ thiếu các dòng ấy.
 */
async function loadAnatomy(signal: AbortSignal): Promise<AnatomyData | null> {
  if (!ANATOMY_DATA_FILE) return null;
  // Cùng cách với `loadCatalog`: bản gzip 123 KB thay vì 1,5 MB thô.
  const compressed = typeof DecompressionStream !== "undefined";
  const response = await fetch(
    anatomyDataUrl(compressed ? `${ANATOMY_DATA_FILE}.gz` : ANATOMY_DATA_FILE),
    { signal },
  );
  const buffer = await decodeModelResponse(response, null, compressed);
  const parsed = anatomyDataSchema.safeParse(JSON.parse(new TextDecoder().decode(buffer)));
  if (!parsed.success) throw new Error(`dữ liệu FMA sai cấu trúc: ${parsed.error.message}`);
  return parsed.data;
}

/** `?structure=` trỏ tới khái niệm; dùng slug tiếng Anh, trùng tên thì dùng mã FMA. */
function linkValue(index: SearchIndex, concept: Concept): string {
  const slug = structureSlug(concept.name);
  return index.bySlug.get(slug)?.id === concept.id ? slug : concept.id;
}

function writeStructureParam(value: string | null) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set("structure", value);
  else url.searchParams.delete("structure");
  // `replaceState` chứ không `router.replace`: đổi URL để chia sẻ được, không
  // render lại route và không thêm một mục lịch sử cho mỗi lần chạm.
  window.history.replaceState(window.history.state, "", url);
}

/**
 * `?view=`: người đọc CHỌN một góc nhìn thì thêm một mục lịch sử (`push`) — đi
 * từ "Phổi" sang "Phổi phải" rồi bấm Back phải về "Phổi". Rời góc nhìn vì đụng
 * tới tập hệ thì chỉ thay URL, như `?structure=`. Next đồng bộ
 * `useSearchParams` với pushState/replaceState gốc, nên Back/Forward chạy qua
 * cùng hiệu ứng đọc `?view=` bên dưới.
 */
function writeViewParam(value: string | null, push = false) {
  const url = new URL(window.location.href);
  if (value) url.searchParams.set("view", value);
  else url.searchParams.delete("view");
  if (push) window.history.pushState(null, "", url);
  else window.history.replaceState(window.history.state, "", url);
}

export function HumanAtlas({
  articles,
}: {
  /** Mã FMA → bài đã kiểm là PUBLISHED lúc render trang. */
  articles: Record<string, StructureArticle[]>;
}) {
  const t = useTranslations("humanAtlas");
  const tCommon = useTranslations("common");
  const locale = useLocale();
  // Giao diện tối là chính thức duy nhất (P1-8, docs/decisions/) —
  // cảnh atlas luôn dựng trên nền tối.
  const dark = true;

  const [attempt, setAttempt] = useState(0);
  /*
   * PERF-08 (kiểm toán UX 2026-12-15): Save-Data/mạng ≤3G thì hoãn
   * lần tải đầu ~5,2 MB tới khi người đọc bấm tải — số đo lại
   * 2026-12-15 (HEAD R2) khớp ghi chú dataUsage từng byte: danh mục
   * gzip 213.476 B + 3 khối xương khung mặc định 4.945.560 B; đủ 34
   * khối mọi hệ 52.225.729 B. Kết nối thường giữ nguyên tải ngay.
   */
  const slowConnection = useSlowConnection();
  const [loadApproved, setLoadApproved] = useState(false);
  const loadDeferred = slowConnection && !loadApproved;
  const [atlas, setAtlas] = useState<Atlas | null>(null);
  const [anatomy, setAnatomy] = useState<AnatomyData | null>(null);
  const [failure, setFailure] = useState<Failure | null>(null);
  const [progress, setProgress] = useState(0);
  const [state, setState] = useState<SceneState>(initial);
  /*
   * DELTA-C5/C1/C4: tự xoay qua hook chung thay cho matchMedia đọc
   * một lần lúc khởi tạo state — bản cũ đọc window ngay trong
   * initializer (server và client cho hai giá trị khác nhau, lệch
   * hydration, và đổi tuỳ chọn hệ thống sau đó không ai nghe).
   * `state.rotate` nay là cổng "chưa bị chọn mảnh/góc nhìn chặn":
   * mọi lối chọn đặt nó false để dừng quay; trạng thái quay thật là
   * hook (mặc định bật, giảm chuyển động/Save-Data mặc định tắt, bấm
   * tay ghi đè, 55s tự dừng) VÀ cổng ấy.
   */
  const autoRotate = useAutoRotate();
  const effectiveRotate = autoRotate.spinning && state.rotate;
  const toggleRotate = () => {
    if (effectiveRotate) {
      autoRotate.setSpinning(false);
    } else {
      setState((s) => ({ ...s, rotate: true }));
      autoRotate.setSpinning(true);
    }
  };
  /** State mới nhất cho handler ổn định (chạm vào cảnh) — không phải gắn lại handler mỗi lần đổi. */
  const isolateRef = useRef(state);
  useEffect(() => {
    isolateRef.current = state;
  }, [state]);
  /**
   * "Hiện giải phẫu xung quanh" gắn với ĐÚNG mảng vùng chọn lúc bấm (so theo tham
   * chiếu): mọi lối đổi vùng chọn (chạm mảnh khác, tìm, đổi hệ, Đặt lại…) tạo mảng
   * mới nên tự rời chế độ này, không phải nhớ tắt ở từng lối.
   */
  const [surroundFor, setSurroundFor] = useState<string[] | null>(null);
  const surround = !state.isolate && state.selected.length > 0 && surroundFor === state.selected;
  const surroundRef = useRef(surround);
  useEffect(() => {
    surroundRef.current = surround;
  }, [surround]);
  /** Nút Xem riêng ↔ Hiện giải phẫu xung quanh (bảng chi tiết và thanh chọn nhiều). */
  const toggleIsolate = () => {
    setSurroundFor(state.isolate ? state.selected : null);
    setState((s) => ({ ...s, isolate: !s.isolate, explode: 0 }));
  };
  const [panel, setPanel] = useState<"layers" | "search" | null>(null);
  /* Điện thoại mặc định chỉ icon mắt (Linh 20:57 22/12/2026): bấm
     mắt mới ra khung điều hướng, bấm lại ẩn. Màn rộng luôn hiện
     chrome (lớp atlas-phone:hidden chỉ áp điện thoại). */
  const [chromeOpen, setChromeOpen] = useState(false);
  const chromeHiddenPhone = !chromeOpen && "atlas-phone:hidden";
  const [gallery, setGallery] = useState(false);
  // Ảnh thu nhỏ chỉ chụp sau lần mở lưới đầu tiên: mỗi ảnh là một lượt vẽ cả mô
  // hình, chụp ngay khi tải là giật khung trên máy yếu cho người không mở lưới.
  const [galleryOpened, setGalleryOpened] = useState(false);
  const [thumbnails, setThumbnails] = useState<Record<string, string>>({});
  /** Thẻ lưới đang hiện — cảnh chụp chúng trước (xem `thumbOrder` trong anatomy-scene). */
  const [thumbnailPriority, setThumbnailPriority] = useState<string[]>([]);
  const onThumbnail = useCallback(
    (id: string, url: string) => setThumbnails((m) => ({ ...m, [id]: url })),
    [],
  );
  const [details, setDetails] = useState(false);
  const [about, setAbout] = useState(false);
  const [chosen, setChosen] = useState<Concept | null>(null);
  /**
   * Các cấu trúc chọn CÙNG LÚC từ ô tìm (nút ＋ / Shift+Enter) — xương đùi và xương
   * chày, tim và phổi… Một phần tử = chọn thường. Nhiều phần tử: `chosen` null (bảng
   * chi tiết nói về MỘT cấu trúc, không gộp được), mô hình xem riêng hợp của chúng.
   */
  const [picked, setPicked] = useState<Concept[]>([]);
  const pickedRef = useRef(picked);
  useEffect(() => {
    pickedRef.current = picked;
  }, [picked]);
  const [focusDetail, setFocusDetail] = useState(false);
  /** Người đọc đã chạm/kéo lần nào chưa — để hạ độ nổi của dòng gợi ý thao tác. */
  const [interacted, setInteracted] = useState(false);
  const deepLinked = useRef(false);

  // --------------------------------------------------------- tải danh mục
  useEffect(() => {
    // PERF-08: đang hoãn vì kết nối chậm thì chưa chạm mạng; bấm
    // "Tải mô hình 3D" đổi loadDeferred và effect chạy lại từ đầu.
    if (loadDeferred) return;
    let live = true;
    setFailure(null);
    setProgress(0);
    cachedCatalog()
      .then((value) => {
        if (live) setAtlas(value);
      })
      .catch((error: unknown) => {
        if (!live) return;
        console.error("[human-atlas] không tải được danh mục:", error);
        setFailure("catalog");
      });
    return () => {
      live = false;
    };
  }, [attempt, loadDeferred]);

  const loaded = atlas !== null;
  useEffect(() => {
    if (!loaded) return;
    const abort = new AbortController();
    loadAnatomy(abort.signal)
      .then(setAnatomy)
      .catch((error: unknown) => {
        if (error instanceof DOMException && error.name === "AbortError") return;
        console.error("[human-atlas] không tải được dữ liệu FMA:", error);
      });
    return () => abort.abort();
  }, [loaded]);

  const index = useMemo(
    () => (atlas ? buildSearchIndex(atlas, anatomy) : null),
    [atlas, anatomy],
  );
  const parts = useMemo(() => new Map(atlas?.parts.map((p) => [p.id, p])), [atlas]);
  const counts = useMemo(() => {
    const out = Object.fromEntries(SYSTEM_IDS.map((id) => [id, 0])) as Record<SystemId, number>;
    atlas?.parts.forEach((p) => {
      out[p.system] += 1;
    });
    return out;
  }, [atlas]);
  const activeSystems = useMemo(
    () =>
      atlas
        ? SYSTEM_IDS.filter((id) => counts[id] > 0 && !REMOVED_SYSTEMS.includes(id))
        : [...SYSTEM_IDS],
    [atlas, counts],
  );

  const selectedParts = state.selected
    .map((id) => parts.get(id))
    .filter((p): p is NonNullable<typeof p> => !!p);
  const activeView = viewParts(state.viewId);
  const systemView = isSystemView(viewById(state.viewId));
  const viewHidden = useMemo(() => (activeView ? new Set(activeView.hide) : null), [activeView]);
  /** Góc nhìn theo hệ: chỉ tập nổi bật + bối cảnh được vẽ. */
  const viewOnly = useMemo(
    () => (activeView && systemView ? new Set([...activeView.focus, ...(activeView.context ?? [])]) : null),
    [activeView, systemView],
  );
  // ------------------------------------------ cấu trúc của góc nhìn đang mở
  const structures = useMemo(() => viewStructures(state.viewId), [state.viewId]);
  const hiddenParts = useMemo(
    () => new Set(state.viewId && state.hiddenIn?.viewId === state.viewId ? state.hiddenIn.parts : []),
    [state.viewId, state.hiddenIn],
  );
  /**
   * Cấu trúc đang chọn từ bảng. Suy từ tập mảnh đang chọn chứ không tin riêng id:
   * bấm một mảnh trên mô hình, tìm kiếm hay "Đặt lại" đổi `selected` mà không phải
   * nhớ xoá id ở từng lối ấy.
   */
  const [structureId, setStructureId] = useState<string | null>(null);
  const selectedStructure =
    structures.find(
      (s) =>
        s.id === structureId &&
        s.parts.length === state.selected.length &&
        s.parts.every((id) => state.selected.includes(id)),
    ) ?? null;
  const setHidden = (parts: string[]) =>
    setState((s) => (s.viewId ? { ...s, hiddenIn: parts.length ? { viewId: s.viewId, parts } : null } : s));
  const selectStructure = (item: AnatomicalStructure) => {
    setDetails(false);
    if (selectedStructure?.id === item.id) {
      setStructureId(null);
      setState((s) => ({ ...s, selected: [], isolate: false }));
      return;
    }
    setStructureId(item.id);
    setState((s) => ({ ...s, selected: [...item.parts], isolate: false, rotate: false, focus: s.focus + 1 }));
  };
  const toggleStructure = (item: AnatomicalStructure) => {
    const off = item.parts.every((id) => hiddenParts.has(id));
    const next = new Set(hiddenParts);
    item.parts.forEach((id) => (off ? next.delete(id) : next.add(id)));
    setHidden([...next]);
    // Ẩn đúng cấu trúc đang chọn / xem riêng: bỏ chọn, không để "xem riêng" một thứ vô hình.
    if (!off && selectedStructure?.id === item.id) {
      setStructureId(null);
      setState((s) => ({ ...s, selected: [], isolate: false }));
    }
  };
  const isolateStructure = (item: AnatomicalStructure) => {
    setDetails(false);
    if (selectedStructure?.id === item.id && state.isolate) {
      setState((s) => ({ ...s, isolate: false }));
      return;
    }
    setStructureId(item.id);
    setHidden([...hiddenParts].filter((id) => !item.parts.includes(id)));
    setState((s) => ({ ...s, selected: [...item.parts], isolate: true, explode: 0, rotate: false }));
  };
  const showAllStructures = () => {
    setStructureId(null);
    setDetails(false);
    setState((s) => ({ ...s, hiddenIn: null, selected: [], isolate: false, fitFrame: (s.fitFrame ?? 0) + 1 }));
  };

  const visibleCount =
    atlas?.parts.filter((p) =>
      !hiddenParts.has(p.id) &&
      (state.isolate
        ? state.selected.includes(p.id)
        : (viewOnly
            ? viewOnly.has(p.id)
            : viewHidden
              ? p.system !== "integumentary" && !viewHidden.has(p.id)
              : state.visible.includes(p.system)) || state.selected.includes(p.id)),
    ).length ?? 0;
  const detailOpen = details && selectedParts.length > 0 && !!chosen;
  /** Mảnh của riêng cấu trúc đang mở bảng — khác `selectedParts` khi đang chọn nhiều cấu trúc. */
  const chosenParts = (chosen?.elements ?? [])
    .map((id) => parts.get(id))
    .filter((p): p is NonNullable<typeof p> => !!p);

  // ---------------------------------------------------------- thao tác
  const choose = useCallback(
    (
      concept: Concept,
      { focus = true, userInitiated = true, isolate = false } = {},
    ) => {
      setChosen(concept);
      setPicked([concept]);
      setState((s) => ({
        ...s,
        selected: concept.elements,
        isolate,
        rotate: false,
        focus: focus ? s.focus + 1 : s.focus,
      }));
      setDetails(true);
      setFocusDetail(userInitiated);
      setPanel(null);
      if (index && userInitiated) writeStructureParam(linkValue(index, concept));
    },
    [index],
  );

  const choosePart = useCallback(
    (id: string) => {
      const p = parts.get(id);
      if (!p) return;
      // Đang "Xem riêng" thì cái chạm được chỉ có thể là mảnh trong vùng chọn: chạm vào
      // nó KHÔNG phải chọn lại — bản trước đặt isolate false và vùng chọn một mảnh, nên
      // chạm vào đốt sống đang xem riêng là bật về toàn cơ thể (chủ sản phẩm báo
      // 2026-10-01). Giữ nguyên, chỉ mở lại bảng chi tiết.
      if ((isolateRef.current.isolate || surroundRef.current) && isolateRef.current.selected.includes(id)) {
        // Đang xem riêng NHIỀU cấu trúc (link từ bài Tác động cột sống mở cả loạt đốt
        // sống): `chosen` null nên chỉ bật `details` là không hiện gì (chủ sản phẩm báo
        // 2026-10-05). Mở bảng cho đúng cấu trúc vừa chạm, giữ nguyên tập đang xem riêng.
        if (pickedRef.current.length > 1) {
          const concept =
            pickedRef.current.find((c) => c.elements.includes(id)) ??
            ({ id: p.conceptId, name: p.name, elements: [id] } satisfies Concept);
          setChosen(concept);
          setFocusDetail(true);
        }
        setDetails(true);
        setPanel(null);
        return;
      }
      setChosen({ id: p.conceptId, name: p.name, elements: [id] });
      setPicked([]);
      setState((s) => ({ ...s, selected: [id], isolate: false, rotate: false }));
      setDetails(true);
      setFocusDetail(true);
      setPanel(null);
      const concept = index?.byId.get(p.conceptId.toLowerCase());
      if (index && concept) writeStructureParam(linkValue(index, concept));
    },
    [parts, index],
  );

  const closePickedDetail = () => {
    setDetails(false);
    setChosen(null);
  };

  const clearSelection = () => {
    setState((s) => ({ ...s, selected: [], isolate: false }));
    setPicked([]);
    setDetails(false);
    writeStructureParam(null);
  };

  /** Áp một tập cấu trúc chọn cùng lúc: xem riêng hợp mảnh của chúng, link `?structure=a,b`. */
  const applyPicked = (next: Concept[], { writeUrl = true } = {}) => {
    if (next.length === 0) {
      clearSelection();
      return;
    }
    setPicked(next);
    setChosen(next.length === 1 ? next[0] : null);
    setState((s) => ({
      ...s,
      selected: [...new Set(next.flatMap((c) => c.elements))],
      isolate: true,
      rotate: false,
      focus: s.focus + 1,
    }));
    setDetails(next.length === 1);
    setFocusDetail(false);
    if (index && writeUrl) writeStructureParam(next.map((c) => linkValue(index, c)).join(","));
  };
  const togglePicked = (concept: Concept) => {
    // Đang có một lựa chọn thường (chạm vào mô hình) thì ＋ bắt đầu tập mới từ đó.
    const current = chosen ? index?.byId.get(chosen.id.toLowerCase()) : undefined;
    const base = picked.length > 0 ? picked : current ? [current] : [];
    applyPicked(base.some((c) => c.id === concept.id) ? base.filter((c) => c.id !== concept.id) : [...base, concept]);
  };
  // Lối nào khác xoá vùng chọn (đổi hệ, góc nhìn, Đặt lại…) thì tập chọn cùng lúc cũng hết.
  useEffect(() => {
    if (state.selected.length === 0) setPicked((p) => (p.length ? [] : p));
  }, [state.selected]);

  // Đổi hệ luôn về nguyên khối: độ tách đang kéo dở của hệ trước không có
  // nghĩa gì với hệ mới, và người đọc cần thấy hệ ấy ở đúng chỗ trong cơ thể trước.
  // Đụng tới tập hệ là rời góc nhìn: góc nhìn là một tập mảnh cố định, bật thêm
  // một hệ vào nó thì không còn là góc nhìn ấy nữa.
  const showOnly = (ids: SystemId[]) => {
    setDetails(false);
    leaveViewParam();
    setState((s) => ({ ...s, visible: ids, selected: [], isolate: false, explode: 0, viewId: null }));
  };

  const toggle = (id: SystemId) => {
    setDetails(false);
    leaveViewParam();
    setState((s) => ({
      ...s,
      selected: [],
      isolate: false,
      explode: 0,
      viewId: null,
      visible: s.visible.includes(id) ? s.visible.filter((x) => x !== id) : [...s.visible, id],
    }));
  };

  const reset = () => {
    // Giữ các hệ đang bật: "Đặt lại" là đặt lại CAMERA và độ tách cho thứ người
    // đọc đang xem, không phải bỏ lựa chọn hệ của họ.
    // Bộ đếm là "số lần bấm", không phải trạng thái: đưa zoomIn/zoomOut về 0 là
    // cảnh đọc thành một lượt thu nhỏ, và tween đó đè mất tween về khung vừa.
    setState((s) => ({
      ...initial,
      visible: s.visible,
      reset: s.reset + 1,
      focus: s.focus,
      zoomIn: s.zoomIn,
      zoomOut: s.zoomOut,
      fitFrame: s.fitFrame,
    }));
    setChosen(null);
    setDetails(false);
    setPanel(null);
    writeStructureParam(null);
    leaveViewParam();
  };

  const openPanel = (next: "layers" | "search") => {
    setDetails(false);
    setPanel((p) => (p === next ? null : next));
  };

  const retry = () => {
    setAtlas(null);
    setUsable(false);
    setChosen(null);
    setDetails(false);
    setState(initial);
    deepLinked.current = false;
    setAttempt((n) => n + 1);
  };

  // ------------------------------------------ vị trí cuộn khi tới trang
  /*
   * Điều hướng mềm từ trang khác GIỮ NGUYÊN vị trí cuộn của trang trước
   * (hai route chung layout `[locale]`): đo trên production 2026-12-07,
   * chạm trạm "Cơ thể người" ở scrollY 620 của trang chủ thì tới atlas vẫn
   * ở 620 — hơn nửa khung 3D đã cuộn khỏi màn, người đọc chỉ thấy phần
   * giới thiệu bên dưới và tưởng trang không có mô hình ("không thấy mô
   * hình xương đâu"). Tải cứng thì trình duyệt về đầu trang nên lỗi chỉ
   * lộ ở luồng chạm thật. Khung 3D LÀ nội dung của trang này: mỗi lần
   * mount — trừ khi URL mang neo (trình duyệt tự nhảy) hay bản nhúng
   * iframe (`?embed=1`, khung vốn chiếm trọn iframe) — kéo khung về đầu
   * màn, cùng cách `SystemCardLink` đã làm cho thẻ hệ. `scroll-mt` trên
   * section chừa đúng chiều cao header dính.
   */
  useEffect(() => {
    if (window.location.hash) return;
    if (new URLSearchParams(window.location.search).get("embed") === "1") return;
    document.getElementById("atlas-viewer")?.scrollIntoView({ behavior: "instant", block: "start" });
  }, []);

  // ------------------------------------------------ deep link ?system=
  /*
   * `?system=nervous` mở viewer với đúng một hệ (thẻ hệ ở trang giới thiệu,
   * link từ bài viết — `systemHref()` trong systems.ts). Đọc bằng
   * useSearchParams nên Back/Forward của trình duyệt áp lại đúng hệ: rời một
   * `?system=` về trang trơn thì trả lại tập hệ mặc định (`DEFAULT_VISIBLE`).
   */
  const systemParam = useSearchParams().get("system");
  const lastSystemParam = useRef<string | null>(null);
  /** `selectView` khai báo bên dưới (cần `parts`); hệ có góc nhìn tổng quan gọi qua đây. */
  const selectViewRef = useRef<((id: string, writeUrl: boolean) => void) | null>(null);
  const showSystem = useCallback((id: SystemId) => {
    // Hệ đã gỡ (REMOVED_SYSTEMS) không mở được bằng bất cứ đường nào.
    if (REMOVED_SYSTEMS.includes(id)) return;
    setChosen(null);
    setDetails(false);
    if (lastViewParam.current !== null) {
      lastViewParam.current = null;
      writeViewParam(null);
    }
    // Hệ có "Tổng quan" (views-*.ts) mở tổng quan ấy thay cho hệ trơn: tim là
    // tim + mạch vành + mạch lớn + mạch phổi như atlas tham chiếu, không phải
    // 18 mảnh thành/van đứng một mình. URL vẫn là `?system=`.
    const overview = overviewFor(id);
    if (overview && selectViewRef.current) {
      selectViewRef.current(overview, false);
      setState((s) => ({ ...s, view: "front", reset: s.reset + 1 }));
      return;
    }
    setState((s) => ({
      ...s,
      viewId: null,
      visible: [id],
      selected: [],
      isolate: false,
      explode: 0,
      view: "front",
      reset: s.reset + 1,
    }));
  }, []);
  // Bấm lại thẻ của hệ đang có trong URL — xem SYSTEM_REAPPLY_EVENT.
  useEffect(() => {
    const onReapply = (event: Event) => {
      const id = (event as CustomEvent<unknown>).detail;
      if (typeof id === "string" && isBrowsableSystem(id)) showSystem(id);
    };
    window.addEventListener(SYSTEM_REAPPLY_EVENT, onReapply);
    return () => window.removeEventListener(SYSTEM_REAPPLY_EVENT, onReapply);
  }, [showSystem]);
  useEffect(() => {
    const previous = lastSystemParam.current;
    if (systemParam === previous) return;
    lastSystemParam.current = systemParam;
    if (isBrowsableSystem(systemParam)) {
      showSystem(systemParam);
    } else if (isBrowsableSystem(previous)) {
      setState((s) => ({ ...s, visible: DEFAULT_VISIBLE, explode: 0, reset: s.reset + 1 }));
    }
  }, [systemParam, showSystem]);

  // ------------------------------------------------ góc nhìn ?view=
  /*
   * Chọn góc nhìn: mọi hệ trừ da (cảnh đọc `viewId` để ẩn thêm và khung
   * camera), danh sách hệ bật tương ứng, về nguyên khối. `?view=` ghi bằng
   * replaceState; mở link có `?view=` thì áp lại — kể cả khi có `?system=`,
   * vì góc nhìn cụ thể hơn.
   */
  const lastViewParam = useRef<string | null>(null);
  function leaveViewParam() {
    if (lastViewParam.current === null) return;
    lastViewParam.current = null;
    writeViewParam(null);
  }
  const selectView = useCallback(
    (id: string, writeUrl: boolean) => {
      if (!isUsableView(id)) return;
      setChosen(null);
      setDetails(false);
      // Góc nhìn theo hệ: "hệ đang bật" là các hệ có mảnh trong góc nhìn (thanh
      // quản lấy sụn từ hệ xương, cơ từ hệ cơ). Thiếu hệ cơ trong danh sách là
      // thang bóc lớp coi cơ như đã bóc — cơ thanh quản biến mất ở 0%.
      const ids = viewParts(id);
      const own = isSystemView(viewById(id)) && ids
        ? [...new Set([...ids.focus, ...(ids.context ?? [])].map((pid) => parts.get(pid)?.system))].filter(
            (x): x is SystemId => !!x,
          )
        : null;
      setState((s) => ({
        ...s,
        viewId: id,
        // Mở (lại) một góc nhìn là mở nó nguyên vẹn — cấu trúc ẩn lần trước không theo về.
        hiddenIn: null,
        visible: own ?? activeSystems.filter((x) => x !== "integumentary"),
        selected: [],
        isolate: false,
        explode: 0,
        rotate: false,
      }));
      if (writeUrl) {
        lastViewParam.current = id;
        writeViewParam(id, true);
      }
    },
    [activeSystems, parts],
  );
  selectViewRef.current = selectView;
  const viewParam = useSearchParams().get("view");
  useEffect(() => {
    const previous = lastViewParam.current;
    if (viewParam === previous) return;
    lastViewParam.current = viewParam;
    if (viewParam && isUsableView(viewParam)) {
      selectView(viewParam, false);
    } else if (previous) {
      // Back/Forward ra khỏi mọi góc nhìn: về tập hệ của URL ấy.
      setState((s) => ({
        ...s,
        viewId: null,
        visible: isBrowsableSystem(systemParam) ? [systemParam] : DEFAULT_VISIBLE,
        explode: 0,
        reset: s.reset + 1,
      }));
    }
    // `systemParam` chỉ đọc lúc rời góc nhìn — đổi riêng nó đã có hiệu ứng ?system=.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewParam, selectView]);
  // Tập hệ của góc nhìn đọc từ bản đồ mảnh — link mở trước khi danh mục tải xong
  // thì tính lại một lần khi có dữ liệu.
  useEffect(() => {
    if (atlas && state.viewId) selectView(state.viewId, false);
    // Chỉ chạy khi danh mục vừa về, không mỗi lần đổi góc nhìn.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [atlas]);
  const closeGallery = useCallback(() => setGallery(false), []);
  const clearView = () => {
    const def = viewById(state.viewId);
    leaveViewParam();
    setState((s) => ({ ...s, viewId: null, visible: def ? [def.systemId] : s.visible, reset: s.reset + 1 }));
  };

  // ---------------------------------------------------------- deep link
  useEffect(() => {
    if (!index || deepLinked.current) return;
    deepLinked.current = true;
    // `?structure=femur,tibia`: nhiều cấu trúc cùng lúc (tập chọn từ ô tìm).
    const concepts = (new URLSearchParams(window.location.search).get("structure") ?? "")
      .split(",")
      .map((v) => resolveStructure(index, v))
      .filter((c, i, all): c is Concept => !!c && all.findIndex((x) => x?.id === c.id) === i);
    // Mở sẵn ở chế độ "Xem riêng": phần lớn cơ quan nằm sau lớp cơ và xương, nên
    // tô sáng mà không tách ra là tô sáng một thứ không ai thấy. Người đến từ
    // một link "xem tim" muốn thấy tim; nút "Hiện giải phẫu xung quanh" trả lại
    // toàn cảnh.
    if (concepts.length === 1) choose(concepts[0], { focus: true, userInitiated: false, isolate: true });
    else if (concepts.length > 1) applyPicked(concepts, { writeUrl: false });
    // `applyPicked` đọc state mới nhất qua setState; chỉ chạy một lần khi index về.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index, choose]);

  // "/" mở tìm kiếm — giữ phím tắt của bản gốc, trừ khi đang gõ ở ô nhập khác.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const typing =
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target?.isContentEditable;
      if (e.key === "/" && !typing && !e.metaKey && !e.ctrlKey) {
        e.preventDefault();
        setDetails(false);
        setPanel("search");
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const labelFor = useCallback(
    (i: number) => {
      const p = atlas?.parts[i];
      return p ? displayName(locale, p.conceptId, p.name) : "";
    },
    [atlas, locale],
  );

  /**
   * Cảnh tải hình học THEO NHU CẦU (anatomy-scene, "Chỉ tải khối…"): `progress`
   * là tiến độ của thứ đang cần thấy, có thể tụt dưới 100 khi người đọc kéo tách
   * lớp hay bật một hệ chưa tải. Bảng "đang tải" che giữa màn chỉ cho lần đầu;
   * sau đó là một viên nhỏ, không chặn thao tác với phần đã có.
   */
  const [usable, setUsable] = useState(false);
  useEffect(() => {
    if (usable) void loadStructureDetail();
  }, [usable]);
  const onProgress = useCallback((n: number) => {
    setProgress(n);
    if (n >= 100) setUsable(true);
  }, []);
  const onError = useCallback((code: SceneError) => setFailure(code), []);

  /** Độ tách KHÔNG GIAN (nửa đầu slider là bóc lớp, cảnh vẫn nguyên khối). */
  const spread = peelToExplode(effectivePeel(state.explode, state.visible));
  // Thứ tự hiển thị chung với trang giới thiệu (`SYSTEM_ORDER`): bề mặt cơ thể
  // đứng đầu — lớp ngoài cùng, thứ người đọc thấy trước.
  const panelSystems = useMemo(
    () => SYSTEM_ORDER.filter((id) => activeSystems.includes(id)),
    [activeSystems],
  );

  const viewDef = viewById(state.viewId);
  const viewName = viewDef ? (locale === "vi" ? viewDef.name.vi : viewDef.name.en) : null;

  /* Lịch sử xem (người đã đăng nhập). "Một mô hình" là cấu trúc người đọc MỞ
     (bảng chi tiết đang hiện) hoặc góc nhìn đang chọn — chỉ sau khi cảnh đã tải
     xong (`usable`). Vào trang Atlas mà chưa mở gì thì không ghi. 3 giây lọc
     những cú chạm lướt qua từng mảnh để tìm đúng chỗ. */
  const trackedModel = !usable
    ? null
    : details && chosen
      ? { id: `structure:${chosen.id}`, label: displayName(locale, chosen.id, chosen.name) }
      : viewDef && viewName
        ? { id: `view:${viewDef.id}`, label: viewName }
        : null;
  useContentActivity({
    type: "model",
    id: trackedModel?.id ?? null,
    label: trackedModel?.label,
    minSeconds: 3,
  });
  const caption = viewName && !state.isolate && spread < 0.05
    ? viewName
    : state.isolate || (surround && chosen)
    ? chosen
      ? displayName(locale, chosen.id, chosen.name)
      : picked.length > 1
        ? t("caption.picked", { count: picked.length })
        : t("caption.isolated")
    : spread > 0.95
      ? t("caption.inventory")
      : spread > 0.05
        ? t("caption.separated")
        : t("caption.assembled");

  const failureText =
    failure === "webgl"
      ? t("webglError")
      : failure === "context-lost"
        ? t("contextLost")
        : t("error");

  const crashed = (retryBoundary: () => void) => (
    <div className="absolute inset-0 grid place-items-center p-6">
      <div role="alert" className={cn(PANEL, "max-w-sm p-5 text-center")}>
        <AlertTriangle aria-hidden className="mx-auto size-5 text-warning" />
        <p className="mt-3 text-sm">{t("crashed")}</p>
        <Button
          className="mt-4"
          onClick={() => {
            retry();
            retryBoundary();
          }}
        >
          {t("retry")}
        </Button>
      </div>
    </div>
  );

  return (
    <TooltipProvider>
    <div
      className="relative isolate size-full overflow-hidden bg-stage-atlas text-foreground"
      onPointerDownCapture={interacted ? undefined : () => setInteracted(true)}
      onWheelCapture={interacted ? undefined : () => setInteracted(true)}
    >
      <AtlasErrorBoundary fallback={crashed}>
        {atlas && !failure && (
          <AnatomyScene
            key={attempt}
            atlas={atlas}
            state={{ ...state, rotate: effectiveRotate, surround, inspectorOpen: detailOpen }}
            dark={dark}
            ariaLabel={t("canvasLabel")}
            scrollLabel={t("scrollBody")}
            labelFor={labelFor}
            onSelect={choosePart}
            onProgress={onProgress}
            onError={onError}
            onThumbnail={galleryOpened ? onThumbnail : undefined}
            thumbnailPriority={thumbnailPriority}
          />
        )}
      </AtlasErrorBoundary>

      {/* Viền tối nhẹ ở mép — của bản gốc, giúp mô hình nổi khỏi nền phẳng. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_51%_43%,transparent_35%,rgb(131_145_158/0.08)_100%)]"
      />

      {/* Bộ đếm FPS đo hiệu năng trên thiết bị thật — chỉ hiện với ?fps=1. */}
      <FpsMeter />

      {/* ---------------------------------------------------- tiêu đề */}
      {/* Điện thoại/màn thấp: tiêu đề + dòng meta KHÔNG nổi trên sân khấu —
          chữ phủ lên mô hình và bị header dính che khi cuộn nhẹ (báo lỗi
          2026-12-19, trình duyệt trong Facebook). H1 vẫn trong DOM dạng
          sr-only cho SEO/trình đọc màn hình; số mảnh/nguồn vẫn ở ngăn
          "Nguồn & ghi công" và JSON-LD. Màn rộng giữ nguyên. */}
      <header data-atlas-avoid="top" className="pointer-events-none absolute top-3 left-4 z-10 max-w-[calc(100%-8rem)] atlas-phone:sr-only atlas-short:sr-only sm:top-5 lg:left-6">
        {/* Không eyebrow trên H1 (Hallmark gate 54, polish 2026-10-28): dòng
            “Giải phẫu tương tác” + chấm xanh trang trí đã bỏ — H1 tự nó nói rõ
            công cụ là gì, dòng meta bên dưới ghi số mảnh/nguồn. Khoá
            humanAtlas.eyebrow đã xoá khỏi messages. */}
        {/* Breadcrumb quay lại nằm trên tiêu đề; điện thoại/màn thấp
            tiêu đề đã rút sr-only để không che mô hình nên breadcrumb
            ẩn cùng khuôn đó (header site + thanh tab vẫn còn). */}
        <ToolBreadcrumb
          href="/human-atlas"
          className="pointer-events-auto mb-1 atlas-phone:hidden atlas-short:hidden"
        />
        <h1 className="font-display text-lg leading-tight min-[400px]:text-xl font-bold tracking-tight sm:text-3xl">
          {t("title")}
        </h1>
        <p className="mt-1 text-xs text-muted-foreground atlas-short:hidden">
          {/* Tổng mảnh chọn được (gồm bổ sung) — khớp loader; nguồn gốc chi tiết ở sheet. */}
          {t("meta", { count: TOTAL_PART_COUNT.toLocaleString(locale) })}
        </p>
      </header>

      <nav
        data-atlas-avoid="top"
        aria-label={t("search")}
        className={cn("absolute top-[10px] right-[10px] z-20 flex items-center gap-[6px] sm:top-5 lg:right-6", chromeHiddenPhone)}
      >
        <Button
          variant="outline"
          className="bg-background/85 backdrop-blur-glass atlas-phone:size-[44px] atlas-phone:px-0 atlas-phone:[&_svg]:size-[18px]"
          onClick={() => {
            setDetails(false);
            setPanel(null);
            setGallery(true);
            setGalleryOpened(true);
          }}
          aria-label={t("atlasViews.openLabel")}
          aria-haspopup="dialog"
        >
          <LayoutGrid aria-hidden />
          <span className="hidden sm:inline">{t("atlasViews.open")}</span>
        </Button>
        <Button
          variant="outline"
          className={cn("bg-background/85 backdrop-blur-glass atlas-phone:size-[44px] atlas-phone:px-0 atlas-phone:[&_svg]:size-[18px]", panel === "search" && "bg-muted")}
          onClick={() => openPanel("search")}
          aria-label={t("search")}
          aria-expanded={panel === "search"}
        >
          <Search aria-hidden />
          {/* Nói rõ tìm GÌ — để không lẫn với ô tìm bài viết trên header. Chỉ
              hiện từ `sm`; điện thoại chỉ còn icon, tên đầy đủ ở aria-label. */}
          <span className="hidden sm:inline">{t("searchButton")}</span>
          <kbd className="hidden rounded border px-1.5 text-meta text-muted-foreground lg:inline">
            /
          </kbd>
        </Button>
        <Button
          variant="outline"
          size="icon"
          className="bg-background/85 backdrop-blur-glass atlas-phone:size-[44px] atlas-phone:[&_svg]:size-[18px]"
          aria-label={t("about")}
          onClick={() => {
            setDetails(false);
            setPanel(null);
            setAbout(true);
          }}
        >
          <Info aria-hidden />
        </Button>
      </nav>

      {/* ------------------------------------------------------ bảng
          Góc nhìn theo hệ có cấu trúc: bảng "Cấu trúc" thay chỗ danh sách hệ. */}
      {structures.length > 0 && viewName ? (
        <StructuresPanel
          open={panel === "layers"}
          viewName={viewName}
          systemName={viewDef ? t(`systemNames.${viewDef.systemId}`) : ""}
          note={viewDef?.partial ? (locale === "vi" ? viewDef.partial.vi : viewDef.partial.en) : null}
          locale={locale}
          structures={structures}
          hidden={hiddenParts}
          selectedId={selectedStructure?.id ?? null}
          isolated={state.isolate}
          onSelect={selectStructure}
          onToggle={toggleStructure}
          onIsolate={isolateStructure}
          onShowAll={showAllStructures}
          // Về trang của hệ = lưới Góc nhìn, tab "Theo hệ", đúng hệ (lưới tự chọn theo
          // góc nhìn đang mở). Giữ nguyên góc nhìn: đóng lưới là về lại chỗ cũ.
          onBack={() => {
            setPanel(null);
            setDetails(false);
            setGallery(true);
            setGalleryOpened(true);
          }}
          onClose={() => setPanel(null)}
        />
      ) : (
      <SystemsPanel
        open={panel === "layers"}
        systems={panelSystems}
        counts={counts}
        visible={state.visible}
        visibleCount={visibleCount}
        totalCount={atlas?.parts.length ?? TOTAL_PART_COUNT}
        locale={locale}
        presets={{ all: activeSystems, skeleton: ["skeletal"], organs: ORGAN_PRESET }}
        onClose={() => setPanel(null)}
        onToggle={toggle}
        onShowOnly={showOnly}
      />
      )}

      {gallery && (
        <ViewsGallery
          locale={locale}
          activeViewId={state.viewId ?? null}
          thumbnails={thumbnails}
          onChoose={(id) => {
            selectView(id, true);
            setGallery(false);
            setPanel(null);
          }}
          onClose={closeGallery}
          onVisibleViews={setThumbnailPriority}
        />
      )}

      {viewName && (
        <div
          data-atlas-avoid="top"
          className={cn(
            PANEL,
            "absolute z-20 flex items-center gap-1 rounded-full py-1 pr-1 pl-3 text-xs font-medium",
            "atlas-wide:top-5 atlas-wide:left-1/2 atlas-wide:-translate-x-1/2",
            "atlas-phone:top-3 atlas-phone:left-4 atlas-phone:max-w-[calc(100%-10rem)]",
            "atlas-short:top-3 atlas-short:left-1/2 atlas-short:-translate-x-1/2",
            chromeHiddenPhone,
          )}
        >
          <span className="truncate">{t("atlasViews.chip", { name: viewName })}</span>
          {/* Vùng chạm 40px bằng lớp giả -inset-1.5: chip giữ nguyên
              chiều cao, nút không được phình theo (quét mobile
              2026-12-09, H-1). */}
          <Button
            variant="ghost"
            size="icon-sm"
            className="relative size-7 rounded-full after:absolute after:-inset-1.5 after:rounded-full after:content-['']"
            onClick={clearView}
            aria-label={t("atlasViews.clear", { name: viewName })}
          >
            <X aria-hidden />
          </Button>
        </div>
      )}

      {panel === "search" && (
        <StructureSearch
          index={index}
          locale={locale}
          // Tìm một cấu trúc là muốn thấy ĐÚNG nó: mở ở "Xem riêng" như link sâu
          // `?structure=` — đốt L1 nằm sau ruột, tô sáng tại chỗ là tô sáng thứ
          // không ai thấy. "Hiện giải phẫu xung quanh" trả lại toàn cảnh.
          onChoose={(c) => choose(c, { isolate: true })}
          picked={picked}
          onTogglePicked={togglePicked}
          onClearPicked={clearSelection}
          onChooseView={(id) => {
            selectView(id, true);
            setPanel(null);
          }}
          onClose={() => setPanel(null)}
        />
      )}

      {detailOpen && chosen && (
        <StructureDetail
          concept={chosen}
          parts={picked.length > 1 ? chosenParts : selectedParts}
          isolate={state.isolate}
          locale={locale}
          articles={articles[chosen.id] ?? []}
          anatomy={anatomy}
          focusOnOpen={focusDetail}
          onIsolate={toggleIsolate}
          onChoosePart={choosePart}
          onClear={clearSelection}
          // Đóng bảng = bỏ chọn (2026-10-02): bản trước chỉ ẩn bảng, mảnh vẫn sáng
          // viền và `?structure=` vẫn trên URL — chủ sản phẩm báo X "không tắt hết".
          // Trong tập chọn nhiều cấu trúc, đóng bảng là về lại tập ấy — chưa bỏ chọn.
          onClose={picked.length > 1 ? closePickedDetail : clearSelection}
        />
      )}

      {/* ------------------------------------------ điều khiển camera */}
      <nav
        data-atlas-avoid="right"
        aria-label={t("cameraControls")}
        className={cn(
          PANEL,
          "absolute top-1/2 right-3 z-20 flex -translate-y-1/2 flex-col p-1 atlas-phone:right-[8px] atlas-phone:p-[2px] lg:right-6",
          // Điện thoại: ngay dưới hai nút trên cùng, không canh giữa — cột 6 nút canh
          // giữa trên màn 320×568 đè lên nút "Về bản đồ này". Bảng chi tiết mở thì
          // ẩn hẳn: bảng chiếm nửa dưới, và "Đặt lại" vẫn có ở thanh dưới.
          "atlas-phone:top-[62px] atlas-phone:translate-y-0",
          /* MOB-10: mở chi tiết KHÔNG ẩn rail camera nữa — rail neo
             phía trên bảng chi tiết (bảng chiếm nửa dưới), cao tối đa
             phần còn lại và cuộn được nếu màn thấp. */
          detailOpen &&
            "atlas-phone:z-30 atlas-phone:max-h-[calc(48dvh-80px)] atlas-phone:overflow-y-auto",
          chromeHiddenPhone,
          // Xoay ngang: chỉ còn nút tự xoay + đặt lại (xoay tay bằng chạm), vì cột
          // đủ 6 nút chạm tới nút trợ lý AI cố định ở góc dưới phải.
          "atlas-short:top-14 atlas-short:translate-y-0",
        )}
      >
        {VIEWS.map((v) => (
          <ToolButton
            key={v.id}
            label={t(`views.${v.key}`)}
            active={state.view === v.id}
            className="text-chrome-label font-semibold atlas-short:hidden"
            disabled={spread > 0.8 && v.id !== "front"}
            onClick={() =>
              setState((s) => ({ ...s, view: v.id, reset: s.reset + 1, rotate: false }))
            }
          >
            <span aria-hidden>{t(`viewsShort.${v.key}`)}</span>
          </ToolButton>
        ))}
        <span aria-hidden className="mx-2 my-1 h-px bg-border atlas-short:hidden" />
        <ToolButton
          label={effectiveRotate ? t("pauseRotate") : t("rotate")}
          active={effectiveRotate}
          disabled={spread >= 0.4}
          onClick={toggleRotate}
        >
          {effectiveRotate ? <Pause aria-hidden /> : <RotateCw aria-hidden />}
        </ToolButton>
        <ToolButton label={t("resetLabel")} onClick={reset}>
          <RotateCcw aria-hidden />
        </ToolButton>
        {/* Kiểu atlas (bối cảnh đặc) là mặc định; X-quang cũ thành lựa chọn — chủ sản phẩm 2026-10-23.
            Nút này là lối vào DUY NHẤT đổi cách vẽ từ 2026-12-07: bộ chọn "Cách vẽ"
            đủ ba kiểu trong bảng bên trái đã bỏ theo yêu cầu của Linh. */}
        <ToolButton
          label={t("xray")}
          active={state.look === "xray"}
          className="atlas-short:hidden [@media(max-height:600px)]:hidden"
          onClick={() => setState((s) => ({ ...s, look: s.look === "xray" ? "atlas" : "xray" }))}
        >
          <ScanEye aria-hidden />
        </ToolButton>
        <span aria-hidden className="mx-2 my-1 h-px bg-border atlas-short:hidden" />
        {/* Zoom bằng nút: không phải ai cũng có con lăn hay biết chụm hai ngón. */}
        <ToolButton label={t("zoomInLabel")} onClick={() => setState((s) => ({ ...s, zoomIn: (s.zoomIn ?? 0) + 1 }))}>
          <ZoomIn aria-hidden />
        </ToolButton>
        <ToolButton label={t("zoomOutLabel")} onClick={() => setState((s) => ({ ...s, zoomOut: (s.zoomOut ?? 0) + 1 }))}>
          <ZoomOut aria-hidden />
        </ToolButton>
        <ToolButton label={t("fitLabel")} onClick={() => setState((s) => ({ ...s, fitFrame: (s.fitFrame ?? 0) + 1 }))}>
          <Scan aria-hidden />
        </ToolButton>
      </nav>

      {/* Chọn nhiều cấu trúc thì không có bảng chi tiết (nó nói về MỘT cấu trúc) — hai
          nút của bảng ấy đặt ở đây để còn lối ra khỏi "Xem riêng" khi ô tìm đã đóng. */}
      {picked.length > 1 && !detailOpen && (
        <div
          className={cn(
            PANEL,
            "absolute left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 p-1",
            "atlas-wide:bottom-[8.75rem] atlas-phone:bottom-[calc(68px+env(safe-area-inset-bottom))] atlas-short:bottom-20",
          )}
        >
          <Button
            variant="ghost"
            size="sm"
            onClick={toggleIsolate}
            aria-pressed={!state.isolate}
          >
            <Scan aria-hidden />
            {state.isolate ? t("detail.showSurrounding") : t("detail.isolate")}
          </Button>
          <Button variant="ghost" size="sm" onClick={clearSelection}>
            <X aria-hidden />
            {t("detail.clear")}
          </Button>
        </div>
      )}

      <p
        aria-hidden
        className="pointer-events-none absolute bottom-[6.75rem] left-1/2 hidden -translate-x-1/2 items-center gap-3 text-meta whitespace-nowrap text-muted-foreground atlas-wide:flex"
      >
        <span className="h-px w-6 bg-border" />
        {caption}
        <span className="h-px w-6 bg-border" />
      </p>

      {/* ---------------------------------------------------- thanh dưới
          Điện thoại: thanh tràn hết bề ngang trừ lề 8px (khoảng chừa nút
          trợ lý AI cũ đã bỏ cùng trợ lý), cao cố định 52px bằng px —
          rem phình theo phóng chữ hệ thống làm thanh cao vọt và mô hình
          nhỏ lại (Linh chụp 2026-12-22). Nút xếp dọc cao đúng sàn chạm
          44px, chữ chrome cố định.
          Màn rộng: MỘT hàng (nhãn · thanh · % · đặt lại), ~48px. Bản ba hàng cao
          ~95px cộng dòng chú thích che mất ngực/bụng khi phóng to (2026-09-30);
          cảnh đo thanh này (`data-atlas-avoid`) nên mô hình được thêm chỗ. */}
      <div
        data-atlas-avoid="bottom"
        className={cn(
          PANEL,
          "absolute z-20 flex items-center gap-3 p-3 atlas-phone:h-[48px] atlas-phone:gap-[6px] atlas-phone:p-[2px]",
          chromeHiddenPhone,
          "atlas-phone:right-[8px] atlas-phone:bottom-[max(8px,env(safe-area-inset-bottom))] atlas-phone:left-[8px]",
          "atlas-short:bottom-3 atlas-short:left-3 atlas-short:w-[16rem]",
          "atlas-wide:bottom-12 atlas-wide:left-1/2 atlas-wide:w-[34rem] atlas-wide:-translate-x-1/2 atlas-wide:gap-4 atlas-wide:px-4 atlas-wide:py-1.5",
        )}
      >
        <Button
          variant="ghost"
          className="h-auto shrink-0 flex-col gap-1 px-2 py-1.5 text-meta atlas-phone:h-[44px] atlas-phone:min-w-[44px] atlas-phone:gap-0 atlas-phone:px-0 atlas-phone:py-0 atlas-phone:text-chrome atlas-wide:hidden"
          onClick={() => openPanel("layers")}
          aria-label={structures.length > 0 ? t("atlasViews.structures.openLabel") : t("openSystems")}
          aria-expanded={panel === "layers"}
          aria-controls="atlas-systems"
        >
          <Layers3 aria-hidden className="size-5 atlas-phone:size-[16px]" />
          <span className="atlas-phone:sr-only atlas-short:sr-only">
            {structures.length > 0 ? t("atlasViews.structures.open") : t("systems")}
          </span>
        </Button>
        <div className="min-w-0 flex-1 atlas-phone:flex atlas-phone:items-center atlas-phone:gap-[6px] atlas-wide:flex atlas-wide:items-center atlas-wide:gap-3">
          <div className="mb-1.5 flex items-center justify-between gap-2 text-xs whitespace-nowrap atlas-phone:contents atlas-phone:text-chrome atlas-phone:leading-[14px] atlas-wide:contents">
            <label htmlFor="atlas-explode" className="shrink-0 font-medium whitespace-nowrap atlas-phone:order-1 atlas-wide:order-1">
              {/* Điện thoại: thanh này chung hàng với hai nút, chỉ đủ chỗ cho nhãn ngắn. */}
              <span className="atlas-phone:hidden atlas-short:hidden">{t("explode")}</span>
              <span className="hidden atlas-phone:inline atlas-short:inline">{t("explodeShort")}</span>
            </label>
            <output htmlFor="atlas-explode" className="shrink-0 text-muted-foreground tabular-nums atlas-phone:order-3 atlas-phone:w-[34px] atlas-phone:text-right atlas-wide:order-3 atlas-wide:w-9 atlas-wide:text-right">
              {Math.round(state.explode * 100)}%
            </output>
          </div>
          <Slider
            id="atlas-explode"
            min={0}
            max={100}
            step={1}
            value={Math.round(state.explode * 100)}
            onChange={(e) => {
              const v = Number(e.target.value);
              setState((s) => ({
                ...s,
                explode: v / 100,
                view: peelToExplode(effectivePeel(v / 100, s.visible)) > 0.6 ? "front" : s.view,
                rotate: false,
              }));
            }}
            className="block h-6 w-full cursor-pointer accent-[var(--accent)] atlas-phone:order-2 atlas-phone:h-[44px] atlas-phone:min-w-0 atlas-phone:flex-1 atlas-wide:order-2 atlas-wide:min-w-0 atlas-wide:flex-1"
          />
        </div>
        <Button
          variant="ghost"
          className="h-auto shrink-0 flex-col gap-1 border-l px-3 py-1.5 text-meta atlas-phone:h-[44px] atlas-phone:min-w-[44px] atlas-phone:gap-0 atlas-phone:px-0 atlas-phone:py-0 atlas-phone:text-chrome atlas-wide:flex-row atlas-wide:gap-1.5 atlas-wide:py-1 atlas-wide:text-xs"
          onClick={reset}
          aria-label={t("resetLabel")}
        >
          <RotateCcw aria-hidden className="size-5 atlas-phone:size-[16px]" />
          <span className="atlas-phone:sr-only atlas-short:sr-only">{t("reset")}</span>
        </Button>
      </div>

      <div
        className={cn(
          "absolute bottom-3 left-6 z-10 hidden items-center gap-4 text-xs atlas-wide:flex",
          // Chưa thao tác lần nào: đậm hơn một bậc để người mới thấy cách dùng;
          // sau cú chạm đầu tiên thì lùi về màu phụ — vẫn đọc được, không tranh
          // chỗ với mô hình.
          "transition-colors duration-700",
          interacted ? "text-muted-foreground" : "text-foreground/85",
        )}
      >
        <span>
          {spread > 0.8 ? t("hintPan") : t("hintOrbit")} • {t("hintZoom")} • {t("hintTap")}
        </span>
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded underline-offset-4 outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50"
          onClick={() => {
            setDetails(false);
            setPanel(null);
            setAbout(true);
          }}
        >
          {t("credits")}
          <ArrowUpRight aria-hidden className="size-3" />
        </button>
      </div>

      {/* Điện thoại: không có dòng gợi ý ở đáy (thanh điều khiển chiếm chỗ), nên
          hiện một viên gợi ý phía trên thanh cho tới lần chạm đầu tiên rồi ẩn.
          `pointer-events-none`: không bao giờ chặn cú chạm vào mô hình. */}
      {!interacted && usable && !failure && (
        <p
          aria-hidden
          className={cn("pointer-events-none absolute inset-x-3 bottom-[calc(64px+env(safe-area-inset-bottom))] z-10 hidden justify-center atlas-phone:flex", chromeHiddenPhone)}
        >
          <span className="rounded-full bg-background/85 px-3 py-1.5 text-center text-chrome-label text-foreground/85 shadow-raised backdrop-blur-glass">
            {t("hintTouch")}
          </span>
        </p>
      )}

      {/* Gợi ý khám phá lần đầu (audit M8): chỉ khi sân khấu đã dùng được,
          không panel nào đang mở đè lên, và người xem chưa từng đóng nó. */}
      {usable && !failure && panel === null && !about && <AtlasCoachMarks />}

      {/* -------------------------------------------- đang tải / lỗi */}
      {!failure && usable && progress < 100 && (
        <p
          role="status"
          className={cn(
            PANEL,
            "pointer-events-none absolute left-1/2 z-30 flex -translate-x-1/2 items-center gap-2 rounded-full px-3 py-1.5 text-xs",
            // Dưới chip góc nhìn (giữa trên ở màn rộng, dưới tiêu đề ở điện thoại).
            "atlas-wide:top-[4.25rem] atlas-phone:top-[62px] atlas-short:top-14",
          )}
        >
          <Activity aria-hidden className="size-3.5 shrink-0 animate-pulse text-accent" />
          <span>{t("loadingMore", { percent: progress })}</span>
        </p>
      )}
      {!failure && !usable && loadDeferred && (
        <div
          className={cn(
            PANEL,
            "absolute top-[42%] left-1/2 z-30 w-[min(22rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 p-5 text-center",
          )}
        >
          <Activity aria-hidden className="mx-auto size-5 text-accent" />
          <p className="mt-3 text-sm font-semibold">{t("slowConnectionTitle")}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            {t("slowConnectionBody")}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">{t("dataUsage")}</p>
          <Button className="mt-4" onClick={() => setLoadApproved(true)}>
            {t("slowConnectionLoad")}
          </Button>
        </div>
      )}

      {!failure && !usable && !loadDeferred && (
        <div
          role="status"
          className={cn(
            PANEL,
            "absolute top-[42%] left-1/2 z-30 flex w-[min(20rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 items-center gap-4 p-5",
          )}
        >
          <Activity aria-hidden className="size-5 shrink-0 animate-pulse text-accent" />
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">{atlas ? t("loading") : t("catalogLoading")}</p>
            <p className="mt-0.5 text-xs text-muted-foreground tabular-nums">
              {t("loadingDetail", {
                percent: progress,
                count: (atlas?.parts.length ?? TOTAL_PART_COUNT).toLocaleString(locale),
              })}
            </p>
            <div
              role="progressbar"
              aria-label={t("loading")}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={progress}
              className="mt-3 h-1 overflow-hidden rounded-full bg-muted"
            >
              {/* Bề rộng đầy + scaleX thay cho animate width (Hallmark gate
                  10a): transform không kích hoạt layout như width. */}
              <div
                className="h-full w-full origin-left rounded-full bg-accent transition-transform duration-300"
                style={{ transform: `scaleX(${progress / 100})` }}
              />
            </div>
            {/* Lưu ý dữ liệu (Major #5c, kiểm toán 2026-12-09 §10): overlay
                này là bề mặt ĐẦU TIÊN mọi người đọc thấy khi vào Atlas —
                viewer tự tải ngay khi mở trang nên không bề mặt nào trên
                trang "trước" được lần tải đầu; dòng này báo trước phần
                nặng còn lại (các hệ tải theo nhu cầu) ngay từ giây đầu.
                Số đo thật trên R2 2026-12-09 (HEAD Content-Length, bản
                gzip trình duyệt thật tải): danh mục 213.476 B + 3 khối
                xương khung mặc định 4.945.560 B ≈ 5,2 MB lần đầu; đủ 34
                khối của mọi hệ 52.225.729 B ≈ 52 MB. Đổi dữ liệu atlas
                thì đo lại trước khi sửa hai con số này. */}
            <p className="mt-3 text-xs text-muted-foreground">{t("dataUsage")}</p>
          </div>
        </div>
      )}

      {failure && (
        <div
          role="alert"
          className={cn(
            PANEL,
            "absolute top-[42%] left-1/2 z-30 w-[min(22rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 p-5 text-center",
          )}
        >
          <AlertTriangle aria-hidden className="mx-auto size-5 text-warning" />
          <p className="mt-3 text-sm">{failureText}</p>
          <Button className="mt-4" onClick={retry}>
            {t("retry")}
          </Button>
        </div>
      )}

      {/* ------------------------------------------------ nguồn & ghi công */}
      <AboutSheet open={about} onOpenChange={setAbout} />

      {/* Icon mắt điện thoại: thứ duy nhất hiện mặc định; bấm mở/ẩn
          khung điều hướng (Linh 20:57 22/12/2026). */}
      <button
        type="button"
        aria-expanded={chromeOpen}
        aria-label={chromeOpen ? tCommon("hideUi") : tCommon("showUi")}
        title={chromeOpen ? tCommon("hideUi") : tCommon("showUi")}
        onClick={() => {
          if (chromeOpen) {
            setPanel(null);
            setGallery(false);
            setAbout(false);
            setDetails(false);
          }
          setChromeOpen((v) => !v);
        }}
        className={cn(
          "absolute right-[8px] z-30 hidden size-[44px] place-items-center rounded-full border border-white/20 bg-black/55 text-white shadow-lg backdrop-blur-glass-md atlas-phone:grid",
          chromeOpen
            ? "bottom-[calc(64px+env(safe-area-inset-bottom))]"
            : "bottom-[max(8px,env(safe-area-inset-bottom))]",
        )}
      >
        {chromeOpen ? <EyeOff aria-hidden className="size-[20px]" /> : <Eye aria-hidden className="size-[20px]" />}
      </button>
    </div>
    </TooltipProvider>
  );
}

/**
 * Nút của cột điều khiển camera: chỉ có icon/chữ tắt, nên tên đầy đủ nằm ở
 * `aria-label` (cho trình đọc màn hình và màn cảm ứng) VÀ ở tooltip (cho chuột
 * và bàn phím — Radix mở tooltip cả khi focus bằng Tab). Không dùng `title`:
 * nó chồng thêm một tooltip thứ hai của trình duyệt.
 */
function ToolButton({
  label,
  active,
  className,
  children,
  ...props
}: ComponentProps<typeof Button> & { label: string; active?: boolean }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={label}
          aria-pressed={active}
          className={cn(
            // Px cố định trên điện thoại: size-11 rem phình theo phóng
            // chữ hệ thống, rail 10 nút cao vọt chiếm sân khấu
            // (Linh chụp 2026-12-22). 44px đúng sàn chạm.
            "rounded-xl atlas-phone:size-[44px] atlas-phone:[&_svg]:size-[18px]",
            active && "bg-primary/15 text-primary-strong ring-1 ring-primary/40 ring-inset hover:bg-primary/20",
            className,
          )}
          {...props}
        >
          {children}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="left">{label}</TooltipContent>
    </Tooltip>
  );
}

/**
 * Nguồn dữ liệu giải phẫu — nội dung của ngăn AboutSheet, mở từ nút nguồn
 * trong viewer và từ thẻ nguồn nhỏ ở trang giới thiệu (trước 2026-12-07 nó
 * in thẳng nguyên cột bên của trang giới thiệu; Linh yêu cầu thu thành thẻ).
 *
 * Ba khối theo VAI TRÒ, không theo loại giấy tờ: mô hình 3D (BodyParts3D),
 * thuật ngữ (FMA), trình xem (Human Atlas). Khối "Sciencepedia" đã bỏ theo yêu
 * cầu chủ sản phẩm (2026-09-29): nguồn phần Sciencepedia viết nằm ngay dưới
 * chính nội dung ấy (danh sách hệ, bảng chi tiết), nhãn tên dịch ghép nằm ở
 * từng cấu trúc. Bản trước
 * gộp "tên tiếng Anh, Latin, đồng nghĩa, cha, TA98 lấy từ FMA" — sai một vế:
 * tên tiếng Anh hiển thị là tên của BodyParts3D (header OBJ), FMA chỉ cho
 * Latin, đồng nghĩa, cha và TA98. Mọi URL/giấy phép đọc từ `ATLAS_PROVENANCE`;
 * số mảnh/khái niệm từ hằng số, không viết trong chuỗi dịch.
 */
export function AboutCopy() {
  const t = useTranslations("humanAtlas.aboutSheet");
  const { model, terminology, viewer, lymphatic, zAnatomy, allenHra, cit168, neudorfer } = ATLAS_PROVENANCE;
  return (
    <div className="space-y-5 text-sm leading-relaxed text-muted-foreground">
      <SourceBlock
        heading={t("modelHeading")}
        name={`${model.name} ${model.version}`}
        credit={`© ${model.holder} · ${model.license}`}
        links={[
          [t("licenseLink"), model.licenseUrl],
          [t("sourceLink", { release: model.release }), model.sourceUrl],
          [t("publicationLink", { label: model.publication.label }), model.publication.url],
        ]}
      >
        {t("modelText", { total: TOTAL_PART_COUNT, pieces: PIECE_COUNT, concepts: CONCEPT_COUNT })}
      </SourceBlock>

      <SourceBlock
        heading={t("termsHeading")}
        name={`Foundational Model of Anatomy (FMA) ${terminology.version}`}
        credit={`© ${terminology.publisher} · ${terminology.license}`}
        links={[
          [t("releaseLink"), terminology.url],
          [t("licenseLink"), terminology.licenseFileUrl],
        ]}
      >
        {t("termsText")}
      </SourceBlock>

      <SourceBlock
        heading={t("lymphHeading")}
        name={lymphatic.name}
        credit={`© ${lymphatic.holder} · ${lymphatic.license}`}
        links={[
          [t("licenseLink"), lymphatic.licenseUrl],
          [t("lymphSourceLink"), lymphatic.sourceUrl],
          [t("lymphOriginalLink"), lymphatic.originalUrl],
        ]}
      >
        {t("lymphText")}
      </SourceBlock>

      <SourceBlock
        heading={t("zaHeading")}
        name={zAnatomy.name}
        credit={`© ${zAnatomy.holder} · ${zAnatomy.license}`}
        links={[
          [t("licenseLink"), zAnatomy.licenseUrl],
          [t("zaSourceLink"), zAnatomy.sourceUrl],
        ]}
      >
        {t("zaText")}
      </SourceBlock>

      <SourceBlock
        heading={t("allenHeading")}
        name={allenHra.name}
        credit={`© ${allenHra.holder} · ${allenHra.license}`}
        links={[
          [t("licenseLink"), allenHra.licenseUrl],
          [t("allenSourceLink"), allenHra.sourceUrl],
        ]}
      >
        {t("allenText")} {allenHra.citation}
      </SourceBlock>

      {[
        [cit168, t("cit168Text"), t("cit168SourceLink")],
        [neudorfer, t("neudorferText"), t("neudorferSourceLink")],
      ].map(([src, text, link]) => {
        const s = src as typeof cit168;
        return (
          <SourceBlock
            key={s.name}
            heading={t("allenHeading")}
            name={s.name}
            credit={`© ${s.holder} · ${s.license}`}
            links={[
              [t("licenseLink"), s.licenseUrl],
              [link as string, s.sourceUrl],
            ]}
          >
            {text as string} {s.citation}
          </SourceBlock>
        );
      })}

      <SourceBlock
        heading={t("viewerHeading")}
        name={viewer.name}
        credit={`${viewer.author} · ${viewer.license}`}
        links={[[t("viewerLink"), viewer.sourceUrl]]}
      >
        {t("viewerText")}
      </SourceBlock>

      <p className="text-xs">{t("disclaimer")}</p>
    </div>
  );
}

/**
 * Ngăn "Nguồn & ghi công" chứa toàn bộ AboutCopy — dùng chung cho nút nguồn
 * trong viewer và thẻ nguồn ở trang giới thiệu (SourcesCard dưới đây).
 */
function AboutSheet({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("humanAtlas");
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="w-[min(28rem,100vw)] overflow-y-auto p-6 pt-12 sm:max-w-md">
        <p className="text-meta font-semibold text-muted-foreground">
          {t("aboutSheet.eyebrow")}
        </p>
        <SheetTitle className="font-display text-2xl font-bold tracking-tight">
          {t("aboutSheet.title")}
        </SheetTitle>
        <SheetDescription>{t("aboutSheet.lead")}</SheetDescription>
        <AboutCopy />
      </SheetContent>
    </Sheet>
  );
}

/**
 * Thẻ nguồn nhỏ ở cột bên của trang giới thiệu (yêu cầu của Linh
 * 2026-12-07): thay khối AboutCopy dài nguyên cột bằng một thẻ gọn chỉ
 * ghi hai nguồn chính + nút "Xem chi tiết" mở ngăn AboutSheet đầy đủ.
 * Tên BodyParts3D đọc từ ATLAS_PROVENANCE; tên FMA viết như AboutCopy
 * (chỉ bỏ số phiên bản theo đúng mẫu thẻ Linh đưa).
 */
export function SourcesCard() {
  const t = useTranslations("humanAtlas");
  const [open, setOpen] = useState(false);
  const { model } = ATLAS_PROVENANCE;
  return (
    <aside
      aria-labelledby="atlas-attribution"
      className="h-fit rounded-2xl border bg-card p-6"
    >
      <h2
        id="atlas-attribution"
        className="font-display text-xl font-bold tracking-tight"
      >
        {t("page.attributionHeading")}
      </h2>
      <ul className="mt-4 space-y-1.5 text-sm text-muted-foreground">
        <li>{`${model.name} ${model.version}`}</li>
        <li>Foundational Model of Anatomy (FMA)</li>
      </ul>
      <Button
        variant="outline"
        size="sm"
        className="mt-5"
        onClick={() => setOpen(true)}
      >
        {t("page.sourcesViewDetails")}
      </Button>
      <AboutSheet open={open} onOpenChange={setOpen} />
    </aside>
  );
}

function SourceBlock({
  heading,
  name,
  credit,
  links = [],
  children,
}: {
  heading: string;
  name?: string;
  credit?: string;
  links?: (readonly [string, string])[];
  children: ReactNode;
}) {
  return (
    <section>
      <h3 className="text-meta font-semibold text-muted-foreground">
        {heading}
      </h3>
      {name && <p className="mt-1 font-medium text-foreground">{name}</p>}
      <div className="mt-1">{children}</div>
      {credit && <p className="mt-1 text-xs">{credit}</p>}
      {links.length > 0 && (
        <ul className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1">
          {links.map(([label, href]) => (
            <li key={href}>
              <a
                href={href}
                target="_blank"
                rel="noreferrer"
                // Hai link cùng chữ "Giấy phép" (BodyParts3D, FMA): tên nguồn vào
                // nhãn truy cập. Nhãn vẫn chứa chữ hiển thị (WCAG 2.5.3).
                aria-label={name ? `${label}: ${name}` : undefined}
                className="inline-flex items-center gap-1 text-accent underline-offset-4 hover:underline"
              >
                {label}
                <ArrowUpRight aria-hidden className="size-3.5" />
              </a>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
