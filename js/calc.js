// Công thức tính BMR (Mifflin-St Jeor), TDEE, mục tiêu bữa ăn, gợi ý tinh bột và thống kê cân nặng

export const BASE_DAILY_KCAL = 2000;

export const MEAL_DEFS = [
  { id: 'sang', name: 'Sáng', baseKcal: 400 },
  { id: 'trua', name: 'Trưa', baseKcal: 575 },
  { id: 'phuChieu', name: 'Trước tập', baseKcal: 150, fixedFoodIds: ['chuoi-tieu', 'sua-dac-viet-tuan'] },
  { id: 'toi', name: 'Tối', baseKcal: 575 },
  { id: 'hoaQua', name: 'Hoa quả', baseKcal: 300, fixedCategory: 'hoa-qua' },
  { id: 'anVat', name: 'Ăn vặt', baseKcal: 0, isQuickKcal: true },
];

export const SUPPLEMENT_DEFS = [
  // Sáng
  { id: 'omega3_am', period: 'sang', name: 'Omega 3', sub: '1 viên • 18 kcal (F 1.5g)', kcal: 18, p: 0, f: 1.5, c: 0.5 },
  { id: 'd3k2', period: 'sang', name: 'D3K2', sub: '1 viên • 8 kcal (C 3.3g)', kcal: 8, p: 0, f: 0, c: 3.3 },
  { id: 'mg_am', period: 'sang', name: 'Mg', sub: '1 viên • 0 kcal', kcal: 0, p: 0, f: 0, c: 0 },
  // Tối
  { id: 'omega3_pm', period: 'toi', name: 'Omega 3', sub: '1 viên • 17 kcal (F 1.5g)', kcal: 17, p: 0, f: 1.5, c: 0.5 },
  { id: 'mg_pm', period: 'toi', name: 'Mg', sub: '1 viên • 0 kcal', kcal: 0, p: 0, f: 0, c: 0 },
  { id: 'zn_pm', period: 'toi', name: 'Zn', sub: '1 viên • 0 kcal', kcal: 0, p: 0, f: 0, c: 0 },
];

export const ACTIVITY_LEVELS = [
  { value: 1.2, label: 'Ít vận động (ngồi văn phòng, ít tập)' },
  { value: 1.375, label: 'Nhẹ (tập 1–3 buổi/tuần)' },
  { value: 1.55, label: 'Vừa (tập 3–5 buổi/tuần)' },
  { value: 1.725, label: 'Năng động (tập 6–7 buổi/tuần)' },
  { value: 1.9, label: 'Rất năng động (lao động nặng / tập 2 lần/ngày)' },
];

/**
 * Tính kcal của một món dựa trên kcal/100g và số gam.
 */
export function calcItemKcal(kcalPer100g, grams) {
  const k = Number(kcalPer100g) || 0;
  const g = Number(grams) || 0;
  return Math.round((k * g) / 100);
}

/**
 * Tính kcal và macro (p, f, c theo gam) cho một món (hỗ trợ cả nhập nhanh calo trực tiếp).
 */
export function calcItemMacros(item, fallbackFood = null) {
  if (item?.isDirect) {
    return {
      kcal: Math.round(Number(item.directKcal) || 0),
      p: Math.round((Number(item.directP) || 0) * 10) / 10,
      f: Math.round((Number(item.directF) || 0) * 10) / 10,
      c: Math.round((Number(item.directC) || 0) * 10) / 10,
    };
  }

  const g = Number(item?.grams) || 0;
  const kcal100 = Number(item?.kcalPer100g ?? fallbackFood?.kcal) || 0;
  const p100 = Number(item?.pPer100g ?? fallbackFood?.p) || 0;
  const f100 = Number(item?.fPer100g ?? fallbackFood?.f) || 0;
  const c100 = Number(item?.cPer100g ?? fallbackFood?.c) || 0;

  return {
    kcal: Math.round((kcal100 * g) / 100),
    p: Math.round(((p100 * g) / 100) * 10) / 10,
    f: Math.round(((f100 * g) / 100) * 10) / 10,
    c: Math.round(((c100 * g) / 100) * 10) / 10,
  };
}

