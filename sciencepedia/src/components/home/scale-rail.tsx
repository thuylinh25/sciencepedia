import { getTranslations } from "next-intl/server";
import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { SCALE_CHAIN } from "@/lib/scale-chain";
import { ScaleTrack } from "./scale-track";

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
 * thật ở đúng tầng của nó — DNA trỏ thẳng vào mô hình DNA thật trong hub
 * Thế giới vi mô (`/micro-world/dna`), và cứ thế tới tận Vũ trụ. Không
 * trạm ma, không trạm "sắp có": một thanh hành trình mà trạm nào cũng
 * phải bấm được.
 *
 * Trạm Nguyên tử trỏ `/periodic-table` (đổi 2026-12-07 theo yêu cầu của
 * chủ sản phẩm): bản đầu mượn đích `/zoom` vì khi ấy Hành trình thu
 * phóng là công cụ duy nhất chạm được tầng nguyên tử — nhưng người bấm
 * vào "Nguyên tử" chờ trải nghiệm của chính tầng nguyên tử, và từ PR
 * #254 trang bảng tuần hoàn là công cụ thật ở đúng tầng đó (cùng đích
 * với thẻ Bảng tuần hoàn ở lưới Khám phá ngay dưới). Hành trình thu
 * phóng vẫn là trải nghiệm "đi trọn hành trình" riêng, không phải đích
 * của một trạm.
 *
 * ## Vì sao là Server Component không JS
 *
 * Tám liên kết và một đường gradient. Hiệu ứng rê chuột thuần CSS
 * (`group-hover`), không state, không observer — cùng quy tắc với khối
 * Khám phá tương tác ngay dưới nó.
 *
 * ## v2 (2026-12-10, kiểm toán UX di động + redesign đã duyệt)
 *
 * Ba thay đổi, tất cả đều từ số đo trên bản mobile cũ (tài liệu
 * `sciencepedia-mobile-homepage-redesign-2026-12-10.md`):
 *
 * 1. **Dưới `sm`, lưới tĩnh 4×2 thành rãnh vuốt ngang** (`scale-track.tsx`,
 *    client island nhỏ — ngoại lệ duy nhất của mục "không JS" ở trên,
 *    và chỉ render dưới `sm`). Lưới cũ cứng theo đúng 8 trạm (thêm trạm
 *    là vỡ) và đọc như infographic: chấm nhìn thấy 19px, phản hồi duy
 *    nhất là hover vốn không tồn tại trên cảm ứng. Hàng tĩnh từ `sm`
 *    giữ nguyên không đổi.
 * 2. **Thẻ gối lên mép dưới hero −40px** (`-mt-10` + `relative z-10`,
 *    hero tăng đệm dưới đúng 40px): khoảng tối 96px giữa hero và thẻ
 *    cắt đứt mạch "một hành trình liền mạch" mà eyebrow hứa. Vì thẻ
 *    nay đè lên ảnh hero, nền thẻ chuyển từ kính mờ 3% sang gradient
 *    tối gần đặc + bóng đổ — trên nền ảnh, kính 3% sẽ loang.
 * 3. **Hàng link "Đi trọn hành trình thu phóng" → `/zoom`** ở cuối thẻ:
 *    bản cũ nhắc Hành trình thu phóng trong phụ đề bằng CHỮ THUẦN —
 *    trải nghiệm chủ lực của trang không tới được từ chính thẻ của nó.
 *    Phụ đề từ `sm` vì vậy cũng bỏ mệnh đề đó (đã có link thật thay).
 *    `/zoom` vẫn KHÔNG phải trạm thứ 9 — nó là hàng hành động riêng.
 *
 * Hero vẫn không nút CTA (chủ sản phẩm chốt lại 2026-12-10, "Biến thể
 * A"): thẻ này — nay gối lên hero — là hành động chính của màn hình đầu.
 */
/**
 * Danh sách trạm KHÔNG còn khai ở đây: nó đã chuyển vào
 * `lib/scale-chain.ts` làm nguồn duy nhất, vì thẻ hành trình cuối các
 * trang chuỗi (`components/journey-card.tsx`) cần đúng cùng một chuỗi.
 * Component này chỉ còn là cách TRÌNH BÀY chuỗi đó trên trang chủ.
 */
const NODES = SCALE_CHAIN;

/**
 * Hai hàng của lưới điện thoại (4 + 4) — lịch sử: từ v2 (2026-12-10)
 * khối tĩnh này chỉ còn render từ `sm` (dưới `sm` là rãnh vuốt trong
 * `scale-track.tsx`), nơi wrapper của mỗi hàng là `display: contents`
 * nên tám trạm vẫn là một hàng duy nhất trong `ol`. Cách chia nhóm và
 * đường nối mobile bên trong giữ nguyên cho đúng cấu trúc DOM đó.
 */
const ROWS = [NODES.slice(0, 4), NODES.slice(4)] as const;

export async function ScaleRail() {
  const t = await getTranslations("journey");

  return (
    <section
      aria-label={t("railTitle")}
      className="container-page relative z-10 -mt-10"
    >
      <div className="rounded-3xl border border-white/10 bg-gradient-to-b from-[#10162a] to-[#0a0e1e] px-5 py-6 shadow-[0_18px_44px_rgba(0,0,0,0.5)] sm:px-8 sm:py-7">
        <h2 className="font-display text-2xl font-bold tracking-tight">
          {t("railTitle")}
        </h2>
        {/* Dưới `sm`: dòng gợi ý riêng, màu nhấn — thay phụ đề văn xuôi
            vốn lẫn vào mô tả và không mang affordance nào. Nó ở lại cố
            định (đồng thời là phụ đề của thẻ ở bề ngang này), không
            phải tooltip tắt một lần. */}
        <p className="mt-2 flex items-center gap-1.5 text-[13px] font-semibold text-[#ffd968] sm:hidden">
          <span aria-hidden>👆</span>
          {t("railHint")}
        </p>
        <p className="mt-1.5 hidden max-w-2xl text-sm leading-relaxed text-muted-foreground sm:block">
          {t("railSubtitle")}
        </p>

        {/* Rãnh vuốt ngang — chỉ dưới `sm` (component tự ẩn từ `sm`). */}
        <ScaleTrack />

        <div className="relative mt-7 hidden sm:block">
          {/* Đường ray gradient: chỉ từ `sm` trở lên, nơi tám trạm nằm
              trên MỘT hàng. Ba điểm màu của gradient lấy từ màu nhận dạng
              của các trạm (tím nguyên tử → xanh Trái Đất → hồng vũ trụ).
              Trên điện thoại mỗi hàng mang đường nối riêng — xem wrapper
              hàng ở dưới. */}
          <div
            aria-hidden
            className="absolute top-[9px] right-[2%] left-[2%] hidden h-[2px] rounded bg-gradient-to-r from-[#a78bfa] via-[#38bdf8] to-[#f472b6] opacity-55 sm:block"
          />
          <ol className="relative flex flex-col gap-y-6 sm:flex-row">
            {ROWS.map((row) => (
              <div
                key={row[0].id}
                className="relative grid grid-cols-4 sm:contents"
              >
                {/* Đường nối RIÊNG của hàng trên điện thoại. Lưới gói 4×2
                    nên một đường thẳng duy nhất không chạy qua được cả hai
                    hàng; bản đầu ẩn hẳn đường ở mobile và các chấm trông
                    như trôi rời nhau — chủ sản phẩm bắt lỗi từ ảnh chụp
                    điện thoại thật 2026-12-07. Bốn ô đều nhau nên tâm chấm
                    đầu/cuối của hàng nằm ở 12.5% và 87.5% bề ngang; đường
                    chạy đúng hai tâm đó, cao ngang tâm chấm (`top-[9px]`
                    như đường desktop). Gradient dệt từ màu nhận dạng của
                    bốn trạm trong hàng. Wrapper là `sm:contents` để ở
                    desktop tám `li` về lại một hàng chung của `ol`, và
                    `li` mang `relative` để chấm luôn vẽ TRÊN đường nối. */}
                <div
                  aria-hidden
                  className="absolute top-[9px] right-[12.5%] left-[12.5%] h-[2px] rounded opacity-55 sm:hidden"
                  style={{
                    backgroundImage: `linear-gradient(to right, ${row
                      .map((node) => node.accent)
                      .join(", ")})`,
                  }}
                />
                {row.map((node) => (
                  <li key={node.id} className="relative sm:flex-1">
                    <Link
                      href={node.href}
                      className="group flex flex-col items-center rounded-xl text-center outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
                    >
                      {/* Chấm trạm: viền là màu nền vũ trụ để chấm đọc như
                          một điểm neo TRÊN đường ray chứ không phải nút
                          nổi. Rê chuột phóng 1.25 lần — chuyển động nhỏ
                          nhất còn đọc ra được là "trạm này bấm được". */}
                      <span
                        aria-hidden
                        className="size-[19px] rounded-full border-[3px] border-[#05070f] transition-transform duration-300 ease-out group-hover:scale-125"
                        style={{ background: node.accent }}
                      />
                      <span
                        aria-hidden
                        className="mt-2.5 text-[22px] leading-none"
                      >
                        {node.icon}
                      </span>
                      <span className="mt-2 text-[13px] font-semibold text-white/85 transition-colors duration-300 group-hover:text-white">
                        {t(`nodes.${node.id}.name`)}
                      </span>
                      <span className="mt-0.5 text-[11.5px] text-white/70">
                        {t(`nodes.${node.id}.scale`)}
                      </span>
                    </Link>
                  </li>
                ))}
              </div>
            ))}
          </ol>
        </div>

        {/* Hàng hành động đi trọn hành trình: link THẬT tới `/zoom`,
            cao tối thiểu 48px. Sửa lỗi bản cũ nhắc "Hành trình thu
            phóng" trong phụ đề bằng chữ thuần — xem ghi chú v2 ở đầu
            tệp. Hiện ở mọi bề ngang: từ `sm` đây cũng là cửa vào /zoom
            duy nhất của thẻ. */}
        <Link
          href="/zoom"
          className="mt-6 flex min-h-12 items-center justify-center gap-2 rounded-[14px] border border-white/[0.14] bg-white/[0.05] px-4 text-[14.5px] font-bold text-white transition-colors outline-none hover:bg-white/[0.09] focus-visible:ring-[3px] focus-visible:ring-ring/40"
        >
          {t("railZoomLink")}
          <ArrowRight aria-hidden className="size-[18px] text-[#ffd968]" />
        </Link>
      </div>
    </section>
  );
}
