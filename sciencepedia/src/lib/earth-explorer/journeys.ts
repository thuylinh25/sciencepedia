import type { Text } from "./layers";
import { BASE_SCENE, PALE_LAYERS, type Scene } from "./scene";

/**
 * Ba hành trình có dẫn. Mỗi bước = một cảnh + một góc camera + vài câu; người
 * xem vẫn xoay, phóng, bấm được suốt hành trình. Số liệu tính từ chính dữ liệu
 * đóng gói (tỉ lệ động đất, dị thường nhiệt độ) được `journeys.test.ts` tính
 * lại từ tệp gốc — sửa dữ liệu mà quên sửa lời thì test đỏ.
 */

export type JourneyId = "everest" | "ringOfFire" | "climate";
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
];

export const getJourney = (id: string | null): Journey | null =>
  JOURNEYS.find((j) => j.id === id) ?? null;

export const stepScene = (step: JourneyStep): Scene => ({
  ...BASE_SCENE,
  // Lớp phủ kín mặt cầu mà không có ranh giới thì không biết đang nhìn đâu.
  borders: PALE_LAYERS.some((id) => id === step.scene.layer),
  ...step.scene,
});
