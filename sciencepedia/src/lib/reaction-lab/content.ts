import type { ReactionId } from "./reactions";

/**
 * Nội dung giáo dục song ngữ của Reaction Lab — viết tay, đã kiểm chứng hoá
 * học theo đúng các sửa chữa ở tài liệu khả thi §3. Số liệu electron hoá trị
 * và độ âm điện nhắc trong văn đều khớp bộ dữ kiện nguyên tố của site
 * (`elements-data.json`): H hoá trị 1 · O 6 · Na 1 · Cl 7 · C 4 · N 5;
 * độ âm điện H 2,20 · O 3,44 · Na 0,93 · Cl 3,16 · C 2,55 · N 3,04.
 * Góc liên kết H–O–H 104,5° và H–N–H ~107° là số đo cấu trúc chuẩn.
 */

export interface LocalizedText {
  vi: string;
  en: string;
}

export type DepthLevel = "simple" | "intermediate" | "advanced";

export interface ReactionContent {
  name: LocalizedText;
  /** Một câu tóm tắt ngắn hiện ở danh mục và thẻ kết quả. */
  tagline: LocalizedText;
  /** Giải thích "vì sao phản ứng xảy ra" theo 3 mức sâu. */
  why: Record<DepthLevel, LocalizedText>;
  /** Sự kiện nổi bật hiện trong hộp "Đang diễn ra / Điểm đáng nhớ". */
  fact: LocalizedText;
}

