import type { LessonDefinition, ReactionContent } from "./content";
import type { ReactionId } from "./reactions";

/**
 * Nội dung giáo dục song ngữ — đợt mở rộng B của Reaction Lab (6 phản ứng).
 * Viết tay, cùng giọng và cùng mức trung thực với `content.ts`: phản ứng
 * nào cảnh 3D vẽ rút gọn so với thực tế ion trong dung dịch
 * (neutralisation, limewater, zinc-copper-sulfate) đều nói rõ điều đó
 * trong văn và ở bước 5 của bài học; ba phản ứng còn lại
 * (quicklime, ammonia-hydrochloric, ethanol-combustion) không mang nhãn
 * đó vì phương trình/cảnh của chúng đúng bản chất.
 *
 * Số liệu electron hoá trị và độ âm điện nhắc trong văn khớp bộ dữ kiện
 * nguyên tố của site (`elements-data.json`): H hoá trị 1 · C 4 · N 5 ·
 * O 6 · S 6 · Cl 7 · Ca 2 · Zn 2; độ âm điện H 2,20 · C 2,55 · N 3,04 ·
 * O 3,44 · Cl 3,16 · Ca 1,00 · Zn 1,65. Đồng là kim loại chuyển tiếp:
 * văn không gán cho Cu một “hoá trị lớp ngoài” đơn giản, chỉ đếm 2
 * electron mà ion Cu²⁺ nhận vào. Góc liên kết H–O–H 104,5°, O=C=O 180°
 * và góc tứ diện của NH₄⁺ khoảng 109,5° là số đo cấu trúc chuẩn.
 */

