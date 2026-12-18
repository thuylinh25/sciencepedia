import Image from "next/image";
import { ArrowRight } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { MICRO_MODELS, type MicroModel } from "@/lib/micro-world";
import { nextModelIds } from "@/lib/journeys";
import { cn } from "@/lib/utils";

/**
 * Dải "Tiếp tục khám phá" ở cuối trang mô hình (audit H5): ba mô hình
 * họ hàng theo đồ thị cạnh `MODEL_EDGES` — cùng ngôn ngữ thẻ với hub
 * (ảnh bìa + tên), không thuật toán, không cá nhân hoá. Mô hình không
 * có trong bản đồ (hoặc đích chưa có trang) thì dải tự biến mất.
 */
export function ContinueExploringRail({
  modelId,
  locale,
  heading,
}: {
  modelId: string;
  locale: string;
  heading: string;
}) {
  const nextIds = nextModelIds(modelId);
  const models = nextIds
    .map((id) => MICRO_MODELS.find((m) => m.id === id))
    .filter(
      (m): m is MicroModel => Boolean(m && m.status === "live" && m.href),
    );
  if (models.length === 0) return null;

  return (
    <section className="mt-10">
      <h2 className="font-display text-2xl font-bold tracking-tight">
        {heading}
      </h2>
      <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {models.map((model) => {
          const name = locale === "en" ? model.nameEn : model.name;
          return (
            <Link
              key={model.id}
              href={model.href!}
              className="group overflow-hidden rounded-2xl border bg-card shadow-raised transition-shadow hover:shadow-lg"
            >
              <div className="relative aspect-[16/7] overflow-hidden bg-stage-deep">
                {model.image && (
                  <Image
                    src={model.image}
                    alt={name}
                    fill
                    sizes="(max-width: 768px) 100vw, 400px"
                    // Không phóng khi hover — cuộn đưa thẻ vào dưới
                    // con trỏ đứng yên cũng kích hoạt hover, thẻ trông
                    // như tự to lên khi vừa cuộn tới (Linh 2026-12-18).
                    className="object-cover"
                  />
                )}
              </div>
              <div className="flex items-center gap-2 p-4">
                <span className="font-display text-lg font-bold">{name}</span>
                <ArrowRight
                  className={cn(
                    "ms-auto size-4 shrink-0 text-muted-foreground",
                    "transition-transform group-hover:translate-x-0.5",
                  )}
                  aria-hidden
                />
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
