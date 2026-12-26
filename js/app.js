// CaloTrack — Main PWA Controller

import {
  ACTIVITY_LEVELS,
  MEAL_DEFS,
  SUPPLEMENT_DEFS,
  calcItemKcal,
  calcItemMacros,
  calculateAdaptiveTDEE,
  calculateBMR,
  calculateCarbSuggestion,
  calculateInBodyBMR,
  calculateMacroTargets,
  calculateMealTargets,
  calculateTDEE,
  calculateWeightStats,
  getSuggestedOilGrams,
  parseDateStr,
  shiftDateStr,
  sumDayKcal,
  sumDayMacros,
  sumMealKcal,
  sumMealMacros,
  toDateStr,
} from './calc.js';
import { renderWeightChart } from './chart.js';
import { exportDaySummaryJpeg } from './export-image.js';
import { CARB_SUGGESTION_OPTIONS, FOOD_CATEGORIES, normalizeVi } from './foods.js';
import { renderInBodyTrendChart, renderInBodyVisualDashboard } from './inbody-view.js';
import { extractSheetId, pullFromSheet, pushToSheet, sanitizeClientId } from './sheets.js';
import {
  addCustomFood,
  getAllFoods,
  getDayLog,
  getInBodyRecords,
  getLatestInBody,
  getLatestWeight,
  getWeightEntries,
  loadState,
  mergeDaysFromRemote,
  mergeInBodyFromRemote,
  recordRecentFood,
  removeCustomFood,
  removeInBodyRecord,
  saveState,
  upsertDayLog,
  upsertInBodyRecord,
} from './storage.js';

const RING_CIRCUMFERENCE = 2 * Math.PI * 58; // 364.4247...
const WEEKDAYS_VI = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];

let state = loadState();
let selectedDate = toDateStr();
let activeTab = 'today';
let weightRange = '30';
let inbodyChartMetric = 'weight';
const unlockedPastDates = new Set();

// Trạng thái lịch tháng
let calYear = new Date().getFullYear();
let calMonth = new Date().getMonth(); // 0-11

// Trạng thái modal thêm món
let modalMealId = null;
let modalCategory = 'recent';
let modalLockedCategory = null;
let modalLockedFoodIds = null;
let modalSearch = '';
let modalSelectedFood = null;
let modalPrepState = 'raw'; // 'raw' | 'boiled'

// Toast timer
let toastTimer = null;

// ==================== HELPERS ====================
function $(id) {
  return document.getElementById(id);
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDateVi(dateStr) {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

function formatDateHeadline(dateStr) {
  const today = toDateStr();
  const yesterday = shiftDateStr(today, -1);
  const tomorrow = shiftDateStr(today, 1);
  const dt = parseDateStr(dateStr);
  const weekday = WEEKDAYS_VI[dt.getDay()];

  if (dateStr === today) return { main: 'Hôm nay', sub: `${weekday}, ${formatDateVi(dateStr)}` };
  if (dateStr === yesterday) return { main: 'Hôm qua', sub: `${weekday}, ${formatDateVi(dateStr)}` };
  if (dateStr === tomorrow) return { main: 'Ngày mai', sub: `${weekday}, ${formatDateVi(dateStr)}` };
  return { main: weekday, sub: formatDateVi(dateStr) };
}

function getFoodLookupMap() {
  const map = new Map();
  for (const f of getAllFoods(state)) {
    map.set(f.id, f);
  }
  return map;
}

function fmtMacro(val) {
  const n = Number(val) || 0;
  return n >= 10 || Number.isInteger(n) ? String(Math.round(n)) : n.toFixed(1);
}

function showToast(msg) {
  const el = $('toastEl');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('is-show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('is-show'), 2600);
}

function isPastDate(dateStr) {
  return dateStr < toDateStr();
}

function isDateLocked(dateStr) {
  return isPastDate(dateStr) && !unlockedPastDates.has(dateStr);
}

// ==================== THEME ====================
function applyTheme(theme) {
  const valid = ['system', 'light', 'dark'].includes(theme) ? theme : 'system';
  document.documentElement.setAttribute('data-theme', valid);

  const isDark =
    valid === 'dark' ||
    (valid === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);

  const metaThemes = document.querySelectorAll('meta[name="theme-color"]');
  metaThemes.forEach((m) => {
    if (!m.media) m.setAttribute('content', isDark ? '#111720' : '#ffffff');
  });

  const btn = $('themeToggleBtn');
  if (btn) {
    btn.innerHTML = isDark
      ? `<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"/></svg>`
      : `<svg viewBox="0 0 24 24"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>`;
  }

  document.querySelectorAll('#themeSegmented .seg-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.themeChoice === valid);
  });
}

function cycleThemeQuick() {
  const cur = state.preferences.theme || 'system';
  const isCurrentlyDark =
    cur === 'dark' ||
    (cur === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  const next = isCurrentlyDark ? 'light' : 'dark';
  state.preferences.theme = next;
  saveState(state);
  applyTheme(next);
  showToast(next === 'dark' ? 'Đã bật chế độ tối' : 'Đã bật chế độ sáng');
}

// ==================== NAVIGATION ====================
function switchTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.screen').forEach((sec) => {
    sec.classList.toggle('is-active', sec.id === `screen-${tab}`);
  });
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.tab === tab);
  });

  if (tab === 'today') renderTodayScreen();
  if (tab === 'weight') renderWeightScreen();
  if (tab === 'inbody') renderInBodyScreen();
  if (tab === 'settings') renderSettingsScreen();
}

