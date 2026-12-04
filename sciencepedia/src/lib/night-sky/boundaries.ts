/**
 * Ranh giới chính thức (IAU) của 88 chòm sao — dùng để bấm chọn chòm
 * sao thẳng trên khung trời.
 *
 * Dữ liệu là chính tệp `public/night-sky/boundaries.json` mà engine
 * VirtualSky đã nạp để vẽ: mỗi dòng là `[viết tắt, ra1, dec1, ra2,
 * dec2, …]` với toạ độ độ (xích kinh / xích vĩ, kỷ nguyên B1875 như
 * bản gốc IAU — engine vẽ bằng đúng số này nên vùng bấm khớp với hình
 * được vẽ). Tệp có 89 dòng cho 88 chòm vì Serpens bị tách thành hai
 * vùng rời nhau (Ser1 = đầu, Ser2 = đuôi) — cả hai cùng trỏ về một
 * mục danh mục `const-serpens`.
 *
 * Bảng viết tắt → id dưới đây là danh mục IAU chuẩn. Nó được kiểm
 * chứng bằng test đọc thẳng tệp dữ liệu thật: mọi viết tắt trong tệp
 * phải có ánh xạ, và mọi chòm sao trong danh mục trang phải được phủ
 * (xem `boundaries.test.ts`) — sửa lệch một dòng là test đỏ.
 */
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

/** Một vùng ranh giới: đỉnh là các cặp (xích kinh độ, xích vĩ độ). */
export type ConstellationPolygon = {
  /** Id trong SKY_CATALOG, ví dụ "const-capricornus". */
  id: string;
  verticesRaDec: { raDeg: number; decDeg: number }[];
};

/**
 * Phân tích nội dung `boundaries.json`. Dữ liệu lạ (thiếu trường, số
 * không hợp lệ, viết tắt không có trong bảng) bị bỏ qua từng dòng thay
 * vì làm hỏng cả danh sách: tệp này do engine bên ngoài cung cấp, trang
 * không kiểm soát được nó.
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
      verticesRaDec.push({
        raDeg: numbers[i] as number,
        decDeg: numbers[i + 1] as number,
      });
    }
    out.push({ id, verticesRaDec });
  }
  return out;
}
