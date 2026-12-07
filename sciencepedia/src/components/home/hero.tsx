"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { Scaling, Sparkles } from "lucide-react";

import { assetUrl } from "@/lib/asset";
import { AssetImage } from "@/components/ui/asset-image";
import { CountUp } from "@/components/layout/count-up";

/**
 * Hero: tiêu đề + một câu giới thiệu + hàng số liệu.
 *
 * Hàng số liệu đến từ brief định vị đa lĩnh vực 2026-12-04 của Linh
 * (mockup đã duyệt): các con số đều TỰ TÍNH từ dữ liệu thật nên không
 * thể lạc hậu lặng lẽ — khác hẳn các thanh số liệu viết tay từng bị gỡ
 * trước đây. Nút "Khám phá ngay" đi kèm trong cùng brief, đã lên live
 * rồi bị Linh bỏ ngay chiều 2026-12-04 sau khi thấy bản thật; hero
 * không nút là trạng thái mọi đời của nó đều quay về.
 *
 * Từ 2026-12-07 (PR C của redesign Bento): dải số liệu là một dải kính
 * NĂM con số có đếm lên — bài viết + lĩnh vực từ `getSiteStats`, mô hình
 * từ số entry "live" của registry Thế giới vi mô, hành tinh từ
 * `PLANETS.length`, và 118 nguyên tố là hằng số của chính bảng tuần
 * hoàn. Số "công cụ" rời hero từ đây: ba thế giới ngay dưới hero đã tự
 * liệt kê chúng, đếm lại ở đây là nói hai lần.
 *
 * Ô tìm kiếm vẫn ở header (đứng trên MỌI trang); hàng chip lĩnh vực bị
 * bỏ hẳn 2026-12-04 — lĩnh vực tới được qua menu Khám phá, mục "Duyệt
 * theo lĩnh vực" ở dưới và trang Danh mục.
 */