/**
 * Tính mục tiêu Macro hàng ngày theo mục tiêu kcal:
 * - Protein: 25%–35% (4 kcal/g) -> 2000 kcal = 125–175g
 * - Chất béo: 20% (9 kcal/g)    -> 2000 kcal = ~44g
 * - Tinh bột: phần còn lại (45%–55%, trung tâm 50%, 4 kcal/g) -> 2000 kcal = ~250g (225–275g)
 */
export function calculateMacroTargets(dailyTarget) {
  const target = Math.max(500, Math.round(Number(dailyTarget) || BASE_DAILY_KCAL));
  const proteinMin = Math.round((target * 0.25) / 4);
  const proteinMax = Math.round((target * 0.35) / 4);
  const fatTarget = Math.round((target * 0.20) / 9);
  const carbMin = Math.round((target * 0.45) / 4);
  const carbMax = Math.round((target * 0.55) / 4);
  const carbTarget = Math.round((target * 0.50) / 4);

  return {
    proteinMin,
    proteinMax,
    fatTarget,
    carbMin,
    carbMax,
    carbTarget,
  };
}

/**
 * Tính mục tiêu kcal cho 5 bữa chính theo tỷ lệ (mục tiêu / 2000).
 * Bữa Ăn vặt (baseKcal = 0) có mục tiêu 0 (cộng thẳng vào tổng calo ngày).
 */
export function calculateMealTargets(dailyTarget) {
  const target = Math.max(500, Math.round(Number(dailyTarget) || BASE_DAILY_KCAL));
  const scale = target / BASE_DAILY_KCAL;
  const result = {};
  const planned = MEAL_DEFS.filter((m) => m.baseKcal > 0);
  let sum = 0;

  planned.forEach((meal, idx) => {
    if (idx === planned.length - 1) {
      result[meal.id] = Math.max(0, target - sum);
    } else {
      const val = Math.round(meal.baseKcal * scale);
      result[meal.id] = val;
      sum += val;
    }
  });

  MEAL_DEFS.filter((m) => m.baseKcal <= 0).forEach((meal) => {
    result[meal.id] = 0;
  });

  return result;
}

/**
 * Tính BMR theo công thức Mifflin-St Jeor.
 * Nam: 10*kg + 6.25*cm - 5*tuổi + 5
 * Nữ:  10*kg + 6.25*cm - 5*tuổi - 161
 */
export function calculateBMR(profile, weightKg) {
  const w = Number(weightKg);
  const h = Number(profile?.height);
  const age = Number(profile?.age);
  if (!w || w <= 0 || !h || h <= 0 || !age || age <= 0) return null;

  const base = 10 * w + 6.25 * h - 5 * age;
  return profile.gender === 'female' ? Math.round(base - 161) : Math.round(base + 5);
}

/**
 * Tính BMR theo công thức Katch-McArdle (dùng khi có dữ liệu InBody: BMR máy đo hoặc % mỡ / FFM).
 * BMR = 370 + 21.6 * FFM (kg)
 */
export function calculateInBodyBMR(inbodyRecord, currentWeightKg = null) {
  if (!inbodyRecord) return null;
  // Nếu cân nặng hiện tại gần với ngày đo InBody (hoặc chưa có cân mới), ưu tiên BMR máy đo trực tiếp
  const recWeight = Number(inbodyRecord.weight) || 0;
  const pbf = Number(inbodyRecord.pbf);
  const directBmr = Number(inbodyRecord.bmr);

  if (directBmr > 0 && (!currentWeightKg || !recWeight || Math.abs(currentWeightKg - recWeight) < 1.5)) {
    return Math.round(directBmr);
  }
  if (!Number.isNaN(pbf) && pbf > 2 && pbf < 65) {
    const w = Number(currentWeightKg) || recWeight;
    if (w > 0) {
      const ffm = w * (1 - pbf / 100);
      return Math.round(370 + 21.6 * ffm);
    }
  }
  return directBmr > 0 ? Math.round(directBmr) : null;
}

