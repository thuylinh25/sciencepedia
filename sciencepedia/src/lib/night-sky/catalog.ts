/**
 * Danh mục thiên thể cho tìm kiếm và panel thông tin của "Mô phỏng bầu trời".
 *
 * Ba lớp dữ liệu, ba nguồn tin cậy khác nhau — đừng trộn:
 *
 * - **Hệ Mặt Trời** (Mặt Trời, Mặt Trăng, 7 hành tinh): vị trí và giờ mọc/lặn
 *   KHÔNG nằm ở đây; chúng được `astro.ts` tính sống bằng astronomy-engine.
 *   Tệp này chỉ giữ tên song ngữ và mô tả biên tập ngắn.
 * - **Sao sáng**: toạ độ J2000 và cấp sao biểu kiến là giá trị danh mục
 *   chuẩn (sao sáng ít biến động, tra cứu ổn định) — ghi tại đây như dữ
 *   liệu tham chiếu, không phải số đo tại thời điểm xem.
 * - **Thiên thể sâu** (8 thiên thể Messier): toạ độ J2000, cấp sao và
 *   khoảng cách là giá trị danh mục chuẩn công bố (xem DSOS/DSO_DATA);
 *   toạ độ trùng khớp với chính các đích tương ứng trong `sky-data.ts`
 *   để nút "Soi sâu" và khung trời không bao giờ lệch nhau.
 * - **Chòm sao**: tên tiếng Việt dùng lại đúng bản dịch của Sciencepedia
 *   trong `public/night-sky/lang/vi.json` (engine đang hiển thị những tên
 *   đó — hai nơi nói khác nhau về cùng một chòm là lỗi); toạ độ là tâm
 *   gần đúng của chòm, chỉ để tính độ cao/phương vị tham khảo.
 *
 * Mô tả biên tập viết cho các thiên thể hệ Mặt Trời và 8 thiên thể sâu,
 * bằng các dữ kiện đã ổn định lâu năm (thứ tự từ Mặt Trời, chu kỳ quỹ
 * đạo, đặc điểm vật lý nổi tiếng; với thiên thể sâu: sự kiện làm nên tên
 * tuổi của chúng — siêu tân tinh năm 1054, bức ảnh hố đen năm 2019…).
 * Mọi con số trong mô tả đều khớp với dữ kiện danh mục ghi cùng mục.
 * Sao và chòm sao không có mô tả tự do: panel ghép câu trung
 * tính từ chính dữ liệu danh mục (cấp sao, chòm chứa, sao sáng nhất) để
 * không một câu nào là bịa.
 */

import type { BodyName } from "@/lib/night-sky/astro";

export type SkyObjectType =
  | "sun"
  | "moon"
  | "planet"
  | "star"
  | "constellation"
  | "dso";

/** Loại hình của thiên thể sâu — panel dịch qua khoá `type*` tương ứng. */
export type DsoKind =
  | "galaxy"
  | "nebula"
  | "open-cluster"
  | "globular-cluster"
  | "supernova-remnant";

export type CatalogEntry = {
  id: string;
  type: SkyObjectType;
  nameVi: string;
  nameEn: string;
  /** Thiên thể hệ Mặt Trời: khoá của astronomy-engine. */
  body?: BodyName;
  /** Sao, chòm sao và thiên thể sâu: xích kinh J2000 (giờ) và xích vĩ (độ). */
  raHours?: number;
  decDeg?: number;
  /** Sao và thiên thể sâu: cấp sao biểu kiến trong danh mục chuẩn. */
  magnitude?: number;
  /** Sao: tên Bayer đầy đủ, ví dụ "Alpha Lyrae" — xem STAR_DATA. */
  designation?: string;
  /** Sao: ký hiệu Bayer rút gọn + số Flamsteed khi có, ví dụ "α Lyr · 3 Lyr". */
  designationShort?: string;
  /** Sao: số danh mục HD · HR, ví dụ "HD 172167 · HR 7001". */
  catalogIds?: string;
  /** Sao và thiên thể sâu: khoảng cách (năm ánh sáng) — sao theo thị
      sai, thiên thể sâu theo các phép đo chuẩn (xem STAR_DATA / DSO_DATA). */
  distanceLy?: number;
  /** Sao và thiên thể sâu: khoảng cách có độ bất định đáng kể — giao
      diện hiện dấu "≈". */
  distanceApprox?: boolean;
  /** Sao: loại phổ MK của sao chính, ví dụ "A0V". */
  spectralType?: string;
  /** Sao và thiên thể sâu: chòm sao chứa nó (id trong cùng danh mục này). */
  constellationId?: string;
  /** Thiên thể sâu: loại hình (thiên hà / tinh vân / cụm sao…). */
  dsoKind?: DsoKind;
  /** Thiên thể sâu: đường kính biểu kiến lớn nhất (phút cung). */
  angularSizeArcmin?: number;
  /** Chòm sao: sao sáng nhất, khi thuộc nhóm được biết nhiều nhất. */
  brightestStar?: { vi: string; en: string };
  /** Tên gọi khác để tìm kiếm gặp được (số Messier/NGC của thiên thể
      sâu, tên thông dụng) — tìm kiếm khớp trên cả các tên này. */
  aliases?: string[];
  descriptionVi?: string;
  descriptionEn?: string;
  /** Thiên thể hệ Mặt Trời: một dòng sự kiện ngắn cho thẻ tour dẫn — nén từ
      chính `description*` ở trên, không thêm số liệu mới. */
  factVi?: string;
  factEn?: string;
};

