# Đặc tả cử chỉ của các sân khấu 3D

> **Tài liệu này mô tả những gì mã NGUỒN HIỆN TẠI thật sự làm**, không
> phải ý định thiết kế. Mọi con số dưới đây đọc trực tiếp từ các
> component cảnh 3D tại thời điểm viết (2026-12-09, sau Major #2 của
> kiểm toán UX di động — "một vỏ viewer dùng chung"). Khi đổi hành vi
> cử chỉ ở bất kỳ sân khấu nào, cập nhật tài liệu này trong cùng PR;
> test `src/components/tools/shell-kit.test.ts` khoá danh sách sân
> khấu thuộc vỏ chung và danh sách ngoại lệ khai trong §7.

## 1. Nguyên tắc chung

Mọi sân khấu 3D dựng trên React Three Fiber đều điều khiển camera
bằng `OrbitControls` (drei) với cùng một ngữ pháp cử chỉ:

| Cử chỉ | Hành động |
| --- | --- |
| Kéo một ngón / kéo chuột | Xoay quanh mục tiêu (`TOUCH.ROTATE`) |
| Chụm–xòe hai ngón | Đẩy/kéo camera (`TOUCH.DOLLY_PAN` cùng rê hai ngón) |
| Rê hai ngón | Trôi camera (pan) ở các sân khấu bật `enablePan` |
| Con lăn chuột | Đẩy/kéo camera (dolly) |

Các sân khấu khai `touches={{ ONE: THREE.TOUCH.ROTATE, TWO:
THREE.TOUCH.DOLLY_PAN }}` tường minh: Hệ Mặt Trời (cảnh chính + quả
cầu hành tinh), Dải Ngân Hà, Bản đồ vũ trụ. Các sân khấu không khai
riêng (Phòng thí nghiệm phản ứng, Khí hậu Trái Đất, trang mô hình)
dùng mặc định giống hệt của OrbitControls.

Khác biệt theo sân khấu chỉ nằm ở: pan bật hay tắt, khoảng cách
min/max, tốc độ, và tự xoay — liệt kê ở §2.

## 2. Cấu hình theo sân khấu

| Sân khấu | Pan | Khoảng cách | Ghi chú |
| --- | --- | --- | --- |
| Hệ Mặt Trời — cảnh chính (`solar/scene.tsx`) | Bật | 8 – 220 | `enableDamping` 0,06; góc cực tối đa 0,85π; chỉ gắn controls khi `interactive` |
| Hệ Mặt Trời — quả cầu trong bài viết (`solar/globe-scene.tsx`) | Bật | min(1,15; 0,9 × khoảng cách đặt ban đầu) – 7 | `zoomSpeed` 0,6; `rotateSpeed` 0,5 |
| Khí hậu Trái Đất (`climate/globe-scene.tsx`) | **Tắt** | 1,55 – `MAX_DISTANCE` của cảnh | `enableDamping` 0,08; `rotateSpeed`/`zoomSpeed` 0,55 |
| Phòng thí nghiệm phản ứng (`reaction-lab/lab-scene.tsx`) | **Tắt** | 4 – 11 | Tự xoay (`autoRotateSpeed` 0,55) khi không reduced-motion (xem §6) |
| Trang mô hình (`model-viewer/model-scene.tsx`) | Theo mặc định | Theo khung hình tính từ biên mô hình (`framing`) | `enableDamping` 0,08; chọn bộ phận thì camera bay tới (xem §3) |
| Dải Ngân Hà (`galaxy/galaxy-scene.tsx`) | Bật | 1,5 – 60 | `enableDamping` 0,06; `zoomSpeed` 0,8; `rotateSpeed` 0,55; `panSpeed` 0,7 |
| Bản đồ vũ trụ (`universe/universe-scene.tsx`) | Bật | 2 – 70 | `enableDamping` 0,06; `zoomSpeed` 0,8; `rotateSpeed` 0,5; `panSpeed` 0,7 |

## 3. Chạm chọn (tap-pick)

- **Hệ Mặt Trời:** bấm một thiên thể gọi `onSelect`; camera trượt về
  thiên thể qua `CenterTargetRig`. Bấm ra khoảng trống
  (`onPointerMissed`) bỏ chọn.
- **Trang mô hình:** bấm một bộ phận thì chọn bộ phận đó và camera
  bay tới khung của nó (`CameraRig`); chưa chọn gì và chưa tắt tự
  xoay thì mô hình tự xoay.
- **Bầu trời đêm (ngoại lệ, xem §7):** bấm chọn **không di chuyển
  camera**. Engine VirtualSky bắn `click` cả sau một cú kéo xoay
  trời, nên `night-sky/sky-canvas.tsx` tự lọc kéo: vị trí nhả lệch
  vị trí nhấn quá **7px** thì là kéo, không chọn. Việc khớp thiên
  thể làm trong không gian màn hình (`lib/night-sky/pick.ts`): thiên
  thể gần điểm bấm nhất trong bán kính **22px** thắng; thiên thể
  điểm (sao/hành tinh) thắng vùng chòm sao khi chồng nhau.

