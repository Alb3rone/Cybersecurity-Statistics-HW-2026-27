const N_VALUES = [10, 20, 50, 100, 1000, 10000, 100000];
const LANCZOS = [676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];

function logGamma(z) {
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  z -= 1;
  let a = 0.99999999999980993;
  const t = z + 7.5;
  LANCZOS.forEach((c, i) => { a += c / (z + i + 1); });
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(a);
}

function logFactorials(max) {
  const lf = new Float64Array(max + 1);
  for (let i = 2; i <= max; i++) lf[i] = lf[i - 1] + Math.log(i);
  return lf;
}

function multinomialDistance(lambdas, n, bounds, lf) {
  const p = lambdas.map(l => l / n);
  const rest = 1 - p.reduce((s, v) => s + v, 0);
  const logN = logGamma(n + 1);
  let tv = 0, massM = 0, massP = 0;
  for (let a = 0; a <= bounds[0]; a++) {
    for (let b = 0; b <= bounds[1]; b++) {
      for (let c = 0; c <= bounds[2]; c++) {
        const s = a + b + c;
        const logPois = -lambdas[0] - lambdas[1] - lambdas[2] + a * Math.log(lambdas[0]) + b * Math.log(lambdas[1]) + c * Math.log(lambdas[2]) - lf[a] - lf[b] - lf[c];
        const pois = Math.exp(logPois);
        let mult = 0;
        if (s <= n) {
          mult = Math.exp(logN - lf[a] - lf[b] - lf[c] - logGamma(n - s + 1) + a * Math.log(p[0]) + b * Math.log(p[1]) + c * Math.log(p[2]) + (n - s) * Math.log(rest));
        }
        tv += Math.abs(mult - pois);
        massM += mult;
        massP += pois;
      }
    }
  }
  return 0.5 * (tv + Math.max(0, 1 - massM) + Math.max(0, 1 - massP));
}

function binomialPmf(n, p, x, lf) {
  if (x > n) return 0;
  return Math.exp(logGamma(n + 1) - lf[x] - logGamma(n - x + 1) + x * Math.log(p) + (n - x) * Math.log(1 - p));
}

function renderMultinomial() {
  const lambdas = ["in-l1", "in-l2", "in-l3"].map(id => Number(document.getElementById(id).value));
  const error = document.getElementById("mult-error");
  const total = lambdas.reduce((s, v) => s + v, 0);
  if (lambdas.some(l => !(l > 0)) || !(total <= 5)) {
    error.textContent = "Each λ must be positive, with λ₁ + λ₂ + λ₃ ≤ 5.";
    error.hidden = false;
    return;
  }
  error.hidden = true;
  const bounds = lambdas.map(l => Math.ceil(l + 12 * Math.sqrt(l) + 15));
  const lf = logFactorials(Math.max(...bounds));
  renderTable("mult-table", ["n", "p₁ = λ₁/n", "total variation distance", "n × distance", "corr(N₁, N₂)"], N_VALUES.map(n => {
    const d = multinomialDistance(lambdas, n, bounds, lf);
    const p = lambdas.map(l => l / n);
    const corr = -Math.sqrt(p[0] * p[1] / ((1 - p[0]) * (1 - p[1])));
    return [n.toLocaleString("en-US"), p[0].toPrecision(3), d.toExponential(3), fix(n * d, 3), corr.toExponential(3).replace("-", "−")];
  }));
  const xMax = Math.ceil(lambdas[0] + 4 * Math.sqrt(lambdas[0]) + 2);
  const xs = Array.from({ length: xMax + 1 }, (_, x) => x);
  const series = [
    { name: "n = 10", values: xs.map(x => binomialPmf(10, lambdas[0] / 10, x, lf)), cls: "s1" },
    { name: "n = 100", values: xs.map(x => binomialPmf(100, lambdas[0] / 100, x, lf)), cls: "s3" },
    { name: "Poisson(" + lambdas[0] + ")", values: xs.map(x => Math.exp(-lambdas[0] + x * Math.log(lambdas[0]) - lf[x])), cls: "s2" }
  ];
  const top = Math.max(...series.flatMap(s => s.values));
  barChart(document.getElementById("mult-chart"), {
    title: "Distribution of N₁: Binomial(n, λ₁/n) and Poisson(λ₁)",
    labels: xs.map(String), series, yMax: Math.min(1, Math.ceil(top / 0.2) * 0.2),
    xTitle: "x", yTitle: "P(N₁ = x)"
  });
}

document.getElementById("mult-form").addEventListener("submit", e => {
  e.preventDefault();
  renderMultinomial();
});
renderMultinomial();