const BODIES: CatalogEntry[] = [
  {
    id: "sun",
    type: "sun",
    nameVi: "Mặt Trời",
    nameEn: "Sun",
    body: "Sun",
    descriptionVi:
      "Ngôi sao ở trung tâm Hệ Mặt Trời, một sao dãy chính loại G chứa khoảng 99,86% khối lượng của cả hệ. Ánh sáng từ Mặt Trời mất khoảng 8 phút 20 giây mới tới Trái Đất.",
    descriptionEn:
      "The star at the centre of the Solar System, a G-type main-sequence star holding about 99.86% of the system's mass. Its light takes about 8 minutes 20 seconds to reach Earth.",
    factVi: "Chứa khoảng 99,86% khối lượng của cả Hệ Mặt Trời.",
    factEn: "It holds about 99.86% of the Solar System's mass.",
  },
  {
    id: "moon",
    type: "moon",
    nameVi: "Mặt Trăng",
    nameEn: "Moon",
    body: "Moon",
    descriptionVi:
      "Vệ tinh tự nhiên duy nhất của Trái Đất, cách chúng ta trung bình khoảng 384.400 km. Mặt Trăng bị khoá thuỷ triều nên luôn hướng cùng một mặt về phía Trái Đất, và chu kỳ pha của nó dài khoảng 29,5 ngày.",
    descriptionEn:
      "Earth's only natural satellite, on average about 384,400 km away. It is tidally locked, always showing the same face to Earth, and its phase cycle lasts about 29.5 days.",
    factVi: "Luôn hướng cùng một mặt về phía Trái Đất vì bị khoá thuỷ triều.",
    factEn: "Tidally locked, it always shows Earth the same face.",
  },
  {
    id: "mercury",
    type: "planet",
    nameVi: "Sao Thủy",
    nameEn: "Mercury",
    body: "Mercury",
    descriptionVi:
      "Hành tinh gần Mặt Trời nhất và nhỏ nhất trong Hệ Mặt Trời, đi hết một vòng quỹ đạo chỉ trong khoảng 88 ngày. Bề mặt đầy hố va chạm và chênh lệch nhiệt độ ngày–đêm cực lớn vì hầu như không có khí quyển giữ nhiệt.",
    descriptionEn:
      "The closest planet to the Sun and the smallest in the Solar System, completing an orbit in just about 88 days. Its cratered surface swings between extreme day and night temperatures because it has almost no atmosphere to hold heat.",
    factVi: "Một năm trên Sao Thủy chỉ dài khoảng 88 ngày Trái Đất.",
    factEn: "A year on Mercury lasts only about 88 Earth days.",
  },
  {
    id: "venus",
    type: "planet",
    nameVi: "Sao Kim",
    nameEn: "Venus",
    body: "Venus",
    descriptionVi:
      "Hành tinh thứ hai từ Mặt Trời và là hành tinh nóng nhất — khí quyển CO₂ dày cùng hiệu ứng nhà kính giữ bề mặt ở khoảng 465 °C. Sao Kim quay quanh trục ngược chiều so với hầu hết hành tinh khác và là thiên thể tự nhiên sáng nhất trên bầu trời sau Mặt Trời và Mặt Trăng.",
    descriptionEn:
      "The second planet from the Sun and the hottest — a thick CO₂ atmosphere and a runaway greenhouse effect keep its surface near 465 °C. Venus rotates backwards compared with most planets and is the brightest natural object in the sky after the Sun and the Moon.",
    factVi: "Hành tinh nóng nhất Hệ Mặt Trời — bề mặt khoảng 465 °C.",
    factEn: "The hottest planet in the Solar System — its surface is near 465 °C.",
  },
  {
    id: "mars",
    type: "planet",
    nameVi: "Sao Hỏa",
    nameEn: "Mars",
    body: "Mars",
    descriptionVi:
      "Hành tinh thứ tư, mang màu đỏ cam vì bụi giàu ôxít sắt phủ khắp bề mặt. Sao Hỏa có ngọn núi lửa lớn nhất Hệ Mặt Trời (Olympus Mons) và hai vệ tinh nhỏ, Phobos và Deimos; một năm ở đây dài khoảng 687 ngày Trái Đất.",
    descriptionEn:
      "The fourth planet, coloured rust-red by iron-oxide dust across its surface. Mars hosts the Solar System's largest volcano, Olympus Mons, and two small moons, Phobos and Deimos; its year lasts about 687 Earth days.",
    factVi: "Màu đỏ cam của Sao Hỏa đến từ bụi giàu ôxít sắt.",
    factEn: "Mars gets its rust-red colour from iron-oxide dust.",
  },
  {
    id: "jupiter",
    type: "planet",
    nameVi: "Sao Mộc",
    nameEn: "Jupiter",
    body: "Jupiter",
    descriptionVi:
      "Hành tinh lớn nhất Hệ Mặt Trời — khối lượng gấp khoảng 2,5 lần tổng khối lượng của mọi hành tinh còn lại cộng lại. Vết Đỏ Lớn của nó là một cơn bão đã hoành hành hàng trăm năm, và Sao Mộc mất khoảng 12 năm Trái Đất cho một vòng quỹ đạo.",
    descriptionEn:
      "The largest planet in the Solar System — about 2.5 times the mass of all the other planets combined. Its Great Red Spot is a storm that has raged for centuries, and Jupiter takes about 12 Earth years to complete one orbit.",
    factVi: "Hành tinh lớn nhất — nặng gấp ~2,5 lần mọi hành tinh còn lại cộng lại.",
    factEn: "The largest planet — about 2.5 times the other planets combined.",
  },
  {
    id: "saturn",
    type: "planet",
    nameVi: "Sao Thổ",
    nameEn: "Saturn",
    body: "Saturn",
    descriptionVi:
      "Hành tinh thứ sáu, nổi tiếng với vành đai rộng làm từ vô số hạt băng và đá quay quanh xích đạo. Mật độ trung bình của Sao Thổ thấp hơn nước, và nó mất khoảng 29,5 năm Trái Đất cho một vòng quanh Mặt Trời.",
    descriptionEn:
      "The sixth planet, famous for its broad rings made of countless ice and rock particles orbiting its equator. Saturn's average density is lower than water's, and it takes about 29.5 Earth years to circle the Sun once.",
    factVi: "Vành đai Sao Thổ làm từ vô số hạt băng và đá.",
    factEn: "Saturn's rings are made of countless ice and rock particles.",
  },
  {
    id: "uranus",
    type: "planet",
    nameVi: "Sao Thiên Vương",
    nameEn: "Uranus",
    body: "Uranus",
    descriptionVi:
      "Hành tinh thứ bảy, một người khổng lồ băng quay gần như nằm ngang — trục quay nghiêng khoảng 98° nên mỗi cực lần lượt hướng gần thẳng về phía Mặt Trời. Mê-tan trong khí quyển khiến nó có màu xanh lục nhạt; một năm ở đây dài khoảng 84 năm Trái Đất.",
    descriptionEn:
      "The seventh planet, an ice giant tipped almost completely on its side — its axis tilts about 98°, so each pole takes turns facing the Sun. Methane in its atmosphere gives it a pale blue-green colour, and its year lasts about 84 Earth years.",
    factVi: "Sao Thiên Vương quay gần như nằm ngang — trục nghiêng khoảng 98°.",
    factEn: "Uranus rolls along almost on its side — its axis tilts about 98°.",
  },
  {
    id: "neptune",
    type: "planet",
    nameVi: "Sao Hải Vương",
    nameEn: "Neptune",
    body: "Neptune",
    descriptionVi:
      "Hành tinh xa Mặt Trời nhất, một người khổng lồ băng xanh thẫm với những cơn gió nhanh nhất Hệ Mặt Trời — có lúc vượt 2.000 km/h. Sao Hải Vương mất khoảng 165 năm Trái Đất cho một vòng quỹ đạo và mới hoàn thành đúng một vòng kể từ khi được phát hiện năm 1846.",
    descriptionEn:
      "The most distant planet from the Sun, a deep-blue ice giant with the fastest winds in the Solar System — at times over 2,000 km/h. Neptune takes about 165 Earth years per orbit and has completed just one full circuit since its discovery in 1846.",
    factVi: "Nơi có gió nhanh nhất Hệ Mặt Trời — có lúc vượt 2.000 km/h.",
    factEn: "Home to the Solar System's fastest winds — at times over 2,000 km/h.",
  },
];

