import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import { notFound } from "next/navigation";
import { Inter, Playfair_Display } from "next/font/google";
import { hasLocale } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";

import { routing, type Locale } from "@/i18n/routing";
import { getNavigationCategories } from "@/server/queries";
import { Providers } from "@/components/providers";
import { ClientMessagesProvider } from "@/i18n/client-messages-provider";
import { SiteHeader, type NavCategory } from "@/components/layout/site-header";
import { SearchHeaderForm } from "@/components/search/search-header-form";
import { FooterSlot } from "@/components/layout/footer-slot";
import { BottomTabBar } from "@/components/layout/bottom-tab-bar";
import { HashScroll } from "@/components/layout/hash-scroll";
import { SiteFooter } from "@/components/layout/site-footer";
import { Toaster } from "@/components/ui/sonner";
import { SearchCommandMount } from "@/components/search/search-command-mount";
import { BOOT_GUARD_SCRIPT } from "@/lib/chunk-reload";
import { absoluteUrl } from "@/lib/utils";
import { websiteJsonLd } from "@/lib/seo";
import { JsonLd } from "@/components/json-ld";

import "../globals.css";

const inter = Inter({
  subsets: ["latin", "vietnamese"],
  variable: "--font-inter",
  display: "swap",
});

const playfair = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  variable: "--font-display",
  display: "swap",
  /* PERF-07 (kiểm toán UX 2026-12-15): không preload Playfair. Font
     display chỉ dùng cho tiêu đề, còn preload tranh băng thông với
     CSS/JS/ảnh LCP ở mọi route — kể cả trang công cụ gần như không có
     chữ display ở viewport đầu. `display: swap` + metric dự phòng của
     next/font giữ nguyên: tiêu đề hiện bằng font dự phòng rồi đổi sang
     Playfair khi tải xong, không chặn chữ. Inter vẫn preload vì là
     font thân bài ở mọi trang. */
  preload: false,
});

export function generateStaticParams() {
  return routing.locales.map((locale) => ({ locale }));
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  /* Bắt buộc để `env(safe-area-inset-*)` có giá trị thật trên iOS:
     thiếu `cover`, inset luôn 0 và mọi đệm vùng an toàn trong mã
     (tab bar, sân khấu immersive, khay nổi) thành vô tác dụng —
     tab bar dính vạch home-indicator (MOB-02). Bật kèm đệm
     inset-top ở header/sheet và trừ inset-top trong công thức
     chiều cao sân khấu, để nội dung không trượt dưới notch khi
     chạy PWA standalone. */
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#070e1c" },
  ],
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "site" });

  return {
    metadataBase: new URL(absoluteUrl("/")),
    title: {
      default: `${t("name")} — ${t("tagline")}`,
      template: `%s · ${t("name")}`,
    },
    description: t("description"),
    applicationName: t("name"),
    manifest: "/manifest.webmanifest",
    icons: {
      icon: [{ url: "/favicon-v2.png", type: "image/png", sizes: "64x64" }],
      apple: [{ url: "/apple-touch-icon-v2.png", sizes: "180x180" }],
    },
    formatDetection: { telephone: false },
  };
}

/**
 * Lĩnh vực trên thanh điều hướng lấy thẳng từ CSDL — trước đây danh sách bị
 * ghim cứng nên thêm lĩnh vực mới là menu không có.
 *
 * `getNavigationCategories` (không phải `getRootCategories`): dữ liệu cache ở
 * layout đặt nhịp tái dựng cho MỌI trang — xem chú thích của hàm ấy. Bọc
 * try/catch để `next build` không gãy khi không kết nối được CSDL.
 */
async function navCategories(): Promise<NavCategory[]> {
  try {
    return await getNavigationCategories();
  } catch (error) {
    console.warn("[layout] không nạp được danh mục:", (error as Error).message);
    return [];
  }
}

export default async function LocaleLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();

  // Bật static rendering cho toàn bộ cây bên dưới
  setRequestLocale(locale);

  const categories = await navCategories();
  const tNav = await getTranslations({ locale, namespace: "nav" });

  return (
    <html
      lang={locale}
      // `dark` tĩnh: giao diện tối là chính thức duy nhất (P1-8,
      // docs/decisions/) — không còn next-themes chèn lớp lúc chạy.
      className={`dark ${inter.variable} ${playfair.variable}`}
    >
      <head>
        {/* Phải nằm trong HTML, không trong bundle: nó cứu đúng lúc bundle đã mất. */}
        <script dangerouslySetInnerHTML={{ __html: BOOT_GUARD_SCRIPT }} />
      </head>
      <body className="min-h-dvh font-sans">
        {/* Hiệu ứng hiện dần dựng sẵn opacity:0 vào HTML rồi mới gỡ ra bằng JS.
            Không có JS thì nội dung sẽ vô hình vĩnh viễn — trả lại ngay. */}
        <noscript>
          <style>{`[style*="opacity:0"]{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        {/* Chỉ namespace toàn cục xuống client (PERF-01) — segment
            cần thêm tự khai ở layout của nó. */}
        <ClientMessagesProvider locale={locale}>
          <Providers>
            <HashScroll />

            <JsonLd data={websiteJsonLd(locale as Locale)} />
            <a
              href="#main"
              className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-skip-link focus:rounded-full focus:bg-primary focus:px-5 focus:py-2 focus:text-primary-foreground"
            >
              {tNav("skipToContent")}
            </a>
            <div className="flex min-h-dvh flex-col">
              <SiteHeader
                categories={categories}
                search={<SearchHeaderForm locale={locale as Locale} />}
              />
              <main id="main" className="flex-1">
                {children}
              </main>
              <FooterSlot>
                <SiteFooter locale={locale as Locale} />
              </FooterSlot>
            </div>
            {/* Thanh tab dưới đáy (chỉ điện thoại): điều hướng cố định
                duy nhất của site trên mobile — xem `bottom-tab-bar.tsx`.
                Component tự render khoảng đệm trong luồng kèm theo để
                cuối footer không bị thanh che. */}
            <BottomTabBar />
            {/* Lối tắt bàn phím ⌘K/Ctrl+K (P1-8) — không render gì
                cho tới lần bấm đầu tiên. */}
            <SearchCommandMount />
            <Toaster />
          </Providers>
        </ClientMessagesProvider>
      </body>
    </html>
  );
}
