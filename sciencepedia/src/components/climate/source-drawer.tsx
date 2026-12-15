"use client";

import { useTranslations } from "next-intl";
import { ExternalLink } from "lucide-react";

import {
  CLIMATE_DATASETS,
  CLIMATE_DATA_GENERATED_AT,
  PRE_INDUSTRIAL_OFFSET,
} from "@/lib/climate";
import { useNumberFmt } from "./format";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

/**
 * Ngăn "Nguồn dữ liệu": mọi bộ số liệu trang này dùng, đọc thẳng từ
 * `meta.json` do script đóng gói dữ liệu sinh ra — tên, nhà phát hành,
 * khoảng năm, giấy phép, liên kết gốc và ghi chú phương pháp (mốc quy
 * chiếu, cách tính). Sửa ở tệp dữ liệu là ngăn này tự đúng theo.
 */
export function SourceDrawer({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const t = useTranslations("earthClimate.sources");
  const fmt = useNumberFmt();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
          <DialogDescription>
            {t("intro", { date: CLIMATE_DATA_GENERATED_AT })}
          </DialogDescription>
        </DialogHeader>
        <ul className="mt-2 space-y-5">
          {CLIMATE_DATASETS.map((d) => (
            <li key={d.id} className="border-b border-border/60 pb-5 last:border-0">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-semibold leading-snug">{d.name}</h3>
                <a
                  href={d.url}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-0.5 shrink-0 text-muted-foreground transition hover:text-foreground"
                  aria-label={t("openSource", { name: d.name })}
                >
                  <ExternalLink className="size-4" />
                </a>
              </div>
              <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
                <dt className="text-muted-foreground">{t("publisher")}</dt>
                <dd>{d.publisher}</dd>
                <dt className="text-muted-foreground">{t("period")}</dt>
                <dd>{d.period}</dd>
                <dt className="text-muted-foreground">{t("licence")}</dt>
                <dd>{d.licence}</dd>
              </dl>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {t(`notes.${d.id}`)}
              </p>
            </li>
          ))}
        </ul>

        {/* Vì sao trang có hai mốc so sánh (kiểm toán H3): số nổi bật theo
            1880–1900, biểu đồ GISTEMP giữ mốc gốc 1951–1980 và tự khai ở
            tiêu đề trục. Độ lệch giữa hai mốc tính từ chính chuỗi đã đóng
            gói (PRE_INDUSTRIAL_OFFSET), không viết tay vào bản dịch. */}
        <div className="mt-2 border-t border-border/60 pt-5">
          <h3 className="font-semibold leading-snug">{t("baselineTitle")}</h3>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {t("baselineBody", {
              offset: fmt.num(Math.abs(PRE_INDUSTRIAL_OFFSET), 2),
            })}
          </p>
        </div>
      </DialogContent>
    </Dialog>
  );
}
