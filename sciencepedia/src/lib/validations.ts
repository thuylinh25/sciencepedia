import { z } from "zod";

import { findDraftArtifacts } from "./draft-artifacts";
import { parseSketchfabId } from "./sketchfab";
import { isAllowedImageUrl } from "./utils";
import { GLOSSARY_LABELS } from "./glossary-labels";

/** Chặn lúc lưu, cả bản nháp: không có trạng thái nào mà dấu này hợp lệ. */
function noDraftArtifacts(text: string, ctx: z.RefinementCtx) {
  const found = findDraftArtifacts(text);
  if (found.length > 0) {
    ctx.addIssue({
      code: "custom",
      message: `Còn sót dấu trích dẫn của công cụ soạn thảo: ${found.slice(0, 3).join(" ")} — xoá trước khi lưu`,
    });
  }
}

export const localeSchema = z.enum(["vi", "en"]);

/**
 * URL ảnh: để trống, hoặc phải nằm ở host đã khai báo trong next.config.ts.
 * Chặn ở đây để biên tập viên nhận thông báo rõ ràng ngay lúc lưu, thay vì
 * trang bài viết vỡ khi next/image từ chối một hostname lạ.
 */
const imageUrl = z
  .string()
  .refine(
    isAllowedImageUrl,
    "Ảnh phải nằm trên Cloudflare R2 hoặc Supabase Storage, hoặc dùng URL https từ Unsplash / NASA / Wikimedia (với Unsplash nên dán URL TRANG ảnh để lấy được tên tác giả)",
  )
  .optional()
  .or(z.literal(""));

export const slugSchema = z
  .string()
  .min(2, "Slug quá ngắn")
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug chỉ gồm chữ thường, số và dấu -");

/**
 * Slug ở form được phép bỏ trống — server sẽ tự sinh từ tiêu đề.
 * Nếu để `slugSchema` bắt buộc, việc "để trống sẽ tự sinh" sẽ không bao giờ
 * chạy tới server vì react-hook-form chặn ngay ở bước validate.
 */
const optionalSlug = slugSchema.or(z.literal("")).optional();

/**
 * Một nguồn tham khảo nhập ở form quản trị (P0-1).
 *
 * `id` có mặt = hàng Source đã có trong CSDL: server cập nhật tại chỗ và
 * GIỮ NGUYÊN `retractedAt`/`accessedAt` của nó — form không mang hai cột
 * đó, và một lượt lưu form không được phép lặng lẽ "hồi sinh" nguồn đã bị
 * rút. `retracted` chỉ để form/gate phía client hiển thị và chặn; server
 * luôn đọc sự thật từ CSDL, không tin cờ này.
 *
 * `year`/`tier` giữ dạng chuỗi vì đó là thứ ô nhập/Select cho ra; server
 * đổi sang số lúc ghi. Ép số ở schema khiến kiểu vào/ra của Zod lệch nhau
 * và zodResolver báo lỗi kiểu với useForm (xem chú thích ở tagIds).
 */
export const articleSourceSchema = z.object({
  id: z.string().optional(),
  title: z.string().min(3, "Tên nguồn tối thiểu 3 ký tự").max(500),
  url: z
    .string()
    .max(2000)
    .refine(
      (v) => !v.trim() || /^https?:\/\/\S+$/.test(v.trim()),
      "URL nguồn phải bắt đầu bằng http:// hoặc https://",
    )
    .optional()
    .or(z.literal("")),
  publisher: z.string().max(300).optional().or(z.literal("")),
  year: z
    .string()
    .regex(/^(\d{4})?$/, "Năm phải gồm 4 chữ số")
    .optional()
    .or(z.literal("")),
  tier: z.enum(["1", "2", "3", "4"]),
  doi: z.string().max(300).optional().or(z.literal("")),
  retracted: z.boolean(),
});
export type ArticleSourceInput = z.infer<typeof articleSourceSchema>;

