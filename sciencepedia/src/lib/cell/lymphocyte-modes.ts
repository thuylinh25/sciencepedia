import type { CellPart } from "./cell-types";
import type { Localized } from "./organelles";
import type { SurfaceMarkerGroupConfig } from "@/components/model-viewer/surface-receptors";

/**
 * Ba chế độ Lympho B / T / NK trên trang Tế bào lympho (mockup Linh
 * duyệt 2026-12-17): cùng một mô hình gốc, chỉ đổi dấu trình bày trên
 * bề mặt (BCR chữ Y / TCR + CD3 / thụ thể kích hoạt–ức chế + hạt độc)
 * và nội dung panel. Nhân lớn + vành bào tương dùng lại tên/mô tả
 * trong `cell-types.json`; các phần dấu khai ở đây.
 *
 * Nội dung song ngữ đầy đủ; sự kiện kèm nguồn OpenStax như mọi fact
 * của hub. Ghi chú trung thực (`LYMPHOCYTE_HONESTY_NOTE`) hiện cuối
 * panel: ngoài đời ba dòng trông gần như giống nhau, phòng xét
 * nghiệm phân biệt bằng dấu CD chứ không bằng hình dạng.
 */

export type LymphocyteModeId = "b" | "t" | "nk";

export const LYMPHOCYTE_MODE_IDS: LymphocyteModeId[] = ["b", "t", "nk"];

export function isLymphocyteModeId(
  value: string | null,
): value is LymphocyteModeId {
  return value === "b" || value === "t" || value === "nk";
}

/** Nguồn chung của fact theo chế độ. */
export const LYMPHOCYTE_FACT_SOURCE =
  "OpenStax Anatomy and Physiology 2e, ch. 21 (The Lymphatic System and Immunity)";

/** Nhãn nhóm nút chuyển chế độ (aria-label). */
export const LYMPHOCYTE_SWITCH_LABEL: Localized = {
  vi: "Chọn dòng lympho",
  en: "Choose a lymphocyte line",
};

/** Màu chip/highlight của nhân + vành bào tương (theo mockup duyệt);
 *  tên/mô tả vẫn lấy từ cell-types.json. */
export const LYMPHOCYTE_BASE_PART_COLORS: Record<string, string> = {
  nucleus: "#8B5CF6",
  cytoplasm: "#6366F1",
};

/** Các phần dấu trình bày — id khớp `LYMPHOCYTE_MARKER_GROUPS`. */
export const LYMPHOCYTE_MARKER_PARTS: CellPart[] = [
  {
    id: "bcr",
    color: "#F5B83D",
    name: { vi: "Thụ thể BCR", en: "BCR receptors" },
    note: {
      vi: "Các dấu hình chữ Y màu hổ phách trên bề mặt — thụ thể BCR bắt thẳng kháng nguyên nguyên vẹn. Mỗi lympho B chỉ nhận một loại kháng nguyên; kích thước và số lượng dấu được phóng đại để nhìn thấy.",
      en: "The amber Y-shaped markers on the surface — BCR receptors that bind intact antigen directly. Each B cell recognises just one kind of antigen; the markers' size and number are enlarged so they can be seen.",
    },
  },
  {
    id: "tcr",
    color: "#2DD4BF",
    name: { vi: "Thụ thể TCR + CD3", en: "TCR + CD3 receptors" },
    note: {
      vi: "Cuống thẳng màu ngọc lam với hai chấm CD3 nhạt ở chân — TCR đọc mảnh kháng nguyên do tế bào khác trình diện trên phân tử MHC, cụm CD3 truyền tín hiệu vào trong. Kích thước và số lượng dấu được phóng đại để nhìn thấy.",
      en: "Straight teal stalks with two pale CD3 dots at the base — the TCR reads antigen fragments presented by other cells on MHC molecules, and the CD3 cluster passes the signal inside. The markers' size and number are enlarged so they can be seen.",
    },
  },
  {
    id: "granules",
    color: "#F9A8D4",
    name: { vi: "Hạt độc bào tương", en: "Cytotoxic granules" },
    note: {
      vi: "Hạt hồng trong vành bào tương — chứa perforin và granzyme, vũ khí NK phóng vào tế bào đích. Ở chế độ NK vành bào tương vẽ trong mờ hơn để thấy hạt; hạt được phóng đại để nhìn thấy.",
      en: "Pink granules inside the cytoplasm rim — they hold perforin and granzyme, the weapons an NK cell fires into its target. In NK mode the cytoplasm rim is drawn more translucent so the granules show; the granules are enlarged so they can be seen.",
    },
  },
  {
    id: "nk-activating",
    color: "#4ADE80",
    name: { vi: "Thụ thể kích hoạt", en: "Activating receptors" },
    note: {
      vi: "Dấu xanh lá đầu tròn — thụ thể kích hoạt thúc NK giết khi gặp tín hiệu bất thường hay stress trên tế bào đích. Kích thước và số lượng dấu được phóng đại để nhìn thấy.",
      en: "Green knob-tipped markers — activating receptors that urge the NK cell to kill when they meet abnormal or stress signals on a target cell. The markers' size and number are enlarged so they can be seen.",
    },
  },
  {
    id: "nk-inhibitory",
    color: "#F87171",
    name: { vi: "Thụ thể ức chế", en: "Inhibitory receptors" },
    note: {
      vi: "Dấu đỏ đầu thanh ngang — thụ thể ức chế nhận diện MHC I của tế bào khỏe và hãm NK lại; tế bào mất MHC I là mất phanh. Kích thước và số lượng dấu được phóng đại để nhìn thấy.",
      en: "Red bar-tipped markers — inhibitory receptors that recognise MHC I on healthy cells and hold the NK cell back; a cell that loses MHC I loses the brake. The markers' size and number are enlarged so they can be seen.",
    },
  },
];

