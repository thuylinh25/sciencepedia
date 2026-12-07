/**
 * Câu chuyện khám phá — chỉ những giai thoại lịch sử khoa học được ghi chép
 * rộng rãi và nhất quán trong các nguồn chuẩn (chính bài Wikipedia mà bộ dữ
 * kiện của trang trích dẫn). Mỗi chuyện gắn với một nguyên tố trong dữ liệu.
 */
export interface DiscoveryStory {
  symbol: string;
  year: string;
  titleEn: string;
  titleVi: string;
  bodyEn: string;
  bodyVi: string;
  factEn: string;
  factVi: string;
}

export const DISCOVERY_STORIES: DiscoveryStory[] = [
  {
    symbol: "He",
    year: "1868",
    titleEn: "Found in the Sun before the Earth",
    titleVi: "Được tìm thấy trên Mặt Trời trước cả Trái Đất",
    bodyEn:
      "During a solar eclipse in 1868, astronomers noticed a bright yellow spectral line that matched no known element. The new element was named helium, after helios — the Greek word for the Sun. It was only found on Earth 27 years later, trapped inside uranium minerals.",
    bodyVi:
      "Trong một lần nhật thực năm 1868, các nhà thiên văn thấy một vạch quang phổ vàng sáng không khớp với bất kỳ nguyên tố nào đã biết. Nguyên tố mới được đặt tên helium, theo helios — tiếng Hy Lạp nghĩa là Mặt Trời. Mãi 27 năm sau người ta mới tìm thấy nó trên Trái Đất, bị nhốt trong khoáng urani.",
    factEn: "Helium was the first element discovered off Earth.",
    factVi: "Heli là nguyên tố đầu tiên được khám phá ngoài Trái Đất.",
  },
  {
    symbol: "P",
    year: "1669",
    titleEn: "The alchemist and the glowing urine",
    titleVi: "Nhà giả kim và nước tiểu phát sáng",
    bodyEn:
      "Hamburg alchemist Hennig Brand was hunting for the philosopher's stone when he boiled down enormous quantities of urine in 1669. Instead of gold he got a waxy white substance that glowed in the dark — phosphorus, the first element whose discoverer is recorded by name.",
    bodyVi:
      "Nhà giả kim ở Hamburg, Hennig Brand, mải tìm hòn đá triết học nên đã đun cô đặc một lượng nước tiểu khổng lồ vào năm 1669. Thay vì vàng, ông thu được một chất trắng như sáp phát sáng trong bóng tối — phốt pho, nguyên tố đầu tiên mà người khám phá được ghi danh rõ ràng.",
    factEn: "Its glow gave phosphorus its name: 'light-bearer' in Greek.",
    factVi: "Ánh sáng ấy cho phốt pho cái tên: 'kẻ mang ánh sáng' trong tiếng Hy Lạp.",
  },
  {
    symbol: "Tc",
    year: "1937",
    titleEn: "The first element made by humans",
    titleVi: "Nguyên tố đầu tiên do con người tạo ra",
    bodyEn:
      "Every element before it was found in nature. Technetium filled a stubborn gap in the periodic table only in 1937, when Carlo Perrier and Emilio Segrè created it in a cyclotron in Palermo — proof that humans could manufacture an element. Its name comes from the Greek technetos: artificial.",
    bodyVi:
      "Mọi nguyên tố trước nó đều được tìm thấy trong tự nhiên. Tecneti lấp một ô trống cứng đầu trong bảng tuần hoàn mãi tới năm 1937, khi Carlo Perrier và Emilio Segrè tạo ra nó trong máy gia tốc cyclotron ở Palermo — bằng chứng con người có thể chế tạo một nguyên tố. Tên nó bắt nguồn từ technetos trong tiếng Hy Lạp: nhân tạo.",
    factEn: "Its isotope Tc-99m is now the most-used tracer in medical imaging.",
    factVi: "Đồng vị Tc-99m của nó nay là chất đánh dấu được dùng nhiều nhất trong chẩn đoán hình ảnh y học.",
  },
  {
    symbol: "Ga",
    year: "1875",
    titleEn: "The element Mendeleev predicted",
    titleVi: "Nguyên tố mà Mendeleev đã tiên đoán",
    bodyEn:
      "When Dmitri Mendeleev published his periodic table in 1869, he left gaps and predicted the properties of the missing elements in detail. In 1875 Paul-Émile Lecoq de Boisbaudran discovered gallium — and its density, melting point and chemistry matched Mendeleev's 'eka-aluminium' almost exactly, a triumph that convinced the world the table was real.",
    bodyVi:
      "Khi Dmitri Mendeleev công bố bảng tuần hoàn năm 1869, ông để trống vài ô và tiên đoán chi tiết tính chất của các nguyên tố còn thiếu. Năm 1875, Paul-Émile Lecoq de Boisbaudran khám phá gali — và khối lượng riêng, điểm nóng chảy cùng tính chất hoá học của nó khớp gần như chính xác với 'eka-nhôm' của Mendeleev, một chiến thắng khiến cả thế giới tin rằng bảng tuần hoàn là thật.",
    factEn: "Gallium melts at 29.8 °C — it liquefies in a warm hand.",
    factVi: "Gali nóng chảy ở 29,8 °C — nó hoá lỏng ngay trong lòng bàn tay ấm.",
  },
  {
    symbol: "Po",
    year: "1898",
    titleEn: "Named for a homeland",
    titleVi: "Đặt tên theo quê hương",
    bodyEn:
      "Working in a leaky shed in Paris, Marie and Pierre Curie processed tonnes of pitchblende ore and in July 1898 announced a new element. Marie named it polonium after her occupied homeland, Poland — a quiet act of defiance, and the first time an element was named as a political statement.",
    bodyVi:
      "Làm việc trong một nhà kho dột nát ở Paris, Marie và Pierre Curie xử lý hàng tấn quặng pitchblende và vào tháng 7 năm 1898 công bố một nguyên tố mới. Marie đặt tên nó là polonium theo quê hương Ba Lan đang bị chiếm đóng của bà — một hành động phản kháng lặng lẽ, và là lần đầu tiên một nguyên tố được đặt tên như một tuyên ngôn chính trị.",
    factEn: "Polonium is around 250,000 times more toxic than hydrogen cyanide by mass.",
    factVi: "Theo khối lượng, poloni độc gấp khoảng 250.000 lần hiđro xyanua.",
  },
  {
    symbol: "Ra",
    year: "1898",
    titleEn: "The glowing element that taught caution",
    titleVi: "Nguyên tố phát sáng dạy con người thận trọng",
    bodyEn:
      "Months after polonium, the Curies announced radium — intensely radioactive, glowing faintly, and warm to the touch from its own decay. Before its dangers were understood, radium was painted onto watch dials by factory workers who pointed their brushes with their lips, with tragic consequences that reshaped safety law.",
    bodyVi:
      "Vài tháng sau poloni, vợ chồng Curie công bố radi — phóng xạ cực mạnh, phát sáng mờ và ấm lên nhờ chính sự phân rã của nó. Trước khi người ta hiểu mối nguy, radi được sơn lên mặt đồng hồ bởi những nữ công nhân dùng môi vuốt cọ, để lại hậu quả bi thảm khiến luật an toàn lao động phải thay đổi.",
    factEn: "One gram of radium-226 undergoes about 37 billion decays every second — the original definition of the curie.",
    factVi: "Một gam radi-226 trải qua khoảng 37 tỉ phân rã mỗi giây — đó chính là định nghĩa gốc của đơn vị curie.",
  },
  {
    symbol: "Ar",
    year: "1894",
    titleEn: "The gas that was too lazy to notice",
    titleVi: "Khí trơ lười biếng đến mức bị bỏ qua",
    bodyEn:
      "Lord Rayleigh noticed that nitrogen made from air was slightly denser than nitrogen made from chemicals. Chasing that tiny discrepancy, he and William Ramsay isolated a new gas in 1894 that refused to react with anything. They named it argon, from the Greek argos — lazy, idle. It had been nearly 1% of the air all along.",
    bodyVi:
      "Huân tước Rayleigh nhận thấy nitơ tách từ không khí hơi nặng hơn nitơ điều chế từ hoá chất. Truy theo sai lệch nhỏ xíu ấy, ông cùng William Ramsay phân lập được một khí mới vào năm 1894 — thứ khí từ chối phản ứng với mọi thứ. Họ đặt tên nó là argon, từ argos trong tiếng Hy Lạp — lười biếng, ì ạch. Hoá ra nó chiếm gần 1% không khí từ trước tới nay.",
    factEn: "Argon is the third most abundant gas in Earth's atmosphere.",
    factVi: "Argon là khí phổ biến thứ ba trong khí quyển Trái Đất.",
  },
];
