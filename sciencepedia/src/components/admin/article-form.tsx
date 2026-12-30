"use client";

import { useRef, useState, useTransition } from "react";
import { useForm, Controller, useFieldArray, type FieldErrors } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { Eye, Loader2, Plus, RefreshCw, Save, Sparkles, Trash2, Wand2 } from "lucide-react";
import { toast } from "sonner";

import { useRouter } from "@/i18n/navigation";
import { articleSchema, type ArticleInput } from "@/lib/validations";
import { readingTime, slugify } from "@/lib/utils";
import { isAltTiedToOldCover } from "@/lib/cover-alt";
import { parseSketchfabId } from "@/lib/sketchfab";
import { publishGateBlocks } from "@/lib/publish-gate";
import { createArticle, updateArticle } from "@/server/actions/articles";
import { ArticleContent } from "@/components/article/article-content";
import { ImageUpload } from "@/components/admin/image-upload";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type Option = { id: string; name: string; color?: string };

type Tab = "vi" | "en" | "seo";

/**
 * Ô nào nằm trong tab nào.
 *
 * Radix Tabs THÁO panel không hoạt động khỏi DOM. Lỗi rơi vào một ô ở tab
 * đang đóng thì cả dòng chữ đỏ lẫn ô ấy đều không tồn tại: người biên tập
 * bấm Lưu và thấy đúng một thứ — không có gì xảy ra, không có cả request.
 * Bảng này để mở đúng tab trước khi đưa mắt tới ô sai.
 */
const FIELD_TAB: Partial<Record<keyof ArticleInput, Tab>> = {
  summary: "vi",
  content: "vi",
  titleEn: "en",
  summaryEn: "en",
  contentEn: "en",
  seoTitle: "seo",
  seoDescription: "seo",
  seoKeywords: "seo",
};

/** Thứ tự đọc của form — lỗi đầu tiên theo thứ tự này là nơi cần nhảy tới. */
const FIELD_ORDER: (keyof ArticleInput)[] = [
  "title",
  "slug",
  "summary",
  "content",
  "titleEn",
  "summaryEn",
  "contentEn",
  "seoTitle",
  "seoDescription",
  "seoKeywords",
  "categoryId",
  "entityId",
  "reviewedById",
  "factCheck",
  "sources",
  "coverImage",
  "coverImageCredit",
  "coverImageCreditEn",
  "coverImageAlt",
  "coverImageAltEn",
  "sketchfabModelId",
  "tagIds",
  "status",
  "articleType",
  "featured",
];

const ALT_FIELDS = { vi: "coverImageAlt", en: "coverImageAltEn" } as const;