## 4. Thẻ thông tin di động — InfoSheet hai nấc

Thẻ vật thể đã chọn của Dải Ngân Hà, Bản đồ vũ trụ và Hệ Mặt Trời
sống trong `tools/info-sheet.tsx` dùng chung, chỉ hiện dưới `lg`:

- Đúng hai nấc: **peek 72px** (`h-[4.5rem]`) và **expanded 55dvh**
  (`h-[55dvh]`). Không có nấc half/full.
- Kéo tay cầm (pointer capture, vùng kéo `touch-none`) để chuyển
  nấc; kéo xuống quá peek thì đóng (bỏ chọn).
- Nội dung ở nấc expanded cuộn độc lập (`overflow-y-auto`); chuyển
  nấc tôn trọng reduced-motion qua hook dùng chung.

Bầu trời đêm giữ sheet riêng (đã gộp sàn thời gian vào peek, hai nấc
người dùng) — ngoại lệ ở §7.

## 5. Hành trình /zoom — đổi cấp bằng con lăn và vuốt hai ngón

Trang `/zoom` là hành trình đổi CẤP độ lớn, không phải một sân khấu
tự do:

- **Con lăn:** bắt ở pha capture trên khung và chặn không cho
  OrbitControls nhận (một cú cuộn không được vừa đổi cấp vừa đẩy
  camera). Cuộn tới = thu vào cấp nhỏ hơn. Ở cấp đầu/cuối, cuộn theo
  chiều không còn cấp thì **không** chặn — trang cuộn tiếp, người
  đọc không bị kẹt. Có khoá chống đà quán tính: một cú cuộn chỉ đổi
  đúng một cấp.
- **Vuốt hai ngón song song (di động):** đổi một cấp. Nhận diện ở
  `lib/zoom-swipe.ts`: trọng tâm hai ngón đi đủ **48px** theo chiều
  dọc trong tối đa **600ms**, đồng thời khoảng cách hai ngón thay
  đổi không quá max(**24px**, 20% khoảng cách ban đầu) — vượt thì
  đó là chụm/xòe (dolly của OrbitControls), không phải vuốt. Vuốt
  lên = thu vào, vuốt xuống = lùi ra. Cử chỉ chỉ "nghe trộm", không
  chặn sự kiện của OrbitControls cho tới khi được nhận diện.
- **Một ngón vẫn là xoay cảnh** ở cả bốn cảnh của hành trình — đó
  là lý do vuốt đổi cấp phải dùng hai ngón.

## 6. Reduced motion

Hook dùng chung `lib/hooks/use-prefers-reduced-motion.ts`. Hệ quả
đã gắn trong mã:

- Phòng thí nghiệm phản ứng: tắt `autoRotate` của camera.
- InfoSheet: chuyển nấc không hoạt hình.
- Khí hậu Trái Đất, /zoom, Dải Ngân Hà, Bản đồ vũ trụ: các chuyển
  động tự động/rig camera giảm theo hook này.

**Ngoại lệ có chủ đích:** quả cầu hành tinh trong bài viết
(`solar/planet-globe.tsx`) LUÔN mở ở trạng thái đang quay, kể cả
khi người dùng bật `prefers-reduced-motion` — quyết định của chủ
sản phẩm, đã ghi chú ngay trong mã nguồn. Người đọc vẫn dừng được
bằng nút tạm dừng trên thẻ.

## 7. Ngoại lệ khỏi vỏ chung (khai báo tường minh)

Ba bề mặt KHÔNG dùng `tools/shell-kit` và không theo hoàn toàn ngữ
pháp trên; test shell-kit khoá danh sách này — di trú một bề mặt
vào vỏ chung thì phải gỡ nó khỏi đây trong cùng PR:

1. **Bầu trời đêm** (`night-sky/`): engine VirtualSky (canvas 2D,
   không phải three.js). Kéo xoay trời bằng engine; chọn bằng lọc
   kéo 7px + khớp không gian màn hình (§3); sheet riêng hai nấc.
2. **Bản đồ bầu trời sâu** (`sky/sky-map.tsx`): trình xem Aladin
   Lite; cử chỉ là của Aladin (kéo rê, con lăn/chụm phóng to về
   điểm nhìn).
3. **Human Atlas** (`human-atlas/anatomy-scene.tsx`): OrbitControls
   của three.js thuần (không qua drei). Điểm riêng: ở mức zoom xa
   (tỉ lệ < 0,8) một ngón là XOAY, zoom gần thì một ngón chuyển
   thành PAN (`controls.touches.ONE` đổi theo mức zoom).
