# VirtualSky — ghi công và giấy phép

Thư mục này chứa bản sao **tự host** của VirtualSky, planetarium chạy trên
trình duyệt, phục vụ trang `/night-sky` ("Mô phỏng bầu trời") của Sciencepedia.

- Tác giả: **Stuart Lowe**, khởi tạo tại **Las Cumbres Observatory (LCO)**
  — "(c) Stuart Lowe, Las Cumbres Observatory Global Telescope" (theo dòng
  bản quyền ở đầu tệp `virtualsky.js`).
- Mã nguồn gốc: https://github.com/slowe/VirtualSky
  Bản sao này lấy từ commit `271c801d6504d1c478bc0c64dce4938399749c69`
  (2023-10-31), phiên bản engine 0.7.7.
- Trang dự án: https://slowe.github.io/VirtualSky/ — dự án ghi rõ VirtualSky
  được cung cấp **miễn phí cho mục đích giáo dục và phi lợi nhuận** và được
  thiết kế để nhúng vào các website khác. Sciencepedia là nền tảng giáo dục
  phi lợi nhuận, dùng đúng phạm vi đó và ghi công tại chân trang công cụ.

## Vì sao chỉ gồm các tệp này

Chỉ các tệp *runtime* được đưa vào:

- `virtualsky.js`, `stuquery.min.js` (thư viện phụ trợ stuQuery),
  `virtualsky-planets.js` (plugin lịch thiên văn hành tinh);
- dữ liệu engine tự nạp theo đường dẫn tương đối với vị trí của
  `virtualsky.js`: `stars.json`, `lines_latin.json`, `boundaries.json`,
  `showers.json`, `galaxy.json`;
- `lang/en.json` (nguyên bản) và `lang/vi.json` (bản dịch tiếng Việt của
  Sciencepedia: tên 88 chòm sao, hành tinh và các chuỗi giao diện trong
  canvas — tên riêng của sao giữ nguyên như bản gốc).
- `milkyway-eso.jpg` — KHÔNG phải của VirtualSky: ảnh toàn cảnh Ngân Hà
  của ESO dùng cho chế độ nền "Thực tế" (xem mục riêng ở dưới).
  `milkyway-eso-sm.jpg` là bản nhẹ suy ra từ chính tệp này cho khung
  vẽ đầu tiên (xem mục "Bản nhẹ của ảnh toàn cảnh" ở dưới).

Không đưa vào: thư mục `geo/` (~8,4 MB tệp tra cứu địa danh của tính năng
tìm nơi quan sát tích sẵn — Sciencepedia dùng danh mục thành phố riêng trong
`src/lib/night-sky/locations.ts`), các bản engine cũ trong `old/`, tệp kiểm
thử, trang ví dụ và `excanvas.min.js` (chỉ cho Internet Explorer).

## Sửa đổi so với bản gốc

- `lang/vi.json` là tệp mới do Sciencepedia viết.
- **Phase 2 (2026-10-28):** `VirtualSky.prototype.toggleInfoBox` trong
  `virtualsky.js` được thêm một dòng `return this;` ở đầu hàm (có chú thích
  tại chỗ) để vô hiệu hoá hộp thông tin tích sẵn của engine — thông tin
  thiên thể do panel của Sciencepedia hiển thị. Đây là sửa đổi mã engine
  duy nhất; cấu hình của Sciencepedia vốn không truyền tuỳ chọn `objects`
  nên hộp đó cũng không bao giờ có nội dung, dòng `return` chỉ chốt chặn
  để bản nâng cấp engine sau này không vô tình bật lại nó (kèm theo các
  request tra cứu ra ngoài mà Sciencepedia không cho phép).
- **2026-10-29 (PATCH-SCIENCEPEDIA-2):** phép chiếu `stereo` trong
  `virtualsky.js` vốn vẽ theo phương vị/độ cao với hệ số cố định
  `f = 0.42` và *không hề đọc `fov`* — gọi `setFOV` chỉ đổi con số, hình
  không đổi (đây là lý do tính năng thu phóng của trang từng "đổi số mà
  không zoom"). Hai chỗ `var f = 0.42;` trong khối `'stereo'` (ở
  `azel2xy` và hàm ngược `xy2azel`) được đổi thành hệ số suy ra từ
  `this.fov`: `0.42 * 30 / this.fov` (kèm fallback 0.42 khi `fov` không
  hợp lệ). Ở `fov = 30` (mặc định) hình vẽ y hệt bản gốc; `fov` nhỏ/lớn
  hơn cho thu/phóng thật, và vì hàm ngược dùng cùng hệ số nên kéo, click
  chọn và toạ độ con trỏ vẫn nhất quán. Ngoài khối `'stereo'` không chỗ
  nào bị đụng.

