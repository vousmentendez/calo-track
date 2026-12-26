// Danh sách món ăn Việt Nam & nguyên liệu sống chuẩn USDA Foundation (kcal, p, f, c trên 100g)

export const FOOD_CATEGORIES = [
  { id: 'recent', label: 'Gần đây' },
  { id: 'dam', label: 'Đạm' },
  { id: 'tinh-bot', label: 'Tinh bột' },
  { id: 'do-uong', label: 'Đồ uống' },
  { id: 'rau-cu', label: 'Rau củ' },
  { id: 'custom', label: 'Tự tạo' },
];

// 3 nguồn tinh bột cho tính năng "Gợi ý tinh bột" (Cơm trắng, Bánh đa khô Vifon, Khoai lang luộc)
export const CARB_SUGGESTION_OPTIONS = [
  { id: 'com-trang', shortLabel: 'Cơm', name: 'Cơm trắng', kcal: 130, p: 2.7, f: 0.3, c: 28.2, category: 'tinh-bot' },
  { id: 'banh-da-kho-vifon', shortLabel: 'Bánh đa', name: 'Bánh đa đỏ khô Vifon (khô)', kcal: 357, p: 6.5, f: 0.8, c: 80.0, category: 'tinh-bot' },
  { id: 'khoai-lang', shortLabel: 'Khoai lang', name: 'Khoai lang luộc', kcal: 86, p: 1.6, f: 0.1, c: 20.1, category: 'tinh-bot' },
];

