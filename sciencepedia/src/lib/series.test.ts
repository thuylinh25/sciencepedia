import assert from "node:assert/strict";
import test from "node:test";

import { FEATURED_SERIES_SLUGS, SERIES, seriesForArticle } from "./series";
import { SERIES_NAV } from "./series-nav";
import {
  firstUnread,
  loadReadSlugs,
  markRead,
  parseReadSlugs,
  readCountIn,
  resetSeriesProgress,
  seriesProgressState,
  unmarkRead,
} from "./series-progress";

/**
 * Ảnh chụp danh mục bài PUBLISHED ngày 2026-12-15 (119 bài, truy vấn
 * Supabase REST). Mọi slug trong series phải nằm trong danh sách này —
 * một slug gõ sai hoặc bài chưa xuất bản sẽ làm test đỏ ngay, thay vì
 * thành link chết trên trang series.
 */
const PUBLISHED_SLUGS_2026_12_15 = new Set([
  "20-ngoi-sao-sang-nhat-bau-troi-dem",
  "ba-dinh-luat-kepler-hanh-tinh-chuyen-dong-theo-quy-luat-nao",
  "ban-khong-chi-song-trong-vu-tru-ban-la-mot-phan-cua-no",
  "ban-thiet-ke-chung-cua-su-song-vi-sao-cac-loai-dong-vat-co-cau-tao-giong-nhau",
  "bi-an-bau-troi-dem-tai-sao-ngoi-sao-lap-lanh-con-hanh-tinh-thi-khong",
  "bi-an-di-truyen-nhung-gi-con-trai-thua-huong-tu-me",
  "bi-an-giai-phau-vi-sao-bo-nao-khong-the-cam-nhan-dau",
  "bi-an-ria-thai-duong-he-noi-anh-huong-cua-mat-troi-dan-ket-thuc",
  "bi-mat-dang-sau-cam-giac-hut-hang-khi-van-toc-thay-doi",
  "bi-mat-dang-sau-cam-giac-nang-va-nhe",
  "bien-dong-thoi-tiet-va-he-tim-mach-vi-sao-thoi-tiet-co-the-anh-huong-den-huyet-ap",
  "big-bang-vu-tru-da-dien-ra-the-nao-trong-138-ti-nam",
  "buc-xa-dien-tu-tu-song-radio-den-tia-gamma",
  "ca-phe-va-tra-danh-thuc-nao-bo-nhu-the-nao",
  "cac-chom-sao-hoang-dao",
  "cac-sao-toi-co-the-da-de-lai-tieng-vong-duoi-dang-song-hap-dan-khap-vu-tru",
  "cai-chet-duoi-goc-nhin-tien-hoa-vi-sao-tu-nhien-khong-thiet-ke-chung-ta-de-song-mai",
  "cai-gia-cua-su-bat-tu-lieu-song-mai-co-thuc-su-la-loi-the",
  "cau-truc-ben-trong-trai-dat",
  "che-do-khan-cap-man-tinh-co-che-sinh-hoc-tu-cang-thang-den-benh-tat",
  "chong-chap-luong-tu-khi-mot-hat-co-the-ton-tai-trong-nhieu-trang-thai",
  "chung-ta-dang-song-trong-mot-bong-bong-giac-quan-nho-be-cua-thuc-tai",
  "chung-teo-co-do-tuoi-tac-sarcopenia-ke-thu-tham-lang-cua-tuoi-gia",
  "co-hoc-luong-tu-the-gioi-ky-la-phia-sau-vat-chat",
  "co-the-nguoi-bien-doi-the-nao-ngoai-vu-tru-khong-bao-ho",
  "crispr-cay-keo-phan-tu-den-tu-vi-khuan",
  "cuc-quang-anh-sang-do-chinh-khi-quyen-trai-dat-phat-ra",
  "cuoc-chien-chong-lai-trong-luc-vi-sao-ngoi-thang-lung-lai-kho-den-the",
  "da-vu-tru-bon-cap-do-va-mot-cau-hoi-kho",
  "dai-tuyet-chung-permi-lan-su-song-suyt-bien-mat",
  "dang-sau-tieng-bung-keu-dieu-gi-xay-ra-khi-chung-ta-doi",
  "diem-ky-di-cua-ho-den-noi-hai-tru-cot-vat-ly-va-cham",
  "dieu-gi-tao-ra-gio-thuy-trieu-va-cac-dong-hai-luu",
  "dopamine-va-chiec-bay-khien-ban-khong-the-roi-dien-thoai",
  "gaba-bo-phanh-cua-nao-co-khien-ban-lo-do-ue-oai",
  "giac-ngu-sau-lam-gi-voi-tri-nho-cua-ban",
  "giai-ma-hanh-tinh-tu-quay-quanh-truc",
  "giai-ma-nhung-khoang-trong-rong-voids-trong-vu-tru",
  "grounding-tiep-dia-dieu-gi-thuc-su-xay-ra-khi-di-chan-tran-tren-dat",
  "hanh-trinh-cua-photon-chuyen-di-100000-nam-tu-loi-mat-troi-den-trai-dat",
  "he-mien-dich-nhan-dien-mot-virus-bang-cach-nao",
  "he-vi-sinh-duong-ruot-hang-chuc-nghin-ti-cu-dan-va-anh-huong-cua-chung",
  "hien-tuong-el-nino-khi-dai-duong-noi-gian-va-dao-lon-khi-hau-toan-cau",
  "ho-den-noi-hinh-hoc-cua-khong-gian-sup-do",
  "hoi-chung-thieu-mau-khi-co-the-van-hanh-nhu-mot-cai-cay-thieu-nuoc",
  "huyet-dao-va-cham-cuu-khi-cua-dong-y-co-lien-he-gi-voi-khoa-hoc-hien-dai",
  "khi-bo-nao-ranh-roi-khoa-hoc-noi-gi-ve-mat-trai-cua-su-nhan-roi",
  "khi-te-bao-goc-quen-minh-la-ai-khung-hoang-danh-tinh-o-cap-do-phan-tu",
  "khi-tim-ngung-dap-dieu-gi-thuc-su-xay-ra-voi-co-the-khi-chung-ta-chet",
  "khung-hoang-hien-sinh-cua-vu-tru-lieu-chung-ta-co-the-hieu-toan-bo-vu-tru",
  "kinh-james-webb-nhin-nguoc-ve-thuo-vu-tru-so-sinh",
  "lo-trang-va-lo-sau-hai-nghiem-toan-hoc-chua-ai-nhin-thay",
  "loi-hua-cua-toan-hoc-va-su-im-lang-cua-vu-tru",
  "long-dung-cam-va-su-to-mo-dieu-gi-dua-loai-nguoi-den-cac-vi-sao",
  "mat-khong-thuc-su-nhin-nao-bo-tao-ra-hinh-anh-nhu-the-nao",
  "mat-trang",
  "mat-troi-lo-phan-ung-giu-ca-he-hanh-tinh",
  "nang-luong-la-gi",
  "neu-phai-roi-trai-dat-con-nguoi-co-the-song-o-dau-trong-he-mat-troi",
  "neu-roi-he-mat-troi-proxima-centauri-se-la-diem-dung-dau-tien",
  "neu-trai-dat-dang-quay-vi-sao-chung-ta-khong-cam-nhan-duoc",
  "newton-da-giai-ma-the-gioi-nhu-the-nao",
  "nghich-ly-15-do-c-tai-sao-mot-thay-doi-nho-lai-quyet-dinh-so-phan-hanh-tinh",
  "ngoi-sao-cau-tao-va-vong-doi",
  "nguyen-nhan-cua-mua-do-nghieng-truc-khong-phai-khoang-cach",
  "nguyen-tu-cau-tao-nen-van-vat",
  "nhat-thuc-va-nguyet-thuc-hai-hien-tuong-che-khuat-khong-doi-xung",
  "nhin-an-gian-doan-anh-huong-toi-he-vi-sinh-duong-ruot-nhu-the-nao",
  "nhung-lan-dai-tuyet-chung-co-lien-quan-toi-hanh-trinh-cua-he-mat-troi-trong-ngan-ha",
  "nhung-su-gia-hoa-hoc-dieu-khien-hoat-dong-cua-nao-bo",
  "non-anh-sang-qua-khu-ban-chat-vat-ly-cua-viec-quan-sat-vu-tru",
  "photon-hat-anh-sang-thuc-su-la-gi",
  "proton-co-bat-tu-dieu-gi-xay-ra-neu-mot-ngay-vat-chat-bat-dau-phan-ra",
  "runners-high-vi-sao-chay-bo-co-the-khien-ban-hung-phan",
  "ruot-he-vi-sinh-vat-va-quyen-luc-cua-bo-nao-thu-hai",
  "sao-choi-nguon-goc-cau-tao-va-so-phan",
  "sao-hai-vuong-hanh-tinh-tim-ra-bang-toan-hoc",
  "sao-hoa-hanh-tinh-do-va-cau-hoi-ve-nuoc",
  "sao-kim-bai-hoc-ve-hieu-ung-nha-kinh-mat-kiem-soat",
  "sao-moc-hanh-tinh-quay-nhanh-nhat-va-chiec-phanh-vo-hinh",
  "sao-moc-nguoi-khong-lo-khi-va-tam-khien-cua-he",
  "sao-thien-vuong-hanh-tinh-lan-nghieng-tren-quy-dao",
  "sao-tho-vanh-dai-mong-manh-va-ve-tinh-co-dai-duong",
  "sao-thuy-the-gioi-da-bi-nung-va-dong-bang-cung-luc",
  "song-hap-dan-va-song-trong-luc-mot-chu-khac-nhau-hai-hien-tuong-khong-lien-quan",
  "song-truyen-nang-luong-nhu-the-nao",
  "stress-tac-dong-len-co-the-nhu-the-nao-va-vi-sao-van-dong-giup-chung-ta-giai-toa",
  "su-ra-doi-cua-he-mat-troi",
  "su-song-tren-trai-dat-4-ti-nam-trong-mot-dong-thoi-gian",
  "suc-manh-cua-giac-ngu-trua-ngan-vi-sao-20-phut-co-the-giup-nao-tinh-tao-hon",
  "tai-sao-pluto-khong-con-la-hanh-tinh",
  "thang-khoang-cach-vu-tru-do-toi-sao-va-thien-ha-bang-cach-nao",
  "thien-ha-dinh-nghia-va-cach-phan-loai",
  "thieu-ngu-khoan-no-the-chap-bang-suc-khoe-va-tuong-lai",
  "thoi-gian-duoi-goc-nhin-luong-tu-vu-tru-co-thuc-su-troi",
  "thuoc-gay-me-da-tat-y-thuc-cua-ban-nhu-the-nao",
  "thuyet-tuong-doi-hep-khi-thoi-gian-khong-con-tuyet-doi",
  "tia-vu-tru-nhung-vien-dan-vo-hinh-ban-pha-trai-dat-moi-giay",
  "toan-canh-dac-diem-8-hanh-tinh-he-mat-troi",
  "trai-dat-hanh-tinh-duy-nhat-ta-biet-co-su-song",
  "tu-big-bang-den-big-bounce-lieu-vu-tru-co-tai-sinh-theo-chu-ky",
  "tu-dong-dien-den-phep-tinh-mach-dien-lam-toan-nhu-the-nao",
  "tu-electron-den-dong-dien-nguon-goc-cua-dien-nang",
  "tu-khong-khi-den-song-dien-tu-vi-sao-am-thanh-va-hinh-anh-co-the-truyen-di-khong-can-day",
  "tu-nguyen-tu-den-kim-cuong-dieu-gi-thuc-su-quyet-dinh-tinh-chat-cua-vat-chat",
  "tu-truong-va-luc-hap-dan-hai-luc-vo-hinh-hai-co-che-khac-nhau",
  "tuyet-ky-di-ke-hanh-tinh-cach-tau-vu-tru-bay-hang-ty-kilomet-ma-khong-ton-them-nhien-lieu",
  "ung-dung-co-hoc-luong-tu-tu-nen-tang-cong-nghe-hien-tai-den-dot-pha-tuong-lai",
  "van-dong-thay-doi-tim-va-mach-mau-nhu-the-nao",
  "vat-chat-toi-va-nang-luong-toi-tran-chien-keo-co-vi-dai-cua-vu-tru",
  "vi-sao-bau-troi-xanh-hoang-hon-do-va-may-lai-trang",
  "vi-sao-cang-gan-toc-do-anh-sang-thoi-gian-troi-cang-cham",
  "vi-sao-chiem-tinh-hoc-khong-phai-khoa-hoc",
  "vi-sao-chung-ta-khong-the-nho-nhung-nam-thang-dau-doi",
  "vi-sao-einstein-noi-chua-khong-choi-tro-xuc-xac",
  "vi-sao-nao-bo-tao-ra-dien",
  "vi-sao-tau-khong-gian-khong-the-bay-thang-dung",
  "vu-tru-khong-bao-gio-dung-yen-chuyen-dong-la-trang-thai-tu-nhien-cua-moi-thu",
  "y-thuc-mon-qua-vi-dai-hay-cai-gia-dat-cua-su-tien-hoa",
]);

