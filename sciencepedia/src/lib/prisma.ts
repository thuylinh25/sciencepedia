import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

import { retryOnConnectionError } from "./build-db-retry";
import { pgPoolConfig, resolvePrismaRuntimeMode } from "./prisma-runtime";
import { getCloudflareContext } from "@opennextjs/cloudflare";
import { after } from "next/server";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

/**
 * Tham số pool gắn thêm vào `DATABASE_URL` ngay trong mã.
 *
 * ## Vì sao phải làm ở đây chứ không sửa biến môi trường
 *
 * Build trên Vercel chết ở bước dựng 268 trang tĩnh, luôn quanh trang thứ 60:
 *
 *     P2024 — Timed out fetching a new connection from the connection pool
 *     (pool timeout: 10, connection limit: 13)
 *
 * `DATABASE_URL` trỏ pooler Supabase (cổng 6543, `pgbouncer=true`) và KHÔNG
 * khai `connection_limit`. Thiếu nó thì Prisma tự lấy `số CPU × 2 + 1`, ra 13
 * trên máy build. Next dựng trang tĩnh bằng nhiều worker song song, mỗi worker
 * một PrismaClient riêng — nên con số thật đập vào pooler là 13 nhân số
 * worker, vượt xa sức chứa của pooler ở gói Hobby.
 *
 * Đặt tham số vào URL trong mã thay vì sửa biến môi trường trên Vercel vì hai
 * lẽ: giá trị này là thuộc tính của CÁCH ứng dụng dùng CSDL, không phải của
 * môi trường triển khai — và để nó ở đây thì mọi môi trường (local, preview,
 * production) đều nhận cùng một hành vi, không phụ thuộc ai nhớ sửa dashboard.
 *
 * ## Vì sao HẠ `connection_limit` chứ không nâng
 *
 * Phản xạ đầu tiên là nâng giới hạn lên. Sai hướng: lỗi này là Prisma chờ quá
 * lâu để lấy được một kết nối RẢNH trong pool của chính nó, nghĩa là tất cả 13
 * kết nối đang bận — phía CSDL mới là chỗ nghẽn. Nâng giới hạn chỉ dồn thêm
 * kết nối vào pooler đang tắc và làm mọi truy vấn cùng chậm đi.
 *
 * 5 kết nối mỗi worker giữ tổng số nằm trong sức chứa pooler. Truy vấn thứ sáu
 * xếp hàng trong Prisma — chậm hơn, nhưng xếp hàng thì xong, còn tắc thì hỏng.
 *
 * `pool_timeout` nâng từ 10 lên 30 giây: lúc dựng tĩnh, một truy vấn chờ vài
 * giây là bình thường và không ai ngồi nhìn. Thà build lâu thêm một phút còn
 * hơn build hỏng.
 */
function datasourceUrl(): string | undefined {
  const raw = process.env.DATABASE_URL;
  if (!raw) return undefined;

  try {
    const url = new URL(raw);
    // Không ghi đè nếu đã khai sẵn — biến môi trường vẫn là tiếng nói cuối.
    if (!url.searchParams.has("connection_limit")) {
      url.searchParams.set("connection_limit", "5");
    }
    if (!url.searchParams.has("pool_timeout")) {
      url.searchParams.set("pool_timeout", "30");
    }
    return url.toString();
  } catch {
    // URL lạ dạng thì trả nguyên bản: mất phần chỉnh pool còn hơn mất kết nối.
    return raw;
  }
}

const url = datasourceUrl();

const log =
  process.env.NODE_ENV === "development"
    ? (["query", "error", "warn"] as const)
    : (["error"] as const);