export const DEFAULT_FOODS = [
  // Tinh bột (khối lượng đã nấu chín, trừ yến mạch/mì khô)
  { id: 'com-trang', name: 'Cơm trắng', kcal: 130, p: 2.7, f: 0.3, c: 28.2, category: 'tinh-bot', defaultGrams: 180 },
  { id: 'com-gao-lut', name: 'Cơm gạo lứt', kcal: 111, p: 2.6, f: 0.9, c: 23.0, category: 'tinh-bot', defaultGrams: 180 },
  { id: 'bun-tuoi', name: 'Bún tươi', kcal: 110, p: 1.8, f: 0.2, c: 25.0, category: 'tinh-bot', defaultGrams: 200 },
  { id: 'banh-pho', name: 'Bánh phở tươi', kcal: 143, p: 3.2, f: 0.4, c: 31.5, category: 'tinh-bot', defaultGrams: 210 },
  { id: 'banh-da-kho-vifon', name: 'Bánh đa đỏ khô Vifon (khô)', kcal: 357, p: 6.5, f: 0.8, c: 80.0, category: 'tinh-bot', defaultGrams: 70 },
  { id: 'khoai-lang', name: 'Khoai lang luộc', kcal: 86, p: 1.6, f: 0.1, c: 20.1, category: 'tinh-bot', defaultGrams: 130 },
  { id: 'khoai-tay-luoc', name: 'Khoai tây luộc', kcal: 87, p: 1.9, f: 0.1, c: 20.1, category: 'tinh-bot', defaultGrams: 150 },
  { id: 'banh-mi-viet', name: 'Bánh mì trắng', kcal: 265, p: 9.0, f: 3.2, c: 49.0, category: 'tinh-bot', defaultGrams: 80 },
  { id: 'banh-mi-nguyen-cam', name: 'Bánh mì nguyên cám', kcal: 247, p: 13.0, f: 3.4, c: 41.3, category: 'tinh-bot', defaultGrams: 60 },
  { id: 'yen-mach', name: 'Yến mạch cán dẹt (khô)', kcal: 389, p: 16.9, f: 6.9, c: 66.3, category: 'tinh-bot', defaultGrams: 50 },
  { id: 'xoi-trang', name: 'Xôi trắng', kcal: 169, p: 3.5, f: 0.4, c: 37.0, category: 'tinh-bot', defaultGrams: 150 },
  { id: 'ngo-luoc', name: 'Ngô (bắp) luộc', kcal: 96, p: 3.4, f: 1.5, c: 21.0, category: 'tinh-bot', defaultGrams: 150 },
  { id: 'mien-chin', name: 'Miến dong chín', kcal: 115, p: 0.2, f: 0.1, c: 28.0, category: 'tinh-bot', defaultGrams: 150 },
  { id: 'mi-tom', name: 'Mì ăn liền (khô)', kcal: 450, p: 9.0, f: 18.0, c: 63.0, category: 'tinh-bot', defaultGrams: 75 },
  { id: 'banh-cuon', name: 'Bánh cuốn (không nhân)', kcal: 120, p: 2.2, f: 0.5, c: 26.5, category: 'tinh-bot', defaultGrams: 150 },

  // Đạm (Mặc định sống chuẩn USDA Foundation; thịt/cá/tôm hỗ trợ switch Sống/Luộc)
  { id: 'uc-ga-song', name: 'Ức gà phi lê', kcal: 112, p: 22.5, f: 1.9, c: 0.0, category: 'dam', defaultGrams: 220, boiledFactor: 1.35 },
  { id: 'dui-ga-song', name: 'Đùi gà bỏ da', kcal: 149, p: 18.6, f: 7.9, c: 0.0, category: 'dam', defaultGrams: 150, boiledFactor: 1.32 },
  { id: 'thit-heo-than-song', name: 'Thịt heo nạc thăn', kcal: 125, p: 21.6, f: 3.9, c: 0.0, category: 'dam', defaultGrams: 210, boiledFactor: 1.33 },
  { id: 'thit-heo-nac-song', name: 'Thịt heo nạc vai/cốt lết', kcal: 145, p: 22.8, f: 5.5, c: 0.0, category: 'dam', defaultGrams: 200, boiledFactor: 1.33 },
  { id: 'thit-ba-chi-song', name: 'Thịt heo ba chỉ', kcal: 385, p: 15.2, f: 35.8, c: 0.0, category: 'dam', defaultGrams: 100, boiledFactor: 1.25 },
  { id: 'thit-bo-nac-song', name: 'Thịt bò nạc mông/thăn', kcal: 146, p: 21.5, f: 5.7, c: 0.0, category: 'dam', defaultGrams: 240, boiledFactor: 1.33 },
  { id: 'thit-bo-xay-song', name: 'Thịt bò xay 90% nạc', kcal: 190, p: 18.2, f: 12.8, c: 0.0, category: 'dam', defaultGrams: 150, boiledFactor: 1.3 },
  { id: 'ca-ro-phi-song', name: 'Cá rô phi / điêu hồng phi lê', kcal: 100, p: 19.0, f: 2.5, c: 0.0, category: 'dam', defaultGrams: 300, boiledFactor: 1.28 },
  { id: 'ca-basa-song', name: 'Cá basa / cá tra phi lê', kcal: 134, p: 16.5, f: 7.3, c: 0.0, category: 'dam', defaultGrams: 250, boiledFactor: 1.25 },
  { id: 'ca-hoi-song', name: 'Cá hồi phi lê', kcal: 203, p: 20.3, f: 13.1, c: 0.0, category: 'dam', defaultGrams: 150, boiledFactor: 1.22 },
  { id: 'ca-chim-trang', name: 'Cá chim trắng', kcal: 126, p: 19.2, f: 5.4, c: 0.0, category: 'dam', defaultGrams: 250, boiledFactor: 1.25 },
  { id: 'ca-chim-den', name: 'Cá chim đen', kcal: 115, p: 19.6, f: 4.0, c: 0.0, category: 'dam', defaultGrams: 250, boiledFactor: 1.25 },
  { id: 'ca-loc', name: 'Cá lóc (cá quả)', kcal: 97, p: 18.2, f: 2.7, c: 0.0, category: 'dam', defaultGrams: 300, boiledFactor: 1.28 },
  { id: 'ca-thu', name: 'Cá thu', kcal: 189, p: 19.3, f: 12.0, c: 0.0, category: 'dam', defaultGrams: 200, boiledFactor: 1.22 },
  { id: 'ca-nuc', name: 'Cá nục', kcal: 111, p: 20.5, f: 2.8, c: 0.0, category: 'dam', defaultGrams: 250, boiledFactor: 1.28 },
  { id: 'ca-chep', name: 'Cá chép', kcal: 127, p: 17.8, f: 5.6, c: 0.0, category: 'dam', defaultGrams: 250, boiledFactor: 1.25 },
  { id: 'ca-tram', name: 'Cá trắm cỏ', kcal: 91, p: 17.0, f: 2.4, c: 0.0, category: 'dam', defaultGrams: 300, boiledFactor: 1.28 },
  { id: 'ca-chem', name: 'Cá chẽm (cá vược)', kcal: 97, p: 18.4, f: 2.0, c: 0.0, category: 'dam', defaultGrams: 300, boiledFactor: 1.28 },
  { id: 'ca-ngu', name: 'Cá ngừ tươi', kcal: 132, p: 28.0, f: 1.3, c: 0.0, category: 'dam', defaultGrams: 220, boiledFactor: 1.28 },
  { id: 'ca-bop', name: 'Cá bớp', kcal: 118, p: 18.5, f: 4.8, c: 0.0, category: 'dam', defaultGrams: 250, boiledFactor: 1.25 },
  { id: 'ca-mu', name: 'Cá mú', kcal: 92, p: 19.4, f: 1.0, c: 0.0, category: 'dam', defaultGrams: 300, boiledFactor: 1.28 },
  { id: 'tom-song', name: 'Tôm bóc vỏ', kcal: 76, p: 15.6, f: 0.8, c: 0.5, category: 'dam', defaultGrams: 130, boiledFactor: 1.3 },
  { id: 'muc-song', name: 'Mực tươi', kcal: 92, p: 15.6, f: 1.4, c: 3.1, category: 'dam', defaultGrams: 150, boiledFactor: 1.35 },
  { id: 'trung-ga-luoc', name: 'Trứng gà luộc (1 quả ~50g)', kcal: 150, p: 12.3, f: 10.3, c: 0.9, category: 'dam', defaultGrams: 200 },
  { id: 'long-trang-trung', name: 'Lòng trắng trứng', kcal: 52, p: 10.9, f: 0.2, c: 0.7, category: 'dam', defaultGrams: 100 },
  { id: 'dau-phu-trang', name: 'Đậu phụ trắng', kcal: 76, p: 8.1, f: 4.8, c: 1.9, category: 'dam', defaultGrams: 150 },
  { id: 'whey-protein', name: 'Whey Protein (bột)', kcal: 380, p: 76.0, f: 4.5, c: 9.0, category: 'dam', defaultGrams: 30 },

  // Rau củ & Nấm (Mặc định sống; các loại nấu chín hỗ trợ switch Sống/Luộc)
  { id: 'ot-chuong-song', name: 'Ớt chuông', kcal: 31, p: 0.9, f: 0.1, c: 6.6, category: 'rau-cu', defaultGrams: 100, boiledFactor: 1.12 },
  { id: 'hanh-tay-song', name: 'Hành tây', kcal: 38, p: 0.8, f: 0.1, c: 8.6, category: 'rau-cu', defaultGrams: 100, boiledFactor: 1.12 },
  { id: 'dau-rong', name: 'Đậu rồng', kcal: 49, p: 3.0, f: 0.9, c: 4.3, category: 'rau-cu', defaultGrams: 100, boiledFactor: 1.12 },
  { id: 'dau-bap', name: 'Đậu bắp', kcal: 33, p: 1.9, f: 0.2, c: 7.5, category: 'rau-cu', defaultGrams: 100, boiledFactor: 1.12 },
  { id: 'dau-que', name: 'Đậu que (đậu cô ve)', kcal: 31, p: 1.8, f: 0.2, c: 7.0, category: 'rau-cu', defaultGrams: 120, boiledFactor: 1.12 },
  { id: 'dau-dua', name: 'Đậu đũa', kcal: 47, p: 2.8, f: 0.4, c: 8.4, category: 'rau-cu', defaultGrams: 120, boiledFactor: 1.12 },
  { id: 'nam-kim-cham', name: 'Nấm kim châm', kcal: 37, p: 2.7, f: 0.3, c: 7.8, category: 'rau-cu', defaultGrams: 100, boiledFactor: 1.3 },
  { id: 'nam-dui-ga', name: 'Nấm đùi gà / nấm bào ngư', kcal: 33, p: 3.3, f: 0.4, c: 6.1, category: 'rau-cu', defaultGrams: 100, boiledFactor: 1.3 },
  { id: 'nam-huong', name: 'Nấm hương / nấm rơm tươi', kcal: 28, p: 2.5, f: 0.3, c: 4.5, category: 'rau-cu', defaultGrams: 100, boiledFactor: 1.3 },
  { id: 'rau-muong-luoc', name: 'Rau muống', kcal: 19, p: 2.6, f: 0.2, c: 3.1, category: 'rau-cu', defaultGrams: 150, boiledFactor: 1.15 },
  { id: 'bong-cai-xanh', name: 'Bông cải xanh (súp lơ xanh)', kcal: 34, p: 2.8, f: 0.4, c: 6.6, category: 'rau-cu', defaultGrams: 150, boiledFactor: 1.12 },
  { id: 'sup-lo-trang', name: 'Súp lơ trắng', kcal: 25, p: 1.9, f: 0.3, c: 5.0, category: 'rau-cu', defaultGrams: 150, boiledFactor: 1.12 },
  { id: 'bap-cai-luoc', name: 'Bắp cải', kcal: 25, p: 1.3, f: 0.1, c: 5.8, category: 'rau-cu', defaultGrams: 150, boiledFactor: 1.12 },
  { id: 'cai-thia-luoc', name: 'Cải thìa / cải ngọt', kcal: 13, p: 1.5, f: 0.2, c: 2.2, category: 'rau-cu', defaultGrams: 150, boiledFactor: 1.15 },
  { id: 'rau-mong-toi', name: 'Rau mồng tơi / rau dền', kcal: 19, p: 1.8, f: 0.3, c: 3.4, category: 'rau-cu', defaultGrams: 150, boiledFactor: 1.15 },
  { id: 'ca-rot', name: 'Cà rốt', kcal: 41, p: 0.9, f: 0.2, c: 9.6, category: 'rau-cu', defaultGrams: 100, boiledFactor: 1.1 },
  { id: 'cu-cai-trang', name: 'Củ cải trắng', kcal: 18, p: 0.6, f: 0.1, c: 4.1, category: 'rau-cu', defaultGrams: 150, boiledFactor: 1.12 },
  { id: 'su-hao', name: 'Su hào', kcal: 27, p: 1.7, f: 0.1, c: 6.2, category: 'rau-cu', defaultGrams: 150, boiledFactor: 1.1 },
  { id: 'cu-den', name: 'Củ dền', kcal: 43, p: 1.6, f: 0.2, c: 9.6, category: 'rau-cu', defaultGrams: 120, boiledFactor: 1.1 },
  { id: 'cu-dau', name: 'Củ đậu (củ sắn nước)', kcal: 38, p: 0.7, f: 0.1, c: 8.8, category: 'rau-cu', defaultGrams: 150 },
  { id: 'bi-do', name: 'Bí đỏ', kcal: 26, p: 1.0, f: 0.1, c: 6.5, category: 'rau-cu', defaultGrams: 150, boiledFactor: 1.12 },
  { id: 'bi-xanh', name: 'Bí xanh (bí đao)', kcal: 13, p: 0.4, f: 0.2, c: 3.0, category: 'rau-cu', defaultGrams: 150, boiledFactor: 1.12 },
  { id: 'bi-ngoi', name: 'Bí ngòi', kcal: 17, p: 1.2, f: 0.3, c: 3.1, category: 'rau-cu', defaultGrams: 150, boiledFactor: 1.12 },
  { id: 'su-su', name: 'Su su', kcal: 19, p: 0.8, f: 0.1, c: 4.5, category: 'rau-cu', defaultGrams: 150, boiledFactor: 1.12 },
  { id: 'muop-huong', name: 'Mướp hương', kcal: 20, p: 1.2, f: 0.2, c: 4.4, category: 'rau-cu', defaultGrams: 150, boiledFactor: 1.15 },
  { id: 'muop-dang', name: 'Mướp đắng (khổ qua)', kcal: 17, p: 1.0, f: 0.2, c: 3.7, category: 'rau-cu', defaultGrams: 150, boiledFactor: 1.12 },
  { id: 'ca-tim', name: 'Cà tím', kcal: 25, p: 1.0, f: 0.2, c: 5.9, category: 'rau-cu', defaultGrams: 150, boiledFactor: 1.15 },
  { id: 'gia-do', name: 'Giá đỗ', kcal: 30, p: 3.0, f: 0.2, c: 5.9, category: 'rau-cu', defaultGrams: 100, boiledFactor: 1.12 },
  { id: 'dua-chuot', name: 'Dưa chuột (dưa leo)', kcal: 15, p: 0.7, f: 0.1, c: 3.6, category: 'rau-cu', defaultGrams: 100 },
  { id: 'ca-chua', name: 'Cà chua', kcal: 18, p: 0.9, f: 0.2, c: 3.9, category: 'rau-cu', defaultGrams: 100 },
  { id: 'xa-lach', name: 'Rau xà lách / rau sống', kcal: 15, p: 1.4, f: 0.2, c: 2.9, category: 'rau-cu', defaultGrams: 100 },

  // Hoa quả
  { id: 'chuoi-tieu', name: 'Chuối chín (bỏ vỏ)', kcal: 89, p: 1.1, f: 0.3, c: 22.8, category: 'hoa-qua', defaultGrams: 200 },
  { id: 'tao', name: 'Táo tươi', kcal: 52, p: 0.3, f: 0.2, c: 13.8, category: 'hoa-qua', defaultGrams: 150 },
  { id: 'oi', name: 'Ổi tươi', kcal: 68, p: 2.6, f: 1.0, c: 14.3, category: 'hoa-qua', defaultGrams: 200 },
  { id: 'dua-hau', name: 'Dưa hấu', kcal: 30, p: 0.6, f: 0.2, c: 7.6, category: 'hoa-qua', defaultGrams: 200 },
  { id: 'thanh-long', name: 'Thanh long', kcal: 50, p: 1.1, f: 0.4, c: 11.0, category: 'hoa-qua', defaultGrams: 200 },
  { id: 'cam', name: 'Cam / quýt', kcal: 47, p: 0.9, f: 0.1, c: 11.8, category: 'hoa-qua', defaultGrams: 200 },
  { id: 'buoi', name: 'Bưởi', kcal: 38, p: 0.8, f: 0.1, c: 9.6, category: 'hoa-qua', defaultGrams: 200 },
  { id: 'xoai', name: 'Xoài chín', kcal: 60, p: 0.8, f: 0.4, c: 15.0, category: 'hoa-qua', defaultGrams: 150 },
  { id: 'bo', name: 'Quả bơ', kcal: 160, p: 2.0, f: 14.7, c: 8.5, category: 'hoa-qua', defaultGrams: 100 },
  { id: 'du-du', name: 'Đu đủ chín', kcal: 43, p: 0.5, f: 0.3, c: 10.8, category: 'hoa-qua', defaultGrams: 180 },
  { id: 'nho', name: 'Nho tươi', kcal: 69, p: 0.7, f: 0.2, c: 18.1, category: 'hoa-qua', defaultGrams: 120 },
  { id: 'le', name: 'Lê tươi', kcal: 57, p: 0.4, f: 0.1, c: 15.2, category: 'hoa-qua', defaultGrams: 150 },
  { id: 'dau-tay', name: 'Dâu tây', kcal: 32, p: 0.7, f: 0.3, c: 7.7, category: 'hoa-qua', defaultGrams: 150 },
  { id: 'mit', name: 'Mít chín', kcal: 95, p: 1.7, f: 0.6, c: 23.2, category: 'hoa-qua', defaultGrams: 100 },

  // Đồ uống & Khác
  { id: 'dau-an', name: 'Dầu ăn (1 thìa nhỏ ~5g)', kcal: 884, p: 0.0, f: 100.0, c: 0.0, category: 'do-uong', defaultGrams: 6 },
  { id: 'sua-dac-viet-tuan', name: 'Sữa đặc', kcal: 334, p: 2.7, f: 10.8, c: 56.7, category: 'do-uong', defaultGrams: 20 },
  { id: 'sua-th-khong-duong', name: 'Sữa tươi TH không đường', kcal: 60, p: 3.0, f: 3.3, c: 4.6, category: 'do-uong', defaultGrams: 180 },
  { id: 'sua-tuoi-khong-duong', name: 'Sữa tươi không đường', kcal: 61, p: 3.2, f: 3.3, c: 4.8, category: 'do-uong', defaultGrams: 200 },
  { id: 'sua-tuoi-co-duong', name: 'Sữa tươi có đường', kcal: 76, p: 3.0, f: 3.2, c: 8.8, category: 'do-uong', defaultGrams: 200 },
  { id: 'sua-chua-khong-duong', name: 'Sữa chua không đường (1 hộp 100g)', kcal: 63, p: 3.7, f: 3.0, c: 5.3, category: 'do-uong', defaultGrams: 100 },
  { id: 'sua-chua-co-duong', name: 'Sữa chua có đường (1 hộp 100g)', kcal: 95, p: 3.3, f: 2.5, c: 14.5, category: 'do-uong', defaultGrams: 100 },
  { id: 'sua-chua-hy-lap', name: 'Sữa chua Hy Lạp không đường', kcal: 73, p: 10.0, f: 1.9, c: 3.6, category: 'do-uong', defaultGrams: 100 },
  { id: 'sua-dau-nanh', name: 'Sữa đậu nành ít đường', kcal: 54, p: 3.3, f: 1.8, c: 6.3, category: 'do-uong', defaultGrams: 200 },
  { id: 'ca-phe-sua-da', name: 'Cà phê sữa đá (1 ly ~150g)', kcal: 110, p: 2.5, f: 3.0, c: 18.0, category: 'do-uong', defaultGrams: 150 },
  { id: 'hat-hanh-nhan', name: 'Hạnh nhân / hạt điều rang', kcal: 575, p: 21.0, f: 49.0, c: 21.0, category: 'do-uong', defaultGrams: 25 },
  { id: 'lac-rang', name: 'Lạc (đậu phộng) rang', kcal: 567, p: 25.8, f: 49.2, c: 16.1, category: 'do-uong', defaultGrams: 30 },
  { id: 'bo-dau-phong', name: 'Bơ đậu phộng', kcal: 588, p: 25.0, f: 50.0, c: 20.0, category: 'do-uong', defaultGrams: 20 },
];

/**
 * Chuẩn hóa chuỗi tiếng Việt để tìm kiếm không phân biệt dấu và hoa/thường.
 */
export function normalizeVi(str = '') {
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}
