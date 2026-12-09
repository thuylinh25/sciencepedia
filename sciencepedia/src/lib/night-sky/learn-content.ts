import { findCatalogEntry } from "./catalog";
import { LEARN_STARS } from "./learn-stars-data";

/**
 * Nội dung lộ trình "Học chòm sao" (PR-G, Phương án A đã duyệt
 * 2026-12-08): 12 bài chòm sao / 14 chòm + 1 bài mở đầu định hướng.
 *
 * Ba lớp nội dung, ba mức tin cậy — giữ tách bạch như mọi nơi khác
 * trong danh mục trời của Sciencepedia:
 *
 * - **Đoạn kể** (`CONSTELLATION_STORIES`): viết biên tập MỚI song ngữ
 *   cho đúng 14 chòm của lộ trình (trước PR này danh mục có 0/88 đoạn
 *   kể cho chòm sao — theo chủ đích không bịa). Kể lại thần thoại
 *   Hy Lạp/La Mã kinh điển và tên dân gian Việt đã có trong danh mục;
 *   không thêm chi tiết nào ngoài truyện chuẩn. Chòm nào chưa có đoạn
 *   kể thì chưa thành bài.
 * - **Sao neo bổ sung** (`LEARN_ANCHOR_FACTS`): các sao của Bắc Đẩu,
 *   Thiên Hậu, Tiểu Hùng… chưa có trong bảng 24 sao của `catalog.ts`.
 *   Tên Bayer, khoảng cách và loại phổ là dữ kiện danh mục chuẩn (hộp
 *   thông tin Wikipedia tiếng Anh cho từng sao, vốn trích
 *   SIMBAD/Hipparcos/Gaia — cùng cách lập `STAR_DATA`), tra cứu
 *   2026-12-08; cấp sao KHÔNG chép ở đây mà luôn đọc từ
 *   `LEARN_STARS` (dữ liệu engine) để thẻ sao và chấm sao trên sơ đồ
 *   không bao giờ lệch nhau. Khoảng cách vốn bất định của các sao
 *   khổng lồ mang cờ `distanceApprox`.
 * - **Câu chữ bài học** (vì sao học, hướng dẫn nhảy sao, nhiệm vụ
 *   chạm): viết mới, nhưng mọi chỉ dẫn hình học đều neo vào vị trí
 *   thật của các sao neo (phương hướng và đường nối mô tả ở đây khớp
 *   với toạ độ danh mục — kiểm thử có chốt các sao neo/đích chạm phải
 *   là đỉnh thật của hình nối).
 */

export type LearnAnchor = {
  hip: number;
  nameVi: string;
  nameEn: string;
  designation?: string;
  /** Luôn từ dữ liệu engine (`LEARN_STARS`) — xem ghi chú đầu tệp. */
  magnitude: number;
  distanceLy?: number;
  distanceApprox?: boolean;
  spectralType?: string;
  noteVi?: string;
  noteEn?: string;
};

type AnchorFacts = {
  name: string;
  nameVi?: string;
  designation: string;
  distanceLy: number;
  distanceApprox?: boolean;
  spectralType: string;
  noteVi: string;
  noteEn: string;
};

/**
 * Sao neo/đích chạm chưa có trong bảng sao của `catalog.ts`, tra theo
 * số HIP. Sao có trong `catalog.ts` thì KHÔNG lặp ở đây — bài học tra
 * thẳng danh mục qua `catalogStarId` của tham chiếu neo.
 */
const LEARN_ANCHOR_FACTS: Readonly<Record<number, AnchorFacts>> = {
  // ——— Bắc Đẩu (Đại Hùng): bảy sao của cái gáo ———
  54061: { name: "Dubhe", designation: "Alpha Ursae Majoris", distanceLy: 123, distanceApprox: true, spectralType: "K0 III", noteVi: "Một trong hai “sao chỉ đường”: đường Dubhe–Merak kéo dài chỉ thẳng tới Sao Bắc Cực.", noteEn: "One of the two Pointer stars: the Dubhe–Merak line, extended, runs straight to Polaris." },
  53910: { name: "Merak", designation: "Beta Ursae Majoris", distanceLy: 79, spectralType: "A1 V", noteVi: "Sao chỉ đường thứ hai, ở đáy gáo phía gần cán.", noteEn: "The second Pointer, at the bottom of the bowl on the handle side." },
  58001: { name: "Phecda", designation: "Gamma Ursae Majoris", distanceLy: 84, spectralType: "A0 V", noteVi: "Góc dưới của gáo, phía cán.", noteEn: "The bowl's lower corner on the handle side." },
  59774: { name: "Megrez", designation: "Delta Ursae Majoris", distanceLy: 81, spectralType: "A3 V", noteVi: "Sao mờ nhất trong bảy sao Bắc Đẩu — nơi cán nối vào gáo.", noteEn: "The faintest of the seven Dipper stars — where the handle joins the bowl." },
  62956: { name: "Alioth", designation: "Epsilon Ursae Majoris", distanceLy: 83, spectralType: "A1 III", noteVi: "Sao đầu tiên của cán gáo tính từ gáo.", noteEn: "The first star of the handle, counting from the bowl." },
  65378: { name: "Mizar", designation: "Zeta Ursae Majoris", distanceLy: 83, spectralType: "A2 V", noteVi: "Sao đôi nổi tiếng: mắt tinh sẽ thấy sao bạn Alcor mờ ngay cạnh.", noteEn: "A famous double: sharp eyes can spot its faint companion Alcor right beside it." },
  67301: { name: "Alkaid", designation: "Eta Ursae Majoris", distanceLy: 104, spectralType: "B3 V", noteVi: "Sao ở chót cán gáo — đầu mút của đường cong “theo cung tới Arcturus”.", noteEn: "The star at the very end of the handle — the tip of the 'arc to Arcturus' curve." },
  // ——— Thiên Hậu: năm sao của chữ W ———
  3179: { name: "Schedar", designation: "Alpha Cassiopeiae", distanceLy: 228, distanceApprox: true, spectralType: "K0 III", noteVi: "Sao sáng nhất của Thiên Hậu, ở chân phía tây của chữ W.", noteEn: "Cassiopeia's brightest star, at the western foot of the W." },
  746: { name: "Caph", designation: "Beta Cassiopeiae", distanceLy: 55, spectralType: "F2 III", noteVi: "Sao ở đầu mút phía tây của chữ W.", noteEn: "The star at the western tip of the W." },
  4427: { name: "Gamma Cassiopeiae", designation: "Gamma Cassiopeiae", distanceLy: 613, distanceApprox: true, spectralType: "B0.5 IV", noteVi: "Sao ở đỉnh giữa của chữ W — một sao biến quang thất thường, từng sáng vọt bất ngờ.", noteEn: "The star at the W's middle peak — an erratic variable that has flared unexpectedly before." },
  // ——— Tiểu Hùng ———
  72607: { name: "Kochab", designation: "Beta Ursae Minoris", distanceLy: 131, spectralType: "K4 III", noteVi: "Sao khổng lồ cam ở vành ngoài của gáo nhỏ; khoảng 3.000 năm trước, nó mới là sao gần cực bắc nhất.", noteEn: "An orange giant at the lip of the little bowl; about 3,000 years ago it was the star nearest the north pole." },
  75097: { name: "Pherkad", designation: "Gamma Ursae Minoris", distanceLy: 487, distanceApprox: true, spectralType: "A3 Iab", noteVi: "Cùng Kochab canh giữ cực trời — hai sao này xưa được gọi là “những kẻ canh giữ cực”.", noteEn: "With Kochab it guards the pole — the pair were once called the Guardians of the Pole." },
  // ——— Kim Ngưu ———
  25428: { name: "Elnath", designation: "Beta Tauri", distanceLy: 134, spectralType: "B7 III", noteVi: "Sao ở chót sừng phía bắc của con bò.", noteEn: "The star at the tip of the bull's northern horn." },
  // ——— Đại Khuyển ———
  33579: { name: "Adhara", designation: "Epsilon Canis Majoris", distanceLy: 430, distanceApprox: true, spectralType: "B2 II", noteVi: "Sao sáng thứ hai của Đại Khuyển, ở chân sau của con chó.", noteEn: "Canis Major's second-brightest star, in the dog's hind leg." },
  34444: { name: "Wezen", designation: "Delta Canis Majoris", distanceLy: 1600, distanceApprox: true, spectralType: "F8 Ia", noteVi: "Một sao siêu khổng lồ vàng — nếu ở vị trí của Sirius, nó sẽ sáng gần bằng Trăng rằm.", noteEn: "A yellow supergiant — placed where Sirius sits, it would shine almost like the full Moon." },
  // ——— Mục Phu ———
  72105: { name: "Izar", designation: "Epsilon Boötis", distanceLy: 203, distanceApprox: true, spectralType: "K0 II", noteVi: "Sao đôi được mệnh danh Pulcherrima — “đẹp nhất” — khi nhìn qua kính thiên văn nhỏ.", noteEn: "A double star nicknamed Pulcherrima — 'most beautiful' — through a small telescope." },
  // ——— Xử Nữ ———
  63608: { name: "Vindemiatrix", designation: "Epsilon Virginis", distanceLy: 109, spectralType: "G8 III", noteVi: "Sao đánh dấu tay phía đông của Xử Nữ; tên của nó nghĩa là “người hái nho”.", noteEn: "The star marking Virgo's eastern hand; its name means 'the grape gatherer'." },
  61941: { name: "Porrima", designation: "Gamma Virginis", distanceLy: 38, spectralType: "F0 V", noteVi: "Một sao đôi cân đối gần như hai giọt nước, cách ta chỉ khoảng 38 năm ánh sáng.", noteEn: "A beautifully matched double star, only about 38 light-years away." },
  // ——— Thiên Yết ———
  85927: { name: "Shaula", designation: "Lambda Scorpii", distanceLy: 570, distanceApprox: true, spectralType: "B2 IV", noteVi: "Một trong hai sao ở ngay ngòi đốt — tên của nó nghĩa là “cái ngòi giương lên”.", noteEn: "One of the two stars in the sting itself — its name means 'the raised sting'." },
};

