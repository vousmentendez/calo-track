// Tầng lưu trữ offline-first bằng localStorage

import { MEAL_DEFS, toDateStr } from './calc.js';
import { DEFAULT_FOODS } from './foods.js';

const STORAGE_KEY = 'calotrack_data_v1';

export function createEmptyDay(dateStr) {
  const meals = {};
  MEAL_DEFS.forEach((m) => {
    meals[m.id] = [];
  });
  return {
    date: dateStr,
    weight: null,
    waterMl: 0,
    supplements: {},
    meals,
    updatedAt: null,
  };
}

export function createDefaultState() {
  return {
    version: 1,
    profile: {
      gender: 'male',
      age: 23,
      height: 173,
      activityFactor: 1.55,
    },
    goals: {
      dailyKcal: 2000,
      waterMl: 2500,
    },
    preferences: {
      theme: 'system', // 'system' | 'light' | 'dark'
      preferredCarbId: 'com-trang',
    },
    sheets: {
      clientId: '',
      sheetId: '1nop58lBpFYcIZ0lloWGQlNOrl37X2aI889EkE0mBOOU',
      lastSyncAt: null,
      lastSyncAction: null,
    },
    customFoods: [],
    recentFoodIds: [],
    inbodyRecords: [],
    days: {},
  };
}

export function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultState();
    const parsed = JSON.parse(raw);
    const def = createDefaultState();
    return {
      ...def,
      ...parsed,
      profile: { ...def.profile, ...(parsed.profile || {}) },
      goals: { ...def.goals, ...(parsed.goals || {}) },
      preferences: { ...def.preferences, ...(parsed.preferences || {}) },
      sheets: {
        ...def.sheets,
        ...(parsed.sheets || {}),
        sheetId: parsed.sheets?.sheetId || def.sheets.sheetId,
      },
      customFoods: Array.isArray(parsed.customFoods) ? parsed.customFoods : [],
      recentFoodIds: Array.isArray(parsed.recentFoodIds) ? parsed.recentFoodIds : [],
      inbodyRecords: Array.isArray(parsed.inbodyRecords) ? parsed.inbodyRecords : [],
      days: parsed.days && typeof parsed.days === 'object' ? parsed.days : {},
    };
  } catch (err) {
    console.error('Lỗi đọc localStorage:', err);
    return createDefaultState();
  }
}

export function saveState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch (err) {
    console.error('Lỗi ghi localStorage:', err);
    return false;
  }
}

export function getDayLog(state, dateStr) {
  const existing = state.days[dateStr];
  if (!existing) return createEmptyDay(dateStr);

  const meals = {};
  MEAL_DEFS.forEach((m) => {
    meals[m.id] = Array.isArray(existing.meals?.[m.id]) ? existing.meals[m.id] : [];
  });

  return {
    date: dateStr,
    weight: existing.weight !== null && existing.weight !== undefined && existing.weight !== ''
      ? Number(existing.weight)
      : null,
    waterMl: Number(existing.waterMl) || 0,
    supplements: existing.supplements && typeof existing.supplements === 'object' ? { ...existing.supplements } : {},
    meals,
    updatedAt: existing.updatedAt || null,
  };
}

export function upsertDayLog(state, dateStr, updater) {
  const current = getDayLog(state, dateStr);
  const next = typeof updater === 'function' ? updater(current) : { ...current, ...updater };
  next.date = dateStr;
  next.updatedAt = new Date().toISOString();
  state.days[dateStr] = next;
  saveState(state);
  return next;
}

/**
 * Lấy danh sách tất cả các ngày có ghi nhận cân nặng (sắp xếp tăng dần theo ngày).
 */
