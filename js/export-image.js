// Xuất ảnh JPEG thống kê dinh dưỡng & thực đơn trong ngày bằng HTML5 Canvas (100% offline)

import {
  MEAL_DEFS,
  SUPPLEMENT_DEFS,
  calcItemMacros,
  calculateBMR,
  calculateMacroTargets,
  calculateMealTargets,
  calculateTDEE,
  sumDayMacros,
  sumMealMacros,
  sumSupplementsMacros,
} from './calc.js';

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fmtMacro(val) {
  const n = Number(val) || 0;
  return n >= 10 || Number.isInteger(n) ? String(Math.round(n)) : n.toFixed(1);
}

function truncateText(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let out = text;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

/**
 * Tạo ảnh JPEG thống kê ngày và tự động tải xuống.
 */
export async function exportDaySummaryJpeg({
  day,
  dateHeadline,
  state,
  foodMap,
  latestWeight,
  isDark = false,
}) {
  // Đảm bảo font Be Vietnam Pro đã sẵn sàng nếu đã tải
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // ignore
    }
  }

  const W = 1080;
  const PAD = 48;
  const INNER_W = W - PAD * 2;
  const FONT = '"Be Vietnam Pro", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif';

  const palette = isDark
    ? {
        bg: '#0a0e14',
        card: '#111720',
        cardAlt: '#17202c',
        border: '#222e3e',
        text: '#f1f5f9',
        muted: '#94a3b8',
        soft: '#64748b',
        primary: '#00a3eb',
        primarySoft: 'rgba(0, 163, 235, 0.14)',
        fat: '#f59e0b',
        carb: '#6366f1',
        danger: '#fb7185',
        track: '#1e2938',
      }
    : {
        bg: '#f5f7fa',
        card: '#ffffff',
        cardAlt: '#f8fafc',
        border: '#e4e9f0',
        text: '#0f172a',
        muted: '#526071',
        soft: '#7c8a9b',
        primary: '#0092d6',
        primarySoft: 'rgba(0, 146, 214, 0.11)',
        fat: '#d97706',
        carb: '#4f46e5',
        danger: '#e11d48',
        track: '#e4e9f0',
      };

  const targetKcal = Math.max(500, Number(state.goals.dailyKcal) || 2000);
  const waterTarget = Math.max(500, Number(state.goals.waterMl) || 2500);
  const dayMacros = sumDayMacros(day, foodMap);
  const macroTargets = calculateMacroTargets(targetKcal);
  const mealTargets = calculateMealTargets(targetKcal);
  const eatenKcal = dayMacros.kcal;
  const remainingKcal = targetKcal - eatenKcal;
  const tdee = latestWeight ? calculateTDEE(state.profile, latestWeight.weight) : null;
  const bmr = latestWeight ? calculateBMR(state.profile, latestWeight.weight) : null;

  // Chuẩn bị danh sách bữa có món ăn
  const activeMeals = MEAL_DEFS.map((meal) => {
    const items = day.meals?.[meal.id] || [];
    const macros = sumMealMacros(items, foodMap);
    return {
      meal,
      items,
      macros,
      target: mealTargets[meal.id] || 0,
    };
  }).filter((m) => m.items.length > 0);

  // Chuẩn bị TPBS đã uống
  const sups = day.supplements || {};
  const takenSups = SUPPLEMENT_DEFS.filter((s) => Boolean(sups[s.id]));
  const supMacros = sumSupplementsMacros(sups);
  const TPBS_H = takenSups.length > 0 ? 116 : 0;

  // Tính chiều cao động cho Canvas
  const HEADER_H = 148;
  const HERO_H = 420;
  const GAP = 26;
  const FOOTER_H = 74;

  let mealsTotalH = 0;
  if (activeMeals.length === 0) {
    mealsTotalH = 150;
  } else {
    activeMeals.forEach((m) => {
      // Header bữa (96) + từng món (74) + padding dưới (24)
      mealsTotalH += 96 + m.items.length * 74 + 24 + 20;
    });
  }

  const H = PAD + HEADER_H + GAP + HERO_H + (TPBS_H ? GAP + TPBS_H : 0) + GAP + 44 + mealsTotalH + FOOTER_H + PAD;

  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');

  // Nền chính
  ctx.fillStyle = palette.bg;
  ctx.fillRect(0, 0, W, H);

  let y = PAD;

  // ==================== 1. HEADER ====================
  roundRect(ctx, PAD, y, INNER_W, HEADER_H, 28);
  ctx.fillStyle = palette.card;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Badge thương hiệu
  roundRect(ctx, PAD + 28, y + 32, 84, 84, 22);
  ctx.fillStyle = palette.primary;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 42px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('CT', PAD + 70, y + 76);

  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = palette.text;
  ctx.font = `800 36px ${FONT}`;
  ctx.fillText('CaloTrack — Nhật ký dinh dưỡng', PAD + 132, y + 66);

  ctx.fillStyle = palette.muted;
  ctx.font = `600 24px ${FONT}`;
  const dateSub = `${dateHeadline.main} • ${dateHeadline.sub}`;
  ctx.fillText(dateSub, PAD + 132, y + 106);

  // Thông tin nhanh góc phải (Cân nặng)
  ctx.textAlign = 'right';
  const weightText = day.weight !== null ? `${day.weight.toFixed(1)} kg` : latestWeight ? `${latestWeight.weight.toFixed(1)} kg` : '-- kg';
  ctx.fillStyle = palette.text;
  ctx.font = `700 26px ${FONT}`;
  ctx.fillText(weightText, W - PAD - 28, y + 84);

  y += HEADER_H + GAP;

  // ==================== 2. HERO CALO + MACRO + TDEE ====================
  roundRect(ctx, PAD, y, INNER_W, HERO_H, 28);
  ctx.fillStyle = palette.card;
  ctx.fill();
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Vòng tròn Calo bên trái
  const ringCx = PAD + 136;
  const ringCy = y + 126;
  const ringR = 86;
  const pctRatio = Math.min(1, Math.max(0, eatenKcal / targetKcal));

  ctx.beginPath();
  ctx.arc(ringCx, ringCy, ringR, 0, Math.PI * 2);
  ctx.strokeStyle = palette.track;
  ctx.lineWidth = 18;
  ctx.stroke();

  if (pctRatio > 0) {
    ctx.beginPath();
    ctx.arc(ringCx, ringCy, ringR, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pctRatio);
    ctx.strokeStyle = remainingKcal < 0 ? palette.danger : palette.primary;
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = remainingKcal < 0 ? palette.danger : palette.text;
  ctx.font = `800 38px ${FONT}`;
  ctx.fillText(
    remainingKcal >= 0 ? remainingKcal.toLocaleString('vi-VN') : `+${Math.abs(remainingKcal).toLocaleString('vi-VN')}`,
    ringCx,
    ringCy - 10
  );
  ctx.fillStyle = palette.muted;
  ctx.font = `600 18px ${FONT}`;
  ctx.fillText(remainingKcal >= 0 ? 'kcal còn lại' : 'kcal vượt', ringCx, ringCy + 24);

  // Các chỉ số Calo & TDEE bên phải vòng tròn
  const statX = PAD + 264;
  const statW = INNER_W - 292;
  ctx.textBaseline = 'alphabetic';

  const drawStatLine = (label, value, lineY, valueColor = palette.text) => {
    ctx.textAlign = 'left';
    ctx.fillStyle = palette.muted;
    ctx.font = `600 22px ${FONT}`;
    ctx.fillText(label, statX, lineY);
    ctx.textAlign = 'right';
    ctx.fillStyle = valueColor;
    ctx.font = `700 24px ${FONT}`;
    ctx.fillText(value, statX + statW, lineY);
  };

  drawStatLine('Mục tiêu calo', `${targetKcal.toLocaleString('vi-VN')} kcal`, y + 66);
  drawStatLine('Đã nạp hôm nay', `${eatenKcal.toLocaleString('vi-VN')} kcal (${Math.round((eatenKcal / targetKcal) * 100)}%)`, y + 108, palette.primary);

  if (tdee !== null) {
    drawStatLine('TDEE ước tính', `${tdee.toLocaleString('vi-VN')} kcal (BMR ${bmr})`, y + 150);
    const deficit = tdee - eatenKcal;
    drawStatLine(
      deficit >= 0 ? 'Thâm hụt hôm nay' : 'Dư calo hôm nay',
      deficit >= 0 ? `-${deficit.toLocaleString('vi-VN')} kcal` : `+${Math.abs(deficit).toLocaleString('vi-VN')} kcal`,
      y + 192,
      deficit >= 0 ? palette.primary : palette.danger
    );
  } else {
    drawStatLine('TDEE ước tính', '-- kcal', y + 150, palette.soft);
    drawStatLine('Thâm hụt hôm nay', '-- kcal', y + 192, palette.soft);
  }

  // Đường ngăn cách trước Macro
  ctx.beginPath();
  ctx.moveTo(PAD + 28, y + 232);
  ctx.lineTo(W - PAD - 28, y + 232);
  ctx.strokeStyle = palette.border;
  ctx.lineWidth = 2;
  ctx.stroke();

  // 3 thẻ Macro: Protein, Chất béo, Tinh bột
  const macroY = y + 256;
  const macroGap = 18;
  const macroW = (INNER_W - 56 - macroGap * 2) / 3;
  const macroH = 136;

  const pPct = Math.round(((dayMacros.p * 4) / targetKcal) * 100);
  const fPct = Math.round(((dayMacros.f * 9) / targetKcal) * 100);
  const cPct = Math.round(((dayMacros.c * 4) / targetKcal) * 100);

  const macroCards = [
    {
      title: 'Protein',
      pct: `${pPct}%`,
      val: `${Math.round(dayMacros.p)}g`,
      target: `/ ${macroTargets.proteinMin}–${macroTargets.proteinMax}g (25–35%)`,
      ratio: Math.min(1, dayMacros.p / Math.max(1, macroTargets.proteinMax)),
      color: palette.primary,
    },
    {
      title: 'Chất béo',
      pct: `${fPct}%`,
      val: `${Math.round(dayMacros.f)}g`,
      target: `/ ~${macroTargets.fatTarget}g (20%)`,
      ratio: Math.min(1, dayMacros.f / Math.max(1, macroTargets.fatTarget)),
      color: dayMacros.f > macroTargets.fatTarget * 1.15 ? palette.danger : palette.fat,
    },
    {
      title: 'Tinh bột',
      pct: `${cPct}%`,
      val: `${Math.round(dayMacros.c)}g`,
      target: `/ ~${macroTargets.carbTarget}g (còn lại)`,
      ratio: Math.min(1, dayMacros.c / Math.max(1, macroTargets.carbMax)),
      color: palette.carb,
    },
  ];

  macroCards.forEach((mc, idx) => {
    const mx = PAD + 28 + idx * (macroW + macroGap);
    roundRect(ctx, mx, macroY, macroW, macroH, 18);
    ctx.fillStyle = palette.cardAlt;
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = palette.text;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText(mc.title, mx + 18, macroY + 34);

    ctx.textAlign = 'right';
    ctx.fillStyle = mc.color;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText(mc.pct, mx + macroW - 18, macroY + 34);

    ctx.textAlign = 'left';
    ctx.fillStyle = palette.text;
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(mc.val, mx + 18, macroY + 74);

    // Thanh tiến độ
    const barX = mx + 18;
    const barY = macroY + 90;
    const barW = macroW - 36;
    roundRect(ctx, barX, barY, barW, 10, 5);
    ctx.fillStyle = palette.track;
    ctx.fill();

    if (mc.ratio > 0) {
      roundRect(ctx, barX, barY, Math.max(10, barW * mc.ratio), 10, 5);
      ctx.fillStyle = mc.color;
      ctx.fill();
    }

    ctx.fillStyle = palette.soft;
    ctx.font = `600 16px ${FONT}`;
    ctx.fillText(mc.target, mx + 18, macroY + 122);
  });

  y += HERO_H + GAP;

  // ==================== 2.5 TPBS (NẾU CÓ UỐNG) ====================
  if (TPBS_H > 0) {
    roundRect(ctx, PAD, y, INNER_W, TPBS_H, 24);
    ctx.fillStyle = palette.card;
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'left';
    ctx.fillStyle = palette.text;
    ctx.font = `800 26px ${FONT}`;
    ctx.fillText(`TPBS (${takenSups.length}/${SUPPLEMENT_DEFS.length} đã uống)`, PAD + 26, y + 46);

    ctx.textAlign = 'right';
    ctx.fillStyle = palette.primary;
    ctx.font = `700 22px ${FONT}`;
    ctx.fillText(
      supMacros.kcal > 0
        ? `+${supMacros.kcal} kcal (F ${fmtMacro(supMacros.f)}g · C ${fmtMacro(supMacros.c)}g)`
        : '0 kcal',
      W - PAD - 26,
      y + 46
    );

    ctx.textAlign = 'left';
    ctx.fillStyle = palette.muted;
    ctx.font = `600 19px ${FONT}`;
    const sangStr = SUPPLEMENT_DEFS.filter((s) => s.period === 'sang')
      .map((s) => `${s.name} ${sups[s.id] ? '✓' : '○'}`)
      .join(' · ');
    const toiStr = SUPPLEMENT_DEFS.filter((s) => s.period === 'toi')
      .map((s) => `${s.name} ${sups[s.id] ? '✓' : '○'}`)
      .join(' · ');
    ctx.fillText(`Sáng: ${sangStr}   |   Tối: ${toiStr}`, PAD + 26, y + 88);

    y += TPBS_H + GAP;
  }

  // ==================== 3. CHI TIẾT THỰC ĐƠN ĐÃ ĂN ====================
  ctx.textAlign = 'left';
  ctx.fillStyle = palette.muted;
  ctx.font = `700 22px ${FONT}`;
  ctx.fillText('CHI TIẾT THỰC ĐƠN TRONG NGÀY', PAD + 8, y + 26);
  y += 44;

  if (activeMeals.length === 0) {
    roundRect(ctx, PAD, y, INNER_W, 120, 24);
    ctx.fillStyle = palette.card;
    ctx.fill();
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = palette.soft;
    ctx.font = `600 24px ${FONT}`;
    ctx.fillText('Chưa ghi nhận món ăn nào trong ngày này.', W / 2, y + 68);
    y += 150;
  } else {
    activeMeals.forEach(({ meal, items, macros, target }) => {
      const cardH = 96 + items.length * 74 + 24;
      roundRect(ctx, PAD, y, INNER_W, cardH, 24);
      ctx.fillStyle = palette.card;
      ctx.fill();
      ctx.strokeStyle = palette.border;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Header bữa
      ctx.textAlign = 'left';
      ctx.fillStyle = palette.text;
      ctx.font = `800 28px ${FONT}`;
      ctx.fillText(meal.name, PAD + 26, y + 48);

      ctx.fillStyle = palette.muted;
      ctx.font = `600 19px ${FONT}`;
      ctx.fillText(
        `P ${fmtMacro(macros.p)}g  •  F ${fmtMacro(macros.f)}g  •  C ${fmtMacro(macros.c)}g`,
        PAD + 26,
        y + 78
      );

      ctx.textAlign = 'right';
      ctx.fillStyle = !meal.isQuickKcal && macros.kcal > target ? palette.danger : palette.primary;
      ctx.font = `800 26px ${FONT}`;
      const mealKcalLabel = meal.isQuickKcal
        ? `${macros.kcal} kcal`
        : `${macros.kcal} / ${target} kcal`;
      ctx.fillText(mealKcalLabel, W - PAD - 26, y + 54);

      // Danh sách món
      let iy = y + 96;
      items.forEach((it) => {
        const fb = it.foodId ? foodMap.get(it.foodId) : null;
        const m = calcItemMacros(it, fb);
        const hasAnyMacro = m.p > 0 || m.f > 0 || m.c > 0;
        const metaText = it.isDirect
          ? hasAnyMacro
            ? `Nhập nhanh • P ${fmtMacro(m.p)}g · F ${fmtMacro(m.f)}g · C ${fmtMacro(m.c)}g`
            : 'Nhập nhanh calo'
          : `${it.grams}g • P ${fmtMacro(m.p)}g · F ${fmtMacro(m.f)}g · C ${fmtMacro(m.c)}g`;

        roundRect(ctx, PAD + 22, iy, INNER_W - 44, 62, 14);
        ctx.fillStyle = palette.cardAlt;
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.fillStyle = palette.text;
        ctx.font = `700 22px ${FONT}`;
        ctx.fillText(truncateText(ctx, it.name, INNER_W - 240), PAD + 38, iy + 28);

        ctx.fillStyle = palette.muted;
        ctx.font = `500 17px ${FONT}`;
        ctx.fillText(metaText, PAD + 38, iy + 52);

        ctx.textAlign = 'right';
        ctx.fillStyle = palette.text;
        ctx.font = `700 22px ${FONT}`;
        ctx.fillText(`${m.kcal} kcal`, W - PAD - 38, iy + 39);

        iy += 74;
      });

      y += cardH + 20;
    });
  }

  // ==================== 4. FOOTER ====================
  const nowStr = new Date().toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = palette.soft;
  ctx.font = `600 19px ${FONT}`;
  ctx.fillText(`CaloTrack • Xuất lúc ${nowStr}`, W / 2, y + 40);

  // Xuất JPEG chất lượng cao & tải xuống
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error('Không thể tạo ảnh JPEG'));
          return;
        }
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `calotrack-${day.date}.jpg`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 4000);
        resolve(true);
      },
      'image/jpeg',
      0.92
    );
  });
}
