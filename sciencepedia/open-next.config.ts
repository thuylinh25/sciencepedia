import { defineCloudflareConfig } from "@opennextjs/cloudflare";

// OpenNext → Cloudflare Workers (nhánh cloudflare-workers, 2026-12-15).
// Cache mặc định (static assets) cho bản Free; khi lên Paid có thể thêm
// R2 incremental cache + Durable Object queue như Tuệ Pháp đã ghi chú.
export default defineCloudflareConfig({});
