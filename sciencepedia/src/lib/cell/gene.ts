/**
 * Dữ liệu + logic thuần cho CHẾ ĐỘ GEN của trang DNA
 * (`/micro-world/dna?mode=gen`) — Major #1 của kiểm toán UX mobile
 * 2026-12-09, khung A của mockup đã duyệt
 * (`mockups/major-gene-chromosome-pt.html`).
 *
 * Chế độ này gồm: (1) sơ đồ minh hoạ một gen điển hình với 4 đoạn chạm
 * được — vùng khởi động · exon · intron · điểm kết thúc; (2) ví dụ thật:
 * gen HBB của người. Mọi con số HBB kiểm chứng trực tiếp trên NCBI Gene
 * (Gene ID 3043) + RefSeq ngày 2026-12-09 và mang `source` theo từng số
 * liệu, cùng quy ước QUICK_FACTS của `dna-experience.ts`.
 *
 * RANH GIỚI TRUNG THỰC (đừng nới): mô hình 3D ở chế độ Chuỗi ADN là đoạn
 * tổng hợp 1BNA dài 12 cặp base — KHÔNG phải gen HBB. Sơ đồ ở đây là sơ
 * đồ minh hoạ cấu trúc gen điển hình; trang luôn ghi rõ điều đó
 * (`GENE_UI.honesty`).
 */

import type { Localized } from "./dna-experience";

const L = (vi: string, en: string): Localized => ({ vi, en });

/* ------------------------------------------------------------------ */
/* Các đoạn của một gen điển hình                                      */
/* ------------------------------------------------------------------ */

export type GeneSegmentId = "promoter" | "exon" | "intron" | "terminator";

export type GeneSegment = {
  id: GeneSegmentId;
  /** Thứ tự dọc gen theo chiều đọc 5'→3': 1..4, không trùng, không thiếu. */
  order: number;
  name: Localized;
  role: Localized;
  /** Màu trên sơ đồ — khớp palette của mockup khung A đã duyệt. */
  color: string;
};

export const GENE_SEGMENTS: GeneSegment[] = [
  {
    id: "promoter",
    order: 1,
    name: L("Vùng khởi động", "Promoter"),
    role: L(
      "“Công tắc” nằm ngay trước gen: các protein của bộ máy phiên mã bám vào đây, và việc đọc gen bắt đầu từ điểm này. Không có vùng khởi động, gen không được “bật”.",
      "The “switch” just upstream of the gene: the transcription machinery's proteins dock here, and reading of the gene starts at this point. Without a promoter, the gene is never switched “on”.",
    ),
    color: "#ff8fa3",
  },
  {
    id: "exon",
    order: 2,
    name: L("Exon", "Exon"),
    role: L(
      "Phần được GIỮ LẠI: sau khi gen được chép sang RNA, các exon được nối lại với nhau và chính chúng được dịch thành protein. Gen HBB ở ví dụ dưới có đúng 3 exon.",
      "The parts that are KEPT: after the gene is copied into RNA, the exons are spliced back together and are what gets translated into protein. The HBB gene in the example below has exactly 3 exons.",
    ),
    color: "#f5c542",
  },
  {
    id: "intron",
    order: 3,
    name: L("Intron", "Intron"),
    role: L(
      "Đoạn nằm xen giữa các exon, bị CẮT BỎ khỏi bản chép RNA trước khi dịch mã. Intron không trực tiếp mã hoá protein, nhưng một số intron chứa trình tự điều hoà việc gen được bật mạnh hay yếu.",
      "The stretches wedged between exons, CUT OUT of the RNA copy before translation. Introns do not directly code for protein, though some carry sequences that tune how strongly the gene is switched on.",
    ),
    color: "#8b96ad",
  },
  {
    id: "terminator",
    order: 4,
    name: L("Điểm kết thúc", "Terminator"),
    role: L(
      "Tín hiệu “dừng ở đây”: khi bộ máy phiên mã đi qua điểm này, việc chép gen kết thúc và bản RNA hoàn chỉnh được thả ra để đi tiếp tới ribosome.",
      "The “stop here” signal: when the transcription machinery passes this point, copying ends and the finished RNA transcript is released to travel on to a ribosome.",
    ),
    color: "#7ee2a8",
  },
];

export function geneSegment(id: GeneSegmentId): GeneSegment {
  return GENE_SEGMENTS.find((s) => s.id === id) ?? GENE_SEGMENTS[0];
}

/* ------------------------------------------------------------------ */
/* Ví dụ thật: gen HBB (NCBI Gene ID 3043, kiểm chứng 2026-12-09)      */
/* ------------------------------------------------------------------ */

/** Vị trí tế bào học — NCBI Gene ID 3043. */
export const HBB_CYTOGENETIC_LOCATION = "11p15.4";
/** GRCh38.p14, NC_000011.10, mạch trừ (complement). */
export const HBB_GRCH38_START = 5225464;
export const HBB_GRCH38_END = 5227071;
/** 5.227.071 − 5.225.464 + 1 = 1.608 bp — khớp “Genomic Size: 1608” của
 * bản ghi RefSeq NM_000518.5 trên UCSC/NCBI. */
