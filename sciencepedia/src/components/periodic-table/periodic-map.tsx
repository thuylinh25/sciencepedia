"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";

import {
  CATEGORY_COLORS,
  ELEMENTS,
  ELEMENT_BY_NUMBER,
  type ChemElement,
} from "@/lib/periodic-table/elements";
import {
  FAMILY_IDS,
  cellRect,
  centerOnPoint,
  clampScale,
  clampTransform,
  familyBox,
  frameBox,
  initialTransform,
  mapContentSize,
  minimapViewportRect,
  panToReveal,
  visibleColumnRange,
  type FamilyId,
  type MapSize,
  type MapTransform,
} from "@/lib/periodic-table/map";
import { cn } from "@/lib/utils";
import { Placeholder, Tile } from "./periodic-tile";
import { useRovingGrid } from "./use-roving-grid";

/**
 * Chế độ bản đồ của bảng tuần hoàn cho `sm` → dưới `xl` (điện thoại lớn
 * và tablet) — kiểm toán UX di động 2026-12-09, Major 4, theo bản duyệt
 * khung C: thay cuộn ngang 1020px bằng lưới vẽ ở kích thước tự nhiên,
 * di chuyển bằng chụm hai ngón / kéo một ngón (chuột: kéo + Ctrl-lăn),
 * chip “Nhảy tới” theo họ và minimap góc phải có khung vùng đang xem.
 * Chạm (di chuyển ≤ ngưỡng, không kéo) vẫn mở đúng hộp thoại chi tiết
 * như lưới lớn; điều hướng phím mũi tên giữ nguyên và tự kéo bản đồ
 * theo ô được focus. Toán hình học nằm ở `lib/periodic-table/map.ts`.
 */

const TAP_MAX_MOVE_PX = 8;
const TAP_MAX_MS = 600;
const CONTENT = mapContentSize();

