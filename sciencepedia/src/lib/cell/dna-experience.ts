/**
 * Dữ liệu + logic thuần cho trải nghiệm tương tác riêng của trang DNA
 * (`/micro-world/dna`) — mô hình dựng lại từ PDB 1BNA (xem cell-types.json,
 * mục `dna`). Mọi con số/sự kiện ở đây hoặc đã có trên trang kèm nguồn
 * (OpenStax Biology 2e ch. 14, NHGRI) hoặc đo trực tiếp từ cấu trúc 1BNA
 * (trình tự, số cặp, số liên kết hydro và khoảng cách của chúng).
 *
 * Quy ước tên node trong GLB (đừng đổi một phía):
 * - `backbone` — khung đường–phosphate của cả hai mạch (1 mesh)
 * - `s1-<n>` / `s2-<n>` — bề mặt của TỪNG base; mạch 1 = chain A của PDB,
 *   mạch 2 = chain B; n = vị trí 1..12 theo chiều 5'→3' của từng mạch
 * - `type-a|t|g|c` — node nhóm chứa các mesh base cùng loại
 * - `hbonds` — 96 vạch đứt = 32 liên kết hydro × 3 vạch
 */

export type BaseLetter = "A" | "T" | "G" | "C";

/** Trình tự 1BNA — kiểm chứng từ file PDB: cả hai mạch đều đọc
 * CGCGAATTCGCG theo chiều 5'→3' của chúng (chuỗi tự bù —
 * reverse-complement palindrome). */
export const DNA_SEQUENCE = "CGCGAATTCGCG";
export const DNA_PAIR_COUNT = 12;
/** 8 cặp G–C × 3 + 4 cặp A–T × 2 — đếm từ tọa độ PDB (2,61–3,25 Å). */
export const DNA_HBOND_COUNT = 32;

/** Màu theo loại base — KHỚP HỆT màu đỉnh trong GLB (build-dna.py). */
export const BASE_COLORS: Record<BaseLetter, string> = {
  A: "#4ade80",
  T: "#f87171",
  G: "#fbbf24",
  C: "#38bdf8",
};
export const BACKBONE_COLOR = "#b6c2d9";
export const HBOND_COLOR = "#fde68a";

export type Localized = { vi: string; en: string };
const L = (vi: string, en: string): Localized => ({ vi, en });

export function baseId(strand: 1 | 2, position: number): string {
  return `s${strand}-${position}`;
}

/** Base ở vị trí `position` (1..12) trên mạch `strand`. */
export function baseAt(strand: 1 | 2, position: number): BaseLetter {
  // Cả hai mạch của 1BNA đều đọc CGCGAATTCGCG theo chiều 5'→3' của chính
  // chúng (chuỗi tự bù — đã kiểm chứng từ file PDB), nên base tại
  // (mạch, vị trí) đọc trực tiếp từ cùng một chuỗi cho cả hai mạch.
  void strand;
  return DNA_SEQUENCE[position - 1] as BaseLetter;
}

/** Base bắt cặp với base (strand, position): cặp số `position` của mạch 1
 * ứng với vị trí (13 - position) của mạch 2. */
export function partnerOf(strand: 1 | 2, position: number): { strand: 1 | 2; position: number } {
  return strand === 1
    ? { strand: 2, position: 13 - position }
    : { strand: 1, position: 13 - position };
}

/** Số cặp (1..12, đếm theo vị trí trên mạch 1) chứa base này. */
export function pairIndexOf(strand: 1 | 2, position: number): number {
  return strand === 1 ? position : 13 - position;
}

export function pairPartnerLetter(letter: BaseLetter): BaseLetter {
  return { A: "T", T: "A", G: "C", C: "G" }[letter] as BaseLetter;
}

export function pairHbondCount(letter: BaseLetter): number {
  return letter === "A" || letter === "T" ? 2 : 3;
}

export const BASE_INFO: Record<
  BaseLetter,
  { name: Localized; kind: Localized; note: Localized }
