/**
 * Dữ liệu + logic thuần cho trải nghiệm Nhiễm sắc thể
 * (`/micro-world/chromosome`) — "DNA gói gọn thế nào?" qua 5 cấp cuộn:
 * sợi DNA 2 nm → nucleosome 11 nm → sợi chromatin 30 nm → vòng lặp
 * 300 nm → nhiễm sắc thể 1.400 nm. Đây là bậc thang gói gọn kinh điển
 * của Alberts et al., *Molecular Biology of the Cell*, chương 4
 * ("Chromosomal DNA and its packaging in the chromatin fiber").
 *
 * Mọi con số đều có `source` đi kèm theo từng số liệu (cùng quy ước
 * QUICK_FACTS của `dna-experience.ts`). Hai hiệu chỉnh so với mockup đã
 * duyệt, theo nguồn kiểm chứng:
 * - mỗi nucleosome quấn **147** cặp base (không phải 146 như chú thích
 *   trong mockup) — cấu trúc tinh thể PDB 1EQZ, cũng là số liệu trang
 *   nucleosome của chính site này dùng;
 * - cấp nucleosome rút DNA ngắn đi **~7 lần** (OpenStax Biology 2e
 *   §10.1), không phải "~1/3" như lời mockup.
 *
 * Trang này KHÔNG có mô hình 3D: cấp 2 dùng ảnh chụp thật của mô hình
 * nucleosome (PDB 1EQZ) kèm liên kết sang trang mô hình thật; bốn cấp
 * còn lại là sơ đồ SVG minh hoạ và được ghi nhãn là sơ đồ.
 */

import type { Localized } from "./dna-experience";

const L = (vi: string, en: string): Localized => ({ vi, en });

export const CHROMOSOME_PAGE = {
  name: L("Nhiễm sắc thể", "Chromosome"),
  title: L(
    "Nhiễm sắc thể — DNA gói gọn thế nào?",
    "Chromosomes — how is DNA packed?",
  ),
  intro: L(
    "2 mét DNA phải vừa trong nhân tế bào rộng ~6 µm. Nó được cuốn gói qua 5 cấp — bấm từng cấp để đi dọc hành trình.",
    "Two metres of DNA must fit inside a nucleus only ~6 µm wide. It is spooled and folded through 5 levels — step through them to walk the packing journey.",
  ),
  introSource:
    "Alberts et al., Molecular Biology of the Cell, ch. 4; Lodish et al., Molecular Cell Biology (nucleus ≈ 6 µm)",
};

export type ChromosomeFigure = {
  value: string;
  label: Localized;
  source: string;
};

export type ChromosomeLevelId =
  | "dna-strand"
  | "nucleosome"
  | "chromatin-fibre"
  | "looped-domains"
  | "metaphase-chromosome";

export type ChromosomeLevel = {
  id: ChromosomeLevelId;
  /** Đường kính đặc trưng (nm) — tăng dần nghiêm ngặt theo cấp. */
  diameterNm: number;
  diameter: Localized;
  /** Tên ngắn cho thanh chọn cấp. */
  name: Localized;
  /** Tiêu đề của tờ giải thích dưới sân khấu. */
  heading: Localized;
  body: Localized;
  /** Chú thích vẽ ngay trên sân khấu sơ đồ. */
  annotation: Localized;
  figures: ChromosomeFigure[];
};

const ALBERTS_CH4 =
  "Alberts et al., Molecular Biology of the Cell, ch. 4 (Chromosomal DNA and its packaging in the chromatin fiber)";
const OPENSTAX_10_1 =
  "OpenStax Biology 2e, §10.1 (Eukaryotic Chromosomal Structure and Compaction)";

