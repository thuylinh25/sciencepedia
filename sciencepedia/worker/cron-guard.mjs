// Cổng chủ sở hữu cron (Batch 0 / delta audit A3, 2026-12-15).
//
// Thư nhắc bầu trời chỉ được gửi từ MỘT phía: scheduled() chỉ gửi khi biến
// runtime CRON_OWNER đúng bằng "cloudflare", và khi đó vercel.json không
// được khai lịch này (cron-guard.test.mjs khoá lại). Đổi phía gửi thì đổi
// cả hai tệp trong cùng một lượt; xem docs/cloudflare-migration.md.
export function shouldRunScheduledCron(env) {
  return env?.CRON_OWNER === "cloudflare";
}