export const EXPANSION_B_CONTENT: Partial<Record<ReactionId, ReactionContent>> = {
  neutralisation: {
    name: { vi: "Trung hoà axit–bazơ", en: "Neutralisation: acid + alkali" },
    tagline: {
      vi: "Axit + bazơ → muối + nước — HCl + NaOH → NaCl + H₂O (cảnh đơn giản hoá).",
      en: "Acid + alkali → salt + water — HCl + NaOH → NaCl + H₂O (simplified scene).",
    },
    why: {
      simple: {
        vi: "Trộn axit clohidric với dung dịch natri hiđroxit (một bazơ), hai tính chất đối nghịch của chúng triệt tiêu nhau: dung dịch hết tính axit lẫn tính bazơ, chỉ còn muối ăn hoà tan trong nước, và cốc dung dịch ấm lên. Đó là phản ứng trung hoà: axit + bazơ → muối + nước.",
        en: "Mix hydrochloric acid with sodium hydroxide solution (an alkali) and their opposite characters cancel out: the solution is neither acidic nor alkaline any more, just table salt dissolved in water, and the beaker warms up. That is neutralisation: acid + alkali → salt + water.",
      },
      intermediate: {
        vi: "Bản chất chỉ là một cuộc gặp: ion H⁺ của axit kết hợp với ion OH⁻ của bazơ thành phân tử nước, H⁺ + OH⁻ → H₂O. Ion Na⁺ và Cl⁻ đứng ngoài, không thay đổi gì từ đầu đến cuối — chúng là ion khán giả. Phản ứng toả nhiệt, và chất chỉ thị màu đổi màu đúng lúc hai phía vừa đủ triệt tiêu nhau, đó là cơ sở của phép chuẩn độ trong phòng thí nghiệm.",
        en: "At heart it is a single meeting: the acid's H⁺ ions combine with the alkali's OH⁻ ions to form water molecules, H⁺ + OH⁻ → H₂O. The Na⁺ and Cl⁻ ions watch from the sidelines, unchanged from start to finish — spectator ions. The reaction releases heat, and an indicator changes colour exactly when the two sides cancel, which is the basis of titration in the lab.",
      },
      advanced: {
        vi: "Nói chặt chẽ, trong nước không có H⁺ trần: proton bám vào một phân tử nước thành ion H₃O⁺, nên phương trình ion đúng là H₃O⁺ + OH⁻ → 2H₂O. HCl và NaOH đều phân li hoàn toàn thành ion, vì vậy cảnh 3D vẽ phân tử HCl và NaOH chỉ là cách viết tắt cho dễ đếm nguyên tử — Lab gắn nhãn “Đơn giản hoá”. Khi số mol axit vừa bằng số mol bazơ, dung dịch muối thu được trung tính.",
        en: "Strictly speaking there is no bare H⁺ in water: the proton attaches to a water molecule as the H₃O⁺ ion, so the true ionic equation is H₃O⁺ + OH⁻ → 2H₂O. Both HCl and NaOH split completely into ions, so the 3D scene's HCl and NaOH molecules are only shorthand for counting atoms — the Lab labels it “Simplified”. When the moles of acid exactly match the moles of alkali, the resulting salt solution is neutral.",
      },
    },
    fact: {
      vi: "Cô cạn dung dịch sau trung hoà — cho nước bay hơi hết — phần còn lại là tinh thể muối ăn NaCl thật. Muối không “biến mất” trong dung dịch; nó chỉ đang tan thành các ion Na⁺ và Cl⁻ tách rời.",
      en: "Evaporate the neutralised solution — boil all the water away — and what remains is real crystals of table salt, NaCl. The salt never “vanished” in solution; it was simply dissolved as separate Na⁺ and Cl⁻ ions.",
    },
  },
  quicklime: {
    name: { vi: "Tôi vôi sống", en: "Slaking quicklime" },
    tagline: {
      vi: "CaO + H₂O → Ca(OH)₂ — phản ứng toả nhiệt mạnh, nước có thể sôi và bắn tung toé.",
      en: "CaO + H₂O → Ca(OH)₂ — strongly exothermic; the water can boil and spit.",
    },
    why: {
      simple: {
        vi: "Vôi sống CaO là bột trắng thu được khi nung đá vôi. Cho nước vào, nó “tôi” thành vôi tôi Ca(OH)₂ — và phản ứng toả ra rất nhiều nhiệt: hỗn hợp sủi lên, bốc hơi nước, thậm chí sôi và bắn tung toé. Đây là một trong những phản ứng toả nhiệt dễ thấy nhất bằng mắt thường, và cũng là lý do phải cẩn thận khi tôi vôi.",
        en: "Quicklime, CaO, is the white powder made by heating limestone. Add water and it “slakes” into slaked lime, Ca(OH)₂ — releasing so much heat that the mixture hisses, steams, and can even boil and spit. It is one of the most visibly exothermic reactions you can meet, and the reason slaking lime demands care.",
      },
      intermediate: {
        vi: "Ở mức ion: vôi sống gồm ion Ca²⁺ và O²⁻ xếp trong mạng tinh thể. Nước tách mạng này ra và ion O²⁻ lấy một proton từ nước, biến thành hai ion OH⁻ — sản phẩm là Ca(OH)₂. Canxi có 2 electron hoá trị và đã nhường cả hai (Ca²⁺); oxi có 6 electron hoá trị, nhận thêm 2 thành O²⁻. Độ âm điện chênh lệch lớn (O 3,44 so với Ca 1,00) nên các liên kết ở đây mang tính ion rõ rệt.",
        en: "At the ion level, quicklime is Ca²⁺ and O²⁻ ions in a crystal lattice. Water pulls that lattice apart and each O²⁻ ion takes a proton from water, becoming two OH⁻ ions — the product is Ca(OH)₂. Calcium has 2 valence electrons and has given both away (Ca²⁺); oxygen has 6 valence electrons and gains 2 more to become O²⁻. The large electronegativity gap (O 3.44 vs Ca 1.00) makes the bonding here clearly ionic.",
      },
      advanced: {
        vi: "Ca(OH)₂ chỉ tan rất ít trong nước: phần tan tạo dung dịch bão hoà trong suốt gọi là nước vôi trong, phần không tan là huyền phù trắng đục. Dù tan ít, dung dịch bão hoà vẫn có tính kiềm mạnh và ăn mòn da, mắt. Tôi vôi là một nửa của vòng vôi xây dựng: vôi tôi trộn cát thành vữa, rồi vữa cứng dần khi Ca(OH)₂ hút CO₂ từ không khí quay lại thành CaCO₃ — đúng phản ứng ở mục nước vôi trong.",
        en: "Ca(OH)₂ is only slightly soluble in water: the part that dissolves forms the clear saturated solution called limewater, while the rest stays as a cloudy white suspension. Despite dissolving so little, the saturated solution is strongly alkaline and corrosive to skin and eyes. Slaking is half of the building-lime cycle: slaked lime mixed with sand makes mortar, which hardens as the Ca(OH)₂ absorbs CO₂ from the air and turns back into CaCO₃ — the very reaction in the limewater entry.",
      },
    },
    fact: {
      vi: "Nhiệt tôi vôi đủ làm sôi chính lượng nước vừa cho vào — vì vậy người thợ xây cho nước từ từ và đứng tránh xa, không bao giờ cúi mặt trên thùng vôi đang tôi. Vôi sống gặp ẩm trên da cũng gây bỏng hoá học.",
      en: "The heat of slaking can boil the very water just added — which is why builders add water slowly and stand back, never leaning over a slaking tub. Quicklime meeting moisture on skin causes chemical burns, too.",
    },
  },
  limewater: {
    name: { vi: "Nước vôi trong + CO₂", en: "Limewater + carbon dioxide" },
    tagline: {
      vi: "Ca(OH)₂ + CO₂ → CaCO₃↓ + H₂O — nước vôi trong hoá đục trắng, phép thử CO₂ kinh điển (cảnh đơn giản hoá).",
      en: "Ca(OH)₂ + CO₂ → CaCO₃↓ + H₂O — limewater turns milky white, the classic CO₂ test (simplified scene).",
    },
    why: {
      simple: {
        vi: "Thổi khí cacbonic qua nước vôi trong — dung dịch Ca(OH)₂ trong suốt — dung dịch nhanh chóng hoá đục như sữa. Nguyên nhân là một chất rắn trắng mới sinh ra: canxi cacbonat CaCO₃, không tan nên lơ lửng thành vô số hạt mịn làm đục dung dịch. Nước vôi trong hoá đục là phép thử nhận biết khí CO₂ kinh điển trong phòng thí nghiệm trường học.",
        en: "Bubble carbon dioxide through limewater — a clear Ca(OH)₂ solution — and it quickly turns milky. The cause is a new white solid: calcium carbonate, CaCO₃, which is insoluble, so it hangs in the liquid as countless fine particles that cloud it. Limewater turning milky is the classic school-lab test for CO₂ gas.",
      },
      intermediate: {
        vi: "Ở mức ion, CO₂ trước hết phản ứng với ion OH⁻ của nước vôi tạo ion cacbonat CO₃²⁻, rồi Ca²⁺ gặp CO₃²⁻ kết tủa ngay thành CaCO₃ rắn: Ca²⁺ + CO₃²⁻ → CaCO₃↓. Mũi tên ↓ nghĩa là “kết tủa” — chất rắn tách ra khỏi dung dịch. Cảnh 3D vẽ các cụm Ca(OH)₂ và CaCO₃ cho dễ đếm nguyên tử nên được gắn nhãn “Đơn giản hoá”; trong dung dịch thật chỉ có các ion tách rời.",
        en: "At the ion level, CO₂ first reacts with the limewater's OH⁻ ions to form carbonate ions, CO₃²⁻, and then Ca²⁺ meets CO₃²⁻ and precipitates at once as solid CaCO₃: Ca²⁺ + CO₃²⁻ → CaCO₃↓. The ↓ arrow means “precipitate” — a solid separating out of solution. The 3D scene draws Ca(OH)₂ and CaCO₃ clusters for easy atom counting, so it is labelled “Simplified”; in a real solution there are only separated ions.",
      },
      advanced: {
        vi: "Sục CO₂ dư, dung dịch đục lại trong trở lại: CaCO₃ phản ứng tiếp với CO₂ và nước thành canxi hiđrocacbonat Ca(HCO₃)₂ tan được. Tính hai chiều này giải thích cả hang động đá vôi (nước mưa chứa CO₂ hoà tan CaCO₃, rồi nhỏ giọt kết tủa lại thành thạch nhũ) lẫn cách vữa vôi cứng lại: Ca(OH)₂ trong vữa hút CO₂ chậm rãi thành CaCO₃, “đá” nhân tạo gắn các viên gạch với nhau.",
        en: "Keep bubbling excess CO₂ and the milkiness clears again: CaCO₃ reacts further with CO₂ and water to form soluble calcium hydrogencarbonate, Ca(HCO₃)₂. This two-way chemistry explains both limestone caves (rainwater holding CO₂ dissolves CaCO₃, then drips deposit it again as stalactites) and how lime mortar hardens: Ca(OH)₂ in the mortar slowly absorbs CO₂ to become CaCO₃, an artificial “stone” binding the bricks together.",
      },
    },
    fact: {
      vi: "Hơi thở của bạn cũng làm đục nước vôi trong: thở ra chứa nhiều CO₂ hơn không khí hít vào, nên thổi nhẹ qua ống hút vào ống nghiệm nước vôi trong là thấy dung dịch hoá đục — bằng chứng trực tiếp của hô hấp.",
      en: "Your own breath turns limewater milky: exhaled air holds far more CO₂ than inhaled air, so blowing gently through a straw into a test tube of limewater clouds it — direct evidence of respiration.",
    },
  },
  "ammonia-hydrochloric": {
    name: { vi: "Amoniac + axit clohidric", en: "Ammonia + hydrochloric acid" },
    tagline: {
      vi: "NH₃ + HCl → NH₄Cl — hai khí không màu gặp nhau tạo khói trắng.",
      en: "NH₃ + HCl → NH₄Cl — two colourless gases meet and make white smoke.",
    },
    why: {
      simple: {
        vi: "Amoniac NH₃ và hiđro clorua HCl đều là khí không màu. Nhưng ở nơi hai khí gặp nhau, một làn khói trắng xuất hiện như có phép màu. “Khói” đó không phải khói cháy: đó là vô số tinh thể rắn li ti của muối amoni clorua NH₄Cl vừa hình thành, lơ lửng trong không khí. Hai khí cộng lại thành một chất rắn — ngay trước mắt bạn.",
        en: "Ammonia, NH₃, and hydrogen chloride, HCl, are both colourless gases. Yet where the two gases meet, a white smoke appears as if by magic. That “smoke” is not from burning: it is countless tiny solid crystals of the salt ammonium chloride, NH₄Cl, newly formed and hanging in the air. Two gases combine into a solid — right before your eyes.",
      },
      intermediate: {
        vi: "Nitơ trong NH₃ còn một cặp electron tự do chưa dùng đến — cặp electron từng quyết định hình tháp của phân tử amoniac. Cặp tự do này nhận lấy ion H⁺ từ HCl, tạo liên kết N–H thứ tư và biến NH₃ thành ion amoni NH₄⁺; phần còn lại của axit là ion Cl⁻. NH₄⁺ và Cl⁻ hút nhau xếp thành tinh thể NH₄Cl. Đây là phản ứng axit–bazơ ở dạng khí: bazơ NH₃ nhận proton từ axit HCl.",
        en: "The nitrogen in NH₃ still holds an unused lone pair of electrons — the same lone pair that gives the ammonia molecule its pyramidal shape. That lone pair accepts an H⁺ ion from HCl, forming a fourth N–H bond and turning NH₃ into the ammonium ion, NH₄⁺; what remains of the acid is the Cl⁻ ion. NH₄⁺ and Cl⁻ attract and build the NH₄Cl crystal. This is an acid–base reaction in gas form: the base NH₃ accepts a proton from the acid HCl.",
      },
      advanced: {
        vi: "Bốn liên kết N–H trong NH₄⁺ hoàn toàn giống hệt nhau, hướng về bốn đỉnh tứ diện với góc khoảng 109,5° — không thể chỉ ra liên kết nào “đến sau” bằng cặp tự do. Đun nóng NH₄Cl, phản ứng chạy ngược: tinh thể tách lại thành NH₃ và HCl, hai khí gặp nhau ở nơi mát hơn lại kết hợp thành NH₄Cl trắng bám trên thành ống — trông như thăng hoa, nhưng thực chất là phân huỷ rồi tái hợp.",
        en: "All four N–H bonds in NH₄⁺ are completely identical, pointing to the corners of a tetrahedron with angles of about 109.5° — there is no telling which bond “arrived later” via the lone pair. Heat NH₄Cl and the reaction runs backwards: the crystal splits into NH₃ and HCl again, and where the gases meet somewhere cooler they recombine as white NH₄Cl on the tube wall — it looks like sublimation, but it is really decomposition followed by recombination.",
      },
    },
    fact: {
      vi: "Thí nghiệm ống khuếch tán kinh điển: đặt bông tẩm amoniac đặc và bông tẩm axit clohidric đặc ở hai đầu một ống thuỷ tinh dài, vòng khói trắng NH₄Cl hình thành gần đầu axit hơn — vì phân tử NH₃ nhẹ hơn nên khuếch tán nhanh hơn HCl.",
      en: "The classic diffusion-tube experiment: place cotton wool soaked in concentrated ammonia and in concentrated hydrochloric acid at opposite ends of a long glass tube, and the white NH₄Cl ring forms closer to the acid end — because NH₃ molecules are lighter and diffuse faster than HCl.",
    },
  },
  "ethanol-combustion": {
    name: { vi: "Đốt cháy etanol", en: "Ethanol combustion" },
    tagline: {
      vi: "Cháy hoàn toàn trong đủ oxi — C₂H₅OH + 3O₂ → 2CO₂ + 3H₂O, ngọn lửa xanh nhạt.",
      en: "Complete combustion in plenty of oxygen — C₂H₅OH + 3O₂ → 2CO₂ + 3H₂O, a pale blue flame.",
    },
    why: {
      simple: {
        vi: "Etanol C₂H₅OH là cồn trong đèn cồn phòng thí nghiệm và trong nhiên liệu sinh học pha xăng. Đốt trong đủ oxi, cacbon của etanol thành khí cacbonic CO₂, hiđro thành nước H₂O, và phản ứng toả nhiệt — ngọn lửa xanh nhạt, sạch, gần như không muội. Đó là cháy hoàn toàn, giống đốt metan nhưng với phân tử nhiên liệu lớn hơn.",
        en: "Ethanol, C₂H₅OH, is the alcohol in laboratory spirit burners and in biofuel blended into petrol. Burned in plenty of oxygen, its carbon becomes carbon dioxide, CO₂, its hydrogen becomes water, H₂O, and heat is released — a pale blue, clean flame with almost no soot. That is complete combustion, like burning methane but with a larger fuel molecule.",
      },
      intermediate: {
        vi: "Phân tử etanol viết là CH₃–CH₂–OH: hai cacbon nối nhau, một đầu gắn nhóm –OH giống một mẩu của phân tử nước. Khi cháy, mọi liên kết C–C, C–H và O–H bị phá vỡ và nguyên tử ghép lại thành 2CO₂ + 3H₂O. Sản phẩm cần tới 7 nguyên tử O; etanol tự mang theo 1, nên cần thêm 3 phân tử O₂ — nguồn gốc hệ số 3 trong phương trình.",
        en: "The ethanol molecule is written CH₃–CH₂–OH: two carbons joined together, with an –OH group at one end, like a piece of a water molecule. As it burns, every C–C, C–H and O–H bond breaks and the atoms regroup into 2CO₂ + 3H₂O. The products need 7 oxygen atoms; ethanol brings 1 of its own, so 3 more O₂ molecules are required — the origin of the coefficient 3 in the equation.",
      },
      advanced: {
        vi: "Phương trình trên chỉ đúng khi cháy hoàn toàn. Thiếu oxi, một phần cacbon chỉ cháy tới cacbon monoxit CO cực độc — như bài đốt metan đã cảnh báo — nên vẫn cần thông gió. Etanol nhiên liệu thường lên men từ cây trồng: CO₂ thải ra khi đốt là cacbon cây vừa hút vào gần đây, nhưng trồng trọt, chưng cất và vận chuyển cũng tốn năng lượng, nên “nhiên liệu sinh học” không tự động nghĩa là không phát thải.",
        en: "That equation only holds for complete combustion. Starved of oxygen, some carbon burns only as far as highly poisonous carbon monoxide, CO — as the methane lesson warned — so ventilation still matters. Fuel ethanol is usually fermented from crops: the CO₂ released on burning is carbon the plants absorbed recently, but growing, distilling and transporting it all take energy too, so “biofuel” does not automatically mean emission-free.",
      },
    },
    fact: {
      vi: "Ngọn lửa etanol xanh nhạt đến mức khó nhìn thấy dưới ánh sáng mạnh — trong phòng thí nghiệm, đèn cồn đang cháy mà tưởng đã tắt là một nguy cơ bỏng thật sự. Luôn đậy nắp đèn cồn để tắt lửa thay vì thổi.",
      en: "Ethanol's flame is so pale blue it can be hard to see in bright light — in the lab, a spirit burner that looks extinguished but is still burning is a real burn hazard. Always cap a spirit burner to put it out instead of blowing.",
    },
  },
  "zinc-copper-sulfate": {
    name: { vi: "Kẽm + đồng sunfat", en: "Zinc + copper sulfate" },
    tagline: {
      vi: "Phản ứng thế — kẽm đẩy đồng ra khỏi dung dịch, màu xanh lam nhạt dần (cảnh đơn giản hoá).",
      en: "Displacement — zinc pushes copper out of solution and the blue colour fades (simplified scene).",
    },
    why: {
      simple: {
        vi: "Dung dịch đồng sunfat CuSO₄ có màu xanh lam đẹp mắt. Thả một miếng kẽm vào, màu xanh nhạt dần rồi mất hẳn, đồng thời miếng kẽm phủ một lớp nâu đỏ: đồng kim loại. Kẽm hoạt động hoá học mạnh hơn đồng nên nó “đẩy” đồng ra khỏi muối của đồng, chiếm chỗ của đồng trong dung dịch thành kẽm sunfat ZnSO₄ không màu.",
        en: "Copper sulfate solution, CuSO₄, is a beautiful blue. Drop in a piece of zinc and the blue fades away while the zinc gains a reddish-brown coat: copper metal. Zinc is chemically more reactive than copper, so it “pushes” copper out of its salt and takes copper's place in solution as colourless zinc sulfate, ZnSO₄.",
      },
      intermediate: {
        vi: "Bản chất là chuyển electron: mỗi nguyên tử kẽm nhường 2 electron thành ion Zn²⁺ tan vào dung dịch, mỗi ion Cu²⁺ nhận 2 electron đó và bám lại thành nguyên tử đồng kim loại. Ion sunfat SO₄²⁻ đứng ngoài không thay đổi — ion khán giả. Màu xanh lam là màu của ion Cu²⁺ trong nước; Cu²⁺ hết thì màu cũng hết. Cảnh 3D vẽ cụm CuSO₄ và ZnSO₄ cho dễ đếm nguyên tử nên gắn nhãn “Đơn giản hoá”.",
        en: "At heart this is electron transfer: each zinc atom gives up 2 electrons to become a Zn²⁺ ion dissolving into the solution, and each Cu²⁺ ion takes those 2 electrons and settles back as a copper metal atom. The sulfate ion, SO₄²⁻, watches unchanged — a spectator ion. The blue colour belongs to Cu²⁺ ions in water; when the Cu²⁺ runs out, so does the colour. The 3D scene draws CuSO₄ and ZnSO₄ clusters for easy atom counting, so it is labelled “Simplified”.",
      },
      advanced: {
        vi: "Phương trình ion rút gọn chỉ còn Zn + Cu²⁺ → Zn²⁺ + Cu. Phản ứng chạy được vì kẽm đứng trên đồng — và trên cả sắt — trong dãy hoạt động hoá học của kim loại; chiều ngược lại không xảy ra: thả đồng vào dung dịch kẽm sunfat, không có gì thay đổi. Tách hai nửa phản ứng này vào hai cốc nối bằng cầu muối, electron buộc phải chạy qua dây dẫn — đó là pin Daniell, biến hoá học thành điện.",
        en: "The net ionic equation is just Zn + Cu²⁺ → Zn²⁺ + Cu. The reaction works because zinc sits above copper — and above iron too — in the metal reactivity series; the reverse never happens: drop copper into zinc sulfate solution and nothing changes. Separate the two halves of this reaction into two beakers joined by a salt bridge, and the electrons are forced through a wire instead — that is the Daniell cell, turning chemistry into electricity.",
      },
    },
    fact: {
      vi: "Màu xanh của dung dịch là “đồng hồ” của phản ứng: xanh càng nhạt, càng nhiều Cu²⁺ đã biến thành đồng kim loại. Khi dung dịch trong suốt hoàn toàn, toàn bộ đồng đã bị kẽm đẩy ra — không cần cân đo cũng biết phản ứng đã xong.",
      en: "The solution's blue colour is the reaction's “clock”: the paler the blue, the more Cu²⁺ has turned into copper metal. When the solution is completely colourless, all the copper has been displaced by the zinc — no weighing needed to know the reaction is finished.",
    },
  },
};