/** Số HIP của các sao danh mục được bài học dùng làm neo/đích chạm —
    kiểm thử đối chiếu toạ độ của chúng trong `LEARN_STARS` với toạ độ
    danh mục (lệch quá 0,6° là lỗi dữ liệu, không phải làm tròn). */
export const CATALOG_STAR_HIP: Readonly<Record<string, number>> = {
  "star-polaris": 11767,
  "star-sirius": 32349,
  "star-arcturus": 69673,
  "star-vega": 91262,
  "star-rigel": 24436,
  "star-betelgeuse": 27989,
  "star-altair": 97649,
  "star-aldebaran": 21421,
  "star-antares": 80763,
  "star-spica": 65474,
  "star-pollux": 37826,
  "star-deneb": 102098,
  "star-regulus": 49669,
  "star-bellatrix": 25336,
  "star-alnilam": 26311,
  "star-castor": 36850,
  "star-denebola": 57632,
};

/** Tham chiếu sao neo trong một bài: hoặc một sao danh mục (đầy đủ dữ
    kiện ở `catalog.ts`), hoặc một số HIP tra trong bảng bổ sung. */
export type LearnAnchorRef = {
  hip: number;
  catalogStarId?: string;
};

/** Giải một tham chiếu neo thành thẻ sao đầy đủ; null khi dữ liệu
    thiếu (kiểm thử bảo đảm điều này không xảy ra với lộ trình). */
export function resolveLearnAnchor(ref: LearnAnchorRef): LearnAnchor | null {
  const star = LEARN_STARS[ref.hip];
  if (!star) return null;
  if (ref.catalogStarId) {
    const entry = findCatalogEntry(ref.catalogStarId);
    if (!entry) return null;
    return {
      hip: ref.hip,
      nameVi: entry.nameVi,
      nameEn: entry.nameEn,
      designation: entry.designation,
      magnitude: star.magnitude,
      distanceLy: entry.distanceLy,
      distanceApprox: entry.distanceApprox,
      spectralType: entry.spectralType,
    };
  }
  const facts = LEARN_ANCHOR_FACTS[ref.hip];
  if (!facts) return null;
  return {
    hip: ref.hip,
    nameVi: facts.nameVi ?? facts.name,
    nameEn: facts.name,
    designation: facts.designation,
    magnitude: star.magnitude,
    distanceLy: facts.distanceLy,
    distanceApprox: facts.distanceApprox,
    spectralType: facts.spectralType,
    noteVi: facts.noteVi,
    noteEn: facts.noteEn,
  };
}

/**
 * Đoạn kể biên tập mới cho 14 chòm của lộ trình (song ngữ, ~120–180
 * từ mỗi bản) — xem ghi chú đầu tệp về nguồn truyện. Khoá là id chòm
 * trong danh mục (`const-…`).
 */
export const CONSTELLATION_STORIES: Readonly<
  Record<string, { vi: string; en: string }>
