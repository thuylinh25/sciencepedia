"use client";

import { motion, useReducedMotion } from "framer-motion";
import { useTranslations } from "next-intl";
import { Scaling, Sparkles } from "lucide-react";

import { assetUrl } from "@/lib/asset";
import { AssetImage } from "@/components/ui/asset-image";

/**
 * Hero: tiêu đề + một câu giới thiệu + chip thang kích thước.
 *
 * Dải số liệu (năm con số đếm lên: bài viết, mô hình, nguyên tố, hành
 * tinh, lĩnh vực — tự tính từ dữ liệu thật, thành dải kính ở PR C của
 * redesign Bento 2026-12-07) đã bị LINH BỎ hẳn chiều 2026-12-07 bằng
 * ảnh chụp khoanh đỏ, chỉ vài giờ sau khi lên live. Đừng lắp lại: các
 * con số đó vẫn tới được ở chính các trang công cụ và hub tương ứng,
 * hero chỉ còn tiêu đề, một câu giới thiệu và chip thang. Nút "Khám
 * phá ngay" của brief 2026-12-04 cũng đã bị bỏ ngay khi thấy bản thật;
 * hero không nút, không số là trạng thái Linh chốt.
 *
 * Ô tìm kiếm vẫn ở header (đứng trên MỌI trang); hàng chip lĩnh vực bị
 * bỏ hẳn 2026-12-04 — lĩnh vực tới được qua menu Khám phá, mục "Duyệt
 * theo lĩnh vực" ở dưới và trang Danh mục.
 */
