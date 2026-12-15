"use client";

import { useEffect, useId, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import {
  ChevronDown,
  GraduationCap,
  Moon,
  Orbit,
  Play,
  Shapes,
  Sparkles,
  Star,
  Sunrise,
} from "lucide-react";

import type { SkyReport } from "@/lib/night-sky/astro";
import { findCatalogEntry, type CatalogEntry } from "@/lib/night-sky/catalog";
import { buildTourStops, type TourStop } from "@/lib/night-sky/tour";
import { tourApproxMinutes } from "@/lib/night-sky/tour-player";
import type {
  TonightEntry,
  TonightEntryKind,
  TonightFeed,
  TonightHighlight,
} from "@/lib/night-sky/tonight";
import {
  fmtDayMonth,
  fmtEventTime,
} from "@/components/night-sky/sky-format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";

/** Khoá localStorage ghi nhớ lựa chọn xổ/thu của thẻ "Tối nay sẽ
 *  thấy" — chỉ nằm ở máy người xem. Vắng khoá (lần đầu ghé) = thu
 *  gọn, để bầu trời được rộng ngay từ đầu. */
const TONIGHT_OPEN_KEY = "night-sky-tonight-open";

/**
 * Thẻ đầu cột panel: "Tối nay sẽ thấy" — pha Trăng của đêm, khối
 * Tour tối nay và danh sách gợi ý xếp hạng (xem `tonight.ts`).
 *
 * Hai trạng thái theo giờ đang xem:
 * - Ban đêm (hoặc giờ đêm bất kỳ): dòng độ tối của đêm + khối tour +
 *   tối đa 5 gợi ý của đêm đang xét, mỗi dòng bấm được để chọn thiên
 *   thể trên khung trời như khi tìm kiếm.
 * - Ban ngày (`tonightMode`, báo cáo tính tại hoàng hôn): panel thành
 *   "trailer của đêm nay" — dòng ban ngày (giữ nguyên vị trí Linh đã
 *   duyệt 2026-12-04, thêm giờ tối hẳn), 3 điểm nhấn của đêm sắp tới,
 *   và nút xem trước tour (đi qua chính đường `onStartTour` hiện có:
 *   trang đề nghị nhảy tới hoàng hôn rồi dựng tour từ báo cáo tối).
 *
 * Mọi con số trong thẻ đều từ engine qua `tonight.ts`; panel chỉ
 * định dạng giờ/ngày theo múi giờ của nơi đang xem.
 *
 * Thẻ tự thu gọn được (yêu cầu của Linh 2026-12-08): mặc định THU —
 * chỉ hàng tiêu đề + nút tour gọn — và người xem bấm vào hàng tiêu
 * đề để xổ ra toàn bộ nội dung như cũ; lựa chọn được nhớ ở
 * localStorage (`night-sky-tonight-open`). Nút tour luôn hiện ở cả
 * hai trạng thái để bắt đầu tour không cần xổ thẻ trước.
 */
export function VisiblePanel({
  report,
  isNow,
  onStartTour,
  tonightMode,
  dayNote,
  feed,
  tz,
  viewedTime,
  onSelectEntry,
  learnPath,
  onOpenLearn,
}: {
  report: SkyReport | null;
  isNow: boolean;
  /** Mở tour dẫn — tour dựng từ báo cáo giờ đang xem (xem `tour.ts`). */
  onStartTour?: () => void;
  /** Đang xem bầu trời TỐI NAY (giờ đang xem là ban ngày, báo cáo
   *  được tính tại hoàng hôn) — tiêu đề phải nói đúng điều đó thay
   *  vì hứa "đang nhìn thấy" giữa ban ngày. */
  tonightMode?: boolean;
  /** Dòng "Ban ngày — bầu trời đêm bắt đầu lúc …" đã định dạng sẵn
   *  (trang tính từ báo cáo của giờ đang xem); null = không hiện. */
  dayNote?: string | null;
  /** Gợi ý tối nay đã xếp hạng (trang tính từ báo cáo panel); null
   *  khi engine chưa sẵn sàng. */
  feed?: TonightFeed | null;
  tz: string;
  viewedTime: Date;
  /** Bấm một dòng gợi ý = chọn thiên thể đó (đường chọn chung của
   *  trang, như ô tìm kiếm). */
  onSelectEntry?: (entry: CatalogEntry) => void;
  /** Khối lộ trình "Học chòm sao" (PR-G): tiến độ + bài gợi ý tiếp
   *  theo do trang tính (gợi ý đi qua `learn-progress.ts`, huy hiệu
   *  "đang đẹp tối nay" từ cùng phép tính khả thi của bài học).
   *  Vắng = không hiện khối (trang chưa sẵn sàng dữ liệu học). */
  learnPath?: {
    done: number;
    total: number;
    nextLessonId: string | null;
    nextLabel: string | null;
    nextGoodTonight: boolean;
  } | null;
  /** Mở chế độ học: không đối số = danh sách bài; có id = vào thẳng
   *  bài đó. */
  onOpenLearn?: (lessonId?: string) => void;
}) {
  const t = useTranslations("nightSky");
  const locale = useLocale();
  const isEnglish = locale === "en";

  /* Xổ/thu của chính thẻ này (khác nút thu CỘT panel ở trang): mặc
     định THU — chỉ còn hàng tiêu đề + nút tour gọn — để khung trời
     thoáng; lựa chọn của người xem ghi vào localStorage. `settled`
     chỉ bật sau lần đọc đầu để lần khôi phục trạng thái đã lưu không
     chạy hiệu ứng chuyển động ngay khi trang vừa tải. */
  const [tonightOpen, setTonightOpen] = useState(false);
  const [tonightSettled, setTonightSettled] = useState(false);
  const tonightBodyId = useId();
  useEffect(() => {
    try {
      if (window.localStorage.getItem(TONIGHT_OPEN_KEY) === "1") {
        setTonightOpen(true);
      }
    } catch {
      // localStorage bị chặn — giữ mặc định thu gọn trong phiên này.
    }
    const raf = requestAnimationFrame(() => setTonightSettled(true));
    return () => cancelAnimationFrame(raf);
  }, []);
  const toggleTonightOpen = () => {
    setTonightOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(TONIGHT_OPEN_KEY, next ? "1" : "0");
      } catch {
        // Không lưu được thì lựa chọn chỉ sống trong phiên — chấp nhận được.
      }
      return next;
    });
  };

  const tour = report ? buildTourStops(report) : null;
  const tourNames = (tour?.objectBodies ?? []).map((body) => {
    const entry = findCatalogEntry(body.toLowerCase());
    return entry ? (isEnglish ? entry.nameEn : entry.nameVi) : body;
  });
  /* Số phút hứa ở khối tour = tổng thời lượng máy phát sẽ chạy thật
     (tour-player.ts), không còn ước lượng "mỗi thiên thể một phút". */
  const tourMinutes = tour
    ? tourApproxMinutes(tour.stops, (stop: TourStop) => {
        if (stop.kind !== "object") return 0;
        const entry = findCatalogEntry(stop.body.toLowerCase());
        if (!entry) return 0;
        return (isEnglish ? entry.factEn : entry.factVi)?.length ?? 0;
      })
    : 0;

  const selectByCatalogId = (catalogId: string | null) => {
    if (!onSelectEntry || !catalogId) return;
    const entry = findCatalogEntry(catalogId);
    if (entry) onSelectEntry(entry);
  };

  const subLine = (() => {
    if (!feed || tonightMode) return null;
    if (feed.darkness === "moonless") {
      return feed.darkTime
        ? t("feedDarkMoonless", {
            time: fmtEventTime(tz, feed.darkTime, locale, viewedTime),
          })
        : t("feedDarkMoonlessNoTime");
    }
    if (feed.darkness === "bright") {
      return t("feedDarkBright", { pct: feed.moonIllumPct });
    }
    return t("feedDarkMixed", {
      phase: isEnglish ? feed.moonPhaseNameEn : feed.moonPhaseNameVi,
      pct: feed.moonIllumPct,
    });
  })();

  const tourButtonLabel = tonightMode
    ? tour?.enough
      ? t("feedTourPreview")
      : t("tourStart")
    : tour?.enough
      ? t("feedTourTonight")
      : t("tourStart");

  return (
    <section className="rounded-2xl border border-white/10 bg-stage-bar p-4">
      {/* Hàng tiêu đề = nút xổ/thu của thẻ: bấm vào nút chevron hoặc
          bất cứ đâu trên hàng đều đảo trạng thái (nút chặn nổi bọt để
          một cú bấm không đảo hai lần). */}
      <div
        className="flex cursor-pointer items-start justify-between gap-2.5"
        onClick={toggleTonightOpen}
      >
        <h2 className="text-panel font-semibold tracking-[0.08em] uppercase">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              toggleTonightOpen();
            }}
            aria-expanded={tonightOpen}
            aria-controls={tonightBodyId}
            aria-label={
              tonightOpen ? t("tonightCollapse") : t("tonightExpand")
            }
            className="max-lg:min-h-11 flex min-h-10 items-center gap-1.5 text-left"
          >
            <span>
              {tonightMode
                ? t("visibleTonight")
                : isNow
                  ? t("visibleNow")
                  : t("visibleAtTime")}
            </span>
            <ChevronDown
              aria-hidden
              className={cn(
                "size-4 shrink-0 text-stage-dim transition-transform duration-300",
                tonightOpen && "rotate-180",
              )}
            />
          </button>
        </h2>
        {feed && (
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.06] px-2.5 py-1 text-label font-semibold whitespace-nowrap text-stage-fg">
            <span
              aria-hidden
              className="size-[13px] rounded-full"
              style={{
                background:
                  "radial-gradient(circle at 68% 50%, #E9EEF8 0 18%, #39445E 22% 100%)",
              }}
            />
            {t("feedMoonChip", {
              phase: isEnglish ? feed.moonPhaseNameEn : feed.moonPhaseNameVi,
              pct: feed.moonIllumPct,
            })}
          </span>
        )}
      </div>

      <CollapsibleRegion
        id={tonightBodyId}
        open={tonightOpen}
        settled={tonightSettled}
      >
      {dayNote && (
        <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-100/90">
          <Sunrise className="size-3.5 shrink-0" />
          <span>
            {dayNote}
            {tonightMode && feed?.darkTime
              ? t("feedDarkSuffix", {
                  time: fmtEventTime(tz, feed.darkTime, locale, viewedTime),
                })
              : ""}
          </span>
        </p>
      )}

      {subLine && (
        <p className="mt-2 text-panel leading-relaxed text-stage-dim/90">
          {subLine}
        </p>
      )}

      {!report && (
        <p className="mt-3 animate-pulse text-sm text-muted-foreground">
          {t("panelLoading")}
        </p>
      )}

      {tonightMode && feed && (
        <ul className="mt-1">
          {feed.highlights.map((highlight) => (
            <HighlightRow
              key={highlight.id}
              highlight={highlight}
              isEnglish={isEnglish}
              onSelect={selectByCatalogId}
            />
          ))}
        </ul>
      )}
      </CollapsibleRegion>

      {/* Khối lộ trình "Học chòm sao" (PR-G): cầu nối Tonight → học.
          Bài gợi ý do trang tính từ tiến độ đã lưu; huy hiệu "đang
          đẹp tối nay" là khả thi sống của chính chòm đó, không phải
          nhãn trang trí. Nằm NGOÀI vùng xổ/thu của thẻ: lộ trình là
          lối vào thường trực như nút tour. */}
      {learnPath && onOpenLearn && (
        <div className="mt-3 rounded-[14px] border border-stage-violet/35 bg-stage-violet/7 p-[11px]">
          <div className="flex items-center gap-2 text-panel font-bold text-stage-violet-fg">
            <GraduationCap className="size-4 shrink-0" aria-hidden />
            {t("learnPathTitle")}
            <span className="ml-auto text-label font-semibold text-stage-dim">
              {t("learnProgress", {
                done: learnPath.done,
                total: learnPath.total,
              })}
            </span>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-stage-violet"
              style={{
                width: `${(learnPath.done / Math.max(1, learnPath.total)) * 100}%`,
              }}
            />
          </div>
          {learnPath.nextLessonId && learnPath.nextLabel ? (
            <button
              type="button"
              onClick={() => onOpenLearn(learnPath.nextLessonId ?? undefined)}
              className="mt-2.5 flex min-h-11 w-full items-center gap-2.5 rounded-[11px] border border-stage-violet/25 bg-[rgba(4,8,20,0.45)] px-3 text-left transition-colors hover:bg-[rgba(4,8,20,0.65)]"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-panel font-semibold text-slate-50">
                  {learnPath.nextLabel}
                </span>
                <span className="block truncate text-label text-stage-faint">
                  {learnPath.nextGoodTonight
                    ? t("learnTonightBadge")
                    : t("learnPathNext")}
                </span>
              </span>
              <span className="shrink-0 rounded-full bg-stage-violet px-3 py-1.5 text-xs font-bold text-stage-violet-ink">
                {t("learn")}
              </span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenLearn()}
              className="mt-2.5 flex min-h-11 w-full items-center justify-center gap-2 rounded-[11px] border border-stage-violet/25 bg-[rgba(4,8,20,0.45)] px-3 text-panel font-semibold text-stage-fg transition-colors hover:bg-[rgba(4,8,20,0.65)]"
            >
              {t("learnNotebook")}
            </button>
          )}
        </div>
      )}

      {onStartTour &&
        (tour?.enough ? (
          <div className="mt-3 rounded-[14px] border border-stage-accent/28 bg-stage-accent/6 p-[11px]">
            <Button
              type="button"
              variant="stage"
              onClick={onStartTour}
              disabled={!report}
              className="h-auto w-full gap-2 rounded-[11px] bg-gradient-to-b from-stage-accent to-stage-accent-deep px-4 py-[11px] text-sm font-semibold whitespace-normal shadow-[0_10px_28px_rgba(255,216,77,0.28)] transition hover:brightness-105 disabled:opacity-50"
            >
              <Play className="size-4 fill-current" />
              {tourButtonLabel}
            </Button>
            {/* Dòng phụ của nút tour chỉ hiện khi thẻ đang xổ — thu
                gọn thì chỉ còn nút bấm. */}
            <CollapsibleRegion open={tonightOpen} settled={tonightSettled}>
              <p className="mt-2 text-center text-label leading-relaxed text-[#D8C98F]">
                {tonightMode
                  ? t("feedTourPreviewMeta", {
                      count: tour.objectBodies.length,
                    })
                  : t("feedTourMeta", {
                      count: tour.objectBodies.length,
                      minutes: tourMinutes,
                    })}
                {!tonightMode && tourNames.length > 0 && (
                  <>
                    <br />
                    {tourNames.join(" → ")}
                  </>
                )}
              </p>
            </CollapsibleRegion>
          </div>
        ) : (
          <Button
            type="button"
            variant="stage"
            onClick={onStartTour}
            disabled={!report}
            className="mt-3 h-auto w-full gap-2 rounded-xl bg-gradient-to-b from-stage-accent to-stage-accent-deep px-4 py-3 text-sm font-semibold whitespace-normal shadow-[0_10px_28px_rgba(255,216,77,0.28)] transition hover:brightness-105 disabled:opacity-50"
          >
            <Play className="size-4 fill-current" />
            {tourButtonLabel}
          </Button>
        ))}

      {!tonightMode && feed && feed.entries.length > 0 && (
        <CollapsibleRegion open={tonightOpen} settled={tonightSettled}>
          <ul className="mt-[13px]">
            {feed.entries.map((entry) => (
              <FeedRow
                key={entry.id}
                entry={entry}
                isEnglish={isEnglish}
                tz={tz}
                locale={locale}
                viewedTime={viewedTime}
                onSelect={selectByCatalogId}
              />
            ))}
          </ul>
        </CollapsibleRegion>
      )}
    </section>
  );
}

