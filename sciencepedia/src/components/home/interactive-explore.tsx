import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { StaggerGroup, StaggerItem } from "@/components/motion/reveal";
import { TOTAL_PART_COUNT } from "@/lib/human-atlas/anatomy";
import { SYSTEM_ORDER } from "@/lib/human-atlas/systems";
import {
  CARDS,
  SKY_MAP_DESTINATIONS,
  WORLD_ORDER,
  type ExploreCard,
  type WorldId,
} from "@/lib/explore-cards";
import { cn } from "@/lib/utils";
import { AssetImage } from "@/components/ui/asset-image";

/**
 * Khối "Khám phá tương tác" trên trang chủ.
 *
 * ## Khôi phục lưới đầy đủ (2026-12-09, lệnh của chủ sản phẩm)
 *
 * Lượt Medium #5 (PR #339) đã rút khối này xuống còn 3 thẻ "Trải
 * nghiệm nổi bật" compact, với lập luận thanh hành trình kích thước
 * là chỉ mục duy nhất của trang chủ và `/tools` là mục lục đầy đủ.
 * Chủ sản phẩm xem trang chủ desktop bản live cùng ngày và ra lệnh
 * khôi phục lưới đầy đủ ("Khôi phục lưới công cụ đầy đủ lên trang
 * chủ"): ở bề rộng desktop, trang chủ chỉ còn 3 thẻ nhỏ đọc như
 * "mất hết mô hình, công cụ". Bản này là component TRƯỚC PR #339,
 * thích ứng với dữ liệu hiện tại — thẻ khái niệm động đất đã gỡ hẳn
 * khỏi `CARDS` ở PR #339 và KHÔNG quay lại (không href, bất biến
 * registry cấm), nên thế giới sự sống chỉ còn 3 thẻ thật. Mọi thứ
 * khác của đợt Medium giữ nguyên: hero với link chữ thang kích
 * thước, `ScaleRail`, trang `/tools`.
 * Lưới và thanh hành trình cùng tồn tại theo quyết định này — đừng
 * tự ý "gọn" lại lần nữa khi chưa có lệnh mới.
 *
 * ## Vì sao nó tồn tại
 *
 * Trang chủ trước đây chỉ có một nút dẫn tới Hệ Mặt Trời 3D. Năm công cụ
 * tương tác còn lại — Ngân Hà, Vũ trụ, hành trình thu phóng, bản đồ bầu trời,
 * Trái Đất thời gian thực — chỉ nằm trong menu thả xuống của thanh điều
 * hướng, tức là chỉ ai đã biết chúng tồn tại mới tìm ra. Người vào lần đầu
 * kết luận đây là một trang đọc bài có kèm một mô hình 3D.
 *
 * ## Vì sao là Server Component
 *
 * Cả khối là ảnh, chữ và liên kết. Không một byte JavaScript nào cho phần
 * này; hiệu ứng xuất hiện khi cuộn do `StaggerGroup` lo, và nó vốn đã nằm
 * trong bundle của trang chủ.
 *
 * ## Ghi nguồn ảnh
 *
 * Sáu ảnh thiên văn thuộc phạm vi công cộng của NASA, ESA hoặc JWST — không
 * đòi ghi nguồn. Hai ảnh ESO dùng lúc đầu là CC BY 4.0 nên đã được THAY, chứ
 * không chỉ xoá dòng chữ.
 *
 * Ảnh thẻ Bản đồ cơ thể người là ảnh chụp chính mô hình BodyParts3D
 * (CC BY 4.0) trên trang `/human-atlas`. Dòng ghi nguồn cho ảnh này từng
 * hiện dưới lưới thẻ, Linh đã bỏ 2026-12-04; ghi công BodyParts3D vẫn còn
 * đầy đủ trên chính trang `/human-atlas`. Thêm ảnh mới vào đây thì vẫn
 * phải kiểm giấy phép trước như cũ.
 *
 * ## Vì sao ảnh nằm trong /public
 *
 * Khối này ở ngay dưới hero nên ảnh của nó rơi vào vùng đo LCP. Trỏ thẳng
 * tới upload.wikimedia.org là thêm một lượt DNS cộng TLS tới máy chủ khác
 * ngay trên đường quan trọng nhất của trang.
 */

