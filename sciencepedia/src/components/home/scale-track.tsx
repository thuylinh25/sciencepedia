"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ChevronRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { SCALE_CHAIN } from "@/lib/scale-chain";
import { activeScaleStationIndex } from "@/lib/scale-track-scroll";
import { cn } from "@/lib/utils";

/**
 * Rãnh vuốt ngang của thẻ Hành trình kích thước — CHỈ dưới `sm`
 * (ScaleRail v2, kiểm toán UX di động 2026-12-10, mục 4/7 của tài liệu
 * redesign). Từ `sm` trở lên ScaleRail giữ hàng tĩnh cũ và island này
 * không render gì cả.
 *
 * Vì sao tồn tại: bản mobile cũ là lưới tĩnh 4×2 — chấm trạm nhìn thấy
 * chỉ 19px, phản hồi duy nhất là hover (không có trên cảm ứng), không
 * trạng thái active, nên thẻ đọc như infographic trang trí dù vùng bấm
 * thật rộng ~74×97px. Rãnh này biến nó thành một điều khiển: cuộn
 * ngang có snap vào tâm, trạm gần tâm nhất phình to thành "trạm active",
 * và một dòng tiến độ vị trí cho biết đang ở đâu trong chuỗi.
 *
 * Các quyết định đã chốt trong tài liệu thiết kế, đừng lật lại:
 *
 * - **Chạm = đi ngay.** Active chỉ là thông tin định hướng khi vuốt,
 *   không phải "chọn trước rồi bấm đi" — một chạm vào thẳng trải
 *   nghiệm như lời hứa của thẻ từ bản đầu.
 * - **Tiến độ = vị trí, không phải điểm số.** "Trạm n/8" + thanh vị trí
 *   cuộn; không điểm, không huy hiệu, không "đã hoàn thành".
 * - **Ô trạm 84px, vùng bấm là cả ô** (≥48px mọi chiều, vượt sàn chạm
 *   44px của site — sàn 48px áp cục bộ cho component này theo brief).
 * - **Nudge một lần:** lần đầu thẻ vào khung nhìn trong một phiên,
 *   rãnh tự trượt −12px rồi về để gợi "thứ này trượt được". Cờ
 *   `sessionStorage` chặn lặp trong phiên; ai đã chạm/vuốt rãnh thì
 *   cờ `localStorage` tắt nudge ở mọi phiên sau. `prefers-reduced-
 *   motion` thì không nudge (khối reduced-motion toàn cục trong
 *   globals.css cũng tự vô hiệu animation).
 * - **Không chặn gesto dọc:** rãnh là cuộn CSS thuần, trình duyệt tự
 *   phân xử hướng vuốt; không JS nào bắt gesture.
 *
 * - **Không đệm hai đầu rãnh** (sửa 2026-12-12 theo ảnh chụp điện
 *   thoại thật): bản đầu đệm nửa khung mỗi đầu để trạm đầu/cuối snap
 *   vào giữa, khiến trạm Nguyên tử nằm giữa thẻ với nửa trái trống
 *   chết. Nay trạm đầu sát mép trái, trạm cuối sát mép phải; các điểm
 *   snap chia đều quãng cuộn thật bằng `scroll-margin-left` theo đơn
 *   vị container (`cqw`) — toán ở `lib/scale-track-scroll.ts` — nên
 *   cả 8 trạm vẫn lần lượt thành trạm active mà không cần khoảng
 *   trống chết ở hai đầu.
 *
 * Markup được server-render sẵn (client component vẫn SSR ở lần tải
 * đầu) nên không có layout shift khi hydrate; island chỉ lo scroll
 * state, không kéo thư viện chuyển động nào.
 */

const NUDGE_SEEN_KEY = "scale-track-nudge-seen";
const TRACK_USED_KEY = "scale-track-used";

