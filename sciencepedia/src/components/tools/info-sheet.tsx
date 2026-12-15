"use client";

import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
} from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

import { cn } from "@/lib/utils";
import { usePrefersReducedMotion } from "@/lib/hooks/use-prefers-reduced-motion";

/**
 * InfoSheet — bottom sheet DÙNG CHUNG cho thẻ vật thể đã chọn trên các
 * sân khấu 3D (kiểm toán UX di động 2026-12-09, §4/§5/§13.5, H-3).
 *
 * Trước component này, mỗi trang một kiểu thẻ nổi: Dải Ngân Hà nổi trên
 * đầu sân khấu, Bản đồ vũ trụ nổi ở đáy với nút đóng ~24px, Hệ Mặt Trời
 * nổi lưng chừng — người dùng phải học lại vị trí thông tin và cách đóng
 * ở từng công cụ. Sheet này chốt MỘT khuôn:
 *
 * - Đúng HAI nấc người dùng chuyển được: `peek` 72px (4.5rem — tên vật
 *   thể + một dòng dữ kiện chính + affordance mở) và `expanded` 55dvh
 *   (toàn bộ nội dung chi tiết truyền qua `children`, cuộn độc lập).
 *   Không có nấc thứ ba do người dùng luân phiên. Panel bầu trời đêm
 *   giữ sheet riêng theo quyết định chính thức (P2-3, ADR
 *   docs/decisions/2026-12-14-p2-3-p2-7-stage-infra.md): nó là panel
 *   điều khiển chính chứa sàn thời gian + trạng thái nội dung `full`,
 *   không phải thẻ vật thể đã chọn như khuôn này.
 * - Chuyển nấc bằng KÉO tay cầm hoặc CHẠM vào tay cầm/tiêu đề. Kéo xuống
 *   quá peek = đóng (gọi `onClose`); chọn rỗng ở trang cha cũng đóng vì
 *   sheet chỉ hiện khi `open`.
 * - Vùng kéo là toàn bộ khối đầu sheet (tay cầm + tiêu đề + dòng peek),
 *   cao 72px ở peek — thừa sàn chạm 44px. Nội dung expanded nằm NGOÀI
 *   vùng kéo nên cuộn bình thường; sân khấu phía sau vẫn tương tác được
 *   khi ở peek vì sheet chỉ chiếm dải đáy của chính nó, không phủ
 *   inset-0 bắt sự kiện.
 * - Chỉ dưới `lg`: từ `lg` trang cha giữ panel/thẻ desktop hiện tại của
 *   nó (sheet render `lg:hidden`). Tôn trọng `prefers-reduced-motion`
 *   qua hook dùng chung: tắt transition chiều cao.
 *
 * Đặt sheet INSIDE phần tử sân khấu `relative` của trang cha — nó neo
 * `absolute` vào đáy sân khấu đó, không phải đáy màn hình.
 */
export type InfoSheetSnap = "peek" | "expanded";

export interface InfoSheetProps {
  /** Có vật thể đang chọn hay không — false thì sheet biến mất hẳn. */
  open: boolean;
  /** Đóng sheet (kéo xuống quá peek). Trang cha thường set selection = null. */
  onClose: () => void;
  /** Tên vật thể — hiện ở cả hai nấc. */
  title: ReactNode;
  /** Style tuỳ chọn cho tiêu đề (vd màu riêng của vật thể). */
  titleStyle?: CSSProperties;
  /** Một dòng dữ kiện chính ở nấc peek (bị cắt một dòng nếu dài). */
  peekFact?: ReactNode;
  /** Nhãn a11y cho hành động mở rộng (nút đầu sheet ở nấc peek). */
  expandLabel: string;
  /** Nhãn a11y cho hành động thu gọn (nút đầu sheet ở nấc expanded). */
  collapseLabel: string;
  /**
   * Đổi key này (vd id vật thể mới chọn) thì sheet tự về nấc peek —
   * chọn vật thể khác không được thừa hưởng nấc expanded của vật thể cũ.
   */
  resetKey?: string | number | null;
  /** Nội dung chi tiết đầy đủ, hiện (cuộn được) ở nấc expanded. */
  children: ReactNode;
  className?: string;
  /**
   * Đánh dấu sheet là chrome của mẫu "ẩn giao diện" (trang nhập vai,
   * xem `components/immersive/immersive-chrome.tsx`): khi trang đặt
   * `data-chrome-hidden="true"` lên tổ tiên, sheet mờ đi cùng mọi
   * chrome khác. Mặc định tắt — trang không dùng mẫu thì không đổi.
   */
  dataChrome?: boolean;
}