> = {
  A: {
    name: L("Adenine", "Adenine"),
    kind: L("Purine — hai vòng", "Purine — two rings"),
    note: L(
      "Luôn bắt cặp với Thymine (T) bằng 2 liên kết hydro. Trong mô hình 1BNA này, A nằm ở vị trí 5 và 6 của mỗi mạch.",
      "Always pairs with Thymine (T) through 2 hydrogen bonds. In this 1BNA model, A sits at positions 5 and 6 of each strand.",
    ),
  },
  T: {
    name: L("Thymine", "Thymine"),
    kind: L("Pyrimidine — một vòng", "Pyrimidine — one ring"),
    note: L(
      "Chỉ có ở DNA — RNA dùng Uracil thay thế. Luôn bắt cặp với Adenine (A) bằng 2 liên kết hydro; trong mô hình này T nằm ở vị trí 7 và 8 của mỗi mạch.",
      "Found only in DNA — RNA uses Uracil instead. Always pairs with Adenine (A) through 2 hydrogen bonds; in this model T sits at positions 7 and 8 of each strand.",
    ),
  },
  G: {
    name: L("Guanine", "Guanine"),
    kind: L("Purine — hai vòng", "Purine — two rings"),
    note: L(
      "Luôn bắt cặp với Cytosine (C) bằng 3 liên kết hydro — bền hơn cặp A–T một liên kết. Trong mô hình này G nằm ở vị trí 2, 4, 10 và 12 của mỗi mạch.",
      "Always pairs with Cytosine (C) through 3 hydrogen bonds — one more than an A–T pair. In this model G sits at positions 2, 4, 10 and 12 of each strand.",
    ),
  },
  C: {
    name: L("Cytosine", "Cytosine"),
    kind: L("Pyrimidine — một vòng", "Pyrimidine — one ring"),
    note: L(
      "Luôn bắt cặp với Guanine (G) bằng 3 liên kết hydro. Trong mô hình này C nằm ở vị trí 1, 3, 9 và 11 của mỗi mạch.",
      "Always pairs with Guanine (G) through 3 hydrogen bonds. In this model C sits at positions 1, 3, 9 and 11 of each strand.",
    ),
  },
};

/** Trạng thái highlight trong khung 3D — một kiểu duy nhất cho mọi thao
 * tác chọn (hotspot, chip, bấm vào mô hình, trình tự). */
export type DnaFocus =
  | { kind: "backbone" }
  | { kind: "hbonds" }
  | { kind: "bases" }
  | { kind: "type"; letter: BaseLetter }
  | { kind: "base"; strand: 1 | 2; position: number }
  | { kind: "pair"; index: number };

/** Tập tên mesh được nhấn sáng khi `focus` đang chọn (phần còn lại mờ đi). */
export function emphasisedMeshes(focus: DnaFocus): Set<string> {
  const all = new Set<string>();
  const addStrand = (strand: 1 | 2, pred: (pos: number, letter: BaseLetter) => boolean) => {
    for (let pos = 1; pos <= DNA_PAIR_COUNT; pos++) {
      if (pred(pos, baseAt(strand, pos))) all.add(baseId(strand, pos));
    }
  };
  switch (focus.kind) {
    case "backbone":
      return new Set(["backbone"]);
    case "hbonds":
      return new Set(["hbonds"]);
    case "bases":
      addStrand(1, () => true);
      addStrand(2, () => true);
      return all;
    case "type":
      addStrand(1, (_p, l) => l === focus.letter);
      addStrand(2, (_p, l) => l === focus.letter);
      return all;
    case "base": {
      const partner = partnerOf(focus.strand, focus.position);
      return new Set([
        baseId(focus.strand, focus.position),
        baseId(partner.strand, partner.position),
      ]);
    }
    case "pair":
      return new Set([
        baseId(1, focus.index),
        baseId(2, 13 - focus.index),
      ]);
  }
}

/** Khoá khung bao mà camera bay tới cho mỗi kiểu focus (khớp với bản đồ
 * bounds mà dna-model tính từ GLB). */
export function focusBoundsKey(focus: DnaFocus): string {
  switch (focus.kind) {
    case "backbone":
      return "backbone";
    case "hbonds":
      return "hbonds";
    case "bases":
      return "__bases";
    case "type":
      return `type-${focus.letter.toLowerCase()}`;
    case "base":
      return baseId(focus.strand, focus.position);
    case "pair":
      return `pair-${focus.index}`;
  }
}

export type Hotspot = {
  id: "backbone" | "bases" | "hbonds" | "pair";
  focus: DnaFocus;
  anchorKey: string;
  title: Localized;
  body: Localized;
};