/*
 * Ba lưới bento riêng, mỗi thế giới một lưới 12 cột ở `xl` (khung hành
 * trình 2026-12-07 — lịch sử lưới một khối 2026-09-28 → 2026-12-04 nằm
 * trong git):
 *
 *   vi mô:  chủ lực 7 (hàng đầu trống 5) | bảng tuần hoàn 6 +
 *           phòng lab phản ứng 6
 *   sự sống: chủ lực 7 + Trái Đất L1 5 | khí hậu 6 (hàng hai thiếu
 *           nửa hàng từ khi thẻ khái niệm động đất bị gỡ hẳn khỏi
 *           dữ liệu ở PR #339 — khoảng trống chấp nhận như hàng đầu)
 *   vũ trụ: chủ lực thu phóng 7 (hàng đầu trống 5) | bản đồ trời 7 +
 *           Hệ Mặt Trời 5 | bầu trời 4 + Ngân Hà 4 + Vũ trụ 4
 *
 * Trước 2026-12-07 mọi hàng đều kín ở `xl` — đó từng là mốc thiết kế
 * chính. Lượt chuyển Hành trình thu phóng từ vi mô sang vũ trụ phá mốc
 * đó ở cả hai thế giới: mỗi lưới nay có một hàng đầu chỉ gồm thẻ chủ
 * lực span 7, trống 5 cột bên phải. Không thẻ nào lấp được khoảng đó
 * mà không bịa thêm nội dung hay phình một thẻ thường lên cỡ chủ lực,
 * nên khoảng trống được CHẤP NHẬN như một khoảng thở sau thẻ chủ lực.
 * Hàng cuối của vũ trụ ở `lg` thiếu ô, chấp nhận như lưới cũ từng
 * chấp nhận. Ở `sm` (2 cột) chủ lực chiếm cả hàng. Dưới `sm` xếp cột
 * dọc (xem ghi chú ở lưới).
 *
 * Thẻ khái niệm DNA từng đứng cạnh bảng tuần hoàn ở hàng hai của thế
 * giới vi mô; nó đã bị gỡ (PR #247) vì mô hình DNA có thật trong hub
 * (`/micro-world/dna`) — bảng tuần hoàn lên span 12 lấp trọn hàng, và
 * trạm DNA của thanh hành trình trỏ thẳng vào mô hình thật đó.
 *
 * Cập nhật 2026-12-09 (kiểm toán C-2/H-6): Phòng thí nghiệm phản ứng
 * vào lưới, bảng tuần hoàn nhường nửa hàng (12 → 6) để cặp hoá học
 * ngồi cạnh nhau trên cùng một hàng `xl` 6 + 6. Ở các bề rộng dưới
 * `xl` cặp này vẫn kín hàng: `sm` hai thẻ 1 + 1 cột sau hàng chủ lực
 * chiếm trọn 2 cột; `lg` chủ lực 2 cột + bảng tuần hoàn 1 cột khép
 * kín hàng đầu, phòng lab xuống hàng hai một mình — lỗ nửa hàng ở
 * `lg` chấp nhận như hàng cuối của vũ trụ. Vì không còn thẻ span 12
 * nào, nhánh class span 12 ở `StaggerItem` hiện không thẻ nào dùng;
 * giữ lại vì nó là quy tắc chung cho thẻ kín hàng, không phải mã
 * riêng của bảng tuần hoàn.
 */
/* `href`: đích của tiêu đề thế giới — trải nghiệm chủ lực của thế giới
   đó (thẻ đầu tiên trong WORLD_ORDER). Tiêu đề từng là chữ thường không
   bấm được; chủ sản phẩm báo 2026-12-18 ("tiêu đề thế giới vi mô đang
   không bấm được") nên cả ba tiêu đề cùng thành liên kết, không riêng
   vi mô, để affordance nhất quán. */
const WORLDS: { id: WorldId; icon: string; href: string }[] = [
  { id: "micro", icon: "🔬", href: "/micro-world" },
  { id: "earth", icon: "🌍", href: "/human-atlas" },
  { id: "cosmos", icon: "🌌", href: "/zoom" },
];

