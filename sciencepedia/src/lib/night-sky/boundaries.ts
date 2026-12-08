/**
 * Ranh giới chính thức (IAU) của 88 chòm sao — dùng để bấm chọn chòm
 * sao thẳng trên khung trời.
 *
 * Dữ liệu gốc là tệp `public/night-sky/boundaries.json`: mỗi dòng là
 * `[viết tắt, ra1, dec1, ra2, dec2, …]` với toạ độ độ (xích kinh /
 * xích vĩ) ở kỷ nguyên **B1875** như bản gốc IAU. Tệp có 89 dòng cho
 * 88 chòm vì Serpens bị tách thành hai vùng rời nhau (Ser1 = đầu,
 * Ser2 = đuôi) — cả hai cùng trỏ về một mục danh mục `const-serpens`.
 *
 * ⚠ KỶ NGUYÊN: mọi thứ còn lại của trang — điểm neo và sao trong
 * danh mục, đường nối và nhãn engine vẽ — đều ở J2000. Nên
 * `parseBoundariesJson` tiến động từng đỉnh B1875 → J2000 ngay khi
 * đọc; đa giác sau phân tích là J2000. Thiếu bước này, mọi đa giác
 * lệch so với sao/nhãn được vẽ khoảng ΔRA ≈ +1,4°, ΔDec ≈ +0,3°
 * (tại vùng Thiên Tiễn): bấm vào phần tây của Thiên Tiễn — chòm nhỏ
 * kẹt dưới Hồ Ly — rơi vào đa giác Hồ Ly đã lệch, panel mở nhầm Hồ
 * Ly (Linh báo 08/12/2026). Chòm càng nhỏ, lệch kỷ nguyên càng dễ
 * nuốt trọn vùng bấm của nó.
 *
 * Bảng viết tắt → id dưới đây là danh mục IAU chuẩn. Nó được kiểm
 * chứng bằng test đọc thẳng tệp dữ liệu thật: mọi viết tắt trong tệp
 * phải có ánh xạ, và mọi chòm sao trong danh mục trang phải được phủ
 * (xem `boundaries.test.ts`) — sửa lệch một dòng là test đỏ.
 */

/**
 * Tiến động xích đạo (công thức IAU 1976) giữa hai kỷ nguyên, đầu vào
 * và đầu ra đều là (độ, độ), xích kinh chuẩn hoá về [0, 360). Sai số
 * ở mức vài giây cung cho khoảng cách ~125 năm — nhỏ hơn độ lệch kỷ
 * nguyên cần khử (~1,4°) tới ba bậc độ lớn.
 */