export function getWeightEntries(state) {
  return Object.values(state.days)
    .filter((d) => d && d.date && d.weight !== null && d.weight !== undefined && !Number.isNaN(Number(d.weight)) && Number(d.weight) > 0)
    .map((d) => ({ date: d.date, weight: Number(d.weight) }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Lấy cân nặng gần nhất (ưu tiên ngày <= targetDateStr; nếu không có thì lấy lần cân gần nhất bất kỳ).
 */
export function getLatestWeight(state, targetDateStr = toDateStr()) {
  const entries = getWeightEntries(state);
  if (!entries.length) return null;

  let chosen = null;
  for (const entry of entries) {
    if (entry.date <= targetDateStr) {
      chosen = entry;
    } else {
      break;
    }
  }
  return chosen || entries[entries.length - 1];
}

/**
 * Lấy danh sách tất cả món ăn (món tự tạo lên đầu + danh sách mặc định).
 */
export function getAllFoods(state) {
  const customs = (state.customFoods || []).map((f) => ({
    ...f,
    category: 'custom',
    isCustom: true,
  }));
  return [...customs, ...DEFAULT_FOODS];
}

/**
 * Thêm món tự tạo (có thể kèm Protein, Fat, Carb / 100g).
 */
export function addCustomFood(state, { name, kcal, p = 0, f = 0, c = 0 }) {
  const cleanName = String(name || '').trim();
  const cleanKcal = Math.round(Number(kcal));
  if (!cleanName || !cleanKcal || cleanKcal <= 0) return null;

  const item = {
    id: `custom-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: cleanName,
    kcal: cleanKcal,
    p: Math.max(0, Math.round((Number(p) || 0) * 10) / 10),
    f: Math.max(0, Math.round((Number(f) || 0) * 10) / 10),
    c: Math.max(0, Math.round((Number(c) || 0) * 10) / 10),
    category: 'custom',
    defaultGrams: 100,
    isCustom: true,
  };
  state.customFoods = [item, ...(state.customFoods || [])];
  saveState(state);
  return item;
}

/**
 * Ghi nhận món vừa chọn lên đầu danh sách "Gần đây" (giữ tối đa 40 món gần nhất).
 */
export function recordRecentFood(state, foodId) {
  if (!foodId) return;
  const current = Array.isArray(state.recentFoodIds) ? state.recentFoodIds : [];
  state.recentFoodIds = [foodId, ...current.filter((id) => id !== foodId)].slice(0, 40);
  saveState(state);
}

/**
 * Xóa món tự tạo.
 */
export function removeCustomFood(state, foodId) {
  state.customFoods = (state.customFoods || []).filter((f) => f.id !== foodId);
  saveState(state);
}

/**
 * Kiểm tra xem một ngày có dữ liệu thực sự (cân nặng, nước hoặc món ăn) hay không.
 */
export function hasDayData(dayLog) {
  if (!dayLog) return false;
  if (dayLog.weight !== null && dayLog.weight !== undefined && Number(dayLog.weight) > 0) return true;
  if ((Number(dayLog.waterMl) || 0) > 0) return true;
  if (dayLog.supplements && Object.values(dayLog.supplements).some(Boolean)) return true;
  return MEAL_DEFS.some((m) => Array.isArray(dayLog.meals?.[m.id]) && dayLog.meals[m.id].length > 0);
}

/**
 * Lấy danh sách bản ghi InBody sắp xếp tăng dần theo ngày.
 */
export function getInBodyRecords(state) {
  return (Array.isArray(state.inbodyRecords) ? state.inbodyRecords : [])
    .filter((r) => r && r.date)
    .sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Lấy bản ghi InBody gần nhất (ưu tiên <= targetDateStr).
 */
export function getLatestInBody(state, targetDateStr = toDateStr()) {
  const list = getInBodyRecords(state);
  if (!list.length) return null;
  let chosen = null;
  for (const r of list) {
    if (r.date <= targetDateStr) chosen = r;
    else break;
  }
  return chosen || list[list.length - 1];
}

/**
 * Thêm hoặc cập nhật 1 lần đo InBody (ghi đè nếu trùng ngày).
 */
export function upsertInBodyRecord(state, record) {
  if (!record || !record.date) return null;
  const numOrNull = (v) =>
    v !== '' && v !== null && v !== undefined && !Number.isNaN(Number(v)) ? Number(v) : null;

  const weight = numOrNull(record.weight);
  const pbf = numOrNull(record.pbf);
  let bfm = numOrNull(record.bfm);
  let ffm = numOrNull(record.ffm);
  if (weight > 0 && pbf !== null && bfm === null) {
    bfm = Math.round(weight * (pbf / 100) * 10) / 10;
  }
  if (weight > 0 && bfm !== null && ffm === null) {
    ffm = Math.round((weight - bfm) * 10) / 10;
  }

  const clean = {
    id: record.id || `inbody-${record.date}`,
    date: record.date,
    weight,
    smm: numOrNull(record.smm),
    bfm,
    pbf,
    ffm,
    bmr: numOrNull(record.bmr) ? Math.round(Number(record.bmr)) : null,
    bmi: numOrNull(record.bmi),
    whr: numOrNull(record.whr),
    visceralFat: numOrNull(record.visceralFat),
    score: numOrNull(record.score) ? Math.round(Number(record.score)) : null,
    tbw: numOrNull(record.tbw),
    note: String(record.note || '').trim(),
  };

  // Tự ước tính BMR Katch-McArdle nếu người dùng không nhập tay BMR nhưng có FFM
  if (!clean.bmr && clean.ffm > 0) {
    clean.bmr = Math.round(370 + 21.6 * clean.ffm);
  }

  const list = (state.inbodyRecords || []).filter((r) => r.date !== clean.date && r.id !== clean.id);
  list.push(clean);
  list.sort((a, b) => a.date.localeCompare(b.date));
  state.inbodyRecords = list;
  saveState(state);
  return clean;
}

/**
 * Xóa 1 lần đo InBody.
 */
export function removeInBodyRecord(state, recordId) {
  state.inbodyRecords = (state.inbodyRecords || []).filter((r) => r.id !== recordId);
  saveState(state);
}

/**
 * Gộp bản ghi InBody tải từ Google Sheets vào state local.
 */
export function mergeInBodyFromRemote(state, remoteRecords = []) {
  if (!Array.isArray(remoteRecords) || !remoteRecords.length) return 0;
  let count = 0;
  for (const r of remoteRecords) {
    if (!r || !r.date) continue;
    upsertInBodyRecord(state, r);
    count++;
  }
  return count;
}

/**
 * Gộp dữ liệu ngày tải từ Google Sheets vào state local.
 */
export function mergeDaysFromRemote(state, remoteDays = []) {
  let count = 0;
  for (const rDay of remoteDays) {
    if (!rDay || !rDay.date) continue;
    const normalized = createEmptyDay(rDay.date);
    normalized.weight = rDay.weight !== null && rDay.weight !== undefined && rDay.weight !== ''
      ? Number(rDay.weight)
      : null;
    normalized.waterMl = Number(rDay.waterMl) || 0;
    normalized.supplements = rDay.supplements && typeof rDay.supplements === 'object' ? { ...rDay.supplements } : {};
    normalized.updatedAt = rDay.updatedAt || new Date().toISOString();
    MEAL_DEFS.forEach((m) => {
      if (Array.isArray(rDay.meals?.[m.id])) {
        normalized.meals[m.id] = rDay.meals[m.id].map((it) => {
          if (it.isDirect) {
            return {
              id: it.id || `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              isDirect: true,
              name: String(it.name || 'Ăn vặt'),
              directKcal: Math.round(Number(it.directKcal) || 0),
              directP: Number(it.directP) || 0,
              directF: Number(it.directF) || 0,
              directC: Number(it.directC) || 0,
            };
          }
          return {
            id: it.id || `imp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            foodId: it.foodId || '',
            name: String(it.name || 'Món ăn'),
            kcalPer100g: Number(it.kcalPer100g) || 0,
            pPer100g: it.pPer100g !== undefined ? Number(it.pPer100g) || 0 : undefined,
            fPer100g: it.fPer100g !== undefined ? Number(it.fPer100g) || 0 : undefined,
            cPer100g: it.cPer100g !== undefined ? Number(it.cPer100g) || 0 : undefined,
            grams: Number(it.grams) || 0,
          };
        });
      }
    });
    state.days[rDay.date] = normalized;
    count++;
  }
  saveState(state);
  return count;
}