interface Gesture {
  startView: MapTransform;
  startPos: { x: number; y: number };
  startMid: { x: number; y: number };
  startDist: number;
  startTime: number;
  moved: boolean;
  peakPointers: number;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function PeriodicMap({
  matches,
  selectedNumber,
  compareNumbers,
  onSelect,
  className = "hidden sm:block xl:hidden",
}: {
  matches: Set<number> | null;
  selectedNumber: number | null;
  compareNumbers: Set<number>;
  onSelect: (e: ChemElement) => void;
  /** Lớp hiển thị của khung ngoài — PeriodicGrid đổi khi điện thoại
   * chọn xem bản đồ (TOOL-13); mặc định giữ dải sm→xl như cũ. */
  className?: string;
}) {
  const t = useTranslations("periodicTable");
  const viewportRef = useRef<HTMLDivElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<MapSize>({ width: 0, height: 0 });
  const [view, setView] = useState<MapTransform>({ scale: 1, tx: 0, ty: 0 });
  const [smooth, setSmooth] = useState(false);
  const [activeFamily, setActiveFamily] = useState<FamilyId | null>(null);

  const sizeRef = useRef(size);
  const viewRef = useRef(view);
  const initializedRef = useRef(false);
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const gestureRef = useRef<Gesture | null>(null);
  const suppressClickUntilRef = useRef(0);
  const minimapDragRef = useRef(false);

  const applyView = useCallback((next: MapTransform, animate = false) => {
    viewRef.current = next;
    setSmooth(animate && !prefersReducedMotion());
    setView(next);
  }, []);

  /* Đo viewport; lần đo đầu tiên đặt transform vừa khít, các lần sau
     chỉ kẹp lại transform hiện tại theo khung mới. */
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      const next = { width: el.clientWidth, height: el.clientHeight };
      if (next.width <= 0 || next.height <= 0) return;
      sizeRef.current = next;
      setSize(next);
      if (!initializedRef.current) {
        initializedRef.current = true;
        applyView(initialTransform(next));
      } else {
        applyView(clampTransform(viewRef.current, next));
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [applyView]);

  /* Lăn chuột + Ctrl/Cmd (kể cả chụm trackpad) để phóng tại con trỏ —
     listener native vì React gắn wheel dạng passive, không chặn được
     zoom mặc định của trình duyệt. Lăn thường vẫn cuộn trang. */
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (ev: WheelEvent) => {
      if (!ev.ctrlKey && !ev.metaKey) return;
      ev.preventDefault();
      const viewport = sizeRef.current;
      if (viewport.width <= 0) return;
      const rect = el.getBoundingClientRect();
      const px = ev.clientX - rect.left;
      const py = ev.clientY - rect.top;
      const cur = viewRef.current;
      const scale = clampScale(
        cur.scale * Math.exp(-ev.deltaY * 0.002),
        viewport,
      );
      if (scale === cur.scale) return;
      applyView(
        clampTransform(
          {
            scale,
            tx: px - (px - cur.tx) * (scale / cur.scale),
            ty: py - (py - cur.ty) * (scale / cur.scale),
          },
          viewport,
        ),
      );
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [applyView]);

  /* Tìm kiếm/lọc còn đúng một kết quả: kéo bản đồ tới ô đó. */
  useEffect(() => {
    if (!matches || matches.size !== 1 || !initializedRef.current) return;
    const num = [...matches][0];
    const el = ELEMENT_BY_NUMBER.get(num);
    if (!el) return;
    const box = {
      minCol: el.xpos,
      maxCol: el.xpos,
      minRow: el.ypos,
      maxRow: el.ypos,
    };
    applyView(frameBox(box, sizeRef.current), true);
  }, [matches, applyView]);

  const jumpToFamily = (family: FamilyId) => {
    const box = familyBox(family);
    if (!box || sizeRef.current.width <= 0) return;
    setActiveFamily(family);
    applyView(frameBox(box, sizeRef.current), true);
  };

  /* Chọn ô qua nút bấm thật (bàn phím Enter/Space, hoặc click chuột
     không qua kéo): chặn click “dội” ngay sau một cú kéo/chụm. */
  const handleSelect = useCallback(
    (el: ChemElement) => {
      if (Date.now() < suppressClickUntilRef.current) return;
      onSelect(el);
    },
    [onSelect],
  );

  const viewportPoint = (clientX: number, clientY: number) => {
    const rect = viewportRef.current?.getBoundingClientRect();
    return {
      x: clientX - (rect?.left ?? 0),
      y: clientY - (rect?.top ?? 0),
    };
  };

  const onPointerDown = (ev: React.PointerEvent) => {
    if (ev.pointerType === "mouse" && ev.button !== 0) return;
    viewportRef.current?.setPointerCapture?.(ev.pointerId);
    pointersRef.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    setSmooth(false);
    const pts = [...pointersRef.current.values()];
    const start = pts[0];
    if (pts.length === 1) {
      gestureRef.current = {
        startView: viewRef.current,
        startPos: viewportPoint(start.x, start.y),
        startMid: viewportPoint(start.x, start.y),
        startDist: 0,
        startTime: Date.now(),
        moved: false,
        peakPointers: 1,
      };
    } else if (pts.length === 2) {
      const [a, b] = pts;
      const pa = viewportPoint(a.x, a.y);
      const pb = viewportPoint(b.x, b.y);
      gestureRef.current = {
        startView: viewRef.current,
        startPos: pa,
        startMid: { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 },
        startDist: Math.hypot(pb.x - pa.x, pb.y - pa.y),
        startTime: Date.now(),
        moved: true,
        peakPointers: 2,
      };
      suppressClickUntilRef.current = Date.now() + 400;
    }
  };

  const onPointerMove = (ev: React.PointerEvent) => {
    const gesture = gestureRef.current;
    if (!gesture || !pointersRef.current.has(ev.pointerId)) return;
    pointersRef.current.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    const viewport = sizeRef.current;
    const pts = [...pointersRef.current.values()];
    if (pts.length === 1) {
      const pos = viewportPoint(pts[0].x, pts[0].y);
      const dx = pos.x - gesture.startPos.x;
      const dy = pos.y - gesture.startPos.y;
      if (Math.hypot(dx, dy) > TAP_MAX_MOVE_PX) gesture.moved = true;
      if (gesture.moved) {
        applyView(
          clampTransform(
            {
              scale: gesture.startView.scale,
              tx: gesture.startView.tx + dx,
              ty: gesture.startView.ty + dy,
            },
            viewport,
          ),
        );
      }
    } else if (pts.length === 2) {
      const pa = viewportPoint(pts[0].x, pts[0].y);
      const pb = viewportPoint(pts[1].x, pts[1].y);
      const dist = Math.hypot(pb.x - pa.x, pb.y - pa.y);
      const mid = { x: (pa.x + pb.x) / 2, y: (pa.y + pb.y) / 2 };
      if (gesture.startDist <= 0) return;
      const scale = clampScale(
        gesture.startView.scale * (dist / gesture.startDist),
        viewport,
      );
      // Điểm nội dung dưới trung điểm hai ngón lúc bắt đầu phải ở lại
      // dưới trung điểm hiện tại — cảm giác “nắm” đúng như bản đồ.
      const cx = (gesture.startMid.x - gesture.startView.tx) / gesture.startView.scale;
      const cy = (gesture.startMid.y - gesture.startView.ty) / gesture.startView.scale;
      applyView(
        clampTransform(
          { scale, tx: mid.x - cx * scale, ty: mid.y - cy * scale },
          viewport,
        ),
      );
    }
  };

  const endPointer = (ev: React.PointerEvent) => {
    const gesture = gestureRef.current;
    const wasTracked = pointersRef.current.has(ev.pointerId);
    pointersRef.current.delete(ev.pointerId);
    if (!gesture || !wasTracked) return;
    if (gesture.peakPointers === 1 && pointersRef.current.size === 0) {
      if (gesture.moved) {
        suppressClickUntilRef.current = Date.now() + 400;
      } else if (Date.now() - gesture.startTime <= TAP_MAX_MS) {
        // Chạm thuần: capture ở viewport nuốt click của ô, nên tự dò ô
        // tại điểm chạm rồi mở đúng hộp thoại chi tiết như lưới lớn.
        const hit = document
          .elementFromPoint(ev.clientX, ev.clientY)
          ?.closest<HTMLElement>("[data-number]");
        const num = Number(hit?.dataset.number);
        const el = num ? ELEMENT_BY_NUMBER.get(num) : undefined;
        if (el) onSelect(el);
      }
      gestureRef.current = null;
    } else if (pointersRef.current.size === 1) {
      // Nhấc một ngón sau khi chụm: neo lại cử chỉ cho ngón còn lại để
      // kéo tiếp không bị nhảy, và ngón còn lại không thành “chạm”.
      const [rest] = [...pointersRef.current.values()];
      gestureRef.current = {
        startView: viewRef.current,
        startPos: viewportPoint(rest.x, rest.y),
        startMid: viewportPoint(rest.x, rest.y),
        startDist: 0,
        startTime: Date.now(),
        moved: true,
        peakPointers: 2,
      };
      suppressClickUntilRef.current = Date.now() + 400;
    } else if (pointersRef.current.size === 0) {
      gestureRef.current = null;
    }
  };

  // Một điểm dừng Tab cho cả lưới + mũi tên theo hình học (A11Y-04).
  const roving = useRovingGrid(selectedNumber);

  /* Ô được focus mà nằm ngoài vùng nhìn: kéo bản đồ theo. */
  const onFocus = (ev: React.FocusEvent) => {
    roving.onFocus(ev);
    const num = Number(
      (ev.target as HTMLElement).dataset?.number,
    );
    if (!num) return;
    const el = ELEMENT_BY_NUMBER.get(num);
    if (!el || sizeRef.current.width <= 0) return;
    const next = panToReveal(
      viewRef.current,
      sizeRef.current,
      cellRect(el.xpos, el.ypos),
    );
    if (next !== viewRef.current) applyView(next, true);
  };

  const minimapJump = (ev: React.PointerEvent) => {
    const rect = (ev.currentTarget as HTMLElement).getBoundingClientRect();
    const fx = Math.min(Math.max((ev.clientX - rect.left) / rect.width, 0), 1);
    const fy = Math.min(Math.max((ev.clientY - rect.top) / rect.height, 0), 1);
    applyView(
      centerOnPoint(
        { x: fx * CONTENT.width, y: fy * CONTENT.height },
        viewRef.current.scale,
        sizeRef.current,
      ),
    );
  };

  const ready = size.width > 0;
  const mmRect = ready ? minimapViewportRect(view, size) : null;
  const colRange = ready ? visibleColumnRange(view, size) : null;

  return (
    <div className={className}>
      {/* Chip “Nhảy tới” theo họ nguyên tố (khung C của bản duyệt) */}
      <div
        className="flex flex-wrap items-center gap-1.5 pb-2"
        role="group"
        aria-label={t("map.jumpTo")}
      >
        <span className="text-xs font-medium text-muted-foreground">
          {t("map.jumpTo")}
        </span>
        {FAMILY_IDS.map((family) => (
          <button
            key={family}
            type="button"
            aria-pressed={activeFamily === family}
            onClick={() => jumpToFamily(family)}
            className={cn(
              "inline-flex min-h-11 items-center rounded-full border border-white/15 bg-white/[0.04] px-3 text-xs font-medium text-white/85 transition-colors",
              "focus-visible:ring-2 focus-visible:ring-white/70 focus-visible:outline-none",
              activeFamily === family &&
                "border-white/60 bg-white/[0.12] text-white ring-1 ring-white/60",
            )}
          >
            {t(`map.families.${family}`)}
          </button>
        ))}
      </div>

      <div
        ref={viewportRef}
        // Không dùng vai trò "application": nó chuyển trình đọc màn hình
        // sang chế độ nuốt phím và làm hỏng điều hướng grid bên trong
        // (A11Y-04). Khung bản đồ chỉ là nhóm chứa lưới + minimap.
        role="group"
        aria-label={t("map.viewportLabel")}
        className="relative h-[430px] touch-none overflow-hidden rounded-xl border border-white/10 bg-[#0a1120]/60 select-none sm:h-[470px] lg:h-[540px]"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endPointer}
        onPointerCancel={endPointer}
      >
        <div
          ref={gridRef}
          onKeyDown={(ev) => roving.onKeyDown(ev, gridRef.current)}
          onFocus={onFocus}
          className="absolute top-0 left-0 grid gap-1"
          style={{
            width: CONTENT.width,
            gridTemplateColumns: "repeat(18, minmax(0, 1fr))",
            transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.scale})`,
            transformOrigin: "0 0",
            transition: smooth
              ? "transform 450ms cubic-bezier(0.22, 1, 0.36, 1)"
              : "none",
          }}
          role="grid"
          aria-label={t("gridLabel")}
          aria-rowcount={10}
          aria-colcount={18}
        >
          {ELEMENTS.map((e) => (
            <Tile
              key={e.number}
              element={e}
              dimmed={matches != null && !matches.has(e.number)}
              selected={selectedNumber === e.number}
              inCompare={compareNumbers.has(e.number)}
              tabIndex={e.number === roving.activeNumber ? 0 : -1}
              onSelect={handleSelect}
            />
          ))}
          <Placeholder col={3} row={6} label="57–70" name={t("categories.lanthanide")} color={CATEGORY_COLORS.lanthanide} />
          <Placeholder col={3} row={7} label="89–102" name={t("categories.actinide")} color={CATEGORY_COLORS.actinide} />
          <div style={{ gridColumn: "1 / -1", gridRow: 8 }} className="h-2.5" aria-hidden />
        </div>

        {/* Minimap: toàn bảng thu nhỏ + khung vùng đang xem; chạm/kéo
            trên minimap là nhảy tới vùng đó (khung C của bản duyệt). */}
        {ready && (
          <div className="absolute top-2 right-2 z-10 w-[136px] rounded-lg border border-white/15 bg-stage-popover/92 p-1.5 shadow-xl backdrop-blur-glass-sm">
            <div
              role="button"
              aria-label={t("map.minimapLabel")}
              className="relative cursor-pointer touch-none"
              onPointerDown={(ev) => {
                minimapDragRef.current = true;
                (ev.currentTarget as HTMLElement).setPointerCapture?.(
                  ev.pointerId,
                );
                minimapJump(ev);
              }}
              onPointerMove={(ev) => {
                if (minimapDragRef.current) minimapJump(ev);
              }}
              onPointerUp={() => {
                minimapDragRef.current = false;
              }}
              onPointerCancel={() => {
                minimapDragRef.current = false;
              }}
            >
              <div
                className="grid gap-[1px]"
                style={{
                  gridTemplateColumns: "repeat(18, minmax(0, 1fr))",
                }}
                aria-hidden
              >
                {ELEMENTS.map((e) => (
                  <span
                    key={e.number}
                    className={cn(
                      "aspect-square rounded-[1px]",
                      matches != null && !matches.has(e.number) && "opacity-45",
                    )}
                    style={{
                      background: CATEGORY_COLORS[e.category],
                      gridColumn: e.xpos,
                      gridRow: e.ypos,
                    }}
                  />
                ))}
                {/* Hàng khe giữa bảng chính và dãy f, thu nhỏ theo tỉ lệ */}
                <span
                  aria-hidden
                  className="h-px"
                  style={{ gridColumn: "1 / -1", gridRow: 8 }}
                />
              </div>
              {mmRect && (
                <span
                  aria-hidden
                  className="pointer-events-none absolute rounded-[2px] border-2 border-amber-300 bg-amber-200/10"
                  style={{
                    left: `${mmRect.leftPct}%`,
                    top: `${mmRect.topPct}%`,
                    width: `${mmRect.widthPct}%`,
                    height: `${mmRect.heightPct}%`,
                  }}
                />
              )}
            </div>
            <p className="pt-1 text-meta leading-tight text-white/70">
              {t("map.minimapLabel")}
              {colRange && (
                <>
                  {" · "}
                  {t("map.viewingGroups", {
                    from: colRange.from,
                    to: colRange.to,
                  })}
                </>
              )}
            </p>
          </div>
        )}
      </div>
      <p className="pt-2 text-xs text-muted-foreground">{t("map.hint")}</p>
    </div>
  );
}
