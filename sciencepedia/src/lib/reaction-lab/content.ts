import type { ReactionId } from "./reactions";

/**
 * Nội dung giáo dục song ngữ của Reaction Lab — viết tay, đã kiểm chứng hoá
 * học theo đúng các sửa chữa ở tài liệu khả thi §3. Số liệu electron hoá trị
 * và độ âm điện nhắc trong văn đều khớp bộ dữ kiện nguyên tố của site
 * (`elements-data.json`): H hoá trị 1 · O 6 · Na 1 · Cl 7 · C 4 · N 5 ·
 * Mg 2 · Zn 2; độ âm điện H 2,20 · O 3,44 · Na 0,93 · Cl 3,16 · C 2,55 ·
 * N 3,04 · Mg 1,31 · Zn 1,65.
 * Góc liên kết H–O–H 104,5°, H–N–H ~107° và H–C–H 109,5° là số đo cấu
 * trúc chuẩn. MgO là mạng tinh thể ion kiểu muối ăn (halite), không có
 * phân tử MgO rời. Kẽm + axit trình bày đơn giản hoá: trong dung dịch
 * thật chỉ có ion Zn²⁺, H⁺, Cl⁻.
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
  "methane-combustion": {
    name: { vi: "Đốt cháy metan", en: "Methane combustion" },
    tagline: {
      vi: "Cháy hoàn toàn trong đủ oxi — CH₄ + 2O₂ → CO₂ + 2H₂O, toả nhiều nhiệt.",
      en: "Complete combustion in plenty of oxygen — CH₄ + 2O₂ → CO₂ + 2H₂O, releasing lots of heat.",
    },
    why: {
      simple: {
        vi: "Metan CH₄ là thành phần chính của khí tự nhiên và gas bếp. Khi đốt trong đủ oxi, cacbon của metan kết hợp với oxi thành khí cacbonic CO₂, còn hiđro kết hợp với oxi thành nước H₂O — và phản ứng toả ra lượng nhiệt lớn đun nấu được.",
        en: "Methane, CH₄, is the main component of natural gas and cooking gas. Burned in plenty of oxygen, its carbon combines with oxygen to make carbon dioxide, CO₂, and its hydrogen combines with oxygen to make water, H₂O — releasing the large amount of heat that cooks your food.",
      },
      intermediate: {
        vi: "Đây là sự tái sắp xếp liên kết: 4 liên kết C–H của metan (phân tử tứ diện, góc H–C–H 109,5°) và các liên kết đôi O=O bị phá vỡ, rồi nguyên tử ghép lại thành CO₂ thẳng hàng và hai phân tử H₂O gấp khúc. Đếm nguyên tử: 1 C, 4 H, 4 O ở cả hai vế — vì vậy cần đúng 2 phân tử O₂ cho mỗi CH₄.",
        en: "This is a rearrangement of bonds: methane's 4 C–H bonds (a tetrahedral molecule, H–C–H angle 109.5°) and the O=O double bonds break, and the atoms regroup into linear CO₂ and two bent H₂O molecules. Count the atoms: 1 C, 4 H, 4 O on both sides — which is why each CH₄ needs exactly 2 O₂ molecules.",
      },
      advanced: {
        vi: "Phương trình trên chỉ đúng khi cháy HOÀN TOÀN — đủ oxi và trộn đều. Thiếu oxi, một phần cacbon chỉ cháy tới cacbon monoxit CO (dạng đơn giản hoá: 2CH₄ + 3O₂ → 2CO + 4H₂O) hoặc muội than. CO không màu, không mùi nhưng cực độc vì nó chiếm chỗ của oxi trong máu — đó là lý do bếp gas cần thông gió và ngọn lửa xanh (cháy hoàn toàn) mới là ngọn lửa an toàn.",
        en: "That equation only holds for COMPLETE combustion — enough oxygen, well mixed. Starved of oxygen, some carbon burns only as far as carbon monoxide, CO (simplified form: 2CH₄ + 3O₂ → 2CO + 4H₂O), or soot. CO is colourless and odourless but highly poisonous because it takes oxygen's place in the blood — which is why gas stoves need ventilation and a blue flame (complete combustion) is the safe flame.",
      },
    },
    fact: {
      vi: "Ngọn lửa bếp gas xanh đều là dấu hiệu cháy hoàn toàn; lửa vàng, liếm lệch hoặc ám đen đáy nồi là dấu hiệu thiếu oxi — khi đó CO độc có thể đang sinh ra mà mắt thường không thấy.",
      en: "An even blue gas flame signals complete combustion; a yellow, flickering flame that blackens the pan signals too little oxygen — poisonous CO may be forming invisibly.",
    },
  },
  electrolysis: {
    name: { vi: "Điện phân nước", en: "Water electrolysis" },
    tagline: {
      vi: "Phân huỷ bằng điện — chiều ngược của phản ứng tạo nước, phải cấp năng lượng.",
      en: "Decomposition by electricity — the reverse of making water, and it needs energy input.",
    },
    why: {
      simple: {
        vi: "Nước không tự tách ra thành hiđro và oxi — liên kết trong phân tử nước quá bền. Dòng điện một chiều chạy qua nước mới ép được hai phân tử H₂O tách thành hai phân tử H₂ và một phân tử O₂. Ngắt điện là phản ứng dừng ngay.",
        en: "Water does not split into hydrogen and oxygen by itself — the bonds inside a water molecule are too strong. A direct electric current through water forces two H₂O molecules apart into two H₂ molecules and one O₂ molecule. Switch the current off and the reaction stops at once.",
      },
      intermediate: {
        vi: "Khí hiđro sinh ra ở cực âm, khí oxi ở cực dương, với thể tích hiđro đúng gấp đôi oxi — tỉ lệ 2:1 đọc thẳng từ phương trình 2H₂O → 2H₂ + O₂. Đây là chiều ngược chính xác của phản ứng đốt hiđro tạo nước ở đầu danh mục: chiều kia toả nhiệt, chiều này phải nạp năng lượng điện.",
        en: "Hydrogen gas forms at the negative electrode and oxygen at the positive, with exactly twice the volume of hydrogen as oxygen — the 2:1 ratio read straight from 2H₂O → 2H₂ + O₂. This is the exact reverse of burning hydrogen to make water at the top of the catalogue: that direction releases heat; this one must be fed electrical energy.",
      },
      advanced: {
        vi: "Nước nguyên chất dẫn điện rất kém vì gần như không có ion, nên thực tế phải thêm một chất điện li (như axit sunfuric loãng) để dòng điện chạy được — chất này không bị tiêu hao trong phương trình tổng. Năng lượng điện nạp vào được lưu trong khí H₂ thu được; pin nhiên liệu chạy phản ứng ngược lại để lấy điện ra, khép kín vòng nước.",
        en: "Pure water conducts electricity very poorly because it contains almost no ions, so in practice an electrolyte (such as dilute sulfuric acid) is added to carry the current — it is not consumed in the overall equation. The electrical energy put in is stored in the H₂ gas collected; a fuel cell runs the reaction backwards to get electricity out, closing the water loop.",
      },
    },
    fact: {
      vi: "Lưu ý cách chọn: thả tay nguyên tử H và O theo tỉ lệ 2:1 thì Lab hiểu là phản ứng TẠO nước, vì hai chiều có cùng tỉ lệ nguyên tử — điện phân chỉ chạy khi bạn chọn nó từ danh mục phản ứng.",
      en: "How to run it: dropping H and O atoms in a 2:1 ratio reads as MAKING water, because both directions share the same atom ratio — electrolysis only runs when you pick it from the reaction catalogue.",
    },
  },
  magnesium: {
    name: { vi: "Đốt magie", en: "Burning magnesium" },
    tagline: {
      vi: "Liên kết ion — mỗi Mg nhường 2 electron cho một O, tạo mạng tinh thể MgO.",
      en: "Ionic bonding — each Mg gives 2 electrons to an O, forming an MgO crystal lattice.",
    },
    why: {
      simple: {
        vi: "Magie có 2 electron ở lớp ngoài cùng và “muốn” bỏ cả hai. Oxi thiếu đúng 2 electron để đủ 8. Một magie nhường trọn 2 electron cho một oxi: magie thành ion Mg²⁺, oxi thành ion O²⁻, hai ion trái dấu hút nhau thành magie oxit — bột trắng còn lại sau ngọn lửa.",
        en: "Magnesium has 2 electrons in its outer shell and “wants” to give both away. Oxygen needs exactly 2 more electrons to reach 8. One magnesium hands both electrons to one oxygen: magnesium becomes an Mg²⁺ ion, oxygen an O²⁻ ion, and the opposite charges attract to form magnesium oxide — the white powder left after the flame.",
      },
      intermediate: {
        vi: "Giống muối ăn, electron CHUYỂN HẲN chứ không dùng chung — nhưng ở đây mỗi phía chuyển 2 electron, nên điện tích ion là 2+ và 2− thay vì 1+ và 1−. Oxi trong tự nhiên là phân tử đôi O₂, vì vậy phương trình đúng là 2Mg + O₂ → 2MgO. Độ âm điện chênh lệch lớn (O 3,44 so với Mg 1,31) khiến oxi giành electron tuyệt đối.",
        en: "As with table salt, electrons are fully TRANSFERRED, not shared — but here 2 electrons move each way, so the ion charges are 2+ and 2− instead of 1+ and 1−. Oxygen in nature is the diatomic molecule O₂, so the correct equation is 2Mg + O₂ → 2MgO. The large electronegativity gap (O 3.44 vs Mg 1.31) means oxygen takes the electrons outright.",
      },
      advanced: {
        vi: "Sản phẩm không phải “phân tử MgO” riêng lẻ: Mg²⁺ và O²⁻ xếp xen kẽ thành mạng tinh thể khổng lồ kiểu muối ăn (cấu trúc halite). Vì điện tích gấp đôi muối ăn, lực hút giữa các ion mạnh hơn nhiều — MgO nóng chảy ở khoảng 2.852 °C và được dùng làm vật liệu chịu lửa lót lò nung.",
        en: "The product is not a single “MgO molecule”: Mg²⁺ and O²⁻ alternate in a giant crystal lattice of the same type as table salt (the halite structure). With double the ion charges of salt, the attraction is far stronger — MgO melts at about 2,852 °C and is used as a refractory lining for furnaces.",
      },
    },
    fact: {
      vi: "Dây magie cháy với ngọn lửa trắng chói đến mức không được nhìn trực tiếp (ánh sáng chứa nhiều tia tử ngoại) — đó là lý do magie từng được dùng làm pháo sáng và đèn flash chụp ảnh.",
      en: "Magnesium ribbon burns with a white flame so bright you must not look at it directly (the light is rich in ultraviolet) — which is why magnesium was once used in flares and photographic flash bulbs.",
    },
  },
  "zinc-acid": {
    name: { vi: "Kẽm + axit clohidric", en: "Zinc + hydrochloric acid" },
    tagline: {
      vi: "Phản ứng thế — kẽm đẩy hiđro ra khỏi axit, khí H₂ sủi bọt (cảnh đơn giản hoá).",
      en: "Displacement — zinc pushes hydrogen out of the acid and H₂ bubbles off (simplified scene).",
    },
    why: {
      simple: {
        vi: "Thả viên kẽm vào axit clohidric loãng, bề mặt kẽm sủi bọt khí và viên kẽm tan dần. Kẽm hoạt động hoá học mạnh hơn hiđro nên nó “đẩy” hiđro ra khỏi axit: hiđro thoát thành khí H₂, kẽm ở lại trong dung dịch dạng muối kẽm clorua ZnCl₂.",
        en: "Drop a piece of zinc into dilute hydrochloric acid and its surface fizzes with bubbles while the zinc slowly dissolves. Zinc is chemically more reactive than hydrogen, so it “pushes” hydrogen out of the acid: hydrogen escapes as H₂ gas and zinc stays in solution as the salt zinc chloride, ZnCl₂.",
      },
      intermediate: {
        vi: "Bản chất là chuyển electron: mỗi nguyên tử kẽm nhường 2 electron thành ion Zn²⁺, hai ion H⁺ của axit nhận 2 electron đó và ghép thành phân tử H₂; ion Cl⁻ đứng ngoài không thay đổi. Cảnh 3D vẽ đơn giản hoá thành phân tử HCl và một cụm ZnCl₂ cho dễ đếm nguyên tử — Lab gắn nhãn “Đơn giản hoá” cho cảnh này.",
        en: "At heart this is electron transfer: each zinc atom gives up 2 electrons to become a Zn²⁺ ion, and two H⁺ ions from the acid take those electrons and pair up into an H₂ molecule; the Cl⁻ ions watch unchanged. The 3D scene simplifies this into HCl molecules and a ZnCl₂ cluster so atoms are easy to count — the Lab labels this scene “Simplified”.",
      },
      advanced: {
        vi: "Trong dung dịch thật không hề có phân tử HCl hay đơn vị ZnCl₂ rời: axit clohidric tồn tại hoàn toàn dạng ion H⁺ (thực ra là H₃O⁺) và Cl⁻, còn sản phẩm là Zn²⁺ và Cl⁻ tách rời nhau trong nước. Phương trình ion rút gọn chỉ còn Zn + 2H⁺ → Zn²⁺ + H₂. Phản ứng chạy được vì kẽm đứng trên hiđro trong dãy hoạt động hoá học của kim loại — đồng đứng dưới hiđro nên không phản ứng với axit loãng theo cách này.",
        en: "In a real solution there are no HCl molecules or separate ZnCl₂ units at all: hydrochloric acid exists entirely as H⁺ ions (strictly H₃O⁺) and Cl⁻, and the product is Zn²⁺ and Cl⁻ ions separated in the water. The net ionic equation is just Zn + 2H⁺ → Zn²⁺ + H₂. The reaction works because zinc sits above hydrogen in the metal reactivity series — copper sits below hydrogen, so it does not react with dilute acid this way.",
      },
    },
    fact: {
      vi: "Đây là cách điều chế khí hiđro kinh điển trong phòng thí nghiệm trường học. Nhận biết H₂: đưa que đóm đang cháy vào miệng ống nghiệm khí — hiđro cháy với tiếng nổ lép bép “pop” đặc trưng.",
      en: "This is the classic school-lab preparation of hydrogen gas. The test for H₂: bring a lit splint to the mouth of a tube of the gas — hydrogen burns with a characteristic squeaky “pop”.",
    },
  },
};

/** Năm bước của một bài học dẫn dắt — cùng một canvas chuyển cảnh theo bước. */
export interface LessonStepContent {
  title: LocalizedText;
  body: LocalizedText;
  /** Chi tiết bổ sung hiện ở mức Trung cấp / Nâng cao. */
  detail: LocalizedText;
}