// ==================== MÀN HÔM NAY ====================
function renderTodayScreen() {
  const day = getDayLog(state, selectedDate);
  const todayStr = toDateStr();

  // Date bar
  const { main, sub } = formatDateHeadline(selectedDate);
  $('dateLabelMain').textContent = main;
  $('dateLabelSub').textContent = sub;
  $('jumpTodayBtn').hidden = selectedDate === todayStr;

  // Khóa ngày cũ
  const past = isPastDate(selectedDate);
  const locked = isDateLocked(selectedDate);
  const lockBanner = $('pastDayLockBanner');
  if (lockBanner) {
    lockBanner.hidden = !past;
    lockBanner.classList.toggle('is-unlocked', past && !locked);
    $('pastDayLockText').textContent = locked
      ? 'Ngày cũ đã khóa để tránh bấm nhầm'
      : 'Đang mở khóa chỉnh sửa ngày cũ';
    $('togglePastDayEditBtn').textContent = locked ? 'Chỉnh sửa' : 'Khóa lại';
  }

  // Calories & Ring
  const targetKcal = Math.max(500, Number(state.goals.dailyKcal) || 2000);
  const eatenKcal = sumDayKcal(day);
  const remainingKcal = targetKcal - eatenKcal;
  const pct = Math.round((eatenKcal / targetKcal) * 100);
  const clampedRatio = Math.min(1, Math.max(0, eatenKcal / targetKcal));

  const ringEl = $('kcalRingProgress');
  ringEl.style.strokeDasharray = RING_CIRCUMFERENCE.toFixed(2);
  ringEl.style.strokeDashoffset = (RING_CIRCUMFERENCE * (1 - clampedRatio)).toFixed(2);
  ringEl.classList.toggle('is-over', remainingKcal < 0);

  const ringValEl = $('ringRemainingVal');
  const ringLabelEl = $('ringRemainingLabel');
  if (remainingKcal >= 0) {
    ringValEl.textContent = remainingKcal.toLocaleString('vi-VN');
    ringValEl.classList.remove('is-over');
    ringLabelEl.textContent = 'kcal còn lại';
  } else {
    ringValEl.textContent = `+${Math.abs(remainingKcal).toLocaleString('vi-VN')}`;
    ringValEl.classList.add('is-over');
    ringLabelEl.textContent = 'kcal vượt mục tiêu';
  }

  $('heroTargetVal').textContent = `${targetKcal.toLocaleString('vi-VN')} kcal`;
  $('heroEatenVal').textContent = `${eatenKcal.toLocaleString('vi-VN')} kcal`;
  $('heroPctVal').textContent = `${pct}%`;

  // Macro Tracker (Protein 25-35%, Fat 20%, Carb phần còn lại)
  const foodMap = getFoodLookupMap();
  const dayMacros = sumDayMacros(day, foodMap);
  const macroTargets = calculateMacroTargets(targetKcal);

  const pKcalPct = targetKcal > 0 ? Math.round(((dayMacros.p * 4) / targetKcal) * 100) : 0;
  const fKcalPct = targetKcal > 0 ? Math.round(((dayMacros.f * 9) / targetKcal) * 100) : 0;
  const cKcalPct = targetKcal > 0 ? Math.round(((dayMacros.c * 4) / targetKcal) * 100) : 0;

  $('macroProteinVal').textContent = `${Math.round(dayMacros.p)}g`;
  $('macroProteinTarget').textContent = `/ ${macroTargets.proteinMin}–${macroTargets.proteinMax}g`;
  $('macroProteinPct').textContent = `${pKcalPct}%`;
  const pBar = $('macroProteinBar');
  pBar.style.width = `${Math.min(100, Math.round((dayMacros.p / Math.max(1, macroTargets.proteinMax)) * 100))}%`;
  pBar.classList.toggle('is-over', dayMacros.p > macroTargets.proteinMax * 1.15);

  $('macroFatVal').textContent = `${Math.round(dayMacros.f)}g`;
  $('macroFatTarget').textContent = `/ ~${macroTargets.fatTarget}g`;
  $('macroFatPct').textContent = `${fKcalPct}%`;
  const fBar = $('macroFatBar');
  fBar.style.width = `${Math.min(100, Math.round((dayMacros.f / Math.max(1, macroTargets.fatTarget)) * 100))}%`;
  fBar.classList.toggle('is-over', dayMacros.f > macroTargets.fatTarget * 1.15);

  $('macroCarbVal').textContent = `${Math.round(dayMacros.c)}g`;
  $('macroCarbTarget').textContent = `/ ~${macroTargets.carbTarget}g`;
  $('macroCarbPct').textContent = `${cKcalPct}%`;
  const cBar = $('macroCarbBar');
  cBar.style.width = `${Math.min(100, Math.round((dayMacros.c / Math.max(1, macroTargets.carbMax)) * 100))}%`;
  cBar.classList.toggle('is-over', dayMacros.c > macroTargets.carbMax * 1.1);

  // TDEE & Thâm hụt (ưu tiên BMR từ InBody gần nhất nếu có)
  const latestW = getLatestWeight(state, selectedDate);
  const latestIb = getLatestInBody(state, selectedDate);
  const effectiveWeight = latestW ? latestW.weight : latestIb?.weight || null;
  const inbodyBmr = calculateInBodyBMR(latestIb, effectiveWeight);
  const bmr = inbodyBmr !== null ? inbodyBmr : calculateBMR(state.profile, effectiveWeight);
  const tdee = calculateTDEE(state.profile, effectiveWeight, latestIb);

  if (tdee !== null) {
    $('heroTdeeVal').textContent = `${tdee.toLocaleString('vi-VN')} kcal`;
    $('heroTdeeSub').textContent =
      inbodyBmr !== null
        ? `InBody BMR ${bmr.toLocaleString('vi-VN')} • PBF ${latestIb.pbf}%`
        : `BMR ${bmr.toLocaleString('vi-VN')} • ${effectiveWeight.toFixed(1)} kg`;

    const deficit = tdee - eatenKcal;
    const goalDeficit = tdee - targetKcal;
    const defValEl = $('heroDeficitVal');
    const defLabelEl = $('heroDeficitLabel');
    defValEl.classList.remove('text-good', 'text-danger');

    if (deficit >= 0) {
      defLabelEl.textContent = 'Thâm hụt hôm nay';
      defValEl.textContent = `-${deficit.toLocaleString('vi-VN')} kcal`;
      defValEl.classList.add('text-good');
    } else {
      defLabelEl.textContent = 'Dư calo hôm nay';
      defValEl.textContent = `+${Math.abs(deficit).toLocaleString('vi-VN')} kcal`;
      defValEl.classList.add('text-danger');
    }
    $('heroDeficitSub').textContent =
      goalDeficit >= 0
        ? `Mục tiêu thâm hụt: -${goalDeficit.toLocaleString('vi-VN')} kcal`
        : `Mục tiêu tăng: +${Math.abs(goalDeficit).toLocaleString('vi-VN')} kcal`;
  } else {
    $('heroTdeeVal').textContent = '-- kcal';
    $('heroTdeeSub').textContent = 'Nhập cân nặng để tính TDEE';
    $('heroDeficitLabel').textContent = 'Thâm hụt hôm nay';
    $('heroDeficitVal').textContent = '-- kcal';
    $('heroDeficitVal').classList.remove('text-good', 'text-danger');
    $('heroDeficitSub').textContent = 'Cần ít nhất 1 lần cân';
  }

  // Morning weight card
  const weightInput = $('morningWeightInput');
  weightInput.value = day.weight !== null ? day.weight : '';
  weightInput.disabled = locked;
  $('saveWeightBtn').disabled = locked;

  const allWeights = getWeightEntries(state);
  const prevWeight = allWeights.filter((e) => e.date < selectedDate).slice(-1)[0] || null;
  const deltaBadge = $('weightDeltaBadge');
  if (day.weight !== null && prevWeight) {
    const diff = Number((day.weight - prevWeight.weight).toFixed(1));
    const sign = diff > 0 ? '+' : '';
    deltaBadge.textContent = `${sign}${diff} kg so với ${formatDateVi(prevWeight.date)}`;
  } else {
    deltaBadge.textContent = '';
  }

  if (latestW) {
    $('latestWeightHint').textContent = `Lần cân gần nhất dùng tính TDEE: ${latestW.weight.toFixed(1)} kg (${formatDateVi(latestW.date)})`;
  } else {
    $('latestWeightHint').textContent = 'Chưa có dữ liệu cân nặng. Hãy nhập cân buổi sáng để tính TDEE.';
  }

  // TPBS (Thực phẩm bổ sung)
  renderTpbsCard(day, locked);

  // 5 Meals + Ăn vặt
  renderMealsList(day, targetKcal, locked);
}

function renderTpbsCard(day, locked = false) {
  const container = $('tpbsGrid');
  const badge = $('tpbsStatusBadge');
  if (!container || !badge) return;

  const sups = day.supplements || {};
  const takenCount = SUPPLEMENT_DEFS.filter((s) => Boolean(sups[s.id])).length;
  const allDone = takenCount === SUPPLEMENT_DEFS.length;

  badge.textContent = allDone ? `${takenCount} / ${SUPPLEMENT_DEFS.length} hoàn tất ✓` : `${takenCount} / ${SUPPLEMENT_DEFS.length} đã uống`;
  badge.classList.toggle('is-done', allDone);

  const renderGroup = (period, title) => {
    const items = SUPPLEMENT_DEFS.filter((s) => s.period === period);
    return `
      <div class="tpbs-period-group">
        <div class="tpbs-period-label">${title}</div>
        <div class="tpbs-grid">
          ${items
            .map((sup) => {
              const checked = Boolean(sups[sup.id]);
              return `
                <button type="button" class="tpbs-btn ${checked ? 'is-checked' : ''}" data-toggle-tpbs="${sup.id}" ${locked ? 'disabled' : ''} aria-pressed="${checked}">
                  <div class="tpbs-btn-top">
                    <span class="tpbs-name">${escapeHtml(sup.name)}</span>
                    <span class="tpbs-check">${checked ? '✓' : ''}</span>
                  </div>
                  <span class="tpbs-sub">${escapeHtml(sup.sub)}</span>
                </button>
              `;
            })
            .join('')}
        </div>
      </div>
    `;
  };

  container.innerHTML = renderGroup('sang', 'Sáng') + renderGroup('toi', 'Tối');
}

