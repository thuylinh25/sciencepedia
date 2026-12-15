"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { Check } from "lucide-react";

import { loadVisitedModels, markModelVisited } from "@/lib/visited-models";

/**
 * Ba mảnh client của dẫn đường Thế giới vi mô (audit H5), đều đọc/ghi
 * localStorage qua `lib/visited-models.ts`:
 * - `MarkVisited`: trang chi tiết gắn dấu đã-xem cho chính nó;
 * - `VisitedChip`: hub hiện dấu nhỏ trên thẻ mô hình đã mở;
 * - `ExploredCounter`: dòng đếm thụ động ở đầu hub.
 * Không điểm số, không huy hiệu — chỉ là dấu vết để người xem tự thấy
 * mình đã đi tới đâu.
 */

export function MarkVisited({ modelId }: { modelId: string }) {
  useEffect(() => {
    markModelVisited(modelId);
  }, [modelId]);
  return null;
}

export function VisitedChip({ modelId }: { modelId: string }) {
  const t = useTranslations("microWorld");
  const [visited, setVisited] = useState(false);
  useEffect(() => {
    setVisited(loadVisitedModels().includes(modelId));
  }, [modelId]);
  if (!visited) return null;
  return (
    <span className="absolute top-3 right-3 flex items-center gap-1 rounded-full bg-black/55 px-2.5 py-1 text-meta font-medium text-white backdrop-blur-glass">
      <Check className="size-3" aria-hidden />
      {t("exploredBadge")}
    </span>
  );
}

export function ExploredCounter({ total }: { total: number }) {
  const t = useTranslations("microWorld");
  const [count, setCount] = useState(0);
  useEffect(() => {
    setCount(loadVisitedModels().length);
  }, []);
  if (count === 0) return null;
  return (
    <p className="mt-3 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground">
      <Check className="size-3.5 text-primary" aria-hidden />
      {t("exploredCount", { count, total })}
    </p>
  );
}