/** 23 bài của nhóm "Cơ thể vận hành" trước khi tách (2026-12-15). */
const FORMER_BODY_SERIES_SLUGS = [
  "bi-an-giai-phau-vi-sao-bo-nao-khong-the-cam-nhan-dau",
  "bien-dong-thoi-tiet-va-he-tim-mach-vi-sao-thoi-tiet-co-the-anh-huong-den-huyet-ap",
  "ca-phe-va-tra-danh-thuc-nao-bo-nhu-the-nao",
  "che-do-khan-cap-man-tinh-co-che-sinh-hoc-tu-cang-thang-den-benh-tat",
  "chung-teo-co-do-tuoi-tac-sarcopenia-ke-thu-tham-lang-cua-tuoi-gia",
  "cuoc-chien-chong-lai-trong-luc-vi-sao-ngoi-thang-lung-lai-kho-den-the",
  "dang-sau-tieng-bung-keu-dieu-gi-xay-ra-khi-chung-ta-doi",
  "dopamine-va-chiec-bay-khien-ban-khong-the-roi-dien-thoai",
  "gaba-bo-phanh-cua-nao-co-khien-ban-lo-do-ue-oai",
  "grounding-tiep-dia-dieu-gi-thuc-su-xay-ra-khi-di-chan-tran-tren-dat",
  "he-mien-dich-nhan-dien-mot-virus-bang-cach-nao",
  "he-vi-sinh-duong-ruot-hang-chuc-nghin-ti-cu-dan-va-anh-huong-cua-chung",
  "hoi-chung-thieu-mau-khi-co-the-van-hanh-nhu-mot-cai-cay-thieu-nuoc",
  "huyet-dao-va-cham-cuu-khi-cua-dong-y-co-lien-he-gi-voi-khoa-hoc-hien-dai",
  "khi-bo-nao-ranh-roi-khoa-hoc-noi-gi-ve-mat-trai-cua-su-nhan-roi",
  "khi-tim-ngung-dap-dieu-gi-thuc-su-xay-ra-voi-co-the-khi-chung-ta-chet",
  "mat-khong-thuc-su-nhin-nao-bo-tao-ra-hinh-anh-nhu-the-nao",
  "nhin-an-gian-doan-anh-huong-toi-he-vi-sinh-duong-ruot-nhu-the-nao",
  "runners-high-vi-sao-chay-bo-co-the-khien-ban-hung-phan",
  "ruot-he-vi-sinh-vat-va-quyen-luc-cua-bo-nao-thu-hai",
  "stress-tac-dong-len-co-the-nhu-the-nao-va-vi-sao-van-dong-giup-chung-ta-giai-toa",
  "thuoc-gay-me-da-tat-y-thuc-cua-ban-nhu-the-nao",
  "van-dong-thay-doi-tim-va-mach-mau-nhu-the-nao",
];

