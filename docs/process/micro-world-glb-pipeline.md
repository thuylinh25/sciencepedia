# Pipeline GLB Thế giới vi mô — thêm một mô hình từ bản clone sạch

> Kiểm toán kiến trúc 2026-12-14, mục **P1-5**. Trước tài liệu này, nén và
> đẩy GLB lên R2 là quy trình ngoài repo: khoá tên theo chỗ
> (`models/<id>.glb`), không `Cache-Control`, 7/32 mô hình mang
> `Content-Type: undefined` (đo HEAD 2026-12-14: hemoglobin, insulin,
> antibody, spike-protein, ribosome, atp-synthase, nucleosome). Quy trình dưới đây tái lập được từ clone;
> mọi hằng số nằm trong `sciencepedia/src/lib/glb-assets.ts`.

## Bức tranh toàn cảnh

```
GLB gốc (Sketchfab CC BY / CC0 / tự dựng)
  → nén Meshopt (gltfpack) + kiểm tên node
  → đặt vào sciencepedia/assets/models/<id>.glb   (thư mục dàn, không commit)
  → npm run models:budget                          (ngân sách dung lượng)
  → npm run assets:upload -- models                (chạy khô: xem khoá có dấu vân)
  → npm run assets:upload -- --write models        (đẩy lên R2 + kiểm công khai)
  → đăng ký khoá: MODEL_KEY_OVERRIDES + cell-types.json "model"
  → khai mô hình: MICRO_MODELS (+ cell-types.json nếu có trang chi tiết)
  → typecheck + test + kiểm trên trang thật
```

Thứ tự **đẩy tệp trước, đổi hằng số sau** là bắt buộc (cùng lệ human-atlas):
trang chỉ trỏ sang khoá mới khi tệp đã nằm trên R2 và kiểm công khai xong.

## 1. Chọn mô hình và giấy phép

- Chỉ mô hình có giấy phép mở rõ ràng (CC0, CC BY, CC BY-SA, public domain).
  Cái gì cần xin phép thì không làm.
- Ghi credit ngay từ đầu: tác giả, tiêu đề, giấy phép, URL gốc — vào trường
  `credit` của `src/lib/cell/cell-types.json` (hiển thị dưới khung 3D).
  CC BY-SA thì ghi rõ và giữ nguyên điều khoản chia sẻ tương tự.
- `id` mô hình là slug không dấu, khớp cả ba nơi: URL `/micro-world/<id>`,
  mục trong `MICRO_MODELS` (`src/lib/micro-world.ts`), tên tệp
  `assets/models/<id>.glb`.

## 2. Nén Meshopt

Viewer chỉ gắn **MeshoptDecoder** (bốn nơi nạp GLB: `part-model.tsx`,
`hub-card-scene.tsx`, `dna-model.tsx`, `dna-scene.tsx`). Hệ quả:

- **Được**: nén hình học Meshopt (`EXT_meshopt_compression`).
- **Không được**: Draco (không có DRACOLoader), texture KTX2/Basis
  (không có KTX2Loader) — tệp nén hai kiểu đó sẽ không mở được trên trang
  dù mở tốt trong công cụ kiểm tra.

Công cụ chuẩn là **gltfpack** (bộ meshoptimizer):

```bash
# Cài một lần (ngoài repo): tải bản phát hành từ
# https://github.com/zeux/meshoptimizer/releases — ghi phiên bản đã dùng
# vào mô tả PR để lần sau tái lập đúng.
gltfpack -i <id>-goc.glb -o sciencepedia/assets/models/<id>.glb -cc -kn
```

- `-cc` — nén Meshopt mạnh nhất (cả hình học lẫn animation).
- `-kn` — **giữ tên node**. Bắt buộc: `parts[].id` trong `cell-types.json`
  là tên node trong GLB; mất tên là bấm chọn phần lặng lẽ mất tác dụng.
- Mô hình quá nặng sau nén thì giảm đa giác có kiểm soát:
  thêm `-si <tỉ lệ giữ lại, vd 0.5>` và kiểm bằng mắt ở cỡ hiển thị thật
  trước khi chấp nhận. Ghi tỉ lệ đã dùng vào PR.
- Không dùng `-tc` (texture KTX2) vì lý do decoder ở trên. Texture lớn thì
  giảm kích thước ảnh nguồn trước khi đóng gói.

Sau nén, kiểm ba thứ trước khi đi tiếp:

1. Tên node còn nguyên (đối chiếu danh sách `parts[].id` dự kiến).
2. Mở được bằng một viewer glTF bất kỳ và đúng hướng/trục (Y-up).
3. Dung lượng đạt ngân sách (bước 3).

## 3. Ngân sách dung lượng

Chốt từ số đo thật 32 mô hình ngày 2026-12-14 (HEAD công khai trên R2):
tổng **24,63 MiB**, trung vị **551 KB**, trung bình **788 KB**, lớn nhất
plant-cell **3.392.100 B (~3,23 MiB)**; 7 mô hình trên 1 MiB, 2 trên
2 MiB, không mô hình nào trên 5 MiB. Hằng số trong `MODEL_BUDGET`
(`src/lib/glb-assets.ts`):

