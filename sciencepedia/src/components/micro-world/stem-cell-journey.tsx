"use client";

import { useState } from "react";
import Image from "next/image";
import { ArrowDown, ArrowRight, ChevronDown } from "lucide-react";

import { Link } from "@/i18n/navigation";
import { MICRO_MODELS, type MicroModel } from "@/lib/micro-world";
import { STEM_CELL_JOURNEY } from "@/lib/journeys";
import { cn } from "@/lib/utils";

/**
 * Hành trình biệt hoá tế bào gốc tương tác (2026-12-18): thay thẻ tĩnh
 * hai cột bằng một sơ đồ chọn nhánh — người đọc chọn một nhánh, sơ đồ
 * hiện ba chặng tế bào gốc → tế bào tiền thân → tế bào chuyên biệt của
 * đúng nhánh đó, rồi dẫn tới mô hình thật. Quan hệ nhánh → mô hình lấy
 * nguyên từ STEM_CELL_JOURNEY (không suy thêm); chặng tiền thân nói ở
 * mức khái niệm chung, ghi rõ sơ đồ rút gọn. Nhánh/mô hình chưa live
 * tự ẩn, không link chết. Số đếm suy từ registry nên catalog lớn thêm
 * vẫn đúng.
 */

type BranchView = {
  id: string;
  title: string;
  source: string;
  models: MicroModel[];
};

function StemSchematic({ en }: { en: boolean }) {
  return (
    <svg
      viewBox="0 0 120 120"
      className="size-16 shrink-0 sm:size-20"
      role="img"
      aria-label={
        en
          ? "Schematic of an undifferentiated stem cell: large nucleus, few organelles"
          : "Sơ đồ tế bào gốc chưa biệt hoá: nhân lớn, ít bào quan"
      }
    >
      <circle cx="60" cy="60" r="52" className="fill-violet-500/15 stroke-violet-400/60" strokeWidth="2" />
      <circle cx="60" cy="60" r="30" className="fill-violet-500/40 stroke-violet-300/70" strokeWidth="2" />
      <circle cx="52" cy="52" r="8" className="fill-violet-300/50" />
      <ellipse cx="96" cy="38" rx="7" ry="4" className="fill-amber-400/60" transform="rotate(30 96 38)" />
      <ellipse cx="26" cy="88" rx="7" ry="4" className="fill-amber-400/60" transform="rotate(-20 26 88)" />
      <circle cx="92" cy="90" r="3" className="fill-sky-400/70" />
      <circle cx="30" cy="34" r="3" className="fill-sky-400/70" />
    </svg>
  );
}

function StageArrow() {
  return (
    <span className="grid place-items-center text-muted-foreground" aria-hidden>
      <ArrowDown className="size-5 lg:hidden" />
      <ArrowRight className="hidden size-5 lg:block" />
    </span>
  );
}