/** [id, tên, RA J2000 (giờ), Dec (độ), cấp sao, id chòm chứa] */
const STARS: ReadonlyArray<
  readonly [string, string, number, number, number, string]
> = [
  ["sirius", "Sirius", 6.7522, -16.7161, -1.46, "canis-major"],
  ["canopus", "Canopus", 6.3992, -52.6957, -0.74, "carina"],
  ["arcturus", "Arcturus", 14.261, 19.1824, -0.05, "bootes"],
  ["vega", "Vega", 18.6156, 38.7837, 0.03, "lyra"],
  ["capella", "Capella", 5.2782, 45.998, 0.08, "auriga"],
  ["rigel", "Rigel", 5.2423, -8.2016, 0.13, "orion"],
  ["procyon", "Procyon", 7.655, 5.225, 0.34, "canis-minor"],
  ["betelgeuse", "Betelgeuse", 5.9194, 7.407, 0.42, "orion"],
  ["achernar", "Achernar", 1.629, -57.2368, 0.46, "eridanus"],
  ["hadar", "Hadar", 14.0637, -60.373, 0.61, "centaurus"],
  ["altair", "Altair", 19.8464, 8.8683, 0.76, "aquila"],
  ["aldebaran", "Aldebaran", 4.5987, 16.5093, 0.86, "taurus"],
  ["antares", "Antares", 16.4901, -26.432, 0.96, "scorpius"],
  ["spica", "Spica", 13.4199, -11.1613, 0.97, "virgo"],
  ["pollux", "Pollux", 7.7553, 28.0262, 1.14, "gemini"],
  ["fomalhaut", "Fomalhaut", 22.9608, -29.6222, 1.16, "piscis-austrinus"],
  ["deneb", "Deneb", 20.6905, 45.2803, 1.25, "cygnus"],
  ["mimosa", "Mimosa", 12.7953, -59.6888, 1.25, "crux"],
  ["regulus", "Regulus", 10.1395, 11.9672, 1.35, "leo"],
  ["bellatrix", "Bellatrix", 5.4185, 6.3497, 1.64, "orion"],
  ["alnilam", "Alnilam", 5.6036, -1.2019, 1.69, "orion"],
  ["castor", "Castor", 7.5766, 31.8883, 1.93, "gemini"],
  ["polaris", "Polaris", 2.5303, 89.2641, 1.98, "ursa-minor"],
  ["denebola", "Denebola", 11.8177, 14.5721, 2.11, "leo"],
];

/** Tên tiếng Việt truyền thống cho vài sao có tên riêng quen thuộc ở Việt Nam. */
const STAR_NAME_VI: Record<string, string> = {
  sirius: "Sirius (Thiên Lang)",
  vega: "Vega (Chức Nữ)",
  altair: "Altair (Ngưu Lang)",
  polaris: "Polaris (Sao Bắc Cực)",
};

/**
 * Dữ kiện tra cứu cho đúng 24 sao trong STARS: tên Bayer, số Flamsteed,
 * số danh mục HD/HR, khoảng cách theo thị sai và loại phổ của sao chính.
 *
 * Nguồn: hộp thông tin của bài Wikipedia tiếng Anh cho từng sao (vốn trích
 * SIMBAD / Hipparcos / Gaia theo từng trường), tra cứu ngày 03/12/2026.
 * Loại phổ đã lược bỏ các hậu tố trang trí (n, e, các chỉ số phụ) để hiện
 * gọn như các phần mềm planetarium vẫn hiện; giá trị gốc còn trong lịch sử
 * tra cứu của dự án. Khoảng cách của các sao siêu khổng lồ vốn bất định —
 * các sao đó mang cờ `approx` để giao diện hiện "≈" thay vì một con số
 * trông chính xác giả:
 *  - betelgeuse: các ước lượng trải 408–638 ly; 548 là giá trị trung tâm
 *    của hộp thông tin.
 *  - deneb: 2.029 ly theo nghiên cứu dùng Gaia (2026); các nguồn cũ cho
 *    1.410–2.620 ly, không thống nhất.
 *  - rigel: 848 ly (Hipparcos, sao A); thị sai Gaia của cặp BC gợi ý
 *    1.010 ly — hai số ngay trong cùng một hộp thông tin.
 *  - alnilam: 1.250 ly theo một nghiên cứu VLTI 2025; nguồn cũ 1.340–1.980.
 *  - antares: thị sai sai số ±17% nên 550 chỉ là gần đúng.
 *  - canopus, mimosa, spica: sai số thị sai công bố ±4–7%.
 */