function renderMealsList(day, dailyTarget, locked = false) {
  const container = $('mealsContainer');
  const mealTargets = calculateMealTargets(dailyTarget);
  const foodMap = getFoodLookupMap();
  const preferredCarbId = state.preferences.preferredCarbId || 'com-trang';
  const carbOption =
    CARB_SUGGESTION_OPTIONS.find((c) => c.id === preferredCarbId) || CARB_SUGGESTION_OPTIONS[0];

  container.innerHTML = MEAL_DEFS.map((meal) => {
    const items = day.meals[meal.id] || [];
    const mealTarget = mealTargets[meal.id];
    const mealMacros = sumMealMacros(items, foodMap);
    const mealKcal = mealMacros.kcal;
    const mealRem = mealTarget - mealKcal;
    const isOver = mealKcal > mealTarget;
    const barPct = Math.min(100, Math.round((mealKcal / Math.max(1, mealTarget)) * 100));

    const itemsHtml = items.length
      ? `<ul class="meal-items">
          ${items
            .map((it) => {
              const fb = it.foodId ? foodMap.get(it.foodId) : null;
              const m = calcItemMacros(it, fb);
              const hasAnyMacro = m.p > 0 || m.f > 0 || m.c > 0;
              const metaText = it.isDirect
                ? (hasAnyMacro ? `Nhập nhanh • P ${fmtMacro(m.p)}g · F ${fmtMacro(m.f)}g · C ${fmtMacro(m.c)}g` : 'Nhập nhanh calo')
                : `${it.grams}g • P ${fmtMacro(m.p)}g · F ${fmtMacro(m.f)}g · C ${fmtMacro(m.c)}g`;
              return `
                <li class="meal-item">
                  <div class="meal-item-info">
                    <div class="meal-item-name">${escapeHtml(it.name)}</div>
                    <div class="meal-item-meta">${metaText}</div>
                  </div>
                  <div class="meal-item-right">
                    <span class="meal-item-kcal">${m.kcal} kcal</span>
                    ${locked ? '' : `<button type="button" class="item-del-btn" data-del-meal="${meal.id}" data-del-id="${escapeHtml(it.id)}" aria-label="Xóa ${escapeHtml(it.name)}">✕</button>`}
                  </div>
                </li>
              `;
            })
            .join('')}
        </ul>`
      : `<p class="meal-empty">${meal.isQuickKcal ? 'Chưa có món ăn vặt nào.' : `Chưa có món nào trong bữa ${meal.name.toLowerCase()}.`}</p>`;

    // Gợi ý tinh bột: chỉ hiện ở các bữa thường (không hiện ở Trước tập / Hoa quả / Ăn vặt), khi đã có món khác, CHƯA có món tinh bột nào, và còn thiếu >= 15 kcal
    const hasCarbInMeal = items.some((it) => {
      const fb = it.foodId ? foodMap.get(it.foodId) : null;
      return fb?.category === 'tinh-bot';
    });
    let carbHtml = '';
    if (!locked && !meal.isQuickKcal && !meal.fixedCategory && !meal.fixedFoodIds && items.length > 0 && !hasCarbInMeal && mealRem >= 15) {
      const suggestion = calculateCarbSuggestion(mealRem, carbOption);
      if (suggestion) {
        const chipsHtml = CARB_SUGGESTION_OPTIONS.map(
          (opt) => `
            <button type="button" class="carb-chip ${opt.id === carbOption.id ? 'is-active' : ''}" data-select-carb="${opt.id}">
              ${opt.shortLabel}
            </button>
          `
        ).join('');

        carbHtml = `
          <div class="carb-box">
            <div class="carb-box-top">
              <div class="carb-box-text">
                <strong>Gợi ý tinh bột:</strong> Thêm <strong>${suggestion.grams}g ${escapeHtml(suggestion.food.name)}</strong> (~${suggestion.kcal} kcal) để đạt đủ ${mealTarget} kcal.
              </div>
            </div>
            <div class="carb-chips">${chipsHtml}</div>
            <button type="button" class="btn btn-carb btn-full"
              data-quick-carb-meal="${meal.id}"
              data-quick-carb-id="${suggestion.food.id}"
              data-quick-carb-grams="${suggestion.grams}">
              + Thêm nhanh ${suggestion.grams}g ${escapeHtml(suggestion.food.shortLabel)} (${suggestion.kcal} kcal)
            </button>
          </div>
        `;
      }
    }

    const mealSubHtml = meal.isQuickKcal
      ? `<div class="meal-kcal-sub"><strong>${mealKcal}</strong> kcal • Nhập nhanh</div>`
      : `<div class="meal-kcal-sub ${isOver ? 'is-over' : ''}"><strong>${mealKcal}</strong> / ${mealTarget} kcal</div>`;

    const mealBarHtml = meal.isQuickKcal
      ? `<div style="height: 8px;"></div>`
      : `<div class="meal-bar-bg"><div class="meal-bar-fill ${isOver ? 'is-over' : ''}" style="width: ${barPct}%"></div></div>`;

    return `
      <div class="card meal-card">
        <div class="meal-header">
          <div class="meal-title-wrap">
            <div>
              <h3 class="meal-name">${meal.name}</h3>
              ${mealSubHtml}
              ${items.length && (mealMacros.p > 0 || mealMacros.f > 0 || mealMacros.c > 0) ? `<div class="meal-macro-line">P ${fmtMacro(mealMacros.p)}g · F ${fmtMacro(mealMacros.f)}g · C ${fmtMacro(mealMacros.c)}g</div>` : ''}
            </div>
          </div>
          ${locked ? '' : `<button type="button" class="meal-add-btn" data-open-meal="${meal.id}">${meal.isQuickKcal ? '+ Thêm calo' : '+ Thêm món'}</button>`}
        </div>
        ${mealBarHtml}
        ${itemsHtml}
        ${carbHtml}
      </div>
    `;
  }).join('');
}

// ==================== MODAL THÊM MÓN ====================
function openFoodModal(mealId) {
  if (isDateLocked(selectedDate)) {
    showToast('Ngày cũ đang khóa — bấm "Chỉnh sửa" để mở khóa');
    return;
  }
  const mealDef = MEAL_DEFS.find((m) => m.id === mealId);
  if (mealDef?.isQuickKcal) {
    openQuickKcalModal(mealId);
    return;
  }

  modalMealId = mealId;
  modalLockedCategory = mealDef?.fixedCategory || null;
  modalLockedFoodIds = Array.isArray(mealDef?.fixedFoodIds) ? mealDef.fixedFoodIds : null;
  modalCategory = modalLockedCategory || 'recent';
  modalSearch = '';
  modalSelectedFood = null;
  modalPrepState = 'raw';

  $('foodModalTitle').textContent = `Thêm món — ${mealDef ? mealDef.name : ''}`;
  $('foodSearchInput').value = '';
  $('foodSearchInput').hidden = Boolean(modalLockedFoodIds);
  $('foodSearchInput').placeholder =
    modalLockedCategory === 'hoa-qua'
      ? 'Tìm hoa quả (VD: ổi, táo, cam, chuối)...'
      : 'Tìm món ăn (VD: ức gà, cơm, bánh đa)...';
  $('foodGramsInput').value = '100';

  renderFoodModalCategories();
  renderFoodPickerList();
  updateFoodKcalPreview();

  $('foodModalBackdrop').classList.add('is-open');
  syncVisualViewportHeight();
}

function openQuickKcalModal(mealId) {
  modalMealId = mealId;
  $('quickKcalName').value = '';
  $('quickKcalAmount').value = '';
  $('quickKcalP').value = '';
  $('quickKcalF').value = '';
  $('quickKcalC').value = '';
  $('quickKcalModalBackdrop').classList.add('is-open');
  syncVisualViewportHeight();
}

function closeQuickKcalModal() {
  $('quickKcalModalBackdrop').classList.remove('is-open');
  modalMealId = null;
}

function confirmQuickKcalAdd() {
  const mealId = modalMealId || 'anVat';
  const name = $('quickKcalName').value.trim() || 'Ăn vặt';
  const kcal = Math.round(Number($('quickKcalAmount').value));
  if (!kcal || kcal <= 0) {
    showToast('Vui lòng nhập số calo hợp lệ');
    return;
  }
  const p = Math.max(0, Number($('quickKcalP').value) || 0);
  const f = Math.max(0, Number($('quickKcalF').value) || 0);
  const c = Math.max(0, Number($('quickKcalC').value) || 0);

  upsertDayLog(state, selectedDate, (day) => {
    const list = Array.isArray(day.meals[mealId]) ? [...day.meals[mealId]] : [];
    list.push({
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      isDirect: true,
      name,
      directKcal: kcal,
      directP: p,
      directF: f,
      directC: c,
    });
    return {
      ...day,
      meals: { ...day.meals, [mealId]: list },
    };
  });

  closeQuickKcalModal();
  renderTodayScreen();
  showToast(`Đã thêm ${name} (${kcal} kcal)`);
}

function syncVisualViewportHeight() {
  const vv = window.visualViewport;
  if (!vv) return;
  document.documentElement.style.setProperty('--vvh', `${Math.round(vv.height)}px`);
  const topPx = `${Math.round(vv.offsetTop)}px`;
  ['foodModalBackdrop', 'quickKcalModalBackdrop', 'mealPlanModalBackdrop', 'calendarModalBackdrop'].forEach((id) => {
    const el = $(id);
    if (el) el.style.top = topPx;
  });
}

function closeFoodModal() {
  $('foodModalBackdrop').classList.remove('is-open');
  $('foodSearchInput').hidden = false;
  modalMealId = null;
  modalLockedCategory = null;
  modalLockedFoodIds = null;
  modalSelectedFood = null;
}

function renderFoodModalCategories() {
  const wrap = $('foodCatChips');
  if (modalLockedFoodIds) {
    wrap.innerHTML = `<button type="button" class="cat-chip is-active" disabled>Chỉ món Trước tập</button>`;
    return;
  }
  if (modalLockedCategory) {
    const lockedDef = FOOD_CATEGORIES.find((c) => c.id === modalLockedCategory);
    wrap.innerHTML = `<button type="button" class="cat-chip is-active" disabled>${lockedDef ? lockedDef.label : 'Hoa quả'}</button>`;
    return;
  }
  wrap.innerHTML = FOOD_CATEGORIES.map(
    (c) => `
      <button type="button" class="cat-chip ${c.id === modalCategory ? 'is-active' : ''}" data-cat="${c.id}">
        ${c.label}
      </button>
    `
  ).join('');
}