/** Span phải là class TĨNH để Tailwind thấy được lúc biên dịch. */
const SPAN_CLASS: Record<number, string> = {
  4: "xl:col-span-4",
  5: "xl:col-span-5",
  6: "xl:col-span-6",
  7: "xl:col-span-7",
  12: "xl:col-span-12",
};

/**
 * Một chỗ duy nhất quyết định dùng `Link` hay `<a>`.
 *
 * Tách ra thành component thay vì viết ba toán tử ba ngôi trong JSX: mọi
 * thuộc tính hiển thị (className, children) chỉ khai báo MỘT lần, nên hai
 * nhánh không thể trôi khỏi nhau khi ai đó sửa một bên mà quên bên kia.
 */
function CardLink({
  card,
  className,
  children,
}: {
  card: ExploreCard;
  className?: string;
  children: ReactNode;
}) {
  if (card.soon || !card.href) {
    return <div className={className}>{children}</div>;
  }
  if (card.external) {
    return (
      <a href={card.href} className={className}>
        {children}
      </a>
    );
  }
  return (
    <Link href={card.href} className={className}>
      {children}
    </Link>
  );
}

export async function InteractiveExplore() {
  const t = await getTranslations("explore");
  const tj = await getTranslations("journey");

  return (
    /* `mt-12`: khối này không còn đứng ngay dưới hero nữa — thanh hành
       trình kích thước chen giữa (xem `scale-rail.tsx`), và thanh đó đã có
       khoảng đệm của nó. Tiêu đề chung "Khám phá tương tác" cũng bỏ: ba
       thế giới tự mang tiêu đề của chúng, một tiêu đề nữa ở trên là tầng
       chữ thứ hai nói lại cùng một điều. Tên mục vẫn giữ cho trình đọc
       màn hình qua `aria-label` và cho neo `#kham-pha-tuong-tac` cũ. */
    <section
      id="kham-pha-tuong-tac"
      aria-label={t("title")}
      className="container-page mt-12 scroll-mt-24"
    >
      {WORLDS.map((world) => {
        const cards = WORLD_ORDER[world.id]
          .map((id) => CARDS.find((card) => card.id === id))
          .filter((card): card is ExploreCard => Boolean(card));
        return (
          <div
            key={world.id}
            id={`world-${world.id}`}
            className="mt-14 scroll-mt-24 first:mt-0"
          >
            {/* Đầu mục thế giới: tên + một dòng mô tả + chip khoảng kích
                thước. Chip là phần của khung hành trình, không phải trang
                trí — nó nói thế giới này nằm ở đâu trên thang 10⁻¹⁰ →
                10²⁶ m mà thanh hành trình vừa vẽ. */}
            <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl">
                <h2 className="font-display text-3xl font-bold tracking-tight">
                  <Link
                    href={world.href}
                    className="group inline-flex min-h-11 items-center rounded-lg transition-colors hover:text-primary-strong focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none"
                  >
                    <span aria-hidden className="mr-2.5">
                      {world.icon}
                    </span>
                    <span className="underline-offset-4 group-hover:underline">
                      {tj(`worlds.${world.id}.name`)}
                    </span>
                    <ArrowRight
                      aria-hidden
                      className="ml-2 size-6 shrink-0 opacity-0 transition-[opacity,transform] duration-300 group-hover:translate-x-1 group-hover:opacity-100 group-focus-visible:translate-x-1 group-focus-visible:opacity-100"
                    />
                  </Link>
                </h2>
                <p className="mt-2 text-base leading-relaxed text-muted-foreground">
                  {tj(`worlds.${world.id}.desc`)}
                </p>
              </div>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-2 text-xs font-bold tracking-wide text-white/70">
                {tj(`worlds.${world.id}.range`)}
              </span>
            </div>

            {/* Dưới `sm` các thẻ xếp CỘT DỌC một cột, từ `sm` trở lên là
                lưới. Đã thử hàng cuộn ngang + snap theo brief 2026-12-04
                (PR #215): trên màn hình thật 375px mỗi thẻ rộng 80–86% nên
                thẻ kề bên bị cắt cụt ở mép phải mà không có dấu hiệu nào
                cho biết kéo ngang được — Linh xem bản live và báo thẳng là
                lỗi hiển thị chiều 04/12, nên bỏ. Xếp dọc dài hơn, nhưng
                thẻ nào cũng trọn vẹn và thứ tự đọc giống hệt lưới máy
                tính. */}
            <StaggerGroup className="grid grid-cols-1 gap-4 sm:auto-rows-fr sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-12">
              {cards.map((card) => (
                <StaggerItem
                  key={card.id}
                  className={cn(
                    card.feature && "sm:col-span-2 lg:col-span-2",
                    /* Thẻ span 12 sinh ra để kín MỘT HÀNG ở `xl`; cho nó
                       kín hàng ở cả `sm`/`lg`, nếu không nó chỉ chiếm
                       1/2–1/3 hàng và để lại một lỗ trống cạnh mình —
                       lộ rõ từ khi vi mô chỉ còn hai thẻ (2026-12-07). */
                    card.span === 12 && "sm:col-span-2 lg:col-span-3",
                    SPAN_CLASS[card.span],
                  )}
                >
            <CardLink
              card={card}
              /* Quầng sáng xanh khi rê chuột, thay cho `shadow-overlay` đen.

                 Bóng đen trên nền tối gần như không thấy, nên card cũ nâng lên
                 mà không có gì đi kèm. Quầng xanh accent thì tách khỏi nền và
                 nói "cái này bấm được".

                 `-translate-y-1.5` = 6px. KHÔNG nâng cao hơn: transform trên
                 thẻ cha tạo containing block cho mọi con `position: fixed` —
                 đúng cái đã làm hỏng nút toàn màn hình của Aladin hồi trước.
                 Ở đây an toàn vì card chỉ chứa ảnh và chữ, nhưng ai thêm một
                 lớp phủ `fixed` vào trong card thì phải đọc lại chỗ này. */
              className={cn(
                "group relative flex h-full flex-col justify-end overflow-hidden rounded-3xl border border-white/10 bg-stage-space p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-[transform,border-color,box-shadow] duration-300 ease-out focus-visible:ring-[3px] focus-visible:ring-ring/40 focus-visible:outline-none",
                /* Ba nấc chiều cao theo đúng mockup hành trình 2026-12-07:
                   chủ lực 360px (lên 400px từ `lg`, nơi nó nằm cạnh thẻ
                   span 5 trong cùng hàng), thẻ thường 300px, thẻ khái niệm
                   288px. `shadow-[inset...]` ở class gốc là vệt sáng mép
                   trên kiểu kính — bóng inset duy nhất, vì bóng quầng rê
                   chuột bên dưới sẽ thay nó khi hover (cùng một thuộc tính
                   box-shadow, hover thắng). */
                card.soon
                  ? "min-h-[18rem]"
                  : card.feature
                    ? "min-h-[22.5rem] lg:min-h-[25rem]"
                    : "min-h-[18.75rem]",
                /* Thẻ khái niệm không bấm được thì không nâng, không phát
                   sáng khi rê chuột — hiệu ứng đó là lời hứa "bấm được". */
                !card.soon &&
                  "hover:-translate-y-1.5 hover:border-white/30 hover:shadow-[0_20px_55px_-18px_rgba(56,189,248,0.45)]",
              )}
            >
              {/* Ảnh sáng hơn hẳn: opacity 55% → 72%, cộng `brightness-110`.

                  Ở mức cũ, bốn trong sáu ảnh tối tới mức phải đọc tiêu đề mới
                  biết card nói về cái gì — trong khi cả điểm của một khối ảnh
                  lớn là nhận ra chủ thể trước khi đọc. Chữ vẫn đọc được vì lớp
                  phủ dọc bên dưới giữ nguyên độ đặc ở ĐÁY, nơi có chữ; chỉ
                  phần trên của card sáng lên. */}
              <AssetImage
                src={card.image}
                alt=""
                sizes={
                  card.feature
                    ? "(min-width: 1280px) 58vw, (min-width: 1024px) 66vw, (min-width: 640px) 100vw, 100vw"
                    : "(min-width: 1280px) 42vw, (min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                }
                className={cn(
                  "object-cover brightness-110 transition-[transform,opacity] duration-300 ease-out group-hover:scale-[1.05]",
                  card.lightScrim
                    ? "opacity-90 group-hover:opacity-100"
                    : "opacity-[0.72] group-hover:opacity-90",
                )}
                style={card.imagePosition ? { objectPosition: card.imagePosition } : undefined}
              />

              {/* Hai lớp phủ chồng nhau: một lớp dọc cho chữ ở đáy luôn đọc
                  được bất kể ảnh sáng tối thế nào, một lớp màu nhận dạng rất
                  nhạt để sáu card không thành sáu ô xám giống nhau.

                  Lớp dọc giữ `from-stage-space` đặc ở đáy — đó là thứ bảo đảm
                  tương phản chữ, và nó KHÔNG được nới. Phần nới là khúc giữa
                  và trên: /75 → /55 và /15 → /0, để chủ thể trong ảnh lộ ra.

                  `lightScrim` dời điểm giữa xuống thấp hơn và hết phủ sớm hơn:
                  nửa trên gần như trong, đáy đặc y hệt — chữ không mất tương
                  phản, chỉ mô hình phía trên hiện rõ. */}
              <div
                aria-hidden
                className={cn(
                  "absolute inset-0",
                  /* Thẻ chủ lực dùng lớp phủ RIÊNG (brief Bento 2026-12-07):
                     đáy gần như đặc hẳn (97%) để khối chữ lớn ngồi yên, và
                     điểm giữa nâng lên 80% nhưng chốt ở 35% chiều cao — khúc
                     giữa của ảnh được thả ra thay vì bị điểm /55 cũ đè mờ
                     đúng vùng sáng nhất của tinh vân. */
                  card.feature
                    ? "bg-gradient-to-t from-[#03050c]/[0.97] via-[#03050c]/80 via-35% to-transparent"
                    : "bg-gradient-to-t from-stage-space via-stage-space/55 to-transparent",
                  !card.feature && card.lightScrim && "from-15% via-45% to-80%",
                )}
              />
              <div
                aria-hidden
                className="absolute inset-0 opacity-25 mix-blend-soft-light transition-opacity duration-300 group-hover:opacity-40"
                style={{
                  background: `radial-gradient(120% 90% at 20% 0%, ${card.accent}, transparent 70%)`,
                }}
              />

              {card.soon && (
                <span className="absolute top-4 right-4 z-10 rounded-full border border-primary/50 bg-black/50 px-2.5 py-1 text-meta font-bold tracking-wide text-primary backdrop-blur-glass-sm">
                  {t("soonBadge")}
                </span>
              )}

              <div className="relative">
                {/* Icon nhích lên và sáng viền khi rê chuột — chuyển động nhỏ
                    nhất còn nhận ra được. Dùng transform chứ không đổi kích
                    thước hộp, nên không có lượt bố cục lại nào. */}
                <span
                  aria-hidden
                  className="inline-flex size-11 items-center justify-center rounded-2xl border border-white/15 bg-white/10 text-xl backdrop-blur-glass-md transition-[transform,border-color] duration-300 ease-out group-hover:-translate-y-0.5 group-hover:border-white/35"
                >
                  {card.icon ? <card.icon className="size-5 text-white/90" /> : card.emoji}
                </span>

                {/* MỌI tiêu đề thẻ — chủ lực lẫn thường — cùng MỘT cỡ
                    text-xl (20px, leading mặc định 28px). Lịch sử: brief
                    Bento 2026-12-07 cho thẻ chủ lực lớn hẳn (text-4xl /
                    lg:text-[2.6rem]); chủ sản phẩm báo "to quá" ngày
                    2026-12-10 nên thu về hơn một nấc (text-2xl /
                    lg:text-3xl, PR #367); hôm sau (2026-12-11) xem bản
                    live vẫn báo "tiêu đề text vẫn chưa đều nhau" — nên bỏ
                    hẳn phân cấp cỡ chữ, thẻ chủ lực phân biệt bằng span
                    và chiều cao chứ không bằng tiêu đề to hơn. Đừng
                    phóng lại khi chưa có lệnh mới. */}
                <h3 className="mt-3 font-display text-xl font-bold text-white">
                  {t(`cards.${card.id}.title`)}
                </h3>
                <p
                  className={cn(
                    "mt-1.5 leading-relaxed",
                    card.feature
                      ? "line-clamp-3 text-base text-white/85"
                      : card.soon
                        ? "line-clamp-3 text-sm text-white/70"
                        : "line-clamp-2 text-sm text-white/70",
                  )}
                >
                  {t(`cards.${card.id}.body`)}
                </p>

                {/* Dòng dữ liệu: hai mẩu, đều là sự thật KIỂM ĐƯỢC về chính mô
                    hình đó — 8 hành tinh, 4 nhánh xoắn — chứ
                    không phải con số quảng cáo. Bản mô tả đề nghị "200+ vệ
                    tinh" cho Hệ Mặt Trời và "cập nhật gần thời gian thực" cho
                    Trái Đất L1; cả hai đều sai: mô hình có 7 vệ tinh, và NASA
                    công bố ảnh EPIC chậm chừng ba ngày — chính lý do tiêu đề
                    thẻ đó đã phải đổi trước đây. */}
                {/* Từ brief Bento 2026-12-07, hai mẩu dữ liệu render thành
                    CHIP kính (nền đen mờ + blur + viền nhạt) thay cho dòng
                    chữ chấm cách ở white/45 — bản cũ đọc như chú thích nhỏ
                    bị bỏ qua, chip đọc như "thông số của hiện vật". Sự thật
                    trong chip không đổi, cách tính số cũng không đổi. */}
                <ul className="mt-3 flex flex-wrap items-center gap-1.5">
                  {(["metaA", "metaB"] as const).map((key) => (
                    <li
                      key={key}
                      className="rounded-full border border-white/[0.12] bg-black/50 px-2.5 py-1 text-meta text-white/75 backdrop-blur-glass-md"
                    >
                      {t(`cards.${card.id}.${key}`, {
                        count: card.metaCount ?? SKY_MAP_DESTINATIONS,
                        pieces: TOTAL_PART_COUNT,
                        systems: SYSTEM_ORDER.length,
                      })}
                    </li>
                  ))}
                </ul>

                {/* Thẻ khái niệm KHÔNG còn dòng chữ ở ô CTA (bỏ 2026-12-07):
                    huy hiệu SẮP CÓ ở góc đã nói đúng điều dòng "Đang xây
                    dựng" nói — hai lần cùng một thông tin trên một thẻ nhỏ
                    là thừa. Khoá `cta` của bốn thẻ này vẫn nằm trong tệp
                    ngôn ngữ (không ai render nữa) để không đụng parity.

                    Mọi thẻ thật dùng MỘT động từ "Khám phá" (chốt ở tệp
                    ngôn ngữ, brief Bento 2026-12-07): trước đó 9 thẻ dùng
                    8 cách gọi khác nhau — "Mở bản đồ", "Bắt đầu", "Xem
                    trực tiếp"… — trong khi tiêu đề ngay trên đã nêu đích
                    đến; động từ riêng cho từng công cụ chỉ thêm chữ. */}
                {!card.soon && (
                  <span
                    className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold transition-transform duration-300 ease-out group-hover:translate-x-1"
                    style={{ color: card.accent }}
                  >
                    {t(`cards.${card.id}.cta`)}
                    <ArrowRight className="size-4" />
                  </span>
                )}
              </div>
                </CardLink>
                </StaggerItem>
              ))}
            </StaggerGroup>
          </div>
        );
      })}

      {/* KHÔNG có CTA "xem tất cả" ở cuối mục.

          Đã thử một nút dẫn tới `/models` (nay 301 về
          `/tools?view=models`), và nó bị gỡ. Lý do gốc vẫn đứng: các thẻ
          trên đây ĐÃ LÀ toàn bộ công cụ tương tác của site — một nút
          "xem tất cả" dẫn tới cùng một danh sách là lời hứa hụt.

          Brief định vị 2026-12-04 đề xuất lại nút này ở đầu mục; mockup đã
          vẽ kèm, và Linh chốt bỏ nó lần nữa ("bỏ xem tất cả", 2026-12-04)
          sau khi thấy mẫu. Muốn có nút đó thật thì trước hết phải có một
          trang liệt kê đủ mọi trải nghiệm. Đừng lắp nút trước rồi tìm chỗ
          cho nó trỏ tới. */}
    </section>
  );
}
