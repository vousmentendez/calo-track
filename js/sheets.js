// Đồng bộ Google Sheet bằng Google Identity Services (OAuth Token Client) + Sheets API v4

import { MEAL_DEFS, sumDayMacros, sumMealKcal } from './calc.js';
import { createEmptyDay, getAllFoods, getInBodyRecords, hasDayData } from './storage.js';

const SHEET_TAB = 'NhatKy';
const INBODY_TAB = 'InBody';
const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets';
const API_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

const HEADER_ROW = [
  'Ngay',
  'CanNang',
  'Nuoc_ml',
  'Tong_kcal',
  'Protein_g',
  'Fat_g',
  'Carb_g',
  'Sang_kcal',
  'Trua_kcal',
  'PhuChieu_kcal',
  'Toi_kcal',
  'HoaQua_kcal',
  'AnVat_kcal',
  'DuLieu_JSON',
];

const INBODY_HEADER_ROW = [
  'Ngay',
  'CanNang_kg',
  'CoXuong_SMM_kg',
  'Mo_BFM_kg',
  'PhanTramMo_PBF',
  'BMR_kcal',
  'MoNoiTang',
  'DiemInBody',
  'GhiChu',
  'DuLieu_JSON',
];

let tokenClient = null;
let cachedClientId = '';
let accessToken = null;
let tokenExpiresAt = 0;

/**
 * Chuẩn hóa Google OAuth Client ID (tự loại bỏ https:// hoặc dấu / thừa nếu lỡ dán kèm).
 */
