// America in Numbers — plain-SVG charts, drawn at the container's width.

const CHART_COLORS = ["#b3402a", "#1f6f6b", "#c98a1b", "#4a6fa5", "#7a5a8c"];

// Percent ticks: "80%" for whole numbers, one decimal otherwise.
function pctTick(v) {
  return (Math.abs(v - Math.round(v)) < 1e-6 ? v.toFixed(0) : v.toFixed(1)) + "%";
}

// Draw at the container's CSS width so SVG text keeps its size.
function chartWidth(el) {
  const w = el && el.clientWidth ? Math.round(el.clientWidth) : 0;
  return Math.max(300, w || 720);
}

// Nice axis ticks.
function chartTicks(min, max, count) {
  if (min === max) { min -= 1; max += 1; }
  const span = max - min;
  const stepRaw = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(stepRaw)));
  const norm = stepRaw / mag;
  const step = (norm < 1.5 ? 1 : norm < 3.5 ? 2 : norm < 7.5 ? 5 : 10) * mag;
  const start = Math.ceil(min / step) * step;
  const ticks = [];
  for (let v = start; v <= max + 1e-9; v += step) ticks.push(v);
  if (ticks.length === 0) ticks.push(start);
  return ticks;
}

function chartSvgOpen(width, height, label) {
  return `<svg viewBox="0 0 ${width} ${height}" width="100%" height="${height}" role="img" aria-label="${label}" preserveAspectRatio="xMidYMid meet">`;
}