test("11 series, slug duy nhất, mỗi series có ảnh bìa riêng kèm ghi công", () => {
  assert.equal(SERIES.length, 11);
  assert.equal(new Set(SERIES.map((s) => s.slug)).size, 11);
  assert.equal(new Set(SERIES.map((s) => s.coverImage)).size, 11);
  for (const series of SERIES) {
    assert.ok(series.coverImage.startsWith("https://"), series.slug);
    assert.ok(series.coverCredit.length > 0, series.slug);
    assert.ok(series.coverCreditEn.length > 0, series.slug);
    assert.ok(series.titleEn.length > 0, series.slug);
    assert.ok(series.descriptionEn.length > 0, series.slug);
  }
});

test("mọi slug trong series là bài đã xuất bản, không trùng trong một series", () => {
  assert.equal(PUBLISHED_SLUGS_2026_12_15.size, 119);
  for (const series of SERIES) {
    assert.equal(
      new Set(series.articleSlugs).size,
      series.articleSlugs.length,
      series.slug,
    );
    for (const slug of series.articleSlugs) {
      assert.ok(PUBLISHED_SLUGS_2026_12_15.has(slug), `${series.slug}: ${slug}`);
    }
  }
});

test("số bài từng series khớp quyết định biên tập 2026-12-15", () => {
  const counts = Object.fromEntries(
    SERIES.map((s) => [s.slug, s.articleSlugs.length]),
  );
  assert.deepEqual(counts, {
    "he-mat-troi": 21,
    "bau-troi-dem": 13,
    "luong-tu-tuong-doi": 12,
    "vu-tru-138-ti-nam": 7,
    "co-hoc-dien-nang-luong": 11,
    "nao-bo-giac-ngu": 13,
    "tim-mach-van-dong": 11,
    "an-uong-ruot-chuyen-hoa": 12,
    "su-song-tien-hoa": 11,
    "trai-dat-khi-hau": 8,
    "kham-pha-khong-gian": 5,
  });
});