function renderFoodPickerList() {
  const allFoods = getAllFoods(state);
  const query = normalizeVi(modalSearch);
  const recentIds = Array.isArray(state.recentFoodIds) ? state.recentFoodIds : [];
  const recentRank = new Map(recentIds.map((id, idx) => [id, idx]));

  const sortByRecent = (arr) =>
    [...arr].sort((a, b) => {
      const ra = recentRank.has(a.id) ? recentRank.get(a.id) : Infinity;
      const rb = recentRank.has(b.id) ? recentRank.get(b.id) : Infinity;
      return ra - rb;
    });

  let filtered = [];
  if (modalLockedFoodIds) {
    filtered = sortByRecent(allFoods.filter((f) => modalLockedFoodIds.includes(f.id)));
  } else if (modalLockedCategory) {
    filtered = sortByRecent(
      allFoods.filter((f) => {
        if (f.category !== modalLockedCategory) return false;
        if (query && !normalizeVi(f.name).includes(query)) return false;
        return true;
      })
    );
  } else {
    // Sáng / Trưa / Tối: loại bỏ nhóm Hoa quả
    const mainFoods = allFoods.filter((f) => f.category !== 'hoa-qua');
    if (modalCategory === 'recent') {
      if (query) {
        // Khi gõ tìm kiếm ở tab Gần đây, tìm trên toàn bộ món (trừ hoa quả) và ưu tiên món gần đây lên đầu
        filtered = sortByRecent(mainFoods.filter((f) => normalizeVi(f.name).includes(query)));
      } else {
        filtered = sortByRecent(mainFoods.filter((f) => recentRank.has(f.id)));
      }
    } else {
      filtered = sortByRecent(
        mainFoods.filter((f) => {
          if (f.category !== modalCategory) return false;
          if (query && !normalizeVi(f.name).includes(query)) return false;
          return true;
        })
      );
    }
  }

  // Tự chọn món đầu tiên nếu món đang chọn không còn trong kết quả
  if (!modalSelectedFood || !filtered.some((f) => f.id === modalSelectedFood.id)) {
    modalSelectedFood = filtered[0] || null;
    applySelectedFoodDefaultGrams();
  }

  const listEl = $('foodPickerList');
  if (!filtered.length) {
    const emptyMsg =
      modalCategory === 'recent' && !query
        ? 'Chưa có món nào nhập gần đây. Hãy chọn tab Đạm / Tinh bột hoặc gõ tên món để tìm.'
        : 'Không tìm thấy món phù hợp. Bạn có thể tạo món mới trong mục Cài đặt.';
    listEl.innerHTML = `<p class="meal-empty" style="text-align:center; padding: 18px 8px;">${emptyMsg}</p>`;
  } else {
    listEl.innerHTML = filtered
      .map(
        (f) => `
        <button type="button" class="food-option ${modalSelectedFood?.id === f.id ? 'is-selected' : ''}" data-pick-food="${escapeHtml(f.id)}">
          <span class="food-option-name">${escapeHtml(f.name)}</span>
          <span class="food-option-kcal">${f.kcal} kcal/100g</span>
        </button>
      `
      )
      .join('');
  }

  updateFoodKcalPreview();
}

function applySelectedFoodDefaultGrams() {
  const oilHintEl = $('oilHintText');
  const quickRow = $('quickGramsRow');
  modalPrepState = 'raw';
  renderPrepSwitch();
  if (!modalSelectedFood) {
    if (oilHintEl) oilHintEl.hidden = true;
    return;
  }

  if (modalSelectedFood.id === 'dau-an') {
    const day = getDayLog(state, selectedDate);
    const mealItems = day.meals?.[modalMealId] || [];
    const suggestion = getSuggestedOilGrams(modalMealId, mealItems);
    $('foodGramsInput').value = String(suggestion.grams);
    if (oilHintEl) {
      oilHintEl.textContent = suggestion.reason;
      oilHintEl.hidden = false;
    }
    if (quickRow) {
      quickRow.innerHTML = [2, 4, 5, 6, 10]
        .map((g) => `<button type="button" class="gram-chip" data-grams="${g}">${g}g</button>`)
        .join('');
    }
  } else {
    if (modalSelectedFood.defaultGrams) {
      $('foodGramsInput').value = String(modalSelectedFood.defaultGrams);
    }
    if (oilHintEl) oilHintEl.hidden = true;
    if (quickRow) {
      quickRow.innerHTML = [50, 100, 150, 200, 250]
        .map((g) => `<button type="button" class="gram-chip" data-grams="${g}">${g}g</button>`)
        .join('');
    }
  }
}

// ==================== LỊCH THÁNG (HIỆN KCAL TỪNG NGÀY) ====================
function openCalendarModal() {
  const dt = parseDateStr(selectedDate);
  calYear = dt.getFullYear();
  calMonth = dt.getMonth();
  renderCalendarModal();
  $('calendarModalBackdrop').classList.add('is-open');
  syncVisualViewportHeight();
}

function closeCalendarModal() {
  $('calendarModalBackdrop').classList.remove('is-open');
}

function renderCalendarModal() {
  $('calendarMonthTitle').textContent = `Tháng ${calMonth + 1} / ${calYear}`;
  const grid = $('calendarDaysGrid');
  if (!grid) return;

  const firstDay = new Date(calYear, calMonth, 1);
  // Quy đổi: Thứ 2 = 0 ... Chủ Nhật = 6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(calYear, calMonth + 1, 0).getDate();
  const todayStr = toDateStr();
  const targetKcal = Math.max(500, Number(state.goals.dailyKcal) || 2000);

  let html = '';
  for (let i = 0; i < startOffset; i++) {
    html += `<div class="cal-cell-empty"></div>`;
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const mm = String(calMonth + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    const dateStr = `${calYear}-${mm}-${dd}`;
    const dayLog = state.days[dateStr];
    const kcal = dayLog ? sumDayKcal(dayLog) : 0;
    const isToday = dateStr === todayStr;
    const isSelected = dateStr === selectedDate;
    const isOver = kcal > targetKcal * 1.05;

    html += `
      <button type="button" class="cal-day ${isToday ? 'is-today' : ''} ${isSelected ? 'is-selected' : ''}" data-cal-date="${dateStr}">
        <span class="cal-day-num">${d}</span>
        <span class="cal-day-kcal ${kcal > 0 ? (isOver ? 'is-over' : '') : 'is-empty'}">${kcal > 0 ? kcal : '0'}</span>
      </button>
    `;
  }

  grid.innerHTML = html;
}

function getEffectiveFood(food, prepState = 'raw') {
  if (!food) return null;
  const factor = prepState === 'boiled' && food.boiledFactor ? Number(food.boiledFactor) : 1;
  if (factor === 1) {
    return {
      ...food,
      displayName: food.boiledFactor ? `${food.name} (sống)` : food.name,
    };
  }
  return {
    ...food,
    name: `${food.name} (luộc)`,
    displayName: `${food.name} (luộc)`,
    kcal: Math.round(food.kcal * factor),
    p: Math.round((food.p || 0) * factor * 10) / 10,
    f: Math.round((food.f || 0) * factor * 10) / 10,
    c: Math.round((food.c || 0) * factor * 10) / 10,
  };
}

function renderPrepSwitch() {
  const row = $('prepSwitchRow');
  if (!row) return;
  const supportsBoil = Boolean(modalSelectedFood && modalSelectedFood.boiledFactor);
  row.hidden = !supportsBoil;
  if (!supportsBoil) {
    modalPrepState = 'raw';
    return;
  }
  document.querySelectorAll('#prepSegmented .seg-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.prep === modalPrepState);
  });
}

function updateFoodKcalPreview() {
  const grams = Number($('foodGramsInput').value) || 0;
  const eff = getEffectiveFood(modalSelectedFood, modalPrepState);
  if (eff && grams > 0) {
    const m = calcItemMacros({
      grams,
      kcalPer100g: eff.kcal,
      pPer100g: eff.p || 0,
      fPer100g: eff.f || 0,
      cPer100g: eff.c || 0,
    });
    $('foodKcalPreview').textContent = `${m.kcal} kcal`;
    $('foodMacroPreview').textContent = `P ${fmtMacro(m.p)} · F ${fmtMacro(m.f)} · C ${fmtMacro(m.c)}g`;
  } else {
    $('foodKcalPreview').textContent = '0 kcal';
    $('foodMacroPreview').textContent = 'P 0 · F 0 · C 0g';
  }
  $('confirmAddFoodBtn').disabled = !eff || grams <= 0;
}

function confirmAddFood() {
  if (!modalMealId || !modalSelectedFood) return;
  const grams = Math.round(Number($('foodGramsInput').value));
  if (!grams || grams <= 0) {
    showToast('Vui lòng nhập số gam hợp lệ');
    return;
  }

  const eff = getEffectiveFood(modalSelectedFood, modalPrepState);
  addItemToMeal(modalMealId, { ...eff, name: eff.displayName }, grams);
  closeFoodModal();
}

