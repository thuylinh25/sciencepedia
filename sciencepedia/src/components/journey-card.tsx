import { getTranslations } from "next-intl/server";
import {
  ArrowLeft,
  ArrowRight,
  Atom,
  Dna,
  Earth,
  Microscope,
  Orbit,
  PersonStanding,
  Sparkles,
  Telescope,
  type LucideIcon,
} from "lucide-react";

import { Link } from "@/i18n/navigation";
import {
  SCALE_CHAIN,
  scaleNeighbors,
  type ScaleStation,
} from "@/lib/scale-chain";
import { cn } from "@/lib/utils";

/**
 * Thẻ hành trình ở CUỐI mọi trang thuộc chuỗi thang bậc (kiểm toán UX
 * di động 2026-12-09, §3 khuyến nghị 3 + §6.5 + §13.6 — Medium #6,
 * phần cuối).
 *
 * ## Vì sao khối này tồn tại
 *
 * Thanh hành trình (ScaleRail) trước đây chỉ sống ở trang chủ: người
 * học tới thẳng một trang chuỗi từ tìm kiếm/chia sẻ là rơi vào ngõ cụt
 * — trang không hề nói mình đang ở tầng nào của câu chuyện "từ vi mô
 * đến vĩ mô", cũng không chỉ đường sang tầng kề bên. Thẻ này trả lời
 * cả hai ngay tại cuối trang: "Trạm 3/8 · Tế bào" và hai thẻ bấm sang
 * trạm TRƯỚC (nhỏ hơn) / trạm SAU (lớn hơn). Trạm đầu chuỗi chỉ có thẻ
 * "sau", trạm cuối chỉ có thẻ "trước" — một phía trống trung thực còn
 * hơn một thẻ ma.
 *
 * Dữ liệu chuỗi lấy từ `lib/scale-chain.ts` — cùng nguồn với
 * ScaleRail, không bản sao. Tên + thang đo trạm đọc từ namespace i18n
 * `journey.nodes.<id>` mà ScaleRail vẫn dùng.
 *
 * ## Vì sao là Server Component thuần
 *
 * Tám trạm là dữ liệu tĩnh, hai liên kết là HTML thường — không state,
 * không JS phía client. Dấu "đã ghé" là dữ liệu localStorage chỉ có
 * sau mount; gắn nó vào đây sẽ ép cả thẻ thành client component. Đánh
 * đổi có chủ ý: thẻ giữ thuần server, dấu đã-ghé sống ở các bề mặt
 * vốn đã là client (hub vi mô, học chòm sao).
 */

/**
 * DELTA-C13: icon trạm bằng Lucide thay emoji của `SCALE_CHAIN` —
 * emoji vẽ mỗi hệ điều hành một kiểu và đứng ngoài hệ icon của site.
 * `station.icon` vẫn là glyph của ScaleRail/rãnh vuốt trang chủ;
 * thẻ này chỉ tra icon theo id, id lạ rơi về Sparkles.
 */
const STATION_ICONS: Record<string, LucideIcon> = {
  atom: Atom,
  dna: Dna,
  cell: Microscope,
  human: PersonStanding,
  earth: Earth,
  solar: Orbit,
  milkyway: Telescope,
  universe: Sparkles,
};

function StationLink({
  station,
  direction,
  label,
  name,
  scale,
}: {
  station: ScaleStation;
  direction: "previous" | "next";
  label: string;
  name: string;
  scale: string;
}) {
  const isNext = direction === "next";
  const Arrow = isNext ? ArrowRight : ArrowLeft;
  const StationIcon = STATION_ICONS[station.id] ?? Sparkles;
  return (
    <Link
      href={station.href}
      className={cn(
        // min-h-11: sàn chạm 44px cho điều hướng chính (audit H-1) —
        // thẻ thực tế cao hơn nhiều, sàn này chỉ là lưới an toàn.
        "group flex min-h-11 w-full items-center gap-3 rounded-2xl border bg-card/40 px-4 py-3 transition-colors outline-none hover:bg-card focus-visible:ring-[3px] focus-visible:ring-ring/40",
        isNext && "flex-row-reverse text-right",
      )}
    >
      <span
        aria-hidden
        className="grid size-10 shrink-0 place-items-center rounded-full"
        style={{ background: `${station.accent}26`, color: station.accent }}
      >
        <StationIcon className="size-5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-xs font-medium tracking-wide text-muted-foreground uppercase">
          {label}
        </span>
        {/* DELTA-C13: không truncate lặng ở 320px — tên trạm dài
            xuống dòng thay vì bị cắt mất chữ. */}
        <span className="block font-display text-base font-semibold leading-snug break-words">
          {name}
        </span>
        <span className="block text-xs text-muted-foreground">{scale}</span>
      </span>
      <Arrow
        aria-hidden
        className={cn(
          "size-5 shrink-0 text-muted-foreground transition-transform",
          isNext
            ? "group-hover:translate-x-0.5"
            : "group-hover:-translate-x-0.5",
        )}
      />
    </Link>
  );
}