const STAR_DATA: Record<
  string,
  {
    designation: string;
    designationShort: string;
    catalogIds: string;
    distanceLy: number;
    approx?: boolean;
    spectralType: string;
    /** Đoạn kể biên tập 2–3 câu cho thẻ câu chuyện — chỉ viết cho sao
        thật sự có đất diễn (hiện: Betelgeuse, sao duy nhất nối được
        sang Bản đồ bầu trời sâu); sao chưa có thì panel dùng câu ghép
        trung tính từ dữ kiện như cũ. */
    descriptionVi?: string;
    descriptionEn?: string;
  }
> = {
  sirius: { designation: "Alpha Canis Majoris", designationShort: "α CMa · 9 CMa", catalogIds: "HD 48915 · HR 2491", distanceLy: 8.61, spectralType: "A1V" },
  canopus: { designation: "Alpha Carinae", designationShort: "α Car", catalogIds: "HD 45348 · HR 2326", distanceLy: 310, approx: true, spectralType: "A9 II" },
  arcturus: { designation: "Alpha Boötis", designationShort: "α Boo · 16 Boo", catalogIds: "HD 124897 · HR 5340", distanceLy: 36.7, spectralType: "K1.5 III" },
  vega: { designation: "Alpha Lyrae", designationShort: "α Lyr · 3 Lyr", catalogIds: "HD 172167 · HR 7001", distanceLy: 25.04, spectralType: "A0V" },
  capella: { designation: "Alpha Aurigae", designationShort: "α Aur · 13 Aur", catalogIds: "HD 34029 · HR 1708", distanceLy: 42.92, spectralType: "G8 III" },
  rigel: { designation: "Beta Orionis", designationShort: "β Ori · 19 Ori", catalogIds: "HD 34085 · HR 1713", distanceLy: 848, approx: true, spectralType: "B8 Ia" },
  procyon: { designation: "Alpha Canis Minoris", designationShort: "α CMi · 10 CMi", catalogIds: "HD 61421 · HR 2943", distanceLy: 11.46, spectralType: "F5 IV–V" },
  betelgeuse: { designation: "Alpha Orionis", designationShort: "α Ori · 58 Ori", catalogIds: "HD 39801 · HR 2061", distanceLy: 548, approx: true, spectralType: "M1–M2 Ia–ab", descriptionVi: "Betelgeuse là ngôi sao ở vai chòm Lạp Hộ — một trong những sao lớn nhất từng biết: nếu đặt vào chỗ của Mặt Trời, bề mặt nó sẽ vượt qua cả quỹ đạo Sao Mộc. Nó là sao biến quang, độ sáng lên xuống theo chu kỳ vài trăm ngày, và một ngày nào đó sẽ kết thúc đời mình bằng một vụ nổ siêu tân tinh — chỉ là không ai biết khi nào.", descriptionEn: "Betelgeuse marks the shoulder of Orion the Hunter — one of the largest stars known: placed where the Sun sits, its surface would reach past the orbit of Jupiter. It is a variable star, swelling and dimming over cycles of a few hundred days, and one day it will end its life in a supernova — though no one knows when." },
  achernar: { designation: "Alpha Eridani", designationShort: "α Eri", catalogIds: "HD 10144 · HR 472", distanceLy: 139, spectralType: "B3 Vpe" },
  hadar: { designation: "Beta Centauri", designationShort: "β Cen", catalogIds: "HD 122451 · HR 5267", distanceLy: 361, spectralType: "B1 III" },
  altair: { designation: "Alpha Aquilae", designationShort: "α Aql · 53 Aql", catalogIds: "HD 187642 · HR 7557", distanceLy: 16.73, spectralType: "A7V" },
  aldebaran: { designation: "Alpha Tauri", designationShort: "α Tau · 87 Tau", catalogIds: "HD 29139 · HR 1457", distanceLy: 67, spectralType: "K5 III" },
  antares: { designation: "Alpha Scorpii", designationShort: "α Sco · 21 Sco", catalogIds: "HD 148478 · HR 6134", distanceLy: 550, approx: true, spectralType: "M1.5 Iab" },
  spica: { designation: "Alpha Virginis", designationShort: "α Vir · 67 Vir", catalogIds: "HD 116658 · HR 5056", distanceLy: 250, approx: true, spectralType: "B1 III–IV" },
  pollux: { designation: "Beta Geminorum", designationShort: "β Gem · 78 Gem", catalogIds: "HD 62509 · HR 2990", distanceLy: 33.78, spectralType: "K0 III" },
  fomalhaut: { designation: "Alpha Piscis Austrini", designationShort: "α PsA · 24 PsA", catalogIds: "HD 216956 · HR 8728", distanceLy: 25.13, spectralType: "A4V" },
  deneb: { designation: "Alpha Cygni", designationShort: "α Cyg · 50 Cyg", catalogIds: "HD 197345 · HR 7924", distanceLy: 2029, approx: true, spectralType: "A2 Ia" },
  mimosa: { designation: "Beta Crucis", designationShort: "β Cru", catalogIds: "HD 111123 · HR 4853", distanceLy: 280, approx: true, spectralType: "B0.5 III" },
  regulus: { designation: "Alpha Leonis", designationShort: "α Leo · 32 Leo", catalogIds: "HD 87901 · HR 3982", distanceLy: 79.3, spectralType: "B8 IV" },
  bellatrix: { designation: "Gamma Orionis", designationShort: "γ Ori · 24 Ori", catalogIds: "HD 35468 · HR 1790", distanceLy: 250, approx: true, spectralType: "B2 III" },
  alnilam: { designation: "Epsilon Orionis", designationShort: "ε Ori · 46 Ori", catalogIds: "HD 37128 · HR 1903", distanceLy: 1250, approx: true, spectralType: "B0 Ia" },
  castor: { designation: "Alpha Geminorum", designationShort: "α Gem · 66 Gem", catalogIds: "HD 60179 · HR 2891", distanceLy: 49.15, spectralType: "A1V" },
  polaris: { designation: "Alpha Ursae Minoris", designationShort: "α UMi · 1 UMi", catalogIds: "HD 8890 · HR 424", distanceLy: 446.5, spectralType: "F7 Ib" },
  denebola: { designation: "Beta Leonis", designationShort: "β Leo · 94 Leo", catalogIds: "HD 102647 · HR 4534", distanceLy: 35.9, spectralType: "A3V" },
};