export function sanitizeClientId(input = '') {
  return String(input)
    .trim()
    .replace(/^https?:\/\//i, '')
    .replace(/\/+$/, '');
}

/**
 * Trích xuất Sheet ID từ chuỗi ID thuần hoặc URL Google Sheets.
 */
export function extractSheetId(input = '') {
  const trimmed = String(input).trim();
  if (!trimmed) return '';
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  return match ? match[1] : trimmed;
}

/**
 * Xin OAuth access token bằng Google Identity Services.
 */
function requestAccessToken(clientId, forceConsent = false) {
  return new Promise((resolve, reject) => {
    if (!navigator.onLine) {
      reject(new Error('Bạn đang ngoại tuyến. Hãy kết nối mạng để đồng bộ Google Sheet.'));
      return;
    }
    if (!window.google?.accounts?.oauth2) {
      reject(new Error('Chưa tải được Google Identity Services. Kiểm tra kết nối mạng và tải lại trang.'));
      return;
    }
    if (!clientId) {
      reject(new Error('Vui lòng nhập Google OAuth Client ID trong Cài đặt.'));
      return;
    }

    // Dùng lại token còn hạn nếu cùng Client ID
    if (!forceConsent && accessToken && cachedClientId === clientId && Date.now() < tokenExpiresAt - 60_000) {
      resolve(accessToken);
      return;
    }

    const callback = (resp) => {
      if (resp.error) {
        reject(new Error(`Lỗi đăng nhập Google: ${resp.error_description || resp.error}`));
        return;
      }
      accessToken = resp.access_token;
      const expiresIn = Number(resp.expires_in) || 3500;
      tokenExpiresAt = Date.now() + expiresIn * 1000;
      resolve(accessToken);
    };

    if (!tokenClient || cachedClientId !== clientId) {
      cachedClientId = clientId;
      tokenClient = window.google.accounts.oauth2.initTokenClient({
        client_id: clientId,
        scope: SHEETS_SCOPE,
        callback,
      });
    } else {
      tokenClient.callback = callback;
    }

    tokenClient.requestAccessToken({ prompt: forceConsent ? 'consent' : '' });
  });
}

async function sheetsFetch(url, token, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (!res.ok) {
    let detail = `HTTP ${res.status}`;
    try {
      const errJson = await res.json();
      if (errJson?.error?.message) detail = errJson.error.message;
    } catch {
      // ignore json parse failure
    }
    const err = new Error(detail);
    err.status = res.status;
    throw err;
  }

  return res.json();
}

/**
 * Đảm bảo các tab cần thiết ("NhatKy", "InBody") tồn tại; nếu chưa có thì tự động tạo.
 */
async function ensureSheetTabs(sheetId, token, tabNames = [SHEET_TAB, INBODY_TAB]) {
  const metaUrl = `${API_BASE}/${encodeURIComponent(sheetId)}?fields=sheets.properties.title`;
  const meta = await sheetsFetch(metaUrl, token);
  const existing = new Set((meta.sheets || []).map((s) => s?.properties?.title));
  const missing = tabNames.filter((name) => !existing.has(name));

  if (missing.length > 0) {
    const batchUrl = `${API_BASE}/${encodeURIComponent(sheetId)}:batchUpdate`;
    await sheetsFetch(batchUrl, token, {
      method: 'POST',
      body: JSON.stringify({
        requests: missing.map((title) => ({
          addSheet: {
            properties: {
              title,
              gridProperties: { frozenRowCount: 1 },
            },
          },
        })),
      }),
    });
  }
}

function inBodyToRow(rec) {
  return [
    rec.date,
    rec.weight ?? '',
    rec.smm ?? '',
    rec.bfm ?? '',
    rec.pbf ?? '',
    rec.bmr ?? '',
    rec.visceralFat ?? '',
    rec.score ?? '',
    rec.note || '',
    JSON.stringify(rec),
  ];
}

/**
 * Chuyển đổi 1 ngày thành 1 dòng 14 cột (có Protein_g, Fat_g, Carb_g, AnVat_kcal) cho tab NhatKy.
 */
function dayToRow(dayLog, foodMap) {
  const sang = sumMealKcal(dayLog.meals?.sang || []);
  const trua = sumMealKcal(dayLog.meals?.trua || []);
  const phuChieu = sumMealKcal(dayLog.meals?.phuChieu || []);
  const toi = sumMealKcal(dayLog.meals?.toi || []);
  const hoaQua = sumMealKcal(dayLog.meals?.hoaQua || []);
  const anVat = sumMealKcal(dayLog.meals?.anVat || []);
  const macros = sumDayMacros(dayLog, foodMap);

  return [
    dayLog.date,
    dayLog.weight !== null && dayLog.weight !== undefined ? Number(dayLog.weight) : '',
    Number(dayLog.waterMl) || 0,
    macros.kcal,
    macros.p,
    macros.f,
    macros.c,
    sang,
    trua,
    phuChieu,
    toi,
    hoaQua,
    anVat,
    JSON.stringify(dayLog),
  ];
}

/**
 * Đẩy toàn bộ dữ liệu nhật ký local lên tab "NhatKy".
 */
export async function pushToSheet(state) {
  const clientId = sanitizeClientId(state.sheets?.clientId || '');
  const sheetId = extractSheetId(state.sheets?.sheetId || '');
  if (!sheetId) {
    throw new Error('Vui lòng nhập Google Sheet ID trong Cài đặt.');
  }

  let token = await requestAccessToken(clientId);

  const runPush = async (tok) => {
    await ensureSheetTabs(sheetId, tok, [SHEET_TAB, INBODY_TAB]);

    const foodMap = new Map(getAllFoods(state).map((f) => [f.id, f]));
    const days = Object.values(state.days || {})
      .filter((d) => hasDayData(d))
      .sort((a, b) => a.date.localeCompare(b.date));

    const values = [HEADER_ROW, ...days.map((d) => dayToRow(d, foodMap))];

    // 1. Đẩy tab NhatKy
    const clearUrl = `${API_BASE}/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(`${SHEET_TAB}!A:N`)}:clear`;
    await sheetsFetch(clearUrl, tok, { method: 'POST', body: '{}' });

    const range = `${SHEET_TAB}!A1:N${values.length}`;
    const updateUrl = `${API_BASE}/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(range)}?valueInputOption=RAW`;
    await sheetsFetch(updateUrl, tok, {
      method: 'PUT',
      body: JSON.stringify({ range, majorDimension: 'ROWS', values }),
    });

    // 2. Đẩy tab InBody
    const inbodyList = getInBodyRecords(state);
    const inbodyValues = [INBODY_HEADER_ROW, ...inbodyList.map(inBodyToRow)];
    const clearInbodyUrl = `${API_BASE}/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(`${INBODY_TAB}!A:J`)}:clear`;
    await sheetsFetch(clearInbodyUrl, tok, { method: 'POST', body: '{}' });

    const inbodyRange = `${INBODY_TAB}!A1:J${inbodyValues.length}`;
    const updateInbodyUrl = `${API_BASE}/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(inbodyRange)}?valueInputOption=RAW`;
    await sheetsFetch(updateInbodyUrl, tok, {
      method: 'PUT',
      body: JSON.stringify({ range: inbodyRange, majorDimension: 'ROWS', values: inbodyValues }),
    });

    return { rowCount: days.length, inbodyCount: inbodyList.length };
  };

  try {
    return await runPush(token);
  } catch (err) {
    if (err.status === 401) {
      accessToken = null;
      token = await requestAccessToken(clientId, true);
      return await runPush(token);
    }
    throw err;
  }
}

/**
 * Tải dữ liệu từ tab "NhatKy" về để khôi phục.
 */
export async function pullFromSheet(state) {
  const clientId = sanitizeClientId(state.sheets?.clientId || '');
  const sheetId = extractSheetId(state.sheets?.sheetId || '');
  if (!sheetId) {
    throw new Error('Vui lòng nhập Google Sheet ID trong Cài đặt.');
  }

  let token = await requestAccessToken(clientId);

  const runPull = async (tok) => {
    await ensureSheetTabs(sheetId, tok, [SHEET_TAB, INBODY_TAB]);

    // 1. Tải tab NhatKy
    const range = `${SHEET_TAB}!A2:N`;
    const getUrl = `${API_BASE}/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(range)}`;
    const data = await sheetsFetch(getUrl, tok);
    const rows = Array.isArray(data.values) ? data.values : [];

    const remoteDays = [];
    for (const row of rows) {
      const dateStr = String(row[0] || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue;

      // Hỗ trợ cả định dạng mới (cột N / index 13) và các định dạng cũ (index 12, 9)
      const jsonCol = row[13] || row[12] || row[9];
      if (jsonCol) {
        try {
          const parsed = JSON.parse(jsonCol);
          if (parsed && typeof parsed === 'object') {
            parsed.date = dateStr;
            remoteDays.push(parsed);
            continue;
          }
        } catch {
          // fallback đọc từ các cột phẳng
        }
      }

      const fallback = createEmptyDay(dateStr);
      const weightNum = Number(row[1]);
      fallback.weight = !Number.isNaN(weightNum) && weightNum > 0 ? weightNum : null;
      fallback.waterMl = Number(row[2]) || 0;
      MEAL_DEFS.forEach((m) => {
        fallback.meals[m.id] = [];
      });
      remoteDays.push(fallback);
    }

    // 2. Tải tab InBody
    const inbodyRange = `${INBODY_TAB}!A2:J`;
    const getInbodyUrl = `${API_BASE}/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(inbodyRange)}`;
    const inbodyData = await sheetsFetch(getInbodyUrl, tok);
    const inbodyRows = Array.isArray(inbodyData.values) ? inbodyData.values : [];

    const remoteInBody = [];
    for (const row of inbodyRows) {
      const dateStr = String(row[0] || '').trim();
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) continue;
      if (row[9]) {
        try {
          const parsed = JSON.parse(row[9]);
          if (parsed && typeof parsed === 'object') {
            parsed.date = dateStr;
            remoteInBody.push(parsed);
            continue;
          }
        } catch {
          // fallback
        }
      }
      remoteInBody.push({
        id: `inbody-${dateStr}`,
        date: dateStr,
        weight: row[1] ? Number(row[1]) : null,
        smm: row[2] ? Number(row[2]) : null,
        bfm: row[3] ? Number(row[3]) : null,
        pbf: row[4] ? Number(row[4]) : null,
        bmr: row[5] ? Math.round(Number(row[5])) : null,
        visceralFat: row[6] ? Number(row[6]) : null,
        score: row[7] ? Math.round(Number(row[7])) : null,
        note: row[8] ? String(row[8]) : '',
      });
    }

    return { remoteDays, remoteInBody };
  };

  try {
    return await runPull(token);
  } catch (err) {
    if (err.status === 401) {
      accessToken = null;
      token = await requestAccessToken(clientId, true);
      return await runPull(token);
    }
    throw err;
  }
}