export function ScaleTrack() {
  const t = useTranslations("journey");
  const trackRef = useRef<HTMLOListElement>(null);
  const rafRef = useRef(0);
  const [active, setActive] = useState(0);
  const [atEnd, setAtEnd] = useState(false);

  const markUsed = useCallback(() => {
    try {
      localStorage.setItem(TRACK_USED_KEY, "1");
    } catch {
      /* storage không dùng được (private mode…) — bỏ qua, nudge chỉ
         lặp lại ở phiên sau chứ không lỗi. */
    }
  }, []);

  /** Trạm active = trạm có điểm snap gần vị trí cuộn nhất (điểm snap
      chia đều quãng cuộn thật — xem lib/scale-track-scroll.ts). Hai
      đầu quãng cuộn đáp án luôn là trạm đầu/cuối, khớp với việc chúng
      sát mép trái/phải của rãnh. */
  const updateActive = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    setActive(
      activeScaleStationIndex(
        el.scrollLeft,
        el.clientWidth,
        el.scrollWidth,
        SCALE_CHAIN.length,
      ),
    );
    setAtEnd(el.scrollLeft + el.clientWidth >= el.scrollWidth - 4);
  }, []);

  const handleScroll = useCallback(() => {
    cancelAnimationFrame(rafRef.current);
    rafRef.current = requestAnimationFrame(updateActive);
  }, [updateActive]);

  useEffect(() => {
    updateActive();
    window.addEventListener("resize", updateActive);
    return () => window.removeEventListener("resize", updateActive);
  }, [updateActive]);

  /* Nudge một lần khi thẻ đầu tiên vào khung nhìn (xem ghi chú đầu
     tệp). Animation chạy bằng Web Animations trên chính hộp rãnh —
     thuần thị giác, không đụng vào scrollLeft nên scroll-snap không
     bị giành. */
  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;
    let seen = false;
    let used = false;
    try {
      seen = sessionStorage.getItem(NUDGE_SEEN_KEY) === "1";
      used = localStorage.getItem(TRACK_USED_KEY) === "1";
    } catch {
      return;
    }
    if (seen || used) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        io.disconnect();
        try {
          sessionStorage.setItem(NUDGE_SEEN_KEY, "1");
        } catch {
          /* bỏ qua */
        }
        el.animate(
          [
            { transform: "translateX(0px)" },
            { transform: "translateX(-12px)", offset: 0.35 },
            { transform: "translateX(0px)" },
          ],
          { duration: 900, easing: "ease-in-out" },
        );
      },
      { threshold: 0.4 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const activeNode = SCALE_CHAIN[active];

  return (
    <div className="mt-3 sm:hidden">
      <div className="relative">
        <ol
          ref={trackRef}
          onScroll={handleScroll}
          onPointerDown={markUsed}
          // Không đệm hai đầu (xem ghi chú đầu tệp): trạm đầu sát mép
          // trái ngay khi tải. `containerType` để các ô trạm tính
          // scroll-margin theo bề ngang thật của rãnh (đơn vị cqw).
          style={{ containerType: "inline-size" }}
          className="relative flex snap-x snap-proximity overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {SCALE_CHAIN.map((node, i) => {
            const isActive = i === active;
            const prev = SCALE_CHAIN[i - 1];
            const next = SCALE_CHAIN[i + 1];
            return (
              <li
                key={node.id}
                className="relative w-[84px] shrink-0 snap-start"
                // Điểm snap của trạm i = i/7 quãng cuộn thật: snap-start
                // neo mép trái ô, scroll-margin kéo điểm neo về đúng
                // phép chia đều đó (100cqw = bề ngang rãnh). Trạm đầu
                // margin 0 (sát mép trái), trạm cuối snap ở quãng cuộn
                // tối đa (sát mép phải) — không khoảng trống chết.
                style={{
                  scrollMarginLeft: `calc((100cqw - 84px) / ${SCALE_CHAIN.length - 1} * ${i})`,
                }}
              >
                {/* Đường nối: mỗi trạm tự vẽ hai nửa đoạn của mình
                    (trạm trước → mình, mình → trạm sau) sau lưng chấm.
                    Tâm chấm ở 8px (đệm trên của link) + 28px (nửa vùng
                    chấm 56px) = 36px từ đỉnh ô. */}
                {prev && (
                  <span
                    aria-hidden
                    className="absolute top-9 left-0 h-[3px] w-1/2 -translate-y-1/2 opacity-55"
                    style={{
                      backgroundImage: `linear-gradient(to right, ${prev.accent}, ${node.accent})`,
                    }}
                  />
                )}
                {next && (
                  <span
                    aria-hidden
                    className="absolute top-9 right-0 h-[3px] w-1/2 -translate-y-1/2 opacity-55"
                    style={{
                      backgroundImage: `linear-gradient(to right, ${node.accent}, ${next.accent})`,
                    }}
                  />
                )}
                <Link
                  href={node.href}
                  // DELTA-C12: không aria-current ở đây — "active" chỉ là
                  // trạm gần tâm rãnh cuộn, không phải trang hiện tại;
                  // aria-current="true" nói sai với trình đọc màn hình.
                  // Vị trí đã có dòng "Trạm n/8" ngay dưới rãnh.
                  onClick={markUsed}
                  className="group relative flex min-h-[120px] flex-col items-center rounded-xl px-1 pt-2 pb-2 text-center outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 active:bg-white/[0.06]"
                >
                  {/* Vùng chấm 56px: chiều cao cố định để icon/tên/thang
                      không nhảy khi chấm active phình từ 15 lên 26px. */}
                  <span
                    aria-hidden
                    className="flex h-14 w-full items-center justify-center"
                  >
                    <span
                      className="rounded-full border-[3px] border-[#0b101f] transition-all duration-300 ease-out"
                      style={{
                        width: isActive ? 26 : 15,
                        height: isActive ? 26 : 15,
                        background: node.accent,
                        boxShadow: isActive
                          ? `0 0 0 5px ${node.accent}4d, 0 0 22px ${node.accent}`
                          : undefined,
                      }}
                    />
                  </span>
                  <span
                    aria-hidden
                    className="mt-1 text-chrome-icon leading-none"
                  >
                    {node.icon}
                  </span>
                  <span
                    className={cn(
                      // Nhãn mobile nhỏ + giữ sẵn hai dòng: tên dài
                      // ("Hệ Mặt Trời", "Cơ thể người") xuống dòng có
                      // kiểm soát, thang đo mọi trạm thẳng hàng, không
                      // chen nhau ở 320–430px (Linh 2026-12-15).
                      // DELTA-C12: một cỡ chữ duy nhất (text-label) cho
                      // cả active lẫn không — trước đây nhãn nhảy
                      // 11px → 12px khi trạm thành active, chữ giật
                      // mỗi lần vuốt. Phân biệt bằng đậm/màu thôi.
                      // Cỡ px cố định thay token rem: phóng chữ hệ
                      // thống lớn làm nhãn phình tràn ô 84px, cắt
                      // mép thẻ (Linh chụp máy thật 2026-12-21).
                      "mt-1.5 flex min-h-[28px] items-start justify-center text-chrome-label leading-[1.15] transition-colors duration-300",
                      isActive
                        ? "font-extrabold text-white"
                        : "font-semibold text-white/80",
                    )}
                  >
                    {t(`nodes.${node.id}.name`)}
                  </span>
                  <span
                    className={cn(
                      "mt-0.5 text-chrome whitespace-nowrap transition-colors duration-300",
                      isActive
                        ? "font-semibold text-white"
                        : "text-white/70",
                    )}
                  >
                    {t(`nodes.${node.id}.scale`)}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>

        {/* Mép phải mờ + dấu ›: tín hiệu "còn nữa, vuốt tiếp". Tắt khi
            đã cuộn tới cuối rãnh. Màu đích của gradient là tông giữa
            của nền thẻ để vệt mờ hoà vào thẻ. */}
        <div
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-y-0 right-0 w-11 bg-gradient-to-r from-transparent to-[#0d1424] transition-opacity duration-300",
            atEnd && "opacity-0",
          )}
        />
        <ChevronRight
          aria-hidden
          className={cn(
            "pointer-events-none absolute top-9 right-1 size-[18px] -translate-y-1/2 text-white/70 transition-opacity duration-300",
            atEnd && "opacity-0",
          )}
        />
      </div>

      {/* Tiến độ VỊ TRÍ: đang ở trạm nào trong chuỗi + thanh vị trí
          cuộn. Không điểm số, không trạng thái hoàn thành. Chữ thường
          trong DOM, không aria-live — tránh trình đọc màn hình đọc
          liên tục khi vuốt. */}
      <div className="mt-3">
        <div className="flex items-baseline justify-between gap-3 text-chrome-panel">
          <p className="text-muted-foreground">
            <span className="font-bold text-white">
              {t("card.position", {
                current: active + 1,
                total: SCALE_CHAIN.length,
              })}
            </span>
            {" · "}
            {t(`nodes.${activeNode.id}.name`)}
          </p>
          <p className="shrink-0 text-muted-foreground">
            {t(`nodes.${SCALE_CHAIN[0].id}.scale`)}
            {" → "}
            {t(`nodes.${SCALE_CHAIN[SCALE_CHAIN.length - 1].id}.scale`)}
          </p>
        </div>
        <div
          aria-hidden
          className="mt-2 h-[5px] overflow-hidden rounded-full bg-white/10"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-stage-violet via-[#38bdf8] to-[#f472b6] transition-[width] duration-300"
            style={{
              width: `${((active + 1) / SCALE_CHAIN.length) * 100}%`,
            }}
          />
        </div>
      </div>
    </div>
  );
}