- **2026-10-29 (PATCH-SCIENCEPEDIA-3):** `VirtualSky.prototype.setWH`
  gán buffer canvas theo `devicePixelRatio` (tối đa 2) và đặt
  `ctx.setTransform(dpr, …)` ngay trong `setWH` (sau khi gán width,
  vì gán width reset trạng thái ngữ cảnh). Bản gốc gán buffer bằng
  điểm CSS nên trên màn hình retina/điện thoại hình bị phóng mờ.
  Toạ độ vẽ vẫn là điểm CSS (`wide`/`tall` không đổi), toạ độ chuột
  của engine vốn tính theo `pageX` nên không lệch; ảnh chụp của trang
  dùng đúng buffer nên nét theo.
  *Sửa tiếp cùng ngày:* bản vá đầu đặt hệ số qua `this.ctx`, nhưng lần
  gọi `setWH` đầu tiên chạy trong constructor *trước* khi `this.ctx`
  được gán nên hệ số bị bỏ qua — trên điện thoại bầu trời chỉ vẽ vào
  một góc bộ đệm và kéo là chồng hình (Linh báo 2026-10-29; máy tính
  kiểm tra có DPR 1 nên không lộ). Nay `setWH` lấy ngữ cảnh thẳng từ
  canvas (`this.c.getContext('2d')`, cùng một đối tượng) nên hệ số
  được áp ngay từ lần dựng đầu tiên.
- **2026-10-29 (PATCH-SCIENCEPEDIA-4):** khối tạo nút trợ giúp `?`
  (`_btn_help`) trong `draw()` vốn chạy vô điều kiện ở góc trên-phải
  canvas, đè lên nút toàn màn hình của trang. Nay khối đó chỉ chạy
  khi tuỳ chọn `showhelp` bật — Sciencepedia không bật `showhelp`
  (trang đã có dòng hướng dẫn riêng), nên nút không còn xuất hiện.
- **2026-10-29 (PATCH-SCIENCEPEDIA-5):** `VirtualSky.prototype.fontsize`
  hạ một bậc cỡ chữ cho khung hẹp: cạnh nhỏ nhất của khung < 500 px
  dùng 11 px (bản gốc 12 px), < 600 px dùng 13 px (bản gốc 14 px);
  từ 600 px trở lên giữ nguyên như gốc. Trên điện thoại (~360 px),
  nhãn 12 px quá to so với khoảng cách giữa các điểm neo chòm sao ở
  vùng dày như Nhân Mã – Thiên Yết nên đè lên nhau (Linh báo
  2026-10-29). `fontsize()` là điểm nghẽn duy nhất của mọi chữ
  engine vẽ (nhãn chòm sao, hành tinh, điểm phương hướng, ghi công)
  nên sửa ở đây là đồng đều, và vì nó đọc kích thước sống nên tự
  đúng lại khi xoay máy hay vào toàn màn hình.

- **2026-10-29 (PATCH-SCIENCEPEDIA-6):** `VirtualSky.prototype.drawPlanet`
  vẽ lại các thiên thể có bề mặt: bản gốc vẽ Mặt Trời, Mặt Trăng và
  mọi hành tinh cùng một kiểu chấm tròn đặc vài pixel — Mặt Trời
  trông như một ngôi sao, Sao Thổ không có vành (Linh báo kèm ảnh
  tham chiếu TheSkyLive 2026-10-29). Bản vá: Mặt Trời là đĩa sáng
  có quầng; Mặt Trăng có pha thật (hình học từ kinh độ hoàng đạo
  của Mặt Trời/Mặt Trăng của chính engine + vị trí Mặt Trời chiếu
  lên màn hình, qua helper mới `drawMoonPhase`); Sao Thổ có vành
  elip nghiêng cố định vẽ hai nửa trước/sau đĩa (helper
  `drawSaturnRing` — góc nghiêng là quy ước trình bày, vành chỉ là
  ký hiệu nhận diện, không phải dữ kiện đo); Sao Mộc có hai dải
  ngang; Sao Kim có quầng mờ; mọi hành tinh có bán kính tối thiểu
  lớn dần theo mức phóng to. Kích thước đĩa là phóng đại trình bày
  (đĩa thật chỉ vài giây cung) nhưng vị trí, màu và pha Mặt Trăng
  lấy từ dữ kiện của engine. Chế độ âm bản (in ấn) và chế độ chỉ
  hiện nhãn giữ nguyên cách vẽ gốc.

