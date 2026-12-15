/**
 * Series khoa học — lộ trình đọc có thứ tự gom từ kho bài đã xuất bản.
 *
 * Định nghĩa nằm trong mã (không phải CSDL) vì thứ tự đọc là quyết định
 * biên tập: đổi thứ tự là một lần sửa mã có review, không phải một thao
 * tác admin lặng lẽ. Mỗi slug PHẢI là bài PUBLISHED thật — `series.test.ts`
 * khoá điều đó với ảnh chụp danh mục xuất bản ngày 2026-12-15 (119 bài),
 * và trang series chỉ hiện bài truy vấn được từ CSDL nên một slug bị gỡ
 * bài sẽ tự rơi khỏi lộ trình thay vì thành link chết.
 *
 * Ảnh bìa: mỗi series một ảnh riêng, chọn từ ảnh bìa bài trong chính
 * series có ghi công giấy phép mở rõ ràng (Linh chốt 2026-12-15: ảnh
 * riêng cho từng series, không gradient, không tự lấy bài đầu tiên).
 * Ghi công chép nguyên văn từ trường `coverImageCredit` của bài nguồn và
 * hiện dưới ảnh bìa ở trang chi tiết.
 *
 * Một bài có thể thuộc nhiều series (vd bài não nằm cả trong
 * "Não bộ & giấc ngủ" lẫn hai series cơ thể). "Cơ thể vận hành" (23 bài)
 * đã tách thành "Tim, mạch & vận động" (11) và
 * "Ăn uống, ruột & chuyển hoá" (12) theo quyết định 2026-12-15; hợp của
 * hai series này đúng bằng 23 bài của nhóm cũ, không bài nào rơi mất —
 * điều đó cũng được khoá trong test.
 */

export type SeriesDefinition = {
  slug: string;
  title: string;
  titleEn: string;
  description: string;
  descriptionEn: string;
  coverImage: string;
  coverCredit: string;
  coverCreditEn: string;
  /** Slug bài viết theo THỨ TỰ ĐỌC của lộ trình. */
  articleSlugs: readonly string[];
};

