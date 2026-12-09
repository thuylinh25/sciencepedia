import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { AssetImage } from "@/components/ui/asset-image";
import { SectionHeading } from "@/components/section-heading";
import { StaggerGroup, StaggerItem } from "@/components/motion/reveal";
import { SITE_TOOLS } from "@/lib/site-tools";
import { CARDS } from "@/lib/explore-cards";

/**
 * Section "Khám phá bằng tương tác" — section CUỐI của trang chủ, thay
 * "Mới trong kho tri thức" (2026-12-09, brief của chủ sản phẩm + mockup
 * đã duyệt `mockups/home-interactive-tools-mockup-2026-12-09.html`).
 *
 * Trang chủ trước đó có tới bốn khu vực bài viết (nổi bật, hôm nay,
 * lĩnh vực, mới xuất bản) trong khi hệ sinh thái công cụ — điểm khác
 * biệt của site so với một web khoa học thường — chỉ còn ba thẻ chủ
 * lực nhỏ ở khối "Trải nghiệm nổi bật". Section này chốt trang bằng
 * sáu công cụ tiêu biểu ở cỡ thẻ lớn, để người đọc rời trang với ấn
 * tượng "nền tảng tương tác", không chỉ "kho bài viết".
 *
 * ## Nguồn dữ liệu — registry, không chép tay lần nữa
 *
 * Sáu thẻ là một danh sách TUYỂN CHỌN (`TOOL_IDS`), nhưng mọi dữ liệu
 * hiển thị đều tra từ nguồn chung, không giữ bản sao riêng:
 *
 * - đích + `navKey` từ `SITE_TOOLS` (registry duy nhất của site);
 * - tên thẻ từ `nav.*` theo `navKey` — đúng nhãn mockup đã duyệt, và
 *   trùng tên công cụ ở menu Công cụ;
 * - mô tả + CTA từ `explore.cards.*`, ảnh từ `CARDS` — một công cụ
 *   giữ đúng một ảnh nhận diện và một đoạn mô tả ở mọi lối vào.
 *
 * Danh sách này KHÔNG phải lưới đầy đủ và không thay nó: mục lục đủ
 * 12 công cụ sống ở trang `/tools`, còn bất biến "mọi công cụ có đúng
 * một thẻ trong dữ liệu lưới" do `explore-cards.test.ts` khoá trên
 * `CARDS` — một bất biến khác, ở tầng dữ liệu khác, không đụng tới
 * danh sách tuyển chọn ở đây.
 *
 * ## Hai quy tắc của chủ sản phẩm đã chốt từ trước
 *
 * - CTA thống nhất "Khám phá →" như mọi thẻ trang chủ (nhãn kiểu "Mở
 *   công cụ/Mở mô hình" đã bị cấm) — ở đây nó chính là khoá `cta` sẵn
 *   có của từng thẻ trong `explore.cards.*`.
 * - KHÔNG nút "Xem tất cả công cụ" dưới lưới: chủ sản phẩm đã hai lần
 *   gỡ link "Xem tất cả" dưới các lưới trang chủ. Muốn xem đủ 12 công
 *   cụ đã có trang `/tools` và tab Công cụ ở thanh đáy.
 *
 * ## Vì sao là Server Component
 *
 * Cả khối là ảnh, chữ và liên kết; hiệu ứng xuất hiện khi cuộn do
 * `StaggerGroup` lo như các section khác của trang chủ.
 */

/** Sáu công cụ của section, theo thứ tự mockup đã duyệt. Là `navKey`
 *  trong `SITE_TOOLS`, đồng thời là `id` của thẻ trong `CARDS`. */
const TOOL_IDS = [
  "solarSystem",
  "universe",
  "nightSky",
  "humanAtlas",
  "microWorld",
  "periodicTable",
] as const;

type ToolId = (typeof TOOL_IDS)[number];

/** Chip nhãn loại cho từng công cụ — khoá dịch trong `home.toolChips`.
 *  Gán theo đúng bản chất của công cụ như mockup đã duyệt: vũ trụ là
 *  bản đồ chứ không phải mô hình, bầu trời đêm là mô phỏng, bảng tuần
 *  hoàn là bảng tương tác. */
const TOOL_CHIPS: Record<ToolId, string> = {
  solarSystem: "model3d",
  universe: "map3d",
  nightSky: "simulation",
  humanAtlas: "model3d",
  microWorld: "model3d",
  periodicTable: "interactiveTable",
};

const TOOLS = TOOL_IDS.flatMap((id) => {
  const tool = SITE_TOOLS.find((entry) => entry.navKey === id);
  const card = CARDS.find((entry) => entry.id === id);
  return tool && card
    ? [
        {
          id,
          href: tool.href,
          image: card.image,
          imagePosition: card.imagePosition,
        },
      ]
    : [];
});

export async function InteractiveTools() {
  const t = await getTranslations("home");
  const tNav = await getTranslations("nav");
  const tExplore = await getTranslations("explore");

  return (
    <section className="container-page section-gap">
      <SectionHeading title={t("toolsTitle")} subtitle={t("toolsSubtitle")} />

      <StaggerGroup className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {TOOLS.map((tool) => (
          <StaggerItem key={tool.id} className="h-full">
            <Link
              href={tool.href}
              className="group relative flex h-full min-h-[300px] flex-col justify-end overflow-hidden rounded-3xl border border-white/10 bg-space-900 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] transition-[transform,border-color,box-shadow] duration-300 hover:-translate-y-1.5 hover:border-primary/55 hover:shadow-[0_22px_55px_-18px_rgba(245,197,24,0.45)] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
            >
              <AssetImage
                src={tool.image}
                alt=""
                sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                style={
                  tool.imagePosition
                    ? { objectPosition: tool.imagePosition }
                    : undefined
                }
                className="object-cover opacity-[0.78] brightness-110 transition-[transform,opacity] duration-300 group-hover:scale-105 group-hover:opacity-[0.92]"
              />
              {/* Lớp phủ đặc dần xuống đáy — nơi duy nhất chữ nằm, nên
                  độ tương phản không phụ thuộc ảnh sáng hay tối. */}
              <span
                aria-hidden
                className="absolute inset-0 bg-gradient-to-t from-space-900 via-space-900/55 to-transparent"
              />

              <span className="absolute top-4 left-4 z-10 inline-flex items-center gap-1.5 rounded-full border border-white/[0.16] bg-black/50 px-[11px] py-[5px] text-[11.5px] font-bold tracking-[0.04em] text-white uppercase backdrop-blur-md">
                <span
                  aria-hidden
                  className="size-1.5 rounded-full bg-primary"
                />
                {t(`toolChips.${TOOL_CHIPS[tool.id]}`)}
              </span>

              <span className="relative p-5">
                <span className="block font-display text-[21px] leading-snug font-bold text-white">
                  {tNav(tool.id)}
                </span>
                <span className="mt-1.5 line-clamp-2 block text-sm leading-relaxed text-white/[0.72]">
                  {tExplore(`cards.${tool.id}.body`)}
                </span>
                <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary">
                  {tExplore(`cards.${tool.id}.cta`)}
                  <ArrowRight
                    aria-hidden
                    className="size-4 transition-transform duration-300 group-hover:translate-x-1"
                  />
                </span>
              </span>
            </Link>
          </StaggerItem>
        ))}
      </StaggerGroup>
    </section>
  );
}