- **2026-10-29 (PATCH-SCIENCEPEDIA-7):** phép chiếu `stereo` —
  mở khóa kéo dọc. Bản gốc gán cứng độ cao tâm phép chiếu
  `sinel1 = 0, cosel1 = 1` (tâm nhìn chết ở đường chân trời) và cả
  hai handler kéo (chuột + cảm ứng) chỉ cập nhật `az_off`, bỏ qua
  hoàn toàn thành phần dọc — người đọc kéo lên/xuống không có gì
  xảy ra (Linh báo 2026-10-29). Công thức lập thể vốn đã viết tổng
  quát theo (sinel1, cosel1) ở cả `azel2xy` lẫn `xy2azel`, nên bản
  vá chỉ cho hai hằng số đó đọc từ `this.el_off` mới (độ, khởi tạo
  0 trong constructor) và cộng `(y − y_trước)/4` vào `el_off` ở cả
  hai handler kéo, kẹp [−15, 85] — cùng tốc độ và kiểu nắm-kéo như
  trục ngang. Ở `el_off = 0` hình học trùng hệt bản gốc. Wrapper
  React đi kèm: tay cầm `setElevation/getElevation`, `focusRequest`
  mang thêm độ cao đích để thiên thể ở cao cũng vào giữa khung khi
  được chọn, và chế độ la bàn đặt `el_off` về 0 khi bật (khóa chân
  trời như thiết kế S3).
  Bổ sung cùng ngày — bù tâm khi zoom trong `setFOV`: phép chiếu
  neo `el_off` ở MÉP DƯỚI của canvas, nên độ cao tại tâm khung là
  `el_off + 2·atan(0.25/f)` với `f = 0.42·30/fov`; giữ nguyên
  `el_off` trong lúc zoom sẽ kéo tâm khung tụt hàng chục độ (Sao
  Thổ đã vào giữa khung ở 65° bị chiếu lên −254 px sau khi zoom
  30°→11° — QA bản xem trước 2026-10-29). `setFOV` nay dịch
  `el_off` đúng bằng phần thay đổi của độ lệch tâm (kẹp [−15, 85])
  nên zoom — nút bấm, con lăn, pinch đều qua `setFOV` — giữ
  nguyên hướng tâm khung. Kiểm chứng số học: Sao Thổ ở đúng pixel
  giữa khung cả trước và sau khi zoom.

- **2026-10-29 (PATCH-SCIENCEPEDIA-8):** `drawPlanets` — bỏ cổng
  cấp sao cho hành tinh. Bản gốc chỉ vẽ hành tinh khi
  `mag < this.magnitude` (giới hạn 5, vốn là giới hạn cho SAO):
  Sao Hải Vương (cấp ~7,9) không bao giờ được vẽ — không đĩa,
  không nhãn — và Sao Thiên Vương (cấp ~5,3–5,9) cũng bị ẩn gần
  như luôn, trong khi catalog/tìm kiếm/panel của trang vẫn tính
  và giới thiệu chúng; người đọc bấm vào tên hành tinh, khung
  xoay tới, và không thấy gì (Linh báo với Sao Hải Vương
  2026-10-29). Bản vá: hành tinh luôn vẽ khi ở trên chân trời
  (vòng quỹ đạo giữ nguyên cổng cũ); hành tinh mờ hơn mắt thường
  (mag > 6) được thêm một vòng tròn tìm mảnh bao quanh đĩa trong
  `drawPlanet` để đọc là "đã đánh dấu cho bạn" thay vì "thấy bằng
  mắt thường" — panel thông tin vẫn chấm mức nhìn thấy như cũ.

## PATCH-SCIENCEPEDIA-9 — tương phản nhãn, độ sáng sao, quầng sáng thiên thể (redesign 2026-12-03)

Bản redesign giao diện (mockup Linh duyệt 2026-12-03) yêu cầu bầu trời
đọc rõ hơn mà không đổi dữ liệu thiên văn:

- **Nhãn chòm sao**: bản gốc vẽ nhãn và đường nối bằng cùng một màu
  tím nhạt (`rgba(180,180,255,0.8)`, nét 0,75px) nên cả hai đều chìm.
  Nay ở chế độ màn hình (không phải negative/in ấn): đường nối dùng
  `rgba(168,199,255,0.85)` với nét tối thiểu 1,1px; nhãn dùng gần
  trắng `rgba(233,241,255,0.97)` kèm bóng tối mảnh sau chữ
  (shadowBlur 4, `rgba(2,6,18,0.9)`) — phần "+20% tương phản" của
  bản redesign.
