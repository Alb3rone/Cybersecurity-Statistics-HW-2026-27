function regressionLines(s) {
  const b = s.sxy / s.sxx;
  const a = s.my - b * s.mx;
  const b2 = s.sxy / s.syy;
  const a2 = s.mx - b2 * s.my;
  return { a, b, a2, b2 };
}

function signed(v, d) {
  return (v < 0 ? "− " : "+ ") + fix(Math.abs(v), d);
}

function renderRegression() {
  if (!current) return;
  const s = current;
  const { a, b, a2, b2 } = regressionLines(s);
  renderTable("reg-lines", ["line", "equation", "slope", "intercept"], [
    ["y on x", "y = " + fix(a, 4) + " " + signed(b, 4) + "·x", "b = " + fix(b, 4), "a = " + fix(a, 4)],
    ["x on y", "x = " + fix(a2, 4) + " " + signed(b2, 4) + "·y", "b′ = " + fix(b2, 4), "a′ = " + fix(a2, 4)]
  ]);
  const g = Math.sign(b) * Math.sqrt(b * b2);
  renderTable("reg-check", ["quantity", "value"], [
    ["b = S_xy / Sₓₓ", fix(b, 6)],
    ["b′ = S_xy / S_yy", fix(b2, 6)],
    ["b · b′", fix(b * b2, 6)],
    ["r²", fix(s.r ** 2, 6)],
    ["sign(b) · √(b · b′)", fix(g, 6)],
    ["r", fix(s.r, 6)]
  ]);
  drawScatter(s, [
    { name: "y on x", sw: "s2", cls: "reg-yx", ends: rx => [[rx.lo, a + b * rx.lo], [rx.hi, a + b * rx.hi]] },
    { name: "x on y", sw: "s3", cls: "reg-xy", ends: (rx, ry) => [[a2 + b2 * ry.lo, ry.lo], [a2 + b2 * ry.hi, ry.hi]] }
  ]);
}

document.addEventListener("hw9:data", renderRegression);
renderRegression();