export const REACTION_CONTENT: Record<ReactionId, ReactionContent> = {
  water: {
    name: { vi: "Nước", en: "Water" },
    tagline: {
      vi: "Liên kết cộng hoá trị — hai hiđro góp electron cho một oxi.",
      en: "Covalent bonding — two hydrogens share electrons with one oxygen.",
    },
    why: {
      simple: {
        vi: "Oxi có 6 electron ở lớp ngoài cùng và muốn đủ 8 — nó cần thêm 2 electron. Mỗi nguyên tử hiđro có đúng 1 electron để góp chung. Vậy hai hiđro + một oxi vừa khớp: chúng dùng chung electron và tạo thành nước.",
        en: "Oxygen has 6 electrons in its outer shell and wants a full 8 — it needs 2 more. Each hydrogen atom has exactly 1 electron to share. So two hydrogens + one oxygen fit perfectly: they share electrons and form water.",
      },
      intermediate: {
        vi: "Đây là liên kết cộng hoá trị: mỗi cặp electron dùng chung đếm cho cả hai nguyên tử, nên oxi “đủ 8” còn mỗi hiđro “đủ 2”. Độ âm điện của oxi (3,44) lớn hơn hiđro (2,20) nhiều, nên cặp electron bị kéo lệch về phía oxi — phân tử nước phân cực, đầu oxi hơi âm, đầu hiđro hơi dương.",
        en: "This is covalent bonding: each shared electron pair counts for both atoms, so oxygen reaches 8 and each hydrogen reaches 2. Oxygen's electronegativity (3.44) is much higher than hydrogen's (2.20), so the shared pairs are pulled toward oxygen — water is polar, slightly negative at the oxygen end and slightly positive at the hydrogen ends.",
      },
      advanced: {
        vi: "Oxi còn hai cặp electron tự do. Hai cặp này chiếm nhiều không gian hơn các cặp liên kết và ép hai liên kết O–H lại, nên góc H–O–H chỉ còn 104,5° thay vì 109,5° của tứ diện đều. Chính tính phân cực và các cặp tự do này sinh ra liên kết hiđro GIỮA các phân tử nước — lực liên phân tử đứng sau điểm sôi cao bất thường và sức căng bề mặt của nước.",
        en: "Oxygen keeps two lone pairs. They take up more space than the bonding pairs and squeeze the two O–H bonds together, so the H–O–H angle is 104.5° instead of the regular tetrahedral 109.5°. This polarity and the lone pairs create hydrogen bonds BETWEEN water molecules — the intermolecular force behind water's unusually high boiling point and surface tension.",
      },
    },
    fact: {
      vi: "Trong phòng thí nghiệm thật, hiđro cháy trong oxi tạo nước — phản ứng toả nhiều nhiệt. Phương trình luôn cân bằng: 4 nguyên tử H và 2 nguyên tử O ở cả hai vế.",
      en: "In a real lab, hydrogen burns in oxygen to form water — releasing a lot of heat. The equation always balances: 4 H atoms and 2 O atoms on both sides.",
    },
  },
  salt: {
    name: { vi: "Muối ăn", en: "Table salt" },
    tagline: {
      vi: "Liên kết ion — mỗi Na nhường 1 electron cho Cl, clo vào ở dạng Cl₂.",
      en: "Ionic bonding — each Na gives 1 electron to Cl; chlorine arrives as Cl₂.",
    },
    why: {
      simple: {
        vi: "Natri có 1 electron ở lớp ngoài cùng và “muốn” bỏ nó đi để lớp trong đầy đặn lộ ra. Clo có 7 electron ở lớp ngoài và chỉ thiếu đúng 1. Na nhường electron cho Cl: cả hai cùng ổn định, trở thành ion Na⁺ và Cl⁻ trái dấu, hút nhau thành muối.",
        en: "Sodium has 1 electron in its outer shell and “wants” to give it away so the full shell beneath shows. Chlorine has 7 outer electrons and needs exactly 1 more. Na hands its electron to Cl: both become stable as oppositely charged Na⁺ and Cl⁻ ions, which attract and form salt.",
      },
      intermediate: {
        vi: "Khác hẳn nước: ở đây electron CHUYỂN HẲN từ Na sang Cl, không dùng chung — đó là liên kết ion. Độ âm điện chênh lệch rất lớn (Cl 3,16 so với Na 0,93) nên clo thắng tuyệt đối trong việc giành electron. Lưu ý clo trong tự nhiên là phân tử Cl₂, vì vậy phương trình đúng là 2Na + Cl₂ → 2NaCl.",
        en: "Unlike water, the electron is fully TRANSFERRED from Na to Cl, not shared — that is ionic bonding. The electronegativity gap is huge (Cl 3.16 vs Na 0.93), so chlorine wins the electron outright. Note that chlorine in nature is the molecule Cl₂, which is why the correct equation is 2Na + Cl₂ → 2NaCl.",
      },
      advanced: {
        vi: "Sản phẩm không phải “phân tử NaCl” riêng lẻ: các ion Na⁺ và Cl⁻ xếp xen kẽ thành mạng tinh thể khổng lồ, mỗi ion hút mọi ion trái dấu quanh nó. Đó là vì sao muối ăn là chất rắn giòn, nóng chảy ở 801 °C và chỉ dẫn điện khi nóng chảy hoặc tan trong nước — lúc các ion được tự do di chuyển.",
        en: "The product is not a single “NaCl molecule”: Na⁺ and Cl⁻ ions alternate in a giant crystal lattice, each ion attracting every opposite ion around it. That is why table salt is a brittle solid, melts at 801 °C, and only conducts electricity when molten or dissolved — when the ions are free to move.",
      },
    },
    fact: {
      vi: "Trên sân khấu, hãy xem electron vàng bay hẳn từ Na sang Cl — và các ion sau đó tự xếp thành một khối mạng tinh thể. Muối không tồn tại dạng từng phân tử rời.",
      en: "On stage, watch the gold electron fly completely from Na to Cl — then the ions arrange themselves into a lattice block. Salt never exists as separate molecules.",
    },
  },
  "carbon-dioxide": {
    name: { vi: "Khí cacbonic", en: "Carbon dioxide" },
    tagline: {
      vi: "Cacbon cháy trong oxi — phân tử CO₂ thẳng hàng, hai liên kết đôi.",
      en: "Carbon burns in oxygen — a linear CO₂ molecule with two double bonds.",
    },
    why: {
      simple: {
        vi: "Cacbon có 4 electron ở lớp ngoài và cần thêm 4. Mỗi oxi cần thêm 2. Một cacbon bắt cặp với hai oxi — mỗi oxi góp chung 2 cặp electron với cacbon — là mọi nguyên tử đều đủ: thành khí cacbonic CO₂.",
        en: "Carbon has 4 outer electrons and needs 4 more. Each oxygen needs 2 more. One carbon pairing with two oxygens — each oxygen sharing 2 electron pairs with the carbon — completes every atom: carbon dioxide, CO₂.",
      },
      intermediate: {
        vi: "Mỗi phía của cacbon là một liên kết đôi (dùng chung 2 cặp electron) — tổng cộng cacbon dùng chung 8 electron, mỗi oxi cũng đủ 8. Độ âm điện của oxi (3,44) hơn cacbon (2,55) nên electron lệch về hai đầu oxi, nhưng phân tử thẳng hàng và đối xứng nên hai cực triệt tiêu nhau: CO₂ không phân cực tổng thể.",
        en: "Each side of the carbon is a double bond (2 shared electron pairs) — carbon shares 8 electrons in total and each oxygen also reaches 8. Oxygen's electronegativity (3.44) beats carbon's (2.55), so electrons lean toward the oxygens, but the molecule is linear and symmetric, so the two pulls cancel: CO₂ is non-polar overall.",
      },
      advanced: {
        vi: "Hai liên kết đôi ép phân tử thành đường thẳng với góc O=C=O đúng 180°. CO₂ là sản phẩm của mọi quá trình đốt cháy nhiên liệu chứa cacbon và của hô hấp tế bào — và là khí nhà kính chính do con người thải ra, vì liên kết C=O hấp thụ mạnh bức xạ hồng ngoại ở một số bước sóng.",
        en: "The two double bonds force the molecule into a straight line with an O=C=O angle of exactly 180°. CO₂ is the product of every carbon-fuel combustion and of cellular respiration — and the main human-emitted greenhouse gas, because C=O bonds strongly absorb infrared radiation at certain wavelengths.",
      },
    },
    fact: {
      vi: "Đếm trên sân khấu: 1 nguyên tử C và 2 nguyên tử O trước phản ứng — và vẫn đúng 1 C, 2 O trong phân tử CO₂ sau phản ứng. Nguyên tử không sinh ra cũng không mất đi.",
      en: "Count on stage: 1 C atom and 2 O atoms before the reaction — and still exactly 1 C and 2 O inside the CO₂ molecule afterwards. Atoms are neither created nor destroyed.",
    },
  },
  ammonia: {
    name: { vi: "Amoniac", en: "Ammonia" },
    tagline: {
      vi: "Nitơ và hiđro đều ở dạng phân tử đôi — N₂ + 3H₂ → 2NH₃.",
      en: "Nitrogen and hydrogen both arrive as diatomic molecules — N₂ + 3H₂ → 2NH₃.",
    },
    why: {
      simple: {
        vi: "Nitơ có 5 electron ở lớp ngoài và cần thêm 3. Mỗi hiđro góp 1 electron, nên một nitơ cần đúng ba hiđro. Ghép lại thành amoniac NH₃ — mỗi nguyên tử đều đủ electron.",
        en: "Nitrogen has 5 outer electrons and needs 3 more. Each hydrogen shares 1 electron, so one nitrogen needs exactly three hydrogens. Together they form ammonia, NH₃ — every atom completes its shell.",
      },
      intermediate: {
        vi: "Nitơ dùng 3 trong 5 electron hoá trị để tạo ba liên kết cộng hoá trị với hiđro; 2 electron còn lại thành một cặp tự do. Trong tự nhiên nitơ và hiđro đều là phân tử đôi (N₂, H₂), nên phương trình cân bằng là N₂ + 3H₂ → 2NH₃ — phản ứng này chính là trái tim của quy trình Haber sản xuất phân bón.",
        en: "Nitrogen uses 3 of its 5 valence electrons for three covalent bonds with hydrogen; the remaining 2 form a lone pair. In nature both nitrogen and hydrogen are diatomic molecules (N₂, H₂), so the balanced equation is N₂ + 3H₂ → 2NH₃ — this reaction is the heart of the Haber process that makes fertiliser.",
      },
      advanced: {
        vi: "Cặp electron tự do của nitơ đẩy ba liên kết N–H xuống, tạo hình tháp tam giác với góc H–N–H khoảng 107° — và chính cặp tự do này khiến NH₃ dễ nhận thêm H⁺, tức tính bazơ của amoniac. Liên kết ba trong N₂ rất bền (độ âm điện của N là 3,04), nên phản ứng cần nhiệt độ, áp suất cao và chất xúc tác sắt mới chạy ở quy mô công nghiệp.",
        en: "Nitrogen's lone pair pushes the three N–H bonds downward, giving a trigonal-pyramidal shape with an H–N–H angle of about 107° — and that lone pair lets NH₃ accept an extra H⁺, which is ammonia's basicity. The triple bond in N₂ is very strong (N's electronegativity is 3.04), so the reaction needs high temperature, high pressure and an iron catalyst to run at industrial scale.",
      },
    },
    fact: {
      vi: "Phản ứng này nuôi sống một nửa nhân loại: gần như toàn bộ phân đạm trên thế giới được làm từ amoniac của quy trình Haber–Bosch.",
      en: "This reaction feeds half of humanity: almost all nitrogen fertiliser in the world is made from Haber–Bosch ammonia.",
    },
  },
  rust: {
    name: { vi: "Gỉ sắt", en: "Rust" },
    tagline: {
      vi: "Sắt bị oxi hoá khi có cả oxi và nước — trình bày dạng đơn giản hoá.",
      en: "Iron oxidises when both oxygen and water are present — shown in simplified form.",
    },
    why: {
      simple: {
        vi: "Để sắt ngoài trời ẩm, bề mặt nó dần phủ một lớp nâu đỏ xốp: gỉ. Gỉ chỉ xuất hiện khi sắt gặp CẢ oxi lẫn nước — thiếu một trong hai, sắt gần như không gỉ. Lớp gỉ xốp nên không bảo vệ được sắt bên trong, và quá trình cứ ăn sâu dần.",
        en: "Leave iron in damp air and its surface slowly grows a porous reddish-brown coat: rust. Rust only appears when iron meets BOTH oxygen and water — missing either one, iron barely rusts. The coat is porous, so it cannot protect the iron beneath, and the process keeps eating deeper.",
      },
      intermediate: {
        vi: "Đây là phản ứng oxi hoá: nguyên tử sắt nhường electron cho oxi (sắt bị oxi hoá, số oxi hoá tăng từ 0 lên +3). Nước đóng vai trò môi trường dẫn ion để quá trình điện hoá này chạy được. Dạng học đường đơn giản hoá: 4Fe + 3O₂ + 6H₂O → 4Fe(OH)₃ — Lab luôn ghi nhãn “đơn giản hoá” cho phương trình này.",
        en: "This is oxidation: iron atoms give electrons to oxygen (iron is oxidised, its oxidation state rising from 0 to +3). Water acts as the ion-conducting medium that lets this electrochemical process run. The simplified school form: 4Fe + 3O₂ + 6H₂O → 4Fe(OH)₃ — the Lab always labels this equation “simplified”.",
      },
      advanced: {
        vi: "Gỉ thật không phải một chất tinh khiết có công thức cố định: nó là hỗn hợp oxit sắt(III) ngậm nước Fe₂O₃·xH₂O với lượng nước thay đổi — vì thế không tồn tại “một phân tử gỉ” để vẽ. Fe(OH)₃ trong phương trình đơn giản hoá sẽ mất nước dần thành dạng oxit ngậm nước đó. Sơn phủ, mạ kẽm và thép không gỉ đều là các cách cắt đứt một trong ba yếu tố: sắt — oxi — nước.",
        en: "Real rust is not a pure substance with a fixed formula: it is a mixture of hydrated iron(III) oxide, Fe₂O₃·xH₂O, with variable water content — so there is no single “rust molecule” to draw. The Fe(OH)₃ in the simplified equation gradually loses water into that hydrated oxide. Paint, galvanising and stainless steel all work by cutting off one of the three ingredients: iron — oxygen — water.",
      },
    },
    fact: {
      vi: "Thí nghiệm kinh điển: đinh sắt trong ống nghiệm nước đun sôi (đuổi hết khí) phủ dầu, và đinh trong ống nghiệm có chất hút ẩm — cả hai đều không gỉ sau nhiều ngày, dù một ống đầy nước và một ống đầy không khí.",
      en: "The classic experiment: an iron nail in boiled water sealed with oil, and a nail in a tube with a drying agent — neither rusts after many days, though one tube is full of water and the other full of air.",
    },
  },
};