> = {
  "const-ursa-major": {
    vi: "Theo thần thoại Hy Lạp, Đại Hùng là nàng Callisto — người thợ săn xinh đẹp bị nữ thần Hera hoá thành gấu vì ghen tuông. Thần Zeus đã đưa nàng lên trời thành chòm sao để cứu nàng khỏi chính mũi tên của con trai mình, người không nhận ra mẹ trong lốt gấu. Phần chòm sao mà ai cũng nhận ra là bảy ngôi sao sáng xếp thành cái gáo — ở Việt Nam gọi là Bắc Đẩu, ở Anh là Cái Cày, ở Mỹ là Cái Gáo Lớn. Từ cái gáo này, người ngắm sao bắt đầu gần như mọi chuyến đi trên bầu trời phương Bắc.",
    en: "In Greek myth, Ursa Major is Callisto — a beautiful huntress whom the goddess Hera, in jealousy, turned into a bear. Zeus set her among the stars to save her from the arrow of her own son, who did not know his mother in bear form. The part everyone recognises is the seven bright stars of the Dipper — the Plough in Britain, the Big Dipper in America, Bắc Đẩu in Vietnam. From this one asterism, stargazers begin almost every journey across the northern sky.",
  },
  "const-ursa-minor": {
    vi: "Tiểu Hùng là Arcas, con trai của Callisto. Trong truyện, chàng trai trẻ giương giáo định đâm con gấu lớn đang tiến về phía mình — không biết đó là mẹ. Zeus can thiệp vào phút chót: hoá Arcas thành một con gấu nhỏ và đặt hai mẹ con cạnh nhau trên trời, quanh cực bắc. Ở chót đuôi của gấu nhỏ là Polaris, Sao Bắc Cực: trục quay của Trái Đất gần như chỉ thẳng vào nó, nên trong khi mọi ngôi sao khác quay vòng quanh bầu trời đêm này qua đêm khác, Polaris gần như đứng yên — la bàn trời đáng tin cậy nhất của nhân loại suốt hàng nghìn năm.",
    en: "Ursa Minor is Arcas, Callisto's son. In the tale, the young man raises his spear against the great bear coming towards him — not knowing it is his mother. Zeus intervenes at the last moment: he turns Arcas into a little bear and sets mother and son side by side around the north pole. At the tip of the little bear's tail sits Polaris, the North Star: Earth's axis points almost straight at it, so while every other star wheels around the sky night after night, Polaris barely moves — humanity's most trusted compass for thousands of years.",
  },
  "const-cassiopeia": {
    vi: "Thiên Hậu là Cassiopeia, hoàng hậu xứ Ethiopia trong thần thoại Hy Lạp, nổi tiếng xinh đẹp và kiêu ngạo. Bà khoe rằng con gái mình — công chúa Andromeda — còn đẹp hơn các tiên nữ biển, và lời khoe khoang đó mang tai hoạ xuống cả vương quốc. Để chuộc lỗi, Cassiopeia bị đặt lên trời trên ngai của mình, quay vòng quanh cực bắc: suốt một nửa thời gian, bà phải treo ngược đầu xuống dưới như một sự trừng phạt không bao giờ dứt. Năm ngôi sao sáng của bà xếp thành chữ W — hoặc chữ M, tuỳ mùa bạn ngẩng lên nhìn.",
    en: "Cassiopeia is the queen of Ethiopia in Greek myth, famed for her beauty and her pride. She boasted that her daughter Andromeda outshone even the sea nymphs, and that boast brought disaster on her whole kingdom. In atonement, Cassiopeia was placed in the sky on her throne, circling the north pole: for half of every circuit she hangs upside down, a punishment that never ends. Her five bright stars trace a W — or an M, depending on the season in which you look up.",
  },
  "const-orion": {
    vi: "Người thợ săn khổng lồ của thần thoại Hy Lạp đứng sừng sững giữa trời đông: hai vai, hai chân và chiếc đai lưng ba sao thẳng hàng như thước kẻ. Trong truyện, chàng khoe sẽ giết mọi loài thú trên đất — và chòm Thiên Yết được đặt ở phía đối diện bầu trời, để hai kẻ thù không bao giờ gặp nhau: Lạp Hộ lặn thì Thiên Yết mọc. Đai lưng của chàng là thước đo góc tự nhiên trên trời, và treo dưới đai là thanh kiếm chứa tinh vân sáng nhất bầu trời, nơi những ngôi sao mới đang chào đời.",
    en: "The giant hunter of Greek myth stands tall in the winter sky: two shoulders, two knees, and a belt of three stars in a line straight as a ruler. In the story, he boasted he would kill every animal on Earth — and the Scorpion was set on the opposite side of the sky so the two enemies would never meet: when Orion sets, Scorpius rises. His belt is a natural measuring rod on the sky, and hanging below it is his sword, holding the brightest nebula in the heavens, where new stars are being born.",
  },
  "const-taurus": {
    vi: "Kim Ngưu là con bò trắng mà thần Zeus hoá thành để bơi qua biển, chở nàng Europa từ bờ Phoenicia sang đảo Crete. Trên trời chỉ thấy nửa trước của con bò — đầu, sừng và vai — như thể phần còn lại vẫn đang chìm dưới sóng. Gương mặt nó là cụm sao Hyades xếp hình chữ V, với sao cam Aldebaran làm con mắt. Trên lưng bò là Thất Nữ Pleiades, cụm sao được kể tên trong văn hoá của gần như mọi dân tộc — ở Việt Nam là sao Tua Rua trong câu ca dao “sao Tua Rua đã mọc”.",
    en: "Taurus is the white bull Zeus became to swim across the sea, carrying Europa from the Phoenician shore to Crete. Only the bull's front half shows in the sky — head, horns and shoulders — as if the rest were still under the waves. Its face is the V-shaped Hyades cluster, with orange Aldebaran as its eye. On its back ride the Pleiades, the Seven Sisters, a cluster named in the traditions of almost every culture on Earth — in Vietnam, the Tua Rua stars of folk verse.",
  },
  "const-gemini": {
    vi: "Song Tử là hai anh em Castor và Pollux — nhà Dioscuri của thần thoại Hy Lạp. Hai anh em không rời nhau nửa bước trong mọi chuyến phiêu lưu, nhưng chỉ Pollux là bất tử. Khi Castor ngã xuống, Pollux xin thần Zeus cho mình chết theo — và Zeus đã chia nửa sự bất tử của chàng cho em trai, đặt hai anh em cạnh nhau trên trời để không bao giờ phải xa nhau nữa. Các thuỷ thủ xưa coi hai ngôi sao đầu của họ là thần bảo hộ trên biển: ngọn lửa tĩnh điện xuất hiện trên cột buồm lúc giông bão được gọi là lửa Thánh Elmo, dấu hiệu hai anh em đang ghé thăm.",
    en: "Gemini are the brothers Castor and Pollux — the Dioscuri of Greek myth. Inseparable in every adventure, they were not equal in fate: only Pollux was immortal. When Castor fell, Pollux begged Zeus to let him die too — and Zeus instead split Pollux's immortality between them, setting the brothers side by side in the sky so they would never be parted again. Sailors of old took their two head stars as protectors at sea: the static fire that dances on masts in storms, St Elmo's fire, was read as a sign the twins were visiting.",
  },
  "const-canis-major": {
    vi: "Đại Khuyển là con chó săn trung thành đi theo gót Lạp Hộ qua bầu trời mùa đông — chòm sao nhỏ nhưng chứa ngôi sao sáng nhất của cả bầu trời đêm: Sirius, Thiên Lang. Cách đây khoảng năm nghìn năm, người Ai Cập cổ đại canh ngày Sirius mọc ngay trước Mặt Trời sau nhiều tuần vắng bóng, vì dấu hiệu đó báo mùa nước lũ sông Nile sắp về — nguồn sống của cả nền văn minh. Những ngày hè nóng nực sau kỳ sao mọc đó còn để lại dấu vết trong tiếng Anh ngày nay: “dog days”, những ngày chó, là chỉ chính ngôi sao này.",
    en: "Canis Major is the faithful hunting dog trotting at Orion's heels through the winter sky — a small constellation holding the brightest star in the entire night sky: Sirius, the Dog Star. Some five thousand years ago, ancient Egyptians watched for the dawn when Sirius would rise just before the Sun after weeks of absence, because that sign announced the Nile flood was coming — the lifeblood of their civilisation. The scorching summer days that followed left their mark on our language: the 'dog days' are named for this very star.",
  },
  "const-leo": {
    vi: "Sư Tử là con sư tử Nemea của thần thoại Hy Lạp — quái thú có bộ da không một thứ vũ khí nào xuyên thủng, hoành hành khắp vùng Nemea cho tới khi Heracles nhận nó làm công việc đầu tiên trong mười hai kỳ công của mình. Không dùng được gươm giáo, chàng đã vật lộn và siết cổ con thú bằng tay không, rồi dùng chính móng vuốt của nó để lột bộ da làm áo choàng bất hoại. Trên trời xuân, Sư Tử nằm sải dài với cái đầu là hình lưỡi liềm — dấu hỏi ngược — và sao Regulus, “ông vua nhỏ”, sáng ở chân trước của nó.",
    en: "Leo is the Nemean lion of Greek myth — a beast whose hide no weapon could pierce, which ravaged the countryside until Heracles took it on as the first of his twelve labours. With sword and spear useless, he wrestled the lion and strangled it bare-handed, then used its own claws to skin it for an impenetrable cloak. In the spring sky the lion stretches out with a sickle of stars for its head — a backwards question mark — and Regulus, 'the little king', shining at its front paw.",
  },
  "const-bootes": {
    vi: "Mục Phu là người chăn dắt — hay người cày ruộng — đi sau hai con gấu trên trời, như thể đang lùa chúng vòng quanh cực bắc đêm này qua đêm khác. Sao sáng nhất của ông, Arcturus, là một trong những sao sáng nhất bầu trời: một sao khổng lồ cam đang ở giai đoạn cuối đời, chỉ cách ta khoảng 37 năm ánh sáng. Năm 1933, ánh sáng của Arcturus — bắt đầu hành trình từ thời các kỳ hội chợ trước — được dùng để bật công tắc mở Hội chợ Thế giới Chicago, một cách chọn sao sáng làm “người nổi tiếng” mở màn đúng nghĩa đen.",
    en: "Boötes is the herdsman — or ploughman — who follows the two bears around the sky, as if driving them around the north pole night after night. His brightest star, Arcturus, is one of the brightest in the heavens: an orange giant near the end of its life, only about 37 light-years away. In 1933, light from Arcturus — which had begun its journey decades earlier — was used to throw the switch opening the Chicago World's Fair, a literal case of a star chosen as the celebrity to open the show.",
  },
  "const-virgo": {
    vi: "Xử Nữ thường được đồng nhất với Astraea, nữ thần công lý của thần thoại Hy Lạp — vị thần bất tử cuối cùng còn ở lại trần gian khi loài người sa đoạ dần qua các thời đại, và là người cuối cùng buồn bã rút lên trời. Trên tay nàng là Spica, “bông lúa” — ngôi sao sáng nhất của chòm, và cái tên của nó giữ lại hình tượng một thiếu nữ cầm bó lúa. Xử Nữ là chòm sao lớn thứ hai trên bầu trời, và vùng trời của nàng là nơi các kính thiên văn tìm thấy nhiều thiên hà nhất: cụm thiên hà Xử Nữ nằm ngay trong ranh giới của nàng.",
    en: "Virgo is usually identified with Astraea, the Greek goddess of justice — the last immortal still living on Earth as humanity declined through the ages, and the last to withdraw sadly to the sky. In her hand she holds Spica, 'the ear of wheat', the constellation's brightest star, preserving the image of a maiden carrying a sheaf of grain. Virgo is the second-largest constellation in the sky, and her region is where telescopes find galaxies in their thousands: the Virgo Cluster of galaxies lies within her borders.",
  },
  "const-scorpius": {
    vi: "Thiên Yết là con bọ cạp đã đốt chết Lạp Hộ — kẻ thù mà thần thoại đặt ở phía đối diện bầu trời để hai bên không bao giờ chạm mặt: mùa hè Thiên Yết lên ngôi ở phương Nam thì Lạp Hộ đã lặn mất từ lâu. Đây là một trong số ít chòm sao thật sự trông giống vật nó mang tên: một hàng sao cong hình chữ S kết thúc bằng ngòi đốt giương cao. Ở vị trí trái tim của bọ cạp là Antares đỏ rực — cái tên nghĩa là “kẻ địch của Sao Hoả”, vì màu đỏ của nó cạnh tranh với chính hành tinh đỏ.",
    en: "Scorpius is the scorpion that stung Orion to death — the enemy mythology placed on the opposite side of the sky so the two would never meet: when Scorpius reigns in the summer south, Orion has long since set. It is one of the few constellations that truly looks like its namesake: a curving S of stars ending in a raised sting. At the scorpion's heart burns red Antares — its name means 'rival of Mars', for a redness that competes with the red planet itself.",
  },
  "const-lyra": {
    vi: "Thiên Cầm là cây đàn lia của Orpheus, nhạc sĩ huyền thoại mà tiếng đàn làm cả thú dữ và đá sỏi phải lặng nghe. Sau khi Orpheus mất, thần Zeus đã đặt cây đàn của chàng lên trời, cạnh hình ảnh chính chàng hoá thành thiên nga trong một số dị bản. Sao sáng nhất của đàn, Vega, với người Việt là Chức Nữ — cô thợ dệt trên trời, mỗi năm chỉ được gặp Ngưu Lang một lần qua cầu Ô Thước bắc ngang Ngân Hà vào đêm Thất Tịch. Vega cũng là ngôi sao chuẩn mà các nhà thiên văn dùng để định nghĩa cấp sao 0.",
    en: "Lyra is the lyre of Orpheus, the legendary musician whose playing made even wild beasts and stones fall silent to listen. After Orpheus died, Zeus set his lyre in the sky — in some tellings beside Orpheus himself, reborn as the swan nearby. The lyre's brightest star, Vega, is Chức Nữ in Vietnamese tradition — the Weaver Girl of heaven, allowed to meet her Cowherd, Altair, only once a year across a bridge of magpies over the Milky Way. Vega is also the standard star by which astronomers define magnitude zero.",
  },
  "const-cygnus": {
    vi: "Thiên Nga là con thiên nga mà thần Zeus hoá thành trong một chuyến xuống trần — trong dị bản khác, đó là Orpheus hoá thân, bay cạnh cây đàn lia của mình. Thiên nga sải cánh dọc theo dải Ngân Hà mùa hè, với sao Deneb ở đuôi và sao Albireo ở mỏ: hình ảnh đó cũng là một cây thập tự khổng lồ nằm nghiêng trên trời, nên người ngắm sao còn gọi nó là Bắc Thập Tự. Albireo ở đầu mỏ là một trong những sao đôi đẹp nhất bầu trời — một sao vàng, một sao xanh, nhìn rõ qua ống nhòm.",
    en: "Cygnus is the swan Zeus became for one of his descents to Earth — in another telling it is Orpheus reborn, flying beside his own lyre. The swan glides along the summer Milky Way, with Deneb at its tail and Albireo at its beak: that shape is also a giant cross laid along the sky, so stargazers know it as the Northern Cross too. Albireo, at the beak, is one of the sky's loveliest double stars — one gold, one blue — split easily in binoculars.",
  },
  "const-aquila": {
    vi: "Thiên Ưng là con đại bàng mang sấm sét cho thần Zeus — và trong một tích khác, là kẻ đã cắp chàng Ganymede đẹp trai lên đỉnh Olympus làm người rót rượu cho các vị thần. Sao sáng nhất của nó, Altair, với người Việt là Ngưu Lang — chàng chăn bò bị Ngân Hà chia cắt với Chức Nữ, mỗi năm chỉ gặp nhau một lần vào Thất Tịch. Altair quay quanh trục nhanh đến mức khó tin: một vòng trong chưa đầy 9 giờ, nhanh tới nỗi ngôi sao bị phình ra ở xích đạo thành hình hơi dẹt.",
    en: "Aquila is the eagle that carried Zeus's thunderbolts — and, in another tale, the bird that snatched the beautiful youth Ganymede up to Olympus to pour wine for the gods. Its brightest star, Altair, is Ngưu Lang in Vietnamese tradition — the Cowherd, cut off from the Weaver Girl Vega by the Milky Way and meeting her only once a year. Altair spins at an astonishing rate: one full turn in under 9 hours, fast enough that the star bulges at its equator into a slightly flattened shape.",
  },
};

