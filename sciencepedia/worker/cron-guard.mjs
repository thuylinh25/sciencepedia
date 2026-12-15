// Cổng chủ sở hữu cron (Batch 0 / delta audit A3, 2026-12-15).
//
// Lịch nhắc bầu trời `0 1 * * *` khai ở CẢ vercel.json lẫn wrangler.jsonc
// trong lúc dual-run. Trước đây phía Cloudflare chỉ "tự khoá" nhờ route
// từ chối khi thiếu CRON_SECRET — tức là đặt secret lên Worker (việc rất
// dễ làm khi chép toàn bộ biến từ Vercel sang) là thư nhắc gửi hai lần,
// không có gì trong mã ngăn lại.
//
// Nay scheduled() chỉ chạy khi biến runtime CRON_OWNER đúng bằng
// "cloudflare". Mặc định khai trong wrangler.jsonc là "vercel" (Vercel
// đang là phía gửi). Cắt chuyển = đổi CRON_OWNER thành "cloudflare" ở
// Worker VÀ gỡ crons khỏi vercel.json trong cùng một lượt deploy; xem
// docs/cloudflare-migration.md.
export function shouldRunScheduledCron(env) {
  return env?.CRON_OWNER === "cloudflare";
}
