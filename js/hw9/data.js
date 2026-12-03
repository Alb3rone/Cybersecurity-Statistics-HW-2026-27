const ANSCOMBE_X = [10, 8, 13, 9, 11, 14, 6, 4, 12, 7, 5];
const ANSCOMBE = {
  I: { x: ANSCOMBE_X, y: [8.04, 6.95, 7.58, 8.81, 8.33, 9.96, 7.24, 4.26, 10.84, 4.82, 5.68] },
  II: { x: ANSCOMBE_X, y: [9.14, 8.14, 8.74, 8.77, 9.26, 8.10, 6.13, 3.10, 9.13, 7.26, 4.74] },
  III: { x: ANSCOMBE_X, y: [7.46, 6.77, 12.74, 7.11, 7.81, 8.84, 6.08, 5.39, 8.15, 6.42, 5.73] },
  IV: { x: [8, 8, 8, 8, 8, 8, 8, 19, 8, 8, 8], y: [6.58, 5.76, 7.71, 8.84, 8.47, 7.04, 5.25, 12.50, 5.56, 7.91, 6.89] }
};

let current = null;

function parsePairs(text) {
  const x = [];
  const y = [];
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const parts = line.split(/[,;\s]+/).filter(Boolean);
    const a = Number(parts[0]);
    const b = Number(parts[1]);
    if (parts.length !== 2 || !Number.isFinite(a) || !Number.isFinite(b)) throw new Error("Line " + (i + 1) + " is not a pair of numbers x, y.");
    x.push(a);
    y.push(b);
  });
  if (x.length < 3) throw new Error("At least 3 pairs are needed.");
  return { x, y };
}

function pairStats(x, y) {
  const n = x.length;
  const mx = x.reduce((s, v) => s + v, 0) / n;
  const my = y.reduce((s, v) => s + v, 0) / n;
  let sxx = 0, syy = 0, sxy = 0;
  for (let i = 0; i < n; i++) {
    sxx += (x[i] - mx) ** 2;
    syy += (y[i] - my) ** 2;
    sxy += (x[i] - mx) * (y[i] - my);
  }
  return { x, y, n, mx, my, sxx, syy, sxy, sx: Math.sqrt(sxx / (n - 1)), sy: Math.sqrt(syy / (n - 1)), cov: sxy / (n - 1), r: sxy / Math.sqrt(sxx * syy) };
}

function axisRange(values) {
  let lo = Math.min(...values);
  let hi = Math.max(...values);
  if (lo === hi) { lo -= 1; hi += 1; }
  const margin = (hi - lo) * 0.05;
  lo -= margin;
  hi += margin;
  const step = niceStep((hi - lo) / 5);
  return { lo: Math.floor(lo / step) * step, hi: Math.ceil(hi / step) * step, step };
}