export const CHROMOSOME_LEVELS: ChromosomeLevel[] = [
  {
    id: "dna-strand",
    diameterNm: 2,
    diameter: L("2 nm", "2 nm"),
    name: L("Sợi DNA", "DNA strand"),
    heading: L("Cấp 1 — Chuỗi xoắn kép trần", "Level 1 — The bare double helix"),
    body: L(
      "Điểm bắt đầu: phân tử DNA trần — hai mạch xoắn quanh nhau thành chuỗi xoắn kép rộng 2 nm. Cộng dồn DNA của một tế bào người lưỡng bội duỗi thẳng được khoảng 2 mét; ở dạng trần này nó không thể nào vừa trong nhân, nên tế bào phải gói nó lại theo từng cấp.",
      "The starting point: a naked DNA molecule — two strands twisted into a double helix 2 nm wide. Laid end to end, the DNA of one human diploid cell stretches to about 2 metres; in this bare form it could never fit inside the nucleus, so the cell packs it away level by level.",
    ),
    annotation: L(
      "Chuỗi xoắn kép — điểm bắt đầu của hành trình gói gọn",
      "The double helix — where the packing journey starts",
    ),
    figures: [
      {
        value: "2 nm",
        label: L("Đường kính chuỗi xoắn kép", "Diameter of the double helix"),
        source: "OpenStax Biology 2e, ch. 14 (DNA Structure and Function)",
      },
      {
        value: "~2 m",
        label: L(
          "Tổng chiều dài DNA trong một tế bào người lưỡng bội",
          "Total DNA length in one human diploid cell",
        ),
        source: ALBERTS_CH4,
      },
    ],
  },
  {
    id: "nucleosome",
    diameterNm: 11,
    diameter: L("11 nm", "11 nm"),
    name: L("Nucleosome", "Nucleosome"),
    heading: L("Cấp 2 — “Chuỗi hạt” nucleosome", "Level 2 — Nucleosome “beads on a string”"),
    body: L(
      "Tám protein histone (2 bản sao mỗi loại H2A, H2B, H3, H4) hợp thành một lõi hình đĩa; DNA quấn quanh lõi 1,65 vòng với đúng 147 cặp base mỗi hạt. Hàng chục triệu hạt như vậy nối nhau bằng các đoạn DNA nối (linker DNA) thành “chuỗi hạt” — cấp gói đầu tiên, rút chiều dài DNA xuống còn khoảng 1/7.",
      "Eight histone proteins (two copies each of H2A, H2B, H3 and H4) form a disc-shaped core; DNA wraps around it for 1.65 turns, exactly 147 base pairs per bead. Tens of millions of these beads, joined by linker DNA, string together into “beads on a string” — the first packing level, shortening the DNA to about one-seventh of its length.",
    ),
    annotation: L(
      "DNA cuốn 1,65 vòng quanh cụm protein histone → một “hạt” nucleosome · 147 cặp base mỗi hạt",
      "DNA wound 1.65 turns around a histone cluster → one nucleosome “bead” · 147 base pairs per bead",
    ),
    figures: [
      {
        value: "11 nm",
        label: L("Đường kính hạt nucleosome", "Diameter of the nucleosome bead"),
        source: ALBERTS_CH4,
      },
      {
        value: "147",
        label: L("Cặp base DNA quấn quanh mỗi lõi histone", "Base pairs of DNA wrapped around each histone core"),
        source: "RCSB PDB 1EQZ (nucleosome core particle)",
      },
      {
        value: "1,65",
        label: L("Vòng quấn quanh lõi 8 histone", "Turns around the 8-histone core"),
        source: "RCSB PDB 1EQZ (nucleosome core particle)",
      },
      {
        value: "~7×",
        label: L("DNA ngắn đi so với dạng trần ở cấp này", "DNA shortening versus the bare helix at this level"),
        source: OPENSTAX_10_1,
      },
    ],
  },
  {
    id: "chromatin-fibre",
    diameterNm: 30,
    diameter: L("30 nm", "30 nm"),
    name: L("Sợi chromatin", "Chromatin fibre"),
    heading: L("Cấp 3 — Sợi chromatin 30 nm", "Level 3 — The 30 nm chromatin fibre"),
    body: L(
      "Chuỗi hạt cuộn xoắn lại, với histone H1 khoá ở điểm DNA ra vào mỗi hạt, thành sợi chromatin dày 30 nm — dạng mà phần lớn chromatin trong nhân hiện ra dưới kính hiển vi điện tử. Đến cấp này DNA đã ngắn đi khoảng 50 lần so với dạng duỗi thẳng. (Trong nhân sống sợi ít đều đặn hơn tranh vẽ — đây là mô hình sách giáo khoa kinh điển.)",
      "The bead string coils up, with histone H1 locking the DNA where it enters and leaves each bead, into a chromatin fibre 30 nm thick — the form in which most chromatin in the nucleus appears under the electron microscope. By this level the DNA is about 50 times shorter than its extended form. (Inside a living nucleus the fibre is less regular than the drawing — this is the classic textbook model.)",
    ),
    annotation: L(
      "Chuỗi hạt cuộn xoắn thành sợi dày 30 nm",
      "The bead string coils into a 30 nm fibre",
    ),
    figures: [
      {
        value: "30 nm",
        label: L("Đường kính sợi chromatin", "Diameter of the chromatin fibre"),
        source: ALBERTS_CH4,
      },
      {
        value: "~50×",
        label: L("DNA ngắn đi so với dạng duỗi thẳng", "DNA shortening versus the fully extended form"),
        source: OPENSTAX_10_1,
      },
    ],
  },
  {
    id: "looped-domains",
    diameterNm: 300,
    diameter: L("300 nm", "300 nm"),
    name: L("Vòng lặp", "Looped domains"),
    heading: L("Cấp 4 — Vòng lặp trên khung protein", "Level 4 — Loops on a protein scaffold"),
    body: L(
      "Sợi 30 nm lại gập thành những vòng lặp lớn, neo vào một khung protein ở giữa. Cách tổ chức vòng lặp này giúp mỗi nhiễm sắc thể chiếm một “lãnh thổ” riêng trong nhân, không rối vào các nhiễm sắc thể khác — và khi tế bào chuẩn bị phân chia, chính các vòng lặp này là thứ cô đặc tiếp lên cấp cuối.",
      "The 30 nm fibre folds again into large loops anchored to a central protein scaffold. This looped organisation gives each chromosome its own “territory” inside the nucleus, untangled from the others — and when the cell prepares to divide, it is these loops that condense further into the final level.",
    ),
    annotation: L(
      "Sợi chromatin gập thành vòng, neo vào khung protein",
      "The chromatin fibre folds into loops on a protein scaffold",
    ),
    figures: [
      {
        value: "300 nm",
        label: L("Bề rộng vùng vòng lặp", "Width of a looped domain"),
        source: ALBERTS_CH4,
      },
    ],
  },
  {
    id: "metaphase-chromosome",
    diameterNm: 1400,
    diameter: L("1.400 nm", "1,400 nm"),
    name: L("Nhiễm sắc thể", "Chromosome"),
    heading: L("Cấp 5 — Nhiễm sắc thể kỳ giữa", "Level 5 — The metaphase chromosome"),
    body: L(
      "Khi tế bào phân chia, các vòng lặp cô đặc tối đa thành nhiễm sắc thể kỳ giữa — hình chữ X quen thuộc. Mỗi nhiễm sắc tử (chromatid) rộng khoảng 700 nm; hai nhiễm sắc tử chị em dính nhau ở tâm động tạo thành một nhiễm sắc thể rộng khoảng 1.400 nm. So với DNA trần, toàn bộ hành trình gói gọn đạt khoảng 10.000 lần.",
      "When the cell divides, the loops condense to the maximum into a metaphase chromosome — the familiar X shape. Each chromatid is about 700 nm wide; two sister chromatids joined at the centromere make one chromosome about 1,400 nm across. Against bare DNA, the whole packing journey reaches roughly 10,000-fold.",
    ),
    annotation: L(
      "Hai nhiễm sắc tử chị em — dạng cô đặc nhất, chỉ xuất hiện khi tế bào phân chia",
      "Two sister chromatids — the most condensed form, seen only when the cell divides",
    ),
    figures: [
      {
        value: "1.400 nm",
        label: L("Bề rộng nhiễm sắc thể kỳ giữa (hai nhiễm sắc tử)", "Width of the metaphase chromosome (two chromatids)"),
        source: ALBERTS_CH4,
      },
      {
        value: "700 nm",
        label: L("Bề rộng mỗi nhiễm sắc tử", "Width of each chromatid"),
        source: ALBERTS_CH4,
      },
      {
        value: "~10.000×",
        label: L("Tổng độ gói gọn so với DNA trần", "Total compaction versus bare DNA"),
        source: ALBERTS_CH4,
      },
    ],
  },
];