export const HBB_SPAN_BP = HBB_GRCH38_END - HBB_GRCH38_START + 1;
export const HBB_EXON_COUNT = 3;
export const HBB_PROTEIN_AA = 147;
/** Bản ghi MANE Select của HBB. */
export const HBB_REFSEQ_MRNA = "NM_000518.5";
export const HBB_REFSEQ_PROTEIN = "NP_000509.1";

const NCBI_GENE_SOURCE = "NCBI Gene ID 3043 (HBB), kiểm chứng 2026-12-09";

export const HBB_FACTS: {
  value: string;
  label: Localized;
  source: string;
}[] = [
  {
    value: HBB_CYTOGENETIC_LOCATION,
    label: L("Vị trí trên nhiễm sắc thể 11", "Location on chromosome 11"),
    source: NCBI_GENE_SOURCE,
  },
  {
    value: "5.225.464–5.227.071",
    label: L(
      "Tọa độ trên chr11, bản đồ GRCh38",
      "Coordinates on chr11, GRCh38 assembly",
    ),
    source: `${NCBI_GENE_SOURCE}; GRCh38.p14, NC_000011.10`,
  },
  {
    value: "1.608 bp",
    label: L("Chiều dài đoạn gen", "Genomic span of the gene"),
    source: `${NCBI_GENE_SOURCE}; MANE Select ${HBB_REFSEQ_MRNA}`,
  },
  {
    value: "3",
    label: L("Số exon", "Exon count"),
    source: NCBI_GENE_SOURCE,
  },
  {
    value: "147 aa",
    label: L(
      "Protein β-globin dài 147 amino acid",
      "The β-globin protein is 147 amino acids long",
    ),
    source: `RefSeq ${HBB_REFSEQ_MRNA} → ${HBB_REFSEQ_PROTEIN}`,
  },
  {
    value: "GAG → GTG",
    label: L(
      "Đột biến hồng cầu hình liềm: một thay thế A→T ở codon 6, Glu → Val",
      "The sickle-cell mutation: a single A→T substitution in codon 6, Glu → Val",
    ),
    source: "NCBI ClinVar rs334; NCBI Gene ID 3043",
  },
];

/* ------------------------------------------------------------------ */
/* Chuỗi giao diện của chế độ Gen                                      */
/* ------------------------------------------------------------------ */

export const GENE_UI = {
  heading: L("Gen — một đoạn ADN có chỉ dẫn", "Gene — a DNA segment with instructions"),
  intro: L(
    "Một gen là một đoạn ADN có chỉ dẫn tạo ra một protein. Chạm vào từng đoạn trên sơ đồ để xem vai trò của nó, rồi xem một gen thật — HBB — hoạt động ra sao.",
    "A gene is a stretch of DNA carrying the instructions to build one protein. Tap each segment on the diagram to see its role, then look at a real gene — HBB — at work.",
  ),
  schematicLabel: L("Sơ đồ minh hoạ", "Schematic diagram"),
  tapHint: L(
    "Chạm vào từng đoạn để xem vai trò của nó",
    "Tap each segment to see what it does",
  ),
  honesty: L(
    "Sơ đồ này minh hoạ cấu trúc một gen điển hình; mô hình 3D ở chế độ Chuỗi ADN là đoạn 1BNA ngắn (12 cặp base), không phải gen HBB.",
    "This diagram illustrates the structure of a typical gene; the 3D model in DNA-strand mode is the short 1BNA fragment (12 base pairs), not the HBB gene.",
  ),
  roleTitle: L("Vai trò của đoạn", "What this segment does"),
  hbbTitle: L(
    "Gen HBB — tạo chuỗi beta của hemoglobin",
    "The HBB gene — builds the beta chain of hemoglobin",
  ),
  hbbMeta: L(
    "1.608 cặp base · 3 exon · nhiễm sắc thể 11",
    "1,608 base pairs · 3 exons · chromosome 11",
  ),
  hbbBody: L(
    "Gen được đọc như một câu chỉ dẫn: vùng khởi động báo “bắt đầu ở đây”, các exon là phần được giữ lại để dịch thành protein, intron bị cắt bỏ trước khi dịch. Hemoglobin — protein chở oxy trong hồng cầu — gồm hai chuỗi alpha và hai chuỗi beta; HBB tạo ra chuỗi beta. Chỉ đổi một “chữ cái” trong gen này (A thành T ở codon 6) cũng đủ gây bệnh hồng cầu hình liềm.",
    "A gene reads like an instruction sentence: the promoter says “start here”, the exons are the parts kept to be translated into protein, and the introns are cut out before translation. Hemoglobin — the oxygen-carrying protein in red blood cells — is built from two alpha chains and two beta chains; HBB makes the beta chain. Changing a single “letter” in this gene (an A to a T in codon 6) is enough to cause sickle cell disease.",
  ),
  hbbFactsTitle: L("HBB bằng số liệu", "HBB in figures"),
  geneToProtein: L("Từ gen → protein", "From gene → protein"),
  exonChip: L("Exon 1–3", "Exons 1–3"),
  source: L("Nguồn", "Source"),
};
