
const SVG_NS = 'http://www.w3.org/2000/svg';
const COLORS = {
  night: '#3b5bdb', nap: '#91a7ff',
  wet: '#4dabf7', soiled: '#a0703c', mixed: '#f08c00', dry: '#adb5bd',
  milk: '#1c7ed6', solids: '#2f9e44', temp: '#e8590c', height: '#7048e8', weight: '#0ca678', count: '#5c7cfa',
};

function svgEl(tag, attrs, parent) {
  const e = document.createElementNS(SVG_NS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
function niceCeil(v) {
  if (v <= 0) return 1;
  const p = 10 ** Math.floor(Math.log10(v));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

function drawChart(container, cfg) {
  container._chartCfg = cfg;
  const W = Math.max(280, container.clientWidth || 600);
  const H = cfg.height || 240;
  const m = { t: 18, r: 14, b: 40, l: 46 };
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const n = cfg.labels.length;
  const fmt = cfg.yFormat || ((v) => (Math.abs(v) >= 10 || Number.isInteger(v) ? String(Math.round(v)) : v.toFixed(1)));
  const svg = svgEl('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': cfg.title || 'chart' });

  const allValues = cfg.series.flatMap((s) => s.values).filter((v) => v != null);
  if (!n || !allValues.length || allValues.every((v) => v === 0)) {
    const t = svgEl('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle', class: 'no-data' }, svg);
    t.textContent = cfg.emptyText || 'No data for this period yet.';
    container.innerHTML = '';
    container.appendChild(svg);
    return;
  }

  let vmax = 0;
  if (cfg.type === 'bar' && cfg.stacked) {
    for (let i = 0; i < n; i++) vmax = Math.max(vmax, cfg.series.reduce((s, se) => s + (se.values[i] || 0), 0));
  } else {
    vmax = Math.max(...allValues);
  }
  if (cfg.refLine) vmax = Math.max(vmax, cfg.refLine.value);
  const min = cfg.min ?? 0;
  const max = cfg.max ?? (min === 0 ? niceCeil(vmax * 1.08) : vmax + (vmax - min) * 0.1);
  const y = (v) => m.t + ih - ((Math.min(Math.max(v, min), max) - min) / (max - min)) * ih;
  const band = iw / n;
  const xc = (i) => m.l + band * (i + 0.5);

  const ticks = 4;
  for (let i = 0; i <= ticks; i++) {
    const v = min + ((max - min) * i) / ticks;
    svgEl('line', { x1: m.l, x2: W - m.r, y1: y(v), y2: y(v), class: 'grid-line' }, svg);
    svgEl('text', { x: m.l - 6, y: y(v) + 4, 'text-anchor': 'end', class: 'tick' }, svg).textContent = fmt(v);
  }
  if (cfg.unit) {
    svgEl('text', { x: m.l - 6, y: m.t - 6, 'text-anchor': 'end', class: 'axis-label' }, svg).textContent = cfg.unit;
  }
  const labelW = Math.max(40, Math.max(...cfg.labels.map((l) => String(l).length)) * 6.2 + 10);
  const every = cfg.allLabels ? 1 : Math.ceil(n / Math.max(1, Math.floor(iw / labelW)));
  const maxChars = Math.max(4, Math.floor(band / 6.2));
  cfg.labels.forEach((lb, i) => {
    if (i % every) return;
    const text = cfg.allLabels && lb.length > maxChars ? `${lb.slice(0, maxChars - 1)}…` : lb;
    svgEl('text', { x: xc(i), y: H - m.b + 16, 'text-anchor': 'middle', class: 'tick' }, svg).textContent = text;
  });

  const tip = (i, se, v) => `${cfg.labels[i]} · ${se.name}: ${fmt(v)}${cfg.unit ? ` ${cfg.unit}` : ''}`;
  if (cfg.type === 'bar') {
    const groups = cfg.stacked ? 1 : cfg.series.length;
    const bw = Math.max(3, (band * 0.72) / groups);
    for (let i = 0; i < n; i++) {
      let acc = 0;
      cfg.series.forEach((se, si) => {
        const v = se.values[i];
        if (v == null || v === 0) return;
        let x0, yTop, yBottom;
        if (cfg.stacked) { x0 = m.l + band * i + band * 0.14; yBottom = y(acc); acc += v; yTop = y(acc); }
        else { x0 = m.l + band * i + band * 0.14 + si * bw; yBottom = y(min); yTop = y(v); }
        const r = svgEl('rect', { x: x0, y: yTop, width: bw - (cfg.stacked ? 0 : 1), height: Math.max(0, yBottom - yTop), fill: se.color, class: 'bar', rx: 2 }, svg);
        svgEl('title', {}, r).textContent = tip(i, se, v);
      });
    }
  } else {
    cfg.series.forEach((se) => {
      let d = '';
      se.values.forEach((v, i) => { if (v != null) d += `${d ? 'L' : 'M'}${xc(i)},${y(v)}`; });
      svgEl('path', { d, fill: 'none', stroke: se.color, 'stroke-width': 2.2, 'stroke-linejoin': 'round' }, svg);
      se.values.forEach((v, i) => {
        if (v == null) return;
        const c = svgEl('circle', { cx: xc(i), cy: y(v), r: 3.5, fill: '#fff', stroke: se.color, 'stroke-width': 2 }, svg);
        svgEl('title', {}, c).textContent = tip(i, se, v);
      });
    });
  }
  if (cfg.refLine) {
    const yy = y(cfg.refLine.value);
    svgEl('line', { x1: m.l, x2: W - m.r, y1: yy, y2: yy, class: 'ref' }, svg);
    svgEl('text', { x: W - m.r, y: yy - 5, 'text-anchor': 'end', class: 'ref-label' }, svg).textContent = cfg.refLine.label;
  }

  container.innerHTML = '';
  container.appendChild(svg);
  if (cfg.series.length > 1) {
    const lg = document.createElement('div');
    lg.className = 'legend';
    lg.innerHTML = cfg.series.map((se) => `<span><i style="background:${se.color}"></i>${escapeHtml(se.name)}</span>`).join('');
    container.appendChild(lg);
  }
}

// Redraw charts to fit when the window is resized.
let chartResizeTimer = null;
window.addEventListener('resize', () => {
  clearTimeout(chartResizeTimer);
  chartResizeTimer = setTimeout(() => {
    document.querySelectorAll('.chart').forEach((c) => { if (c._chartCfg) drawChart(c, c._chartCfg); });
  }, 150);
});