/**
 * Định nghĩa một bài học dẫn dắt: hai nguyên tử “nhân vật” hiện ở bước 1–2
 * (hình nguyên tử đầy đủ lớp electron + dòng electron hoá trị ở panel) và
 * 5 bước nội dung theo đúng khung của bài nước: khám phá nguyên tử →
 * electron hoá trị → hình thành liên kết → cấu trúc sản phẩm 3D →
 * phương trình cân bằng.
 */
export interface LessonDefinition {
  /** Hai ký hiệu nguyên tố của bước 1–2, theo thứ tự hiển thị. */
  atomElements: [string, string];
  steps: LessonStepContent[];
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
/*  Bài học muối ăn / CO₂ / amoniac / gỉ sắt — cùng khung 5 bước.    */
/*  Mọi số liệu (cấu hình electron, độ âm điện, góc liên kết, nhiệt độ  */
/*  nóng chảy) khớp bộ dữ kiện nguyên tố của site và nội dung đã kiểm  */
/*  chứng trong REACTION_CONTENT ở trên.                               */
/* ------------------------------------------------------------------ */

const SALT_LESSON_STEPS: LessonStepContent[] = [
  {
    title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
    body: {
      vi: "Gặp hai “nhân vật” rất khác nhau: natri (Na) tím — một kim loại mềm — và clo (Cl) xanh lá — một chất khí. Xoay và phóng to từng nguyên tử để thấy hạt nhân và các lớp electron quay quanh.",
      en: "Meet two very different characters: sodium (Na), purple — a soft metal — and chlorine (Cl), green — a gas. Rotate and zoom each atom to see the nucleus and the electron shells around it.",
    },
    detail: {
      vi: "Số electron của mỗi nguyên tử bằng số hiệu nguyên tử: natri 11, clo 17. Natri có đúng 1 electron ở lớp ngoài cùng; clo có 7 — và chính hai con số này quyết định toàn bộ câu chuyện của muối ăn.",
      en: "Each atom's electron count equals its atomic number: sodium 11, chlorine 17. Sodium has exactly 1 electron in its outer shell; chlorine has 7 — and those two numbers decide the whole story of table salt.",
    },
  },
  {
    title: { vi: "Electron hoá trị", en: "Valence electrons" },
    body: {
      vi: "Nhìn lớp ngoài cùng (tô vàng): natri chỉ có 1 electron hoá trị — bỏ nó đi là lộ ra lớp đầy đặn bên trong. Clo có 7 và chỉ thiếu đúng 1 để đủ 8. Một bên “thừa” một, một bên thiếu một — khoảng thiếu bù nhau hoàn hảo.",
      en: "Look at the outermost shell (highlighted gold): sodium has just 1 valence electron — give it away and the full shell beneath is revealed. Chlorine has 7 and needs exactly 1 more to reach 8. One side has one to spare, the other lacks one — the gaps cancel perfectly.",
    },
    detail: {
      vi: "Không phải nguyên tử nào cũng góp chung electron: khi khoảng thiếu bù nhau hoàn hảo như Na và Cl, cách nhanh nhất là một bên NHƯỜNG HẲN electron cho bên kia. Cả hai vẫn đạt lớp ngoài đầy — nhưng bằng chuyển giao, không phải dùng chung.",
      en: "Not every atom shares electrons: when the gaps cancel as perfectly as Na and Cl, the fastest route is for one side to GIVE an electron outright to the other. Both still reach a full outer shell — by transfer, not by sharing.",
    },
  },
  {
    title: { vi: "Hình thành liên kết", en: "Bonds form" },
    body: {
      vi: "Xem electron vàng bay HẲN từ natri sang clo: natri mất electron thành ion Na⁺, clo nhận thêm electron thành ion Cl⁻. Hai ion trái dấu hút nhau — đó là liên kết ion. Lưu ý clo đến ở dạng phân tử Cl₂ nên cần hai natri cho mỗi Cl₂.",
      en: "Watch the gold electron fly COMPLETELY from sodium to chlorine: sodium loses an electron and becomes the Na⁺ ion, chlorine gains one and becomes Cl⁻. The oppositely charged ions attract — that is ionic bonding. Note that chlorine arrives as the Cl₂ molecule, so each Cl₂ needs two sodiums.",
    },
    detail: {
      vi: "Vì sao electron chuyển hẳn mà không dùng chung? Độ âm điện của clo (3,16) áp đảo natri (0,93): clo kéo electron mạnh đến mức giành luôn. Chênh lệch độ âm điện càng lớn, liên kết càng nghiêng hẳn về dạng ion.",
      en: "Why does the electron transfer instead of being shared? Chlorine's electronegativity (3.16) overwhelms sodium's (0.93): chlorine pulls so hard it wins the electron outright. The larger the electronegativity gap, the more completely ionic the bond.",
    },
  },
  {
    title: { vi: "Mạng tinh thể NaCl 3D", en: "The NaCl lattice in 3D" },
    body: {
      vi: "Các ion không dừng ở từng cặp riêng lẻ: Na⁺ và Cl⁻ xếp xen kẽ thành một mạng tinh thể ba chiều khổng lồ, mỗi Na⁺ được 6 Cl⁻ bao quanh và ngược lại. Không tồn tại “một phân tử NaCl” — công thức NaCl chỉ là tỉ lệ 1 : 1 của cả mạng.",
      en: "The ions do not stop at separate pairs: Na⁺ and Cl⁻ alternate in a giant three-dimensional crystal lattice, each Na⁺ surrounded by 6 Cl⁻ and vice versa. There is no such thing as “one NaCl molecule” — the formula NaCl is just the 1 : 1 ratio of the whole lattice.",
    },
    detail: {
      vi: "Mạng tinh thể cứng theo mọi hướng giải thích tính chất của muối ăn: chất rắn giòn, nóng chảy ở 801 °C, và chỉ dẫn điện khi nóng chảy hoặc tan trong nước — lúc các ion được tự do di chuyển thay vì bị khoá chặt trong mạng.",
      en: "A lattice rigid in every direction explains table salt's properties: a brittle solid that melts at 801 °C and only conducts electricity when molten or dissolved — when the ions are free to move instead of locked in the lattice.",
    },
  },
  {
    title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
    body: {
      vi: "Thu toàn cảnh: 2 nguyên tử Na + 1 phân tử Cl₂ tạo thành mạng muối chứa 2 Na⁺ và 2 Cl⁻. Đếm lại: trước có 2 Na và 2 Cl — sau vẫn 2 Na và 2 Cl. Nguyên tử không sinh ra, không mất đi; chỉ có electron là đổi chủ.",
      en: "Zoom out: 2 Na atoms + 1 Cl₂ molecule form a salt lattice holding 2 Na⁺ and 2 Cl⁻. Count again: before, 2 Na and 2 Cl — after, still 2 Na and 2 Cl. Atoms are neither created nor destroyed; only the electrons changed owners.",
    },
    detail: {
      vi: "Vì sao không viết “Na + Cl → NaCl”? Vì clo trong tự nhiên là phân tử đôi Cl₂ — viết sai dạng tồn tại của chất là sai ngay từ đầu. Phương trình đúng: 2Na + Cl₂ → 2NaCl.",
      en: "Why not write “Na + Cl → NaCl”? Because chlorine in nature is the diatomic molecule Cl₂ — writing the wrong form for a substance is wrong from the start. The correct equation: 2Na + Cl₂ → 2NaCl.",
    },
  },
];

const CO2_LESSON_STEPS: LessonStepContent[] = [
  {
    title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
    body: {
      vi: "Gặp cacbon (C) xám — nguyên tử có 4 electron ở lớp ngoài cùng — và oxi (O) đỏ quen thuộc với 6 electron ở lớp ngoài. Trong bài này, một mình cacbon sẽ bắt cặp với hai oxi.",
      en: "Meet carbon (C), grey — an atom with 4 electrons in its outer shell — and the familiar red oxygen (O) with 6 outer electrons. In this lesson, one carbon will pair up with two oxygens.",
    },
    detail: {
      vi: "Số electron bằng số hiệu nguyên tử: cacbon 6, oxi 8. Cacbon cần thêm 4 electron để đủ 8; mỗi oxi cần thêm 2 — và 4 = 2 + 2 chính là gợi ý đầu tiên về tỉ lệ 1 : 2 của CO₂.",
      en: "Electron count equals atomic number: carbon 6, oxygen 8. Carbon needs 4 more electrons to reach 8; each oxygen needs 2 more — and 4 = 2 + 2 is the first hint of CO₂'s 1 : 2 ratio.",
    },
  },
  {
    title: { vi: "Electron hoá trị", en: "Valence electrons" },
    body: {
      vi: "Nhìn lớp ngoài cùng (tô vàng): cacbon có 4 electron hoá trị và cần thêm 4. Mỗi oxi có 6, cần thêm 2. Nếu mỗi oxi góp chung HAI cặp electron với cacbon thì cả ba nguyên tử cùng đủ 8 — đó chính là kế hoạch của phản ứng này.",
      en: "Look at the outermost shell (highlighted gold): carbon has 4 valence electrons and needs 4 more. Each oxygen has 6 and needs 2 more. If each oxygen shares TWO electron pairs with the carbon, all three atoms reach 8 at once — that is this reaction's plan.",
    },
    detail: {
      vi: "Góp chung một cặp electron tạo liên kết đơn, góp chung hai cặp tạo liên kết đôi. Với 4 electron hoá trị, cacbon có thể tạo tới 4 liên kết — sự linh hoạt này là nền tảng của toàn bộ hoá học hữu cơ.",
      en: "Sharing one electron pair makes a single bond; sharing two pairs makes a double bond. With 4 valence electrons, carbon can form up to 4 bonds — the flexibility behind all of organic chemistry.",
    },
  },
  {
    title: { vi: "Hình thành liên kết", en: "Bonds form" },
    body: {
      vi: "Oxi đến ở dạng phân tử O₂ có sẵn một liên kết đôi. Khi cacbon cháy, liên kết trong O₂ vỡ ra và cacbon bắt cặp với từng oxi bằng một liên kết đôi riêng: hai liên kết đôi C=O ra đời, các cặp electron dùng chung (chấm vàng) xuất hiện ở cả hai phía của cacbon.",
      en: "Oxygen arrives as the O₂ molecule, already holding a double bond. As the carbon burns, the bond inside O₂ breaks and the carbon pairs with each oxygen through its own double bond: two C=O double bonds are born, with shared electron pairs (gold dots) on both sides of the carbon.",
    },
    detail: {
      vi: "Đếm electron quanh cacbon sau phản ứng: 4 cặp dùng chung = 8 — đủ bát tử. Mỗi oxi cũng có 2 cặp dùng chung + 2 cặp tự do = 8. Không nguyên tử nào nhường hẳn electron: đây là liên kết cộng hoá trị, như nước.",
      en: "Count the electrons around carbon after the reaction: 4 shared pairs = 8 — a full octet. Each oxygen also has 2 shared pairs + 2 lone pairs = 8. No atom gives an electron away: this is covalent bonding, like water.",
    },
  },
  {
    title: { vi: "Phân tử CO₂ 3D", en: "The CO₂ molecule in 3D" },
    body: {
      vi: "Phân tử CO₂ thành hình: hai liên kết đôi nằm ở hai phía đối diện của cacbon, ép phân tử thành một đường thẳng với góc O=C=O đúng 180°. Phân tử thẳng hàng và đối xứng hoàn toàn quanh nguyên tử cacbon ở giữa.",
      en: "The CO₂ molecule takes shape: the two double bonds sit on opposite sides of the carbon, forcing the molecule into a straight line with an O=C=O angle of exactly 180°. The molecule is linear and perfectly symmetric around the central carbon.",
    },
    detail: {
      vi: "Hai vùng electron liên kết ở hai phía cacbon đẩy nhau ra xa nhất có thể — đối diện nhau ở 180°. Tính đối xứng này khiến hai đầu phân tử triệt tiêu lẫn nhau: từng liên kết C=O phân cực, nhưng toàn phân tử CO₂ không phân cực.",
      en: "The two bonding regions on either side of carbon repel each other as far apart as possible — directly opposite at 180°. That symmetry makes the two ends cancel out: each C=O bond is polar, but the CO₂ molecule as a whole is non-polar.",
    },
  },
  {
    title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
    body: {
      vi: "Thu toàn cảnh: 1 nguyên tử C + 1 phân tử O₂ tái sắp xếp thành 1 phân tử CO₂. Đếm lại: trước có 1 C và 2 O — sau vẫn 1 C và 2 O. Đây là phản ứng đốt cháy: cacbon cháy trong oxi, nguyên tử chỉ đổi bạn liên kết.",
      en: "Zoom out: 1 C atom + 1 O₂ molecule rearrange into 1 CO₂ molecule. Count again: before, 1 C and 2 O — after, still 1 C and 2 O. This is combustion: carbon burns in oxygen, and the atoms only change bonding partners.",
    },
    detail: {
      vi: "Phương trình C + O₂ → CO₂ cân bằng ngay ở hệ số 1 — nhưng đừng vì thế mà viết “O” thay cho “O₂”: oxi trong tự nhiên luôn là phân tử đôi. CO₂ cũng là sản phẩm của hô hấp tế bào, và là khí nhà kính chính do con người thải ra.",
      en: "The equation C + O₂ → CO₂ balances right away with coefficient 1 — but do not let that tempt you into writing “O” instead of “O₂”: oxygen in nature is always diatomic. CO₂ is also the product of cellular respiration, and the main greenhouse gas emitted by humans.",
    },
  },
];

const NH3_LESSON_STEPS: LessonStepContent[] = [
  {
    title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
    body: {
      vi: "Gặp nitơ (N) xanh dương — 5 electron ở lớp ngoài cùng — và hiđro (H) nhỏ, trắng. Lần này một nitơ sẽ cần tới ba hiđro: đây là bài học có “đội hình” đông nhất của Lab.",
      en: "Meet nitrogen (N), blue — 5 electrons in its outer shell — and hydrogen (H), small and white. This time one nitrogen will need three hydrogens: the largest “team” in the Lab's lessons.",
    },
    detail: {
      vi: "Số electron bằng số hiệu nguyên tử: nitơ 7, hiđro 1. Nitơ thiếu 3 electron để đủ 8; mỗi hiđro góp được đúng 1 — nên tỉ lệ vàng của amoniac là 1 nitơ : 3 hiđro.",
      en: "Electron count equals atomic number: nitrogen 7, hydrogen 1. Nitrogen is 3 electrons short of 8; each hydrogen can share exactly 1 — so ammonia's golden ratio is 1 nitrogen : 3 hydrogens.",
    },
  },
  {
    title: { vi: "Electron hoá trị", en: "Valence electrons" },
    body: {
      vi: "Nhìn lớp ngoài cùng (tô vàng): nitơ có 5 electron hoá trị. Ba electron trong số đó sẽ đi tạo liên kết với ba hiđro; hai electron còn lại không liên kết với ai — chúng thành một CẶP TỰ DO, “nhân vật thầm lặng” sẽ quyết định hình dạng của phân tử ở bước 4.",
      en: "Look at the outermost shell (highlighted gold): nitrogen has 5 valence electrons. Three of them will go into bonds with three hydrogens; the remaining two bond with nobody — they form a LONE PAIR, the “silent character” that will decide the molecule's shape in step 4.",
    },
    detail: {
      vi: "Quy tắc bát tử vẫn là kim chỉ nam: 3 cặp dùng chung (6 electron) + 1 cặp tự do (2 electron) = 8 electron quanh nitơ. Mỗi hiđro có 1 + 1 = 2 — đủ cho lớp duy nhất của nó.",
      en: "The octet rule still rules: 3 shared pairs (6 electrons) + 1 lone pair (2 electrons) = 8 electrons around nitrogen. Each hydrogen has 1 + 1 = 2 — full for its only shell.",
    },
  },
  {
    title: { vi: "Hình thành liên kết", en: "Bonds form" },
    body: {
      vi: "Cả hai chất đều đến ở dạng phân tử: nitơ là N₂ với một liên kết BA rất bền, hiđro là H₂. Các liên kết cũ vỡ ra, sáu liên kết N–H mới hình thành — mỗi nitơ giữ ba hiđro cho mình, và hai phân tử NH₃ ra đời.",
      en: "Both substances arrive as molecules: nitrogen is N₂ with a very strong TRIPLE bond, hydrogen is H₂. The old bonds break, six new N–H bonds form — each nitrogen keeps three hydrogens, and two NH₃ molecules are born.",
    },
    detail: {
      vi: "Liên kết ba N≡N thuộc loại bền nhất trong hoá học — bẻ gãy nó tốn rất nhiều năng lượng. Đó là lý do quy trình Haber phải dùng nhiệt độ cao, áp suất cao và chất xúc tác sắt, dù phương trình nhìn qua rất đơn giản.",
      en: "The N≡N triple bond is among the strongest in chemistry — breaking it costs a great deal of energy. That is why the Haber process needs high temperature, high pressure and an iron catalyst, even though the equation looks simple.",
    },
  },
  {
    title: { vi: "Phân tử NH₃ 3D", en: "The NH₃ molecule in 3D" },
    body: {
      vi: "Phân tử NH₃ thành hình: ba hiđro tạo thành một mặt tam giác ở phía dưới, nitơ ở đỉnh — một hình tháp tam giác. Cặp electron tự do (hai chấm vàng phía trên nitơ) chiếm chỗ ở đỉnh và đẩy ba liên kết N–H chụm xuống, nên góc H–N–H chỉ còn khoảng 107°.",
      en: "The NH₃ molecule takes shape: the three hydrogens form a triangular base below, nitrogen at the apex — a trigonal pyramid. The lone pair (two gold dots above the nitrogen) takes up room at the top and pushes the three N–H bonds downward, so the H–N–H angle is squeezed to about 107°.",
    },
    detail: {
      vi: "So với nước: nước có HAI cặp tự do nên góc bị ép còn 104,5°; amoniac chỉ có MỘT cặp tự do nên bị ép ít hơn — khoảng 107°, so với 109,5° của tứ diện đều. Cặp tự do này cũng là nơi NH₃ nhận thêm H⁺ — gốc rễ tính bazơ của amoniac.",
      en: "Compare with water: water has TWO lone pairs, squeezing its angle to 104.5°; ammonia has only ONE lone pair, so it is squeezed less — about 107°, versus 109.5° for a regular tetrahedron. That lone pair is also where NH₃ accepts an extra H⁺ — the root of ammonia's basicity.",
    },
  },
  {
    title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
    body: {
      vi: "Thu toàn cảnh: 1 phân tử N₂ + 3 phân tử H₂ tái sắp xếp thành 2 phân tử NH₃. Đếm lại: trước có 2 N và 6 H — sau vẫn 2 N và 6 H. Nguyên tử không sinh ra, không mất đi, chỉ đổi bạn liên kết.",
      en: "Zoom out: 1 N₂ molecule + 3 H₂ molecules rearrange into 2 NH₃ molecules. Count again: before, 2 N and 6 H — after, still 2 N and 6 H. Atoms are neither created nor destroyed; they only change bonding partners.",
    },
    detail: {
      vi: "Hệ số 1–3–2 không phải chọn “cho đẹp”: đó là tỉ lệ duy nhất giữ nguyên số nguyên tử ở hai vế khi cả N₂ lẫn H₂ đều là phân tử đôi. Phản ứng này là trái tim của quy trình Haber–Bosch, tạo ra gần như toàn bộ phân đạm nuôi sống một nửa nhân loại.",
      en: "The 1–3–2 coefficients are not chosen “to look nice”: they are the only ratio that keeps atom counts equal on both sides when both N₂ and H₂ are diatomic. This reaction is the heart of the Haber–Bosch process, making almost all the nitrogen fertiliser that feeds half of humanity.",
    },
  },
];

const RUST_LESSON_STEPS: LessonStepContent[] = [
  {
    title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
    body: {
      vi: "Gặp sắt (Fe) — kim loại quen thuộc của đinh, cầu và tàu thép — và oxi (O) đỏ. Nhưng bài học này còn một “nhân vật” thứ ba không đứng trên sân khấu nguyên tử: NƯỚC. Thiếu một trong hai — oxi hoặc nước — sắt gần như không gỉ.",
      en: "Meet iron (Fe) — the familiar metal of nails, bridges and steel ships — and red oxygen (O). But this lesson has a third “character” that never stands on the atom stage: WATER. Missing either one — oxygen or water — iron barely rusts.",
    },
    detail: {
      vi: "Sắt có số hiệu nguyên tử 26, electron xếp thành 4 lớp (2, 8, 14, 2). Khác các bài trước, sắt không góp chung electron với ai — nó sẽ NHƯỜNG electron cho oxi. Đó là phản ứng oxi hoá.",
      en: "Iron has atomic number 26, its electrons arranged in 4 shells (2, 8, 14, 2). Unlike the previous lessons, iron shares electrons with nobody — it will GIVE electrons to oxygen. That is oxidation.",
    },
  },
  {
    title: { vi: "Electron hoá trị", en: "Valence electrons" },
    body: {
      vi: "Nhìn lớp ngoài cùng (tô vàng): sắt có 2 electron ở lớp ngoài cùng và có xu hướng mất chúng đi; trong gỉ, mỗi nguyên tử sắt cuối cùng mất tổng cộng 3 electron và thành ion Fe³⁺. Oxi có 6 electron hoá trị và sẵn sàng nhận thêm để đủ 8.",
      en: "Look at the outermost shell (highlighted gold): iron has 2 electrons in its outer shell and tends to lose them; in rust, each iron atom ends up losing 3 electrons in total, becoming an Fe³⁺ ion. Oxygen has 6 valence electrons and is ready to accept more to reach 8.",
    },
    detail: {
      vi: "Mất electron gọi là bị OXI HOÁ — số oxi hoá của sắt tăng từ 0 lên +3. Nước vừa là môi trường dẫn ion để quá trình điện hoá này chạy được, vừa góp O và H vào sản phẩm Fe(OH)₃ trong phương trình đơn giản hoá ở bước cuối.",
      en: "Losing electrons is called being OXIDISED — iron's oxidation state rises from 0 to +3. Water is both the ion-conducting medium that lets this electrochemical process run and a contributor of O and H to the Fe(OH)₃ product in the simplified equation of the final step.",
    },
  },
  {
    title: { vi: "Hình thành liên kết", en: "Bonds form" },
    body: {
      vi: "Trên thanh sắt: các nguyên tử sắt ở bề mặt nhường electron cho oxi — electron chạy qua kim loại, ion di chuyển qua lớp nước mỏng bám trên bề mặt. Sắt, oxi và nước kết hợp thành một lớp nâu đỏ xốp phủ dần lên thanh: lớp gỉ. Vì xốp, nó không che chắn nổi sắt bên dưới nên gỉ cứ ăn sâu vào trong.",
      en: "On the iron bar: surface iron atoms give electrons to oxygen — electrons travel through the metal, ions move through the thin film of water clinging to the surface. Iron, oxygen and water combine into a porous reddish-brown coat spreading over the bar: rust. Because it is porous, it cannot shield the iron beneath, so the rusting keeps eating deeper.",
    },
    detail: {
      vi: "Khác muối ăn: ở đây sản phẩm không xếp thành mạng tinh thể gọn gàng, cũng không tồn tại dạng từng phân tử riêng lẻ. Gỉ là một lớp vật chất xốp, không đồng nhất — Lab vẽ nó đúng bản chất: các đốm gỉ mọc dần và loang ra trên bề mặt thanh sắt.",
      en: "Unlike table salt, the product here forms neither a tidy crystal lattice nor separate molecules. Rust is a porous, non-uniform layer — the Lab draws it true to its nature: rust patches slowly growing and spreading across the iron bar's surface.",
    },
  },
  {
    title: { vi: "Lớp gỉ trên thanh sắt", en: "The rust layer on the iron bar" },
    body: {
      vi: "Sản phẩm của phản ứng này không phải một phân tử: đó là cả một lớp gỉ xốp phủ lên thanh sắt, với O₂ và H₂O vẫn lơ lửng phía trên — hai điều kiện phải có mặt đồng thời. Cất sắt nơi khô ráo, hoặc sơn phủ kín bề mặt, quá trình dừng lại vì mất một trong hai điều kiện đó.",
      en: "This reaction's product is not a molecule: it is a whole porous rust layer coating the iron bar, with O₂ and H₂O still hovering above — the two conditions that must be present together. Store iron somewhere dry, or seal its surface with paint, and the process stops for lack of one of those conditions.",
    },
    detail: {
      vi: "Gỉ thật là oxit sắt(III) ngậm nước Fe₂O₃·xH₂O với lượng nước x thay đổi — không có công thức cố định, nên không tồn tại “một phân tử gỉ” để vẽ. Phương trình của Lab dùng Fe(OH)₃ là dạng học đường đơn giản hoá, và luôn được gắn nhãn như vậy.",
      en: "Real rust is hydrated iron(III) oxide, Fe₂O₃·xH₂O, with a variable amount of water x — it has no fixed formula, so there is no “rust molecule” to draw. The Lab's equation uses Fe(OH)₃ as the simplified school form, and always labels it as such.",
    },
  },
  {
    title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
    body: {
      vi: "Thu toàn cảnh theo phương trình đơn giản hoá: 4Fe + 3O₂ + 6H₂O → 4Fe(OH)₃. Đếm lại: trước có 4 Fe, 12 O và 12 H — sau vẫn đúng 4 Fe, 12 O và 12 H. Cân bằng nguyên tử vẫn là luật bất biến, kể cả với một phản ứng mà sản phẩm không phải là phân tử.",
      en: "Zoom out with the simplified equation: 4Fe + 3O₂ + 6H₂O → 4Fe(OH)₃. Count again: before, 4 Fe, 12 O and 12 H — after, still exactly 4 Fe, 12 O and 12 H. Atom balance remains an inviolable law, even for a reaction whose product is not a molecule.",
    },
    detail: {
      vi: "Vì sao phải gắn nhãn “đơn giản hoá”? Vì Fe(OH)₃ chỉ là chất đại diện ở mức học đường: ngoài đời nó mất nước dần thành Fe₂O₃·xH₂O — gỉ thật. Nói trung thực về mức đơn giản hoá quan trọng hơn một phương trình trông có vẻ chính xác một cách giả tạo.",
      en: "Why the “simplified” label? Because Fe(OH)₃ is only a school-level stand-in: in real life it gradually loses water into Fe₂O₃·xH₂O — actual rust. Being honest about the simplification matters more than an equation that merely looks precise.",
    },
  },
];

/** Toàn bộ bài học dẫn dắt của Lab — mỗi phản ứng trong danh mục một bài. */

/* ------------------------------------------------------------------ */
/*  Bài học đốt cháy metan / điện phân nước — cùng khung 5 bước.       */
/* ------------------------------------------------------------------ */

const METHANE_LESSON_STEPS: LessonStepContent[] = [
  {
    title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
    body: {
      vi: "Gặp hai “nhân vật” của nhiên liệu này: cacbon (C) xám và hiđro (H) nhỏ, trắng. Xoay và phóng to từng nguyên tử để thấy hạt nhân cùng các lớp electron. Cùng nhau chúng tạo thành metan CH₄ — thành phần chính của khí tự nhiên và gas bếp trong nhà bạn.",
      en: "Meet the two characters of this fuel: carbon (C), grey, and hydrogen (H), small and white. Rotate and zoom each atom to see the nucleus and the electron shells. Together they form methane, CH₄ — the main component of natural gas and the cooking gas in your kitchen.",
    },
    detail: {
      vi: "Số electron bằng số hiệu nguyên tử: cacbon 6, hiđro 1. Cacbon có 4 electron ở lớp ngoài cùng, hiđro có đúng 1 — và tỉ lệ 1 cacbon : 4 hiđro trong công thức CH₄ đã nằm sẵn trong hai con số đó. Đó là điểm khởi đầu của bài học này.",
      en: "Electron count equals atomic number: carbon 6, hydrogen 1. Carbon has 4 electrons in its outer shell, hydrogen exactly 1 — and the 1 carbon : 4 hydrogen ratio in the formula CH₄ is already hidden in those two numbers. That is the starting point of this lesson.",
    },
  },
  {
    title: { vi: "Electron hoá trị", en: "Valence electrons" },
    body: {
      vi: "Nhìn lớp ngoài cùng (tô vàng): cacbon có 4 electron hoá trị và cần thêm 4 để đủ 8. Mỗi hiđro có 1 electron và cần thêm 1 để đủ 2. Vậy một cacbon cần đúng bốn hiđro — mỗi hiđro góp chung một cặp electron với cacbon.",
      en: "Look at the outermost shell (highlighted gold): carbon has 4 valence electrons and needs 4 more to reach 8. Each hydrogen has 1 electron and needs 1 more to reach 2. So one carbon needs exactly four hydrogens — each sharing one electron pair with the carbon.",
    },
    detail: {
      vi: "Độ âm điện của cacbon (2,55) chỉ nhỉnh hơn hiđro (2,20) một chút, nên các cặp electron dùng chung trong liên kết C–H được chia khá đều giữa hai phía. Đây là liên kết cộng hoá trị điển hình: dùng chung, không ai nhường hẳn electron cho ai — đúng như trong phân tử metan.",
      en: "Carbon's electronegativity (2.55) is only slightly higher than hydrogen's (2.20), so the shared electron pairs in the C–H bonds are divided fairly evenly between the two sides. This is textbook covalent bonding: sharing, with nobody giving an electron away entirely — exactly what happens in the methane molecule.",
    },
  },
  {
    title: { vi: "Hình thành liên kết", en: "Bonds form" },
    body: {
      vi: "Giờ oxi bước vào, ở dạng phân tử O₂ có sẵn liên kết đôi O=O. Khi metan cháy, 4 liên kết C–H và các liên kết O=O vỡ ra, rồi nguyên tử ghép lại thành CO₂ và 2H₂O — các cặp electron dùng chung mới hiện thành chấm vàng trên liên kết sản phẩm, kèm lượng nhiệt lớn toả ra.",
      en: "Now oxygen enters, as the O₂ molecule already holding an O=O double bond. As the methane burns, the 4 C–H bonds and the O=O bonds break, and the atoms regroup into CO₂ and 2H₂O — the new shared electron pairs appear as gold dots on the product bonds, with a large amount of heat released.",
    },
    detail: {
      vi: "Hai sản phẩm có hai hình dạng trái ngược: CO₂ thẳng hàng với góc O=C=O đúng 180°, còn mỗi H₂O gấp khúc với góc H–O–H 104,5°. Ngọn lửa bếp gas xanh đều là dấu hiệu phản ứng cháy hoàn toàn theo đúng phương trình này — đủ oxi cho mọi nguyên tử.",
      en: "The two products have opposite shapes: CO₂ is linear, with an O=C=O angle of exactly 180°, while each H₂O is bent, with an H–O–H angle of 104.5°. An even blue gas flame signals complete combustion following exactly this equation — enough oxygen for every atom.",
    },
  },
  {
    title: { vi: "Phân tử CH₄ tứ diện", en: "The tetrahedral CH₄ molecule" },
    body: {
      vi: "Dừng lại ở phân tử nhiên liệu trước khi nó cháy: một CH₄ đơn độc, với 4 liên kết C–H hướng về bốn đỉnh của một tứ diện đều. Nhãn vàng cho thấy góc H–C–H đều bằng 109,5° — bốn hiđro tránh xa nhau nhất có thể quanh cacbon ở giữa.",
      en: "Pause on the fuel molecule before it burns: a single CH₄, its 4 C–H bonds pointing to the four corners of a regular tetrahedron. The gold label shows every H–C–H angle is 109.5° — the four hydrogens stay as far apart as possible around the central carbon.",
    },
    detail: {
      vi: "Vì sao metan giữ đúng 109,5° mà nước chỉ còn 104,5°? Cacbon dùng cả 4 electron hoá trị cho bốn liên kết, không còn cặp electron tự do nào chiếm chỗ và ép các liên kết lại như oxi trong nước. Bốn vùng liên kết giống hệt nhau nên tứ diện đều hoàn hảo.",
      en: "Why does methane keep exactly 109.5° while water is squeezed to 104.5°? Carbon spends all 4 valence electrons on its four bonds, leaving no lone pair to take up room and squeeze the bonds together as oxygen does in water. Four identical bonding regions make a perfect regular tetrahedron.",
    },
  },
  {
    title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
    body: {
      vi: "Thu toàn cảnh: 1 phân tử CH₄ + 2 phân tử O₂ tái sắp xếp thành 1 phân tử CO₂ + 2 phân tử H₂O. Đếm lại: trước có 1 C, 4 H và 4 O — sau vẫn đúng 1 C, 4 H và 4 O. Cần đúng 2O₂ cho mỗi CH₄, không hơn không kém.",
      en: "Zoom out: 1 CH₄ molecule + 2 O₂ molecules rearrange into 1 CO₂ molecule + 2 H₂O molecules. Count again: before, 1 C, 4 H and 4 O — after, still exactly 1 C, 4 H and 4 O. Each CH₄ needs exactly 2O₂, no more and no less.",
    },
    detail: {
      vi: "Phương trình này chỉ đúng khi cháy hoàn toàn. Thiếu oxi, một phần cacbon chỉ cháy tới cacbon monoxit CO — khí không màu, không mùi nhưng cực độc vì nó chiếm chỗ của oxi trong máu — hoặc thành muội than. Đó là lý do bếp gas cần thông gió tốt.",
      en: "This equation only holds for complete combustion. Starved of oxygen, some carbon burns only as far as carbon monoxide, CO — a colourless, odourless but highly poisonous gas that takes oxygen's place in the blood — or forms soot. That is why gas stoves need good ventilation.",
    },
  },
];

const ELECTROLYSIS_LESSON_STEPS: LessonStepContent[] = [
  {
    title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
    body: {
      vi: "Gặp lại hai “nhân vật” quen thuộc của bài học nước: oxi (O) lớn, đỏ và hiđro (H) nhỏ, trắng. Nhưng lần này câu chuyện chạy ngược chiều: thay vì ghép chúng thành nước, ta sẽ tách nước ra thành hiđro và oxi bằng dòng điện.",
      en: "Meet the familiar pair from the Water lesson again: oxygen (O), large and red, and hydrogen (H), small and white. This time, though, the story runs in reverse: instead of joining them into water, we will split water apart into hydrogen and oxygen using an electric current.",
    },
    detail: {
      vi: "Số electron bằng số hiệu nguyên tử: oxi 8, hiđro 1 — vẫn hai nguyên tử đó, vẫn tỉ lệ 2 hiđro : 1 oxi. Điều khác biệt nằm ở chiều phản ứng: tách nước ra khó hơn nhiều so với tạo thành nước, như ta sắp xem ngay sau đây.",
      en: "Electron count equals atomic number: oxygen 8, hydrogen 1 — the same two atoms, the same 2 hydrogen : 1 oxygen ratio. The difference lies in the direction: splitting water apart is far harder than forming it, as we are about to see in the steps that follow.",
    },
  },
  {
    title: { vi: "Electron hoá trị", en: "Valence electrons" },
    body: {
      vi: "Nhìn lớp ngoài cùng (tô vàng): oxi có 6 electron hoá trị, cần thêm 2 để đủ 8; hiđro có 1, cần thêm 1 để đủ 2. Trong phân tử nước, cả hai phía đã “đủ” nhờ dùng chung electron — chính vì vậy nước bền và không tự tách ra.",
      en: "Look at the outermost shell (highlighted gold): oxygen has 6 valence electrons and needs 2 more to reach 8; hydrogen has 1 and needs 1 more to reach 2. Inside a water molecule both sides are already “full” through sharing — which is exactly why water is stable and does not split by itself.",
    },
    detail: {
      vi: "Độ âm điện của oxi (3,44) lớn hơn hiđro (2,20) nhiều, nên oxi giữ các cặp electron dùng chung rất chặt về phía mình. Muốn bẻ gãy các liên kết O–H đó phải cấp năng lượng từ bên ngoài — dòng điện một chiều sẽ làm việc này ở bước tiếp theo.",
      en: "Oxygen's electronegativity (3.44) is much higher than hydrogen's (2.20), so oxygen holds the shared electron pairs tightly toward itself. Breaking those O–H bonds takes energy supplied from outside — a direct electric current will do that work in the very next step of this lesson.",
    },
  },
  {
    title: { vi: "Hình thành liên kết", en: "Bonds form" },
    body: {
      vi: "Dòng điện chạy qua nước ép hai phân tử H₂O tách ra: các liên kết O–H vỡ, hiđro ghép đôi thành H₂, oxi ghép đôi thành O₂. Chú thích dưới cảnh nói rõ điều kiện tiên quyết — cần năng lượng điện, nước không tự tách ra. Ngắt điện là phản ứng dừng ngay.",
      en: "An electric current through the water forces two H₂O molecules apart: the O–H bonds break, the hydrogens pair up into H₂ and the oxygens into O₂. The caption under the scene states the precondition plainly — electrical energy is required; water does not split by itself. Switch the current off and the reaction stops at once.",
    },
    detail: {
      vi: "Khí hiđro sinh ra ở cực âm, khí oxi ở cực dương. Nước nguyên chất dẫn điện rất kém vì gần như không có ion, nên thực tế phải thêm chất điện li như axit sunfuric loãng để dòng điện chạy được — chất này không bị tiêu hao trong phương trình tổng.",
      en: "Hydrogen gas forms at the negative electrode, oxygen at the positive. Pure water conducts electricity very poorly because it contains almost no ions, so in practice an electrolyte such as dilute sulfuric acid is added to carry the current — it is not consumed in the overall equation.",
    },
  },
  {
    title: { vi: "Hai khí sản phẩm", en: "The two product gases" },
    body: {
      vi: "Sản phẩm nằm yên sau phản ứng: hai phân tử H₂ và một phân tử O₂, tách rời nhau. Cả hiđro lẫn oxi đều là phân tử đôi — hai nguyên tử ghép cặp — và thể tích khí hiđro thu được đúng gấp đôi oxi, tỉ lệ 2:1 đọc thẳng từ cảnh này.",
      en: "The products at rest after the reaction: two H₂ molecules and one O₂ molecule, separated from each other. Both hydrogen and oxygen are diatomic — two atoms paired up — and the volume of hydrogen collected is exactly twice the oxygen, the 2:1 ratio read straight from this scene.",
    },
    detail: {
      vi: "Hai khí phải được thu riêng và giữ tách nhau: năng lượng điện nạp vào đang được lưu trong khí H₂, và nếu hiđro gặp lại oxi, phản ứng ngược tạo nước sẽ toả nhiệt. Pin nhiên liệu khai thác đúng chiều ngược đó để lấy điện ra, khép kín vòng nước.",
      en: "The two gases must be collected separately and kept apart: the electrical energy put in is now stored in the H₂ gas, and if hydrogen meets oxygen again, the reverse reaction forming water releases heat. A fuel cell exploits exactly that reverse direction to get electricity out, closing the water loop.",
    },
  },
  {
    title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
    body: {
      vi: "Thu toàn cảnh: 2 phân tử H₂O tách thành 2 phân tử H₂ + 1 phân tử O₂. Đếm lại: trước có 4 H và 2 O — sau vẫn đúng 4 H và 2 O. Nguyên tử không sinh ra, không mất đi; chỉ có năng lượng điện là được nạp vào để đổi bạn liên kết.",
      en: "Zoom out: 2 H₂O molecules split into 2 H₂ molecules + 1 O₂ molecule. Count again: before, 4 H and 2 O — after, still exactly 4 H and 2 O. Atoms are neither created nor destroyed; electrical energy is what gets fed in to change the bonding partners.",
    },
    detail: {
      vi: "Đây là chiều ngược chính xác của phản ứng đốt hiđro tạo nước: chiều kia toả nhiệt, chiều này phải nạp điện. Lưu ý cách chọn trong Lab: thả tay nguyên tử H và O theo tỉ lệ 2:1 thì Lab hiểu là tạo nước — điện phân chỉ chạy khi chọn nó từ danh mục phản ứng.",
      en: "This is the exact reverse of burning hydrogen to make water: that direction releases heat, this one must be fed electricity. A note on running it in the Lab: dropping H and O atoms in a 2:1 ratio reads as making water — electrolysis only runs when you pick it from the reaction catalogue.",
    },
  },
];

/* ------------------------------------------------------------------ */
/*  Bài học đốt magie / kẽm + axit — cùng khung 5 bước.                */
/* ------------------------------------------------------------------ */

const MAGNESIUM_LESSON_STEPS: LessonStepContent[] = [
  {
    title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
    body: {
      vi: "Gặp hai “nhân vật” của bài học: magie (Mg) xanh lá — kim loại làm thành dây cháy sáng — và oxi (O) đỏ quen thuộc. Xoay và phóng to từng nguyên tử để thấy hạt nhân cùng các lớp electron quay quanh trước khi chúng gặp nhau.",
      en: "Meet the lesson's two characters: magnesium (Mg), green — the metal made into bright-burning ribbon — and familiar red oxygen (O). Rotate and zoom each atom to see its nucleus and the electron shells around it before the two meet and react together in a brilliant white flame.",
    },
    detail: {
      vi: "Số electron bằng số hiệu nguyên tử: magie 12 (xếp thành các lớp 2, 8, 2), oxi 8. Ngoài đời, dây magie cháy với ngọn lửa trắng chói giàu tia tử ngoại — không được nhìn trực tiếp; ánh sáng ấy từng dùng cho pháo sáng và đèn flash chụp ảnh.",
      en: "Electron count equals atomic number: magnesium 12 (in shells of 2, 8, 2), oxygen 8. In real life, magnesium ribbon burns with a dazzling white, ultraviolet-rich flame — never look at it directly; that light was once used for bright flares and early photographic flash bulbs.",
    },
  },
  {
    title: { vi: "Electron hoá trị", en: "Valence electrons" },
    body: {
      vi: "Nhìn lớp ngoài cùng (tô vàng): magie có 2 electron hoá trị và “muốn” bỏ cả hai để lộ lớp đầy đặn bên trong. Oxi có 6 electron hoá trị, thiếu đúng 2 để đủ 8. Một bên thừa hai, một bên thiếu hai — khoảng thiếu bù nhau hoàn hảo.",
      en: "Look at the outermost shell (highlighted gold): magnesium has 2 valence electrons and “wants” to give both away, revealing the full shell beneath. Oxygen has 6 valence electrons and needs exactly 2 more to reach 8. One side has two to spare, the other lacks two — the gaps cancel perfectly.",
    },
    detail: {
      vi: "Giống muối ăn, cách nhanh nhất ở đây là NHƯỜNG HẲN electron, không dùng chung — nhưng mỗi phía chuyển tới 2 electron thay vì 1. Magie mất 2 electron thành Mg²⁺, oxi nhận 2 electron thành O²⁻: cả hai cùng đạt lớp ngoài đầy đặn.",
      en: "As with table salt, the fastest route here is to GIVE electrons outright, not share them — but 2 electrons move each way instead of 1. Magnesium loses 2 electrons to become Mg²⁺, oxygen gains 2 to become O²⁻: both reach a full outer shell.",
    },
  },
  {
    title: { vi: "Hình thành liên kết", en: "Bonds form" },
    body: {
      vi: "Xem BỐN electron vàng bay hẳn từ hai nguyên tử magie sang hai nguyên tử oxi — mỗi magie nhường 2 electron. Nhãn điện tích 2+ và 2− xuất hiện, rồi các ion tự xếp thành khối mạng 2×2×2: cứ thế lặp lại thành mạng tinh thể MgO.",
      en: "Watch FOUR gold electrons fly completely from the two magnesium atoms to the two oxygen atoms — each magnesium gives away 2. Charge labels 2+ and 2− appear, then the ions settle into a 2×2×2 lattice block: repeat that pattern and you get the MgO crystal lattice.",
    },
    detail: {
      vi: "Vì sao electron chuyển hẳn mà không dùng chung? Độ âm điện của oxi (3,44) áp đảo magie (1,31), nên oxi giành electron tuyệt đối. Và vì oxi đến ở dạng phân tử đôi O₂, cần hai nguyên tử magie cho mỗi O₂ — nguồn gốc hệ số 2 trong phương trình.",
      en: "Why do the electrons transfer instead of being shared? Oxygen's electronegativity (3.44) overwhelms magnesium's (1.31), so oxygen wins them outright. And because oxygen arrives as the diatomic molecule O₂, each O₂ needs two magnesium atoms — the origin of the coefficient 2 in the equation.",
    },
  },
  {
    title: { vi: "Mạng tinh thể MgO 3D", en: "The MgO lattice in 3D" },
    body: {
      vi: "Các ion không dừng ở từng cặp riêng lẻ: Mg²⁺ và O²⁻ xếp xen kẽ thành mạng tinh thể ba chiều kiểu muối ăn (halite), mỗi Mg²⁺ được 6 O²⁻ bao quanh và ngược lại. Không tồn tại “một phân tử MgO” — công thức MgO chỉ là tỉ lệ 1 : 1 của cả mạng.",
      en: "The ions do not stop at separate pairs: Mg²⁺ and O²⁻ alternate in a three-dimensional crystal lattice of the same type as table salt (halite), each Mg²⁺ surrounded by 6 O²⁻ and vice versa. There is no such thing as “one MgO molecule” — the formula MgO is just the 1 : 1 ratio of the whole lattice.",
    },
    detail: {
      vi: "Điện tích ion gấp đôi muối ăn (2+ và 2− thay vì 1+ và 1−) nên lực hút giữa các ion mạnh hơn nhiều. MgO nóng chảy ở khoảng 2.852 °C và được dùng làm vật liệu chịu lửa lót lò nung — bột trắng còn lại sau ngọn lửa magie.",
      en: "With double the ion charges of table salt (2+ and 2− instead of 1+ and 1−), the attraction between ions is far stronger. MgO melts at about 2,852 °C and is used as a refractory lining for furnaces — the white powder left behind after the magnesium flame.",
    },
  },
  {
    title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
    body: {
      vi: "Thu toàn cảnh: 2 nguyên tử Mg + 1 phân tử O₂ tạo thành mạng MgO chứa 2 Mg²⁺ và 2 O²⁻. Đếm lại: trước có 2 Mg và 2 O — sau vẫn 2 Mg và 2 O. Nguyên tử không sinh ra, không mất đi; chỉ có bốn electron là đổi chủ.",
      en: "Zoom out: 2 Mg atoms + 1 O₂ molecule form an MgO lattice holding 2 Mg²⁺ and 2 O²⁻. Count again: before, 2 Mg and 2 O — after, still 2 Mg and 2 O. Atoms are neither created nor destroyed; only the four electrons changed owners.",
    },
    detail: {
      vi: "Vì sao không viết “Mg + O → MgO”? Vì oxi trong tự nhiên là phân tử đôi O₂ — viết sai dạng tồn tại của chất là sai ngay từ đầu. Phương trình đúng: 2Mg + O₂ → 2MgO, trong đó “2MgO” nghĩa là hai đơn vị tỉ lệ trong mạng, không phải hai phân tử rời.",
      en: "Why not write “Mg + O → MgO”? Because oxygen in nature is the diatomic molecule O₂ — writing the wrong form for a substance is wrong from the start. The correct equation is 2Mg + O₂ → 2MgO, where “2MgO” means two ratio units in the lattice, not two separate molecules.",
    },
  },
];

const ZINC_ACID_LESSON_STEPS: LessonStepContent[] = [
  {
    title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
    body: {
      vi: "Gặp kẽm (Zn) xanh xám — kim loại của viên kẽm trong cốc axit — và hiđro (H) nhỏ, trắng. Bài này còn một “nhân vật” thứ ba không đứng trên sân khấu nguyên tử: clo (Cl), đến cùng axit clohidric. Xoay và phóng to để xem các lớp electron.",
      en: "Meet zinc (Zn), slate blue-grey — the metal of the zinc piece in the acid beaker — and hydrogen (H), small and white. This lesson has a third “character” that never stands on the atom stage: chlorine (Cl), arriving with the hydrochloric acid. Rotate and zoom to see the electron shells.",
    },
    detail: {
      vi: "Số electron bằng số hiệu nguyên tử: kẽm 30, hiđro 1. Ngoài đời, thả viên kẽm vào axit clohidric loãng thì bề mặt sủi bọt khí và viên kẽm tan dần — hai dấu hiệu cho thấy một phản ứng hoá học đang diễn ra trong cốc.",
      en: "Electron count equals atomic number: zinc 30, hydrogen 1. In real life, drop a piece of zinc into dilute hydrochloric acid and its surface fizzes with bubbles while the zinc slowly dissolves — two signs that a chemical reaction is under way in the beaker.",
    },
  },
  {
    title: { vi: "Electron hoá trị", en: "Valence electrons" },
    body: {
      vi: "Nhìn lớp ngoài cùng (tô vàng): kẽm có 2 electron hoá trị và sẵn sàng nhường cả hai. Hiđro có 1 electron hoá trị — nhưng trong axit, hiđro ở dạng ion H⁺ đã mất electron đó, nên mỗi H⁺ sẵn sàng nhận lại 1 electron. Hai H⁺ nhận trọn 2 electron của một kẽm.",
      en: "Look at the outermost shell (highlighted gold): zinc has 2 valence electrons and is ready to give both away. Hydrogen has 1 valence electron — but in the acid, hydrogen is present as H⁺ ions that have lost that electron, so each H⁺ is ready to take 1 electron back. Two H⁺ ions take both of one zinc's electrons.",
    },
    detail: {
      vi: "Độ âm điện của hiđro (2,20) chỉ nhỉnh hơn kẽm (1,65) một chút, nên đây không phải chuyện “giành electron” như muối ăn. Phản ứng chạy vì kẽm hoạt động hoá học mạnh hơn hiđro — kẽm đứng trên hiđro trong dãy hoạt động hoá học, còn đồng đứng dưới nên không phản ứng kiểu này.",
      en: "Hydrogen's electronegativity (2.20) is only a little higher than zinc's (1.65), so this is not an electron “tug-of-war” like table salt. The reaction runs because zinc is more reactive than hydrogen — zinc sits above hydrogen in the reactivity series, while copper sits below it and does not react this way.",
    },
  },
  {
    title: { vi: "Hình thành liên kết", en: "Bonds form" },
    body: {
      vi: "Xem cảnh đơn giản hoá: một nguyên tử Zn và hai phân tử HCl sắp xếp lại thành một cụm Cl–Zn–Cl cùng một phân tử H₂ thoát ra — chính là bọt khí sủi lên khi kẽm tan. Nhớ nhãn trên màn hình: trong dung dịch thật chỉ có ion Zn²⁺, H⁺, Cl⁻.",
      en: "Watch the simplified scene: one Zn atom and two HCl molecules rearrange into a Cl–Zn–Cl cluster plus an H₂ molecule that escapes — the very bubbles that fizz as the zinc dissolves. Mind the on-screen label: in a real solution there are only Zn²⁺, H⁺ and Cl⁻ ions.",
    },
    detail: {
      vi: "Bản chất là chuyển electron: Zn → Zn²⁺ + 2e⁻, rồi 2H⁺ + 2e⁻ → H₂. Hai ion H⁺ nhận electron, ghép thành phân tử khí H₂ và bay đi; ion Cl⁻ đứng ngoài, không thay đổi gì từ đầu đến cuối — ion khán giả của phản ứng.",
      en: "At heart this is electron transfer: Zn → Zn²⁺ + 2e⁻, then 2H⁺ + 2e⁻ → H₂. The two H⁺ ions take the electrons, pair up into an H₂ gas molecule and escape; the Cl⁻ ions watch from the sidelines, unchanged from start to finish — the reaction's spectator ions.",
    },
  },
  {
    title: {
      vi: "Cụm ZnCl₂ và H₂ — cảnh đơn giản hoá",
      en: "The ZnCl₂ cluster and H₂ — a simplified scene",
    },
    body: {
      vi: "Cụm Cl–Zn–Cl trên màn hình chỉ là cách vẽ cho dễ đếm nguyên tử. Trong dung dịch thật không có phân tử HCl hay đơn vị ZnCl₂ rời: chỉ có các ion Zn²⁺, H⁺ (nói chặt chẽ là H₃O⁺) và Cl⁻ tách rời nhau trong nước, còn H₂ là khí thật thoát ra ngoài.",
      en: "The Cl–Zn–Cl cluster on screen is only a drawing aid for counting atoms. In a real solution there are no HCl molecules or separate ZnCl₂ units: only Zn²⁺, H⁺ (strictly H₃O⁺) and Cl⁻ ions separated in the water, while H₂ is a real gas escaping.",
    },
    detail: {
      vi: "Vì Cl⁻ không tham gia, phương trình ion rút gọn chỉ còn Zn + 2H⁺ → Zn²⁺ + H₂ — Cl⁻ là ion khán giả. Tên “kẽm clorua ZnCl₂” vẫn đúng để gọi muối trong dung dịch, nhưng nó chỉ là tỉ lệ ion 1 : 2, không phải một cụm dính chặt.",
      en: "Because Cl⁻ takes no part, the net ionic equation is just Zn + 2H⁺ → Zn²⁺ + H₂ — Cl⁻ is a spectator ion. The name “zinc chloride, ZnCl₂” is still correct for the salt in solution, but it is only a 1 : 2 ion ratio, not a tightly bound cluster.",
    },
  },
  {
    title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
    body: {
      vi: "Thu toàn cảnh: 1 nguyên tử Zn + 2 phân tử HCl (cách viết tắt của các ion trong axit) tạo thành ZnCl₂ và 1 phân tử H₂. Đếm lại: trước có 1 Zn, 2 H và 2 Cl — sau vẫn đúng 1 Zn, 2 H và 2 Cl. Không gì biến mất; hiđro chỉ rời đi dạng khí.",
      en: "Zoom out: 1 Zn atom + 2 HCl molecules (shorthand for the ions in the acid) form ZnCl₂ and 1 H₂ molecule. Count again: before, 1 Zn, 2 H and 2 Cl — after, still exactly 1 Zn, 2 H and 2 Cl. Nothing vanished; hydrogen simply left as a gas.",
    },
    detail: {
      vi: "Đây là phản ứng thế: kẽm đẩy hiđro ra khỏi axit, và là cách điều chế khí hiđro kinh điển trong phòng thí nghiệm trường học. Nhận biết H₂ bằng que đóm đang cháy đưa vào miệng ống nghiệm: khí cháy với tiếng nổ lép bép “pop” đặc trưng.",
      en: "This is a displacement reaction: zinc pushes hydrogen out of the acid, and it is the classic school-lab preparation of hydrogen gas. Test for H₂ with a lit splint at the mouth of the test tube: the gas burns with a characteristic squeaky “pop” sound.",
    },
  },
];

/** Toàn bộ bài học dẫn dắt của Lab — mỗi phản ứng trong danh mục một bài. */
export const LESSONS: Record<ReactionId, LessonDefinition> = {
  water: { atomElements: ["O", "H"], steps: WATER_LESSON_STEPS },
  salt: { atomElements: ["Na", "Cl"], steps: SALT_LESSON_STEPS },
  "carbon-dioxide": { atomElements: ["C", "O"], steps: CO2_LESSON_STEPS },
  ammonia: { atomElements: ["N", "H"], steps: NH3_LESSON_STEPS },
  rust: { atomElements: ["Fe", "O"], steps: RUST_LESSON_STEPS },
  "methane-combustion": { atomElements: ["C", "H"], steps: METHANE_LESSON_STEPS },
  electrolysis: { atomElements: ["O", "H"], steps: ELECTROLYSIS_LESSON_STEPS },
  magnesium: { atomElements: ["Mg", "O"], steps: MAGNESIUM_LESSON_STEPS },
  "zinc-acid": { atomElements: ["Zn", "H"], steps: ZINC_ACID_LESSON_STEPS },
};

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
      vi: "Cacbon dùng hết 4 liên kết cho bốn hiđro — bài tập hoá trị kinh điển cho cacbon. Metan cũng là chất tham gia của phản ứng đốt cháy metan trong danh mục Sandbox: ở đó bạn xem nó cháy thành CO₂ và nước.",
      en: "Carbon spends all 4 of its bonds on four hydrogens — the classic valence exercise for carbon. Methane is also the fuel in the catalogue's methane-combustion reaction: there you can watch it burn into CO₂ and water.",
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