/* ------------------------------------------------------------------ */
/*  Bài học đợt mở rộng B — cùng khung 5 bước với content.ts.          */
/* ------------------------------------------------------------------ */

export const EXPANSION_B_LESSONS: Partial<Record<ReactionId, LessonDefinition>> = {
  neutralisation: {
    atomElements: ["H", "O"],
    steps: [
      {
        title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
        body: {
          vi: "Gặp lại hai “nhân vật” của bài học nước: hiđro (H) nhỏ, trắng và oxi (O) lớn, đỏ. Bài này còn hai nhân vật phụ không đứng trên sân khấu nguyên tử: natri (Na) đến cùng bazơ và clo (Cl) đến cùng axit — nhưng chính H và O mới là hai phía thật sự gặp nhau.",
          en: "Meet the Water lesson's pair again: hydrogen (H), small and white, and oxygen (O), large and red. This lesson has two supporting characters who never stand on the atom stage: sodium (Na), arriving with the alkali, and chlorine (Cl), arriving with the acid — but H and O are the two that truly meet.",
        },
        detail: {
          vi: "Số electron bằng số hiệu nguyên tử: hiđro 1, oxi 8. Trong axit, hiđro ở dạng ion H⁺ đã mất electron duy nhất của mình; trong bazơ, oxi nằm trong ion OH⁻. Cuộc gặp của H⁺ và OH⁻ sẽ tạo ra phân tử quen thuộc nhất thế giới: nước.",
          en: "Electron count equals atomic number: hydrogen 1, oxygen 8. In the acid, hydrogen is present as H⁺ ions that have lost their only electron; in the alkali, oxygen sits inside OH⁻ ions. The meeting of H⁺ and OH⁻ will create the most familiar molecule in the world: water.",
        },
      },
      {
        title: { vi: "Electron hoá trị", en: "Valence electrons" },
        body: {
          vi: "Nhìn lớp ngoài cùng (tô vàng): hiđro có 1 electron hoá trị, oxi có 6. Nhưng trong dung dịch, H⁺ không còn electron nào và “đói” một cặp electron, còn oxi trong OH⁻ giữ sẵn các cặp electron tự do. Một bên cần đúng một cặp, một bên có cặp để cho — khoảng thiếu bù nhau hoàn hảo.",
          en: "Look at the outermost shell (highlighted gold): hydrogen has 1 valence electron, oxygen has 6. But in solution, H⁺ has no electrons left and is “hungry” for an electron pair, while the oxygen in OH⁻ holds lone pairs ready. One side needs exactly one pair, the other has a pair to give — the gaps cancel perfectly.",
        },
        detail: {
          vi: "Khi H⁺ nhận một cặp electron từ oxi của OH⁻, liên kết O–H thứ hai hình thành và cả hai phía cùng “đủ”: oxi đủ 8 electron quanh mình, hiđro đủ 2. Đó là lý do trung hoà luôn sinh ra nước, dù axit và bazơ cụ thể là gì.",
          en: "When H⁺ accepts an electron pair from the oxygen of OH⁻, the second O–H bond forms and both sides are “full” at once: 8 electrons around the oxygen, 2 around the hydrogen. That is why neutralisation always produces water, whatever the particular acid and alkali are.",
        },
      },
      {
        title: { vi: "Hình thành liên kết", en: "Bonds form" },
        body: {
          vi: "Xem cảnh đơn giản hoá: một phân tử HCl và một phân tử NaOH sắp xếp lại thành một cụm NaCl cùng một phân tử H₂O. Hiđro của axit chuyển sang phía oxi của bazơ tạo nước; Na và Cl ở lại với nhau. Cốc dung dịch ấm lên — dấu hiệu phản ứng toả nhiệt.",
          en: "Watch the simplified scene: one HCl molecule and one NaOH molecule rearrange into an NaCl cluster and an H₂O molecule. The acid's hydrogen moves across to the alkali's oxygen to make water; Na and Cl are left together. The beaker warms up — the sign of an exothermic reaction.",
        },
        detail: {
          vi: "Trong dung dịch thật không có phân tử HCl hay NaOH: chỉ có các ion H⁺, Cl⁻, Na⁺, OH⁻ tách rời trong nước. Chỉ H⁺ và OH⁻ thật sự phản ứng; Na⁺ và Cl⁻ là ion khán giả, không thay đổi gì — chúng chỉ “ở lại với nhau” khi nước bay hơi hết thành tinh thể muối.",
          en: "In a real solution there are no HCl or NaOH molecules: only H⁺, Cl⁻, Na⁺ and OH⁻ ions separated in the water. Only H⁺ and OH⁻ truly react; Na⁺ and Cl⁻ are spectator ions, unchanged — they only “end up together” when the water evaporates away into salt crystals.",
        },
      },
      {
        title: { vi: "Nước và muối còn lại", en: "The water and the salt left behind" },
        body: {
          vi: "Sản phẩm nằm yên: một phân tử H₂O gấp khúc với góc H–O–H 104,5° quen thuộc, bên cạnh cụm NaCl. Trong cốc thật, Na⁺ và Cl⁻ vẫn tan tách rời trong nước; chỉ khi cô cạn dung dịch, chúng mới xếp xen kẽ thành mạng tinh thể muối ăn như bài học muối.",
          en: "The products at rest: a bent H₂O molecule with its familiar 104.5° H–O–H angle, beside the NaCl cluster. In a real beaker the Na⁺ and Cl⁻ stay dissolved and separated in the water; only when the solution is evaporated do they alternate into the table-salt crystal lattice from the Salt lesson.",
        },
        detail: {
          vi: "Chất chỉ thị màu cho biết lúc nào trung hoà vừa đủ: nhỏ axit từ từ vào bazơ có chỉ thị, màu đổi đúng tại điểm H⁺ và OH⁻ vừa triệt tiêu hết nhau. Đo thể tích axit đã dùng tại điểm đó là phép chuẩn độ — cách phòng thí nghiệm đo nồng độ axit, bazơ.",
          en: "An indicator tells you when neutralisation is exactly complete: add acid slowly to an alkali containing indicator and the colour changes at the point where H⁺ and OH⁻ have just cancelled each other out. Measuring the acid volume used at that point is titration — how labs measure acid and alkali concentrations.",
        },
      },
      {
        title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
        body: {
          vi: "Thu toàn cảnh theo phương trình đơn giản hoá: HCl + NaOH → NaCl + H₂O. Đếm lại: trước có 2 H, 1 Na, 1 Cl và 1 O — sau vẫn đúng 2 H, 1 Na, 1 Cl và 1 O. Nguyên tử không sinh ra, không mất đi; chỉ có H⁺ và OH⁻ là thật sự gặp nhau thành nước.",
          en: "Zoom out with the simplified equation: HCl + NaOH → NaCl + H₂O. Count again: before, 2 H, 1 Na, 1 Cl and 1 O — after, still exactly 2 H, 1 Na, 1 Cl and 1 O. Atoms are neither created nor destroyed; only H⁺ and OH⁻ truly meet to form water.",
        },
        detail: {
          vi: "Vì sao gắn nhãn “đơn giản hoá”? Vì HCl và NaOH trong nước tồn tại hoàn toàn dạng ion, và nói chặt chẽ proton ở dạng H₃O⁺ nên phương trình ion đúng là H₃O⁺ + OH⁻ → 2H₂O. Phương trình học đường vẫn cân bằng và vẫn đúng về chất — chỉ là cách viết tắt của bức tranh ion.",
          en: "Why the “simplified” label? Because HCl and NaOH in water exist entirely as ions, and strictly the proton is present as H₃O⁺, making the true ionic equation H₃O⁺ + OH⁻ → 2H₂O. The school equation still balances and names the right substances — it is just shorthand for the ionic picture.",
        },
      },
    ],
  },
  quicklime: {
    atomElements: ["Ca", "O"],
    steps: [
      {
        title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
        body: {
          vi: "Gặp canxi (Ca) xanh ngọc — kim loại của đá vôi, xương và răng — và oxi (O) đỏ quen thuộc. Xoay và phóng to từng nguyên tử để thấy hạt nhân cùng các lớp electron. Cùng nhau chúng tạo vôi sống CaO; bài học này xem điều gì xảy ra khi vôi sống gặp nước.",
          en: "Meet calcium (Ca), teal-green — the metal of limestone, bones and teeth — and familiar red oxygen (O). Rotate and zoom each atom to see its nucleus and electron shells. Together they make quicklime, CaO; this lesson watches what happens when quicklime meets water.",
        },
        detail: {
          vi: "Số electron bằng số hiệu nguyên tử: canxi 20 (xếp thành các lớp 2, 8, 8, 2), oxi 8. Vôi sống làm bằng cách nung đá vôi CaCO₃ ở nhiệt độ cao để đuổi CO₂ đi — vì vậy CaO “đói” nước và CO₂, sẵn sàng lấy lại cả hai.",
          en: "Electron count equals atomic number: calcium 20 (in shells of 2, 8, 8, 2), oxygen 8. Quicklime is made by heating limestone, CaCO₃, strongly to drive off CO₂ — so CaO is “hungry” for water and CO₂, ready to take both back.",
        },
      },
      {
        title: { vi: "Electron hoá trị", en: "Valence electrons" },
        body: {
          vi: "Nhìn lớp ngoài cùng (tô vàng): canxi có 2 electron hoá trị và “muốn” bỏ cả hai để lộ lớp đầy đặn bên trong. Oxi có 6 electron hoá trị, thiếu đúng 2 để đủ 8. Trong vôi sống, canxi đã nhường trọn 2 electron cho oxi: Ca²⁺ và O²⁻ hút nhau trong mạng tinh thể.",
          en: "Look at the outermost shell (highlighted gold): calcium has 2 valence electrons and “wants” to give both away, revealing the full shell beneath. Oxygen has 6 valence electrons and needs exactly 2 more to reach 8. In quicklime, calcium has handed both electrons to oxygen: Ca²⁺ and O²⁻ attract each other in a crystal lattice.",
        },
        detail: {
          vi: "Độ âm điện của oxi (3,44) áp đảo canxi (1,00) nên electron chuyển hẳn, không dùng chung — liên kết ion, như magie oxit. Ion O²⁻ rất “đói” proton: gặp nước, nó lấy ngay một H⁺ từ phân tử nước, và chính cuộc giành proton đó toả ra lượng nhiệt lớn.",
          en: "Oxygen's electronegativity (3.44) overwhelms calcium's (1.00), so the electrons transfer completely rather than being shared — ionic bonding, as in magnesium oxide. The O²⁻ ion is very “hungry” for a proton: meeting water, it snatches an H⁺ from a water molecule at once, and that proton grab releases the large amount of heat.",
        },
      },
      {
        title: { vi: "Hình thành liên kết", en: "Bonds form" },
        body: {
          vi: "Xem cụm CaO gặp một phân tử nước: các nguyên tử sắp xếp lại thành cụm Ca(OH)₂ — canxi ở giữa, hai nhóm OH hai bên. Ngoài đời, bước này sủi lên dữ dội: hơi nước bốc lên, hỗn hợp có thể sôi và bắn tung toé vì nhiệt toả ra quá nhanh. Đừng bao giờ cúi mặt trên vôi đang tôi.",
          en: "Watch the CaO cluster meet a water molecule: the atoms rearrange into a Ca(OH)₂ cluster — calcium in the middle, an OH group on each side. In real life this step hisses violently: steam rises and the mixture can boil and spit because the heat comes out so fast. Never lean over slaking lime.",
        },
        detail: {
          vi: "Ở mức ion: O²⁻ + H₂O → 2OH⁻. Một ion oxit và một phân tử nước biến thành hai ion hiđroxit — không electron nào đổi chủ ở bước này, chỉ có một proton chuyển từ nước sang oxit. Ca²⁺ giữ nguyên điện tích 2+ từ đầu đến cuối.",
          en: "At the ion level: O²⁻ + H₂O → 2OH⁻. One oxide ion and one water molecule become two hydroxide ions — no electrons change owners in this step, only a proton moving from water to oxide. Ca²⁺ keeps its 2+ charge from start to finish.",
        },
      },
      {
        title: { vi: "Cụm Ca(OH)₂ và nước vôi trong", en: "The Ca(OH)₂ cluster and limewater" },
        body: {
          vi: "Sản phẩm là vôi tôi Ca(OH)₂: mỗi Ca²⁺ đi cùng hai ion OH⁻. Chất này chỉ tan rất ít — phần tan tạo dung dịch bão hoà trong suốt là nước vôi trong, phần còn lại là huyền phù trắng đục. Trộn vôi tôi với cát ta được vữa xây; vữa cứng dần khi hút CO₂ quay lại thành CaCO₃.",
          en: "The product is slaked lime, Ca(OH)₂: each Ca²⁺ paired with two OH⁻ ions. It dissolves only slightly — the dissolved part forms the clear saturated solution called limewater, the rest stays a cloudy white suspension. Mixed with sand it makes building mortar, which hardens as it absorbs CO₂ back into CaCO₃.",
        },
        detail: {
          vi: "Dù tan ít, nước vôi trong vẫn kiềm mạnh và ăn mòn — đó là lý do nó phản ứng rõ rệt với CO₂ ở bài học tiếp theo. Vôi tôi cũng dùng để khử chua đất trồng và xử lý nước, vì ion OH⁻ của nó trung hoà axit.",
          en: "Slightly soluble though it is, limewater is strongly alkaline and corrosive — which is why it reacts so clearly with CO₂ in the next lesson. Slaked lime is also used to neutralise acidic soils and treat water, because its OH⁻ ions neutralise acids.",
        },
      },
      {
        title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
        body: {
          vi: "Thu toàn cảnh: 1 cụm CaO + 1 phân tử H₂O sắp xếp lại thành 1 cụm Ca(OH)₂. Đếm lại: trước có 1 Ca, 2 O và 2 H — sau vẫn đúng 1 Ca, 2 O và 2 H. Nguyên tử không sinh ra, không mất đi; nhiệt toả ra là năng lượng, không phải nguyên tử biến mất.",
          en: "Zoom out: 1 CaO cluster + 1 H₂O molecule rearrange into 1 Ca(OH)₂ cluster. Count again: before, 1 Ca, 2 O and 2 H — after, still exactly 1 Ca, 2 O and 2 H. Atoms are neither created nor destroyed; the heat released is energy, not atoms vanishing.",
        },
        detail: {
          vi: "Phương trình CaO + H₂O → Ca(OH)₂ cân bằng ngay ở hệ số 1 và đúng bản chất: đây là phản ứng hoá hợp toả nhiệt mạnh. Nhớ mặt an toàn: vôi sống gặp nước — kể cả ẩm trên da hay trong mắt — đều toả nhiệt và gây bỏng hoá học, nên phải đeo kính bảo hộ khi tôi vôi.",
          en: "The equation CaO + H₂O → Ca(OH)₂ balances right away with coefficient 1 and is true to the chemistry: a strongly exothermic combination reaction. Remember the safety side: quicklime meeting water — even moisture on skin or in eyes — releases heat and causes chemical burns, so eye protection is essential when slaking lime.",
        },
      },
    ],
  },
  limewater: {
    atomElements: ["Ca", "C"],
    steps: [
      {
        title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
        body: {
          vi: "Gặp canxi (Ca) xanh ngọc của nước vôi trong và cacbon (C) xám đến cùng khí CO₂. Bài này còn hai nhân vật phụ: oxi và hiđro, có mặt trong cả hai chất. Xoay và phóng to từng nguyên tử trước khi xem dung dịch trong suốt hoá đục như sữa.",
          en: "Meet calcium (Ca), teal-green, from the limewater, and carbon (C), grey, arriving with the CO₂ gas. This lesson has two supporting characters, oxygen and hydrogen, present in both substances. Rotate and zoom each atom before watching the clear solution turn milky.",
        },
        detail: {
          vi: "Số electron bằng số hiệu nguyên tử: canxi 20, cacbon 6. Trong nước vôi trong, canxi ở dạng ion Ca²⁺ tan trong nước; trong CO₂, cacbon nối đôi với hai oxi. Sản phẩm kết tủa CaCO₃ chính là chất làm nên đá vôi, phấn và vỏ sò.",
          en: "Electron count equals atomic number: calcium 20, carbon 6. In limewater, calcium is present as Ca²⁺ ions dissolved in water; in CO₂, carbon is double-bonded to two oxygens. The precipitate product, CaCO₃, is the very substance of limestone, chalk and seashells.",
        },
      },
      {
        title: { vi: "Electron hoá trị", en: "Valence electrons" },
        body: {
          vi: "Nhìn lớp ngoài cùng (tô vàng): canxi có 2 electron hoá trị và đã nhường cả hai thành Ca²⁺. Cacbon có 4 electron hoá trị; trong CO₂ nó dùng cả 4 vào hai liên kết đôi với oxi. Khi CO₂ vào dung dịch kiềm, cacbon sẽ kết thúc trong ion cacbonat CO₃²⁻ — đối tác vừa khớp điện tích với Ca²⁺.",
          en: "Look at the outermost shell (highlighted gold): calcium has 2 valence electrons and has given both away as Ca²⁺. Carbon has 4 valence electrons; in CO₂ it spends all 4 on two double bonds to oxygen. When CO₂ enters the alkaline solution, the carbon ends up in the carbonate ion, CO₃²⁻ — a charge-perfect partner for Ca²⁺.",
        },
        detail: {
          vi: "Điện tích là chìa khoá của kết tủa: Ca²⁺ mang 2+, CO₃²⁻ mang 2−, ghép 1 : 1 là trung hoà điện — công thức CaCO₃. Vì mạng tinh thể CaCO₃ rất bền và ít tan, hai ion gặp nhau là tách ra khỏi dung dịch ngay thành chất rắn trắng.",
          en: "Charge is the key to the precipitate: Ca²⁺ carries 2+, CO₃²⁻ carries 2−, and a 1 : 1 pairing is electrically neutral — the formula CaCO₃. Because the CaCO₃ crystal lattice is very stable and barely soluble, the two ions separate out of solution as a white solid the moment they meet.",
        },
      },
      {
        title: { vi: "Hình thành liên kết", en: "Bonds form" },
        body: {
          vi: "Xem cảnh đơn giản hoá: một cụm Ca(OH)₂ và một phân tử CO₂ sắp xếp lại thành cụm CaCO₃ cùng một phân tử H₂O. Ngoài đời, đó là lúc nước vôi trong hoá đục: vô số hạt CaCO₃ mịn lơ lửng làm dung dịch trắng như sữa — dấu hiệu có khí CO₂.",
          en: "Watch the simplified scene: a Ca(OH)₂ cluster and a CO₂ molecule rearrange into a CaCO₃ cluster and an H₂O molecule. In real life that is the moment limewater turns milky: countless fine CaCO₃ particles hang in the liquid and whiten it like milk — the sign that CO₂ gas is present.",
        },
        detail: {
          vi: "Trong dung dịch thật, CO₂ phản ứng với ion OH⁻ tạo ion CO₃²⁻, rồi Ca²⁺ + CO₃²⁻ → CaCO₃↓. Mũi tên ↓ chỉ kết tủa — chất rắn tách khỏi dung dịch. Không có cụm Ca(OH)₂ hay CaCO₃ rời nào trôi trong nước; cảnh vẽ cụm chỉ để dễ đếm nguyên tử.",
          en: "In a real solution, CO₂ reacts with OH⁻ ions to form CO₃²⁻ ions, then Ca²⁺ + CO₃²⁻ → CaCO₃↓. The ↓ arrow marks a precipitate — a solid separating from solution. No separate Ca(OH)₂ or CaCO₃ clusters float in the water; the clusters are drawn only to make atoms easy to count.",
        },
      },
      {
        title: { vi: "Kết tủa trắng CaCO₃", en: "The white CaCO₃ precipitate" },
        body: {
          vi: "Sản phẩm chính là kết tủa trắng CaCO₃ — cùng chất với đá vôi và phấn viết bảng — kèm một phân tử nước. Để yên, kết tủa lắng xuống đáy và dung dịch phía trên trong trở lại. Đây cũng là hoá học làm vữa vôi cứng lại: Ca(OH)₂ hút CO₂ chậm rãi thành “đá” CaCO₃ gắn các viên gạch.",
          en: "The main product is the white precipitate CaCO₃ — the same substance as limestone and blackboard chalk — plus a water molecule. Left to stand, the precipitate settles to the bottom and the liquid above clears again. This is also the chemistry that hardens lime mortar: Ca(OH)₂ slowly absorbs CO₂ into “stone” CaCO₃ binding the bricks.",
        },
        detail: {
          vi: "Sục CO₂ dư, điều bất ngờ xảy ra: dung dịch đục trong trở lại, vì CaCO₃ phản ứng tiếp thành Ca(HCO₃)₂ tan được. Vì vậy phép thử nước vôi trong phải dừng ngay khi vừa hoá đục — sục quá lâu sẽ xoá mất chính dấu hiệu mình đang tìm.",
          en: "Bubble excess CO₂ and something surprising happens: the milky liquid clears again, because CaCO₃ reacts further into soluble Ca(HCO₃)₂. So the limewater test must stop as soon as it turns milky — bubbling too long erases the very sign you are looking for.",
        },
      },
      {
        title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
        body: {
          vi: "Thu toàn cảnh theo phương trình đơn giản hoá: Ca(OH)₂ + CO₂ → CaCO₃↓ + H₂O. Đếm lại: trước có 1 Ca, 1 C, 4 O và 2 H — sau vẫn đúng 1 Ca, 1 C, 4 O và 2 H. Nguyên tử không sinh ra, không mất đi; cacbon chỉ chuyển từ khí CO₂ vào chất rắn CaCO₃.",
          en: "Zoom out with the simplified equation: Ca(OH)₂ + CO₂ → CaCO₃↓ + H₂O. Count again: before, 1 Ca, 1 C, 4 O and 2 H — after, still exactly 1 Ca, 1 C, 4 O and 2 H. Atoms are neither created nor destroyed; the carbon simply moves from CO₂ gas into solid CaCO₃.",
        },
        detail: {
          vi: "Vì sao gắn nhãn “đơn giản hoá”? Vì nước vôi trong chứa các ion Ca²⁺ và OH⁻ tách rời, không phải phân tử Ca(OH)₂, và bước quyết định là Ca²⁺ + CO₃²⁻ → CaCO₃↓. Phương trình học đường vẫn cân bằng, vẫn đúng chất — chỉ là cách viết tắt của bức tranh ion trong dung dịch.",
          en: "Why the “simplified” label? Because limewater holds separated Ca²⁺ and OH⁻ ions, not Ca(OH)₂ molecules, and the decisive step is Ca²⁺ + CO₃²⁻ → CaCO₃↓. The school equation still balances and names the right substances — it is just shorthand for the ionic picture in solution.",
        },
      },
    ],
  },
  "ammonia-hydrochloric": {
    atomElements: ["N", "Cl"],
    steps: [
      {
        title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
        body: {
          vi: "Gặp nitơ (N) xanh dương — nguyên tử trung tâm của khí amoniac NH₃ — và clo (Cl) xanh lá, đến cùng khí hiđro clorua HCl. Cả hai khí đều không màu, nhưng nơi chúng gặp nhau sẽ xuất hiện khói trắng. Xoay và phóng to từng nguyên tử để xem các lớp electron.",
          en: "Meet nitrogen (N), blue — the central atom of ammonia gas, NH₃ — and chlorine (Cl), green, arriving with hydrogen chloride gas, HCl. Both gases are colourless, yet where they meet, white smoke will appear. Rotate and zoom each atom to see the electron shells.",
        },
        detail: {
          vi: "Số electron bằng số hiệu nguyên tử: nitơ 7, clo 17. Nhân vật phụ của bài là hiđro: ba H đi cùng nitơ trong NH₃, một H đi cùng clo trong HCl — và chính nguyên tử H thứ tư này sẽ đổi phía, từ clo sang nitơ.",
          en: "Electron count equals atomic number: nitrogen 7, chlorine 17. The supporting character is hydrogen: three H atoms travel with nitrogen in NH₃, one H travels with chlorine in HCl — and that fourth H atom is the one that will change sides, from chlorine to nitrogen.",
        },
      },
      {
        title: { vi: "Electron hoá trị", en: "Valence electrons" },
        body: {
          vi: "Nhìn lớp ngoài cùng (tô vàng): nitơ có 5 electron hoá trị — ba electron tạo liên kết với ba hiđro, hai electron còn lại thành một CẶP TỰ DO chưa dùng đến. Clo có 7 electron hoá trị, thiếu đúng 1 để đủ 8. Cặp tự do của nitơ chính là “bàn tay trống” sẽ nhận thêm một hiđro.",
          en: "Look at the outermost shell (highlighted gold): nitrogen has 5 valence electrons — three go into bonds with three hydrogens, and the remaining two form an unused LONE PAIR. Chlorine has 7 valence electrons and needs exactly 1 more to reach 8. Nitrogen's lone pair is the “empty hand” that will accept one more hydrogen.",
        },
        detail: {
          vi: "Độ âm điện của clo (3,16) lớn hơn hiđro (2,20) nhiều, nên trong HCl cặp electron dùng chung bị kéo lệch hẳn về phía clo — hiđro gần như đã là H⁺. Nitơ (3,04) với cặp tự do sẵn sàng nhận H⁺ đó: đây là tính bazơ của amoniac, như bài học amoniac đã gợi ý.",
          en: "Chlorine's electronegativity (3.16) is much higher than hydrogen's (2.20), so in HCl the shared pair is pulled strongly toward chlorine — the hydrogen is almost an H⁺ already. Nitrogen (3.04), with its lone pair, stands ready to accept that H⁺: this is ammonia's basicity, as the Ammonia lesson hinted.",
        },
      },
      {
        title: { vi: "Hình thành liên kết", en: "Bonds form" },
        body: {
          vi: "Hai khí gặp nhau: phân tử NH₃ và HCl sắp xếp lại thành một cụm NH₄Cl. Cặp electron tự do của nitơ tạo liên kết N–H thứ tư với hiđro của axit, còn clo ở lại dạng ion Cl⁻. Ngoài đời, hàng tỉ cụm như vậy kết thành tinh thể rắn li ti — làn khói trắng nơi hai khí chạm nhau.",
          en: "The two gases meet: an NH₃ molecule and an HCl molecule rearrange into an NH₄Cl cluster. Nitrogen's lone pair forms a fourth N–H bond with the acid's hydrogen, while chlorine is left as the Cl⁻ ion. In real life, billions of such clusters grow into tiny solid crystals — the white smoke where the two gases touch.",
        },
        detail: {
          vi: "“Khói trắng” này không phải khói cháy và không phải hơi nước: đó là chất rắn NH₄Cl ở dạng hạt mịn lơ lửng. Không electron nào bị mất hay được thêm từ bên ngoài — chỉ có một proton H⁺ chuyển từ clo sang nitơ, đúng bản chất phản ứng axit–bazơ.",
          en: "This “white smoke” is neither combustion smoke nor steam: it is solid NH₄Cl as fine suspended particles. No electrons are lost or gained from outside — only a proton, H⁺, moves from chlorine to nitrogen, exactly the essence of an acid–base reaction.",
        },
      },
      {
        title: { vi: "Ion NH₄⁺ tứ diện trong tinh thể NH₄Cl", en: "Tetrahedral NH₄⁺ ions in the NH₄Cl crystal" },
        body: {
          vi: "Sản phẩm là muối amoni clorua: ion NH₄⁺ với bốn liên kết N–H hướng về bốn đỉnh tứ diện, góc khoảng 109,5°, xếp xen kẽ với ion Cl⁻ trong mạng tinh thể. Bốn liên kết N–H giống hệt nhau — không còn dấu vết nào cho biết liên kết nào được tạo bởi cặp electron tự do.",
          en: "The product is the salt ammonium chloride: NH₄⁺ ions with four N–H bonds pointing to the corners of a tetrahedron, angles about 109.5°, alternating with Cl⁻ ions in a crystal lattice. All four N–H bonds are identical — no trace remains of which bond was formed by the lone pair.",
        },
        detail: {
          vi: "So sánh hình dạng: NH₃ là hình tháp vì cặp tự do chiếm một đỉnh; nhận thêm H⁺, cặp tự do thành liên kết thứ tư và NH₄⁺ thành tứ diện đều như metan CH₄. Đun nóng, NH₄Cl tách ngược thành NH₃ và HCl rồi tái hợp nơi mát hơn — trông như thăng hoa nhưng là phân huỷ rồi tái hợp.",
          en: "Compare the shapes: NH₃ is pyramidal because the lone pair occupies one corner; accept an extra H⁺ and the lone pair becomes the fourth bond, making NH₄⁺ a regular tetrahedron like methane, CH₄. Heated, NH₄Cl splits back into NH₃ and HCl and recombines somewhere cooler — it looks like sublimation, but it is decomposition and recombination.",
        },
      },
      {
        title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
        body: {
          vi: "Thu toàn cảnh: 1 phân tử NH₃ + 1 phân tử HCl sắp xếp lại thành 1 đơn vị NH₄Cl trong tinh thể. Đếm lại: trước có 1 N, 4 H và 1 Cl — sau vẫn đúng 1 N, 4 H và 1 Cl. Hai khí không màu thành một chất rắn trắng, mà không nguyên tử nào sinh ra hay mất đi.",
          en: "Zoom out: 1 NH₃ molecule + 1 HCl molecule rearrange into 1 NH₄Cl unit in the crystal. Count again: before, 1 N, 4 H and 1 Cl — after, still exactly 1 N, 4 H and 1 Cl. Two colourless gases become a white solid, with no atom created or destroyed.",
        },
        detail: {
          vi: "Phương trình NH₃ + HCl → NH₄Cl cân bằng ngay ở hệ số 1 và đúng bản chất axit–bazơ: bazơ NH₃ nhận proton từ axit HCl. Trong ống khuếch tán, vòng khói trắng hình thành gần đầu axit hơn vì NH₃ nhẹ hơn nên khuếch tán nhanh hơn HCl — bằng chứng phân tử khí luôn chuyển động.",
          en: "The equation NH₃ + HCl → NH₄Cl balances right away with coefficient 1 and is true to the acid–base chemistry: the base NH₃ accepts a proton from the acid HCl. In a diffusion tube, the white smoke ring forms closer to the acid end because NH₃ is lighter and diffuses faster than HCl — evidence that gas molecules are always moving.",
        },
      },
    ],
  },
  "ethanol-combustion": {
    atomElements: ["C", "O", "H"],
    steps: [
      {
        title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
        body: {
          vi: "Gặp cacbon (C) xám và oxi (O) đỏ — hai nguyên tử làm nên khí CO₂ — cùng hiđro (H) nhỏ, trắng, có tới sáu nguyên tử trong mỗi phân tử etanol. Xoay và phóng to từng nguyên tử trước khi xem nhiên liệu này cháy với ngọn lửa xanh nhạt.",
          en: "Meet carbon (C), grey, and oxygen (O), red — the two atoms that make CO₂ — along with hydrogen (H), small and white, with six atoms in every ethanol molecule. Rotate and zoom each atom before watching this fuel burn with a pale blue flame.",
        },
        detail: {
          vi: "Số electron bằng số hiệu nguyên tử: cacbon 6, oxi 8, hiđro 1. Etanol C₂H₅OH là cồn trong đèn cồn và nhiên liệu sinh học; phân tử của nó gồm hai cacbon nối nhau và một nhóm –OH, nên nó đã mang sẵn một nguyên tử oxi trước khi gặp O₂.",
          en: "Electron count equals atomic number: carbon 6, oxygen 8, hydrogen 1. Ethanol, C₂H₅OH, is the alcohol in spirit burners and biofuel; its molecule holds two joined carbons and an –OH group, so it already carries one oxygen atom before it ever meets O₂.",
        },
      },
      {
        title: { vi: "Electron hoá trị", en: "Valence electrons" },
        body: {
          vi: "Nhìn lớp ngoài cùng (tô vàng): cacbon có 4 electron hoá trị và tạo 4 liên kết; oxi có 6, tạo 2 liên kết và giữ 2 cặp tự do; hiđro có 1, tạo 1 liên kết. Trong etanol viết là CH₃–CH₂–OH: một cacbon gắn ba hiđro, cacbon kia gắn hai hiđro và nhóm –OH — mọi nguyên tử đều đủ electron trước khi cháy.",
          en: "Look at the outermost shell (highlighted gold): carbon has 4 valence electrons and forms 4 bonds; oxygen has 6, forms 2 bonds and keeps 2 lone pairs; hydrogen has 1 and forms 1 bond. Ethanol is written CH₃–CH₂–OH: one carbon holds three hydrogens, the other holds two hydrogens and the –OH group — every atom's shell is full before burning.",
        },
        detail: {
          vi: "Đếm “tay” liên kết cho thấy vì sao etanol cháy sạch: không nguyên tử nào thiếu liên kết, nên ngọn lửa chỉ cần phá vỡ các liên kết cũ và ghép nguyên tử lại thành CO₂ và H₂O bền hơn — phần năng lượng chênh lệch thoát ra thành nhiệt và ánh sáng.",
          en: "Counting bonding “hands” shows why ethanol burns cleanly: no atom is short of bonds, so the flame only has to break the old bonds and regroup the atoms into more stable CO₂ and H₂O — the energy difference escapes as heat and light.",
        },
      },
      {
        title: { vi: "Hình thành liên kết", en: "Bonds form" },
        body: {
          vi: "Oxi bước vào ở dạng phân tử O₂. Khi etanol cháy, liên kết C–C, các liên kết C–H, O–H và O=O vỡ ra, rồi nguyên tử ghép lại thành 2 phân tử CO₂ và 3 phân tử H₂O. Ngoài đời đó là ngọn lửa xanh nhạt của đèn cồn — nhạt đến mức khó thấy dưới ánh sáng mạnh.",
          en: "Oxygen enters as the O₂ molecule. As the ethanol burns, the C–C bond, the C–H, O–H and O=O bonds break, and the atoms regroup into 2 CO₂ molecules and 3 H₂O molecules. In real life that is the spirit burner's pale blue flame — so pale it is hard to see in bright light.",
        },
        detail: {
          vi: "Sản phẩm cần 7 nguyên tử O: 2CO₂ chứa 4, 3H₂O chứa 3. Etanol tự mang theo 1 nguyên tử O, nên không khí phải cấp thêm 6 — đúng 3 phân tử O₂. Thiếu oxi, một phần cacbon chỉ cháy tới CO cực độc, như bài đốt metan đã cảnh báo.",
          en: "The products need 7 oxygen atoms: 2CO₂ holds 4 and 3H₂O holds 3. Ethanol brings 1 oxygen atom of its own, so the air must supply 6 more — exactly 3 O₂ molecules. Starved of oxygen, some carbon burns only as far as highly poisonous CO, as the methane lesson warned.",
        },
      },
      {
        title: { vi: "Sản phẩm CO₂ và H₂O", en: "The CO₂ and H₂O products" },
        body: {
          vi: "Sản phẩm nằm yên sau ngọn lửa: hai phân tử CO₂ thẳng hàng với góc O=C=O đúng 180°, và ba phân tử H₂O gấp khúc với góc H–O–H 104,5°. Cùng hai sản phẩm như đốt metan — mọi nhiên liệu chỉ chứa C, H và O cháy hoàn toàn đều kết thúc ở CO₂ và nước.",
          en: "The products at rest after the flame: two linear CO₂ molecules with O=C=O angles of exactly 180°, and three bent H₂O molecules with H–O–H angles of 104.5°. The same two products as burning methane — every fuel containing only C, H and O ends up as CO₂ and water when it burns completely.",
        },
        detail: {
          vi: "Etanol nhiên liệu thường lên men từ cây trồng, nên CO₂ thải ra là cacbon cây vừa hút vào gần đây. Nhưng trồng trọt, chưng cất và vận chuyển cũng tốn năng lượng — “nhiên liệu sinh học” không tự động nghĩa là không phát thải, và Lab nói rõ điều đó thay vì hứa hẹn quá mức.",
          en: "Fuel ethanol is usually fermented from crops, so the CO₂ released is carbon the plants absorbed recently. But growing, distilling and transporting it take energy too — “biofuel” does not automatically mean emission-free, and the Lab says so plainly instead of over-promising.",
        },
      },
      {
        title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
        body: {
          vi: "Thu toàn cảnh: 1 phân tử C₂H₅OH + 3 phân tử O₂ sắp xếp lại thành 2 phân tử CO₂ + 3 phân tử H₂O. Đếm lại: trước có 2 C, 6 H và 7 O — sau vẫn đúng 2 C, 6 H và 7 O. Nguyên tử không sinh ra, không mất đi, chỉ đổi bạn liên kết và toả nhiệt.",
          en: "Zoom out: 1 C₂H₅OH molecule + 3 O₂ molecules rearrange into 2 CO₂ molecules + 3 H₂O molecules. Count again: before, 2 C, 6 H and 7 O — after, still exactly 2 C, 6 H and 7 O. Atoms are neither created nor destroyed; they only change bonding partners and release heat.",
        },
        detail: {
          vi: "Hệ số 1–3–2–3 là tỉ lệ duy nhất giữ nguyên số nguyên tử ở hai vế. Phương trình chỉ đúng cho cháy hoàn toàn trong đủ oxi; thiếu oxi sẽ sinh CO độc hoặc muội than. Ngọn lửa xanh đều, không ám đen, là dấu hiệu cháy hoàn toàn — và cần thông gió tốt.",
          en: "The 1–3–2–3 coefficients are the only ratio that keeps atom counts equal on both sides. The equation holds only for complete combustion in plenty of oxygen; too little oxygen produces poisonous CO or soot. An even blue flame that blackens nothing signals complete combustion — and good ventilation is still essential.",
        },
      },
    ],
  },
  "zinc-copper-sulfate": {
    atomElements: ["Zn", "Cu"],
    steps: [
      {
        title: { vi: "Khám phá nguyên tử", en: "Explore the atoms" },
        body: {
          vi: "Gặp kẽm (Zn) xanh xám và đồng (Cu) nâu đồng — hai kim loại, một miếng kẽm và dung dịch muối đồng xanh lam. Bài này còn hai nhân vật phụ: lưu huỳnh (S) vàng và oxi, cùng nằm trong ion sunfat. Xoay và phóng to từng nguyên tử để xem các lớp electron.",
          en: "Meet zinc (Zn), blue-grey, and copper (Cu), copper-brown — two metals, one as a piece of zinc and one dissolved in a blue copper salt solution. This lesson has two supporting characters: sulfur (S), yellow, and oxygen, together inside the sulfate ion. Rotate and zoom each atom to see the electron shells.",
        },
        detail: {
          vi: "Số electron bằng số hiệu nguyên tử: kẽm 30, đồng 29 — hai kim loại kề nhau trong bảng tuần hoàn nhưng tính hoạt động hoá học khác hẳn nhau. Màu xanh lam của dung dịch là màu của ion Cu²⁺ trong nước; khi phản ứng xong, màu xanh biến mất.",
          en: "Electron count equals atomic number: zinc 30, copper 29 — neighbouring metals in the periodic table with very different chemical reactivity. The solution's blue colour belongs to Cu²⁺ ions in water; when the reaction finishes, the blue is gone.",
        },
      },
      {
        title: { vi: "Electron hoá trị", en: "Valence electrons" },
        body: {
          vi: "Nhìn lớp ngoài cùng (tô vàng): kẽm có 2 electron hoá trị và sẵn sàng nhường cả hai thành ion Zn²⁺. Ion Cu²⁺ trong dung dịch đang thiếu đúng 2 electron so với nguyên tử đồng trung hoà — nó sẵn sàng nhận trọn 2 electron của kẽm để trở lại thành kim loại đồng.",
          en: "Look at the outermost shell (highlighted gold): zinc has 2 valence electrons and is ready to give both away, becoming the Zn²⁺ ion. The Cu²⁺ ion in solution is missing exactly 2 electrons compared with a neutral copper atom — it stands ready to take both of zinc's electrons and become copper metal again.",
        },
        detail: {
          vi: "Kẽm và đồng là kim loại chuyển tiếp, cách xếp electron của chúng phức tạp hơn quy tắc bát tử đơn giản — bài học chỉ đếm điều chắc chắn: 2 electron chuyển từ mỗi nguyên tử Zn sang mỗi ion Cu²⁺. Kẽm bị oxi hoá (mất electron), Cu²⁺ bị khử (nhận electron).",
          en: "Zinc and copper are transition metals, and their electron arrangements are more complex than the simple octet rule — this lesson counts only what is certain: 2 electrons move from each Zn atom to each Cu²⁺ ion. Zinc is oxidised (loses electrons); Cu²⁺ is reduced (gains electrons).",
        },
      },
      {
        title: { vi: "Hình thành liên kết", en: "Bonds form" },
        body: {
          vi: "Xem cảnh đơn giản hoá: một nguyên tử Zn và một cụm CuSO₄ sắp xếp lại thành cụm ZnSO₄ cùng một nguyên tử Cu kim loại. Ngoài đời, đồng nâu đỏ bám dần lên miếng kẽm, còn màu xanh lam của dung dịch nhạt đi vì ion Cu²⁺ đang biến thành đồng kim loại.",
          en: "Watch the simplified scene: one Zn atom and one CuSO₄ cluster rearrange into a ZnSO₄ cluster and one copper metal atom. In real life, reddish-brown copper gradually coats the piece of zinc while the solution's blue fades, because Cu²⁺ ions are turning into copper metal.",
        },
        detail: {
          vi: "Bản chất là chuyển electron: Zn → Zn²⁺ + 2e⁻, rồi Cu²⁺ + 2e⁻ → Cu. Ion sunfat SO₄²⁻ — lưu huỳnh vàng gắn với bốn oxi — đứng ngoài không thay đổi, là ion khán giả. Trong dung dịch thật không có cụm CuSO₄ hay ZnSO₄ rời; chỉ có các ion tách rời trong nước.",
          en: "At heart this is electron transfer: Zn → Zn²⁺ + 2e⁻, then Cu²⁺ + 2e⁻ → Cu. The sulfate ion, SO₄²⁻ — yellow sulfur bonded to four oxygens — watches unchanged as a spectator ion. In a real solution there are no separate CuSO₄ or ZnSO₄ clusters; only ions separated in the water.",
        },
      },
      {
        title: { vi: "Lớp đồng kim loại và dung dịch mất màu", en: "The copper metal layer and the fading blue solution" },
        body: {
          vi: "Sản phẩm gồm đồng kim loại nâu đỏ bám trên bề mặt kẽm và dung dịch kẽm sunfat không màu. Màu xanh mất hẳn nghĩa là toàn bộ Cu²⁺ đã bị đẩy ra thành đồng. Chiều ngược lại không xảy ra: thả đồng vào dung dịch kẽm sunfat, không có gì thay đổi cả.",
          en: "The products are reddish-brown copper metal coating the zinc surface and a colourless zinc sulfate solution. The blue vanishing completely means every Cu²⁺ ion has been displaced as copper. The reverse never happens: drop copper into zinc sulfate solution and nothing changes at all.",
        },
        detail: {
          vi: "Kẽm đứng trên đồng — và trên cả sắt — trong dãy hoạt động hoá học, nên kẽm đẩy được cả đồng lẫn sắt ra khỏi muối của chúng, còn sắt chỉ đẩy được đồng. Thứ tự này cũng là lý do kẽm dùng để mạ bảo vệ thép: kẽm “hi sinh” phản ứng trước sắt.",
          en: "Zinc sits above copper — and above iron too — in the reactivity series, so zinc displaces both copper and iron from their salts, while iron displaces only copper. That ordering is also why zinc is used to coat and protect steel: the zinc “sacrifices” itself by reacting before the iron does.",
        },
      },
      {
        title: { vi: "Phương trình cân bằng", en: "The balanced equation" },
        body: {
          vi: "Thu toàn cảnh theo phương trình đơn giản hoá: Zn + CuSO₄ → ZnSO₄ + Cu. Đếm lại: trước có 1 Zn, 1 Cu, 1 S và 4 O — sau vẫn đúng 1 Zn, 1 Cu, 1 S và 4 O. Nguyên tử không sinh ra, không mất đi; chỉ có hai electron chuyển từ kẽm sang đồng.",
          en: "Zoom out with the simplified equation: Zn + CuSO₄ → ZnSO₄ + Cu. Count again: before, 1 Zn, 1 Cu, 1 S and 4 O — after, still exactly 1 Zn, 1 Cu, 1 S and 4 O. Atoms are neither created nor destroyed; only two electrons move from zinc to copper.",
        },
        detail: {
          vi: "Vì sao gắn nhãn “đơn giản hoá”? Vì trong dung dịch, CuSO₄ và ZnSO₄ tồn tại dạng ion Cu²⁺, Zn²⁺ và SO₄²⁻ tách rời; phương trình ion rút gọn chỉ còn Zn + Cu²⁺ → Zn²⁺ + Cu. Tách hai nửa phản ứng vào hai cốc nối bằng cầu muối, ta được pin Daniell — hoá học biến thành điện.",
          en: "Why the “simplified” label? Because in solution, CuSO₄ and ZnSO₄ exist as separated Cu²⁺, Zn²⁺ and SO₄²⁻ ions; the net ionic equation is just Zn + Cu²⁺ → Zn²⁺ + Cu. Separate the two halves of the reaction into two beakers joined by a salt bridge and you get the Daniell cell — chemistry turned into electricity.",
        },
      },
    ],
  },
};
