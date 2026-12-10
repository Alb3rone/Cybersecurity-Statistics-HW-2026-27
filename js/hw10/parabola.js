const QUARTET_X = [10, 8, 13, 9, 11, 14, 6, 4, 12, 7, 5];
const FIT_SETS = {
  I: { x: QUARTET_X, y: [8.04, 6.95, 7.58, 8.81, 8.33, 9.96, 7.24, 4.26, 10.84, 4.82, 5.68] },
  II: { x: QUARTET_X, y: [9.14, 8.14, 8.74, 8.77, 9.26, 8.10, 6.13, 3.10, 9.13, 7.26, 4.74] },
  III: { x: QUARTET_X, y: [7.46, 6.77, 12.74, 7.11, 7.81, 8.84, 6.08, 5.39, 8.15, 6.42, 5.73] }
};

function readFitPairs() {
  const choice = document.getElementById("in-fit-data").value;
  if (choice !== "custom") return FIT_SETS[choice];
  const x = [];
  const y = [];
  document.getElementById("in-fit-pairs").value.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    const parts = line.split(/[,;\s]+/).filter(Boolean);
    const a = Number(parts[0]);
    const b = Number(parts[1]);
    if (parts.length !== 2 || !Number.isFinite(a) || !Number.isFinite(b)) throw new Error("Line " + (i + 1) + " is not a pair of numbers x, y.");
    x.push(a);
    y.push(b);
  });
  return { x, y };
}

function solve3(m, v) {
  const a = m.map((row, i) => [...row, v[i]]);
  for (let c = 0; c < 3; c++) {
    let p = c;
    for (let r = c + 1; r < 3; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
    [a[c], a[p]] = [a[p], a[c]];
    for (let r = c + 1; r < 3; r++) {
      const f = a[r][c] / a[c][c];
      for (let k = c; k < 4; k++) a[r][k] -= f * a[c][k];
    }
  }
  const z = [0, 0, 0];
  for (let r = 2; r >= 0; r--) {
    let s = a[r][3];
    for (let k = r + 1; k < 3; k++) s -= a[r][k] * z[k];
    z[r] = s / a[r][r];
  }
  return z;
}

function correlation(u, v) {
  const n = u.length;
  const mu = u.reduce((s, t) => s + t, 0) / n;
  const mv = v.reduce((s, t) => s + t, 0) / n;
  let suv = 0, suu = 0, svv = 0;
  for (let i = 0; i < n; i++) {
    suv += (u[i] - mu) * (v[i] - mv);
    suu += (u[i] - mu) ** 2;
    svv += (v[i] - mv) ** 2;
  }
  return suv / Math.sqrt(suu * svv);
}

function fitModels(x, y) {
  const n = x.length;
  const mx = x.reduce((s, t) => s + t, 0) / n;
  const my = y.reduce((s, t) => s + t, 0) / n;
  const u = x.map(t => t - mx);
  let sxx = 0, sxy = 0;
  for (let i = 0; i < n; i++) {
    sxx += u[i] ** 2;
    sxy += u[i] * (y[i] - my);
  }
  const b1 = sxy / sxx;
  const a1 = my - b1 * mx;
  const p = [0, 0, 0, 0, 0];
  const q = [0, 0, 0];
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 5; k++) p[k] += u[i] ** k;
    for (let k = 0; k < 3; k++) q[k] += u[i] ** k * y[i];
  }
  const [a0, bu, c] = solve3([[p[0], p[1], p[2]], [p[1], p[2], p[3]], [p[2], p[3], p[4]]], q);
  const a2 = a0 - bu * mx + c * mx * mx;
  const b2 = bu - 2 * c * mx;
  const lin = x.map(t => a1 + b1 * t);
  const par = x.map(t => a2 + b2 * t + c * t * t);
  const sst = y.reduce((s, t) => s + (t - my) ** 2, 0);
  const sse = f => y.reduce((s, t, i) => s + (t - f[i]) ** 2, 0);
  const sseLin = sse(lin);
  const ssePar = sse(par);
  return {
    n, a1, b1, a2, b2, c, sst, sseLin, ssePar, lin, par,
    r: correlation(x, y),
    rLin: correlation(y, lin),
    rPar: correlation(y, par),
    x2e: x.reduce((s, t, i) => s + t * t * (y[i] - lin[i]), 0)
  };
}