/** Ngưỡng kéo (px) để chuyển nấc — cùng cỡ 48px của sheet night-sky. */
const DRAG_THRESHOLD = 48;

export function InfoSheet({
  open,
  onClose,
  title,
  titleStyle,
  peekFact,
  expandLabel,
  collapseLabel,
  resetKey,
  children,
  className,
  dataChrome,
}: InfoSheetProps) {
  const reducedMotion = usePrefersReducedMotion();
  const [snap, setSnap] = useState<InfoSheetSnap>("peek");
  const dragRef = useRef<{ startY: number; dragged: boolean; keepClick: boolean } | null>(
    null,
  );

  // Mở sheet (hoặc đổi vật thể) luôn bắt đầu từ peek: người dùng thấy
  // tên + dữ kiện chính trước, chi tiết là lựa chọn chủ động mở lên.
  useEffect(() => {
    if (open) setSnap("peek");
  }, [open, resetKey]);

  if (!open) return null;

  const expanded = snap === "expanded";

  return (
    <section
      data-info-sheet
      data-chrome={dataChrome || undefined}
      data-snap={snap}
      className={cn(
        "absolute inset-x-0 bottom-0 z-stage-sheet flex flex-col overflow-hidden rounded-t-3xl border-t border-white/10 bg-black/70 text-white shadow-[0_-12px_40px_rgba(0,0,0,0.45)] backdrop-blur-glass-xl lg:hidden",
        expanded
          ? "h-[min(55dvh,20rem)] max-h-[calc(100%-1rem)]"
          : "h-[4.5rem]",
        !reducedMotion && "transition-[height] duration-300 ease-out",
        className,
      )}
    >
      {/* Đầu sheet = vùng kéo + nút chuyển nấc. `touch-none` để cử chỉ
          kéo dọc không bị trình duyệt giành làm cuộn trang; nội dung
          chi tiết ở dưới nằm ngoài nút này nên vẫn cuộn bình thường. */}
      <button
        type="button"
        aria-expanded={expanded}
        aria-label={expanded ? collapseLabel : expandLabel}
        className="w-full shrink-0 cursor-grab touch-none text-left select-none active:cursor-grabbing"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId);
          dragRef.current = { startY: event.clientY, dragged: false, keepClick: false };
        }}
        onPointerMove={(event) => {
          const drag = dragRef.current;
          if (!drag) return;
          const dy = event.clientY - drag.startY;
          if (dy < -DRAG_THRESHOLD) {
            drag.startY = event.clientY;
            drag.dragged = true;
            setSnap("expanded");
          } else if (dy > DRAG_THRESHOLD) {
            drag.startY = event.clientY;
            drag.dragged = true;
            if (expanded) {
              setSnap("peek");
            } else {
              // Kéo xuống quá peek = đóng (§13.5: dismiss = drag down).
              drag.keepClick = true;
              onClose();
            }
          }
        }}
        onPointerUp={() => {
          if (dragRef.current) {
            dragRef.current.keepClick = dragRef.current.dragged;
          }
        }}
        onClick={() => {
          // Nhả tay sau một cú kéo thật: cú click đi kèm không được
          // chuyển nấc thêm lần nữa (cùng bài học với sheet night-sky).
          if (dragRef.current?.keepClick) {
            dragRef.current = null;
            return;
          }
          dragRef.current = null;
          setSnap(expanded ? "peek" : "expanded");
        }}
      >
        <span className="mx-auto mt-2 block h-1.5 w-10 rounded-full bg-white/35" />
        <span className="flex items-center justify-between gap-3 px-4 pt-1.5">
          <span
            className="truncate font-display text-base font-bold"
            style={titleStyle}
          >
            {title}
          </span>
          {expanded ? (
            <ChevronDown className="size-5 shrink-0 text-white/70" aria-hidden />
          ) : (
            <ChevronUp className="size-5 shrink-0 text-white/70" aria-hidden />
          )}
        </span>
        {peekFact != null && (
          <span className="block truncate px-4 pt-0.5 pb-3 text-xs text-white/70">
            {peekFact}
          </span>
        )}
      </button>

      {/* Nội dung chi tiết: chỉ cuộn/tương tác ở nấc expanded; ở peek nó
          bị chiều cao 72px của sheet cắt hẳn khỏi tầm nhìn. */}
      <div
        className={cn(
          "min-h-0 flex-1 overflow-y-auto px-4 pt-1 pb-5",
          !expanded && "pointer-events-none",
        )}
        aria-hidden={!expanded}
      >
        {children}
      </div>
    </section>
  );
}
