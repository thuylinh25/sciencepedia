import type { Plan } from "../../lib/corrections";

/**
 * Phiếu: docs/content/checks/2026-12-30/chung-teo-co-do-tuoi-tac-sarcopenia-ke-thu-tham-lang-cua-tuoi-gia.md
 *
 * Bản đã thẩm định và ký (09/10, 10:33 giờ VN) bị một lượt lưu qua /admin đè bằng bản rút gọn 62 phút
 * sau đó; byline duyệt vẫn đứng trên chữ chưa ai duyệt. Giữ bản rút gọn (có thể là chủ ý), chỉ trả lại
 * phần an toàn và mức khuyến nghị — câu chữ lấy từ mục D của phiếu 2026-10-08.
 */
export const SARCOPENIA: Plan = {
  slug: "chung-teo-co-do-tuoi-tac-sarcopenia-ke-thu-tham-lang-cua-tuoi-gia",
  note: "Trước đính chính 30/12: bản rút gọn lưu qua /admin 09/10 làm mất ngoại lệ bệnh thận, lưu ý an toàn khi tập và mức khuyến nghị (phiếu 2026-12-30)",
  // Byline 09/10 ký cho bản khác hẳn (10.427 ký tự): không được đứng trên bản này.
  clearReview: true,
  forbid: ["hiệu quả nhất", "Khuyến nghị phổ biến", "có nguy cơ mất cơ"],
  fixes: [
    {
      field: "content",
      find: "Người trưởng thành nên tập tăng sức cơ ít nhất 2 ngày mỗi tuần. Người cao tuổi nên kết hợp thêm các bài tập thăng bằng để giảm nguy cơ té ngã.",
      replace: `Theo hướng dẫn năm 2020 của Tổ chức Y tế Thế giới (WHO), người trưởng thành nên tập tăng sức cơ ở cường độ vừa trở lên, cho mọi nhóm cơ chính, từ 2 ngày mỗi tuần trở lên. Người cao tuổi nên tập nhiều dạng phối hợp, nhấn mạnh thăng bằng và tăng sức cơ, từ 3 ngày mỗi tuần trở lên, để tăng khả năng vận động và phòng ngã.

WHO cho rằng người không có chống chỉ định nhìn chung không cần khám trước khi bắt đầu tập nếu bắt đầu nhẹ rồi tăng dần. Người có bệnh mạn tính có thể hỏi nhân viên y tế hoặc chuyên gia vận động về loại và lượng bài tập phù hợp, và ai xuất hiện triệu chứng mới khi tăng mức tập nên đi khám.`,
      why: "A7 + A10: mốc của người cao tuổi là ≥3 ngày/tuần (WHO 2020), không phải 2; trả lại lưu ý an toàn khi bắt đầu tập.",
    },
    {
      field: "content",
      find: `Người cao tuổi thường cần nhiều protein hơn người trẻ để duy trì cơ bắp.

Khuyến nghị phổ biến:

- Người khỏe mạnh: khoảng 1,0-1,2 g protein/kg cân nặng/ngày.
- Người vận động nhiều hoặc có nguy cơ mất cơ: khoảng 1,2-1,5 g/kg/ngày.`,
      replace: `Hai nhóm chuyên gia PROT-AGE (2013) và ESPEN (2014) cho rằng người cao tuổi cần nhiều đạm (protein) hơn người trẻ, một phần vì cơ của họ đáp ứng kém hơn với đạm ăn vào. Các nhóm này khuyến nghị:

- Người cao tuổi khỏe mạnh: ít nhất 1,0–1,2 g đạm cho mỗi kilogam cân nặng mỗi ngày.
- Người cao tuổi đang tập luyện, vận động nhiều: từ 1,2 g/kg/ngày trở lên (PROT-AGE).
- Người cao tuổi mắc bệnh cấp hoặc mạn tính, hoặc có nguy cơ suy dinh dưỡng: khoảng 1,2–1,5 g/kg/ngày.
- **Ngoại lệ:** người bệnh thận nặng (mức lọc cầu thận ước tính dưới 30 mL/phút/1,73 m²) chưa chạy thận có thể cần **hạn chế** lượng đạm.

Hướng dẫn ICFSR (2018) chỉ khuyến nghị có điều kiện — mức yếu hơn so với tập luyện — việc bổ sung đạm hoặc ăn giàu đạm cho người mắc sarcopenia.`,
      why: "A8 (an toàn): trả lại ngoại lệ bệnh thận nặng nằm ngay cạnh khuyến nghị tăng đạm trong PROT-AGE; mốc 1,2–1,5 là cho người bệnh/nguy cơ suy dinh dưỡng; B5: nêu mức khuyến nghị.",
    },
    {
      field: "content",
      find: "Nên được đánh giá nếu xuất hiện các dấu hiệu:",
      replace: `Viện Lão hoá Quốc gia Hoa Kỳ (NIA) khuyên người thấy yếu toàn thân nên nói chuyện với bác sĩ: nguyên nhân có thể là sarcopenia, nhưng cũng có thể là một bệnh khác.

Nên được đánh giá nếu xuất hiện các dấu hiệu:`,
      why: "A10: yếu toàn thân không mặc nhiên là sarcopenia (NIA).",
    },
    {
      field: "content",
      find: "Sức cơ suy giảm thường xảy ra nhanh hơn khối cơ và là yếu tố dự báo nguy cơ té ngã, tàn tật và suy giảm sức khỏe.",
      replace: "Sức cơ giảm nhanh hơn khối cơ, và sức cơ yếu báo trước nguy cơ tàn tật và tử vong rõ hơn.",
      why: "D8: đúng kết cục mà tổng quan Mitchell 2012 nêu.",
    },
    {
      field: "content",
      find: "Trong các biện pháp hiện nay, tập luyện kháng lực đều đặn kết hợp chế độ ăn đủ protein là cách hiệu quả nhất để phòng ngừa và làm chậm quá trình mất cơ theo tuổi tác.",
      replace: "Tập luyện kháng lực là biện pháp duy nhất được hướng dẫn quốc tế ICFSR khuyến nghị ở mức mạnh; ăn đủ đạm hỗ trợ thêm, trừ ở người bệnh thận nặng cần hạn chế đạm.",
      why: "B5 (D8): 'hiệu quả nhất' và xếp đạm ngang tập luyện là sai mức khuyến nghị ICFSR.",
    },
    {
      field: "content",
      find: "khiến một phần sợi cơ không còn được kích hoạt hiệu quả và dần teo nhỏ.",
      replace: "khiến một phần sợi cơ mất dây thần kinh điều khiển; các tế bào còn lại chỉ bù đắp được một phần.",
      why: "B2: sợi cơ mất dây thần kinh, được bù một phần (Piasecki 2016, Larsson 2019).",
    },
    {
      field: "content",
      find: "làm khả năng duy trì cơ bắp suy giảm.",
      replace: "và có thể góp phần làm mất cơ.",
      why: "B1: nội tiết là yếu tố góp phần, không phải nhân quả chắc chắn.",
    },
    {
      field: "content",
      find: "có nguy cơ ngã và gãy xương cao hơn do sức mạnh cơ và khả năng giữ thăng bằng suy giảm.",
      replace: "có nguy cơ ngã và gãy xương cao hơn người không mắc.",
      why: "B4: cơ chế không nguồn; giữ mối liên quan (Yeung 2019).",
    },
    {
      field: "content",
      find: "Sarcopenia không chỉ là hệ quả bình thường của tuổi già mà là một bệnh lý ảnh hưởng",
      replace: "Sarcopenia không đồng nghĩa với sự hao hụt cơ bình thường theo tuổi: đó là một bệnh của cơ, ảnh hưởng",
      why: "A3: không ngụ ý sarcopenia là lão hoá bình thường.",
    },
    {
      field: "seoKeywords",
      find: "Sarcopenia, teo cơ tuổi già, mất cơ bắp, người cao tuổi, tập kháng lực, bổ sung protein, sức khỏe người già",
      replace: "sarcopenia, sức cơ, khối cơ, mất cơ ở người cao tuổi, tập kháng lực, ăn đủ đạm, té ngã ở người cao tuổi",
      why: "Từ khoá cũ còn 'bổ sung protein' — điều bài chỉ nêu ở mức khuyến nghị có điều kiện.",
    },
  ],
  // Ba link của bản 09/10 — bản rút gọn làm mất cả ba, bài không còn link nội bộ nào.
  reading: [
    ["Vận động thay đổi tim và mạch máu như thế nào", "van-dong-thay-doi-tim-va-mach-mau-nhu-the-nao"],
    [
      "Stress tác động lên cơ thể như thế nào và vì sao vận động giúp chúng ta giải tỏa?",
      "stress-tac-dong-len-co-the-nhu-the-nao-va-vi-sao-van-dong-giup-chung-ta-giai-toa",
    ],
    ["Runner’s High: Vì sao chạy bộ có thể khiến bạn hưng phấn?", "runners-high-vi-sao-chay-bo-co-the-khien-ban-hung-phan"],
  ],
  sources: [],
};
