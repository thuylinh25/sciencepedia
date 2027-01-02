import path from "node:path";
import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

import slugRedirects from "./src/generated/slug-redirects.json";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * Host phát ảnh tĩnh. Phải khớp với `NEXT_PUBLIC_ASSET_BASE_URL` trong
 * `src/lib/asset.ts` — giữ cùng một giá trị mặc định ở hai nơi vì next.config
 * không import được module dùng path alias `@/`.
 */
const ASSET_HOST = new URL(
  process.env.NEXT_PUBLIC_ASSET_BASE_URL ??
    "https://assets.sciencepedia.vn",
).hostname;

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // Có lockfile ở thư mục cha, nếu không ghim thì Next đoán nhầm gốc workspace
  outputFileTracingRoot: path.resolve(process.cwd()),
  /**
   * `standalone` gói sẵn server + đúng những file node_modules cần thiết,
   * dùng cho Docker / VPS. Bật qua biến môi trường chứ không bật mặc định:
   * Vercel tự lo phần đóng gói và không cần chế độ này.
   */
  output:
    process.env.NEXT_OUTPUT_STANDALONE === "true" ? "standalone" : undefined,
  images: {
    /*
     * Tắt HẲN bộ tối ưu ảnh (`/_next/image`). Hạn mức Image Optimization của
     * Vercel đã cạn từ 2026-09-16 (HTTP 402) — xem docs/architecture.md, mục
     * "Ảnh tĩnh KHÔNG đi qua `/_next/image`". Mọi chỗ hiện có đã tránh nó
     * (`<AssetImage>`, `unoptimized` từng chỗ); cờ này để một `next/image` thêm
     * về sau cũng không thể gọi tới bộ tối ưu. Đánh đổi: `next/image` mới sẽ
     * không có `srcset` — ảnh nhiều cỡ thì dùng `<AssetImage>`.
     *
     * `remotePatterns` giữ lại: bỏ cờ này là cổng host vẫn đúng như cũ.
     */
    unoptimized: true,
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      // Cloudflare R2 — ảnh tĩnh của giao diện (hero, bìa thiên thể, ô khám
      // phá). Host đọc từ chính biến mà `src/lib/asset.ts` dùng để dựng URL:
      // một nguồn sự thật, nên đổi sang tên miền riêng không thể quên mở cổng
      // ở đây rồi ngồi đoán vì sao `next/image` trả 400.
      { protocol: "https", hostname: ASSET_HOST },
      // Địa chỉ cũ của cùng bucket: bài đăng trước 2026-12-31 còn lưu nó.
      { protocol: "https", hostname: "pub-2f39abf8661142edaf3c3c48f755ffa8.r2.dev" },
      // Supabase Storage — bucket CŨ: ảnh mới đã sang R2, nhưng URL cũ còn
      // trỏ vào đây (xem trang privacy) nên cổng này giữ tới khi chắc chắn
      // không còn URL nào dùng. Chỉ mở đúng đường dẫn public object.
      {
        protocol: "https",
        hostname: "*.supabase.co",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: "*.supabase.in",
        pathname: "/storage/v1/object/public/**",
      },
      // Nguồn ảnh ngoài dùng cho dữ liệu seed và ảnh dẫn nguồn
      { protocol: "https", hostname: "images.unsplash.com" },
      { protocol: "https", hostname: "plus.unsplash.com" },
      { protocol: "https", hostname: "science.nasa.gov" },
      { protocol: "https", hostname: "upload.wikimedia.org" },
      { protocol: "https", hostname: "thumb.wikimedia.org" },
      // Ảnh Trái Đất toàn cảnh của camera EPIC trên vệ tinh DSCOVR
      { protocol: "https", hostname: "epic.gsfc.nasa.gov" },
    ],
  },
  experimental: {
    optimizePackageImports: [
      "lucide-react",
      "framer-motion",
      "@react-three/drei",
    ],

    /**
     * Dựng tối đa 4 trang tĩnh cùng lúc, thay cho mặc định 8.
     *
     * 268 trang nội dung, mỗi trang vài truy vấn Prisma, dựng song song trên
     * nhiều worker — đó là thứ làm build trên Vercel chết với P2024 (hết
     * connection pool) quanh trang thứ 60. Xem chú thích dài trong
     * `src/lib/prisma.ts` để biết vì sao chỗ nghẽn nằm ở pooler chứ không ở
     * Prisma.
     *
     * Đây là nửa thứ hai của cùng một phép chữa: `prisma.ts` hạ số kết nối mỗi
     * worker, còn chỗ này hạ số worker chạy cùng lúc. Chỉ làm một trong hai thì
     * tổng tải vẫn có thể vượt pooler khi máy build có nhiều nhân hơn.
     *
     * Build lâu hơn. Đổi lại nó chạy xong.
     */
    staticGenerationMaxConcurrency: 4,

    /**
     * Thử lại 2 lần trước khi bỏ cuộc trên một trang.
     *
     * Hết pool là lỗi NHẤT THỜI: chờ một nhịp rồi gọi lại thì gần như luôn
     * được. Mặc định Next dừng cả build ngay ở trang đầu tiên hỏng, nên một cú
     * nghẽn thoáng qua giết luôn bản triển khai. Ba lần thử không giấu được
     * lỗi thật — hỏng thật thì hỏng cả ba.
     */
    staticGenerationRetryCount: 2,
  },
  /* Mặc định 60 giây không đủ cho các lượt thử lại khi CSDL nghẽn lúc build
     (`src/lib/build-db-retry.ts`): Next sẽ giết trang trước khi nối lại được. */
  staticPageGenerationTimeout: 300,
  /*
   * `sharp` là thư viện native. Để Next gói nó vào bundle server thì bản nhị
   * phân đúng nền tảng bị bỏ lại — nó phải được `require` lúc chạy. `/api/upload`
   * dùng sharp để dựng các cỡ ảnh ngay khi biên tập viên tải lên.
   */
  serverExternalPackages: ["@prisma/client", "bcryptjs", "sharp"],
  /**
   * Đổi slug bài viết thì URL cũ phải còn sống.
   *
   * Danh sách sinh ra từ bảng `ArticleSlugRedirect` bằng
   * `npm run redirects:sync`. Bảng là nguồn sự thật; tệp JSON là bản kết xuất
   * và PHẢI được commit — luật chỉ có hiệu lực sau khi deploy.
   *
   * ## Vì sao không để `page.tsx` tự tra bảng lúc chạy
   *
   * Nó CÓ tra, và cách ấy KHÔNG hoạt động. Đo 2026-09-21 trên Next 15.5.25,
   * cả dev lẫn production: hàng tra được, `status` đúng `PUBLISHED`,
   * `permanentRedirect` được gọi đúng đường dẫn và có ném — nhưng phản hồi
   * vẫn là HTTP 200 kèm trang 404 mặc định của Next. Cú ném bị nuốt. Cùng họ
   * với lỗi ghi ở đầu `page.tsx`: `notFound()` trong route động cũng trả 200.
   *
   * Luật ở đây chạy trước khi React render nên không dính lỗi đó. Lệnh tra
   * bảng trong `page.tsx` vẫn giữ: vô hại, và ngày Next sửa lỗi thì nó đỡ
   * được quãng giữa lúc đổi slug và lúc deploy.
   *
   * ## Vì sao mỗi slug sinh ra HAI luật
   *
   * Dòng có tiền tố giữ đúng locale của người đọc. Dòng không tiền tố trỏ
   * cứng về `/vi` — không phải vì muốn thế, mà vì không còn lựa chọn: đo
   * 2026-09-21, middleware next-intl KHÔNG chèn locale cho `/articles/…`.
   * `/articles/mat-trang` (slug đang sống) trả thẳng 404, trong khi `/` vẫn
   * chuyển đúng sang `/vi`. Bỏ dòng không tiền tố đi là để link thân bài viết
   * dạng `/articles/…` chết hẳn.
   *
   * Hệ quả còn tồn: mọi URL bài KHÔNG tiền tố mà không nằm trong danh sách
   * này vẫn 404. Đó là lỗi riêng của tầng định tuyến, chưa sửa ở đây.
   *
   * 301 chứ không 307: đây là đổi tên vĩnh viễn, và 301 mới gộp được tín hiệu
   * xếp hạng về URL mới. Đánh đổi phải biết trước: trình duyệt và CDN nhớ 301
   * gần như vĩnh viễn, nên đảo lại quyết định này về sau là đắt.
   */
  /**
   * Danh mục, thẻ, `/articles`, `/tools` là trang tĩnh, nên tham số phải nằm trong đường
   * dẫn: `?page=3` người đọc thấy được chuyển ngầm sang `/page/3`. Địa chỉ,
   * canonical và liên kết phân trang giữ nguyên dạng `?page=`.
   */
  async rewrites() {
    return {
      beforeFiles: [
        {
          source: "/:locale(vi|en)/:kind(categories|tags)/:slug",
          has: [{ type: "query" as const, key: "page", value: "(?<page>[2-9]|[1-9]\\d{1,3})" }],
          destination: "/:locale/:kind/:slug/page/:page",
        },
        // Bộ lọc đứng TRƯỚC số trang: `?type=news&page=2` phải vào route lọc.
        ...["type", "reading", "sort"].map((key) => ({
          source: "/:locale(vi|en)/articles",
          has: [{ type: "query" as const, key }],
          destination: "/:locale/articles/filter",
        })),
        {
          source: "/:locale(vi|en)/articles",
          has: [{ type: "query" as const, key: "page", value: "(?<page>[2-9]|[1-9]\\d{1,3})" }],
          destination: "/:locale/articles/page/:page",
        },
        {
          source: "/:locale(vi|en)/tools",
          has: [{ type: "query" as const, key: "view", value: "models" }],
          destination: "/:locale/tools/models",
        },
      ],
      afterFiles: [],
      fallback: [],
    };
  },

  async redirects() {
    return [
      /* Gộp mục lục (kiểm toán kiến trúc 2026-12-14, P1-2): trang
         `/models` cũ đã gộp vào mục lục công cụ duy nhất `/tools` ở
         chế độ xem Thư viện mô hình. 301 THẬT (`statusCode: 301`,
         không phải `permanent: true` — Next dịch cờ đó thành 308)
         để tín hiệu xếp hạng của `/models` gộp về địa chỉ mới và
         link fanpage/bên ngoài dẫn tới `/models` còn sống. Dòng
         không tiền tố trỏ về `/vi` như các luật slug dưới đây:
         middleware next-intl không chèn locale cho đường dẫn này.
         Tham số truy vấn lạ (utm_…) được Next giữ nguyên khi chuyển
         hướng; `view=models` trong đích thắng nếu trùng khoá. */
      {
        source: "/:locale(vi|en)/models",
        destination: "/:locale/tools?view=models",
        statusCode: 301,
      },
      {
        source: "/models",
        destination: "/vi/tools?view=models",
        statusCode: 301,
      },
      /* URL chính sách không tiền tố locale: màn hình chấp thuận OAuth
         của Google và App Review của Meta truy cập đúng URL đã khai
         (https://sciencepedia.vn/privacy) bằng máy, không đăng nhập.
         Middleware next-intl không chèn locale cho đường dẫn này nên
         trước đây nó trả 404 dù /vi/privacy vẫn sống. */
      {
        source: "/privacy",
        destination: "/vi/privacy",
        statusCode: 301,
      },
      {
        source: "/privacy-policy",
        destination: "/vi/privacy",
        statusCode: 301,
      },
      {
        source: "/terms",
        destination: "/vi/terms",
        statusCode: 301,
      },
      ...slugRedirects.flatMap(({ from, to }) => [
        {
          source: `/:locale(vi|en)/articles/${from}`,
          destination: `/:locale/articles/${to}`,
          permanent: true,
        },
        {
          source: `/articles/${from}`,
          destination: `/vi/articles/${to}`,
          permanent: true,
        },
      ]),
    ];
  },
  async headers() {
    return [
      {
        /*
         * PERF-09 (kiểm toán UX 2026-12-15): asset tĩnh của bầu trời
         * đêm trong `public/night-sky/` (engine VirtualSky 158.822 B,
         * stuquery 11.090 B, panorama 2.372.806 B + bản nhẹ 468.534 B,
         * JSON sao/ranh giới) trước đây phục vụ với
         * `Cache-Control: public, max-age=0, must-revalidate` — mỗi
         * lần quay lại đều revalidate toàn bộ, khác hẳn asset
         * `/_next/static` và R2 immutable.
         *
         * Không đặt `immutable`/một năm: tên tệp không mang dấu vân
         * nội dung và engine vendored vẫn nhận PATCH tại chỗ (xem
         * NOTICE.md trong thư mục) — đệm vĩnh viễn sẽ giữ bản cũ
         * không gọi về được. Một ngày tươi + một tuần
         * stale-while-revalidate: lượt quay lại trong ngày không chạm
         * mạng; sau một ngày trình duyệt dùng bản đệm ngay và
         * revalidate ở nền, PATCH mới nhất chậm nhất tới ở lượt sau.
         */
        source: "/night-sky/:path*",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      // CesiumJS: đường dẫn mang số phiên bản nên đệm vĩnh viễn được.
      // Dữ liệu đóng gói thì tên tệp cố định, chỉ đệm một ngày.
      {
        source: "/cesium/:path*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
      {
        source: "/data/earth-explorer/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=86400, stale-while-revalidate=604800",
          },
        ],
      },
      /*
       * Cache edge cho route công khai nặng CPU, nội dung chậm đổi.
       * Đo production 21/12/2026: sitemap.xml (254KB, 5 truy vấn) và
       * robots.txt trả `max-age=0` nên Cloudflare revalidate mỗi lượt bot,
       * sinh lại toàn bộ trên Worker, chạm trần CPU free tier; /vi/tools và
       * /vi/articles SSR mỗi lượt (private, no-store) dù HTML công khai,
       * không cá nhân hoá (đăng nhập đọc phía client). s-maxage chỉ CDN
       * dùng; phản hồi có Set-Cookie Cloudflare tự BYPASS.
       */
      {
        source: "/sitemap.xml",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/robots.txt",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=0, s-maxage=86400, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/:locale(vi|en)/tools",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=0, s-maxage=86400, stale-while-revalidate=86400",
          },
        ],
      },
      {
        source: "/:locale(vi|en)/articles",
        headers: [
          {
            key: "Cache-Control",
            value:
              "public, max-age=0, s-maxage=300, stale-while-revalidate=3600",
          },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};

export default withNextIntl(nextConfig);
