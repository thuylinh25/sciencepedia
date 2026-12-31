import type { Text } from "./layers";
import { BASE_SCENE, PALE_LAYERS, type Scene } from "./scene";

/**
 * Các hành trình có dẫn. Mỗi bước = một cảnh + một góc camera + vài câu; người
 * xem vẫn xoay, phóng, bấm được suốt hành trình. Số liệu tính từ chính dữ liệu
 * đóng gói (tỉ lệ động đất, dị thường nhiệt độ) được `journeys.test.ts` tính
 * lại từ tệp gốc — sửa dữ liệu mà quên sửa lời thì test đỏ.
 */

export type JourneyId = "everest" | "ringOfFire" | "climate" | "seafloor" | "vietnam" | "islands" | "deserts";
export type JourneyView =
  | { type: "globe"; lon: number; lat: number }
  | { type: "fly"; lon: number; lat: number; range: number; height?: number; heading?: number; pitch?: number };

export type JourneyStep = {
  title: Text;
  body: Text;
  /** Phần đọc thêm, gập lại theo mặc định. */
  more?: Text;
  view: JourneyView;
  scene: Partial<Scene>;
  check?: { question: Text; options: Text[]; answer: number; explain: Text };
  sources: { name: string; url: string }[];
};
export type Journey = {
  id: JourneyId;
  name: Text;
  tagline: Text;
  steps: JourneyStep[];
};

const t = (vi: string, en: string): Text => ({ vi, en });

const USGS_HIMALAYA = { name: "USGS — The Himalayas", url: "https://pubs.usgs.gov/gip/dynamic/himalaya.html" };
const USGS_PLATES = { name: "USGS — Understanding plate motions", url: "https://pubs.usgs.gov/gip/dynamic/understanding.html" };
const USGS_HOTSPOTS = { name: "USGS — Hotspots", url: "https://pubs.usgs.gov/gip/dynamic/hotspots.html" };
const EVEREST = { name: "Wikipedia — Mount Everest", url: "https://en.wikipedia.org/wiki/Mount_Everest" };
const NOAA_DEPTH = { name: "NOAA — How deep is the ocean?", url: "https://oceanservice.noaa.gov/facts/oceandepth.html" };
const NOAA_FIRE = { name: "NOAA — Ring of Fire", url: "https://oceanexplorer.noaa.gov/ocean-fact/rof/" };
const COMCAT = { name: "USGS ComCat", url: "https://earthquake.usgs.gov/data/comcat/" };
const NCEI = { name: "NOAA NCEI — Volcano Locations", url: "https://www.ngdc.noaa.gov/hazel/view/hazards/volcano/loc-search" };
const GISTEMP = { name: "NASA GISTEMP v4", url: "https://data.giss.nasa.gov/gistemp/" };
const AMPLIFICATION = {
  name: "NASA — Arctic Amplification",
  url: "https://science.nasa.gov/earth/earth-observatory/arctic-amplification-81214/",
};
const SEA_ICE = {
  name: "NASA — Arctic Sea Ice Minimum",
  url: "https://science.nasa.gov/earth/explore/earth-indicators/arctic-sea-ice-minimum-extent/",
};
const EVIDENCE = { name: "NASA — Evidence", url: "https://science.nasa.gov/climate-change/evidence/" };
const NOAA_RIDGE = { name: "NOAA — What is a mid-ocean ridge?", url: "https://oceanexplorer.noaa.gov/ocean-fact/mid-ocean-ridge/" };
const NOAA_WATER = { name: "NOAA — How much water is in the ocean?", url: "https://oceanservice.noaa.gov/facts/oceanwater.html" };
const NOAA_EXPLORED = { name: "NOAA — How much of the ocean has been explored?", url: "https://oceanexplorer.noaa.gov/ocean-fact/explored/" };
const USGS_SPREADING = { name: "USGS — Developing the theory", url: "https://pubs.usgs.gov/gip/dynamic/developing.html" };
const DESERT_TYPES = { name: "USGS — Types of deserts", url: "https://pubs.usgs.gov/gip/deserts/types/" };
const DESERT_AIR = { name: "USGS — How the atmosphere influences aridity", url: "https://pubs.usgs.gov/gip/deserts/atmosphere/" };
const wiki = (title: string, page: string, lang = "en") => ({
  name: `Wikipedia — ${title}`,
  url: `https://${lang}.wikipedia.org/wiki/${page}`,
});

const HISTORY = { source: "history", window: "week", from: 1900, to: 2025 } as const;

