"use client";

import { useCallback, useEffect, useState } from "react";
import { List, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";

import type { Locale } from "@/i18n/routing";
import type { SkyView } from "@/hooks/use-aladin";
import { formatCoordinates } from "@/lib/sky-coords";
import {
  DEFAULT_SURVEY,
  SKY_SURVEYS,
  SKY_TARGETS,
  VISIBILITY_LABELS,
  findSkyTarget,
  type SkyObjectKind,
  type SkySurvey,
  type SkyTarget,
} from "@/lib/sky-data";
import { cn } from "@/lib/utils";
import {
  AladinSearch,
  targetToView,
  type SkySearchResult,
} from "@/components/sky/aladin-search";
import { AladinViewer } from "@/components/sky/aladin-viewer";
import { SkyObjectPanel } from "@/components/sky/sky-object-panel";
import {
  GlassPill,
  HideUiButton,
  PillButton,
  PillDivider,
  RestoreUiButton,
  useCompactDefaultHidden,
  useImmersiveChrome,
} from "@/components/immersive/immersive-chrome";
import { StageFrame } from "@/components/immersive/stage-frame";
import { ToolBreadcrumb } from "@/components/tools/tool-breadcrumb";
import { AssetImage } from "@/components/ui/asset-image";
import { Button } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";

/**
 * Vỏ trang bản đồ bầu trời: ô tìm kiếm, khung bản đồ, bộ chọn survey và danh
 * sách thiên thể.
 *
 * ## Vì sao đây là Client Component mà vẫn không hại SEO
 *
 * Client Component vẫn được render ra HTML ở server. Toàn bộ chữ trên trang —
 * tên, chòm sao, mô tả, toạ độ — có mặt trong HTML đầu tiên và Google đọc
 * được mà không cần chạy JavaScript. Thứ duy nhất không SSR là chính khung
 * WebGL, mà khung đó không chứa chữ nào để index.
 *
 * ## Vì sao khung nhìn nằm ở đây chứ không trong khung bản đồ
 *
 * Ba nguồn cùng ra lệnh cho bản đồ: ô tìm kiếm, danh sách thiên thể, bộ chọn
 * survey. Để trạng thái ở component cha là cách duy nhất giữ ba nguồn đó khỏi
 * giẫm lên nhau, và giữ luồng dữ liệu một chiều.
 *
 * ## Vì sao `?object=` đọc trong effect chứ không nhận từ server
 *
 * Đọc `searchParams` ở page sẽ biến cả route thành dynamic — mất hẳn bản
 * tĩnh, trong khi trang này không có một truy vấn CSDL nào để mà cần dynamic.
 * Đọc bằng `useSearchParams` thì Next đòi bọc Suspense và trả rỗng lúc
 * prerender, tức là vẫn phải xử lý trường hợp "chưa biết".
 *
 * Đọc trong effect sau khi mount là đường duy nhất giữ được cả ba: route tĩnh
 * hoàn toàn, HTML server và lần render đầu ở client giống hệt nhau (không có
 * hydration mismatch), và deep link vẫn tới đúng thiên thể — kịp trước cả lúc
 * Aladin nạp xong.
 */
export function SkyMap() {
  const t = useTranslations("sky");
  const locale = useLocale() as Locale;

  const initial = SKY_TARGETS[0];
  const initialView = targetToView(initial);

  /**
   * Nhóm đang lọc. `null` là xem tất cả.
   *
   * Mười thiên thể chưa đủ nhiều để bắt buộc phải lọc, nhưng chúng thuộc năm
   * loại vật thể khác hẳn nhau — thiên hà, tinh vân, cụm sao, sao, hố đen —
   * và người vào đây thường đang quan tâm đúng một loại. Bộ lọc biến một
   * danh sách phải đọc hết thành một danh sách chọn được.
   */
  const [kind, setKind] = useState<SkyObjectKind | null>(null);

  const [view, setView] = useState<SkyView>(
    initialView ?? { ra: 0, dec: 0, fovDeg: 60 },
  );
  const [label, setLabel] = useState(nameOf(initial, locale));
  const [activeId, setActiveId] = useState<string | null>(initial.id);
  const [survey, setSurvey] = useState(initial.survey ?? DEFAULT_SURVEY);

  /* Mẫu "pill kính + ẩn giao diện" (Linh duyệt 2026-12-14): bộ chọn
   * khảo sát dời từ thanh dưới khung vào pill kính nổi đáy khung bản
   * đồ; ẩn giao diện mờ ô tìm kiếm, pill và bảng thông tin. Danh
   * sách thiên thể + chú giải khảo sát ở dưới là nội dung đọc nên
   * không mờ. Toàn màn hình của Aladin là lớp fixed riêng (z-70)
   * phủ trên pill — trong toàn màn hình, bảng fullscreenInfo vẫn là
   * điều hướng như cũ, pill chỉ thuộc khung nhúng. */
  const chrome = useImmersiveChrome();
  useCompactDefaultHidden(chrome); // mobile mặc định chỉ icon mắt (Linh 22/12/2026)

  /* Ngăn kéo danh mục thiên thể trong sân khấu (tràn viền 2026-12-14):
     đường đi nhanh tới 10 thiên thể mà không phải cuộn xuống lưới thẻ
     đọc ở dưới. Mặc định đóng — sân khấu là đài quan sát, danh mục là
     lớp phủ gọi khi cần, cùng vai với bảng fullscreenInfo. */
  const [catalogOpen, setCatalogOpen] = useState(false);

  /**
   * Ghi lựa chọn vào URL để chia sẻ được, nhưng bằng `replaceState` chứ không
   * qua router: điều hướng thật sẽ dựng lại cây React và giết luôn instance
   * Aladin đang giữ ô tile của vùng trời đang xem.
   */
  const syncUrl = useCallback((targetId: string | null) => {
    const url = new URL(window.location.href);
    if (targetId) url.searchParams.set("object", targetId);
    else url.searchParams.delete("object");
    window.history.replaceState(null, "", url);
  }, []);

  const applyTarget = useCallback(
    (target: SkyTarget) => {
      /*
       * Cuộn lên khung bản đồ trước khi đổi mục tiêu.
       *
       * Danh sách thiên thể nằm dưới khung bản đồ, nên khi bấm một thẻ ở hàng
       * thứ hai trở xuống thì khung bản đồ đã ra khỏi tầm nhìn. Bản đồ đổi
       * đúng mục tiêu nhưng người bấm không thấy gì đổi cả — họ kết luận nút
       * hỏng, đúng như đã xảy ra với dải "Khám phá tiếp".
       *
       * `block: "start"` chứ không phải `"center"`: khung bản đồ cao gần bằng
       * màn hình, căn giữa nó thì mép trên bị đẩy lên khỏi tầm nhìn.
       */
      document
        .getElementById("sky-map-frame")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });

      const next = targetToView(target);
      if (!next) return;

      /*
       * Khung nhìn phải mang survey ĐÃ GIẢI, không để trống.
       *
       * Đây là chỗ sinh ra lỗi "ảnh bầu trời vỡ thành hình thoi", tái hiện
       * được bằng Chrome điều khiển từ xa và tìm ra bằng nhật ký mạng: sau
       * khi bấm thẻ M87, trình duyệt chỉ xin tile Norder1 và Norder4 — dấu
       * hiệu của Mellinger (maxOrder 4), không phải DSS2 (maxOrder 9).
       *
       * Nguyên nhân: chỉ những thiên thể mà survey mặc định không cho thấy
       * được mới khai `survey` riêng, nên `targetToView`
       * trả `undefined` cho phần lớn mục tiêu. Bản cũ đặt `undefined` đó thẳng vào khung nhìn
       * rồi đặt chip UI ở MỘT state khác — hai đường không gặp nhau.
       * `goTo` có chốt `if (view.survey)` nên nó bỏ qua, và lớp ảnh giữ
       * nguyên survey của mục tiêu TRƯỚC. Mục tiêu đầu tiên của trang là Tâm
       * Dải Ngân Hà, khai Mellinger — nên mọi cú bấm sau đó đều phóng to một
       * ảnh ghép góc rộng và người xem thấy hình thoi HEALPix.
       *
       * Tệ hơn cả ảnh vỡ: hàng chip vẫn sáng ở "DSS2". Giao diện nói sai thứ
       * đang hiển thị, nên không ai lần ra được vì sao ảnh xấu.
       *
       * Giải survey MỘT lần ở đây rồi dùng chung cho cả khung nhìn lẫn chip
       * là cách duy nhất giữ hai thứ đó không lệch nhau.
       */
      const nextSurvey = next.survey ?? DEFAULT_SURVEY;

      setView({ ...next, survey: nextSurvey });
      setLabel(nameOf(target, locale));
      setActiveId(target.id);
      setSurvey(nextSurvey);
      syncUrl(target.id);
    },
    [locale, syncUrl],
  );

  const applySearch = useCallback(
    (result: SkySearchResult) => {
      if (result.target) {
        applyTarget(result.target);
        return;
      }

      // Kết quả tự do (toạ độ hoặc Sesame): giữ nguyên survey người dùng đang
      // xem, vì chúng ta không biết gì về thiên thể để mà chọn hộ.
      setView({ ...result.view, survey });
      setLabel(result.label);
      setActiveId(null);
      syncUrl(null);
    },
    [applyTarget, survey, syncUrl],
  );

  /**
   * Deep link `?object=`. Giải bằng `findSkyTarget` chứ không tra theo id:
   * tham số này đến từ cả link người dùng chia sẻ lẫn khối nhúng trong bài
   * viết (chỗ đó gửi mã catalog), nên nó phải nhận mọi cách gọi tên.
   */
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get("object");
    if (!requested) return;

    const target = findSkyTarget(requested);
    if (target) applyTarget(target);
  }, [applyTarget]);

  /* Khảo sát đang chọn. Rơi về phần tử đầu nếu `survey` mang một id không
     có trong danh mục — trạng thái ấy tới được từ tham số URL do người dùng
     sửa tay, và một dòng chú giải trống trông như lỗi tải. */
  const active =
    SKY_SURVEYS.find((item) => item.id === survey) ?? SKY_SURVEYS[0];

  /* Thiên thể đang xem. `null` khi khung nhìn ở một toạ độ tự do — tìm kiếm
     Sesame hoặc người dùng tự kéo — và bảng thông tin phải nói được cả trạng
     thái đó thay vì giả vờ đang nhắm vào một mục trong danh mục. */
  const activeTarget = SKY_TARGETS.find((item) => item.id === activeId) ?? null;

  const applySurvey = useCallback((surveyId: string) => {
    setSurvey(surveyId);
    setView((current) => ({ ...current, survey: surveyId }));
  }, []);

  return (
    <div data-chrome-hidden={chrome.hidden || undefined}>
      {/* Sân khấu tràn viền kiểu đài quan sát (Linh duyệt 2026-12-14,
          cùng mẫu Hệ Mặt Trời PR #388): bản đồ Aladin sát mép trái/
          phải/dưới dưới header dính, chiều cao trừ header (h-16,
          lg:h-20) và, dưới lg, trừ thanh tab cố định 56px + vùng an
          toàn để pill đáy không chui xuống dưới thanh tab. Tiêu đề
          trang thu thành chip kính góc trên-trái (h1 thật là sr-only
          ở page); ô tìm kiếm phủ ngay dưới chip để đường tra cứu luôn
          nhìn thấy; danh mục thiên thể là ngăn kéo lớp phủ gọi từ
          pill. Nội dung đọc (chú giải khảo sát, bảng thông tin, lưới
          thẻ) ở lại luồng cuộn trong container phía dưới sân khấu. */}
      <StageFrame
        id="sky-map-frame"
        className="scroll-mt-[64px] bg-stage-void lg:scroll-mt-20"
      >
        <AladinViewer
          view={view}
          label={t("viewerLabel", { object: label })}
          activation="visible"
          posterCaption={t("posterCaption", { object: label })}
          showFullscreenToggle
          fullscreenInfo={
            /*
            Toàn màn hình thì khung Aladin là một lớp `fixed` phủ kín cửa
            sổ, và nó nuốt sạch mọi thứ nằm dưới khung: tên thiên thể đang
            xem, toạ độ, bộ chọn khảo sát, chú giải khảo sát, danh sách
            thiên thể. Người xem còn lại một mảng trời không tên và không
            đường đi — đúng lúc họ có nhiều chỗ nhất để dùng những thứ đó.

            Nên bảng này KHÔNG chỉ là chú thích: nó chở theo cả điều hướng.
            Ba khối theo đúng thứ tự câu hỏi người xem hỏi — "tôi đang nhìn
            đâu", "tôi đang nhìn bằng gì", "tôi đi đâu tiếp".
          */
            <div className="space-y-4">
              <div className="pr-6">
                <p className="text-meta text-white/70">{t("centeredOn")}</p>
                <p className="font-display text-base font-semibold">{label}</p>
                <p className="mt-0.5 font-mono text-xs text-white/70">
                  {formatCoordinates(view.ra, view.dec)}
                </p>
              </div>

              <div>
                <SurveySwitcher
                  survey={survey}
                  onSelect={applySurvey}
                  locale={locale}
                  label={t("surveyLabel")}
                  tone="overlay"
                />

                {/* Không đặt `aria-live` ở bản này: dòng chú giải dưới khung
                  vẫn nằm trong DOM khi toàn màn hình, và hai vùng live cùng
                  đọc một nội dung thì trình đọc màn hình nói hai lần. */}
                <p className="mt-2 text-xs leading-relaxed text-white/70">
                  <span className="font-medium text-white">
                    {active.fullName}
                  </span>
                  {" — "}
                  {locale === "en" ? active.blurbEn : active.blurb}
                </p>
              </div>

              <div>
                <p className="text-meta text-white/70">{t("catalogTitle")}</p>
                <ul className="-mx-2 mt-1.5">
                  {SKY_TARGETS.map((target) => (
                    <li key={target.id}>
                      <button
                        type="button"
                        onClick={() => applyTarget(target)}
                        aria-current={
                          activeId === target.id ? "true" : undefined
                        }
                        className={cn(
                          "max-lg:min-h-11 flex w-full items-baseline justify-between gap-3 rounded-lg px-2 py-1.5 text-left text-xs transition-colors hover:bg-white/10",
                          activeId === target.id
                            ? "bg-white/10 font-medium text-white"
                            : "text-white/70",
                        )}
                      >
                        <span className="truncate">
                          {nameOf(target, locale)}
                        </span>
                        <span className="shrink-0 font-mono text-meta text-white/70">
                          {target.catalogId}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          }
          className="absolute inset-0 h-full rounded-none border-0"
        />

        {/* Chip tiêu đề + ô tìm kiếm, góc trên-trái. Bề ngang chừa
            6rem bên phải cho nút toàn màn hình của Aladin (góc
            trên-phải trong khung). Là chrome nên mờ khi ẩn giao
            diện; bản đồ và ghi công trong khung Aladin thì không. */}
        <div
          data-chrome
          className="absolute top-3 left-3 z-20 flex w-[min(24rem,calc(100%-6rem))] flex-col gap-2 sm:top-4 sm:left-4"
        >
          <div className="w-fit max-w-full rounded-2xl border border-white/10 bg-stage-panel/55 px-3.5 py-2 backdrop-blur-glass-md sm:px-4 sm:py-2.5">
            <ToolBreadcrumb href="/space-map" variant="chip" />
            <p className="font-display text-base font-bold text-white sm:text-xl">
              {t("title")}
            </p>
            <p className="mt-0.5 hidden text-xs text-stage-dim sm:block">
              {t("subtitle")}
            </p>
          </div>
          <AladinSearch
            onSelect={applySearch}
            className="w-full [&_input]:h-11 [&_input]:shadow-lg"
          />
        </div>

        {/* Ngăn kéo danh mục: desktop là lớp phủ bên phải, điện thoại
            là tấm trượt đáy phía trên pill. Chọn một thiên thể thì
            bay tới đó; trên màn hẹp ngăn kéo tự đóng để trả sân khấu
            cho bản đồ, desktop giữ mở để đi tiếp nhiều mục. */}
        {catalogOpen && (
          <div
            data-chrome
            role="dialog"
            aria-label={t("catalogTitle")}
            className="absolute inset-x-3 bottom-20 z-20 max-h-[38%] overflow-y-auto rounded-2xl border border-white/15 bg-stage-bar/85 p-3 text-white shadow-overlay backdrop-blur-glass-xl sm:inset-x-auto sm:top-16 sm:right-4 sm:bottom-20 sm:max-h-none sm:w-80"
          >
            <div className="flex items-center justify-between gap-3 px-1">
              <p className="font-display text-sm font-semibold">
                {t("catalogTitle")}
              </p>
              <Button
                type="button"
                variant="stage-ghost"
                size="icon"
                onClick={() => setCatalogOpen(false)}
                aria-label={t("close")}
                className="size-11 shrink-0 text-white/80 hover:bg-white/10 hover:text-white lg:size-11"
              >
                <X className="size-4" aria-hidden />
              </Button>
            </div>

            <div className="mt-1 flex flex-wrap gap-1.5 px-1">
              <Chip
                tone="stage"
                selected={kind === null}
                onClick={() => setKind(null)}
                className={cn(
                  "min-h-11 px-3 transition-colors sm:min-h-9",
                  kind === null
                    ? "border-white bg-white text-stage-panel hover:bg-white"
                    : "border-white/20 bg-transparent text-white/75 hover:bg-white/10 hover:text-white",
                )}
              >
                {t("filterAll")}
              </Chip>
              {PRESENT_KINDS.map((item) => (
                <Chip
                  key={item}
                  tone="stage"
                  selected={kind === item}
                  onClick={() => setKind(item === kind ? null : item)}
                  className={cn(
                    "min-h-11 px-3 transition-colors sm:min-h-9",
                    kind === item
                      ? "border-white bg-white text-stage-panel hover:bg-white"
                      : "border-white/20 bg-transparent text-white/75 hover:bg-white/10 hover:text-white",
                  )}
                >
                  {t(`kind.${item}`)}
                </Chip>
              ))}
            </div>

            <ul className="mt-2">
              {SKY_TARGETS.filter(
                (target) => kind === null || target.kind === kind,
              ).map((target) => (
                <li key={target.id}>
                  <button
                    type="button"
                    onClick={() => {
                      applyTarget(target);
                      if (window.innerWidth < 640) setCatalogOpen(false);
                    }}
                    aria-current={activeId === target.id ? "true" : undefined}
                    className={cn(
                      "flex min-h-11 w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors hover:bg-white/10",
                      activeId === target.id && "bg-white/10",
                    )}
                  >
                    <span className="min-w-0">
                      <span className="block truncate text-sm font-medium">
                        {nameOf(target, locale)}
                      </span>
                      <span className="block truncate text-xs text-white/70">
                        {t("constellation")}{" "}
                        {locale === "en"
                          ? target.constellationEn
                          : target.constellation}
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-xs text-white/70">
                      {target.catalogId}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Pill kính nổi đáy sân khấu: mở danh mục + bộ chọn khảo sát
            + ẩn giao diện. Toàn màn hình của Aladin là lớp fixed
            riêng phủ trên pill — pill chỉ thuộc khung nhúng, trong
            toàn màn hình bảng fullscreenInfo vẫn là điều hướng. */}
        <GlassPill
          label={t("surveyLabel")}
          className="absolute bottom-3 left-1/2 z-20 w-[min(34rem,calc(100%-1.5rem))] -translate-x-1/2 sm:w-auto"
        >
          <PillButton
            onClick={() => setCatalogOpen((open) => !open)}
            pressed={catalogOpen}
            aria-label={t("catalogTitle")}
            aria-expanded={catalogOpen}
          >
            <List className="size-4 shrink-0" aria-hidden />
            <span className="hidden sm:inline">{t("catalogTitle")}</span>
          </PillButton>
          <PillDivider />
          <SurveySwitcher
            survey={survey}
            onSelect={applySurvey}
            locale={locale}
            label={t("surveyLabel")}
            tone="overlay"
          />
          <PillDivider />
          <HideUiButton onHide={chrome.hide} />
        </GlassPill>

        {chrome.hidden && <RestoreUiButton onShow={chrome.show} />}
      </StageFrame>

      <div className="container-page space-y-4 py-6">
        {/* Chú giải cho khảo sát ĐANG CHỌN, luôn hiện.

          Yêu cầu ban đầu là tooltip. Tooltip giải được đúng một nửa bài toán:
          trên thiết bị cảm ứng không có trạng thái hover, nên "hiện khi rê
          chuột" đồng nghĩa với "không bao giờ hiện" cho phần lớn người đọc.

          Nên làm cả hai: thuộc tính `title` vẫn có (rẻ, chạy ngay khi rê chuột
          lên một nút CHƯA chọn), còn một dòng cố định nói về nút ĐANG chọn thì
          ai cũng đọc được.

          `aria-live="polite"`: đổi khảo sát là đổi thứ đang xem, và người dùng
          trình đọc màn hình cần biết điều đó mà không phải đi tìm. */}
        <p
          aria-live="polite"
          className="text-xs leading-relaxed text-muted-foreground"
        >
          <span className="font-medium text-foreground">{active.fullName}</span>
          {" — "}
          {locale === "en" ? active.blurbEn : active.blurb}
        </p>

        {/* Bảng thông tin thiên thể: hộp dữ kiện, các nút đi tiếp, khối "bạn
          đang nhìn thấy gì" và dải thiên thể liên quan. Là chrome của
          mẫu ẩn giao diện nên mờ cùng pill/ô tìm kiếm. */}
        <div data-chrome>
          <SkyObjectPanel
            target={activeTarget}
            label={label}
            ra={view.ra}
            dec={view.dec}
            survey={active}
            onSelect={applyTarget}
          />
        </div>

        {/* --------------------------------------------------- Danh sách thiên thể
          Render ở server cùng phần còn lại của trang: đây là nội dung có chữ,
          và là thứ duy nhất trên trang này mà công cụ tìm kiếm đọc được. */}
        <section className="pt-4">
          <h2 className="font-display text-2xl font-bold tracking-tight">
            {t("catalogTitle")}
          </h2>
          {/* Bộ lọc nhóm. Nút "tất cả" đứng đầu và là mặc định — vào trang
            lần đầu thì thấy hết, không phải chọn gì mới thấy gì. */}
          <div className="mt-4 flex flex-wrap gap-2">
            <Chip
              selected={kind === null}
              onClick={() => setKind(null)}
              className={cn(
                "min-h-10 px-3 py-1 transition-colors lg:min-h-0",
                kind === null
                  ? "border-accent bg-accent/10 text-foreground hover:border-accent"
                  : "bg-transparent text-muted-foreground hover:border-accent/60 hover:text-foreground",
              )}
            >
              {t("filterAll")}
            </Chip>

            {PRESENT_KINDS.map((item) => (
              <Chip
                key={item}
                selected={kind === item}
                onClick={() => setKind(item === kind ? null : item)}
                className={cn(
                  "min-h-10 px-3 py-1 transition-colors lg:min-h-0",
                  kind === item
                    ? "border-accent bg-accent/10 text-foreground hover:border-accent"
                    : "bg-transparent text-muted-foreground hover:border-accent/60 hover:text-foreground",
                )}
              >
                {t(`kind.${item}`)}
              </Chip>
            ))}
          </div>

          <ul className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {SKY_TARGETS.filter(
              (target) => kind === null || target.kind === kind,
            ).map((target) => {
              const visibility = VISIBILITY_LABELS[target.visibility];
              const facts = locale === "en" ? target.factsEn : target.facts;

              return (
                <li key={target.id}>
                  <button
                    type="button"
                    onClick={() => applyTarget(target)}
                    aria-current={activeId === target.id ? "true" : undefined}
                    className={cn(
                      "group flex h-full w-full flex-col overflow-hidden rounded-2xl border text-left transition-colors hover:border-accent",
                      activeId === target.id && "border-accent",
                    )}
                  >
                    {/* Ảnh 16:9 đứng trước mọi thứ khác.
                      Mười thiên thể này khác nhau rõ tới mức một tấm ảnh nói
                      được nhiều hơn cả đoạn mô tả — mà bản trước lại chỉ có
                      chữ, nên M31, M42, M87 và M1 trông giống hệt nhau. */}
                    <span className="relative block aspect-video overflow-hidden bg-stage-void">
                      <AssetImage
                        src={target.image}
                        alt=""
                        sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, calc(100vw - 3rem)"
                        className="object-cover transition-transform duration-500 group-hover:scale-105"
                      />

                      <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-meta text-white/90 backdrop-blur-glass-sm">
                        <span aria-hidden>{visibility.emoji}</span>
                        {locale === "en"
                          ? visibility.labelEn
                          : visibility.label}
                      </span>
                    </span>

                    <span className="flex flex-1 flex-col p-4">
                      <span className="flex items-baseline justify-between gap-3">
                        <h3 className="font-display font-semibold">
                          {nameOf(target, locale)}
                        </h3>
                        <span className="shrink-0 font-mono text-xs text-muted-foreground">
                          {target.catalogId}
                        </span>
                      </span>

                      {/* Tên chòm sao đứng trơ một mình đọc ra vô nghĩa — người
                        đọc không biết "Orion" ở đây là chòm sao hay là tên
                        khác của chính thiên thể. Nhãn phía trước là bắt buộc. */}
                      <span className="mt-1 text-xs text-muted-foreground">
                        {t("constellation")}{" "}
                        {locale === "en"
                          ? target.constellationEn
                          : target.constellation}
                      </span>

                      {/* Ba ý ngắn thay cho một đoạn: mắt quét được ba dòng
                        trong thời gian đọc hết một câu. */}
                      <ul className="mt-3 space-y-1">
                        {facts.map((fact) => (
                          <li
                            key={fact}
                            className="flex gap-2 text-xs leading-relaxed text-muted-foreground"
                          >
                            <span aria-hidden className="text-accent">
                              ·
                            </span>
                            {fact}
                          </li>
                        ))}
                      </ul>

                      {target.imageCredit && (
                        <span className="mt-3 text-meta leading-relaxed text-muted-foreground">
                          {target.imageCredit}
                        </span>
                      )}

                      <span className="mt-auto pt-3 text-xs font-medium text-accent">
                        {t("showOnMap")}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </div>
  );
}

/**
 * Bộ chọn khảo sát, dùng ở hai chỗ: thanh trạng thái dưới khung, và bảng
 * thông tin khi toàn màn hình.
 *
 * Một component chứ không hai khối JSX giống nhau: danh mục khảo sát còn dài
 * ra, và hai bản chép tay thì lần thêm khảo sát sau chỉ có một bản được sửa.
 * Khác biệt duy nhất là bảng màu — `overlay` nằm trên ảnh bầu trời tối nên
 * không dùng được token nền sáng của thẻ.
 */
function SurveySwitcher({
  survey,
  onSelect,
  locale,
  label,
  tone = "card",
}: {
  survey: string;
  onSelect: (surveyId: string) => void;
  locale: Locale;
  label: string;
  tone?: "card" | "overlay";
}) {
  const overlay = tone === "overlay";

  const describe = (item: SkySurvey) =>
    `${item.fullName} — ${locale === "en" ? item.bandEn : item.band}`;

  return (
    <>
      {/* Dưới sm: danh sách xổ xuống.

          Năm nút cạnh nhau ở bề ngang 390px hoặc là xuống hai hàng, hoặc là
          mỗi nút hẹp tới mức chạm trượt. Một `<select>` gốc của hệ điều hành
          giải cả hai: nó cao đúng 44px, mở ra bằng bánh xe chọn quen thuộc,
          và không tốn một dòng JavaScript nào. */}
      <label className="min-w-0 flex-1 sm:hidden">
        <span className="sr-only">{label}</span>
        <select
          value={survey}
          onChange={(event) => onSelect(event.target.value)}
          className={cn(
            "h-11 w-full rounded-xl border px-3 text-sm",
            overlay
              ? "border-white/15 bg-stage-panel/80 text-white"
              : "bg-background",
          )}
        >
          {SKY_SURVEYS.map((item) => (
            <option key={item.id} value={item.id}>
              {describe(item)}
            </option>
          ))}
        </select>
      </label>

      {/* Từ sm: segmented control.

          Nút ĐANG CHỌN phải khác hẳn chứ không chỉ đậm hơn một nhịp — bản cũ
          chỉ đổi màu chữ, và trên nền tối thì "xám nhạt" với "trắng" cách nhau
          quá gần để nhận ra trong một hàng năm mục. Nay nền đặc, chữ nghịch
          đảo, cộng `aria-pressed` cho trình đọc màn hình. */}
      <div
        role="group"
        aria-label={label}
        className={cn(
          "hidden flex-wrap items-center gap-1 rounded-full border p-1 sm:flex",
          overlay ? "border-white/10 bg-white/5" : "bg-muted/40",
        )}
      >
        {SKY_SURVEYS.map((item) => {
          const selected = survey === item.id;

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item.id)}
              aria-pressed={selected}
              title={describe(item)}
              className={cn(
                "max-lg:min-h-11 rounded-full px-3 py-1.5 text-xs font-medium transition-colors",
                overlay
                  ? selected
                    ? "bg-white text-stage-panel"
                    : "text-white/70 hover:bg-white/10 hover:text-white"
                  : selected
                    ? "bg-primary text-primary-foreground shadow-raised"
                    : "text-muted-foreground hover:bg-background hover:text-foreground",
              )}
            >
              {item.name}
            </button>
          );
        })}
      </div>
    </>
  );
}

/**
 * Các nhóm CÓ MẶT trong dữ liệu, theo thứ tự xuất hiện.
 *
 * Suy từ `SKY_TARGETS` chứ không viết tay danh sách: thêm một thiên thể loại
 * mới mà quên cập nhật danh sách thì nút lọc của loại đó không bao giờ hiện,
 * và không ai phát hiện ra vì mọi thứ khác vẫn chạy.
 */
const PRESENT_KINDS = [...new Set(SKY_TARGETS.map((target) => target.kind))];

function nameOf(target: SkyTarget, locale: Locale): string {
  return locale === "en" ? target.nameEn : target.name;
}