/**
 * Tính TDEE = BMR * hệ số vận động (tự động ưu tiên BMR InBody/Katch-McArdle nếu có).
 */
export function calculateTDEE(profile, weightKg, latestInBody = null) {
  const inbodyBmr = calculateInBodyBMR(latestInBody, weightKg);
  const bmr = inbodyBmr !== null ? inbodyBmr : calculateBMR(profile, weightKg);
  if (bmr === null) return null;
  const factor = Number(profile?.activityFactor) || 1.375;
  return Math.round(bmr * factor);
}

/**
 * Tổng kcal của một bữa.
 */
export function sumMealKcal(items = []) {
  return items.reduce(
    (acc, item) => acc + (item?.isDirect ? Math.round(Number(item.directKcal) || 0) : calcItemKcal(item.kcalPer100g, item.grams)),
    0
  );
}

/**
 * Tổng kcal & macro của một bữa.
 */
export function sumMealMacros(items = [], foodMap = null) {
  let kcal = 0;
  let p = 0;
  let f = 0;
  let c = 0;
  for (const item of items) {
    const fb = foodMap && item.foodId ? foodMap.get(item.foodId) : null;
    const m = calcItemMacros(item, fb);
    kcal += m.kcal;
    p += m.p;
    f += m.f;
    c += m.c;
  }
  return {
    kcal,
    p: Math.round(p * 10) / 10,
    f: Math.round(f * 10) / 10,
    c: Math.round(c * 10) / 10,
  };
}

/**
 * Tổng kcal & macro từ TPBS đã uống trong ngày (chỉ Omega 3 và D3K2 có kcal/macro).
 */
export function sumSupplementsMacros(supplements = {}) {
  let kcal = 0;
  let p = 0;
  let f = 0;
  let c = 0;
  for (const sup of SUPPLEMENT_DEFS) {
    if (supplements && supplements[sup.id]) {
      kcal += sup.kcal;
      p += sup.p;
      f += sup.f;
      c += sup.c;
    }
  }
  return {
    kcal,
    p: Math.round(p * 10) / 10,
    f: Math.round(f * 10) / 10,
    c: Math.round(c * 10) / 10,
  };
}

/**
 * Tổng kcal của cả ngày (các bữa + TPBS đã uống).
 */
export function sumDayKcal(dayLog) {
  if (!dayLog) return 0;
  const mealsKcal = dayLog.meals
    ? MEAL_DEFS.reduce((acc, m) => acc + sumMealKcal(dayLog.meals[m.id] || []), 0)
    : 0;
  const supKcal = sumSupplementsMacros(dayLog.supplements).kcal;
  return mealsKcal + supKcal;
}

/**
 * Tổng kcal & macro của cả ngày (các bữa + TPBS đã uống).
 */
export function sumDayMacros(dayLog, foodMap = null) {
  if (!dayLog) return { kcal: 0, p: 0, f: 0, c: 0 };
  let kcal = 0;
  let p = 0;
  let f = 0;
  let c = 0;
  if (dayLog.meals) {
    for (const meal of MEAL_DEFS) {
      const m = sumMealMacros(dayLog.meals[meal.id] || [], foodMap);
      kcal += m.kcal;
      p += m.p;
      f += m.f;
      c += m.c;
    }
  }
  const sup = sumSupplementsMacros(dayLog.supplements);
  kcal += sup.kcal;
  p += sup.p;
  f += sup.f;
  c += sup.c;
  return {
    kcal,
    p: Math.round(p * 10) / 10,
    f: Math.round(f * 10) / 10,
    c: Math.round(c * 10) / 10,
  };
}

/**
 * Tính gợi ý số gam tinh bột cần thêm để bữa đạt đúng kcal mục tiêu.
 */
export function calculateCarbSuggestion(remainingKcal, carbOption) {
  if (!carbOption || !carbOption.kcal || remainingKcal < 15) return null;
  const grams = Math.round((remainingKcal / carbOption.kcal) * 100);
  if (grams < 10) return null;
  const kcal = calcItemKcal(carbOption.kcal, grams);
  return {
    food: carbOption,
    grams,
    kcal,
  };
}