// Line chart; null values break the line, so source gaps stay visible.
// opts.height overrides the default height; opts.marks is [{i, text}] — a
// vertical guide at year index i, with an optional label above it.
function lineChart(el, opts) {
  const years = window.USA.YEARS;
  const W = chartWidth(el);
  const H = opts.height || (W < 560 ? 216 : 214);
  const L = W < 560 ? 52 : 64, R = 14, T = 16, B = 32;
  const fs = W < 560 ? 11 : 12;
  const all = opts.series.flatMap((s) => s.values.filter((v) => v !== null));
  let min = Math.min.apply(null, all), max = Math.max.apply(null, all);
  const pad = (max - min) * 0.12 || 1;
  min -= pad; max += pad;
  const x = (i) => L + (i * (W - L - R)) / (years.length - 1);
  const y = (v) => T + (1 - (v - min) / (max - min)) * (H - T - B);
  const ticks = chartTicks(min, max, 4);
  let s = chartSvgOpen(W, H, opts.label || "Line chart");
  s += `<g font-family="inherit" font-size="${fs}" fill="#5a6b70">`;
  for (const t of ticks) {
    s += `<line x1="${L}" y1="${y(t)}" x2="${W - R}" y2="${y(t)}" stroke="#e3ddd2" stroke-width="1"/>`;
    s += `<text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${opts.tickFormat(t)}</text>`;
  }
  s += `</g>`;
  if (opts.marks) {
    opts.marks.forEach((m) => {
      const mx = x(m.i);
      s += `<line x1="${mx.toFixed(1)}" y1="${T}" x2="${mx.toFixed(1)}" y2="${H - B}" stroke="#b3402a" stroke-width="1" stroke-dasharray="4 3" opacity="0.55"/>`;
      if (m.text) {
        s += `<text x="${mx.toFixed(1)}" y="${T + 13}" text-anchor="middle" font-size="12" font-weight="700" fill="#b3402a" stroke="#faf7f1" stroke-width="3" paint-order="stroke">${m.text}</text>`;
      }
    });
  }
  // Ten year labels fit at desktop width; below 560px, drop every other
  // one — and always drop the second-to-last, so 2023 and 2024 never crowd
  // the right end.
  const every = W < 560 ? 2 : 1;
  for (let i = 0; i < years.length; i++) {
    if (i % every !== 0 && i !== years.length - 1) continue;
    if (every === 2 && i === years.length - 2) continue;
    s += `<text x="${x(i)}" y="${H - 9}" text-anchor="middle" font-family="inherit" font-size="${fs}" fill="#5a6b70">${years[i]}</text>`;
  }
  opts.series.forEach((series, si) => {
    const color = series.color || CHART_COLORS[si % CHART_COLORS.length];
    let d = "", last = null;
    series.values.forEach((v, i) => {
      if (v === null) { last = null; return; }
      d += (last === null ? "M" : "L") + x(i).toFixed(1) + "," + y(v).toFixed(1) + " ";
      last = v;
    });
    s += `<path d="${d}" fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>`;
    series.values.forEach((v, i) => {
      if (v === null) return;
      s += `<circle cx="${x(i)}" cy="${y(v)}" r="3.5" fill="#faf7f1" stroke="${color}" stroke-width="2"/>`;
    });
  });
  // End labels: one per series, nudged apart when they would collide, with
  // a paper halo so they stay readable over a line. A label is also nudged
  // off any gridline it would sit on — a line through the text reads as a
  // strikethrough.
  const ends = [];
  opts.series.forEach((series, si) => {
    const color = series.color || CHART_COLORS[si % CHART_COLORS.length];
    const lastI = series.values.map((v, i) => (v === null ? -1 : i)).filter((i) => i >= 0).pop();
    if (lastI === undefined || lastI < 0) return;
    const lx = x(lastI);
    // The endpoint label may use its own format (opts.endFormat) while the
    // axis keeps opts.tickFormat — e.g. a 1-decimal endpoint on an integer
    // axis, so the label agrees with the caption below the chart.
    const endFormat = opts.endFormat || opts.tickFormat;
    ends.push({
      x: lx > W - R - 64 ? lx - 8 : lx + 8,
      right: lx > W - R - 64,
      y: y(series.values[lastI]) + 4,
      label: endFormat(series.values[lastI]),
      color
    });
  });
  const gridYs = ticks.map((t) => y(t));
  ends.forEach((l) => {
    for (const gy of gridYs) {
      if (Math.abs(l.y - gy) < 6) { l.y = l.y >= gy ? gy + 7 : gy - 7; break; }
    }
  });
  ends.sort((a, b) => a.y - b.y);
  let prevY = -Infinity;
  ends.forEach((l) => {
    if (l.y - prevY < 18) l.y = prevY + 18;
    prevY = l.y;
    // A paper chip behind the label: the gridlines here are ~15px apart,
    // so a 13px label cannot sit between two of them with clearance — the
    // chip hides the line behind the text instead of letting it read as
    // a strikethrough.
    const w = l.label.length * 7.5 + 8;
    const rx = l.right ? l.x - w : l.x;
    s += `<rect x="${rx.toFixed(1)}" y="${(l.y - 13).toFixed(1)}" width="${w.toFixed(1)}" height="18" rx="2" fill="#faf7f1"/>`;
    s += `<text x="${l.x}" y="${l.y}" text-anchor="${l.right ? "end" : "start"}" font-size="13" font-weight="700" fill="${l.color}" stroke="#faf7f1" stroke-width="3" paint-order="stroke">${l.label}</text>`;
  });
  s += `</svg>`;
  if (opts.series.length > 1 && !opts.noLegend) {
    s += `<div class="chart-legend">` + opts.series.map((series, si) =>
      `<span><i style="background:${series.color || CHART_COLORS[si % CHART_COLORS.length]}"></i>${series.name}</span>`).join("") + `</div>`;
  }
  el.innerHTML = s;
}

