import type { LessonDefinition, ReactionContent } from "./content";
import type { ReactionId } from "./reactions";

/**
 * Nội dung giáo dục song ngữ cho 6 phản ứng mở rộng (đợt A) của Reaction
 * Lab — viết tay, cùng giọng và cùng chuẩn trung thực với `content.ts`.
 * Quang hợp, hô hấp tế bào, đá vôi + axit, sắt + đồng sunfat và kết tủa
 * bạc clorua đều là cảnh đơn giản hoá (phương trình tổng / cảnh ion rút
 * gọn) và luôn gắn nhãn “đơn giản hoá” ở bước phương trình của bài học;
 * phân huỷ hiđro peoxit trình bày đúng phương trình thật kèm chất xúc tác.
 * Số electron hoá trị nhắc trong văn khớp panel nguyên tử: C 4 · O 6 ·
 * H 1 · Ca 2 · Cl 7 · Fe 2 · Cu 1 (electron 4s) · Ag 1 (electron 5s).
 */

export const EXPANSION_A_CONTENT: Partial<Record<ReactionId, ReactionContent>> = {
  photosynthesis: {
    name: { vi: "Quang hợp", en: "Photosynthesis" },
    tagline: {
      vi: "Lá cây dùng ánh sáng ghép CO₂ và nước thành đường, nhả oxi — phương trình tổng đơn giản hoá.",
      en: "Leaves use light to build sugar from CO₂ and water, releasing oxygen — a simplified overall equation.",
    },
    why: {
      simple: {
        vi: "Lá cây lấy khí cacbonic CO₂ từ không khí và nước H₂O từ rễ, rồi dùng năng lượng ánh sáng mặt trời để ghép chúng thành đường glucozơ C₆H₁₂O₆ — nguồn thức ăn của cây — và nhả khí oxi O₂ ra ngoài. Không có ánh sáng, quá trình này dừng lại.",
        en: "A leaf takes carbon dioxide, CO₂, from the air and water, H₂O, from the roots, then uses energy from sunlight to build them into the sugar glucose, C₆H₁₂O₆ — the plant's food — and releases oxygen gas, O₂. Without light, the process stops.",
      },
      intermediate: {
        vi: "Phương trình tổng 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂ là bản đơn giản hoá của một chuỗi dài: pha sáng tách nước, giải phóng O₂ và nạp năng lượng vào các phân tử mang năng lượng; chu trình Calvin sau đó dùng năng lượng ấy để gắn CO₂ thành đường. Năng lượng ánh sáng được lưu trong các liên kết của glucozơ.",
        en: "The overall equation 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂ is a simplified summary of a long chain: the light reactions split water, release O₂ and load energy into carrier molecules; the Calvin cycle then spends that energy fixing CO₂ into sugar. Light energy ends up stored in glucose's bonds.",
      },
      advanced: {
        vi: "Điều bất ngờ nhất: khí O₂ nhả ra đến từ việc tách NƯỚC, không phải từ CO₂ — thí nghiệm dùng đồng vị oxi-18 đã chứng minh điều này. Và cây hiếm khi giữ glucozơ nguyên dạng: phần lớn được chuyển thành tinh bột để dự trữ trong lá, củ và hạt, hoặc thành xenlulozơ xây thành tế bào.",
        en: "The most surprising detail: the O₂ released comes from splitting WATER, not from CO₂ — experiments with the oxygen-18 isotope proved it. And plants rarely keep glucose as it is: most is converted into starch for storage in leaves, tubers and seeds, or into cellulose for building cell walls.",
      },
    },
    fact: {
      vi: "Gần như toàn bộ khí oxi trong khí quyển Trái Đất do quang hợp tạo ra qua hàng tỉ năm — trước khi có sinh vật quang hợp, không khí gần như không có O₂ tự do để chúng ta hít thở.",
      en: "Almost all the oxygen in Earth's atmosphere was made by photosynthesis over billions of years — before photosynthetic organisms existed, the air held almost no free O₂ for us to breathe.",
    },
  },
  respiration: {
    name: { vi: "Hô hấp tế bào", en: "Cellular respiration" },
    tagline: {
      vi: "Chiều ngược của quang hợp — tế bào đốt đường có kiểm soát để lấy năng lượng (đơn giản hoá).",
      en: "Photosynthesis in reverse — cells burn sugar in a controlled way to release energy (simplified).",
    },
    why: {
      simple: {
        vi: "Mọi tế bào sống đều cần năng lượng để hoạt động. Hô hấp tế bào “đốt” đường glucozơ bằng khí oxi, tạo thành khí cacbonic và nước, đồng thời giải phóng năng lượng đã được quang hợp lưu trong đường. Đây là chiều ngược của quang hợp — và nó diễn ra cả ở cây lẫn ở chúng ta.",
        en: "Every living cell needs energy to work. Cellular respiration “burns” glucose with oxygen, producing carbon dioxide and water and releasing the energy photosynthesis stored in the sugar. It is photosynthesis run in reverse — and it happens in plants just as much as in us.",
      },
      intermediate: {
        vi: "Phương trình tổng C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O là bản đơn giản hoá: thật ra glucozơ bị tháo gỡ qua nhiều bước — đường phân ở tế bào chất, chu trình Krebs và chuỗi truyền electron trong ti thể. Năng lượng không thoát ra một lần như lửa cháy mà được gói dần vào phân tử ATP, “đồng tiền năng lượng” của tế bào.",
        en: "The overall equation C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O is a simplified summary: glucose is actually dismantled in stages — glycolysis in the cytoplasm, then the Krebs cycle and electron transport chain in the mitochondria. Energy is not released all at once like a flame but packaged step by step into ATP, the cell's “energy currency”.",
      },
      advanced: {
        vi: "Một phân tử glucozơ cho khoảng 30–32 phân tử ATP theo ước tính hiện đại; sách cũ thường ghi 36–38 vì cách tính chi phí vận chuyển khác nhau — con số thật còn tuỳ loại tế bào. Oxi đóng vai trò chất nhận electron cuối cùng của chuỗi truyền electron, và chính lúc ấy nước được tạo thành.",
        en: "One glucose molecule yields about 30–32 ATP molecules by modern estimates; older textbooks often say 36–38 because they count transport costs differently — the true figure also varies by cell type. Oxygen acts as the final electron acceptor of the electron transport chain, and that is where the water is formed.",
      },
    },
    fact: {
      vi: "Khí CO₂ bạn thở ra chính là cacbon của thức ăn: mỗi nguyên tử cacbon trong glucozơ rời tế bào dưới dạng một phân tử CO₂ — đó là lý do ta giảm cân chủ yếu qua hơi thở.",
      en: "The CO₂ you breathe out is literally the carbon from your food: each carbon atom in glucose leaves the cell as one CO₂ molecule — which is why we lose most weight through our breath.",
    },
  },
  "limestone-acid": {
    name: { vi: "Đá vôi + axit clohidric", en: "Limestone + hydrochloric acid" },
    tagline: {
      vi: "Đá vôi sủi bọt trong axit, nhả khí CO₂ — CaCO₃ + 2HCl → CaCl₂ + CO₂↑ + H₂O (cảnh ion đơn giản hoá).",
      en: "Limestone fizzes in acid, giving off CO₂ — CaCO₃ + 2HCl → CaCl₂ + CO₂↑ + H₂O (simplified ionic scene).",
    },
    why: {
      simple: {
        vi: "Nhỏ axit clohidric lên đá vôi, bề mặt đá sủi bọt mạnh và tan dần. Đá vôi là canxi cacbonat CaCO₃ — cũng là chất làm nên vỏ sò, vỏ trứng và phấn viết bảng. Axit “ăn” đá vôi, sinh ra khí cacbonic CO₂ chính là các bọt khí sủi lên, cùng nước và muối canxi clorua tan trong dung dịch.",
        en: "Add hydrochloric acid to limestone and the surface fizzes vigorously as the rock slowly dissolves. Limestone is calcium carbonate, CaCO₃ — the same substance as seashells, eggshells and chalk. The acid “eats” the limestone, producing carbon dioxide, CO₂ — the fizzing bubbles — plus water and dissolved calcium chloride.",
      },
      intermediate: {
        vi: "Bản chất là ion H⁺ của axit tấn công ion cacbonat CO₃²⁻ trong đá: CaCO₃ + 2H⁺ → Ca²⁺ + CO₂↑ + H₂O. Ion Cl⁻ đứng ngoài không thay đổi. Cảnh 3D vẽ đơn giản hoá các ion này cho dễ đếm nguyên tử — trong cốc thật chỉ có ion Ca²⁺, H⁺, Cl⁻ và khí CO₂ thoát ra.",
        en: "At heart, the acid's H⁺ ions attack the carbonate ions, CO₃²⁻, in the rock: CaCO₃ + 2H⁺ → Ca²⁺ + CO₂↑ + H₂O. The Cl⁻ ions watch unchanged. The 3D scene simplifies these ions so atoms are easy to count — in a real beaker there are only Ca²⁺, H⁺ and Cl⁻ ions, plus escaping CO₂ gas.",
      },
      advanced: {
        vi: "Nhận biết khí CO₂ bằng nước vôi trong: dẫn khí qua dung dịch canxi hiđroxit, nước vôi hoá đục trắng vì tạo lại kết tủa CaCO₃. Cùng phản ứng này khiến mưa axit bào mòn tượng đá vôi và đá cẩm thạch ngoài trời qua nhiều thập kỷ — axit yếu hơn, nhưng thời gian dài hơn rất nhiều.",
        en: "Test for CO₂ with limewater: bubble the gas through calcium hydroxide solution and it turns milky white as CaCO₃ precipitate forms again. The same reaction lets acid rain slowly eat away limestone and marble statues outdoors over decades — a weaker acid, but far more time.",
      },
    },
    fact: {
      vi: "Vỏ trứng ngâm trong giấm (axit axetic loãng) cũng sủi bọt y hệt và tan dần sau vài ngày, để lại quả trứng “cao su” chỉ còn màng — vì vỏ trứng cũng là CaCO₃ như đá vôi.",
      en: "An eggshell soaked in vinegar (dilute ethanoic acid) fizzes in exactly the same way and dissolves over a few days, leaving a rubbery membrane-only egg — because eggshell is CaCO₃, just like limestone.",
    },
  },
  "iron-copper-sulfate": {
    name: { vi: "Sắt + đồng sunfat", en: "Iron + copper sulfate" },
    tagline: {
      vi: "Phản ứng thế — sắt đẩy đồng ra khỏi dung dịch xanh, đồng bám thành lớp nâu đỏ (cảnh ion đơn giản hoá).",
      en: "Displacement — iron pushes copper out of the blue solution and copper coats the iron (simplified ionic scene).",
    },
    why: {
      simple: {
        vi: "Thả đinh sắt vào dung dịch đồng sunfat màu xanh lam, sau ít phút đinh phủ một lớp đồng màu nâu đỏ và màu xanh của dung dịch nhạt dần. Sắt hoạt động hoá học mạnh hơn đồng nên nó “đẩy” đồng ra khỏi muối của đồng: đồng bám lên đinh, sắt tan vào dung dịch thành sắt sunfat.",
        en: "Put an iron nail into blue copper sulfate solution and within minutes the nail gains a reddish-brown coating of copper while the blue colour fades. Iron is more reactive than copper, so it “pushes” copper out of its salt: copper deposits on the nail and iron dissolves as iron sulfate.",
      },
      intermediate: {
        vi: "Bản chất là chuyển electron: mỗi nguyên tử sắt nhường 2 electron thành ion Fe²⁺, mỗi ion Cu²⁺ nhận 2 electron đó và trở lại thành nguyên tử đồng kim loại; ion sunfat SO₄²⁻ đứng ngoài không thay đổi. Phương trình ion rút gọn: Fe + Cu²⁺ → Fe²⁺ + Cu. Cảnh 3D đơn giản hoá các ion này cho dễ đếm nguyên tử.",
        en: "At heart this is electron transfer: each iron atom gives up 2 electrons to become an Fe²⁺ ion, and each Cu²⁺ ion takes those 2 electrons and turns back into a copper metal atom; the sulfate ions, SO₄²⁻, watch unchanged. Net ionic equation: Fe + Cu²⁺ → Fe²⁺ + Cu. The 3D scene simplifies these ions for easy atom counting.",
      },
      advanced: {
        vi: "Màu xanh lam là màu của ion Cu²⁺ ngậm nước; khi Cu²⁺ bị lấy đi, dung dịch chuyển dần sang xanh lục nhạt của ion Fe²⁺. Panel nguyên tử ghi đồng có 1 electron hoá trị (electron 4s), nhưng ion Cu²⁺ trong dung dịch đã mất thêm một electron 3d nữa — kim loại chuyển tiếp thường nhường electron ở cả hai lớp này.",
        en: "The blue colour belongs to hydrated Cu²⁺ ions; as they are removed, the solution turns the pale green of Fe²⁺ ions. The atom panel lists copper with 1 valence electron (the 4s electron), yet the Cu²⁺ ion in solution has also lost one 3d electron — transition metals commonly give up electrons from both shells.",
      },
    },
    fact: {
      vi: "Đây là bằng chứng kinh điển cho dãy hoạt động hoá học: sắt đứng trên đồng nên đẩy được đồng ra khỏi dung dịch muối của nó — chiều ngược lại, đồng ngâm trong dung dịch sắt sunfat, không có gì xảy ra.",
      en: "This is the classic evidence for the reactivity series: iron sits above copper, so it displaces copper from its salt solution — in reverse, copper in iron sulfate solution does nothing at all.",
    },
  },
  precipitation: {
    name: { vi: "Kết tủa bạc clorua", en: "Silver chloride precipitation" },
    tagline: {
      vi: "Hai dung dịch trong suốt trộn nhau thành kết tủa trắng — AgNO₃ + NaCl → AgCl↓ + NaNO₃ (cảnh ion đơn giản hoá).",
      en: "Two clear solutions mix into a white precipitate — AgNO₃ + NaCl → AgCl↓ + NaNO₃ (simplified ionic scene).",
    },
    why: {
      simple: {
        vi: "Trộn dung dịch bạc nitrat trong suốt với dung dịch muối ăn cũng trong suốt, hỗn hợp lập tức hoá đục trắng như sữa. Một chất rắn mới, bạc clorua AgCl, vừa sinh ra và không tan trong nước nên nó hiện thành các hạt trắng lơ lửng rồi lắng xuống — đó gọi là kết tủa.",
        en: "Mix clear silver nitrate solution with equally clear salt solution and the mixture instantly turns milky white. A new solid, silver chloride, AgCl, has formed and will not dissolve in water, so it appears as white particles floating, then settling — that is a precipitate.",
      },
      intermediate: {
        vi: "Bản chất chỉ là hai ion gặp nhau: Ag⁺ + Cl⁻ → AgCl↓. Ion Na⁺ và NO₃⁻ vẫn tan, đứng ngoài không thay đổi — ion khán giả. Cảnh 3D đơn giản hoá thành các đơn vị AgNO₃, NaCl và AgCl cho dễ đếm nguyên tử; trong cốc thật, trước phản ứng chỉ có các ion tách rời trong nước.",
        en: "At heart, just two ions meet: Ag⁺ + Cl⁻ → AgCl↓. The Na⁺ and NO₃⁻ ions stay dissolved and unchanged — spectator ions. The 3D scene simplifies this into AgNO₃, NaCl and AgCl units for easy atom counting; in a real beaker, before the reaction there are only separate ions in water.",
      },
      advanced: {
        vi: "Kết tủa AgCl trắng sẽ sẫm dần thành xám rồi đen khi để ngoài sáng, vì ánh sáng khử ion Ag⁺ thành bạc kim loại li ti. Tính nhạy sáng của các muối bạc halogenua chính là nền tảng của phim chụp ảnh cổ điển — và phản ứng này cũng là phép thử nhận biết ion clorua trong phòng thí nghiệm.",
        en: "White AgCl precipitate slowly darkens to grey, then black, in the light, because light reduces Ag⁺ ions to specks of metallic silver. This light sensitivity of silver halides is the basis of classic photographic film — and the reaction is also the laboratory test for chloride ions.",
      },
    },
    fact: {
      vi: "Chỉ cần một giọt dung dịch bạc nitrat vào nước muối loãng là thấy ngay vệt đục trắng — độ nhạy ấy khiến phản ứng này thành phép thử clorua chuẩn, dù bạc là kim loại đắt tiền.",
      en: "A single drop of silver nitrate solution in dilute salt water gives an instant white cloudiness — that sensitivity makes this the standard chloride test, even though silver is an expensive metal.",
    },
  },
  "peroxide-decomposition": {
    name: { vi: "Phân huỷ hiđro peoxit", en: "Hydrogen peroxide decomposition" },
    tagline: {
      vi: "Chất xúc tác làm hiđro peoxit sủi bọt oxi — 2H₂O₂ → 2H₂O + O₂↑, xúc tác không bị tiêu hao.",
      en: "A catalyst makes hydrogen peroxide fizz with oxygen — 2H₂O₂ → 2H₂O + O₂↑, and the catalyst is not used up.",
    },
    why: {
      simple: {
        vi: "Hiđro peoxit H₂O₂ — chất sát trùng quen thuộc, họ hàng gần của nước nhưng thừa một nguyên tử oxi — tự nó phân huỷ rất chậm. Thêm một nhúm bột mangan đioxit MnO₂ đen, dung dịch sủi bọt mạnh ngay: H₂O₂ tách thành nước và khí oxi O₂, còn bột đen vẫn nguyên vẹn ở đáy cốc.",
        en: "Hydrogen peroxide, H₂O₂ — the familiar antiseptic, a close relative of water with one extra oxygen atom — decomposes only very slowly on its own. Add a pinch of black manganese dioxide, MnO₂, powder and it fizzes vigorously at once: H₂O₂ splits into water and oxygen gas, O₂, while the black powder sits unchanged at the bottom.",
      },
      intermediate: {
        vi: "MnO₂ là chất xúc tác: nó mở một đường phản ứng nhanh hơn nhưng không bị tiêu hao, nên cân lại sau phản ứng vẫn đủ khối lượng và dùng tiếp được. Trong cơ thể, enzyme catalaza làm đúng việc này — đó là lý do H₂O₂ sủi bọt khi chạm vào vết xước hay miếng gan tươi. Khí sinh ra làm que đóm còn tàn đỏ bùng cháy lại: phép thử nhận biết oxi.",
        en: "MnO₂ is a catalyst: it opens a faster reaction pathway but is not consumed, so it weighs the same afterwards and can be reused. In the body, the enzyme catalase does exactly this job — which is why peroxide fizzes on a graze or a piece of fresh liver. The gas relights a glowing splint: the standard test for oxygen.",
      },
      advanced: {
        vi: "Phân tử H₂O₂ có hình “xiên” không phẳng — hai hiđro nằm lệch hai phía của liên kết O–O, như bìa sách mở hé. Liên kết đơn O–O này yếu bất thường, nên phân tử dễ gãy ngay tại đó để nhả O₂. Chất xúc tác hạ thấp năng lượng hoạt hoá cần vượt qua, nhưng không làm thay đổi năng lượng tổng của phản ứng.",
        en: "The H₂O₂ molecule has a skew, non-flat shape — its two hydrogens sit twisted either side of the O–O bond, like a half-open book. That O–O single bond is unusually weak, so the molecule readily breaks there to release O₂. A catalyst lowers the activation energy barrier, but does not change the reaction's overall energy change.",
      },
    },
    fact: {
      vi: "Thí nghiệm “kem đánh răng cho voi” nổi tiếng chính là phản ứng này cộng thêm xà phòng: oxi sinh ra nhanh đến mức đẩy bọt xà phòng phun thành cột — vẫn chỉ là H₂O₂, chất xúc tác và nước rửa chén.",
      en: "The famous “elephant's toothpaste” demonstration is this very reaction plus soap: oxygen forms so fast it blasts soap foam out in a column — yet it is only H₂O₂, a catalyst and washing-up liquid.",
    },
  },
};