/**
 * Vùng nội dung xổ/thu của thẻ "Tối nay sẽ thấy": kỹ thuật lưới
 * 0fr → 1fr cho chuyển động chiều cao mượt mà không cần đo pixel.
 * Khi thu, vùng mang `inert` để nội dung ẩn không còn bấm hay tab
 * tới được. `settled` tắt hiệu ứng ở lần khôi phục trạng thái từ
 * localStorage lúc tải trang (không chạy animation thừa).
 */
function CollapsibleRegion({
  id,
  open,
  settled,
  children,
}: {
  id?: string;
  open: boolean;
  settled: boolean;
  children: ReactNode;
}) {
  return (
    <div
      id={id}
      inert={!open}
      className={cn(
        "grid",
        settled && "transition-[grid-template-rows] duration-300 ease-in-out",
        open ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
      )}
    >
      <div className="min-h-0 overflow-hidden">{children}</div>
    </div>
  );
}

function KindIcon({ kind }: { kind: TonightEntryKind | "darkness" }) {
  const className = "size-3.5 text-stage-soft";
  switch (kind) {
    case "moon":
    case "darkness":
      return <Moon className={className} />;
    case "planet":
      return <Orbit className={className} />;
    case "star":
      return <Star className={className} />;
    case "constellation":
      return <Shapes className={className} />;
    case "shower":
      return <Sparkles className={className} />;
  }
}