test("tách Cơ thể vận hành: hợp hai series con đúng bằng 23 bài cũ", () => {
  const heart = SERIES.find((s) => s.slug === "tim-mach-van-dong")!;
  const gut = SERIES.find((s) => s.slug === "an-uong-ruot-chuyen-hoa")!;
  const union = new Set([...heart.articleSlugs, ...gut.articleSlugs]);
  assert.deepEqual(union, new Set(FORMER_BODY_SERIES_SLUGS));
});

test("series nổi bật ở chân trang đều tồn tại", () => {
  for (const slug of FEATURED_SERIES_SLUGS) {
    assert.ok(SERIES.some((s) => s.slug === slug), slug);
  }
});

test("seriesForArticle cho vị trí và bài trước/sau đúng thứ tự", () => {
  const placements = seriesForArticle("sao-kim-bai-hoc-ve-hieu-ung-nha-kinh-mat-kiem-soat");
  assert.equal(placements.length, 1);
  assert.equal(placements[0].series.slug, "he-mat-troi");
  assert.equal(placements[0].position, 8);
  assert.equal(placements[0].total, 21);
  assert.equal(
    placements[0].previousSlug,
    "sao-thuy-the-gioi-da-bi-nung-va-dong-bang-cung-luc",
  );
  assert.equal(
    placements[0].nextSlug,
    "trai-dat-hanh-tinh-duy-nhat-ta-biet-co-su-song",
  );
  // Bài thuộc nhiều series: cà phê nằm trong Não bộ và Ăn uống.
  assert.equal(
    seriesForArticle("ca-phe-va-tra-danh-thuc-nao-bo-nhu-the-nao").length,
    2,
  );
  assert.deepEqual(seriesForArticle("khong-ton-tai"), []);
});