export function Hero({
  articles,
  models,
  elements,
  planets,
  fields,
}: {
  articles: number;
  models: number;
  elements: number;
  planets: number;
  fields: number;
}) {
  const t = useTranslations("home");
  const reduced = useReducedMotion();

  const rise = (delay: number) => ({
    initial: { opacity: 0, y: reduced ? 0 : 24 },
    animate: { opacity: 1, y: 0 },
    transition: {
      duration: reduced ? 0 : 0.7,
      delay: reduced ? 0 : delay,
      ease: [0.22, 1, 0.36, 1] as const,
    },
  });

  return (
    <section className="bg-cosmos starfield relative isolate overflow-hidden">
      {/* Ảnh nền hero — hai bố cục, cắt ở lg.

          ## Dưới lg: một DẢI ghim bên phải, không phải ảnh phủ kín khung

          Đây là lượt sửa thứ tư của cùng một chỗ. Ba lượt trước lần lượt hạ độ
          mờ xuống 60%, nâng lên 80%, rồi đổi lớp phủ — cả ba đều chữa triệu
          chứng, vì nguyên nhân là HÌNH HỌC chứ không phải độ mờ.

          Ảnh là tấm 1760×576, tỉ lệ 3,06:1. Khung dọc của điện thoại phủ kín
          bằng `object-cover` sẽ kéo ảnh cho CHIỀU CAO vừa khung: cao 600 CSS px
          trên màn DPR 3 nghĩa là 1800 điểm ảnh thật lấy từ 576 điểm ảnh gốc —
          phóng hơn ba lần. Không có mức độ mờ nào chữa được phép phóng đó.

          Nên chiều cao dải là con số ĐƯỢC TÍNH: hệ số phóng trên DPR 3 bằng
          `3 × chiều_cao_CSS / 576`, tức 280px cho hệ số 1,46 — và trên DPR 2 thì
          0,97, tức ảnh còn được thu nhỏ. Muốn dải cao hơn thì phải có tệp gốc
          cao hơn; đổi số ở đây mà không đổi tệp là mua lại đúng vết mờ cũ.

          ## `sizes` — cái bẫy đã suýt làm hỏng cả phép tính trên

          `sizes="100vw"` là SAI ở đây, và sai lặng lẽ. Nó khai với trình duyệt
          rằng ảnh rộng bằng khung nhìn, nên ở 390px × DPR 2 trình duyệt xin
          780px và Next trả về tệp 828×271. Nhưng `object-cover` khớp theo CHIỀU
          CAO: 271px ấy phải phủ 560 điểm ảnh thật, tức phóng 2,07 lần — trên
          DPR 3 là 3,1 lần. Đo bằng `img.currentSrc` mới thấy; nhìn ảnh chụp màn
          hình DPR 2 thì không, vì bản thân thiên hà đã mềm sẵn.

          Con số đúng suy ra từ chiều cao, không từ bề ngang: cần
          `3,06 × 280 = 857` CSS px bề ngang ảnh. Khai 900px thì ở DPR 2 trình
          duyệt xin 1800 và nhận đúng tệp gốc 1760 — hệ số phóng trở lại 0,97.

          ## Vì sao bề ngang dải tính bằng rem chứ không bằng %

          Mặt nạ ở dưới dùng bán kính theo rem, mà bán kính rem trên một khung
          rộng theo % thì hình học đổi theo bề ngang màn hình: chỉnh cho vừa ở
          390px là hở mép ở 768px. Đã thấy thật — ở 768px hiện rõ một hình chữ
          nhật sáng hơn nền, đúng thứ mặt nạ sinh ra để xoá. Khung rộng cố định
          26rem giữ cho mọi bề ngang dưới lg cùng một hình học.

          ## Vì sao nằm bên phải chứ không dưới đáy

          Bản trước đặt dải này dưới đáy hero. Nó nét, nhưng bỏ trống đúng vùng
          lớn nhất còn lại của màn hình: khoảng bên phải hàng chip lĩnh vực.
          Chuyển sang phải thì hero không còn khoảng chết, và dải vẫn giữ nguyên
          chiều cao nên vẫn nét.

          ## Mặt nạ, không phải viền

          Một khối ảnh chữ nhật đặt giữa nền vũ trụ để lộ bốn cạnh thẳng thì đọc
          ra như ảnh dán vào chứ không như bầu trời. `mask-image` hình ê-líp,
          tâm lệch về 76% bề ngang, làm ảnh tan hết TRƯỚC khi chạm mép: bán kính
          20rem so với tâm cách mép trái 19,8rem, nên mép trái đã ở ngoài vùng
          nhìn thấy. Đó là điều kiện, không phải thẩm mỹ — mặt nạ chỉ cần còn
          6% độ đục ở mép là cạnh hiện ra.

          Mặt nạ cũng từng là thứ cho phép gỡ trần `max-w` của hàng chip
          lĩnh vực (đã bỏ hẳn 2026-12-04): phần ảnh nằm dưới chip đã gần
          trong suốt.

          ## Lớp phủ gradient chỉ còn từ lg

          Nó sinh ra để cứu chữ trắng nằm ĐÈ lên ảnh. Dưới lg chữ không còn nằm
          trên ảnh, mà một gradient dọc bên trong một dải cao 280px thì tự nó vẽ
          ra hai vệt tối ở mép — đúng thứ mặt nạ vừa xoá đi.

          ## lg trở lên: giữ nguyên ảnh phủ kín khung

          Ở đó chữ nằm CẠNH thiên hà chứ không đè lên, khung đủ rộng để tấm
          3,06:1 gần như không bị cắt, và lớp phủ chạy ngang (đậm trái, trong
          suốt phải) để thiên hà bên phải không bị hạ sáng.

          `priority`: đây là phần tử LCP của trang chủ.

          Lưu ý cho lần thay ảnh sau: Next KHÔNG bao giờ phóng ảnh quá kích
          thước gốc, nên khai `sizes` lớn hơn tệp cũng chỉ trả về tệp gốc. Muốn
          dải cao hơn mà vẫn nét thì phải có tệp lớn hơn — chọn tệp theo TỈ LỆ
          3:1 trước, rồi mới tới số điểm ảnh. */}
      {/* Sửa mobile 2026-12-07 (sau PR C): dưới `sm` dải neo vào ĐÁY hero
          thay vì `top-[49%]`. Phần trăm đó chỉnh từ đời hero ngắn; hero nay
          dài thêm eyebrow hành trình + chip thang + dải kính năm số (gói ba
          hàng ở 375px) nên điểm 49% rơi đúng vào thẻ số liệu và thẻ kính
          `backdrop-blur` phủ kín lõi thiên hà — Linh báo từ ảnh chụp iPhone
          SE. Neo đáy + đệm dưới `pb-[19rem]` ở khối nội dung (xem dưới) để
          thẻ số kết thúc phía trên dải; từ `sm` trở lên khôi phục nguyên
          `top-[49%]` vì ở các bề ngang đó hình học cũ vẫn đúng. */}
      <div
        aria-hidden
        className="pointer-events-none absolute right-0 bottom-0 h-[17.5rem] w-[26rem] [mask-image:radial-gradient(20rem_10rem_at_76%_50%,#000_24%,rgba(0,0,0,0.5)_52%,transparent_78%)] sm:top-[49%] sm:bottom-auto lg:inset-0 lg:top-0 lg:h-auto lg:w-auto lg:[mask-image:none]"
      >
        <AssetImage
          src={assetUrl("hero-galaxy.jpg")}
          alt=""
          priority
          sizes="(min-width: 1024px) 100vw, 900px"
          className="object-cover object-[66%_center] lg:object-center"
        />
        <div className="absolute inset-0 hidden bg-gradient-to-r from-space-900/90 via-space-900/40 to-transparent lg:block" />
      </div>
      {/* Quầng sáng nền, chuyển động rất chậm */}
      <div
        aria-hidden
        className="animate-aurora pointer-events-none absolute -top-1/3 left-1/2 size-[70rem] -translate-x-1/2 rounded-full opacity-20 blur-3xl"
        style={{
          background:
            "radial-gradient(circle, var(--color-chart-1), transparent 65%)",
        }}
      />

      {/* Chuyển mềm sang nền trang.
          Phải đứng TRƯỚC khối nội dung trong DOM: là sibling không có z-index,
          thứ tự nguồn quyết định thứ tự chồng. Ở bản cũ nó đứng sau và không có
          `pointer-events-none`, nên khi hero thấp lại nó trùm lên hàng nút và
          nuốt cú nhấp. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 bottom-0 h-8 bg-gradient-to-b from-transparent to-background sm:h-20"
      />

      {/* Hai cột từ `lg` trở lên, cột phải cố định chứ không `1fr`: để nó co
          giãn thì ở 1024px thiên hà chiếm gần nửa bề ngang và bóp cột chữ
          xuống mức tiêu đề phải xuống bốn dòng.

          Chiều cao qua các đời: 64svh, rồi 52svh để lộ khối kế tiếp, rồi
          min(70svh, 42rem) từ 2026-12-04 theo brief định vị mới của Linh:
          hero nay mang thêm nút + hàng số liệu nên cần chỗ, nhưng trần
          70svh giữ đúng yêu cầu của brief — mở trang vẫn thấy đầu mục
          "Khám phá tương tác" ló lên dưới nếp gấp, và một khối bị cắt dở
          nói "còn nữa" mạnh hơn bất kỳ mũi tên cuộn nào.

          Đệm dưới giảm từ pb-14 xuống pb-6. Khoảng dư cũ chỉ để chừa chỗ cho
          StatsBand thụt lên đè vào đáy hero bằng -mt-10, mà thanh ấy nay đã bỏ
          hẳn — nên nó không còn chừa cho ai cả. Khối ngay dưới cũng đã đổi từ
          `section-gap` (5rem) xuống `mt-10`, vì hai khoảng trống cộng lại tạo ra
          dải trống rộng nhất trang đúng ở chỗ cần liền mạch nhất.

          Cột phải 28rem → 36rem, tức thiên hà rộng thêm chừng 29%. */}
      <div className="container-page relative z-10 grid min-h-[min(70svh,42rem)] items-center gap-8 pt-10 pb-[19rem] text-star sm:pb-6 lg:grid-cols-[minmax(0,1fr)_30rem] lg:gap-12 lg:pt-12 lg:pb-3">
        {/* `relative z-10` là bắt buộc, không phải trang trí.

            Dưới `lg` thiên hà là một lớp `absolute`, và trong CSS phần tử đã
            định vị luôn vẽ SAU phần tử tĩnh bất kể thứ tự trong DOM. Bỏ z-10 ở
            đây thì thiên hà nằm đè lên tiêu đề và ô tìm kiếm. Đúng cái bẫy đã
            ghi trong docs/design-system.md, mục "Ba cái bẫy CSS đã cắn thật". */}
        <div className="relative z-10 flex flex-col justify-center">
          {/* KHÔNG còn pill nhãn trên tiêu đề (gỡ ở lượt Hallmark polish
              2026-10-28). Pill cũ — chữ hoa giãn ký tự “Bách khoa toàn thư
              khoa học mở” kèm chấm pulse trang trí — dính ba gate Floor cùng
              lúc: 54 (eyebrow), 67 (nhãn chữ hoa giãn chữ) và 10 (chấm trạng
              thái trang trí; hero không có trạng thái thật nào để báo). Câu
              đó vẫn là tagline của site ở metadata/footer, hero mở thẳng
              bằng tiêu đề — đúng công thức hero của Hallmark: tiêu đề, một
              câu, lối vào. */}

          {/* Eyebrow QUAY LẠI 2026-12-07 theo khung hành trình đã duyệt
              (mockup home-journey) — nhưng là một eyebrow KHÁC hẳn pill cũ:
              nó không phải tagline trang trí mà là tên của khung tổ chức
              toàn trang chủ (hành trình kích thước + ba thế giới bên dưới
              đều mở đầu bằng nó), không chấm pulse, giãn chữ vừa phải.
              Gỡ nó là gỡ luôn lời hứa mà thanh hành trình ngay dưới hero
              phải giữ. */}
          <motion.p
            {...rise(0)}
            className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-[11px] font-bold tracking-[0.14em] text-white/80 backdrop-blur-sm"
          >
            <Sparkles aria-hidden className="size-3.5 text-primary" />
            {t("heroEyebrow")}
          </motion.p>

          {/* Bề ngang 44rem (704px) chứ không 48rem: ở 48rem tiêu đề chiếm gần
            hết cột trái và đẩy mắt chạy ngang quá xa trước khi xuống dòng.

            leading 1.18 chứ KHÔNG 1.05, dù 1.05 nhìn chặt hơn. Tiếng Việt xếp
            hai tầng dấu — "ẫ", "ỗ", "ằ" có mũ chồng dấu thanh — nên phần nhô
            lên cao hơn hẳn chữ Latin không dấu. Ở 1.05 với cỡ chữ 60px, dấu
            của dòng dưới chạm chân dòng trên. Chính tiêu đề này ("Vũ trụ trong
            tầm tay bạn") có ũ, ầ, ạ, và nay bề ngang hẹp lại nên nó xuống hai
            dòng ở nhiều bề rộng màn hình — tức rủi ro đó chuyển từ lý thuyết
            thành thường trực. Đây là chỗ chữ Latin cho phép chặt hơn chữ Việt,
            và bản tiếng Việt là bản chính.
            Mốc 1.08 của lượt trước vẫn chưa đủ: với tiêu đề hiện tại
            ("…từ / ADN đến các thiên hà"), Linh soi ảnh chụp 2026-12-07 thấy
            dấu sắc của "đến" ở dòng hai vẫn hơi khuất vào chân dòng trên —
            "ế" là chữ hai tầng dấu đứng ngay dưới một chữ có chân xuống
            ("p" của "phá"). Nới lên 1.18 cho hai tầng dấu có khoảng thở rõ. */}
          <motion.h1
            {...rise(0.08)}
            className="max-w-[44rem] font-display text-4xl leading-[1.18] font-bold tracking-tight text-balance text-white sm:text-5xl lg:text-6xl"
          >
            {/* Tiêu đề MỘT màu trắng, cả câu như nhau (Hallmark gate 38iii,
                sửa ở lượt polish 2026-10-28). Bản cũ tô accent cho nửa sau
                (“tầm tay bạn”) qua khoá `heroTitleRich` — một cụm từ trong
                tiêu đề được tách ra bằng màu là mẫu “generated” kinh điển, và
                lập luận cũ bênh nó (vàng đã có chủ nên dùng xanh) chỉ đổi màu
                của vấn đề chứ không gỡ vấn đề. Nay đọc khoá phẳng `heroTitle`
                có sẵn trong cả hai tệp ngôn ngữ; khoá rich đã xoá khỏi
                messages để không ai lắp lại. */}
            {t("heroTitle")}
          </motion.h1>

          <motion.p
            {...rise(0.16)}
            className="mt-5 max-w-2xl text-lg leading-[1.55] text-pretty text-white/85"
          >
            {t("heroSubtitle")}
          </motion.p>

          {/* Chip thang kích thước (khung hành trình 2026-12-07): một dòng
              duy nhất nêu BỀ RỘNG thật của hành trình — 10⁻¹⁰ m tới 10²⁶ m
              là đúng khoảng mà công cụ Hành trình thu phóng chạy được, và
              mọi trạm ở giữa đều có công cụ thật. Không phải con số quảng
              cáo: nó là mục lục của thanh hành trình ngay dưới hero. */}
          <motion.p
            {...rise(0.2)}
            className="mt-4 inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-[13px] font-medium text-white/75 backdrop-blur-sm"
          >
            <Scaling aria-hidden className="size-4 shrink-0 text-primary" />
            {t("heroScaleChip")}
          </motion.p>

          {/* Dải số liệu (brief định vị 2026-12-04; thành dải kính năm số
              ở PR C 2026-12-07): số tự tính từ dữ liệu (ghi chú đầu tệp);
              nhãn bài viết làm tròn xuống theo trăm để con số in ra không
              bao giờ vượt sự thật — và `CountUp` đếm tới đúng số đã làm
              tròn đó rồi mới hiện chuỗi "100+", nên không có khung hình
              nào hiện một con số lớn hơn sự thật đã in. Đếm lên dùng lại
              component của thư viện cá nhân (`layout/count-up`): HTML
              đầu tiên đã mang con số cuối, người tắt JS vẫn đọc đúng.

              KHÔNG quay lại dạng badge rời: năm viên thuốc rời đọc như
              thẻ lọc, còn một dải kính liền với vạch ngăn đọc như bảng
              thông số của hiện vật — đúng ngôn ngữ "bảo tàng" của khung
              hành trình. `divide-x` trên hàng gói: khi dải gói xuống hai
              hàng ở bề ngang hẹp, ô đầu hàng hai vẫn mang vạch ngăn trái
              — ở độ mờ white/8 nó gần như vô hình, chấp nhận thay vì
              thêm một tầng CSS chỉ để giấu nó. */}
          <motion.div
            {...rise(0.24)}
            className="mt-8 w-fit max-w-full rounded-2xl border border-white/[0.12] bg-white/[0.04] backdrop-blur-xl"
          >
            <ul className="flex flex-wrap divide-x divide-white/[0.08]">
              {[
                {
                  value:
                    articles >= 100 ? Math.floor(articles / 100) * 100 : articles,
                  formatted:
                    articles >= 100
                      ? `${Math.floor(articles / 100) * 100}+`
                      : `${articles}`,
                  label: t("heroStatArticles"),
                },
                { value: models, formatted: `${models}`, label: t("heroStatModels") },
                {
                  value: elements,
                  formatted: `${elements}`,
                  label: t("heroStatElements"),
                },
                { value: planets, formatted: `${planets}`, label: t("heroStatPlanets") },
                { value: fields, formatted: `${fields}`, label: t("heroStatFields") },
              ].map((stat) => (
                <li key={stat.label} className="px-4 py-3 sm:px-5">
                  <span className="block text-3xl font-extrabold tabular-nums text-white">
                    <CountUp value={stat.value} formatted={stat.formatted} />
                  </span>
                  <span className="mt-0.5 block text-[13px] text-white/65">
                    {stat.label}
                  </span>
                </li>
              ))}
            </ul>
          </motion.div>

          {/* Lịch sử của khoảng trống này (đã rút gọn): bốn lượt thử lấp
              nó — nút lớn, chip, card công cụ, thẻ nội dung động — đều bị
              gỡ, và kết luận cũ là hero không chịu thêm tầng lựa chọn nào.
              Bản hiện tại khác ở chỗ nó KHÔNG thêm lựa chọn: một nút cuộn
              xuống đúng mục đã liệt kê sẵn bên dưới + ba con số tự tính.
              Nếu sau này lại gỡ, hãy gỡ cả ghi chú này. */}
        </div>
      </div>
    </section>
  );
}