/** Năm bước của bài học nước dẫn dắt — cùng một canvas chuyển cảnh theo bước. */
export interface LessonStepContent {
  title: LocalizedText;
  body: LocalizedText;
  /** Chi tiết bổ sung hiện ở mức Trung cấp / Nâng cao. */
  detail: LocalizedText;
}

export const WATER_LESSON_STEPS: LessonStepContent[] = [
  {
    title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
    body: {
      vi: "Gặp hai “nhân vật” của bài học: oxi (O) lớn, đỏ — và hiđro (H) nhỏ, trắng. Xoay và phóng to từng nguyên tử để thấy hạt nhân và các lớp electron quay quanh.",
      en: "Meet the lesson's two characters: oxygen (O), large and red — and hydrogen (H), small and white. Rotate and zoom each atom to see the nucleus and the electron shells around it.",
    },
    detail: {
      vi: "Số electron của mỗi nguyên tử bằng số hiệu nguyên tử: hiđro 1, oxi 8. Các electron xếp thành từng lớp — lớp trong đầy trước, và chỉ lớp ngoài cùng quyết định tính chất hoá học.",
      en: "Each atom's electron count equals its atomic number: hydrogen 1, oxygen 8. Electrons fill shells from the inside out, and only the outermost shell decides the chemistry.",
    },
  },
  {
    title: { vi: "Electron hoá trị", en: "Valence electrons" },
    body: {
      vi: "Nhìn lớp ngoài cùng (tô vàng): oxi có 6 electron hoá trị và cần thêm 2 để đủ 8; hiđro có 1 và cần thêm 1 để đủ 2. Chính “khoảng thiếu” này là động cơ của phản ứng.",
      en: "Look at the outermost shell (highlighted gold): oxygen has 6 valence electrons and needs 2 more to reach 8; hydrogen has 1 and needs 1 more to reach 2. That “gap” is the engine of the reaction.",
    },
    detail: {
      vi: "Quy tắc bát tử: nguyên tử ổn định nhất khi lớp ngoài đủ 8 electron (riêng hiđro và heli là 2). Mọi liên kết hoá học trong bài này đều là cách các nguyên tử lấp đầy lớp ngoài của nhau.",
      en: "The octet rule: atoms are most stable with a full outer shell of 8 electrons (2 for hydrogen and helium). Every bond in this lesson is a way for atoms to complete each other's outer shells.",
    },
  },
  {
    title: { vi: "Hình thành liên kết", en: "Bonds form" },
    body: {
      vi: "Hai hiđro tiến lại gần oxi. Mỗi hiđro góp electron duy nhất của mình vào một cặp dùng chung với oxi (chấm vàng giữa hai nguyên tử) — liên kết cộng hoá trị ra đời, và cả ba nguyên tử cùng “đủ” electron.",
      en: "Two hydrogens move in toward the oxygen. Each contributes its only electron to a pair shared with oxygen (the gold dots between the atoms) — a covalent bond is born, and all three atoms complete their shells at once.",
    },
    detail: {
      vi: "Cặp electron dùng chung đếm cho cả hai phía: oxi có 6 + 2 = 8 electron quanh mình, mỗi hiđro có 1 + 1 = 2. Không nguyên tử nào nhường hẳn electron — khác với muối ăn, nơi electron chuyển hẳn từ Na sang Cl.",
      en: "A shared pair counts for both sides: oxygen has 6 + 2 = 8 electrons around it, each hydrogen 1 + 1 = 2. No atom gives an electron away entirely — unlike table salt, where the electron transfers completely from Na to Cl.",
    },
  },
  {
    title: { vi: "Phân tử H₂O 3D", en: "The H₂O molecule in 3D" },
    body: {
      vi: "Phân tử nước thành hình: hai liên kết O–H tạo góc 104,5°. Bên cạnh là một phân tử nước thứ hai — đường đứt nét giữa chúng là liên kết hiđro, lực hút GIỮA hai phân tử, không phải bên trong một phân tử.",
      en: "The water molecule takes shape: the two O–H bonds form a 104.5° angle. Beside it sits a second water molecule — the dashed line between them is a hydrogen bond, an attraction BETWEEN two molecules, not inside one molecule.",
    },
    detail: {
      vi: "Vì sao góc là 104,5° mà không phải 109,5°? Hai cặp electron tự do của oxi chiếm chỗ nhiều hơn và ép hai liên kết lại. Và vì oxi hút electron mạnh hơn, phân tử phân cực — đầu O hơi âm, đầu H hơi dương — nên các phân tử nước mới “nắm tay” nhau bằng liên kết hiđro.",
      en: "Why 104.5° and not 109.5°? Oxygen's two lone pairs take up more room and squeeze the two bonds together. And because oxygen pulls electrons harder, the molecule is polar — slightly negative at the O end, positive at the H ends — which is exactly how water molecules “hold hands” through hydrogen bonds.",
    },
  },
  {
    title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
    body: {
      vi: "Thu toàn cảnh: 2 phân tử H₂ + 1 phân tử O₂ tái sắp xếp thành 2 phân tử H₂O. Đếm lại: trước có 4 H và 2 O — sau vẫn 4 H và 2 O. Nguyên tử không sinh ra, không mất đi, chỉ đổi bạn liên kết.",
      en: "Zoom out: 2 H₂ molecules + 1 O₂ molecule rearrange into 2 H₂O molecules. Count again: before, 4 H and 2 O — after, still 4 H and 2 O. Atoms are neither created nor destroyed; they only change bonding partners.",
    },
    detail: {
      vi: "Hiđro và oxi trong tự nhiên là phân tử đôi (H₂, O₂) nên phương trình phải viết 2H₂ + O₂ → 2H₂O. Viết “H + O → H₂O” là sai hai chỗ: sai dạng tồn tại của chất và sai cân bằng nguyên tử.",
      en: "Hydrogen and oxygen exist in nature as diatomic molecules (H₂, O₂), so the equation must read 2H₂ + O₂ → 2H₂O. Writing “H + O → H₂O” is wrong twice: wrong form for the substances, and unbalanced in atoms.",
    },
  },
];