/** Một đích chạm của nhịp kiểm tra: chạm đúng sao này trên sơ đồ. */
export type LearnTaskTarget = {
  hip: number;
  promptVi: string;
  promptEn: string;
  hintVi: string;
  hintEn: string;
  factVi: string;
  factEn: string;
};

export type LearnLesson = {
  id: string;
  /** Số bài trong lộ trình 12 bài; null = bài mở đầu không đánh số. */
  number: number | null;
  /** Id chòm trong danh mục — 1 chòm, riêng bài Tam giác mùa hè là 3. */
  constellationIds: readonly string[];
  clusterVi: string;
  clusterEn: string;
  /** Bài neo nên học trước (gợi ý thứ tự, không khoá cứng). */
  requires?: string;
  whyVi: string;
  whyEn: string;
  /** Hướng dẫn nhảy sao tới chòm của bài — neo vào sao/bài đã học. */
  hopVi: string;
  hopEn: string;
  /** Sao neo theo từng chòm của bài. */
  anchors: Readonly<Record<string, readonly LearnAnchorRef[]>>;
  /** Các đích chạm của nhịp kiểm tra, theo thứ tự phải chạm. */
  tasks: readonly LearnTaskTarget[];
  /** Thiên thể sâu (id danh mục) có đích "Soi sâu" thật, cho nhịp
      khép bài — chỉ liệt kê khi `skyTargetForCatalogId` ánh xạ được. */
  deepSkyIds?: readonly string[];
};

const CAT = (catalogStarId: string): LearnAnchorRef => ({
  hip: CATALOG_STAR_HIP[catalogStarId],
  catalogStarId,
});
const HIP = (hip: number): LearnAnchorRef => ({ hip });

/**
 * Lộ trình Phương án A theo đúng tài liệu cấu trúc đã duyệt: neo →
 * nhảy → mùa. Thứ tự mảng là thứ tự học gợi ý.
 */