| Ngưỡng | Giá trị | Mức |
| --- | --- | --- |
| Mỗi mô hình — mục tiêu | ≤ 1 MiB (25/32 mô hình hiện tại đạt) | vượt = CẢNH, ghi lý do trong PR |
| Mỗi mô hình — trần cứng | 4 MiB | vượt = CHẶN, không đẩy lên được |
| Tổng kho — mục tiêu | ≤ 32 MiB | vượt = CẢNH |
| Tổng kho — trần cứng | 48 MiB | vượt = CHẶN |

```bash
cd sciencepedia
npm run models:budget              # tệp cục bộ trong assets/models/
npm run models:budget -- --remote  # kho đang chạy trên R2 (HEAD công khai,
                                   # kèm kiểm Content-Type/Cache-Control)
```

`--remote` không cần khoá R2. `--strict` biến cả CẢNH thành lỗi (dùng khi
muốn cổng cứng trong CI tay).

## 4. Đẩy lên R2 — khoá có dấu vân nội dung

`assets/models/<id>.glb` **không** lên R2 dưới tên đó. Script tính
sha256 nội dung và đẩy dưới khoá `models/<id>.<10 ký tự hex>.glb`,
`Content-Type: model/gltf-binary`,
`Cache-Control: public, max-age=31536000, immutable` — cùng khuôn khoá
phiên bản human-atlas và biến thể ảnh có dấu vân. Nội dung đổi thì khoá
đổi, bản cũ không bị ghi đè, đệm một năm là an toàn.

```bash
npm run assets:upload -- models            # chạy khô — không cần .env,
                                           # in khoá đích + dòng đăng ký
npm run assets:upload -- --write models    # thực thi (cần khoá R2 trong .env),
                                           # kiểm lại bằng URL công khai
```

- Chạy khô là mặc định và không đòi khoá; chỉ `--write` mới chạm R2.
- Mô hình vượt trần cứng 4 MiB bị chặn **trước** khi ghi.
- 32 mô hình cũ vẫn ở khoá trơn `models/<id>.glb` (đệm một ngày khi tải
  lên lại qua script này ở dạng đã có dấu vân thì mới immutable). Chúng
  chỉ chuyển sang khoá có dấu vân khi được tải lên lại qua pipeline này —
  không có đợt di trú hàng loạt bắt buộc.

## 5. Đăng ký khoá và khai mô hình

Script in sẵn dòng đăng ký. Dán vào **cả hai** nơi (test
`glb-assets.test.ts` khoá chúng phải khớp):

1. `MODEL_KEY_OVERRIDES` trong `src/lib/glb-assets.ts`:
   `"<id>": "models/<id>.<dấu vân>.glb",`
   — thẻ hub 3D, trang tế bào động vật và cảnh DNA suy khoá qua
   `modelAssetKey(id)` nên tự theo.
2. Trường `"model"` của mục tương ứng trong
   `src/lib/cell/cell-types.json` — trang chi tiết đọc khoá từ đây.

Rồi khai mô hình như mọi mô hình hiện tại:

- `MICRO_MODELS` trong `src/lib/micro-world.ts` (nhóm, tên VI/EN, thang
  kích thước, blurb VI/EN, màu, `articleMatch` nếu kho bài có bài khớp
  thật — không khai thì trang không có khối đọc thêm, đó là bình thường).
- Mục trong `cell-types.json` nếu có trang chi tiết: `parts` (id = tên
  node trong GLB), facts kèm `source`, `credit` đầy đủ,
  `presentationNote` nếu đã sửa mô hình gốc (tô lại màu, cắt lớp…).
- Ảnh thẻ hub `explore/<id>.jpg` qua pipeline ảnh thường
  (`assets/` + `assets:upload`), khai ở trường `image`.

## 6. Kiểm chứng trước khi merge

```bash
npm run typecheck
npm test
npm run models:budget -- --remote   # khoá mới có mặt, đúng MIME/cache
```

Và kiểm bằng mắt trên trang thật (preview hoặc production sau deploy):
thẻ hub xoay được, trang chi tiết bấm từng phần đúng node, credit hiện
dưới khung. Số đo dung lượng cuối cùng + phiên bản gltfpack + tỉ lệ
giảm đa giác (nếu có) ghi vào mô tả PR.

## Giới hạn đã biết

- Chưa có kiểm tra tự động tên node trong GLB so với `parts[].id` — vẫn
  kiểm tay ở bước 2/6. Khi thêm mô hình thường xuyên hơn, đây là việc
  đáng tự động hoá tiếp theo.
- Ngân sách tổng là phanh tăng trưởng của kho, không phải chi phí một
  lượt xem (mỗi trang chi tiết tải một mô hình; thẻ hub tải khi vào
  khung nhìn).