export const HOTSPOTS: Hotspot[] = [
  {
    id: "backbone",
    focus: { kind: "backbone" },
    anchorKey: "hotspot-backbone",
    title: L("Khung đường–phosphate", "Sugar–phosphate backbone"),
    body: L(
      "Hai dải xoắn song song — “tay vịn” của chiếc thang xoắn — làm từ đường deoxyribose và nhóm phosphate xen kẽ. Đây là phần bền vững, giữ cho sợi DNA không đứt gãy; thông tin di truyền nằm ở các base bám vào khung này.",
      "The two twisting rails of the ladder, built from alternating deoxyribose sugars and phosphate groups. This durable frame keeps the strand from breaking; the genetic information lives in the bases attached to it.",
    ),
  },
  {
    id: "bases",
    focus: { kind: "bases" },
    anchorKey: "hotspot-bases",
    title: L("Các base nitơ", "The nitrogen bases"),
    body: L(
      "Bốn “chữ cái” của mã di truyền: Adenine (A), Thymine (T), Guanine (G), Cytosine (C). Chúng bắt cặp theo quy tắc cứng — A với T, G với C — và chính thứ tự của chúng dọc sợi DNA tạo thành “câu chữ” của gen. Bấm thẳng vào từng base trên mô hình để xem riêng từng loại.",
      "The four “letters” of the genetic code: Adenine (A), Thymine (T), Guanine (G), Cytosine (C). They pair by a strict rule — A with T, G with C — and their order along the strand spells out the “sentences” of genes. Click any base on the model to inspect it on its own.",
    ),
  },
  {
    id: "hbonds",
    focus: { kind: "hbonds" },
    anchorKey: "hotspot-hbonds",
    title: L("Liên kết hydro", "Hydrogen bonds"),
    body: L(
      "Các vạch đứt vàng nhạt ở giữa mỗi cặp base: “khoá dán” giữ hai mạch với nhau. Đoạn DNA này có đúng 32 liên kết — mỗi cặp A–T góp 2, mỗi cặp G–C góp 3 — được tính từ tọa độ thật của cấu trúc 1BNA. Đủ bền để giữ thông tin, đủ yếu để tế bào “mở khoá” khi cần sao chép.",
      "The pale-yellow dashes across the middle of each pair: the “velcro” holding the two strands together. This segment has exactly 32 of them — 2 from each A–T pair, 3 from each G–C pair — computed from the real coordinates of structure 1BNA. Strong enough to hold information, weak enough for the cell to “unzip” when copying.",
    ),
  },
  {
    id: "pair",
    focus: { kind: "pair", index: 10 },
    anchorKey: "hotspot-pair",
    title: L("Cặp base", "A base pair"),
    body: L(
      "Một “nấc thang” hoàn chỉnh: hai base đối diện qua trục xoắn, khoá vào nhau bằng liên kết hydro. Đoạn mô hình này có 12 nấc — cặp đang sáng là cặp số 10, một cặp G–C với 3 liên kết hydro. Bấm vào từng cặp trên dải trình tự ở tab Cấu trúc để đi dọc cả chuỗi.",
      "One complete “rung” of the ladder: two bases facing each other across the axis, locked together by hydrogen bonds. This model has 12 rungs — the highlighted one is pair 10, a G–C pair with 3 hydrogen bonds. Click pairs on the sequence strip in the Structure tab to walk the whole chain.",
    ),
  },
];

/** 4 thẻ số liệu nhanh — mọi con số đã có trên trang kèm nguồn. */
export const QUICK_FACTS: {
  value: string;
  label: Localized;
  sub: Localized;
  source: string;
}[] = [
  {
    value: "≈ 2 nm",
    label: L("Đường kính chuỗi xoắn kép", "Diameter of the double helix"),
    sub: L("Mảnh hơn sợi tóc khoảng 40.000 lần", "About 40,000× thinner than a human hair"),
    source: "OpenStax Biology 2e, ch. 14",
  },
  {
    value: "≈ 3,4 nm",
    label: L("Chiều dài một vòng xoắn", "Length of one full turn"),
    sub: L("Một vòng xoắn đầy đủ của DNA dạng B", "One complete turn of B-DNA"),
    source: "OpenStax Biology 2e, ch. 14",
  },
  {
    value: "~10,5",
    label: L("Cặp base mỗi vòng xoắn", "Base pairs per turn"),
    sub: L("Nhịp xoắn đều như một chiếc thang xoắn", "A steady twist, like a spiral staircase"),
    source: "OpenStax Biology 2e, ch. 14",
  },
  {
    value: "~3 tỉ",
    label: L("Cặp base trong bộ gen người", "Base pairs in the human genome"),
    sub: L("Gõ ra giấy đủ ~200 cuốn danh bạ 1.000 trang", "Typed out, roughly 200 phone books of 1,000 pages"),
    source: "National Human Genome Research Institute (NHGRI)",
  },
];