function IconDot({ kind }: { kind: TonightEntryKind | "darkness" }) {
  return (
    <span className="grid size-[30px] shrink-0 place-items-center rounded-full border border-white/10 bg-white/5">
      <KindIcon kind={kind} />
    </span>
  );
}

const VISIBILITY_CLASSES: Record<TonightEntry["visibility"], string> = {
  "very-easy":
    "border-[rgba(74,222,128,0.3)] bg-[rgba(74,222,128,0.14)] text-stage-success-soft",
  easy: "border-[rgba(74,222,128,0.3)] bg-[rgba(74,222,128,0.14)] text-stage-success-soft",
  patience:
    "border-stage-accent/30 bg-stage-accent/12 text-stage-accent-soft",
  challenging:
    "border-stage-violet/35 bg-stage-violet/13 text-stage-violet-fg",
};

function FeedRow({
  entry,
  isEnglish,
  tz,
  locale,
  viewedTime,
  onSelect,
}: {
  entry: TonightEntry;
  isEnglish: boolean;
  tz: string;
  locale: string;
  viewedTime: Date;
  onSelect: (catalogId: string | null) => void;
}) {
  const t = useTranslations("nightSky");
  const name = isEnglish ? entry.nameEn : entry.nameVi;
  const reason = isEnglish ? entry.reasonEn : entry.reasonVi;
  const compass = isEnglish ? entry.compassEn : entry.compassVi;

  const visibilityLabel =
    entry.visibility === "very-easy"
      ? t("feedVisVeryEasy")
      : entry.visibility === "easy"
        ? t("feedVisEasy")
        : entry.visibility === "patience"
          ? t("feedVisPatience")
          : t("feedVisChallenging");
  const equipmentLabel =
    entry.equipment === "naked-eye"
      ? t("feedEquipNakedEye")
      : entry.equipment === "binoculars"
        ? t("feedEquipBinoculars")
        : t("feedEquipTelescope");

  const meta = (() => {
    if (entry.kind === "shower") {
      if (!entry.peakDate) return "";
      const date = fmtDayMonth(tz, entry.peakDate, locale);
      if (entry.peakTonight) return t("feedMetaShowerPeak", { date });
      return entry.bestTime
        ? t("feedMetaShower", {
            time: fmtEventTime(tz, entry.bestTime, locale, viewedTime),
            date,
          })
        : t("feedMetaShowerNoRise", { date });
    }
    if (entry.bestKind === "rise" && entry.bestTime) {
      return t("feedMetaRise", {
        time: fmtEventTime(tz, entry.bestTime, locale, viewedTime),
        culmTime: entry.culminationTime
          ? fmtEventTime(tz, entry.culminationTime, locale, viewedTime)
          : "",
      });
    }
    if (entry.bestTime && entry.culminationAltDeg !== null && compass) {
      return t("feedMetaCulmination", {
        time: fmtEventTime(tz, entry.bestTime, locale, viewedTime),
        alt: Math.round(entry.culminationAltDeg),
        compass,
      });
    }
    return "";
  })();

  const content = (
    <>
      <IconDot kind={entry.kind} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-sm font-semibold">
          {name}
          <span
            className={`rounded-full border px-2 py-0.5 text-meta font-bold tracking-[0.02em] ${VISIBILITY_CLASSES[entry.visibility]}`}
          >
            {visibilityLabel}
          </span>
        </div>
        <div className="mt-[3px] flex flex-wrap items-center gap-1.5 text-label text-stage-faint">
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2 py-px text-meta font-semibold text-stage-soft">
            {equipmentLabel}
          </span>
          {meta && <span>{meta}</span>}
        </div>
        <p className="mt-[3px] text-xs leading-relaxed text-stage-steel">
          {reason}
        </p>
      </div>
    </>
  );

  const rowClasses = "flex gap-3 px-0.5 py-2.5";
  const itemClasses = "border-t border-white/[0.06] first:border-t-0";
  if (!entry.catalogId) {
    return (
      <li className={itemClasses}>
        <div className={rowClasses}>{content}</div>
      </li>
    );
  }
  return (
    <li className={itemClasses}>
      <button
        type="button"
        onClick={() => onSelect(entry.catalogId)}
        className={`${rowClasses} w-full text-left transition-colors hover:bg-white/[0.03]`}
      >
        {content}
      </button>
    </li>
  );
}

function HighlightRow({
  highlight,
  isEnglish,
  onSelect,
}: {
  highlight: TonightHighlight;
  isEnglish: boolean;
  onSelect: (catalogId: string | null) => void;
}) {
  const headline = isEnglish ? highlight.headlineEn : highlight.headlineVi;
  const reason = isEnglish ? highlight.reasonEn : highlight.reasonVi;
  const content = (
    <>
      <IconDot kind={highlight.iconKind} />
      <div className="min-w-0 flex-1">
        <div className="text-sm font-semibold">{headline}</div>
        <p className="mt-[3px] text-xs leading-relaxed text-stage-steel">
          {reason}
        </p>
      </div>
    </>
  );
  const rowClasses = "flex gap-3 px-0.5 py-2.5";
  const itemClasses = "border-t border-white/[0.06] first:border-t-0";
  if (!highlight.catalogId) {
    return (
      <li className={itemClasses}>
        <div className={rowClasses}>{content}</div>
      </li>
    );
  }
  return (
    <li className={itemClasses}>
      <button
        type="button"
        onClick={() => onSelect(highlight.catalogId)}
        className={`${rowClasses} w-full text-left transition-colors hover:bg-white/[0.03]`}
      >
        {content}
      </button>
    </li>
  );
}