/**
 * Mọi nhóm dấu của ba chế độ, dựng một lần lúc nạp mô hình; chuyển
 * chế độ chỉ bật/tắt nhóm (không gieo lại). B giữ seed mặc định nên
 * phân bố 90 dấu BCR y như trước khi có chế độ. Kích hoạt/ức chế NK
 * cắt hai nửa của cùng một hồ 90 điểm — xen kẽ đều, không chồng nhau.
 */
export const LYMPHOCYTE_MARKER_GROUPS: SurfaceMarkerGroupConfig[] = [
  { partId: "bcr", kind: "bcr", count: 90, color: "#F5B83D" },
  {
    partId: "tcr",
    kind: "tcr",
    count: 90,
    color: "#2DD4BF",
    secondaryColor: "#99F6E4",
    seed: 20261218,
  },
  {
    partId: "nk-activating",
    kind: "nk-activating",
    count: 45,
    color: "#4ADE80",
    seed: 20261219,
    pool: { count: 90, offset: 0 },
  },
  {
    partId: "nk-inhibitory",
    kind: "nk-inhibitory",
    count: 45,
    color: "#F87171",
    seed: 20261219,
    pool: { count: 90, offset: 45 },
  },
  {
    partId: "granules",
    kind: "granule",
    count: 70,
    color: "#F9A8D4",
    seed: 20261220,
  },
];

export type LymphocyteMode = {
  id: LymphocyteModeId;
  /** Tên hiện ở panel + thanh peek. */
  name: Localized;
  /** Dòng phụ dưới chip phần (tên gọi khác / tên tiếng Anh). */
  subtitle: Localized;
  /** Nhãn nút chuyển chế độ. */
  switchLabel: Localized;
  /** Huy hiệu dấu CD dưới hàng chip phần. */
  cdBadges: Localized[];
  /** Chú thích dấu trên sân khấu (góc dưới-trái). */
  legend: { color: string; label: Localized }[];
  /** Đoạn vai trò chính của dòng (thay `role` chung ở panel). */
  body: Localized;
  /** Fact riêng của dòng, hiện đầu danh sách fact. */
  fact: Localized;
  /**
   * Thứ tự chip phần của chế độ: `nucleus`/`cytoplasm` lấy từ
   * cell-types.json, còn lại là phần dấu ở trên. NK không có chip
   * vành bào tương — hạt độc nằm trong vành thay vào đó.
   */
  partIds: string[];
  /** Nhóm dấu hiện ở chế độ này (subset của LYMPHOCYTE_MARKER_GROUPS). */
  markerPartIds: string[];
};