export const FUNCTION_SECTIONS: { title: Localized; body: Localized }[] = [
  {
    title: L("Sao chép (tự nhân đôi)", "Replication"),
    body: L(
      "Trước khi chia đôi, tế bào “mở khoá” hai mạch và dùng mỗi mạch làm khuôn để dệt mạch mới. Nhờ quy tắc bắt cặp cứng, hai bản sao gần như không lỗi — đây là cách thông tin di truyền truyền qua các thế hệ tế bào.",
      "Before dividing, the cell “unzips” the two strands and uses each as a template to weave a new one. Thanks to the strict pairing rule, the two copies are nearly error-free — this is how genetic information passes down through generations of cells.",
    ),
  },
  {
    title: L("Phiên mã & dịch mã", "Transcription & translation"),
    body: L(
      "Khi cần một protein, tế bào chép đoạn gen tương ứng sang RNA (phiên mã), rồi ribosome đọc bản chép đó để lắp ráp protein (dịch mã). DNA là bản gốc lưu trữ — các bản làm việc là RNA.",
      "When a protein is needed, the cell copies the matching gene segment into RNA (transcription), and ribosomes read that copy to assemble the protein (translation). DNA is the stored master — RNA carries the working copies.",
    ),
  },
  {
    title: L("Lưu trữ thông tin", "Information storage"),
    body: L(
      "Trình tự bốn loại base dọc sợi DNA chính là dữ liệu: đổi một “chữ cái” cũng có thể đổi protein được tạo ra. Toàn bộ bộ gen người — khoảng 3 tỉ cặp base — nằm gọn trong nhân của gần như mọi tế bào.",
      "The sequence of the four bases along the strand is the data: changing a single “letter” can change the protein that gets built. The whole human genome — about 3 billion base pairs — fits inside the nucleus of nearly every cell.",
    ),
  },
];

export const APPLICATION_ITEMS: {
  title: Localized;
  body: Localized;
  glossaryHref?: string;
}[] = [
  {
    title: L("Xét nghiệm DNA", "DNA testing"),
    body: L(
      "Đọc trình tự base cho phép xác định quan hệ huyết thống, nhận diện cá nhân trong pháp y và tầm soát các biến thể liên quan bệnh tật — tất cả từ một mẫu tế bào nhỏ.",
      "Reading base sequences makes it possible to establish family relationships, identify individuals in forensics and screen for disease-related variants — all from a tiny cell sample.",
    ),
  },
  {
    title: L("Kỹ thuật di truyền", "Genetic engineering"),
    body: L(
      "Cắt, ghép và chuyển đoạn DNA giữa các sinh vật: vi khuẩn được “giao” gen insulin của người để sản xuất thuốc, cây trồng được bổ sung tính trạng mới.",
      "Cutting, splicing and moving DNA segments between organisms: bacteria given the human insulin gene to produce medicine, crops given new traits.",
    ),
    glossaryHref: "/glossary/ky-thuat-di-truyen",
  },
  {
    title: L("CRISPR — chỉnh sửa gen", "CRISPR gene editing"),
    body: L(
      "Hệ thống CRISPR hoạt động như chiếc kéo lập trình được: dẫn đường bằng một đoạn RNA, nó cắt DNA đúng tại trình tự đã chọn để sửa, tắt hoặc thay một đoạn gen.",
      "The CRISPR system works like programmable scissors: guided by a short RNA, it cuts DNA at exactly the chosen sequence to repair, disable or replace a gene segment.",
    ),
    glossaryHref: "/glossary/crispr",
  },
  {
    title: L("Y học cá thể hoá", "Personalised medicine"),
    body: L(
      "Bộ gen của từng người ảnh hưởng cách họ đáp ứng thuốc. Đọc DNA giúp bác sĩ chọn thuốc và liều phù hợp hơn cho từng bệnh nhân thay vì một công thức chung.",
      "Each person's genome affects how they respond to drugs. Reading DNA helps doctors choose better-matched medicines and doses for each patient instead of one-size-fits-all.",
    ),
  },
];