/**
 * `current` là id trạm của trang. Bỏ trống = bản TOÀN CẢNH cho trang
 * /zoom — trang của cả hành trình, không thuộc một trạm nào: ghi "Trạm
 * 1/8 · Nguyên tử" ở đó là nói sai vị trí, nên thẻ hiện dải toàn chuỗi
 * và hai đầu mút (trạm đầu/trạm cuối) thay cho trước/sau.
 */
export async function JourneyCard({ current }: { current?: string }) {
  const neighbors = current ? scaleNeighbors(current) : null;
  if (current && !neighbors) return null;

  const t = await getTranslations("journey");
  const first = SCALE_CHAIN[0];
  const last = SCALE_CHAIN[SCALE_CHAIN.length - 1];
  const previous = neighbors ? neighbors.previous : first;
  const next = neighbors ? neighbors.next : last;

  return (
    <section
      aria-labelledby="journey-card-heading"
      className="mt-12 border-t pt-8"
    >
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2
          id="journey-card-heading"
          className="font-display text-2xl font-bold tracking-tight"
        >
          {t("card.heading")}
        </h2>
        {/* Vị trí trong chuỗi: con số người học cần để biết mình đang ở
            đâu trong tám tầng — "Trạm 3/8 · Tế bào · 10 µm". Bản toàn
            cảnh (/zoom) ghi dải cả chuỗi thay cho một vị trí. */}
        <p className="text-sm text-muted-foreground">
          {neighbors ? (
            <>
              {t("card.position", {
                current: neighbors.position,
                total: neighbors.total,
              })}{" "}
              · {t(`nodes.${neighbors.current.id}.name`)} ·{" "}
              {t(`nodes.${neighbors.current.id}.scale`)}
            </>
          ) : (
            t("card.overview", {
              total: SCALE_CHAIN.length,
              from: t(`nodes.${first.id}.scale`),
              to: t(`nodes.${last.id}.scale`),
            })
          )}
        </p>
      </div>

      {/* Hai thẻ: lưới hai cột. Một thẻ (trạm đầu/cuối): thẻ gọn
          max-w-md neo về phía hướng đi — bản cũ để thẻ chiếm nửa lưới
          với nửa còn lại trống, khung trông to và rỗng (Linh
          2026-12-15: "thu nhỏ khung"). */}
      <div
        className={cn(
          "mt-4 gap-3",
          previous && next
            ? "grid grid-cols-1 sm:grid-cols-2"
            : "flex",
          !previous && next && "justify-end",
        )}
      >
        {previous && (
          <div className={cn(!(previous && next) && "w-full sm:max-w-md")}>
            <StationLink
              station={previous}
              direction="previous"
              label={t(neighbors ? "card.previous" : "card.first")}
              name={t(`nodes.${previous.id}.name`)}
              scale={t(`nodes.${previous.id}.scale`)}
            />
          </div>
        )}
        {next && (
          <div className={cn(!(previous && next) && "w-full sm:max-w-md")}>
            <StationLink
              station={next}
              direction="next"
              label={t(neighbors ? "card.next" : "card.last")}
              name={t(`nodes.${next.id}.name`)}
              scale={t(`nodes.${next.id}.scale`)}
            />
          </div>
        )}
      </div>
    </section>
  );
}
