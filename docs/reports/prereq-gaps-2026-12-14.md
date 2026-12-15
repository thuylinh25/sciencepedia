# Báo cáo lỗ hổng tiên quyết — 2026-12-14

Sinh bởi `npm run report:prereq-gaps` (kiểm toán kiến trúc 2026-12-14, P3).
Nguồn: kế hoạch entity trong repo (`docs/content/entity-plan*.json`, chụp 2026-09-05 và 2026-09-25) + registry mô hình vi mô. "Chưa có bài" = entity không khai `articleSlug` trong kế hoạch; bài viết sau ngày chụp không hiện ở đây. Muốn số đo CSDL hiện tại: chạy lại với `--db` (chỉ đọc).

## Tổng quan

- Entity trong nguồn: **59** — 44 đã có bài, 15 chưa.
- Cạnh tiên quyết (`PREREQUISITE_OF`): **49**.
- Tiên quyết chưa có bài: **7** khái niệm.
- Bài đang dựa vào tiên quyết chưa có bài: **13**.
- Mô hình vi mô chưa nối entity: **32/32**.

## Hàng đợi viết bài — tiên quyết chưa có bài, xếp theo mức chặn

Ưu tiên khái niệm mà nhiều bài đã xuất bản đang dựa vào nhất: viết bài
cho nó là gỡ chỗ dựa trống cho mọi bài phía sau cùng lúc.

| # | Khái niệm chưa có bài | Slug | Bài đang dựa vào | Entity bị chặn |
|---|---|---|---|---|
| 1 | Lực hấp dẫn | `luc-hap-dan` | 5 | `dinh-luat-kepler`, `ho-den`, `song-hap-dan`, `hinh-thanh-he-mat-troi`, `ngoi-sao` |
| 2 | Hành tinh | `hanh-tinh` | 2 | `he-mat-troi`, `hanh-tinh-lun`, `tu-quay-hanh-tinh` |
| 3 | Cấp sao biểu kiến | `cap-sao-bieu-kien` | 2 | `sao-sang-nhat-bau-troi-dem`, `thang-khoang-cach-vu-tru` |
| 4 | Hành tinh lùn | `hanh-tinh-lun` | 1 | `pluto` |
| 5 | Tuyệt chủng hàng loạt | `tuyet-chung-hang-loat` | 1 | `gia-thuyet-shiva` |
| 6 | Giấc ngủ sóng chậm | `giac-ngu-song-cham` | 1 | `cung-co-tri-nho` |
| 7 | Hệ tuần hoàn | `he-tuan-hoan` | 1 | `van-dong-the-chat` |

## Bài đang dựa vào tiên quyết chưa có bài

- `cung-co-tri-nho` — thiếu tiên quyết: `giac-ngu-song-cham`
- `dinh-luat-kepler` — thiếu tiên quyết: `luc-hap-dan`
- `gia-thuyet-shiva` — thiếu tiên quyết: `tuyet-chung-hang-loat`
- `he-mat-troi` — thiếu tiên quyết: `hanh-tinh`
- `hinh-thanh-he-mat-troi` — thiếu tiên quyết: `luc-hap-dan`
- `ho-den` — thiếu tiên quyết: `luc-hap-dan`
- `ngoi-sao` — thiếu tiên quyết: `luc-hap-dan`
- `pluto` — thiếu tiên quyết: `hanh-tinh-lun`
- `sao-sang-nhat-bau-troi-dem` — thiếu tiên quyết: `cap-sao-bieu-kien`
- `song-hap-dan` — thiếu tiên quyết: `luc-hap-dan`
- `thang-khoang-cach-vu-tru` — thiếu tiên quyết: `cap-sao-bieu-kien`
- `tu-quay-hanh-tinh` — thiếu tiên quyết: `hanh-tinh`
- `van-dong-the-chat` — thiếu tiên quyết: `he-tuan-hoan`

## Entity chưa có bài (toàn bộ)

- Hành tinh (`hanh-tinh`) — **là tiên quyết của entity khác**
- Hành tinh lùn (`hanh-tinh-lun`) — **là tiên quyết của entity khác**
- Nguyệt thực (`nguyet-thuc`)
- Lực hấp dẫn (`luc-hap-dan`) — **là tiên quyết của entity khác**
- Cấp sao biểu kiến (`cap-sao-bieu-kien`) — **là tiên quyết của entity khác**
- Lỗ sâu (`lo-sau`)
- Năng lượng tối (`nang-luong-toi`)
- Sóng trọng lực (`song-trong-luc`)
- Giấc ngủ sóng chậm (`giac-ngu-song-cham`) — **là tiên quyết của entity khác**
- Johannes Kepler (`johannes-kepler`)
- Albert Einstein (`albert-einstein`)
- Hệ tuần hoàn (`he-tuan-hoan`) — **là tiên quyết của entity khác**
- VO₂max (`vo2max`)
- Trục ruột–não (`truc-ruot-nao`)
- Tuyệt chủng hàng loạt (`tuyet-chung-hang-loat`) — **là tiên quyết của entity khác**

## Mô hình vi mô chưa nối entity

Mô hình chỉ khai `entitySlug` khi entity thật sự tồn tại (P3); danh
sách dưới đây là hàng đợi tạo entity qua entity-plan, không phải lỗi.

- Tế bào động vật (`animal-cell`)
- Hồng cầu (`red-blood-cell`)
- Bạch cầu trung tính (`white-blood-cell`)
- Tiểu cầu (`platelet`)
- Tế bào lympho (`lymphocyte`)
- Bạch cầu đơn nhân (`monocyte`)
- Bạch cầu ưa acid (`eosinophil`)
- Bạch cầu ưa kiềm (`basophil`)
- Đại thực bào (`macrophage`)
- Tế bào thần kinh (`neuron`)
- Tế bào que (`rod-cell`)
- Tế bào cơ tim (`cardiac-muscle`)
- Tế bào cơ vân (`skeletal-muscle`)
- Tế bào cơ trơn (`smooth-muscle`)
- Tế bào xương (`osteocyte`)
- Tinh trùng (`sperm`)
- Tế bào trứng (`egg-cell`)
- DNA (`dna`)
- Hemoglobin (`hemoglobin`)
- Insulin (hexamer kẽm) (`insulin`)
- Kháng thể IgG (`antibody`)
- Gai spike SARS-CoV-2 (`spike-protein`)
- Ribosome 70S (`ribosome`)
- ATP synthase (`atp-synthase`)
- Nucleosome (`nucleosome`)
- Tế bào sao (`astrocyte`)
- Tế bào ít nhánh (`oligodendrocyte`)
- Tế bào thực vật (`plant-cell`)
- Lục lạp (`chloroplast`)
- Vi khuẩn (`bacterium`)
- Virus herpes simplex (`herpes-simplex-virus`)
- Diệp lục a (`chlorophyll-a`)
