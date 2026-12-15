"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Layers3, MousePointerClick, Split, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { PANEL } from "./panel";

/**
 * Gợi ý khám phá lần đầu của Bản đồ cơ thể (audit M8): ba điều người mới
 * hay bỏ lỡ — chạm vào cấu trúc để xem chi tiết, bật thêm hệ cơ thể
 * (mặc định chỉ có hệ xương), và thanh tách lớp ở đáy. Hiện đúng một lần
 * cho mỗi trình duyệt (khoá localStorage bên dưới); đóng bằng nút X,
 * "Bỏ qua" hay đi hết ba bước đều ghi là đã xem.
 *
 * Các gợi ý thao tác cơ bản (kéo xoay, chụm phóng to) ĐÃ có sẵn ở dòng
 * chân trang và viên gợi ý trên điện thoại — thẻ này không lặp lại chúng,
 * chỉ chỉ vào các tính năng khó tự phát hiện. Vị trí thẻ đổi theo bước:
 * bước hệ cơ thể neo về phía panel trái trên màn rộng; trên điện thoại
 * cả ba bước đều nằm trên thanh điều khiển đáy. Hiệu ứng chỉ là mờ dần
 * và bọc trong `motion-safe:` để tôn trọng reduced-motion.
 */

const SEEN_KEY = "human-atlas-coach-v1";

function coachSeen(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return true; // không đọc được thì đừng làm phiền người xem
  }
}

function markCoachSeen() {
  try {
    window.localStorage.setItem(SEEN_KEY, "1");
  } catch {
    // localStorage bị chặn: gợi ý chỉ sống trong phiên này
  }
}

const STEPS = [
  {
    icon: MousePointerClick,
    titleKey: "coach.tapTitle",
    bodyKey: "coach.tapBody",
    // Giữa sân khấu, trên thanh điều khiển đáy.
    position:
      "atlas-phone:inset-x-3 atlas-phone:bottom-[calc(7.25rem+env(safe-area-inset-bottom))] atlas-short:left-3 atlas-short:bottom-24 atlas-wide:bottom-32 atlas-wide:left-1/2 atlas-wide:-translate-x-1/2",
  },
  {
    icon: Layers3,
    titleKey: "coach.systemsTitle",
    bodyKey: "coach.systemsBody",
    // Neo về phía panel hệ cơ thể bên trái trên màn rộng.
    position:
      "atlas-phone:inset-x-3 atlas-phone:bottom-[calc(7.25rem+env(safe-area-inset-bottom))] atlas-short:left-3 atlas-short:bottom-24 atlas-wide:bottom-32 atlas-wide:left-6",
  },
  {
    icon: Split,
    titleKey: "coach.explodeTitle",
    bodyKey: "coach.explodeBody",
    position:
      "atlas-phone:inset-x-3 atlas-phone:bottom-[calc(7.25rem+env(safe-area-inset-bottom))] atlas-short:left-3 atlas-short:bottom-24 atlas-wide:bottom-32 atlas-wide:left-1/2 atlas-wide:-translate-x-1/2",
  },
] as const;

export function AtlasCoachMarks() {
  const t = useTranslations("humanAtlas");
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);

  useEffect(() => {
    if (coachSeen()) return;
    // Chờ sân khấu kịp hiện mô hình rồi mới mời — hiện ngay lúc đang tải
    // thì thẻ gợi ý tranh chỗ với trạng thái tải.
    const timer = window.setTimeout(() => setVisible(true), 900);
    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  const dismiss = () => {
    markCoachSeen();
    setVisible(false);
  };
  const last = step === STEPS.length - 1;
  const Current = STEPS[step];

  return (
    <div
      role="dialog"
      aria-label={t("coach.ariaLabel")}
      className={cn(
        PANEL,
        "absolute z-30 w-[min(21rem,calc(100%-1.5rem))] p-4",
        "motion-safe:animate-in motion-safe:fade-in motion-safe:duration-300",
        Current.position,
      )}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-accent/15 text-accent">
          <Current.icon aria-hidden className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{t(Current.titleKey)}</p>
          <p className="mt-1 text-panel leading-relaxed text-muted-foreground">
            {t(Current.bodyKey)}
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label={t("coach.skip")}
          className="relative after:absolute after:-inset-2.5 after:content-[''] shrink-0 rounded-md p-1 text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <span className="flex items-center gap-1.5" aria-hidden>
          {STEPS.map((s, i) => (
            <span
              key={s.titleKey}
              className={cn(
                "h-1.5 rounded-full transition-all motion-safe:duration-200",
                i === step ? "w-5 bg-accent" : "w-1.5 bg-muted-foreground/35",
              )}
            />
          ))}
        </span>
        <span className="text-xs text-muted-foreground tabular-nums">
          {step + 1}/{STEPS.length}
        </span>
        <span className="flex items-center gap-2">
          {!last && (
            <button
              type="button"
              onClick={dismiss}
              className="max-lg:min-h-11 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50"
            >
              {t("coach.skip")}
            </button>
          )}
          <button
            type="button"
            onClick={() => (last ? dismiss() : setStep(step + 1))}
            className="max-lg:min-h-11 rounded-md bg-accent px-3 py-1.5 text-xs font-semibold text-accent-foreground outline-none hover:bg-accent/90 focus-visible:ring-[3px] focus-visible:ring-ring/50"
          >
            {last ? t("coach.done") : t("coach.next")}
          </button>
        </span>
      </div>
    </div>
  );
}
