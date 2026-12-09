# Checklist QA thiết bị thật theo từng đợt phát hành

> **Vì sao checklist này tồn tại:** harness quét render trong sandbox
> (`~/workspace/qa-sweep/`, xem bản quét 2026-12-08) chỉ đo được layout
> trong Chromium mô phỏng. Nó **không** kiểm chứng được hành vi trên
> thiết bị thật: cuộn của Safari iOS (gồm cách xử lý `overflow-x: clip`),
> cảm giác cử chỉ (orbit / pinch / chạm chọn), canvas nạp dữ liệu thật
> từ R2, hiệu năng GPU thật, vùng an toàn (safe-area) và thanh địa chỉ
> di động thu/phóng. Những mục đó chỉ kết luận được trên phần cứng thật.
>
> **Mọi ô trong tài liệu này đều để trống.** Không mục nào được
> tiền-đánh dấu đạt từ số đo harness. Người kiểm tự điền sau khi đã
> thao tác thật trên thiết bị.

## Cách dùng

- Chạy checklist này **mỗi đợt phát hành** có thay đổi chạm tới layout,
  viewer 3D, điều hướng hoặc chrome di động.
- Hai thiết bị đích cố định:
  1. **iPhone** — iOS hiện hành, Safari.
  2. **Android tầm trung** — Chrome (không dùng máy flagship để kết
     luận hiệu năng).
- Mỗi route: chỉ kiểm các mục được liệt kê cho route đó (mục không
  liên quan đã lược bỏ). Ghi `Đạt` / `Không đạt` / `Không áp dụng`
  riêng cho từng thiết bị; `Không đạt` phải kèm ghi chú mô tả + ảnh
  chụp màn hình nếu có thể.
- Route ghi **(partial trong harness)** là route harness chỉ đo được
  khung trang vì phụ thuộc tài nguyên ngoài sandbox — trên thiết bị
  thật phải kiểm thêm cả nội dung/tương tác thật. Route ghi
  **(sau đăng nhập)** cần tài khoản thật.

### Chú giải mã kiểm tra

| Mã | Nội dung kiểm |
|---|---|
| A | Không tràn ngang: trang không kéo ngang được, không phần tử nào bị cắt mất ở mép phải |
| B | Mục tiêu chạm: nút/chip/tab chính bấm trúng dễ dàng, không bấm nhầm mục kề (sàn thiết kế 44px) |
| C | Thanh tab dưới đáy + safe-area: tab bar không che nội dung cuối trang, đệm đúng vùng home indicator / gesture bar |
| D | Cử chỉ viewer: kéo 1 ngón để xoay (orbit), pinch để phóng/thu, chạm để chọn đối tượng; cử chỉ không bị trang cuộn giành mất |
| E | InfoSheet hai nấc: sheet dừng đúng nấc peek, kéo/vuốt lên mở nấc đầy đủ, kéo xuống thu về được |
| F | Chrome bầu trời đêm: panel công cụ + deck thời gian + sheet "Tối nay" không che phần trời tới mức không xem được; chip mốc giờ cuối cuộn tới được |
| G | Xoay ngang (landscape): layout không vỡ, viewer vẫn thao tác được, chrome không nuốt hết chiều cao 390px |
| H | Tablet: kiểm cả dọc 768×1024 và ngang 1024×768 — layout đổi chế độ đúng breakpoint, không còn là "điện thoại phóng to" bị lệch |

---

## Thiết bị 1 — iPhone / Safari

| Trường | Điền |
|---|---|
| Mẫu máy | |
| Phiên bản iOS | |
| Phiên bản Safari | |
| Ngày kiểm | |
| Người kiểm | |
| Đợt phát hành / commit production | |
| Kết luận chung (Đạt / Đạt có điều kiện / Không đạt) | |
| Chữ ký xác nhận | |

## Thiết bị 2 — Android tầm trung / Chrome

| Trường | Điền |
|---|---|
| Mẫu máy | |
| Phiên bản Android | |
| Phiên bản Chrome | |
| Ngày kiểm | |
| Người kiểm | |
| Đợt phát hành / commit production | |
| Kết luận chung (Đạt / Đạt có điều kiện / Không đạt) | |
| Chữ ký xác nhận | |

---

## Danh sách route và mục kiểm

Cột kết quả: `iPhone` và `Android` điền riêng. Cột "Mã kiểm" tra theo
bảng chú giải ở trên.

### Nhóm nội dung