export const SERIES: readonly SeriesDefinition[] = [
  {
    slug: "he-mat-troi",
    title: "Hệ Mặt Trời",
    titleEn: "The Solar System",
    description: "Từ sự ra đời của hệ, qua Mặt Trời và tám hành tinh, tới rìa xa nơi ảnh hưởng của Mặt Trời kết thúc.",
    descriptionEn: "From the birth of the system, past the Sun and eight planets, to the far edge where the Sun's influence ends.",
    coverImage: "https://pub-2f39abf8661142edaf3c3c48f755ffa8.r2.dev/article/tam-hanh-tinh-cua-he-mat-troi.jpg",
    coverCredit: "Ảnh: WP — [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Planets2013.jpg), CC BY-SA 3.0.",
    coverCreditEn: "Image: WP — [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Planets2013.jpg), CC BY-SA 3.0.",
    articleSlugs: [
      "su-ra-doi-cua-he-mat-troi",
      "mat-troi-lo-phan-ung-giu-ca-he-hanh-tinh",
      "hanh-trinh-cua-photon-chuyen-di-100000-nam-tu-loi-mat-troi-den-trai-dat",
      "ba-dinh-luat-kepler-hanh-tinh-chuyen-dong-theo-quy-luat-nao",
      "giai-ma-hanh-tinh-tu-quay-quanh-truc",
      "tu-truong-va-luc-hap-dan-hai-luc-vo-hinh-hai-co-che-khac-nhau",
      "sao-thuy-the-gioi-da-bi-nung-va-dong-bang-cung-luc",
      "sao-kim-bai-hoc-ve-hieu-ung-nha-kinh-mat-kiem-soat",
      "trai-dat-hanh-tinh-duy-nhat-ta-biet-co-su-song",
      "mat-trang",
      "sao-hoa-hanh-tinh-do-va-cau-hoi-ve-nuoc",
      "sao-moc-nguoi-khong-lo-khi-va-tam-khien-cua-he",
      "sao-moc-hanh-tinh-quay-nhanh-nhat-va-chiec-phanh-vo-hinh",
      "sao-tho-vanh-dai-mong-manh-va-ve-tinh-co-dai-duong",
      "sao-thien-vuong-hanh-tinh-lan-nghieng-tren-quy-dao",
      "sao-hai-vuong-hanh-tinh-tim-ra-bang-toan-hoc",
      "tai-sao-pluto-khong-con-la-hanh-tinh",
      "sao-choi-nguon-goc-cau-tao-va-so-phan",
      "toan-canh-dac-diem-8-hanh-tinh-he-mat-troi",
      "bi-an-ria-thai-duong-he-noi-anh-huong-cua-mat-troi-dan-ket-thuc",
      "neu-phai-roi-trai-dat-con-nguoi-co-the-song-o-dau-trong-he-mat-troi",
    ],
  },
  {
    slug: "bau-troi-dem",
    title: "Bầu trời đêm",
    titleEn: "The Night Sky",
    description: "Quan sát bầu trời, chòm sao, cực quang, rồi đi xa tới các ngôi sao và thiên hà.",
    descriptionEn: "Observing the sky, constellations and auroras, then travelling out to stars and galaxies.",
    coverImage: "https://pub-2f39abf8661142edaf3c3c48f755ffa8.r2.dev/article/thien-ha-dinh-nghia-va-cach-phan-loai.jpg",
    coverCredit: "Ảnh: NASA, ESA, and The Hubble Heritage Team STScI/AURA) — [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Hubble2005-01-barred-spiral-galaxy-NGC1300.jpg), Public domain.",
    coverCreditEn: "Image: NASA, ESA, and The Hubble Heritage Team STScI/AURA) — [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Hubble2005-01-barred-spiral-galaxy-NGC1300.jpg), Public domain.",
    articleSlugs: [
      "bi-an-bau-troi-dem-tai-sao-ngoi-sao-lap-lanh-con-hanh-tinh-thi-khong",
      "cac-chom-sao-hoang-dao",
      "nhat-thuc-va-nguyet-thuc-hai-hien-tuong-che-khuat-khong-doi-xung",
      "cuc-quang-anh-sang-do-chinh-khi-quyen-trai-dat-phat-ra",
      "vi-sao-chiem-tinh-hoc-khong-phai-khoa-hoc",
      "thang-khoang-cach-vu-tru-do-toi-sao-va-thien-ha-bang-cach-nao",
      "20-ngoi-sao-sang-nhat-bau-troi-dem",
      "ngoi-sao-cau-tao-va-vong-doi",
      "ho-den-noi-hinh-hoc-cua-khong-gian-sup-do",
      "lo-trang-va-lo-sau-hai-nghiem-toan-hoc-chua-ai-nhin-thay",
      "thien-ha-dinh-nghia-va-cach-phan-loai",
      "neu-roi-he-mat-troi-proxima-centauri-se-la-diem-dung-dau-tien",
      "nhung-lan-dai-tuyet-chung-co-lien-quan-toi-hanh-trinh-cua-he-mat-troi-trong-ngan-ha",
    ],
  },
  {
    slug: "luong-tu-tuong-doi",
    title: "Thế giới lượng tử & tương đối",
    titleEn: "Quantum World & Relativity",
    description: "Chồng chập, photon, hố đen, thời gian co giãn — hai trụ cột vật lý của thế kỷ 20.",
    descriptionEn: "Superposition, photons, black holes and stretched time — the two pillars of twentieth-century physics.",
    coverImage: "https://pub-2f39abf8661142edaf3c3c48f755ffa8.r2.dev/article/song-hap-dan-va-song-trong-luc-mot-chu-khac-nhau-hai-hien-tuong-khong-lien-quan.jpg",
    coverCredit: "Ảnh: Brecht Corbeel - [Unsplash](https://unsplash.com/photos/a-grid-of-glowing-spheres-and-stars-in-dark-space-qnSfwDsl4ag)",
    coverCreditEn: "Image: Brecht Corbeel - [Unsplash](https://unsplash.com/photos/a-grid-of-glowing-spheres-and-stars-in-dark-space-qnSfwDsl4ag)",
    articleSlugs: [
      "co-hoc-luong-tu-the-gioi-ky-la-phia-sau-vat-chat",
      "chong-chap-luong-tu-khi-mot-hat-co-the-ton-tai-trong-nhieu-trang-thai",
      "photon-hat-anh-sang-thuc-su-la-gi",
      "thuyet-tuong-doi-hep-khi-thoi-gian-khong-con-tuyet-doi",
      "vi-sao-cang-gan-toc-do-anh-sang-thoi-gian-troi-cang-cham",
      "non-anh-sang-qua-khu-ban-chat-vat-ly-cua-viec-quan-sat-vu-tru",
      "thoi-gian-duoi-goc-nhin-luong-tu-vu-tru-co-thuc-su-troi",
      "vi-sao-einstein-noi-chua-khong-choi-tro-xuc-xac",
      "diem-ky-di-cua-ho-den-noi-hai-tru-cot-vat-ly-va-cham",
      "song-hap-dan-va-song-trong-luc-mot-chu-khac-nhau-hai-hien-tuong-khong-lien-quan",
      "proton-co-bat-tu-dieu-gi-xay-ra-neu-mot-ngay-vat-chat-bat-dau-phan-ra",
      "tia-vu-tru-nhung-vien-dan-vo-hinh-ban-pha-trai-dat-moi-giay",
    ],
  },
  {
    slug: "vu-tru-138-ti-nam",
    title: "Vũ trụ 13,8 tỉ năm",
    titleEn: "A 13.8-Billion-Year Universe",
    description: "Big Bang, vật chất tối, đa vũ trụ — câu chuyện toàn cảnh của vũ trụ học hiện đại.",
    descriptionEn: "The Big Bang, dark matter and the multiverse — the full story of modern cosmology.",
    coverImage: "https://pub-2f39abf8661142edaf3c3c48f755ffa8.r2.dev/article/big-bang-vu-tru-da-dien-ra-the-nao-trong-138-ti-nam.jpg",
    coverCredit: "NASA / Nhóm khoa học WMAP — phạm vi công cộng",
    coverCreditEn: "NASA / WMAP Science Team — public domain",
    articleSlugs: [
      "big-bang-vu-tru-da-dien-ra-the-nao-trong-138-ti-nam",
      "khung-hoang-hien-sinh-cua-vu-tru-lieu-chung-ta-co-the-hieu-toan-bo-vu-tru",
      "vu-tru-khong-bao-gio-dung-yen-chuyen-dong-la-trang-thai-tu-nhien-cua-moi-thu",
      "vat-chat-toi-va-nang-luong-toi-tran-chien-keo-co-vi-dai-cua-vu-tru",
      "cac-sao-toi-co-the-da-de-lai-tieng-vong-duoi-dang-song-hap-dan-khap-vu-tru",
      "da-vu-tru-bon-cap-do-va-mot-cau-hoi-kho",
      "tu-big-bang-den-big-bounce-lieu-vu-tru-co-tai-sinh-theo-chu-ky",
    ],
  },
  {
    slug: "co-hoc-dien-nang-luong",
    title: "Cơ học, điện & năng lượng",
    titleEn: "Mechanics, Electricity & Energy",
    description: "Newton, sóng, dòng điện và năng lượng — nền móng của thế giới vật chất quanh ta.",
    descriptionEn: "Newton, waves, electric current and energy — the foundations of the material world around us.",
    coverImage: "https://pub-2f39abf8661142edaf3c3c48f755ffa8.r2.dev/article/song-truyen-nang-luong-nhu-the-nao.jpg",
    coverCredit: "Ảnh: Pawel Czerwinski - [Unsplash](https://unsplash.com/photos/a-black-background-with-a-blue-wave-of-light-eybM9n4yrpE)",
    coverCreditEn: "Image: Pawel Czerwinski - [Unsplash](https://unsplash.com/photos/a-black-background-with-a-blue-wave-of-light-eybM9n4yrpE)",
    articleSlugs: [
      "bi-mat-dang-sau-cam-giac-nang-va-nhe",
      "bi-mat-dang-sau-cam-giac-hut-hang-khi-van-toc-thay-doi",
      "neu-trai-dat-dang-quay-vi-sao-chung-ta-khong-cam-nhan-duoc",
      "newton-da-giai-ma-the-gioi-nhu-the-nao",
      "vi-sao-tau-khong-gian-khong-the-bay-thang-dung",
      "song-truyen-nang-luong-nhu-the-nao",
      "nang-luong-la-gi",
      "tu-electron-den-dong-dien-nguon-goc-cua-dien-nang",
      "tu-dong-dien-den-phep-tinh-mach-dien-lam-toan-nhu-the-nao",
      "tu-khong-khi-den-song-dien-tu-vi-sao-am-thanh-va-hinh-anh-co-the-truyen-di-khong-can-day",
      "buc-xa-dien-tu-tu-song-radio-den-tia-gamma",
    ],
  },
  {
    slug: "nao-bo-giac-ngu",
    title: "Não bộ & giấc ngủ",
    titleEn: "Brain & Sleep",
    description: "Não tạo điện ra sao, giấc ngủ sâu làm gì với trí nhớ, và cái giá của thiếu ngủ.",
    descriptionEn: "How the brain makes electricity, what deep sleep does for memory, and the price of sleep loss.",
    coverImage: "https://pub-2f39abf8661142edaf3c3c48f755ffa8.r2.dev/articles/2026/09/suc-manh-cua-giac-ngu-trua-ngan-vi-sao-20-phut-co-the-giup-n-67cf4a07-1170.webp",
    coverCredit: "Ảnh:[Greg Pappas](https://unsplash.com/photos/woman-sleeping-on-bed-under-blankets-rUc9hVE-L-E)",
    coverCreditEn: "Image:[Greg Pappas](https://unsplash.com/photos/woman-sleeping-on-bed-under-blankets-rUc9hVE-L-E)",
    articleSlugs: [
      "vi-sao-nao-bo-tao-ra-dien",
      "nhung-su-gia-hoa-hoc-dieu-khien-hoat-dong-cua-nao-bo",
      "mat-khong-thuc-su-nhin-nao-bo-tao-ra-hinh-anh-nhu-the-nao",
      "chung-ta-dang-song-trong-mot-bong-bong-giac-quan-nho-be-cua-thuc-tai",
      "gaba-bo-phanh-cua-nao-co-khien-ban-lo-do-ue-oai",
      "ca-phe-va-tra-danh-thuc-nao-bo-nhu-the-nao",
      "dopamine-va-chiec-bay-khien-ban-khong-the-roi-dien-thoai",
      "khi-bo-nao-ranh-roi-khoa-hoc-noi-gi-ve-mat-trai-cua-su-nhan-roi",
      "thuoc-gay-me-da-tat-y-thuc-cua-ban-nhu-the-nao",
      "bi-an-giai-phau-vi-sao-bo-nao-khong-the-cam-nhan-dau",
      "giac-ngu-sau-lam-gi-voi-tri-nho-cua-ban",
      "suc-manh-cua-giac-ngu-trua-ngan-vi-sao-20-phut-co-the-giup-nao-tinh-tao-hon",
      "thieu-ngu-khoan-no-the-chap-bang-suc-khoe-va-tuong-lai",
    ],
  },
  {
    slug: "tim-mach-van-dong",
    title: "Tim, mạch & vận động",
    titleEn: "Heart, Vessels & Movement",
    description: "Tim mạch, huyết áp, cơ bắp và vận động — cỗ máy chuyển động của cơ thể hoạt động thế nào.",
    descriptionEn: "Heart, blood pressure, muscle and movement — how the body's moving machinery works.",
    coverImage: "https://pub-2f39abf8661142edaf3c3c48f755ffa8.r2.dev/articles/2026/09/runners-high-vi-sao-chay-bo-co-the-khien-ban-hung-phan-7b252b2c-764.webp",
    coverCredit: "Ảnh:[Jorge Alberto Vega Barrera](https://unsplash.com/photos/a-runner-sprints-on-a-track-in-the-golden-sunlight-1-nuy7fD3fw)",
    coverCreditEn: "Image:[Jorge Alberto Vega Barrera](https://unsplash.com/photos/a-runner-sprints-on-a-track-in-the-golden-sunlight-1-nuy7fD3fw)",
    articleSlugs: [
      "khi-tim-ngung-dap-dieu-gi-thuc-su-xay-ra-voi-co-the-khi-chung-ta-chet",
      "van-dong-thay-doi-tim-va-mach-mau-nhu-the-nao",
      "bien-dong-thoi-tiet-va-he-tim-mach-vi-sao-thoi-tiet-co-the-anh-huong-den-huyet-ap",
      "stress-tac-dong-len-co-the-nhu-the-nao-va-vi-sao-van-dong-giup-chung-ta-giai-toa",
      "che-do-khan-cap-man-tinh-co-che-sinh-hoc-tu-cang-thang-den-benh-tat",
      "runners-high-vi-sao-chay-bo-co-the-khien-ban-hung-phan",
      "cuoc-chien-chong-lai-trong-luc-vi-sao-ngoi-thang-lung-lai-kho-den-the",
      "chung-teo-co-do-tuoi-tac-sarcopenia-ke-thu-tham-lang-cua-tuoi-gia",
      "grounding-tiep-dia-dieu-gi-thuc-su-xay-ra-khi-di-chan-tran-tren-dat",
      "mat-khong-thuc-su-nhin-nao-bo-tao-ra-hinh-anh-nhu-the-nao",
      "bi-an-giai-phau-vi-sao-bo-nao-khong-the-cam-nhan-dau",
    ],
  },
  {
    slug: "an-uong-ruot-chuyen-hoa",
    title: "Ăn uống, ruột & chuyển hoá",
    titleEn: "Food, Gut & Metabolism",
    description: "Đói, hệ vi sinh, ruột và chuyển hoá — cơ thể biến thức ăn thành năng lượng và tín hiệu ra sao.",
    descriptionEn: "Hunger, the microbiome, gut and metabolism — how the body turns food into energy and signals.",
    coverImage: "https://pub-2f39abf8661142edaf3c3c48f755ffa8.r2.dev/article/he-vi-sinh-duong-ruot-hang-chuc-nghin-ti-cu-dan-va-anh-huong-cua-chung.jpg",
    coverCredit: "Ảnh: Photo by Eric Erbe, digital colorization by Christopher Pooley, both of USDA, ARS, EMU. — [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:E_coli_at_10000x%2C_original.jpg), Public domain.",
    coverCreditEn: "Image: Photo by Eric Erbe, digital colorization by Christopher Pooley, both of USDA, ARS, EMU. — [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:E_coli_at_10000x%2C_original.jpg), Public domain.",
    articleSlugs: [
      "dang-sau-tieng-bung-keu-dieu-gi-xay-ra-khi-chung-ta-doi",
      "he-vi-sinh-duong-ruot-hang-chuc-nghin-ti-cu-dan-va-anh-huong-cua-chung",
      "ruot-he-vi-sinh-vat-va-quyen-luc-cua-bo-nao-thu-hai",
      "nhin-an-gian-doan-anh-huong-toi-he-vi-sinh-duong-ruot-nhu-the-nao",
      "hoi-chung-thieu-mau-khi-co-the-van-hanh-nhu-mot-cai-cay-thieu-nuoc",
      "ca-phe-va-tra-danh-thuc-nao-bo-nhu-the-nao",
      "dopamine-va-chiec-bay-khien-ban-khong-the-roi-dien-thoai",
      "gaba-bo-phanh-cua-nao-co-khien-ban-lo-do-ue-oai",
      "khi-bo-nao-ranh-roi-khoa-hoc-noi-gi-ve-mat-trai-cua-su-nhan-roi",
      "thuoc-gay-me-da-tat-y-thuc-cua-ban-nhu-the-nao",
      "huyet-dao-va-cham-cuu-khi-cua-dong-y-co-lien-he-gi-voi-khoa-hoc-hien-dai",
      "he-mien-dich-nhan-dien-mot-virus-bang-cach-nao",
    ],
  },
  {
    slug: "su-song-tien-hoa",
    title: "Sự sống & tiến hoá",
    titleEn: "Life & Evolution",
    description: "Từ tế bào và gen tới bản thiết kế chung của muôn loài và câu hỏi về sự bất tử.",
    descriptionEn: "From cells and genes to the shared design of species and the question of immortality.",
    coverImage: "https://pub-2f39abf8661142edaf3c3c48f755ffa8.r2.dev/article/su-song-tren-trai-dat-4-ti-nam-trong-mot-dong-thoi-gian.jpg",
    coverCredit: "Ảnh: Paul Harrison — [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Stromatolites_in_Sharkbay.jpg), CC BY-SA 3.0.",
    coverCreditEn: "Image: Paul Harrison — [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Stromatolites_in_Sharkbay.jpg), CC BY-SA 3.0.",
    articleSlugs: [
      "nguyen-tu-cau-tao-nen-van-vat",
      "khi-te-bao-goc-quen-minh-la-ai-khung-hoang-danh-tinh-o-cap-do-phan-tu",
      "bi-an-di-truyen-nhung-gi-con-trai-thua-huong-tu-me",
      "crispr-cay-keo-phan-tu-den-tu-vi-khuan",
      "su-song-tren-trai-dat-4-ti-nam-trong-mot-dong-thoi-gian",
      "ban-thiet-ke-chung-cua-su-song-vi-sao-cac-loai-dong-vat-co-cau-tao-giong-nhau",
      "dai-tuyet-chung-permi-lan-su-song-suyt-bien-mat",
      "vi-sao-chung-ta-khong-the-nho-nhung-nam-thang-dau-doi",
      "y-thuc-mon-qua-vi-dai-hay-cai-gia-dat-cua-su-tien-hoa",
      "cai-chet-duoi-goc-nhin-tien-hoa-vi-sao-tu-nhien-khong-thiet-ke-chung-ta-de-song-mai",
      "cai-gia-cua-su-bat-tu-lieu-song-mai-co-thuc-su-la-loi-the",
    ],
  },
  {
    slug: "trai-dat-khi-hau",
    title: "Trái Đất & khí hậu",
    titleEn: "Earth & Climate",
    description: "Khí quyển, đại dương, El Niño và nghịch lý 1,5 °C quyết định số phận hành tinh.",
    descriptionEn: "Atmosphere, oceans, El Niño and the 1.5 °C paradox that decides the planet's fate.",
    coverImage: "https://pub-2f39abf8661142edaf3c3c48f755ffa8.r2.dev/articles/2026/09/vi-sao-trai-dat-nong-them-chi-152c-lai-nguy-hiem-den-vay-60fe0e9c-1064.webp",
    coverCredit: "Ảnh:[Javier Miranda](https://unsplash.com/photos/a-picture-of-the-earth-in-a-ring-of-fire-7bnvNN3R_eo)",
    coverCreditEn: "Image:[Javier Miranda](https://unsplash.com/photos/a-picture-of-the-earth-in-a-ring-of-fire-7bnvNN3R_eo)",
    articleSlugs: [
      "cau-truc-ben-trong-trai-dat",
      "nguyen-nhan-cua-mua-do-nghieng-truc-khong-phai-khoang-cach",
      "vi-sao-bau-troi-xanh-hoang-hon-do-va-may-lai-trang",
      "dieu-gi-tao-ra-gio-thuy-trieu-va-cac-dong-hai-luu",
      "hien-tuong-el-nino-khi-dai-duong-noi-gian-va-dao-lon-khi-hau-toan-cau",
      "nghich-ly-15-do-c-tai-sao-mot-thay-doi-nho-lai-quyet-dinh-so-phan-hanh-tinh",
      "su-song-tren-trai-dat-4-ti-nam-trong-mot-dong-thoi-gian",
      "dai-tuyet-chung-permi-lan-su-song-suyt-bien-mat",
    ],
  },
  {
    slug: "kham-pha-khong-gian",
    title: "Khám phá không gian",
    titleEn: "Space Exploration",
    description: "Kính James Webb, tuyệt kỹ đi ké hành tinh, và điều đưa loài người tới các vì sao.",
    descriptionEn: "The James Webb telescope, gravity-assist flybys, and what carries humanity to the stars.",
    coverImage: "https://pub-2f39abf8661142edaf3c3c48f755ffa8.r2.dev/article/dieu-gi-se-xay-ra-neu-con-nguoi-ra-ngoai-vu-tru-ma-khong-co-bo-do-vu-tru.jpg",
    coverCredit: "Ảnh: NASA - [Unsplash](https://unsplash.com/photos/astronaut-in-spacesuit-floating-in-space-Yj1M5riCKk4)",
    coverCreditEn: "Image: NASA - [Unsplash](https://unsplash.com/photos/astronaut-in-spacesuit-floating-in-space-Yj1M5riCKk4)",
    articleSlugs: [
      "long-dung-cam-va-su-to-mo-dieu-gi-dua-loai-nguoi-den-cac-vi-sao",
      "kinh-james-webb-nhin-nguoc-ve-thuo-vu-tru-so-sinh",
      "tuyet-ky-di-ke-hanh-tinh-cach-tau-vu-tru-bay-hang-ty-kilomet-ma-khong-ton-them-nhien-lieu",
      "co-the-nguoi-bien-doi-the-nao-ngoai-vu-tru-khong-bao-ho",
      "giai-ma-nhung-khoang-trong-rong-voids-trong-vu-tru",
    ],
  },
];

/** Bốn series đưa lên cột chân trang — phần còn lại ở trang /series. */
export const FEATURED_SERIES_SLUGS = [
  "he-mat-troi",
  "vu-tru-138-ti-nam",
  "luong-tu-tuong-doi",
  "bau-troi-dem",
] as const;

export function getSeries(slug: string): SeriesDefinition | undefined {
  return SERIES.find((series) => series.slug === slug);
}

export type SeriesPlacement = {
  series: SeriesDefinition;
  /** Vị trí 1-based của bài trong lộ trình. */
  position: number;
  total: number;
  previousSlug: string | null;
  nextSlug: string | null;
};

/** Mọi series chứa bài này, theo thứ tự khai báo ở `SERIES`. */
export function seriesForArticle(articleSlug: string): SeriesPlacement[] {
  const placements: SeriesPlacement[] = [];
  for (const series of SERIES) {
    const index = series.articleSlugs.indexOf(articleSlug);
    if (index === -1) continue;
    placements.push({
      series,
      position: index + 1,
      total: series.articleSlugs.length,
      previousSlug: series.articleSlugs[index - 1] ?? null,
      nextSlug: series.articleSlugs[index + 1] ?? null,
    });
  }
  return placements;
}