export const articleSchema = z.object({
  slug: optionalSlug,
  title: z.string().min(3, "Tiêu đề tối thiểu 3 ký tự").max(200),
  titleEn: z.string().max(200).optional().or(z.literal("")),
  summary: z.string().min(20, "Tóm tắt tối thiểu 20 ký tự").max(500),
  summaryEn: z.string().max(500).optional().or(z.literal("")),
  content: z
    .string()
    .min(50, "Nội dung tối thiểu 50 ký tự")
    .superRefine(noDraftArtifacts),
  contentEn: z
    .string()
    .superRefine(noDraftArtifacts)
    .optional()
    .or(z.literal("")),
  coverImage: imageUrl,
  /* Ghi công ảnh bìa. Markdown, để nhét được liên kết tới trang gốc.

     Đây KHÔNG phải trường trang trí: ảnh dùng giấy phép đòi ghi công (CC BY,
     CC BY-SA) thì đây là điều kiện của giấy phép, và thiếu nó là vi phạm chứ
     không phải thiếu sót thẩm mỹ. Ảnh phạm vi công cộng không bắt buộc nhưng
     vẫn nên ghi — người đọc cần biết bức ảnh đến từ đâu.

     Không bắt buộc ở tầng schema vì phần lớn ảnh trong kho là NASA/ESA thuộc
     phạm vi công cộng. Điều kiện bắt buộc theo giấy phép nằm ở gate xuất bản
     (`scripts/check-publish.ts`), nơi biết được ảnh đến từ host nào. */
  coverImageCredit: z.string().max(500).optional().or(z.literal("")),
  coverImageCreditEn: z.string().max(500).optional().or(z.literal("")),
  // Alt của ảnh bìa: tả ảnh cho người không thấy nó, nên ngắn — trình đọc màn
  // hình đọc trọn chuỗi, không có nút bỏ qua giữa chừng.
  coverImageAlt: z.string().max(250).optional().or(z.literal("")),
  coverImageAltEn: z.string().max(250).optional().or(z.literal("")),
  // Mô hình 3D Sketchfab. Ô nhận cả link trang model, link nhúng hay đoạn <iframe> — action
  // tách ra id (`parseSketchfabId`), CSDL chỉ giữ id. Dán thứ không tách được thì báo ngay ở
  // form, đừng để Lưu xong mới thấy khối 3D biến mất.
  sketchfabModelId: z
    .string()
    .max(2000)
    .refine((v) => !v.trim() || parseSketchfabId(v) !== null, "Không nhận ra link Sketchfab — dán link trang model (sketchfab.com/3d-models/…), không dùng link rút gọn skfb.ly")
    .optional()
    .or(z.literal("")),
  categoryId: z.string().min(1, "Chọn danh mục"),
  /* Ba trường của cổng xuất bản (P0-1): entity + reviewer + factCheck +
     sources. Để trống được khi còn DRAFT/REVIEW; chuyển sang PUBLISHED thì
     gate (`src/lib/publish-gate.ts`, cưỡng chế ở server action) chặn nếu
     thiếu — schema ở đây chỉ giữ hình dạng dữ liệu, không giữ luật gate,
     vì luật còn phụ thuộc trạng thái cũ trong CSDL và kho bài đã publish. */
  entityId: z.string().optional().or(z.literal("")),
  reviewedById: z.string().optional().or(z.literal("")),
  /* Optional ở schema để khách API cũ không vỡ hình dạng; form luôn gửi
     đủ, server coi thiếu là PENDING / không nguồn — và gate chặn publish
     trong cả hai trường hợp đó. */
  factCheck: z.enum(["PENDING", "PASSED", "REVISE", "FAILED"]).optional(),
  sources: z.array(articleSourceSchema).max(50).optional(),
  // Không dùng .default() ở các schema gắn với form: nó khiến kiểu đầu vào và
  // đầu ra của Zod lệch nhau, và zodResolver sẽ báo lỗi kiểu với useForm.
  // Giá trị mặc định được đặt ở defaultValues của form.
  tagIds: z.array(z.string()),
  /* Loại bài (P2-2), dạng enum CSDL. Optional để khách API cũ không vỡ;
     form luôn gửi, server coi thiếu là CONCEPT. */
  articleType: z
    .enum(["CONCEPT", "PROFILE", "PHENOMENON", "METHOD", "NEWS"])
    .optional(),
  status: z.enum(["DRAFT", "REVIEW", "PUBLISHED", "ARCHIVED"]),
  featured: z.boolean(),
  seoTitle: z.string().max(70).optional().or(z.literal("")),
  seoDescription: z.string().max(300).optional().or(z.literal("")),
  seoKeywords: z.string().max(300).optional().or(z.literal("")),
});
export type ArticleInput = z.infer<typeof articleSchema>;

export const categorySchema = z.object({
  slug: optionalSlug,
  name: z.string().min(2).max(100),
  nameEn: z.string().min(2).max(100),
  description: z.string().max(1000).optional().or(z.literal("")),
  descriptionEn: z.string().max(1000).optional().or(z.literal("")),
  icon: z.string().max(50).optional().or(z.literal("")),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Màu phải ở dạng #rrggbb"),
  coverImage: imageUrl,
  parentId: z.string().nullable().optional(),
  order: z.number().int().min(0),
});
export type CategoryInput = z.infer<typeof categorySchema>;

export const tagSchema = z.object({
  slug: optionalSlug,
  name: z.string().min(1).max(60),
  nameEn: z.string().min(1).max(60),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Màu phải ở dạng #rrggbb"),
});
export type TagInput = z.infer<typeof tagSchema>;

