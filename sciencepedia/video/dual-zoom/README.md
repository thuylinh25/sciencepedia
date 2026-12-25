# Video "Thu phóng hai chiều"

Dựng video dọc 9:16 từ chính kịch bản của trang `/zoom?mode=dual`. Mỗi khung hình là **hàm thuần của số khung**: cùng số khung thì ra cùng hình, trên mọi tiến trình.

Thư mục này đứng riêng: có `package.json` của nó, không thêm gì vào app. Toàn bộ là `.js`/`.mjs` có chủ ý, vì `tsconfig.json` của app quét mọi `**/*.ts`.

## Cài

```bash
cd sciencepedia/video/dual-zoom
npm install
```

Cần thêm `ffmpeg` và một Chromium. Nếu Chromium không ở `/opt/pw-browsers/chromium` thì đặt biến `CHROMIUM=/đường/dẫn`; ffmpeg khác chỗ thì đặt `FFMPEG=`. Không cần GPU.

## Dựng

```bash
node render.mjs --frame 300 --out out/khung.jpg          # một khung
node render.mjs --d 12.72 --lang en --out out/he-mt.jpg  # khung ở đúng 12,72 bậc kể từ con người
node render.mjs --frames 36,d2,d20.77 --out out          # nhiều khung (dN = theo số bậc)
node render.mjs --range 400-500 --out out/doan.mp4       # một đoạn [400, 500)
node render.mjs --full --lang vi --out out/vi.mp4        # cả video 1080×1920
node render.mjs --full --lang en --out out/en.mp4
node check.mjs                                           # soát trục thời gian với dual-zoom.ts
```

Tuỳ chọn: `--size 540` (bề ngang, mặc định 1080) · `--workers N` (số tiến trình, mặc định nửa số nhân) · `--crf` (mặc định 16) · `--msaa` (mặc định 4).

`sheet.sh ra.jpg 4 khung*.jpg` ghép nhiều khung thành một tờ để soát.

## Các tệp

| Tệp | Giữ gì |
|---|---|
| `src/timeline.js` | Khung → thời gian → số mũ. Nhập từ `src/lib/dual-zoom.ts` |
| `src/outward.js`, `src/inward.js` | Hai thế giới 3D, mọi vật đặt theo mét |
| `src/hud.js` | Chữ, thước 10ⁿ, mở đầu, tấm kết. Tên trạm lấy từ `dual-zoom.ts`, câu chữ của trang từ `messages/` |
| `src/kit.js`, `src/sdf.js` | Vật liệu, hạt, dựng lưới bằng hàm khoảng cách |

## Quyết định cần giữ

- **Tốc độ là 1 bậc/giây cho cả hai phía, không nắn.** Vì vậy phân tử nước chỉ lên hình khoảng 0,65 giây (nó cách nguyên tử 0,45 bậc) còn vùng 10¹⁴–10¹⁹ m trống tới 5 giây. Đó là sự thật của thang log.
- **Vật phóng to thu nhỏ theo tỉ lệ thật.** Ngoại lệ, vì vẽ đúng thì nhỏ hơn một điểm ảnh: hành tinh, Mặt Trời, Mặt Trăng, các thiên hà trong Nhóm Địa phương. Trên hình có nhãn "vẽ phóng to" ở Hệ Mặt Trời và Nhóm Địa phương.
- **Quark là đốm sáng không lớn thêm** dù ta lại gần. Vòng vàng là dấu thước 10⁻¹⁸ m, không phải mép của một vật.
- **Phía vào dừng thật:** thước, nền và bụi cùng đứng lại; vùng gạch chéo trên thước là phần chưa đo được.
- **Lớp trong vẽ trước lớp ngoài** (`renderOrder`). Đảo lại thì lớp ngoài đang tan sẽ che mất lớp trong.
- Không dùng câu "Andromeda sáp nhập sau 4–5 tỉ năm" của trang.

## Phần minh hoạ, không phải dữ liệu

Cảnh chuyển tiếp không có trong kịch bản gốc và không gắn tên: ruộng đồng, mây, bó sợi cơ, sợi nhiễm sắc, chuỗi hạt DNA, các ngôi sao gần, mạng vũ trụ. Hạt nhân vẽ khoảng 90 hạt để đúng tỉ lệ 10 fm so với 1,7 fm của kịch bản ("nguyên tử trung bình"), dù cú phóng đi vào từ nguyên tử oxy.

## Nguồn và giấy phép

| Thứ | Nguồn | Giấy phép |
|---|---|---|
| Đường bờ biển | Natural Earth 1:10m, qua gói `world-atlas` 2.0.2 | Natural Earth: phạm vi công cộng; gói: ISC |
| Phông Be Vietnam Pro | `@fontsource/be-vietnam-pro` 5.3.1 | SIL OFL 1.1 |
| Three.js | `three` 0.188.0 | MIT |
| topojson-client · esbuild · playwright-core | npm | ISC · MIT · Apache-2.0 |

Mọi thứ còn lại (người, bàn tay, tim, tế bào, DNA, Trái Đất, thiên hà…) do code sinh ra. Không dùng ảnh hay mô hình của bên thứ ba.

## Âm thanh (lượt sau)

Nhạc và hiệu ứng tổng hợp bằng code, không lời đọc. Mốc lấy từ `stateAt()`: nền trầm dâng dần theo phía ra · tiếng chạm ngắn khi tới mỗi trạm (`stopDistance`) · ở giây 20,2 phía vào "khoá" lại, lớp âm của phía vào tắt hẳn, chỉ còn phía ra · hợp âm kết ở giây 28,7. Xuất WAV rồi ghép bằng ffmpeg.
