const MAX_ARRIVAL = 10;
const TABLE_K = [1, 2, 3, 5, 10];
let arrivals = null;

function simulateArrivals(lambda, dt, m) {
  const p = lambda * dt;
  const s = Array.from({ length: MAX_ARRIVAL }, () => new Float64Array(m));
  for (let j = 0; j < m; j++) {
    let slot = 0;
    for (let k = 0; k < MAX_ARRIVAL; k++) {
      do slot++; while (Math.random() >= p);
      s[k][j] = slot * dt;
    }
  }
  return s;
}

function erlangDensity(t, k, lambda) {
  if (t < 0) return 0;
  let logf = k * Math.log(lambda) + (k - 1) * Math.log(t) - lambda * t;
  for (let i = 2; i < k; i++) logf -= Math.log(i);
  return t === 0 ? (k === 1 ? lambda : 0) : Math.exp(logf);
}

function erlangCdf(t, k, lambda) {
  if (t <= 0) return 0;
  let term = Math.exp(-lambda * t);
  let sum = term;
  for (let j = 1; j < k; j++) {
    term *= lambda * t / j;
    sum += term;
  }
  return 1 - sum;
}

function moments(values) {
  const n = values.length;
  let mean = 0, m2 = 0;
  for (let i = 0; i < n; i++) {
    const d = values[i] - mean;
    mean += d / (i + 1);
    m2 += d * (values[i] - mean);
  }
  return { mean, variance: m2 / (n - 1) };
}

function ksDistance(values, cdf) {
  const sorted = Float64Array.from(values).sort();
  const n = sorted.length;
  let d = 0;
  for (let i = 0; i < n; i++) {
    const f = cdf(sorted[i]);
    d = Math.max(d, (i + 1) / n - f, f - i / n);
  }
  return d;
}

function interarrivals(s) {
  const m = s[0].length;
  const gaps = new Float64Array(m * MAX_ARRIVAL);
  for (let k = 0; k < MAX_ARRIVAL; k++) {
    for (let j = 0; j < m; j++) gaps[k * m + j] = k === 0 ? s[0][j] : s[k][j] - s[k - 1][j];
  }
  return gaps;
}

function histogramChart(id, values, density, xMax, title, xTitle) {
  CHART_W = 480;
  const svg = chartFrame(document.getElementById(id), title, [{ name: "simulation", cls: "s1" }, { name: "theoretical density", cls: "s2" }]);
  const bins = 30;
  const width = xMax / bins;
  const counts = new Array(bins).fill(0);
  for (const v of values) {
    const b = Math.floor(v / width);
    if (b >= 0 && b < bins) counts[b]++;
  }
  const heights = counts.map(c => c / (values.length * width));
  const curve = Array.from({ length: 161 }, (_, i) => [xMax * i / 160, density(xMax * i / 160)]);
  const top = Math.max(...heights, ...curve.map(c => c[1]));
  const yStep = niceStep(top / 4);
  const yMax = Math.ceil(top / yStep) * yStep;
  const plotW = CHART_W - CHART_PAD.left - CHART_PAD.right;
  const plotH = CHART_H - CHART_PAD.top - CHART_PAD.bottom;
  const xOf = v => CHART_PAD.left + plotW * v / xMax;
  const yOf = v => CHART_PAD.top + plotH - plotH * Math.min(v, yMax) / yMax;
  for (let v = 0; v <= yMax + yStep / 1e6; v += yStep) {
    svg.append(chartSvg("line", { x1: CHART_PAD.left, y1: yOf(v), x2: CHART_W - CHART_PAD.right, y2: yOf(v), class: v === 0 ? "axis" : "gridline" }));
    svg.append(chartSvg("text", { x: CHART_PAD.left - 8, y: yOf(v) + 4, class: "tick", "text-anchor": "end" }, tickText(v, yStep)));
  }
  svg.append(chartSvg("text", { x: CHART_PAD.left + plotW / 2, y: CHART_H - 6, class: "axis-title", "text-anchor": "middle" }, xTitle));
  svg.append(chartSvg("text", { x: 14, y: CHART_PAD.top + plotH / 2, class: "axis-title", "text-anchor": "middle", transform: "rotate(-90 14 " + (CHART_PAD.top + plotH / 2) + ")" }, "density"));
  heights.forEach((h, i) => {
    svg.append(chartSvg("rect", { x: xOf(i * width) + 0.5, y: yOf(h), width: Math.max(1, plotW / bins - 1), height: CHART_PAD.top + plotH - yOf(h), class: "bar s1" }));
  });
  const step = niceStep(xMax / 5);
  for (let v = 0; v <= xMax + step / 1e6; v += step) {
    svg.append(chartSvg("text", { x: xOf(v), y: CHART_PAD.top + plotH + 16, class: "tick", "text-anchor": "middle" }, tickText(v, step)));
  }
  svg.append(chartSvg("path", { d: curve.map((c, i) => (i ? "L" : "M") + xOf(c[0]).toFixed(1) + " " + yOf(c[1]).toFixed(1)).join(" "), class: "line normal" }));
}

