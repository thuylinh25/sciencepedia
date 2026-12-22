"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import {
  ArrowDown,
  ExternalLink,
  Loader2,
  ZoomIn,
  ZoomOut,
} from "lucide-react";

import { Link } from "@/i18n/navigation";
import { EARTH_CLOUDS_TEXTURE, PLANETS } from "@/lib/solar-data";
import {
  ZOOM_LEVELS,
  magnitude,
  stepRatio,
  type ZoomLevel,
} from "@/lib/zoom-levels";
import {
  classifyOneFingerFlick,
  classifyZoomSwipe,
  type ZoomSwipeDirection,
} from "@/lib/zoom-swipe";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { StageFrame } from "@/components/immersive/stage-frame";
import { ToolBreadcrumb } from "@/components/tools/tool-breadcrumb";
import {
  ContextLostGuard,
  StageFullscreenButton,
  useWebGLSupport,
} from "@/components/tools/shell-kit";
import { useStageFullscreen } from "@/components/immersive/immersive-chrome";
import { useLowPower } from "@/lib/hooks/use-low-power";
import { WarpTransition } from "@/components/zoom/warp-transition";
import type {
  ZoomTargetPoint,
  ZoomTargetRef,
} from "@/components/zoom/target-tracker";
import type { CenterTargetRef } from "@/components/zoom/center-target-rig";
import { CENTER_MS } from "@/lib/zoom-center";

const UniverseScene = dynamic(
  () =>
    import("@/components/universe/universe-scene").then((m) => m.UniverseScene),
  { ssr: false },
);
const GalaxyScene = dynamic(
  () => import("@/components/galaxy/galaxy-scene").then((m) => m.GalaxyScene),
  { ssr: false },
);
const SolarScene = dynamic(
  () => import("@/components/solar/scene").then((m) => m.SolarScene),
  { ssr: false },
);
const GlobeScene = dynamic(
  () => import("@/components/solar/globe-scene").then((m) => m.GlobeScene),
  { ssr: false },
);

/** Thời gian chuyển cấp, mili giây.

    900 → 1300 khi thêm lớp bay xuyên không gian: dưới chừng 1,2 giây thì tên
    lửa chưa kịp đọc ra là tên lửa đã mất hút, chỉ còn một vệt loé. */
const FADE_MS = 1300;

/** Tổng `deltaY` cần gom trước khi một lượt cuộn tính là một nấc. Bàn di chuột
    bắn hàng chục sự kiện nhỏ cho một cú vuốt; chuột có nấc bắn ~100 mỗi nấc. */
const WHEEL_THRESHOLD = 60;

/** 27 → 10²⁷. Dùng `<sup>` chứ không ký tự mũ Unicode: font mono của trang
    thiếu glyph ⁴–⁹, trình duyệt vá bằng font khác và số mũ lệch cỡ. */
function PowerOfTen({ exp }: { exp: number }) {
  return (
    <>
      10<sup className="ml-px text-[0.75em]">{exp}</sup>
    </>
  );
}

function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Tâm khung — đích dự phòng khi không nhắm được đích thật (đích ra khỏi
    khung sau khi người xem kéo xoay, hoặc ở sau camera). Bay vào tâm là hành
    vi cũ trước P2; giữ nó làm phương án lùi thì một cú kéo xấu chỉ làm mất
    độ chính xác của một lượt chuyển, không làm hỏng cả hành trình. */
const CENTER: ZoomTargetPoint = { x: 50, y: 50 };

/** Điểm đích dùng được hay không: phải nằm trong khung. Ngoài khung thì
    phóng quanh nó chỉ kéo cảnh đi ngang, đọc không ra "lao vào chấm đó". */
function usableTarget(point: ZoomTargetPoint | null): ZoomTargetPoint | null {
  if (!point) return null;
  return point.x >= 0 && point.x <= 100 && point.y >= 0 && point.y <= 100
    ? point
    : null;
}

/** Góc xuất phát của tàu trong lớp bay, phần trăm khung (xem keyframes
    `warp-ship-*` trong globals.css: điểm đầu của chiều vào, điểm cuối của
    chiều ra). */
const SHIP_START: ZoomTargetPoint = { x: 28, y: 74 };

/**
 * Hướng mũi tàu cho một chuyến bay từ `from` tới `to`.
 *
 * Tàu vẽ mũi hướng phải. Bay về phía phải thì xoay thẳng theo hướng bay;
 * bay về phía trái thì lật gương (`flip: -1`) rồi mới xoay — xoay 180° sẽ
 * lộn buồng lái xuống dưới, cùng lý do lớp bay trước đây dùng `scaleX(-1)`
 * cho chiều ra. `aspect` là tỉ lệ rộng/cao của khung: toạ độ đang là phần
 * trăm, hai trục khác đơn vị thật, không quy đổi thì góc lệch theo khung.
 */
function shipPose(
  from: ZoomTargetPoint,
  to: ZoomTargetPoint,
  aspect: number,
): { rot: number; flip: 1 | -1 } {
  const theta =
    (Math.atan2(to.y - from.y, (to.x - from.x) * aspect) * 180) / Math.PI;
  if (theta >= -90 && theta <= 90) return { rot: theta, flip: 1 };
  return { rot: 180 - theta, flip: -1 };
}

/**
 * Vòng đánh dấu đích cấp kế tiếp, nổi trên cảnh hiện tại.
 *
 * Vị trí đọc từ `targetRef` bằng rAF và ghi thẳng vào style: đích di chuyển
 * liên tục (đĩa quay, Trái Đất chạy) mà đưa qua state thì cả cây React render
 * lại 60 lần mỗi giây. Đích ra khỏi khung thì vòng mờ hẳn đi — không có vòng
 * nào để bấm, và nút Thu vào vẫn còn đó với phương án lùi vào tâm.
 */