export const CHROMOSOME_UI = {
  levelWord: L("Cấp", "Level"),
  diameterWord: L("Đường kính", "Diameter"),
  prevLevel: L("Cấp trước", "Previous level"),
  nextLevel: L("Cấp tiếp", "Next level"),
  schematicNote: L(
    "Sơ đồ minh hoạ — không phải mô hình 3D",
    "Schematic illustration — not a 3D model",
  ),
  realModelTitle: L(
    "Cấp này có mô hình 3D thật",
    "This level has a real 3D model",
  ),
  realModelBody: L(
    "Ảnh chụp mô hình nucleosome dựng từ dữ liệu PDB 1EQZ (NIH 3D, CC BY 4.0) — DNA thật quấn quanh lõi histone thật, không phải tranh vẽ.",
    "A capture of the nucleosome model built from PDB 1EQZ data (NIH 3D, CC BY 4.0) — real DNA wrapped around a real histone core, not a drawing.",
  ),
  realModelCta: L("Xem mô hình 3D thật", "See the real 3D model"),
  sourceWord: L("Nguồn", "Source"),
  backToHub: L("Thế giới vi mô", "Micro World"),
};

/** Hai đầu của thẻ hành trình cuối trang: quay về DNA (nhỏ hơn) và đi
 * tiếp lên Nhân tế bào trong trang Tế bào động vật (lớn hơn). Chuỗi
 * thang bậc dùng chung `SCALE_CHAIN` KHÔNG đổi — đây là điều hướng
 * riêng của hành trình DNA → Gen → Nhiễm sắc thể → Nhân → Tế bào. */
export const CHROMOSOME_NEIGHBORS = {
  previous: {
    href: "/micro-world/dna",
    name: L("DNA", "DNA"),
    scale: L("≈ 2 nm", "≈ 2 nm"),
  },
  next: {
    href: "/micro-world/animal-cell",
    name: L("Nhân tế bào", "Cell nucleus"),
    scale: L("≈ 6 µm", "≈ 6 µm"),
  },
};
