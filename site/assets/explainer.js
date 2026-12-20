// The paper page's explainer, as Jingrong sketched it: the manifold M on the left, the tangent planes at x~_n and at x*
// on the right (with Gamma between them), and under them the flow of the algorithm, whose symbols light up as the
// animation reaches them. One run of the paper's G(3,1) setting (lambda = 2, 1, 1/2; step 0.5 k^-0.505; the projection
// retraction R_x(v) = (x + v)/|x + v| and its inverse R_x^-1(y) = y/<x, y> - x), with batches starting at m^2 as in the
// paper's Section 3.1 example. It only illustrates; the numbers on this page come from the simulations below it.
//   steps 1-4 in detail: the tangent plane at x_{k-1} and the step -gamma_k grad f(x_{k-1}; xi_k); the cross-section
//   through that step, where R_{x_{k-1}} takes the tip of the step back to the circle: x_k. Then x~_k and C_k
//   (x~_2 in detail: R^-1 to the tangent line, half the way, R back). Steps 5-10 fast; at k = 10, x~_10 is turned to
//   the top, its tangent plane drawn, the batch means C_i reach into it, we zoom in and draw Sigma~_10 (and in the panel
//   on the right), zoom out, and Gamma carries it to x*. Then fast to n, the panels following every step, and the same
//   once more at n. Non-overlapping keeps only the means of finished batches (and the current one); overlapping keeps all.
(() => {
  'use strict';
  const host = document.getElementById('explainer'), strip = document.getElementById('strip');
  if (!host && !strip) return;
  const svg = host ? host.querySelector('svg') : null;
  const {sin, cos, sqrt, acos, PI, min, max, abs, pow, floor, round, atan2, hypot, exp, log} = Math;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- 3-vectors ----------
  const add = (a, b, s = 1) => [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2]];
  const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const len = a => sqrt(dot(a, a)), unit = a => mul(a, 1 / len(a));
  const Rx = (x, v) => unit(add(x, v));                       // retraction
  const Rinv = (x, y) => add(mul(y, 1 / dot(x, y)), x, -1);    // its inverse
  const slerp = (a, b, t) => { const c = max(-1, min(1, dot(a, b))), th = acos(c); if (th < 1e-9) return a.slice(); const s = sin(th); return add(mul(a, sin((1 - t) * th) / s), b, sin(t * th) / s); };
  const rotate = (v, k, a) => add(add(mul(v, cos(a)), cross(k, v), sin(a)), k, dot(k, v) * (1 - cos(a)));
  function basis(p) { const bu = unit(add([0, 1, 0], p, -p[1])); return [bu, cross(p, bu)]; }   // as in the simulation
  const coords = (p, v) => { const [u, w] = basis(p); return [dot(v, u), dot(v, w)]; };
  const ambient = (p, c) => { const [u, w] = basis(p); return add(mul(u, c[0]), w, c[1]); };

  // ---------- the run ----------
  const LAM = [2, 1, 0.5], XS = [1, 0, 0], SIG = [[LAM[0] * LAM[1] / (LAM[0] - LAM[1]) ** 2, 0], [0, LAM[0] * LAM[2] / (LAM[0] - LAM[2]) ** 2]];
  const NMAX = 99, isStart = k => { const r = round(sqrt(k)); return r * r === k; };
  function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function build(seed) {
    const R = rng(seed), g = () => { let u = 0; while (u < 1e-12) u = R(); return sqrt(-2 * Math.log(u)) * cos(2 * PI * R()); };
    const x = [unit([0.5, -0.557, 0.663])], step = [null], avg = [null], C = [null], ell = [null];
    let t = 1;
    for (let k = 1; k <= NMAX; k++) {
      const p = x[k - 1], z = [sqrt(LAM[0]) * g(), sqrt(LAM[1]) * g(), sqrt(LAM[2]) * g()], zx = dot(z, p);
      let gr = mul(z, zx); gr = add(gr, p, -dot(gr, p));                  // -grad f(x; xi): the projected z z'x
      const v = mul(gr, 0.5 * pow(k, -0.505));                            // -gamma_k grad f(x_{k-1}; xi_k)
      let xn = Rx(p, v);
      if (k > 1 && dot(avg[k - 1], xn) < 0) xn = mul(xn, -1);
      x.push(xn); step.push(v);
      avg.push(k === 1 ? xn : Rx(avg[k - 1], mul(Rinv(avg[k - 1], xn), 1 / k)));
      if (isStart(k)) { t = k; C.push(xn); } else { const l = k - t + 1; C.push(Rx(C[k - 1], mul(Rinv(C[k - 1], xn), 1 / l))); }
      ell.push(k - t + 1);
    }
    return {x, step, avg, C, ell};
  }
  // which batch means count at step k
  const kept = (kind, k) => { const out = []; for (let i = 1; i <= k; i++) if (kind === 'OL' || i === k || isStart(i + 1)) out.push(i); return out; };
  function estimate(run, kind, k) {   // Sigma~_k in the tangent plane at x~_k: sum l_i^2 b_i b_i' / sum l_i, b_i = R^-1(C_i)
    const p = run.avg[k], S = [[0, 0], [0, 0]], pts = []; let den = 0;
    kept(kind, k).forEach(i => { const b = coords(p, Rinv(p, run.C[i])), l = run.ell[i]; S[0][0] += l * l * b[0] * b[0]; S[0][1] += l * l * b[0] * b[1]; S[1][1] += l * l * b[1] * b[1]; den += l; pts.push({i, c: [b[0] * sqrt(l), b[1] * sqrt(l)]}); });
    S[0][0] /= den; S[0][1] /= den; S[1][1] /= den; S[1][0] = S[0][1];
    return {S, pts};
  }
  function transport(run, k, S) {   // Gamma: from x~_k to x* along the great circle, then in the basis at x*
    const p = run.avg[k], ax = unit(cross(p, XS)), th = acos(min(1, dot(p, XS)));
    const [u, w] = basis(p), [a, b] = basis(XS), ru = rotate(u, ax, th), rw = rotate(w, ax, th);
    const T = [[dot(ru, a), dot(rw, a)], [dot(ru, b), dot(rw, b)]];
    const TS = [[T[0][0] * S[0][0] + T[0][1] * S[1][0], T[0][0] * S[0][1] + T[0][1] * S[1][1]], [T[1][0] * S[0][0] + T[1][1] * S[1][0], T[1][0] * S[0][1] + T[1][1] * S[1][1]]];
    return [[TS[0][0] * T[0][0] + TS[0][1] * T[0][1], TS[0][0] * T[1][0] + TS[0][1] * T[1][1]], [TS[1][0] * T[0][0] + TS[1][1] * T[0][1], TS[1][0] * T[1][0] + TS[1][1] * T[1][1]]];
  }
  const opnorm = A => { const a = A[0][0], b = A[0][1], d = A[1][1]; return abs((a + d) / 2) + sqrt(((a - d) / 2) ** 2 + b * b); };
  const gapOf = (run, kind, k) => { const T = transport(run, k, estimate(run, kind, k).S); return opnorm([[T[0][0] - SIG[0][0], T[0][1]], [T[1][0], T[1][1] - SIG[1][1]]]) / opnorm(SIG); };
  const SEED = 1460;   // a run whose first steps are clear and whose estimate at n lands near Sigma
  const RUN = build(SEED), N = NMAX, K1 = 10;

  // ---------- layout ----------
  let L;
  function layout() {
    const narrow = host ? host.clientWidth < 640 : false;
    L = narrow
      ? {W: 600, H: 1080, M: [8, 8, 584, 520], top: [8, 600, 270, 196], bot: [322, 600, 270, 196], gamma: 'h', flow: [8, 820, 584, 252], fs: 22, ffs: 19, pscale: 24}
      : {W: 960, H: 690, M: [8, 8, 604, 466], top: [626, 8, 326, 214], bot: [626, 260, 326, 214], gamma: 'v', flow: [8, 492, 944, 190], fs: 19, ffs: 17, pscale: 30};
    L.narrow = narrow;
    if (svg) svg.setAttribute('viewBox', '0 0 ' + L.W + ' ' + L.H);
  }

  // ---------- SVG pieces ----------
  const f = x => (round(x * 10) / 10).toString();
  const P = p => f(p[0]) + ',' + f(p[1]);
  const poly = (pts, a) => pts.length < 2 ? '' : '<polyline points="' + pts.map(P).join(' ') + '" fill="none" ' + a + '/>';
  const polygon = (pts, a) => '<polygon points="' + pts.map(P).join(' ') + '" ' + a + '/>';
  const circle = (p, r, fill, op = 1, a = '') => op <= 0.01 ? '' : '<circle cx="' + f(p[0]) + '" cy="' + f(p[1]) + '" r="' + f(r) + '" fill="' + fill + '"' + (op < 0.999 ? ' opacity="' + op.toFixed(3) + '"' : '') + ' ' + a + '/>';
  const line = (a, b, s) => '<line x1="' + f(a[0]) + '" y1="' + f(a[1]) + '" x2="' + f(b[0]) + '" y2="' + f(b[1]) + '" ' + s + '/>';
  const grp = (op, s) => op <= 0.01 || !s ? '' : op >= 0.999 ? s : '<g opacity="' + op.toFixed(3) + '">' + s + '</g>';
  const tilde = (cx, ty, a, col, w) => '<path d="M' + f(cx - 2 * a) + ',' + f(ty) + 'q' + f(a) + ',' + f(-a * 1.3) + ' ' + f(2 * a) + ',0q' + f(a) + ',' + f(a * 1.3) + ' ' + f(2 * a) + ',0" fill="none" stroke="' + col + '" stroke-width="' + f(w) + '"/>';
  // maths set like LaTeX, as one <text> of tspans. parts: [text, 'i' (italic) | 'r' (roman), {sub, subIt, subTilde, subsub, subsubIt, sup, tilde}]
  function math(p, parts, o = {}) {
    if (L.thumb) return '';
    const fs = o.size || L.fs, col = o.color || 'var(--ink)', sf = fs * 0.7, ssf = fs * 0.5;
    const W = (s, it, z) => [...s].reduce((w, ch) => w + z * (ch === ' ' ? 0.28 : ch === '⊤' ? 0.78 : ch === '⋆' ? 0.5 : /[()]/.test(ch) ? 0.39 : /[,;]/.test(ch) ? 0.3 : it ? 0.52 : /[A-ZΣΓ]/.test(ch) ? 0.68 : /[a-z]/.test(ch) ? 0.48 : 0.5), 0);
    let w = 0; parts.forEach(([t, st, x = {}]) => { w += W(t, st === 'i', fs); const sb = x.sub ? W(x.sub, x.subIt, sf) + (x.subsub ? W(x.subsub, x.subsubIt, ssf) : 0) : 0, sp = x.sup ? W(x.sup, x.supIt, sf) + (x.supStar ? ssf * 0.5 : 0) : 0; w += max(sb, sp); });
    const x0 = o.anchor === 'end' ? p[0] - w : o.anchor === 'middle' ? p[0] - w / 2 : p[0];
    let s = '<text class="geom-math" x="' + f(x0) + '" y="' + f(p[1]) + '" font-size="' + fs + '" fill="' + col + '">', X = x0, dy = 0, deco = '', jump = null;
    const ts = (t, cls, size, toDy) => { const d = toDy - dy; dy = toDy; return '<tspan' + (cls ? ' class="' + cls + '"' : '') + (size !== fs ? ' font-size="' + f(size) + '"' : '') + (abs(d) > 0.01 ? ' dy="' + f(d) + '"' : '') + '>' + t + '</tspan>'; };
    parts.forEach(([t, st, x = {}]) => {
      const it = st === 'i', cw = W(t, it, fs);
      if (x.tilde) deco += tilde(X + cw * (t === 'Σ' ? 0.5 : 0.56), p[1] - fs * (t === 'Σ' ? 0.86 : 0.66), fs * 0.12, col, fs / 14);
      if (jump !== null) { s += '<tspan x="' + f(jump) + '" dy="' + f(-dy) + '"' + (it ? '' : ' class="' + (st === 'c' ? 'geom-mathcal' : 'geom-mathrm') + '"') + '>' + t + '</tspan>'; dy = 0; jump = null; }
      else s += ts(t, it ? '' : st === 'c' ? 'geom-mathcal' : 'geom-mathrm', fs, 0);
      X += cw;
      if (x.sub && x.sup) {   // R^{-1}_{x~1}: the power above, the index under it, both after the letter
        const Xa = X; const sy = x.supStar ? -fs * 0.5 : -fs * 0.42; s += ts(x.sup, x.supIt ? '' : 'geom-mathrm', sf, sy); if (x.supStar) s += ts('⋆', 'geom-mathrm', ssf, sy + ssf * 0.4);
        const sw = W(x.sub, x.subIt, sf); if (x.subTilde) deco += tilde(Xa + sw * 0.56, p[1] + fs * 0.3 - sf * 0.66, sf * 0.12, col, fs / 18);
        s += '<tspan x="' + f(Xa) + '"' + (x.subIt ? '' : ' class="geom-mathrm"') + ' font-size="' + f(sf) + '" dy="' + f(fs * 0.3 - dy) + '">' + x.sub + '</tspan>'; dy = fs * 0.3;
        const spw = W(x.sup, x.supIt, sf) + (x.supStar ? ssf * 0.5 : 0);
        if (x.subsub) s += ts(x.subsub, x.subsubIt ? '' : 'geom-mathrm', ssf, fs * 0.3 + ssf * 0.45);
        X = Xa + max(sw + (x.subsub ? W(x.subsub, x.subsubIt, ssf) : 0), spw) + fs * 0.04; jump = X;
      } else if (x.sub) {
        const sw = W(x.sub, x.subIt, sf);
        if (x.subTilde) deco += tilde(X + sw * 0.56, p[1] + fs * 0.28 - sf * 0.66, sf * 0.12, col, fs / 18);
        s += ts(x.sub, x.subIt ? '' : 'geom-mathrm', sf, fs * 0.28); X += sw;
        if (x.subsub) { s += ts(x.subsub, x.subsubIt ? '' : 'geom-mathrm', ssf, fs * 0.28 + ssf * 0.45); X += W(x.subsub, x.subsubIt, ssf); }
      } else if (x.sup) { s += ts(x.sup, 'geom-mathrm', sf, -fs * 0.4); X += W(x.sup, false, sf); }
    });
    s += '</text>' + deco;
    return o.op === undefined ? s : grp(o.op, s);
  }
  const mathW = (parts, fs) => { const W = (s, it, z) => [...s].reduce((w, ch) => w + z * (ch === ' ' ? 0.28 : ch === '⊤' ? 0.78 : ch === '⋆' ? 0.5 : /[()]/.test(ch) ? 0.39 : /[,;]/.test(ch) ? 0.3 : it ? 0.52 : /[A-ZΣΓ]/.test(ch) ? 0.68 : /[a-z]/.test(ch) ? 0.48 : 0.5), 0);
    let w = 0; parts.forEach(([t, st, x = {}]) => { w += W(t, st === 'i', fs); const sb = x.sub ? W(x.sub, x.subIt, fs * 0.7) + (x.subsub ? W(x.subsub, x.subsubIt, fs * 0.5) : 0) : 0, sp = x.sup ? W(x.sup, x.supIt, fs * 0.7) + (x.supStar ? fs * 0.25 : 0) : 0; w += max(sb, sp); }); return w; };
  // a label set for one frame: points are obstacles; each label tries places around its point and takes the first free
  // A label keeps, while it stays on screen, the side of its point that it took when it appeared:
  // it moves with its point and never jumps to another side.
  const STICK = new Map();
  function labelSet(store = STICK) {
    const pts = [], boxes = [], items = [], seen = new Set();
    const hit = (b, c) => max(0, min(b.x + b.w, c.x + c.w) - max(b.x, c.x)) * max(0, min(b.y + b.h, c.y + c.h) - max(b.y, c.y));
    return {
      pt(p, r = 7) { pts.push({x: p[0] - r, y: p[1] - r, w: 2 * r, h: 2 * r}); },
      box(x, y, w, h) { boxes.push({x, y, w, h}); },
      add(p, parts, o = {}, prio = 0, own = 7) { if ((o.op ?? 1) > 0.02) items.push({p, parts, o, prio, own}); },
      render() {
        // Every name has a fixed place relative to its point, decided by what it names, never by what else is on screen:
        // the same frame always looks the same. o.side picks the corner (lr, ll, ur, ul); with o.side2 and o.mix it moves
        // smoothly from one corner to another (from the 3D view to a 2D section, as the view turns).
        let s = '';
        items.sort((a, b) => b.prio - a.prio).forEach(it => {
          const zs = it.o.pt && CAM ? max(0.75, min(1.12, CAM.Z / 1.8)) : 1;
          const fs = it.o.size || L.fs, w0 = mathW(it.parts, fs) + 2, w = w0, d = (it.own + 4) * zs;
          const corner = c => c === 'll2' ? [-d * 0.55 - w, d * 0.55 + fs * 1.75] : c === 'lr2' ? [d * 0.55, d * 0.55 + fs * 1.75] : c === 'll' ? [-d * 0.55 - w, d * 0.55 + fs * 0.8] : c === 'ur' ? [d * 0.55, -d * 0.55] : c === 'ul' ? [-d * 0.55 - w, -d * 0.55] : [d * 0.55, d * 0.55 + fs * 0.8];
          let off;
          if (it.o.above || it.o.at) {   // the step label: over a flat arrow, or beside a steep one, running to the right
            const dir = it.o.dir || [1, 0], r = abs(dir[1]) / max(abs(dir[0]), 1e-6), sm = ease((r - 0.5) / 0.7);   // 0: flat, 1: steep
            const A0 = [-fs * 0.75, -d - 6], A1 = [d + 6, fs * 0.35];
            off = it.o.above ? [A0[0] + (A1[0] - A0[0]) * sm, A0[1] + (A1[1] - A0[1]) * sm] : it.o.at.map(v => v * zs); }
          else if (it.o.below || it.o.right || it.o.over) off = it.o.below ? [-w / 2, d + fs * 0.85] : it.o.over ? [-w / 2, -d - 4] : [d + 4, fs * 0.35];
          else { const a = corner(it.o.side || 'lr'), b = it.o.side2 ? corner(it.o.side2) : a, m = it.o.mix || 0; off = [a[0] + (b[0] - a[0]) * m, a[1] + (b[1] - a[1]) * m];
            (it.o.more || []).forEach(([c, mm]) => { if (mm > 0) { const c3 = corner(c); off = [off[0] + (c3[0] - off[0]) * mm, off[1] + (c3[1] - off[1]) * mm]; } }); }
          s += math([it.p[0] + off[0], it.p[1] + off[1]], it.parts, {...it.o, anchor: undefined});
          const top = (it.o.op ?? 1) * (it.o.tagOp ?? 1);
          const TL = it.o.tag ? it.o.tag.split('\n') : [], tx = it.o.tagAt === 'left' ? it.p[0] + off[0] - 5 : it.o.tagAt === 'right' ? it.p[0] + off[0] + w0 + 5 : it.o.tagAt === 'ul' ? it.p[0] - 8 : it.p[0] + off[0];
          const ty = i => it.o.tagAt === 'ul' ? it.p[1] - fs * 0.55 + fs * 0.82 * (i - TL.length + 1) : it.p[1] + off[1] + (it.o.tagAt ? fs * 0.82 * (i - TL.length + 1) - fs * 0.1 : fs * (0.95 + 0.85 * i));
          if (it.o.tag && top > 0.02) TL.forEach((ln, i) => { s += '<text class="ex-row"' + (it.o.tagAt === 'left' || it.o.tagAt === 'ul' ? ' text-anchor="end"' : '') + ' x="' + f(tx) + '" y="' + f(ty(i)) + '" font-size="' + f(fs * 0.72) + '" fill="' + (it.o.color || 'var(--ink)') + '" opacity="' + f(top) + '">' + ln + '</text>'; });
        });
        return s;
      }
    };
  }
  const sub = k => k === 'n' ? ['n', true] : [String(k), false];
  const X_ = (k, o) => { const [s, it] = sub(k); return math(o.p, [['x', 'i', {sub: s, subIt: it}]], o); };
  const XT_ = (k, o) => { const [s, it] = sub(k); return math(o.p, [['x', 'i', {sub: s, subIt: it, tilde: true}]], o); };
  const C_ = (k, o) => { const [s, it] = sub(k); return math(o.p, [['c', 'i', {sub: s, subIt: it}]], o); };

  // ---------- time and the lights ----------
  const clamp = x => max(0, min(1, x)), ease = x => { x = clamp(x); return x * x * (3 - 2 * x); };
  const ramp = (t, a, d) => ease((t - a) / d);
  // every symbol of the flow, and every point on M, is lit or not; lights fade over 0.3 s
  const SLOW = 1.5;
  function plan(kind) {
    const ev = {}, seg = [];
    let T = 0;
    const on = (id, t) => (ev[id] = ev[id] || []).push([t, 1]);
    const off = (id, t) => (ev[id] = ev[id] || []).push([t, 0]);
    const keepC = (k) => kind === 'OL' || isStart(k + 1);       // does C_k outlive step k?
    on('xstar', 0.2); on('x0', 0.5); T = 1.4;
    const con = (k, which) => { seg.push({type: 'con', k, which, t0: T, t1: T + 7.4}); };
    for (let k = 1; k <= 5; k++) {
      if (k <= 2) {   // steps 1 and 2 in full: tangent plane, the step, the turn to its great circle, the retraction
        seg.push({type: 'plane', k, t0: T, t1: T + 2.4});
        on('a' + k, T + 0.8);
        // step 1: its section, then back to the sphere; step 2: its section runs straight into the construction of x~_2
        seg.push({type: 'section', k, t0: T + 2.2, t1: T + (k === 1 ? 7.2 : 6.0), stay: k === 2});
        const hit = T + 4.6;
        on('x' + k, hit); off('x' + (k - 1), hit + (k === 2 ? 0.6 : 1.1)); off('a' + k, hit + 0.6);
        T += k === 1 ? 7.4 : 6.0;
      } else {        // steps 3-5: one curved arrow along the sphere, named by the update, to x_k
        seg.push({type: 'hop', k, t0: T, t1: T + 5.0});
        on('a' + k, T + 0.6);
        const hit = T + 2.4;
        on('x' + k, hit); off('x' + (k - 1), hit + 0.6); off('a' + k, hit + 1.2);
        T += 5.2;
      }
      if (k === 1) { seg.push({type: 'note', k: 1, t0: T, t1: T + 6.0}); on('xt1', T + 0.6); on('nx1', T + 0.6); off('nx1', T + 4.0); on('C1', T + 1.5); on('nc1', T + 1.5); off('nc1', T + 4.0); T += 6.2; }
      else if (k === 2) {   // x~_2 = C_2: half way from x~_1 to x_2
        con(2, 'avg'); on('xt2', T + 5.0); off('xt1', T + 5.4); on('C2', T + 5.0); if (!keepC(1)) off('C1', T + 5.4); T += 7.6;
      } else if (k === 3) {   // x~_3 = c_3: a third of the way from x~_2 to x_3 (batch 1 = {1, 2, 3})
        con(3, 'avg'); on('xt3', T + 5.0); off('xt2', T + 5.4); on('C3', T + 5.0); if (!keepC(2)) off('C2', T + 5.4); T += 7.6;
      } else if (k === 4) {   // x4 starts batch 2: c4 = x4; x~4 slides toward x4, unlabelled
        seg.push({type: 'slide', k, t0: T + 0.8, t1: T + 3.0}); on('xt4', T + 2.6); off('xt3', T + 2.9); T += 4.0;
        on('C4', T); T += 1.6;
      } else if (k === 5) {   // x~_5 slides toward x_5, unlabelled; then c_5: half way from c_4 to x_5, built
        seg.push({type: 'slide', k, t0: T + 0.8, t1: T + 3.0}); on('xt5', T + 2.6); off('xt4', T + 2.9); T += 4.0;
        con(5, 'batch'); on('C5', T + 5.0); if (!keepC(4)) off('C4', T + 5.6); T += 7.6;
      } else {
        seg.push({type: 'slide', k, t0: T, t1: T + 1.8});
        on('xt' + k, T + 1.4); off('xt' + (k - 1), T + 1.7); T += 2.0;
        if (k === 3) { on('C3', T); if (!keepC(2)) off('C2', T + 0.4); T += 1.0; }        // batch 1 = {1, 2, 3}: C3 = x~3
        if (k === 4) { on('C4', T); T += 1.2; }                                              // x4 starts batch 2: C4 = x4
      }
    }
    // fast to K1
    for (let k = 6; k <= K1; k++) {
      seg.push({type: 'quick', k, t0: T, t1: T + 0.5});
      on('a' + k, T); on('x' + k, T + 0.15); off('a' + k, T + 0.35); off('x' + (k - 1), T + 0.3);
      on('xt' + k, T + 0.3); off('xt' + (k - 1), T + 0.45); on('C' + k, T + 0.35); if (!keepC(k - 1)) off('C' + (k - 1), T + 0.45);
      T += 0.55;
    }
    T += 0.4;
    const est = (k) => {
      seg.push({type: 'est', k, kind, t0: T, t1: T + 18.6});
      on('gam' + k, T + 12.6); off('gam' + k, T + 13.8);
      T += 19.2;
    };
    est(K1);
    // fast to n - 1: every point named as it moves, the panels following each step
    const t11 = T, DT = 0.22;
    for (let k = K1 + 1; k <= N - 1; k++) {
      const a = t11 + (k - K1 - 1) * DT;
      seg.push({type: 'live', k, t0: a, t1: a + DT});
      on('x' + k, a); off('x' + (k - 1), a + 0.15); on('xt' + k, a + 0.1); off('xt' + (k - 1), a + 0.2);
      on('C' + k, a + 0.14); if (!keepC(k - 1)) off('C' + (k - 1), a + 0.24);
    }
    on('dots', t11); off('dots', t11 + (N - K1 - 2) * DT + 0.2);
    T = t11 + (N - K1 - 1) * DT + 0.8;
    // the last step, x_{n-1} to x_n, in detail as the first ones; then x~_n and C_n
    seg.push({type: 'hop', k: N, t0: T, t1: T + 5.0}); on('a' + N, T + 0.6);
    on('x' + N, T + 2.4); off('x' + (N - 1), T + 3.0); off('a' + N, T + 3.6); T += 5.2;
    seg.push({type: 'slide', k: N, t0: T + 0.8, t1: T + 3.0}); on('xt' + N, T + 2.6); off('xt' + (N - 1), T + 2.9); T += 4.0;
    seg.push({type: 'slide', k: N, which: 'C', t0: T + 0.8, t1: T + 3.0}); on('C' + N, T + 2.6); if (!keepC(N - 1)) off('C' + (N - 1), T + 2.9); on('nameOut', T + 4.1); T += 5.3;   // c_n: 1/l_n of the way from c_{n-1} to x_n
    est(N);
    const A = seg.find(g => g.type === 'quick').t0;   // the slow part ends here
    return {ev, seg, A, END: T + 0.5 + A * (SLOW - 1)};
  }
  const PLANS = {NOL: plan('NOL'), OL: plan('OL')};
  // the clock on screen against the plan: steps 1 to 5 play SLOW times slower, the rest as planned
  const warp = (pl, t) => t < pl.A * SLOW ? t / SLOW : t - pl.A * (SLOW - 1);
  function light(pl, id, t) {   // 0 (out) .. 1 (lit)
    const e = pl.ev[id]; if (!e) return 0;
    let v = 0, at = -1e9, from = 0;
    for (const [s, x] of e) { if (s > t) break; from = v; v = x; at = s; }
    const u = clamp((t - at) / 0.3);
    return from + (v - from) * ease(u);
  }
  const active = (pl, type, t) => pl.seg.filter(s => s.type === type && t >= s.t0 && t < s.t1 + 0.0001);
  function stepAt(pl, t) { let k = 0; for (let i = 1; i <= N; i++) if (light(pl, 'x' + i, t) > 0.5 || (pl.ev['x' + i] && pl.ev['x' + i][0][0] <= t)) k = i; return k; }

  // ---------- the camera on M: as in the earlier version, a rotation (rows) with a zoom and a focus point; turns are
  // slerps of rotations, so the sphere turns at a steady rate. Turning to face a great circle flattens the picture:
  // the sphere becomes a circle, the tangent plane a tangent line.
  const lookRows = (D, U) => { const z = unit(D), x = unit(cross(U, z)), y = cross(z, x); return [x, y, z]; };
  const X0 = RUN.x[0];
  const CSv = (R, Z = 1, fp = null, b = 0) => ({R, Z, f: fp || [0, 0, 0], b: fp ? b : 0});
  const W0 = unit(add(X0, XS, -dot(X0, XS)));
  const BASE = (() => {   // x* near the top; the start x0 off to the left side
    for (const sg of [1, -1]) { const w = rotate(W0, XS, sg * 1.0), R = lookRows(add(mul(XS, cos(1.0)), w, sin(1.0)), XS); if (dot(R[0], X0) < 0) return CSv(R); }
  })();
  const facingRows = (a, u) => [u, a, cross(u, a)];      // u to the right, a up: we look straight at their great circle
  function obliqueAlong(n0, tt, a) {                     // the tangent plane at n0 seen a radians off its normal, tt left to right
    const r0 = unit(add(tt, n0, -dot(tt, n0))), w = cross(n0, r0), d = unit(add(mul(n0, cos(a)), w, -sin(a)));
    return [r0, cross(d, r0), d];
  }
  function quatOf(M) {
    const [a, b, c] = M, tr = a[0] + b[1] + c[2]; let q;
    if (tr > 0) { const k = sqrt(tr + 1) * 2; q = [0.25 * k, (c[1] - b[2]) / k, (a[2] - c[0]) / k, (b[0] - a[1]) / k]; }
    else if (a[0] > b[1] && a[0] > c[2]) { const k = sqrt(1 + a[0] - b[1] - c[2]) * 2; q = [(c[1] - b[2]) / k, 0.25 * k, (a[1] + b[0]) / k, (a[2] + c[0]) / k]; }
    else if (b[1] > c[2]) { const k = sqrt(1 + b[1] - a[0] - c[2]) * 2; q = [(a[2] - c[0]) / k, (a[1] + b[0]) / k, 0.25 * k, (b[2] + c[1]) / k]; }
    else { const k = sqrt(1 + c[2] - a[0] - b[1]) * 2; q = [(b[0] - a[1]) / k, (a[2] + c[0]) / k, (b[2] + c[1]) / k, 0.25 * k]; }
    const nq = hypot(...q); return q.map(v => v / nq);
  }
  function matOf(q) { const [w, x, y, z] = q; return [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]; }
  function blendRows(A, B, u) {
    if (u <= 0) return A; if (u >= 1) return B;
    const qa = quatOf(A); let qb = quatOf(B), d = qa[0] * qb[0] + qa[1] * qb[1] + qa[2] * qb[2] + qa[3] * qb[3];
    if (d < 0) { qb = qb.map(v => -v); d = -d; }
    let q; if (d > 0.9995) q = qa.map((v, i) => v + (qb[i] - v) * u);
    else { const th = acos(min(1, d)), s0 = sin((1 - u) * th) / sin(th), s1 = sin(u * th) / sin(th); q = qa.map((v, i) => v * s0 + qb[i] * s1); }
    const nq = hypot(...q); return matOf(q.map(v => v / nq));
  }
  const blendCS = (A, B, u) => {
    const Z = Math.exp(Math.log(A.Z) + (Math.log(B.Z) - Math.log(A.Z)) * u), FA = mul(A.f, A.b), FB = mul(B.f, B.b);
    // zooming in, the target's offset from the view's centre falls like 1/zoom (it never leaves the screen); zooming out, the reverse
    const w = B.Z >= A.Z ? 1 - (1 - u) * A.Z / Z : u * B.Z / Z;
    return {R: blendRows(A.R, B.R, u), Z, f: add(mul(FA, 1 - w), FB, w), b: 1, sy: (A.sy || 0) * (1 - u) + (B.sy || 0) * u};
  };
  let CAM = null;
  // persp > 0 looks from a finite distance (a few view-widths away): what is nearer is drawn larger
  function setCam(c, persp = 0) {
    const M = L.M, MR = (L.thumb ? 0.44 : 0.4) * min(M[2], M[3]), r = c.Z * MR, cx0 = M[0] + M[2] / 2, cy0 = M[1] + M[3] / 2 + (L.thumb ? 0 : L.narrow ? 6 : 12) + (c.sy || 0);
    const F = mul(c.f, c.b);
    CAM = {R: c.R, r, Z: c.Z, F, k: persp, cx: cx0 - r * dot(c.R[0], F), cy: cy0 + r * dot(c.R[1], F)};
  }
  const pr = p => {
    if (!CAM.k) return [CAM.cx + CAM.r * dot(CAM.R[0], p), CAM.cy - CAM.r * dot(CAM.R[1], p)];
    const d = add(p, CAM.F, -1), sc = 1 / max(0.25, 1 - CAM.k * dot(CAM.R[2], d) * CAM.Z / 3.2);
    const fx = CAM.cx + CAM.r * dot(CAM.R[0], CAM.F), fy = CAM.cy - CAM.r * dot(CAM.R[1], CAM.F);
    return [fx + CAM.r * sc * dot(CAM.R[0], d), fy - CAM.r * sc * dot(CAM.R[1], d)];
  };
  const facing = p => dot(CAM.R[2], p) >= -1e-9;
  function sphere(gridOp = 1) {
    const rim = CAM.k ? Array.from({length: 97}, (_, i) => pr(add(mul(CAM.R[0], cos(2 * PI * i / 96)), CAM.R[1], sin(2 * PI * i / 96)))) : null;
    let s = rim ? polygon(rim, 'fill="url(#ex-ball)"') : circle([CAM.cx, CAM.cy], CAM.r, 'url(#ex-ball)');
    const curves = [];
    for (const hh of [-0.6, -0.2, 0.2, 0.6]) { const rr = sqrt(1 - hh * hh); curves.push(t => [hh, rr * cos(t), rr * sin(t)]); }
    for (let i = 0; i < 6; i++) { const a = PI * i / 6; curves.push(t => [cos(t), sin(t) * cos(a), sin(t) * sin(a)]); }
    let front = [], back = [];
    curves.forEach(fn => { let run = [], vis = null; for (let i = 0; i <= 72; i++) { const p = fn(2 * PI * i / 72), v = facing(p); if (vis !== null && v !== vis) { (vis ? front : back).push(run); run = [run[run.length - 1]]; } vis = v; run.push(pr(p)); } (vis ? front : back).push(run); });
    s += grp(gridOp, back.map(r => poly(r, 'stroke="var(--soft)" stroke-width="0.9" stroke-dasharray="3 5" opacity=".35"')).join('') + front.map(r => poly(r, 'stroke="var(--soft)" stroke-width="0.9" opacity=".6"')).join(''));
    return s + (rim ? poly(rim, 'stroke="var(--soft)" stroke-width="1.3"') : circle([CAM.cx, CAM.cy], CAM.r, 'none', 1, 'stroke="var(--soft)" stroke-width="1.3"'));
  }
  function greatCircle(a, u, col, w = 2.4) {   // the great circle through a in the direction u: solid in front, dashed behind
    let front = [], back = [], run = [], vis = null;
    for (let i = 0; i <= 260; i++) { const th = i <= 160 ? -0.5 + i / 160 : 0.5 + (2 * PI - 1) * (i - 160) / 100, p = add(mul(a, cos(th)), u, sin(th)), v = facing(p); if (vis !== null && v !== vis) { (vis ? front : back).push(run); run = [run[run.length - 1]]; } vis = v; run.push(pr(p)); }
    (vis ? front : back).push(run);
    return back.map(r => poly(r, 'stroke="' + col + '" stroke-width="' + f(w * 0.7) + '" stroke-dasharray="3 5" opacity=".4"')).join('') + front.map(r => poly(r, 'stroke="' + col + '" stroke-width="' + f(w) + '" opacity=".9"')).join('');
  }
  const arcPts = (a, b, n = 24, upto = 1) => { const out = []; for (let i = 0; i <= n; i++) out.push(pr(slerp(a, b, upto * i / n))); return out; };
  function planePatch(p, h, col, op, fillOp = 0.12) {
    const [u, w] = basis(p), cs = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => pr(add(add(p, u, h * i), w, h * j)));
    return grp(op, polygon(cs, 'fill="' + col + '" fill-opacity="' + fillOp + '" stroke="' + col + '" stroke-width="1.2" stroke-opacity=".7"'));
  }
  const star = (p, r, col) => { const pts = []; for (let i = 0; i < 10; i++) { const a = -PI / 2 + i * PI / 5, rr = i % 2 ? r * 0.45 : r; pts.push([p[0] + rr * cos(a), p[1] + rr * sin(a)]); } return polygon(pts, 'fill="' + col + '"'); };
  const arrowHead = (a, b, col, s = 9) => { const d = [b[0] - a[0], b[1] - a[1]], l = hypot(d[0], d[1]) || 1, ux = d[0] / l, uy = d[1] / l; return polygon([b, [b[0] - s * ux + s * 0.5 * uy, b[1] - s * uy - s * 0.5 * ux], [b[0] - s * ux - s * 0.5 * uy, b[1] - s * uy + s * 0.5 * ux]], 'fill="' + col + '"'); };
  const KAP = 0.1;   // tangent-plane drawing scale on M

  // ---------- one frame ----------
  function frame(kind, t) {
    const pl = PLANS[kind]; t = warp(pl, t);
    let s = '';
    const M = L.M, cv = camAt(pl, t);
    setCam(cv.cam, cv.persp || 0);
    s += '<clipPath id="ex-m"><rect x="' + M[0] + '" y="' + M[1] + '" width="' + M[2] + '" height="' + M[3] + '" rx="10"/></clipPath>';
    s += '<rect x="' + M[0] + '" y="' + M[1] + '" width="' + M[2] + '" height="' + M[3] + '" rx="10" fill="var(--lilac)"/>';
    s += '<g clip-path="url(#ex-m)">' + sphereScene(kind, pl, t, cv.flat) + '</g>';
    s += math([M[0] + 14, M[1] + 30], [['M', 'c']], {size: L.fs + 3, color: 'var(--muted)'});
    s += panels(kind, pl, t);
    s += flow(kind, pl, t);
    return s;
  }
  // the camera now: base; turned to face a step's great circle (flat); or, for an estimate, x~ on top and the zoom
  const stepZ = k => min(k === N ? 100 : 6, max(1.7, 0.78 / max(len(RUN.step[k]), k === N ? 0.005 : 0.05)));
  function stepFrame(k) { const p = RUN.x[k - 1], v = RUN.step[k]; return CSv(facingRows(p, unit(v)), stepZ(k), add(p, v, 0.5), 1); }
  const slideFrame = (k, which) => {   // side-on to the arc from x~_{k-1} (or c_{k-1}) toward x_k, close enough to see the new point leave
    const a = which === 'C' ? RUN.C[k - 1] : RUN.avg[k - 1], b = RUN.x[k], th = acos(min(1, dot(a, b))), mid = slerp(a, b, 0.35), e = unit(add(b, a, -1)), M = L.M, MR = 0.4 * min(M[2], M[3]);
    const Z = min(k === N ? 60 : 9, max(2, 0.6 * M[2] / (th * MR)));
    return CSv(sideRows(mid, e, 0.5), Z, mul(mid, 1 - 0.06 * M[3] / (Z * MR)), 1);
  };
  const hopFrame = k => {
    const a = RUN.x[k - 1], b = RUN.x[k], th = acos(min(1, dot(a, b))), mid = slerp(a, b, 0.5), e = unit(add(b, a, -1)), M = L.M, MR = 0.4 * min(M[2], M[3]);
    const Z = min(k === N ? 150 : 8, max(2, 0.55 * M[2] / (th * MR)));
    return CSv(sideRows(mid, e, 0.42), Z, mul(mid, 1 - 0.08 * M[3] / (Z * MR)), 1);
  };
  const liftFrame = k => CSv(BASE.R, min(5, max(2.2, 0.7 / len(RUN.step[k]))), add(RUN.x[k - 1], RUN.step[k], 0.5), 1);
  const lastFrame = () => CSv(BASE.R, stepZ(N) * 0.85, add(RUN.x[N - 1], RUN.step[N], 0.5), 1);   // the last step seen from the base direction
  const conFrom = g => g.which === 'avg' ? RUN.avg[g.k - 1] : RUN.C[g.k - 1];
  function conFrame(g) {
    const a = conFrom(g), iv = Rinv(a, RUN.x[g.k]), m = len(iv);
    if (g.k === N) { const fr = g.which === 'avg' ? 1 / g.k : 1 / RUN.ell[g.k]; return CSv(facingRows(a, unit(iv)), min(600, max(2, 0.8 / max(m * fr, 1e-5))), add(a, iv, fr * 1.2), 1); }
    return CSv(facingRows(a, unit(iv)), min(14, max(1.8, 1.5 / max(m, 0.03))), add(a, iv, 0.42), 1); }
  function conClose(g) {   // closer still on the short step to the fraction and back, so R can be read
    const a = conFrom(g), iv = Rinv(a, RUN.x[g.k]), m = len(iv), fr = g.which === 'avg' ? 1 / g.k : 1 / RUN.ell[g.k], F = conFrame(g);
    const M = L.M, MR = 0.4 * min(M[2], M[3]);   // the step a -> a + iv/k across about 3/4 of the view: both ends stay on screen
    return CSv(F.R, min(60, max(F.Z, 0.72 * M[2] / (MR * max(m * fr, 1e-3)))), add(a, iv, fr * 0.5), 1); }
  const conCam = (g, u) => g.k !== 3 ? conFrame(g) : blendCS(conFrame(g), conClose(g), ramp(u, 3.4, 1.0));   // only 1/3 needs a closer look
  const towardStar = p => { const d = add(XS, p, -dot(XS, p)); return len(d) > 1e-3 ? unit(d) : BASE.R[0]; };
  // for the estimate at x~_k. The ellipse is drawn at a fixed size (ELL across its long half-axis), the same on M
  // from the moment it is drawn, so it grows with the sphere when the view closes in.
  const sideRows = (p, e0, tl) => { const e = unit(add(e0, p, -dot(e0, p))), w = cross(p, e);   // a true rotation, so a blend into or out of it is seamless
    return [e, add(mul(p, cos(tl)), w, sin(tl)), add(mul(w, -cos(tl)), p, sin(tl))]; };
  // the estimate's clock: eu maps its time u to the earlier plan (side view held 1 s longer; a look at T_x*M at 13.6-17.2)
  const eu = u => u < 3.6 ? u : u < 4.6 ? 3.6 : u < 13.6 ? u - 1 : u < 17.2 ? 12.6 : u - 4.6;
  function estFrames(k, kind) {
    const p = RUN.avg[k], P = estPlane(k, kind), e = towardStar(p), M = L.M, MR = 0.4 * min(M[2], M[3]);
    // side-on, the plane level on top, looking a little down onto it, zoomed to the means
    const Zs = max(2.4, min(14, 0.5 * M[2] / (P.spread * MR)));
    const side = {...CSv(sideRows(p, e, 0), Zs, p, 1), sy: -0.2 * M[3]};   // the plane edge-on, the eye in it: a line
    // face-on
    const Z = max(1.6, min(9, 0.42 * min(M[2], M[3]) / (P.spread * 1.15 * MR)));
    const face = CSv([e, cross(p, e), p], Z, p, 1);
    // side-on to the geodesic from x~ to x*, close enough that the slide can be seen
    const mid = unit(add(p, XS)), th = acos(min(1, dot(p, XS))), e2 = unit(add(XS, p, -1));
    const Zl = max(1.6, min(60, 0.8 * M[2] / ((th + 2.6 * max(P.ell, 0.03)) * MR)));
    const local = CSv(sideRows(mid, e2, 0.26), Zl, mul(mid, 1 - 0.1 * M[3] / (Zl * MR)), 1);
    const [su, sw] = basis(XS), star = CSv([su, sw, XS], max(1.6, 0.42 * min(M[2], M[3]) / (0.34 * MR)), XS, 1);   // T_x*M as the bottom panel shows it
    return {side, face, local, star, MR};
  }
  const NEAR = CSv(BASE.R, 2.0, slerp(RUN.x[N - 1], XS, 0.5), 1);
  function baseAt(pl, t) {   // the base view, moving in close for the last step
    const a = pl.seg.find(g => g.type === 'live'), e = pl.seg.find(g => g.type === 'est' && g.k === N);
    if (t < a.t0 || t >= e.t0) return BASE;
    return blendCS(BASE, NEAR, ramp(t, a.t0, 1.6));
  }
  function camAt(pl, t) {
    const B = baseAt(pl, t);
    for (const g of pl.seg) {
      if (g.type === 'slide' && (g.k === 4 || g.k === 5 || g.k === N)) {
        const nx = pl.seg.find(h => h.type === 'slide' && h.k === g.k && h.t0 > g.t0), end = nx ? nx.t0 - 0.8 : g.t1 + 1.0;
        if (t >= g.t0 - 0.8 && t < end) {
          const hp = pl.seg.find(h => h.type === 'hop' && h.k === g.k), pv = pl.seg.find(h => h.type === 'slide' && h.k === g.k && h.t0 < g.t0);
          const A = pv ? slideFrame(pv.k, pv.which) : hp ? hopFrame(g.k) : B, S = slideFrame(g.k, g.which), w = ramp(t, g.t0 - 0.8, 1.2);
          return {cam: nx ? blendCS(A, S, w) : blendCS(blendCS(A, S, w), B, ramp(t, g.t1 - 0.2, 1.2)), flat: 0};
        }
      }
      if (g.type === 'note' && t >= g.t0 && t < g.t1) {   // closer, while x~_1 and c_1 are named and explained
        const P = [RUN.x[1], RUN.avg[1], RUN.C[1]].reduce((s, p) => add(s, p), [0, 0, 0]), F = CSv(BASE.R, 3.2, mul(P, 1 / 3), 1);
        return {cam: blendCS(B, F, ramp(t, g.t0, 1.2) * (1 - ramp(t, g.t1 - 1.6, 1.4))), flat: 0}; }
      if (g.type === 'hop') {   // into the view of the slide that follows, if one does, without the sphere in between
        const sl = pl.seg.find(h => h.type === 'slide' && h.k === g.k);
        if (t >= g.t0 && t < (sl ? sl.t0 - 0.8 : g.t1)) return {cam: blendCS(B, hopFrame(g.k), ramp(t, g.t0, 1.2) * (sl ? 1 : 1 - ramp(t, g.t1 - 1.2, 1.2))), flat: 0};
      }
      // steps 3-5: the 3D view moves in on the step, which is drawn and retracted there
      if (g.type === 'plane' && g.k >= 3 && g.k <= 5 && t >= g.t0 && t < g.t1) return {cam: blendCS(B, liftFrame(g.k), ramp(t, g.t0, 1.1)), flat: 0};
      if (g.type === 'section' && g.lift && t >= g.t0 && t < g.t1) return {cam: blendCS(liftFrame(g.k), B, ramp(t, g.t1 - 1.0, 1.0)), flat: 0};
      if (g.type === 'section' && t >= g.t0 && t < g.t1) { const u = t - g.t0, d = g.t1 - g.t0, fl = ramp(u, 0.5, 0.8) * (g.stay ? 1 : 1 - ramp(u, d - 1.0, 1.0)); return {cam: blendCS(B, g.stay ? conFrame(pl.seg.find(h => h.type === 'con' && h.k === g.k)) : stepFrame(g.k), fl), flat: fl}; }
      if (g.type === 'con' && g.k === 2 && t >= g.t0 && t < g.t1) {   // straight on from step 2's section: turn within the plane of the page
        const u = t - g.t0, back = ramp(u, 6.1, 1.2), sec = conCam(g, u);
        return {cam: blendCS(sec, B, back), flat: 1 - back}; }
      if (g.type === 'con' && t >= g.t0 && t < g.t1) { const u = t - g.t0, fl = ramp(u, 0.3, 1.2) * (1 - ramp(u, 6.1, 1.2)); return {cam: blendCS(B, conCam(g, u), fl), flat: fl}; }
      if (g.type === 'est' && t >= g.t0 && (t < g.t1 || g.k === N)) {
        const U = t - g.t0, u = eu(U), F = estFrames(g.k, g.kind), B0 = g.k === N ? NEAR : BASE;
        let cam = u < 1.6 ? blendCS(B0, F.side, ease(u / 1.6)) : u < 3.6 ? F.side : u < 5.0 ? blendCS(F.side, F.face, ease((u - 3.6) / 1.4)) : u < 7.0 ? F.face
          : u < 8.6 ? blendCS(F.face, F.local, ease((u - 7.0) / 1.6)) : F.local;
        if (U >= 13.6) cam = U < 17.2 || g.k === N ? blendCS(F.local, F.star, ease((U - 13.6) / 1.4)) : blendCS(F.star, BASE, ease((U - 17.2) / 1.4));
        const back = g.k === N ? 0 : ramp(U, 17.2, 1.4);   // the last one stays on T_x*M to the end
        return {cam, flat: ramp(u, 0.4, 1.2) * (1 - back) * 0.7, persp: ramp(u, 0.2, 1.4) * (1 - back)};
      }
    }
    return {cam: B, flat: 0};
  }
  // points lit on M follow the lights of the flow; every label goes through one label set, so none covers another
  const RLAB = (base, k, o = {}) => [['R', 'i', o.sup ? {sup: o.sup} : {}]];   // in a 2D section: just R or R^-1
  const EC = {};   // per run kind: c_k's corner while x~_10's estimate is looked at (fixed, worked out once)
  function estCorners(kind, pl, view = 'side') {
    const key = kind + view + L.M.join(',') + L.fs; if (EC[key]) return EC[key];   // per layout too
    const e = pl.seg.find(g => g.type === 'est' && g.k === K1), FF = estFrames(K1, kind), F = view === 'mid' ? blendCS(FF.side, FF.face, 0.6) : FF[view], keep = CAM, at = e.t0 + 3;
    setCam(F, 1);
    const fs = L.fs, zs = max(0.75, min(1.12, F.Z / 1.8)), d = 11 * zs, w = fs * 1.35;
    const off = c => c === 'll2' ? [-d * 0.55 - w, d * 0.55 + fs * 1.75] : c === 'lr2' ? [d * 0.55, d * 0.55 + fs * 1.75] : c === 'll' ? [-d * 0.55 - w, d * 0.55 + fs * 0.8] : c === 'ur' ? [d * 0.55, -d * 0.55] : c === 'ul' ? [-d * 0.55 - w, -d * 0.55] : [d * 0.55, d * 0.55 + fs * 0.8];
    const hit = (b, c) => max(0, min(b.x + b.w, c.x + c.w) - max(b.x, c.x)) * max(0, min(b.y + b.h, c.y + c.h) - max(b.y, c.y));
    const obst = [], placed = [], out = {};
    const dot0 = (p, r) => obst.push({x: p[0] - r, y: p[1] - r, w: 2 * r, h: 2 * r});
    for (let k = 0; k <= N; k++) { if (light(pl, 'x' + k, at) > 0.02) dot0(pr(RUN.x[k]), 5); if (k && light(pl, 'xt' + k, at) > 0.02) dot0(pr(RUN.avg[k]), 6); }
    const XT = pr(RUN.avg[K1]), XP = pr(XS), XN = pr(RUN.x[K1]); dot0(XP, 8);
    placed.push({x: XT[0] - fs, y: XT[1] - 11 - fs * 1.9, w: fs * 2, h: fs * 1.6}, {x: XP[0] + 4, y: XP[1] - 6 - fs * 1.4, w: fs * 1.4, h: fs * 1.3}, {x: XN[0] + 4, y: XN[1] + 4, w: fs * 1.9, h: fs * 1.3});   // x~_10 above, x* beside, x_10 below right
    const ks = []; for (let k = 1; k <= K1; k++) if (light(pl, 'C' + k, at) > 0.02) { ks.push(k); dot0(pr(RUN.C[k]), 4.5); }
    ks.forEach(k => {
      const p = pr(RUN.C[k]); let best = null;
      ['ll', 'lr', 'ul', 'ur', 'll2', 'lr2'].forEach((c, i) => {
        const o = off(c), b = {x: p[0] + o[0], y: p[1] + o[1] - fs * 0.78, w, h: fs * 1.15};
        const sc = placed.reduce((a, q) => a + 3 * hit(b, q), 0) + obst.reduce((a, q) => a + hit(b, q), 0) + i * 2;
        if (!best || sc < best.sc) best = {c, b, sc};
      });
      out[k] = best.c; placed.push(best.b);
    });
    CAM = keep;
    return (EC[key] = out);
  }
  function sphereScene(kind, pl, t, flat = 0) {
    let s = sphere(1 - 0.85 * flat);
    const LB = labelSet(), top = [];
    // in a 2D section (a step's or a construction's), only its own points are drawn: the rest fade with the turn
    const cur = pl.seg.filter(g => ['plane', 'section', 'con', 'slide'].includes(g.type) && t >= g.t0 - 0.2 && t < g.t1 + 0.3).pop();
    const focus = !cur ? null : cur.type === 'con' ? new Set([(cur.which === 'avg' ? 'xt' : 'C') + (cur.k - 1), 'x' + cur.k, (cur.which === 'avg' ? 'xt' : 'C') + cur.k, ...(cur.which === 'avg' && cur.k <= 3 ? ['C' + (cur.k - 1), 'C' + cur.k] : [])])
      : cur.type === 'slide' ? new Set(['xt' + (cur.k - 1), 'x' + cur.k, 'xt' + cur.k]) : new Set(['x' + (cur.k - 1), 'x' + cur.k]);
    const flatView = cur && (cur.type === 'con' || (cur.type === 'section' && !cur.lift));
    const dim0 = id => !flatView ? 1 : focus.has(id) ? (cur.type === 'con' && cur.k === 2 && id !== 'x2' ? ramp(t, cur.t0, 0.8) : 1) : 1 - flat;
    const dim = id => dim0(id) * (id === 'xstar' ? 1 : 1 - starOut);
    const secMix = flatView ? flat : 0;   // how far the view has turned into a 2D section
    const eS = pl.seg.find(g => g.type === 'est' && t >= g.t0 && (t < g.t1 + 1.2 || g.k === N));
    const starOut = eS ? ramp(t - eS.t0, 13.6, 1.0) * (eS.k === N ? 1 : 1 - ramp(t - eS.t0, 17.2, 0.6)) : 0;   // facing T_x*M: other points fade
    const resId = cur && cur.type === 'con' ? (cur.which === 'avg' ? 'xt' : 'C') + cur.k : null;   // the point a construction makes: named below it
    // x*
    const xs = light(pl, 'xstar', t) * dim('xstar'), ps = pr(XS);
    if (facing(XS) && xs > 0.01) { top.push(grp(xs, star(ps, 7, 'var(--green)'))); LB.pt(ps, 7); LB.add(ps, [['x', 'i', {sub: '⋆'}]], {color: 'var(--green)', op: xs, pt: true, at: [9, -9]}, 5, 9); }
    // the detailed steps: the tangent plane at x_{k-1} and the step in it; its great circle; the turn to face that circle;
    // the retraction along the ray to the centre. In the flat view the plane is seen edge-on: the tangent line.
    active(pl, 'plane', t).concat(active(pl, 'section', t)).filter((g, i, A) => A.findIndex(h => h.k === g.k) === i).forEach(g0 => {
      const k = g0.k, P0 = pl.seg.find(h => h.type === 'plane' && h.k === k), S0 = pl.seg.find(h => h.type === 'section' && h.k === k);
      const p = RUN.x[k - 1], v = RUN.step[k], tip = add(p, v), u = t - S0.t0;
      const fu = S0.stay ? 3.0 : S0.t1 - S0.t0 - 1.5, out = 1 - ramp(u, fu, 0.3);   // x_{k-1}, the step, R and the plane leave together
      const op = min(ramp(t, P0.t0, 0.6), out), opP = S0.stay ? ramp(t, P0.t0, 0.6) : op;
      s += planePatch(p, k === N ? len(v) * 1.5 : max(0.45, len(v) * 1.3), 'var(--purple)', opP, 0.08);
      if (!S0.lift) s += grp(min(ramp(u, 0, 0.5), S0.stay ? 1 - ramp(u, 3.4, 0.6) : out), greatCircle(p, unit(v), 'var(--rust)'));
      const grow = ramp(t, P0.t0 + 0.7, 0.7), A = pr(p), B = pr(add(p, v, max(0.02, grow)));
      s += grp(op, line(A, B, 'stroke="var(--ink)" stroke-width="2.6"') + arrowHead(A, B, 'var(--ink)'));
      const A2 = pr(add(p, v));
      LB.add(pr(add(p, v, 0.5)), stepParts(k), {size: L.fs - 1, op: op * ramp(t, P0.t0 + 1.2, 0.5), above: true, dir: [A2[0] - A[0], A2[1] - A[1]]}, 6, 4);
      const go = ramp(u, 1.3, 1.1);
      if (go > 0 && u < fu + 0.4) {
        const O = pr([0, 0, 0]), T2 = pr(tip), Lx = len(tip), m = pr(mul(tip, 1 / (1 + (Lx - 1) * go))), fo = out;
        s += grp(fo, (S0.lift ? '' : line(T2, O, 'stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="3 5"')) + line(T2, m, 'stroke="var(--purple)" stroke-width="2.4"') + arrowHead(T2, m, 'var(--purple)') + circle(m, 5.5, 'var(--ink)'));
        LB.add([(T2[0] + m[0]) / 2, (T2[1] + m[1]) / 2], RLAB('x', k - 1), {color: 'var(--purple)', op: ramp(u, 1.4, 0.4) * fo}, 4, 4);
      }
    });
    // steps 3-5: a curved arrow along the sphere from x_{k-1} to x_k, named x_k = R_{x_{k-1}}(-gamma_k grad f(x_{k-1}, xi_k))
    active(pl, 'hop', t).forEach(g => {
      const k = g.k, a = RUN.x[k - 1], b = RUN.x[k], u = t - g.t0, grow = ramp(u, 0.6, 1.6), op = 1 - ramp(u, g.t1 - g.t0 - 1.7, 0.5);   // gone before the view turns back
      if (grow > 0.01) {
        const P = arcPts(a, b, 32, grow); s += grp(op, poly(P, 'stroke="var(--ink)" stroke-width="2.4"') + arrowHead(P[P.length - 2], P[P.length - 1], 'var(--ink)'));
        const m = pr(slerp(a, b, 0.5)), A0 = pr(a), B0 = pr(b);
        LB.add(m, [['R', 'i', {sub: 'x', subIt: true, subsub: k === N ? 'n−1' : String(k - 1), subsubIt: k === N}], ['(', 'r'], ...stepParts(k), [')', 'r']], {size: L.fs - 2, op: op * ramp(u, 1.2, 0.5), above: true, dir: [B0[0] - A0[0], B0[1] - A0[1]]}, 6, 4);
      }
    });
    // x~_2 and C_5 in detail: R^-1 takes x_k along its ray to the tangent line, a fraction of the way, R back to the circle
    active(pl, 'con', t).forEach(g => {
      const u = t - g.t0, a = conFrom(g), b = RUN.x[g.k], iv = Rinv(a, b), fr = g.which === 'avg' ? 1 / g.k : 1 / RUN.ell[g.k], part = add(a, iv, fr);
      const col = g.which === 'avg' ? 'var(--purple)' : 'var(--rust)', op = min(ramp(u, 0, 0.4), 1 - ramp(u, 5.6, 0.5)), base = g.which === 'avg' ? 'xt' : 'C', kb = g.k - 1;
      s += g.k === 2 ? planePatch(a, max(0.45, len(RUN.step[2]) * 1.3), 'var(--purple)', 1 - ramp(u, 5.6, 0.5), 0.08) : planePatch(a, max(0.45, len(iv) * 1.4), 'var(--purple)', op, 0.08);
      s += grp(op, greatCircle(a, unit(iv), col));
      const O = pr([0, 0, 0]), A = pr(a), B = pr(b), TP = pr(add(a, iv)), H = pr(part), u1 = ramp(u, 1.3, 1.0);
      if (u1 > 0) {
        s += grp(op, line(O, B, 'stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="3 5"') + (() => { const e = [B[0] + (TP[0] - B[0]) * u1, B[1] + (TP[1] - B[1]) * u1]; return line(B, e, 'stroke="' + col + '" stroke-width="2.4"') + (u1 > 0.15 ? arrowHead(B, e, col) : ''); })());   // R^-1: a solid arrow, as R
        LB.add(TP, RLAB(base, kb, {sup: '−1'}), {color: col, op: op * ramp(u, 1.8, 0.4), at: [5, L.fs * 1.35]}, 4, 4);
      }
      const u2 = ramp(u, 2.3, 0.6), u3 = ramp(u, 2.8, 0.6);
      if (u2 > 0) s += grp(op * (1 - 0.6 * u3), line(A, [A[0] + (TP[0] - A[0]) * u2, A[1] + (TP[1] - A[1]) * u2], 'stroke="' + col + '" stroke-width="1.6" opacity=".6"'));
      if (u3 > 0) { const e = [A[0] + (H[0] - A[0]) * u3, A[1] + (H[1] - A[1]) * u3]; s += grp(op, line(A, e, 'stroke="' + col + '" stroke-width="2.8"') + arrowHead(A, e, col)); LB.add([(A[0] + H[0]) / 2, (A[1] + H[1]) / 2], (g.k === N ? (g.which === 'avg' ? [['1/', 'r'], ['n', 'i']] : [['1/', 'r'], ['ℓ', 'i', {sub: 'n', subIt: true}]]) : [['1/' + (g.which === 'avg' ? g.k : RUN.ell[g.k]), 'r']]), {color: col, op: op * ramp(u, 3.1, 0.3), over: true}, 4, 3); }
      const u4 = ramp(u, 4.4, 0.6);   // R, once the view has closed in
      if (u4 > 0) {
        const hv = len(part), m = pr(mul(part, 1 / (1 + (hv - 1) * u4)));
        s += grp(op, line(H, O, 'stroke="var(--muted)" stroke-width="1.2" stroke-dasharray="3 5"') + line(H, m, 'stroke="' + col + '" stroke-width="2.4"') + arrowHead(H, m, col) + circle(m, 6, col));
        LB.add([(H[0] + m[0]) / 2, (H[1] + m[1]) / 2], RLAB(base, kb), {color: col, op: op * ramp(u, 4.5, 0.3), right: true}, 4, 4);
      }
    });
    // iterates, averages, batch means: dots first (obstacles), labels after
    const live = pl.seg.filter(g => g.type === 'live' && t >= g.t0 && t < g.t1 + 0.4).pop();
    const say = id => true;   // every lit point keeps its name (focus kept for reference)
    const lop = (k, o) => live && k === live.k ? min(1, o * 3) : o;   // the current point's name shows at once
    const e10 = pl.seg.find(g => g.type === 'est' && g.k === K1), fast = t >= e10.t0 + 6.4;
    const cN = pl.seg.find(g => g.type === 'slide' && g.k === N && g.which === 'C'), late = t >= (pl.ev.nameOut ? pl.ev.nameOut[0][0] + 1.0 : cN.t1 + 0.4);   // the last names fade on the sphere first
    const named = k => (!fast && k <= K1) || (k >= N - 1 && !late) || (live && k === live.k);
    const sb = k => k === N ? ['n', true] : k === N - 1 ? ['n−1', true] : [String(k), false];
    const lid = (k, w) => live && k === live.k ? 'cur-' + w : undefined;
    for (let k = 0; k <= N; k++) { const o = light(pl, 'x' + k, t) * dim('x' + k); if (o > 0.02 && facing(RUN.x[k])) { const p = pr(RUN.x[k]); top.push(circle(p, 3.4, 'var(--ink)', o)); LB.pt(p, 5); if (named(k) && say('x' + k)) LB.add(p, [['x', 'i', {sub: sb(k)[0], subIt: sb(k)[1]}]], {op: lop(k, o) * (k === N ? 1 - clamp((t - (pl.ev.nameOut ? pl.ev.nameOut[0][0] : 1e9)) / 1.0) : 1), pt: true, side: k === 5 ? 'll' : 'lr'}, 2); } }
    [...active(pl, 'slide', t), ...active(pl, 'quick', t)].forEach(g => {
      const k = g.k, isC = g.which === 'C', a = isC ? RUN.C[k - 1] : RUN.avg[k - 1], b = RUN.x[k], o = min(ramp(t, g.t0, 0.2), 1 - ramp(t, g.t1 - 0.5, 0.3)), col = isC ? 'var(--rust)' : 'var(--purple)';
      s += grp(o * 0.8, poly(arcPts(a, b), 'stroke="' + col + '" stroke-width="1.6" stroke-dasharray="4 5"'));
      if (false) LB.add(pr(slerp(a, b, isC ? 0.14 : 0.08)), isC ? [['1/', 'r'], ['ℓ', 'i', {sub: 'n', subIt: true}]] : [['1/', 'r'], ['n', 'i']], {color: col, size: L.fs - 3, op: o, over: !isC, below: isC}, 1, 3);   // c's name is above its point: 1/l_n goes below the arc
    });
    for (let k = 1; k <= N; k++) { const o = light(pl, 'xt' + k, t) * dim('xt' + k); if (o <= 0.02) continue; const p = pr(RUN.avg[k]); top.push(circle(p, 4, 'var(--purple)', o, 'stroke="var(--paper)" stroke-width="1.1"')); LB.pt(p, 6); if ((named(k) || k === N) && say('xt' + k)) LB.add(p, [['x', 'i', {sub: sb(k)[0], subIt: sb(k)[1], tilde: true}]], {color: 'var(--purple)', op: lop(k, o), pt: true, side: k === 1 ? 'll' : 'lr', side2: 'lr', mix: secMix, over: k === K1 || k === N, tag: k === 1 ? 'average iterate' : null, tagAt: 'left', tagOp: light(pl, 'nx1', t)}, 2); }
    const U10 = t - e10.t0, e10v = [ramp(U10, 0, 1.2) * (1 - ramp(U10, 8.0, 1.2)), ramp(U10, 4.6, 0.9)];   // x~_10's estimate seen side-on, then turning face-on
    for (let k = 1; k <= N; k++) {
      const o = light(pl, 'C' + k, t) * dim('C' + k); if (o <= 0.02) continue;
      const p = pr(RUN.C[k]); top.push(circle(p, 3.2, 'var(--rust)', o, 'stroke="var(--paper)" stroke-width="0.9"')); LB.pt(p, 4.5);
      const onCN = pl.ev['C' + N] ? pl.ev['C' + N][0][0] : 1e9, isCur = live && k === live.k, nOut = k === N - 1 ? 1 - clamp((t - onCN) / 0.5) : k === N ? 1 - clamp((t - (pl.ev.nameOut ? pl.ev.nameOut[0][0] : 1e9)) / 1.0) : 1, nm = isCur || (kind === 'NOL' ? named(k) : ((!fast && k <= K1) || (k >= N - 1 && !late)));
      // a new batch begins here: say so for a few seconds (non-overlapping: at a batch start; overlapping: every mean)
      const on0 = pl.ev['C' + k] ? pl.ev['C' + k][0][0] : -1e9, fresh = !fast && (kind === 'OL' ? k === 2 : k === 4) && t - on0 < 2.0 && t >= on0;
      if (nm && say('C' + k)) LB.add(p, [['c', 'i', {sub: sb(k)[0], subIt: sb(k)[1]}]], {color: 'var(--rust)', op: lop(k, o) * nOut, pt: true, side: k === 1 || k === 4 || k === 5 ? 'ur' : k === N - 1 ? 'ul' : 'll', side2: 'll', mix: secMix, tag: k === 1 ? 'batch means of\nthe first batch' : fresh ? 'new batch' : null, tagAt: k === 1 ? 'ul' : k === 4 ? 'right' : null, tagOp: k === 1 ? light(pl, 'nc1', t) : 1, ...(e10v[0] > 0 && k <= K1 ? {more: [[estCorners(kind, pl)[k], e10v[0]], [estCorners(kind, pl, 'mid')[k], e10v[1]]]} : {})}, isCur ? 3 : 1);
    }
    // the estimate: x~_k on top, its tangent plane, the means dropped onto it, the ellipse, Gamma to x*
    pl.seg.filter(g => g.type === 'est').forEach(g => { if (t >= g.t0 && (t < g.t1 + 1.2 || g.k === N)) s += estScene(kind, g, t, LB, top); });
    return s + top.join('') + LB.render();
  }
  const add2 = (p, o) => [p[0] + o[0], p[1] + o[1]];
  const SB = k => k === N ? {sub: 'n', subIt: true} : k === N - 1 ? {sub: 'n−1', subIt: true} : {sub: String(k)};
  const stepParts = k => [['−', 'r'], ['γ', 'i', SB(k)], [' grad ', 'r'], ['f', 'i'], ['(', 'r'], ['x', 'i', SB(k - 1)], [', ', 'r'], ['ξ', 'i', SB(k)], [')', 'r']];
  function ellipse3(p, S, k = 1) { const c = chol(S), out = []; for (let i = 0; i <= 72; i++) { const a = 2 * PI * i / 72, v = mat2(c, [2 * cos(a), 2 * sin(a)]); out.push(add(p, ambient(p, v), k)); } return out; }
  // the tangent plane at x~_k with the kept batch means dropped onto it (orthogonal projection), and their spread
  const KAPE = 0.25 / (2 * sqrt(max(SIG[0][0], SIG[1][1])));
  const estPlane = (() => { const memo = {}; return (k, kind = 'NOL') => {
    const key = kind + k; if (memo[key]) return memo[key];
    const p = RUN.avg[k], E = kept(kind, k).map(i => { const c = RUN.C[i], q = add(c, p, 1 - dot(c, p)); return {i, c, q, b: coords(p, add(q, p, -1)), l: RUN.ell[i]}; });
    const S = estimate(RUN, kind, k).S;   // the same Sigma~_k as the panel shows
    const tr = S[0][0] + S[1][1], lmax = tr / 2 + sqrt(max(0, (S[0][0] - S[1][1]) ** 2 / 4 + S[0][1] ** 2));
    const spread = max(0.06, ...E.map(e => hypot(e.b[0], e.b[1]))), reach = max(0.12, spread, 2 * sqrt(lmax));
    // one scale for every ellipse on M (KAPE): the true Sigma's long half-axis is 0.25 there, and Sigma~_10, Sigma~_n keep
    // their sizes relative to it, as in the panels
    const esc = KAPE, ell = KAPE * 2 * sqrt(max(lmax, 1e-12));
    return (memo[key] = {E, S, spread, reach, h: reach * 1.15, ell, esc});
  }; })();
  function estScene(kind, g, t, LB, top) {
    const k = g.k, p = RUN.avg[k], U = t - g.t0, u = eu(U), P = estPlane(k, kind);
    let s = '';
    const fade = k === N ? 1 : 1 - ramp(U, 17.4, 0.8);
    // the tangent plane: just over the means, then cut down round the ellipse once it is drawn
    const hBig = P.spread * 1.15, hSmall = max(0.06, P.ell * 1.35), h = hBig + (hSmall - hBig) * ramp(u, 6.4, 0.6);
    const planeOp = min(ramp(u, 1.4, 0.6), 1 - ramp(u, 8.8, 0.3));
    s += planePatch(p, h, 'var(--purple)', planeOp, 0.14);
    // each kept mean is carried straight up to the plane along a dashed line (no point is drawn there)
    const drop = ramp(u, 2.0, 1.4), lineOp = min(drop, 1 - ramp(u, 6.2, 0.6));
    // solid lines that pulse, rising from each kept mean to the plane
    const pulse = 0.55 + 0.45 * (0.5 + 0.5 * sin(2 * PI * 1.6 * t));
    P.E.forEach(e => { const a = pr(e.c), q = pr(e.q); s += grp(lineOp * pulse, line(a, [a[0] + (q[0] - a[0]) * drop, a[1] + (q[1] - a[1]) * drop], 'stroke="var(--rust)" stroke-width="1.8" stroke-linecap="round"')); });
    // facing the plane, the ellipse they give (drawn at its fixed size on M)
    const tr = ramp(u, 5.0, 1.4), ell = ellipse3(p, P.S, P.esc).map(pr);
    if (tr > 0 && u < 9.1) s += grp(1 - ramp(u, 8.8, 0.3), poly(ell.slice(0, max(2, round(ell.length * tr))), 'stroke="var(--purple)" stroke-width="2.8"'));
    // seen from the side, the geodesic to x*, and the plane with its ellipse sliding along it into T_x*M
    const arcOp = ramp(u, 8.4, 0.6) * fade;
    // facing T_x*M, only the two ellipses and their names stay (the geodesic, Gamma, the moving plane fade)
    const keep = 1 - ramp(U, 13.6, 1.0) * (k === N ? 1 : 1 - ramp(U, 17.2, 0.6));
    if (arcOp > 0) {
      s += grp(arcOp * keep, poly(arcPts(p, XS, 24, ramp(u, 8.4, 0.8)), 'stroke="var(--purple)" stroke-width="2.2" stroke-dasharray="6 5"'));
      const mv = ramp(u, 9.2, 2.6), ax = unit(cross(p, XS)), th = acos(min(1, dot(p, XS))) * mv;
      const [bu, bw] = basis(p), cs = [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => pr(rotate(add(add(p, bu, hSmall * i), bw, hSmall * j), ax, th)));
      // T_{x*}M and the true Sigma's ellipse there, while the plane slides in
      s += planePatch(XS, max(hSmall, 0.33), 'var(--green)', arcOp * 0.9, 0.1) + grp(arcOp, poly(ellipse3(XS, SIG, KAPE).map(pr), 'stroke="var(--green)" stroke-width="2.4"'));
      s += grp(arcOp * keep, polygon(cs, 'fill="var(--purple)" fill-opacity=".14" stroke="var(--purple)" stroke-width="1.3"')) + grp(arcOp, poly(ellipse3(p, P.S, P.esc).map(q => pr(rotate(q, ax, th))), 'stroke="var(--purple)" stroke-width="2.6"' + (mv > 0.98 ? ' stroke-dasharray="7 5"' : '')));
      s += grp(arcOp * keep, circle(pr(rotate(p, ax, th)), 4, 'var(--purple)', 1));
      // facing T_x*M: name the two ellipses, as the bottom panel compares them
      const nameOp = arcOp * ramp(U, 14.6, 0.6);
      if (nameOp > 0.02) {
        const tE = ellipse3(p, P.S, P.esc).map(q => pr(rotate(q, ax, th))), sE = ellipse3(XS, SIG, KAPE).map(pr);
        const right = tE.reduce((a, b) => b[0] > a[0] ? b : a), topS = sE.reduce((a, b) => b[1] < a[1] ? b : a);
        const Kn = k === N ? 'n' : String(k), G = ['Γ', 'r', {sub: 'x', subIt: true, subTilde: true, subsub: Kn, subsubIt: k === N, sup: 'x', supIt: true, supStar: true}];   // Gamma from x~_k to x_*
        LB.add(right, [['(', 'r'], G, [')', 'r', {sup: '⊤'}], ['Σ', 'r', {tilde: true, sub: Kn, subIt: k === N}], G], {color: 'var(--purple)', op: nameOp, right: true}, 6, 2);
        LB.add(topS, [['Σ', 'r']], {color: 'var(--green)', op: nameOp, over: true}, 6, 2);
      }
      LB.add(pr(slerp(p, XS, 0.5)), [['Γ', 'r']], {color: 'var(--purple)', op: arcOp * keep * ramp(u, 9.2, 0.4)}, 4, 4);
    }
    return s;
  }
  // ---------- the two panels on the right ----------
  function chol(C) { const a = sqrt(max(C[0][0], 1e-12)), b = C[1][0] / a; return [[a, 0], [b, sqrt(max(C[1][1] - b * b, 1e-12))]]; }
  const mat2 = (A, v) => [A[0][0] * v[0] + A[0][1] * v[1], A[1][0] * v[0] + A[1][1] * v[1]];
  const ellPts = (S, n = 80) => { const c = chol(S); return Array.from({length: n + 1}, (_, i) => { const a = 2 * PI * i / n; return mat2(c, [2 * cos(a), 2 * sin(a)]); }); };
  function panelBox(R, title, right, col) {
    const [x, y, w, h] = R, cx = x + w / 2, cy = y + h / 2 + 10;
    let s = '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="10" fill="var(--paper)" stroke="var(--line)" stroke-width="1.3"/>';
    s += line([x + 14, cy], [x + w - 14, cy], 'stroke="var(--line)" stroke-width="1"') + line([cx, y + 34], [cx, y + h - 10], 'stroke="var(--line)" stroke-width="1"');
    s += title + right;
    return s;
  }
  const pmap = (R, v) => [R[0] + R[2] / 2 + L.pscale * v[0], R[1] + R[3] / 2 + 10 - L.pscale * v[1]];
  function clipRect(id, R) { return '<clipPath id="' + id + '"><rect x="' + R[0] + '" y="' + (R[1] + 26) + '" width="' + R[2] + '" height="' + (R[3] - 26) + '"/></clipPath>'; }
  function panels(kind, pl, t) {
    const T = L.top, B = L.bot, fs = L.fs;
    // which estimate the panels show now, and how much of it
    let k = 0, draw = 0, moved = 0, gflash = 0;
    pl.seg.forEach(g => {
      if (g.type === 'est' && t >= g.t0) {
        const u = t - g.t0;
        const v = eu(u);
        if (g.k === N && v < 5.0) { k = N - 1; draw = 1; moved = 1 - ramp(v, 4.2, 0.8); }   // Sigma~_{n-1} stays until Sigma~_n is drawn
        else { k = g.k; draw = ramp(v, 5.0, 1.4); moved = ramp(v, 11.8, 0.8); }
        gflash = max(gflash, light(pl, 'gam' + g.k, t));
      }
      if (g.type === 'live' && t >= g.t0) { k = g.k; draw = 1; moved = 1; }
    });
    const tTitle = math([T[0] + 12, T[1] + 26], [['T', 'i', {sub: 'x', subIt: true, subTilde: true, subsub: 'n', subsubIt: true}], ['M', 'c']], {size: fs});
    const tRight = k ? math([T[0] + T[2] - 12, T[1] + 26], [['Σ', 'r', {tilde: true, sub: k === N ? 'n' : k === N - 1 ? 'n−1' : String(k), subIt: k >= N - 1}]], {size: fs, color: 'var(--purple)', anchor: 'end'}) : '';
    const bTitle = math([B[0] + 12, B[1] + 26], [['T', 'i', {sub: 'x', subIt: true, subsub: '⋆'}], ['M', 'c']], {size: fs});
    const bRight = math([B[0] + B[2] - 12, B[1] + 26], [['Σ', 'r']], {size: fs, color: 'var(--green)', anchor: 'end'});
    let s = clipRect('ex-pt', T) + clipRect('ex-pb', B);
    s += panelBox(T, tTitle, tRight) + panelBox(B, bTitle, bRight);
    // Sigma: what asymptotic normality gives, always there
    s += '<g clip-path="url(#ex-pb)">' + poly(ellPts(SIG).map(v => pmap(B, v)), 'stroke="var(--green)" stroke-width="2.6"') + circle(pmap(B, [0, 0]), 4, 'var(--green)');
    if (k && moved > 0) { const TS = transport(RUN, k, estimate(RUN, kind, k).S); s += grp(moved, poly(ellPts(TS).map(v => pmap(B, v)), 'stroke="var(--purple)" stroke-width="2.4" stroke-dasharray="7 5"')); }
    s += '</g>';
    s += '<g clip-path="url(#ex-pt)">' + circle(pmap(T, [0, 0]), 4, 'var(--purple)');
    if (k) {
      const E = estimate(RUN, kind, k);
      const pts = ellPts(E.S).map(v => pmap(T, v)), n = max(2, round(pts.length * draw));
      if (draw > 0) s += poly(pts.slice(0, n), 'stroke="var(--purple)" stroke-width="2.6"');
    }
    s += '</g>';
    // Gamma between them, lighting up when the ellipse is carried
    const gcol = gflash > 0.05 ? 'var(--purple)' : 'var(--muted)', gw = 1.6 + 1.6 * gflash;
    if (L.gamma === 'v') {
      const x = T[0] + T[2] / 2, a = [x, T[1] + T[3] + 6], b = [x, B[1] - 6];
      s += line(a, b, 'stroke="' + gcol + '" stroke-width="' + f(gw) + '"') + arrowHead(a, b, gcol, 8 + 3 * gflash) + math([x + 12, (a[1] + b[1]) / 2 + 7], [['Γ', 'r']], {color: gcol, size: fs + 2 * gflash});
    } else {
      const y = T[1] + T[3] / 2, a = [T[0] + T[2] + 6, y], b = [B[0] - 6, y];
      s += line(a, b, 'stroke="' + gcol + '" stroke-width="' + f(gw) + '"') + arrowHead(a, b, gcol, 8 + 3 * gflash) + math([(a[0] + b[0]) / 2, y - 12], [['Γ', 'r']], {color: gcol, size: fs + 2 * gflash, anchor: 'middle'});
    }
    return s;
  }
  function subsubN(p) { const fs = L.fs; return '<text class="geom-math" x="' + f(p[0] + fs * 0.55 + fs * 0.7 * 0.55 + 1) + '" y="' + f(p[1] + fs * 0.28 + fs * 0.25) + '" font-size="' + f(fs * 0.5) + '" fill="var(--ink)">n</text>'; }

  // ---------- the flow of the algorithm ----------
  function flow(kind, pl, t) {
    const R = L.flow, COLS = [...Array(K1 + 1).keys(), null, N - 1, N], cw = R[2] / COLS.length, fs = L.ffs;
    const cx = j => R[0] + cw * (j + 0.5), yC = R[1] + R[3] * 0.2, yX = R[1] + R[3] * 0.55, yT = R[1] + R[3] * 0.9;
    const tone = v => 0.22 + 0.78 * v;
    const lit = id => light(pl, id, t);
    let s = '<rect x="' + R[0] + '" y="' + (R[1] - 6) + '" width="' + R[2] + '" height="' + (R[3] + 4) + '" rx="10" fill="var(--lilac)" opacity=".55"/>';
    const arrowH = (a, b, v, col = 'var(--ink)') => grp(tone(v), line(a, b, 'stroke="' + col + '" stroke-width="1.3"') + arrowHead(a, b, col, 6));
    const nm = k => k === N ? ['n', true] : k === N - 1 ? ['n−1', true] : [String(k), false];
    // the names of the two outer rows, in the room that column 0 leaves
    const word = (txt, y, col) => '<text class="ex-row" x="' + f(cx(0) + cw * 0.5 + fs * 0.1) + '" y="' + f(y) + '" font-size="' + f(fs * (L.narrow ? 0.56 : 0.7)) + '" text-anchor="end" fill="' + col + '">' + txt + '</text>';
    if (cw * 1.1 > fs * 4.6) s += word('batch means', yC + fs * 0.3, 'var(--rust)');
    else s += word('batch', yC - fs * 0.15, 'var(--rust)') + word('means', yC + fs * 0.6, 'var(--rust)');
    s += word('averages', yT + fs * 0.3, 'var(--purple)');
    COLS.forEach((k, j) => {
      const x = cx(j);
      if (k === null) {   // the dots: lit while the run goes fast
        const v = lit('dots');
        const d0 = pl.ev.dots[0][0], ph = ((t - d0) / 0.75 % 1 + 1) % 1 * 3.6 - 0.3, gap = fs * 0.36;   // a light running left to right
        [[yC, 'var(--rust)'], [yX, 'var(--ink)'], [yT, 'var(--purple)']].forEach(([y, col]) => { for (let i = 0; i < 3; i++) { const b = v > 0.02 ? max(0, 1 - abs(ph - i) / 0.9) : 0; s += circle([x + (i - 1) * gap, y], fs * (0.085 + 0.04 * b * v), col, tone(v) * (1 - 0.55 * v + 0.55 * v * b)); } });
        return;
      }
      const [sb, it] = nm(k), sz = k === N - 1 ? fs * 0.9 : fs;
      s += math([x, yX + fs * 0.35], [['x', 'i', {sub: sb, subIt: it}]], {anchor: 'middle', size: sz, op: tone(lit('x' + k))});
      if (k >= 1) {
        s += math([x, yC + fs * 0.35], [['c', 'i', {sub: sb, subIt: it}]], {anchor: 'middle', size: sz, color: 'var(--rust)', op: tone(lit('C' + k))});
        s += math([x, yT + fs * 0.35], [['x', 'i', {sub: sb, subIt: it, tilde: true}]], {anchor: 'middle', size: sz, color: 'var(--purple)', op: tone(lit('xt' + k))});
        s += arrowH([x, yX - fs * 0.75], [x, yC + fs * 0.65], max(lit('C' + k), 0) * (lit('x' + k) > 0.5 ? 1 : 0.5), 'var(--rust)');
        s += arrowH([x, yX + fs * 0.6], [x, yT - fs * 0.95], max(lit('xt' + k), 0) * (lit('x' + k) > 0.5 ? 1 : 0.5), 'var(--purple)');
      }
    });
    // the batches in use, as rounded boxes round their x's, each named B_k at its upper right.
    // non-overlapping: one box per batch, growing with it (its name moves to the newest x); overlapping: a box for every k, nested.
    const tOn = k => pl.ev['x' + k] ? pl.ev['x' + k][0][0] : Infinity;
    const colOf = k => k <= K1 ? k : k === N - 1 ? K1 + 2 : k === N ? K1 + 3 : K1 + 1;
    const startOf = k => { let a = k; while (!isStart(a)) a--; return a; };
    const shownK = [...Array(K1).keys()].map(i => i + 1).concat([N - 1, N]);
    const kc = shownK.filter(k => tOn(k) <= t).pop() || 0;
    const box = (a, b, inset, name, op) => {
      const x0 = cx(colOf(a)) - fs * 0.85 - inset, x1 = cx(colOf(b)) + fs * 0.95 + inset, y0 = yX - fs * 0.95 - inset, y1 = yX + fs * 0.62 + inset;
      let g = '<rect x="' + f(x0) + '" y="' + f(y0) + '" width="' + f(x1 - x0) + '" height="' + f(y1 - y0) + '" rx="' + f(fs * 0.45) + '" fill="none" stroke="var(--rust)" stroke-width="1.2" opacity="' + f(0.75 * op) + '"/>';
      g += math([x1 + 1, y0 - 2], [['B', 'i', {sub: name, subIt: name === 'n' || name === 'n−1'}]], {size: fs * 0.6, color: 'var(--rust)', op});   // outside, at the top right corner
      return g;
    };
    const nm2 = k => k === N ? 'n' : k === N - 1 ? 'n−1' : String(k);
    if (kind === 'NOL') {
      const starts = shownK.filter(k => isStart(k) && tOn(k) <= t).concat(kc >= N - 1 ? [startOf(N)] : []);
      [...new Set(starts)].forEach(a => {
        let e = a; while (e + 1 <= N && !isStart(e + 1)) e++;   // the batch's end
        const b = min(e, kc); if (b < a) return;
        const show = shownK.includes(b) ? b : null; if (show === null && b < N - 1) { s += box(a, min(e, K1 + 1) === e ? e : K1, 0, nm2(min(e, K1)), 0.5); return; }
        s += box(a, b, 0, nm2(b), ramp(t, tOn(b), 0.4));
      });
    } else {
      shownK.filter(k => tOn(k) <= t).forEach(b => { const a = startOf(b); s += box(a, b, min(b - a, 4) * 1.8, nm2(b), ramp(t, tOn(b), 0.4)); });
    }
    for (let j = 1; j < COLS.length; j++) {
      const k = COLS[j], pk = COLS[j - 1], a = cx(j - 1) + fs * (pk === N - 1 ? 1.3 : 0.75), b = cx(j) - fs * (k === N - 1 ? 1.4 : 0.85);
      const real = k !== null && pk !== null;           // a step drawn in full (not into or out of the dots)
      const v = real ? lit('a' + k) : lit('dots');
      s += arrowH([a, yX], [b, yX], v);
      if (real && cw > fs * 2.6) {
        const [sb, it] = nm(k);
        s += math([(a + b) / 2, yX - fs * 0.45], [['ξ', 'i', {sub: sb, subIt: it}]], {size: fs * 0.72, anchor: 'middle', op: tone(v)});
        s += math([(a + b) / 2, yX + fs * 0.95], [['γ', 'i', {sub: sb, subIt: it}]], {size: fs * 0.72, anchor: 'middle', op: tone(v)});
      }
      if (j >= 2) {
        s += arrowH([a, yT], [b, yT], real ? lit('xt' + k) : lit('dots'), 'var(--purple)');
        if (!real || !isStart(k)) s += arrowH([a, yC], [b, yC], real ? lit('C' + k) : lit('dots'), 'var(--rust)');
      }
    }
    return s;
  }

  const DEFS = '<defs><radialGradient id="ex-ball" cx="38%" cy="30%" r="78%"><stop offset="0" stop-color="var(--paper)"/><stop offset="1" stop-color="var(--tint)"/></radialGradient></defs>';

  // ---------- the Research page figure: the first animation's sphere, still on its last view until hovered ----------
  if (strip) {
    const link = strip.closest('a') || strip, P = PLANS.NOL;
    let raf2 = 0, t0 = 0;
    const paint = tt => {
      layout(); const M = L.M;
      strip.innerHTML = '<svg class="geometry" viewBox="' + M.join(' ') + '" aria-hidden="true">' + DEFS + frame('NOL', tt) + '</svg>';
    };
    const still = () => paint(P.END - 0.05);
    const loop = now => { if (!t0) t0 = now; let tt = (now - t0) / 1000; if (tt > P.END) { t0 = now; tt = 0; } paint(tt); raf2 = requestAnimationFrame(loop); };
    const on = () => { if (raf2 || reduce) return; t0 = 0; strip.classList.add('playing'); raf2 = requestAnimationFrame(loop); };
    const off = () => { cancelAnimationFrame(raf2); raf2 = 0; strip.classList.remove('playing'); still(); };
    link.addEventListener('mouseenter', on); link.addEventListener('mouseleave', off);
    link.addEventListener('focus', on); link.addEventListener('blur', off);
    still();
  }
  if (!host) return;

  // ---------- playback: each button plays its own animation from the start ----------
  let kind = 'NOL', t0 = 0, t = 0, playing = false, raf = 0, started = false;
  const btns = [...host.querySelectorAll('[data-variant]')], pause = host.querySelector('.ex-pause'), seek = host.querySelector('.ex-seek'), clock = host.querySelector('.ex-time');
  const PLAY = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5v11l9-5.5z" fill="currentColor"/></svg>', HOLD = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 2.5h3v11H4zM9 2.5h3v11H9z" fill="currentColor"/></svg>', AGAIN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 2.5a5.5 5.5 0 1 1-5.2 3.7" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M1.5 2.5l1.6 4 3.6-2.2z" fill="currentColor"/></svg>';
  const mmss = x => floor(x / 60) + ':' + String(floor(x % 60)).padStart(2, '0');
  const DESC = {
    NOL: 'Non-overlapping batch means, step by step. On the manifold, each step from x k minus 1 goes along minus gamma k times the stochastic gradient in the tangent plane, and the retraction brings its tip back to the sphere: x k. The average x tilde k and the batch mean c k follow. Only the means of finished batches are kept. At step 10 and at step n, the means give an ellipse in the tangent plane at x tilde, shown at the top right; parallel transport Gamma carries it to x star, where it is compared with the true covariance Sigma, bottom right. Under the panels, the flow of the algorithm lights up as it goes.',
    OL: 'Overlapping batch means, step by step: the same run, but every batch mean c k is kept, so the ellipse at the top right is built from all of them; parallel transport Gamma carries it to x star, where it is compared with the true covariance Sigma.'};
  const endOf = () => PLANS[kind].END;
  function draw() { svg.innerHTML = DEFS + frame(kind, t); if (seek && !seeking) seek.value = String(round(t / endOf() * 1000)); if (clock) clock.textContent = mmss(t) + ' / ' + mmss(endOf()); }
  let seeking = false;
  function tick(now) {
    t = min(endOf(), (now - t0) / 1000);
    draw();
    if (t >= endOf()) { playing = false; raf = 0; label(); return; }
    raf = requestAnimationFrame(tick);
  }
  function label() { if (pause) { const st = playing ? 'Pause' : (t >= endOf() ? 'Replay' : 'Play'); pause.setAttribute('aria-label', st); pause.innerHTML = playing ? HOLD : st === 'Replay' ? AGAIN : PLAY; } }
  function play() { if (t >= endOf()) t = 0; t0 = performance.now() - t * 1000; playing = true; started = true; if (!raf) raf = requestAnimationFrame(tick); label(); }
  function stop() { playing = false; if (raf) cancelAnimationFrame(raf); raf = 0; label(); }
  function choose(k) { kind = k; btns.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.variant === k))); svg.setAttribute('aria-label', DESC[k]); stop(); t = 0; play(); }
  btns.forEach(b => b.addEventListener('click', () => choose(b.dataset.variant)));
  if (pause) pause.addEventListener('click', () => playing ? stop() : play());
  if (seek) {   // the progress bar: drag to any moment; playing goes on from there
    let was = false;
    seek.addEventListener('pointerdown', () => { seeking = true; was = playing; stop(); });
    seek.addEventListener('input', () => { if (!seeking) { was = playing; stop(); } t = Number(seek.value) / 1000 * endOf(); draw(); label(); });
    const done = () => { if (!seeking && !was) return; seeking = false; if (was) play(); was = false; };
    seek.addEventListener('pointerup', done); seek.addEventListener('change', done);
  }
  svg.addEventListener('click', () => playing ? stop() : play());
  layout(); svg.setAttribute('aria-label', DESC[kind]);
  if (reduce) { t = endOf(); draw(); label(); }
  else {
    t = 0; draw(); label();
    if ('IntersectionObserver' in window) { const io = new IntersectionObserver(es => { if (es[0].isIntersecting && !started) { play(); io.disconnect(); } }, {threshold: 0.4}); io.observe(host); }
    else play();
  }
  if ('ResizeObserver' in window) { let w = host.clientWidth; new ResizeObserver(() => { if (abs(host.clientWidth - w) > 2) { w = host.clientWidth; layout(); draw(); } }).observe(host); }
  window.__explainer = {
    get kind() { return kind; }, get t() { return t; }, get playing() { return playing; }, get END() { return endOf(); },
    seek(x) { stop(); t = max(0, min(endOf(), x)); draw(); label(); },
    choose, plans: PLANS,
    dist: [K1, N - 1, N].map(k => acos(min(1, dot(RUN.avg[k], XS)))), est: k => { const P = estPlane(k, kind); return {h: P.h, spread: P.spread, ell: P.ell}; }, vN: len(RUN.step[N]), vN1: len(RUN.step[N - 1]),
    gap: {NOL: gapOf(RUN, 'NOL', N), OL: gapOf(RUN, 'OL', N)},
    kept: {NOL: kept('NOL', K1), OL: kept('OL', K1).length},
    trial(seed) { const r = build(seed); const flips = r.x.slice(1, 11).some((p, i) => dot(p, r.x[i]) < 0); return {seed, steps: r.step.slice(1, 5).map(len), far: acos(min(1, dot(r.avg[N], XS))), gapN: gapOf(r, 'NOL', N), gapO: gapOf(r, 'OL', N), gap10: gapOf(r, 'NOL', K1), flips, front: r.x.slice(0, 11).every(p => dot(p, BASE.R[2]) > 0.15)}; },
    check() {   // the maps agree with themselves
      const a = RUN.avg[N], b = RUN.C[5];
      return {retract: len(add(Rx(a, Rinv(a, b)), b, -1)), avgFirst: len(add(RUN.avg[1], RUN.x[1], -1)), cStart: len(add(RUN.C[4], RUN.x[4], -1))};
    }
  };
})();
