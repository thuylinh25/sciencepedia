# Video "Thu phóng hai chiều"

Dựng video dọc 9:16, 33 giây, từ kịch bản của trang `/zoom?mode=dual`. Hình của phương án B, chủ sản phẩm chọn 2026-12-25, cộng những điểm mạnh của phương án A. Bản A đã xoá khỏi cây thư mục; cần xem lại thì `git fetch origin claude/video-thu-phong-hai-chieu` rồi `git show a8847f7:sciencepedia/video/dual-zoom/README.md` (lịch sử từng bước chỉ có ở nhánh ấy: nó nặng 126 MB nên không đưa vào `main`).

**Của B:** người mặc áo quần giơ lòng bàn tay, cú phóng vào đi xuyên lòng bàn tay tới tim · mặt đất Việt Nam → Trái Đất là một shader liền từ 1 m tới 10¹⁰ m · hai thước sát nhau chung một kim · thước trên có vạch vàng và "+x bậc" khi phía vào đã dừng · màn kết hai thanh cùng thang.

**Lấy từ A:** số mũ lớn ở giữa, ngay cạnh kim · mây khí thu phóng vô tận ở hai nền (đoạn 10¹⁴–10¹⁹ m không còn trống) · "Dừng ở đây" nằm trong vòng vàng · cột đo 1,7 m và câu "Mỗi giây: ra xa gấp 10, vào sâu gấp 10" ở mở đầu · nhãn "hành tinh / thiên hà vẽ phóng to", "gần như toàn khoảng trống" · tên quark u, u, d và Andromeda.

## Chạy

Cần Node 22, ffmpeg và Playwright có sẵn Chromium (`NODE_PATH` trỏ tới nơi cài; Chromium chỗ khác thì đặt `CHROMIUM_PATH`). Không cần GPU.

```bash
cd sciencepedia/video/dual-zoom && npm install
node render.mjs still --t 14.6 --lang vi              # một khung, theo giây (hoặc --frames 438)
node render.mjs video --from 400 --to 520 --lang vi   # một đoạn
node render.mjs video --lang vi,en                    # cả video 1080×1920; hai bản chung một lượt dựng cảnh
node render.mjs video --scale 0.5 --crf 24            # bản thử 540×960
node check.mjs                                        # so thước và chữ với dual-zoom.ts
```

Ra ở `out/`. Tuỳ chọn khác: `--workers` (mặc định nửa số nhân), `--crf`, `--preset`, `--format png`.

## Quy tắc cần giữ

- Hình là hàm thuần của số khung; ngẫu nhiên chỉ qua `rng(seed)`. Đoạn nào dựng ở tiến trình nào cũng ra cùng một hình.
- Kích thước lấy từ `src/lib/dual-zoom.ts`. Dòng số dưới tên trạm phải là đoạn con của chú thích ở đó, `check.mjs` sẽ báo nếu lệch.
- 1 bậc/giây cho cả hai phía, không nắn. Phía vào dừng ở 10⁻¹⁸ m, giây 20,2.
- Mỗi vật vẽ ở đúng tỉ lệ `mét / bề ngang khung`.

## Phần là minh hoạ, không phải số đo

- Phóng to để nhìn thấy được: Mặt Trời, hành tinh, Mặt Trăng, sao, hạt nhân khi còn ở thang nguyên tử, các thiên hà trong Nhóm Địa phương.
- Cảnh nối không gắn tên: ruộng và sông, bó sợi cơ, mô, sợi nhiễm sắc, sao lân cận, mạng lưới vũ trụ, mây khí ở nền (cả hai phía, chỉ là không khí đồ hoạ). Vệt sáng bay là chi tiết đồ hoạ để thấy tốc độ, không phải vật thể.
- Bề mặt là minh hoạ: dòng sáng cuộn trên proton và neutron, màu và vân của mọi vật dưới cỡ tế bào. Hạt xếp trên sợi nhiễm sắc gợi các nucleosome cuộn chặt, không phải cách xếp đã đo được.
- Lớp mạng lưới gần phải tan trước khi mép khối của nó lộ ra: để muộn hơn thì nó co thành một quả cầu sáng dưới tên "Vũ trụ quan sát được", người xem sẽ hiểu nhầm.
- Hạt nhân vẽ 16 hạt (oxy, nối từ phân tử nước) xếp hơi thưa để khớp cỡ ~10 femtômét của kịch bản.
- Quark là đốm sáng không to thêm khi lại gần; vòng nét đứt là vạch thước 10⁻¹⁸ m, không phải mép một vật.
- Không dùng câu "Andromeda sáp nhập sau 4–5 tỉ năm" của trang.

## Nguồn và giấy phép

| Thứ | Nguồn | Giấy phép |
|---|---|---|
| Màu bề mặt Trái Đất (`assets/nasa-blue-marble-4096.jpg`), đèn đêm và độ cao (`assets/nasa-den-dem-va-do-cao-4096.jpg`) | Ảnh Blue Marble, Black Marble và bản đồ độ cao của NASA, lấy từ phần ví dụ của gói npm `three-globe` 2.45.7 (gói không ghi nguồn từng ảnh; nhận ra là ảnh NASA qua nội dung) | Ảnh NASA: dùng tự do, nên ghi "NASA"; gói: MIT |
| Người: lưới, da, tóc, áo quần, giày (`assets/human/`) | MakeHuman: kho `makehumancommunity/makehuman` và gói npm `makehuman-data` 0.0.2, đã chỉnh dáng, tư thế, màu áo, xoá chữ in trên áo | CC0 1.0. Dự án MakeHuman công bố toàn bộ tài nguyên đi kèm là CC0 từ 9/2020; tệp trong gói npm (2016) còn ghi nhãn AGPL3 cũ |
| Đường bờ biển | Natural Earth 1:50m qua `world-atlas` | Phạm vi công cộng; gói ISC |
| Be Vietnam Pro | `@fontsource/be-vietnam-pro` | SIL OFL 1.1 |
| three · topojson-client · esbuild | npm | MIT · ISC · MIT |

