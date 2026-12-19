// The paper page's results: still plots of the 200 simulated runs (review/sim/g31.c), with a vertical line that you can
// move (drag, hover, or arrow keys) to read every curve at the same n. One line serves all plots of a figure.
(() => {
  'use strict';
  const src = document.getElementById('sim-data');
  if (!src) return;
  const D = JSON.parse(src.textContent), N = D.n, last = N.length - 1;
  const {log10, min, max, round, abs} = Math, ln = Math.log;
  const f = x => (round(x * 10) / 10).toString();
  const nfmt = n => n.toLocaleString('en-US');
  const COL = {ol: 'var(--purple)', nol: 'var(--rust)', oracle: 'var(--green)'};
  const NAME = {ol: 'overlapping', nol: 'non-overlapping', oracle: 'oracle'};
  const SPECS = {
    err: {xs: 'ln', x0: Math.exp(6), from: 500, xt: [6, 8, 10, 12], xlab: 'log n', title: 'Error of the estimate', what: 'Error', ylab: '‖Γ Σ̃ₙ Γᵀ − Σ‖', y: [0.5, 3], log: true, ticks: [0.5, 0.7, 1, 1.5, 2, 3], tickFmt: v => String(v), series: {ol: D.errOL, nol: D.errNOL}, fmt: v => v.toFixed(2), guide: -1 / 8},
    cov: {xs: 'lin', xt: [100000, 200000, 300000], xlab: 'n', title: 'Interval coverage', ylab: 'coverage', y: [0.5, 1], ticks: [0.5, 0.6, 0.7, 0.8, 0.9, 1], target: 0.95, series: {ol: D.covOL, nol: D.covNOL, oracle: D.covOracle}, fmt: v => round(v * 100) + '%'},
    len: {xs: 'lin', xt: [100000, 200000, 300000], xlab: 'n', title: 'Interval length', ylab: 'length', y: [0, 0.02], ticks: [0, 0.005, 0.01, 0.015, 0.02], tickFmt: v => String(v), series: {ol: D.lenOL, nol: D.lenNOL, oracle: D.lenOracle}, fmt: v => v.toFixed(3)},
    reg: {xs: 'lin', xt: [100000, 200000, 300000], xlab: 'n', title: 'Region coverage', ylab: 'coverage', y: [0.2, 1], ticks: [0.2, 0.4, 0.6, 0.8, 1], target: 0.95, series: {ol: D.regOL, nol: D.regNOL, oracle: D.regOracle}, fmt: v => round(v * 100) + '%'},
  };
  // one error plot per manifold: the same spec, its own series; y is log(mean error), ticks in natural-log units
  const MAN = D.errByM ? Object.keys(D.errByM) : [];
  const DIM = m => { const [p, k] = m.match(/\d+/g).map(Number); return k * (p - k); };   // dim G(p, k) = k (p - k)
  MAN.forEach((m, i) => { const nm = m + ', dim ' + DIM(m); SPECS['err' + i] = {...SPECS.err, man: m, title: nm, what: nm}; });
  const W = 460, H = 300, PAD = {l: 54, r: 16, t: 34, b: 42};
  const XN = (s, n) => { const a = s.x0 || N[0]; return PAD.l + (s.xs === 'lin' ? (n - a) / (N[last] - a) : (ln(n) - ln(a)) / (ln(N[last]) - ln(a))) * (W - PAD.l - PAD.r); };
  const shown = (s, i) => !s.from || N[i] >= s.from;   // the error plots start at n = 500
  let XS = null;   // the spec whose x axis the cursor follows (one per figure; its plots share the axis)
  const X = (i, s = XS) => XN(s, N[i]);
  const Y = (s, v) => H - PAD.b - (s.log ? (log10(v) - log10(s.y[0])) / (log10(s.y[1]) - log10(s.y[0])) : (v - s.y[0]) / (s.y[1] - s.y[0])) * (H - PAD.t - PAD.b);   // length on a log scale: it falls like 1/sqrt(n)
  const nearest = (px, s) => { let b = last; for (let i = 0; i <= last; i++) if (shown(s, i) && abs(X(i, s) - px) < abs(X(b, s) - px)) b = i; return b; };
  function plot(key) {
    const s = SPECS[key]; XS = s;
    let g = '<svg class="plot" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + s.title + ' against n">';
    g += '<text class="pl-title" x="' + PAD.l + '" y="20">' + s.title + '</text>';
    (s.lnTicks ? s.lnTicks.map(Math.exp) : s.ticks).forEach(v => { const y = Y(s, v); g += '<line x1="' + PAD.l + '" x2="' + (W - PAD.r) + '" y1="' + f(y) + '" y2="' + f(y) + '" class="pl-grid"/><text class="pl-tick" x="' + (PAD.l - 8) + '" y="' + f(y + 4) + '" text-anchor="end">' + (s.lnTicks ? (Math.round(Math.log(v) * 10) / 10).toString().replace('-', '−') : s.tickFmt ? s.tickFmt(v) : s.fmt(v)) + '</text>'; });
    s.xt.forEach(v => { const x = XN(s, s.xs === 'ln' ? Math.exp(v) : v); g += '<line x1="' + f(x) + '" x2="' + f(x) + '" y1="' + PAD.t + '" y2="' + (H - PAD.b) + '" class="pl-grid"/><text class="pl-tick" x="' + f(x) + '" y="' + (H - PAD.b + 18) + '" text-anchor="' + (x > W - PAD.r - 30 ? 'end' : 'middle') + '">' + v + '</text>'; });
    g += '<text class="pl-tick" x="' + ((W + PAD.l) / 2) + '" y="' + (H - 4) + '" text-anchor="middle">' + s.xlab + '</text>';
    g += '<clipPath id="pc-' + key + '"><rect x="' + PAD.l + '" y="' + PAD.t + '" width="' + (W - PAD.l - PAD.r) + '" height="' + (H - PAD.t - PAD.b) + '"/></clipPath><g clip-path="url(#pc-' + key + ')">';
    if (s.target) { const y = Y(s, s.target); g += '<line x1="' + PAD.l + '" x2="' + (W - PAD.r) + '" y1="' + f(y) + '" y2="' + f(y) + '" class="pl-target"/><text class="pl-tick" x="' + (W - PAD.r) + '" y="' + f(y - 5) + '" text-anchor="end">95%</text>'; }
    if (s.others) s.others.forEach(v => { g += '<polyline fill="none" stroke="var(--soft)" stroke-width="1.2" opacity=".55" points="' + v.map((y, i) => shown(s, i) ? f(X(i)) + ',' + f(Y(s, y)) : '').filter(Boolean).join(' ') + '"/>'; });
    if (s.guide) {   // a line of the given slope on log-log axes, through the curves' last decade
      const i0 = N.findIndex(n => n >= 20000), ys = Object.values(s.series).map(v => v.slice(i0)), lg = a => a.reduce((p, x) => p + Math.log10(x), 0) / a.length;
      const yc = ys.reduce((p, v) => p + lg(v), 0) / ys.length, xc = lg(N.slice(i0)), at = n => Math.pow(10, yc + s.guide * (Math.log10(n) - xc));
      const xa = XN(s, 1000), xb = W - PAD.r;
      g += '<line x1="' + f(xa) + '" y1="' + f(Y(s, at(1000) * 0.82)) + '" x2="' + f(xb) + '" y2="' + f(Y(s, at(N[last]) * 0.82)) + '" class="pl-guide"/><text class="pl-tick" x="' + f(xb - 2) + '" y="' + f(Y(s, at(N[last]) * 0.82) + 18) + '" text-anchor="end">slope −1/8</text>';
    }
    Object.entries(s.series).forEach(([k, v]) => { g += '<polyline fill="none" stroke="' + COL[k] + '" stroke-width="2"' + (k === 'oracle' ? ' stroke-dasharray="5 4"' : '') + ' points="' + v.map((y, i) => shown(s, i) ? f(X(i)) + ',' + f(Y(s, y)) : '').filter(Boolean).join(' ') + '"/>'; });
    g += '</g><g class="pl-cursor"></g><rect class="pl-hit" x="' + PAD.l + '" y="' + PAD.t + '" width="' + (W - PAD.l - PAD.r) + '" height="' + (H - PAD.t - PAD.b) + '" fill="transparent"/></svg>';
    return g;
  }
  function cursor(key, i) {
    const s = SPECS[key], x = X(i, s);
    let g = '<line x1="' + f(x) + '" x2="' + f(x) + '" y1="' + PAD.t + '" y2="' + (H - PAD.b) + '" class="pl-line"/>';
    Object.entries(s.series).forEach(([k, v]) => { g += '<circle cx="' + f(x) + '" cy="' + f(Y(s, min(max(v[i], s.y[0]), s.y[1]))) + '" r="4.5" fill="' + COL[k] + '" stroke="var(--paper)" stroke-width="1.5"/>'; });
    return g;
  }
  const CS = ['1', '2', '5'];
  function setC(c) {
    MAN.forEach((m, i) => { const s = SPECS['err' + i], E = D.errByM[m];
      s.series = {ol: E[c].ol, nol: E[c].nol}; s.others = CS.filter(x => x !== c).flatMap(x => [E[x].ol, E[x].nol]); s.title = s.what + ', c = ' + c;
      if (!s.y || s.yAll !== m) {   // the axis holds every c's curves, in whole half-units of log
        const all = CS.flatMap(x => [...E[x].ol.filter((v, i) => N[i] >= 500), ...E[x].nol.filter((v, i) => N[i] >= 500)]), lo = Math.floor(Math.log(Math.min(...all)) * 2) / 2, hi = Math.ceil(Math.log(Math.max(...all)) * 2) / 2;
        s.y = [Math.exp(lo), Math.exp(hi)]; s.yAll = m; s.lnTicks = []; for (let v = lo; v <= hi + 1e-9; v += 0.5) s.lnTicks.push(v);
      } });
  }
  if (D.errByM) setC('1');
  document.querySelectorAll('.plotfig[data-plots]').forEach(fig => {
    const keys = fig.dataset.plots.split(' '), grid = fig.querySelector('.plot-grid'), read = fig.querySelector('.plot-read');
    const paint = () => { grid.innerHTML = keys.map(k => '<div class="plot-cell">' + plot(k) + '</div>').join(''); wire(); };
    const pick = fig.querySelector('.c-pick');
    if (pick) {
      const bs = [...pick.querySelectorAll('[data-c]')], rg = pick.querySelector('.c-range');
      const choose = c => { setC(c); bs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.c === c))); rg.value = String(CS.indexOf(c)); paint(); show(at); };
      bs.forEach(b => b.addEventListener('click', () => choose(b.dataset.c)));
      rg.addEventListener('input', () => choose(CS[Number(rg.value)]));
      fig.__chooseC = choose;
    }
    if (keys.some(k => SPECS[k].man)) read.classList.add('stack');
    let at = Math.floor(last * 0.62);   // (show() is defined below; paint() runs once it exists)
    function show(i) {
      at = max(0, min(last, i));
      grid.querySelectorAll('svg').forEach((g, j) => { g.querySelector('.pl-cursor').innerHTML = cursor(keys[j], at); });
      let h = '<span class="pr-n">n = ' + nfmt(N[at]) + '</span>';
      keys.forEach(k => { const s = SPECS[k]; h += '<span class="pr-group"><span class="pr-what">' + (s.what || s.title).replace(/, c = .*/, '') + '</span>' + Object.entries(s.series).map(([c, v]) => '<span class="pr-item"><i class="pr-sw" data-k="' + c + '"></i>' + NAME[c] + ' <b>' + s.fmt(v[at]) + '</b></span>').join('') + '</span>'; });
      read.innerHTML = h;
      fig.setAttribute('aria-valuenow', String(N[at])); fig.setAttribute('aria-valuetext', read.textContent);
    }
    const fromEvent = (e, svg) => { const r = svg.getBoundingClientRect(); return nearest((e.clientX - r.left) / r.width * W, SPECS[keys[0]]); };
    let drag = false;
    let zoomed = -1;
    function wire() {
      grid.querySelectorAll('svg').forEach((svg, j) => {
        let x0 = 0, moved = false;
        svg.addEventListener('pointerdown', e => { drag = true; x0 = e.clientX; moved = false; svg.setPointerCapture(e.pointerId); show(fromEvent(e, svg)); });
        svg.addEventListener('pointermove', e => { if (drag && Math.abs(e.clientX - x0) > 4) moved = true; if (drag || e.pointerType === 'mouse') show(fromEvent(e, svg)); });
        svg.addEventListener('pointerup', () => { drag = false; if (!moved && keys.length > 1) zoom(zoomed === j ? -1 : j); });
      });
      zoom(zoomed);
    }
    function zoom(j) {   // a click enlarges a plot to the figure's full width; another click puts it back
      const cells = [...grid.querySelectorAll('.plot-cell')], before = cells.map(c => c.getBoundingClientRect());
      zoomed = j; grid.classList.toggle('zoom', j >= 0);
      cells.forEach((c, i) => c.classList.toggle('zoomed', i === j));
      if (!c0 || !Element.prototype.animate || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      cells.forEach((c, i) => {
        const a = before[i], b = c.getBoundingClientRect(); if (!b.width || !a.width) return;
        c.animate([{transformOrigin: 'top left', transform: 'translate(' + (a.left - b.left) + 'px,' + (a.top - b.top) + 'px) scale(' + a.width / b.width + ',' + a.height / b.height + ')'},
                   {transformOrigin: 'top left', transform: 'none'}], {duration: 420, easing: 'cubic-bezier(.2,.7,.2,1)'});
      });
    }
    let c0 = false; setTimeout(() => { c0 = true; }, 0);   // no animation for the first layout
    fig.__zoom = j => zoom(j);
    paint();
    fig.addEventListener('keydown', e => {
      if (e.target.closest && e.target.closest('.c-pick')) return;
      const step = e.shiftKey ? 5 : 1;
      if (e.key === 'ArrowRight') { show(at + step); e.preventDefault(); }
      else if (e.key === 'ArrowLeft') { show(at - step); e.preventDefault(); }
      else if (e.key === 'Home') { show(0); e.preventDefault(); }
      else if (e.key === 'End') { show(last); e.preventDefault(); }
    });
    show(at);
  });
  window.__results = {n: N.length, specs: Object.keys(SPECS)};
})();