| # | Route | Mã kiểm | iPhone | Android | Ghi chú |
|---|---|---|---|---|---|
| 1 | `/` (trang chủ) | A, B, C, G, H | | | Hero nền thiên hà sau chữ ở mọi bề ngang; rail "Tiếp tục khám phá" chỉ hiện khi có tiến độ thật |
| 2 | `/articles` | A, B, C, H | | | |
| 3 | `/articles/[slug]` | A, B, C, G, H | | | Bắt buộc chọn 1 bài **có khối mã (code block)** và 1 bài có bảng + ảnh: cột đọc không phình, thân bài không bị cắt ở mép phải (lỗi C1 của lượt quét 2026-12-08); khối "Khám phá tương tác" ở cuối bài bấm được |
| 4 | `/categories` | A, B, C, H | | | |
| 5 | `/categories/[slug]` | A, B, C, H | | | Kiểm cả nhánh có ảnh bìa và danh mục con |
| 6 | `/tags` | A, B, C, H | | | Kiểm với cloud thẻ đầy đủ (132 thẻ), không phải bản mẫu |
| 7 | `/tags/[slug]` | A, B, C, H | | | |
| 8 | `/search` | A, B, C, H | | | Cả hai trạng thái: có kết quả và rỗng; placeholder không bị cắt; trigger Bộ lọc / Sắp xếp có nhãn sau khi trang nạp xong |
| 9 | `/glossary` | A, B, C, H | | | Nút chữ cái nhảy mục bấm trúng; trang rất dài — cuộn không giật mất vị trí |
| 10 | `/glossary/[slug]` | A, B, C, H | | | |
| 11 | `/models` | A, B, C, H | | | |
| 12 | `/contact` | A, B, C, H | | | |
| 13 | `/privacy`, `/terms` (chung 1 template) | A, B, C, H | | | Link mục lục trên trang dài bấm trúng mục, không nhầm mục kề |
| 14 | Trang 404 (route không tồn tại bất kỳ) | A, B, C | | | |

### Nhóm công cụ và viewer

| # | Route | Mã kiểm | iPhone | Android | Ghi chú |
|---|---|---|---|---|---|
| 15 | `/tools` (mục lục Công cụ — mới) | A, B, C, G, H | | | Đủ 3 nhóm thế giới; mọi thẻ bấm tới đúng công cụ; tab "Công cụ" ở tab bar sáng khi đang ở trang này |
| 16 | `/micro-world` (hub) | A, B, C, G, H | | | Mô hình 3D nạp lười khi cuộn tới thẻ; thẻ có dự phòng khi ảnh tĩnh lỗi |
| 17 | `/micro-world/dna` | A, B, C, D, G, H | | | Trải nghiệm DNA tương tác: các trạng thái của trải nghiệm (xem mô hình, chuỗi bazơ, liên kết hydro) chuyển đúng; panel nằm dưới canvas, không che mô hình |
| 18 | `/micro-world/[type]` (các mô hình còn lại: kháng thể, nơ-ron, các loại tế bào…) | A, B, C, D, G, H | | | Kiểm tối thiểu 2 mô hình ngoài DNA; chạm chọn phần mô hình phản hồi đúng |
| 19 | `/animal-cell` | A, B, C, D, G, H | | | Chạm bào quan trên mô hình và trên hàng chip cho cùng kết quả; hàng chip 10 bào quan có dấu hiệu còn cuộn tiếp |
| 20 | `/periodic-table` | A, B, C, G, H | | | Điện thoại: chế độ danh sách nhóm; **tablet + điện thoại nằm ngang (≥640px): lưới đầy đủ** — hộp thoại nguyên tố mở từ cả hai chế độ, 3 tab không bị xén; khay so sánh: nút xoá đủ lớn để bấm |
| 21 | `/reaction-lab` (mới) | A, B, C, D, G, H | | | Bài học nước 5 bước đi hết được bằng chạm; sandbox 5 phản ứng: kéo/thả nguyên tử vào vùng phản ứng bằng cảm ứng, mô hình phân tử 3D cuối (vd H₂O) xoay/pinch được |
| 22 | `/earth-climate` | A, B, C, D, G, H | | | Kéo đồng hồ thời gian 1880–2100: địa cầu 3D và mọi biểu đồ đổi cùng lúc; **trên Safari iOS trang không kéo ngang được** (đối chứng lỗi H1 — bảng sr-only phình bề ngang tài liệu); tiêu đề trang không tự cắt |
| 23 | `/human-atlas` **(partial trong harness)** | A, B, C, D, G, H | | | Mô hình nạp thật từ R2: chạm chọn mảnh/cơ quan, thanh trượt "Tách lớp" kéo được bằng ngón tay, thời gian nạp mô hình chấp nhận được trên mạng di động |
| 24 | `/solar-system` | A, B, C, D, E, G, H | | | InfoSheet hai nấc; nút tạm dừng và slider tốc độ bấm/kéo trúng, không rơi vào canvas |
| 25 | `/night-sky` **(partial trong harness)** | A, B, C, D, E, F, G, H | | | Bầu trời thật dựng được; deck thời gian ở đáy + sheet "Tối nay" (đã gộp deck vào peek của sheet); lịch chọn ngày: sự kiện hiện trong ô ngày, chọn ngày bầu trời nhảy đúng ngày; xoay ngang: chrome không nuốt sân khấu |
| 26 | `/milky-way` | A, B, C, D, E, G, H | | | InfoSheet hai nấc; panel điều khiển không bị canvas đẩy khỏi tầm thao tác; dòng hướng dẫn hiển thị đúng bản cảm ứng (không còn chữ "chuột phải") |
| 27 | `/universe` | A, B, C, D, E, G, H | | | Như `/milky-way` |
| 28 | `/zoom` | A, B, C, D, G, H | | | Có khung chờ khi sân khấu đang nạp (không đen trống nhiều giây); vuốt hai ngón để zoom; nút chọn cấp độ bấm trúng |
| 29 | `/space-map` **(partial trong harness)** | A, B, C, D, G, H | | | Bản đồ HiPS/Aladin nạp thật: pinch/drag trên bản đồ không bị trang cuộn giành; trạng thái lỗi (nếu mất mạng) giữ khung và có "Thử lại" |
| 30 | `/earth-live` **(partial trong harness)** | A, B, C, G, H | | | Ảnh EPIC thật hiện đúng ngày của khung hình; trạng thái lỗi không khẳng định sai nguyên nhân |