export const LYMPHOCYTE_MODES: Record<LymphocyteModeId, LymphocyteMode> = {
  b: {
    id: "b",
    name: { vi: "Lympho B", en: "B lymphocyte" },
    subtitle: { vi: "B lymphocyte · B cell", en: "B cell" },
    switchLabel: { vi: "Lympho B", en: "B cell" },
    cdBadges: [
      { vi: "CD19", en: "CD19" },
      { vi: "CD20", en: "CD20" },
    ],
    legend: [
      {
        color: "#F5B83D",
        label: { vi: "BCR hình chữ Y", en: "Y-shaped BCR" },
      },
    ],
    body: {
      vi: "Thụ thể BCR hình chữ Y bắt thẳng kháng nguyên nguyên vẹn — mỗi tế bào B chỉ nhận một loại kháng nguyên. Khi được kích hoạt, nó nhân lên và biến thành tương bào tiết kháng thể.",
      en: "The Y-shaped BCR receptor binds intact antigen directly — each B cell recognises just one kind of antigen. Once activated, it multiplies and turns into plasma cells that secrete antibodies.",
    },
    fact: {
      vi: "Kháng thể do lympho B tiết ra chính là phân tử hình chữ Y giống hệt thụ thể trên bề mặt của nó.",
      en: "The antibodies a B cell secretes are Y-shaped molecules identical to the receptor on its own surface.",
    },
    partIds: ["nucleus", "cytoplasm", "bcr"],
    markerPartIds: ["bcr"],
  },
  t: {
    id: "t",
    name: { vi: "Lympho T", en: "T lymphocyte" },
    subtitle: { vi: "T lymphocyte · T cell", en: "T cell" },
    switchLabel: { vi: "Lympho T", en: "T cell" },
    cdBadges: [
      { vi: "CD3", en: "CD3" },
      { vi: "CD4 / CD8", en: "CD4 / CD8" },
    ],
    legend: [
      {
        color: "#2DD4BF",
        label: { vi: "TCR cuống thẳng", en: "Straight-stalked TCR" },
      },
      { color: "#99F6E4", label: { vi: "Cụm CD3", en: "CD3 cluster" } },
    ],
    body: {
      vi: "Thụ thể TCR cuống thẳng không bắt kháng nguyên nguyên vẹn — nó đọc mảnh kháng nguyên do tế bào khác trình diện trên phân tử MHC, với cụm CD3 truyền tín hiệu vào trong. T CD8 diệt tế bào nhiễm; T CD4 chỉ huy các tế bào miễn dịch khác.",
      en: "The straight-stalked TCR does not bind intact antigen — it reads antigen fragments presented by other cells on MHC molecules, with the CD3 cluster passing the signal inside. CD8 T cells kill infected cells; CD4 T cells coordinate other immune cells.",
    },
    fact: {
      vi: "Lympho T trưởng thành ở tuyến ức (thymus) — chữ T lấy từ đó.",
      en: "T lymphocytes mature in the thymus — that is where the T comes from.",
    },
    partIds: ["nucleus", "cytoplasm", "tcr"],
    markerPartIds: ["tcr"],
  },
  nk: {
    id: "nk",
    name: { vi: "Lympho NK", en: "NK lymphocyte" },
    subtitle: {
      vi: "Natural killer cell — tế bào giết tự nhiên",
      en: "Natural killer cell",
    },
    switchLabel: { vi: "Lympho NK", en: "NK cell" },
    cdBadges: [
      { vi: "CD56", en: "CD56" },
      { vi: "không CD3", en: "no CD3" },
    ],
    legend: [
      { color: "#4ADE80", label: { vi: "Kích hoạt", en: "Activating" } },
      { color: "#F87171", label: { vi: "Ức chế", en: "Inhibitory" } },
      {
        color: "#F9A8D4",
        label: { vi: "Hạt độc", en: "Cytotoxic granules" },
      },
    ],
    body: {
      vi: "NK không có thụ thể đặc hiệu kháng nguyên. Nó cân hai tín hiệu: thụ thể kích hoạt thúc giết, thụ thể ức chế nhận diện tế bào khỏe qua MHC I và hãm lại. Tế bào nhiễm virus hay tế bào ung thư mất MHC I thì mất phanh — NK phóng hạt độc perforin và granzyme để diệt.",
      en: "NK cells have no antigen-specific receptor. They weigh two signals: activating receptors urge them to kill, while inhibitory receptors recognise healthy cells via MHC I and hold them back. A virus-infected or cancerous cell that loses MHC I loses the brake — the NK cell releases cytotoxic granules of perforin and granzyme to destroy it.",
    },
    fact: {
      vi: "NK thuộc miễn dịch bẩm sinh: ra tay ngay, không cần học nhận diện trước như B và T.",
      en: "NK cells belong to innate immunity: they act at once, without first learning to recognise a target the way B and T cells do.",
    },
    partIds: ["nucleus", "granules", "nk-activating", "nk-inhibitory"],
    markerPartIds: ["granules", "nk-activating", "nk-inhibitory"],
  },
};