function TargetMarker({
  targetRef,
  color,
  ariaLabel,
  reducedMotion,
  onActivate,
}: {
  targetRef: ZoomTargetRef;
  color: string;
  ariaLabel: string;
  reducedMotion: boolean;
  onActivate: () => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    let raf = 0;
    const tick = () => {
      const el = ref.current;
      const point = usableTarget(targetRef.current);
      if (el) {
        if (point) {
          el.style.left = `${point.x}%`;
          el.style.top = `${point.y}%`;
          el.style.opacity = "1";
          el.style.pointerEvents = "auto";
        } else {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
        }
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [targetRef]);

  return (
    <button
      ref={ref}
      type="button"
      onClick={onActivate}
      aria-label={ariaLabel}
      className="absolute z-10 size-11 -translate-x-1/2 -translate-y-1/2 rounded-full transition-opacity duration-300 focus-visible:ring-2 focus-visible:ring-white/80 focus-visible:outline-none"
      style={{ left: "50%", top: "50%", opacity: 0, pointerEvents: "none" }}
    >
      {/* Vòng lan toả + vòng tĩnh + chấm tâm: cùng ngữ pháp với vòng đập ở
          dấu Mặt Trời và vòng ngắm của mạng vũ trụ trong cảnh 3D. */}
      <span
        aria-hidden
        className={cn(
          "absolute inset-0 rounded-full border-2",
          !reducedMotion && "zoom-target-ring",
        )}
        style={{ borderColor: color }}
      />
      <span
        aria-hidden
        className="absolute inset-0 rounded-full border-2"
        style={{ borderColor: color }}
      />
      <span
        aria-hidden
        className="absolute top-1/2 left-1/2 size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{ backgroundColor: color }}
      />
    </button>
  );
}

/*
 * Ba cảnh trong hành trình đều BẬT nhãn, giống hệt trang mô hình đầy đủ.
 *
 * Trước đây tắt hết để khung trông gọn. Nhưng gọn ở đây đổi bằng việc người
 * xem nhìn một đĩa sao mà không biết nhánh nào là nhánh nào, chấm nào là Mặt
 * Trời — và hành trình này tồn tại để chỉ ra đúng những thứ đó. Một cảnh đẹp
 * mà không đọc được thì không dạy gì.
 */
function LevelScene({
  level,
  locale,
  lowPower,
  targetRef,
  centerRef,
}: {
  level: ZoomLevel;
  locale: string;
  /** TOOL-05: máy yếu thưa hạt/hạ DPR ở cả bốn cấp. */
  lowPower: boolean;
  /** Hộp để cảnh ghi toạ độ màn hình của đích cấp kế tiếp (Ngân Hà trong
      mạng vũ trụ, Mặt Trời trong đĩa, Trái Đất trên quỹ đạo). Cấp Trái Đất
      không có cấp kế tiếp nên không dùng. */
  targetRef?: ZoomTargetRef;
  /** Hộp lệnh trượt camera đưa đích về giữa khung trước khi lao (mục 3). */
  centerRef?: CenterTargetRef;
}) {
  const earth = PLANETS.find((planet) => planet.id === "earth");

  switch (level.id) {
    case "universe":
      return (
        <UniverseScene
          settings={{
            playing: true,
            speed: 1,
            showFilaments: true,
            scientific: false,
            showScales: false,
            showLabels: true,
            distance: 26,
          }}
          locale={locale}
          targetRef={targetRef}
          centerRef={centerRef}
        />
      );
    case "milky-way":
      return (
        <GalaxyScene
          settings={{
            playing: true,
            speed: 1,
            showLabels: true,
            showSun: true,
            showObjects: false,
            view: "free",
            tour: false,
            scientific: false,
          }}
          onSelect={() => {}}
          locale={locale}
          lowPower={lowPower}
          onTourStep={() => {}}
          onTourEnd={() => {}}
          targetRef={targetRef}
          centerRef={centerRef}
        />
      );
    case "solar-system":
      return (
        <SolarScene
          settings={{
            playing: true,
            speed: 1,
            showOrbits: true,
            showLabels: true,
            realScale: false,
            showMoons: false,
            showDwarfs: false,
          }}
          selectedId={null}
          onSelect={() => {}}
          locale={locale}
          lowPower={lowPower}
          targetRef={targetRef}
          centerRef={centerRef}
        />
      );
    case "earth":
      return earth ? (
        <GlobeScene
          body={{
            texture: earth.texture,
            fallbackColor: earth.color,
            axialTilt: earth.axialTilt,
            clouds: EARTH_CLOUDS_TEXTURE,
            /* Xanh lam nhạt, cường độ dưới 1.

               Màu lấy theo thứ gây ra nó: khí quyển sáng ở rìa vì phân tử khí
               tán xạ ánh sáng bước sóng ngắn mạnh hơn — cùng cơ chế làm bầu
               trời xanh. Nên một quầng xanh lam là mô tả đúng, không phải một
               lựa chọn màu.

               0,85 chứ không 1: ở cường độ đầy, vành sáng bắt đầu đè lên
               đường bờ biển ở rìa đĩa và nuốt mất chi tiết đúng chỗ mắt hay
               nhìn nhất. */
            atmosphere: { color: "#6ba8ff", intensity: 0.85 },
          }}
          spinning
          /* 3,2 → 3,6: lùi camera ra chừng 12%, tức đĩa Trái Đất nhỏ đi chừng
             ấy trong khung.

             Lùi camera chứ không thu nhỏ quả cầu: thu nhỏ mesh sẽ kéo theo cả
             vỏ mây và vỏ khí quyển phải tính lại bán kính, và ba con số phải
             đi cùng nhau mãi mãi. Đổi chỗ đứng thì chỉ một con số đổi.

             Nó cũng chừa chỗ cho quầng khí quyển: ở 3,2 vành sáng chạm sát
             mép khung trên và dưới, nên thứ vừa thêm vào lại bị xén. */
          distance={3.6}
        />
      ) : null;
    default:
      return null;
  }
}

/**
 * Hành trình thu phóng bốn cấp.
 *
 * Mỗi lúc chỉ có một cảnh được gắn, trừ khoảng gần một giây lúc chuyển cấp khi
 * cả hai cùng tồn tại để hoà mờ. Chuyển động phóng to nằm ở lớp CSS chứ không
 * ở camera: cảnh đi ra phóng to dần rồi mờ đi, cảnh đi vào bắt đầu từ nhỏ rồi
 * lớn lên. Nhờ vậy không phải sửa gì bên trong ba cảnh đã có, và mỗi cảnh vẫn
 * giữ nguyên tỉ lệ riêng của nó.
 *
 * Phủ lên trên là lớp bay xuyên không gian (`WarpTransition`): vệt sao và một
 * tên lửa lao vào tâm khi thu vào, bay ngược ra khi thu ra — chủ sản phẩm yêu
 * cầu 2026-10-03. Người bật "giảm chuyển động" không thấy lớp này.
 *
 * Từ P2, "tâm" ở trên là đích thật của cấp kế tiếp trong cảnh — Ngân Hà,
 * Mặt Trời, Trái Đất — do các cảnh báo ra qua `target-tracker.tsx`, và cả
 * ba lớp (phóng của cảnh cũ, vệt sao, tàu) cùng nhắm vào đó; cảnh hiện tại
 * còn hiện một vòng đánh dấu tại đích — chỉ vòng, không chữ: chủ sản phẩm
 * bỏ nhãn "Phóng vào đây" ngày 2026-10-28, tên đích vẫn ở `aria-label`
 * cho trình đọc màn hình. Trước P2 mọi lớp đều nhắm tâm
 * khung: Ngân Hà → Hệ Mặt Trời lao vào lõi thiên hà, Hệ Mặt Trời → Trái Đất
 * lao vào Mặt Trời — hình ảnh dạy sai vị trí trên một trang dạy tỉ lệ.
 * Mục 3 của P2 bổ sung sau: trước cú lao, camera của cảnh hiện tại trượt
 * ~300 ms đưa đích về giữa khung (xem `center-target-rig.tsx`), nên cú lao
 * gần như luôn xuất phát từ giữa và đích bị kéo ra khỏi khung vẫn được cứu
 * về thay vì phải bay mù vào tâm.
 */
export function ZoomJourney() {
  const t = useTranslations("zoom");
  const tSolar = useTranslations("solar");
  const locale = useLocale();

  /* Cổng WebGL lấy từ shell kit (trước đây hành trình tự chép hàm kiểm
   * tra riêng — audit P1-6 gom về một chỗ như các sân khấu khác). */
  const webgl = useWebGLSupport();
  const [index, setIndex] = useState(0);
  const [outgoing, setOutgoing] = useState<{
    id: string;
    direction: "in" | "out";
    /** Tăng mỗi lượt chuyển — làm `key` để lớp bay chạy lại từ đầu khi bấm
        liên tiếp, kể cả hai lượt cùng chiều. */
    seq: number;
  } | null>(null);
  const seq = useRef(0);
  /* Các cấp đang được gắn, theo thứ tự vẽ (cảnh ra đi trước, cảnh hiện tại
     sau = nằm trên). Mỗi cấp có đúng một wrapper bền theo id — xem ghi chú
     ở chỗ vẽ các lớp: đổi vai KHÔNG được gắn lại cảnh. */
  const [mountedIds, setMountedIds] = useState<string[]>([ZOOM_LEVELS[0].id]);
  const [reducedMotion, setReducedMotion] = useState(false);
  /* Cảnh đầu tiên đã có canvas thật chưa — cho lớp chờ M4 ở dưới. */
  const [sceneReady, setSceneReady] = useState(false);
  const timer = useRef<number | null>(null);
  // Toàn màn hình thật trên khung sân khấu (TOOL-09) — cùng hook với
  // các sân khấu tràn viền khác; frameRef vẫn là ref của StageFrame
  // nên các phép đo canvas/gestures phía dưới không đổi.
  const { frameRef, isFullscreen, toggleFullscreen } =
    useStageFullscreen<HTMLDivElement>();
  const lowPower = useLowPower();

  /* Lớp chờ của sân khấu (quét mobile 2026-12-08, M4): trước đây trong
     vài giây đầu — lúc các cảnh 3D còn đang dựng và nạp texture — khung
     chỉ là một màn đen trống với thẻ "Cấp 1/4", đọc như trang hỏng. Các
     cảnh không có callback sẵn sàng riêng, nên tín hiệu dùng là canvas
     đầu tiên xuất hiện trong khung. Lớp chờ ở lại tối thiểu 800ms: đo
     thăm dò cho thấy canvas hiện gần như ngay lập tức trong khi khung
     hình đầu tiên có nội dung còn cách vài giây — nhường chỗ theo
     canvas thôi thì người xem vẫn gặp màn đen, chỉ muộn hơn một nhịp. */
  useEffect(() => {
    if (webgl !== true || sceneReady) return;
    const startedAt = Date.now();
    const timer = window.setInterval(() => {
      if (
        Date.now() - startedAt >= 800 &&
        frameRef.current?.querySelector("canvas")
      ) {
        setSceneReady(true);
      }
    }, 150);
    return () => window.clearInterval(timer);
  }, [webgl, sceneReady, frameRef]);

  /* Một hộp đích cho mỗi cấp, cảnh của cấp đó ghi toạ độ màn hình của cấp
     kế tiếp vào hộp của mình (xem `target-tracker.tsx`). Tạo một lần rồi giữ
     nguyên danh tính qua mọi lần render: cảnh nhận hộp qua props, hộp đổi
     chủ là neo trong cảnh mất chỗ ghi. */
  const targetRefs = useRef<ZoomTargetRef[]>([]);
  if (targetRefs.current.length === 0) {
    targetRefs.current = ZOOM_LEVELS.map(() => ({ current: null }));
  }

  /* Hộp lệnh trượt camera, song song với `targetRefs`: mỗi cảnh đăng ký vào
     hộp của cấp mình một hàm "đưa đích về giữa khung" (mục 3 của P2). */
  const centerRefs = useRef<CenterTargetRef[]>([]);
  if (centerRefs.current.length === 0) {
    centerRefs.current = ZOOM_LEVELS.map(() => ({ current: null }));
  }
  const centerTimer = useRef<number | null>(null);
  /* Đang chờ trượt xong để chuyển cấp — trong khoảng này bỏ qua mọi yêu cầu
     đổi cấp mới, kể cả lùi ra: hai lệnh cùng lúc thì cảnh vừa trượt vừa bị
     gỡ, đích của lệnh sau đọc phải một camera đang bay dở. */
  const centerPending = useRef(false);

  /* Điểm đích "sống" cho lớp bay đọc mỗi khung hình. Thu vào thì chốt ở lúc
     bấm (ảnh chụp vị trí Trái Đất đúng khoảnh khắc đó); lùi ra thì effect bên
     dưới chép liên tục từ hộp của cảnh cha vừa gắn. */
  const focusRef = useRef<ZoomTargetPoint | null>(null);

  /* Thông số tàu cho lượt chuyển hiện tại. Keyframes CSS chốt giá trị lúc
     hoạt ảnh bắt đầu nên tàu phải có số trước khi lớp bay gắn; chiều lùi ra
     phải chờ cảnh cha báo đích nên state này có thể đến trễ vài khung — lớp
     bay chỉ gắn khi state khớp `seq` của lượt chuyển. */
  const [ship, setShip] = useState<{
    seq: number;
    x: number;
    y: number;
    rot: number;
    flip: 1 | -1;
  } | null>(null);
  const shipTimer = useRef<number | null>(null);

  useEffect(() => {
    setReducedMotion(prefersReducedMotion());
  }, []);
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
      if (shipTimer.current) window.clearTimeout(shipTimer.current);
      if (centerTimer.current) window.clearTimeout(centerTimer.current);
    },
    [],
  );

  const frameAspect = useCallback(() => {
    const frame = frameRef.current;
    if (!frame || frame.clientHeight === 0) return 16 / 10;
    return frame.clientWidth / frame.clientHeight;
  }, [frameRef]);

  /* Ghi tâm phóng vào biến CSS trên khung: hai lớp cảnh (transform-origin),
     quầng tối của lớp bay đều đọc từ đây. Ghi thẳng vào style chứ không qua
     state — chiều lùi ra cập nhật theo từng khung hình. */
  const writeFocusVars = useCallback((point: ZoomTargetPoint) => {
    const frame = frameRef.current;
    if (!frame) return;
    frame.style.setProperty("--ox", `${point.x}%`);
    frame.style.setProperty("--oy", `${point.y}%`);
  }, [frameRef]);

  const go = useCallback(
    (next: number) => {
      if (next < 0 || next >= ZOOM_LEVELS.length || next === index) return;
      const direction = next > index ? "in" : "out";
      seq.current += 1;
      const thisSeq = seq.current;

      if (shipTimer.current) window.clearTimeout(shipTimer.current);

      if (direction === "in") {
        /* Chốt đích NGAY lúc bấm, từ hộp của cảnh sắp rời: Trái Đất đang
           chạy trên quỹ đạo, chậm một nhịp là tàu lao vào chỗ nó vừa rời. */
        const focus =
          usableTarget(targetRefs.current[index]?.current ?? null) ?? CENTER;
        focusRef.current = focus;
        writeFocusVars(focus);
        const pose = shipPose(SHIP_START, focus, frameAspect());
        setShip({ seq: thisSeq, x: focus.x, y: focus.y, ...pose });
      } else {
        /* Lùi ra: đích nằm trong cảnh cha CHƯA gắn, chưa có toạ độ. Xoá
           điểm cũ, chờ effect chép điểm mới; quá 250 ms mà cảnh cha vẫn
           chưa báo được (đích sau camera chẳng hạn) thì lùi về tâm. */
        focusRef.current = null;
        setShip(null);
        shipTimer.current = window.setTimeout(() => {
          focusRef.current = CENTER;
          const pose = shipPose(CENTER, SHIP_START, frameAspect());
          setShip({ seq: thisSeq, x: CENTER.x, y: CENTER.y, ...pose });
        }, 250);
      }

      setOutgoing({ id: ZOOM_LEVELS[index].id, direction, seq: thisSeq });
      setIndex(next);
      setMountedIds([ZOOM_LEVELS[index].id, ZOOM_LEVELS[next].id]);

      if (timer.current) window.clearTimeout(timer.current);
      timer.current = window.setTimeout(() => {
        setOutgoing(null);
        setMountedIds([ZOOM_LEVELS[next].id]);
      }, FADE_MS);
    },
    [frameAspect, index, writeFocusVars],
  );

  /**
   * Cửa ngõ duy nhất để đổi cấp: mọi thao tác (cuộn, phím, nút, vòng đích)
   * đều qua đây.
   *
   * Thu vào thì TRƯỢT TRƯỚC, LAO SAU (mục 3 của P2): ra lệnh cho cảnh hiện
   * tại đưa đích về giữa khung trong ~300 ms, chờ trượt xong mới gọi `go` —
   * lúc đó `go` chốt đích ở gần như đúng tâm và cú lao đọc ra là một cú lao
   * thẳng vào giữa. Cú trượt đồng thời cứu ca đích đã bị kéo ra khỏi khung:
   * rig trượt theo vị trí 3D nên đích ở đâu cũng về giữa được, thay vì phải
   * chịu phương án lùi "bay vào tâm mù".
   *
   * Không trượt khi: đang chờ một cú trượt khác (bỏ qua yêu cầu mới), người
   * xem bật giảm chuyển động (lao thẳng như trước), chiều lùi ra (cảnh cha
   * chưa gắn, không có gì để trượt — và mạch của chiều ra là "mọc ra từ vị
   * trí cũ", không phải "lao vào giữa"), hoặc cảnh không có rig (lao thẳng,
   * giữ hành vi cũ).
   */
  const requestGo = useCallback(
    (next: number) => {
      if (next < 0 || next >= ZOOM_LEVELS.length || next === index) return;
      if (centerPending.current) return;
      const center = centerRefs.current[index]?.current;
      if (next > index && !reducedMotion && center) {
        centerPending.current = true;
        center();
        centerTimer.current = window.setTimeout(() => {
          centerPending.current = false;
          go(next);
        }, CENTER_MS + 60);
        return;
      }
      go(next);
    },
    [go, index, reducedMotion],
  );

  /* Trong lúc lùi ra, chép đích từ hộp của cảnh cha vào điểm sống + biến CSS
     + thông số tàu (lần đầu có đích). Cảnh cha vừa gắn nên vài khung đầu hộp
     còn trống; đĩa Ngân Hà lại quay và Trái Đất chạy nên phải chép liên tục
     suốt lượt chuyển, không chốt sớm. */
  useEffect(() => {
    if (!outgoing || outgoing.direction !== "out") return;
    let raf = 0;
    const tick = () => {
      const point = usableTarget(targetRefs.current[index]?.current ?? null);
      if (point) {
        focusRef.current = point;
        writeFocusVars(point);
        setShip((current) =>
          current && current.seq === outgoing.seq
            ? current
            : {
                seq: outgoing.seq,
                x: point.x,
                y: point.y,
                ...shipPose(point, SHIP_START, frameAspect()),
              },
        );
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [frameAspect, index, outgoing, writeFocusVars]);

  /* Hết lượt chuyển thì gỡ tâm phóng: lớp cảnh về scale 1, để lại biến thì
     lượt sau (nếu không ghi đè) phóng quanh một điểm của cảnh khác. */
  useEffect(() => {
    if (outgoing) return;
    const frame = frameRef.current;
    if (!frame) return;
    frame.style.removeProperty("--ox");
    frame.style.removeProperty("--oy");
  }, [outgoing, frameRef]);

  /* Con lăn đổi cấp, theo quy ước bản đồ: cuộn tới (deltaY < 0) là thu vào.

     Bắt ở pha capture trên khung và chặn lan xuống canvas: các cảnh dùng
     OrbitControls, vốn cũng lấy con lăn để đẩy camera. Để cả hai cùng chạy
     thì một cú cuộn vừa đổi cấp vừa dí camera vào cảnh mới. Trong hành trình
     này thu phóng là đổi cấp; kéo vẫn xoay, chụm hai ngón vẫn đẩy camera.

     Ở cấp đầu/cuối, cuộn theo chiều không còn cấp thì KHÔNG chặn mặc định —
     trang cuộn tiếp, người đọc không bị kẹt trong khung cao gần một màn hình. */
  const goRef = useRef(requestGo);
  const indexRef = useRef(index);
  useEffect(() => {
    goRef.current = requestGo;
    indexRef.current = index;
  }, [requestGo, index]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;
    let acc = 0;
    let lastEvent = 0;
    let lockedUntil = 0;

    const onWheel = (event: WheelEvent) => {
      event.stopPropagation();
      const step = event.deltaY < 0 ? 1 : -1;
      const target = indexRef.current + step;
      if (target < 0 || target >= ZOOM_LEVELS.length) return;
      event.preventDefault();

      const now = performance.now();
      if (now < lockedUntil) return;
      if (now - lastEvent > 200) acc = 0;
      lastEvent = now;
      acc += event.deltaY;
      if (Math.abs(acc) < WHEEL_THRESHOLD) return;

      acc = 0;
      /* Khoá đến hết lượt chuyển: đà quán tính của bàn di chuột còn bắn sự
         kiện cả giây sau khi nhấc tay, không khoá thì một cú vuốt nhảy hai cấp.
         Thu vào cộng thêm thời gian trượt camera trước khi lao. */
      lockedUntil = now + FADE_MS + (step > 0 ? CENTER_MS + 60 : 0);
      goRef.current(target);
    };

    frame.addEventListener("wheel", onWheel, { capture: true, passive: false });
    return () => frame.removeEventListener("wheel", onWheel, { capture: true });
  }, [webgl, frameRef]);

  /* Vuốt hai ngón đổi cấp (quét mobile 2026-12-09, M-5): trên điện thoại,
     trước đây đổi cấp chỉ có nút/thanh cấp/vòng đích — không có cử chỉ nào.

     Vì sao hai ngón mà không một ngón: cả bốn cảnh đều để OrbitControls
     `ONE: ROTATE` — một ngón kéo là xoay cảnh, giành nó cho vuốt thì mất
     cử chỉ cảm ứng chính. Hai ngón thì OrbitControls dùng cho DOLLY_PAN:
     chụm/xòe đẩy camera, kéo lê là pan. Cử chỉ vuốt ở đây là hai ngón trượt
     SONG SONG: `classifyZoomSwipe` (lib/zoom-swipe.ts) chỉ nhận khi trọng
     tâm hai ngón đi đủ 48px theo chiều dọc trong ≤600 ms mà khoảng cách
     hai ngón gần như không đổi — chụm/xòe bị loại bởi chính thay đổi
     khoảng cách, pan chậm bị loại bởi giới hạn thời gian, xoay một ngón
     không bao giờ vào được mạch này. Nghe trộm chứ không chặn sự kiện:
     OrbitControls vẫn nhận đủ touch cho tới khoảnh khắc vuốt được nhận
     diện (lệch pan vài chục px đầu bị lớp chuyển cấp che ngay sau đó).

     Chiều theo cùng quy ước con lăn ở trên: vuốt lên (deltaY âm) là Thu
     vào, vuốt xuống là Lùi ra. Qua `requestGo` như mọi thao tác khác, và
     khoá tới hết lượt chuyển như con lăn — một cú vuốt chỉ đổi đúng một
     cấp, kể cả khi ngón còn trượt tiếp. */
  useEffect(() => {
    const frame = frameRef.current;
    if (!frame) return;

    let start: {
      x: number;
      y: number;
      distance: number;
      at: number;
    } | null = null;
    /* MOB-12: điểm bắt đầu của cú hất ngang một ngón. Một ngón kéo chậm
       vẫn xoay cảnh; chỉ hất nhanh/dứt khoát mới đổi cấp (xem
       classifyOneFingerFlick). Ngón thứ hai chạm xuống là huỷ mạch này
       và chuyển sang mạch hai ngón/pinch như cũ. */
    let flickStart: { x: number; y: number; at: number } | null = null;
    let fired = false;
    let lockedUntil = 0;

    const fire = (direction: ZoomSwipeDirection, now: number) => {
      const step = direction === "in" ? 1 : -1;
      const target = indexRef.current + step;
      if (target < 0 || target >= ZOOM_LEVELS.length) return;
      fired = true;
      /* Khoá đến hết lượt chuyển, cộng thời gian trượt camera của chiều
         vào — như khoá của con lăn. */
      lockedUntil = now + FADE_MS + (step > 0 ? CENTER_MS + 60 : 0);
      goRef.current(target);
    };

    const centroid = (touches: TouchList) => ({
      x: (touches[0].clientX + touches[1].clientX) / 2,
      y: (touches[0].clientY + touches[1].clientY) / 2,
    });
    const distance = (touches: TouchList) =>
      Math.hypot(
        touches[0].clientX - touches[1].clientX,
        touches[0].clientY - touches[1].clientY,
      );

    const onTouchStart = (event: TouchEvent) => {
      if (event.touches.length === 1) {
        flickStart = {
          x: event.touches[0].clientX,
          y: event.touches[0].clientY,
          at: performance.now(),
        };
        return;
      }
      flickStart = null;
      if (event.touches.length !== 2) {
        /* Ngón thứ ba chạm xuống (hoặc nhấc bớt) thì cử chỉ không còn là
           một cú vuốt sạch — bỏ theo dõi, chờ nhấc hết ngón làm lại. */
        if (event.touches.length > 2) start = null;
        return;
      }
      const point = centroid(event.touches);
      start = {
        x: point.x,
        y: point.y,
        distance: distance(event.touches),
        at: performance.now(),
      };
    };

    const onTouchMove = (event: TouchEvent) => {
      if (fired) return;
      const now = performance.now();
      if (now < lockedUntil) return;
      if (event.touches.length === 1 && flickStart) {
        const direction = classifyOneFingerFlick({
          deltaX: event.touches[0].clientX - flickStart.x,
          deltaY: event.touches[0].clientY - flickStart.y,
          durationMs: now - flickStart.at,
        });
        if (direction) fire(direction, now);
        return;
      }
      if (!start || event.touches.length !== 2) return;
      const point = centroid(event.touches);
      const direction = classifyZoomSwipe({
        deltaY: point.y - start.y,
        deltaX: point.x - start.x,
        startDistance: start.distance,
        distance: distance(event.touches),
        durationMs: now - start.at,
      });
      if (direction) fire(direction, now);
    };

    const onTouchEnd = (event: TouchEvent) => {
      if (event.touches.length === 0) {
        start = null;
        flickStart = null;
        fired = false;
      }
    };

    frame.addEventListener("touchstart", onTouchStart, { passive: true });
    frame.addEventListener("touchmove", onTouchMove, { passive: true });
    frame.addEventListener("touchend", onTouchEnd, { passive: true });
    frame.addEventListener("touchcancel", onTouchEnd, { passive: true });
    return () => {
      frame.removeEventListener("touchstart", onTouchStart);
      frame.removeEventListener("touchmove", onTouchMove);
      frame.removeEventListener("touchend", onTouchEnd);
      frame.removeEventListener("touchcancel", onTouchEnd);
    };
  }, [webgl, frameRef]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const keys: Record<string, number> = {
      ArrowRight: index + 1,
      "+": index + 1,
      "=": index + 1,
      ArrowLeft: index - 1,
      "-": index - 1,
      Home: 0,
      End: ZOOM_LEVELS.length - 1,
    };
    const next = keys[event.key];
    if (next === undefined) return;
    event.preventDefault();
    requestGo(next);
  };

  const level = ZOOM_LEVELS[index];
  const ratio = stepRatio(index);
  const name = (item: ZoomLevel) => (locale === "en" ? item.nameEn : item.name);
  const note = locale === "en" ? level.noteEn : level.note;
  /* Một chữ số có nghĩa: "khoảng 700 nghìn", không phải "705.550" — kích
     thước mỗi cấp vốn là ước lượng tròn, sáu chữ số là độ chính xác giả. */
  const factor =
    ratio &&
    new Intl.NumberFormat(locale, {
      notation: "compact",
      compactDisplay: "long",
      maximumSignificantDigits: 1,
    }).format(ratio);
  if (webgl === false) {
    return (
      <div className="container-page py-8">
        <div className="grid h-[70vh] place-items-center rounded-2xl border border-dashed bg-muted/30 px-6 text-center">
          <p className="max-w-md text-muted-foreground">
            {tSolar("webglError")}
          </p>
        </div>
      </div>
    );
  }

  /* Sân khấu tràn viền (Linh duyệt 2026-12-14, cùng mẫu Hệ Mặt Trời
     PR #388): sát mép trái/phải/dưới dưới header dính, chiều cao trừ
     header (h-16, lg:h-20) và, dưới lg, trừ thanh tab cố định 56px +
     vùng an toàn để hàng nút đáy sân khấu không chui xuống dưới thanh
     tab. Trước đây khung hộp trong container trừ tới 18rem cho header
     chữ + pill chuyển chế độ — nay pill kính nổi trên sân khấu
     (ZoomModes) nên cảnh được trọn chiều cao. */
  return (
    <>
      <StageFrame
        ref={frameRef}
        isFullscreen={isFullscreen}
        tabIndex={0}
        role="region"
        aria-label={t("frameLabel")}
        aria-describedby="zoom-hint"
        onKeyDown={onKeyDown}
        className="bg-stage-abyss focus-visible:ring-2 focus-visible:ring-white/60 focus-visible:outline-none"
      >
        {webgl === null ? (
          <div
            role="status"
            className="grid h-full place-items-center text-sm text-white/70"
          >
            <Loader2 className="size-5 animate-spin" aria-hidden />
            <span className="sr-only">{t("loading")}</span>
          </div>
        ) : (
          <>
            {/* Các lớp cảnh — mỗi cấp một wrapper BỀN theo id, đổi vai bằng
                class chứ không gắn lại.

                Vì sao phải bền: trước đây lớp ra đi và lớp hiện tại là hai
                phần tử khác nhau, nên lúc chuyển cấp React GỠ cảnh người xem
                đang nhìn và gắn một BẢN SAO MỚI của cảnh cũ ở camera mặc
                định. Mọi tính toán đích (điểm chốt của tàu/vệt sao, cú trượt
                đưa đích về giữa của mục 3) đều đo trên cảnh THẬT — đĩa đã
                quay lệch pha, camera đã trượt — còn thứ hiện lên màn hình
                lại là bản sao chưa quay, lõi thiên hà nằm nguyên ở giữa.
                Kết quả người xem thấy tận mắt (chủ sản phẩm báo 2026-10-28):
                tàu bay vào lỗ đen ở giữa Ngân Hà thay vì vào Mặt Trời, dù
                vòng đánh dấu và số đo đều đúng. Giữ wrapper bền theo cấp
                thì cảnh ra đi chính là cảnh vừa xem, nguyên trạng thái
                camera và pha quay; hết lượt chuyển mới cắt khỏi `mountedIds`
                và bị gỡ. */}
            <ContextLostGuard className="absolute inset-0">
            {mountedIds.map((id) => {
              const lvlIndex = ZOOM_LEVELS.findIndex((item) => item.id === id);
              const lvl = ZOOM_LEVELS[lvlIndex];
              const isOutgoing = outgoing?.id === id;
              if (!lvl || (!isOutgoing && lvlIndex !== index)) return null;
              return (
                <div
                  key={`scene-${id}`}
                  className={
                    isOutgoing
                      ? "zoom-layer-out absolute inset-0"
                      : "zoom-layer-in absolute inset-0"
                  }
                  style={{
                    ["--zoom-ms" as string]: `${FADE_MS}ms`,
                    /* Lao qua cảnh cũ: phóng lớn hẳn chứ không chỉ nhích —
                       cảm giác bay xuyên qua nó, không phải lùi khỏi nó. */
                    ...(isOutgoing
                      ? {
                          ["--zoom-to" as string]:
                            outgoing.direction === "in" ? "2.6" : "0.35",
                        }
                      : {
                          ["--zoom-from" as string]:
                            outgoing?.direction === "out" ? "2.6" : "0.35",
                        }),
                  }}
                >
                  <LevelScene
                    level={lvl}
                    locale={locale}
                    lowPower={lowPower}
                    targetRef={targetRefs.current[lvlIndex]}
                    centerRef={centerRefs.current[lvlIndex]}
                  />
                </div>
              );
            })}
            </ContextLostGuard>

            {/* Lớp bay chỉ gắn khi thông số tàu của ĐÚNG lượt này đã có:
                chiều vào có ngay lúc bấm, chiều ra chờ cảnh cha báo đích
                (hoặc quá hạn thì dùng tâm). Vệt sao đọc điểm sống mỗi khung
                nên tự bám đích đang di chuyển. */}
            {outgoing &&
              !reducedMotion &&
              ship &&
              ship.seq === outgoing.seq && (
                <WarpTransition
                  key={`warp-${outgoing.seq}`}
                  direction={outgoing.direction}
                  durationMs={FADE_MS}
                  focusRef={focusRef}
                  shipX={ship.x}
                  shipY={ship.y}
                  shipRot={ship.rot}
                  shipFlip={ship.flip}
                />
              )}

            {/* Vòng đánh dấu đích cấp kế tiếp — bấm vào cũng là thu vào.
                Đang chuyển cấp thì ẩn: đích của cảnh cũ không còn ý nghĩa
                khi cảnh mới đang lớn lên. */}
            {!outgoing && index < ZOOM_LEVELS.length - 1 && (
              <TargetMarker
                targetRef={targetRefs.current[index]}
                color={ZOOM_LEVELS[index + 1].color}
                ariaLabel={t("zoomInHereTo", {
                  name: name(ZOOM_LEVELS[index + 1]),
                })}
                reducedMotion={reducedMotion}
                onActivate={() => requestGo(index + 1)}
              />
            )}
          </>
        )}

        {/* Lớp chờ tới khi canvas đầu tiên hiện (M4): xương chờ + nhãn
            đang tải, mờ dần khi cảnh sẵn sàng. pointer-events-none để
            nếu cảnh lỗi không ra canvas, lớp chờ không nuốt thao tác. */}
        {!sceneReady && webgl === true && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-stage-abyss"
          >
            <div className="flex flex-col items-center gap-3 px-6 text-center">
              <Loader2 className="size-6 animate-spin text-white/70" />
              <p className="text-sm text-white/70">{t("loading")}</p>
              <div className="mt-1 flex gap-1.5">
                <span className="h-1.5 w-10 animate-pulse rounded-full bg-white/25" />
                <span className="h-1.5 w-10 animate-pulse rounded-full bg-white/15 [animation-delay:150ms]" />
                <span className="h-1.5 w-10 animate-pulse rounded-full bg-white/10 [animation-delay:300ms]" />
              </div>
            </div>
          </div>
        )}

        {/* ------------------------------------------------ Cấp hiện tại (HUD)
            Trong khung, góc trên-trái. Trước đây cả khối nằm dưới khung để
            khỏi che cảnh, nhưng khung cao gần một màn hình nên ở màn laptop
            thường khối đó rơi khỏi màn: người xem bấm qua bốn cấp mà không
            biết mình đang ở đâu. Trong khung chỉ giữ tên + kích thước + bội
            số (ba dòng ngắn, không bắt chuột); đoạn mô tả vẫn ở dưới. */}
        <div className="pointer-events-none absolute top-3 left-3 max-w-[calc(100%-76px)] rounded-xl bg-black/35 px-2.5 py-1.5 backdrop-blur-glass-sm sm:top-4 sm:left-4 sm:max-w-[17rem] sm:px-3 sm:py-2">
          <ToolBreadcrumb
            href="/zoom"
            variant="chip"
            className="pointer-events-auto max-sm:hidden"
          />
          <p className="text-[11px] leading-[14px] text-white/70 sm:text-meta">
            {t("levelOf", { step: index + 1, total: ZOOM_LEVELS.length })}
          </p>
          <h2
            className="truncate font-display text-[15px] leading-[18px] font-bold whitespace-nowrap sm:text-xl sm:leading-tight"
            style={{ color: level.color }}
          >
            {name(level)}
          </h2>
          <p className="font-mono text-[12px] leading-[16px] whitespace-nowrap text-white/80 sm:text-sm">
            {locale === "en" ? level.sizeEn : level.size}
            <span className="text-white/70">
              {" · "}
              <PowerOfTen exp={magnitude(level)} /> m
            </span>
          </p>
          {factor && (
            <p className="mt-1 hidden text-xs text-white/70 sm:block">
              {t("nextIsSmaller", { factor })}
            </p>
          )}
          {note && <p className="mt-1 hidden text-xs text-amber-200/90 sm:block">{note}</p>}
        </div>

        {/* Gợi ý đổi cấp: `id` nằm ở khung ngoài để `aria-describedby`
            của khung vẫn trỏ đúng. Trước đây gợi ý ẩn hẳn dưới `sm`
            (quét mobile 2026-12-09, H-4) — nay hiện ở mọi bề ngang, và
            nội dung tách theo loại con trỏ như các trang khác: bản
            chuột nói "cuộn chuột / phím", bản cảm ứng nói vuốt hai
            ngón (cử chỉ đổi cấp trên điện thoại, M-5) và nút Thu vào /
            Lùi ra. */}
        <StageFullscreenButton
          isFullscreen={isFullscreen}
          onToggle={toggleFullscreen}
          className="absolute top-3 right-3 z-10 sm:top-4 sm:right-4"
        />
        <div
          id="zoom-hint"
          className="pointer-events-none absolute top-[8.5rem] right-4 hidden text-right text-xs text-white/70 sm:top-16 [@media(pointer:fine)]:sm:block"
        >
          <p className="[@media(pointer:coarse)]:hidden">{t("hint")}</p>
          <p className="hidden [@media(pointer:coarse)]:block">
            {t("hintTouch")}
          </p>
        </div>

        {/* Đọc tên cấp mới cho trình đọc màn hình — HUD ở trên đổi chữ nhưng
            không phải vùng live, nên tự nó không được đọc. */}
        <p className="sr-only" aria-live="polite">
          {t("levelOf", { step: index + 1, total: ZOOM_LEVELS.length })}:{" "}
          {name(level)}, {locale === "en" ? level.sizeEn : level.size}
        </p>

        {/* --------------------------------------------- Điều khiển thu phóng
            Bốn chấm không chữ → thanh cấp có tên và bậc độ lớn: chấm chỉ nói
            "có bốn thứ", không nói đang ở đâu trên trục tỉ lệ. Trên điện thoại
            chỉ ô đang chọn hiện tên, các ô khác còn mỗi 10ⁿ. */}
        <div className="absolute inset-x-2 bottom-2 flex items-center justify-between gap-1.5 sm:inset-x-auto sm:bottom-3 sm:left-1/2 sm:-translate-x-1/2 sm:gap-2">
          <Button
            size="sm"
            variant="glass"
            onClick={() => requestGo(index - 1)}
            disabled={index === 0}
            aria-label={t("zoomOut")}
            className="gap-2 border-white/20 bg-white/10 text-white hover:bg-white/20 disabled:opacity-30 lg:h-9"
          >
            <ZoomOut className="size-4" />
            <span className="hidden sm:inline">{t("zoomOut")}</span>
          </Button>

          <ol
            aria-label={t("levels")}
            className="flex items-stretch gap-1 rounded-full border border-white/15 bg-black/40 p-1 backdrop-blur-glass-sm"
          >
            {ZOOM_LEVELS.map((step, i) => (
              <li key={step.id}>
                <button
                  type="button"
                  onClick={() => requestGo(i)}
                  aria-label={name(step)}
                  aria-current={i === index ? "step" : undefined}
                  className={cn(
                    "flex min-h-[44px] min-w-[36px] flex-col items-center justify-center rounded-full px-1.5 leading-none transition-colors sm:min-w-11 sm:px-3",
                    i === index
                      ? "bg-white text-stage-abyss"
                      : "text-white/70 hover:bg-white/15 hover:text-white",
                  )}
                >
                  <span
                    className={cn(
                      "text-xs font-medium whitespace-nowrap",
                      i !== index && "hidden sm:inline",
                    )}
                  >
                    {locale === "en" ? step.shortNameEn : step.shortName}
                  </span>
                  <span className="mt-0.5 hidden font-mono text-meta whitespace-nowrap opacity-70 sm:inline">
                    <PowerOfTen exp={magnitude(step)} />
                    <span className={cn(i !== index && "hidden sm:inline")}>
                      {" "}
                      m
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ol>

          <Button
            size="sm"
            variant="glass"
            onClick={() => requestGo(index + 1)}
            disabled={index === ZOOM_LEVELS.length - 1}
            aria-label={t("zoomIn")}
            className="gap-2 border-white/20 bg-white/10 text-white hover:bg-white/20 disabled:opacity-30 lg:h-9"
          >
            <span className="hidden sm:inline">{t("zoomIn")}</span>
            <ZoomIn className="size-4" />
          </Button>
        </div>
      </StageFrame>

      {/* ------------------------------------------------ Mô tả cấp hiện tại
          Nội dung đọc ở lại luồng cuộn trong container dưới sân khấu
          tràn viền, như JourneyCard/ScaleLadder của Hệ Mặt Trời. */}
      <div className="container-page py-6">
        <div className="min-w-0">
          <p className="text-sm leading-relaxed text-muted-foreground">
            {locale === "en" ? level.blurbEn : level.blurb}
          </p>
          {level.href && (
            <Link
              href={level.href}
              className="mt-2 inline-flex min-h-11 items-center gap-1.5 py-2 text-sm font-medium underline underline-offset-4"
            >
              {t("openFull")}
              <ExternalLink className="size-3.5" />
            </Link>
          )}
          {/* Cấp Trái Đất là điểm dừng của hành trình (xem ghi chú trong
              lib/zoom-levels.ts) — nhưng trục tỉ lệ của trang chủ đi tiếp
              xuống tế bào. Ở đúng chỗ các cấp khác đặt link "mở mô hình
              đầy đủ", cấp cuối đặt lối xuống thế giới vi mô, để hai nửa
              của câu chuyện tỉ lệ nối nhau (quét mobile 2026-12-09, §3). */}
          {level.id === "earth" && (
            <Link
              href="/micro-world"
              className="mt-2 inline-flex min-h-11 items-center gap-1.5 py-2 text-sm font-medium underline underline-offset-4"
            >
              {t("continueDown")}
              <ArrowDown className="size-3.5" />
            </Link>
          )}
        </div>
      </div>
    </>
  );
}