function addItemToMeal(mealId, food, grams) {
  upsertDayLog(state, selectedDate, (day) => {
    const list = Array.isArray(day.meals[mealId]) ? [...day.meals[mealId]] : [];
    list.push({
      id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      foodId: food.id,
      name: food.name,
      kcalPer100g: Number(food.kcal),
      pPer100g: Number(food.p) || 0,
      fPer100g: Number(food.f) || 0,
      cPer100g: Number(food.c) || 0,
      grams: Number(grams),
    });
    return {
      ...day,
      meals: { ...day.meals, [mealId]: list },
    };
  });

  recordRecentFood(state, food.id);
  renderTodayScreen();
  const kcal = calcItemKcal(food.kcal, grams);
  showToast(`Đã thêm ${grams}g ${food.name} (${kcal} kcal)`);
}

// ==================== MÀN CÂN NẶNG ====================
function renderWeightScreen() {
  const allEntries = getWeightEntries(state);
  let filtered = allEntries;

  if (weightRange !== 'all') {
    const daysNum = Number(weightRange);
    const cutoff = shiftDateStr(toDateStr(), -(daysNum - 1));
    filtered = allEntries.filter((e) => e.date >= cutoff);
  }

  // Pills active
  document.querySelectorAll('#weightRangePills .range-pill').forEach((p) => {
    p.classList.toggle('is-active', p.dataset.range === weightRange);
  });

  // Stats
  const stats = calculateWeightStats(filtered);
  if (stats.count > 0) {
    $('statStartWeight').textContent = `${stats.start.weight.toFixed(1)} kg`;
    $('statStartDate').textContent = formatDateVi(stats.start.date);

    $('statCurrentWeight').textContent = `${stats.current.weight.toFixed(1)} kg`;
    $('statCurrentDate').textContent = formatDateVi(stats.current.date);

    const changeEl = $('statChangeWeight');
    changeEl.classList.remove('text-good', 'text-danger');
    if (stats.count >= 2) {
      const sign = stats.change > 0 ? '+' : '';
      changeEl.textContent = `${sign}${stats.change.toFixed(1)} kg`;
      if (stats.change < 0) changeEl.classList.add('text-good');
      if (stats.change > 0) changeEl.classList.add('text-danger');
      $('statChangeSub').textContent = `Sau ${stats.daysSpan} ngày`;
    } else {
      changeEl.textContent = '0.0 kg';
      $('statChangeSub').textContent = 'Cần ≥ 2 lần cân';
    }

    const rateEl = $('statRateWeight');
    rateEl.classList.remove('text-good', 'text-danger');
    if (stats.ratePerWeek !== null) {
      const sign = stats.ratePerWeek > 0 ? '+' : '';
      rateEl.textContent = `${sign}${stats.ratePerWeek.toFixed(2)}`;
      if (stats.ratePerWeek < 0) rateEl.classList.add('text-good');
      if (stats.ratePerWeek > 0) rateEl.classList.add('text-danger');
    } else {
      rateEl.textContent = '--';
    }
  } else {
    $('statStartWeight').textContent = '--';
    $('statStartDate').textContent = 'Chưa có dữ liệu';
    $('statCurrentWeight').textContent = '--';
    $('statCurrentDate').textContent = 'Chưa có dữ liệu';
    $('statChangeWeight').textContent = '--';
    $('statChangeWeight').classList.remove('text-good', 'text-danger');
    $('statChangeSub').textContent = 'Trong khoảng chọn';
    $('statRateWeight').textContent = '--';
    $('statRateWeight').classList.remove('text-good', 'text-danger');
  }

  // Adaptive TDEE (tính ngược từ cân nặng & calo ăn 28 ngày gần nhất)
  renderAdaptiveTdeeCard();

  // Chart
  renderWeightChart($('weightChartContainer'), filtered);

  // History list (newest first, up to 30 items)
  const histEl = $('weightHistoryList');
  const recent = [...filtered].reverse().slice(0, 30);
  if (!recent.length) {
    histEl.innerHTML = `<li class="meal-empty">Chưa có bản ghi cân nặng nào trong khoảng thời gian này.</li>`;
  } else {
    histEl.innerHTML = recent
      .map(
        (e) => `
        <li class="history-item">
          <span class="history-date">${formatDateVi(e.date)}</span>
          <div style="display:flex; align-items:center; gap:10px;">
            <span class="history-val">${e.weight.toFixed(1)} kg</span>
            <button type="button" class="btn btn-secondary btn-sm" data-jump-date="${e.date}">Xem ngày</button>
          </div>
        </li>
      `
      )
      .join('');
  }
}

function renderAdaptiveTdeeCard() {
  const badge = $('adaptiveBadge');
  const body = $('adaptiveTdeeBody');
  if (!badge || !body) return;

  const res = calculateAdaptiveTDEE(state.days, 28);
  badge.classList.remove('is-high', 'is-medium');

  if (!res.ready) {
    badge.textContent = 'Đang thu thập';
    const pct = Math.min(100, Math.round((Math.min(res.daysSpan, 7) / 7) * 100));
    body.innerHTML = `
      <p class="adaptive-meta" style="margin-top:0;">${escapeHtml(res.reason)}</p>
      <div class="adaptive-progress-bg">
        <div class="adaptive-progress-fill" style="width: ${pct}%"></div>
      </div>
      <span class="stat-sub">Tự động tính bằng hồi quy tuyến tính (khử nhiễu nước &amp; tiêu hóa từng ngày) khi đủ 7 ngày.</span>
    `;
    return;
  }

  if (res.confidence === 'high') {
    badge.textContent = 'Độ tin cậy cao';
    badge.classList.add('is-high');
  } else {
    badge.textContent = 'Ước tính sơ bộ';
    badge.classList.add('is-medium');
  }

  const latestW = getLatestWeight(state, toDateStr());
  const formulaTdee = latestW ? calculateTDEE(state.profile, latestW.weight) : null;
  const diffNote =
    formulaTdee !== null
      ? `So với công thức (${formulaTdee.toLocaleString('vi-VN')} kcal): <strong>${res.tdee - formulaTdee >= 0 ? '+' : ''}${(res.tdee - formulaTdee).toLocaleString('vi-VN')} kcal</strong>.`
      : '';
  const sign = res.ratePerWeek > 0 ? '+' : '';

  body.innerHTML = `
    <div class="adaptive-main-val">${res.tdee.toLocaleString('vi-VN')} kcal/ngày</div>
    <div class="adaptive-meta">
      Ăn TB <strong>${res.avgKcal.toLocaleString('vi-VN')} kcal/ngày</strong> (${res.kcalDaysCount} ngày) •
      Xu hướng cân: <strong>${sign}${res.ratePerWeek.toFixed(2)} kg/tuần</strong> (${res.weightCount} lần cân / ${res.daysSpan} ngày).
      ${diffNote ? `<br>${diffNote}` : ''}
    </div>
  `;
}

// ==================== MÀN INBODY ====================
function renderInBodyScreen() {
  const records = getInBodyRecords(state);

  // Mặc định ngày đo là hôm nay nếu ô ngày chưa có giá trị
  if (!$('ibDate').value) {
    $('ibDate').value = toDateStr();
  }

  // 1. Đồ họa tổng quan (Score Gauge, Cấu trúc Cơ-Mỡ, C-I-D, Nhận xét & Cách đọc)
  renderInBodyVisualDashboard($('inbodyVisualContainer'), records, state.profile, state.goals);

  // 2. Đồ thị xu hướng
  document.querySelectorAll('#inbodyChartPills .range-pill').forEach((p) => {
    p.classList.toggle('is-active', p.dataset.ibMetric === inbodyChartMetric);
  });
  renderInBodyTrendChart($('inbodyTrendChartContainer'), records, inbodyChartMetric);

  // 3. Lịch sử đo
  const listEl = $('inbodyHistoryList');
  if (!records.length) {
    listEl.innerHTML = `<li class="meal-empty">Chưa có bản ghi InBody nào trên máy.</li>`;
    return;
  }

  listEl.innerHTML = [...records]
    .reverse()
    .map((r) => {
      const pills = [];
      if (r.weight) pills.push(`<span class="inbody-pill">Cân: <strong>${r.weight.toFixed(1)} kg</strong></span>`);
      if (r.smm) pills.push(`<span class="inbody-pill">SMM: <strong>${r.smm.toFixed(1)} kg</strong></span>`);
      if (r.bfm) pills.push(`<span class="inbody-pill">Mỡ: <strong>${r.bfm.toFixed(1)} kg</strong></span>`);
      if (r.pbf) pills.push(`<span class="inbody-pill">PBF: <strong>${r.pbf.toFixed(1)}%</strong></span>`);
      if (r.bmr) pills.push(`<span class="inbody-pill">BMR: <strong>${r.bmr} kcal</strong></span>`);
      if (r.whr) pills.push(`<span class="inbody-pill">WHR: <strong>${r.whr}</strong></span>`);
      if (r.visceralFat) pills.push(`<span class="inbody-pill">Nội tạng: <strong>Lv.${r.visceralFat}</strong></span>`);
      if (r.score) pills.push(`<span class="inbody-pill">Điểm: <strong>${r.score}/100</strong></span>`);

      return `
        <li class="inbody-item">
          <div class="inbody-item-head">
            <div>
              <span class="history-date">${formatDateVi(r.date)}</span>
              ${r.note ? `<span class="meal-item-meta" style="margin-left: 6px;">• ${escapeHtml(r.note)}</span>` : ''}
            </div>
            <button type="button" class="item-del-btn" data-del-inbody="${escapeHtml(r.id)}" aria-label="Xóa bản ghi InBody">✕</button>
          </div>
          <div class="inbody-item-metrics">${pills.join('')}</div>
        </li>
      `;
    })
    .join('');
}