/**
 * Gợi ý số gam Dầu ăn theo nguồn đạm đã có trong bữa (đối chiếu Thực Đơn của bạn):
 * - Sáng: ức gà / bò = 5g, tôm / mực = 4g
 * - Trưa & Tối: thịt heo = 2g, ức gà / bò / cá / tôm = 6g
 */
export function getSuggestedOilGrams(mealId, mealItems = []) {
  const ids = mealItems.map((it) => it.foodId || '');
  const has = (list) => ids.some((id) => list.includes(id));

  const porkIds = ['thit-heo-than-song', 'thit-heo-nac-song', 'thit-ba-chi-song'];
  const chickenIds = ['uc-ga-song', 'dui-ga-song'];
  const beefIds = ['thit-bo-nac-song', 'thit-bo-xay-song'];
  const fishIds = [
    'ca-ro-phi-song', 'ca-basa-song', 'ca-hoi-song',
    'ca-chim-trang', 'ca-chim-den', 'ca-loc', 'ca-thu', 'ca-nuc',
    'ca-chep', 'ca-tram', 'ca-chem', 'ca-ngu', 'ca-bop', 'ca-mu',
  ];
  const shrimpIds = ['tom-song', 'muc-song'];

  if (mealId === 'sang') {
    if (has(shrimpIds)) return { grams: 4, reason: 'Bữa sáng với Tôm/Mực → gợi ý 4g dầu' };
    if (has(chickenIds)) return { grams: 5, reason: 'Bữa sáng với Ức gà → gợi ý 5g dầu' };
    if (has(beefIds)) return { grams: 5, reason: 'Bữa sáng với Thịt bò → gợi ý 5g dầu' };
    if (has(porkIds)) return { grams: 2, reason: 'Thịt heo nạc → gợi ý 2g dầu' };
    return { grams: 5, reason: 'Mặc định bữa sáng → gợi ý 5g dầu' };
  }

  // Trưa, Tối & các bữa khác
  if (has(porkIds)) return { grams: 2, reason: 'Thịt heo nạc → gợi ý 2g dầu (theo Thực đơn)' };
  if (has(chickenIds)) return { grams: 6, reason: 'Ức gà → gợi ý 6g dầu (theo Thực đơn)' };
  if (has(beefIds)) return { grams: 6, reason: 'Thịt bò → gợi ý 6g dầu (theo Thực đơn)' };
  if (has(fishIds)) return { grams: 6, reason: 'Cá phi lê → gợi ý 6g dầu (theo Thực đơn)' };
  if (has(shrimpIds)) return { grams: 6, reason: 'Tôm/Mực → gợi ý 6g dầu' };

  return { grams: 6, reason: 'Mặc định Trưa/Tối → gợi ý 6g dầu' };
}

/**
 * Parse chuỗi YYYY-MM-DD thành Date (giờ địa phương, 00:00).
 */