const STAR_ENTRIES: CatalogEntry[] = STARS.map(
  ([id, name, raHours, decDeg, magnitude, constellationId]) => ({
    id: `star-${id}`,
    type: "star" as const,
    nameVi: STAR_NAME_VI[id] ?? name,
    nameEn: name,
    raHours,
    decDeg,
    magnitude,
    // Id đầy đủ của mục chòm sao (`const-…`) để `findCatalogEntry`
    // tra được — bảng STARS ghi slug trần cho gọn, tới đây mới nối
    // tiền tố. (Trước 2026-12-07 trường này mang slug trần nên panel
    // sao không bao giờ tra được chòm chứa.)
    constellationId: `const-${constellationId}`,
    ...(STAR_DATA[id]
      ? {
          designation: STAR_DATA[id].designation,
          designationShort: STAR_DATA[id].designationShort,
          catalogIds: STAR_DATA[id].catalogIds,
          distanceLy: STAR_DATA[id].distanceLy,
          distanceApprox: STAR_DATA[id].approx,
          spectralType: STAR_DATA[id].spectralType,
          ...(STAR_DATA[id].descriptionVi
            ? {
                descriptionVi: STAR_DATA[id].descriptionVi,
                descriptionEn: STAR_DATA[id].descriptionEn,
              }
            : {}),
        }
      : {}),
  }),
);

/**
 * [slug (= id đích trong SKY_TARGETS của Bản đồ bầu trời sâu), tên Anh,
 * RA J2000 (giờ), Dec (độ), cấp sao, slug chòm chứa]
 *
 * 8 thiên thể Messier sáng và nổi tiếng nhất — cũng là đúng 8 đích thiên
 * thể sâu đã có trong `sky-data.ts`, nên mỗi mục ở đây đều nối được nút
 * "Soi sâu" (ánh xạ trong `story.ts`). Toạ độ đổi từ chính chuỗi RA/Dec
 * J2000 của các đích đó: hai danh mục dùng cùng một vị trí, không thể
 * lệch nhau.
 */
const DSOS: ReadonlyArray<
  readonly [string, string, number, number, number, string]
> = [
  ["m31", "Andromeda Galaxy", 0.7123, 41.2687, 3.4, "andromeda"],
  ["m42", "Orion Nebula", 5.588, -5.3875, 4.0, "orion"],
  ["m45", "Pleiades", 3.7734, 24.1139, 1.6, "taurus"],
  ["m13", "Hercules Globular Cluster", 16.6949, 36.4613, 5.8, "hercules"],
  ["m51", "Whirlpool Galaxy", 13.4979, 47.1953, 8.4, "canes-venatici"],
  ["m104", "Sombrero Galaxy", 12.6665, -11.6231, 8.0, "virgo"],
  ["m1", "Crab Nebula", 5.5755, 22.0175, 8.4, "taurus"],
  ["m87", "Messier 87", 12.5137, 12.3911, 8.6, "virgo"],
];

/**
 * Dữ kiện tra cứu cho đúng 8 thiên thể trong DSOS: tên tiếng Việt (dùng
 * lại đúng tên của các đích tương ứng trong `sky-data.ts` — hai nơi nói
 * khác nhau về cùng một thiên thể là lỗi), loại hình, khoảng cách,
 * đường kính biểu kiến lớn nhất và đoạn kể biên tập 2–3 câu.
 *
 * Nguồn: hộp thông tin của bài Wikipedia tiếng Anh cho từng thiên thể
 * (vốn trích SIMBAD / NED và các phép đo công bố theo từng trường), đối
 * chiếu danh mục Messier của SEDS, tra cứu ngày 08/12/2026. Khoảng cách
 * thiên thể sâu vốn là ước lượng theo thang khoảng cách vũ trụ — các
 * nguồn uy tín trải một khoảng quanh mỗi con số (M51: 23 ± 4 triệu năm
 * ánh sáng; M87: 16,4 ± 0,5 Mpc) — nên cả 8 mục đều mang cờ `approx` để
 * giao diện hiện "≈" thay vì một con số trông chính xác giả. Riêng M51:
 * trang Bản đồ bầu trời sâu của chính Sciencepedia trước đây ghi ~31
 * triệu năm ánh sáng (ước lượng cũ theo RC3) — đã thống nhất về 23
 * triệu ngày 2026-12-09; con số 23 triệu ở đây là ước lượng hiện hành
 * từ siêu tân tinh SN 2011dh và các phép đo gần đây.
 */
const DSO_DATA: Record<
  string,
  {
    nameVi: string;
    kind: DsoKind;
    distanceLy: number;
    angularSizeArcmin: number;
    aliases: string[];
    descriptionVi: string;
    descriptionEn: string;
  }