Mọi hình khác do code sinh ra.

Dựng lại người (chỉ khi đổi dáng, tư thế, quần áo): `python3 tools/build_human.py --mh <kho makehuman>/makehuman --data <gói makehuman-data>/public/data`, cần `numpy` và `pillow`. Người là một nhân vật ghép từ các dạng trung bình, không phải chân dung ai.

## Âm thanh

`audio.mjs` tổng hợp toàn bộ bằng code, không lời đọc, không mẫu thu sẵn. Hai ngôn ngữ dùng chung một tệp. Chạy lại ra đúng từng byte.

```bash
node audio.mjs                                              # out/am-thanh.wav, 48 kHz 24 bit, −14 LUFS
node audio.mjs --mux out/dual-zoom-vi.mp4,out/dual-zoom-en.mp4   # thêm out/<tên>-co-tieng.mp4, hình chép nguyên
node audio.mjs --stems                                      # tách ba lớp: ra, vào, điểm nhấn
```

- **Hai nền ngược chiều, cùng tốc độ:** 1 bán âm mỗi bậc độ lớn, phía ra xuống, phía vào lên. Trượt là vùng nốt được nghe, từng nốt đứng yên: trượt cao độ thật thì nghe như còi báo động.
- **Mỗi lần số 10ⁿ lớn trên hình đổi là một nốt.** Hai phía đổi xen kẽ gần nửa giây một, nên khi phía vào khoá, tai nghe mất đúng một nửa nhịp.
- **Giây 20,23:** tiếng khoá, phía vào ngắt hẳn kể cả đuôi vang. Đừng nối đuôi cho mượt: chỗ trống đó là nội dung.
- Hoà âm chỉ đổi khi phía ra tới trạm, treo từ lúc khoá, tới 28,71 mới giải quyết. Dấu "?" ở màn kết có một nốt cao để ngỏ.
- Nhịp tim theo chu kỳ 0,85 s của cảnh `heart` trong `src/scenes.js`; đổi bên đó thì đổi cả ở đây.

## Hình của khung tương tác trên trang

Khung hai chiều ở `/zoom?mode=dual` chạy bằng hai đoạn hình của chính bộ cảnh này: `public/video/dual-zoom-ra.mp4` và `dual-zoom-vao.mp4`, 720×640, không chữ, không tiếng. Trang (`src/components/zoom/dual-zoom-film.tsx`) tua phim theo khoảng đã đi: **1 giây phim = 1 bậc độ lớn, giây 0 = con người, không có đoạn mở đầu**. Đổi `ORDERS_PER_SECOND` hay kích thước một trạm trong `dual-zoom.ts` thì phải dựng lại, nếu không hình lệch thước. Đổi cảnh thì đo lại `seen` của từng trạm ở `dual-zoom.ts`: đó là khoảng mà trang được gọi tên trạm.

```bash
node render.mjs web --scale 0.8 --crf 26       # out/dual-zoom-ra.mp4, out/dual-zoom-vao.mp4 (~12 phút, 31 MB)
node render.mjs web --frames 0,150,470         # chỉ xem vài khung
for f in ra vao; do
  ffmpeg -i out/dual-zoom-$f.mp4 -vf "hqdn3d=1.5:1.5:3:3,scale=720:640:flags=lanczos" -c:v libx264 -preset veryfast -crf 28 \
    -g 10 -keyint_min 10 -sc_threshold 0 -bf 0 -pix_fmt yuv420p -movflags +faststart ../../public/video/dual-zoom-$f.mp4
  ffmpeg -i ../../public/video/dual-zoom-$f.mp4 -frames:v 1 -c:v libwebp -quality 76 ../../public/video/dual-zoom-$f-poster.webp
done
```

Khung khoá cứ 10 khung một: thưa hơn thì tệp nhẹ hơn chút ít nhưng kéo thanh tua bị giật.

## Video thành phẩm

Bản gốc 1080×1920 (85 MB mỗi tệp) **không commit**: chủ sản phẩm giữ, dùng để đăng mạng xã hội. Trang `/zoom` dùng bản nhẹ 720×1280, khoảng 12 MB, ở `public/video/` — ngoại lệ của luật "tệp tĩnh nằm trên R2", chủ sản phẩm chốt 2026-12-28. Mỗi lần thay tệp là lịch sử git nặng thêm từng ấy, nên chỉ thay khi thật cần; Cloudflare chặn tệp tĩnh trên 25 MB.

```bash
ffmpeg -i <bản gốc>.mp4 -vf scale=720:1280:flags=lanczos -c:v libx264 -preset slow -crf 25 -maxrate 6M -bufsize 12M -pix_fmt yuv420p -c:a aac -b:a 128k -movflags +faststart dual-zoom-vi.mp4
ffmpeg -ss 0.5 -i <bản gốc>.mp4 -frames:v 1 -vf scale=720:1280:flags=lanczos -c:v libwebp -quality 78 dual-zoom-vi-poster.webp
# làm cả vi và en, đặt vào sciencepedia/public/video/
```