export const EXPANSION_A_LESSONS: Partial<Record<ReactionId, LessonDefinition>> = {
  photosynthesis: {
    atomElements: ["C", "O", "H"],
    steps: [
      {
        title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
        body: {
          vi: "Gặp ba “nhân vật” của bài học: cacbon (C) xám — khung xương của mọi phân tử đường, oxi (O) đỏ quen thuộc, và hiđro (H) nhỏ, trắng, đến cùng các phân tử nước.",
          en: "Meet the lesson's three characters: carbon (C), grey — the backbone of every sugar molecule; familiar red oxygen (O); and hydrogen (H), small and white, arriving with the water molecules.",
        },
        detail: {
          vi: "Số electron bằng số hiệu nguyên tử: cacbon 6, oxi 8, hiđro 1. Trong lá cây, cacbon đến từ khí CO₂ trong không khí, còn oxi và hiđro đến phần lớn từ nước hút lên từ rễ — hai nguyên liệu duy nhất của quang hợp, cộng thêm ánh sáng.",
          en: "Electron count equals atomic number: carbon 6, oxygen 8, hydrogen 1. In a leaf, the carbon arrives as CO₂ gas from the air, while oxygen and hydrogen come mostly from water drawn up from the roots — photosynthesis has just these two raw materials, plus light.",
        },
      },
      {
        title: { vi: "Electron hoá trị", en: "Valence electrons" },
        body: {
          vi: "Nhìn lớp ngoài cùng (tô vàng): cacbon có 4 electron hoá trị và có thể tạo tới bốn liên kết — lý do nó dựng được cả khung vòng của phân tử đường. Oxi có 6 electron hoá trị, cần thêm 2 để đủ 8, nên nó thường tạo hai liên kết. Hiđro chỉ có 1 electron, cần thêm 1 để đủ 2, nên tạo một liên kết.",
          en: "Look at the outermost shell (highlighted gold): carbon has 4 valence electrons and can form up to four bonds — which is why it can build the whole ring framework of a sugar molecule. Oxygen has 6 valence electrons and needs 2 more to reach 8, so it usually forms two bonds. Hydrogen has just 1 electron and needs 1 more to reach 2, so it forms one bond.",
        },
        detail: {
          vi: "Trong CO₂, cacbon dùng hai liên kết đôi với hai oxi; trong nước, oxi dùng hai liên kết đơn với hai hiđro. Quang hợp không tạo ra nguyên tử mới — nó chỉ sắp xếp lại các liên kết này thành glucozơ và O₂, và việc sắp xếp lại ấy cần năng lượng ánh sáng.",
          en: "In CO₂, carbon holds two double bonds to two oxygens; in water, oxygen holds two single bonds to two hydrogens. Photosynthesis creates no new atoms — it only rearranges these bonds into glucose and O₂, and that rearrangement needs light energy.",
        },
      },
      {
        title: { vi: "Hình thành liên kết", en: "Bonds form" },
        body: {
          vi: "Xem cảnh biến hình: sáu phân tử CO₂ và sáu phân tử H₂O tháo các liên kết cũ và ghép lại thành một phân tử glucozơ dạng vòng cùng sáu phân tử O₂ thoát ra. Trong lá thật, việc này diễn ra qua hàng chục bước trung gian dưới ánh sáng — cảnh ở đây gộp tất cả thành một chuyển động.",
          en: "Watch the morphing scene: six CO₂ molecules and six H₂O molecules undo their old bonds and regroup into one ring-shaped glucose molecule plus six O₂ molecules that drift away. In a real leaf this happens through dozens of intermediate steps powered by light — the scene merges them into one motion.",
        },
        detail: {
          vi: "Chuỗi thật có hai pha: pha sáng tách nước, nhả O₂ và nạp năng lượng vào các phân tử mang; chu trình Calvin dùng năng lượng ấy gắn CO₂ thành đường. Khí O₂ nhả ra đến từ nước bị tách, không phải từ CO₂ — thí nghiệm đồng vị oxi-18 đã chứng minh.",
          en: "The real chain has two stages: the light reactions split water, release O₂ and load energy into carrier molecules; the Calvin cycle spends that energy fixing CO₂ into sugar. The O₂ released comes from the split water, not from CO₂ — oxygen-18 isotope experiments proved it.",
        },
      },
      {
        title: { vi: "Vòng glucozơ và khí oxi", en: "The glucose ring and oxygen gas" },
        body: {
          vi: "Sản phẩm nằm yên sau phản ứng: phân tử glucozơ cuộn thành vòng gồm năm nguyên tử cacbon và một nguyên tử oxi, cacbon thứ sáu chìa ra ngoài vòng; xung quanh là sáu phân tử O₂. Năng lượng ánh sáng giờ nằm lưu trong các liên kết của đường.",
          en: "The products at rest: the glucose molecule curls into a ring of five carbon atoms and one oxygen atom, with the sixth carbon sticking out of the ring; around it sit six O₂ molecules. The light energy is now stored in the sugar's bonds.",
        },
        detail: {
          vi: "Cây hiếm khi giữ glucozơ nguyên dạng lâu: nó nối các phân tử glucozơ thành tinh bột để dự trữ trong lá, củ và hạt — chính là tinh bột trong cơm và khoai ta ăn — hoặc thành xenlulozơ xây thành tế bào và gỗ.",
          en: "Plants rarely keep glucose as it is for long: they join glucose molecules into starch for storage in leaves, tubers and seeds — the very starch in the rice and potatoes we eat — or into cellulose for cell walls and wood.",
        },
      },
      {
        title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
        body: {
          vi: "Thu toàn cảnh: 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂. Đếm lại: trước có 6 C, 12 H và 18 O — sau vẫn đúng 6 C, 12 H và 18 O. Đây là phương trình tổng đơn giản hoá: nó tóm tắt hàng chục bước thật trong lá thành một dòng duy nhất.",
          en: "Zoom out: 6CO₂ + 6H₂O → C₆H₁₂O₆ + 6O₂. Count again: before, 6 C, 12 H and 18 O — after, still exactly 6 C, 12 H and 18 O. This is a simplified overall equation: it summarises dozens of real steps inside the leaf in a single line.",
        },
        detail: {
          vi: "Phương trình tổng giấu đi chất diệp lục, các phân tử mang năng lượng và chu trình Calvin, nhưng nó giữ đúng điều cốt lõi: nguyên tử được bảo toàn, và năng lượng ánh sáng được lưu thành năng lượng hoá học trong đường — nguồn năng lượng của gần như mọi chuỗi thức ăn trên Trái Đất.",
          en: "The overall equation hides the chlorophyll, the energy carriers and the Calvin cycle, but it keeps the essentials right: atoms are conserved, and light energy is stored as chemical energy in sugar — the energy source of almost every food chain on Earth.",
        },
      },
    ],
  },
  respiration: {
    atomElements: ["C", "O", "H"],
    steps: [
      {
        title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
        body: {
          vi: "Gặp lại cacbon (C) xám và oxi (O) đỏ của bài quang hợp — vì hô hấp tế bào chính là câu chuyện ấy chạy ngược chiều. Hiđro (H) nhỏ, trắng cũng trở lại, lần này đến cùng phân tử đường glucozơ.",
          en: "Meet carbon (C), grey, and oxygen (O), red, from the Photosynthesis lesson again — because cellular respiration is that story run in reverse. Hydrogen (H), small and white, is back too, this time arriving with the glucose molecule.",
        },
        detail: {
          vi: "Số electron bằng số hiệu nguyên tử: cacbon 6, oxi 8, hiđro 1. Mọi tế bào sống đều hô hấp — kể cả tế bào lá cây, ngày lẫn đêm. Quang hợp chỉ diễn ra khi có sáng; hô hấp thì không bao giờ nghỉ chừng nào tế bào còn sống.",
          en: "Electron count equals atomic number: carbon 6, oxygen 8, hydrogen 1. Every living cell respires — including leaf cells, day and night. Photosynthesis only runs in the light; respiration never pauses while the cell is alive.",
        },
      },
      {
        title: { vi: "Electron hoá trị", en: "Valence electrons" },
        body: {
          vi: "Nhìn lớp ngoài cùng (tô vàng): cacbon có 4 electron hoá trị, oxi có 6, hiđro có 1. Trong glucozơ, cacbon liên kết với cacbon, hiđro và oxi; hô hấp tháo các liên kết ấy ra và ghép cacbon với oxi thành CO₂ — cách sắp xếp bền hơn, nên năng lượng thừa được giải phóng.",
          en: "Look at the outermost shell (highlighted gold): carbon has 4 valence electrons, oxygen 6, hydrogen 1. In glucose, carbon is bonded to carbon, hydrogen and oxygen; respiration undoes those bonds and pairs carbon with oxygen as CO₂ — a more stable arrangement, so the spare energy is released.",
        },
        detail: {
          vi: "Khác với đốt cháy ngoài lửa, tế bào tháo glucozơ qua nhiều bước nhỏ có enzyme kiểm soát, gói năng lượng dần vào phân tử ATP thay vì để thoát thành nhiệt và ánh sáng một lần. Oxi là chất nhận electron cuối cùng của chuỗi, và nước được tạo thành ở bước cuối ấy.",
          en: "Unlike burning in a flame, the cell dismantles glucose in many small, enzyme-controlled steps, packaging the energy gradually into ATP instead of letting it escape as heat and light at once. Oxygen is the chain's final electron acceptor, and water forms at that last step.",
        },
      },
      {
        title: { vi: "Hình thành liên kết", en: "Bonds form" },
        body: {
          vi: "Xem cảnh biến hình chạy ngược bài trước: một phân tử glucozơ dạng vòng và sáu phân tử O₂ tháo liên kết, sắp xếp lại thành sáu phân tử CO₂ và sáu phân tử H₂O. Trong tế bào thật, việc này qua ba chặng — đường phân, chu trình Krebs và chuỗi truyền electron.",
          en: "Watch the morphing scene run backwards from the last lesson: one ring-shaped glucose molecule and six O₂ molecules undo their bonds and rearrange into six CO₂ molecules and six H₂O molecules. In a real cell this runs in three stages — glycolysis, the Krebs cycle and the electron transport chain.",
        },
        detail: {
          vi: "Đường phân diễn ra ở tế bào chất và chưa cần oxi; hai chặng sau diễn ra trong ti thể và cho phần lớn ATP. Chính vì vậy ti thể được gọi là “nhà máy năng lượng” của tế bào — và cũng là lý do ta phải hít oxi liên tục.",
          en: "Glycolysis happens in the cytoplasm and needs no oxygen yet; the two later stages run in the mitochondria and yield most of the ATP. That is why mitochondria are called the cell's “power stations” — and why we must keep breathing oxygen in.",
        },
      },
      {
        title: { vi: "CO₂ và nước rời tế bào", en: "CO₂ and water leave the cell" },
        body: {
          vi: "Sản phẩm nằm yên sau phản ứng: sáu phân tử CO₂ thẳng hàng và sáu phân tử H₂O gấp khúc, tách rời nhau. CO₂ theo máu lên phổi và rời cơ thể theo hơi thở ra; nước nhập vào lượng nước chung của tế bào.",
          en: "The products at rest: six linear CO₂ molecules and six bent H₂O molecules, separated from each other. The CO₂ travels in the blood to the lungs and leaves the body in exhaled breath; the water joins the cell's general water supply.",
        },
        detail: {
          vi: "Một phân tử glucozơ cho khoảng 30–32 phân tử ATP theo ước tính hiện đại; sách cũ ghi 36–38 vì cách tính chi phí vận chuyển khác nhau, và con số thật còn tuỳ loại tế bào. ATP sau đó chi trả cho co cơ, dẫn truyền thần kinh và mọi việc tế bào làm.",
          en: "One glucose molecule yields about 30–32 ATP molecules by modern estimates; older books say 36–38 because they count transport costs differently, and the true figure varies by cell type. That ATP then pays for muscle contraction, nerve signals and everything else the cell does.",
        },
      },
      {
        title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
        body: {
          vi: "Thu toàn cảnh: C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O. Đếm lại: trước có 6 C, 12 H và 18 O — sau vẫn đúng 6 C, 12 H và 18 O. Đây là phương trình tổng đơn giản hoá của hàng chục bước enzyme trong tế bào, và là chiều ngược chính xác của quang hợp.",
          en: "Zoom out: C₆H₁₂O₆ + 6O₂ → 6CO₂ + 6H₂O. Count again: before, 6 C, 12 H and 18 O — after, still exactly 6 C, 12 H and 18 O. This is a simplified overall equation for dozens of enzyme steps in the cell, and the exact reverse of photosynthesis.",
        },
        detail: {
          vi: "Đặt hai bài cạnh nhau sẽ thấy vòng tuần hoàn cacbon: quang hợp lưu năng lượng ánh sáng vào đường và nhả O₂; hô hấp rút năng lượng ấy ra dùng và trả CO₂ về không khí. Nguyên tử cứ quay vòng — chỉ có năng lượng là chảy một chiều qua hệ sống.",
          en: "Put the two lessons side by side and the carbon cycle appears: photosynthesis stores light energy in sugar and releases O₂; respiration draws that energy out and returns CO₂ to the air. Atoms keep cycling — only energy flows one way through living systems.",
        },
      },
    ],
  },
  "limestone-acid": {
    atomElements: ["Ca", "Cl"],
    steps: [
      {
        title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
        body: {
          vi: "Gặp canxi (Ca) xanh ngọc — kim loại trong đá vôi, xương và vỏ sò — và clo (Cl) xanh lá, đến cùng axit clohidric. Bài này còn ba nhân vật phụ: cacbon xám và oxi đỏ trong đá vôi, hiđro trắng trong axit.",
          en: "Meet calcium (Ca), teal-green — the metal in limestone, bones and seashells — and chlorine (Cl), green, arriving with the hydrochloric acid. This lesson has three supporting characters: grey carbon and red oxygen in the limestone, and white hydrogen in the acid.",
        },
        detail: {
          vi: "Số electron bằng số hiệu nguyên tử: canxi 20, clo 17. Ngoài đời, nhỏ axit lên đá vôi là thấy sủi bọt ngay — dấu hiệu kinh điển để nhận biết đá cacbonat, và cũng là điều xảy ra khi giấm chạm vỏ trứng.",
          en: "Electron count equals atomic number: calcium 20, chlorine 17. In real life, a drop of acid on limestone fizzes at once — the classic field test for carbonate rock, and the same thing that happens when vinegar touches an eggshell.",
        },
      },
      {
        title: { vi: "Electron hoá trị", en: "Valence electrons" },
        body: {
          vi: "Nhìn lớp ngoài cùng (tô vàng): canxi có 2 electron hoá trị và đã nhường cả hai trong đá vôi, thành ion Ca²⁺. Clo có 7 electron hoá trị, thiếu đúng 1 — trong axit, clo ở dạng ion Cl⁻ đã nhận đủ electron và sẽ đứng ngoài suốt phản ứng.",
          en: "Look at the outermost shell (highlighted gold): calcium has 2 valence electrons and has already given both away in the limestone, becoming a Ca²⁺ ion. Chlorine has 7 valence electrons, one short — in the acid it is present as Cl⁻, already complete, and it will watch from the sidelines throughout.",
        },
        detail: {
          vi: "Nhân vật chính thật sự là ion H⁺ của axit và ion cacbonat CO₃²⁻ của đá vôi: H⁺ tấn công cacbonat, biến nó thành khí CO₂ và nước. Ca²⁺ chỉ đơn giản rời đá, tan vào dung dịch; Cl⁻ không thay đổi gì từ đầu đến cuối.",
          en: "The real main characters are the acid's H⁺ ions and the limestone's carbonate ions, CO₃²⁻: H⁺ attacks carbonate and turns it into CO₂ gas and water. Ca²⁺ simply leaves the rock and dissolves; Cl⁻ changes in no way from start to finish.",
        },
      },
      {
        title: { vi: "Hình thành liên kết", en: "Bonds form" },
        body: {
          vi: "Xem cảnh ion đơn giản hoá: một đơn vị CaCO₃ và hai phân tử HCl sắp xếp lại — cacbonat nhận hiđro, tách thành phân tử CO₂ bay lên (chính là bọt khí sủi) và một phân tử nước, còn Ca²⁺ ở lại cùng hai Cl⁻ trong dung dịch.",
          en: "Watch the simplified ionic scene: one CaCO₃ unit and two HCl molecules rearrange — the carbonate takes up hydrogen and splits into a CO₂ molecule that rises away (the fizzing bubbles themselves) and a water molecule, while Ca²⁺ stays behind with the two Cl⁻ ions in solution.",
        },
        detail: {
          vi: "Phương trình ion rút gọn chỉ còn CaCO₃ + 2H⁺ → Ca²⁺ + CO₂↑ + H₂O — Cl⁻ là ion khán giả. Trong cốc thật không có phân tử HCl rời: axit tồn tại dạng ion H⁺ và Cl⁻ tách nhau trong nước, và cảnh vẽ gộp chúng lại cho dễ đếm.",
          en: "The net ionic equation is just CaCO₃ + 2H⁺ → Ca²⁺ + CO₂↑ + H₂O — Cl⁻ is a spectator ion. In a real beaker there are no separate HCl molecules: the acid exists as H⁺ and Cl⁻ ions separated in water, and the scene draws them together for easy counting.",
        },
      },
      {
        title: { vi: "Khí CO₂ thoát ra, ion ở lại", en: "CO₂ escapes, ions stay behind" },
        body: {
          vi: "Sản phẩm nằm yên sau phản ứng: phân tử CO₂ thẳng hàng đã rời khỏi dung dịch, một phân tử nước gấp khúc, và ion Ca²⁺ xanh ngọc đứng giữa hai ion Cl⁻ xanh lá. Tên “canxi clorua CaCl₂” chỉ là tỉ lệ ion 1 : 2 trong dung dịch, không phải một cụm dính chặt.",
          en: "The products at rest: the linear CO₂ molecule has left the solution, a bent water molecule remains, and the teal-green Ca²⁺ ion sits between two green Cl⁻ ions. The name “calcium chloride, CaCl₂” is only the 1 : 2 ion ratio in solution, not a tightly bound cluster.",
        },
        detail: {
          vi: "Nhận biết khí thoát ra bằng nước vôi trong: dẫn CO₂ qua dung dịch canxi hiđroxit, nước vôi hoá đục trắng vì kết tủa CaCO₃ tạo thành trở lại — phản ứng của bài này chạy ngược một phần ngay trong ống nghiệm thử khí.",
          en: "Test the escaping gas with limewater: bubble CO₂ through calcium hydroxide solution and it turns milky white as CaCO₃ precipitate forms again — this lesson's reaction running partly in reverse inside the gas-test tube.",
        },
      },
      {
        title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
        body: {
          vi: "Thu toàn cảnh: CaCO₃ + 2HCl → CaCl₂ + CO₂↑ + H₂O. Đếm lại: trước có 1 Ca, 1 C, 3 O, 2 H và 2 Cl — sau vẫn đúng như vậy. Cảnh ion ở đây là đơn giản hoá; phương trình ion rút gọn CaCO₃ + 2H⁺ → Ca²⁺ + CO₂↑ + H₂O mới là bản chất trong cốc.",
          en: "Zoom out: CaCO₃ + 2HCl → CaCl₂ + CO₂↑ + H₂O. Count again: before, 1 Ca, 1 C, 3 O, 2 H and 2 Cl — afterwards, exactly the same. The ionic scene here is simplified; the net ionic equation CaCO₃ + 2H⁺ → Ca²⁺ + CO₂↑ + H₂O is what really happens in the beaker.",
        },
        detail: {
          vi: "Cùng phản ứng này diễn ra chậm rãi ngoài trời: mưa axit bào mòn tượng và mặt tiền đá vôi, đá cẩm thạch qua nhiều thập kỷ. Axit trong mưa yếu hơn axit clohidric rất nhiều, nhưng nó rơi xuống năm này qua năm khác không ngừng.",
          en: "The same reaction runs slowly outdoors: acid rain eats away limestone and marble statues and facades over decades. Rain acid is far weaker than hydrochloric acid, but it falls year after year without stopping.",
        },
      },
    ],
  },
  "iron-copper-sulfate": {
    atomElements: ["Fe", "Cu"],
    steps: [
      {
        title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
        body: {
          vi: "Gặp hai kim loại chuyển tiếp: sắt (Fe) cam — kim loại của chiếc đinh — và đồng (Cu) nâu đồng, kim loại của dây điện. Bài này còn ion sunfat đi kèm: lưu huỳnh (S) vàng ở giữa, bao quanh bởi bốn oxi đỏ.",
          en: "Meet two transition metals: iron (Fe), orange — the metal of the nail — and copper (Cu), copper-brown, the metal of electrical wire. This lesson also carries the sulfate ion: yellow sulfur (S) at the centre, surrounded by four red oxygens.",
        },
        detail: {
          vi: "Số electron bằng số hiệu nguyên tử: sắt 26, đồng 29. Ngoài đời, đinh sắt ngâm trong dung dịch đồng sunfat xanh lam sẽ phủ dần một lớp đồng nâu đỏ, còn màu xanh của dung dịch nhạt đi — hai thay đổi nhìn thấy được bằng mắt thường.",
          en: "Electron count equals atomic number: iron 26, copper 29. In real life, an iron nail in blue copper sulfate solution gradually gains a reddish-brown copper coating while the blue colour fades — two changes you can watch with the naked eye.",
        },
      },
      {
        title: { vi: "Electron hoá trị", en: "Valence electrons" },
        body: {
          vi: "Nhìn lớp ngoài cùng (tô vàng): panel ghi sắt có 2 electron hoá trị, đồng có 1. Sắt sẵn sàng nhường cả 2 electron ấy thành ion Fe²⁺. Đồng trong dung dịch đang ở dạng ion Cu²⁺ — nó đã mất electron ngoài cùng và một electron ở lớp trong nữa, nên đang “thiếu” 2 electron.",
          en: "Look at the outermost shell (highlighted gold): the panel lists iron with 2 valence electrons and copper with 1. Iron is ready to give both of its electrons away, becoming Fe²⁺. Copper in the solution is present as Cu²⁺ ions — it has lost its outer electron and one more from an inner shell, so it is “short” of 2 electrons.",
        },
        detail: {
          vi: "Kim loại chuyển tiếp như sắt và đồng có thể nhường electron ở cả lớp 4s lẫn lớp 3d, nên số electron hoá trị trên panel chỉ kể lớp ngoài cùng. Cu²⁺ nhận lại đúng 2 electron là trở thành nguyên tử đồng trung hoà — khớp trọn với 2 electron sắt nhường ra.",
          en: "Transition metals such as iron and copper can give up electrons from both the 4s and 3d shells, so the panel's valence count only lists the outermost shell. Cu²⁺ taking back exactly 2 electrons becomes a neutral copper atom again — a perfect match for the 2 electrons iron gives away.",
        },
      },
      {
        title: { vi: "Hình thành liên kết", en: "Bonds form" },
        body: {
          vi: "Xem cảnh ion đơn giản hoá: nguyên tử sắt nhường 2 electron cho ion Cu²⁺; đồng trở lại dạng kim loại và bám thành lớp phủ, sắt tan vào dung dịch thành Fe²⁺. Ion sunfat — lưu huỳnh vàng giữa bốn oxi đỏ — đứng ngoài, không thay đổi.",
          en: "Watch the simplified ionic scene: the iron atom hands 2 electrons to the Cu²⁺ ion; copper returns to metal form and deposits as a coating, while iron dissolves into the solution as Fe²⁺. The sulfate ion — yellow sulfur among four red oxygens — watches, unchanged.",
        },
        detail: {
          vi: "Phương trình ion rút gọn: Fe + Cu²⁺ → Fe²⁺ + Cu — sunfat là ion khán giả. Phản ứng chạy vì sắt đứng trên đồng trong dãy hoạt động hoá học: sắt “muốn” nhường electron hơn đồng, nên nó đẩy đồng ra khỏi dung dịch muối của đồng.",
          en: "The net ionic equation is Fe + Cu²⁺ → Fe²⁺ + Cu — sulfate is a spectator ion. The reaction runs because iron sits above copper in the reactivity series: iron “wants” to give up electrons more than copper does, so it pushes copper out of its salt solution.",
        },
      },
      {
        title: { vi: "Lớp đồng phủ và dung dịch nhạt màu", en: "The copper coat and the fading blue" },
        body: {
          vi: "Sản phẩm nằm yên sau phản ứng: nguyên tử đồng nâu đồng đã bám lên bề mặt sắt, còn ion Fe²⁺ cam ở lại trong dung dịch cùng ion sunfat. Màu xanh lam của Cu²⁺ biến mất dần, nhường chỗ cho màu xanh lục nhạt của Fe²⁺.",
          en: "The products at rest: the copper-brown copper atom has deposited onto the iron surface, while the orange Fe²⁺ ion remains in solution with the sulfate ion. The blue of Cu²⁺ gradually disappears, giving way to the pale green of Fe²⁺.",
        },
        detail: {
          vi: "Tên “sắt sunfat FeSO₄” chỉ là tỉ lệ ion 1 : 1 trong dung dịch, không phải một phân tử rời. Và chiều ngược lại không xảy ra: đồng ngâm trong dung dịch sắt sunfat nằm yên, vì đồng đứng dưới sắt trong dãy hoạt động hoá học.",
          en: "The name “iron sulfate, FeSO₄” is only the 1 : 1 ion ratio in solution, not a separate molecule. And the reverse does not happen: copper in iron sulfate solution just sits there, because copper sits below iron in the reactivity series.",
        },
      },
      {
        title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
        body: {
          vi: "Thu toàn cảnh: Fe + CuSO₄ → FeSO₄ + Cu. Đếm lại: trước có 1 Fe, 1 Cu, 1 S và 4 O — sau vẫn đúng như vậy. Cảnh ion ở đây là đơn giản hoá; bản chất trong cốc là Fe + Cu²⁺ → Fe²⁺ + Cu, với sunfat đứng ngoài làm khán giả.",
          en: "Zoom out: Fe + CuSO₄ → FeSO₄ + Cu. Count again: before, 1 Fe, 1 Cu, 1 S and 4 O — afterwards, exactly the same. The ionic scene here is simplified; the heart of it in the beaker is Fe + Cu²⁺ → Fe²⁺ + Cu, with sulfate watching from the sidelines.",
        },
        detail: {
          vi: "Đây là phản ứng thế và cũng là phản ứng oxi hoá – khử: sắt bị oxi hoá (nhường electron), Cu²⁺ bị khử (nhận electron). Nguyên tắc “kim loại mạnh hơn đẩy kim loại yếu hơn ra khỏi dung dịch muối” là cách dãy hoạt động hoá học được xây dựng từ những thí nghiệm như thế này.",
          en: "This is a displacement reaction and also a redox reaction: iron is oxidised (gives electrons), Cu²⁺ is reduced (gains electrons). The rule “a more reactive metal displaces a less reactive one from its salt solution” is how the reactivity series was built, from experiments exactly like this.",
        },
      },
    ],
  },
  precipitation: {
    atomElements: ["Ag", "Cl"],
    steps: [
      {
        title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
        body: {
          vi: "Gặp bạc (Ag) xám bạc — kim loại quý của trang sức và phim ảnh — và clo (Cl) xanh lá, đến cùng dung dịch muối ăn. Bài này còn hai nhân vật khán giả: natri trong muối và ion nitrat đi kèm bạc.",
          en: "Meet silver (Ag), silver-grey — the precious metal of jewellery and photographic film — and chlorine (Cl), green, arriving with the salt solution. This lesson has two spectator characters: the sodium in the salt and the nitrate ion that accompanies the silver.",
        },
        detail: {
          vi: "Số electron bằng số hiệu nguyên tử: bạc 47, clo 17. Cả hai dung dịch ban đầu đều trong suốt không màu — điều kỳ lạ của bài này là trộn hai chất lỏng trong suốt lại được một chất rắn trắng đục như sữa.",
          en: "Electron count equals atomic number: silver 47, chlorine 17. Both starting solutions are clear and colourless — the strange thing in this lesson is that mixing two clear liquids produces a milky white solid.",
        },
      },
      {
        title: { vi: "Electron hoá trị", en: "Valence electrons" },
        body: {
          vi: "Nhìn lớp ngoài cùng (tô vàng): bạc có 1 electron hoá trị và đã nhường nó trong dung dịch, thành ion Ag⁺. Clo có 7 electron hoá trị, đã nhận thêm 1 trong muối ăn, thành ion Cl⁻. Cả hai ion đều “đủ” electron — nhưng chúng vẫn hút nhau rất mạnh.",
          en: "Look at the outermost shell (highlighted gold): silver has 1 valence electron and has already given it away in solution, becoming Ag⁺. Chlorine has 7 valence electrons and has already gained one more in the salt, becoming Cl⁻. Both ions are electronically “complete” — yet they still attract each other strongly.",
        },
        detail: {
          vi: "Lực hút ở đây là giữa hai điện tích trái dấu, 1+ và 1−. Hầu hết muối bạc tan được trong nước, nhưng bạc clorua thì gần như không: khi Ag⁺ gặp Cl⁻, chúng rời dung dịch và khoá chặt vào nhau thành chất rắn.",
          en: "The attraction here is between opposite charges, 1+ and 1−. Most silver salts dissolve in water, but silver chloride almost completely refuses: when Ag⁺ meets Cl⁻, they leave the solution and lock tightly together as a solid.",
        },
      },
      {
        title: { vi: "Hình thành liên kết", en: "Bonds form" },
        body: {
          vi: "Xem cảnh ion đơn giản hoá: đơn vị AgNO₃ và NaCl sắp xếp lại — Ag⁺ xám bạc bắt cặp với Cl⁻ xanh lá thành AgCl rắn trắng, còn Na⁺ và ion nitrat ở lại tan trong dung dịch. Trong cốc thật, trước phản ứng chỉ có các ion tách rời nhau trong nước.",
          en: "Watch the simplified ionic scene: AgNO₃ and NaCl units rearrange — silver-grey Ag⁺ pairs with green Cl⁻ to form solid white AgCl, while Na⁺ and the nitrate ion stay dissolved. In a real beaker, before the reaction there are only separate ions in water.",
        },
        detail: {
          vi: "Phương trình ion rút gọn chỉ còn Ag⁺ + Cl⁻ → AgCl↓ — Na⁺ và NO₃⁻ là ion khán giả, không thay đổi gì. Mũi tên ↓ ghi chất rắn kết tủa lắng xuống; đây là một trong những phản ứng kết tủa nhanh và dễ thấy nhất của hoá học trường học.",
          en: "The net ionic equation is just Ag⁺ + Cl⁻ → AgCl↓ — Na⁺ and NO₃⁻ are spectator ions, unchanged. The ↓ arrow marks the solid precipitate settling out; this is one of the fastest, most visible precipitation reactions in school chemistry.",
        },
      },
      {
        title: { vi: "Kết tủa trắng AgCl", en: "The white AgCl precipitate" },
        body: {
          vi: "Sản phẩm nằm yên sau phản ứng: các ion Ag⁺ và Cl⁻ khoá xen kẽ thành mạng rắn AgCl trắng — không phải từng phân tử rời — trong khi Na⁺ và NO₃⁻ vẫn bơi tự do trong dung dịch, đúng tỉ lệ của muối natri nitrat NaNO₃ còn tan.",
          en: "The products at rest: Ag⁺ and Cl⁻ ions lock alternately into a white AgCl solid lattice — not separate molecules — while Na⁺ and NO₃⁻ still swim freely in solution, in the ratio of the still-dissolved salt sodium nitrate, NaNO₃.",
        },
        detail: {
          vi: "Để kết tủa trắng ngoài sáng, nó sẫm dần thành xám rồi đen: ánh sáng khử Ag⁺ thành bạc kim loại li ti. Tính nhạy sáng ấy của muối bạc halogenua là nền tảng của phim chụp ảnh cổ điển — và là lý do dung dịch bạc nitrat được cất trong chai tối màu.",
          en: "Leave the white precipitate in the light and it darkens to grey, then black: light reduces Ag⁺ to specks of metallic silver. That light sensitivity of silver halides underpins classic photographic film — and is why silver nitrate solution is stored in dark bottles.",
        },
      },
      {
        title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
        body: {
          vi: "Thu toàn cảnh: AgNO₃ + NaCl → AgCl↓ + NaNO₃. Đếm lại: trước có 1 Ag, 1 N, 3 O, 1 Na và 1 Cl — sau vẫn đúng như vậy. Cảnh ion ở đây là đơn giản hoá; bản chất trong cốc chỉ là Ag⁺ + Cl⁻ → AgCl↓, hai ion khán giả còn lại không tham gia.",
          en: "Zoom out: AgNO₃ + NaCl → AgCl↓ + NaNO₃. Count again: before, 1 Ag, 1 N, 3 O, 1 Na and 1 Cl — afterwards, exactly the same. The ionic scene here is simplified; the heart of it in the beaker is just Ag⁺ + Cl⁻ → AgCl↓, with the two spectator ions taking no part.",
        },
        detail: {
          vi: "Phản ứng này là phép thử nhận biết ion clorua: nhỏ dung dịch bạc nitrat vào mẫu thử, kết tủa trắng xuất hiện chứng tỏ có Cl⁻. Độ nhạy cao đến mức một giọt cũng đủ thấy vệt đục — dù bạc đắt, người ta vẫn dùng nó làm phép thử chuẩn.",
          en: "This reaction is the test for chloride ions: add silver nitrate solution to a sample and a white precipitate shows Cl⁻ is present. It is so sensitive that one drop gives a visible cloudiness — expensive silver or not, it remains the standard test.",
        },
      },
    ],
  },
  "peroxide-decomposition": {
    atomElements: ["O", "H"],
    steps: [
      {
        title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
        body: {
          vi: "Gặp lại oxi (O) đỏ và hiđro (H) nhỏ, trắng của bài học nước — nhưng lần này chúng đến trong một phân tử lạ hơn: hiđro peoxit H₂O₂, giống nước nhưng thừa một nguyên tử oxi. Chính nguyên tử oxi thừa ấy là ngôi sao của bài.",
          en: "Meet red oxygen (O) and small white hydrogen (H) from the Water lesson again — but this time they arrive in a stranger molecule: hydrogen peroxide, H₂O₂, like water but with one extra oxygen atom. That extra oxygen atom is the star of this lesson.",
        },
        detail: {
          vi: "Số electron bằng số hiệu nguyên tử: oxi 8, hiđro 1. Hiđro peoxit loãng là chất sát trùng quen thuộc trong tủ thuốc; nó tự phân huỷ rất chậm, nên chai thuốc để lâu sẽ yếu dần — oxi cứ lặng lẽ thoát ra từng chút một.",
          en: "Electron count equals atomic number: oxygen 8, hydrogen 1. Dilute hydrogen peroxide is the familiar antiseptic in the medicine cabinet; it decomposes very slowly by itself, so an old bottle gradually weakens — oxygen quietly escapes little by little.",
        },
      },
      {
        title: { vi: "Electron hoá trị", en: "Valence electrons" },
        body: {
          vi: "Nhìn lớp ngoài cùng (tô vàng): oxi có 6 electron hoá trị, cần thêm 2 để đủ 8; hiđro có 1, cần thêm 1. Trong H₂O₂, mỗi oxi tạo một liên kết với hiđro và một liên kết với oxi kia — đủ electron trên giấy, nhưng liên kết O–O ở giữa lại yếu bất thường.",
          en: "Look at the outermost shell (highlighted gold): oxygen has 6 valence electrons and needs 2 more to reach 8; hydrogen has 1 and needs 1 more. In H₂O₂, each oxygen bonds to one hydrogen and to the other oxygen — complete on paper, yet the O–O bond in the middle is unusually weak.",
        },
        detail: {
          vi: "Phân tử H₂O₂ còn có hình “xiên” không phẳng: hai hiđro nằm lệch hai phía của liên kết O–O như bìa sách mở hé. Liên kết yếu và hình xoắn ấy khiến phân tử dễ gãy ngay ở giữa, nhả ra khí oxi — chỉ cần một chất xúc tác mở đường.",
          en: "The H₂O₂ molecule also has a skew, non-flat shape: its two hydrogens sit twisted either side of the O–O bond, like a half-open book. That weak bond and twisted shape make the molecule ready to break in the middle and release oxygen gas — it just needs a catalyst to open the way.",
        },
      },
      {
        title: { vi: "Hình thành liên kết", en: "Bonds form" },
        body: {
          vi: "Xem cảnh biến hình: hai phân tử H₂O₂ tháo liên kết O–O yếu ở giữa và sắp xếp lại thành hai phân tử nước H₂O cùng một phân tử O₂ bay lên — chính là bọt khí sủi mạnh khi thêm bột mangan đioxit MnO₂ đen vào dung dịch.",
          en: "Watch the morphing scene: two H₂O₂ molecules undo the weak O–O bond in the middle and rearrange into two water molecules, H₂O, plus one O₂ molecule rising away — the vigorous fizzing you see when black manganese dioxide, MnO₂, powder is added.",
        },
        detail: {
          vi: "MnO₂ là chất xúc tác: nó mở đường phản ứng nhanh hơn nhưng không bị tiêu hao, cân lại sau phản ứng vẫn nguyên khối lượng. Trong cơ thể, enzyme catalaza làm đúng việc này — lý do hiđro peoxit sủi bọt khi chạm vết xước hay miếng gan tươi.",
          en: "MnO₂ is a catalyst: it opens a faster reaction pathway but is not consumed, weighing exactly the same afterwards. In the body, the enzyme catalase does this same job — which is why peroxide fizzes on a graze or a piece of fresh liver.",
        },
      },
      {
        title: { vi: "Nước và khí oxi", en: "Water and oxygen gas" },
        body: {
          vi: "Sản phẩm nằm yên sau phản ứng: hai phân tử nước gấp khúc quen thuộc và một phân tử O₂ tách rời bay lên. Bột xúc tác đen vẫn nằm nguyên ở đáy cốc, sẵn sàng dùng cho mẻ hiđro peoxit tiếp theo.",
          en: "The products at rest: two familiar bent water molecules and one O₂ molecule drifting away. The black catalyst powder still sits unchanged at the bottom of the beaker, ready for the next batch of hydrogen peroxide.",
        },
        detail: {
          vi: "Nhận biết khí sinh ra bằng que đóm còn tàn đỏ: đưa vào miệng ống nghiệm, tàn đóm bùng cháy lại thành ngọn lửa — phép thử kinh điển của khí oxi, vì oxi nuôi sự cháy. Thí nghiệm “kem đánh răng cho voi” chỉ là phản ứng này cộng thêm xà phòng.",
          en: "Test the gas with a glowing splint: hold it at the mouth of the tube and the ember bursts back into flame — the classic test for oxygen, because oxygen feeds burning. The “elephant's toothpaste” demonstration is just this reaction plus soap.",
        },
      },
      {
        title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
        body: {
          vi: "Thu toàn cảnh: 2H₂O₂ → 2H₂O + O₂↑. Đếm lại: trước có 4 H và 4 O — sau vẫn đúng 4 H và 4 O. Cần hai phân tử H₂O₂ vì một phân tử lẻ không thể cho ra trọn một phân tử O₂; chất xúc tác MnO₂ viết trên mũi tên, không xuất hiện trong phương trình.",
          en: "Zoom out: 2H₂O₂ → 2H₂O + O₂↑. Count again: before, 4 H and 4 O — after, still exactly 4 H and 4 O. Two H₂O₂ molecules are needed because a single one cannot yield a whole O₂ molecule; the MnO₂ catalyst is written above the arrow and does not appear in the equation.",
        },
        detail: {
          vi: "Chất xúc tác chỉ hạ thấp năng lượng hoạt hoá — “ngọn đồi” phân tử phải vượt qua — chứ không đổi năng lượng tổng của phản ứng và không bị tiêu hao. Không có xúc tác, hiđro peoxit vẫn phân huỷ theo đúng phương trình này, chỉ chậm hơn rất nhiều.",
          en: "A catalyst only lowers the activation energy — the “hill” molecules must climb — without changing the reaction's overall energy or being consumed. Without a catalyst, hydrogen peroxide still decomposes by this same equation, just far more slowly.",
        },
      },
    ],
  },
};