> = {
  m31: {
    nameVi: "Thiên hà Andromeda",
    kind: "galaxy",
    distanceLy: 2_500_000,
    angularSizeArcmin: 178,
    aliases: ["M31", "Messier 31", "NGC 224"],
    descriptionVi:
      "Thiên hà xoắn ốc lớn gần Ngân Hà nhất, cách khoảng 2,5 triệu năm ánh sáng — ánh sáng của nó đã lên đường từ rất lâu trước khi loài người xuất hiện. Andromeda đang tiến về phía Ngân Hà với tốc độ khoảng 110 km/s, và hai thiên hà dự kiến sẽ chạm trán rồi hợp nhất trong vài tỉ năm nữa.",
    descriptionEn:
      "The nearest large spiral galaxy to the Milky Way, about 2.5 million light-years away — its light set out long before humans existed. Andromeda is approaching the Milky Way at about 110 km/s, and the two galaxies are expected to collide and merge a few billion years from now.",
  },
  m42: {
    nameVi: "Tinh vân Orion",
    kind: "nebula",
    distanceLy: 1344,
    angularSizeArcmin: 85,
    aliases: ["M42", "Messier 42", "NGC 1976"],
    descriptionVi:
      "Vùng tạo sao gần Trái Đất nhất, cách khoảng 1.344 năm ánh sáng, nằm trong “thanh kiếm” treo dưới thắt lưng chòm Lạp Hộ — mắt thường đã thấy nó như một vệt mờ. Bên trong là hàng nghìn ngôi sao trẻ vừa chào đời, và ở tâm là cụm Trapezium gồm những ngôi sao mới vài trăm nghìn năm tuổi.",
    descriptionEn:
      "The closest region of massive star formation to Earth, about 1,344 light-years away, hanging in Orion's sword below the Hunter's belt — the naked eye already sees it as a fuzzy patch. Inside, thousands of young stars have just been born, and at its heart sits the Trapezium cluster, only a few hundred thousand years old.",
  },
  m45: {
    nameVi: "Cụm sao Pleiades",
    kind: "open-cluster",
    distanceLy: 444,
    angularSizeArcmin: 110,
    aliases: ["M45", "Messier 45", "Seven Sisters", "Thất Nữ", "Tua Rua"],
    descriptionVi:
      "Cụm sao phân tán gồm những ngôi sao xanh nóng mới khoảng 100 triệu năm tuổi, cách khoảng 444 năm ánh sáng trong chòm Kim Ngưu. Mắt thường thường đếm được sáu đến bảy ngôi — “Thất Nữ” trong thần thoại Hy Lạp — còn ống nhòm hé ra hàng trăm ngôi sao nữa.",
    descriptionEn:
      "An open cluster of hot blue stars only about 100 million years old, some 444 light-years away in Taurus. The naked eye usually picks out six or seven of them — the “Seven Sisters” of Greek myth — while binoculars reveal hundreds more.",
  },
  m13: {
    nameVi: "Cụm sao cầu Hercules",
    kind: "globular-cluster",
    distanceLy: 22_200,
    angularSizeArcmin: 20,
    aliases: ["M13", "Messier 13", "NGC 6205"],
    descriptionVi:
      "Cụm sao cầu sáng nhất bầu trời phía bắc: vài trăm nghìn ngôi sao già — nhiều ngôi hơn 11 tỉ năm tuổi — chen chúc trong một quả cầu rộng khoảng 145 năm ánh sáng, cách ta khoảng 22.200 năm ánh sáng. Năm 1974, đài thiên văn Arecibo đã gửi thông điệp vô tuyến nổi tiếng của nhân loại về phía cụm này.",
    descriptionEn:
      "The brightest globular cluster in the northern sky: several hundred thousand old stars — many more than 11 billion years old — packed into a ball about 145 light-years across, some 22,200 light-years away. In 1974 the Arecibo observatory beamed humanity's famous radio message towards this cluster.",
  },
  m51: {
    nameVi: "Thiên hà Whirlpool",
    kind: "galaxy",
    distanceLy: 23_000_000,
    angularSizeArcmin: 11.2,
    aliases: ["M51", "Messier 51", "NGC 5194"],
    descriptionVi:
      "Thiên hà xoắn ốc nhìn thẳng mặt trong chòm Lạp Khuyển, cách khoảng 23 triệu năm ánh sáng — thiên hà đầu tiên được nhận ra là có cấu trúc xoắn ốc, vào năm 1845. Nó đang tương tác với thiên hà nhỏ NGC 5195 nằm ngay sau một nhánh xoắn, và chính cuộc gặp gỡ hấp dẫn đó làm các nhánh của nó nổi bật.",
    descriptionEn:
      "A face-on spiral galaxy in Canes Venatici, about 23 million light-years away — the first galaxy recognised to have spiral structure, in 1845. It is interacting with the smaller galaxy NGC 5195, tucked behind one of its spiral arms, and that gravitational encounter is what makes its arms so prominent.",
  },
  m104: {
    nameVi: "Thiên hà Sombrero",
    kind: "galaxy",
    distanceLy: 29_000_000,
    angularSizeArcmin: 9,
    aliases: ["M104", "Messier 104", "NGC 4594"],
    descriptionVi:
      "Thiên hà xoắn ốc nhìn gần như nghiêng cạnh trong chòm Xử Nữ, cách khoảng 29 triệu năm ánh sáng, mang hình dáng chiếc mũ rộng vành đã đặt tên cho nó. Phần phình sáng ở tâm chứa một hố đen siêu khối lượng nặng khoảng một tỉ lần Mặt Trời — một trong những hố đen lớn nhất vùng lân cận của Ngân Hà.",
    descriptionEn:
      "A spiral galaxy seen almost exactly edge-on in Virgo, about 29 million light-years away, wearing the shape of the wide-brimmed hat that gave it its name. Its bright central bulge holds a supermassive black hole of about a billion solar masses — one of the largest in the Milky Way's neighbourhood.",
  },
  m1: {
    nameVi: "Tinh vân Crab",
    kind: "supernova-remnant",
    distanceLy: 6500,
    angularSizeArcmin: 7,
    aliases: ["M1", "Messier 1", "NGC 1952"],
    descriptionVi:
      "Tàn dư của siêu tân tinh mà các nhà thiên văn Trung Hoa ghi lại năm 1054 — khi ấy một “sao khách” sáng tới mức thấy được cả ban ngày trong hơn ba tuần. Đám mây khí vẫn đang giãn nở với tốc độ khoảng 1.500 km/s, và ở tâm là một sao neutron quay khoảng 30 vòng mỗi giây.",
    descriptionEn:
      "The remnant of the supernova Chinese astronomers recorded in 1054 — a “guest star” bright enough to be seen in daylight for over three weeks. The cloud of gas is still expanding at about 1,500 km/s, and at its centre a neutron star spins about 30 times every second.",
  },
  m87: {
    nameVi: "Thiên hà M87",
    kind: "galaxy",
    distanceLy: 53_500_000,
    angularSizeArcmin: 8.3,
    aliases: ["M87", "Messier 87", "NGC 4486", "Virgo A"],
    descriptionVi:
      "Thiên hà elip khổng lồ ở tâm cụm thiên hà Xử Nữ, cách khoảng 53,5 triệu năm ánh sáng và chứa vài nghìn tỉ ngôi sao. Nó nổi tiếng vì hố đen siêu khối lượng ở tâm — nặng khoảng 6,5 tỉ lần Mặt Trời — là hố đen đầu tiên được chụp ảnh trực tiếp, công bố năm 2019.",
    descriptionEn:
      "A giant elliptical galaxy at the heart of the Virgo Cluster, about 53.5 million light-years away and home to several trillion stars. It is famous for the supermassive black hole at its centre — about 6.5 billion solar masses — the first black hole ever imaged directly, published in 2019.",
  },
};

