const SHOWN_PATHS = 30;
const CHECK_FRACTIONS = [0.1, 0.25, 0.5, 1];

function readProcessParams() {
  const get = id => Number(document.getElementById(id).value);
  const q = { x0: get("in-x0"), T: get("in-T"), n: get("in-steps"), m: get("in-paths"), mu: get("in-mu"), sigma: get("in-sigma"), theta: get("in-theta"), level: get("in-level"), sigmaOu: get("in-sigma-ou") };
  const problems = [];
  if (!(q.x0 > 0)) problems.push("x₀ must be positive.");
  if (!(q.T > 0 && q.T <= 100)) problems.push("T must be between 0 and 100.");
  if (!Number.isInteger(q.n) || q.n < 10 || q.n > 5000) problems.push("n must be an integer between 10 and 5000.");
  if (!Number.isInteger(q.m) || q.m < 100 || q.m > 5000) problems.push("m must be an integer between 100 and 5000.");
  if (!Number.isFinite(q.mu) || Math.abs(q.mu) > 1) problems.push("μ must be between −1 and 1.");
  if (!(q.sigma > 0 && q.sigma <= 1)) problems.push("σ must be between 0 and 1.");
  if (!(q.theta > 0) || q.theta * q.T / q.n > 0.5) problems.push("θ must be positive, with θ·T/n ≤ 0.5.");
  if (!Number.isFinite(q.level)) problems.push("ν must be a number.");
  if (!(q.sigmaOu > 0)) problems.push("The OU volatility must be positive.");
  if (problems.length) throw new Error(problems.join(" "));
  return q;
}

function simulateProcesses(q) {
  const dt = q.T / q.n;
  const h = Math.sqrt(dt);
  const every = Math.max(1, Math.round(q.n / 400));
  const grid = [];
  for (let k = 0; k <= q.n; k += every) grid.push(k);
  if (grid[grid.length - 1] !== q.n) grid.push(q.n);
  const checks = CHECK_FRACTIONS.map(f => Math.round(f * q.n));
  const gbmAt = checks.map(() => new Float64Array(q.m));
  const ouAt = checks.map(() => new Float64Array(q.m));
  const gbmPaths = [];
  const ouPaths = [];
  const drift = q.mu - q.sigma ** 2 / 2;
  for (let j = 0; j < q.m; j++) {
    let w = 0;
    let x = q.x0;
    const keep = j < SHOWN_PATHS;
    const gp = keep ? [q.x0] : null;
    const op = keep ? [q.x0] : null;
    let g = 1;
    let c = 0;
    for (let k = 1; k <= q.n; k++) {
      const dw = Math.random() < 0.5 ? -h : h;
      w += dw;
      x += q.theta * (q.level - x) * dt + q.sigmaOu * dw;
      if (keep && g < grid.length && grid[g] === k) {
        gp.push(q.x0 * Math.exp(drift * k * dt + q.sigma * w));
        op.push(x);
        g++;
      }
      if (c < checks.length && checks[c] === k) {
        gbmAt[c][j] = q.x0 * Math.exp(drift * k * dt + q.sigma * w);
        ouAt[c][j] = x;
        c++;
      }
    }
    if (keep) {
      gbmPaths.push(gp);
      ouPaths.push(op);
    }
  }
  return { ts: grid.map(k => k * dt), gbmPaths, ouPaths, checks: checks.map(k => k * dt), gbmAt, ouAt };
}

function gbmTheory(q, t) {
  const mean = q.x0 * Math.exp(q.mu * t);
  const sd = mean * Math.sqrt(Math.exp(q.sigma ** 2 * t) - 1);
  const center = Math.log(q.x0) + (q.mu - q.sigma ** 2 / 2) * t;
  const spread = 1.96 * q.sigma * Math.sqrt(t);
  return { mean, sd, lo: Math.exp(center - spread), hi: Math.exp(center + spread) };
}

function ouTheory(q, t) {
  const mean = q.level + (q.x0 - q.level) * Math.exp(-q.theta * t);
  const sd = q.sigmaOu * Math.sqrt((1 - Math.exp(-2 * q.theta * t)) / (2 * q.theta));
  return { mean, sd, lo: mean - 1.96 * sd, hi: mean + 1.96 * sd };
}

function sampleMeanSd(values) {
  const n = values.length;
  let mean = 0, m2 = 0;
  for (let i = 0; i < n; i++) {
    const d = values[i] - mean;
    mean += d / (i + 1);
    m2 += d * (values[i] - mean);
  }
  return { mean, sd: Math.sqrt(m2 / (n - 1)) };
}

function renderProcesses() {
  const error = document.getElementById("proc-error");
  let q;
  try {
    q = readProcessParams();
    error.hidden = true;
  } catch (e) {
    error.textContent = e.message;
    error.hidden = false;
    return;
  }
  const r = simulateProcesses(q);
  const legend = [{ name: "trajectories", cls: "path" }, { name: "expected value", cls: "mean" }, { name: "95% band", cls: "guide" }];
  const views = [
    { id: "ch-gbm", title: "Geometric Brownian motion, " + Math.min(q.m, SHOWN_PATHS) + " of " + q.m + " paths", paths: r.gbmPaths, theory: t => gbmTheory(q, t), yTitle: "Sₜ" },
    { id: "ch-ou", title: "Ornstein–Uhlenbeck, " + Math.min(q.m, SHOWN_PATHS) + " of " + q.m + " paths", paths: r.ouPaths, theory: t => ouTheory(q, t), yTitle: "Xₜ" }
  ];
  for (const v of views) {
    const th = r.ts.map(t => v.theory(t));
    lineChart(document.getElementById(v.id), {
      title: v.title, xs: r.ts, legend, xMin: 0, xMax: q.T,
      lines: v.paths.map(p => ({ values: p })),
      guides: [{ values: th.map(x => x.mean), cls: "mean" }, { values: th.map(x => x.hi) }, { values: th.map(x => x.lo) }],
      xTitle: "time t", yTitle: v.yTitle
    });
  }
  const rows = [];
  r.checks.forEach((t, c) => {
    const g = sampleMeanSd(r.gbmAt[c]);
    const gt = gbmTheory(q, t);
    const o = sampleMeanSd(r.ouAt[c]);
    const ot = ouTheory(q, t);
    const gMin = r.gbmAt[c].reduce((a, b) => Math.min(a, b), Infinity);
    const oMin = r.ouAt[c].reduce((a, b) => Math.min(a, b), Infinity);
    rows.push(["GBM, t = " + fix(t, 2), fix(g.mean, 2), fix(gt.mean, 2), fix(g.sd, 2), fix(gt.sd, 2), fix(gMin, 2)]);
    rows.push(["OU, t = " + fix(t, 2), fix(o.mean, 2), fix(ot.mean, 2), fix(o.sd, 2), fix(ot.sd, 2), fix(oMin, 2)]);
  });
  renderTable("proc-table", ["process and time", "mean", "theory", "standard deviation", "theory", "minimum over the m paths"], rows);
}

document.getElementById("proc-form").addEventListener("submit", e => {
  e.preventDefault();
  renderProcesses();
});
renderProcesses();