- **Mọi nhãn còn lại** (hành tinh, sao sáng, Mặt Trời, Mặt Trăng) đều
  đi qua `drawLabel`: cùng một quầng tối nhẹ (shadowBlur 3) để chữ
  không chìm trên nền trời sáng (ban ngày, hoàng hôn).
- **Sao sáng hơn ~15%**: trong `drawStars`, bán kính chấm sao nhân
  1,15 ở chế độ màn hình — diện tích chấm tăng ~32% nên mắt đọc là
  sáng hơn; cấp sao giới hạn và vị trí không đổi.
- **Quầng sáng hành tinh**: trong nhánh vẽ đẹp của PATCH-6, mỗi hành
  tinh (trừ Sao Kim đã có quầng riêng ở PATCH-6) được phủ một quầng
  radial mềm theo đúng màu trình bày của nó (alpha 0,28 → 0, bán
  kính 2,6 lần đĩa) trước khi vẽ đĩa/vành; Mặt Trăng thêm quầng lạnh
  `rgba(190,205,235,0.30)` quanh đĩa. Mặt Trời giữ quầng của
  PATCH-6. Chỉ là trình bày — vị trí, kích thước đĩa và pha trăng
  không đổi.

## PATCH-SCIENCEPEDIA-10 — chế độ nền ảnh thật + ảnh toàn cảnh Ngân Hà ESO (2026-12-03)

Chế độ xem "Thực tế" (mockup Linh duyệt 2026-12-03) đắp một ảnh chụp
thật của bầu trời dưới lớp vẽ của engine:

- **Ảnh:** `milkyway-eso.jpg` — ảnh toàn cảnh 360° toàn thiên cầu
  (equirectangular, hệ toạ độ thiên hà) **eso0932a** của **ESO**, chụp
  bởi **S. Brunier**, giấy phép **CC BY 4.0**; bản ở đây thu về
  3840×1920 (~2,3 MB) từ bản gốc 6000×3000. Ghi công hiện ngay ở góc
  khung trời mỗi khi chế độ bật, đúng điều kiện của giấy phép. Ảnh
  chỉ tải khi người đọc bật chế độ Thực tế lần đầu; chế độ Sơ đồ
  (mặc định) không tải byte nào của ảnh.
- **Bản vá engine:** cờ mới `photoMode` (mặc định `false`, truyền
  được qua cấu hình, có setter `VirtualSky.prototype.setPhotoMode`).
  Khi bật, `drawImmediate` bỏ qua hai lớp tô nền — hình chữ nhật nền
  trời đặc ở đầu hàm và lớp gradient khí quyển (`hasGradient`) —
  để canvas trong suốt ở nơi engine không vẽ gì; sao, đường nối chòm
  sao, nhãn và hành tinh vẫn vẽ nguyên trên nền ảnh. Ngoài hai điểm
  đó engine không đổi hành vi nào khác (điểm dưới chân trời vốn đã
  bị `isVisible` cắt ở phép chiếu stereo nên vùng dưới chân trời của
  lớp ảnh — vốn tự che bằng nền gần đen — không bị sao engine vẽ đè).
- **Phía trang:** lớp WebGL `src/components/night-sky/photo-layer.tsx`
  chiếu lại ảnh theo nơi/giờ/hướng nhìn bằng đúng phép chiếu lập thể
  của engine (hình học ở `src/lib/night-sky/photo-projection.ts`, có
  kiểm thử); không một request nào ra ngoài origin của Sciencepedia.

## PATCH-SCIENCEPEDIA-11 — lọc nhãn chòm sao trên màn hình hẹp (2026-12-07)

Engine vẽ nhãn tên cho mọi chòm sao lọt vào khung và không né chồng
nhau — ở bề ngang điện thoại các nhãn đè nhau, không đọc được (Linh
báo 2026-12-04; mockup giảm nhãn đã duyệt cùng ngày). Điều kiện vẽ
nhãn trong `drawConstellationLines` được thêm một vế: nếu thuộc tính
`labelfilter` của instance được đặt (mảng viết tắt IAU), chỉ chòm có
viết tắt trong mảng mới được in nhãn. Đường kẻ chòm sao không đổi.