/** Bảng so sánh dấu CD của ba dòng (cuối panel). */
export const LYMPHOCYTE_CD_TABLE: {
  mode: LymphocyteModeId;
  line: Localized;
  receptor: Localized;
  cd: Localized;
  job: Localized;
}[] = [
  {
    mode: "b",
    line: { vi: "B", en: "B" },
    receptor: {
      vi: "BCR hình chữ Y — bắt kháng nguyên nguyên vẹn",
      en: "Y-shaped BCR — binds intact antigen",
    },
    cd: { vi: "CD19 · CD20", en: "CD19 · CD20" },
    job: { vi: "Sản xuất kháng thể", en: "Produces antibodies" },
  },
  {
    mode: "t",
    line: { vi: "T", en: "T" },
    receptor: {
      vi: "TCR cuống thẳng + cụm CD3 — đọc mảnh kháng nguyên trên MHC",
      en: "Straight-stalked TCR + CD3 cluster — reads antigen fragments on MHC",
    },
    cd: { vi: "CD3 (+ CD4 hoặc CD8)", en: "CD3 (+ CD4 or CD8)" },
    job: {
      vi: "Diệt tế bào nhiễm, chỉ huy đáp ứng",
      en: "Kills infected cells, coordinates the response",
    },
  },
  {
    mode: "nk",
    line: { vi: "NK", en: "NK" },
    receptor: {
      vi: "Thụ thể kích hoạt / ức chế — không đặc hiệu kháng nguyên",
      en: "Activating / inhibitory receptors — not antigen-specific",
    },
    cd: { vi: "CD56 (không CD3)", en: "CD56 (no CD3)" },
    job: {
      vi: "Săn tế bào nhiễm virus, tế bào bất thường; hạt độc trong bào tương",
      en: "Hunts virus-infected and abnormal cells; cytotoxic granules in the cytoplasm",
    },
  },
];

export const LYMPHOCYTE_CD_TABLE_HEADERS: {
  line: Localized;
  receptor: Localized;
  cd: Localized;
  job: Localized;
} = {
  line: { vi: "Dòng", en: "Line" },
  receptor: { vi: "Thụ thể nhận diện", en: "Recognition receptor" },
  cd: { vi: "Dấu CD", en: "CD markers" },
  job: { vi: "Việc chính", en: "Main job" },
};

/** Ghi chú trung thực cuối panel (mockup duyệt, song ngữ). */
export const LYMPHOCYTE_HONESTY_NOTE: Localized = {
  vi: "Ba dòng dùng chung một mô hình gốc; thụ thể và hạt là dấu trình bày do Sciencepedia bổ sung, kích thước và số lượng phóng đại để nhìn thấy. Ngoài đời, lympho B, T và NK trông gần như giống nhau dưới kính hiển vi — phòng xét nghiệm phân biệt bằng dấu hiệu bề mặt CD19/CD20, CD3 và CD56, không bằng hình dạng.",
  en: "All three lines share one base model; receptors and granules are presentation markers added by Sciencepedia, enlarged in size and number to be visible. In reality B, T and NK cells look almost alike under the microscope — laboratories tell them apart by the surface markers CD19/CD20, CD3 and CD56, not by shape.",
};
