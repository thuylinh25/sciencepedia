import type { Text } from "./layers";

/**
 * Địa điểm biên tập của /earth-explorer. Mỗi con số đều đọc được ở đúng trang
 * nguồn dẫn kèm — thêm địa điểm mà không có nguồn thì bỏ con số, đừng nhớ lại.
 */

export type PlaceCategory =
  | "continent"
  | "ocean"
  | "mountain"
  | "desert"
  | "island"
  | "landmark"
  | "seafloor";

export type Place = {
  id: string;
  category: PlaceCategory;
  name: Text;
  lon: number;
  lat: number;
  /** Độ cao điểm nhìn, mét — ĐO ĐẠC, không lấy mẫu từ lưới địa hình. */
  height?: number;
  /** Camera cách điểm nhìn bao xa, mét. */
  range: number;
  pitch?: number;
  heading?: number;
  /** Nhỏ hơn = nhãn được ưu tiên hơn. */
  rank: number;
  stat?: { label: Text; value: Text };
  text: Text;
  source: { name: string; url: string };
};

const t = (vi: string, en: string): Text => ({ vi, en });
const HEIGHT = t("Độ cao", "Elevation");
const AREA = t("Diện tích", "Area");
const DEPTH = t("Độ sâu", "Depth");
const LENGTH = t("Chiều dài", "Length");

const unesco = (id: number) => ({
  name: "UNESCO World Heritage Centre",
  url: `https://whc.unesco.org/en/list/${id}`,
});
const wiki = (page: string, lang = "en") => ({
  name: "Wikipedia",
  url: `https://${lang}.wikipedia.org/wiki/${page}`,
});
const NOAA_DEPTH = {
  name: "NOAA National Ocean Service",
  url: "https://oceanservice.noaa.gov/facts/oceandepth.html",
};

const metres = (m: string) => t(`${m} m`, `${m.replace(/\./g, "·").replace(",", ".").replace(/·/g, ",")} m`);
const km2 = (vi: string, en: string) => t(`≈ ${vi} km²`, `≈ ${en} km²`);