/* ------------------------------------------------------------------ */
/*  Build the Molecule (P2)                                            */
/* ------------------------------------------------------------------ */

import type { KnownMoleculeId } from "./build";

export interface BuildMoleculeContent {
  name: LocalizedText;
  /** Mẫu liên kết cần tạo, hiện dưới tên đích ở cột trái. */
  pattern: LocalizedText;
  /** Dữ kiện thật của phân tử khi hoàn thành — chỉ số đo/dữ kiện học đường chuẩn. */
  fact: LocalizedText;
  /** Vì sao phân tử có hình dạng đó — hiện ở mức Trung cấp/Nâng cao khi hoàn thành. */
  shape: LocalizedText;
}

/**
 * Nội dung của 8 phân tử đã kiểm chứng ở chế độ ghép. Mọi con số đều là số
 * đo cấu trúc chuẩn đã dùng ở P1 (H₂O 104,5°, CO₂ 180°, NH₃ ~107°) hoặc dữ
 * kiện học đường phổ thông (N₂ chiếm ~78% khí quyển, liên kết ba rất bền…).
 */
export const BUILD_MOLECULE_CONTENT: Record<KnownMoleculeId, BuildMoleculeContent> = {
  h2: {
    name: { vi: "Hiđro", en: "Hydrogen" },
    pattern: { vi: "H–H · 1 liên kết đơn", en: "H–H · 1 single bond" },
    fact: {
      vi: "H₂ là phân tử nhẹ nhất tồn tại. Mỗi hiđro chỉ có 1 electron nên hai nguyên tử góp chung đúng một cặp — liên kết đơn là đủ cho cả hai cùng “đủ 2”.",
      en: "H₂ is the lightest molecule there is. Each hydrogen has only 1 electron, so the two atoms share exactly one pair — a single bond completes both shells at once.",
    },
    shape: {
      vi: "Chỉ hai nguyên tử nên không có góc liên kết để nói — H₂ là một đoạn thẳng quay tự do trong không gian.",
      en: "With only two atoms there is no bond angle to speak of — H₂ is a short segment spinning freely in space.",
    },
  },
  o2: {
    name: { vi: "Oxi", en: "Oxygen" },
    pattern: { vi: "O=O · 1 liên kết đôi", en: "O=O · 1 double bond" },
    fact: {
      vi: "Mỗi oxi cần thêm 2 electron, nên hai oxi dùng chung HAI cặp electron — liên kết đôi. Nếu chỉ nối đơn, mỗi oxi vẫn thiếu 1 liên kết và Lab chưa tính là hoàn thành.",
      en: "Each oxygen needs 2 more electrons, so the two oxygens share TWO electron pairs — a double bond. A single bond would leave each oxygen one bond short, and the Lab will not count it as complete.",
    },
    shape: {
      vi: "O₂ chiếm khoảng 21% không khí bạn đang thở. Liên kết đôi ngắn và bền hơn liên kết đơn giữa hai nguyên tử cùng loại.",
      en: "O₂ makes up about 21% of the air you are breathing. A double bond is shorter and stronger than a single bond between the same two atoms.",
    },
  },
  n2: {
    name: { vi: "Nitơ", en: "Nitrogen" },
    pattern: { vi: "N≡N · 1 liên kết ba", en: "N≡N · 1 triple bond" },
    fact: {
      vi: "Mỗi nitơ cần thêm 3 electron — hai nitơ dùng chung BA cặp electron thành liên kết ba, bậc liên kết cao nhất trong chế độ ghép này.",
      en: "Each nitrogen needs 3 more electrons — the two nitrogens share THREE electron pairs in a triple bond, the highest bond order in this building mode.",
    },
    shape: {
      vi: "Liên kết ba N≡N thuộc loại bền nhất trong hoá học, nên N₂ (khoảng 78% khí quyển) rất trơ — đó là vì sao phản ứng làm amoniac ở Sandbox cần điều kiện khắc nghiệt mới phá được nó.",
      en: "The N≡N triple bond is one of the strongest in chemistry, so N₂ (about 78% of the atmosphere) is very inert — which is why the ammonia reaction in the Sandbox needs harsh conditions to break it.",
    },
  },
  h2o: {
    name: { vi: "Nước", en: "Water" },
    pattern: { vi: "2 liên kết đơn H–O", en: "2 single H–O bonds" },
    fact: {
      vi: "Phân tử nước gấp khúc với góc H–O–H 104,5° — chính là phân tử bạn đã xem ở Bài học nước và ở phản ứng đầu tiên của Sandbox.",
      en: "The water molecule is bent, with an H–O–H angle of 104.5° — the very molecule from the Water lesson and the Sandbox's first reaction.",
    },
    shape: {
      vi: "Oxi còn hai cặp electron tự do chiếm chỗ và ép hai liên kết lại, nên góc chỉ còn 104,5° thay vì 109,5°. Oxi trong nước đã đủ 2 liên kết — không nối thêm H thứ ba được ở mô hình cộng hoá trị này.",
      en: "Oxygen's two lone pairs take up room and squeeze the two bonds together, leaving a 104.5° angle instead of 109.5°. Oxygen in water already has its 2 bonds — a third H cannot attach in this covalent model.",
    },
  },
  co2: {
    name: { vi: "Cacbon đioxit", en: "Carbon dioxide" },
    pattern: { vi: "2 liên kết đôi C=O", en: "2 double bonds C=O" },
    fact: {
      vi: "Cacbon dùng cả 4 liên kết của nó vào hai liên kết đôi, mỗi oxi đủ 2/2. CO₂ là sản phẩm của phản ứng C + O₂ → CO₂ trong Sandbox — ở đó bạn xem nó hình thành, ở đây bạn tự ghép nó.",
      en: "Carbon spends all 4 of its bonds on two double bonds, and each oxygen reaches 2/2. CO₂ is the product of the Sandbox reaction C + O₂ → CO₂ — there you watched it form; here you built it yourself.",
    },
    shape: {
      vi: "Hai liên kết đôi nằm đối nhau nên phân tử thẳng hàng, góc O=C=O đúng 180° — khác hẳn phân tử nước gấp khúc.",
      en: "The two double bonds point in opposite directions, so the molecule is linear with an O=C=O angle of exactly 180° — nothing like bent water.",
    },
  },
  nh3: {
    name: { vi: "Amoniac", en: "Ammonia" },
    pattern: { vi: "3 liên kết đơn N–H", en: "3 single N–H bonds" },
    fact: {
      vi: "Nitơ dùng 3 trong 5 electron hoá trị cho ba liên kết với hiđro; 2 electron còn lại thành một cặp tự do. NH₃ là sản phẩm của phản ứng N₂ + 3H₂ → 2NH₃ trong Sandbox.",
      en: "Nitrogen uses 3 of its 5 valence electrons for three bonds to hydrogen; the remaining 2 form a lone pair. NH₃ is the product of the Sandbox reaction N₂ + 3H₂ → 2NH₃.",
    },
    shape: {
      vi: "Cặp electron tự do đẩy ba liên kết N–H xuống một phía, tạo hình tháp tam giác với góc H–N–H khoảng 107°.",
      en: "The lone pair pushes the three N–H bonds to one side, giving a trigonal-pyramidal shape with an H–N–H angle of about 107°.",
    },
  },
  ch4: {
    name: { vi: "Metan", en: "Methane" },
    pattern: { vi: "4 liên kết đơn C–H", en: "4 single C–H bonds" },
    fact: {
      vi: "Cacbon dùng hết 4 liên kết cho bốn hiđro — bài tập hoá trị kinh điển cho cacbon. Lưu ý: metan KHÔNG nằm trong 5 phản ứng sandbox của Lab; nó có mặt ở đây thuần tuý như một cấu trúc để luyện hoá trị.",
      en: "Carbon spends all 4 of its bonds on four hydrogens — the classic valence exercise for carbon. Note: methane is NOT one of the Lab's 5 sandbox reactions; it appears here purely as a structure for practising valence.",
    },
    shape: {
      vi: "Bốn liên kết C–H hướng về bốn đỉnh của một tứ diện đều, góc H–C–H đều bằng 109,5° — cách bốn “tay” của cacbon tránh xa nhau nhất có thể.",
      en: "The four C–H bonds point to the corners of a regular tetrahedron, every H–C–H angle 109.5° — the way carbon's four “hands” stay as far apart as possible.",
    },
  },
  hcl: {
    name: { vi: "Hiđro clorua", en: "Hydrogen chloride" },
    pattern: { vi: "H–Cl · 1 liên kết đơn", en: "H–Cl · 1 single bond" },
    fact: {
      vi: "Clo có 7 electron hoá trị nên chỉ cần thêm đúng 1 — một liên kết đơn với hiđro là đủ cho cả hai. Đây là đích duy nhất ở chế độ ghép dùng đến clo.",
      en: "Chlorine has 7 valence electrons, so it needs exactly 1 more — a single bond with hydrogen completes both atoms. This is the only target in build mode that uses chlorine.",
    },
    shape: {
      vi: "HCl là khí; khi tan vào nước nó tạo dung dịch axit clohiđric — axit có trong dịch vị dạ dày của bạn.",
      en: "HCl is a gas; dissolved in water it forms hydrochloric acid — the acid present in your stomach juices.",
    },
  },
};

