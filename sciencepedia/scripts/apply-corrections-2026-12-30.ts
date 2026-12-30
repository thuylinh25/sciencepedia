import { SARCOPENIA } from "./data/corrections-1230/sarcopenia";
import { runCorrections } from "./lib/corrections";

/**
 * Bài Sarcopenia: bản rút gọn lưu qua /admin ngày 09/10 đè mất bản đã duyệt (phiếu docs/content/checks/2026-12-30/).
 * Giữ PUBLISHED; GỠ byline — người đọc bản sửa rồi ký bằng scripts/pass-factcheck-2026-12-30.ts.
 *
 *   npm run corrections:1230              # in kế hoạch, KHÔNG ghi gì
 *   npm run corrections:1230 -- --write   # thực thi
 */
runCorrections([SARCOPENIA]).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