export const PLACES: Place[] = [
  /* ---------------------------------------------------------- lục địa */
  {
    id: "asia", category: "continent", rank: 1, lon: 90, lat: 42, range: 1.15e7,
    name: t("Châu Á", "Asia"),
    stat: { label: AREA, value: km2("44,6 triệu", "44.6 million") },
    text: t(
      "Lục địa lớn nhất: có cả đỉnh núi cao nhất (Everest) lẫn điểm thấp nhất trên đất liền (bờ Biển Chết).",
      "The largest continent, holding both the highest peak (Everest) and the lowest land (the Dead Sea shore).",
    ),
    source: wiki("Asia"),
  },
  {
    id: "africa", category: "continent", rank: 1, lon: 20, lat: 4, range: 1.1e7,
    name: t("Châu Phi", "Africa"),
    stat: { label: AREA, value: km2("30,3 triệu", "30.3 million") },
    text: t(
      "Xích đạo cắt gần giữa lục địa: rừng mưa ở trung tâm, sa mạc Sahara phía bắc và Namib phía nam.",
      "The equator crosses near its middle: rainforest at the centre, the Sahara to the north and the Namib to the south.",
    ),
    source: wiki("Africa"),
  },
  {
    id: "europe", category: "continent", rank: 2, lon: 18, lat: 51, range: 6.5e6,
    name: t("Châu Âu", "Europe"),
    stat: { label: AREA, value: km2("10,2 triệu", "10.2 million") },
    text: t(
      "Phần phía tây của khối lục địa Á – Âu, quy ước ngăn với châu Á bởi dãy Ural và Kavkaz.",
      "The western part of the Eurasian landmass, conventionally divided from Asia by the Urals and the Caucasus.",
    ),
    source: wiki("Europe"),
  },
  {
    id: "north-america", category: "continent", rank: 1, lon: -100, lat: 46, range: 1.05e7,
    name: t("Bắc Mỹ", "North America"),
    stat: { label: AREA, value: km2("24,7 triệu", "24.7 million") },
    text: t(
      "Trải từ Bắc Cực tới vùng nhiệt đới Panama; dãy Rocky chạy dọc phía tây lục địa.",
      "Stretches from the Arctic to tropical Panama, with the Rocky Mountains running down its western side.",
    ),
    source: wiki("North_America"),
  },
  {
    id: "south-america", category: "continent", rank: 1, lon: -60, lat: -18, range: 9.5e6,
    name: t("Nam Mỹ", "South America"),
    stat: { label: AREA, value: km2("17,8 triệu", "17.8 million") },
    text: t(
      "Dãy Andes dựng dọc bờ tây vì mảng Nazca chúi xuống dưới lục địa; phía đông là lòng chảo Amazon.",
      "The Andes rise along the west coast where the Nazca plate dives beneath the continent; to the east lies the Amazon basin.",
    ),
    source: { name: "USGS — This Dynamic Earth", url: "https://pubs.usgs.gov/gip/dynamic/understanding.html" },
  },
  {
    id: "oceania", category: "continent", rank: 1, lon: 134, lat: -25, range: 7e6,
    name: t("Châu Đại Dương", "Oceania"),
    text: t(
      "Gồm lục địa Úc, New Zealand, New Guinea và hàng nghìn đảo rải khắp Thái Bình Dương.",
      "Includes mainland Australia, New Zealand, New Guinea and thousands of islands across the Pacific.",
    ),
    source: wiki("Oceania"),
  },
  {
    id: "antarctica", category: "continent", rank: 1, lon: 30, lat: -86, range: 8e6,
    name: t("Châu Nam Cực", "Antarctica"),
    stat: { label: t("Phiến băng phủ", "Ice sheet"), value: km2("14 triệu", "14 million") },
    text: t(
      "Gần như toàn bộ lục địa nằm dưới phiến băng lớn nhất hành tinh.",
      "Almost the whole continent lies beneath the largest ice sheet on the planet.",
    ),
    source: { name: "NSIDC", url: "https://nsidc.org/learn/parts-cryosphere/ice-sheets" },
  },

  /* ---------------------------------------------------------- biển, đại dương */
  {
    id: "pacific", category: "ocean", rank: 1, lon: -155, lat: 0, range: 1.6e7,
    name: t("Thái Bình Dương", "Pacific Ocean"),
    text: t(
      "Lòng chảo đại dương rộng nhất và sâu nhất. Các rãnh biển và cung núi lửa quanh rìa tạo thành Vành đai lửa.",
      "The largest and deepest ocean basin. The trenches and volcanic arcs around its rim form the Ring of Fire.",
    ),
    source: { name: "NOAA National Ocean Service", url: "https://oceanservice.noaa.gov/facts/biggestocean.html" },
  },
  {
    id: "atlantic", category: "ocean", rank: 1, lon: -32, lat: 12, range: 1.5e7,
    name: t("Đại Tây Dương", "Atlantic Ocean"),
    text: t(
      "Giữa đáy là sống núi nơi hai bên tách ra và vỏ đại dương mới sinh ra.",
      "Down its middle runs a ridge where the sea floor pulls apart and new ocean crust forms.",
    ),
    source: { name: "USGS — This Dynamic Earth", url: "https://pubs.usgs.gov/gip/dynamic/understanding.html" },
  },
  {
    id: "indian", category: "ocean", rank: 1, lon: 78, lat: -18, range: 1.35e7,
    name: t("Ấn Độ Dương", "Indian Ocean"),
    text: t(
      "Nằm giữa châu Phi, châu Á và châu Úc; gió đổi hướng theo mùa ở phía bắc chi phối gió mùa Nam Á.",
      "Bounded by Africa, Asia and Australia; seasonally reversing winds in the north drive the South Asian monsoon.",
    ),
    source: wiki("Indian_Ocean"),
  },
  {
    id: "arctic", category: "ocean", rank: 1, lon: 0, lat: 87, range: 8e6,
    name: t("Bắc Băng Dương", "Arctic Ocean"),
    stat: { label: t("Băng biển tháng 9", "September sea ice"), value: t("−12,2% mỗi thập niên", "−12.2% per decade") },
    text: t(
      "Đại dương phủ băng quanh Cực Bắc. Tốc độ co lại tính so với trung bình 1981–2010.",
      "The ice-covered ocean around the North Pole. The rate of shrinking is relative to the 1981–2010 average.",
    ),
    source: {
      name: "NASA — Arctic Sea Ice Minimum",
      url: "https://science.nasa.gov/earth/explore/earth-indicators/arctic-sea-ice-minimum-extent/",
    },
  },
  {
    id: "southern", category: "ocean", rank: 2, lon: 110, lat: -61, range: 1.05e7,
    name: t("Nam Đại Dương", "Southern Ocean"),
    text: t(
      "Vòng nước lạnh chảy quanh châu Nam Cực mà không bị lục địa nào chặn lại.",
      "The ring of cold water circling Antarctica with no continent in its way.",
    ),
    source: wiki("Southern_Ocean"),
  },
  {
    id: "east-sea", category: "ocean", rank: 2, lon: 113.5, lat: 13, range: 3.4e6,
    name: t("Biển Đông", "East Sea (South China Sea)"),
    text: t(
      "Biển rìa phía tây Thái Bình Dương, ôm trọn bờ biển phía đông Việt Nam, có hai quần đảo Hoàng Sa và Trường Sa.",
      "A marginal sea of the western Pacific along Viet Nam's eastern coast, containing the Hoàng Sa and Trường Sa archipelagos.",
    ),
    source: wiki("Biển_Đông", "vi"),
  },

  /* ---------------------------------------------------------- núi */
  {
    id: "everest", category: "mountain", rank: 1, lon: 86.925, lat: 27.988, height: 8848.86,
    range: 26000, pitch: -20, heading: 20,
    name: t("Đỉnh Everest", "Mount Everest"),
    stat: { label: HEIGHT, value: metres("8.848,86") },
    text: t(
      "Đỉnh cao nhất so với mực nước biển. Độ cao do Nepal và Trung Quốc cùng công bố năm 2020, tính cả lớp tuyết trên đỉnh.",
      "The highest peak above sea level. The height was announced jointly by Nepal and China in 2020 and includes the summit snow.",
    ),
    source: wiki("Mount_Everest"),
  },
  {
    id: "k2", category: "mountain", rank: 4, lon: 76.513, lat: 35.881, height: 8611, range: 26000, pitch: -20, heading: 10,
    name: t("K2", "K2"),
    stat: { label: HEIGHT, value: metres("8.611") },
    text: t("Đỉnh cao thứ hai thế giới, thuộc dãy Karakoram.", "The second-highest peak on Earth, in the Karakoram range."),
    source: wiki("K2"),
  },
  {
    id: "fansipan", category: "mountain", rank: 2, lon: 103.775, lat: 22.303, height: 3147.3, range: 17000, pitch: -20, heading: 300,
    name: t("Fansipan", "Fansipan"),
    stat: { label: HEIGHT, value: metres("3.147,3") },
    text: t(
      "Đỉnh cao nhất Việt Nam và bán đảo Đông Dương, trên dãy Hoàng Liên Sơn.",
      "The highest peak in Viet Nam and on the Indochinese peninsula, in the Hoàng Liên Sơn range.",
    ),
    source: wiki("Fansipan"),
  },
  {
    id: "kilimanjaro", category: "mountain", rank: 2, lon: 37.359, lat: -3.067, height: 5895, range: 38000, pitch: -20, heading: 0,
    name: t("Kilimanjaro", "Kilimanjaro"),
    stat: { label: HEIGHT, value: metres("5.895") },
    text: t(
      "Khối núi lửa đứng một mình giữa đồng cỏ, điểm cao nhất châu Phi.",
      "A volcanic massif standing alone above the plains, the highest point in Africa.",
    ),
    source: unesco(403),
  },
  {
    id: "denali", category: "mountain", rank: 3, lon: -151.006, lat: 63.069, height: 6190, range: 36000, pitch: -20, heading: 150,
    name: t("Denali (McKinley)", "Denali (McKinley)"),
    stat: { label: HEIGHT, value: metres("6.190") },
    text: t("Đỉnh cao nhất Bắc Mỹ, thuộc dãy Alaska.", "The highest peak in North America, in the Alaska Range."),
    source: { name: "U.S. National Park Service", url: "https://www.nps.gov/dena/learn/nature/denali.htm" },
  },
  {
    id: "aconcagua", category: "mountain", rank: 3, lon: -70.012, lat: -32.653, height: 6962, range: 32000, pitch: -20, heading: 0,
    name: t("Aconcagua", "Aconcagua"),
    stat: { label: HEIGHT, value: metres("6.962") },
    text: t("Đỉnh cao nhất dãy Andes và cả châu Mỹ.", "The highest peak of the Andes and of the Americas."),
    source: wiki("Aconcagua"),
  },
  {
    id: "mont-blanc", category: "mountain", rank: 4, lon: 6.865, lat: 45.833, height: 4806, range: 24000, pitch: -20, heading: 160,
    name: t("Mont Blanc", "Mont Blanc"),
    text: t(
      "Đỉnh cao nhất dãy Alps. Chỏm băng trên đỉnh dày mỏng theo năm nên mỗi lần đo ra một độ cao hơi khác, khoảng 4.800 m.",
      "The highest peak of the Alps. Its ice cap thickens and thins, so each survey gives a slightly different height, about 4,800 m.",
    ),
    source: wiki("Mont_Blanc"),
  },
  {
    id: "elbrus", category: "mountain", rank: 4, lon: 42.438, lat: 43.353, height: 5642, range: 32000, pitch: -20, heading: 180,
    name: t("Elbrus", "Elbrus"),
    stat: { label: HEIGHT, value: metres("5.642") },
    text: t("Núi lửa ngủ yên hai đỉnh ở dãy Kavkaz.", "A dormant twin-peaked volcano in the Caucasus."),
    source: wiki("Mount_Elbrus"),
  },
  {
    id: "fuji", category: "mountain", rank: 3, lon: 138.727, lat: 35.361, height: 3776, range: 26000, pitch: -20, heading: 330,
    name: t("Núi Phú Sĩ", "Mount Fuji"),
    stat: { label: HEIGHT, value: metres("3.776") },
    text: t(
      "Núi lửa dạng tầng còn hoạt động, đỉnh cao nhất Nhật Bản; lần phun gần nhất kéo dài từ 1707 sang 1708.",
      "An active stratovolcano and Japan's highest peak; it last erupted from 1707 to 1708.",
    ),
    source: wiki("Mount_Fuji"),
  },
  {
    id: "mauna-kea", category: "mountain", rank: 3, lon: -155.468, lat: 19.821, height: 4207, range: 60000, pitch: -22, heading: 200,
    name: t("Mauna Kea", "Mauna Kea"),
    stat: { label: HEIGHT, value: metres("4.207") },
    text: t(
      "Phần lớn ngọn núi lửa này nằm dưới nước: tính từ đáy Thái Bình Dương, nó cao hơn cả Everest.",
      "Most of this volcano is under water: measured from its base on the Pacific floor it is taller than Everest.",
    ),
    source: wiki("Mauna_Kea"),
  },

  /* ---------------------------------------------------------- hoang mạc */
  {
    id: "sahara", category: "desert", rank: 2, lon: 12.6, lat: 23.1, range: 4.6e6,
    name: t("Sa mạc Sahara", "Sahara"),
    stat: { label: AREA, value: km2("9,2 triệu", "9.2 million") },
    text: t(
      "Hoang mạc nóng lớn nhất thế giới. Cồn cát chỉ chiếm một phần; phần lớn là cao nguyên đá và đồng sỏi.",
      "The largest hot desert in the world. Dunes cover only part of it; most is rocky plateau and gravel plain.",
    ),
    source: wiki("Sahara"),
  },
  {
    id: "gobi", category: "desert", rank: 4, lon: 103, lat: 42.5, range: 2.1e6,
    name: t("Sa mạc Gobi", "Gobi Desert"),
    text: t(
      "Hoang mạc lạnh trải giữa Mông Cổ và Trung Quốc, mùa đông có thể thấy sương giá và tuyết trên cồn cát.",
      "A cold desert between Mongolia and China, where winter can bring frost and snow to the dunes.",
    ),
    source: wiki("Gobi_Desert"),
  },
  {
    id: "rub-al-khali", category: "desert", rank: 4, lon: 50, lat: 20, range: 1.6e6,
    name: t("Rub' al Khali", "Rub' al Khali"),
    stat: { label: AREA, value: km2("650.000", "650,000") },
    text: t(
      "“Miền Trống Rỗng” trên bán đảo Ả Rập, biển cát liền mạch lớn nhất thế giới.",
      "The “Empty Quarter” of the Arabian Peninsula, the largest continuous sand desert in the world.",
    ),
    source: wiki("Rub%27_al_Khali"),
  },
  {
    id: "atacama", category: "desert", rank: 3, lon: -69.25, lat: -24.5, range: 1.5e6,
    name: t("Hoang mạc Atacama", "Atacama Desert"),
    text: t(
      "Hoang mạc khô nhất ngoài vùng cực, kẹp giữa dãy Andes chắn ẩm và dòng hải lưu lạnh Humboldt.",
      "The driest non-polar desert, caught between the Andes, which block moisture, and the cold Humboldt Current.",
    ),
    source: wiki("Atacama_Desert"),
  },
  {
    id: "namib", category: "desert", rank: 4, lon: 15.41, lat: -24.89, range: 260000, pitch: -50,
    name: t("Biển cát Namib", "Namib Sand Sea"),
    stat: { label: t("Vùng di sản", "Heritage site"), value: t("hơn 3 triệu hecta", "over 3 million ha") },
    text: t(
      "Hoang mạc ven biển duy nhất có những cánh đồng cồn cát rộng lớn chịu ảnh hưởng của sương mù.",
      "The only coastal desert with extensive dune fields influenced by fog.",
    ),
    source: unesco(1430),
  },
  {
    id: "lut", category: "desert", rank: 5, lon: 58.84, lat: 30.22, range: 420000, pitch: -60,
    name: t("Hoang mạc Lut", "Lut Desert"),
    text: t(
      "Gió mạnh từ tháng 6 đến tháng 10 gọt mặt đất thành các yardang — những sống đất khổng lồ chạy song song.",
      "Strong winds from June to October carve the ground into yardangs, huge parallel ridges.",
    ),
    source: unesco(1505),
  },
  {
    id: "taklamakan", category: "desert", rank: 5, lon: 82.2, lat: 38.9, range: 1.5e6,
    name: t("Sa mạc Taklamakan", "Taklamakan Desert"),
    stat: { label: AREA, value: km2("337.000", "337,000") },
    text: t(
      "Biển cát trong lòng chảo Tarim, ba phía bị núi cao vây kín.",
      "A sand sea in the Tarim Basin, walled in by high mountains.",
    ),
    source: wiki("Taklamakan_Desert"),
  },

  /* ---------------------------------------------------------- đảo */
  {
    id: "hoang-sa", category: "island", rank: 2, lon: 112.0, lat: 16.5, range: 300000,
    name: t("Quần đảo Hoàng Sa (Việt Nam)", "Hoàng Sa Archipelago (Viet Nam)"),
    text: t(
      "Quần đảo san hô trên Biển Đông, thuộc thành phố Đà Nẵng.",
      "A coral archipelago in the East Sea, part of Đà Nẵng city.",
    ),
    source: wiki("Quần_đảo_Hoàng_Sa", "vi"),
  },
  {
    id: "truong-sa", category: "island", rank: 2, lon: 113.8, lat: 9.8, range: 520000,
    name: t("Quần đảo Trường Sa (Việt Nam)", "Trường Sa Archipelago (Viet Nam)"),
    text: t(
      "Hơn một trăm đảo, đá và bãi san hô trải rộng ở phía nam Biển Đông, thuộc tỉnh Khánh Hoà.",
      "More than a hundred islands, reefs and shoals across the southern East Sea, part of Khánh Hoà province.",
    ),
    source: wiki("Quần_đảo_Trường_Sa", "vi"),
  },
  {
    id: "phu-quoc", category: "island", rank: 3, lon: 103.98, lat: 10.22, range: 120000, pitch: -55,
    name: t("Đảo Phú Quốc", "Phú Quốc Island"),
    stat: { label: AREA, value: km2("589", "589") },
    text: t("Đảo lớn nhất Việt Nam, nằm trong vịnh Thái Lan.", "Viet Nam's largest island, in the Gulf of Thailand."),
    source: wiki("Phú_Quốc", "vi"),
  },
  {
    id: "con-dao", category: "island", rank: 4, lon: 106.61, lat: 8.69, range: 60000, pitch: -55,
    name: t("Côn Đảo", "Côn Đảo Archipelago"),
    stat: { label: t("Diện tích đất nổi", "Land area"), value: km2("76", "76") },
    text: t(
      "Quần đảo ngoài khơi Nam Bộ, đảo lớn có những dãy núi granit; nơi có nhiều rùa biển nhất Việt Nam.",
      "Islands off southern Viet Nam with granite ridges on the largest one, home to more sea turtles than anywhere else in the country.",
    ),
    source: wiki("Côn_Đảo", "vi"),
  },
  {
    id: "ly-son", category: "island", rank: 4, lon: 109.12, lat: 15.383, range: 22000, pitch: -55,
    name: t("Đảo Lý Sơn", "Lý Sơn Island"),
    stat: { label: t("Diện tích đặc khu", "Area of the special zone"), value: km2("10,4", "10.4") },
    text: t(
      "Đảo núi lửa ngoài khơi Quảng Ngãi, còn thấy rõ các miệng núi lửa đã tắt.",
      "A volcanic island off Quảng Ngãi where extinct craters are still plain to see.",
    ),
    source: wiki("Lý_Sơn", "vi"),
  },
  {
    id: "greenland", category: "island", rank: 2, lon: -41, lat: 72, range: 3.6e6,
    name: t("Greenland", "Greenland"),
    stat: { label: t("Phiến băng phủ", "Ice sheet"), value: km2("1,7 triệu", "1.7 million") },
    text: t(
      "Đảo lớn nhất thế giới, phần lớn nằm dưới phiến băng lớn thứ hai hành tinh.",
      "The world's largest island, mostly covered by the planet's second-largest ice sheet.",
    ),
    source: { name: "NSIDC", url: "https://nsidc.org/learn/parts-cryosphere/ice-sheets" },
  },
  {
    id: "madagascar", category: "island", rank: 3, lon: 47, lat: -19.5, range: 2.1e6,
    name: t("Madagascar", "Madagascar"),
    stat: { label: AREA, value: km2("587.000", "587,000") },
    text: t(
      "Tách khỏi Ấn Độ khoảng 90 triệu năm trước; sống biệt lập nên phần lớn sinh vật ở đây không có ở nơi nào khác.",
      "It split from India about 90 million years ago; in isolation, most of its wildlife evolved to be found nowhere else.",
    ),
    source: wiki("Madagascar"),
  },
  {
    id: "borneo", category: "island", rank: 4, lon: 114, lat: 0.8, range: 1.9e6,
    name: t("Borneo", "Borneo"),
    stat: { label: AREA, value: km2("748.000", "748,000") },
    text: t(
      "Đảo lớn thứ ba thế giới, chung giữa Indonesia, Malaysia và Brunei.",
      "The world's third-largest island, shared by Indonesia, Malaysia and Brunei.",
    ),
    source: wiki("Borneo"),
  },
  {
    id: "new-guinea", category: "island", rank: 4, lon: 140.5, lat: -5.3, range: 2.4e6,
    name: t("New Guinea", "New Guinea"),
    stat: { label: AREA, value: km2("786.000", "786,000") },
    text: t(
      "Đảo lớn thứ hai thế giới. Đỉnh Puncak Jaya cao 4.884 m vẫn còn sông băng dù ở gần xích đạo.",
      "The world's second-largest island. Puncak Jaya, 4,884 m high, still carries glaciers close to the equator.",
    ),
    source: wiki("New_Guinea"),
  },
  {
    id: "iceland", category: "island", rank: 3, lon: -18.8, lat: 64.95, range: 900000,
    name: t("Iceland", "Iceland"),
    text: t(
      "Nơi sống núi giữa Đại Tây Dương nhô lên khỏi mặt nước: hai mảng kiến tạo tách nhau ngay trên đảo.",
      "Where the Mid-Atlantic Ridge rises above the sea: two tectonic plates pull apart across the island.",
    ),
    source: { name: "USGS — This Dynamic Earth", url: "https://pubs.usgs.gov/gip/dynamic/understanding.html" },
  },
  {
    id: "galapagos", category: "island", rank: 3, lon: -90.7, lat: -0.5, range: 520000,
    name: t("Quần đảo Galápagos", "Galápagos Islands"),
    stat: { label: t("Cách Nam Mỹ", "From South America"), value: t("≈ 1.000 km", "≈ 1,000 km") },
    text: t(
      "Quần đảo núi lửa nơi ba dòng hải lưu gặp nhau; sinh vật ở đây gợi ý cho Darwin về chọn lọc tự nhiên.",
      "Volcanic islands where three ocean currents meet; their wildlife inspired Darwin's idea of natural selection.",
    ),
    source: unesco(1),
  },

  /* ---------------------------------------------------------- thắng cảnh */
  {
    id: "ha-long", category: "landmark", rank: 2, lon: 107.12, lat: 20.85, range: 75000, pitch: -45, heading: 0,
    name: t("Vịnh Hạ Long – Quần đảo Cát Bà", "Hạ Long Bay – Cát Bà Archipelago"),
    stat: { label: t("Đảo lớn nhỏ", "Islands and islets"), value: t("1.133", "1,133") },
    text: t(
      "Ví dụ rộng lớn và nổi tiếng nhất về núi đá vôi dạng tháp bị biển tràn vào.",
      "The most extensive and best-known example of tower karst invaded by the sea.",
    ),
    source: unesco(672),
  },
  {
    id: "phong-nha", category: "landmark", rank: 3, lon: 106.15, lat: 17.54, range: 60000, pitch: -40, heading: 220,
    name: t("Phong Nha – Kẻ Bàng", "Phong Nha – Kẻ Bàng"),
    stat: { label: t("Hang động đã khảo sát", "Surveyed caves"), value: t("hơn 220 km", "over 220 km") },
    text: t(
      "Khối đá vôi bắt đầu hình thành khoảng 400 triệu năm trước, chung với Hin Nam No của Lào.",
      "Limestone karst that began forming about 400 million years ago, shared with Hin Nam No in Laos.",
    ),
    source: unesco(951),
  },
  {
    id: "mekong-delta", category: "landmark", rank: 3, lon: 105.9, lat: 9.95, range: 380000,
    name: t("Đồng bằng sông Cửu Long", "Mekong Delta"),
    stat: { label: AREA, value: km2("40.600", "40,600") },
    text: t(
      "Phù sa sông Mê Kông bồi thành vùng đất thấp và phẳng, vựa lúa lớn nhất Việt Nam.",
      "Low, flat land built from Mekong sediment; Viet Nam's largest rice bowl.",
    ),
    source: wiki("Mekong_Delta"),
  },
  {
    id: "grand-canyon", category: "landmark", rank: 2, lon: -112.1, lat: 36.1, height: 1500, range: 34000, pitch: -28, heading: 300,
    name: t("Grand Canyon", "Grand Canyon"),
    stat: { label: DEPTH, value: t("gần 1.500 m", "nearly 1,500 m") },
    text: t(
      "Sông Colorado cắt xuống, để lộ các tầng đá ghi lại 2 tỉ năm lịch sử địa chất.",
      "Cut by the Colorado River, its layers retrace the past 2 billion years of geological history.",
    ),
    source: unesco(75),
  },
  {
    id: "great-barrier-reef", category: "landmark", rank: 2, lon: 147.7, lat: -18.3, range: 1.6e6,
    name: t("Rạn san hô Great Barrier", "Great Barrier Reef"),
    stat: { label: LENGTH, value: t("≈ 2.300 km", "≈ 2,300 km") },
    text: t(
      "Cấu trúc sống lớn nhất Trái Đất: 400 loại san hô và 1.500 loài cá.",
      "The largest living structure on Earth, with 400 types of coral and 1,500 species of fish.",
    ),
    source: unesco(154),
  },
  {
    id: "baikal", category: "landmark", rank: 3, lon: 107.8, lat: 53.4, range: 900000,
    name: t("Hồ Baikal", "Lake Baikal"),
    stat: { label: t("Nước ngọt không đóng băng", "Unfrozen fresh water"), value: t("20% của thế giới", "20% of the world's") },
    text: t(
      "Hồ già nhất (25 triệu năm) và sâu nhất (1.700 m) thế giới.",
      "The oldest (25 million years) and deepest (1,700 m) lake in the world.",
    ),
    source: unesco(754),
  },
  {
    id: "victoria-falls", category: "landmark", rank: 4, lon: 25.857, lat: -17.924, height: 880, range: 14000, pitch: -40, heading: 20,
    name: t("Thác Victoria", "Victoria Falls"),
    stat: { label: t("Bề rộng sông", "River width"), value: t("hơn 2 km", "over 2 km") },
    text: t(
      "Sông Zambezi đổ xuống một loạt hẻm bazan; màn hơi nước thấy được từ cách hơn 20 km.",
      "The Zambezi plunges into basalt gorges; its mist can be seen from more than 20 km away.",
    ),
    source: unesco(509),
  },
  {
    id: "iguazu", category: "landmark", rank: 4, lon: -54.44, lat: -25.69, height: 180, range: 16000, pitch: -45, heading: 60,
    name: t("Thác Iguazu", "Iguazu Falls"),
    stat: { label: HEIGHT, value: t("≈ 80 m, rộng 2.700 m", "≈ 80 m, 2,700 m across") },
    text: t(
      "Chuỗi thác hình bán nguyệt ở biên giới Argentina – Brazil, giữa rừng mưa cận nhiệt đới.",
      "A semicircle of cascades on the Argentina–Brazil border, set in subtropical rainforest.",
    ),
    source: unesco(303),
  },
  {
    id: "amazon", category: "landmark", rank: 2, lon: -62, lat: -4, range: 3.6e6,
    name: t("Rừng mưa Amazon", "Amazon Rainforest"),
    text: t(
      "Một trong những vùng giàu đa dạng sinh học nhất hành tinh, với hệ rừng ngập nước, hồ và kênh luôn đổi dòng.",
      "One of the planet's richest regions for biodiversity, a shifting mosaic of flooded forest, lakes and channels.",
    ),
    source: unesco(998),
  },
  {
    id: "dead-sea", category: "landmark", rank: 4, lon: 35.48, lat: 31.5, height: -430, range: 170000, pitch: -60,
    name: t("Biển Chết", "Dead Sea"),
    text: t(
      "Hồ nước mặn có bờ là nơi thấp nhất trên đất liền, hơn 430 m dưới mực nước biển, và mặt nước vẫn đang hạ.",
      "A salt lake whose shore is the lowest land on Earth, more than 430 m below sea level — and still falling.",
    ),
    source: wiki("Dead_Sea"),
  },
  {
    id: "ilulissat", category: "landmark", rank: 5, lon: -49.8, lat: 69.15, range: 110000, pitch: -45, heading: 90,
    name: t("Vịnh băng Ilulissat", "Ilulissat Icefjord"),
    stat: { label: t("Băng tách ra mỗi năm", "Ice calved each year"), value: t("hơn 35 km³", "over 35 km³") },
    text: t(
      "Cửa biển của Sermeq Kujalleq, một trong những sông băng chảy nhanh nhất thế giới.",
      "The sea mouth of Sermeq Kujalleq, one of the fastest glaciers in the world.",
    ),
    source: unesco(1149),
  },
  {
    id: "aral", category: "landmark", rank: 4, lon: 59.7, lat: 45.0, range: 900000,
    name: t("Biển Aral", "Aral Sea"),
    text: t(
      "Từng là hồ lớn thứ tư thế giới; cạn dần khi nước hai con sông đổ vào bị lấy đi tưới tiêu.",
      "Once the fourth-largest lake in the world; it shrank as the rivers feeding it were diverted for irrigation.",
    ),
    source: {
      name: "NASA Earth Observatory",
      url: "https://science.nasa.gov/earth/earth-observatory/world-of-change/aral-sea/",
    },
  },

  /* ---------------------------------------------------------- đáy biển */
  {
    id: "challenger-deep", category: "seafloor", rank: 1, lon: 142.59, lat: 11.37, range: 900000, pitch: -50, heading: 0,
    name: t("Vực thẳm Challenger", "Challenger Deep"),
    stat: { label: DEPTH, value: t("≈ 10.935 m", "≈ 10,935 m") },
    text: t(
      "Nơi sâu nhất đại dương, ở đầu nam rãnh Mariana — nơi mảng Thái Bình Dương chúi xuống lòng đất.",
      "The deepest part of the ocean, at the southern end of the Mariana Trench where the Pacific plate sinks into the mantle.",
    ),
    source: NOAA_DEPTH,
  },
  {
    id: "mariana-trench", category: "seafloor", rank: 3, lon: 146.5, lat: 16.5, range: 2.6e6, pitch: -60,
    name: t("Rãnh Mariana", "Mariana Trench"),
    text: t(
      "Rãnh hình lưỡi liềm ở tây Thái Bình Dương, do mảng Thái Bình Dương chìm xuống dưới mảng Philippines.",
      "A crescent-shaped trench in the western Pacific where the Pacific plate sinks beneath the Philippine Sea plate.",
    ),
    source: { name: "USGS — This Dynamic Earth", url: "https://pubs.usgs.gov/gip/dynamic/understanding.html" },
  },
  {
    id: "mid-atlantic-ridge", category: "seafloor", rank: 1, lon: -36, lat: 27, range: 5.5e6, pitch: -65,
    name: t("Sống núi giữa Đại Tây Dương", "Mid-Atlantic Ridge"),
    stat: { label: t("Toàn hệ sống núi", "Whole ridge system"), value: t("≈ 65.000 km", "≈ 65,000 km") },
    text: t(
      "Một phần của hệ núi dài nhất Trái Đất; hơn 90% nằm dưới nước sâu. Vỏ đại dương mới hình thành dọc theo nó.",
      "Part of the longest mountain range on Earth, more than 90% of it under deep water. New ocean crust forms along it.",
    ),
    source: { name: "NOAA Ocean Exploration", url: "https://oceanexplorer.noaa.gov/ocean-fact/mid-ocean-ridge/" },
  },
  {
    id: "tonga-trench", category: "seafloor", rank: 3, lon: -174, lat: -21.5, range: 2.2e6, pitch: -60,
    name: t("Rãnh Tonga", "Tonga Trench"),
    stat: { label: DEPTH, value: t("≈ 10.800 m", "≈ 10,800 m") },
    text: t("Rãnh sâu thứ hai thế giới, sau rãnh Mariana.", "The second-deepest trench in the world, after the Mariana."),
    source: wiki("Tonga_Trench"),
  },
  {
    id: "peru-chile-trench", category: "seafloor", rank: 2, lon: -72.5, lat: -23, range: 2.8e6, pitch: -55, heading: 20,
    name: t("Rãnh Peru – Chile", "Peru–Chile Trench"),
    text: t(
      "Mảng Nazca chúi xuống dưới Nam Mỹ tại đây, đẩy dãy Andes lên cao.",
      "The Nazca plate is pushed beneath South America here, lifting up the Andes.",
    ),
    source: { name: "USGS — This Dynamic Earth", url: "https://pubs.usgs.gov/gip/dynamic/understanding.html" },
  },
  {
    id: "sunda-trench", category: "seafloor", rank: 3, lon: 105, lat: -8.5, range: 2.6e6, pitch: -60,
    name: t("Rãnh Sunda (Java)", "Sunda (Java) Trench"),
    stat: { label: DEPTH, value: t("≈ 7.290 m", "≈ 7,290 m") },
    text: t(
      "Rãnh dài chạy phía ngoài Sumatra và Java. Đoạn phía bắc của cùng đới hút chìm gây trận động đất và sóng thần năm 2004.",
      "A long trench off Sumatra and Java. The northern part of the same subduction zone caused the 2004 earthquake and tsunami.",
    ),
    source: wiki("Sunda_Trench"),
  },
  {
    id: "hawaii-chain", category: "seafloor", rank: 2, lon: -162, lat: 23, range: 3.6e6, pitch: -60, heading: 320,
    name: t("Chuỗi núi ngầm Hawaii – Emperor", "Hawaiian–Emperor Seamounts"),
    text: t(
      "Một dãy núi lửa sinh ra lần lượt khi mảng Thái Bình Dương trôi qua một điểm nóng đứng yên trong lòng đất.",
      "Volcanoes born one after another as the Pacific plate drifted over a stationary hot spot in the mantle.",
    ),
    source: { name: "USGS — This Dynamic Earth", url: "https://pubs.usgs.gov/gip/dynamic/hotspots.html" },
  },
];

export const CATEGORY_NAMES: Record<PlaceCategory, Text> = {
  continent: t("Lục địa", "Continents"),
  ocean: t("Biển & đại dương", "Oceans & seas"),
  mountain: t("Núi", "Mountains"),
  desert: t("Hoang mạc", "Deserts"),
  island: t("Đảo", "Islands"),
  landmark: t("Thắng cảnh", "Landmarks"),
  seafloor: t("Đáy biển", "Sea floor"),
};

export const CATEGORY_TONES: Record<PlaceCategory, string> = {
  continent: "#ffffff",
  ocean: "#7dd3fc",
  mountain: "#fcd34d",
  desert: "#fdba74",
  island: "#86efac",
  landmark: "#f0abfc",
  seafloor: "#67e8f9",
};

const PLACE_INDEX = new Map(PLACES.map((p) => [p.id, p]));
export const getPlace = (id: string | null): Place | null =>
  (id ? PLACE_INDEX.get(id) : null) ?? null;

/** Bỏ dấu, thường hoá: "dai tay duong" phải tìm ra "Đại Tây Dương". */
export const foldText = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[đĐ]/g, "d")
    .toLowerCase()
    .trim();