export function precessEquatorial(
  raDeg: number,
  decDeg: number,
  fromYear: number,
  toYear: number,
): { raDeg: number; decDeg: number } {
  const T = (fromYear - 2000) / 100;
  const t = (toYear - fromYear) / 100;
  const D2R = Math.PI / 180;
  const zeta =
    ((2306.2181 + 1.39656 * T - 0.000139 * T * T) * t +
      (0.30188 - 0.000344 * T) * t * t +
      0.017998 * t * t * t) /
    3600;
  const z =
    ((2306.2181 + 1.39656 * T - 0.000139 * T * T) * t +
      (1.09468 - 0.000066 * T) * t * t +
      0.018203 * t * t * t) /
    3600;
  const theta =
    ((2004.3109 - 0.8533 * T - 0.000217 * T * T) * t -
      (0.42665 + 0.000217 * T) * t * t -
      0.041833 * t * t * t) /
    3600;
  const a = raDeg * D2R;
  const d = decDeg * D2R;
  const A = Math.cos(d) * Math.sin(a + zeta * D2R);
  const B =
    Math.cos(theta * D2R) * Math.cos(d) * Math.cos(a + zeta * D2R) -
    Math.sin(theta * D2R) * Math.sin(d);
  const C =
    Math.sin(theta * D2R) * Math.cos(d) * Math.cos(a + zeta * D2R) +
    Math.cos(theta * D2R) * Math.sin(d);
  let ra = Math.atan2(A, B) / D2R + z;
  ra = ((ra % 360) + 360) % 360;
  return { raDeg: ra, decDeg: Math.asin(C) / D2R };
}
export const CONSTELLATION_ID_BY_ABBR: Readonly<Record<string, string>> = {
  And: "const-andromeda",
  Ant: "const-antlia",
  Aps: "const-apus",
  Aql: "const-aquila",
  Aqr: "const-aquarius",
  Ara: "const-ara",
  Ari: "const-aries",
  Aur: "const-auriga",
  Boo: "const-bootes",
  Cae: "const-caelum",
  Cam: "const-camelopardalis",
  Cap: "const-capricornus",
  Car: "const-carina",
  Cas: "const-cassiopeia",
  Cen: "const-centaurus",
  Cep: "const-cepheus",
  Cet: "const-cetus",
  Cha: "const-chamaeleon",
  Cir: "const-circinus",
  CMa: "const-canis-major",
  CMi: "const-canis-minor",
  Cnc: "const-cancer",
  Col: "const-columba",
  Com: "const-coma-berenices",
  CrB: "const-corona-borealis",
  Cra: "const-corona-australis",
  Crt: "const-crater",
  Cru: "const-crux",
  Crv: "const-corvus",
  CVn: "const-canes-venatici",
  Cyg: "const-cygnus",
  Del: "const-delphinus",
  Dor: "const-dorado",
  Dra: "const-draco",
  Equ: "const-equuleus",
  Eri: "const-eridanus",
  For: "const-fornax",
  Gem: "const-gemini",
  Gru: "const-grus",
  Her: "const-hercules",
  Hor: "const-horologium",
  Hya: "const-hydra",
  Hyi: "const-hydrus",
  Ind: "const-indus",
  Lac: "const-lacerta",
  Leo: "const-leo",
  Lep: "const-lepus",
  Lib: "const-libra",
  LMi: "const-leo-minor",
  Lup: "const-lupus",
  Lyn: "const-lynx",
  Lyr: "const-lyra",
  Men: "const-mensa",
  Mic: "const-microscopium",
  Mon: "const-monoceros",
  Mus: "const-musca",
  Nor: "const-norma",
  Oct: "const-octans",
  Oph: "const-ophiuchus",
  Ori: "const-orion",
  Pav: "const-pavo",
  Peg: "const-pegasus",
  Per: "const-perseus",
  Phe: "const-phoenix",
  Pic: "const-pictor",
  PsA: "const-piscis-austrinus",
  Psc: "const-pisces",
  Pup: "const-puppis",
  Pyx: "const-pyxis",
  Ret: "const-reticulum",
  Scl: "const-sculptor",
  Sco: "const-scorpius",
  Sct: "const-scutum",
  Ser1: "const-serpens",
  Ser2: "const-serpens",
  Sex: "const-sextans",
  Sge: "const-sagitta",
  Sgr: "const-sagittarius",
  Tau: "const-taurus",
  Tel: "const-telescopium",
  TrA: "const-triangulum-australe",
  Tri: "const-triangulum",
  Tuc: "const-tucana",
  UMa: "const-ursa-major",
  UMi: "const-ursa-minor",
  Vel: "const-vela",
  Vir: "const-virgo",
  Vol: "const-volans",
  Vul: "const-vulpecula",
};

/** Một vùng ranh giới: đỉnh là các cặp (xích kinh độ, xích vĩ độ)
 *  **J2000** — đã tiến động từ B1875 của tệp gốc ngay trong lúc phân
 *  tích, cùng kỷ nguyên với danh mục và hình engine vẽ. */
export type ConstellationPolygon = {
  /** Id trong SKY_CATALOG, ví dụ "const-capricornus". */
  id: string;
  verticesRaDec: { raDeg: number; decDeg: number }[];
};

/**
 * Phân tích nội dung `boundaries.json`. Dữ liệu lạ (thiếu trường, số
 * không hợp lệ, viết tắt không có trong bảng) bị bỏ qua từng dòng thay
 * vì làm hỏng cả danh sách: tệp này do engine bên ngoài cung cấp, trang
 * không kiểm soát được nó. Mỗi đỉnh được tiến động B1875 → J2000 (xem
 * ghi chú kỷ nguyên ở đầu tệp).
 */
export function parseBoundariesJson(data: unknown): ConstellationPolygon[] {
  if (typeof data !== "object" || data === null) return [];
  const rows = (data as { boundaries?: unknown }).boundaries;
  if (!Array.isArray(rows)) return [];
  const out: ConstellationPolygon[] = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length < 7) continue;
    const [abbr, ...numbers] = row as [unknown, ...unknown[]];
    if (typeof abbr !== "string") continue;
    const id = CONSTELLATION_ID_BY_ABBR[abbr];
    if (!id) continue;
    if (numbers.length % 2 !== 0) continue;
    if (
      !numbers.every(
        (n) => typeof n === "number" && Number.isFinite(n),
      )
    ) {
      continue;
    }
    const verticesRaDec: ConstellationPolygon["verticesRaDec"] = [];
    for (let i = 0; i < numbers.length; i += 2) {
      verticesRaDec.push(
        precessEquatorial(
          numbers[i] as number,
          numbers[i + 1] as number,
          1875,
          2000,
        ),
      );
    }
    out.push({ id, verticesRaDec });
  }
  return out;
}