### Nhóm xác thực và tài khoản

| # | Route | Mã kiểm | iPhone | Android | Ghi chú |
|---|---|---|---|---|---|
| 31 | `/login` | A, B, G, H | | | Form vừa 1 màn hình, bàn phím bật không che nút gửi; hàng nút OAuth bấm được (không kiểm được trong sandbox) |
| 32 | `/register` | A, B, G, H | | | Như `/login`; link pháp lý bấm trúng |
| 33 | `/forgot-password` | A, B, G, H | | | Link "Quên mật khẩu?" từ trang đăng nhập bấm trúng |
| 34 | `/reset-password` | A, B, G, H | | | Cả trạng thái link hợp lệ và hộp "liên kết không hợp lệ" khi thiếu token |
| 35 | `/profile` **(sau đăng nhập)** | A, B, C, G, H | | | Cần tài khoản thật; harness chỉ xác nhận được nhánh chưa đăng nhập (chuyển hướng về `/login`) |
| 36 | `/bookmarks` **(sau đăng nhập)** | A, B, C, G, H | | | Như `/profile` |
| 37 | `/admin/*` **(sau đăng nhập, role EDITOR trở lên)** | A, B, H | | | Không phải bề mặt công cộng; chỉ kiểm khi đợt phát hành có thay đổi chạm admin |

---

## Mục kiểm toàn cục (kiểm một lần mỗi thiết bị, không lặp theo route)

| # | Nội dung | iPhone | Android | Ghi chú |
|---|---|---|---|---|
| G1 | Cuộn Safari iOS / Chrome Android: không trang nào kéo ngang được khi vuốt chéo; thanh địa chỉ thu/phóng không làm layout nhảy | | | Đối chứng trực tiếp giới hạn của harness |
| G2 | Tab bar dưới đáy: hiện đúng 4 tab, tab active đúng ngữ cảnh (mọi route công cụ sáng tab Công cụ), biến mất trên các route xác thực | | | |
| G3 | Safe-area: nội dung cuối trang và nút bấm đáy không bị home indicator / gesture bar che trên cả hai máy | | | |
| G4 | Xoay máy giữa chừng (đang mở viewer/sheet thì xoay ngang ↔ dọc): trạng thái không mất, sheet/viewer không kẹt | | | Kiểm trên `/night-sky` và một trang mô hình vi mô |
| G5 | Mạng chậm (3G mô phỏng hoặc mạng thật yếu): trang viewer có trạng thái chờ rõ ràng, không sập layout khi asset R2 về chậm | | | |
| G6 | Font chữ: không trang nào vỡ chữ/tràn chữ tiếng Việt có dấu ở khổ 360px | | | Mượn máy Android 360px nếu có; nếu không, ghi "Không áp dụng" kèm lý do |

## Ký duyệt đợt phát hành

| Trường | Điền |
|---|---|
| Đợt phát hành (ngày + mô tả ngắn) | |
| Tổng số route Đạt / Không đạt (iPhone) | |
| Tổng số route Đạt / Không đạt (Android) | |
| Lỗi Không đạt phải chặn phát hành (liệt kê) | |
| Người duyệt cuối | |
| Ngày duyệt | |

---

*Tài liệu này đi cùng bản quét render 2026-12-08
(`sciencepedia-mobile-sweep-2026-12-08.md`) và audit UX di động
2026-12-09: harness lo phần đo layout lặp lại được trong sandbox,
checklist này lo phần chỉ thiết bị thật mới trả lời được. Cập nhật
danh sách route mỗi khi thêm route công cộng mới.*
