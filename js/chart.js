// Đồ thị đường cân nặng theo ngày bằng SVG (nhẹ, 100% offline, hỗ trợ chạm trên di động)

function formatShortDate(dateStr) {
  const [, m, d] = dateStr.split('-');
  return `${d}/${m}`;
}

function formatFullDate(dateStr) {
  const [y, m, d] = dateStr.split('-');
  return `${d}/${m}/${y}`;
}

/**
 * Render đồ thị đường cân nặng vào container element.
 * @param {HTMLElement} container
 * @param {Array<{date: string, weight: number}>} entries - Đã sắp xếp tăng dần theo ngày
 * @param {(entry: {date: string, weight: number}) => void} [onSelect]
 */
export function renderWeightChart(container, entries, onSelect) {
  if (!container) return;

  if (!entries || entries.length === 0) {
    container.innerHTML = `
      <div class="chart-empty">
        <div class="chart-empty-icon">📉</div>
        <p class="chart-empty-title">Chưa có dữ liệu cân nặng</p>
        <p class="chart-empty-sub">Hãy nhập cân nặng buổi sáng ở màn "Hôm nay" để bắt đầu vẽ đồ thị.</p>
      </div>
    `;
    return;
  }

  const width = 360;
  const height = 210;
  const pad = { top: 18, right: 16, bottom: 30, left: 44 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;

  const weights = entries.map((e) => e.weight);
  const rawMin = Math.min(...weights);
  const rawMax = Math.max(...weights);
  const spread = rawMax - rawMin;
  const margin = spread < 1 ? 1.0 : spread * 0.18;
  const minY = Math.floor((rawMin - margin) * 2) / 2;
  const maxY = Math.ceil((rawMax + margin) * 2) / 2;
  const rangeY = Math.max(0.5, maxY - minY);

  const count = entries.length;
  const getX = (idx) => {
    if (count === 1) return pad.left + plotW / 2;
    return pad.left + (idx / (count - 1)) * plotW;
  };
  const getY = (val) => pad.top + ((maxY - val) / rangeY) * plotH;

  const points = entries.map((e, i) => ({
    ...e,
    x: getX(i),
    y: getY(e.weight),
    idx: i,
  }));

  // 4 đường lưới ngang
  const yTicks = 4;
  let gridSvg = '';
  for (let i = 0; i <= yTicks; i++) {
    const val = minY + (rangeY * i) / yTicks;
    const y = getY(val);
    gridSvg += `
      <line x1="${pad.left}" y1="${y.toFixed(1)}" x2="${width - pad.right}" y2="${y.toFixed(1)}" class="chart-grid" />
      <text x="${pad.left - 8}" y="${(y + 4).toFixed(1)}" text-anchor="end" class="chart-axis-text">${val.toFixed(1)}</text>
    `;
  }

  // Nhãn trục X (tối đa 5 nhãn không chồng chéo)
  let xLabelsSvg = '';
  const maxLabels = Math.min(count, 5);
  const labelIndices = new Set();
  if (count === 1) {
    labelIndices.add(0);
  } else {
    for (let i = 0; i < maxLabels; i++) {
      labelIndices.add(Math.round((i * (count - 1)) / (maxLabels - 1)));
    }
  }
  labelIndices.forEach((idx) => {
    const pt = points[idx];
    const anchor = idx === 0 && count > 1 ? 'start' : idx === count - 1 && count > 1 ? 'end' : 'middle';
    xLabelsSvg += `
      <text x="${pt.x.toFixed(1)}" y="${height - 8}" text-anchor="${anchor}" class="chart-axis-text">
        ${formatShortDate(pt.date)}
      </text>
    `;
  });

  // Đường gấp khúc & vùng gradient
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const baseY = pad.top + plotH;
  const areaPath = count > 1
    ? `${linePath} L ${points[count - 1].x.toFixed(1)} ${baseY} L ${points[0].x.toFixed(1)} ${baseY} Z`
    : '';

  // Các điểm có vùng bấm lớn (r=14 trong suốt) để dễ chạm trên điện thoại
  const selectedIdx = count - 1;
  const dotsSvg = points
    .map((p, i) => {
      const isSelected = i === selectedIdx;
      return `
        <g class="chart-point-group ${isSelected ? 'is-selected' : ''}" data-idx="${i}">
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="14" fill="transparent" class="chart-hit" />
          <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${isSelected ? 5.5 : 3.8}" class="chart-dot" />
        </g>
      `;
    })
    .join('');

  const active = points[selectedIdx];

  container.innerHTML = `
    <div class="chart-selected-bar" id="chartSelectedBar">
      <span class="chart-selected-date">${formatFullDate(active.date)}</span>
      <strong class="chart-selected-val">${active.weight.toFixed(1)} kg</strong>
    </div>
    <svg viewBox="0 0 ${width} ${height}" class="weight-svg" role="img" aria-label="Đồ thị cân nặng theo ngày">
      <defs>
        <linearGradient id="weightAreaGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="var(--primary)" stop-opacity="0.28" />
          <stop offset="100%" stop-color="var(--primary)" stop-opacity="0.01" />
        </linearGradient>
      </defs>
      ${gridSvg}
      ${areaPath ? `<path d="${areaPath}" fill="url(#weightAreaGrad)" />` : ''}
      ${count > 1 ? `<path d="${linePath}" fill="none" class="chart-line" />` : ''}
      ${dotsSvg}
      ${xLabelsSvg}
    </svg>
  `;

  const bar = container.querySelector('#chartSelectedBar');
  const groups = container.querySelectorAll('.chart-point-group');
  groups.forEach((g) => {
    g.addEventListener('click', () => {
      const idx = Number(g.dataset.idx);
      const pt = points[idx];
      if (!pt) return;
      groups.forEach((el) => {
        el.classList.remove('is-selected');
        const dot = el.querySelector('.chart-dot');
        if (dot) dot.setAttribute('r', '3.8');
      });
      g.classList.add('is-selected');
      const dot = g.querySelector('.chart-dot');
      if (dot) dot.setAttribute('r', '5.5');
      if (bar) {
        bar.innerHTML = `
          <span class="chart-selected-date">${formatFullDate(pt.date)}</span>
          <strong class="chart-selected-val">${pt.weight.toFixed(1)} kg</strong>
        `;
      }
      if (typeof onSelect === 'function') onSelect(pt);
    });
  });
}
