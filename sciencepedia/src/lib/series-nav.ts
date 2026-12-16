/**
 * Bản nhẹ của registry series cho điều hướng toàn cục (DELTA-C9): header
 * là Client Component ở MỌI trang, nhập `lib/series.ts` (20 KB: mô tả,
 * ghi công ảnh, 124 slug bài) chỉ để hiện 11 tên + số bài là kéo cả
 * registry vào bundle dùng chung. File này chỉ giữ đúng phần nav cần.
 *
 * KHÔNG sửa tay lệch registry: `series.test.ts` khoá SERIES_NAV khớp
 * từng slug/tiêu đề/số bài với `SERIES` — thêm series hay bài thì test
 * đỏ cho tới khi cập nhật cả hai.
 */

export type SeriesNavItem = {
  slug: string;
  title: string;
  titleEn: string;
  articleCount: number;
};

export const SERIES_NAV: readonly SeriesNavItem[] = [
  { slug: "he-mat-troi", title: "Hệ Mặt Trời", titleEn: "The Solar System", articleCount: 21 },
  { slug: "bau-troi-dem", title: "Bầu trời đêm", titleEn: "The Night Sky", articleCount: 13 },
  { slug: "luong-tu-tuong-doi", title: "Thế giới lượng tử & tương đối", titleEn: "Quantum World & Relativity", articleCount: 12 },
  { slug: "vu-tru-138-ti-nam", title: "Vũ trụ 13,8 tỉ năm", titleEn: "A 13.8-Billion-Year Universe", articleCount: 7 },
  { slug: "co-hoc-dien-nang-luong", title: "Cơ học, điện & năng lượng", titleEn: "Mechanics, Electricity & Energy", articleCount: 11 },
  { slug: "nao-bo-giac-ngu", title: "Não bộ & giấc ngủ", titleEn: "Brain & Sleep", articleCount: 13 },
  { slug: "tim-mach-van-dong", title: "Tim, mạch & vận động", titleEn: "Heart, Vessels & Movement", articleCount: 11 },
  { slug: "an-uong-ruot-chuyen-hoa", title: "Ăn uống, ruột & chuyển hoá", titleEn: "Food, Gut & Metabolism", articleCount: 12 },
  { slug: "su-song-tien-hoa", title: "Sự sống & tiến hoá", titleEn: "Life & Evolution", articleCount: 11 },
  { slug: "trai-dat-khi-hau", title: "Trái Đất & khí hậu", titleEn: "Earth & Climate", articleCount: 8 },
  { slug: "kham-pha-khong-gian", title: "Khám phá không gian", titleEn: "Space Exploration", articleCount: 5 },
];