// ==================== MÀN CÀI ĐẶT ====================
function renderSettingsScreen() {
  // Gender
  document.querySelectorAll('#genderSegmented .seg-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.gender === state.profile.gender);
  });

  $('profileAge').value = state.profile.age ?? 28;
  $('profileHeight').value = state.profile.height ?? 170;

  // Activity options
  const actSel = $('profileActivity');
  if (!actSel.options.length) {
    actSel.innerHTML = ACTIVITY_LEVELS.map(
      (a) => `<option value="${a.value}">${a.label}</option>`
    ).join('');
  }
  actSel.value = String(state.profile.activityFactor || 1.375);

  // Goals
  $('goalKcal').value = state.goals.dailyKcal || 2000;

  updateSettingsPreviews();

  // Theme
  applyTheme(state.preferences.theme || 'system');

  // Custom foods
  renderCustomFoodsList();

  // Google Sheets
  $('sheetClientId').value = state.sheets.clientId || '';
  $('sheetIdInput').value = state.sheets.sheetId || '';
  if (state.sheets.lastSyncAt) {
    const dt = new Date(state.sheets.lastSyncAt);
    const timeStr = dt.toLocaleString('vi-VN');
    const actionLabel = state.sheets.lastSyncAction === 'push' ? 'Đẩy lên Sheet' : 'Tải từ Sheet';
    $('syncStatusBox').innerHTML = `Lần đồng bộ gần nhất: <strong>${actionLabel}</strong> lúc ${timeStr}.`;
  }
}

function updateSettingsPreviews() {
  const tempProfile = {
    gender: document.querySelector('#genderSegmented .seg-btn.is-active')?.dataset.gender || state.profile.gender,
    age: Number($('profileAge').value) || state.profile.age,
    height: Number($('profileHeight').value) || state.profile.height,
    activityFactor: Number($('profileActivity').value) || state.profile.activityFactor,
  };
  const latestW = getLatestWeight(state, toDateStr());
  if (latestW) {
    const bmr = calculateBMR(tempProfile, latestW.weight);
    const tdee = calculateTDEE(tempProfile, latestW.weight);
    $('profileTdeePreview').textContent = `Ước tính với ${latestW.weight.toFixed(1)} kg: BMR = ${bmr} kcal • TDEE = ${tdee} kcal/ngày.`;
  } else {
    $('profileTdeePreview').textContent = 'Công thức Mifflin-St Jeor • Hãy nhập cân nặng ở màn "Hôm nay" để tính BMR & TDEE.';
  }

  const dailyKcal = Math.max(500, Number($('goalKcal').value) || 2000);
  const targets = calculateMealTargets(dailyKcal);
  $('mealTargetPreview').innerHTML = MEAL_DEFS.filter((m) => m.baseKcal > 0)
    .map(
      (m) => `
      <div class="meal-preview-pill">
        <span>${m.name}</span>
        <strong>${targets[m.id]}</strong>
      </div>
    `
    )
    .join('');
}

function renderCustomFoodsList() {
  const listEl = $('customFoodList');
  const items = state.customFoods || [];
  if (!items.length) {
    listEl.innerHTML = `<li class="meal-empty">Chưa có món tự tạo nào.</li>`;
    return;
  }

  listEl.innerHTML = items
    .map(
      (f) => `
      <li class="custom-food-item">
        <div>
          <div class="meal-item-name">${escapeHtml(f.name)}</div>
          <div class="meal-item-meta">${f.kcal} kcal/100g • P ${fmtMacro(f.p || 0)}g · F ${fmtMacro(f.f || 0)}g · C ${fmtMacro(f.c || 0)}g</div>
        </div>
        <button type="button" class="btn btn-danger-soft btn-sm" data-del-custom="${escapeHtml(f.id)}">Xóa</button>
      </li>
    `
    )
    .join('');
}

