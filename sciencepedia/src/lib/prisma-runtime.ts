/**
 * Chọn đường kết nối Prisma theo runtime — phần thuần, tách khỏi
 * `prisma.ts` để test được mà không nạp PrismaClient.
 *
 * ## Vì sao phải ném lỗi rõ tên thay vì lặng lẽ dự phòng (Batch 0, 2026-12-15)
 *
 * Trên Cloudflare Workers, engine nhị phân mặc định của Prisma không chạy
 * được; đường duy nhất là driver adapter `pg`. Bản trước chỉ đi đường
 * adapter khi `SCIENCEPEDIA_RUNTIME=cloudflare` **và** có `DATABASE_URL`;
 * thiếu `DATABASE_URL` ở runtime (secret chưa đặt trên Worker — biến build
 * không tự thành biến runtime) thì nó lặng lẽ rơi về engine nhị phân, và
 * mọi trang đọc CSDL thành khung "Đang tải…" 200 với digest khó hiểu,
 * sitemap co còn 136/592 URL mà không ai thấy lỗi ở đâu ngoài
 * `/api/health`. Cấu hình sai phải hỏng ồn ào, đúng tên, ngay lúc tạo
 * client — không được giả dạng thành trang trống.
 */

export class CloudflareDatabaseUrlMissingError extends Error {
  constructor() {
    super(
      "SCIENCEPEDIA_RUNTIME=cloudflare nhưng thiếu DATABASE_URL ở runtime: " +
        "đặt DATABASE_URL trong Settings → Variables and secrets của Worker " +
        "(biến Build không dùng được lúc chạy). Engine nhị phân của Prisma " +
        "không chạy trên Workers nên không có đường dự phòng.",
    );
    this.name = "CloudflareDatabaseUrlMissingError";
  }
}

export type PrismaRuntimeMode = "adapter-pg" | "binary-engine";

/**
 * `cloudflare` + có URL → adapter. `cloudflare` + thiếu URL → ném lỗi.
 * Mọi runtime khác giữ engine nhị phân như cũ (Vercel/local/Docker),
 * kể cả khi thiếu URL (build không CSDL vẫn import được module).
 *
 * Trừ `next build` có URL: cũng đi adapter. Qua pooler (`pgbouncer=true`)
 * engine nhị phân tốn 5 vòng mạng cho mỗi truy vấn, `pg` chỉ 1 (đo 2026-12-25:
 * 467 ms so với 88 ms). Máy build ở xa CSDL và dựng hàng trăm trang, nên bước
 * dựng trang từng mất 13 phút.
 */
export function resolvePrismaRuntimeMode(env: {
  SCIENCEPEDIA_RUNTIME?: string;
  DATABASE_URL?: string;
  NEXT_PHASE?: string;
}): PrismaRuntimeMode {
  if (env.NEXT_PHASE === "phase-production-build" && env.DATABASE_URL) {
    return "adapter-pg";
  }
  if (env.SCIENCEPEDIA_RUNTIME !== "cloudflare") return "binary-engine";
  if (!env.DATABASE_URL) throw new CloudflareDatabaseUrlMissingError();
  return "adapter-pg";
}

export interface PgPoolConfig {
  connectionString: string;
  max: number;
  connectionTimeoutMillis: number;
  idleTimeoutMillis: number;
  allowExitOnIdle?: boolean;
  ssl?: { rejectUnauthorized: boolean } | false;
}

/**
 * Cấu hình `pg.Pool` cho pooler Supabase trên Workers.
 *
 * - Gỡ tham số của Prisma (`connection_limit`, `pool_timeout`) và
 *   `pgbouncer=true`: `pg` không hiểu chúng, để lại chỉ gây cảnh báo/
 *   hành vi lạ ở tầng kết nối. `max: 5` giữ đúng con số đã lý giải
 *   trong `prisma.ts` (sức chứa pooler), không nâng.
 * - SSL: pooler Supabase bắt TLS. Chuỗi kết nối chép từ dashboard
 *   thường KHÔNG có `sslmode`, và `pg` mặc định không bật TLS khi
 *   thiếu `sslmode` — kết nối sẽ bị pooler từ chối. Vì vậy: host
 *   `*.pooler.supabase.com` hoặc `sslmode` thuộc nhóm bắt buộc
 *   (`require`/`verify-ca`/`verify-full`/`prefer`) thì bật
 *   `ssl: { rejectUnauthorized: false }` (mã hoá đường truyền; chứng
 *   chỉ pooler không kiểm được bằng CA mặc định của Workers).
 *   `sslmode=disable` thì tôn trọng, không bật. Host khác không có
 *   `sslmode` thì giữ mặc định của `pg` — không tự ý đổi hành vi
 *   cho CSDL tự host.
 * - `connectionTimeoutMillis: 10s`: hỏng thì hỏng nhanh để trang hiện
 *   trạng thái lỗi + thử lại, thay vì treo khung tải vô hạn.
 */
