// Đồ họa trực quan InBody (Score Gauge, Dáng C-I-D, Cấu trúc Cơ-Mỡ, Biểu đồ xu hướng & Nhận xét tự động)

function formatDateVi(dateStr) {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

function formatShortDate(dateStr) {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y.slice(2)}`;
}

/**
 * Tính % so với mức chuẩn (100%) theo chiều cao & giới tính để vẽ biểu đồ C-I-D chuẩn InBody.
 */
function calcCidMetrics(record, profile) {
  const hM = Math.max(1.2, (Number(profile?.height) || 170) / 100);
  const isFemale = profile?.gender === 'female';
  const stdWeight = (isFemale ? 21 : 22) * hM * hM;
  const stdSmm = stdWeight * (isFemale ? 0.36 : 0.45);
  const stdBfm = stdWeight * (isFemale ? 0.23 : 0.15);

  const wPct = record.weight ? Math.round((record.weight / stdWeight) * 100) : null;
  const smmPct = record.smm ? Math.round((record.smm / stdSmm) * 100) : null;
  const bfmPct = record.bfm ? Math.round((record.bfm / stdBfm) * 100) : null;

  let shape = 'I';
  let shapeTitle = 'Dáng chữ I — Cân đối';
  let shapeDesc = 'Cân nặng, cơ xương và mỡ tương đối đồng đều nhau. Phù hợp để tăng cơ nạc và siết mỡ nhẹ.';
  let shapeColor = 'var(--primary-text)';

  if (smmPct !== null && bfmPct !== null && wPct !== null) {
    if (bfmPct >= smmPct + 20) {
      shape = 'C';
      shapeTitle = 'Dáng chữ C — Mỡ cao hơn cơ';
      shapeDesc = 'Thanh Mỡ (BFM) dài hơn thanh Cơ (SMM). Ưu tiên giữ thâm hụt calo vừa phải + nạp đủ đạm (1,6–2g/kg) và tập tạ đều để chuyển dần sang dáng I → D.';
      shapeColor = 'var(--carb)';
    } else if (smmPct >= wPct + 5 && smmPct >= bfmPct + 15) {
      shape = 'D';
      shapeTitle = 'Dáng chữ D — Lý tưởng (Vận động viên)';
      shapeDesc = 'Cơ xương vượt trội so với cân nặng và mỡ! Duy trì tập kháng lực và dinh dưỡng hiện tại để giữ phong độ.';
      shapeColor = 'var(--primary-text)';
    }
  }

  return { wPct, smmPct, bfmPct, shape, shapeTitle, shapeDesc, shapeColor };
}

/**
 * Vẽ SVG Score Gauge (nửa vòng tròn / vòng tròn điểm InBody).
 */
function renderScoreGaugeSvg(score) {
  const hasScore = score !== null && score !== undefined && !Number.isNaN(Number(score));
  const val = hasScore ? Math.max(0, Math.min(100, Number(score))) : 0;
  const r = 42;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - val / 100);
  const strokeColor = val >= 80 ? 'var(--primary)' : val >= 70 ? 'var(--water)' : 'var(--carb)';

  return `
    <div class="ib-gauge">
      <svg viewBox="0 0 100 100" class="ib-gauge-svg" aria-hidden="true">
        <circle cx="50" cy="50" r="${r}" class="ib-gauge-track" />
        ${hasScore ? `<circle cx="50" cy="50" r="${r}" class="ib-gauge-fill" stroke="${strokeColor}" stroke-dasharray="${circ.toFixed(1)}" stroke-dashoffset="${offset.toFixed(1)}" />` : ''}
      </svg>
      <div class="ib-gauge-center">
        <strong>${hasScore ? val : '--'}</strong>
        <span>/ 100 điểm</span>
      </div>
    </div>
  `;
}

/**
 * Vẽ biểu đồ thanh ngang C-I-D (Weight / SMM / BFM) bằng HTML+SVG.
 */
function renderCidBarsHtml(record, cid) {
  const rows = [
    { label: 'Cân nặng', val: record.weight ? `${record.weight.toFixed(1)} kg` : '--', pct: cid.wPct, min: 55, max: 185, normStart: 85, normEnd: 115, color: 'var(--water)' },
    { label: 'Cơ xương (SMM)', val: record.smm ? `${record.smm.toFixed(1)} kg` : '--', pct: cid.smmPct, min: 70, max: 150, normStart: 90, normEnd: 110, color: 'var(--primary)' },
    { label: 'Khối mỡ (BFM)', val: record.bfm ? `${record.bfm.toFixed(1)} kg` : '--', pct: cid.bfmPct, min: 40, max: 260, normStart: 80, normEnd: 160, color: 'var(--carb)' },
  ];

  const barHtml = rows
    .map((row) => {
      const ratio = row.pct !== null ? Math.max(4, Math.min(100, ((row.pct - row.min) / (row.max - row.min)) * 100)) : 0;
      const nStart = Math.max(0, ((row.normStart - row.min) / (row.max - row.min)) * 100);
      const nWidth = Math.max(8, ((row.normEnd - row.normStart) / (row.max - row.min)) * 100);
      const status =
        row.pct === null
          ? ''
          : row.pct < row.normStart
            ? 'Thấp'
            : row.pct <= row.normEnd
              ? 'Chuẩn'
              : 'Cao';
      return `
        <div class="cid-row">
          <div class="cid-row-top">
            <span class="cid-label">${row.label}</span>
            <span class="cid-val"><strong>${row.val}</strong> ${row.pct !== null ? `<em>(${row.pct}% • ${status})</em>` : ''}</span>
          </div>
          <div class="cid-track">
            <div class="cid-norm-zone" style="left:${nStart.toFixed(1)}%; width:${nWidth.toFixed(1)}%;"></div>
            <div class="cid-fill" style="width:${ratio.toFixed(1)}%; background:${row.color};"></div>
          </div>
        </div>
      `;
    })
    .join('');

  return `
    <div class="cid-box">
      <div class="cid-header">
        <span class="cid-shape-pill" style="color:${cid.shapeColor};">Dáng ${cid.shape}</span>
        <strong>${cid.shapeTitle}</strong>
      </div>
      ${barHtml}
      <div class="cid-legend">
        <span>Thấp (Under)</span>
        <span>Vùng chuẩn (Normal)</span>
        <span>Cao (Over)</span>
      </div>
      <p class="cid-desc">${cid.shapeDesc}</p>
    </div>
  `;
}

/**
 * Sinh danh sách nhận xét cá nhân hóa từ lần đo gần nhất và so sánh với lần đo trước.
 */
function buildInsights(latest, prev, profile, goals) {
  const notes = [];
  const isFemale = profile?.gender === 'female';

  // 1. Tỷ lệ mỡ cơ thể (PBF)
  if (latest.pbf !== null) {
    const pbf = latest.pbf;
    if (!isFemale) {
      if (pbf > 25) {
        notes.push({ tone: 'warn', text: `<strong>% Mỡ (${pbf.toFixed(1)}%) đang ở mức cao</strong> (chuẩn nam: 10–20%). Mục tiêu hợp lý là giảm dần xuống dưới 20% để giảm mỡ nội tạng và lộ nét cơ.` });
      } else if (pbf > 20) {
        notes.push({ tone: 'info', text: `<strong>% Mỡ (${pbf.toFixed(1)}%) hơi cao nhẹ</strong> (chuẩn nam: 10–20%). Chỉ cần duy trì thâm hụt calo đều là sớm vào vùng chuẩn.` });
      } else {
        notes.push({ tone: 'good', text: `<strong>% Mỡ (${pbf.toFixed(1)}%) nằm trong vùng chuẩn nam giới</strong> (10–20%).` });
      }
    } else {
      if (pbf > 32) {
        notes.push({ tone: 'warn', text: `<strong>% Mỡ (${pbf.toFixed(1)}%) ở mức cao</strong> (chuẩn nữ: 18–28%). Ưu tiên giảm mỡ từ từ kèm tập kháng lực.` });
      } else {
        notes.push({ tone: 'good', text: `<strong>% Mỡ (${pbf.toFixed(1)}%) khá tốt</strong> (chuẩn nữ: 18–28%).` });
      }
    }
  }

  // 2. Mỡ nội tạng & WHR
  if (latest.visceralFat !== null) {
    if (latest.visceralFat >= 10) {
      notes.push({ tone: 'warn', text: `<strong>Mỡ nội tạng Level ${latest.visceralFat}</strong> (vượt ngưỡng an toàn ≤ 9). Cần ưu tiên giảm mỡ bụng, hạn chế đường đơn và tăng đi bộ/cardio.` });
    } else {
      notes.push({ tone: 'good', text: `<strong>Mỡ nội tạng Level ${latest.visceralFat}</strong> — đang trong ngưỡng an toàn (≤ 9), giảm mỡ thêm sẽ đưa về mức tối ưu (4–6).` });
    }
  }
  if (latest.whr !== null) {
    const whrLimit = isFemale ? 0.85 : 0.9;
    if (latest.whr > whrLimit) {
      notes.push({ tone: 'info', text: `<strong>Tỷ lệ Eo/Hông WHR = ${latest.whr.toFixed(2)}</strong> (hơi vượt chuẩn ≤ ${whrLimit.toFixed(2)}) — mỡ tập trung chủ yếu ở vùng bụng/thân trên.` });
    }
  }

  // 3. So sánh với lần đo trước
  if (prev) {
    const dw = latest.weight !== null && prev.weight !== null ? Number((latest.weight - prev.weight).toFixed(1)) : null;
    const dSmm = latest.smm !== null && prev.smm !== null ? Number((latest.smm - prev.smm).toFixed(1)) : null;
    const dPbf = latest.pbf !== null && prev.pbf !== null ? Number((latest.pbf - prev.pbf).toFixed(1)) : null;

    if (dw !== null && dSmm !== null) {
      if (dw < 0 && dSmm < -0.3) {
        notes.push({
          tone: 'warn',
          text: `<strong>Chú ý giữ cơ:</strong> So với ${formatDateVi(prev.date)}, cân giảm <strong>${dw} kg</strong> nhưng cơ xương SMM giảm <strong>${dSmm} kg</strong>${dPbf !== null ? ` (% mỡ ${dPbf >= 0 ? '+' : ''}${dPbf}%)` : ''}. Hãy đảm bảo nạp đủ <strong>1,6–2g đạm/kg</strong> (~130–165g) và tập tạ tiến bộ đều để bảo toàn cơ.`,
        });
      } else if (dw <= 0 && dSmm >= 0) {
        notes.push({
          tone: 'good',
          text: `<strong>Tiến triển rất đẹp:</strong> So với ${formatDateVi(prev.date)}, cân ${dw} kg trong khi cơ xương SMM ${dSmm > 0 ? `+${dSmm} kg` : 'giữ nguyên'} — bạn đang giảm đúng mỡ thừa.`,
        });
      }
    }
  }

  // 4. BMR & Mục tiêu Calo
  if (latest.bmr) {
    const dailyKcal = Number(goals?.dailyKcal) || 2000;
    const factor = Number(profile?.activityFactor) || 1.375;
    const estTdee = Math.round(latest.bmr * factor);
    const deficit = estTdee - dailyKcal;
    notes.push({
      tone: 'info',
      text: `<strong>BMR InBody = ${latest.bmr.toLocaleString('vi-VN')} kcal</strong> → TDEE tạm tính (×${factor}) khoảng <strong>${estTdee.toLocaleString('vi-VN')} kcal/ngày</strong>. Với mục tiêu ăn ${dailyKcal.toLocaleString('vi-VN')} kcal, mức thâm hụt ước tính là <strong>${deficit >= 0 ? `-${deficit}` : `+${Math.abs(deficit)}`} kcal/ngày</strong>.`,
    });
  }

  return notes;
}

/**
 * Vẽ biểu đồ xu hướng SVG cho 1 chỉ số InBody (weight | smm | pbf).
 */
export function renderInBodyTrendChart(container, records, metric = 'weight') {
  if (!container) return;

  const metaMap = {
    weight: { label: 'Cân nặng', unit: 'kg', color: 'var(--water)' },
    smm: { label: 'Cơ xương (SMM)', unit: 'kg', color: 'var(--primary)' },
    pbf: { label: '% Mỡ (PBF)', unit: '%', color: 'var(--carb)' },
  };
  const meta = metaMap[metric] || metaMap.weight;

  const valid = records
    .filter((r) => r[metric] !== null && r[metric] !== undefined && !Number.isNaN(Number(r[metric])))
    .map((r) => ({ date: r.date, val: Number(r[metric]) }));

  if (!valid.length) {
    container.innerHTML = `<p class="meal-empty" style="text-align:center; padding: 18px 0;">Chưa có dữ liệu ${meta.label} để vẽ đồ thị.</p>`;
    return;
  }

  const W = 350;
  const H = 175;
  const pad = { top: 24, right: 20, bottom: 28, left: 42 };
  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  const vals = valid.map((d) => d.val);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const spread = rawMax - rawMin;
  const margin = spread < 1 ? 1.5 : spread * 0.25;
  const minY = Math.floor((rawMin - margin) * 2) / 2;
  const maxY = Math.ceil((rawMax + margin) * 2) / 2;
  const rangeY = Math.max(0.5, maxY - minY);

  const count = valid.length;
  const getX = (i) => (count === 1 ? pad.left + plotW / 2 : pad.left + (i / (count - 1)) * plotW);
  const getY = (v) => pad.top + ((maxY - v) / rangeY) * plotH;

  const pts = valid.map((d, i) => ({ ...d, x: getX(i), y: getY(d.val) }));

  let gridSvg = '';
  for (let i = 0; i <= 3; i++) {
    const v = minY + (rangeY * i) / 3;
    const y = getY(v);
    gridSvg += `
      <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${W - pad.right}" y2="${y.toFixed(1)}" class="chart-grid" />
      <text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="chart-axis-text">${v.toFixed(1)}</text>
    `;
  }

  const linePath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const baseY = pad.top + plotH;
  const areaPath = count > 1 ? `${linePath} L ${pts[count - 1].x.toFixed(1)} ${baseY} L ${pts[0].x.toFixed(1)} ${baseY} Z` : '';

  const pointsSvg = pts
    .map(
      (p) => `
      <g>
        <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="5" fill="var(--surface)" stroke="${meta.color}" stroke-width="2.8" />
        <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" class="ib-pt-label" fill="${meta.color}">${p.val.toFixed(1)}</text>
        <text x="${p.x.toFixed(1)}" y="${H - 6}" text-anchor="middle" class="chart-axis-text">${formatShortDate(p.date)}</text>
      </g>
    `
    )
    .join('');

  container.innerHTML = `
    <svg viewBox="0 0 ${W} ${H}" class="weight-svg" role="img" aria-label="Biểu đồ xu hướng ${meta.label}">
      ${gridSvg}
      ${areaPath ? `<path d="${areaPath}" fill="${meta.color}" fill-opacity="0.12" />` : ''}
      ${count > 1 ? `<path d="${linePath}" fill="none" stroke="${meta.color}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" />` : ''}
      ${pointsSvg}
    </svg>
  `;
}

/**
 * Render toàn bộ Dashboard đồ họa + Nhận xét + Hướng dẫn đọc cho màn InBody.
 */
export function renderInBodyVisualDashboard(container, records, profile, goals) {
  if (!container) return;

  if (!records || records.length === 0) {
    container.innerHTML = `
      <div class="card ib-empty-card">
        <p class="chart-empty-title">Chưa có dữ liệu InBody trên máy</p>
        <p class="chart-empty-sub">Dữ liệu InBody cá nhân được lưu riêng trên Google Sheet của bạn (không lưu trên GitHub). Bấm nút <strong>Tải từ Sheet</strong> bên dưới để đồng bộ về thiết bị.</p>
      </div>
    `;
    return;
  }

  const latest = records[records.length - 1];
  const prev = records.length >= 2 ? records[records.length - 2] : null;
  const cid = calcCidMetrics(latest, profile);
  const insights = buildInsights(latest, prev, profile, goals);

  const ffm = latest.ffm ?? (latest.weight && latest.bfm ? Number((latest.weight - latest.bfm).toFixed(1)) : null);
  const leanPct = latest.pbf !== null ? Math.max(0, Math.min(100, Number((100 - latest.pbf).toFixed(1)))) : null;
  const fatPct = latest.pbf !== null ? Math.max(0, Math.min(100, Number(latest.pbf.toFixed(1)))) : null;

  const compBarHtml =
    leanPct !== null && fatPct !== null
      ? `
      <div class="ib-comp-wrap">
        <div class="ib-comp-head">
          <span>Khối nạc (FFM): <strong>${ffm ? `${ffm} kg` : ''} (${leanPct}%)</strong></span>
          <span>Mỡ (BFM): <strong>${latest.bfm ? `${latest.bfm} kg` : ''} (${fatPct}%)</strong></span>
        </div>
        <div class="ib-comp-bar">
          <div class="ib-comp-lean" style="width:${leanPct}%"></div>
          <div class="ib-comp-fat" style="width:${fatPct}%"></div>
        </div>
      </div>
    `
      : '';

  const extraChips = [];
  if (latest.bmi) extraChips.push(`BMI <strong>${latest.bmi}</strong>`);
  if (latest.whr) extraChips.push(`WHR <strong>${latest.whr}</strong>`);
  if (latest.visceralFat) extraChips.push(`Mỡ nội tạng <strong>Lv.${latest.visceralFat}</strong>`);
  if (latest.tbw) extraChips.push(`Nước cơ thể <strong>${latest.tbw}L</strong>`);

  container.innerHTML = `
    <!-- Thẻ phân tích trực quan lần đo gần nhất -->
    <div class="card">
      <div class="card-header" style="margin-bottom: 10px;">
        <h2 class="card-title">Phân tích InBody (${formatDateVi(latest.date)})</h2>
      </div>

      <div class="ib-hero-top">
        ${renderScoreGaugeSvg(latest.score)}
        <div class="ib-hero-stats">
          <div class="ib-kv"><span>Cân nặng</span><strong>${latest.weight ? `${latest.weight.toFixed(1)} kg` : '--'}</strong></div>
          <div class="ib-kv"><span>Cơ xương (SMM)</span><strong class="text-good">${latest.smm ? `${latest.smm.toFixed(1)} kg` : '--'}</strong></div>
          <div class="ib-kv"><span>% Mỡ (PBF)</span><strong style="color:var(--carb);">${latest.pbf ? `${latest.pbf.toFixed(1)}%` : '--'}</strong></div>
          <div class="ib-kv"><span>BMR (Katch-McArdle)</span><strong>${latest.bmr ? `${latest.bmr.toLocaleString('vi-VN')} kcal` : '--'}</strong></div>
        </div>
      </div>

      ${extraChips.length ? `<div class="ib-extra-chips">${extraChips.map((c) => `<span class="inbody-pill">${c}</span>`).join('')}</div>` : ''}
      ${compBarHtml}
      ${renderCidBarsHtml(latest, cid)}
    </div>

    <!-- Nhận xét tự động -->
    <div class="card">
      <div class="card-header" style="margin-bottom: 10px;">
        <h2 class="card-title">Nhận xét &amp; Khuyến nghị</h2>
      </div>
      <ul class="ib-insights-list">
        ${insights
          .map(
            (n) => `
          <li class="ib-insight is-${n.tone}">
            <div>${n.text}</div>
          </li>
        `
          )
          .join('')}
      </ul>

      <!-- Cẩm nang đọc nhanh chỉ số InBody -->
      <details class="ib-guide">
        <summary>Cách đọc nhanh các chỉ số InBody</summary>
        <div class="ib-guide-body">
          <p><strong>• Dáng C – I – D:</strong> Nối 3 đầu thanh Cân nặng – Cơ xương – Mỡ. Chữ <b>C</b> = mỡ nhiều hơn cơ (nên giảm mỡ + tăng cơ); chữ <b>I</b> = cân đối; chữ <b>D</b> = cơ vượt trội (dáng thể thao lý tưởng).</p>
          <p><strong>• SMM (Cơ xương):</strong> Khối cơ bắp có thể tăng nhờ tập tạ &amp; ăn đủ đạm. Giảm cân đẹp là SMM <em>giữ nguyên hoặc tăng</em> trong khi BFM giảm.</p>
          <p><strong>• PBF (% Mỡ cơ thể):</strong> Quan trọng hơn BMI. Nam chuẩn <b>10–20%</b>, nữ chuẩn <b>18–28%</b>.</p>
          <p><strong>• FFM (Khối lượng nạc):</strong> Tổng cơ + xương + nước (không gồm mỡ). Dùng để tính BMR chính xác hơn cân nặng tổng.</p>
          <p><strong>• Mỡ nội tạng (Visceral Fat):</strong> Mỡ bọc quanh nội tạng. Dưới <b>Level 10</b> là an toàn, đẹp nhất là <b>4–6</b>.</p>
          <p><strong>• WHR (Eo/Hông):</strong> Đánh giá mỡ vùng bụng. Nam nên <b>≤ 0.90</b>, nữ <b>≤ 0.85</b>.</p>
          <p><strong>• BMR (Chuyển hóa cơ bản):</strong> Calo cơ thể tiêu thụ khi nghỉ ngơi hoàn toàn. Nhân với hệ số vận động sẽ ra TDEE sát thực tế.</p>
        </div>
      </details>
    </div>
  `;
}