const DSO_ENTRIES: CatalogEntry[] = DSOS.map(
  ([slug, nameEn, raHours, decDeg, magnitude, constellationSlug]) => {
    const data = DSO_DATA[slug];
    return {
      id: `dso-${slug}`,
      type: "dso" as const,
      nameVi: data.nameVi,
      nameEn,
      raHours,
      decDeg,
      magnitude,
      // Như sao: bảng DSOS ghi slug trần cho gọn, tới đây mới nối tiền
      // tố `const-` để `findCatalogEntry` tra được chòm chứa.
      constellationId: `const-${constellationSlug}`,
      distanceLy: data.distanceLy,
      distanceApprox: true,
      dsoKind: data.kind,
      angularSizeArcmin: data.angularSizeArcmin,
      aliases: data.aliases,
      descriptionVi: data.descriptionVi,
      descriptionEn: data.descriptionEn,
    };
  },
);

/**
 * [id, tên La-tinh (IAU), tên Việt, RA tâm (giờ), Dec tâm (độ), sao sáng nhất?]
 * Tâm chòm là toạ độ gần đúng theo các bảng tâm chòm sao chuẩn — chỉ dùng để
 * tính độ cao/phương vị tham khảo và xoay khung trời tới, không phải ranh giới.
 */
const CONSTELLATIONS: ReadonlyArray<
  readonly [
    string,
    string,
    string,
    number,
    number,
    ({ vi: string; en: string } | null)?,
  ]
> = [
  ["andromeda", "Andromeda", "Tiên Nữ", 0.9, 38.0, { vi: "Alpheratz", en: "Alpheratz" }],
  ["antlia", "Antlia", "Bơm Hơi", 10.1, -33.5],
  ["apus", "Apus", "Thiên Yến", 16.14, -75.2],
  ["aquarius", "Aquarius", "Bảo Bình", 22.28, -10.3],
  ["aquila", "Aquila", "Thiên Ưng", 19.67, 3.4, { vi: "Altair (Ngưu Lang)", en: "Altair" }],
  ["ara", "Ara", "Thiên Đàn", 17.37, -51.8],
  ["aries", "Aries", "Bạch Dương", 2.66, 15.7],
  ["auriga", "Auriga", "Ngự Phu", 6.07, 41.7, { vi: "Capella", en: "Capella" }],
  ["bootes", "Boötes", "Mục Phu", 14.7, 32.8, { vi: "Arcturus", en: "Arcturus" }],
  ["caelum", "Caelum", "Dao Khắc", 4.71, -37.9],
  ["camelopardalis", "Camelopardalis", "Hươu Cao Cổ", 6.0, 69.8],
  ["cancer", "Cancer", "Cự Giải", 8.64, 18.2],
  ["canes-venatici", "Canes Venatici", "Lạp Khuyển", 12.85, 42.5],
  ["canis-major", "Canis Major", "Đại Khuyển", 6.83, -23.7, { vi: "Sirius (Thiên Lang)", en: "Sirius" }],
  ["canis-minor", "Canis Minor", "Tiểu Khuyển", 7.66, 4.5],
  ["capricornus", "Capricornus", "Ma Kết", 21.03, -17.5],
  ["carina", "Carina", "Thuyền Đáy", 8.68, -62.5],
  ["cassiopeia", "Cassiopeia", "Thiên Hậu", 1.32, 61.9, { vi: "Schedar", en: "Schedar" }],
  ["centaurus", "Centaurus", "Bán Nhân Mã", 12.87, -46.9],
  ["cepheus", "Cepheus", "Tiên Vương", 21.9, 64.9],
  ["cetus", "Cetus", "Kình Ngư", 1.87, -8.0],
  ["chamaeleon", "Chamaeleon", "Tắc Kè", 10.6, -78.0],
  ["circinus", "Circinus", "Com Pa", 14.58, -59.8],
  ["columba", "Columba", "Thiên Cáp", 5.85, -34.2],
  ["coma-berenices", "Coma Berenices", "Hậu Phát", 12.71, 22.6],
  ["corona-australis", "Corona Australis", "Nam Miện", 18.63, -41.7],
  ["corona-borealis", "Corona Borealis", "Bắc Miện", 15.84, 33.2],
  ["corvus", "Corvus", "Ô Nha", 12.43, -20.8],
  ["crater", "Crater", "Cự Tước", 11.36, -14.9],
  ["crux", "Crux", "Nam Thập Tự", 12.42, -59.7, { vi: "Acrux", en: "Acrux" }],
  ["cygnus", "Cygnus", "Thiên Nga", 20.58, 44.5, { vi: "Deneb", en: "Deneb" }],
  ["delphinus", "Delphinus", "Hải Đồn", 20.7, 13.8],
  ["dorado", "Dorado", "Kiếm Ngư", 5.24, -58.5],
  ["draco", "Draco", "Thiên Long", 17.0, 65.0],
  ["equuleus", "Equuleus", "Tiểu Mã", 21.19, 8.0],
  ["eridanus", "Eridanus", "Ba Giang", 3.87, -19.0],
  ["fornax", "Fornax", "Thiên Lô", 2.83, -27.5],
  ["gemini", "Gemini", "Song Tử", 7.08, 23.4, { vi: "Pollux", en: "Pollux" }],
  ["grus", "Grus", "Thiên Hạc", 22.46, -46.5],
  ["hercules", "Hercules", "Vũ Tiên", 17.17, 28.8],
  ["horologium", "Horologium", "Thời Chung", 3.27, -50.8],
  ["hydra", "Hydra", "Trường Xà", 11.6, -15.7],
  ["hydrus", "Hydrus", "Thủy Xà", 2.32, -72.7],
  ["indus", "Indus", "Ấn Đệ An", 20.95, -58.5],
  ["lacerta", "Lacerta", "Hiết Hổ", 22.44, 45.7],
  ["leo", "Leo", "Sư Tử", 10.66, 14.0, { vi: "Regulus", en: "Regulus" }],
  ["leo-minor", "Leo Minor", "Tiểu Sư", 10.4, 30.5],
  ["lepus", "Lepus", "Thiên Thố", 5.56, -19.2],
  ["libra", "Libra", "Thiên Bình", 15.19, -16.6],
  ["lupus", "Lupus", "Sài Lang", 15.3, -42.5],
  ["lynx", "Lynx", "Thiên Miêu", 7.99, 48.2],
  ["lyra", "Lyra", "Thiên Cầm", 18.85, 33.0, { vi: "Vega (Chức Nữ)", en: "Vega" }],
  ["mensa", "Mensa", "Sơn Án", 5.6, -78.8],
  ["microscopium", "Microscopium", "Hiển Vi Kính", 20.95, -38.0],
  ["monoceros", "Monoceros", "Kỳ Lân", 7.05, 0.3],
  ["musca", "Musca", "Thương Dăng", 12.5, -69.8],
  ["norma", "Norma", "Củ Xích", 16.05, -46.0],
  ["octans", "Octans", "Nam Cực", 21.5, -80.0],
  ["ophiuchus", "Ophiuchus", "Xà Phu", 17.66, -6.2],
  ["orion", "Orion", "Lạp Hộ", 5.6, 2.2, { vi: "Rigel", en: "Rigel" }],
  ["pavo", "Pavo", "Khổng Tước", 20.1, -69.0],
  ["pegasus", "Pegasus", "Phi Mã", 22.68, 20.9],
  ["perseus", "Perseus", "Anh Tiên", 3.55, 44.3],
  ["phoenix", "Phoenix", "Phượng Hoàng", 0.93, -48.7],
  ["pictor", "Pictor", "Hội Giá", 5.6, -48.2],
  ["pisces", "Pisces", "Song Ngư", 0.9, 12.5],
  ["piscis-austrinus", "Piscis Austrinus", "Nam Ngư", 22.3, -29.8],
  ["puppis", "Puppis", "Thuyền Vĩ", 7.7, -32.0],
  ["pyxis", "Pyxis", "La Bàn", 8.95, -34.0],
  ["reticulum", "Reticulum", "Võng Cổ", 4.23, -62.0],
  ["sagitta", "Sagitta", "Thiên Tiễn", 19.65, 18.9],
  ["sagittarius", "Sagittarius", "Nhân Mã", 19.1, -29.5],
  ["scorpius", "Scorpius", "Thiên Yết", 16.59, -30.7, { vi: "Antares", en: "Antares" }],
  ["sculptor", "Sculptor", "Ngọc Phu", 0.5, -34.0],
  ["scutum", "Scutum", "Thuẫn Bài", 18.67, -10.5],
  ["serpens", "Serpens", "Cự Xà", 17.4, 4.5],
  ["sextans", "Sextans", "Lục Phân Nghi", 10.27, -2.5],
  ["taurus", "Taurus", "Kim Ngưu", 4.71, 15.0, { vi: "Aldebaran", en: "Aldebaran" }],
  ["telescopium", "Telescopium", "Viễn Vọng Kính", 18.3, -47.0],
  ["triangulum", "Triangulum", "Tam Giác", 2.04, 32.5],
  ["triangulum-australe", "Triangulum Australe", "Nam Tam Giác", 15.85, -63.5],
  ["tucana", "Tucana", "Đỗ Quyên", 23.75, -61.0],
  ["ursa-major", "Ursa Major", "Đại Hùng", 11.32, 53.5],
  ["ursa-minor", "Ursa Minor", "Tiểu Hùng", 15.0, 75.0],
  ["vela", "Vela", "Thuyền Phàm", 9.4, -46.8],
  ["virgo", "Virgo", "Xử Nữ", 13.4, -2.5, { vi: "Spica", en: "Spica" }],
  ["volans", "Volans", "Phi Ngư", 7.85, -69.0],
  ["vulpecula", "Vulpecula", "Hồ Ly", 20.4, 24.0],
];