/** Các bước của intro điện ảnh lần đầu — nhịp 3 dùng mô hình nucleosome
 * THẬT (DNA quấn quanh histone) vì trang chưa có mô hình nhiễm sắc thể;
 * ghi nhãn đúng “Nhiễm sắc chất — Nucleosome” để không nói quá sự thật.
 * (Quyết định của chủ sở hữu về nhịp này còn để ngỏ — đây là phương án
 * trung thực đã trình trong mockup.) */
export const INTRO_STEPS: {
  model: "cell" | "nucleosome" | "dna";
  focusNode?: string;
  caption: Localized;
  ms: number;
}[] = [
  {
    model: "cell",
    caption: L(
      "Mỗi tế bào trong cơ thể bạn đều mang theo cùng một cuốn sách hướng dẫn…",
      "Every cell in your body carries the same instruction book…",
    ),
    ms: 1600,
  },
  {
    model: "cell",
    focusNode: "nucleus",
    caption: L(
      "…cuốn sách ấy được cất trong nhân — “thư viện” nằm giữa tế bào.",
      "…that book is kept in the nucleus — the “library” at the cell's centre.",
    ),
    ms: 1600,
  },
  {
    model: "nucleosome",
    caption: L(
      "DNA dài ~2 m được quấn gọn quanh các “ống chỉ” protein histone — đây là một nucleosome thật.",
      "Some 2 m of DNA is spooled neatly around histone “reels” — this is a real nucleosome.",
    ),
    ms: 1600,
  },
  {
    model: "dna",
    caption: L(
      "Và đây là cuốn sách ở cấp độ phân tử — hãy bắt đầu khám phá.",
      "And here is the book at molecular level — start exploring.",
    ),
    ms: 1600,
  },
];

export const DNA_UI = {
  startExploring: L("Bắt đầu khám phá", "Start Exploring"),
  startHint: L(
    "Camera bay lại gần mô hình và bật 4 điểm khám phá — bấm vào từng điểm để học ngay trên mô hình.",
    "The camera flies in close and lights up 4 exploration points — click each one to learn right on the model.",
  ),
  exitExplore: L("Thoát chế độ khám phá", "Exit exploration mode"),
  exploredCount: L("Đã khám phá", "Explored"),
  explorePoints: L("điểm", "points"),
  dragHint: L("Kéo để xoay · cuộn để phóng to", "Drag to orbit · scroll to zoom"),
  legend: L("Chú thích màu — các base", "Colour legend — the bases"),
  presets: L("Góc nhìn", "Camera views"),
  presetFront: L("Trước", "Front"),
  presetSide: L("Bên", "Side"),
  presetTop: L("Trên", "Top"),
  toggles: L("Hiển thị", "Display"),
  toggleLabels: L("Nhãn", "Labels"),
  toggleBases: L("Các base", "Bases"),
  toggleBackbone: L("Khung", "Backbone"),
  toggleHbonds: L("Liên kết hydro", "Hydrogen bonds"),
  tabs: {
    overview: L("Tổng quan", "Overview"),
    structure: L("Cấu trúc", "Structure"),
    function: L("Chức năng", "Function"),
    applications: L("Ứng dụng", "Applications"),
  },
  panelHint: L(
    "Bấm vào một base, một điểm khám phá hoặc một cặp trên dải trình tự để xem chi tiết.",
    "Click a base, an exploration point or a pair on the sequence strip for details.",
  ),
  sequenceTitle: L("Trình tự của mô hình — 1BNA", "The model's sequence — 1BNA"),
  sequenceHint: L(
    "Mạch 1 (trên) và mạch 2 (dưới) chạy ngược chiều nhau; bấm vào một cặp để chọn cả hai base của cặp đó.",
    "Strand 1 (top) and strand 2 (bottom) run in opposite directions; click a pair to select both of its bases.",
  ),
  strand: L("Mạch", "Strand"),
  pair: L("Cặp", "Pair"),
  pairsWith: L("bắt cặp với", "pairs with"),
  hbondRule: L("liên kết hydro", "hydrogen bonds"),
  quickFactsTitle: L("Số liệu nhanh", "Quick facts"),
  exploreNextTitle: L("Khám phá tiếp — hành trình của DNA", "Explore next — the journey of DNA"),
  youAreHere: L("Bạn đang ở đây", "You are here"),
  comingSoon: L("Sắp có", "Coming soon"),
  skipIntro: L("Bỏ qua", "Skip"),
  replayIntro: L("Xem lại intro", "Replay intro"),
  glossaryLink: L("Thuật ngữ", "Glossary term"),
  baseCardTitle: L("Base", "Base"),
  position: L("Vị trí", "Position"),
};