/**
 * Mục từ điển thuật ngữ.
 *
 * `shortDef` giới hạn 320 ký tự vì nó hiện trong tooltip rộng 22rem: dài hơn
 * thì tooltip che mất đoạn văn người ta đang đọc, mà tooltip có thanh cuộn thì
 * còn tệ hơn. Định nghĩa dài thuộc về `fullDef`.
 *
 * `aliases` nhập bằng một dòng, cách nhau bởi dấu phẩy; server tự đưa về dạng
 * slug. Không bắt người nhập tự gõ slug — họ gõ "mô-men động lượng", máy lo
 * phần còn lại.
 */
export const glossaryTermSchema = z.object({
  slug: optionalSlug,
  term: z.string().min(1, "Chưa có tên thuật ngữ").max(120),
  termEn: z.string().max(120).optional().or(z.literal("")),
  shortDef: z
    .string()
    .min(20, "Định nghĩa ngắn tối thiểu 20 ký tự")
    .max(320, "Định nghĩa ngắn tối đa 320 ký tự — phần dài hơn để ở định nghĩa đầy đủ"),
  shortDefEn: z.string().max(320).optional().or(z.literal("")),
  fullDef: z.string().max(4000).optional().or(z.literal("")),
  fullDefEn: z.string().max(4000).optional().or(z.literal("")),
  aliases: z.string().max(300).optional().or(z.literal("")),
  /* Nhãn ngành phải nằm trong whitelist (P2-2) — chữ tự do sinh biến
     thể cùng một ngành. Thêm nhãn mới: sửa src/lib/glossary-labels.ts. */
  category: z.enum(GLOSSARY_LABELS).optional().or(z.literal("")),
  image: imageUrl,
  imageCredit: z.string().max(300).optional().or(z.literal("")),
});
export type GlossaryTermInput = z.infer<typeof glossaryTermSchema>;

/**
 * Quản trị viên tạo tài khoản hộ người khác.
 *
 * Khác `registerSchema` ở hai chỗ, và cả hai đều có lý do:
 *
 * - KHÔNG có `confirmPassword`. Ô nhắc lại mật khẩu tồn tại để bắt lỗi gõ của
 *   người đang đặt mật khẩu CHO CHÍNH MÌNH — gõ sai thì họ tự khoá mình ra
 *   ngoài. Ở đây quản trị viên nhìn thấy mật khẩu mình vừa đặt và sẽ chuyển
 *   nó cho người dùng, nên ô nhắc lại chỉ là một bước thừa.
 * - CÓ `role`. Đó là toàn bộ lý do đường này tồn tại song song với trang đăng
 *   ký: đăng ký công khai luôn tạo USER, còn quản trị viên cần tạo thẳng một
 *   EDITOR mà không phải tạo rồi nâng quyền ở bước hai.
 *
 * Ràng buộc độ mạnh mật khẩu giữ NGUYÊN như trang đăng ký. Một tài khoản do
 * quản trị viên tạo không vì thế mà được phép yếu hơn — nó thường còn có
 * quyền cao hơn.
 */
export const adminUserSchema = z.object({
  name: z.string().min(2, "Tên tối thiểu 2 ký tự").max(80),
  email: z.string().email("Email không hợp lệ"),
  password: z
    .string()
    .min(8, "Mật khẩu tối thiểu 8 ký tự")
    .regex(/[a-z]/, "Cần ít nhất 1 chữ thường")
    .regex(/[A-Z]/, "Cần ít nhất 1 chữ hoa")
    .regex(/[0-9]/, "Cần ít nhất 1 chữ số"),
  role: z.enum(["USER", "EDITOR", "ADMIN"]),
});
export type AdminUserInput = z.infer<typeof adminUserSchema>;

export const registerSchema = z
  .object({
    name: z.string().min(2, "Tên tối thiểu 2 ký tự").max(80),
    email: z.string().email("Email không hợp lệ"),
    password: z
      .string()
      .min(8, "Mật khẩu tối thiểu 8 ký tự")
      .regex(/[a-z]/, "Cần ít nhất 1 chữ thường")
      .regex(/[A-Z]/, "Cần ít nhất 1 chữ hoa")
      .regex(/[0-9]/, "Cần ít nhất 1 chữ số"),
    confirmPassword: z.string(),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Mật khẩu nhập lại không khớp",
    path: ["confirmPassword"],
  });
export type RegisterInput = z.infer<typeof registerSchema>;

export const loginSchema = z.object({
  email: z.string().email("Email không hợp lệ"),
  password: z.string().min(1, "Nhập mật khẩu"),
});
export type LoginInput = z.infer<typeof loginSchema>;

export const searchQuerySchema = z.object({
  q: z.string().max(200).default(""),
  category: z.string().optional(),
  tags: z.array(z.string()).optional(),
  page: z.coerce.number().int().min(1).default(1),
  sort: z.enum(["relevance", "newest", "popular"]).default("relevance"),
});

export const commentSchema = z.object({
  articleId: z.string().min(1),
  body: z.string().min(2, "Bình luận quá ngắn").max(2000),
  parentId: z.string().nullable().optional(),
});