export function StemCellJourney({ locale }: { locale: string }) {
  const en = locale === "en";
  const branches: BranchView[] = STEM_CELL_JOURNEY.branches
    .map((branch) => ({
      id: branch.id,
      title: en ? branch.title.en : branch.title.vi,
      source: en ? branch.source.en : branch.source.vi,
      models: branch.modelIds
        .map((id) => MICRO_MODELS.find((m) => m.id === id))
        .filter((m): m is MicroModel => !!m && m.status === "live" && !!m.href),
    }))
    .filter((b) => b.models.length > 0);

  const [selectedId, setSelectedId] = useState(branches[0]?.id);
  const selected =
    branches.find((b) => b.id === selectedId) ?? branches[0];
  if (!selected) return null;

  const stages = STEM_CELL_JOURNEY.stages;

  return (
    <article
      id="stem-journey"
      className="mt-6 scroll-mt-36 rounded-3xl border bg-card p-5 shadow-raised sm:p-6 lg:scroll-mt-44"
    >
      <div className="flex flex-wrap items-start gap-4">
        <div className="min-w-0 flex-1 basis-72">
          <h3 className="font-display text-xl font-bold sm:text-2xl">
            {en ? STEM_CELL_JOURNEY.title.en : STEM_CELL_JOURNEY.title.vi}
          </h3>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-muted-foreground">
            {en ? STEM_CELL_JOURNEY.intro.en : STEM_CELL_JOURNEY.intro.vi}
          </p>
        </div>
        <figure className="flex items-center gap-3">
          <StemSchematic en={en} />
          <figcaption className="max-w-36 text-xs text-muted-foreground">
            {en
              ? "Schematic — large nucleus, few organelles. Not a model of one specific cell."
              : "Sơ đồ minh hoạ — nhân lớn, ít bào quan. Không phải mô hình một tế bào cụ thể."}
          </figcaption>
        </figure>
      </div>

      {/* Mức tiềm năng: gọn một hàng, chi tiết mở rộng tại chỗ —
          phân biệt tiềm năng (khả năng) với dòng biệt hoá (nhánh). */}
      <p className="mt-5 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {en ? STEM_CELL_JOURNEY.potencyTitle.en : STEM_CELL_JOURNEY.potencyTitle.vi}
      </p>
      <div className="mt-2 grid gap-2 sm:grid-cols-3">
        {STEM_CELL_JOURNEY.potency.map((level) => (
          <details key={level.term.en} className="group rounded-xl border px-3 py-2">
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold [&::-webkit-details-marker]:hidden">
              {en ? level.term.en : level.term.vi}
              <ChevronDown
                className="size-4 shrink-0 text-muted-foreground transition-transform group-open:rotate-180"
                aria-hidden
              />
            </summary>
            <p className="pb-1 text-sm leading-relaxed text-muted-foreground">
              {en ? level.text.en : level.text.vi}
            </p>
          </details>
        ))}
      </div>

      {/* Chọn nhánh */}
      <p className="mt-6 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        {en ? STEM_CELL_JOURNEY.selectBranch.en : STEM_CELL_JOURNEY.selectBranch.vi}
      </p>
      <div
        className="mt-2 grid grid-cols-1 gap-2 min-[480px]:grid-cols-2 lg:grid-cols-4"
        role="group"
        aria-label={en ? STEM_CELL_JOURNEY.selectBranch.en : STEM_CELL_JOURNEY.selectBranch.vi}
      >
        {branches.map((branch) => {
          const active = branch.id === selected.id;
          return (
            <button
              key={branch.id}
              type="button"
              aria-pressed={active}
              onClick={() => setSelectedId(branch.id)}
              className={cn(
                "min-h-11 rounded-2xl border px-3.5 py-2.5 text-left transition-colors",
                "focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
                active
                  ? "border-primary bg-primary/10"
                  : "hover:border-foreground/40 hover:bg-accent/60",
              )}
            >
              <span className="block text-sm font-semibold">{branch.title}</span>
              <span className="mt-0.5 block text-xs text-muted-foreground">
                {branch.models.length}{" "}
                {en
                  ? branch.models.length === 1
                    ? "model"
                    : "models"
                  : "mô hình"}
              </span>
            </button>
          );
        })}
      </div>

      {/* Ba chặng của nhánh đang chọn. Desktop: chặng 1–2 thu gọn
          (~22% mỗi chặng, chữ vẫn đọc trọn), chặng 3 mở rộng (~56%)
          để thẻ mô hình thoáng và tên không bị cắt dấu ba chấm.
          Mobile xếp dọc toàn bề ngang, chặng 3 giữ viền nhấn. */}
      <div
        className="mt-4 grid gap-3 lg:grid-cols-[0.75fr_auto_0.75fr_auto_1.9fr] lg:items-stretch"
        aria-live="polite"
      >
        <section className="rounded-2xl border p-4">
          <h4 className="font-display text-base font-bold">
            {en ? stages.stem.title.en : stages.stem.title.vi}
          </h4>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {selected.source}
          </p>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            {en ? stages.stem.text.en : stages.stem.text.vi}
          </p>
        </section>
        <StageArrow />
        <section className="rounded-2xl border p-4">
          <h4 className="font-display text-base font-bold">
            {en ? stages.progenitor.title.en : stages.progenitor.title.vi}
          </h4>
          <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
            {en ? stages.progenitor.text.en : stages.progenitor.text.vi}
          </p>
        </section>
        <StageArrow />
        <section className="rounded-2xl border border-primary/50 p-4">
          <h4 className="font-display text-base font-bold">
            {en ? stages.specialized.title.en : stages.specialized.title.vi}
          </h4>
          <p className="mt-1 text-xs text-muted-foreground">
            {en ? stages.specialized.text.en : stages.specialized.text.vi}
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {selected.models.map((model) => (
              <li key={model.id}>
                <Link
                  href={model.href as string}
                  className="group flex min-h-11 items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                >
                  {model.image ? (
                    <span className="relative size-11 shrink-0 overflow-hidden rounded-lg bg-stage-deep">
                      <Image
                        src={model.image}
                        alt=""
                        fill
                        sizes="44px"
                        className="object-cover"
                      />
                    </span>
                  ) : (
                    <span
                      className="size-11 shrink-0 rounded-lg"
                      style={{ background: `${model.color}33` }}
                      aria-hidden
                    />
                  )}
                  <span className="min-w-0">
                    <span className="block font-medium break-words group-hover:underline">
                      {en ? model.nameEn : model.name}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {en ? model.scaleEn : model.scale}
                    </span>
                  </span>
                  <ArrowRight
                    className="ml-auto size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
        {en ? STEM_CELL_JOURNEY.diagramNote.en : STEM_CELL_JOURNEY.diagramNote.vi}
      </p>
      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
        {en ? STEM_CELL_JOURNEY.sourceNote.en : STEM_CELL_JOURNEY.sourceNote.vi}
      </p>
    </article>
  );
}