function drawScatter(s, lines) {
  CHART_W = 640;
  const legend = [{ name: "observations", cls: "s1" }].concat((lines || []).map(l => ({ name: l.name, cls: l.sw })));
  const svg = chartFrame(document.getElementById("scatter"), "Scatter plot of the " + s.n + " pairs", legend);
  const plotW = CHART_W - CHART_PAD.left - CHART_PAD.right;
  const plotH = CHART_H - CHART_PAD.top - CHART_PAD.bottom;
  const rx = axisRange(s.x);
  const ry = axisRange(s.y);
  const xOf = v => CHART_PAD.left + plotW * (v - rx.lo) / (rx.hi - rx.lo);
  const yOf = v => CHART_PAD.top + plotH - plotH * (v - ry.lo) / (ry.hi - ry.lo);
  for (let v = ry.lo; v <= ry.hi + ry.step / 2; v += ry.step) {
    svg.append(chartSvg("line", { x1: CHART_PAD.left, y1: yOf(v), x2: CHART_W - CHART_PAD.right, y2: yOf(v), class: Math.abs(v - ry.lo) < ry.step / 2 ? "axis" : "gridline" }));
    svg.append(chartSvg("text", { x: CHART_PAD.left - 8, y: yOf(v) + 4, class: "tick", "text-anchor": "end" }, tickText(v, ry.step)));
  }
  for (let v = rx.lo; v <= rx.hi + rx.step / 2; v += rx.step) {
    svg.append(chartSvg("line", { x1: xOf(v), y1: CHART_PAD.top, x2: xOf(v), y2: CHART_PAD.top + plotH, class: Math.abs(v - rx.lo) < rx.step / 2 ? "axis" : "gridline" }));
    svg.append(chartSvg("text", { x: xOf(v), y: CHART_PAD.top + plotH + 16, class: "tick", "text-anchor": "middle" }, tickText(v, rx.step)));
  }
  svg.append(chartSvg("text", { x: CHART_PAD.left + plotW / 2, y: CHART_H - 6, class: "axis-title", "text-anchor": "middle" }, "x"));
  svg.append(chartSvg("text", { x: 14, y: CHART_PAD.top + plotH / 2, class: "axis-title", "text-anchor": "middle", transform: "rotate(-90 14 " + (CHART_PAD.top + plotH / 2) + ")" }, "y"));
  const clip = chartSvg("clipPath", { id: "plot-area" });
  clip.append(chartSvg("rect", { x: CHART_PAD.left, y: CHART_PAD.top, width: plotW, height: plotH }));
  svg.append(clip);
  for (const l of lines || []) {
    const ends = l.ends(rx, ry);
    svg.append(chartSvg("line", { x1: xOf(ends[0][0]), y1: yOf(ends[0][1]), x2: xOf(ends[1][0]), y2: yOf(ends[1][1]), class: "line " + l.cls, "clip-path": "url(#plot-area)" }));
  }
  for (let i = 0; i < s.n; i++) {
    svg.append(chartSvg("circle", { cx: xOf(s.x[i]), cy: yOf(s.y[i]), r: 4, class: "pt s1" }));
  }
}

function readPairs() {
  const choice = document.getElementById("in-dataset").value;
  if (choice === "custom") return parsePairs(document.getElementById("in-pairs").value);
  return ANSCOMBE[choice];
}

function renderData() {
  const error = document.getElementById("data-error");
  let s;
  try {
    const p = readPairs();
    s = pairStats(p.x, p.y);
    if (s.sxx === 0 || s.syy === 0) throw new Error("Both x and y must take at least two different values, otherwise r is not defined.");
    error.hidden = true;
  } catch (e) {
    error.textContent = e.message;
    error.hidden = false;
    return;
  }
  current = s;
  renderTable("data-stats", ["n", "x̄", "ȳ", "sₓ", "s_y", "s_xy", "r"], [
    [String(s.n), fix(s.mx, 3), fix(s.my, 3), fix(s.sx, 3), fix(s.sy, 3), fix(s.cov, 3), fix(s.r, 4)]
  ]);
  drawScatter(s, []);
  document.dispatchEvent(new Event("hw9:data"));
}

function renderQuartet() {
  renderTable("quartet", ["dataset", "x̄", "ȳ", "sₓ²", "s_y²", "r"], Object.entries(ANSCOMBE).map(([k, d]) => {
    const s = pairStats(d.x, d.y);
    return [k, fix(s.mx, 2), fix(s.my, 2), fix(s.sx ** 2, 2), fix(s.sy ** 2, 2), fix(s.r, 3)];
  }));
}

function syncCustom() {
  document.getElementById("pairs-field").hidden = document.getElementById("in-dataset").value !== "custom";
}

document.getElementById("in-dataset").addEventListener("change", () => {
  syncCustom();
  renderData();
});
document.getElementById("data-form").addEventListener("submit", e => {
  e.preventDefault();
  renderData();
});
renderQuartet();
syncCustom();
renderData();