function fitScatter(x, y, f) {
  CHART_W = 640;
  const svg = chartFrame(document.getElementById("fit-chart"), "Least squares line and parabola", [
    { name: "observations", cls: "s1" }, { name: "line", cls: "s2" }, { name: "parabola", cls: "s3" }
  ]);
  const plotW = CHART_W - CHART_PAD.left - CHART_PAD.right;
  const plotH = CHART_H - CHART_PAD.top - CHART_PAD.bottom;
  const range = values => {
    let lo = Math.min(...values);
    let hi = Math.max(...values);
    if (lo === hi) { lo -= 1; hi += 1; }
    const margin = (hi - lo) * 0.05;
    const step = niceStep((hi - lo + 2 * margin) / 5);
    return { lo: Math.floor((lo - margin) / step) * step, hi: Math.ceil((hi + margin) / step) * step, step };
  };
  const rx = range(x);
  const ry = range(y);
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
  const clip = chartSvg("clipPath", { id: "fit-area" });
  clip.append(chartSvg("rect", { x: CHART_PAD.left, y: CHART_PAD.top, width: plotW, height: plotH }));
  svg.append(clip);
  const curve = (g, cls) => {
    const pts = Array.from({ length: 201 }, (_, i) => rx.lo + (rx.hi - rx.lo) * i / 200);
    svg.append(chartSvg("path", { d: pts.map((t, i) => (i ? "L" : "M") + xOf(t).toFixed(1) + " " + yOf(g(t)).toFixed(1)).join(" "), class: "line " + cls, "clip-path": "url(#fit-area)" }));
  };
  curve(t => f.a1 + f.b1 * t, "fit-lin");
  curve(t => f.a2 + f.b2 * t + f.c * t * t, "fit-par");
  x.forEach((t, i) => svg.append(chartSvg("circle", { cx: xOf(t), cy: yOf(y[i]), r: 4, class: "pt s1" })));
}

function term(v, d, suffix) {
  const text = fix(v, d);
  return (text.startsWith("−") ? " − " + text.slice(1) : " + " + text) + suffix;
}

function renderFit() {
  const error = document.getElementById("fit-error");
  let d, f;
  try {
    d = readFitPairs();
    if (d.x.length < 4) throw new Error("At least 4 pairs are needed.");
    if (new Set(d.x).size < 3) throw new Error("x must take at least 3 different values, otherwise the parabola is not unique.");
    if (new Set(d.y).size < 2) throw new Error("y must take at least two different values.");
    f = fitModels(d.x, d.y);
    error.hidden = true;
  } catch (e) {
    error.textContent = e.message;
    error.hidden = false;
    return;
  }
  const adj = (sse, p) => 1 - (sse / f.sst) * (f.n - 1) / (f.n - p - 1);
  renderTable("fit-table", ["model", "equation", "SSE", "R²", "adjusted R²", "r(y, ŷ)²"], [
    ["line", "y = " + fix(f.a1, 4) + term(f.b1, 4, "·x"), fix(f.sseLin, 4), fix(1 - f.sseLin / f.sst, 4), fix(adj(f.sseLin, 1), 4), fix(f.rLin ** 2, 4)],
    ["parabola", "y = " + fix(f.a2, 4) + term(f.b2, 4, "·x") + term(f.c, 4, "·x²"), fix(f.ssePar, 4), fix(1 - f.ssePar / f.sst, 4), fix(adj(f.ssePar, 2), 4), fix(f.rPar ** 2, 4)]
  ]);
  renderTable("fit-check", ["quantity", "value"], [
    ["r(x, y)", fix(f.r, 4)],
    ["r(x, y)²", fix(f.r ** 2, 4)],
    ["ĉ, coefficient of x²", fix(f.c, 4)],
    ["Σ xᵢ²·eᵢ, line residuals", fix(f.x2e, 4)],
    ["R² parabola − r(x, y)²", fix(1 - f.ssePar / f.sst - f.r ** 2, 4)]
  ]);
  fitScatter(d.x, d.y, f);
}

function syncFitCustom() {
  document.getElementById("fit-pairs-field").hidden = document.getElementById("in-fit-data").value !== "custom";
}

document.getElementById("in-fit-data").addEventListener("change", () => {
  syncFitCustom();
  renderFit();
});
document.getElementById("fit-form").addEventListener("submit", e => {
  e.preventDefault();
  renderFit();
});
syncFitCustom();
renderFit();
