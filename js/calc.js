// Công thức tính BMR (Mifflin-St Jeor), TDEE, mục tiêu bữa ăn, gợi ý tinh bột và thống kê cân nặng

export const BASE_DAILY_KCAL = 2000;

export const MEAL_DEFS = [
  { id: 'sang', name: 'Sáng', icon: '🌅', baseKcal: 400 },
  { id: 'trua', name: 'Trưa', icon: '☀️', baseKcal: 575 },
  { id: 'phuChieu', name: 'Phụ chiều', icon: '🌤️', baseKcal: 150 },
  { id: 'toi', name: 'Tối', icon: '🌙', baseKcal: 575 },
  { id: 'hoaQua', name: 'Hoa quả', icon: '🍎', baseKcal: 300 },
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
 * Tính kcal và macro (p, f, c theo gam) cho một món.
 */
export function calcItemMacros(item, fallbackFood = null) {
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
 * Tính mục tiêu kcal cho 5 bữa theo tỷ lệ (mục tiêu / 2000).
 * Tổng 5 bữa luôn khớp chính xác với dailyTarget.
 */
export function calculateMealTargets(dailyTarget) {
  const target = Math.max(500, Math.round(Number(dailyTarget) || BASE_DAILY_KCAL));
  const scale = target / BASE_DAILY_KCAL;
  const result = {};
  let sum = 0;

  MEAL_DEFS.forEach((meal, idx) => {
    if (idx === MEAL_DEFS.length - 1) {
      result[meal.id] = Math.max(0, target - sum);
    } else {
      const val = Math.round(meal.baseKcal * scale);
      result[meal.id] = val;
      sum += val;
    }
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
 * Tính TDEE = BMR * hệ số vận động.
 */
export function calculateTDEE(profile, weightKg) {
  const bmr = calculateBMR(profile, weightKg);
  if (bmr === null) return null;
  const factor = Number(profile?.activityFactor) || 1.375;
  return Math.round(bmr * factor);
}

/**
 * Tổng kcal của một bữa.
 */
export function sumMealKcal(items = []) {
  return items.reduce((acc, item) => acc + calcItemKcal(item.kcalPer100g, item.grams), 0);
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
 * Tổng kcal của cả ngày (5 bữa).
 */
export function sumDayKcal(dayLog) {
  if (!dayLog || !dayLog.meals) return 0;
  return MEAL_DEFS.reduce((acc, m) => acc + sumMealKcal(dayLog.meals[m.id] || []), 0);
}

/**
 * Tổng kcal & macro của cả ngày (5 bữa).
 */
export function sumDayMacros(dayLog, foodMap = null) {
  if (!dayLog || !dayLog.meals) return { kcal: 0, p: 0, f: 0, c: 0 };
  let kcal = 0;
  let p = 0;
  let f = 0;
  let c = 0;
  for (const meal of MEAL_DEFS) {
    const m = sumMealMacros(dayLog.meals[meal.id] || [], foodMap);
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