export function Hero() {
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
    <section className="bg-cosmos starfield relative isolate flex flex-col overflow-hidden">
      {/* Ảnh nền hero — hai bố cục, cắt ở lg.

          ## Dưới lg: một DẢI trong luồng, tràn hết bề ngang hero

          Từ 2026-12-08 dải thiên hà không còn là lớp `absolute`: nó là một
          khối trong luồng, đứng ngay dưới khối chữ (section là flex-col,
          dải mang `order-2`), rộng bằng toàn bộ hero, cao 13rem (15rem từ
          `sm`), và hai mép trên/dưới tan vào nền bằng mặt nạ gradient dọc —
          không cạnh thẳng nào của tấm ảnh lộ ra, nên ảnh đọc như bầu trời
          của hero chứ không như một tấm ảnh dán vào.

          Bố cục trước (dải 26rem × 17.5rem neo đáy, lệch phải, mặt nạ
          ê-líp) sinh ra để né dải kính năm số liệu; dải số ấy bị bỏ hẳn
          chiều 2026-12-07 mà phép neo đáy còn ở lại, nên đĩa thiên hà bị
          bỏ lửng ở phần dưới hero, tách hẳn khỏi khối chữ — Linh báo từ
          ảnh chụp điện thoại "ảnh đang lơ lửng ở giữa". Đưa dải vào luồng
          thì chiều cao hero do nội dung quyết định: hết khoảng chết phía
          trên lẫn phía dưới dải ở mọi bề ngang dưới lg.

          Chiều cao dải vẫn là con số ĐƯỢC TÍNH từ tệp gốc 1760×576, tỉ lệ
          3,06:1: hệ số phóng trên DPR 3 bằng `3 × chiều_cao_CSS / 576`,
          tức 13rem (208px) cho hệ số 1,08 — gần như không phóng; ở `sm`
          dải 15rem trên DPR 2 cần 480 điểm ảnh thật, dưới 576, nên còn
          được thu nhỏ. Muốn dải cao hơn mà vẫn nét thì phải có tệp gốc
          cao hơn; đổi số ở đây mà không đổi tệp là mua lại vết mờ cũ.

          `object-[66%_center]` giữ nguyên: lõi đĩa trong tệp gốc nằm ở
          ~66–70% bề ngang (đo trực tiếp trên tệp 1760×576), và ở dải tràn
          ngang thì `object-cover` khớp theo chiều cao nên cửa sổ nhìn
          thấy luôn chứa trọn đĩa theo chiều dọc.

          ## `sizes` — cái bẫy đã suýt làm hỏng cả phép tính trên

          `sizes="100vw"` là SAI ở đây, và sai lặng lẽ. Nó khai với trình duyệt
          rằng ảnh rộng bằng khung nhìn, nên ở 390px × DPR 2 trình duyệt xin
          780px và Next trả về tệp 828×271. Nhưng `object-cover` khớp theo CHIỀU
          CAO: 271px ấy phải phủ 416 điểm ảnh thật (208 CSS px × DPR 2), tức
          phóng 1,54 lần — trên DPR 3 là 2,3 lần. Đo bằng `img.currentSrc` mới
          thấy; nhìn ảnh chụp màn hình DPR 2 thì không, vì bản thân thiên hà đã
          mềm sẵn.

          Con số đúng suy ra từ chiều cao, không từ bề ngang: cần
          `3,06 × 208 ≈ 637` CSS px bề ngang ảnh. Khai 900px thì ở DPR 2 trình
          duyệt xin 1800 và nhận đúng tệp gốc 1760 — dư điểm ảnh theo cả hai
          chiều.

          Mặt nạ gradient dọc tính theo % chiều cao của chính dải nên hình
          học không đổi theo bề ngang màn hình — khác hẳn mặt nạ ê-líp theo
          rem của bố cục cũ, thứ từng hở mép ở 768px thành một hình chữ
          nhật sáng hơn nền, đúng thứ mặt nạ sinh ra để xoá.

          ## Mặt nạ, không phải viền

          Một khối ảnh chữ nhật đặt giữa nền vũ trụ để lộ cạnh thẳng thì đọc
          ra như ảnh dán vào chứ không như bầu trời. Mặt nạ gradient dọc làm
          ảnh tan hết TRƯỚC khi chạm mép trên và mép dưới của dải; hai mép
          ngang còn lại là vùng trời tối của chính tấm ảnh (độ sáng trung
          bình ~6–9/255 ở hai decile ngoài cùng, đo trên tệp gốc) nên hoà
          vào nền vũ trụ mà không cần mặt nạ.

          ## Lớp phủ gradient chỉ còn từ lg

          Nó sinh ra để cứu chữ trắng nằm ĐÈ lên ảnh. Dưới lg chữ không còn nằm
          trên ảnh, mà một gradient dọc bên trong dải thì tự nó vẽ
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
      <div
        aria-hidden
        className="pointer-events-none relative order-2 mt-6 h-52 w-full [mask-image:linear-gradient(to_bottom,transparent,black_16%,black_84%,transparent)] sm:mt-8 sm:h-60 lg:absolute lg:inset-0 lg:mt-0 lg:h-auto lg:w-auto lg:[mask-image:none]"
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
          nói "còn nữa" mạnh hơn bất kỳ mũi tên cuộn nào. Từ 2026-12-08
          trần đó chỉ còn áp ở lg: dưới lg dải thiên hà nằm trong luồng
          ngay dưới khối này nên hero cao theo nội dung, và một min-height
          ép sẵn chỉ tổ chèn khoảng chết giữa khối chữ và dải.

          Đệm dưới: dưới lg là 0 — dải thiên hà trong luồng nối tiếp ngay
          dưới khối chữ, khoảng cách do `mt-6`/`sm:mt-8` của dải quyết
          định; ở lg giữ pb-3. Các đời đệm cũ (pb-14, pb-6, pb-[15rem])
          đều để chừa chỗ cho một lớp absolute đã không còn: StatsBand
          -mt-10, rồi dải thiên hà neo đáy. Khối ngay dưới cũng đã đổi từ
          `section-gap` (5rem) xuống `mt-10`, vì hai khoảng trống cộng lại
          tạo ra dải trống rộng nhất trang đúng ở chỗ cần liền mạch nhất.

          Cột phải 28rem → 36rem, tức thiên hà rộng thêm chừng 29%. */}
      <div className="container-page relative z-10 grid items-center gap-8 pt-10 pb-0 text-star lg:min-h-[min(70svh,42rem)] lg:grid-cols-[minmax(0,1fr)_30rem] lg:gap-12 lg:pt-12 lg:pb-3">
        {/* `relative z-10` là bắt buộc, không phải trang trí.

            Ở `lg` thiên hà là một lớp `absolute` phủ kín hero, và trong CSS
            phần tử đã định vị luôn vẽ SAU phần tử tĩnh bất kể thứ tự trong
            DOM. Bỏ z-10 ở đây thì thiên hà nằm đè lên tiêu đề và ô tìm kiếm.
            Đúng cái bẫy đã ghi trong docs/design-system.md, mục "Ba cái bẫy
            CSS đã cắn thật". (Dưới lg dải nằm trong luồng, không chồng lên
            khối chữ, nhưng z-10 giữ chung cho cả hai chế độ.) */}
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