export const LEARN_LESSONS: readonly LearnLesson[] = [
  {
    id: "orientation",
    number: null,
    constellationIds: ["const-ursa-minor"],
    clusterVi: "Mở đầu",
    clusterEn: "Getting started",
    whyVi:
      "Trước khi học bất kỳ chòm sao nào, bạn cần một thứ: biết đâu là phương Bắc. Bài này dạy bạn tìm Sao Bắc Cực — ngôi sao gần như đứng yên trên trời — và từ đó xác định bốn phương hướng cùng “độ cao” của một thiên thể bằng gang tay.",
    whyEn:
      "Before learning any constellation, you need one thing: knowing which way is north. This lesson teaches you to find Polaris — the star that barely moves in the sky — and from it, the four directions and how to measure a star's height with your hand span.",
    hopVi:
      "Đứng nơi thoáng, quay mặt về phía bạn đoán là Bắc. Tìm hình cái gáo nhỏ: Sao Bắc Cực nằm ở chót cán gáo. Nếu chưa thấy gáo nhỏ, hãy tìm cái gáo lớn Bắc Đẩu trước (bài sau) — hai sao ở miệng gáo chỉ thẳng tới Polaris.",
    hopEn:
      "Stand somewhere open and face the way you guess is north. Look for a small dipper shape: Polaris sits at the end of its handle. If the little dipper is elusive, find the Big Dipper first (next lesson) — the two stars at the lip of its bowl point straight to Polaris.",
    anchors: { "const-ursa-minor": [CAT("star-polaris")] },
    tasks: [
      {
        hip: 11767,
        promptVi: "Chạm vào Sao Bắc Cực — ngôi sao ở chót cán của cái gáo nhỏ.",
        promptEn: "Tap Polaris — the star at the very end of the little dipper's handle.",
        hintVi: "Nhìn theo cán gáo: sao ở đầu mút xa nhất của cán, sáng vừa (cấp ~2).",
        hintEn: "Follow the handle: the star at its far tip, moderately bright (magnitude ~2).",
        factVi: "Polaris cách ta khoảng 447 năm ánh sáng — và không phải một sao đơn: nó là hệ ba sao.",
        factEn: "Polaris is about 447 light-years away — and not a single star: it is a triple system.",
      },
    ],
  },
  {
    id: "ursa-major",
    number: 1,
    constellationIds: ["const-ursa-major"],
    clusterVi: "Neo phương Bắc",
    clusterEn: "Northern anchors",
    whyVi:
      "Bắc Đẩu là hình sao dễ nhận nhất bầu trời Bắc và là “la bàn sống”: hai sao ở miệng gáo chỉ tới Sao Bắc Cực, còn đường cong của cán gáo dẫn tới hai sao sáng lớn của trời xuân. Học thuộc cái gáo này là có chìa khoá của nửa bầu trời.",
    whyEn:
      "The Big Dipper is the easiest star pattern in the northern sky and a living compass: the two stars at the lip of its bowl point to Polaris, and the curve of its handle leads to two of spring's great stars. Learn this one shape and you hold the key to half the sky.",
    hopVi:
      "Tối mùa xuân, nhìn lên cao về phía Bắc: bảy sao sáng xếp thành cái gáo — bốn sao làm thân gáo, ba sao làm cán cong. Mùa khác gáo vẫn quanh cực cả đêm, chỉ là lúc cao lúc thấp, lúc lật ngược.",
    hopEn:
      "On a spring evening, look high in the north: seven bright stars form a dipper — four in the bowl, three in the curving handle. In other seasons the dipper still circles the pole all night, only higher or lower, sometimes tipped upside down.",
    anchors: {
      "const-ursa-major": [HIP(54061), HIP(53910), HIP(59774), HIP(67301)],
    },
    tasks: [
      {
        hip: 67301,
        promptVi: "Chạm vào Alkaid — ngôi sao ở chót cán gáo, đầu mút xa nhất của Bắc Đẩu.",
        promptEn: "Tap Alkaid — the star at the end of the handle, the Dipper's far tip.",
        hintVi: "Đi dọc cán gáo từ thân gáo ra ngoài: sao thứ ba, ở đầu mút.",
        hintEn: "Walk the handle outwards from the bowl: the third star, at the very end.",
        factVi: "Alkaid là một sao trẻ xanh trắng nóng hơn Mặt Trời nhiều lần, cách ta khoảng 104 năm ánh sáng.",
        factEn: "Alkaid is a young blue-white star far hotter than the Sun, about 104 light-years away.",
      },
    ],
  },
  {
    id: "ursa-minor",
    number: 2,
    constellationIds: ["const-ursa-minor"],
    clusterVi: "Neo phương Bắc",
    clusterEn: "Northern anchors",
    requires: "ursa-major",
    whyVi:
      "Tiểu Hùng chứa Sao Bắc Cực và là cái gáo thứ hai của bầu trời Bắc — mờ hơn Bắc Đẩu nhiều, nên tìm được nó là bằng chứng trời đủ tối và mắt bạn đã quen. Nó cũng là “đồng hồ trời”: cả cái gáo quay quanh Polaris một vòng mỗi ngày.",
    whyEn:
      "Ursa Minor holds Polaris and is the northern sky's second dipper — far fainter than the Big Dipper, so finding it proves your sky is dark and your eyes are adapting. It is also a sky clock: the whole dipper wheels around Polaris once a day.",
    hopVi:
      "Từ hai sao chỉ đường Dubhe–Merak của Bắc Đẩu, kéo một đường thẳng dài gấp khoảng năm lần khoảng cách giữa chúng: bạn tới Polaris. Cái gáo nhỏ treo từ Polaris xuống, cong ngược chiều với gáo lớn.",
    hopEn:
      "From the Big Dipper's two Pointer stars, Dubhe and Merak, run a line about five times their separation: you arrive at Polaris. The little dipper hangs down from Polaris, curving the opposite way to the big one.",
    anchors: {
      "const-ursa-minor": [CAT("star-polaris"), HIP(72607), HIP(75097)],
    },
    tasks: [
      {
        hip: 72607,
        promptVi: "Chạm vào Kochab — sao cam sáng ở vành ngoài của gáo nhỏ, đối diện cán gáo.",
        promptEn: "Tap Kochab — the bright orange star at the lip of the little bowl, opposite the handle.",
        hintVi: "Ở miệng gáo nhỏ có hai sao sáng hơn hẳn phần còn lại; Kochab là sao ở phía xa Polaris hơn và có màu cam.",
        hintEn: "Two stars at the bowl's lip outshine the rest; Kochab is the one farther from Polaris, and it is orange.",
        factVi: "Khoảng năm 1000 trước Công nguyên, Kochab mới là sao sáng gần cực bắc nhất — trục Trái Đất đổi hướng rất chậm theo chu kỳ ~26.000 năm.",
        factEn: "Around 1000 BCE, Kochab was the bright star nearest the north pole — Earth's axis swings very slowly, over a cycle of about 26,000 years.",
      },
    ],
  },
  {
    id: "cassiopeia",
    number: 3,
    constellationIds: ["const-cassiopeia"],
    clusterVi: "Neo phương Bắc",
    clusterEn: "Northern anchors",
    requires: "ursa-minor",
    whyVi:
      "Thiên Hậu là đối trọng của Bắc Đẩu qua Sao Bắc Cực: khi gáo lớn xuống thấp thì chữ W của bà lên cao, và ngược lại. Biết cả hai là bạn không bao giờ mất phương Bắc, bất kể mùa nào, giờ nào.",
    whyEn:
      "Cassiopeia is the Big Dipper's counterweight across Polaris: when the dipper sinks low, her W rides high, and vice versa. Know both, and you can never lose north, whatever the season or hour.",
    hopVi:
      "Đứng ở Polaris, nhìn sang phía đối diện với Bắc Đẩu cùng khoảng cách: năm sao sáng xếp hình chữ W (hay chữ M khi lật) là Thiên Hậu. Chữ W nằm ngay trên dải Ngân Hà mờ của trời thu–đông.",
    hopEn:
      "From Polaris, look the same distance out on the opposite side from the Big Dipper: five bright stars in a W (or M, when flipped) are Cassiopeia. The W sits right on the Milky Way's faint band in autumn and winter.",
    anchors: {
      "const-cassiopeia": [HIP(746), HIP(4427), HIP(3179)],
    },
    tasks: [
      {
        hip: 3179,
        promptVi: "Chạm vào Schedar — sao sáng nhất của Thiên Hậu, ở chân phía đông của chữ W.",
        promptEn: "Tap Schedar — Cassiopeia's brightest star, at the eastern foot of the W.",
        hintVi: "Chữ W có hai chân; Schedar là sao ở chân phía xa Caph hơn, màu cam nhạt.",
        hintEn: "The W has two feet; Schedar is the one farther from Caph, and slightly orange.",
        factVi: "Schedar là một sao khổng lồ cam cách ta khoảng 228 năm ánh sáng — lớn hơn Mặt Trời hàng chục lần.",
        factEn: "Schedar is an orange giant about 228 light-years away — dozens of times wider than the Sun.",
      },
    ],
  },
  {
    id: "orion",
    number: 4,
    constellationIds: ["const-orion"],
    clusterVi: "Cụm mùa đông",
    clusterEn: "Winter cluster",
    whyVi:
      "Lạp Hộ là mỏ neo của cả bầu trời mùa đông: từ đai lưng của chàng, bạn nhảy được tới Kim Ngưu, Song Tử, Đại Khuyển và Tiểu Khuyển. Đây cũng là chòm giàu sao sáng nhất — bốn sao có tên đầy đủ dữ kiện, và một tinh vân thấy được bằng mắt thường.",
    whyEn:
      "Orion is the anchor of the whole winter sky: from his belt you can hop to Taurus, Gemini, Canis Major and Canis Minor. He is also the richest constellation in bright stars — four with full catalogue data, and a nebula visible to the naked eye.",
    hopVi:
      "Tối mùa đông, nhìn về phía Nam: ba sao thẳng hàng, cách đều nhau, không lẫn với bất kỳ hình nào khác — đó là Đai lưng. Hai sao sáng ở hai phía đối xứng qua đai là hai vai (Betelgeuse cam ở phía đông-bắc, Bellatrix ở phía tây-bắc); hai sao ở dưới là hai đầu gối.",
    hopEn:
      "On a winter evening, look south: three stars in a row, evenly spaced, unmistakable — that is the Belt. Two bright stars balanced on either side are the shoulders (orange Betelgeuse to the north-east, Bellatrix to the north-west); two more below are the knees.",
    anchors: {
      "const-orion": [
        CAT("star-betelgeuse"),
        CAT("star-rigel"),
        CAT("star-bellatrix"),
        CAT("star-alnilam"),
      ],
    },
    tasks: [
      {
        hip: 27989,
        promptVi: "Người thợ săn có hai vai và hai chân. Chạm vào sao đỏ cam ở vai trái của chàng — đó là Betelgeuse.",
        promptEn: "The hunter has two shoulders and two knees. Tap the orange-red star at his left shoulder — that is Betelgeuse.",
        hintVi: "Vai trái của thợ săn (phía đông-bắc khi chàng quay mặt về phía bạn) — sao có màu cam đỏ rõ nhất trong hình.",
        hintEn: "The hunter's left shoulder (north-east as he faces you) — the most clearly orange-red star in the figure.",
        factVi: "Betelgeuse là một trong những sao lớn nhất từng biết: đặt vào chỗ Mặt Trời, bề mặt nó vượt qua cả quỹ đạo Sao Mộc.",
        factEn: "Betelgeuse is one of the largest stars known: placed at the Sun's position, its surface would reach past Jupiter's orbit.",
      },
    ],
    deepSkyIds: ["dso-m42"],
  },
  {
    id: "taurus",
    number: 5,
    constellationIds: ["const-taurus"],
    clusterVi: "Cụm mùa đông",
    clusterEn: "Winter cluster",
    requires: "orion",
    whyVi:
      "Kim Ngưu dạy bạn kỹ năng nhìn cụm sao: gương mặt chữ V của nó là cụm Hyades, và trên lưng nó là Thất Nữ Pleiades — cụm sao nổi tiếng nhất bầu trời, cũng là một đích “Soi sâu” đã có thẻ kể đầy đủ.",
    whyEn:
      "Taurus teaches you to see clusters: its V-shaped face is the Hyades cluster, and on its back ride the Pleiades — the most famous cluster in the sky, and a 'Deep-sky' destination with a full story card already waiting.",
    hopVi:
      "Từ Đai lưng của Lạp Hộ, kéo đường thẳng của đai lên phía tây-bắc: bạn lần lượt gặp sao cam Aldebaran — con mắt của con bò — rồi cụm chữ V Hyades ôm quanh nó, và xa hơn chút nữa là cụm Thất Nữ nhỏ gọn như một cái gáo tí hon.",
    hopEn:
      "From Orion's Belt, extend the belt's line up to the north-west: you meet orange Aldebaran — the bull's eye — then the V of the Hyades around it, and a little farther on, the Pleiades, a tight knot like a miniature dipper.",
    anchors: { "const-taurus": [CAT("star-aldebaran"), HIP(25428)] },
    tasks: [
      {
        hip: 21421,
        promptVi: "Chạm vào Aldebaran — con mắt cam của con bò, sao sáng nhất của Kim Ngưu.",
        promptEn: "Tap Aldebaran — the bull's orange eye, Taurus's brightest star.",
        hintVi: "Nó nằm ở đầu chữ V của gương mặt, phía gần Lạp Hộ nhất, màu cam rõ.",
        hintEn: "It sits at the head of the face's V, on the side nearest Orion, and is clearly orange.",
        factVi: "Aldebaran trông như thuộc cụm Hyades nhưng thực ra ở gần ta hơn nhiều — chỉ khoảng 67 năm ánh sáng, nằm chắn phía trước cụm.",
        factEn: "Aldebaran looks like part of the Hyades cluster but is actually much closer — about 67 light-years away, standing in front of the cluster.",
      },
    ],
    deepSkyIds: ["dso-m45"],
  },
  {
    id: "gemini",
    number: 6,
    constellationIds: ["const-gemini"],
    clusterVi: "Cụm mùa đông",
    clusterEn: "Winter cluster",
    requires: "orion",
    whyVi:
      "Song Tử khép lại phía đông của cụm mùa đông: hai ngôi sao đầu của hai anh em là một bài kiểm tra tinh mắt kinh điển — Pollux sáng hơn và vàng hơn, Castor trắng hơn và thực ra là một hệ sáu sao.",
    whyEn:
      "Gemini closes the eastern side of the winter cluster: the twins' two head stars are a classic eyesight test — Pollux is brighter and more golden, Castor whiter, and secretly a system of six stars.",
    hopVi:
      "Từ vai Betelgeuse của Lạp Hộ, nhìn lên phía đông-bắc: hai sao sáng gần nhau, gần như song song — đó là hai cái đầu. Pollux ở phía nam và sáng hơn; Castor ở phía bắc. Từ mỗi đầu, một hàng sao mờ hơn chạy xuống làm thân hai anh em.",
    hopEn:
      "From Orion's shoulder Betelgeuse, look up to the north-east: two bright stars close together, side by side — the two heads. Pollux is the southern, brighter one; Castor the northern. From each head, a fainter line of stars runs down as the brothers' bodies.",
    anchors: { "const-gemini": [CAT("star-pollux"), CAT("star-castor")] },
    tasks: [
      {
        hip: 37826,
        promptVi: "Chạm vào Pollux — sao sáng hơn trong hai cái đầu của Song Tử.",
        promptEn: "Tap Pollux — the brighter of the twins' two heads.",
        hintVi: "Hai đầu ở phía trên của hình; Pollux là sao phía nam, ánh vàng, cấp ~1,1.",
        hintEn: "The two heads are at the top of the figure; Pollux is the southern one, golden, about magnitude 1.1.",
        factVi: "Pollux là sao sáng nhất của Song Tử dù mang ký hiệu Beta — và nó có một hành tinh khổng lồ quay quanh, phát hiện năm 2006.",
        factEn: "Pollux is Gemini's brightest star despite carrying the letter Beta — and it hosts a giant planet, discovered in 2006.",
      },
    ],
  },
  {
    id: "canis-major",
    number: 7,
    constellationIds: ["const-canis-major"],
    clusterVi: "Cụm mùa đông",
    clusterEn: "Winter cluster",
    requires: "orion",
    whyVi:
      "Đại Khuyển chứa Sirius — ngôi sao sáng nhất của toàn bộ bầu trời đêm. Tìm được nó một lần là bạn không bao giờ nhầm nữa, và nó là đỉnh phía nam của Tam giác mùa đông cùng Betelgeuse và Procyon.",
    whyEn:
      "Canis Major holds Sirius — the brightest star in the entire night sky. Find it once and you will never mistake it again; it forms the southern corner of the Winter Triangle with Betelgeuse and Procyon.",
    hopVi:
      "Kéo đường Đai lưng của Lạp Hộ xuống phía đông-nam, dài khoảng bảy lần khoảng cách giữa ba sao đai: một ngôi sao trắng xanh sáng chói, nhấp nháy mạnh khi ở thấp — đó là Sirius. Cả chòm Đại Khuyển xòe ra phía nam của nó.",
    hopEn:
      "Extend Orion's Belt line down to the south-east, about seven times the belt's length: a brilliant blue-white star, twinkling hard when low — that is Sirius. The rest of the dog spreads out to its south.",
    anchors: {
      "const-canis-major": [CAT("star-sirius"), HIP(33579), HIP(34444)],
    },
    tasks: [
      {
        hip: 32349,
        promptVi: "Chạm vào Sirius — ngôi sao sáng nhất trên toàn bộ bầu trời đêm.",
        promptEn: "Tap Sirius — the brightest star in the whole night sky.",
        hintVi: "Nó sáng vượt trội mọi sao khác trong hình — ở phía bắc của chòm, gần Lạp Hộ nhất.",
        hintEn: "It outshines every other star in the figure — in the north of the constellation, nearest to Orion.",
        factVi: "Sirius chỉ cách ta 8,6 năm ánh sáng — một trong những sao gần Trái Đất nhất — và có một sao bạn lùn trắng mờ đi cùng.",
        factEn: "Sirius is only 8.6 light-years away — one of Earth's nearest stellar neighbours — with a faint white dwarf companion.",
      },
    ],
  },
  {
    id: "leo",
    number: 8,
    constellationIds: ["const-leo"],
    clusterVi: "Cụm mùa xuân",
    clusterEn: "Spring cluster",
    whyVi:
      "Sư Tử là mốc độc lập của trời xuân: hình lưỡi liềm ở đầu nó là dấu hỏi ngược không lẫn vào đâu được, và nó là bàn đạp để bạn làm quen với vùng trời xuân — nơi các thiên hà bắt đầu đông đúc.",
    whyEn:
      "Leo is spring's independent landmark: the sickle at its head is an unmistakable backwards question mark, and it is your foothold in the spring sky — where galaxies begin to crowd the view.",
    hopVi:
      "Tối mùa xuân, từ thân gáo Bắc Đẩu “rót” xuống phía nam: bạn gặp một hình lưỡi liềm cong — đầu của Sư Tử. Sao sáng ở chân lưỡi liềm là Regulus; thân sư tử chạy về phía đông tới sao Denebola ở đuôi.",
    hopEn:
      "On a spring evening, let the Big Dipper's bowl 'pour' southwards: you meet a curving sickle — the lion's head. The bright star at the sickle's base is Regulus; the lion's body runs east to Denebola at the tail.",
    anchors: { "const-leo": [CAT("star-regulus"), CAT("star-denebola")] },
    tasks: [
      {
        hip: 49669,
        promptVi: "Chạm vào Regulus — sao sáng ở chân hình lưỡi liềm, nơi đầu Sư Tử nối vào ngực.",
        promptEn: "Tap Regulus — the bright star at the base of the sickle, where Leo's head meets his chest.",
        hintVi: "Đi dọc lưỡi liềm từ trên xuống: Regulus là sao sáng ở đầu dưới cùng của đường cong.",
        hintEn: "Follow the sickle from the top down: Regulus is the bright star at the bottom end of the curve.",
        factVi: "Regulus quay quanh trục chỉ trong khoảng 16 giờ — nhanh tới mức ngôi sao phình hẳn ở xích đạo.",
        factEn: "Regulus spins once in about 16 hours — so fast that the star bulges visibly at its equator.",
      },
    ],
  },
  {
    id: "bootes",
    number: 9,
    constellationIds: ["const-bootes"],
    clusterVi: "Cụm mùa xuân",
    clusterEn: "Spring cluster",
    requires: "ursa-major",
    whyVi:
      "Mục Phu là bài học về đường nhảy sao đẹp nhất của bầu trời: “theo cung tới Arcturus”. Nắm được đường cong cán gáo là bạn có một kỹ thuật dùng được cho cả đời ngắm sao.",
    whyEn:
      "Boötes teaches the sky's most beautiful star-hop: 'follow the arc to Arcturus'. Master the curve of the Dipper's handle and you own a technique for a lifetime of stargazing.",
    hopVi:
      "Từ cán gáo Bắc Đẩu, tiếp tục đường cong của cán thêm một quãng bằng chính chiều dài cán: ngôi sao cam sáng chói đầu tiên bạn gặp là Arcturus. Cả chòm Mục Phu xòe lên phía bắc của nó như một cái diều.",
    hopEn:
      "From the Big Dipper's handle, continue its curve for about one more handle-length: the first brilliant orange star you meet is Arcturus. The rest of Boötes fans out north of it like a kite.",
    anchors: { "const-bootes": [CAT("star-arcturus"), HIP(72105)] },
    tasks: [
      {
        hip: 69673,
        promptVi: "Chạm vào Arcturus — sao cam sáng chói ở chân của Mục Phu.",
        promptEn: "Tap Arcturus — the brilliant orange star at the foot of Boötes.",
        hintVi: "Nó là sao sáng nhất của hình, ở đầu dưới cùng — mọi đường của cái diều đều dẫn về nó.",
        hintEn: "It is the figure's brightest star, at the very bottom — every line of the kite leads down to it.",
        factVi: "Arcturus là sao sáng thứ tư của bầu trời đêm và là sao sáng nhất của cả nửa trời bắc.",
        factEn: "Arcturus is the fourth-brightest star in the night sky and the brightest of the entire northern half.",
      },
    ],
  },
  {
    id: "virgo",
    number: 10,
    constellationIds: ["const-virgo"],
    clusterVi: "Cụm mùa xuân",
    clusterEn: "Spring cluster",
    requires: "bootes",
    whyVi:
      "Xử Nữ nối tiếp đường cong của cán gáo: “theo cung tới Arcturus, lao tiếp tới Spica”. Học xong bài này là bạn đi hết trục chính của bầu trời mùa xuân — và đứng trước vùng trời giàu thiên hà nhất.",
    whyEn:
      "Virgo continues the handle's curve: 'arc to Arcturus, then speed on to Spica'. Finish this lesson and you have walked the whole spine of the spring sky — standing before its richest galaxy fields.",
    hopVi:
      "Giữ nguyên đường cong từ cán gáo qua Arcturus, kéo tiếp thêm một quãng tương đương: sao trắng xanh sáng đơn độc giữa vùng trời thưa sao là Spica. Xử Nữ xòe rộng quanh nó — đừng vội tìm hình người, hãy tìm Spica trước.",
    hopEn:
      "Keep the same curve running from the Dipper's handle through Arcturus, and extend it one more similar stretch: a lone bright blue-white star in a sparse region is Spica. Virgo sprawls around it — find Spica first, not the maiden.",
    anchors: {
      "const-virgo": [CAT("star-spica"), HIP(63608), HIP(61941)],
    },
    tasks: [
      {
        hip: 65474,
        promptVi: "Chạm vào Spica — “bông lúa” sáng nhất của Xử Nữ.",
        promptEn: "Tap Spica — Virgo's brightest star, her ear of wheat.",
        hintVi: "Nó sáng vượt trội trong hình và nằm ở phía nam của chòm, gần như đơn độc.",
        hintEn: "It far outshines the rest of the figure and sits in the south of the constellation, almost alone.",
        factVi: "Spica thực ra là hai ngôi sao khổng lồ xanh quay quanh nhau chỉ trong 4 ngày, gần tới mức chúng kéo méo hình dạng của nhau.",
        factEn: "Spica is really two blue giant stars orbiting each other in just 4 days, so close that they pull each other out of shape.",
      },
    ],
  },
  {
    id: "scorpius",
    number: 11,
    constellationIds: ["const-scorpius"],
    clusterVi: "Cụm mùa hè",
    clusterEn: "Summer cluster",
    whyVi:
      "Thiên Yết là mốc phương Nam của mùa hè và là kẻ thù truyền kiếp của Lạp Hộ trong thần thoại — học nó vào mùa hè là bạn khép được vòng đối đầu nổi tiếng nhất bầu trời. Đây cũng là chòm hiếm hoi trông giống hệt vật nó mang tên.",
    whyEn:
      "Scorpius is summer's southern landmark and Orion's mythic nemesis — learn it in summer and you close the sky's most famous stand-off. It is also one of the rare constellations that looks exactly like its namesake.",
    hopVi:
      "Đêm mùa hè, nhìn thấp về phía Nam: một hàng sao cong hình chữ S — ba sao ở đầu làm càng, sao đỏ Antares ở giữa làm tim, và đuôi cong xuống rồi giương ngòi lên ở phía đông. Trời càng tối, cái đuôi càng hiện rõ trên nền Ngân Hà.",
    hopEn:
      "On a summer night, look low in the south: a curving S of stars — three claws at the head, red Antares as the heart, and a tail sweeping down then up into a sting in the east. The darker your sky, the clearer the tail against the Milky Way.",
    anchors: { "const-scorpius": [CAT("star-antares"), HIP(85927)] },
    tasks: [
      {
        hip: 80763,
        promptVi: "Chạm vào Antares — trái tim đỏ của con bọ cạp.",
        promptEn: "Tap Antares — the scorpion's red heart.",
        hintVi: "Nó nằm ở phần cong trên của chữ S, đỏ rực và sáng nhất vùng đó.",
        hintEn: "It sits in the upper curve of the S, glowing red and brightest in that stretch.",
        factVi: "Antares là một sao siêu khổng lồ đỏ: nếu đặt vào tâm Hệ Mặt Trời, bề mặt nó sẽ nuốt qua cả quỹ đạo Sao Hoả.",
        factEn: "Antares is a red supergiant: placed at the Solar System's centre, its surface would swallow Mars's orbit.",
      },
    ],
  },
  {
    id: "summer-triangle",
    number: 12,
    constellationIds: ["const-lyra", "const-cygnus", "const-aquila"],
    clusterVi: "Cụm mùa hè",
    clusterEn: "Summer cluster",
    whyVi:
      "Tam giác mùa hè mở cùng lúc ba chòm sao: ba ngôi sao sáng nhất của ba chòm khác nhau tạo thành một tam giác khổng lồ vắt qua đỉnh đầu trời hè. Nhận ra tam giác này là bạn định hướng được toàn bộ bầu trời mùa hè — và gặp lại Chức Nữ, Ngưu Lang của đêm Thất Tịch.",
    whyEn:
      "The Summer Triangle opens three constellations at once: the brightest stars of three different constellations form one giant triangle straddling the summer zenith. Recognise it and you can orient the whole summer sky — and meet Vega and Altair, the star-crossed lovers of the Qixi legend.",
    hopVi:
      "Đêm mùa hè, ngẩng gần thẳng lên đỉnh đầu: sao sáng nhất vùng đó là Vega. Từ Vega, nhìn sang phía đông gặp Deneb mờ hơn ở đuôi Thiên Nga; xuống phía đông-nam gặp Altair. Ba sao nối thành một tam giác lớn, và dải Ngân Hà chạy xuyên qua nó.",
    hopEn:
      "On a summer night, look almost straight up: the brightest star there is Vega. From Vega, look east for the fainter Deneb at the Swan's tail; down to the south-east for Altair. The three make one large triangle, with the Milky Way running through it.",
    anchors: {
      "const-lyra": [CAT("star-vega")],
      "const-cygnus": [CAT("star-deneb")],
      "const-aquila": [CAT("star-altair")],
    },
    tasks: [
      {
        hip: 91262,
        promptVi: "Chạm vào Vega — đỉnh sáng nhất của Tam giác mùa hè, sao của nàng Chức Nữ.",
        promptEn: "Tap Vega — the Summer Triangle's brightest corner, the Weaver Girl's star.",
        hintVi: "Trong ba hình nối, tìm hình nhỏ nhất (Thiên Cầm): Vega là sao sáng chói ở đầu của nó.",
        hintEn: "Of the three figures, find the smallest (Lyra): Vega is the brilliant star at its head.",
        factVi: "Vega chỉ cách ta 25 năm ánh sáng và từng là Sao Bắc Cực khoảng 12.000 năm trước — và sẽ lại là Sao Bắc Cực sau ~14.000 năm nữa.",
        factEn: "Vega is only 25 light-years away and was the North Star about 12,000 years ago — and will be again in roughly 14,000 years.",
      },
      {
        hip: 97649,
        promptVi: "Tiếp theo, chạm vào Altair — sao của chàng Ngưu Lang, ở đỉnh phía nam của tam giác.",
        promptEn: "Next, tap Altair — the Cowherd's star, at the triangle's southern corner.",
        hintVi: "Tìm hình Thiên Ưng: Altair là sao sáng nhất của nó, hai bên có hai sao nhỏ kề như hai người bạn đồng hành.",
        hintEn: "Find the Aquila figure: Altair is its brightest star, flanked closely by two small companions.",
        factVi: "Altair là một trong những sao gần ta nhất thấy bằng mắt thường: chỉ 16,7 năm ánh sáng.",
        factEn: "Altair is one of the nearest stars visible to the naked eye: just 16.7 light-years away.",
      },
      {
        hip: 102098,
        promptVi: "Cuối cùng, chạm vào Deneb — cái đuôi của Thiên Nga, đỉnh thứ ba của tam giác.",
        promptEn: "Finally, tap Deneb — the Swan's tail, the triangle's third corner.",
        hintVi: "Tìm hình chữ thập lớn của Thiên Nga: Deneb ở đầu phía bắc của thập tự, mờ nhất trong ba đỉnh nhưng vẫn sáng rõ.",
        hintEn: "Find Cygnus's great cross: Deneb is at the cross's northern end — the faintest of the three corners, but still bright.",
        factVi: "Deneb mờ hơn hai đỉnh kia chỉ vì nó ở rất xa — khoảng 2.000 năm ánh sáng; bản thân nó là một trong những sao sáng nhất từng biết.",
        factEn: "Deneb looks fainter than the other two corners only because it is so far — about 2,000 light-years; in itself it is one of the most luminous stars known.",
      },
    ],
  },
];

export function findLearnLesson(id: string): LearnLesson | undefined {
  return LEARN_LESSONS.find((lesson) => lesson.id === id);
}

/** Các bài chòm sao có đánh số (12 bài) — mẫu số của tiến độ "n/12". */
export const NUMBERED_LESSONS: readonly LearnLesson[] = LEARN_LESSONS.filter(
  (lesson) => lesson.number !== null,
);
