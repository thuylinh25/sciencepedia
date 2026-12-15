"use client";

import { useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ExternalLink } from "lucide-react";

import type { CellType } from "@/lib/cell/cell-types";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function DetailSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section>
      <h3 className="text-sm font-semibold tracking-wide">{title}</h3>
      <div className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
        {children}
      </div>
    </section>
  );
}

/**
 * Dòng nguồn gọn + modal chi tiết mô hình cho riêng trang DNA.
 * Toàn bộ sự kiện trong modal lấy từ đoạn provenance cũ và `credit`
 * của mục DNA trong cell-types.json — không thêm dữ kiện mới.
 */
export function DnaModelDetails({ type }: { type: CellType }) {
  const t = useTranslations("cellType");
  const [open, setOpen] = useState(false);

  return (
    <>
      <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
        {t("dnaModelDetails.line")} •{" "}
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="max-lg:min-h-11 inline-flex min-h-10 items-center px-1 font-medium text-foreground/80 underline decoration-foreground/30 underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground/60 sm:min-h-8"
        >
          {t("dnaModelDetails.viewDetails")}
        </button>
      </p>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-2xl">
          <DialogHeader className="text-left">
            <DialogTitle>{t("dnaModelDetails.title")}</DialogTitle>
            <DialogDescription>{t("dnaModelDetails.line")}</DialogDescription>
          </DialogHeader>

          <div className="space-y-5">
            <DetailSection title={t("dnaModelDetails.coordinatesTitle")}>
              <p>{t("dnaModelDetails.coordinates")}</p>
            </DetailSection>

            <DetailSection title={t("dnaModelDetails.authorsTitle")}>
              <p>
                “{type.credit.title}” — {type.credit.author}
              </p>
            </DetailSection>

            <DetailSection title={t("dnaModelDetails.colouringTitle")}>
              <p>{t("dnaModelDetails.colouring")}</p>
            </DetailSection>

            <DetailSection title={t("dnaModelDetails.pdbLinkTitle")}>
              <a
                href={type.credit.url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex max-w-full items-center gap-1.5 font-medium break-all text-foreground/85 underline decoration-foreground/30 underline-offset-4 transition-colors hover:text-foreground hover:decoration-foreground/60"
              >
                {type.credit.url}
                <ExternalLink className="size-3.5 shrink-0" />
              </a>
            </DetailSection>

            <DetailSection title={t("dnaModelDetails.licenceTitle")}>
              <p>{t("dnaModelDetails.licence")}</p>
            </DetailSection>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