Phía trang (`sky-canvas.tsx`) đặt `labelfilter` =
`PROMINENT_CONSTELLATION_LABELS` (12 hoàng đạo + 14 chòm lớn quen
thuộc, `src/lib/night-sky/label-filter.ts`) khi khung hẹp dưới
640px, và gỡ (null) ở khung rộng. Không đặt thuộc tính thì hành vi y
hệt bản gốc.

## PATCH-SCIENCEPEDIA-12 — typography nhãn trong canvas (2026-12-08)

Lớp chữ của engine bị chê là "cũ" so với nền trời ảnh thật (bản phê
bình thiết kế Top 10, mục 8): mọi nhãn cùng một độ đậm regular, cỡ
chữ theo thang gốc, font kế thừa mơ hồ từ CSS của trang. Bản vá đưa
typography về một điểm nghẽn duy nhất là `setFont` — mọi lô nhãn
(chòm sao, hành tinh/sao qua `drawLabel`, mưa sao băng, điểm phương
hướng) đều đi qua nó:

- Hai tuỳ chọn instance mới: `labelfont` (stack font tường minh;
  null = kế thừa như bản gốc) và `labelscale` (hệ số nhân cỡ chữ,
  mặc định 1). Hàm mới `labelsize()` = `fontsize()` × `labelscale`
  (làm tròn, sàn 9px) — `fontsize()` gốc giữ nguyên vì nó còn là
  thước đo bố cục (vị trí ghi công, cỡ chữ container), nhân ở đó sẽ
  tự khuếch đại qua vòng lặp đọc-lại-cỡ-container.
- `setFont(weight)` nhận thêm độ đậm: nhãn thiên thể (`drawLabel`)
  semibold 600; tên chòm sao medium 500 kèm `letterSpacing` 0,35px
  (chỉ nơi hỗ trợ thuộc tính này; `setFont` luôn đặt lại 0px để
  khoảng giãn không rò sang nhãn khác); nhãn mưa sao băng 600.
- Phía trang (`sky-canvas.tsx`) truyền `labelfont` = stack Inter/
  system và `labelscale` = 1,15 qua hai hằng số
  `SKY_LABEL_FONT_FAMILY` / `SKY_LABEL_SIZE_SCALE` — đổi chữ trong
  khung trời là đổi hai hằng số đó, không sửa rải rác trong engine.

## PATCH-SCIENCEPEDIA-13 — điểm phát xạ mưa sao băng trên khung (2026-12-08)

Engine đã có sẵn `meteorshowers` + `showers.json` (dữ liệu IMO) nhưng
trang chưa từng bật; bản vá chuẩn bị đường cho trang bật tính năng
(Top 10, mục 7):

- Hai tuỳ chọn instance mới: `showerfilter` (mảng mã IAU được vẽ;
  null = vẽ tất cả như bản gốc) và `showerlabelprefix` (tiền tố
  nhãn, trang đặt "Điểm phát xạ " / "Radiant · " theo ngôn ngữ).
  Trang chỉ bật 8 trận lớn — tệp dữ liệu còn nhiều trận nhỏ mà tên
  chưa được Việt hoá, vẽ hết sẽ rối khung và lệch giọng trang.
- Sửa lỗi mùa vắt qua năm mới ở `drawMeteorShowers`: bản gốc chỉ
  dời mốc bắt đầu về năm trước khi đồng hồ ở đầu năm, nên một trận
  có cửa sổ qua giao thừa (Quadrantids 30/12 → 10/1) biến mất đúng
  hai ngày cuối tháng 12. Bản vá dời mốc kết thúc sang năm sau
  trong đúng trường hợp còn lại. Phía trang (`lib/night-sky/
  showers.ts`) liệt kê mùa theo năm bắt đầu — hai phía cho cùng
  một đáp án, kể cả ở những ngày cuối tháng 12.
- Dấu điểm phát xạ: màu mặc định trong bảng màu đổi từ xanh lá
  `rgba(100,255,100,0.8)` sang vàng `rgba(255,216,77,0.9)` (bảng
  in/âm bản giữ nguyên đen); thêm vòng tròn r=7 bao quanh chấm r=2
  để dấu đọc như một điểm ngắm thay vì một ngôi sao nữa; nhãn có
  quầng tối như nhãn thiên thể của PATCH-SCIENCEPEDIA-9.

## PATCH-SCIENCEPEDIA-14 — nhãn chòm sao trên đĩa thiên thể + Mặt Trăng đọc được ở pha mỏng (2026-12-11)