test("tiến độ: parse dữ liệu hỏng, đánh dấu đã đọc, bài tiếp theo", () => {
  assert.deepEqual(parseReadSlugs(null), new Set());
  assert.deepEqual(parseReadSlugs("hong"), new Set());
  assert.deepEqual(parseReadSlugs('{"a":1}'), new Set());
  assert.deepEqual(parseReadSlugs('["a", 2, ""]'), new Set(["a"]));

  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
  let read = loadReadSlugs(storage);
  read = markRead(storage, read, "a");
  read = markRead(storage, read, "c");
  assert.deepEqual(loadReadSlugs(storage), new Set(["a", "c"]));
  assert.equal(readCountIn(read, ["a", "b", "c"]), 2);
  assert.deepEqual(firstUnread(read, ["a", "b", "c"]), {
    slug: "b",
    position: 2,
  });
  assert.equal(firstUnread(read, ["a", "c"]), null);
});

test("SERIES_NAV nhẹ khớp registry SERIES (DELTA-C9)", () => {
  assert.deepEqual(
    SERIES_NAV,
    SERIES.map((series) => ({
      slug: series.slug,
      title: series.title,
      titleEn: series.titleEn,
      articleCount: series.articleSlugs.length,
    })),
  );
});

test("tiến độ: bỏ dấu từng bài, đặt lại một series, trạng thái nhất quán (B1/B3)", () => {
  const store = new Map<string, string>();
  const storage = {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: (key: string, value: string) => void store.set(key, value),
  };
  let read: ReadonlySet<string> = new Set(["a", "c", "x"]);

  // Bỏ dấu một bài: chỉ bài đó mất dấu, kho lưu khớp.
  read = unmarkRead(storage, read, "c");
  assert.deepEqual(read, new Set(["a", "x"]));
  assert.deepEqual(loadReadSlugs(storage), new Set(["a", "x"]));

  // Đặt lại series [a,b,c]: giữ dấu ngoài series ("x").
  read = resetSeriesProgress(storage, new Set(["a", "b", "x"]), ["a", "b", "c"]);
  assert.deepEqual(read, new Set(["x"]));
  assert.deepEqual(loadReadSlugs(storage), new Set(["x"]));

  // B3: đọc lệch thứ tự (chỉ bài 3) — vị trí hiển thị là bài đọc tiếp
  // (1), không phải readCount + 1 (2).
  const skewed = seriesProgressState(new Set(["c"]), ["a", "b", "c"]);
  assert.equal(skewed.status, "in-progress");
  assert.equal(skewed.displayPosition, 1);
  assert.deepEqual(skewed.next, { slug: "a", position: 1 });

  assert.equal(seriesProgressState(new Set(), ["a"]).status, "not-started");
  const done = seriesProgressState(new Set(["a", "b"]), ["a", "b"]);
  assert.equal(done.status, "complete");
  assert.equal(done.displayPosition, 2);
  assert.equal(done.next, null);
});