// A vertical bar chart for one series.
function barChart(el, opts) {
  const years = window.USA.YEARS;
  const W = chartWidth(el);
  const H = W < 560 ? 216 : 214;
  const L = W < 560 ? 52 : 64, R = 14, T = 16, B = 32;
  const fs = W < 560 ? 11 : 12;
  const vals = opts.values.filter((v) => v !== null);
  // Round the top up to a whole tick: no bar above the highest label.
  const top = Math.max.apply(null, vals);
  const step = chartTicks(0, top, 5)[1];
  const max = Math.ceil(top / step) * step;
  const ticks = chartTicks(0, max, 5);
  const every = W < 560 ? 2 : 1;
  const slot = (W - L - R) / years.length;
  const bw = Math.min(44, slot * 0.62);
  const x = (i) => L + i * slot + (slot - bw) / 2;
  const y = (v) => T + (1 - v / max) * (H - T - B);
  let s = chartSvgOpen(W, H, opts.label || "Bar chart");
  s += `<g font-family="inherit" font-size="${fs}" fill="#5a6b70">`;
  for (const t of ticks) {
    s += `<line x1="${L}" y1="${y(t)}" x2="${W - R}" y2="${y(t)}" stroke="#e3ddd2" stroke-width="1"/>`;
    s += `<text x="${L - 8}" y="${y(t) + 4}" text-anchor="end">${opts.tickFormat(t)}</text>`;
  }
  s += `</g>`;
  opts.values.forEach((v, i) => {
    if (v === null) return;
    const color = opts.color || CHART_COLORS[0];
    s += `<rect x="${x(i).toFixed(1)}" y="${y(v).toFixed(1)}" width="${bw.toFixed(1)}" height="${(H - B - y(v)).toFixed(1)}" rx="3" fill="${color}"/>`;
    if (opts.showValues) {
      s += `<text x="${(x(i) + bw / 2).toFixed(1)}" y="${(y(v) - 6).toFixed(1)}" text-anchor="middle" font-size="12" font-weight="700" fill="#33424a">${opts.tickFormat(v)}</text>`;
    }
    // Below 560px, drop every other year — and always drop the
    // second-to-last, so 2023 and 2024 never crowd the right end.
    if ((i % every === 0 || i === years.length - 1) && !(every === 2 && i === years.length - 2)) {
      s += `<text x="${(x(i) + bw / 2).toFixed(1)}" y="${H - 9}" text-anchor="middle" font-family="inherit" font-size="${fs}" fill="#5a6b70">${years[i]}</text>`;
    }
  });
  s += `</svg>`;
  el.innerHTML = s;
}

// A tiny trend line for a stat card. values: the indicator's ten yearly values.
// hi is the year index the dot marks (default: the latest non-null value).
function sparkline(values, color, hi) {
  const W = 84, H = 28, P = 3;
  const nums = values.filter((v) => v !== null && v !== undefined);
  // Two points make a stub, not a trend; leave the card clean instead.
  if (nums.length < 3) return "";
  let min = Math.min.apply(null, nums), max = Math.max.apply(null, nums);
  if (min === max) { min -= 1; max += 1; }
  const x = (i) => P + (i * (W - 2 * P)) / (values.length - 1);
  const y = (v) => P + (1 - (v - min) / (max - min)) * (H - 2 * P);
  let d = "", last = null;
  values.forEach((v, i) => {
    if (v === null || v === undefined) { last = null; return; }
    d += (last === null ? "M" : "L") + x(i).toFixed(1) + "," + y(v).toFixed(1) + " ";
    last = v;
  });
  const hiI = (hi === undefined || hi === null) ? values.map((v, i) => (v === null || v === undefined ? -1 : i)).filter((i) => i >= 0).pop() : hi;
  let dot = "";
  if (hiI !== undefined && hiI >= 0 && values[hiI] !== null && values[hiI] !== undefined) {
    dot = `<circle cx="${x(hiI).toFixed(1)}" cy="${y(values[hiI]).toFixed(1)}" r="2.2" fill="${color}"/>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><path d="${d}" fill="none" stroke="${color}" stroke-width="1.6" stroke-linejoin="round"/></svg>`.replace("</svg>", dot + "</svg>");
}

window.CHARTS = { lineChart, barChart, sparkline, pctTick };