export const JOURNEYS: Journey[] = [
  {
    id: "everest",
    name: t("Lên đỉnh Everest", "To the summit of Everest"),
    tagline: t(
      "Vì sao nơi cao nhất hành tinh lại từng nằm dưới đáy biển",
      "Why the highest place on Earth was once a sea floor",
    ),
    steps: [
      {
        title: t("Một nếp nhăn nhìn thấy từ quỹ đạo", "A wrinkle visible from orbit"),
        body: t(
          "Dải trắng vắt ngang châu Á là Himalaya, dài khoảng 2.900 km. Từ độ cao này nó chỉ là một nếp gấp mảnh, nhưng là nơi cao nhất trên mặt đất.",
          "The white band across Asia is the Himalaya, about 2,900 km long. From up here it is a thin crease, yet it is the highest ground on Earth.",
        ),
        view: { type: "globe", lon: 86, lat: 24 },
        scene: { places: ["everest"] },
        sources: [USGS_HIMALAYA],
      },
      {
        title: t("Hai lục địa đâm vào nhau", "Two continents collide"),
        body: t(
          "Khoảng 80 triệu năm trước, Ấn Độ còn cách châu Á chừng 6.400 km về phía nam. Nó trôi lên phía bắc và va vào lục địa Á – Âu cách đây 40–50 triệu năm. Vệt đỏ là ranh giới nơi hai mảng vẫn đang ép vào nhau.",
          "About 80 million years ago India lay some 6,400 km south of Asia. It drifted north and struck Eurasia 40–50 million years ago. The red line marks where the two plates are still pressing together.",
        ),
        more: t(
          "Hai khối đá lục địa có mật độ gần bằng nhau, không khối nào chìm hẳn xuống dưới khối kia. Áp lực chỉ còn một lối thoát: đẩy đá lên cao.",
          "Both continental slabs have similar density, so neither sinks fully beneath the other. The pressure has one way out: pushing rock upward.",
        ),
        view: { type: "fly", lon: 82, lat: 24, range: 6_500_000 },
        scene: { plates: true, places: ["everest"] },
        check: {
          question: t("Vì sao Himalaya không có rãnh biển sâu như bờ Nam Mỹ?", "Why does the Himalaya have no deep trench like South America's coast?"),
          options: [
            t("Vì cả hai bên đều là vỏ lục địa, không bên nào chìm hẳn", "Both sides are continental crust, so neither sinks fully"),
            t("Vì hai mảng đã ngừng chuyển động", "The two plates have stopped moving"),
            t("Vì sông Hằng đã lấp đầy rãnh", "The Ganges has filled the trench"),
          ],
          answer: 0,
          explain: t(
            "Ngoài khơi Nam Mỹ, vỏ đại dương đặc hơn nên chúi xuống tạo thành rãnh. Ở đây vỏ lục địa gặp vỏ lục địa: cả hai cùng dồn lên.",
            "Off South America, denser oceanic crust dives and forms a trench. Here continent meets continent, and both pile upward.",
          ),
        },
        sources: [USGS_HIMALAYA, USGS_PLATES],
      },
      {
        title: t("Tới gần dãy núi", "Approaching the range"),
        body: t(
          "Địa hình bạn đang thấy dựng từ số liệu độ cao thật, phủ ảnh vệ tinh Landsat chụp năm 1999–2000. Các vệt xám uốn khúc giữa núi là sông băng.",
          "This terrain is built from real elevation data, draped with Landsat images from 1999–2000. The grey ribbons winding between peaks are glaciers.",
        ),
        view: { type: "fly", lon: 86.9, lat: 27.95, height: 5500, range: 95_000, pitch: -28, heading: 10 },
        scene: { places: ["everest"] },
        sources: [{ name: "Terrain Tiles on AWS", url: "https://registry.opendata.aws/terrain-tiles/" }],
      },
      {
        title: t("8.848,86 mét", "8,848.86 metres"),
        body: t(
          "Đó là độ cao Nepal và Trung Quốc cùng công bố năm 2020. Đá trên đỉnh là đá vôi hình thành ở biển từ kỷ Ordovic: nơi cao nhất hành tinh từng là đáy biển.",
          "That is the height announced jointly by Nepal and China in 2020. The summit rock is limestone laid down in an Ordovician sea: the highest place on Earth was once a sea floor.",
        ),
        more: t(
          "Lưới địa hình trên quả cầu này làm tròn các đỉnh nhọn nên thấp hơn số đo thật vài chục mét trở lên. Vì vậy trang ghi độ cao khảo sát, không ghi số đọc từ lưới.",
          "The terrain grid used here rounds off sharp peaks and reads tens of metres or more too low. That is why this page shows the surveyed height, not a value read from the grid.",
        ),
        view: { type: "fly", lon: 86.925, lat: 27.988, height: 8300, range: 21_000, pitch: -16, heading: 20 },
        scene: { places: ["everest"] },
        check: {
          question: t("Đá trên đỉnh Everest hình thành ở đâu?", "Where did the rock on Everest's summit form?"),
          options: [
            t("Trong một núi lửa", "Inside a volcano"),
            t("Dưới đáy biển", "On a sea floor"),
            t("Ngay tại độ cao hiện nay", "At its present height"),
          ],
          answer: 1,
          explain: t(
            "Đá vôi này còn chứa hoá thạch sinh vật biển. Kiến tạo mảng đã nâng nó lên gần 9 km.",
            "This limestone still holds fossils of marine life. Plate tectonics lifted it nearly 9 km.",
          ),
        },
        sources: [EVEREST],
      },
      {
        title: t("Đặt Everest xuống rãnh sâu nhất", "Drop Everest into the deepest trench"),
        body: t(
          "Vực thẳm Challenger sâu khoảng 10.935 m. Nếu thả Everest xuống đây, đỉnh núi vẫn chìm dưới hơn 2 km nước.",
          "Challenger Deep is about 10,935 m deep. Drop Everest in and its summit would still sit under more than 2 km of water.",
        ),
        view: { type: "fly", lon: 142.59, lat: 11.37, range: 1_300_000, pitch: -48 },
        scene: { seafloor: true, exaggeration: 5, places: ["challenger-deep", "mariana-trench"] },
        sources: [NOAA_DEPTH, EVEREST],
      },
      {
        title: t("Ngọn núi vẫn đang lớn", "The mountain is still growing"),
        body: t(
          "Himalaya hiện vẫn cao thêm hơn 1 cm mỗi năm, trong khi băng, gió và sông không ngừng bào mòn nó. Độ cao của một ngọn núi là kết quả của cuộc giằng co ấy.",
          "The Himalaya still rises by more than 1 cm a year while ice, wind and rivers wear it down. A mountain's height is the outcome of that contest.",
        ),
        view: { type: "fly", lon: 86.5, lat: 28.3, height: 5000, range: 420_000, pitch: -38, heading: 0 },
        scene: { plates: true, places: ["everest"] },
        sources: [USGS_HIMALAYA],
      },
    ],
  },
  {
    id: "ringOfFire",
    name: t("Vành đai lửa Thái Bình Dương", "The Pacific Ring of Fire"),
    tagline: t(
      "Động đất, núi lửa và rãnh sâu cùng kể một câu chuyện",
      "Earthquakes, volcanoes and trenches telling one story",
    ),
    steps: [
      {
        title: t("Đường viền của một đại dương", "The rim of an ocean"),
        body: t(
          "Vỏ Trái Đất chia thành nhiều mảng. Quanh Thái Bình Dương, phần lớn ranh giới có màu đỏ: các mảng đang lao vào nhau. NOAA mô tả vành đai này dài gần 40.250 km với hơn 450 núi lửa.",
          "Earth's shell is broken into plates. Around the Pacific most boundaries are red: plates moving together. NOAA describes the belt as nearly 40,250 km long with more than 450 volcanoes.",
        ),
        view: { type: "globe", lon: -170, lat: 5 },
        scene: { plates: true, places: ["pacific"] },
        sources: [NOAA_FIRE, { name: "Bird (2003), PB2002", url: "https://github.com/fraxen/tectonicplates" }],
      },
      {
        title: t("125 năm động đất lớn", "125 years of great earthquakes"),
        body: t(
          "Mỗi chấm là một trận từ độ lớn 7,5 trở lên kể từ năm 1900. Trong 521 trận ấy, 78% nằm cách một đới hút chìm dưới 400 km. Xoay quả cầu: các chấm gần như tự vẽ ra ranh giới mảng.",
          "Each dot is an earthquake of magnitude 7.5 or more since 1900. Of those 521, 78% lie within 400 km of a subduction zone. Turn the globe: the dots almost draw the plate boundaries by themselves.",
        ),
        more: t(
          "Màu chấm là độ sâu. Càng xa rãnh biển về phía lục địa, động đất càng sâu, vì mảng chúi xuống nghiêng dần vào lòng đất. Tỉ lệ 78% do trang này tính từ danh mục USGS và bản đồ mảng PB2002.",
          "Colour shows depth. Away from the trench, towards the continent, earthquakes get deeper because the sinking plate slopes down into the mantle. The 78% figure is computed by this page from the USGS catalogue and the PB2002 plate map.",
        ),
        view: { type: "globe", lon: 160, lat: 8 },
        scene: { plates: true, quakes: { ...HISTORY, minMag: 7.5 } },
        check: {
          question: t("Màu của các chấm cho biết điều gì?", "What does the colour of the dots show?"),
          options: [
            t("Số người bị ảnh hưởng", "The number of people affected"),
            t("Năm xảy ra", "The year it happened"),
            t("Độ sâu của trận động đất", "How deep the earthquake was"),
          ],
          answer: 2,
          explain: t(
            "Cam là nông, vàng là trung bình, xanh là sâu trên 300 km. Cỡ chấm mới là độ lớn.",
            "Orange is shallow, yellow intermediate, blue deeper than 300 km. Dot size shows magnitude.",
          ),
        },
        sources: [COMCAT],
      },
      {
        title: t("Một mảng chúi xuống", "One plate dives"),
        body: t(
          "Ngoài khơi Nam Mỹ, đáy đại dương của mảng Nazca bị đẩy xuống dưới lục địa. Chỗ gập là rãnh biển; phần đất phía trên bị nâng lên thành dãy Andes. Năm 1960, tại đây xảy ra trận mạnh nhất từng ghi được: độ lớn 9,5.",
          "Off South America the ocean floor of the Nazca plate is pushed beneath the continent. The bend is a trench; the land above is lifted into the Andes. In 1960 the strongest earthquake ever recorded, magnitude 9.5, struck here.",
        ),
        view: { type: "fly", lon: -73, lat: -34, range: 3_000_000, pitch: -50, heading: 15 },
        scene: { seafloor: true, exaggeration: 12, plates: true, quakes: { ...HISTORY, minMag: 7.5 }, region: "westAmericas" },
        sources: [USGS_PLATES, COMCAT],
      },
      {
        title: t("Nhật Bản, 11 tháng 3 năm 2011", "Japan, 11 March 2011"),
        body: t(
          "Trận Tohoku có độ lớn 9,1, tâm ở độ sâu khoảng 29 km ngay phía tây rãnh Nhật Bản. Đáy biển dịch chuyển đột ngột đẩy cả cột nước phía trên và sinh ra sóng thần.",
          "The Tohoku earthquake measured magnitude 9.1, about 29 km deep, just west of the Japan Trench. The sudden shift of the sea floor pushed the water above it and raised a tsunami.",
        ),
        view: { type: "fly", lon: 142, lat: 38, range: 2_300_000, pitch: -58 },
        scene: { seafloor: true, exaggeration: 12, plates: true, quakes: { ...HISTORY, minMag: 7, from: 2000 }, region: "japan" },
        sources: [COMCAT],
      },
      {
        title: t("Hàng núi lửa phía sau rãnh biển", "The volcanoes behind the trench"),
        body: t(
          "Khi mảng chìm đủ sâu, nước thoát ra từ nó làm đá phía trên nóng chảy một phần, và macma tìm đường lên. Vì thế núi lửa xếp hàng song song với rãnh. Trong 1.612 núi lửa của NOAA, 67% cách một đới hút chìm dưới 400 km.",
          "Once the plate sinks deep enough, water released from it partly melts the rock above and magma works its way up. So volcanoes line up parallel to the trench. Of 1,612 volcanoes in NOAA's database, 67% lie within 400 km of a subduction zone.",
        ),
        view: { type: "fly", lon: 111, lat: -5, range: 3_600_000, pitch: -65 },
        scene: { plates: true, volcanoes: "all", places: ["sunda-trench"] },
        check: {
          question: t("Hawaii nằm giữa mảng, xa mọi ranh giới. Vì sao vẫn có núi lửa?", "Hawaii sits mid-plate, far from any boundary. Why does it have volcanoes?"),
          options: [
            t("Vì có một điểm nóng trong lòng đất bên dưới", "There is a hot spot in the mantle beneath it"),
            t("Vì ở đó có một rãnh biển chưa tìm ra", "There is an undiscovered trench there"),
            t("Vì nước biển ở đó ấm hơn", "The sea there is warmer"),
          ],
          answer: 0,
          explain: t(
            "Mảng Thái Bình Dương trôi qua một điểm nóng gần như đứng yên, để lại cả một chuỗi núi lửa nối đuôi nhau.",
            "The Pacific plate drifts over a nearly stationary hot spot, leaving a whole chain of volcanoes behind.",
          ),
        },
        sources: [NCEI, USGS_PLATES, USGS_HOTSPOTS],
      },
      {
        title: t("Bảy ngày vừa qua", "The past seven days"),
        body: t(
          "Đây là các trận từ độ lớn 2,5 mà USGS ghi nhận trong tuần này. Chưa ai dự báo được ngày giờ của một trận động đất; điều khoa học làm được là chỉ ra nơi nào có khả năng xảy ra và cần chuẩn bị.",
          "These are earthquakes of magnitude 2.5 and up recorded by USGS this week. Nobody can yet predict the date and time of an earthquake; what science can do is show where they are likely, and where to prepare.",
        ),
        more: t(
          "Mạng trạm dày ở Mỹ bắt được nhiều trận nhỏ hơn những vùng khác, nên số chấm ở đó trông nhiều hơn thực tế so với phần còn lại của thế giới.",
          "The dense station network in the United States catches more small earthquakes than elsewhere, so that region looks busier than it really is by comparison.",
        ),
        view: { type: "globe", lon: 150, lat: 5 },
        scene: { plates: true, quakes: { source: "live", window: "week", minMag: 2.5, from: 1900, to: 2025 } },
        sources: [{ name: "USGS — Real-time feeds", url: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/geojson.php" }],
      },
    ],
  },
  {
    id: "climate",
    name: t("Khí hậu Trái Đất", "Earth's climate"),
    tagline: t(
      "Từ hơi ấm của xích đạo đến băng biển đang co lại",
      "From equatorial warmth to shrinking sea ice",
    ),
    steps: [
      {
        title: t("Nắng không chia đều", "Sunlight is not shared equally"),
        body: t(
          "Đây là nhiệt độ mặt biển. Xích đạo nhận nắng gần như thẳng góc nên ấm nhất; càng về cực, nắng càng xiên và trải ra diện rộng hơn. Phần chênh lệch ấy là động cơ của gió và hải lưu.",
          "This is sea surface temperature. The equator gets nearly overhead sunlight and is warmest; towards the poles sunlight arrives at a slant and spreads out. That imbalance drives winds and ocean currents.",
        ),
        view: { type: "globe", lon: -150, lat: 5 },
        scene: { layer: "sst" },
        sources: [{ name: "GHRSST MUR · PO.DAAC", url: "https://podaac.jpl.nasa.gov/dataset/MUR25-JPL-L4-GLOB-v04.2" }],
      },
      {
        title: t("Vòng mưa quanh hành tinh", "A belt of rain"),
        body: t(
          "Không khí ấm và ẩm bốc lên gần xích đạo, nguội đi rồi trút mưa. Đây là lượng mưa của một ngày: tìm dải mưa đứt đoạn chạy quanh vùng nhiệt đới.",
          "Warm, moist air rises near the equator, cools and rains out. This is one day of rainfall: look for the broken band circling the tropics.",
        ),
        view: { type: "globe", lon: 110, lat: 5 },
        scene: { layer: "precipitation" },
        sources: [{ name: "NASA GPM IMERG", url: "https://gpm.nasa.gov/data/imerg" }],
      },
      {
        title: t("Hành tinh năm 1900", "The planet in 1900"),
        body: t(
          "Từ đây ta không xem nhiệt độ mà xem mức chênh so với trung bình 1951–1980. Xanh là lạnh hơn, đỏ là ấm hơn. Vùng để trống là nơi thời ấy chưa có đủ trạm đo.",
          "From here we look not at temperature but at the difference from the 1951–1980 average. Blue is colder, red is warmer. Blank areas had too few stations at the time.",
        ),
        view: { type: "globe", lon: 20, lat: 15 },
        scene: { layer: "gistemp", year: 1900 },
        sources: [GISTEMP],
      },
      {
        title: t("Rồi đến năm 2025", "Then 2025"),
        body: t(
          "Kéo thanh năm để đi giữa hai thời điểm. Trung bình 2016–2025 ấm hơn mốc 1951–1980 khoảng 1,02 °C. Theo NASA, phần lớn mức ấm lên từ cuối thế kỷ 19 do khí nhà kính và các hoạt động khác của con người.",
          "Drag the year slider to travel between the two. The 2016–2025 average was about 1.02 °C above the 1951–1980 baseline. NASA attributes most of the warming since the late nineteenth century to greenhouse gases and other human activities.",
        ),
        view: { type: "globe", lon: 40, lat: 25 },
        scene: { layer: "gistemp", year: 2025 },
        check: {
          question: t("Một nơi vẫn có mùa đông rất lạnh. Điều đó có bác bỏ sự ấm lên không?", "One place still has a bitterly cold winter. Does that disprove warming?"),
          options: [
            t("Có, vì trời vẫn lạnh", "Yes, because it is still cold"),
            t("Không, vì đây là trung bình cả năm, cả hành tinh", "No, this is an average over the year and the planet"),
          ],
          answer: 1,
          explain: t(
            "Thời tiết là chuyện một nơi, một lúc. Khí hậu là trung bình dài hạn: vẫn có ngày lạnh trong một thế giới ấm dần.",
            "Weather is one place at one moment. Climate is the long-term average: cold days still happen in a warming world.",
          ),
        },
        sources: [GISTEMP, EVIDENCE],
      },
      {
        title: t("Bắc Cực ấm nhanh hơn", "The Arctic warms faster"),
        body: t(
          "Nhìn từ Cực Bắc, màu đỏ đậm nhất. Trong 2016–2025, vùng trên 64°B ấm hơn mốc khoảng 2,59 °C, gấp hơn hai lần mức toàn cầu. Các nhà khoa học gọi hiện tượng này là khuếch đại Bắc Cực.",
          "Seen from the North Pole, the red is deepest. In 2016–2025 the area above 64°N was about 2.59 °C above the baseline, more than twice the global figure. Scientists call this Arctic amplification.",
        ),
        more: t(
          "Một nguyên nhân là băng tan để lộ mặt nước sẫm màu, vốn hấp thụ nhiều nắng hơn băng trắng; đại dương ấm lên lại làm tan thêm băng.",
          "One cause: melting ice exposes dark water, which absorbs more sunlight than white ice; the warmer ocean then melts more ice.",
        ),
        view: { type: "globe", lon: 20, lat: 78 },
        scene: { layer: "gistemp", year: 2025 },
        sources: [GISTEMP, AMPLIFICATION],
      },
      {
        title: t("Băng biển tháng Chín", "September sea ice"),
        body: t(
          "Mỗi tháng 9, băng biển Bắc Cực co về mức nhỏ nhất trong năm. Theo NASA, mức này đang giảm 12,2% mỗi thập niên so với trung bình 1981–2010. Kéo thanh năm để tự so sánh.",
          "Every September Arctic sea ice shrinks to its yearly minimum. NASA reports that minimum is falling by 12.2% per decade relative to the 1981–2010 average. Drag the year slider to compare for yourself.",
        ),
        view: { type: "globe", lon: -20, lat: 84 },
        scene: { layer: "seaIce", year: 2024 },
        check: {
          question: t("Năm sau có nhiều băng hơn năm trước. Xu hướng giảm đã dừng chưa?", "One year has more ice than the last. Has the decline stopped?"),
          options: [
            t("Chưa thể kết luận từ hai năm", "Two years cannot tell you that"),
            t("Rồi, băng đã hồi phục", "Yes, the ice has recovered"),
          ],
          answer: 0,
          explain: t(
            "Thời tiết làm từng năm dao động lên xuống. Xu hướng chỉ lộ ra khi nhìn cả chuỗi nhiều chục năm.",
            "Weather makes individual years jump up and down. A trend only shows over decades of data.",
          ),
        },
        sources: [SEA_ICE],
      },
    ],
  },
  {
    id: "seafloor",
    name: t("Đáy đại dương khi tháo cạn nước", "The ocean floor, drained"),
    tagline: t(
      "Nơi vỏ Trái Đất sinh ra, trôi đi rồi chìm trở lại",
      "Where Earth's crust is born, drifts and sinks again",
    ),
    steps: [
      {
        title: t("Tháo hết nước ra", "Pull the plug"),
        body: t(
          "Đại dương phủ hơn 70% bề mặt hành tinh và sâu trung bình khoảng 3.682 m. Bỏ lớp nước đi, bên dưới không phải một lòng chảo phẳng mà là núi, vực và đồng bằng.",
          "The ocean covers more than 70% of the planet and averages about 3,682 m deep. Take the water away and the floor is no flat basin but a land of mountains, chasms and plains.",
        ),
        more: t(
          "Toàn bộ đáy biển đã được vẽ bằng dữ liệu vệ tinh, nhưng chỉ ở mức khái quát. Theo NOAA, tới tháng 4/2026 mới có 28,7% được đo chi tiết bằng sonar đa tia. Độ cao trên quả cầu ở đây được phóng đại để dễ nhìn.",
          "The whole sea floor has been charted from satellite data, but only in outline. According to NOAA, by April 2026 just 28.7% had been mapped in detail with multibeam sonar. Relief on this globe is exaggerated so you can see it.",
        ),
        view: { type: "globe", lon: -35, lat: 10 },
        scene: { seafloor: true, exaggeration: 12, places: ["atlantic"] },
        sources: [NOAA_WATER, NOAA_DEPTH, NOAA_EXPLORED],
      },
      {
        title: t("Dãy núi dài nhất Trái Đất", "The longest mountains on Earth"),
        body: t(
          "Đường gờ chạy giữa Đại Tây Dương là một đoạn của hệ sống núi dài gần 65.000 km, hơn 90% nằm dưới nước sâu. Tại đây hai mảng tách nhau, đá nóng chảy trồi lên và thành đáy biển mới.",
          "The ridge down the middle of the Atlantic is part of a system nearly 65,000 km long, more than 90% of it in deep water. Here two plates part, molten rock rises and becomes new sea floor.",
        ),
        view: { type: "fly", lon: -36, lat: 27, range: 5_500_000, pitch: -65 },
        scene: { seafloor: true, exaggeration: 12, plates: true, places: ["mid-atlantic-ridge"] },
        check: {
          question: t("Càng xa sống núi, đá đáy biển thay đổi thế nào?", "How does sea-floor rock change away from the ridge?"),
          options: [
            t("Càng già", "It gets older"),
            t("Càng trẻ", "It gets younger"),
            t("Tuổi như nhau ở mọi nơi", "Its age is the same everywhere"),
          ],
          answer: 0,
          explain: t(
            "Đá sinh ra ở sống núi rồi bị đẩy dần sang hai bên, nên càng xa càng già. Đây là một trong những bằng chứng cho thấy đáy biển đang tách giãn.",
            "Rock forms at the ridge and is carried away to both sides, so it ages with distance. This is one of the clues that revealed sea-floor spreading.",
          ),
        },
        sources: [NOAA_RIDGE, USGS_SPREADING],
      },
      {
        title: t("Iceland, nơi sống núi nhô lên", "Iceland, where the ridge surfaces"),
        body: t(
          "Iceland nằm vắt ngang sống núi giữa Đại Tây Dương, nên ranh giới hai mảng chạy ngay trên đất liền. Hai bên sống núi tách nhau trung bình khoảng 2,5 cm mỗi năm, tức 25 km sau một triệu năm.",
          "Iceland straddles the Mid-Atlantic Ridge, so the plate boundary runs across dry land. The two sides of the ridge part by about 2.5 cm a year on average, or 25 km in a million years.",
        ),
        view: { type: "fly", lon: -18.8, lat: 63.5, range: 1_700_000, pitch: -55 },
        scene: { seafloor: true, exaggeration: 5, plates: true, places: ["iceland"] },
        sources: [USGS_PLATES],
      },
      {
        title: t("Vệt núi lửa giữa Thái Bình Dương", "A volcanic trail across the Pacific"),
        body: t(
          "Hawaii cách ranh giới mảng gần nhất hơn 3.200 km. Mảng Thái Bình Dương trôi qua một điểm nóng, để lại cả chuỗi núi lửa. Đá lộ ra trên đảo Kauai già tới 5,5 triệu năm, trên Đảo Lớn chưa tới 0,7 triệu năm.",
          "Hawaii lies more than 3,200 km from the nearest plate boundary. The Pacific plate drifts over a hot spot and leaves a chain of volcanoes behind. Exposed rock on Kauai is up to 5.5 million years old; on the Big Island, under 0.7 million.",
        ),
        view: { type: "fly", lon: -166, lat: 25, range: 4_600_000, pitch: -65, heading: 0 },
        scene: { seafloor: true, exaggeration: 12, places: ["hawaii-chain"] },
        sources: [USGS_HOTSPOTS],
      },
      {
        title: t("Ngọn núi giấu mình dưới nước", "A mountain hidden by water"),
        body: t(
          "Mauna Kea chỉ cao 4.207 m so với mực nước biển. Nhưng đo từ chân núi dưới đáy đại dương lên đỉnh thì hơn 10.210 m, vượt cả con số 8.848,86 m của Everest.",
          "Mauna Kea stands just 4,207 m above sea level. Measured from its base on the ocean floor to its peak, it is more than 10,210 m, beating Everest's 8,848.86 m.",
        ),
        more: t(
          "Hai con số trả lời hai câu hỏi khác nhau. Everest vẫn là nơi cao nhất so với mực nước biển; Mauna Kea thắng khi đo từ chân núi dưới đáy đại dương.",
          "The two figures answer different questions. Everest is still the highest point above sea level; Mauna Kea wins when measured from its foot on the ocean floor.",
        ),
        view: { type: "fly", lon: -155.5, lat: 19.9, range: 750_000, pitch: -32, heading: 215 },
        scene: { seafloor: true, exaggeration: 5, places: ["mauna-kea"] },
        sources: [
          { name: "NOAA — What is the highest point on Earth?", url: "https://oceanservice.noaa.gov/facts/highestpoint.html" },
          wiki("Mauna Kea", "Mauna_Kea"),
        ],
      },
      {
        title: t("Nơi đáy biển chìm trở lại", "Where the sea floor sinks again"),
        body: t(
          "Rãnh Tonga sâu khoảng 10.800 m, chỉ sau rãnh Mariana. Tại đây mảng Thái Bình Dương chúi về phía tây và chìm xuống. Vỏ mới sinh ở sống núi, vỏ cũ mất đi ở rãnh, nên Trái Đất không phình to ra.",
          "The Tonga Trench is about 10,800 m deep, second only to the Mariana. Here the Pacific plate dives westward and sinks. Crust is made at ridges and lost in trenches, so Earth does not swell.",
        ),
        view: { type: "fly", lon: -174.5, lat: -22, range: 2_400_000, pitch: -50, heading: 0 },
        scene: { seafloor: true, exaggeration: 12, plates: true, places: ["tonga-trench"] },
        check: {
          question: t("Vì sao đá đáy đại dương trẻ hơn nhiều so với đá lục địa?", "Why is ocean-floor rock much younger than continental rock?"),
          options: [
            t("Vì nước biển bào mòn hết đá già", "Sea water wears the old rock away"),
            t("Vì đại dương mới có nước gần đây", "The oceans filled only recently"),
            t("Vì nó liên tục được tái chế", "It is constantly recycled"),
          ],
          answer: 2,
          explain: t(
            "Vỏ đại dương sinh ra ở sống núi rồi chìm lại vào lòng đất ở các rãnh, nên phần già nhất cứ mất dần.",
            "Oceanic crust forms at ridges and sinks back into the Earth at trenches, so the oldest parts keep disappearing.",
          ),
        },
        sources: [wiki("Tonga Trench", "Tonga_Trench"), USGS_PLATES, USGS_SPREADING],
      },
    ],
  },
  {
    id: "vietnam",
    name: t("Việt Nam từ núi ra biển", "Viet Nam, from peaks to sea"),
    tagline: t(
      "Từ nóc nhà Đông Dương tới những rạn san hô ngoài khơi",
      "From the roof of Indochina to coral reefs far offshore",
    ),
    steps: [
      {
        title: t("Dải đất hình chữ S", "A country shaped like an S"),
        body: t(
          "Từ bắc xuống nam dài khoảng 1.650 km, nhưng chỗ hẹp nhất chỉ rộng chừng 50 km. Dãy Trường Sơn chạy dọc biên giới phía tây, phía đông là hơn 3.000 km bờ biển.",
          "It runs about 1,650 km from north to south, yet is only some 50 km wide at its narrowest. The Trường Sơn (Annamite) Range follows the western border; to the east lie more than 3,000 km of coast.",
        ),
        view: { type: "fly", lon: 108, lat: 15.8, range: 3_300_000 },
        scene: { borders: true, places: ["fansipan", "ha-long", "phong-nha", "mekong-delta", "hoang-sa", "truong-sa"] },
        sources: [wiki("Geography of Vietnam", "Geography_of_Vietnam")],
      },
      {
        title: t("Fansipan, 3.147,3 mét", "Fansipan, 3,147.3 metres"),
        body: t(
          "Đỉnh cao nhất Việt Nam và cả bán đảo Đông Dương nằm trên dãy Hoàng Liên Sơn. Con số đo năm 1909 là 3.143 m; lần đo lại công bố năm 2019 nâng thành 3.147,3 m.",
          "The highest peak in Viet Nam and on the Indochinese peninsula stands in the Hoàng Liên Sơn range. It was measured at 3,143 m in 1909; a new survey published in 2019 raised that to 3,147.3 m.",
        ),
        view: { type: "fly", lon: 103.775, lat: 22.303, height: 2600, range: 30_000, pitch: -20, heading: 300 },
        scene: { places: ["fansipan"] },
        sources: [wiki("Fansipan", "Fansipan")],
      },
      {
        title: t("Hạ Long, núi đá vôi ngập biển", "Hạ Long, karst drowned by the sea"),
        body: t(
          "Vùng di sản Hạ Long – Cát Bà có 1.133 đảo lớn nhỏ. Chúng vốn là những tháp đá vôi bị mưa nhiệt đới bào thành hình, rồi biển tràn vào vây quanh chân núi.",
          "The Hạ Long – Cát Bà heritage site holds 1,133 islands and islets. They began as limestone towers carved in a wet tropical climate, until the sea came in around their feet.",
        ),
        view: { type: "fly", lon: 107.12, lat: 20.82, range: 75_000, pitch: -42, heading: 0 },
        scene: { places: ["ha-long"] },
        check: {
          question: t("Các đảo ở Hạ Long hình thành thế nào?", "How did the islands of Hạ Long form?"),
          options: [
            t("Núi lửa phun lên từ đáy vịnh", "Volcanoes erupted from the bay floor"),
            t("San hô mọc cao dần lên khỏi mặt nước", "Coral grew up above the water"),
            t("Núi đá vôi bị bào mòn rồi bị biển tràn vào", "Limestone hills were eroded, then flooded by the sea"),
          ],
          answer: 2,
          explain: t(
            "Đó là địa hình karst. Nước hoà tan dần đá vôi, để lại những ngọn tháp đứng riêng lẻ; nước biển dâng biến chúng thành đảo.",
            "This is karst. Water slowly dissolves limestone and leaves isolated towers; the rising sea turned them into islands.",
          ),
        },
        sources: [
          { name: "UNESCO — Hạ Long Bay – Cát Bà Archipelago", url: "https://whc.unesco.org/en/list/672" },
          wiki("Hạ Long Bay", "H%E1%BA%A1_Long_Bay"),
        ],
      },
      {
        title: t("Phong Nha, thế giới trong lòng núi", "Phong Nha, a world inside the hills"),
        body: t(
          "Khối đá vôi này bắt đầu hình thành khoảng 400 triệu năm trước. Bên trong là Sơn Đoòng, được xem là hang lớn nhất thế giới: khoang chính dài hơn 5 km, cao 200 m, rộng 150 m. Từ trên cao, bạn chỉ thấy rừng và đá.",
          "This limestone began to form about 400 million years ago. Inside it lies Sơn Đoòng, considered the largest cave in the world: its main chamber is more than 5 km long, 200 m high and 150 m wide. From above you see only forest and rock.",
        ),
        view: { type: "fly", lon: 106.2, lat: 17.52, range: 60_000, pitch: -38, heading: 240 },
        scene: { places: ["phong-nha"] },
        sources: [
          wiki("Phong Nha – Kẻ Bàng", "Phong_Nha-K%E1%BA%BB_B%C3%A0ng_National_Park"),
          { name: "UNESCO — Phong Nha – Kẻ Bàng", url: "https://whc.unesco.org/en/list/951" },
        ],
      },
      {
        title: t("Đồng bằng do sông bồi nên", "A plain built by a river"),
        body: t(
          "Sông Mê Kông mang phù sa ra biển và bồi dần thành đồng bằng rộng hơn 40.000 km². Một nghiên cứu năm 2019 ước tính nơi đây chỉ cao trung bình 0,82 m so với mực nước biển.",
          "The Mekong carries sediment to the sea and has built a delta of more than 40,000 km². A 2019 study put its average height at only 0.82 m above sea level.",
        ),
        more: t(
          "Phù sa bồi đất cao lên và lấn ra biển; xói lở bờ và nước biển dâng thì lấy đất đi. Đập thượng nguồn và khai thác cát làm lượng phù sa giảm, nên thế cân bằng ấy đang lệch.",
          "Sediment raises the land and pushes it seaward; coastal erosion and rising seas take it back. Upstream dams and sand mining have cut the supply, tipping that balance.",
        ),
        view: { type: "fly", lon: 105.75, lat: 10.15, range: 330_000, pitch: -65, heading: 0 },
        scene: { places: ["mekong-delta", "phu-quoc"] },
        check: {
          question: t("Vì sao nước biển dâng ít thôi cũng đáng lo với vùng này?", "Why does even a small sea-level rise matter here?"),
          options: [
            t("Vì đất rất thấp và phẳng", "The land is very low and flat"),
            t("Vì nơi đây có nhiều núi lửa", "The area has many volcanoes"),
          ],
          answer: 0,
          explain: t(
            "Cũng theo nghiên cứu ấy, khoảng 75% đồng bằng thấp hơn 1 m. Đất phẳng nên nước mặn dễ lấn sâu vào trong.",
            "The same study found about 75% of the delta lies below 1 m. On flat land, salt water can reach far inland.",
          ),
        },
        sources: [wiki("Mekong Delta", "Mekong_Delta")],
      },
      {
        title: t("Hoàng Sa, Trường Sa giữa Biển Đông", "Hoàng Sa and Trường Sa in the East Sea"),
        body: t(
          "Ra khơi, đáy biển hạ từ thềm lục địa xuống lòng chảo sâu. Quần đảo Hoàng Sa và Trường Sa của Việt Nam gồm nhiều đảo san hô, cồn cát và rạn vòng nhô lên giữa vùng nước ấy.",
          "Offshore, the sea floor drops from the continental shelf to a deep basin. Viet Nam's Hoàng Sa and Trường Sa archipelagos are made of coral islands, sandbanks and atolls rising amid those waters.",
        ),
        view: { type: "fly", lon: 112.3, lat: 12.8, range: 2_500_000, pitch: -70, heading: 0 },
        scene: { seafloor: true, exaggeration: 12, places: ["hoang-sa", "truong-sa", "east-sea"] },
        sources: [
          wiki("Biển Đông", "Bi%E1%BB%83n_%C4%90%C3%B4ng", "vi"),
          wiki("Quần đảo Hoàng Sa", "Qu%E1%BA%A7n_%C4%91%E1%BA%A3o_Ho%C3%A0ng_Sa", "vi"),
          wiki("Quần đảo Trường Sa", "Qu%E1%BA%A7n_%C4%91%E1%BA%A3o_Tr%C6%B0%E1%BB%9Dng_Sa", "vi"),
        ],
      },
    ],
  },
  {
    id: "islands",
    name: t("Biển đảo Việt Nam", "The islands of Viet Nam"),
    tagline: t("Đảo đá, đảo núi lửa và đảo san hô", "Islands of rock, lava and coral"),
    steps: [
      {
        title: t("Ba kiểu đảo", "Three kinds of island"),
        body: t(
          "Đảo ngoài khơi Việt Nam không sinh ra theo cùng một cách. Có đảo là phần nhô cao của đất liền bị biển vây quanh, có đảo do núi lửa dựng lên, có đảo do san hô xây nên.",
          "The islands off Viet Nam were not all made the same way. Some are high ground of the mainland, now ringed by sea; some were raised by volcanoes; some were built by coral.",
        ),
        view: { type: "fly", lon: 109.5, lat: 13, range: 2_600_000 },
        scene: { borders: true, places: ["phu-quoc", "con-dao", "ly-son", "hoang-sa", "truong-sa", "east-sea"] },
        sources: [
          wiki("Island", "Island"),
          wiki("Coral island", "Coral_island"),
        ],
      },
      {
        title: t("Phú Quốc, khi vịnh là đất liền", "Phú Quốc, when the gulf was land"),
        body: t(
          "Vịnh Thái Lan rất nông: sâu trung bình 58 m, chỗ sâu nhất 85 m. Cách đây hơn 20.000 năm, băng giữ lại nhiều nước tới mức biển thấp hơn nay khoảng 120 m, nên nước biển rút hết khỏi vịnh. Nơi ấy khi đó là vùng đất thấp có sông và một hồ nước ngọt lớn, còn Phú Quốc chưa phải là đảo.",
          "The Gulf of Thailand is very shallow: 58 m deep on average and 85 m at most. More than 20,000 years ago, ice locked up so much water that the sea stood about 120 m lower. The sea drained out of the gulf, leaving low land with rivers and a large freshwater lake, and Phú Quốc was not yet an island.",
        ),
        view: { type: "fly", lon: 104.1, lat: 10.2, range: 190_000, pitch: -60, heading: 0 },
        scene: { places: ["phu-quoc"] },
        check: {
          question: t("Điều gì biến Phú Quốc thành đảo?", "What turned Phú Quốc into an island?"),
          options: [
            t("Băng tan, biển dâng ngập vùng đất thấp quanh nó", "Ice melted and the sea flooded the low land around it"),
            t("San hô mọc cao dần từ đáy vịnh", "Coral grew up from the gulf floor"),
            t("Hòn đảo trôi ra xa đất liền", "The island drifted away from the mainland"),
          ],
          answer: 0,
          explain: t(
            "Đáy vịnh chỗ sâu nhất chỉ 85 m, còn biển từng thấp hơn nay khoảng 120 m. Nước dâng trở lại, chỉ những vùng cao còn nhô khỏi mặt nước.",
            "The gulf is 85 m deep at most, while the sea once stood about 120 m lower. As the water returned, only the high ground stayed above it.",
          ),
        },
        sources: [wiki("Gulf of Thailand", "Gulf_of_Thailand"), wiki("Phú Quốc", "Ph%C3%BA_Qu%E1%BB%91c", "vi")],
      },
      {
        title: t("Côn Đảo, sống núi granit", "Côn Đảo, a granite spine"),
        body: t(
          "Đảo lớn Côn Sơn có những dãy núi đá granit chạy từ tây nam lên đông bắc, che gió cho các vịnh ở hai bên. Vùng biển quanh quần đảo là nơi có nhiều rùa biển nhất Việt Nam.",
          "Granite ridges run from southwest to northeast across Côn Sơn, the main island, sheltering the bays on either side. The surrounding waters hold more sea turtles than anywhere else in Viet Nam.",
        ),
        view: { type: "fly", lon: 106.61, lat: 8.69, range: 42_000, pitch: -45, heading: 330 },
        scene: { places: ["con-dao"] },
        sources: [wiki("Côn Đảo", "C%C3%B4n_%C4%90%E1%BA%A3o", "vi")],
      },
      {
        title: t("Lý Sơn, đảo núi lửa", "Lý Sơn, a volcanic island"),
        body: t(
          "Lý Sơn nằm ngoài khơi Quảng Ngãi, rộng chừng 10 km² và do núi lửa dựng nên. Các miệng núi lửa đã tắt vẫn còn thấy rõ trên đảo; lớn nhất là miệng Thới Lới.",
          "Lý Sơn lies off Quảng Ngãi, covers about 10 km² and was built by volcanoes. Extinct craters still stand out on the island; the largest is Thới Lới.",
        ),
        view: { type: "fly", lon: 109.12, lat: 15.383, range: 17_000, pitch: -48, heading: 0 },
        scene: { places: ["ly-son"] },
        sources: [
          wiki("Lý Sơn", "L%C3%BD_S%C6%A1n", "vi"),
          wiki("Lý Sơn (English)", "L%C3%BD_S%C6%A1n_district"),
        ],
      },
      {
        title: t("Hoàng Sa, vòng san hô giữa biển sâu", "Hoàng Sa, coral rings in deep water"),
        body: t(
          "Quần đảo Hoàng Sa của Việt Nam có hơn 30 đảo san hô, cồn cát, rạn và bãi ngầm, trong đó nhiều rạn khép thành vòng. Màu ngọc lam là nước nông trên cát và san hô; phần sẫm bên trong vòng là vụng nước sâu hơn.",
          "Viet Nam's Hoàng Sa archipelago has more than 30 coral islands, sandbanks, reefs and shoals, and many of the reefs form rings. Turquoise marks shallow water over sand and coral; the darker centre of a ring is a deeper lagoon.",
        ),
        more: t(
          "Charles Darwin giải thích rạn vòng như sau: san hô mọc viền quanh một đảo núi lửa, đảo lún dần xuống biển còn san hô tiếp tục mọc lên, cuối cùng chỉ còn chiếc vòng. Vụng nước ở giữa không phải là miệng núi lửa. Có mô hình khác cho rằng nhiều vòng san hô mọc trên nền đá vôi từng bị nước mưa hoà tan, lõm ở giữa.",
          "Charles Darwin explained ring reefs this way: coral fringes a volcanic island, the island slowly sinks while the coral keeps growing upward, and in the end only the ring remains. The lagoon in the middle is not the volcano's crater. Another model holds that many rings grew on limestone that rainwater had dissolved into a saucer shape.",
        ),
        view: { type: "fly", lon: 111.68, lat: 16.38, range: 105_000, pitch: -75, heading: 0 },
        scene: { places: ["hoang-sa"] },
        check: {
          question: t("Phần sẫm màu ở giữa vòng san hô là gì?", "What is the dark centre of a coral ring?"),
          options: [
            t("Miệng núi lửa đang hoạt động", "The crater of an active volcano"),
            t("Vụng nước sâu hơn vành san hô", "A lagoon deeper than the coral rim"),
            t("Rừng trên đảo", "Forest on the island"),
          ],
          answer: 1,
          explain: t(
            "Nước càng sâu, ánh sáng dội lại càng ít nên màu càng sẫm. Vành san hô nông nên sáng màu ngọc lam.",
            "The deeper the water, the less light comes back, so it looks darker. The shallow coral rim shines turquoise.",
          ),
        },
        sources: [
          wiki("Quần đảo Hoàng Sa", "Qu%E1%BA%A7n_%C4%91%E1%BA%A3o_Ho%C3%A0ng_Sa", "vi"),
          { name: "NOAA — How do coral reefs form?", url: "https://oceanservice.noaa.gov/education/tutorial_corals/coral04_reefs.html" },
          wiki("Atoll", "Atoll"),
          {
            name: "NASA — How to Interpret a Satellite Image",
            url: "https://science.nasa.gov/earth/earth-observatory/how-to-interpret-a-satellite-image/",
          },
        ],
      },
      {
        title: t("Trường Sa, đất ít biển nhiều", "Trường Sa, little land and much sea"),
        body: t(
          "Quần đảo Trường Sa của Việt Nam trải từ khoảng 6° tới 12° vĩ bắc. Phần lớn là rạn san hô ngập khi thuỷ triều lên, đất nổi tự nhiên rất ít. Đa số đảo ở đây là phần nhô cao của các rạn vòng.",
          "Viet Nam's Trường Sa archipelago stretches from about 6° to 12° north. Most of it is reef that is covered at high tide, with very little natural dry land. Most of its islands are the high parts of ring-shaped reefs.",
        ),
        view: { type: "fly", lon: 113.8, lat: 9.8, range: 520_000 },
        scene: { places: ["truong-sa"] },
        sources: [
          wiki("Quần đảo Trường Sa", "Qu%E1%BA%A7n_%C4%91%E1%BA%A3o_Tr%C6%B0%E1%BB%9Dng_Sa", "vi"),
        ],
      },
    ],
  },
  {
    id: "deserts",
    name: t("Vì sao có hoang mạc", "Why deserts exist"),
    tagline: t(
      "Gió, núi, dòng biển lạnh và cả con người",
      "Winds, mountains, cold currents and people",
    ),
    steps: [
      {
        title: t("Hai vành đai khô", "Two dry belts"),
        body: t(
          "Nhìn dải màu cát vắt qua Bắc Phi và Ả Rập. Không khí nóng bốc lên ở xích đạo, trút hết mưa xuống rừng nhiệt đới, rồi khô ráo hạ xuống quanh vĩ tuyến 30° ở cả hai bán cầu.",
          "Look at the sand-coloured band across North Africa and Arabia. Hot air rises at the equator, drops its rain on the tropical forests, then sinks, dry, around 30° in both hemispheres.",
        ),
        view: { type: "globe", lon: 22, lat: 12 },
        scene: { places: ["sahara", "rub-al-khali", "namib"] },
        check: {
          question: t("Xích đạo nóng quanh năm. Vì sao các hoang mạc lớn không nằm ở đó?", "The equator is hot all year. Why are the great deserts not there?"),
          options: [
            t("Vì ở đó không khí bốc lên và gây mưa", "Air rises there and brings rain"),
            t("Vì ở đó không có cát", "There is no sand there"),
            t("Vì ở đó ít nắng hơn", "It gets less sunlight"),
          ],
          answer: 0,
          explain: t(
            "Hoang mạc là chuyện thiếu mưa, không phải chuyện nóng. Không khí bốc lên thì nguội và mưa; không khí hạ xuống thì ấm lên và khô.",
            "Deserts are about missing rain, not heat. Rising air cools and rains out; sinking air warms and dries.",
          ),
        },
        sources: [DESERT_AIR],
      },
      {
        title: t("Sahara từng xanh", "The Sahara was once green"),
        body: t(
          "Đây là hoang mạc nóng lớn nhất thế giới. Nhưng bắt đầu từ khoảng 14.500 năm trước, trong nhiều nghìn năm, phần lớn nơi này có cỏ, cây và hồ. Trục Trái Đất đổi độ nghiêng đã góp phần làm gió mùa châu Phi mạnh lên.",
          "This is the largest hot desert in the world. Yet for thousands of years, starting about 14,500 years ago, much of it held grass, trees and lakes. Changes in the tilt of Earth's axis helped strengthen the African monsoon.",
        ),
        view: { type: "fly", lon: 12.6, lat: 22, range: 5_200_000 },
        scene: { places: ["sahara"] },
        sources: [wiki("Sahara", "Sahara"), wiki("African humid period", "African_humid_period")],
      },
      {
        title: t("Atacama, bị chặn từ hai phía", "Atacama, blocked on both sides"),
        body: t(
          "Dãy Andes chặn hơi ẩm từ phía đông, dãy núi ven biển Chile chặn từ phía tây, còn dòng hải lưu Humboldt lạnh giữ không khí ổn định, khó thành mưa. Có nơi ở đây chỉ nhận 1–3 mm mưa mỗi năm.",
          "The Andes block moisture from the east, Chile's coastal range blocks it from the west, and the cold Humboldt Current keeps the air too stable for rain. Some spots here get just 1–3 mm a year.",
        ),
        view: { type: "fly", lon: -69.3, lat: -23.5, range: 2_600_000, pitch: -50, heading: 10 },
        scene: { places: ["atacama"] },
        sources: [wiki("Atacama Desert", "Atacama_Desert"), DESERT_TYPES],
      },
      {
        title: t("Namib sống nhờ sương", "The Namib lives on fog"),
        body: t(
          "Cồn cát chạy tới sát Đại Tây Dương, có cồn cao 300 m. Dòng Benguela lạnh dọc bờ góp phần làm nơi này gần như không mưa, nhưng sương sớm từ biển tràn vào đủ nuôi cây cỏ và những loài bọ biết hứng nước.",
          "Dunes, some 300 m high, run right down to the Atlantic. The cold Benguela Current helps keep rain away, but morning fog rolling in from the sea sustains plants and beetles that harvest its droplets.",
        ),
        view: { type: "fly", lon: 15.55, lat: -24.75, range: 190_000, pitch: -42, heading: 10 },
        scene: { places: ["namib"] },
        sources: [wiki("Namib", "Namib"), DESERT_TYPES],
      },
      {
        title: t("Taklamakan, sau bức tường núi", "Taklamakan, behind a wall of mountains"),
        body: t(
          "Hơi ẩm từ phía nam muốn tới đây phải vượt Himalaya. Lên cao, không khí nguội đi và trút mưa xuống sườn đón gió; sang bên kia thì đã khô. Mùa đông ở biển cát này có khi lạnh dưới −20 °C.",
          "Moisture from the south must cross the Himalaya to get here. As air climbs it cools and drops its rain on the windward side; beyond, it arrives dry. Winters in this sand sea can fall below −20 °C.",
        ),
        view: { type: "fly", lon: 83, lat: 36.5, range: 2_600_000, pitch: -48, heading: 0 },
        scene: { places: ["taklamakan", "everest"] },
        check: {
          question: t("Vùng khô phía sau dãy núi cao gọi là gì?", "What do we call the dry area behind a high range?"),
          options: [
            t("Vùng nước trồi", "An upwelling zone"),
            t("Vùng bóng mưa", "A rain shadow"),
            t("Vành đai lửa", "A ring of fire"),
          ],
          answer: 1,
          explain: t(
            "Dãy núi che mưa như vật cản che nắng: sườn đón gió ẩm ướt, sườn khuất gió khô hạn.",
            "A range blocks rain much as an object blocks light: the windward side is wet, the sheltered side dry.",
          ),
        },
        sources: [wiki("Taklamakan Desert", "Taklamakan_Desert"), DESERT_TYPES],
      },
      {
        title: t("Aral, khô cạn vì con người", "Aral, dried out by people"),
        body: t(
          "Đây từng là hồ lớn thứ tư thế giới. Từ thập niên 1960, nước hai con sông đổ vào hồ bị lấy đi tưới bông và hoa màu. Kéo vạch để so ngày 20/8 của năm 2000 và năm 2024.",
          "This was once the fourth-largest lake in the world. From the 1960s its two feeder rivers were diverted to water cotton and other crops. Drag the divider to compare 20 August in 2000 and in 2024.",
        ),
        more: t(
          "Năm 2005, Kazakhstan xây xong đập giữ nước cho phần phía bắc; mực nước ở đó dâng lại và nghề cá hồi phục. Phần phía nam thì nhận được ít nước hơn.",
          "In 2005 Kazakhstan finished a dam that holds water in the northern part; levels there rose again and fishing recovered. The southern part receives less water as a result.",
        ),
        view: { type: "fly", lon: 59.7, lat: 45, range: 900_000 },
        scene: { compare: "aral" },
        sources: [
          {
            name: "NASA — Aral Sea",
            url: "https://science.nasa.gov/earth/earth-observatory/world-of-change/aral-sea/",
          },
        ],
      },
    ],
  },
];

export const getJourney = (id: string | null): Journey | null =>
  JOURNEYS.find((j) => j.id === id) ?? null;

/** Ảnh nhỏ trên thẻ, chụp từ chính quả cầu: `scripts/earth/shoot-journeys.mjs`. */
export const journeyThumb = (id: JourneyId) => `/data/earth-explorer/journeys/${id}.webp`;

/**
 * Hành trình có ghé một địa điểm, kèm chặng nói kỹ nhất về nó (chặng nêu ít địa
 * điểm nhất); chặng mở đầu gọi tên cả chục nơi thì không tính là ghé.
 */
export function journeysAt(placeId: string): { journey: Journey; step: number }[] {
  return JOURNEYS.flatMap((journey) => {
    let best = { step: -1, others: 4 };
    journey.steps.forEach(({ scene }, step) => {
      const places = scene.places ?? [];
      if (places.includes(placeId) && places.length < best.others) best = { step, others: places.length };
    });
    return best.step < 0 ? [] : [{ journey, step: best.step }];
  });
}

export const stepScene = (step: JourneyStep): Scene => ({
  ...BASE_SCENE,
  // Lớp phủ kín mặt cầu mà không có ranh giới thì không biết đang nhìn đâu.
  borders: PALE_LAYERS.some((id) => id === step.scene.layer),
  ...step.scene,
});