export function ArticleForm({
  articleId,
  defaultValues,
  categories,
  tags,
  entities,
  reviewers,
}: {
  articleId?: string;
  defaultValues: ArticleInput;
  categories: Option[];
  tags: Option[];
  entities: Option[];
  reviewers: Option[];
}) {
  const t = useTranslations("admin");
  const tStatus = useTranslations("status");
  const tSearch = useTranslations("search");
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [preview, setPreview] = useState(false);
  const [tab, setTab] = useState<Tab>("vi");

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    getValues,
    setError,
    formState: { errors, isDirty },
  } = useForm<ArticleInput>({
    resolver: zodResolver(articleSchema),
    defaultValues,
  });

  const content = watch("content");
  const title = watch("title");
  const summary = watch("summary");
  const [classifying, setClassifying] = useState(false);

  /**
   * Nhờ mô hình đề xuất danh mục, thẻ và SEO từ tiêu đề + nội dung.
   *
   * ĐỀ XUẤT chứ không tự áp đặt: kết quả đổ thẳng vào form nhưng form chưa
   * lưu, nên người biên tập nhìn thấy mọi thứ vừa đổi và vẫn phải bấm Lưu.
   * Một tính năng đoán hộ mà ghi thẳng vào CSDL thì lần đoán sai đầu tiên sẽ
   * dạy người dùng thôi tin nó.
   *
   * KHÔNG ghi đè ô đã có chữ: người biên tập viết tay một tiêu đề SEO rồi bấm
   * nút này để lấy phần còn lại là chuyện bình thường, và mất công viết tay vì
   * một cú bấm là lỗi tệ hơn hẳn việc thiếu một gợi ý.
   */
  async function suggest() {
    if (!title?.trim() || !content?.trim()) {
      toast.error(t("form.classifyNeedsText"));
      return;
    }

    setClassifying(true);
    try {
      const response = await fetch("/api/admin/classify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, content, summary }),
      });
      const data = (await response.json()) as {
        categoryId?: string | null;
        tagIds?: string[];
        seoTitle?: string;
        seoDescription?: string;
        seoKeywords?: string;
        reason?: string;
        error?: string;
        detail?: string;
      };

      if (!response.ok) {
        toast.error(data.detail ?? t("form.classifyFailed"));
        return;
      }

      if (data.categoryId) {
        setValue("categoryId", data.categoryId, { shouldDirty: true });
      }
      if (data.tagIds?.length) {
        setValue("tagIds", data.tagIds, { shouldDirty: true });
      }
      for (const key of [
        "seoTitle",
        "seoDescription",
        "seoKeywords",
      ] as const) {
        const value = data[key];
        if (value && !getValues(key)?.trim()) {
          setValue(key, value, { shouldDirty: true });
        }
      }

      toast.success(data.reason || t("form.classifyDone"));
    } catch (error) {
      toast.error((error as Error).message);
    } finally {
      setClassifying(false);
    }
  }

  /* ---------------------------------------------- Mô tả ảnh bìa bằng AI

     Đổi ảnh bìa thì nhờ mô hình nhìn ảnh mà điền ô alt — chỉ ô TRỐNG, không bao
     giờ đè chữ người biên tập đã gõ. Lý do: docs/architecture.md, "Mô tả ảnh
     bìa tự động". Server làm lại đúng việc này lúc Lưu (`fillCoverAlt`), nên
     ở đây hỏng thì chỉ báo, không chặn gì. */
  const [altBusy, setAltBusy] = useState(false);
  /** Chữ mô hình vừa điền — dòng nhắc "do AI" hiện khi ô còn đúng chữ ấy. */
  const [aiAlt, setAiAlt] = useState<{ vi?: string; en?: string }>({});
  /** Ảnh bìa đã chốt gần nhất, để `onBlur` không gọi lại khi URL không đổi. */
  const committedCover = useRef(defaultValues.coverImage ?? "");
  /** Alt đang gắn với ảnh hiện tại: alt nạp từ CSDL, hoặc alt mô hình vừa điền. */
  const altAnchor = useRef({
    vi: defaultValues.coverImageAlt ?? "",
    en: defaultValues.coverImageAltEn ?? "",
  });
  /** Lượt gọi mới nhất — kết quả của lượt cũ (ảnh đã đổi tiếp) thì bỏ. */
  const altRequest = useRef(0);

  async function generateAlt(url: string, overwrite: boolean) {
    if (!url) return;
    const request = ++altRequest.current;
    setAltBusy(true);
    try {
      const response = await fetch("/api/admin/cover-alt", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url }),
      });
      const data = (await response.json().catch(() => ({}))) as {
        vi?: string;
        en?: string;
        detail?: string;
      };
      if (request !== altRequest.current || getValues("coverImage")?.trim() !== url) return;
      if (!response.ok || !data.vi || !data.en) {
        toast.error(data.detail ?? t("form.coverAltFailed"));
        return;
      }

      const filled: { vi?: string; en?: string } = {};
      for (const lang of ["vi", "en"] as const) {
        const field = ALT_FIELDS[lang];
        const value = data[lang];
        if (!value) continue;
        // Đọc ô NGAY LÚC có kết quả: người biên tập có thể đã gõ trong lúc chờ.
        if (!overwrite && getValues(field)?.trim()) continue;
        setValue(field, value, { shouldDirty: true });
        altAnchor.current[lang] = value;
        filled[lang] = value;
      }
      setAiAlt((current) => ({ ...current, ...filled }));
    } catch {
      if (request === altRequest.current) toast.error(t("form.coverAltFailed"));
    } finally {
      if (request === altRequest.current) setAltBusy(false);
    }
  }

  function onCoverCommit(url: string) {
    if (url === committedCover.current) return;
    committedCover.current = url;

    /* Alt còn y chữ của ảnh trước (chưa ai sửa tay) thì nó tả ảnh CŨ: xoá,
       rồi để mô hình tả ảnh mới. Alt đã sửa tay thì để yên. */
    for (const lang of ["vi", "en"] as const) {
      const field = ALT_FIELDS[lang];
      if (isAltTiedToOldCover(getValues(field), altAnchor.current[lang])) {
        setValue(field, "", { shouldDirty: true });
      }
      altAnchor.current[lang] = "";
    }
    setAiAlt({});

    if (url) {
      void generateAlt(url, false);
    } else {
      // Bỏ ảnh: kết quả của lượt đang chạy không còn ảnh nào để tả.
      altRequest.current += 1;
      setAltBusy(false);
    }
  }

  const coverImage = watch("coverImage");
  const coverAlt = watch("coverImageAlt");
  const coverAltEn = watch("coverImageAltEn");
  const sketchfabId = parseSketchfabId(watch("sketchfabModelId"));
  const showAiNote =
    (Boolean(aiAlt.vi) && coverAlt === aiAlt.vi) ||
    (Boolean(aiAlt.en) && coverAltEn === aiAlt.en);

  const selectedTags = watch("tagIds");

  const {
    fields: sourceFields,
    append: appendSource,
    remove: removeSource,
  } = useFieldArray({ control, name: "sources" });

  function generateSlug() {
    if (!title) return;
    setValue("slug", slugify(title), { shouldDirty: true });
  }

  function toggleTag(id: string) {
    const current = selectedTags ?? [];
    setValue(
      "tagIds",
      current.includes(id)
        ? current.filter((tagId) => tagId !== id)
        : [...current, id],
      { shouldDirty: true },
    );
  }

  function onSubmit(values: ArticleInput) {
    /* Kiểm cổng phía client khi CHUYỂN sang PUBLISHED để báo ngay tại form;
       server action kiểm lại với kho thật (link resolve + link vào) và là
       nơi cưỡng chế cuối cùng. Sửa bài đã PUBLISHED giữ nguyên trạng thái
       thì không gate lại — xem src/server/actions/articles.ts. */
    if (values.status === "PUBLISHED" && defaultValues.status !== "PUBLISHED") {
      const blocks = publishGateBlocks({
        slug: values.slug?.trim() || slugify(values.title),
        content: values.content,
        contentEn: values.contentEn,
        coverImage: values.coverImage,
        entityId: values.entityId,
        factCheck: values.factCheck ?? "PENDING",
        reviewedById: values.reviewedById,
        sources: (values.sources ?? []).map((source) => ({
          title: source.title,
          tier: Number(source.tier),
          retractedAt: source.retracted ? "retracted" : null,
        })),
        publishedSlugs: null,
        inboundCount: null,
      });
      if (blocks.length > 0) {
        setError("status", { message: blocks.join("; ") });
        toast.error(`${t("form.gateBlocked")}: ${blocks[0]}`);
        document
          .getElementById("status")
          ?.scrollIntoView({ behavior: "smooth", block: "center" });
        return;
      }
    }

    startTransition(async () => {
      const result = articleId
        ? await updateArticle(articleId, values)
        : await createArticle(values);

      if (result.ok) {
        if ("stampCleared" in result.data && result.data.stampCleared) {
          toast.warning(t("form.reviewStampCleared"), { duration: 10000 });
        } else {
          toast.success(t("saved"));
        }
        router.push("/admin/articles");
        router.refresh();
        return;
      }

      // Đưa lỗi phía server về đúng ô nhập
      if (result.fieldErrors) {
        for (const [field, messages] of Object.entries(result.fieldErrors)) {
          setError(field as keyof ArticleInput, {
            message: messages?.[0] ?? "",
          });
        }
      }
      toast.error(result.error);
    });
  }

  /**
   * Form không hợp lệ: nói ra, rồi đưa người dùng tới ô sai.
   *
   * Không có nhánh này thì `handleSubmit` chỉ lặng lẽ không gọi server
   * action — đúng thiết kế của react-hook-form, nhưng ở form này thông báo
   * lỗi có thể nằm trong tab đang đóng hoặc ngoài màn hình, nên biểu hiện
   * là nút Lưu bấm không ăn.
   */
  function onInvalid(fieldErrors: FieldErrors<ArticleInput>) {
    const first =
      FIELD_ORDER.find((name) => fieldErrors[name]) ??
      (Object.keys(fieldErrors)[0] as keyof ArticleInput | undefined);
    if (!first) return;

    const message = fieldErrors[first]?.message;
    toast.error(typeof message === "string" ? message : t("form.invalid"));

    const target = FIELD_TAB[first];
    if (target) setTab(target);

    /* Đợi panel gắn xong rồi mới tìm ô: vừa đổi tab thì nó chưa có trong
       DOM. Ô có thể không tồn tại (ảnh bìa là component riêng) — khi đó
       toast ở trên là toàn bộ phản hồi, và thế vẫn hơn im lặng. */
    setTimeout(() => {
      const el = document.getElementById(first);
      if (!(el instanceof HTMLElement)) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.focus({ preventScroll: true });
    }, 0);
  }

  return (
    <form
      onSubmit={handleSubmit(onSubmit, onInvalid)}
      className="space-y-8"
      noValidate
    >
      {/* minmax(0,1fr) ở mọi bề ngang như trang bài viết công khai (C1):
          bản xem trước trong form cũng render ArticleContent có <pre>. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        {/* ------------------------------------------------ Cột nội dung */}
        <div className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="title">{t("form.titleField")}</Label>
            <Input
              id="title"
              {...register("title")}
              aria-invalid={Boolean(errors.title)}
              className="h-12 text-lg"
            />
            {errors.title && (
              <p className="text-xs text-destructive">{errors.title.message}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="slug">{t("form.slugField")}</Label>
            <div className="flex gap-2">
              <Input id="slug" {...register("slug")} className="font-mono" />
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={generateSlug}
                aria-label={t("form.slugHint")}
              >
                <Wand2 className="size-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              {t("form.slugHint")}
            </p>
            {errors.slug && (
              <p className="text-xs text-destructive">{errors.slug.message}</p>
            )}
          </div>

          <Tabs value={tab} onValueChange={(value) => setTab(value as Tab)}>
            <TabsList>
              <TabsTrigger value="vi">{t("form.contentVi")}</TabsTrigger>
              <TabsTrigger value="en">{t("form.contentEn")}</TabsTrigger>
              <TabsTrigger value="seo">{t("form.seo")}</TabsTrigger>
            </TabsList>

            {/* Tiếng Việt */}
            <TabsContent value="vi" className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="summary">{t("form.summaryField")}</Label>
                <Textarea id="summary" rows={3} {...register("summary")} />
                {errors.summary && (
                  <p className="text-xs text-destructive">
                    {errors.summary.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="content">{t("form.contentField")}</Label>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-muted-foreground">
                      ~{readingTime(content ?? "")} phút
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setPreview((value) => !value)}
                    >
                      <Eye className="size-4" />
                      {t("preview")}
                    </Button>
                  </div>
                </div>

                {preview ? (
                  <div className="min-h-80 rounded-xl border p-6">
                    <ArticleContent markdown={content ?? ""} />
                  </div>
                ) : (
                  <Textarea
                    id="content"
                    rows={22}
                    className="font-mono text-sm"
                    {...register("content")}
                  />
                )}
                {errors.content && (
                  <p className="text-xs text-destructive">
                    {errors.content.message}
                  </p>
                )}
              </div>
            </TabsContent>

            {/* English */}
            <TabsContent value="en" className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="titleEn">{t("form.titleField")} (EN)</Label>
                <Input id="titleEn" {...register("titleEn")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="summaryEn">{t("form.summaryField")} (EN)</Label>
                <Textarea id="summaryEn" rows={3} {...register("summaryEn")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="contentEn">{t("form.contentField")} (EN)</Label>
                <Textarea
                  id="contentEn"
                  rows={22}
                  className="font-mono text-sm"
                  {...register("contentEn")}
                />
              </div>
            </TabsContent>

            {/* SEO */}
            <TabsContent value="seo" className="space-y-5">
              <div className="space-y-2">
                <Label htmlFor="seoTitle">{t("form.seoTitleField")}</Label>
                <Input id="seoTitle" maxLength={70} {...register("seoTitle")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="seoDescription">{t("form.seoDescField")}</Label>
                <Textarea
                  id="seoDescription"
                  rows={3}
                  maxLength={300}
                  {...register("seoDescription")}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="seoKeywords">
                  {t("form.seoKeywordsField")}
                </Label>
                <Input id="seoKeywords" {...register("seoKeywords")} />
              </div>
            </TabsContent>
          </Tabs>

          {/* Nguồn tham khảo — một trong ba trường của cổng xuất bản (P0-1).
              Trước đây form không có ô này nên bài qua form lên trang với
              0 nguồn và chỉ hậu kiểm mới thấy. */}
          <div className="space-y-3 rounded-2xl border bg-card p-5">
            <div className="flex items-center justify-between">
              <p className="text-sm font-semibold text-muted-foreground">
                {t("form.sourcesField")}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  appendSource({
                    title: "",
                    url: "",
                    publisher: "",
                    year: "",
                    tier: "2",
                    doi: "",
                    retracted: false,
                  })
                }
              >
                <Plus className="size-4" />
                {t("form.sourceAdd")}
              </Button>
            </div>
            {sourceFields.map((field, index) => (
              <div key={field.id} className="space-y-2 rounded-xl border p-3">
                <div className="flex items-start gap-2">
                  <div className="flex-1 space-y-1">
                    <Label htmlFor={`sources.${index}.title`} className="text-xs">
                      {t("form.sourceTitle")}
                    </Label>
                    <Input
                      id={`sources.${index}.title`}
                      {...register(`sources.${index}.title`)}
                    />
                    {errors.sources?.[index]?.title && (
                      <p className="text-xs text-destructive">
                        {errors.sources[index].title.message}
                      </p>
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label={t("form.sourceRemove")}
                    onClick={() => removeSource(index)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
                {field.retracted && (
                  <p className="text-xs text-destructive">
                    {t("form.sourceRetracted")}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor={`sources.${index}.url`} className="text-xs">
                      {t("form.sourceUrl")}
                    </Label>
                    <Input id={`sources.${index}.url`} {...register(`sources.${index}.url`)} />
                    {errors.sources?.[index]?.url && (
                      <p className="text-xs text-destructive">
                        {errors.sources[index].url.message}
                      </p>
                    )}
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`sources.${index}.publisher`} className="text-xs">
                      {t("form.sourcePublisher")}
                    </Label>
                    <Input
                      id={`sources.${index}.publisher`}
                      {...register(`sources.${index}.publisher`)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`sources.${index}.doi`} className="text-xs">
                      {t("form.sourceDoi")}
                    </Label>
                    <Input id={`sources.${index}.doi`} {...register(`sources.${index}.doi`)} />
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="space-y-1">
                      <Label htmlFor={`sources.${index}.year`} className="text-xs">
                        {t("form.sourceYear")}
                      </Label>
                      <Input
                        id={`sources.${index}.year`}
                        inputMode="numeric"
                        {...register(`sources.${index}.year`)}
                      />
                      {errors.sources?.[index]?.year && (
                        <p className="text-xs text-destructive">
                          {errors.sources[index].year.message}
                        </p>
                      )}
                    </div>
                    <div className="space-y-1">
                      <Label htmlFor={`sources.${index}.tier`} className="text-xs">
                        {t("form.sourceTier")}
                      </Label>
                      <Controller
                        control={control}
                        name={`sources.${index}.tier`}
                        render={({ field: tierField }) => (
                          <Select value={tierField.value} onValueChange={tierField.onChange}>
                            <SelectTrigger id={`sources.${index}.tier`}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {(["1", "2", "3", "4"] as const).map((tier) => (
                                <SelectItem key={tier} value={tier}>
                                  {tier}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        )}
                      />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ------------------------------------------------ Cột thiết lập */}
        <aside className="space-y-6 lg:sticky lg:top-24">
          <div className="space-y-4 rounded-2xl border bg-card p-5">
            <p className="text-sm font-semibold text-muted-foreground">
              {t("form.organize")}
            </p>

            <div className="space-y-2">
              <Label htmlFor="status">{t("form.statusField")}</Label>
              <Controller
                control={control}
                name="status"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="status">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(
                        ["DRAFT", "REVIEW", "PUBLISHED", "ARCHIVED"] as const
                      ).map((status) => (
                        <SelectItem key={status} value={status}>
                          {tStatus(status)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            {/* Nút đặt NGAY TRÊN ô Danh mục, không ở cuối form.

                Nó điền hộ đúng ba thứ nằm ngay dưới nó — danh mục, thẻ, SEO —
                nên chỗ của nó là đầu cụm ấy. Ở cuối form thì người biên tập đã
                điền tay xong hết rồi mới nhìn thấy. */}
            <Button
              type="button"
              variant="secondary"
              className="w-full"
              onClick={suggest}
              disabled={classifying || pending}
            >
              {classifying ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Sparkles className="size-4" />
              )}
              {t("form.classify")}
            </Button>

            <div className="space-y-2">
              <Label htmlFor="categoryId">{t("form.categoryField")}</Label>
              <Controller
                control={control}
                name="categoryId"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="categoryId">
                      <SelectValue placeholder={t("form.categoryField")} />
                    </SelectTrigger>
                    <SelectContent>
                      {categories.map((category) => (
                        <SelectItem key={category.id} value={category.id}>
                          {category.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.categoryId && (
                <p className="text-xs text-destructive">
                  {errors.categoryId.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="articleType">{tSearch("articleType")}</Label>
              <Controller
                control={control}
                name="articleType"
                render={({ field }) => (
                  <Select
                    value={field.value ?? "CONCEPT"}
                    onValueChange={field.onChange}
                  >
                    <SelectTrigger id="articleType">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="CONCEPT">
                        {tSearch("typeConcept")}
                      </SelectItem>
                      <SelectItem value="PROFILE">
                        {tSearch("typeProfile")}
                      </SelectItem>
                      <SelectItem value="PHENOMENON">
                        {tSearch("typePhenomenon")}
                      </SelectItem>
                      <SelectItem value="METHOD">
                        {tSearch("typeMethod")}
                      </SelectItem>
                      <SelectItem value="NEWS">
                        {tSearch("typeNews")}
                      </SelectItem>
                    </SelectContent>
                  </Select>
                )}
              />
            </div>

            <div className="flex items-center justify-between">
              <Label htmlFor="featured">{t("form.featuredField")}</Label>
              <Controller
                control={control}
                name="featured"
                render={({ field }) => (
                  <Switch
                    id="featured"
                    checked={field.value}
                    onCheckedChange={field.onChange}
                  />
                )}
              />
            </div>
          </div>


          {/* Cổng xuất bản (P0-1): entity + người duyệt + fact-check. Nguồn
              nằm ở cột nội dung vì mỗi hàng nguồn cần bề ngang. */}
          <div className="space-y-4 rounded-2xl border bg-card p-5">
            <p className="text-sm font-semibold text-muted-foreground">
              {t("form.gate")}
            </p>
            <p className="text-xs text-muted-foreground">{t("form.gateNote")}</p>

            <div className="space-y-2">
              <Label htmlFor="entityId">{t("form.entityField")}</Label>
              <Controller
                control={control}
                name="entityId"
                render={({ field }) => (
                  <Select
                    value={field.value || "__none__"}
                    onValueChange={(value) =>
                      field.onChange(value === "__none__" ? "" : value)
                    }
                  >
                    <SelectTrigger id="entityId">
                      <SelectValue placeholder={t("form.entityNone")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">{t("form.entityNone")}</SelectItem>
                      {entities.map((entity) => (
                        <SelectItem key={entity.id} value={entity.id}>
                          {entity.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.entityId && (
                <p className="text-xs text-destructive">{errors.entityId.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="reviewedById">{t("form.reviewerField")}</Label>
              <Controller
                control={control}
                name="reviewedById"
                render={({ field }) => (
                  <Select
                    value={field.value || "__none__"}
                    onValueChange={(value) =>
                      field.onChange(value === "__none__" ? "" : value)
                    }
                  >
                    <SelectTrigger id="reviewedById">
                      <SelectValue placeholder={t("form.reviewerNone")} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="__none__">{t("form.reviewerNone")}</SelectItem>
                      {reviewers.map((reviewer) => (
                        <SelectItem key={reviewer.id} value={reviewer.id}>
                          {reviewer.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              />
              {errors.reviewedById && (
                <p className="text-xs text-destructive">
                  {errors.reviewedById.message}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="factCheck">{t("form.factCheckField")}</Label>
              <Controller
                control={control}
                name="factCheck"
                render={({ field }) => (
                  <Select value={field.value} onValueChange={field.onChange}>
                    <SelectTrigger id="factCheck">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {(["PENDING", "PASSED", "REVISE", "FAILED"] as const).map(
                        (state) => (
                          <SelectItem key={state} value={state}>
                            {state}
                          </SelectItem>
                        ),
                      )}
                    </SelectContent>
                  </Select>
                )}
              />
            </div>
            {errors.status && (
              <p className="text-xs text-destructive">{errors.status.message}</p>
            )}
          </div>

          <div className="space-y-3 rounded-2xl border bg-card p-5">
            <p className="text-sm font-semibold text-muted-foreground">
              {t("form.tagsField")}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {tags.map((tag) => {
                const active = selectedTags?.includes(tag.id);
                return (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={() => toggleTag(tag.id)}
                    aria-pressed={active}
                  >
                    <Badge variant={active ? "default" : "outline"}>
                      {tag.name}
                    </Badge>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-3 rounded-2xl border bg-card p-5">
            <Label>{t("form.coverField")}</Label>
            <Controller
              control={control}
              name="coverImage"
              render={({ field }) => (
                <ImageUpload
                  value={field.value ?? ""}
                  onChange={field.onChange}
                  onCommit={onCoverCommit}
                  prefix="articles"
                />
              )}
            />
            {errors.coverImage && (
              <p className="text-xs text-destructive">
                {errors.coverImage.message}
              </p>
            )}

            {/* Ghi công ảnh, ngay dưới ô chọn ảnh chứ không ở một thẻ khác.

                Đây là điều kiện của giấy phép với mọi ảnh CC BY / CC BY-SA —
                thiếu nó là vi phạm, không phải thiếu sót thẩm mỹ. Đặt nó cạnh
                chỗ vừa chọn ảnh thì người biên tập điền ngay lúc còn nhớ ảnh
                lấy từ đâu; đặt ở cuối form thì họ điền khi đã quên, hoặc bỏ qua.

                Nhận Markdown để nhét được liên kết tới trang gốc — xem chú
                thích của cột `coverImageCredit` trong schema.prisma. */}
            <div className="space-y-1.5 border-t pt-3">
              <Label htmlFor="coverImageCredit" className="text-xs">
                {t("form.coverCredit")}
              </Label>
              <Input
                id="coverImageCredit"
                placeholder={t("form.coverCreditHint")}
                className="text-xs"
                {...register("coverImageCredit")}
              />
              {errors.coverImageCredit && (
                <p className="text-xs text-destructive">
                  {errors.coverImageCredit.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="coverImageCreditEn" className="text-xs">
                {t("form.coverCreditEn")}
              </Label>
              <Input
                id="coverImageCreditEn"
                placeholder={t("form.coverCreditHint")}
                className="text-xs"
                {...register("coverImageCreditEn")}
              />
            </div>

            {/* Mô tả ảnh: cạnh ô chọn ảnh vì cùng lý do với ghi công — người
                biên tập đang nhìn ảnh ngay lúc này. Tả cái ảnh cho thấy, không
                chép lại tiêu đề bài. */}
            <div className="space-y-1.5 border-t pt-3">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="coverImageAlt" className="text-xs">
                  {t("form.coverAlt")}
                </Label>
                {/* Ghi đè CÓ CHỦ Ý cả hai ô — nút duy nhất được đè chữ đã gõ. */}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-7 px-2 text-xs"
                  onClick={() => void generateAlt(coverImage?.trim() ?? "", true)}
                  disabled={altBusy || pending || !coverImage?.trim()}
                >
                  <RefreshCw className="size-3.5" />
                  {t("form.coverAltRegenerate")}
                </Button>
              </div>
              <Input
                id="coverImageAlt"
                placeholder={t("form.coverAltHint")}
                className="text-xs"
                {...register("coverImageAlt")}
              />
              {errors.coverImageAlt && (
                <p className="text-xs text-destructive">
                  {errors.coverImageAlt.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="coverImageAltEn" className="text-xs">
                {t("form.coverAltEn")}
              </Label>
              <Input
                id="coverImageAltEn"
                placeholder={t("form.coverAltHint")}
                className="text-xs"
                {...register("coverImageAltEn")}
              />
            </div>

            <div aria-live="polite" className="text-xs text-muted-foreground">
              {altBusy ? (
                <p className="flex items-center gap-1.5">
                  <Loader2 className="size-3.5 animate-spin" />
                  {t("form.coverAltGenerating")}
                </p>
              ) : showAiNote ? (
                <p className="flex items-center gap-1.5">
                  <Sparkles className="size-3.5" />
                  {t("form.coverAltAiNote")}
                </p>
              ) : null}
            </div>
          </div>

          {/* Mô hình 3D: dán link Sketchfab nào cũng được, tách id ở `parseSketchfabId`.
              Xem trước ngay tại đây để người biên tập biết dán đúng model trước khi Lưu —
              trang bài là ISR, sai rồi mới thấy thì phải chờ làm mới. */}
          <div className="space-y-2 rounded-2xl border bg-card p-5">
            <Label htmlFor="sketchfabModelId">{t("form.model3d")}</Label>
            <Input
              id="sketchfabModelId"
              placeholder={t("form.model3dHint")}
              className="text-xs"
              {...register("sketchfabModelId")}
            />
            {errors.sketchfabModelId ? (
              <p className="text-xs text-destructive">
                {errors.sketchfabModelId.message}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                {t("form.model3dNote")}
              </p>
            )}
            {sketchfabId && (
              <div className="overflow-hidden rounded-lg border" style={{ aspectRatio: "16 / 9" }}>
                <iframe
                  title={t("form.model3d")}
                  src={`https://sketchfab.com/models/${sketchfabId}/embed`}
                  className="h-full w-full"
                  allow="autoplay; fullscreen; xr-spatial-tracking"
                  allowFullScreen
                />
              </div>
            )}
          </div>

          <div className="flex gap-2">
            <Button type="submit" className="flex-1" disabled={pending}>
              {pending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Save className="size-4" />
              )}
              {pending ? t("saving") : t("save")}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => router.back()}
              disabled={pending}
            >
              {t("cancel")}
            </Button>
          </div>

          {isDirty && (
            <p className="text-center text-xs text-muted-foreground">
              Có thay đổi chưa lưu
            </p>
          )}
        </aside>
      </div>
    </form>
  );
}