export function pgPoolConfig(
  rawUrl: string,
  options?: { viaHyperdrive?: boolean; duringBuild?: boolean },
): PgPoolConfig {
  const url = new URL(rawUrl);
  const sslmode = url.searchParams.get("sslmode")?.toLowerCase();
  if (options?.viaHyperdrive) {
    // Chặng Worker → Hyperdrive là kênh nội bộ KHÔNG TLS (Hyperdrive
    // giữ TLS tới origin). Chuỗi của binding có thể mang sslmode bắt
    // buộc; để pg tự bật TLS lên kênh này thì handshake treo tới
    // timeout và truy vấn ném P2010 sau ~15s (triệu chứng 2026-12-16:
    // health qua Hyperdrive lúc được 300ms, thường P2010 15,4s).
    // Tài liệu Cloudflare: nối Hyperdrive bằng pg phải sslmode=disable.
    url.searchParams.delete("connection_limit");
    url.searchParams.delete("pool_timeout");
    url.searchParams.delete("pgbouncer");
    url.searchParams.set("sslmode", "disable");
    return {
      connectionString: url.toString(),
      // Pool phía Hyperdrive chỉ ~20 kết nối origin (gói Free) và mỗi
      // request một Pool riêng (xem prisma.ts): max 5/request thì 4
      // request song song đã chiếm hết slot, request sau chờ ~15s rồi
      // ném 58000 "Timed out while waiting for an open slot in the
      // pool" (log Observability 2026-12-16). max 2 vẫn cho truy vấn
      // song song trong một trang, phần dư xếp hàng trong pg pool.
      // idleTimeout ngắn + allowExitOnIdle là lưới dự phòng: pool
      // không được đóng tường minh (after() ở prisma.ts) cũng tự
      // nhả kết nối sau 5s rảnh thay vì giữ 30s qua nhiều request.
      max: 2,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 5_000,
      allowExitOnIdle: true,
      ssl: false,
    };
  }
  url.searchParams.delete("connection_limit");
  url.searchParams.delete("pool_timeout");
  url.searchParams.delete("pgbouncer");
  // Đã chuyển sslmode thành cấu hình `ssl` tường minh bên dưới; để lại
  // trong chuỗi khiến pg-connection-string tự suy ra cấu hình riêng và
  // có thể ghi đè lựa chọn ở đây.
  url.searchParams.delete("sslmode");

  const isSupabasePooler = url.hostname.endsWith(".pooler.supabase.com");
  const sslRequired =
    sslmode !== "disable" &&
    (isSupabasePooler ||
      sslmode === "require" ||
      sslmode === "verify-ca" ||
      sslmode === "verify-full" ||
      sslmode === "prefer");

  return {
    connectionString: url.toString(),
    max: 5,
    // Lúc build không ai ngồi chờ: thà xếp hàng lâu còn hơn hỏng bản triển khai.
    connectionTimeoutMillis: options?.duringBuild ? 30_000 : 10_000,
    idleTimeoutMillis: 30_000,
    ...(sslRequired ? { ssl: { rejectUnauthorized: false } } : {}),
  };
}

/**
 * Mô tả an toàn của DATABASE_URL cho /api/health — chỉ HÌNH DẠNG, không
 * giá trị: loại host, cổng, dạng username, sslmode, mật khẩu có mặt hay
 * còn placeholder. Sự cố 2026-12-15 (Worker nối pooler Supabase bị
 * "Connection terminated unexpectedly" ~600ms đều đặn) không phân biệt
 * được từ ngoài: chuỗi sai dạng (host direct đổi cổng tay, username
 * thiếu ".<ref>", mật khẩu placeholder) và lỗi TLS startTls của
 * workerd với Supavisor cho cùng một thông điệp. Các trường này tách
 * hai khả năng mà không lộ secret nào.
 */
export interface DatabaseTargetDescription {
  configured: boolean;
  hostClass: "supabase-pooler" | "supabase-direct" | "other" | "unparseable";
  port: number | null;
  userFormat: "postgres.<ref>" | "postgres" | "other" | "missing";
  sslmode: string | null;
  password: "present" | "missing" | "placeholder";
}

export function describeDatabaseTarget(
  rawUrl: string | undefined,
): DatabaseTargetDescription {
  if (!rawUrl) {
    return {
      configured: false,
      hostClass: "unparseable",
      port: null,
      userFormat: "missing",
      sslmode: null,
      password: "missing",
    };
  }
  try {
    const url = new URL(rawUrl);
    const host = url.hostname.toLowerCase();
    const user = decodeURIComponent(url.username);
    const password = decodeURIComponent(url.password);
    return {
      configured: true,
      hostClass: host.endsWith(".pooler.supabase.com")
        ? "supabase-pooler"
        : host.startsWith("db.") && host.endsWith(".supabase.co")
          ? "supabase-direct"
          : "other",
      port: url.port ? Number(url.port) : null,
      userFormat: /^postgres\.[a-z0-9]+$/i.test(user)
        ? "postgres.<ref>"
        : user === "postgres"
          ? "postgres"
          : user
            ? "other"
            : "missing",
      sslmode: url.searchParams.get("sslmode")?.toLowerCase() ?? null,
      password: !password
        ? "missing"
        : /YOUR[-_ ]?PASSWORD|\[.*\]/.test(password)
          ? "placeholder"
          : "present",
    };
  } catch {
    return {
      configured: true,
      hostClass: "unparseable",
      port: null,
      userFormat: "missing",
      sslmode: null,
      password: "missing",
    };
  }
}