export function parseDateStr(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/**
 * Format Date thành YYYY-MM-DD theo giờ địa phương.
 */
export function toDateStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Cộng/trừ số ngày từ chuỗi YYYY-MM-DD.
 */
export function shiftDateStr(dateStr, deltaDays) {
  const dt = parseDateStr(dateStr);
  dt.setDate(dt.getDate() + deltaDays);
  return toDateStr(dt);
}

/**
 * Thống kê cân nặng từ danh sách [{ date: 'YYYY-MM-DD', weight: number }] đã sắp xếp tăng dần.
 */
export function calculateWeightStats(entries = []) {
  if (!entries.length) {
    return {
      count: 0,
      start: null,
      current: null,
      change: null,
      ratePerWeek: null,
      daysSpan: 0,
    };
  }

  const first = entries[0];
  const last = entries[entries.length - 1];
  const change = Number((last.weight - first.weight).toFixed(2));
  const msPerDay = 24 * 60 * 60 * 1000;
  const daysSpan = Math.round((parseDateStr(last.date) - parseDateStr(first.date)) / msPerDay);

  let ratePerWeek = null;
  if (daysSpan >= 1) {
    ratePerWeek = Number(((change / daysSpan) * 7).toFixed(2));
  }

  return {
    count: entries.length,
    start: first,
    current: last,
    change,
    ratePerWeek,
    daysSpan,
  };
}

/**
 * Tính TDEE thực tế (Adaptive TDEE) từ dữ liệu cân nặng & calo ăn trong 28 ngày gần nhất.
 * Dùng hồi quy tuyến tính trên cân nặng để khử nhiễu dao động nước/tiêu hóa từng ngày.
 */
export function calculateAdaptiveTDEE(daysObj = {}, windowDays = 28) {
  const allDays = Object.values(daysObj || {})
    .filter((d) => d && d.date)
    .sort((a, b) => a.date.localeCompare(b.date));

  const weightEntries = allDays
    .filter((d) => d.weight !== null && d.weight !== undefined && !Number.isNaN(Number(d.weight)) && Number(d.weight) > 0)
    .map((d) => ({ date: d.date, weight: Number(d.weight) }));

  if (weightEntries.length < 2) {
    return {
      ready: false,
      weightCount: weightEntries.length,
      kcalDaysCount: 0,
      daysSpan: 0,
      reason: 'Cần ít nhất 7 ngày cân nặng và 5 ngày ghi calo để bắt đầu ước tính.',
    };
  }

  const latestDate = weightEntries[weightEntries.length - 1].date;
  const cutoffDate = shiftDateStr(latestDate, -(windowDays - 1));
  const wWindow = weightEntries.filter((e) => e.date >= cutoffDate);

  const msPerDay = 24 * 60 * 60 * 1000;
  const t0 = parseDateStr(wWindow[0].date).getTime();
  const daysSpan = Math.round((parseDateStr(latestDate).getTime() - t0) / msPerDay);

  // Chỉ lấy các ngày trong khoảng có ghi calo thực sự (>= 500 kcal để tránh ngày quên nhập)
  const kcalDays = allDays
    .filter((d) => d.date >= wWindow[0].date && d.date <= latestDate)
    .map((d) => ({ date: d.date, kcal: sumDayKcal(d) }))
    .filter((d) => d.kcal >= 500);

  if (daysSpan < 6 || wWindow.length < 4 || kcalDays.length < 5) {
    return {
      ready: false,
      weightCount: wWindow.length,
      kcalDaysCount: kcalDays.length,
      daysSpan: daysSpan + 1,
      reason: `Cần tối thiểu 7 ngày theo dõi (≥ 4 lần cân & ≥ 5 ngày ghi calo). Hiện có: ${daysSpan + 1} ngày, ${wWindow.length} lần cân, ${kcalDays.length} ngày ghi calo.`,
    };
  }

  // Hồi quy tuyến tính y = a + b*x (x = số ngày kể từ t0, y = cân nặng kg)
  const pts = wWindow.map((e) => ({
    x: (parseDateStr(e.date).getTime() - t0) / msPerDay,
    y: e.weight,
  }));
  const n = pts.length;
  const meanX = pts.reduce((s, p) => s + p.x, 0) / n;
  const meanY = pts.reduce((s, p) => s + p.y, 0) / n;

  let num = 0;
  let den = 0;
  for (const p of pts) {
    num += (p.x - meanX) * (p.y - meanY);
    den += (p.x - meanX) * (p.x - meanX);
  }
  const slopePerDay = den > 0 ? num / den : 0; // kg/ngày (âm = giảm cân)
  const ratePerWeek = Number((slopePerDay * 7).toFixed(2));

  const avgKcal = Math.round(kcalDays.reduce((s, d) => s + d.kcal, 0) / kcalDays.length);
  const dailyDeficit = -slopePerDay * 7700;
  const rawTdee = Math.round(avgKcal + dailyDeficit);
  const clampedTdee = Math.max(1000, Math.min(6000, rawTdee));

  return {
    ready: true,
    tdee: clampedTdee,
    avgKcal,
    ratePerWeek,
    daysSpan: daysSpan + 1,
    weightCount: wWindow.length,
    kcalDaysCount: kcalDays.length,
    confidence: daysSpan + 1 >= 14 && kcalDays.length >= 10 ? 'high' : 'medium',
  };
}
