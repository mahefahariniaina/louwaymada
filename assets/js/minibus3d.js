/* LouWay Mada — minibus 3D sur socle tournant : portes et coffre ouvrants, visite intérieure.
   Tout est généré ici (aucune bibliothèque, aucun fichier 3D à télécharger).
   Vitesse : main.js ne charge ce fichier qu'à l'approche de la section, et les calculs lourds (formes, ombres
   fines) tournent dans un fil à part, ce même fichier relancé en « worker » : la page reste fluide.
   Mètres : +x avant, +y haut, +z côté droit. La carrosserie est une forme lisse (intersection arrondie
   de trois profils) ; vitres, optiques et décor sont peints sur une texture qui en fait le tour. */
(function () {
  'use strict';
  /* ================= petites maths ================= */
  const { min, max, abs, hypot, sqrt, cos, sin, tan, PI, exp, floor, round, atan2 } = Math;
  const clamp = (v, a, b) => max(a, min(b, v)), ss = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1);
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
  const mixv = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  function spline(P, n, closed) { // Catmull-Rom
    const o = [], L = P.length, g = i => closed ? P[(i + L) % L] : P[clamp(i, 0, L - 1)];
    for (let i = 0; i < (closed ? L : L - 1); i++) for (let k = 0; k < n; k++) {
      const t = k / n, a = g(i - 1), b = g(i), c = g(i + 1), d = g(i + 2);
      o.push(b.map((_, j) => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
    }
    if (!closed) o.push(P[L - 1].slice()); return o;
  }

  /* contours des ouvrants en (s, y) */
  function rounded(P, r, n = 5) { const o = []; P.forEach((b, i) => { const a = P[(i + P.length - 1) % P.length], c = P[(i + 1) % P.length], rr = b[2] === undefined ? r : b[2], la = hypot(a[0] - b[0], a[1] - b[1]), lc = hypot(c[0] - b[0], c[1] - b[1]), q = min(rr, la * .48, lc * .48), p0 = [b[0] + (a[0] - b[0]) * q / la, b[1] + (a[1] - b[1]) * q / la], p1 = [b[0] + (c[0] - b[0]) * q / lc, b[1] + (c[1] - b[1]) * q / lc]; for (let k = 0; k <= n; k++) { const t = k / n, u = 1 - t; o.push([u * u * p0[0] + 2 * u * t * b[0] + t * t * p1[0], u * u * p0[1] + 2 * u * t * b[1] + t * t * p1[1]]); } }); return o; }

  /* ================= atelier : fabrique les formes, puis les ombres fines (hors du fil de la page) ================= */
  function workshop(send) {
  /* ================= forme de la carrosserie ================= */
  const WX = [-1.52, 1.68], WY = .365, WR = .365;
  const SIDE = spline([[-2.42, .33], [-1, .33], [1, .33], [2.28, .31], [2.5, .37], [2.585, .55], [2.575, .76], [2.5, .95], [2.36, 1.075], [2.06, 1.2], [1.68, 1.31], [1.3, 1.545], [.9, 1.765], [.5, 1.875], [-.2, 1.925], [-1.2, 1.925], [-2, 1.885], [-2.3, 1.82], [-2.41, 1.66], [-2.5, 1.3], [-2.545, 1], [-2.56, .7], [-2.53, .45]], 3, true);
  const CROSS = spline([[0, .1], [.7, .22], [.89, .33], [.94, .55], [.958, .8], [.955, 1.03], [.935, 1.18], [.895, 1.36], [.835, 1.58], [.765, 1.78], [.7, 2], [.6, 2.4], [0, 2.5], [-.6, 2.4], [-.7, 2], [-.765, 1.78], [-.835, 1.58], [-.895, 1.36], [-.935, 1.18], [-.955, 1.03], [-.958, .8], [-.94, .55], [-.89, .33], [-.7, .22]], 2, true);
  const PLAN = spline([[2.75, 0], [2.66, .42], [2.42, .74], [2.05, .905], [1.5, .955], [0, .962], [-1.6, .96], [-2.15, .93], [-2.42, .8], [-2.55, .52], [-2.6, 0], [-2.55, -.52], [-2.42, -.8], [-2.15, -.93], [-1.6, -.96], [0, -.962], [1.5, -.955], [2.05, -.905], [2.42, -.74], [2.66, -.42]], 3, true);
  const seg = P => { const o = new Float64Array(P.length * 5); P.forEach((a, i) => { const b = P[(i + 1) % P.length], dx = b[0] - a[0], dy = b[1] - a[1]; o.set([a[0], a[1], dx, dy, 1 / (dx * dx + dy * dy)], i * 5); }); return o; };
  function poly(S, x, y) {
    let d = 1e9, ins = false;
    for (let i = 0; i < S.length; i += 5) {
      const ax = x - S[i], ay = y - S[i + 1], ex = S[i + 2], ey = S[i + 3]; let t = (ax * ex + ay * ey) * S[i + 4]; t = t < 0 ? 0 : t > 1 ? 1 : t;
      const px = ax - ex * t, py = ay - ey * t, q = px * px + py * py; if (q < d) d = q;
      if ((ay < 0) !== (ay - ey < 0) && ax < ex * ay / ey) ins = !ins;
    }
    return ins ? -sqrt(d) : sqrt(d);
  }
  // distances précalculées sur une grille de 1,25 cm puis interpolées : 20 fois plus rapide
  function table(P, x0, x1, y0, y1) {
    const h = .0125, w = Math.ceil((x1 - x0) / h) + 2, g = Math.ceil((y1 - y0) / h) + 2, S = seg(P); let T = new Float32Array(w * g);
    for (let j = 0; j < g; j++) for (let i = 0; i < w; i++) T[j * w + i] = poly(S, x0 + i * h, y0 + j * h);
    const mj = y0 === 0 && y1 < 2, mi = x0 === 0; // axes de symétrie : on lit en miroir
    for (let k = 0; k < 8; k++) for (const d of [0, 1]) { const U = T.slice(); for (let j = 0; j < g; j++) for (let i = 0; i < w; i++) { const o = j * w + i, n = d ? j : i, N = d ? g : w, q = d ? w : 1, sy = d ? mj : mi; if (n === N - 1 || (n === 0 && !sy)) continue; U[o] = ((n ? T[o - q] : T[o + q]) + 2 * T[o] + T[o + q]) / 4; } T = U; } // lissage : reflets sans facettes
    return (x, y) => { let a = (x - x0) / h, b = (y - y0) / h; a = a < 0 ? 0 : a > w - 1.001 ? w - 1.001 : a; b = b < 0 ? 0 : b > g - 1.001 ? g - 1.001 : b; const i = a | 0, j = b | 0, o = j * w + i; a -= i; b -= j; return (T[o] * (1 - a) + T[o + 1] * a) * (1 - b) + (T[o + w] * (1 - a) + T[o + w + 1] * a) * b; };
  }
  const S1 = table(SIDE, -3.2, 3.3, 0, 2.6), S2 = table(CROSS, 0, 1.6, 0, 2.5), S3 = table(PLAN, -3.2, 3.3, 0, 1.6);
  const smax = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * .25; };
  function f(x, y, z) {
    z = abs(z); const q = z * z / .9;
    const xs = x + (x > 0 ? .2 * q * ss(.2, 1.6, x) : -.07 * q * ss(-.6, -2, x)), ys = y + .1 * q * ss(1, 1.8, y);
    let d = smax(smax(S1(xs, ys), S2(z, y), .2), S3(x, z), .12);
    if (z > .45 && y < 1.1) for (const cx of WX) {
      const r = hypot(x - cx, y - WY);
      if (r < .7) { d -= .024 * exp(-(((r - .44) / .06) ** 2)) * ss(.6, .8, z); }
    }
    if (y < .72) { d -= .014 * ss(.6, .56, y) * ss(-1.04, -1, x) * ss(1.2, 1.16, x); d -= .022 * ss(.62, .5, y) * (ss(2.1, 2.3, x) + ss(-2.05, -2.2, x)); }
    return d;
  }
  function grad(x, y, z) { const e = .025; return norm([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), z < .004 ? 0 : f(x, y, z + e) - f(x, y, z - e)]); }
  function hit(p, dir) { // du dehors vers le dedans
    let a = 0, b = 0; for (; b < 1.2 && f(p[0] + dir[0] * b, p[1] + dir[1] * b, p[2] + dir[2] * b) > 0; b += .02) a = b;
    for (let i = 0; i < 12; i++) { const m = (a + b) / 2; f(p[0] + dir[0] * m, p[1] + dir[1] * m, p[2] + dir[2] * m) > 0 ? a = m : b = m; }
    return add(p, dir, (a + b) / 2);
  }
  /* abscisse s : tour de caisse, s = x sur le flanc, s = -LR au milieu arrière, +LF au milieu avant */
  const HALF = PLAN.slice(0, 31).reverse(), CUM = [0];
  for (let i = 1; i < 31; i++) CUM.push(CUM[i - 1] + hypot(HALF[i][0] - HALF[i - 1][0], HALF[i][1] - HALF[i - 1][1]));
  const S0 = (() => { for (let i = 1; i < 31; i++) if (HALF[i][0] > 0) return CUM[i - 1] + (0 - HALF[i - 1][0]); })();
  const LR = S0, LF = CUM[30] - S0;
  function sOf(x, z) {
    let d = 1e9, s = 0; z = abs(z);
    for (let i = 0; i < 30; i++) { const a = HALF[i], b = HALF[i + 1], ex = b[0] - a[0], ey = b[1] - a[1]; const t = clamp(((x - a[0]) * ex + (z - a[1]) * ey) / (ex * ex + ey * ey), 0, 1), q = hypot(x - a[0] - ex * t, z - a[1] - ey * t); if (q < d) { d = q; s = CUM[i] + t * (CUM[i + 1] - CUM[i]); } }
    return s - S0;
  }
  function at(s, y, off = 0) { // point de la carrosserie en (s, y)
    s = clamp(s + S0, 0, CUM[30] - 1e-6); let i = 0; while (CUM[i + 1] < s) i++;
    const a = HALF[i], b = HALF[i + 1], t = (s - CUM[i]) / (CUM[i + 1] - CUM[i]), n = norm([-(b[1] - a[1]), 0, b[0] - a[0]]);
    const p = hit([a[0] + (b[0] - a[0]) * t + n[0] * .1, y, a[1] + (b[1] - a[1]) * t + n[2] * .1], [-n[0], 0, -n[2]]), g = grad(p[0], p[1], max(0, p[2]));
    p[2] = max(0, p[2]); return Object.assign(add(p, g, off), { n: g });
  }
  const roof = (x, z) => hit([x, 2.2, z], [0, -1, 0])[1];

  /* maillage lisse (« surface nets »), moitié z >= 0, puis symétrie au rendu */
  const H = .04, NX = 136, NY = 44, NZ = 28, OX = -2.7, OY = .2, OZ = -H / 2;
  const V = new Float32Array((NX + 1) * (NY + 1) * (NZ + 1)).fill(1), id = (i, j, k) => (i * (NY + 1) + j) * (NZ + 1) + k;
  for (let i = 0; i <= NX; i += 4) for (let j = 0; j <= NY; j += 4) for (let k = 0; k < NZ; k += 4) {
    const c = f(OX + (i + 1.5) * H, OY + (j + 1.5) * H, OZ + (k + 1.5) * H), far = abs(c) > .3;
    for (let a = i; a < min(i + 4, NX + 1); a++) for (let b = j; b < min(j + 4, NY + 1); b++) for (let g = k; g < min(k + 4, NZ + 1); g++) V[id(a, b, g)] = far ? c : f(OX + a * H, OY + b * H, OZ + g * H);
  }
  const bodyV = [], bodyI = [], cell = new Int32Array(V.length).fill(-1), D = [id(1, 0, 0), id(0, 1, 0), id(0, 0, 1)];
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) for (let k = 0; k < NZ; k++) {
    const o = id(i, j, k); let n = 0, p = [0, 0, 0];
    for (let ax = 0; ax < 3; ax++) for (let q = 0; q < 4; q++) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, a = o + (q & 1) * D[u] + (q >> 1) * D[v], va = V[a], vb = V[a + D[ax]];
      if ((va < 0) !== (vb < 0)) { const c = [0, 0, 0]; c[u] = q & 1; c[v] = q >> 1; c[ax] = va / (va - vb); p = add(p, c); n++; }
    }
    if (!n) continue;
    p = [OX + (i + p[0] / n) * H, OY + (j + p[1] / n) * H, k ? OZ + (k + p[2] / n) * H : 0];
    let g; for (let r = 0; r < 3; r++) { g = grad(p[0], p[1], p[2]); p = add(p, g, -clamp(f(p[0], p[1], p[2]), -.03, .03)); if (!k) p[2] = 0; }
    cell[o] = bodyV.length / 7; bodyV.push(p[0], p[1], p[2], g[0], g[1], g[2], sOf(p[0], p[2]));
  }
  for (let i = 0; i < NX; i++) for (let j = 0; j < NY; j++) for (let k = 0; k < NZ; k++) {
    const o = id(i, j, k);
    for (let ax = 0; ax < 3; ax++) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3, c = [i, j, k]; if (!c[u] || !c[v]) continue;
      const a = V[o] < 0, b = V[o + D[ax]] < 0; if (a === b) continue;
      const q = [cell[o], cell[o - D[u]], cell[o - D[u] - D[v]], cell[o - D[v]]]; if (min(...q) < 0) continue;
      a ? bodyI.push(q[0], q[1], q[2], q[0], q[2], q[3]) : bodyI.push(q[0], q[2], q[1], q[0], q[3], q[2]);
    }
  }

  /* ================= pièces modelées ================= */
  const hex = (h, g = .2) => [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255, g];
  const C = { white: hex('F4F2EC', .6), chrome: hex('E6E8EB', 1.05), black: hex('16181B', .3), rubber: hex('1B1C1F', .1), rim: hex('BFC2C6', 1.52), brown: hex('5A4A40', .3), red: hex('C4121C', .65), blue: hex('1E9BD6', .6), steel: hex('A9AEB4', 1.35), lamp: hex('FFFFFF', .8), amber: hex('F08A00', .7), grey: hex('85878B', .22), greyL: hex('B4B5B8', .12), greyD: hex('4C4E53', .26), floor: hex('35373B', .05), dash: hex('6A6D72', .15), orange: hex('F57F0A', .5), lw: hex('0E4FD0', .5), straw: hex('D9B36C', .05), screen: hex('2F8BE8', .7), jamb: hex('CFCEC8', .3), seam: hex('C9CACC', .1), glow: hex('F6F6EE', .1), leather: hex('4C4E53', .3), brass: hex('D8A94E', 1.2), hide: hex('636261', .3), weave: hex('92918C', .12), plast: hex('9B9B9D', .24), dashD: hex('3D3E42', .2), silv: hex('B4B6BA', 1.42), lens: hex('E4E5E1', .82), carpet: hex('96938C', .04), alloy: hex('BDBEC0', 1.36), drape: hex('D9D3C7', .05), stitch: hex('4A4A49', .1) };
  const G = { fix: [[], []], inn: [[], []], floor: [[], []], fl: [[], []], fr: [[], []], sl: [[], []], sr: [[], []], tail: [[], []] }; let cur = G.fix;
  const vtx = (p, n, c) => { cur[0].push(p[0], p[1], p[2], n[0], n[1], n[2], c[0], c[1], c[2], c[3]); return cur[0].length / 10 - 1; };
  const grid = (rows, cols, fn) => { const b = cur[0].length / 10; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) vtx(...fn(i, j)); for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) { const a = b + i * (cols + 1) + j, d = a + cols + 1; cur[1].push(a, a + 1, d, d, a + 1, d + 1); } };
  const id3 = (p) => p;
  /* boîte arrondie ; rz incline (avant/arrière), ry tourne à plat ; sc = rétrécissement en haut */
  function rbox(c, h, r, col, o = {}) {
    r = min(r, h[0], h[1], h[2]); const sg = min(o.seg || 9, r < .016 ? 1 : r < .05 ? 2 : 3), cz = cos(o.rz || 0), sz = sin(o.rz || 0), cy = cos(o.ry || 0), sy = sin(o.ry || 0), piv = o.piv || [0, 0, 0];
    const rot = v => { const x = v[0] * cz - v[1] * sz, y = v[0] * sz + v[1] * cz; return [x * cy + v[2] * sy, y, -x * sy + v[2] * cy]; };
    const line = h => { const l = []; for (let i = 0; i <= sg; i++) l.push(-h + r * i / sg); for (let i = sg; i >= 0; i--) l.push(h - r * i / sg); return l; }, L = h.map(line), N = 2 * sg + 1;
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) {
      const u = (ax + 1) % 3, v = (ax + 2) % 3;
      grid(N, N, (i, j) => {
        const p = [0, 0, 0]; p[ax] = s * h[ax]; p[u] = L[u][i]; p[v] = L[v][j];
        const q = p.map((a, k) => clamp(a, -(h[k] - r), h[k] - r)), n = norm(sub(p, q)); let w = add(q, n, r);
        if (o.sc) { const t = 1 - (1 - o.sc) * (w[1] / h[1] + 1) / 2; w[2] *= t; if (o.scx) w[0] *= t; }
        return [add(c, add(rot(sub(w, piv)), piv)), rot(n), col];
      });
    }
  }
  const rbox2 = (c, h, r, col, o) => { rbox(c, h, r, col, o); rbox([c[0], c[1], -c[2]], h, r, col, o && o.ry ? { ...o, ry: -o.ry } : o); };
  function sweep(P, r, col, o = {}) {
    const Q = P.length > 2 && !o.raw ? spline(P, o.n || 5, o.closed) : P.slice(); if (o.closed) Q.push(Q[0], Q[1]);
    const N = o.sides || (r < .013 ? 6 : 8), M = Q.length; let u = null; const fr = Q.map((p, i) => { const t = norm(sub(Q[min(i + 1, M - 1)], Q[max(i - 1, 0)])); if (!u) u = norm(cross(t, abs(t[1]) > .9 ? [1, 0, 0] : [0, 1, 0])); u = norm(add(u, t, -dot(u, t))); return [u, cross(t, u), t]; });
    grid(M - 1 - (o.closed ? 1 : 0), N, (i, j) => { const a = j / N * 2 * PI, n = add(fr[i][0].map(v => v * cos(a)), fr[i][1], sin(a)); return [add(Q[i], n, r), n, col]; });
    if (!o.closed) [[0, -1], [M - 1, 1]].forEach(([i, s]) => grid(2, N, (k, j) => { const a = j / N * 2 * PI, e = k / 2 * PI / 2, n = add(add(fr[i][0].map(v => v * cos(a) * cos(e)), fr[i][1], sin(a) * cos(e)), fr[i][2], s * sin(e)); return [add(Q[i], n, r), n, col]; }));
  }
  const mir = p => [p[0], p[1], -p[2]], sweep2 = (P, r, c, o) => { sweep(P, r, c, o); sweep(P.map(mir), r, c, o); };
  function lathe(c, prof, col, N = 32, axis = 2, s = 1) { // profil [rayon, position sur l'axe]
    for (let k = 0; k < prof.length - 1; k++) { const a = prof[k], b = prof[k + 1], cc = b[2] || col, t = [b[0] - a[0], b[1] - a[1]], l = hypot(...t) || 1, nr = t[1] / l, na = -t[0] / l;
      const sm = (i) => { const q = i ? prof[k + 2] : prof[k - 1]; if (!q || (i ? b : a)[3]) return [nr, na]; const e = i ? b : a, w = i ? [q[0] - e[0], q[1] - e[1]] : [e[0] - q[0], e[1] - q[1]], m = hypot(...w) || 1, r = [nr + w[1] / m, na - w[0] / m], g = hypot(...r) || 1; return [r[0] / g, r[1] / g]; };
      grid(1, N, (i, j) => { const e = i ? b : a, n = sm(i), an = j / N * 2 * PI, co = cos(an), si = sin(an); return axis === 2 ? [[c[0] + co * e[0], c[1] + si * e[0], c[2] + s * e[1]], [co * n[0], si * n[0], s * n[1]], cc] : [[c[0] + co * e[0], c[1] + e[1], c[2] + si * e[0]], [co * n[0], n[1], si * n[0]], cc]; });
    }
  }
  /* nappe quelconque : positions fn(i, j), normales déduites, tournées vers `ref` */
  function surf(rows, cols, fn, col, ref) {
    const P = []; for (let i = 0; i <= rows; i++) { P.push([]); for (let j = 0; j <= cols; j++) P[i].push(fn(i / rows, j / cols)); }
    grid(rows, cols, (i, j) => { const a = P[max(0, i - 1)][j], b = P[min(rows, i + 1)][j], c = P[i][max(0, j - 1)], d = P[i][min(cols, j + 1)]; let n = norm(cross(sub(b, a), sub(d, c))); const p = P[i][j], q = ref(p); if (dot(n, q) < 0) n = n.map(v => -v); return [p, n, typeof col === 'function' ? col(i / rows, j / cols) : col]; });
  }
  function proj(p, off = 0) { let q = p.slice(); for (let i = 0; i < 6; i++) q = add(q, grad(q[0], q[1], max(0, q[2])), -f(q[0], q[1], max(0, q[2]))); const g = grad(q[0], q[1], max(0, q[2])); return add(q, g, off); }
  /* pièce de révolution d'axe quelconque */
  function lathe3(c, ax, prof, col, N = 28) { const u = norm(cross([0, 1, 0], ax)), v = cross(ax, u); surf(prof.length - 1, N, (a, b) => { const q = prof[round(a * (prof.length - 1))], t = b * 2 * PI; return add(add(c, add(u.map(k => k * cos(t)), v, sin(t)), q[0]), ax, q[1]); }, typeof col === 'function' ? col : col, () => ax); }
  function torus(c, ax, R, r, col, N = 28) { const u = norm(cross([0, 1, 0], ax)), v = cross(ax, u), P = []; for (let j = 0; j < N; j++) { const t = j / N * 2 * PI; P.push(add(add(c, u, cos(t) * R), v, sin(t) * R)); } sweep(P, r, col, { closed: 1, n: 1, sides: 6 }); }
  /* pose un groupe de pièces dans un repère (X, Y, Z = X^Y) centré en c */
  const place = (c, X, Y, fn) => { const g = cur[0], a = g.length, Z = cross(X, Y); fn(); for (let i = a; i < g.length; i += 10) for (const o of [0, 3]) { const [x, y, z] = [g[i + o], g[i + o + 1], g[i + o + 2]]; for (let k = 0; k < 3; k++) g[i + o + k] = X[k] * x + Y[k] * y + Z[k] * z + (o ? 0 : c[k]); } };
  /* vignette imprimée (compteurs, écran, commandes) : rectangle de l'atlas en pixels */
  const decal = (c, U, V, hw, hh, [x0, y0, x1, y1], lum = 0, g = .4) => { const n = cross(V, U).map(v => -v); grid(1, 1, (i, j) => [add(add(c, U, (j * 2 - 1) * hw), V, (1 - i * 2) * hh), n, [(x0 + (x1 - x0) * j) / 1024, (y0 + (y1 - y0) * i) / 1024, g, lum ? 10 : 9]]); };
  const pw0 = (v, e) => (v < 0 ? -1 : 1) * abs(v) ** e, cap0 = u => max(.02, 1 - abs(u) ** 8) ** .4;
  const ball = (c, r, col, sq = 1) => rbox(c, [r, r * sq, r], r, col, { seg: 2 });

  const BX = y => .217 + .1 * clamp((y - 1.2) / .57, 0, 1);
  const DOOR = {
    front: rounded([[.2175, .4], [.2175, 1.2, .16], [.3172, 1.765, .07], [.66, 1.765, .2], [1.24, 1.39, .12], [1.285, 1.2, .1], [1.285, .85, .2], [1.2, .62, .1], [1.2, .4, .05]], .06),
    slide: rounded([[-.86, .4], [-.86, 1.775, .1], [.3168, 1.775, .07], [.2165, 1.2, .16], [.2165, .4]], .06),
    tail: rounded([[-LR - .5, .6], [-LR + .7, .6, .08], [-LR + .74, 1.1, .3], [-LR + .7, 1.55, .3], [-LR + .6, 1.79, .14], [-LR - .5, 1.8]], .05)
  };
  function rim(P, groups, half, dep = .05) {
    const pts = []; P.forEach((p, i) => { const q = P[(i + 1) % P.length], n = max(1, Math.ceil(hypot(q[0] - p[0], q[1] - p[1]) / .08)); for (let k = 0; k < n; k++) pts.push([p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n]); }); pts.push(pts[0]);
    const keep = pts.filter(p => !half || p[0] >= -LR); const S = keep.map(p => at(p[0], p[1]));
    for (const [g, sg, col] of groups) { cur = g; const w = p => sg < 0 ? mir(p) : p, L = S.length - 1, gap = i => hypot(...sub(S[i], S[i + 1])) > .2, cl = hypot(...sub(S[0], S[L])) < .01, V = S.map((a, i) => { const u = i ? i - 1 : cl ? L - 1 : 0, v = i < L ? i + 1 : cl ? 1 : L, n = norm(cross(sub(S[v], S[u]), a.n)); return [vtx(w(add(a, a.n, -.003)), w(n), col), vtx(w(add(a, a.n, -dep)), w(n), col)]; });
      for (let i = 0; i < L; i++) if (!gap(i) && !(g === G.fix && abs(keep[i][0] - BX(keep[i][1])) < .045 && abs(keep[i + 1][0] - BX(keep[i + 1][1])) < .045)) { const [a, d] = V[i], [b, c] = V[i + 1]; cur[1].push(a, b, c, a, c, d); } }
    cur = G.fix;
  }
  rim(DOOR.front, [[G.fix, 1, C.jamb], [G.fix, -1, C.jamb], [G.fr, 1, C.white], [G.fl, -1, C.white]]);
  rim(DOOR.slide, [[G.fix, 1, C.jamb], [G.fix, -1, C.jamb], [G.sr, 1, C.white], [G.sl, -1, C.white]]);
  rim(DOOR.tail, [[G.fix, 1, C.jamb], [G.fix, -1, C.jamb], [G.tail, 1, C.white], [G.tail, -1, C.white]], true);

  function RD0(P, q) { return rounded(P, q); }

  /* --- montant central, joints, gâches et serrures --- */
  for (const s of [1, -1]) {
    const w = (x, y, o) => { const q = at(x, y, o); return [q[0], q[1], q[2] * s]; }, out = p => [0, 0, p[2]];
    const bl = y => .02 * ss(.47, .4, y) + .014 * ss(1.69, 1.765, y), light = hex('B9B7B1', .16), up = y => .0105 * (ss(.5, .43, y) + ss(1.67, 1.745, y));
    cur = G.fix; surf(30, 4, (i, j) => { const y = .39 + 1.375 * i, u = j * 2 - 1; return w(BX(y) + u * (.05 + bl(y)), y, -.013 + .003 * (1 - u * u) * ss(.4, .55, y) + up(y)); }, C.white, out); // tôle peinte, plate
    for (const d of [-1, 1]) surf(30, 3, (i, j) => { const y = .39 + 1.375 * i; return w(BX(y) + d * (.05 + bl(y) + .012 * sin(j * PI / 2)), y, -.013 + up(y) - .034 * (1 - cos(j * PI / 2))); }, C.jamb, q => [d, 0, q[2]]); // pli de la tôle
    const TR = [[-.062, -.046], [-.066, -.07], [-.06, -.112], [-.04, -.134], [0, -.141], [.04, -.134], [.06, -.112], [.066, -.07], [.062, -.046]], trim = (y0, y1, k, col) => surf(16, 24, (i, j) => { const y = y0 + (y1 - y0) * i, q = j * 8, n = min(7, floor(q)), t = q - n, a = TR[n], b = TR[n + 1]; return w(BX(y) + (a[0] + (b[0] - a[0]) * t) * k + (a[0] < 0 ? -1 : 1) * bl(y), y, (a[1] + (b[1] - a[1]) * t) * (1 - .82 * ss(1.5, 1.77, y))); }, col, q => { const c = w(BX(q[1]), q[1], -.05); return [q[0] - c[0], 0, (q[2] - c[2]) * 1.5]; });
    trim(1.12, 1.8, 1, light); trim(.47, 1.124, 1.05, C.plast); // garniture deux tons
    { const f = (y, o) => w(BX(y) + .012, y, o); surf(14, 2, (i, j) => { const y = .86 + .63 * i, q = f(y, -.15 - .006 * sin(PI * i)); return [q[0] + (j - .5) * .046, q[1], q[2]]; }, hex('1D1E21', .12), q => [0, 0, -q[2]]); // ceinture au repos, le long du montant
      place(f(1.5, -.152), [0, 0, -s], [0, 1, 0], () => { rbox([0, 0, 0], [.009, .034, .03], .009, C.black); rbox([.01, -.016, 0], [.005, .005, .026], .004, C.steel); }); place(f(.85, -.15), [0, 0, -s], [0, 1, 0], () => rbox([0, 0, 0], [.007, .016, .034], .006, C.greyD)); place(f(1.05, -.158), [0, 0, -s], [0, 1, 0], () => { rbox([0, 0, 0], [.004, .024, .02], .004, C.steel); rbox([0, .022, 0], [.007, .012, .026], .006, C.black); }); }
    const loop = (x, y, d) => { rbox(w(x, y, -.0125), [.011, .026, .005], .003, C.steel, { seg: 1 }); sweep([w(x - .005 * d, y + .012, -.012), w(x + .012 * d, y + .012, -.0075), w(x + .012 * d, y - .012, -.0075), w(x - .005 * d, y - .012, -.012)], .0034, C.chrome, { raw: 1, sides: 8 }); };
    loop(.25, 1.02, 1); loop(.184, .98, -1); loop(.184, .6, -1);
    for (const P of [DOOR.front, DOOR.slide]) { const c = P.reduce((a, q) => [a[0] + q[0] / P.length, a[1] + q[1] / P.length], [0, 0]), Q = []; P.forEach((a, i) => { const b = P[(i + 1) % P.length], n = max(1, Math.ceil(hypot(b[0] - a[0], b[1] - a[1]) / .16)); for (let k = 0; k < n; k++) { const q = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]; if (hypot(q[0] - a[0], q[1] - a[1]) > .02 || !k) Q.push(w(q[0] + clamp(c[0] - q[0], -.055, .055), q[1] + clamp(c[1] - q[1], -.03, .03), -.05)); } }); sweep(Q, .0125, C.rubber, { closed: 1, raw: 1, sides: 6 }); }
    for (const y of [.72, 1.12]) { rbox(w(1.262, y, -.03), [.03, .04, .014], .008, C.black); lathe([1.262, y - .045, w(1.262, y, -.03)[2]], [[.011, 0], [.011, .09], [0, .09]], C.steel, 12, 1); } // charnières
    // chants des portes : serrure, butées, vis
    const latch = (x, y, d) => { const q = w(x, y, -.026); rbox(q, [.004, .055, .02], .004, C.steel, { seg: 1 }); rbox([q[0] + .003 * d, q[1], q[2]], [.004, .032, .011], .004, C.black); rbox([q[0] + .006 * d, q[1], q[2]], [.003, .006, .011], .002, C.steel, { seg: 1 }); for (const h of [-.045, .045]) ball([q[0] + .004 * d, q[1] + h, q[2]], .005, C.chrome); };
    cur = s > 0 ? G.sr : G.sl; latch(.211, .98, 1); for (const y of [.6, 1.3, 1.55]) { const q = w(BX(y) - .006, y, -.026); rbox(q, [.007, .02, .013], .007, C.rubber); }
    cur = s > 0 ? G.fr : G.fl; latch(.223, 1.02, -1); { const q = w(.223, .62, -.026); rbox(q, [.006, .018, .012], .006, C.rubber); }
    cur = G.fix; rbox([-.33, .402, .775 * s], [.5, .014, .115], .012, C.rubber, { seg: 2 }); for (let k = 0; k < 7; k++) rbox([-.33, .418, (.69 + k * .027) * s], [.47, .003, .005], .002, C.floor, { seg: 1 }); rbox([-.33, .468, .642 * s], [.5, .008, .014], .008, C.greyD, { seg: 2 }); for (const [x, l] of [[.73, .4]]) { rbox([x, .474, .845 * s], [l, .005, .045], .004, hex('8E9196', 1.45), { seg: 1 }); for (let k = -2; k < 3; k++) rbox([x, .48, (.845 + k * .015) * s], [l - .03, .0025, .003], .002, C.black, { seg: 1 }); } // seuils
  }

  /* --- roues --- */
  const wheel = (cx, s) => {
    const c = [cx, WY, .8 * s];
    lathe(c, [[.2, -.13], [.33, -.13], [WR - .008, -.1], [WR, -.05], [WR, .05], [WR - .008, .09], [.335, .122], [.285, .128], [.245, .115]], C.rubber, 40, 2, s);
    for (let k = 0; k < 96; k++) { const a = (k + .5) / 96 * 2 * PI, t = k % 3; rbox([cx + cos(a) * (WR - .006), WY + sin(a) * (WR - .006), (.8 + [-.075, 0, .075][t]) * s], [.0045, .0135, .031], .002, C.rubber, { rz: a, seg: 1 }); }
    lathe(c, [[.252, .108], [.25, .128], [.243, .131], [.234, .126], [.229, .108], [.226, .02]], C.rim, 48, 2, s);
    // jante alliage à 7 ouvertures, creusée dans la masse
    const NH = 7, hole = (r, a) => { const k = 2 * PI / NH, d = (((a % k) + k) % k) - k / 2, x = r * cos(d) - .162, y = r * sin(d), w = .034 + (x + .04) * .28; return hypot(x / .052, y / max(.02, w)) - 1; };
    const FACE = q => .112 - .02 * ss(.05, .2, q) + .012 * ss(.19, .222, q), hw = PI / NH, bis = (t, b = .3) => { let a = 0; for (let i = 0; i < 26; i++) { const m = (a + b) / 2; t(m) ? a = m : b = m; } return a; };
    const corners = [[.052, -hw], [.052, hw], [.2275, hw], [.2275, -hw]].map(([q, a]) => atan2(q * sin(a), q * cos(a) - .162)), PH = [...Array(44).keys()].map(k => -PI + k / 44 * 2 * PI).concat(corners).sort((a, b) => a - b); PH.push(PH[0] + 2 * PI);
    const RAY = PH.map(t => { const x = cos(t), y = sin(t), at = d => [.162 + d * x, d * y]; return [x, y, bis(d => { const [u, v] = at(d), q = hypot(u, v); return q > .052 && q < .2275 && abs(atan2(v, u)) < hw; }), bis(d => { const [u, v] = at(d); return hole(hypot(u, v), atan2(v, u) + hw) < 0; }, .066)]; });
    const LV = [[1, 0, 0], [.7, 0, 0], [.4, 0, 0], [.15, .009, 0], [0, .0085, 0], [0, .0045, .0015], [0, .0015, .005], [0, 0, .011], [0, -.001, .03], [0, -.002, .05]];
    for (let k = 0; k < NH; k++) { const a0 = (k + .5) / NH * 2 * PI, ca = cos(a0), sa = sin(a0), hc = [cx + ca * .162, WY + sa * .162];
      surf(LV.length - 1, PH.length - 1, (i, j) => { const [m, o, d] = LV[round(i * (LV.length - 1))], [x, y, B0, C0] = RAY[round(j * (PH.length - 1))], q = m === 1 ? B0 : C0 + o + (B0 - C0 - o) * m, u = .162 + q * x, v = q * y; return [cx + u * ca - v * sa, WY + u * sa + v * ca, (.8 + FACE(hypot(u, v)) - d) * s]; }, i => i > .75 ? C.black : i > .6 ? hex('4A4D52', 1.5) : C.rim, q => { const n = norm([hc[0] - q[0], hc[1] - q[1], 0]); return [n[0], n[1], s]; }); }
    lathe(c, [[.24, -.075], [0, -.075]], C.black, 32, 2, s); lathe(c, [[.19, -.05], [.19, -.034], [.09, -.03]], hex('7C7F84', 1.5), 40, 2, s); for (let k = 0; k < 24; k++) { const a = k / 24 * 2 * PI, q = k % 2 ? .17 : .135; ball([cx + cos(a) * q, WY + sin(a) * q, (.8 - .0335) * s], .005, C.black, .3); } rbox([cx - .15, WY + .05, .795 * s], [.04, .075, .025], .015, C.red);
    lathe(c, [[.056, .1], [.056, .124], [.05, .132], [.03, .136], [0, .137]], C.rim, 28, 2, s); lathe(c, [[.03, .1375], [0, .1385]], C.black, 20, 2, s);
    for (let k = 0; k < 6; k++) { const a = k / 6 * 2 * PI; sweep([[cx + cos(a) * .078, WY + sin(a) * .078, .895 * s], [cx + cos(a) * .078, WY + sin(a) * .078, .918 * s]], .0085, C.black, { raw: 1, sides: 6 }); }
    lathe(c, [[.3, .1285], [.297, .131], [.293, .1285]], C.rubber, 48, 2, s); lathe(c, [[.327, .1235], [.324, .127], [.32, .1245]], C.rubber, 48, 2, s);
    sweep([[cx + .215, WY - .06, .925 * s], [cx + .225, WY - .064, .94 * s]], .004, C.black, { raw: 1, sides: 5 });
  };
  for (const cx of WX) for (const s of [1, -1]) wheel(cx, s);
  for (const cx of WX) for (const s of [1, -1]) {
    const A = i => PI * (-.06 + 1.12 * i / 28), pt = (i, r, z) => [cx + cos(A(i)) * r, max(.31, WY + sin(A(i)) * r), z * s], dk = hex('24272C', 0);
    grid(1, 28, (j, i) => [pt(i, .434, j ? .5 : .94), [-cos(A(i)), -sin(A(i)), 0], dk]); grid(1, 28, (j, i) => [pt(i, j ? .434 : 0, .5), [0, 0, s], dk]);
    const R = []; for (let i = 0; i <= 28; i++) { const q = at(cx + cos(A(i)) * .452, max(.33, WY + sin(A(i)) * .452), .002); R.push([q[0], q[1], q[2] * s]); } sweep(R, .025, C.chrome, { raw: 1, sides: 8 });
  }
  rbox([.1, .4, 0], [2.3, .07, .62], .05, C.floor, { seg: 1 });
  for (const cx of WX) sweep([[cx, WY, -.7], [cx, WY, .7]], .04, C.black, { raw: 1 });

  /* --- bas de caisse : marchepieds, rivets, bavettes --- */
  rbox2([.08, .315, .99], [1.04, .022, .085], .022, C.steel); rbox2([.08, .335, 1.0], [.98, .008, .055], .008, C.black);
  for (let x = -.95; x < 1.1; x += .135) rbox2([x, .343, 1.0], [.045, .004, .012], .004, C.steel, { seg: 1 });
  rbox2([.1, .345, 1.0], [.1, .005, .05], .005, C.greyD); for (const x of [-.7, .1, .85]) sweep2([[x, .33, .96], [x, .37, .8]], .018, C.black, { raw: 1 });
  for (const [x, g] of [[-.72, 's'], [-.42, 's'], [-.12, 's'], [.1, 's'], [.32, 'f'], [.62, 'f'], [.92, 'f'], [1.12, 'f']]) for (const s of [1, -1]) { cur = G[g + (s > 0 ? 'r' : 'l')]; { const p = at(x, .55, .002), q = at(x, .425, .004); ball([p[0], p[1], p[2] * s], .011, C.chrome); rbox([q[0], q[1], q[2] * s], [.015, .03, .009], .009, C.chrome); rbox([q[0], q[1] - .026, (q[2] - .008) * s], [.015, .008, .014], .007, C.chrome); } }
  cur = G.fix;
  rbox2([-1.98, .3, .82], [.012, .1, .1], .01, C.black, { rz: .1 }); rbox2([1.24, .27, .82], [.01, .06, .1], .01, C.black, { rz: .1 });

  /* rideau plissé, replié contre un montant */
  function drape(s0, s1, s) { surf(8, 26, (i, j) => { const y = 1.215 + .5 * i, k = 1 - .35 * sin(PI * min(1, abs(i - .42) * 1.1)) * 0 - .3 * exp(-(((i - .4) / .16) ** 2)), q = at(s0 + (s1 - s0) * j * k, y, -.045 - .012 * sin(j * PI * 9)); return [q[0], q[1], q[2] * s]; }, C.drape, q => [0, 0, -q[2]]); const a = at(s0, 1.415, -.062), b = at(s0 + (s1 - s0) * .75, 1.415, -.064); sweep([a, b].map(q => [q[0], q[1], q[2] * s]), .008, C.leather, { raw: 1, sides: 6 }); }

  /* --- poignées, trappe, rétroviseurs --- */
  for (const s of [1, -1]) {
    const F = s > 0 ? G.fr : G.fl, L = s > 0 ? G.sr : G.sl, z = v => v * s, w = (x, y, o) => { const p = at(x, y, o); return [p[0], p[1], p[2] * s]; };
    for (const [g, x, v] of [[F, .335, 0], [L, .1, 1]]) { cur = g; const n = [0, 0, s], dk = hex('8F959D', 1.12); // platine chromée, cuvette creuse, barre
      rbox(w(x, 1.125, .004), [v ? .085 : .1, .052, .011], .011, C.chrome, { seg: 4 }); const c = w(x + (v ? -.02 : .025), 1.125, .0155); lathe3(c, n, [[.047, 0], [.044, .003], [.04, .001], [.03, -.004], [.016, -.0075], [0, -.0085]], q => q > .3 ? dk : C.chrome, 32);
      v ? sweep([[.012, -.042, .014], [.014, -.03, .03], [.016, 0, .036], [.014, .03, .03], [.012, .042, .014]].map(([a, b, o]) => w(x + a, 1.125 + b, o)), .0125, C.chrome, { sides: 12 }) : sweep([-.082, -.062, 0, .06, .084].map((d, k) => w(x + d, 1.128, [.014, .032, .039, .032, .014][k])), .0135, C.chrome, { sides: 12 });
      lathe3(w(x - (v ? -.062 : .084), 1.095, .015), n, [[.008, 0], [.008, .003], [0, .003]], C.steel, 14); }
    cur = F; const m = [1.2, 1.375, 1.1];
    sweep([w(1.17, 1.27, 0), [1.2, 1.29, z(1.0)], [1.2, 1.32, z(1.06)]], .028, C.black);
    rbox([m[0], m[1] + .008, z(m[2])], [.06, .088, .108], .054, C.white, { seg: 6 }); rbox([m[0] - .008, m[1] - .07, z(m[2] - .01)], [.05, .03, .09], .028, C.black, { seg: 4 }); rbox([m[0] - .052, m[1], z(m[2])], [.014, .08, .075], .014, C.chrome); rbox([m[0] - .062, m[1], z(m[2])], [.008, .07, .066], .008, C.steel); rbox([m[0] + .049, m[1] - .012, z(m[2] + .012)], [.014, .0125, .082], .012, C.chrome); rbox([m[0] + .058, m[1] - .012, z(m[2] + .02)], [.008, .006, .062], .006, C.lamp);
    { const V = spline([[.436, 1.6], [.45, 1.69], [.54, 1.718], [.67, 1.69], [.88, 1.56], [1.06, 1.435], [1.17, 1.345]], 5), n = V.length - 1; // déflecteur d'air chromé
      surf(n, 5, (i, j) => { const k = round(i * n), a = V[max(0, k - 1)], b = V[min(n, k + 1)], l = hypot(b[0] - a[0], b[1] - a[1]), u = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], h = .062 * min(1, sin(PI * min(.98, max(.02, i))) * 2.2) * j; return w(V[k][0] + u[0] * h, V[k][1] + u[1] * h, .004 + .026 * sin(PI * .5 * j)); }, C.chrome, q => [0, .2, q[2]]); }
    /* garnitures intérieures des portes */
    rbox([.7, .72, z(.885)], [.42, .2, .02], .02, C.plast); rbox([.74, .62, z(.862)], [.26, .06, .018], .018, C.greyD); // vide-poches
    const arm = (P, h, d) => { const Q = spline(P, 8), n = Q.length - 1; surf(n, 16, (i, j) => { const q = Q[round(i * n)], a = j * 2 * PI, k = max(.04, 1 - abs(2 * i - 1) ** 6) ** .5, c = cos(a), e = sin(a); return [q[0], q[1] + (e < 0 ? -1 : 1) * abs(e) ** .55 * h * k, z(q[2] - (c < 0 ? -1 : 1) * abs(c) ** .55 * d * k)]; }, C.greyD, p => { let b = Q[0]; for (const q of Q) if (abs(q[0] - p[0]) < abs(b[0] - p[0])) b = q; return [0, p[1] - b[1], p[2] - z(b[2])]; }); };
    arm([[.33, 1.0, .872], [.55, .985, .852], [.8, .985, .85], [.98, 1.035, .86], [1.1, 1.13, .875]], .042, .04);
    { const belt = [.44, .7, .95, 1.17].map(x => w(x, 1.212, -.052)); sweep(belt, .02, C.greyD, { sides: 10 }); }
    rbox([.72, 1.09, z(.892)], [.3, .05, .014], .014, C.weave); // médaillon en tissu
    // accoudoir galbé
    for (let k = 0; k < 3; k++) rbox([.68 + k * .045, 1.029, z(.848)], [.017, .006, .014], .004, C.black);
    rbox([1.0, 1.17, z(.872)], [.055, .026, .014], .014, C.black); rbox([.995, 1.172, z(.86)], [.038, .012, .008], .008, C.chrome); ball([1.045, 1.185, z(.86)], .007, C.red);
    lathe([1.02, .74, .868 * s], [[.085, 0], [.082, .006], [.074, .007], [0, .004]], C.black, 32, 2, -s); for (let k = 1; k < 5; k++) lathe([1.02, .74, .862 * s], [[k * .016 + .002, .0], [k * .016, .003], [k * .016 - .002, 0]], C.greyD, 28, 2, -s);
    cur = L; rbox([-.32, .74, z(.885)], [.46, .2, .02], .02, C.plast); arm([[-.74, 1.0, .872], [-.32, .985, .855], [.07, 1.0, .872]], .038, .036); sweep([-.78, -.35, .06].map(x => w(x, 1.212, -.052)), .02, C.greyD, { sides: 10 }); rbox([.0, 1.15, z(.87)], [.05, .024, .014], .014, C.black); rbox([.0, 1.152, z(.858)], [.034, .011, .008], .008, C.chrome);
    drape(-.83, -.75, s);
  }
  cur = G.fix;
  for (const s of [1, -1]) { const w = (x, y, o) => { const q = at(x, y, o); return [q[0], q[1], q[2] * s]; }, T = [[1.318, 1.222], [1.478, 1.222], [1.33, 1.372]], e = y => 1.478 - (y - 1.222) / .15 * .148;
    sweep(T.flatMap((a, i) => { const b = T[(i + 1) % 3]; return [.08, .36, .64, .92].map(t => w(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, .004)); }), .0065, C.chrome, { closed: 1, n: 3 }); for (let k = 0; k < 4; k++) { const y = 1.246 + k * .026; sweep([w(1.33, y - .004, .001), w((1.33 + e(y)) / 2, y, .005), w(e(y) - .014, y + .004, .001)], .0042, C.chrome, { sides: 6 }); } }
  { const p = at(-1.17, 1.0, .004); rbox([p[0], p[1], -p[2]], [.09, .09, .01], .01, C.chrome); lathe3([p[0], p[1], -p[2] - .012], [0, 0, -1], [[.064, 0], [.06, .004], [.055, .001], [.04, -.003], [0, -.004]], C.chrome, 36); rbox([p[0], p[1], -p[2] - .014], [.045, .011, .007], .007, C.chrome); for (const a of [-1, 1]) for (const b of [-1, 1]) ball([p[0] + a * .072, p[1] + b * .072, -p[2] - .01], .006, C.steel); }

  /* --- face avant : baguettes et optiques en relief --- */
  const fr = (e, y, o = 0) => at(LF - e, y, o); // e = distance au milieu avant
  const both = (P, r, c, o) => { sweep2(P.map(p => fr(p[0], p[1], p[2] || 0)), r, c, o); };
  const EP = (P, k = 1) => P.map(q => [LF - q[0], q[1]]), SG = P => seg(P);
  const GR1 = RD0([[-.6, .778], [.455, .778], [.548, .95], [.51, .99], [-.6, 1.0]], .03), GR2 = RD0([[-.6, .692], [.4, .692], [.44, .745], [-.6, .745]], .02), INT = RD0([[-.6, .385], [.45, .385], [.515, .5], [-.6, .5]], .03);
  // nid d'abeille en relief
  const comb = (P, y0, y1, e1) => { const S = SG(P); for (let k = 0, y = y0; y < y1; y += .0205, k++) for (let e = (k % 2) * .0118; e < e1; e += .0237) { if (poly(S, e, y) > -.002) continue; const q = fr(e, y), u = norm(cross([0, 1, 0], q.n)), v = cross(q.n, u); for (const s of (e < .001 ? [1] : [1, -1])) { const pt = (a, R, d) => { const w = add(add(add(q, u, cos(a) * R), v, sin(a) * R), q.n, d); return s < 0 ? mir(w) : w; }, n = s < 0 ? mir(q.n) : q.n; grid(2, 6, (i, j) => { const a = PI / 6 + j * PI / 3; return [pt(a, [.0137, .0108, .0108][i], [-.006, -.006, -.03][i]), i < 2 ? n : norm(sub(pt(a, 0, 0), pt(a, 1, 0))), C.black]; }); } } };
  comb(GR1, .79, .99, .55); comb(GR2, .7, .745, .44);
  const back = (y0, y1, e1, d) => surf(3, 16, (i, j) => { const e = (j * 2 - 1) * e1, q = fr(abs(e), y0 + (y1 - y0) * i, -d); return e < 0 ? mir(q) : q.slice(0, 3); }, hex('08090A', .05), () => [1, 0, 0]);
  back(.76, 1.01, .58, .06); back(.68, .76, .46, .05); back(.36, .52, .56, .09);
  for (const [P, d] of [[GR1, .055], [GR2, .045], [INT, .085]]) rim(EP(P).filter(q => q[0] <= LF + .001).concat([]), [[G.fix, 1, C.black], [G.fix, -1, C.black]], false, d);
  // jonc : ruban bombé qui suit la caisse
  const rib = (e0, e1, lo, hi, off, bul, col, N = 24) => { for (const s of [1, -1]) surf(N, 8, (i, j) => { const e = e0 + (e1 - e0) * i, y = lo(e) + (hi(e) - lo(e)) * j, q = fr(e, y, off + bul * sin(PI * j) ** .6); return s < 0 ? mir(q) : q.slice(0, 3); }, col, p => [p[0], 0, p[2]]); };
  const k0 = v => () => v; rib(0, .525, k0(.868), e => .905 - .004 * e, -.004, .02, C.chrome); rib(0, .47, k0(.752), k0(.778), 0, .012, C.chrome);
  both([[0, 1.003], [.3, 1.001], [.515, .993], [.556, .95], [.525, .86], [.462, .782], [.42, .774]], .009, C.chrome); both([[0, .69], [.38, .69], [.415, .7], [.45, .748]], .006, C.chrome);
  { const q = fr(0, .887, .022); lathe3(q, [1, 0, 0], [[.0, .006], [.05, .004], [.058, 0]], C.black, 32); const R = []; for (let j = 0; j < 32; j++) { const t = j / 32 * 2 * PI; R.push([q[0] + .004, q[1] + sin(t) * .045, cos(t) * .088]); } surf(1, 32, (i, j) => { const t = j * 2 * PI; return [q[0] + .003, q[1] + sin(t) * .045 * i, cos(t) * .088 * i]; }, C.black, () => [1, 0, 0]); sweep(R, .008, C.chrome, { closed: 1, n: 1 }); const R2 = R.map(w => [w[0], q[1] + (w[1] - q[1]) * .55, w[2] * .55]); sweep(R2, .005, C.chrome, { closed: 1, n: 1 }); }
  rib(0, .56, e => .604 + .034 * ss(.3, .56, e), e => .668 + .042 * ss(.34, .56, e), .003, .012, C.chrome, 30); both([[0, .6], [.3, .601], [.46, .614], [.56, .634]], .006, C.white);
  // déflecteur de capot chromé
  for (const s of [1, -1]) surf(7, 40, (i, j) => { const z = j * .84, a = 2.42 - .2 * z * z / .9 - .16 * ss(.55, .84, z), q = proj([a - i * (.115 - .03 * j), 1.03 + .06 * i + .1 * ss(.5, .84, z), z], .004 + .014 * sin(PI * min(1, i * 1.15)) ** .5 * (1 - ss(.86, 1, j))); return s < 0 ? mir(q) : q; }, C.chrome, () => [.7, .7, 0]);
  { const d = (z, h) => proj([2.42 - .2 * z * z / .9 - .055, 1.06 + h, z], .024); // ailes et joints du déflecteur
    for (const s of [1, -1]) { const m = q => s < 0 ? mir(q) : q.slice(0, 3); for (let k = 0; k < 4; k++) sweep([[.006, 0], [.03, .012 - k * .006], [.07 - k * .013, .014 - k * .011]].map(([z, h]) => m(d(z, h))), .0032, C.steel, { sides: 5 }); sweep([-.03, 0, .04].map(h => m(proj([2.42 - .2 * .27 / .9 - .055 - h, 1.06 + h, .5 + h * .5], .02))), .002, C.greyD, { sides: 4 }); } ball(d(0, .002), .009, C.steel); }
  for (let k = 0; k < 3; k++) { both([[.602 + k * .012, .802 + k * .055, .004], [.652 + k * .012, .822 + k * .055, .004]], .0105, C.black, { sides: 8 }); both([[.594 + k * .012, .786 + k * .055, .006], [.666 + k * .012, .812 + k * .055, .006]], .0045, C.chrome, { sides: 6 }); }
  // garnitures : nervures, traverse, plaque, sabot
  for (const d of [0, .035, .07]) both([[.705 - d, .7], [.665 - d, .58], [.605 - d, .44], [.57 - d, .335]], .017, C.white, { sides: 8 });
  both([[0, .512], [.3, .512], [.5, .53]], .013, C.white);
  for (const y of [.408, .432, .456, .48]) both([[0, y, -.03], [.25, y, -.03], [.49, y, -.03]], .0055, C.black, { sides: 6 });
  for (const z of [.12, .36]) { const q = fr(z, .36, .006); rbox2(q, [.012, .03, .022], .012, C.chrome); rbox2([q[0] + .006, q[1] + .004, q[2]], [.01, .018, .014], .01, C.black); }
  { const q = fr(0, .556, .03); rbox([q[0] - .008, q[1], 0], [.018, .055, .265], .012, C.white); rbox([q[0] + .008, q[1], 0], [.006, .043, .24], .005, hex('EDEDEA', .4)); for (const z of [-.13, .13]) { ball([q[0] + .015, q[1] + .027, z], .006, C.steel); ball([q[0] + .015, q[1] - .027, z], .006, C.steel); }; }
  // optiques : boîtier creux, réflecteurs, ampoules ; la glace est rendue avec les vitres
  const RL = RD0([[.785, .77], [1.03, .77, .05], [1.03, 1.145, .06], [.79, 1.145]], .035), HL = RD0([[.65, .765, .04], [.8, .722, .05], [1.01, .735, .08], [1.105, .865, .1], [1.19, 1.06, .02], [.99, 1.035, .1], [.755, .995, .04]], .03), FG = RD0([[.7, .43], [.985, .432, .03], [1.035, .535, .03], [.785, .528]], .018);
  const silver = hex('CDD1D6', 1.32), bowl = hex('F2F4F6', 1.1);
  for (const [P, d, y0, y1] of [[HL, .1, .7, 1.09], [FG, .06, .41, .56]]) {
    rim(EP(P), [[G.fix, 1, silver], [G.fix, -1, silver]], false, d);
    const E = P.map(q => q[0]), a = min(...E) - .01, b = max(...E) + .01; for (const s of [1, -1]) surf(10, 14, (i, j) => { const q = fr(a + (b - a) * j, y0 + (y1 - y0) * i, -d + .004); return s < 0 ? mir(q) : q.slice(0, 3); }, silver, p => [p[0], 0, p[2]]);
  }
  for (const s of [1, -1]) {
    const w = (e, y, o, k) => { const q = fr(e, y, o), n = norm(mixv(q.n, [1, 0, 0], k)); return s < 0 ? [mir(q), mir(n)] : [q.slice(0, 3), n]; };
    const optic = (e, y, R, o, k, core) => { const [c, a] = w(e, y, o, k); lathe3(c, a, [[.004, .0], [R * .35, .002], [R * .65, R * .16], [R * .85, R * .36], [R, R * .62]], bowl, 36); torus(add(c, a, R * .62), a, R * 1.03, R * .07, C.chrome, 32); lathe3(add(c, a, R * .1), a, [[R * .3, 0], [R * .3, R * .2], [R * .22, R * .36], [0, R * .42]], core, 20);
      const u = norm(cross([0, 1, 0], a)), v = cross(a, u); for (let j = 0; j < 18; j++) { const t = (j + .5) / 18 * 2 * PI, d = add(u.map(q => q * cos(t)), v, sin(t)); sweep([add(add(c, d, R * .42), a, R * .1), add(add(c, d, R * .92), a, R * .5)], R * .018, silver, { raw: 1, sides: 4 }); } };
    optic(.86, .875, .078, -.078, .55, C.lamp); optic(.735, .782, .036, -.05, .5, C.lamp); optic(.965, .79, .034, -.05, .3, C.lamp); { const [c, a] = w(.86, .875, -.02, .55); torus(c, a, .1, .006, C.chrome, 48); torus(add(c, a, -.02), a, .092, .004, silver, 48); } sweep([[.9, .725], [.905, .745], [.905, .765]].map(([e, y]) => w(e, y, -.03, 0)[0]), .006, C.chrome, { sides: 6 }); for (let k = 0; k < 7; k++) sweep([[1.03 + k * .02, .955 + k * .006], [1.035 + k * .02, 1.0 + k * .006]].map(([e, y]) => w(e, y, -.03, 0)[0]), .0035, bowl, { raw: 1, sides: 5 }); optic(.89, .48, .037, -.042, .4, C.lamp); for (const y of [.452, .48, .508]) for (const [a, b] of [[.735 + (y - .452) * .8, .835], [.945, .985 + (y - .452) * .3]]) sweep([a, (a + b) / 2, b].map(e => w(e, y, -.036, 0)[0]), .0045, bowl, { sides: 6, n: 2 }); sweep(FG.filter((_, i) => i % 3 === 0).map(([e, y]) => w(e, y, .004, 0)[0]), .0075, C.chrome, { closed: 1, n: 3 });
    { const [c, a] = w(1.03, .975, -.06, .2); lathe3(c, a, [[0, 0], [.02, .004], [.028, .014]], bowl, 20); ball(add(c, a, .008), .009, C.lamp); }
    sweep([[.69, .8], [.735, .95], [.85, .985], [1.02, .995]].map(([e, y]) => w(e, y, -.02, 0)[0]), .006, C.chrome, { sides: 6 });
  }
  const wipe = (z0, z1) => { const g = z => { const x = 1.6 - .2 * z * z; return [x, roof(x, abs(z)) + .02, z]; }, a = g(z0); sweep([a, mixv(a, g(z1), .5).map((v, i) => v + (i === 1 ? .012 : 0)), add(g(z1), [-.06, .035, 0])], .009, C.black, { sides: 6 }); const u = t => add(mixv(a, g(z1), t), [-.004, .012 + .01 * sin(PI * t), 0]); sweep([u(-.02), u(.2), u(.42), u(.56)], .0085, hex('D8DADC', .6), { sides: 8 }); rbox(u(.56), [.012, .009, .022], .006, C.black); lathe([a[0], a[1] - .012, a[2]], [[.022, 0], [.022, .016], [.016, .026], [0, .028]], C.black, 20, 1); };
  { const x = 1.12, z = .62, y = roof(x, z), n = grad(x, y, z); place([x, y, z], norm(cross(n, [0, 0, 1]).map(v => -v)), n, () => { rbox([0, .003, 0], [.036, .0012, .03], .001, hex('F1F1EE', .5), { seg: 1 }); for (const q of [-.012, .004]) rbox([q, .0045, 0], [.004, .0006, .02], .0005, C.greyD, { seg: 1 }); }); } // vignette
  wipe(.12, .62); wipe(-.6, -.06);

  /* --- toit : carénages latéraux, arceau avant, galerie basse fixée à l'arceau --- */
  const pod = (t, j, o = 0) => { // t : avant → arrière, j : bord extérieur → bord intérieur
    const x = .52 - 2.5 * t, k = (ss(-.01, .24, t) * ss(1.01, .7, t)) ** .5, a = PI * j, w = .046 + .046 * k, c = cos(a), q = sin(a), z = .635 + (w + o) * (c < 0 ? -1 : 1) * abs(c) ** .55; return [x, roof(x, min(z, .735)) + .006 + (.016 + .076 * k + o) * abs(q) ** .62, z]; };
  for (const s of [1, -1]) {
    const m = q => [q[0], q[1], q[2] * s], ref = q => [q[0], roof(q[0], .635) + .02, .635 * s];
    surf(54, 22, (i, j) => m(pod(i, j)), C.white, ref);
    for (const e of [0, 1]) sweep([.012, .1, .25, .4, .55, .7, .85, .988].map(t => m(add(pod(t, e), [0, .004, 0]))), .0075, C.black, { sides: 8, n: 5 });
    const mark = (t0, t1, ja, jb, h, col) => surf(16, 5, (i, j) => m(pod(t0 + (t1 - t0) * i, ja + (jb - ja) * i ** .6 + (j - .5) * h * (.45 + .55 * sin(PI * clamp(i * .8 + .12, 0, 1))), .0025)), col, ref);
    mark(.035, .235, .13, .4, .15, hex('D3222A', .85)); mark(.955, .8, .14, .38, .13, hex('D3222A', .85));
    for (const [a, b, j] of [[.13, .4, .1], [.62, .93, .1]]) sweep([0, .25, .5, .75, 1].map(t => m(pod(a + (b - a) * t, j, .001))), .0028, C.red, { sides: 5, n: 4 });
    surf(10, 6, (i, j) => m(pod(.44 + .15 * i, .08 + .24 * j, .003)), hex('DFE1E4', .7), ref); for (const t of [.44, .59]) sweep([.08, .2, .32].map(j => m(pod(t, j, .003))), .0022, C.steel, { sides: 5 });
    for (const t of [.2, .5, .8]) { const q = pod(t, .5); lathe([q[0], q[1] - .003, q[2] * s], [[.011, 0], [.01, .005], [0, .006]], C.steel, 14, 1); }
  }
  const AY = roof(.2, 0) + .088, RK = (x, z) => roof(x, abs(z)) + .058;
  for (const s of [1, -1]) { // arceau : manchons noirs, tubes inox
    const E = [[.24, roof(.24, .56) + .045, .575 * s], [.22, roof(.22, .5) + .055, .5 * s], [.2, AY - .012, .4 * s], [.2, AY, .33 * s]]; sweep(E, .029, C.black, { n: 7, sides: 14 });
    for (const z of [.332, .342, .352]) torus([.2, AY, z * s], [0, 0, 1], .029, .0035, C.black, 20); for (const z of [.535, .548, .561]) torus([.232, roof(.23, .55) + .046, z * s], [0, 0, 1], .0295, .0035, C.black, 20);
    rbox([.2, AY, .24 * s], [.027, .022, .1], .014, C.steel); for (const z of [.18, .31]) ball([.228, AY, z * s], .0045, C.greyD);
  }
  surf(16, 26, (i, j) => { const a = -PI / 2 + i * 2 * PI, c = pw0(cos(a), .5), q = pw0(sin(a), .5), u = j * 2 - 1, k = cap0(u), lip = .03 * max(0, q) ** 3; return [.2 + (.066 + lip) * c * k - .01 * q, AY + .006 + .044 * q * k + .012 * u * u * max(0, q), u * (.158 + .024 * max(0, q))]; }, C.black, p => [.2, AY, p[2] * .9]);
  sweep([-1, -.8, -.4, 0, .4, .8, 1].map(u => [.2 + .093 - .012 * abs(u) ** 6, AY + .043 - .03 * (1 - u ** 4), u * .15]), .0042, C.silv, { sides: 8 });
  for (let k = -5; k <= 5; k++) rbox([.262, AY - .016, k * .02], [.004, .003, .007], .002, C.greyD, { seg: 1 });
  const al = hex('C9CCD0', 1.25); // galerie : barres en long, de l'arceau jusqu'à l'échelle
  for (const z of [-.42, -.21, 0, .21, .42]) { const P = [[.185, AY - .012, z * .82], [.1, RK(.1, z) + .012, z * .93]]; for (let i = 0; i <= 10; i++) { const x = 0 - i * .19; P.push([x, RK(x, z), z]); } sweep(P, .0125, al, { n: 4, sides: 10 }); ball([-1.9, RK(-1.9, z), z], .0135, C.black); }
  for (const x of [-.18, -.72, -1.26, -1.8]) { sweep([-.585, -.42, -.21, 0, .21, .42, .585].map(z => [x, RK(x, min(abs(z), .56)) - .02, z]), .0135, al, { n: 3, sides: 10 }); for (const z of [-.42, .42]) { rbox([x, roof(x, .42) + .016, z], [.03, .018, .018], .01, C.black); lathe([x, RK(x, .42) + .01, z], [[.008, 0], [.007, .005], [0, .006]], C.steel, 12, 1); } for (const z of [-.21, 0, .21]) rbox([x, RK(x, z) - .008, z], [.017, .014, .017], .006, C.greyD, { seg: 1 }); }

  for (const z of [-.3, .3]) { const y = roof(1.74, .3); rbox([1.74, y + .004, z], [.018, .007, .014], .006, C.black); ball([1.73, y + .011, z], .004, C.steel); }
  for (const s of [1, -1]) for (const [a, b] of [[1.7, 1.05]]) { const P = []; for (let i = 0; i <= 10; i++) { const x = 1.52 - i * .068, z = .755 - .009 * i; P.push([x, roof(x, z) + .001, z * s]); } sweep(P, .006, C.black, { n: 2, sides: 6 }); }

  /* --- arrière --- */
  const re = (e, y, o = 0) => at(e - LR, y, o); cur = G.tail;
  rbox([-2.42, 1.83, 0], [.1, .022, .6], .022, C.white); rbox([-2.51, 1.83, 0], [.012, .012, .14], .01, C.red);
  rbox(re(0, .89, .012), [.014, .022, .28], .014, C.chrome); rbox(re(0, .76, .008), [.008, .055, .24], .008, C.white);
  sweep([re(0, 1.24, .015), mir(re(.16, 1.265, .02)), mir(re(.36, 1.27, .02))], .011, C.black);
  { const L = [[-2.42, 1.885], [-2.54, 1.86], [-2.6, 1.72], [-2.635, 1.4], [-2.66, 1.0], [-2.67, .68]];
    for (const z of [-.24, -.56]) { sweep(L.map(p => [p[0], p[1], z]), .017, C.chrome); sweep([[-2.67, .68, z], [-2.55, .66, z]], .013, C.chrome, { raw: 1 }); sweep([[-2.42, 1.885, z], [-2.33, 1.84, z]], .017, C.chrome, { raw: 1 }); }
    for (const z of [-.24, -.56]) rbox([-2.575, .665, z], [.05, .035, .026], .008, C.steel, { seg: 1 });
    for (const [x, y] of [[-2.665, .82], [-2.65, 1.08], [-2.632, 1.36], [-2.605, 1.64]]) { sweep([[x, y, -.24], [x, y, -.56]], .015, C.chrome, { raw: 1 }); for (const z of [-.24, -.56]) rbox([x, y, z], [.026, .03, .026], .012, C.blue, { seg: 2 }); rbox([x - .004, y + .012, -.4], [.022, .008, .12], .006, C.blue, { seg: 1 }); } }
  { const [a, b] = [re(.3, 1.76, .02), re(.3, 1.66, .15)]; sweep([a, [a[0] - .07, a[1] + .01, a[2]], b], .011, C.black); rbox(b, [.014, .045, .09], .014, C.chrome, { rz: .3 }); }
  for (let k = 0; k < 9; k++) { const y = 1.3 + k * .043; sweep([-.52, -.26, 0, .26, .52].map(z => { const q = re(abs(z), y, .0015); return [q[0], q[1], z]; }), .0009, C.brown, { sides: 3, n: 2 }); }
  { const q = re(0, 1.01, .012); rbox(q, [.008, .03, .062], .008, C.chrome); rbox([q[0] - .008, q[1], 0], [.004, .02, .046], .004, C.black); ball([q[0] - .008, q[1] - .05, 0], .012, C.black); }
  cur = G.fix;
  for (const s of [1, -1]) { const w = (e, y, o) => { const q = re(e, y, o); return s < 0 ? mir(q) : q.slice(0, 3); }; // grilles chromées des feux
    sweep([[.775, .76], [1.04, .755], [1.045, 1.15], [.782, 1.155]].reduce((o, q, i, A) => { const n = A[(i + 1) % 4]; for (const t of [.12, .37, .63, .88]) o.push([q[0] + (n[0] - q[0]) * t, q[1] + (n[1] - q[1]) * t]); return o; }, []).map(q => w(q[0], q[1], .008)), .01, C.chrome, { closed: 1, n: 3 }); for (const y of [.82, .885, .985, 1.05, 1.1]) sweep([.785, .91, 1.035].map(e => w(e, y, .01)), .0055, C.chrome, { sides: 6 });
    sweep([[.78, .52], [.98, .52], [.99, .61], [.785, .61]].reduce((o, q, i, A) => { const n = A[(i + 1) % 4]; for (const t of [.15, .4, .6, .85]) o.push([q[0] + (n[0] - q[0]) * t, q[1] + (n[1] - q[1]) * t]); return o; }, []).map(q => w(q[0], q[1], .008)), .008, C.chrome, { closed: 1, n: 3 });
    const hi = y => .985 - .05 * ss(1.5, 1.74, y) + .012 * ss(1.3, 1.17, y); // bandeau rouge en relief, crénelé
    surf(26, 10, (i, j) => { const y = 1.168 + .565 * i, e0 = .752 - .012 * i, e = e0 + (hi(y) - e0) * j; return w(e, y, .001 + .013 * (1 - (2 * j - 1) ** 8) ** .5 * min(1, 14 * min(i, 1 - i) + .02)); }, hex('BE1019', .8), q => [-.6, 0, q[2]]);
    for (let k = 0; k < 7; k++) { const y = 1.225 + k * .07; sweep([.9, .945, hi(y) - .004].map(e => w(e, y, .013)), .0085, hex('A60D15', .8), { sides: 8, n: 3 }); } }
  rim(RL.map(q => [q[0] - LR, q[1]]), [[G.fix, 1, C.chrome], [G.fix, -1, C.chrome]], false, .06);
  for (const s of [1, -1]) { const m = q => s < 0 ? mir(q) : q.slice(0, 3), sil = hex('C4161C', 1.35);
    surf(10, 8, (i, j) => m(re(.77 + .275 * j, .755 + .405 * i, -.055)), sil, p => [-abs(p[0]), 0, p[2]]);
    for (const [y, R, c] of [[.838, .05, hex('E2261C', .8)], [.935, .026, C.amber], [1.055, .062, hex('E2261C', .8)]]) { const q = re(.905, y, -.045), a = m(norm(mixv(q.n, [-1, 0, 0], .3))), c0 = m(q); lathe3(c0, a, [[.004, 0], [R * .5, .003], [R * .85, .014], [R, .028]], y > .9 && y < 1 ? C.chrome : hex('E8202A', 1.12), 28); torus(add(c0, a, .028), a, R, .004, C.chrome, 28); lathe3(add(c0, a, .004), a, [[R * .34, 0], [R * .34, .012], [R * .2, .024], [0, .028]], c, 18); } }
  for (let k = -14; k <= 14; k++) { const q = re(abs(k) * .048, .572, .012); rbox([q[0], q[1], q[2] * (k < 0 ? -1 : 1)], [.026, .004, .008], .003, C.black, { seg: 1 }); }
  { const P = []; for (let e = -8; e <= 8; e++) { const p = re(abs(e) / 8 * .82, .545, .012); P.push(e < 0 ? mir(p) : p); } sweep(P, .024, C.black); }
  for (const z of [.3, .74]) for (const s of [1, -1]) { const q = re(z, .475, .003), c = s < 0 ? mir(q) : q.slice(0, 3), a = s < 0 ? mir(q.n) : q.n; torus(c, a, .0115, .0018, C.greyD, 20); lathe3(c, a, [[.0095, 0], [.0085, .002], [0, .0025]], C.white, 16); }
  for (const z of [.18, .5]) rbox2(re(z, .36, .008), [.01, .026, .02], .01, C.chrome);

  /* --- intérieur : 12 places, tableau de bord, bagages --- */
  cur = G.inn;
  const pw = (v, e) => (v < 0 ? -1 : 1) * abs(v) ** e, cap = (t, a, b) => sqrt(max(0, 1 - max((a - t) / a, (t - b) / (1 - b), 0) ** 2));
  function seat(x, z, w, o = {}) { // siège sculpté : flancs en cuir, assise et dossier tissés, passepoils
    const SL = .16, U = [-sin(SL), cos(SL), 0], F = [cos(SL), sin(SL), 0], O = [x - .2, .75, z], H = .67, front = o.front;
    const wid = t => w * (1 - .16 * ss(.55, 1, t)) - .1 * (1 - cap(t, .06, .84)), bol = (t, c) => .034 * abs(c) ** 4 * sin(PI * clamp(t * 1.15, 0, 1)) + .016 * sin(PI * clamp(t * 1.5, 0, 1)), thk = t => .066 * cap(t, .06, .9) + .001;
    const B1 = (t, zz, d) => add(add(add(O, U, t * H), [0, 0, 1], zz), F, d), dep = (t, c) => thk(t) * max(0, 1 - abs(c) ** 3.6) ** .28 + bol(t, c);
    surf(26, 36, (i, j) => { i = .5 - .5 * cos(PI * i); const a = -PI / 2 + j * 2 * PI, c = pw(cos(a), .55), q = pw(sin(a), .55); return B1(i, c * wid(i), q > 0 ? q * thk(i) + bol(i, c) * min(1, q * 3) : q * thk(i) * .85); }, C.hide, p => { const t = clamp(dot(sub(p, O), U) / H, .08, .9); return sub(p, B1(t, 0, 0)); });
    const top = u => .7 + .06 * (1 - u * u), IW = t => .66 * wid(t), ins = (a, b) => (i, j) => { const u = j * 2 - 1, t = a + (b(u) - a) * i, e = min(1, 9 * min(i, 1 - i, (1 - abs(u)) * .7)); return B1(t, u * IW(t), dep(t, u * .66) + .0075 * sqrt(max(0, e)) - .003); };
    surf(9, 14, ins(.1, () => .395), C.weave, () => F); surf(9, 14, ins(.405, top), C.weave, () => F);
    const edge = []; for (let k = 0; k <= 8; k++) edge.push([.1 + k / 8 * .6, -1]); for (let k = 1; k < 8; k++) edge.push([top(k / 4 - 1), k / 4 - 1]); for (let k = 8; k >= 0; k--) edge.push([.1 + k / 8 * .6, 1]);
    sweep(edge.map(([t, u]) => B1(t, u * IW(t) * 1.012, dep(t, u * .66) + .001)), .0034, C.stitch, { sides: 5, n: 2 });
    for (const q of [-1, 1]) sweep([.12, .3, .5, .7, .84].map(t => B1(t, q * wid(t) * .93, dep(t, .93) + .001)), .0022, C.stitch, { sides: 4, n: 4 });
    if (!o.last) { const pk = (i, j) => { const u = j * 2 - 1, t = .16 + .4 * i; return B1(t, u * w * .74, -.85 * thk(t) - .012 * sin(PI * min(1, i * 1.4 + .15)) * (1 - u ** 6) - .002); }; surf(6, 10, pk, C.hide, () => F.map(v => -v)); sweep([-1, -.5, 0, .5, 1].map(u => B1(.565, u * w * .74, -.066)), .006, C.stitch, { sides: 6 }); }
    // assise
    const X0 = x - .24, LEN = .56, cw = t => w * 1.0 - .045 * (1 - cap(t, .1, .84)), ct = t => .088 * cap(t, .1, .84) + .002, cy = t => .74 + .012 * ss(.3, .9, t), cb = c => .024 * abs(c) ** 4, S1b = (t, zz, d) => [X0 + t * LEN, cy(t) + d, z + zz];
    surf(22, 36, (i, j) => { i = .5 - .5 * cos(PI * i); const a = -PI / 2 + j * 2 * PI, c = pw(cos(a), .55), q = pw(sin(a), .55); return S1b(i, c * cw(i), q > 0 ? q * ct(i) + cb(c) * min(1, q * 3) : q * ct(i)); }, C.hide, p => [(p[0] - x - .03) * .3, p[1] - .74, p[2] - z]);
    const cd = (t, c) => ct(t) * max(0, 1 - abs(c) ** 3.6) ** .28 + cb(c), fe = u => .8 + .05 * (1 - u * u), ci = (i, j) => { const u = j * 2 - 1, t = .16 + (fe(u) - .16) * i, e = min(1, 9 * min(i, 1 - i, (1 - abs(u)) * .7)); return S1b(t, u * .68 * cw(t), cd(t, u * .68) + .007 * sqrt(max(0, e)) - .003); };
    surf(12, 14, ci, C.weave, () => [0, 1, 0]); { const e = []; for (let k = 0; k <= 6; k++) e.push([.16 + k / 6 * .64, -1]); for (let k = 1; k < 8; k++) e.push([fe(k / 4 - 1), k / 4 - 1]); for (let k = 6; k >= 0; k--) e.push([.16 + k / 6 * .64, 1]); sweep(e.map(([t, u]) => S1b(t, u * .69 * cw(t), cd(t, u * .69) + .001)), .0034, C.stitch, { sides: 5, n: 2 }); }
    // piètement
    if (front) { rbox([x + .02, .585, z], [.23, .085, w * .92], .04, C.plast); if (w > .2) { const d = z > 0 ? 1 : -1; place([x + .06, .6, z + d * w * .93], [d, 0, 0], [0, 1, 0], () => { rbox([0, 0, 0], [.15, .04, .012], .012, C.greyD); rbox([-.01, .004, .012], [.11, .016, .012], .012, C.plast); }); lathe([x - .1, .625, z + d * w * .95], [[.05, 0], [.048, .018], [.03, .022], [0, .022]], C.plast, 28, 2, d); } }
    else { rbox([x, .575, z], [.215, .1, w * .86], .03, C.plast, { seg: 3 }); rbox([x + .01, .5, z], [.235, .022, w * .8], .015, C.greyD, { seg: 2 }); for (const q of [-1, 1]) { rbox([x, .476, z + q * w * .62], [.27, .005, .018], .004, C.floor, { seg: 1 }); place([x + .03, .6, z + q * w * .87], [q, 0, 0], [0, 1, 0], () => { rbox([0, 0, 0], [.12, .035, .008], .008, C.greyD); rbox([-.02, .006, .009], [.075, .012, .009], .009, C.plast); }); } }
    lathe([x - .19, .8, z + w * .97], [[.045, -.01], [.045, .012], [.036, .018], [0, .018]], C.plast, 24, 2, 1); lathe([x - .19, .8, z - w * .97], [[.045, -.01], [.045, .012], [.036, .018], [0, .018]], C.plast, 24, 2, -1);
    if (o.head !== 0) { // appuie-tête en trapèze arrondi
      const hb = add(O, U, H + .045), hw = t => (.092 + .05 * ss(0, .55, t)) * (.62 + .38 * cap(t, .22, .7)), ht = t => .058 * cap(t, .2, .72) + .004;
      for (const d of [-.062, .062]) { sweep([add(add(O, U, H - .03), [0, 0, 1], d), add(add(hb, U, .03), [0, 0, 1], d)], .0075, C.chrome, { raw: 1, sides: 10 }); lathe3(add(add(O, U, H - .008), [0, 0, 1], d), U, [[.018, 0], [.016, .012], [.009, .014]], C.black, 14); }
      surf(20, 30, (i, j) => { i = .5 - .5 * cos(PI * i); const a = -PI / 2 + j * 2 * PI, c = pw(cos(a), .62), q = pw(sin(a), .62); return add(add(add(hb, U, .165 * i), [0, 0, 1], c * hw(i)), F, q * ht(i) + .02 + .022 * sin(PI * i) - .012 * c * c); }, C.hide, p => sub(p, add(add(hb, U, .08), F, .02)));
      for (const q of [-1, 1]) sweep([.1, .3, .5, .7, .9].map(t => add(add(add(hb, U, .165 * t), [0, 0, 1], q * hw(t) * .72), F, ht(t) * .93 + .02 + .022 * sin(PI * t) - .005)), .002, C.stitch, { sides: 4 }); }
    if (o.arm) { const za = z + o.arm * (w + .042); sweep([[x - .17, .93, za], [x - .19, 1.05, za], [x - .23, 1.27, za]], .034, C.hide, { sides: 12 }); lathe([x - .168, .93, za], [[.03, .028], [.026, .036], [0, .036]], C.plast, 20, 2, o.arm); }
    if (o.belt) { const d = z > 0 ? 1 : -1; rbox([x - .04, .87, z - d * w * 1.0], [.02, .055, .014], .008, C.black); rbox([x - .04, .92, z - d * w * 1.0], [.015, .012, .011], .006, C.red); }
  }
  // 4 rangées : les places du milieu montent aussi haut que leurs voisines
  seat(.62, -.47, .25, { front: 1, belt: 1 }); seat(.62, .47, .25, { front: 1, belt: 1 }); seat(.6, 0, .185, { front: 1, head: 0 });
  for (const x of [-.22, -.96]) { seat(x, -.56, .24, { arm: 1 }); seat(x, .56, .24, { arm: -1 }); seat(x, 0, .22, { head: 0 }); }
  seat(-1.68, -.52, .25, { last: 1 }); seat(-1.68, .52, .25, { last: 1 }); seat(-1.68, 0, .23, { last: 1, head: 0 });

  /* --- poste de conduite, d'après la photo --- */
  const ZR = [0, 0, 1], sk0 = z => .05 * (abs(z) / .87) ** 4;
  { const P = spline([[2.12, 1.09], [1.98, 1.14], [1.75, 1.175], [1.5, 1.19], [1.385, 1.175], [1.32, 1.125], [1.295, 1.05], [1.3, .96], [1.33, .9]], 5), Q = spline([[1.33, .905], [1.27, .89], [1.25, .82], [1.29, .72], [1.4, .62], [1.6, .56]], 5), sk = z => .05 * (abs(z) / .87) ** 4;
    for (const [L, c] of [[P, C.dashD], [Q, C.plast]]) surf(L.length - 1, 44, (i, j) => { const q = L[round(i * (L.length - 1))], z = (j * 2 - 1) * (.875 - .1 * ss(1.55, 2, q[0])); return [q[0] - sk(z), q[1], z]; }, c, p => p[1] > .9 ? [-1, 1.2, 0] : [-1, -.1, 0]);
    sweep([[1.33, .902, -.86], [1.336, .902, 0], [1.33, .902, .86]].map(q => [q[0] - .012 - sk(q[2]), q[1], q[2]]), .005, C.silv, { n: 12, sides: 6 }); }
  // grilles de clim : cadre, ailettes, molette
  const vent = (c, hw, hh, vert, nrm = [-.97, .24, 0]) => place(c, nrm, norm([-nrm[1] / nrm[0], 1, 0]), () => { rbox([-.016, -.004, 0], [.016, hh + .02, hw + .012], .016, C.greyD); rbox([-.01, 0, 0], [.018, hh, hw], .014, C.black); rbox([.004, 0, 0], [.004, hh - .009, hw - .009], .003, hex('0B0C0D', .1)); const n = vert ? round(hw * 2 / .0165) : round(hh * 2 / .0165);
    for (let k = 1; k < n; k++) vert ? rbox([.009, 0, -hw + k * 2 * hw / n], [.009, hh - .011, .002], .002, C.greyD, { ry: .5, seg: 1 }) : rbox([.009, -hh + k * 2 * hh / n, 0], [.009, .002, hw - .011], .002, C.greyD, { rz: .5, seg: 1 });
    vert ? rbox([.016, 0, 0], [.004, .0035, hw - .012], .003, C.greyD) : rbox([.016, 0, 0], [.004, hh - .012, .0035], .003, C.greyD); rbox([.021, 0, .0], [.007, .013, .008], .005, C.dashD); for (let k = -3; k <= 3; k++) rbox([.0285, k * .003, 0], [.0006, .0007, .007], .0005, C.silv, { seg: 1 }); rbox([.002, -hh - .0115, 0], [.004, .0045, hw * .45], .003, C.black); rbox([.0062, -hh - .0115, 0], [.0006, .003, .002], .0005, C.silv, { seg: 1 }); });
  const AIR = [], LAMP = [];
  for (const [z, hw, hh] of [[-.755, .056, .062], [.755, .056, .062], [-.078, .064, .042], [.078, .064, .042]]) { const o = abs(z) > .5; vent([o ? 1.262 : 1.243, o ? 1.035 : 1.092, z], hw, hh, 1); if (o || z > 0) AIR.push([1.24, o ? 1.035 : 1.092, o ? z : 0]); }
  for (const s of [1, -1]) vent([1.272, 1.128, .8 * s], .036, .02, 0, norm([-.9, .3, -.25 * s])); // désembuage des vitres
  sweep([[1.316, 1.112, .2], [1.316, 1.112, .42], [1.316, 1.112, .64], [1.3, 1.05, .655], [1.298, .955, .64], [1.298, .955, .42], [1.298, .955, .2], [1.3, 1.05, .19]].map(q => [q[0] - .006 - sk0(q[2]), q[1] + .003, q[2]]), .0034, C.black, { closed: 1, n: 5, sides: 5 }); // vide-poches passager
  // compteurs sous leur casquette
  { const c = [1.262, 1.088, -.44], n = norm([-.93, .37, 0]), V = norm([.37, .93, 0]); decal(add(c, n, .004), ZR, V, .152, .0625, [0, 0, 1024, 420], 1); rbox([1.283, 1.078, -.44], [.018, .062, .165], .018, C.black, { rz: -.37 });
    surf(6, 24, (i, j) => { const a = PI * j; return [1.2 + .2 * i, 1.03 + .008 * i + sin(a) ** .6 * (.15 - .012 * i), -.44 + cos(a) * .208]; }, C.dashD, p => [0, p[1] - 1.03, p[2] + .44]); surf(6, 24, (i, j) => { const a = PI * j; return [1.2 + .2 * i, 1.026 + sin(a) ** .6 * (.142 - .012 * i), -.44 + cos(a) * .198]; }, C.black, p => [0, 1.03 - p[1], -.44 - p[2]]);
    const R = []; for (let j = 0; j <= 24; j++) { const a = PI * j / 24; R.push([1.2, 1.028 + sin(a) ** .6 * .146, -.44 + cos(a) * .203]); } sweep(R, .0065, C.dashD, { raw: 1 }); }
  // volant à 4 branches : coussin noir, branches latérales argentées avec leurs boutons
  { const c = [1.075, 1.0, -.44], ax = norm([-.86, .51, 0]), v = norm([.51, .86, 0]), SI = hex('A9ABAE', 1.4), pad = hex('303135', .2);
    torus(c, ax, .187, .0188, C.black, 80); sweep([add(c, ax, -.05), add(c, ax, -.24)], .05, C.dashD, { raw: 1, sides: 18 }); rbox(add(c, ax, -.17), [.1, .066, .078], .05, C.dashD, { rz: -.53, seg: 5 });
    place(c, ax, v, () => {
      surf(14, 48, (i, j) => { const a = j * 2 * PI, q = i ** .5, h = pw(sin(a), .62), l = pw(cos(a), .62), tp = .08 + .016 * h; return [.004 + .042 * (1 - i ** 2.2) ** .5 + .006 * exp(-((q * h - .45) ** 2) * 14) * (1 - i), h * .083 * q - .014, l * tp * q]; }, pad, () => [1, 0, 0]);
      { const L = []; for (let k = 0; k < 40; k++) { const a = k / 40 * 2 * PI, h = pw(sin(a), .62); L.push([.006, h * .085 - .014, pw(cos(a), .62) * (.082 + .016 * h)]); } sweep(L, .0024, C.black, { closed: 1, n: 1, sides: 6 }); }
      surf(2, 24, (i, j) => { const a = j * 2 * PI; return [.0475 + .002 * (1 - i), sin(a) * .0155 * i - .004, cos(a) * .024 * i]; }, C.dashD, () => [1, 0, 0]); { const L = []; for (let k = 0; k < 28; k++) { const a = k / 28 * 2 * PI; L.push([.0485, sin(a) * .0165 - .004, cos(a) * .0255]); } sweep(L, .0022, C.chrome, { closed: 1, n: 1, sides: 8 }); }
      rbox([-.02, -.01, 0], [.022, .075, .08], .02, C.dashD);
      for (const q of [-1, 1]) {
        surf(8, 12, (i, j) => { const z = .078 + .094 * i, y0 = .03 - .012 * i, y1 = -.052 + .026 * i, u = j * 2 - 1; return [.004 - .012 * i * i + .009 * (1 - u ** 6) ** .5, (y0 + y1) / 2 + (y0 - y1) / 2 * u, q * z]; }, SI, () => [1, 0, 0]);
        surf(6, 12, (i, j) => { const z = .16 + .02 * i, u = j * 2 - 1, h = .028 + .022 * i * i; return [.002 - .004 * i + .012 * (1 - u ** 4) ** .5, -.005 + h * u, q * z]; }, C.black, () => [1, 0, 0]);
        for (const [y, z, h, w] of [[.017, .101, .0085, .0115], [.017, .126, .0085, .0115], [.013, .149, .0085, .0085], [-.007, .147, .0085, .0085]]) { rbox([.0085 - (z - .1) * .09, y, q * z], [.005, h + .0016, w + .0016], .003, C.greyD); rbox([.011 - (z - .1) * .09, y, q * z], [.005, h, w], .003, hex('B7B9BC', 1.45)); rbox([.0163 - (z - .1) * .09, y, q * z], [.0004, .0012, w * .45], .0003, C.black, { seg: 1 }); }
        sweep([[.0, -.07, q * .04], [-.006, -.11, q * .056], [-.004, -.168, q * .078]], .0165, pad, { sides: 14, n: 7 });
      } });
    for (const q of [-1, 1]) { const a = add(add(c, ax, -.12), ZR, q * .06), b = add(add(add(c, ax, -.09), ZR, q * .215), v, .035), t = norm(sub(b, a)); lathe3(a, t, [[.017, 0], [.014, .02], [.0115, .06], [.013, .1], [.0165, .125], [.0165, .15]], C.black, 20); lathe3(add(a, t, .15), t, [[.0165, 0], [.0168, .012], [.013, .026], [0, .03]], hex('C6C8C9', .4), 20); torus(add(a, t, .135), t, .0167, .0009, C.silv, 20); } }
  // console centrale : écran, commandes de clim, levier de vitesses
  { const V = norm([.12, 1, 0]), n = norm([-1, .12, 0]); rbox([1.292, .955, 0], [.055, .2, .158], .03, C.silv, { rz: -.12 }); rbox([1.246, .975, 0], [.012, .062, .122], .012, C.black, { rz: -.12 }); decal([1.2325, .976, 0], ZR, V, .113, .055, [0, 424, 512, 674], 1); for (const z of [-.094, .094]) { const c = [1.232, .953, z]; lathe3(c, n, [[.0135, 0], [.013, .014], [.0115, .0165], [0, .0165]], C.dashD, 28); torus(add(c, n, .002), n, .0145, .0014, C.chrome, 28); rbox(add(add(c, n, .0168), V, .007), [.0006, .0035, .001], .0005, C.lens, { seg: 1 }); } for (let k = 0; k < 6; k++) rbox([1.2295, .938, -.0625 + k * .025], [.003, .0055, .0108], .0025, C.greyD, { rz: -.12 });
    decal([1.2135, .848, 0], ZR, V, .142, .05, [512, 424, 1024, 604], 0, .4); for (const z of [-.094, 0, .094]) { const c = [1.213, .847, z]; lathe3(c, n, [[.029, 0], [.0285, .006], [.025, .008], [.0235, .026], [.021, .0285], [0, .0285]], C.dashD, 32); torus(add(c, n, .007), n, .0275, .002, C.chrome, 32); rbox(add(add(c, n, .029), V, .013), [.0015, .0075, .0018], .0012, C.glow, { seg: 1 }); }
    rbox([1.27, .73, 0], [.1, .075, .14], .045, C.dashD); lathe3([1.19, .765, 0], norm([-.62, .78, 0]), [[.062, 0], [.06, .008], [.05, .012], [.044, .03], [.047, .038], [.034, .052], [.037, .06], [.022, .078], [.014, .09]], C.hide, 28); torus([1.187, .77, 0], norm([-.62, .78, 0]), .06, .005, C.silv, 32); const k = norm([-.62, .78, 0]); sweep([add([1.19, .765, 0], k, .08), add([1.19, .765, 0], k, .17)], .009, C.chrome, { raw: 1 }); lathe3(add([1.19, .765, 0], k, .16), k, [[.013, 0], [.02, .012], [.027, .035], [.026, .055], [.017, .067], [0, .07]], C.black, 24); decal(add([1.19, .765, 0], k, .2312), ZR, norm([.78, .62, 0]), .014, .014, [520, 620, 620, 720], 0, .5); }
  // boîte à gants, commandes à gauche du volant, airbag
  sweep([[1.258, .885, .2], [1.258, .885, .68], [1.262, .74, .7], [1.27, .735, .19]].map(q => [q[0] - .012, q[1], q[2]]), .0028, C.stitch, { closed: 1, n: 8, sides: 4 }); rbox([1.238, .862, .44], [.012, .014, .05], .008, C.greyD); sweep([[1.44, 1.189, .2], [1.44, 1.189, .7]], .0025, C.stitch, { raw: 1, sides: 4 });
  for (let k = 0; k < 3; k++) rbox([1.232, .852, -.77 + k * .045], [.008, .016, .017], .006, C.greyD);
  // pédales (boîte manuelle), tapis de caoutchouc
  [-.6, -.47, -.33].forEach((z, k) => { const c = [1.36, .6, z], h = k > 1 ? .065 : .038, w = k > 1 ? .026 : .036; sweep([[1.5, .78, z], [1.42, .66, z], c], .009, C.steel, { sides: 6 }); rbox(c, [.012, h, w], .01, C.black, { rz: -.5 }); for (let i = -2; i <= 2; i++) rbox([c[0] - .013 + i * .009 * h / .04 * .5, c[1] + i * h * .36, z], [.004, .003, w * .85], .002, C.steel, { seg: 1, rz: -.5 }); });
  for (const s of [1, -1]) { rbox([1.13, .482, .47 * s], [.25, .008, .23], .008, C.black); rbox([1.13, .492, .47 * s], [.25, .006, .012], .005, C.black); for (let k = 0; k < 13; k++) for (const q of [-1, 1]) sweep([[.92 + k * .034, .492, .47 * s + q * .02], [.95 + k * .034, .492, .47 * s + q * .2]], .0045, C.black, { raw: 1, sides: 5 }); }
  for (const z of [-.67, .67]) rbox([1.6, .68, z], [.26, .21, .012], .01, C.floor);

  /* --- ciel de toit : clims, plafonniers, poignées, pare-soleil --- */
  const sky = (x, z, off, fn) => { const y = roof(x, abs(z)), g = grad(x, y, abs(z)), n = [-g[0], -g[1], z < 0 ? g[2] : -g[2]], X = norm(add([1, 0, 0], n, -n[0])); const c = add([x, y, z], n, off); place(c, X, n, fn); return c; };
  const DARK = hex('0B0C0D', .1);
  surf(40, 28, (i, j) => { const x = .8 - 3.02 * i, z = (j * 2 - 1) * .7; return [x, roof(x, abs(z)) - .034 - .02 * ss(.9, 1, abs(j * 2 - 1)) * 0, z]; }, hex('CFC7BA', .05), () => [0, -1, 0]);
  for (const x of [-.02, -.76, -1.48]) for (const s of [1, -1]) {
    AIR.push(sky(x, .5 * s, .046, () => { rbox([0, 0, 0], [.128, .012, .078], .012, C.plast); sweep([[-.112, .0125, -.063], [.112, .0125, -.063], [.112, .0125, .063], [-.112, .0125, .063]].flatMap((q, i, A) => [.1, .5, .9].map(t => mixv(q, A[(i + 1) % 4], t))), .0022, C.greyD, { closed: 1, n: 2, sides: 5 }); rbox([0, .0125, 0], [.11, .003, .06], .003, DARK); for (let k = -4; k <= 4; k++) rbox([k * .0238, .017, 0], [.0062, .0028, .058], .0025, C.plast, { rz: .5, seg: 1 }); rbox([0, .019, 0], [.108, .0025, .003], .002, C.plast); rbox([0, .0225, 0], [.013, .006, .009], .005, C.chrome); }));
    sky(x - .3, .585 * s, .055, () => { sweep([[-.095, 0, 0], [-.085, .032, 0], [-.06, .044, 0], [.06, .044, 0], [.085, .032, 0], [.095, 0, 0]], .0105, C.plast, { sides: 10 }); for (const q of [-1, 1]) rbox([q * .097, -.002, 0], [.022, .008, .016], .008, C.plast); });
  }
  const ribs = (hx, hz, y) => { for (let k = -5; k <= 5; k++) rbox([0, y, k * hz / 5.6], [hx * .9, .0012, .0022], .001, C.silv, { seg: 1 }); };
  LAMP.push(sky(-.5, 0, .044, () => { rbox([0, 0, 0], [.05, .011, .12], .011, C.plast); rbox([-.002, .009, 0], [.033, .006, .094], .006, C.lens); ribs(.033, .094, .0148); for (const q of [-1, 1]) { rbox([.05, .008, q * .062], [.014, .012, .024], .007, C.greyD); rbox([.064, .016, q * .062], [.004, .01, .02], .004, C.greyD); } }));
  LAMP.push(sky(-1.5, 0, .04, () => { rbox([0, 0, 0], [.026, .008, .085], .008, C.plast); rbox([0, .006, 0], [.015, .005, .068], .005, C.lens); }));
  sky(.74, 0, .046, () => { rbox([0, 0, 0], [.105, .012, .058], .012, C.plast, { seg: 5 }); rbox([-.03, .0095, 0], [.056, .005, .041], .005, C.lens, { seg: 5 }); rbox([.062, .011, 0], [.017, .004, .024], .004, C.greyD); rbox([.062, .0155, 0], [.0015, .001, .02], .001, C.silv, { seg: 1 }); });
  for (const s of [1, -1]) { sky(.68, .37 * s, .058, () => { rbox([0, 0, 0], [.095, .01, .2], .01, C.plast); sweep([[.09, -.004, -.2], [.09, -.004, .2]], .007, C.greyD, { raw: 1 }); for (const q of [-1, 1]) rbox([.078, .008, q * .17], [.014, .01, .012], .008, C.greyD); if (s < 0) decal([-.02, .0108, .05], [0, 0, 1], [1, 0, 0], .06, .035, [640, 620, 860, 740], 0, .2); });
    sweep([[1.3, 1.4], [1.265, 1.44], [1.16, 1.535], [1.12, 1.555]].map(([u, y], i) => { const q = at(u, y, i % 3 ? -.095 : -.05); return [q[0], q[1], q[2] * s]; }), .0145, C.greyD, { sides: 12 }); }
  { const L = []; for (const [x, z] of [[.42, -.28], [.42, .28], [.32, .36], [-1.7, .36], [-1.82, .28], [-1.82, -.28], [-1.7, -.36], [.32, -.36]]) L.push([x, roof(x, abs(z)) - .036, z]); sweep(L, .0035, C.stitch, { closed: 1, n: 6, sides: 5 }); }
  for (const s of [1, -1]) { drape(-2.06, -1.95, s); drape(-1.02, -.93, s); }
  // dossier d'un seul tenant de la banquette du fond, vu du coffre
  { const SL = .16, u = [-sin(SL), cos(SL), 0], f = [cos(SL), sin(SL), 0], q = (h, d) => add(add([-1.88, .75, 0], u, h), f, d); rbox(q(.3, -.078), [.018, .33, .79], .03, C.carpet, { rz: SL, seg: 4 }); sweep([[-.72, .02], [-.72, .56], [.72, .56], [.72, .02]].map(([z, h]) => add(q(h, -.098), [0, 0, 1], z)), .003, C.stitch, { raw: 1, sides: 5 }); rbox(q(-.05, -.09), [.016, .05, .1], .014, C.plast, { rz: SL }); for (const z of [-.04, .04]) rbox(add(q(-.05, -.107), [0, 0, 1], z), [.004, .034, .028], .006, C.greyD, { rz: SL }); }
  // rétroviseur intérieur et breloque
  rbox([1.075, 1.735, 0], [.05, .012, .075], .012, C.black, { rz: -.5 });
  rbox([1.055, 1.655, 0], [.016, .036, .118], .016, C.black, { seg: 4 }); rbox([1.041, 1.655, 0], [.004, .029, .108], .004, C.chrome); sweep([[1.06, 1.69, 0], [1.04, 1.76, 0]], .012, C.black, { raw: 1 }); sweep([[1.045, 1.62, 0], [1.045, 1.56, 0]], .002, C.black, { raw: 1, sides: 4 }); ball([1.045, 1.545, 0], .017, C.orange);
  for (let k = 0; k < 24; k++) rbox([.86 - k * .118, .474, 0], [.012, .006, .1], .005, C.floor, { seg: 1 });
  const bag = (x, z, h, w, col, y0 = .47) => { rbox([x, y0 + h, z], [.105, h, w], .05, col); for (const d of [-.45, .45]) rbox([x, y0 + h, z + d * w], [.109, h * .97, .012], .01, C.white, { seg: 2 }); sweep([[x, y0 + 2 * h - .01, z - .06], [x, y0 + 2 * h + .05, z - .05], [x, y0 + 2 * h + .05, z + .05], [x, y0 + 2 * h - .01, z + .06]], .01, C.greyD, { sides: 6 }); };
  bag(-2.24, -.42, .25, .19, C.lw); bag(-2.24, .02, .2, .16, C.orange); rbox([-2.23, .64, .45], [.13, .17, .17], .11, C.red); rbox([-2.34, .6, .45], [.04, .08, .11], .04, C.brown);
  lathe([-2.24, .955, .02], [[0, .1], [.07, .095], [.09, .05], [.095, .01], [.17, .0], [.17, -.006], [0, -.006]], C.straw, 24, 1); lathe([-2.24, .962, .02], [[.097, 0], [.094, .025]], C.lw, 24, 1);

  /* --- socle --- */
  const PE = hex('DDE3EE', .55), RG = hex('1261F3', .5);
  G.base = [[], []]; cur = G.base;
  lathe([0, 0, 0], [[2.93, -.27], [2.95, -.24, RG], [2.95, -.215, RG, 1], [2.95, -.08, PE], [2.935, -.03, PE], [2.9, -.004, PE], [2.86, 0, PE]], PE, 120, 1);
  cur = G.floor; grid(46, 120, (i, j) => { const q = 2.86 * i / 46, a = j / 120 * 2 * PI; return [[cos(a) * q, 0, sin(a) * q], [0, 1, 0], hex('ECEFF5', .62)]; });

  const grain = (() => { // grain du cuir : petites bosses irrégulières, raccord invisible
    const N = 256, H = new Float32Array(N * N), D = new Uint8Array(N * N * 4), P = []; let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 40; i++) for (let j = 0; j < 40; j++) P.push([(i + rnd()) * N / 40, (j + rnd()) * N / 40]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let a = 99, b = 99; const ci = x * 40 / N | 0, cj = y * 40 / N | 0; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) { const q = P[(ci + i + 40) % 40 * 40 + (cj + j + 40) % 40]; let dx = abs(q[0] - x), dy = abs(q[1] - y); dx = min(dx, N - dx); dy = min(dy, N - dy); const d = hypot(dx, dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; } H[y * N + x] = min(1, (b - a) / 2.6); }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const h = (i, j) => H[(y + j + N) % N * N + (x + i + N) % N], o = (y * N + x) * 4; D[o] = 128 + 110 * (h(-1, 0) - h(1, 0)); D[o + 1] = 128 + 110 * (h(0, -1) - h(0, 1)); D[o + 3] = 255; }
    return D; })();
  const tris = (bodyI.length * 2 + Object.values(G).reduce((a, g) => a + g[1].length, 0)) / 3;
  // triangles rangés par ouvrant : une porte ouverte ne redessine que sa zone
  const Z = [[], [], [], [], []];
  for (let i = 0; i < bodyI.length; i += 3) {
    const t = bodyI.slice(i, i + 3), sv = t.map(k => bodyV[k * 7 + 6]), yv = t.map(k => bodyV[k * 7 + 1]), a = min(...sv), b = max(...sv), hi = max(...yv), lo = min(...yv);
    let k = 4; if (hi > .36 && lo < 1.84) { const F = b > .2 && a < 1.32, S = b > -.89 && a < .34; if (F && S) k = 1; else if (F) k = 0; else if (S) k = 2; else if (a < -LR + .8 && hi > .56) k = 3; }
    Z[k].push(...t);
  }
  const ZO = [0]; Z.forEach(z => ZO.push(ZO[ZO.length - 1] + z.length));
  const RANGE = { fl: [ZO[0], ZO[2]], fr: [ZO[0], ZO[2]], sl: [ZO[1], ZO[3]], sr: [ZO[1], ZO[3]], tail: [ZO[3], ZO[4]] };
  G.sh = [[], []]; cur = G.sh;
  { const R = [[2.5, .3], [3, .2], [3.35, .06], [3.75, 0]]; grid(3, 64, (i, j) => { const a = j / 64 * 2 * PI; return [[cos(a) * R[i][0], -.28, sin(a) * R[i][0]], [0, 1, 0], [.05, .1, .27, R[i][1]]]; }); }

  /* sommets compacts : 24 octets au lieu de 40, moins de mémoire et moins de transfert vers la carte graphique */
  const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer), half = v => { f32[0] = v; const b = u32[0], e = (b >>> 23 & 255) - 112, g = b >>> 16 & 32768; return e <= 0 ? g : g | min(e, 30) << 10 | b >>> 13 & 1023; };
  function pack(a) { const n = a.length / 10, F = new Float32Array(n * 6), I = new Int32Array(F.buffer), Q = new Uint16Array(F.buffer); for (let i = 0; i < n; i++) { const o = i * 10, t = i * 6, q = k => round(clamp(a[o + 3 + k], -1, 1) * 511) & 1023; F[t] = a[o]; F[t + 1] = a[o + 1]; F[t + 2] = a[o + 2]; I[t + 3] = q(0) | q(1) << 10 | q(2) << 20; for (let k = 0; k < 4; k++) Q[t * 2 + 8 + k] = half(a[o + 6 + k]); } return F; }
  const raw = { B: { d: new Float32Array(bodyV), i: new Uint32Array(Z.flat()), st: 7 } }; for (const k in G) raw[k] = { d: new Float32Array(G[k][0]), i: new Uint32Array(G[k][1]), st: 10 };
  { const M = {}, T = [grain.buffer]; for (const k in raw) { const v = k === 'B' ? raw.B.d.slice() : pack(raw[k].d), i = raw[k].i.slice(); M[k] = { v, i }; T.push(v.buffer, i.buffer); } send({ M, grain, tris, RANGE, WX, WY, LR, LF, DOOR, GR1, GR2, INT, RL, HL, FG, AIR: AIR.map(p => p.slice(0, 3)), LAMP: LAMP.map(p => p.slice(0, 3)) }, T); }

  /* occlusion ambiante : la page montre la scène vue de plusieurs directions, chaque sommet retient d'où il voit la lumière */
  const J = [['B', 1], ['B', -1], ...['fix', 'inn', 'floor', 'base', 'fl', 'fr', 'sl', 'sr', 'tail'].map(k => [k, 1])].map(([k, s]) => { const m = raw[k], n = m.d.length / m.st; m.ao = m.ao || new Float32Array(n * 2).fill(.75); return { k, m, s, n, w: new Float32Array(n), v: new Float32Array(n) }; });
  return ({ px, N, AW, V: views }) => {
    views.forEach(({ d, M4 }, q) => { const x0 = q % 8 * N, y0 = (q >> 3) * N;
    for (const j of J) { const V = j.m.d, st = j.m.st, s = j.s;
      for (let i = 0, o = 0; i < j.n; i++, o += st) {
          const nx = V[o + 3] * s, ny = V[o + 4] * s, nz = V[o + 5] * s, w = nx * d[0] + ny * d[1] + nz * d[2]; if (w <= 0) continue; j.w[i] += w;
          const X = V[o] + nx * .03, Y = V[o + 1] + ny * .03, Zz = V[o + 2] + nz * .03; if (Y < 0) continue;
          const U = (M4[0] * X + M4[4] * Y + M4[8] * Zz + M4[12]) * .5 + .5, W2 = (M4[1] * X + M4[5] * Y + M4[9] * Zz + M4[13]) * .5 + .5, z = (M4[2] * X + M4[6] * Y + M4[10] * Zz + M4[14]) * .5 + .5;
          const k = ((y0 + (W2 * N | 0)) * AW + x0 + (U * N | 0)) * 4, zz = px[k] === 255 && px[k + 1] === 255 ? 2 : px[k] / 255 + px[k + 1] / 65025; if (z - .004 < zz) j.v[i] += d[1] < 0 ? w * .7 : w;
      } }
    });
    J.forEach((j, c) => { for (let i = 0; i < j.n; i++) j.m.ao[i * 2 + (c === 1 ? 1 : 0)] = j.w[i] > 0 ? min(1, j.v[i] / j.w[i] * 1.15) : .45; if (j.k === 'base') j.m.ao.fill(1); });
    const A = {}; for (const name in raw) { const m = raw[name]; if (!m.ao) continue; // adoucit l'occlusion entre sommets voisins
      const T = m.i, n = m.ao.length / 2, S = new Float32Array(n * 2), K = new Float32Array(n);
      for (let k = 0; k < (name === 'B' ? 3 : 1); k++) { S.set(m.ao); K.fill(1); for (let i = 0; i < T.length; i += 3) for (let q = 0; q < 3; q++) { const a = T[i + q], b = T[i + (q + 1) % 3]; S[a * 2] += m.ao[b * 2]; S[a * 2 + 1] += m.ao[b * 2 + 1]; K[a]++; S[b * 2] += m.ao[a * 2]; S[b * 2 + 1] += m.ao[a * 2 + 1]; K[b]++; } for (let i = 0; i < n; i++) { m.ao[i * 2] = S[i * 2] / K[i]; m.ao[i * 2 + 1] = S[i * 2 + 1] / K[i]; } }
      A[name] = new Uint8Array(n * 4); for (let i = 0; i < n; i++) for (const q of [0, 1]) A[name][i * 4 + q] = clamp((name === 'inn' ? .42 + .58 * m.ao[i * 2 + q] : m.ao[i * 2 + q]) * 255 + .5, 0, 255); }
    send({ A }, Object.values(A).map(a => a.buffer));
  };
  }
  if (typeof document === 'undefined') { let run = null; onmessage = e => { if (e.data.go) run = workshop((m, t) => postMessage(m, t)); else run(e.data); }; return; }

  /* ================= la page ================= */
  const src = document.currentScript && document.currentScript.src, root = document.querySelector('[data-van3d]'), canvas = root && root.querySelector('canvas');
  if (root) start();

  async function start() {
  const began = performance.now(), marks = [], mark = () => marks.push(round(performance.now() - began)), pause = (t = 0) => new Promise(r => setTimeout(r, t));
  const fit = () => { const d = min(devicePixelRatio || 1, 2), w = round(root.clientWidth * d), h = round(root.clientHeight * d); if (w && h && (canvas.width !== w || canvas.height !== h)) { canvas.width = w; canvas.height = h; } };
  fit();
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: true, premultipliedAlpha: true, stencil: true });
  if (!gl) return; const par = gl.getExtension('KHR_parallel_shader_compile'); // la photo de secours reste affichée
  const inbox = [], waiting = [], got = m => waiting.length ? waiting.shift()(m) : inbox.push(m), next = () => inbox.length ? Promise.resolve(inbox.shift()) : new Promise(r => waiting.push(r));
  let post, done = () => {};
  const local = () => { let run = null; post = m => setTimeout(() => { if (m.go) run = workshop(got); else run(m); }); };
  try { const w = new Worker(src); w.onmessage = e => got(e.data); w.onerror = () => { if (!inbox.length && waiting.length) { local(); post({ go: 1 }); } }; post = (m, t) => w.postMessage(m, t || []); done = () => w.terminate(); } catch (e) { local(); }
  post({ go: 1 });
  const { M: DATA, grain, tris, RANGE, WX, WY, LR, LF, DOOR, GR1, GR2, INT, RL, HL, FG, AIR, LAMP } = await next();
  mark(); await pause();
  /* ================= textures peintes ================= */
  const big = gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096 && min(screen.width, screen.height) > 500, TW = big ? 4096 : 2048, TH = TW / 4;
  const SA = -3.45, SB = 3.55, YA = .2, YB = 1.95, XA = .3, XB = 2.75;
  const mk = (w, h, bg, a, b, c, d) => { const e = document.createElement('canvas'); e.width = w; e.height = h; const x = e.getContext('2d'); x.fillStyle = bg; x.fillRect(0, 0, w, h); x.setTransform(w / (b - a), 0, 0, -h / (d - c), -a * w / (b - a), d * h / (d - c)); x.lineJoin = x.lineCap = 'round'; return x; };
  const wrap = [mk(TW, TH, '#F4F2EC', SA, SB, YA, YB), mk(TW, TH, 'rgb(153,0,128)', SA, SB, YA, YB)], topT = [mk(1024, 512, '#F4F2EC', XA, XB, 0, 1), mk(1024, 512, 'rgb(153,0,128)', XA, XB, 0, 1)], mask = mk(TW, TH, '#000', SA, SB, YA, YB);
  const trace = (x, P, open) => { x.beginPath(); P.forEach((p, i) => i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1])); if (!open) x.closePath(); };
  const mat = (g, gls, h) => `rgb(${round(g * 255)},${round(gls * 255)},${round(h * 255)})`;
  function fill(T, P, col, g = .3, glass = 0, h = .5) { trace(T[0], P); T[0].fillStyle = col; T[0].fill(); trace(T[1], P); T[1].fillStyle = mat(g, glass, h); T[1].fill(); }
  function line(T, P, w, col, g = .3, h = .5, open = true) { trace(T[0], P, open); T[0].strokeStyle = col; T[0].lineWidth = w; T[0].stroke(); trace(T[1], P, open); T[1].strokeStyle = mat(g, 0, h); T[1].lineWidth = w; T[1].stroke(); }
  const W = wrap, RD = rounded, seam = '#5D5E60', CH = '#E6E8EB', BR = '#5A4A40', BK = '#121417', GLS = '#3B4658', BLU = '#1E9BD6', RED = '#C4121C', ORG = '#F57F0A';
  const rect = (a, b, c, d, r = .02) => RD([[a, c], [b, c], [b, d], [a, d]], r);
  /* flanc */
  fill(W, rect(-1.12, 1.26, .3, .6, .01), BR, .2); fill(W, rect(-1.12, 1.26, .6, .628, .005), CH, 1, 0, .8); line(W, [[-1.1, .5], [1.24, .5]], .006, '#4D4038', .2, .3);
  fill(W, RD([[-2.32, .89], [.72, .905], [1.02, .985], [.76, 1.055], [-2.32, 1.055]], .02), BR, .3);
  for (let i = 0; i < 5; i++) line(W, [[-2.3, .905 + i * .019], [.7 + i * .03, .92 + i * .017]], .0045, '#A39488');
  line(W, spline([[1.1, .945], [1.0, .99], [.8, 1.025], [.4, 1.03], [-2.3, 1.03]], 6), .02, ORG);
  const sw = x => { for (const [d, c] of [[-.1, '#3A312C'], [0, RED]]) fill(W, [...spline([[x + d, .925], [x + d - .16, 1.03], [x + d - .42, 1.075], [x + d - .85, 1.09]], 5), ...spline([[x + d - .85, 1.09], [x + d - .5, 1.045], [x + d - .3, .99], [x + d - .24, .93]], 5)], c, .4); };
  sw(.12); sw(-1.12);
  fill(W, [...spline([[1.2, 1.1], [1.02, 1.065], [.8, 1.058]], 5), ...spline([[.8, 1.058], [.98, 1.02], [1.06, .95]], 5), ...spline([[1.06, .95], [1.12, 1.02], [1.2, 1.1]], 5)], RED, .4);
  line(W, [[-2.0, 1.155], [-.88, 1.155]], .016, '#77797D', .3, .2);
  fill(W, RD([[-2.15, 1.205, .16], [-1.75, 1.205], [-1.75, 1.74], [-2.08, 1.74, .16]], .02), BLU, .5); fill(W, RD([[.12, 1.213], [.208, 1.213], [.299, 1.712], [.2, 1.712]], .012), BLU, .5);
  fill(W, RD([[-2.07, 1.225, .15], [.158, 1.225, .05], [.25, 1.725, .05], [-2.0, 1.725, .15]], .05), BK, .8, 0, .45);
  fill(W, RD([[-2.04, 1.25, .13], [-.9, 1.25, .03], [-.9, 1.7, .03], [-1.975, 1.7, .13]], .05), GLS, 1, 1); fill(W, RD([[-.82, 1.25], [.125, 1.25, .05], [.207, 1.7, .05], [-.82, 1.7]], .04), GLS, 1, 1);
  line(W, RD([[-.34, 1.27], [.1, 1.27], [.172, 1.675], [-.34, 1.675]], .05), .012, BK, .5, .5, false);
  fill(W, RD([[.228, 1.213], [.53, 1.213, .02], [.44, 1.31, .1], [.412, 1.5, .1], [.41, 1.712], [.318, 1.712]], .012), BLU, .5); for (let i = 0; i < 6; i++) line(W, [[.293 + i * .013, 1.29 + i * .06], [.398 - i * .003, 1.29 + i * .06]], .017, '#E9F8FF');
  fill(W, RD([[.47, 1.225, .13], [1.27, 1.225, .03], [1.215, 1.345, .08], [.735, 1.665, .1], [.62, 1.72, .08], [.428, 1.72, .04]], .04), BK, .8, 0, .45);
  fill(W, RD([[.5, 1.25, .12], [1.14, 1.25, .04], [1.13, 1.36, .06], [.72, 1.638, .1], [.61, 1.692, .08], [.458, 1.692, .04]], .04), GLS, 1, 1);
  fill(W, RD([[1.312, 1.214], [1.496, 1.214], [1.324, 1.386]], .02), BK, .4); fill(W, rect(1.35, 1.44, 1.092, 1.138, .014), CH, 1, 0, .7); fill(W, rect(1.362, 1.428, 1.102, 1.128, .01), '#DDE1E5', .7, 0, .8);
  /* avant : e = distance au milieu */
  const FR = P => P.map(p => [LF - p[0], ...p.slice(1)]);
  fill(W, FR(RD([[-.1, .682], [.46, .682], [.6, .73], [.66, .79], [.76, 1.0, .02], [.72, 1.1], [-.1, 1.1]], .03)), CH, 1, 0, .6);
  fill(W, FR(GR1), BK, 0, 1, .4);
  fill(W, FR(GR2), BK, 0, 1, .4);
  for (let i = 0; i < 3; i++) line(W, FR([[.60 + i * .012, .80 + i * .055], [.65 + i * .012, .82 + i * .055]]), .016, BK, .2, .3);
  line(W, FR(HL), .02, '#1B1D21', .35, .2, false);
  fill(W, FR(HL), '#E9F2FA', .3, 1, .6);
  fill(W, FR(INT), BK, 0, 1, .4);
  fill(W, FR(RD([[-.1, .2], [.44, .2], [.47, .385], [-.1, .385]], .02)), BR, .3); line(W, FR([[.72, .635], [1.2, .655], [1.5, .66]]), .008, seam, .3, .25);
  fill(W, FR(RD([[.56, .395], [1.0, .4], [1.075, .56], [.64, .555]], .03)), BK, .3, 0, .3); line(W, FR(FG), .014, CH, 1, .7, false); fill(W, FR(FG), '#F4FAFF', .3, 1, .6);
  /* arrière */
  const RR = P => P.map(p => [p[0] - LR, ...p.slice(1)]);
  fill(W, RR(RD([[.79, 1.17], [.96, 1.17], [.92, 1.66], [.79, 1.7]], .02)), RED, .6, 0, .5); for (let i = 0; i < 6; i++) line(W, RR([[.95, 1.24 + i * .08], [1.0, 1.24 + i * .08]]), .018, '#B8232B', .5, .4);
  fill(W, RR(RD([[-.3, 1.1], [.745, 1.1], [.76, 1.235], [-.3, 1.2]], .02)), RED, .6);
  fill(W, RR(RD([[-.3, 1.215], [.71, 1.235, .06], [.66, 1.68, .12], [-.3, 1.74]], .05)), BLU, .5); fill(W, RR(RD([[-.3, 1.215], [.65, 1.23, .12], [.6, 1.67, .14], [-.3, 1.74]], .05)), BK, .8, 0, .45); fill(W, RR(RD([[-.3, 1.24], [.615, 1.255, .1], [.57, 1.645, .12], [-.3, 1.705]], .05)), GLS, 1, 1);
  fill(W, RR(rect(-.3, .72, .965, 1.055, .02)), '#8A7768', .8, 0, .6); line(W, RR([[-.3, 1.01], [.7, 1.01]]), .006, '#E6DDD5', .8);
  fill(W, RR(RD([[.755, .46], [.98, .46], [1.07, .74], [1.06, 1.17], [.765, 1.17]], .04)), CH, 1, 0, .65);
  fill(W, RR(RL), '#B0101A', .4, 1, .75); fill(W, RR(rect(.8, 1.02, .905, .965, .02)), '#F4F7FA', .3, 1, .75);
  fill(W, RR(rect(.79, .97, .53, .6, .02)), RED, .8, 0, .7); fill(W, RR(RD([[-.3, .2], [.7, .2], [.6, .4], [-.3, .4]], .03)), BR, .3); fill(W, RR(RD([[.7, .39], [.9, .42], [.88, .47], [.7, .45]], .015)), '#FFB733', .7, 0, .7);
  /* ouvrants */
  const M = [['slide', '#0f0'], ['front', '#f00'], ['tail', '#00f']]; // la porte avant recouvre la coulissante : aucun filet entre les deux
  for (const [k, c] of M) { trace(mask, k === 'slide' ? DOOR[k].map(([x, y]) => [x > .2 && y > .42 && y < 1.74 ? x + .005 : x, y]) : DOOR[k]); mask.fillStyle = c; mask.fill(); line(W, DOOR[k], .009, seam, .1, .05, false); }
  /* capot et pare-brise, vus du dessus */
  const bow = z => .2 * z * z / .9, arc = (x, z0, z1, n = 10) => { const o = []; for (let i = 0; i <= n; i++) { const z = z0 + (z1 - z0) * i / n; o.push([x - bow(z), z]); } return o; };
  const T = topT; 
  line(T, spline([[1.62, .62], [1.9, .56], [2.2, .46]], 5), .03, '#F6F5F1', .3, .75); line(T, spline([[1.55, .84], [1.85, .84], [2.1, .8]], 5), .008, seam, .2, .2);
  const ws = (a, b, za, zb, r) => { const lo = arc(a, 0, za - r), hi = arc(b, zb - r, 0); return [...lo, [a - bow(za) - .02, za - r * .3], [a - bow(za) - r, za], ...[], [b - bow(zb) + r, zb], [b - bow(zb) + .02, zb - r * .3], ...hi]; };
  fill(T, ws(1.69, .83, .8, .7, .06), BK, .8, 0, .45); fill(T, ws(1.625, .87, .755, .665, .06), GLS, 1, 1);
  const tex = (x, i) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, x.canvas); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameteri(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 4); x.canvas.width = 1; };
  { let i = 0; for (const x of [wrap[0], wrap[1], mask, topT[0], topT[1]]) { await pause(); tex(x, i++); } await pause(); }
  { const e = document.createElement('canvas'); e.width = e.height = 1024; const x = e.getContext('2d'); x.textAlign = 'center'; x.textBaseline = 'middle'; const F = (n, w = 600) => x.font = `${w} ${n}px system-ui, sans-serif`;
    // compteurs
    x.fillStyle = '#0a0b0d'; x.fillRect(0, 0, 1024, 420);
    const dial = (cx, cy, R, N, lab, unit, val, red) => { const g = x.createRadialGradient(cx, cy, R * .2, cx, cy, R); g.addColorStop(0, '#1c1f25'); g.addColorStop(.86, '#0d0f12'); g.addColorStop(1, '#30343b'); x.fillStyle = g; x.beginPath(); x.arc(cx, cy, R, 0, 7); x.fill(); x.lineWidth = 5; x.strokeStyle = '#aab0b8'; x.stroke();
      const A = t => (135 + 270 * t) * PI / 180; for (let i = 0; i <= N * 4; i++) { const t = i / N / 4, m = i % 4 === 0, c = cos(A(t)), q = sin(A(t)); x.strokeStyle = red && t > red ? '#ff4438' : '#f2f5f8'; x.lineWidth = m ? 5 : 2; x.beginPath(); x.moveTo(cx + c * R * .93, cy + q * R * .93); x.lineTo(cx + c * R * (m ? .8 : .86), cy + q * R * (m ? .8 : .86)); x.stroke(); if (m) { x.fillStyle = '#f2f5f8'; F(R * .14); x.fillText(lab(i / 4), cx + c * R * .66, cy + q * R * .66); } }
      F(R * .11, 500); x.fillStyle = '#9fb4cc'; x.fillText(unit, cx, cy + R * .4); const a = A(val); x.strokeStyle = '#ff5a36'; x.lineWidth = 8; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - cos(a) * R * .15, cy - sin(a) * R * .15); x.lineTo(cx + cos(a) * R * .8, cy + sin(a) * R * .8); x.stroke(); x.fillStyle = '#22252b'; x.beginPath(); x.arc(cx, cy, R * .13, 0, 7); x.fill(); };
    dial(262, 215, 188, 11, i => i * 20, 'km/h', 0); dial(762, 215, 188, 7, i => i, 'x1000 tr/min', .11, .8);
    x.fillStyle = '#16324a'; x.fillRect(462, 250, 100, 74); x.fillStyle = '#bfe6ff'; F(30); x.fillText('24°C', 512, 272); F(22, 500); x.fillText('08:15', 512, 304); [['#3ddc6b', 470], ['#ffb020', 512], ['#4aa8ff', 554]].forEach(([c, u]) => { x.fillStyle = c; x.beginPath(); x.arc(u, 120, 9, 0, 7); x.fill(); });
    // autoradio : façade noire, afficheur
    x.save(); x.translate(0, 424); x.fillStyle = '#121417'; x.fillRect(0, 0, 512, 250); x.fillStyle = '#26292e'; x.fillRect(0, 0, 512, 4); x.fillStyle = '#050607'; x.beginPath(); x.roundRect(96, 78, 320, 74, 8); x.fill(); x.fillStyle = '#0a1c26'; x.beginPath(); x.roundRect(102, 84, 308, 62, 6); x.fill();
    x.fillStyle = '#7fd4f2'; F(42, 500); x.fillText('08:15', 256, 118); F(15, 600); x.textAlign = 'left'; x.fillText('RADIO', 116, 102); x.textAlign = 'right'; x.fillText('AUX', 396, 102); x.textAlign = 'center';
    x.fillStyle = '#000'; x.beginPath(); x.roundRect(110, 30, 292, 14, 7); x.fill(); x.strokeStyle = '#34383e'; x.lineWidth = 2; x.stroke(); x.fillStyle = '#8b9096'; F(14, 600); x.fillText('CD', 432, 38); for (let i = 0; i < 6; i++) x.fillText(String(i + 1), 114 + i * 57, 232); x.restore();
    // commandes de clim
    x.save(); x.translate(512, 424); x.fillStyle = '#85888d'; x.fillRect(0, 0, 512, 180); x.fillStyle = '#5d6065'; x.fillRect(0, 0, 512, 3);
    [86, 256, 426].forEach((u, k) => { for (let i = 0; i <= 10; i++) { const a = (150 + 24 * i) * PI / 180, t = i / 10; x.fillStyle = k === 0 ? `rgb(${round(60 + 195 * t)},${round(130 - 60 * t)},${round(255 - 200 * t)})` : '#f4f6f8'; x.beginPath(); x.arc(u + cos(a) * 68, 92 + sin(a) * 68, k === 1 ? 2 + t * 3.5 : 3.5, 0, 7); x.fill(); } });
    for (const [u, t] of [[171, 'A/C'], [341, 'AUTO']]) { x.fillStyle = '#2b2d31'; x.beginPath(); x.roundRect(u - 26, 66, 52, 34, 6); x.fill(); x.fillStyle = t === 'A/C' ? '#7fe0ff' : '#e9edf2'; F(17, 700); x.fillText(t, u, 84); } x.restore();
    // grille des vitesses
    x.fillStyle = '#17181b'; x.fillRect(520, 620, 100, 100); x.strokeStyle = x.fillStyle = '#e8ebee'; x.lineWidth = 3; x.beginPath(); for (const u of [548, 570, 592]) { x.moveTo(u, 648); x.lineTo(u, u === 592 ? 692 : 692); } x.moveTo(548, 670); x.lineTo(592, 670); x.stroke(); F(15, 700); [['1', 548, 636], ['3', 570, 636], ['5', 592, 636], ['2', 548, 705], ['4', 570, 705], ['R', 592, 705]].forEach(([t, u, v]) => x.fillText(t, u, v));
    // étiquette de pare-soleil
    x.fillStyle = '#e9e7df'; x.fillRect(640, 620, 220, 120); x.fillStyle = '#e8b11f'; x.fillRect(640, 620, 70, 120); x.fillStyle = '#6b6a66'; for (let i = 0; i < 7; i++) x.fillRect(722, 634 + i * 14, 124 - (i % 3) * 22, 5); x.fillStyle = '#3a3936'; x.beginPath(); x.moveTo(675, 646); x.lineTo(700, 692); x.lineTo(650, 692); x.fill();
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, e); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8); }

  mark(); await pause();
  /* ================= rendu physique ================= */
  /* studio photo servant d'éclairage et de reflets (panorama flouté selon la rugosité) */
  {
    const e = document.createElement('canvas'); e.width = 1024; e.height = 512; const x = e.getContext('2d'); let g = x.createLinearGradient(0, 0, 0, 512);
    [[0, 176], [.2, 160], [.36, 138], [.44, 104], [.485, 52], [.505, 40], [.525, 104], [.62, 156], [1, 140]].forEach(([t, v]) => g.addColorStop(t, `rgb(${v - 3},${v},${v + 5})`)); x.fillStyle = g; x.fillRect(0, 0, 1024, 512);
    const box = (u, v, w, h, c, b) => { x.filter = `blur(${b}px)`; x.fillStyle = c; for (const o of [-1024, 0, 1024]) x.fillRect(u - w / 2 + o, v - h / 2, w, h); x.filter = 'none'; };
    box(512, 60, 1100, 46, '#fff', 7); box(512, 118, 420, 26, '#fff', 4); box(0, 118, 420, 26, '#fff', 4); // rampes au plafond
    box(210, 176, 120, 100, '#fff', 5); box(810, 170, 150, 110, '#fff', 5); box(512, 196, 210, 60, 'rgba(255,255,255,.75)', 10); box(40, 190, 90, 90, 'rgba(255,255,255,.8)', 6);
    box(330, 214, 26, 70, 'rgba(40,44,52,.55)', 6); box(690, 214, 26, 70, 'rgba(40,44,52,.55)', 6);
    const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, e); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }
  const SM = big ? 2048 : 1024, SUN = norm([.34, 1, .42]);
  const LIGHT = `uniform vec3 eye;uniform float expo,turn,cab;uniform sampler2D envm;uniform highp sampler2DShadow shm;uniform mat4 lvp;
  vec3 env(vec3 r,float l){vec2 u=vec2((atan(r.z,r.x)-turn)/6.28318+.5,acos(clamp(r.y,-1.,1.))/3.14159);vec3 c=textureLod(envm,u,l).rgb;return pow(c,vec3(2.2))*1.75;}
  float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  float shade(vec3 w,vec3 n){vec3 q=(lvp*vec4(w+n*.018,1.)).xyz*.5+.5;float s=0.,a=hash(gl_FragCoord.xy)*6.283;for(int i=0;i<8;i++){float t=a+float(i)*2.4,d=(.6+float(i))*.0011;s+=texture(shm,vec3(q.xy+vec2(cos(t),sin(t))*d,q.z-.0012));}return s*.125;}
  vec3 tone(vec3 c){c*=expo;c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14);return pow(clamp(c,0.,1.),vec3(.4545));}
  float coat=0.;
  vec3 lit(vec3 b,vec3 n,vec3 w,float g,float ao){
    vec3 v=normalize(eye-w),l=vec3(${SUN.map(v => v.toFixed(4))}),h=normalize(l+v),r=reflect(-v,n);b=pow(b,vec3(2.2));
    float m=step(.98,g),ro=m>.5?clamp(g-1.,.03,.9):mix(.95,.1,clamp(g*1.35,0.,1.)),nv=max(dot(n,v),.02),nl=max(dot(n,l),0.),nh=max(dot(n,h),0.);
    float sh=nl>0.?shade(w,n):0.;ao=mix(.12,1.,ao);
    vec3 f0=mix(vec3(.05),b,m);vec4 k=ro*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a4=min(k.x*k.x,exp2(-9.28*nv))*k.x+k.y;vec2 ab=vec2(-1.04,1.04)*a4+k.zw;
    float a2=ro*ro;a2=max(a2*a2,.0004);float dn=nh*nh*(a2-1.)+1.;float D=min(a2/(3.14159*dn*dn),60.);
    vec3 dif=(1.-m)*b*(env(n,6.5)*.74*ao+nl*sh*vec3(1.05,1.,.93)*.78+max(dot(n,v),0.)*.13*ao);
    if(cab>0.&&abs(w.z)<.95&&w.y>.4&&w.y<1.9){vec3 L;for(int i=0;i<4;i++){L=vec3(i==0?.68:i==1?.1:i==2?-.68:-1.42,1.8,0.)-w;float d2=dot(L,L);dif+=(1.-m)*b*max(dot(n,L)*inversesqrt(d2)*.8+.2,0.)*.2/(.8+1.5*d2)*cab*vec3(1.,.985,.96);}}
    float so=clamp(pow(nv+ao,exp2(-16.*ro-1.))-1.+ao,0.,1.);so*=mix(.35+.65*sh,1.,smoothstep(.0,.5,ao));
    vec3 sp=env(r,ro*7.)*(f0*ab.x+ab.y)*so+(f0+(1.-f0)*pow(1.-max(dot(h,v),0.),5.))*D*nl*sh*.35;
    if(coat>0.)sp+=env(r,.8)*(.05+.95*pow(1.-nv,5.))*so*coat;
    return dif+sp;}
  vec4 pack(float z){vec3 e=fract(z*vec3(1.,255.,65025.));e-=e.yzz*vec3(1./255.,1./255.,0.);return vec4(e,1.);}`;
  const progs = [], prog = (vs, fs) => { const p = gl.createProgram(); [[gl.VERTEX_SHADER, '#version 300 es\n#define attribute in\n#define varying out\n' + vs], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;precision highp int;\n#define varying in\n#define texture2D texture\nout vec4 outc;\n#define gl_FragColor outc\n' + fs]].forEach(([t, s]) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); gl.attachShader(p, o); }); ['p', 'n', 'c', 's', 'ao'].forEach((k, i) => gl.bindAttribLocation(p, i, k)); gl.linkProgram(p); const P = { p, u: {} }; progs.push(P); return P; };
  { gl.activeTexture(gl.TEXTURE9); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, grain); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
  const LOC = { p: 0, n: 1, c: 2, s: 3, ao: 4 };
  const PD = prog('invariant gl_Position;attribute vec3 p;uniform mat4 vp,mo;void main(){vec4 w=mo*vec4(p,1.);gl_Position=vp*w;}', 'void main(){gl_FragColor=vec4(0.);}');
  const PT = prog('invariant gl_Position;attribute vec3 p,n;attribute vec4 c;attribute vec2 ao;uniform mat4 vp,mo;varying vec3 vn,vw,vo;varying vec4 vc;varying float va;void main(){vec4 w=mo*vec4(p,1.);vo=p;vw=w.xyz;vn=mat3(mo)*n;vc=c;va=ao.x;gl_Position=vp*w;}',
    LIGHT + `uniform float sh,alpha;uniform sampler2D dec,grn;varying vec3 vn,vw,vo;varying vec4 vc;varying float va;
    void main(){if(sh>1.5){gl_FragColor=pack(gl_FragCoord.z);return;}if(sh>.5){gl_FragColor=vec4(vc.rgb*vc.a,vc.a);return;}
    vec3 n=normalize(vn);if(dot(n,eye-vw)<0.)n=-n;float g=vc.a;vec3 b=vc.rgb;float dv=distance(eye,vw);
    if(g<-.5){gl_FragColor=vec4(b,1.);return;}if(g>8.){vec3 t=texture2D(dec,vc.rg).rgb;if(g>9.5){float fr=pow(1.-max(dot(n,normalize(eye-vw)),0.),4.);gl_FragColor=vec4(t*.95+fr*.3,1.);return;}b=t;g=vc.b;}
    if(g>.11&&g<.13){float k=smoothstep(1.9,.5,dv);b*=1.-.16*k*(.5+.5*sin(vo.z*1500.)*sin((vo.x+vo.y)*1500.));}
    else if(g<.31&&dv<2.2){vec3 q=abs(n);vec2 t=q.x>q.y&&q.x>q.z?vo.zy:q.y>q.z?vo.xz:vo.xy;vec2 k=(texture2D(grn,t*9.).rg-.5)*.62;vec3 T=normalize(cross(n,q.y>.9?vec3(1.,0.,0.):vec3(0.,1.,0.)));n=normalize(n+T*k.x+cross(n,T)*k.y);}
    vec3 c=tone(lit(b,n,vw,g,va));float a=alpha;if(a<1.){a=mix(a,.35,pow(1.-abs(normalize(eye-vw).y),4.));}gl_FragColor=vec4(c*a,a);}`);
  const PB = prog('attribute vec3 p,n;attribute float s;attribute vec2 ao;uniform mat4 vp,mo;uniform float side,push;varying vec3 vn,vp0,vw;varying float vs;varying vec2 va;void main(){vec3 q=p+n*push;vp0=p;vn=n;vs=s;va=ao;q.z*=side;vec4 w=mo*vec4(q,1.);vw=w.xyz;gl_Position=vp*w;}',
    LIGHT + `uniform mat4 mo;uniform sampler2D t0,t1,t2,t3,t4;uniform vec3 cut,only;uniform float side,push,pass;varying vec3 vn,vp0,vw;varying float vs;varying vec2 va;
    void main(){vec2 a=vec2((vs-(${SA}))/${(SB - SA).toFixed(4)},(${YB}-vp0.y)/${(YB - YA).toFixed(4)});vec3 dm=step(.5,texture2D(t2,a).rgb);
    if(dot(dm,cut)>.5)discard;if(dot(only,only)>.5&&dot(dm,only)<.5)discard;
    if(vp0.z>.5&&min(length(vp0.xy-vec2(${WX[0]},${WY})),length(vp0.xy-vec2(${WX[1]},${WY})))<.432)discard;
    vec3 n=normalize(vn);float up=vp0.x<${XA + .05}?0.:vp0.x<2.?step(.47,n.y):vp0.z<.64?step(1.035,vp0.y):step(1.1,vp0.y);vec2 b=vec2((vp0.x-${XA})/${(XB - XA).toFixed(4)},1.-vp0.z);
    vec3 col=mix(texture2D(t0,a).rgb,texture2D(t3,b).rgb,up),m=mix(texture2D(t1,a).rgb,texture2D(t4,b).rgb,up);
    bool hole=m.g>.5;if(pass<.5||pass>1.5){if(hole)discard;}else{if(!hole||push<0.||m.r<.15)discard;}
    if(pass>1.5){gl_FragColor=pack(gl_FragCoord.z);return;}
    vec2 e=vec2(${(1.5 / TW).toFixed(6)},${(1.5 / TH).toFixed(6)});float hx=mix(texture2D(t1,a+vec2(e.x,0.)).b-texture2D(t1,a-vec2(e.x,0.)).b,texture2D(t4,b+vec2(.0012,0.)).b-texture2D(t4,b-vec2(.0012,0.)).b,up),hy=mix(texture2D(t1,a-vec2(0.,e.y)).b-texture2D(t1,a+vec2(0.,e.y)).b,texture2D(t4,b-vec2(0.,.002)).b-texture2D(t4,b+vec2(0.,.002)).b,up);
    if(up>.5)n=normalize(n-vec3(hx,0.,hy)*.7);else{vec3 t=normalize(cross(vec3(0.,1.,0.),n));n=normalize(n-t*hx*.9-vec3(0.,1.,0.)*hy*.9);}
    n.z*=side;n=normalize(mat3(mo)*n);vec3 v=normalize(eye-vw);vec3 g0=vn;g0.z*=side;bool back=dot(mat3(mo)*g0,v)<0.;if(push<0.)back=true;
    if(pass<.5){
      vec3 B=col,Q=n;float g=m.r>.97?1.05:m.r,A=va.x; // un seul appel à l'éclairage : le programme se compile bien plus vite
      if(back){Q=dot(n,v)<0.?-n:n;B=mix(vec3(.56),vec3(.74,.71,.66),smoothstep(1.175,1.185,vp0.y));if(push>=0.&&vp0.y>1.2)B=mix(B,vec3(.07),smoothstep(.34,.14,dot(col,vec3(.4))));g=.08;A=push<0.?.8:.55+.35*va.y;}
      else if(vn.y<-.75){B=vec3(.09);g=.05;A*=.6;}else coat=m.r>.55&&m.r<.97?.55:0.;
      gl_FragColor=vec4(tone(lit(B,Q,vw,g,A)),1.);
    }else{bool lamp=m.r<.5;if(back){gl_FragColor=lamp?vec4(0.):vec4(.1,.14,.18,1.)*.22;return;}
      float fr=.04+.96*pow(1.-max(dot(n,v),0.),5.);vec3 r=reflect(-v,n);bool red=lamp&&col.r>col.g*2.5;float al=red?.38:lamp?.05:up>.5?.6:.78;al+=(1.-al)*fr;
      vec3 c=tone(env(r,0.)*fr*(lamp?1.6:1.25)+(red?vec3(.12,.001,.003):lamp?vec3(.0):vec3(.012,.016,.022)));gl_FragColor=vec4(c,al);}}`);

  for (const { p, u } of progs) { // la carte graphique compile en arrière-plan
    while (par && !gl.getProgramParameter(p, par.COMPLETION_STATUS_KHR)) await pause(12);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) || gl.getAttachedShaders(p).map(o => gl.getShaderInfoLog(o)).join());
    for (let i = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i--;) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
  }
  mark();
  const buf = (t, d, u) => { const b = gl.createBuffer(); gl.bindBuffer(t, b); gl.bufferData(t, d, u || gl.STATIC_DRAW); return b; };
  const grey = n => new Uint8Array(n * 4).fill(191), mesh = (m, st) => { const n = m.v.length / st; return { v: buf(gl.ARRAY_BUFFER, m.v), i: buf(gl.ELEMENT_ARRAY_BUFFER, m.i), n: m.i.length, a: buf(gl.ARRAY_BUFFER, grey(n)) }; };
  const B = mesh(DATA.B, 7), Mh = {}; for (const k in DATA) if (k !== 'B') { Mh[k] = mesh(DATA[k], 6); delete DATA[k]; if (k === 'inn' || k === 'fix') await pause(); }

  const I4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  const turnY = (px, pz, a) => { const c = cos(a), s = sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, px - c * px - s * pz, 0, pz + s * px - c * pz, 1]; };
  const turnZ = (px, py, a) => { const c = cos(a), s = sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, px - c * px + s * py, py - s * px - c * py, 0, 1]; };
  const move = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
  const doors = { fl: 0, fr: 0, sl: 0, sr: 0, tail: 0 }, goal = { ...doors };
  const pose = { fr: t => turnY(1.26, .9, 1.12 * t), fl: t => turnY(1.26, -.9, -1.12 * t), sr: t => move(-.98 * ss(.12, 1, t), 0, .125 * ss(0, .25, t)), sl: t => move(-.98 * ss(.12, 1, t), 0, -.125 * ss(0, .25, t)), tail: t => turnZ(-2.36, 1.82, -1.35 * t) };
  const ONLY = { fl: [1, 0, 0], fr: [1, 0, 0], sl: [0, 1, 0], sr: [0, 1, 0], tail: [0, 0, 1] };

  function bind(m, st) { gl.bindBuffer(gl.ARRAY_BUFFER, m.v); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, m.i); for (let i = 0; i < 5; i++) gl.disableVertexAttribArray(i); let o = 0; for (const [k, n, t = gl.FLOAT, w = n * 4] of st) { gl.enableVertexAttribArray(LOC[k]); gl.vertexAttribPointer(LOC[k], n, t, t === gl.INT_2_10_10_10_REV, st.size, o); o += w; } gl.bindBuffer(gl.ARRAY_BUFFER, m.a); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 2, gl.UNSIGNED_BYTE, true, 4, 0); }
  const FP = Object.assign([['p', 3], ['n', 4, gl.INT_2_10_10_10_REV, 4], ['c', 4, gl.HALF_FLOAT, 8]], { size: 24 }), FB = Object.assign([['p', 3], ['n', 3], ['s', 1]], { size: 28 });
  let cam = null, lvp = new Float32Array(16);
  function setup(P) { gl.useProgram(P.p); const u = P.u; gl.uniformMatrix4fv(u.vp, false, cam.vp); gl.uniform3fv(u.eye, cam.eye); gl.uniform1f(u.expo, cam.expo); gl.uniform1f(u.turn, cam.turn); gl.uniform1f(u.cab, cam.cab || 0); if (u.dec) { gl.uniform1i(u.dec, 8); gl.uniform1i(u.grn, 9); } gl.uniform1i(u.envm, 5); gl.uniform1i(u.shm, 6); gl.uniformMatrix4fv(u.lvp, false, lvp); }
  function parts(k, mo, sh = 0, alpha = 1) { const m = Mh[k]; bind(m, FP); gl.uniformMatrix4fv(PT.u.mo, false, mo); gl.uniform1f(PT.u.sh, sh); gl.uniform1f(PT.u.alpha, alpha); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); }
  function depthOnly() { gl.useProgram(PD.p); gl.uniformMatrix4fv(PD.u.vp, false, cam.vp); gl.colorMask(false, false, false, false); const d = (k, mo) => { const m = Mh[k]; bind(m, FP); gl.uniformMatrix4fv(PD.u.mo, false, mo); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0); }; d('inn', I4); d('fix', I4); for (const k in doors) d(k, pose[k](doors[k])); gl.colorMask(true, true, true, true); }
  function shell(side, mo, cut, only, push, rg = [0, B.n]) { const u = PB.u; gl.uniform1f(u.side, side); gl.uniformMatrix4fv(u.mo, false, mo); gl.uniform3fv(u.cut, cut); gl.uniform3fv(u.only, only); gl.uniform1f(u.push, push); gl.drawElements(gl.TRIANGLES, rg[1] - rg[0], gl.UNSIGNED_INT, rg[0] * 4); }
  function bodyPass(pass, st = doors) {
    setup(PB); bind(B, FB); for (let i = 0; i < 5; i++) gl.uniform1i(PB.u['t' + i], i); gl.uniform1f(PB.u.pass, pass);
    for (const s of [1, -1]) {
      const a = s > 0 ? ['fr', 'sr'] : ['fl', 'sl'];
      shell(s, I4, [+(st[a[0]] > .001), +(st[a[1]] > .001), +(st.tail > .001)], [0, 0, 0], 0);
      for (const k of [...a, 'tail']) if (st[k] > .001) { shell(s, pose[k](st[k]), [0, 0, 0], ONLY[k], 0, RANGE[k]); if (!pass) shell(s, pose[k](st[k]), [0, 0, 0], ONLY[k], -.048, RANGE[k]); }
    }
  }
  const mul = (a, b) => { const o = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) for (let k = 0; k < 4; k++) o[j * 4 + i] += a[k * 4 + i] * b[j * 4 + k]; return o; };
  function look(eye, tgt, fov) {
    const asp = vw / vh, F = norm(sub(tgt, eye)), R = norm(cross(F, [0, 1, 0])), U = cross(R, F), n = .06, fa = 40, t = 1 / tan(fov / 2), a = (fa + n) / (n - fa), b = 2 * fa * n / (n - fa), x = t / asp;
    const tx = -dot(R, eye), ty = -dot(U, eye), tz = dot(F, eye);
    cam = { eye, expo: 1.02 + .8 * inside, cab: max(inside, .55 * max(...Object.values(doors))), turn: yaw + PI / 2, vp: new Float32Array([R[0] * x, U[0] * t, -F[0] * a, F[0], R[1] * x, U[1] * t, -F[1] * a, F[1], R[2] * x, U[2] * t, -F[2] * a, F[2], tx * x, ty * t, tz * a + b, -tz]) };
  }
  const ortho = (d, q = 3.35) => { const R = norm(cross(d, abs(d[1]) > .95 ? [1, 0, 0] : [0, 1, 0])), U = cross(R, d), o = [0, .75, 0]; return new Float32Array([R[0] / q, U[0] / q, -d[0] / q, 0, R[1] / q, U[1] / q, -d[1] / q, 0, R[2] / q, U[2] / q, -d[2] / q, 0, -dot(R, o) / q, -dot(U, o) / q, dot(d, o) / q, 1]); };
  function casters(vp, st) { const keep = cam; cam = { vp, eye: [0, 9, 0], expo: 1, turn: 0 }; gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); bodyPass(2, st); setup(PT); for (const k of ['fix', 'inn']) parts(k, I4, 2); for (const k in doors) parts(k, pose[k](st[k]), 2); cam = keep; }

  /* ombre portée du projecteur principal, recalculée quand un ouvrant bouge */
  const smT = gl.createTexture(), smF = gl.createFramebuffer(); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, smT); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, SM, SM, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
  [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]].forEach(([a, b]) => gl.texParameteri(gl.TEXTURE_2D, a, b));
  gl.bindFramebuffer(gl.FRAMEBUFFER, smF); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, smT, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  const dummy = gl.createTexture(); let shKey = ''; const sunVP = ortho(SUN);
  function shadows() {
    const k = Object.values(doors).join(); if (k === shKey) return; shKey = k; lvp = sunVP;
    gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, dummy); gl.bindFramebuffer(gl.FRAMEBUFFER, smF); gl.viewport(0, 0, SM, SM); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2); casters(sunVP, doors); gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, smT);
  }
  gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, dummy); gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, 1, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);

  /* ombres fines : la scène est dessinée de plusieurs directions ; lecture asynchrone, une vue par image, calcul dans l'atelier */
  async function occlusion() {
    const N = 256, T = gl.createTexture(), F = gl.createFramebuffer(), D = gl.createRenderbuffer(), shut = { fl: 0, fr: 0, sl: 0, sr: 0, tail: 0 }, DIR = big ? 32 : 24, AW = N * 8, AH = N * DIR / 8, V = [];
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, T); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, AW, AH, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindRenderbuffer(gl.RENDERBUFFER, D); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, AW, AH);
    gl.bindFramebuffer(gl.FRAMEBUFFER, F); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, T, 0); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, D); gl.clearColor(1, 1, 1, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const flushed = async () => { const f = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); while (gl.clientWaitSync(f, 0, 0) === gl.TIMEOUT_EXPIRED) await pause(12); gl.deleteSync(f); };
    for (let q = 0; q < DIR; q++) {
      while (performance.now() - scrollAt < 160 || drag) await pause(60); // jamais pendant un geste ou un défilement
      const y = 1 - (q + .5) / DIR * 1.32, a = q * 2.39996, h = sqrt(1 - y * y), d = [cos(a) * h, y, sin(a) * h], M4 = ortho(d);
      gl.bindFramebuffer(gl.FRAMEBUFFER, F); gl.viewport(q % 8 * N, (q >> 3) * N, N, N); casters(M4, shut); gl.bindFramebuffer(gl.FRAMEBUFFER, null); V.push({ d, M4 });
      if (q % 2) await flushed();
    }
    const b = gl.createBuffer(); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.bufferData(gl.PIXEL_PACK_BUFFER, AW * AH * 4, gl.STREAM_READ);
    gl.bindFramebuffer(gl.FRAMEBUFFER, F); gl.readPixels(0, 0, AW, AH, gl.RGBA, gl.UNSIGNED_BYTE, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
    hush = true; await flushed(); const px = new Uint8Array(AW * AH * 4); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, b); gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, px); gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null); hush = false; ask();
    post({ px, N, AW, V }, [px.buffer]);
    const { A } = await next(); done();
    for (const k in A) { gl.bindBuffer(gl.ARRAY_BUFFER, (k === 'B' ? B : Mh[k]).a); gl.bufferData(gl.ARRAY_BUFFER, A[k], gl.STATIC_DRAW); }
    gl.deleteBuffer(b); gl.deleteFramebuffer(F); gl.deleteTexture(T); gl.deleteRenderbuffer(D);
  }

  /* ================= caméra : tour du véhicule et visite ================= */
  const DEG = PI / 180, FOV = 26 * DEG;
  let yaw = 215 * DEG, pitch = 12 * DEG, tYaw = null, vel = 0, idleAt = 0, drag = null, visible = false, raf = 0, last = 0, t0 = 0;
  let sharp = false, key = '', scale = 1, slow = 0, frames = 0, scrollAt = 0, hush = false, lazy = false, spin = 0;
  addEventListener('scroll', () => { scrollAt = performance.now(); }, { passive: true });
  let vw = 0, vh = 0; canvas.style.transformOrigin = '0 100%';
  let inside = 0, inGoal = 0, seatX = -.34, seatGoal = -.34, iy = 0, ip = -.1; // iy = 0 : regard vers l'avant
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function camera() {
    const W = canvas.width, H = canvas.height, k = sharp ? 1 : scale, w = round(W * k), h = round(H * k); if (!w || !h) return false;
    if (w !== vw || h !== vh) { vw = w; vh = h; canvas.style.transform = k === 1 ? '' : `scale(${W / w},${H / h})`; } // on dessine dans un coin, agrandi par le navigateur
    const asp = w / h, tt = tan(FOV / 2), sp = max(...Object.values(doors)), dist = max((3.06 + .4 * sp) / (tt * asp) + 1.6, 1.78 / tt + 1.6), c = [0, .34 + .1 * sp, 0];
    // même sens que le socle : tourner la caméra d'un angle opposé
    const dir = [-sin(yaw) * cos(pitch), sin(pitch), cos(yaw) * cos(pitch)], out = add(c, dir, dist);
    const e = inside * inside * (3 - 2 * inside), inE = [seatX, 1.59 - .1 * ss(-.1, .45, seatX) * (.5 + .5 * cos(iy)), 0], inT = add(inE, [cos(iy) * cos(ip), sin(ip), sin(iy) * cos(ip)], 2);
    if (e <= 0) look(out, c, FOV);
    else { // entrée par la porte coulissante droite
      const mid = [-.3, 1.5, 3.4], u = 1 - e, eye = add(add(out.map(v => v * u * u), mid, 2 * u * e), inE, e * e), side = [-.33, 1.3, 0], tg = e < .5 ? mixv(c, side, e * 2) : mixv(side, inT, (e - .5) * 2);
      const wide = asp < 1 ? 78 : 66; look(eye, tg, FOV + (wide * DEG - FOV) * e);
    }
    return true;
  }
  function scene(mirror) {
    bodyPass(0); setup(PT); parts('fix', I4); if (!mirror || doors.sr > .01) parts('inn', I4); for (const k in doors) parts(k, pose[k](doors[k]));
  }
  /* étiquettes « Clim » et « Plafonnier » accrochées aux vraies grilles et aux plafonniers */
  const tags = [['Clim', AIR, 2, 'air'], ['Plafonnier', LAMP, 1, 'lum']].flatMap(([t, P, n, c]) => Array.from({ length: n }, () => { const e = document.createElement('span'); e.className = 'van3d-tag ' + c; e.textContent = t; e.setAttribute('aria-hidden', 'true'); root.append(e); return { e, P, c }; }));
  function label() {
    const W = root.clientWidth, Hh = root.clientHeight, m = cam.vp, used = []; 
    for (const t of tags) { let best = null, bd = 9; if (inside > .97) for (const p of t.P) { if (used.includes(p)) continue; const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; if (w < .35 || w > 2.1 || (p[0] > 1.1 && seatX < .3)) continue; const X = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, Y = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w; if (abs(X) > .86 || Y > .9 || Y < -.45) continue; const px = [(X + 1) * W / 2, (1 - Y) * Hh / 2]; if (used.some(q => q.px && hypot(q.px[0] - px[0], q.px[1] - px[1]) < 92)) continue; const d = w + abs(X) * .4; if (d < bd) { bd = d; best = { p, px }; } }
      t.e.classList.toggle('on', !!best); if (best) { used.push(best.p, best); t.e.style.transform = `translate(${min(best.px[0], W - t.e.offsetWidth + 3).toFixed(1)}px,${(best.px[1] + 26).toFixed(1)}px)`; } }
  }
  let mirrorOn = true, ready = false;
  function draw() {
    if (!camera()) return; shadows();
    gl.viewport(0, 0, vw, vh); gl.clearColor(0, 0, 0, 0); gl.clearStencil(0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.disable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (inside > .3) depthOnly();
    const refl = mirrorOn && inside < .3;
    if (refl) { // reflet dans le sol verni : la scène à l'envers, limitée au disque
      gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); gl.colorMask(false, false, false, false); gl.depthMask(false); setup(PT); parts('floor', I4); gl.colorMask(true, true, true, true); gl.depthMask(true);
      gl.stencilFunc(gl.EQUAL, 1, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); const c = cam; cam = { ...c, eye: [c.eye[0], -c.eye[1], c.eye[2]], vp: mul(c.vp, [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]) }; scene(true); cam = c; gl.disable(gl.STENCIL_TEST);
    }
    setup(PT); gl.enable(gl.BLEND); parts('floor', I4, 0, refl ? .8 : 1); gl.disable(gl.BLEND); parts('base', I4);
    scene(false);
    gl.enable(gl.BLEND); gl.depthMask(false); setup(PT); parts('sh', I4, 1); bodyPass(1); gl.depthMask(true); label();
  }
  function ask() { if (!raf && visible) { last = 0; raf = requestAnimationFrame(tick); } }
  function tick(now) {
    raf = 0; if (!visible || hush) return;
    if (!drag && now - scrollAt < 160) { last = 0; raf = requestAnimationFrame(tick); return; } // la page défile : priorité à la page
    if (lazy && now - last < 30) { raf = requestAnimationFrame(tick); return; } // simple rotation : 30 images/s suffisent
    const dt = last ? min(.05, (now - last) / 1000) : .016; last = now; let busy = !calm; lazy = false;
    if (ready && dt > .001 && !sharp) { slow += dt; if (++frames >= 24) { if (slow / frames > (lazy ? .046 : .03)) { if (scale > .6) scale = scale > .75 && slow / frames < .06 ? .75 : .6; else mirrorOn = false; } slow = frames = 0; } }
    const ease = (v, g, k) => { if (calm) return g; v += (g - v) * (1 - exp(-k * dt)); if (abs(v - g) < .0015) return g; busy = true; return v; };
    for (const k in doors) { const s = dt / 1.1; if (doors[k] !== goal[k]) { doors[k] = calm ? goal[k] : doors[k] < goal[k] ? min(goal[k], doors[k] + s) : max(goal[k], doors[k] - s); busy = true; } }
    if (inside !== inGoal) { inside = calm ? inGoal : inside < inGoal ? min(1, inside + dt / 1.8) : max(0, inside - dt / 1.5); busy = true; }
    seatX = ease(seatX, seatGoal, 4);
    if (drag) busy = true;
    else if (tYaw !== null) { if (inGoal) { iy = ease(iy, tYaw, 6); if (iy === tYaw) tYaw = null; } else { yaw = ease(yaw, tYaw, 6); if (yaw === tYaw) tYaw = null; } }
    else if (abs(vel) > .04) { inGoal ? iy -= vel * dt * .5 : yaw += vel * dt; vel *= exp(-3.2 * dt); busy = true; }
    else if (!calm && !inGoal && now > idleAt) { if (spin < 2 * PI) { yaw += .26 * dt; spin += .26 * dt; lazy = !busyDoor(); } else busy = false; }
    const k = [yaw, pitch, inside, seatX, iy, ip, ...Object.values(doors)].join(); // immobile : une image nette, puis repos
    if (k !== key) { key = k; sharp = false; draw(); } else if (!sharp) { sharp = true; draw(); slow = frames = 0; }
    if (busy) raf = requestAnimationFrame(tick);
  }
  const busyDoor = () => inside > 0 || Object.keys(doors).some(k => doors[k] !== goal[k]);
  const hold = (ms = 7000) => { spin = 0; idleAt = performance.now() + ms; };
  const face = (deg) => { const a = deg * DEG, k = 2 * PI; vel = 0; tYaw = a + round((yaw - a) / k) * k; hold(12000); ask(); };

  /* ================= boutons ================= */
  const q = s => root.querySelector(s), bDoor = q('[data-doors]'), bBoot = q('[data-boot]'), bIn = q('[data-inside]');
  function sync() {
    const open = goal.fl + goal.fr + goal.sl + goal.sr > 0;
    bDoor.setAttribute('aria-pressed', open); bDoor.textContent = open ? 'Fermer les portes' : 'Ouvrir les portes';
    if (bBoot) { bBoot.setAttribute('aria-pressed', !!goal.tail); bBoot.textContent = goal.tail ? 'Fermer le coffre' : 'Ouvrir le coffre'; }
    root.classList.toggle('is-inside', !!inGoal); root.querySelectorAll('[data-seat]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.seat === seatGoal));
  }
  bDoor.addEventListener('click', () => { const o = goal.fl + goal.fr + goal.sl + goal.sr > 0 ? 0 : 1; goal.fl = goal.fr = goal.sl = goal.sr = o; if (o) face(-38); hold(12000); sync(); ask(); });
  if (bBoot) bBoot.addEventListener('click', () => { goal.tail = goal.tail ? 0 : 1; if (goal.tail) face(62); hold(12000); sync(); ask(); });
  if (bIn) bIn.addEventListener('click', () => { inGoal = 1; goal.sr = 1; vel = 0; tYaw = null; iy = 0; ip = -.2; seatX = seatGoal = -.34; sync(); ask(); });
  if (bIn) q('[data-outside]').addEventListener('click', () => { inGoal = 0; tYaw = null; vel = 0; hold(); sync(); ask(); });
  root.querySelectorAll('[data-seat]').forEach(b => b.addEventListener('click', () => { seatGoal = +b.dataset.seat; tYaw = round(iy / (2 * PI)) * 2 * PI; ip = seatGoal > .3 ? -.4 : -.2; sync(); ask(); }));
  root.querySelectorAll('[data-turn]').forEach(b => b.addEventListener('click', () => { const s = 45 * DEG * b.dataset.turn, from = tYaw === null ? (inGoal ? iy : yaw) : tYaw; vel = 0; tYaw = from + s; hold(); ask(); }));
  const HANDLE = { fr: [[.7, 1.05, .95], [0, 0, 1]], fl: [[.7, 1.05, -.95], [0, 0, -1]], sr: [[-.33, 1.05, .95], [0, 0, 1]], sl: [[-.33, 1.05, -.95], [0, 0, -1]], tail: [[-2.5, 1.2, 0], [-1, 0, 0]] };
  function tap(x, y) { // toucher une porte l'ouvre ou la ferme
    if (inGoal || !cam) return; const r = root.getBoundingClientRect(), m = cam.vp; let best = null, bd = r.height * .17;
    for (const k in HANDLE) { const M4 = pose[k](doors[k]), a = HANDLE[k][0], p = [0, 1, 2].map(i => M4[i] * a[0] + M4[4 + i] * a[1] + M4[8 + i] * a[2] + M4[12 + i]); if (doors[k] < .5 && dot(sub(cam.eye, p), HANDLE[k][1]) < 0) continue; const w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15], sx = (m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12]) / w, sy = (m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13]) / w, d = hypot((sx + 1) / 2 * r.width - (x - r.left), (1 - sy) / 2 * r.height - (y - r.top)); if (d < bd) { bd = d; best = k; } }
    if (best) { goal[best] = goal[best] ? 0 : 1; hold(12000); sync(); ask(); }
  }
  canvas.addEventListener('pointerdown', e => { drag = { x: e.clientX, y: e.clientY, t: e.timeStamp, x0: e.clientX, y0: e.clientY, far: 0 }; vel = 0; tYaw = null; canvas.setPointerCapture(e.pointerId); root.classList.add('is-drag'); ask(); });
  canvas.addEventListener('pointermove', e => {
    if (!drag) return; const w = max(320, root.clientWidth), dx = e.clientX - drag.x, dy = e.clientY - drag.y, dt = max(8, e.timeStamp - drag.t) / 1000, d = dx * 5 / w;
    if (inGoal) { iy -= d * .55; ip = clamp(ip + dy * 2.2 / w, -.75, .5); } else { yaw += d; if (e.pointerType === 'mouse') pitch = clamp(pitch + dy * .004, 3 * DEG, 50 * DEG); }
    vel = clamp(d / dt, -5, 5); drag = { ...drag, x: e.clientX, y: e.clientY, t: e.timeStamp, far: max(drag.far, hypot(e.clientX - drag.x0, e.clientY - drag.y0)) };
  });
  canvas.addEventListener('pointerup', e => { if (drag && drag.far < 6) { vel = 0; tap(e.clientX, e.clientY); } if (drag && e.timeStamp - drag.t > 80) vel = 0; });
  ['pointerup', 'pointercancel'].forEach(t => canvas.addEventListener(t, () => { drag = null; root.classList.remove('is-drag'); hold(); ask(); }));
  let rsz = 0; addEventListener('resize', () => { clearTimeout(rsz); rsz = setTimeout(() => { fit(); key = ''; if (visible) { draw(); ask(); } }, 120); });
  canvas.addEventListener('webglcontextlost', () => { visible = false; root.classList.remove('is-on'); });
  root.classList.add('is-on'); sync(); mark(); occlusion().then(() => { ready = true; key = ''; mark(); ask(); }); if (bIn && location.hash === '#a-bord') bIn.click(); // le minibus s'affiche, les ombres fines arrivent juste après
  new IntersectionObserver(e => { visible = e[0].isIntersecting; if (visible) { draw(); ask(); } }, { rootMargin: '80px' }).observe(root);
  root.van3d = { set(o) { tYaw = null; vel = 0; idleAt = Infinity; sharp = true; if ('yaw' in o) yaw = o.yaw * DEG; if ('pitch' in o) pitch = o.pitch * DEG; for (const k in doors) if (k in o) doors[k] = goal[k] = o[k]; if ('inside' in o) inside = inGoal = o.inside; if ('x' in o) seatX = seatGoal = o.x; if ('look' in o) iy = o.look * DEG; if ('ip' in o) ip = o.ip; sync(); draw(); }, tris, ms: marks, get yaw() { return yaw / DEG; }, get scale() { return scale; } };
  }
})();