const CONSTELLATION_ENTRIES: CatalogEntry[] = CONSTELLATIONS.map(
  ([slug, latin, nameVi, raHours, decDeg, brightestStar]) => ({
    id: `const-${slug}`,
    type: "constellation" as const,
    nameVi,
    nameEn: latin,
    raHours,
    decDeg,
    ...(brightestStar ? { brightestStar } : {}),
  }),
);

export const SKY_CATALOG: CatalogEntry[] = [
  ...BODIES,
  ...STAR_ENTRIES,
  ...DSO_ENTRIES,
  ...CONSTELLATION_ENTRIES,
];

export function findCatalogEntry(id: string): CatalogEntry | undefined {
  return SKY_CATALOG.find((entry) => entry.id === id);
}

/**
 * Chuẩn hoá để tìm không dấu: bỏ dấu thanh/âm tiếng Việt (NFD rồi gạt dấu
 * tổ hợp), `đ` → `d`, thường hoá. Nhờ vậy "sao tho", "Sao Thổ" và "SATURN"
 * đều gặp nhau ở cùng một dạng.
 */
export function normalizeSearchText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase()
    .trim();
}

/** Tìm trong danh mục: khớp đầu tên xếp trước khớp giữa tên; tối đa 8 kết quả. */
export function searchCatalog(query: string): CatalogEntry[] {
  const needle = normalizeSearchText(query);
  if (needle.length < 2) return [];
  const starts: CatalogEntry[] = [];
  const contains: CatalogEntry[] = [];
  for (const entry of SKY_CATALOG) {
    const names = [
      normalizeSearchText(entry.nameVi),
      normalizeSearchText(entry.nameEn),
      ...(entry.aliases ?? []).map(normalizeSearchText),
    ];
    if (names.some((name) => name.startsWith(needle))) starts.push(entry);
    else if (names.some((name) => name.includes(needle))) contains.push(entry);
  }
  return [...starts, ...contains].slice(0, 8);
}