/**
 * Cloudflare Workers không chạy được query engine nhị phân mặc định của
 * Prisma, nên ở đó phải đi qua driver adapter `pg` (TCP qua
 * `nodejs_compat`, nối thẳng pooler Supabase). Cờ `SCIENCEPEDIA_RUNTIME`
 * khai trong wrangler.jsonc; mọi môi trường khác (Vercel, local, Docker)
 * giữ nguyên đường engine cũ — dual-run không đổi hành vi production.
 *
 * `pg` không hiểu tham số pool của Prisma (`connection_limit`,
 * `pool_timeout`) nên gỡ chúng khỏi chuỗi kết nối và đặt `max` của Pool
 * bằng đúng con số 5 đã lý giải ở trên. Khi có Hyperdrive, chuỗi kết nối
 * của nó thay vào `DATABASE_URL` là đủ, không sửa mã.
 *
 * Import tĩnh thay cho `require()` lười trước đây (Batch 0, 2026-12-15):
 * `require` trong mã ESM bị bundler của OpenNext xử lý kém tin cậy hơn
 * import tĩnh — nếu nó bị rớt khỏi bundle Worker thì lỗi chỉ lộ lúc chạy.
 * Đổi lại bundle server của Vercel mang thêm `pg` (JS thuần, module này
 * vốn chỉ chạy phía server); không route edge nào import `prisma`.
 *
 * Thiếu `DATABASE_URL` trên Cloudflare thì `resolvePrismaRuntimeMode`
 * ném `CloudflareDatabaseUrlMissingError` — KHÔNG lặng lẽ rơi về engine
 * nhị phân như trước (nguyên nhân khung "Đang tải…" 200 + sitemap co
 * 136/592 ở delta audit A1). Xem `prisma-runtime.ts`.
 */
/** Đường kết nối DB thực tế của client này, cho /api/health báo cáo. */
export let databaseConnectionVia: "hyperdrive" | "database-url" | "binary-engine" =
  "binary-engine";

function hyperdriveConnectionString(): string | undefined {
  try {
    const env = getCloudflareContext().env as {
      HYPERDRIVE?: { connectionString?: string };
    };
    return env.HYPERDRIVE?.connectionString || undefined;
  } catch {
    // Ngoài request context Cloudflare (build, Vercel, local): không có
    // binding, đi đường DATABASE_URL.
    return undefined;
  }
}

/** Pool pg của từng client adapter-pg, để đóng tường minh cuối request. */
const poolByClient = new WeakMap<PrismaClient, Pool>();

function createPrisma(): PrismaClient {
  const mode = resolvePrismaRuntimeMode({
    SCIENCEPEDIA_RUNTIME: process.env.SCIENCEPEDIA_RUNTIME,
    DATABASE_URL: url,
    NEXT_PHASE: process.env.NEXT_PHASE,
  });
  if (mode === "adapter-pg") {
    // Ưu tiên Hyperdrive nếu Worker có binding HYPERDRIVE: kết nối thẳng
    // pg + TLS startTls từ workerd tới Supavisor pooler bị đóng không
    // ErrorResponse ("Connection terminated unexpectedly" ~600ms, chuỗi
    // kết nối đúng dạng — health target 2026-12-15), còn Hyperdrive giữ
    // pool + TLS phía Cloudflare, Worker chỉ nối chặng nội bộ không TLS.
    // Chưa có binding thì giữ đường DATABASE_URL như cũ.
    const hyperdriveUrl = hyperdriveConnectionString();
    databaseConnectionVia = hyperdriveUrl ? "hyperdrive" : "database-url";
    const duringBuild = process.env.NEXT_PHASE === "phase-production-build";
    const pool = new Pool(
      pgPoolConfig(hyperdriveUrl ?? (url as string), {
        viaHyperdrive: Boolean(hyperdriveUrl),
        duringBuild,
      }),
    );
    const client = new PrismaClient({
      adapter: new PrismaPg(pool),
      log: [...log],
    });
    poolByClient.set(client, pool);
    if (duringBuild) {
      // Build chỉ đọc nên gọi lại là an toàn — xem build-db-retry.ts.
      return client.$extends({
        query: {
          $allOperations: ({ args, query }) =>
            retryOnConnectionError(() => query(args)),
        },
      }) as unknown as PrismaClient;
    }
    return client;
  }
  return new PrismaClient({
    ...(url ? { datasourceUrl: url } : {}),
    log: [...log],
  });
}

/**
 * Tạo client ngay lúc nạp module, nhưng lỗi cấu hình không được giết cả
 * module: `/api/health` import `prisma` để BÁO lỗi — nếu import ném thì
 * health thành trang 500 HTML và mất đúng thông tin cần chẩn đoán.
 * Vì vậy lỗi được giữ lại và ném ra ở lần chạm đầu tiên vào client
 * (mọi truy vấn, kể cả `$queryRaw` của health): trang DB hiện trạng
 * thái lỗi + thử lại, health trả JSON chứa tên lỗi, log có nguyên nhân.
 * Đường bình thường không qua proxy — client thật như cũ.
 */