function drawArrivalChart() {
  if (!arrivals) return;
  const k = Number(document.getElementById("in-k").value);
  const { s, lambda } = arrivals;
  const xMax = (k + 4 * Math.sqrt(k)) / lambda;
  histogramChart("chart-arrival", s[k - 1], t => erlangDensity(t, k, lambda), xMax,
    "Arrival time S" + k + " vs Gamma(" + k + ", " + lambda + ")", "time");
}

function renderPoisson() {
  const lambda = Number(document.getElementById("in-lambda").value);
  const dt = Number(document.getElementById("in-dt").value);
  const m = Number(document.getElementById("in-runs").value);
  const k = Number(document.getElementById("in-k").value);
  const error = document.getElementById("poisson-error");
  const problems = [];
  if (!(lambda > 0 && lambda <= 100)) problems.push("λ must be between 0 and 100.");
  if (!(dt > 0) || !(lambda * dt >= 0.001 && lambda * dt <= 0.05)) problems.push("λ·Δ must be between 0.001 and 0.05.");
  if (!Number.isInteger(m) || m < 100 || m > 5000) problems.push("m must be an integer between 100 and 5000.");
  if (!Number.isInteger(k) || k < 1 || k > MAX_ARRIVAL) problems.push("k must be an integer between 1 and " + MAX_ARRIVAL + ".");
  if (problems.length) {
    error.textContent = problems.join(" ");
    error.hidden = false;
    return;
  }
  error.hidden = true;
  const s = simulateArrivals(lambda, dt, m);
  arrivals = { s, lambda };
  const gaps = interarrivals(s);
  const crit = n => fix(1.36 / Math.sqrt(n), 4);
  const g = moments(gaps);
  const rows = [["Tᵢ, all " + gaps.length + " interarrivals", "Exp(" + lambda + ")", fix(g.mean, 4), fix(1 / lambda, 4), fix(g.variance, 4), fix(1 / lambda ** 2, 4),
    fix(ksDistance(gaps, t => 1 - Math.exp(-lambda * t)), 4), crit(gaps.length)]];
  for (const j of TABLE_K) {
    const r = moments(s[j - 1]);
    rows.push(["S" + j, "Gamma(" + j + ", " + lambda + ")", fix(r.mean, 4), fix(j / lambda, 4), fix(r.variance, 4), fix(j / lambda ** 2, 4),
      fix(ksDistance(s[j - 1], t => erlangCdf(t, j, lambda)), 4), crit(m)]);
  }
  renderTable("poisson-table", ["variable", "theoretical law", "mean", "theory", "variance", "theory", "KS distance D", "1.36/√N"], rows);
  histogramChart("chart-gap", gaps, t => lambda * Math.exp(-lambda * t), 5 / lambda, "Interarrival times vs Exp(" + lambda + ")", "time");
  drawArrivalChart();
}

document.getElementById("poisson-form").addEventListener("submit", e => {
  e.preventDefault();
  renderPoisson();
});
document.getElementById("in-k").addEventListener("change", () => {
  const k = Number(document.getElementById("in-k").value);
  if (Number.isInteger(k) && k >= 1 && k <= MAX_ARRIVAL) drawArrivalChart();
});
renderPoisson();