Linh báo kèm ảnh (Hà Nội, 13:16, lưỡi liềm sáng 4%): chữ "Nhân Mã"
bị đĩa Mặt Trăng che khuyết giữa ("Nhâ…ã") và "không thấy mặt trăng
đâu" — đĩa Trăng là một vòng xám phẳng chìm vào trời ban ngày, nhãn
"Mặt Trăng" xám mờ một nửa.

- **Thứ tự vẽ:** `drawConstellationLines` nhận thêm tham số `part`
  ("lines" / "labels"; không truyền = hành vi gốc vẽ cả hai).
  `drawImmediate` chạy đường nối trước hành tinh như cũ, còn nhãn
  tên chòm sao chạy **sau** `drawPlanets` — đĩa Mặt Trời/Mặt
  Trăng/hành tinh không bao giờ ăn mất giữa một cái tên nữa. Đường
  nối vẫn nằm dưới đĩa như thật.
- **Đĩa Mặt Trăng:** hình học pha giữ nguyên tuyệt đối (kinh độ
  hoàng đạo của engine, lưỡi liềm 4% vẫn là 4%). Chỉ đổi độ đọc:
  mặt tối từ xám đặc `#454f66` thành gradient earthshine (`rgba(74,88,116,0.92)` →
  `rgba(46,58,86,0.95)`) tách khỏi trời sáng mà vẫn đọc là mặt
  Trăng trong bóng tối; phần sáng trắng kèm quầng sáng mềm
  (shadowBlur 0,55·r) và nét viền trắng để lưỡi liềm mỏng 1–2 px
  vẫn bắt mắt; thêm vài vệt biển (maria) mờ trình bày — không
  phải bản đồ Mặt Trăng — để đĩa không trông như quả cầu phẳng; thêm
  viền sáng mảnh quanh toàn bộ mép đĩa
  (`rgba(235,242,252,0.65)`) cho ranh giới đĩa đọc được ở mọi nền
  trời.
- **Nhãn "Mặt Trăng":** từ xám `rgb(150,150,150)` của bảng màu gốc
  sang gần trắng `#eef3fb` và đẩy ra xa đĩa thêm 3 px.

## Bản nhẹ của ảnh toàn cảnh — `milkyway-eso-sm.jpg` (Major #5, 2026-12-09)

- `milkyway-eso-sm.jpg` là bản THU NHỎ suy ra từ chính `milkyway-eso.jpg`
  ở trên (cùng ảnh eso0932a, ESO/S. Brunier, CC BY 4.0): 2048×1024
  (giữ đúng tỉ lệ equirectangular 2:1), JPEG chất lượng 90 (mozjpeg),
  468.534 byte so với 2.372.806 byte của bản đầy đủ — tệp gốc KHÔNG
  bị sửa. Sinh bằng sharp từ bản đầy đủ trong repo.
- Cách dùng (`src/components/night-sky/photo-layer.tsx`): khung đầu
  tiên của chế độ Thực tế nạp bản nhẹ; bản đầy đủ được tải sau lúc
  rảnh (`requestIdleCallback`, dự phòng `setTimeout`) và tráo vào
  đúng texture WebGL đang dùng. Phép chiếu và hình học không đổi —
  chỉ độ phân giải của texture tăng lên khi bản đầy đủ về.

## astronomy-engine — thư viện tính toán thiên văn (Phase 2)

Cùng thư mục này chứa `astronomy.browser.js`: bản dựng trình duyệt của
**astronomy-engine 2.1.19** (Don Cross — cosinekitty), thư viện tính vị
trí Mặt Trời, Mặt Trăng và các hành tinh, giờ mọc/lặn và pha trăng ngay
trong trình duyệt.

- Nguồn: gói npm chính thức `astronomy-engine@2.1.19`,
  https://registry.npmjs.org/astronomy-engine/-/astronomy-engine-2.1.19.tgz
  (dự án gốc: https://github.com/cosinekitty/astronomy).
- Giấy phép: **MIT** — bản đầy đủ ở `astronomy-engine.LICENSE.txt` cùng
  thư mục (gói npm không kèm tệp LICENSE riêng; văn bản giấy phép lấy từ
  phần đầu `@preserve` của mã nguồn, và cũng được giữ nguyên trong chính
  tệp `astronomy.browser.js`).
- Chỉ tệp bản dựng trình duyệt được vendor; mã nguồn còn lại của gói
  không đưa vào. Sciencepedia không sửa đổi tệp này — mọi lời gọi đi qua
  lớp bọc có kiểu trong `src/lib/night-sky/astro.ts`.
