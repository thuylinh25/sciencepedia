/**
 * Tên quốc gia, vùng biển và kiểu núi lửa trong danh mục NOAA NCEI, sang
 * tiếng Việt. Chỉ liệt kê tên KHÁC tiếng Anh; tên trùng (Chile, Fiji…) để
 * nguyên. `earth-explorer.test.ts` khoá: mọi kiểu trong dữ liệu đều có bản dịch.
 */
const COUNTRIES_VI: Record<string, string> = {
  Algeria: "Algérie",
  "American Samoa": "Samoa thuộc Mỹ",
  Antarctica: "Châu Nam Cực",
  "Arctic Ocean": "Bắc Băng Dương",
  "Atlantic Ocean": "Đại Tây Dương",
  Australia: "Úc",
  "Bouvet I.": "Đảo Bouvet",
  "Cape Verde": "Cabo Verde",
  China: "Trung Quốc",
  "Congo, DRC": "Cộng hoà Dân chủ Congo",
  "Equatorial Guinea": "Guinea Xích Đạo",
  France: "Pháp",
  "French Southern & Antarctic Lands": "Vùng đất phía Nam và châu Nam Cực thuộc Pháp",
  Georgia: "Gruzia",
  Germany: "Đức",
  Greece: "Hy Lạp",
  "Heard I. & McDonald Is.": "Đảo Heard và quần đảo McDonald",
  India: "Ấn Độ",
  "Indian Ocean": "Ấn Độ Dương",
  Italy: "Ý",
  Japan: "Nhật Bản",
  Mexico: "México",
  Mongolia: "Mông Cổ",
  Netherlands: "Hà Lan",
  "North Korea": "Triều Tiên",
  "Pacific Ocean": "Thái Bình Dương",
  Portugal: "Bồ Đào Nha",
  Reunion: "Réunion",
  Russia: "Nga",
  "Sao Tome & Principe": "São Tomé và Príncipe",
  "Saudi Arabia": "Ả Rập Saudi",
  "Solomon Is.": "Quần đảo Solomon",
  "South Africa": "Nam Phi",
  "South Korea": "Hàn Quốc",
  Spain: "Tây Ban Nha",
  "St. Kitts & Nevis": "Saint Kitts và Nevis",
  "St. Lucia": "Saint Lucia",
  "St. Vincent & the Grenadines": "Saint Vincent và Grenadines",
  Taiwan: "Đài Loan",
  Turkey: "Thổ Nhĩ Kỳ",
  "United Kingdom": "Vương quốc Anh",
  "United States": "Hoa Kỳ",
  Vietnam: "Việt Nam",
  "Wallis & Futuna": "Wallis và Futuna",
};

export const volcanoCountry = (name: string, locale: "vi" | "en"): string =>
  locale === "vi" ? (COUNTRIES_VI[name] ?? name) : name;

/** Khoá là dạng số ít, chữ thường; `normalise` gộp số nhiều và dấu hỏi của NOAA. */
const TYPES_VI: Record<string, string> = {
  stratovolcano: "Núi lửa tầng",
  "shield volcano": "Núi lửa hình khiên",
  shield: "Núi lửa hình khiên",
  "submarine volcano": "Núi lửa ngầm",
  submarine: "Núi lửa ngầm",
  "subglacial volcano": "Núi lửa dưới băng",
  "volcanic field": "Trường núi lửa",
  "volcanic complex": "Tổ hợp núi lửa",
  "complex volcano": "Núi lửa phức hợp",
  "compound volcano": "Núi lửa ghép",
  "somma volcano": "Núi lửa kiểu Somma",
  caldera: "Hõm chảo (caldera)",
  cone: "Nón núi lửa",
  "cinder cone": "Nón xỉ",
  "scoria cone": "Nón xỉ",
  "pyroclastic cone": "Nón mảnh vụn",
  "pyroclastic shield": "Khiên mảnh vụn",
  "tuff cone": "Nón tuf",
  "tuff ring": "Vành tuf",
  "pumice cone": "Nón đá bọt",
  "lava cone": "Nón dung nham",
  "lava dome": "Vòm dung nham",
  "fissure vent": "Khe nứt phun trào",
  maar: "Hố nổ kiểu maar",
  "crater row": "Dãy miệng núi lửa",
  "explosion crater": "Hố nổ",
  "fumarole field": "Bãi phun khí",
  "hydrothermal field": "Trường thuỷ nhiệt",
  "mud volcano": "Núi lửa bùn",
  "not volcanic": "Có thể không phải núi lửa",
  unknown: "Không rõ",
};

const normalise = (type: string): string =>
  type
    .toLowerCase()
    .replace(/\?|\(es\)/g, "")
    .replace(/volcanoes$/, "volcano")
    .replace(/s$/, "")
    .trim();

export const volcanoType = (type: string, locale: "vi" | "en"): string | null =>
  locale === "vi" ? (TYPES_VI[normalise(type)] ?? null) : type;