function createPrismaOrThrowingProxy(): PrismaClient {
  try {
    return globalForPrisma.prisma ?? createPrisma();
  } catch (error) {
    console.error("[prisma] không tạo được client:", error);
    return new Proxy({} as PrismaClient, {
      get() {
        throw error;
      },
    });
  }
}

/**
 * Trên Workers, client/pool KHÔNG được dùng chung qua các request:
 * socket mở trong request này không dùng được ở request khác (I/O
 * isolation của workerd). Client toàn cục chạy được request đầu rồi
 * treo ~15s và ném P2010 ở các request sau — đúng triệu chứng
 * 2026-12-16 sau khi Hyperdrive binding lên: health lần đầu
 * `database.ok: true, via: "hyperdrive"` (370ms), sau đó P2010 đều
 * đặn 15,4s. Vì vậy ở chế độ adapter-pg, mỗi request một
 * Pool + PrismaClient riêng, cache theo object context của request
 * (WeakMap — request xong là client được thu hồi; Hyperdrive giữ
 * pool thật phía Cloudflare nên tạo client mới mỗi request là rẻ).
 * Trong cùng một request mọi lần chạm `prisma` dùng chung một client
 * nên `$transaction` vẫn nguyên vẹn. Ngoài request context
 * Cloudflare (build tĩnh) rơi về client toàn cục như cũ.
 */
const prismaPerRequest = new WeakMap<object, PrismaClient>();

/**
 * Đóng client/pool của request sau khi response xong.
 *
 * Client mỗi request mà không đóng thì socket tới Hyperdrive sống
 * qua nhiều request trong cùng isolate (timer idle của pg không
 * chạy khi isolate bị đóng băng giữa các request), tích tụ tới khi
 * cạn slot pool phía Hyperdrive (~20 origin, gói Free): mọi truy
 * vấn sau chờ ~15s rồi ném 58000 "Timed out while waiting for an
 * open slot in the pool" (log Observability 2026-12-16, kể cả
 * health một truy vấn). `after()` chạy sau khi response đã gửi —
 * đúng điểm an toàn để $disconnect + pool.end(). Ngoài request
 * store của Next (after ném lỗi) thì dự phòng bằng waitUntil trì
 * hoãn, vẫn hơn là rò kết nối vô hạn.
 */
function scheduleRequestClientCleanup(client: PrismaClient): void {
  const close = async () => {
    await client.$disconnect().catch(() => undefined);
    await poolByClient.get(client)?.end().catch(() => undefined);
  };
  try {
    after(close);
  } catch {
    try {
      const ctx = getCloudflareContext().ctx as
        | { waitUntil?: (promise: Promise<unknown>) => void }
        | undefined;
      ctx?.waitUntil?.(
        new Promise((resolve) => setTimeout(resolve, 20_000)).then(close),
      );
    } catch {
      // Không có cơ chế đóng: idleTimeout ngắn của pool là lưới cuối.
    }
  }
}

function prismaForCurrentRequest(): PrismaClient {
  let contextKey: object | undefined;
  try {
    const context = getCloudflareContext() as {
      ctx?: object;
      env?: object;
    };
    contextKey = context.ctx ?? context.env;
  } catch {
    contextKey = undefined;
  }
  if (!contextKey) return createPrismaOrThrowingProxy();
  let client = prismaPerRequest.get(contextKey);
  if (!client) {
    client = createPrisma();
    prismaPerRequest.set(contextKey, client);
    scheduleRequestClientCleanup(client);
  }
  return client;
}

const isCloudflareRuntime = process.env.SCIENCEPEDIA_RUNTIME === "cloudflare";

export const prisma: PrismaClient = isCloudflareRuntime
  ? new Proxy({} as PrismaClient, {
      get(_target, property) {
        const client = prismaForCurrentRequest();
        const value = Reflect.get(client, property, client);
        return typeof value === "function" ? value.bind(client) : value;
      },
    })
  : createPrismaOrThrowingProxy();

if (!isCloudflareRuntime && process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
