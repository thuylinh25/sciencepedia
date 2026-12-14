# Báo cáo độ phủ nội dung — chạy định kỳ

> Kiểm toán kiến trúc 2026-12-14, mục **P1-3**. Trước đây mọi quyết định
> nội dung dựa trên số đo tháng 09–10/2026 ghi rải rác trong tài liệu
> (vd 38/95 bài thiếu EN ngày 2026-10-03). Báo cáo này sinh số từ dữ
> liệu thật, chạy lại được bất cứ lúc nào, và nói rõ khi không đo được.

## Chạy

```bash
cd sciencepedia
npm run report:coverage                  # in Markdown ra stdout
npm run report:coverage -- --out ../docs/reports/coverage-$(date +%F).md
npm run report:coverage -- --static      # chỉ phần tĩnh trong repo
npm run report:coverage -- --require-db  # không đo được CSDL thì thoát lỗi
```

Script **chỉ đọc** tuyệt đối: phần CSDL là count/groupBy/findMany chọn
trường tối thiểu, không một lệnh ghi nào — cùng tính chất với
`publish:check` và `graph:check`, và là điều kiện để chạy định kỳ
không cần hỏi.

## Báo cáo gồm gì

**Phần CSDL** (chỉ khi `DATABASE_URL` có mặt trong môi trường — script
đọc qua `--env-file-if-exists=.env` như các script check khác):

- Tổng bài theo trạng thái (DRAFT/REVIEW/PUBLISHED/ARCHIVED).
- Bài PUBLISHED: % có `entityId`, % fact-check PASSED, % PASSED + có
  người duyệt, % có `contentEn`, % có `titleEn`.
- Phân bố bài PUBLISHED theo lĩnh vực (danh mục gốc — bài ở category
  con tính về gốc của nó).
- Entity theo loại, quan hệ theo loại, thuật ngữ đã seed (có entity /
  có người duyệt / có định nghĩa Anh).

**Phần tĩnh trong repo** (luôn chạy, không cần cấu hình — chạy được từ
clone sạch và trong CI):

- Mô hình Thế giới vi mô: tổng, live/soon, số khai `articleMatch`,
  phân bố theo nhóm; số loại tế bào trong `cell-types.json`.
- Công cụ tương tác theo lĩnh vực.
- Seed thuật ngữ `glossary.json`: EN, nguồn, verdict PASS, `usedIn`,
  nhãn ngành.
- Kế hoạch entity `docs/content/entity-plan.json`: entity/quan hệ/
  backlink/chưa khớp, phân bố theo loại.

**Không đo được CSDL thì báo cáo nói rõ** (thiếu `DATABASE_URL`, dùng
`--static`, hoặc truy vấn thất bại) và để trống phần ấy. Không bao giờ
điền số cũ trong tài liệu vào chỗ trống — số cũ chính là vấn đề mà
báo cáo này sinh ra để xoá.

## Nhịp chạy định kỳ

- **Hằng tháng**, cùng lượt rà nội dung: chạy bản đầy đủ (có CSDL) trên
  máy có `.env`, ghi vào `docs/reports/coverage-YYYY-MM-DD.md`, commit
  cùng đợt. So với bản tháng trước để thấy %entity/%PASSED/%EN và phân
  bố lĩnh vực dịch chuyển ra sao trước khi quyết định viết bài gì tiếp.
- **Trước mỗi đợt quyết định nội dung lớn** (mở lĩnh vực mới, đợt dịch
  EN, đợt nối graph): chạy lại thay vì trích số trong tài liệu cũ.
- Phần tĩnh chạy được trong CI không cần secret
  (`npm run report:coverage -- --static`) khi muốn kiểm registry/seed
  không lệch; bản đầy đủ cần `DATABASE_URL` nên **không** đưa vào CI
  công khai — nó chạy trên máy vận hành như các script check khác.

Báo cáo đầu tiên theo khuôn này:
`docs/reports/coverage-2026-12-14.md` (phần tĩnh; lượt chạy sinh nó
không có quyền truy vấn CSDL production nên phần CSDL để trống có ghi
rõ — bản đầy đủ đầu tiên chờ lượt chạy trên máy có `.env`).