// ==================== EVENT LISTENERS ====================
function bindEvents() {
  // Bottom nav
  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  // Header theme quick toggle
  $('themeToggleBtn').addEventListener('click', cycleThemeQuick);

  // Modal Thực đơn tham khảo
  const openMealPlanModal = () => {
    $('mealPlanModalBackdrop').classList.add('is-open');
    syncVisualViewportHeight();
  };
  const closeMealPlanModal = () => {
    $('mealPlanModalBackdrop').classList.remove('is-open');
  };
  $('openMealPlanBtn').addEventListener('click', openMealPlanModal);
  $('closeMealPlanModalBtn').addEventListener('click', closeMealPlanModal);
  $('mealPlanModalBackdrop').addEventListener('click', (e) => {
    if (e.target === $('mealPlanModalBackdrop')) closeMealPlanModal();
  });

  // Xuất ảnh JPEG thống kê ngày
  const handleExportJpeg = async () => {
    const day = getDayLog(state, selectedDate);
    const curTheme = state.preferences.theme || 'system';
    const isDark =
      curTheme === 'dark' ||
      (curTheme === 'system' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    try {
      await exportDaySummaryJpeg({
        day,
        dateHeadline: formatDateHeadline(selectedDate),
        state,
        foodMap: getFoodLookupMap(),
        latestWeight: getLatestWeight(state, selectedDate),
        isDark,
      });
      showToast(`Đã xuất ảnh calotrack-${selectedDate}.jpg`);
    } catch (err) {
      showToast(err.message || 'Lỗi xuất ảnh JPEG');
    }
  };
  $('exportJpegBtn').addEventListener('click', handleExportJpeg);
  $('exportJpegHeaderBtn').addEventListener('click', handleExportJpeg);

  // Date navigation
  $('prevDayBtn').addEventListener('click', () => {
    selectedDate = shiftDateStr(selectedDate, -1);
    renderTodayScreen();
  });
  $('nextDayBtn').addEventListener('click', () => {
    selectedDate = shiftDateStr(selectedDate, 1);
    renderTodayScreen();
  });
  $('jumpTodayBtn').addEventListener('click', () => {
    selectedDate = toDateStr();
    renderTodayScreen();
  });

  // Lịch tháng tùy chỉnh
  $('openCalendarBtn').addEventListener('click', openCalendarModal);
  $('closeCalendarModalBtn').addEventListener('click', closeCalendarModal);
  $('calendarModalBackdrop').addEventListener('click', (e) => {
    if (e.target === $('calendarModalBackdrop')) closeCalendarModal();
  });
  $('calPrevMonthBtn').addEventListener('click', () => {
    calMonth -= 1;
    if (calMonth < 0) {
      calMonth = 11;
      calYear -= 1;
    }
    renderCalendarModal();
  });
  $('calNextMonthBtn').addEventListener('click', () => {
    calMonth += 1;
    if (calMonth > 11) {
      calMonth = 0;
      calYear += 1;
    }
    renderCalendarModal();
  });
  $('calTodayBtn').addEventListener('click', () => {
    selectedDate = toDateStr();
    closeCalendarModal();
    renderTodayScreen();
  });
  $('calendarDaysGrid').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-cal-date]');
    if (!btn) return;
    selectedDate = btn.dataset.calDate;
    closeCalendarModal();
    renderTodayScreen();
  });

  // Mở khóa / khóa lại ngày cũ
  $('togglePastDayEditBtn').addEventListener('click', () => {
    if (!isPastDate(selectedDate)) return;
    if (unlockedPastDates.has(selectedDate)) {
      unlockedPastDates.delete(selectedDate);
      showToast('Đã khóa lại ngày này');
    } else {
      unlockedPastDates.add(selectedDate);
      showToast('Đã mở khóa chỉnh sửa ngày này');
    }
    renderTodayScreen();
  });

  // Morning weight save
  const saveMorningWeight = () => {
    if (isDateLocked(selectedDate)) {
      showToast('Ngày cũ đang khóa — bấm "Chỉnh sửa" để mở khóa');
      return;
    }
    const raw = $('morningWeightInput').value.trim();
    if (raw === '') {
      upsertDayLog(state, selectedDate, (day) => ({ ...day, weight: null }));
      renderTodayScreen();
      showToast('Đã xóa cân nặng ngày này');
      return;
    }
    const val = Number(raw);
    if (Number.isNaN(val) || val < 20 || val > 300) {
      showToast('Vui lòng nhập cân nặng hợp lệ (20–300 kg)');
      return;
    }
    const rounded = Math.round(val * 10) / 10;
    upsertDayLog(state, selectedDate, (day) => ({ ...day, weight: rounded }));
    renderTodayScreen();
    showToast(`Đã lưu cân nặng ${rounded.toFixed(1)} kg`);
  };
  $('saveWeightBtn').addEventListener('click', saveMorningWeight);
  $('morningWeightInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveMorningWeight();
  });

  // TPBS toggle
  $('tpbsGrid').addEventListener('click', (e) => {
    if (isDateLocked(selectedDate)) return;
    const btn = e.target.closest('[data-toggle-tpbs]');
    if (!btn) return;
    const supId = btn.dataset.toggleTpbs;
    const supDef = SUPPLEMENT_DEFS.find((s) => s.id === supId);
    if (!supDef) return;

    let nextState = false;
    upsertDayLog(state, selectedDate, (day) => {
      const cur = day.supplements || {};
      nextState = !cur[supId];
      return {
        ...day,
        supplements: { ...cur, [supId]: nextState },
      };
    });
    renderTodayScreen();
    if (nextState) {
      showToast(supDef.kcal > 0 ? `Đã uống ${supDef.name} (+${supDef.kcal} kcal)` : `Đã uống ${supDef.name}`);
    } else {
      showToast(`Đã bỏ đánh dấu ${supDef.name}`);
    }
  });

  // Meals delegation (Add food, Delete item, Switch carb type, Quick add carb)
  $('mealsContainer').addEventListener('click', (e) => {
    const openBtn = e.target.closest('[data-open-meal]');
    if (openBtn) {
      openFoodModal(openBtn.dataset.openMeal);
      return;
    }

    const delBtn = e.target.closest('[data-del-meal]');
    if (delBtn) {
      const mealId = delBtn.dataset.delMeal;
      const itemId = delBtn.dataset.delId;
      upsertDayLog(state, selectedDate, (day) => ({
        ...day,
        meals: {
          ...day.meals,
          [mealId]: (day.meals[mealId] || []).filter((it) => it.id !== itemId),
        },
      }));
      renderTodayScreen();
      showToast('Đã xóa món');
      return;
    }

    const carbChip = e.target.closest('[data-select-carb]');
    if (carbChip) {
      state.preferences.preferredCarbId = carbChip.dataset.selectCarb;
      saveState(state);
      renderTodayScreen();
      return;
    }

    const quickCarbBtn = e.target.closest('[data-quick-carb-meal]');
    if (quickCarbBtn) {
      const mealId = quickCarbBtn.dataset.quickCarbMeal;
      const carbId = quickCarbBtn.dataset.quickCarbId;
      const grams = Number(quickCarbBtn.dataset.quickCarbGrams);
      const carb = CARB_SUGGESTION_OPTIONS.find((c) => c.id === carbId);
      if (carb && grams > 0) {
        addItemToMeal(mealId, carb, grams);
      }
    }
  });

  // Modal Add Food events
  $('closeFoodModalBtn').addEventListener('click', closeFoodModal);
  $('foodModalBackdrop').addEventListener('click', (e) => {
    if (e.target === $('foodModalBackdrop')) closeFoodModal();
  });
  $('foodSearchInput').addEventListener('input', (e) => {
    modalSearch = e.target.value;
    renderFoodPickerList();
  });
  $('foodCatChips').addEventListener('click', (e) => {
    if (modalLockedCategory) return;
    const chip = e.target.closest('[data-cat]');
    if (!chip) return;
    modalCategory = chip.dataset.cat;
    renderFoodModalCategories();
    renderFoodPickerList();
  });

  // Modal Quick Kcal (Ăn vặt) events
  $('closeQuickKcalModalBtn').addEventListener('click', closeQuickKcalModal);
  $('quickKcalModalBackdrop').addEventListener('click', (e) => {
    if (e.target === $('quickKcalModalBackdrop')) closeQuickKcalModal();
  });
  $('confirmQuickKcalBtn').addEventListener('click', confirmQuickKcalAdd);
  $('quickKcalAmount').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') confirmQuickKcalAdd();
  });
  $('foodPickerList').addEventListener('click', (e) => {
    const opt = e.target.closest('[data-pick-food]');
    if (!opt) return;
    const food = getAllFoods(state).find((f) => f.id === opt.dataset.pickFood);
    if (!food) return;
    modalSelectedFood = food;
    applySelectedFoodDefaultGrams();
    renderFoodPickerList();
  });
  $('quickGramsRow').addEventListener('click', (e) => {
    const chip = e.target.closest('.gram-chip');
    if (!chip) return;
    $('foodGramsInput').value = chip.dataset.grams;
    updateFoodKcalPreview();
  });
  $('prepSegmented').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-prep]');
    if (!btn) return;
    modalPrepState = btn.dataset.prep;
    renderPrepSwitch();
    updateFoodKcalPreview();
  });
  $('foodGramsInput').addEventListener('input', updateFoodKcalPreview);
  $('foodGramsInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') confirmAddFood();
  });
  $('confirmAddFoodBtn').addEventListener('click', confirmAddFood);

  // Weight range pills & history jump
  $('weightRangePills').addEventListener('click', (e) => {
    const pill = e.target.closest('[data-range]');
    if (!pill) return;
    weightRange = pill.dataset.range;
    renderWeightScreen();
  });
  $('weightHistoryList').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-jump-date]');
    if (!btn) return;
    selectedDate = btn.dataset.jumpDate;
    switchTab('today');
  });

  // Settings: Profile & Goals
  $('genderSegmented').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-gender]');
    if (!btn) return;
    document.querySelectorAll('#genderSegmented .seg-btn').forEach((b) => {
      b.classList.toggle('is-active', b === btn);
    });
    updateSettingsPreviews();
  });
  ['profileAge', 'profileHeight', 'profileActivity', 'goalKcal'].forEach((id) => {
    $(id).addEventListener('input', updateSettingsPreviews);
    $(id).addEventListener('change', updateSettingsPreviews);
  });

  $('saveProfileGoalsBtn').addEventListener('click', () => {
    const gender = document.querySelector('#genderSegmented .seg-btn.is-active')?.dataset.gender || 'male';
    const age = Math.max(10, Math.min(110, Math.round(Number($('profileAge').value) || 28)));
    const height = Math.max(100, Math.min(240, Number($('profileHeight').value) || 170));
    const activityFactor = Number($('profileActivity').value) || 1.375;
    const dailyKcal = Math.max(800, Math.min(6000, Math.round(Number($('goalKcal').value) || 2000)));

    state.profile = { gender, age, height, activityFactor };
    state.goals = { ...state.goals, dailyKcal };
    saveState(state);
    renderSettingsScreen();
    showToast('Đã lưu hồ sơ & mục tiêu');
  });

  // Settings: Theme segmented
  $('themeSegmented').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-theme-choice]');
    if (!btn) return;
    state.preferences.theme = btn.dataset.themeChoice;
    saveState(state);
    applyTheme(state.preferences.theme);
  });

  // Settings: Custom Foods
  $('addCustomFoodBtn').addEventListener('click', () => {
    const name = $('customFoodName').value.trim();
    const kcal = Number($('customFoodKcal').value);
    const p = Number($('customFoodP').value) || 0;
    const f = Number($('customFoodF').value) || 0;
    const c = Number($('customFoodC').value) || 0;
    if (!name || !kcal || kcal <= 0) {
      showToast('Nhập tên món và kcal/100g hợp lệ');
      return;
    }
    addCustomFood(state, { name, kcal, p, f, c });
    $('customFoodName').value = '';
    $('customFoodKcal').value = '';
    $('customFoodP').value = '';
    $('customFoodF').value = '';
    $('customFoodC').value = '';
    renderCustomFoodsList();
    showToast(`Đã thêm món "${name}"`);
  });

  $('customFoodList').addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-del-custom]');
    if (!delBtn) return;
    removeCustomFood(state, delBtn.dataset.delCustom);
    renderCustomFoodsList();
    showToast('Đã xóa món tự tạo');
  });

  // Settings: Google Sheets config & sync
  const saveSheetInputs = () => {
    const clientId = sanitizeClientId($('sheetClientId').value);
    const sheetId = extractSheetId($('sheetIdInput').value);
    state.sheets.clientId = clientId;
    state.sheets.sheetId = sheetId;
    $('sheetClientId').value = clientId;
    $('sheetIdInput').value = sheetId;
    saveState(state);
  };

  $('saveSheetConfigBtn').addEventListener('click', () => {
    saveSheetInputs();
    showToast('Đã lưu cấu hình Google Sheet');
  });

  const runSheetPush = async (btn, statusEl, fromSettings = false) => {
    if (fromSettings) saveSheetInputs();
    if (btn) btn.disabled = true;
    if (statusEl) statusEl.textContent = 'Đang kết nối Google Sheets và đẩy dữ liệu...';
    try {
      const { rowCount, inbodyCount } = await pushToSheet(state);
      state.sheets.lastSyncAt = new Date().toISOString();
      state.sheets.lastSyncAction = 'push';
      saveState(state);
      const msg = `Đã đẩy <strong>${rowCount} ngày</strong> (NhatKy) và <strong>${inbodyCount} lần đo</strong> (InBody) lên Sheet.`;
      if (statusEl) statusEl.innerHTML = msg;
      showToast(`Đã đẩy ${rowCount} ngày & ${inbodyCount} InBody`);
    } catch (err) {
      if (statusEl) statusEl.textContent = `Lỗi: ${err.message}`;
      showToast('Đồng bộ thất bại');
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  const runSheetPull = async (btn, statusEl, fromSettings = false) => {
    if (fromSettings) saveSheetInputs();
    if (btn) btn.disabled = true;
    if (statusEl) statusEl.textContent = 'Đang tải dữ liệu từ tab NhatKy & InBody...';
    try {
      const { remoteDays, remoteInBody } = await pullFromSheet(state);
      const mergedDays = mergeDaysFromRemote(state, remoteDays);
      const mergedIb = mergeInBodyFromRemote(state, remoteInBody);
      state.sheets.lastSyncAt = new Date().toISOString();
      state.sheets.lastSyncAction = 'pull';
      saveState(state);
      const msg = `Đã tải <strong>${mergedDays} ngày</strong> (NhatKy) và <strong>${mergedIb} lần đo</strong> (InBody) từ Sheet.`;
      if (statusEl) statusEl.innerHTML = msg;
      showToast(`Đã tải ${mergedDays} ngày & ${mergedIb} InBody`);
      renderTodayScreen();
      if (activeTab === 'inbody') renderInBodyScreen();
    } catch (err) {
      if (statusEl) statusEl.textContent = `Lỗi: ${err.message}`;
      showToast('Tải từ Sheet thất bại');
    } finally {
      if (btn) btn.disabled = false;
    }
  };

  $('pushSheetBtn').addEventListener('click', () => runSheetPush($('pushSheetBtn'), $('syncStatusBox'), true));
  $('pullSheetBtn').addEventListener('click', () => runSheetPull($('pullSheetBtn'), $('syncStatusBox'), true));

  // InBody chart metric switcher
  $('inbodyChartPills').addEventListener('click', (e) => {
    const pill = e.target.closest('[data-ib-metric]');
    if (!pill) return;
    inbodyChartMetric = pill.dataset.ibMetric;
    renderInBodyScreen();
  });

  // InBody form & sync events
  $('saveInBodyBtn').addEventListener('click', () => {
    const date = $('ibDate').value || toDateStr();
    const weight = Number($('ibWeight').value);
    if (!weight || weight < 20 || weight > 300) {
      showToast('Vui lòng nhập cân nặng hợp lệ');
      return;
    }
    const rec = upsertInBodyRecord(state, {
      date,
      weight,
      smm: $('ibSmm').value,
      bfm: $('ibBfm').value,
      pbf: $('ibPbf').value,
      bmr: $('ibBmr').value,
      whr: $('ibWhr').value,
      visceralFat: $('ibVisceral').value,
      score: $('ibScore').value,
      note: $('ibNote').value,
    });
    ['ibWeight', 'ibSmm', 'ibBfm', 'ibPbf', 'ibBmr', 'ibWhr', 'ibVisceral', 'ibScore', 'ibNote'].forEach((id) => {
      $(id).value = '';
    });
    renderInBodyScreen();
    showToast(`Đã lưu InBody ngày ${formatDateVi(rec.date)}`);
  });

  $('inbodyHistoryList').addEventListener('click', (e) => {
    const delBtn = e.target.closest('[data-del-inbody]');
    if (!delBtn) return;
    removeInBodyRecord(state, delBtn.dataset.delInbody);
    renderInBodyScreen();
    showToast('Đã xóa bản ghi InBody');
  });

  $('inbodyPushSheetBtn').addEventListener('click', () =>
    runSheetPush($('inbodyPushSheetBtn'), $('inbodySyncHint'), false)
  );
  $('inbodyPullSheetBtn').addEventListener('click', () =>
    runSheetPull($('inbodyPullSheetBtn'), $('inbodySyncHint'), false)
  );

  // Local JSON Backup
  $('exportJsonBtn').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `calotrack-backup-${toDateStr()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Đã xuất file sao lưu JSON');
  });

  $('importJsonBtn').addEventListener('click', () => $('importJsonFile').click());
  $('importJsonFile').addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || typeof parsed !== 'object' || !parsed.days) {
        throw new Error('File JSON không đúng định dạng CaloTrack.');
      }
      state = {
        ...state,
        ...parsed,
        profile: { ...state.profile, ...(parsed.profile || {}) },
        goals: { ...state.goals, ...(parsed.goals || {}) },
        preferences: { ...state.preferences, ...(parsed.preferences || {}) },
        sheets: { ...state.sheets, ...(parsed.sheets || {}) },
        customFoods: Array.isArray(parsed.customFoods) ? parsed.customFoods : state.customFoods,
        days: { ...state.days, ...(parsed.days || {}) },
      };
      saveState(state);
      applyTheme(state.preferences.theme);
      renderSettingsScreen();
      renderTodayScreen();
      showToast('Đã khôi phục dữ liệu từ JSON');
    } catch (err) {
      showToast(err.message || 'Lỗi đọc file JSON');
    } finally {
      e.target.value = '';
    }
  });

  // Online / Offline indicator
  const updateOnlineBadge = () => {
    const badge = $('offlineBadge');
    if (!badge) return;
    badge.textContent = navigator.onLine
      ? 'Offline-first • Đang trực tuyến'
      : 'Chế độ ngoại tuyến • Đã lưu cục bộ';
  };
  window.addEventListener('online', updateOnlineBadge);
  window.addEventListener('offline', updateOnlineBadge);
  updateOnlineBadge();

  // Theo dõi thay đổi dark mode hệ thống
  if (window.matchMedia) {
    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
      if (state.preferences.theme === 'system') applyTheme('system');
    });
  }

  // Co giãn modal vừa khít phía trên bàn phím ảo trên điện thoại
  if (window.visualViewport) {
    window.visualViewport.addEventListener('resize', syncVisualViewportHeight);
    window.visualViewport.addEventListener('scroll', syncVisualViewportHeight);
    syncVisualViewportHeight();
  }
}

// ==================== SERVICE WORKER & AUTO UPDATE ====================
let swRegistration = null;
let waitingWorker = null;
let refreshingOnUpdate = false;

function showUpdateBanner(worker) {
  waitingWorker = worker;
  const banner = $('updateBanner');
  if (banner) banner.hidden = false;
}

function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) return;

  const applyBtn = $('applyUpdateBtn');
  if (applyBtn) {
    applyBtn.addEventListener('click', () => {
      if (waitingWorker) {
        waitingWorker.postMessage({ type: 'SKIP_WAITING' });
      } else {
        window.location.reload();
      }
    });
  }

  const checkBtn = $('checkUpdateBtn');
  if (checkBtn) {
    checkBtn.addEventListener('click', async () => {
      if (!navigator.onLine) {
        showToast('Đang ngoại tuyến — cần kết nối mạng để kiểm tra');
        return;
      }
      if (!swRegistration) {
        showToast('Ứng dụng đang ở bản mới nhất');
        return;
      }
      checkBtn.disabled = true;
      try {
        await swRegistration.update();
        if (swRegistration.waiting) {
          showUpdateBanner(swRegistration.waiting);
          showToast('Đã tìm thấy bản cập nhật mới!');
        } else if (swRegistration.installing) {
          showToast('Đang tải bản cập nhật mới...');
        } else {
          showToast('Bạn đang dùng bản mới nhất');
        }
      } catch {
        showToast('Không thể kiểm tra cập nhật lúc này');
      } finally {
        checkBtn.disabled = false;
      }
    });
  }

  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (refreshingOnUpdate) return;
    refreshingOnUpdate = true;
    window.location.reload();
  });

  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js');
      swRegistration = reg;

      if (reg.waiting && navigator.serviceWorker.controller) {
        showUpdateBanner(reg.waiting);
      }

      reg.addEventListener('updatefound', () => {
        const newWorker = reg.installing;
        if (!newWorker) return;
        newWorker.addEventListener('statechange', () => {
          if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
            showUpdateBanner(newWorker);
          }
        });
      });
    } catch (err) {
      console.warn('Không thể đăng ký Service Worker:', err);
    }
  });
}

// ==================== INIT ====================
applyTheme(state.preferences.theme || 'system');
bindEvents();
renderTodayScreen();
registerServiceWorker();