/** Giải thích hoá trị ở panel theo 3 mức sâu — dùng chung cho mọi trạng thái ghép. */
export const BUILD_VALENCE_TEXT: Record<
  DepthLevel,
  { title: LocalizedText; body: LocalizedText }
> = {
  simple: {
    title: {
      vi: "Hoá trị — mỗi nguyên tử có mấy “tay”?",
      en: "Valence — how many “hands” does each atom have?",
    },
    body: {
      vi: "Một nguyên tử tạo đủ số liên kết để lớp electron ngoài cùng đủ 8 (hiđro chỉ cần đủ 2). Cacbon lớp ngoài có 4 electron nên có 4 “tay”; hiđro có đúng 1 tay. Ghép sao cho mọi nguyên tử đều dùng hết tay — không thiếu, không thừa — là đúng hoá trị.",
      en: "An atom forms enough bonds to fill its outer shell to 8 (hydrogen only needs 2). Carbon has 4 outer electrons, so it has 4 “hands”; hydrogen has exactly 1. Build so that every atom uses all of its hands — none missing, none extra — and the valence is satisfied.",
    },
  },
  intermediate: {
    title: {
      vi: "Quy tắc bát tử và bậc liên kết",
      en: "The octet rule and bond order",
    },
    body: {
      vi: "Mỗi cặp electron dùng chung đếm cho cả hai nguyên tử. Liên kết đôi là hai cặp dùng chung nên tính 2, liên kết ba tính 3 — cho cả hai đầu. Vì vậy oxi (cần 2) có thể nối đôi với một oxi khác, còn cacbon (cần 4) thường chia ra: hai liên kết đôi như CO₂, hoặc bốn liên kết đơn như CH₄.",
      en: "Each shared electron pair counts for both atoms. A double bond is two shared pairs, so it counts as 2; a triple bond counts as 3 — at both ends. That is why oxygen (needing 2) can double-bond to another oxygen, while carbon (needing 4) splits its share: two double bonds as in CO₂, or four single bonds as in CH₄.",
    },
  },
  advanced: {
    title: {
      vi: "Cặp electron tự do và hình học phân tử",
      en: "Lone pairs and molecular shape",
    },
    body: {
      vi: "Không phải electron hoá trị nào cũng đi liên kết: oxi trong nước giữ 2 cặp tự do, nitơ trong amoniac giữ 1 cặp. Các cặp tự do này không vẽ thành đối tượng ghép nhưng chúng quyết định hình học — ép góc H–O–H xuống 104,5° và đẩy NH₃ thành hình tháp ~107°. Chế độ ghép chỉ mô hình hoá liên kết cộng hoá trị; cơ chế ion (như H₃O⁺) nằm ngoài phạm vi.",
      en: "Not every valence electron bonds: oxygen in water keeps 2 lone pairs, nitrogen in ammonia keeps 1. These lone pairs are not building pieces here, but they decide the geometry — squeezing the H–O–H angle to 104.5° and pushing NH₃ into a pyramid of about 107°. Build mode models covalent bonding only; ionic mechanisms (such as H₃O⁺) are out of scope.",
    },
  },
};
