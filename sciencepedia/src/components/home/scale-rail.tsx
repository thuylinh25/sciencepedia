import { getTranslations } from "next-intl/server";

import { Link } from "@/i18n/navigation";

/**
 * Thanh hành trình kích thước — đứng ngay dưới hero (khung "từ vi mô đến
 * vĩ mô" đã duyệt 2026-12-07, mockup home-journey).
 *
 * ## Vai trò của nó
 *
 * Đây là CTA THẬT của hero. Hero của site này không mang nút bấm (nút
 * "Khám phá ngay" từng lên live và bị gỡ cùng ngày theo quyết định của
 * chủ sản phẩm), nên lời mời khám phá phải là một thứ khác: tám trạm, mỗi
 * trạm là một cửa vào trải nghiệm thật ở đúng tầng kích thước đó. Nó vừa
 * là mục lục của ba thế giới bên dưới, vừa là lối tắt cho người quay lại.
 *
 * ## Vì sao mọi trạm đều có đích thật
 *
 * Khoảng 10⁻¹⁰ m → 10²⁶ m không phải khẩu hiệu: đó là đúng khoảng mà
 * "Hành trình thu phóng" chạy được, và mỗi trạm ở giữa đều có công cụ
 * thật — nguyên tử mượn đích của chính Hành trình thu phóng (công cụ duy
 * nhất chạm được tầng nguyên tử), DNA trỏ thẳng vào mô hình DNA thật
 * trong hub Thế giới vi mô (`/micro-world/dna`). Không trạm ma, không
 * trạm "sắp có": một thanh hành trình mà trạm nào cũng phải bấm được.
 *
 * ## Vì sao là Server Component không JS
 *
 * Tám liên kết và một đường gradient. Hiệu ứng rê chuột thuần CSS
 * (`group-hover`), không state, không observer — cùng quy tắc với khối
 * Khám phá tương tác ngay dưới nó.
 */
const NODES = [
  { id: "atom", icon: "⚛️", accent: "#a78bfa", href: "/zoom" },
  { id: "dna", icon: "🧬", accent: "#34d399", href: "/micro-world/dna" },
  { id: "cell", icon: "🔬", accent: "#34d399", href: "/micro-world" },
  { id: "human", icon: "🧍", accent: "#fb7185", href: "/human-atlas" },
  { id: "earth", icon: "🌍", accent: "#38bdf8", href: "/earth-live" },
  { id: "solar", icon: "🪐", accent: "#f59e0b", href: "/solar-system" },
  { id: "milkyway", icon: "🌌", accent: "#818cf8", href: "/milky-way" },
  { id: "universe", icon: "🌀", accent: "#f472b6", href: "/universe" },
] as const;

export async function ScaleRail() {
  const t = await getTranslations("journey");

  return (
    <section aria-label={t("railTitle")} className="container-page mt-10">
      <div className="rounded-3xl border border-white/10 bg-white/[0.03] px-5 py-6 sm:px-8 sm:py-7">
        <h2 className="font-display text-2xl font-bold tracking-tight">
          {t("railTitle")}
        </h2>
        <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
          {t("railSubtitle")}
        </p>

        <div className="relative mt-7">
          {/* Đường ray gradient: chỉ từ `sm` trở lên. Trên điện thoại tám
              trạm gói thành lưới 4×2 — một đường thẳng ngang qua lưới hai
              hàng sẽ cắt qua hàng dưới và nói sai hình học, nên ẩn hẳn.
              Ba điểm màu của gradient lấy từ màu nhận dạng của các trạm
              (tím nguyên tử → xanh Trái Đất → hồng vũ trụ). */}
          <div
            aria-hidden
            className="absolute top-[9px] right-[2%] left-[2%] hidden h-[2px] rounded bg-gradient-to-r from-[#a78bfa] via-[#38bdf8] to-[#f472b6] opacity-55 sm:block"
          />
          <ol className="relative grid grid-cols-4 gap-y-6 sm:flex">
            {NODES.map((node) => (
              <li key={node.id} className="sm:flex-1">
                <Link
                  href={node.href}
                  className="group flex flex-col items-center rounded-xl text-center outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
                >
                  {/* Chấm trạm: viền là màu nền vũ trụ để chấm đọc như một
                      điểm neo TRÊN đường ray chứ không phải nút nổi. Rê
                      chuột phóng 1.25 lần — chuyển động nhỏ nhất còn đọc
                      ra được là "trạm này bấm được". */}
                  <span
                    aria-hidden
                    className="size-[19px] rounded-full border-[3px] border-[#05070f] transition-transform duration-300 ease-out group-hover:scale-125"
                    style={{ background: node.accent }}
                  />
                  <span aria-hidden className="mt-2.5 text-[22px] leading-none">
                    {node.icon}
                  </span>
                  <span className="mt-2 text-[13px] font-semibold text-white/85 transition-colors duration-300 group-hover:text-white">
                    {t(`nodes.${node.id}.name`)}
                  </span>
                  <span className="mt-0.5 text-[11.5px] text-white/45">
                    {t(`nodes.${node.id}.scale`)}
                  </span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
