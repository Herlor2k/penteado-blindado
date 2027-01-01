/* ============ MANEQUIM COM PENTEADO EM 3D ============
   Tudo é modelado por código:
   - o busto sai de uma superfície matemática lisa (cabeça, pescoço e ombros fundidos);
   - o cabelo é feito de mechas, fitas com fios desenhados, penteadas do rosto até o coque;
   - a tiara, os enfeites e a gargantilha são montados peça por peça.
   Como gerar o arquivo da página: veja o topo de comum.js. */
import { THREE, V, sorteio, arame, brilhante, riscos, novoOuro, palco } from "./comum.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const Y = V(0, 1, 0);
const { lerp, clamp } = THREE.MathUtils;
const ss = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
const smax = (a, b, k) => -smin(-a, -b, k);
function elip(x, y, z, rx, ry, rz) {
  const k0 = Math.hypot(x / rx, y / ry, z / rz);
  const k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
  return k1 > 1e-9 ? (k0 * (k0 - 1)) / k1 : -Math.min(rx, ry, rz);
}
function capsula(x, y, z, ay, az, by, bz, r) {
  const py = y - ay, pz = z - az, dy = by - ay, dz = bz - az;
  const h = clamp((py * dy + pz * dz) / (dy * dy + dz * dz), 0, 1);
  return Math.hypot(x, py - dy * h, pz - dz * h) - r;
}

/* ---------- Medidas da cabeça ---------- */
const HC = V(0, 1.6, 0); // centro da cabeça
const RX = 0.7, RY = 0.98, RZF = 0.86, RZT = 0.9; // raios (frente e nuca)

/* ---------- Anatomia em fatias ----------
   Cada linha é um corte horizontal: [altura, meia largura, frente, costas, centro].
   De frente, a meia largura desenha o oval do rosto. De lado, frente e costas desenham
   o perfil: testa, queixo projetado, mandíbula subindo até a orelha e nuca. */
const CABECA = [
  [0.485, 0.08, 0.585, 0.46, 0.52], [0.52, 0.16, 0.655, 0.38, 0.5], [0.58, 0.245, 0.715, 0.25, 0.45],
  [0.66, 0.335, 0.765, 0.05, 0.39], [0.76, 0.425, 0.8, -0.22, 0.3], [0.88, 0.51, 0.822, -0.52, 0.18],
  [1.0, 0.575, 0.835, -0.7, 0.08], [1.15, 0.632, 0.845, -0.8, 0.02], [1.3, 0.67, 0.848, -0.857, 0],
  [1.45, 0.692, 0.852, -0.889, 0], [1.6, RX, RZF, -RZT, 0],
];
const TRONCO = [
  [-1.5, 0.78, 0.4, -0.4, 0], [-1.25, 0.96, 0.47, -0.47, -0.01], [-0.98, 1.1, 0.505, -0.53, -0.02],
  [-0.7, 1.2, 0.495, -0.57, -0.04], [-0.43, 1.215, 0.45, -0.595, -0.07], [-0.26, 1.1, 0.4, -0.6, -0.1],
  [-0.12, 0.86, 0.345, -0.59, -0.13], [0.02, 0.56, 0.275, -0.55, -0.15],
  [0.16, 0.37, 0.2, -0.49, -0.15], [0.32, 0.26, 0.1, -0.39, -0.14], // termina dentro do pescoço, sem degrau
];
/* Liga as fatias com curvas suaves, sem ondular entre elas */
function fatias(tab) {
  const n = tab.length, N = 400, y0 = tab[0][0], y1 = tab[n - 1][0];
  const colunas = [1, 2, 3, 4].map((c) => {
    const h = [], d = [], m = new Array(n).fill(0);
    for (let i = 0; i < n - 1; i++) {
      h.push(tab[i + 1][0] - tab[i][0]);
      d.push((tab[i + 1][c] - tab[i][c]) / h[i]);
    }
    for (let i = 1; i < n - 1; i++) {
      if (d[i - 1] * d[i] <= 0) continue;
      const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1];
      m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]);
    }
    m[0] = d[0];
    const v = new Float32Array(N + 1);
    for (let k = 0, i = 0; k <= N; k++) {
      const y = lerp(y0, y1, k / N);
      while (i < n - 2 && y > tab[i + 1][0]) i++;
      const t = (y - tab[i][0]) / h[i], t2 = t * t, t3 = t2 * t;
      v[k] = (2 * t3 - 3 * t2 + 1) * tab[i][c] + (t3 - 2 * t2 + t) * h[i] * m[i] + (3 * t2 - 2 * t3) * tab[i + 1][c] + (t3 - t2) * h[i] * m[i + 1];
    }
    return v;
  });
  return { y0, y1, N, colunas };
}
function corte(x, y, z, F, n = 2) {
  const u = clamp((y - F.y0) / (F.y1 - F.y0), 0, 1) * F.N, i = Math.min(F.N - 1, Math.floor(u)), t = u - i;
  const [a, zf, zb, zc] = F.colunas.map((c) => c[i] + (c[i + 1] - c[i]) * t);
  const dz = z > zc ? zf - zc : zc - zb, px = Math.abs(x) / a, pz = Math.abs(z - zc) / dz;
  const k0 = n === 2 ? Math.hypot(px, pz) : Math.pow(Math.pow(px, n) + Math.pow(pz, n), 1 / n);
  const k1 = Math.hypot(px / a, pz / dz);
  const d = k1 > 1e-6 ? (k0 * (k0 - 1)) / k1 : -Math.min(a, dz);
  const fora = Math.max(F.y0 - y, y - F.y1, 0);
  return fora > 0 ? Math.hypot(Math.max(d, 0), fora) : d;
}
const FC = fatias(CABECA), FT = fatias(TRONCO);

/* ---------- Busto: distância até a superfície ---------- */
const eixoPescoco = (y) => lerp(-0.2, -0.04, clamp((y + 0.2) / 1.3, 0, 1)); // o pescoço inclina para a frente
function sdf(x, y, z) {
  let d = y > HC.y ? elip(x, y - HC.y, z, RX, RY, z > 0 ? RZF : RZT) : corte(x, y, z, FC);
  d = smin(d, elip(x, y - 1.36, z - 0.8, 0.06, 0.2, 0.085), 0.1); // nariz, só insinuado
  const pescoco = capsula(x, y, z, -0.2, -0.2, 1.1, -0.04, 0.305);
  let b = corte(x, y, z, FT, 2.3);
  b = smax(b, Math.abs(x) - 1.16 - 0.13 * (y + 0.5), 0.3); // corte dos braços
  b = smax(b, -(y + 1.4), 0.07); // base reta
  return smin(smin(d, pescoco, 0.1), b, 0.3);
}
/* Raio do pescoço numa altura e direção, para a gargantilha encostar na pele */
function raioPescoco(y, th) {
  const zc = eixoPescoco(y), sx = Math.sin(th), sz = Math.cos(th);
  let lo = 0.1, hi = 0.7;
  for (let i = 0; i < 22; i++) {
    const m = (lo + hi) / 2;
    sdf(sx * m, y, zc + sz * m) < 0 ? (lo = m) : (hi = m);
  }
  return lo;
}

/* ---------- Transforma a distância em malha (surface nets) ---------- */
function superficie(f, lo, hi, h) {
  const nx = Math.ceil((hi.x - lo.x) / h) + 1, ny = Math.ceil((hi.y - lo.y) / h) + 1, nz = Math.ceil((hi.z - lo.z) / h) + 1;
  const id = (i, j, k) => i + nx * (j + ny * k);
  const F = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) F[id(i, j, k)] = f(lo.x + i * h, lo.y + j * h, lo.z + k * h);
  const cantos = [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1]];
  const arestas = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  const vid = new Int32Array(nx * ny * nz).fill(-1);
  const pos = [], c = new Float32Array(8);
  for (let k = 0; k < nz - 1; k++)
    for (let j = 0; j < ny - 1; j++)
      for (let i = 0; i < nx - 1; i++) {
        let neg = 0;
        for (let q = 0; q < 8; q++) {
          c[q] = F[id(i + cantos[q][0], j + cantos[q][1], k + cantos[q][2])];
          if (c[q] < 0) neg++;
        }
        if (neg === 0 || neg === 8) continue;
        let sx = 0, sy = 0, sz = 0, n = 0;
        for (const [a, b] of arestas) {
          if (c[a] < 0 === c[b] < 0) continue;
          const t = c[a] / (c[a] - c[b]);
          sx += lerp(cantos[a][0], cantos[b][0], t);
          sy += lerp(cantos[a][1], cantos[b][1], t);
          sz += lerp(cantos[a][2], cantos[b][2], t);
          n++;
        }
        vid[id(i, j, k)] = pos.length / 3;
        pos.push(lo.x + (i + sx / n) * h, lo.y + (j + sy / n) * h, lo.z + (k + sz / n) * h);
      }
  const idx = [];
  const quad = (a, b, c2, d, virar) => {
    if (a < 0 || b < 0 || c2 < 0 || d < 0) return;
    virar ? idx.push(a, c2, b, a, d, c2) : idx.push(a, b, c2, a, c2, d);
  };
  for (let k = 0; k < nz; k++)
    for (let j = 0; j < ny; j++)
      for (let i = 0; i < nx; i++) {
        const v0 = F[id(i, j, k)] < 0;
        if (i < nx - 1 && j > 0 && k > 0 && v0 !== F[id(i + 1, j, k)] < 0)
          quad(vid[id(i, j - 1, k - 1)], vid[id(i, j, k - 1)], vid[id(i, j, k)], vid[id(i, j - 1, k)], v0);
        if (j < ny - 1 && i > 0 && k > 0 && v0 !== F[id(i, j + 1, k)] < 0)
          quad(vid[id(i - 1, j, k - 1)], vid[id(i - 1, j, k)], vid[id(i, j, k)], vid[id(i, j, k - 1)], v0);
        if (k < nz - 1 && i > 0 && j > 0 && v0 !== F[id(i, j, k + 1)] < 0)
          quad(vid[id(i - 1, j - 1, k)], vid[id(i, j - 1, k)], vid[id(i, j, k)], vid[id(i - 1, j, k)], v0);
      }
  // Normais pelo gradiente: a superfície fica lisa, sem facetas.
  const nor = new Float32Array(pos.length), e = h * 0.5;
  for (let v = 0; v < pos.length; v += 3) {
    const [x, y, z] = [pos[v], pos[v + 1], pos[v + 2]];
    const g = V(f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)).normalize();
    nor[v] = g.x; nor[v + 1] = g.y; nor[v + 2] = g.z;
  }
  // Garante que todos os triângulos olham para fora.
  const pa = V(), pb = V(), pc = V(), fn = V();
  for (let t = 0; t < idx.length; t += 3) {
    const [a, b, c2] = [idx[t], idx[t + 1], idx[t + 2]];
    pa.fromArray(pos, a * 3); pb.fromArray(pos, b * 3); pc.fromArray(pos, c2 * 3);
    fn.subVectors(pb, pa).cross(pc.sub(pa));
    if (fn.x * nor[a * 3] + fn.y * nor[a * 3 + 1] + fn.z * nor[a * 3 + 2] < 0) { idx[t + 1] = c2; idx[t + 2] = b; }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setIndex(idx);
  return g;
}

/* ---------- Couro cabeludo ----------
   a = volta em torno da cabeça (0 = frente), e = altura (0 = meio da cabeça, π/2 = topo) */
function normalCouro(a, e) {
  const ce = Math.cos(e), dz = Math.cos(a) * ce;
  return V((Math.sin(a) * ce) / RX, Math.sin(e) / RY, dz / (dz > 0 ? RZF : RZT)).normalize();
}
function couro(a, e, off = 0) {
  const ce = Math.cos(e), dx = Math.sin(a) * ce, dy = Math.sin(e), dz = Math.cos(a) * ce;
  return V(dx * RX, HC.y + dy * RY, dz * (dz > 0 ? RZF : RZT)).addScaledVector(normalCouro(a, e), off);
}
const upCouro = (p) => V(p.x / RX, (p.y - HC.y) / RY, p.z / 0.88).normalize();
/* Linha onde o cabelo nasce: alta na testa, descendo pelas têmporas até a nuca */
const LINHA = [[0, 0.6], [0.5, 0.47], [0.9, 0.14], [1.2, -0.16], [1.5, -0.36], [1.9, -0.47], [2.45, -0.55], [Math.PI, -0.58]];
function linha(a) {
  const x = Math.min(Math.abs(a), Math.PI);
  for (let i = 1; i < LINHA.length; i++)
    if (x <= LINHA[i][0]) return lerp(LINHA[i - 1][1], LINHA[i][1], ss(LINHA[i - 1][0], LINHA[i][0], x));
  return LINHA.at(-1)[1];
}

/* ---------- Fios desenhados: cor e relevo das mechas ---------- */
function texturaFios() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 256;
  const x = c.getContext("2d");
  const r = sorteio(3);
  x.fillStyle = "#9a9a9a";
  x.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 1700; i++) {
    const y0 = r() * 256, v = Math.round(95 + r() * 160), onda = r() * 1.6, fase = r() * 6;
    x.strokeStyle = `rgba(${v},${v},${v},${0.25 + r() * 0.55})`;
    x.lineWidth = 0.5 + r() * 1.7;
    for (const dy of [0, -256, 256]) {
      if (y0 + dy < -4 || y0 + dy > 260) continue;
      x.beginPath();
      for (let px = 0; px <= 1024; px += 32) {
        const py = y0 + dy + Math.sin((px / 1024) * Math.PI * 2 * 2 + fase) * onda;
        px ? x.lineTo(px, py) : x.moveTo(px, py);
      }
      x.stroke();
    }
  }
  const cor = new THREE.CanvasTexture(c);
  cor.wrapS = cor.wrapT = THREE.RepeatWrapping;
  cor.colorSpace = THREE.SRGBColorSpace;
  cor.anisotropy = 8;
  const relevo = cor.clone();
  relevo.colorSpace = THREE.NoColorSpace;
  return [cor, relevo];
}

/* ---------- Mecha: fita achatada que segue um caminho ----------
   A face larga fica virada para "ups" (o couro, ou o centro do cacho). */
function mecha(pts, ups, o) {
  const n = pts.length, L = o.lados ?? 8, R = L + 1;
  const pos = new Float32Array(n * R * 3), nor = new Float32Array(n * R * 3), col = new Float32Array(n * R * 3), uv = new Float32Array(n * R * 2);
  const T = V(), B = V(), N = V(), q = V();
  const semente = o.semente ?? 0, esc = o.escurece ?? 0.62;
  let s = 0;
  for (let i = 0; i < n; i++) {
    if (i) s += pts[i].distanceTo(pts[i - 1]);
    T.subVectors(pts[Math.min(i + 1, n - 1)], pts[Math.max(i - 1, 0)]).normalize();
    B.crossVectors(T, ups[i]).normalize();
    N.crossVectors(B, T);
    const t = i / (n - 1);
    const forma = lerp(o.raizMin ?? 0.85, 1, ss(0, o.raiz ?? 0.08, t)) * lerp(1, o.ponta ?? 0.45, ss(o.iniPonta ?? 0.72, 1, t)) * (1 + 0.1 * Math.sin(t * 13 + semente));
    const w = o.larg * forma * 0.5, e = o.esp * forma * 0.5 * (0.08 + 0.92 * ss(0, o.cunha ?? 0.1, t));
    const tom = lerp(esc, 1, ss(0, 0.2, t)) * (o.tomFim ? lerp(1, o.tomFim, ss(0.5, 1, t)) : 1);
    for (let j = 0; j <= L; j++) {
      const a = (j / L) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a), k = i * R + j;
      q.copy(pts[i]).addScaledVector(B, ca * w).addScaledVector(N, sa * e);
      if (o.corte && s < 0.12) q.addScaledVector(T, o.corte * ca * w * (1 - s / 0.12));
      pos.set([q.x, q.y, q.z], k * 3);
      q.set(0, 0, 0).addScaledVector(B, ca / w).addScaledVector(N, sa / e).normalize();
      nor.set([q.x, q.y, q.z], k * 3);
      const luz = tom * (0.42 + 0.58 * (sa * 0.5 + 0.5)); // a parte de baixo da mecha fica na sombra
      col.set([o.cor.r * luz, o.cor.g * luz, o.cor.b * luz], k * 3);
      uv.set([s * 2.4 + semente, (j / L) * 3], k * 2);
    }
  }
  const idx = [];
  for (let i = 0; i < n - 1; i++)
    for (let j = 0; j < L; j++) {
      const a = i * R + j, b = a + R;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
/* Inclinação da linha do cabelo no ponto a0, para cortar a raiz da mecha no mesmo ângulo */
function corteRaiz(a0) {
  const d = (linha(a0 + 0.01) - linha(a0 - 0.01)) / 0.02;
  return clamp((RY * d) / (0.8 * Math.cos(linha(a0))), -2.5, 2.5);
}
/* Amostra um caminho f(t) com pontos espaçados por igual */
function caminho(f, passo = 0.03, amostras = 60, solto = 0) {
  const bruto = Array.from({ length: amostras + 1 }, (_, i) => f(i / amostras));
  if (solto) {
    // Serpenteia de leve para os lados, sem mexer na raiz nem na ponta.
    const f1 = solto * 9.7, f2 = solto * 4.3;
    for (let i = 1; i < amostras; i++) {
      const t = i / amostras, p = bruto[i], d = bruto[i + 1].clone().sub(bruto[i - 1]).normalize();
      const lado = d.cross(upCouro(p)).normalize();
      p.addScaledVector(lado, Math.sin(Math.PI * t) * (Math.sin(t * 7 + f1) * 0.022 + Math.sin(t * 13 + f2) * 0.01));
    }
  }
  const c = new THREE.CatmullRomCurve3(bruto);
  return c.getSpacedPoints(clamp(Math.round(c.getLength() / passo), 12, 260));
}
function corDoCabelo(base, rnd, faixa = 1) {
  return base.clone().offsetHSL((rnd() - 0.5) * 0.02 * faixa, (rnd() - 0.5) * 0.1 * faixa, (rnd() - 0.5) * 0.09 * faixa);
}
function comCor(g, cor) {
  const n = g.attributes.position.count, c = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.set([cor.r, cor.g, cor.b], i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}

/* ---------- Penteado ---------- */
const BC = V(0, 2.5, -0.2); // centro do coque
function montarCabelo() {
  const rnd = sorteio(11);
  const base = new THREE.Color("#86391a");
  const geos = [];
  const sobreCouro = (pts) => pts.map(upCouro);

  /* Base escura por baixo das mechas, para não aparecer a cabeça entre elas */
  {
    const A = 110, E = 34, pos = [], nor = [], uv = [], col = [], idx = [];
    const escuro = base.clone().multiplyScalar(0.62);
    for (let ia = 0; ia <= A; ia++) {
      const a = -Math.PI + (ia / A) * Math.PI * 2, e0 = linha(a) - 0.012;
      for (let ie = 0; ie <= E; ie++) {
        const e = lerp(e0, 1.52, ie / E);
        const p = couro(a, e, 0.016), n = normalCouro(a, e);
        pos.push(p.x, p.y, p.z); nor.push(n.x, n.y, n.z); uv.push((ie / E) * 4, (ia / A) * 26);
        col.push(escuro.r, escuro.g, escuro.b);
      }
    }
    for (let ia = 0; ia < A; ia++)
      for (let ie = 0; ie < E; ie++) {
        const a = ia * (E + 1) + ie, b = a + E + 1;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    geos.push(g);
  }
  /* Miolo do coque */
  geos.push(comCor(new THREE.SphereGeometry(0.37, 40, 28).translate(BC.x, BC.y, BC.z), base.clone().multiplyScalar(0.55)));

  /* Frente: partido no meio, duas ondas altas que sobem para o coque */
  for (let k = 0; k < 21; k++)
    for (const sg of [-1, 1])
      for (const [camada, desvio] of [[1, 0], [0.65, 0.026], [0.3, -0.013]]) {
        const a0 = sg * (0.03 + k * 0.052 + desvio + (rnd() - 0.5) * 0.02);
        const e0 = linha(a0) - 0.015 + (rnd() - 0.5) * 0.02, a1 = a0 * 0.42, e1 = 1.24;
        const vol = (0.3 * Math.exp(-(((Math.abs(a0) - 0.55) / 0.45) ** 2)) + 0.06) * camada;
        const abre = 0.26 * ss(0, 0.45, Math.abs(a0)) * (1 - Math.min(1, Math.abs(a0) / 1.15)) * (0.6 + 0.4 * camada);
        const pts = caminho((t) => couro(
          a0 + (a1 - a0) * ss(0, 1, t) + sg * abre * Math.sin(Math.PI * t) * (1 - 0.3 * t),
          e0 + (e1 - e0) * Math.pow(t, 0.85),
          0.014 + 0.04 * t + vol * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 1.3)
        ), 0.03, 60, 1 + rnd());
        geos.push(mecha(pts, sobreCouro(pts), { larg: 0.08 + rnd() * 0.03, esp: 0.062, cor: corDoCabelo(base, rnd), semente: rnd() * 9, ponta: 0.6, corte: corteRaiz(a0) }));
      }
  /* Borda: mechas finas que saem da linha do cabelo, da testa até a orelha */
  for (const sg of [-1, 1])
    for (let a = 0.42; a < 1.5; a += 0.03) {
      const a0 = sg * (a + (rnd() - 0.5) * 0.01), e0 = linha(a0) - 0.008, a1 = a0 * (Math.abs(a0) < 1.1 ? 0.42 : 0.82), e1 = 1.2;
      const vol = 0.09 * Math.exp(-(((Math.abs(a0) - 0.6) / 0.5) ** 2)) + 0.03;
      const pts = caminho((t) => couro(a0 + (a1 - a0) * ss(0, 1, t), e0 + (e1 - e0) * Math.pow(t, 0.85), 0.012 + 0.03 * t + vol * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 1.3)));
      geos.push(mecha(pts, sobreCouro(pts), { larg: 0.055, esp: 0.04, cor: corDoCabelo(base, rnd), semente: rnd() * 9, ponta: 0.6, corte: corteRaiz(a0), lados: 6 }));
    }
  /* Laterais: por cima das orelhas, com ondas, subindo reto para o coque */
  for (let k = 0; k < 15; k++)
    for (const sg of [-1, 1])
      for (const [camada, desvio] of [[1, 0], [0.6, 0.035], [0.25, -0.02]]) {
        const a0 = sg * (1.1 + k * 0.075 + desvio + (rnd() - 0.5) * 0.02);
        const e0 = linha(a0) - 0.015 + (rnd() - 0.5) * 0.02, a1 = a0 * lerp(0.82, 1.03, ss(1.3, 2.2, Math.abs(a0))), e1 = 1.2;
        const vol = lerp(0.15, 0.11, ss(1.5, 2.2, Math.abs(a0))) * camada + 0.03;
        const pts = caminho((t) => couro(
          a0 + (a1 - a0) * ss(0, 1, t),
          e0 + (e1 - e0) * t,
          0.014 + 0.035 * t + vol * Math.pow(Math.sin(Math.PI * t), 0.8) + 0.03 * camada * Math.sin(t * Math.PI * 3) * (1 - t)
        ), 0.03, 60, 1 + rnd());
        geos.push(mecha(pts, sobreCouro(pts), { larg: 0.09, esp: 0.06, cor: corDoCabelo(base, rnd), semente: rnd() * 9, ponta: 0.6, corte: corteRaiz(a0) }));
      }
  /* Nuca: sobe reta até o coque */
  for (let k = 0; k < 13; k++)
    for (const sg of [-1, 1])
      for (const camada of [1, 0.45]) {
        const a0 = sg * Math.min(Math.PI - 0.02, 2.22 + k * 0.072 + (camada < 1 ? 0.036 : 0) + (rnd() - 0.5) * 0.02);
        const e0 = linha(a0) - 0.015 + (rnd() - 0.5) * 0.02, a1 = sg * (Math.PI - (Math.PI - Math.abs(a0)) * 0.92), e1 = 1.15;
        const pts = caminho((t) => couro(a0 + (a1 - a0) * t, e0 + (e1 - e0) * t, 0.014 + 0.03 * t + (lerp(0.11, 0.06, ss(2.2, 2.7, Math.abs(a0))) * camada + 0.015) * Math.sin(Math.PI * t)), 0.03, 60, 1 + rnd());
        geos.push(mecha(pts, sobreCouro(pts), { larg: 0.1, esp: 0.058, cor: corDoCabelo(base, rnd), semente: rnd() * 9, ponta: 0.6, corte: corteRaiz(a0) }));
      }

  /* Cachos em barril no coque */
  const cachoBarril = (centro, eixo, raio, comp, voltas) => {
    const U = V(0, 1, 0).cross(eixo);
    if (U.lengthSq() < 1e-4) U.set(1, 0, 0);
    U.normalize();
    const W = eixo.clone().cross(U);
    const fim = Math.PI * 2 * voltas;
    for (let f = 0; f < 3; f++) {
      const pts = [], desloc = (f - 1) * comp * 0.3, fase = f * 2.1;
      for (let i = 0; i <= 120; i++) {
        const th = (i / 120) * fim;
        const r = raio * (0.5 + 0.5 * ss(0, 1.1, th) * ss(fim, fim - 1.1, th)) * (1 + 0.08 * (f - 1));
        const rad = U.clone().multiplyScalar(Math.cos(th + fase)).addScaledVector(W, Math.sin(th + fase));
        pts.push(centro.clone().addScaledVector(eixo, comp * 0.55 * (th / fim - 0.5) + desloc).addScaledVector(rad, r));
      }
      const c = new THREE.CatmullRomCurve3(pts), m = Math.round(c.getLength() / 0.014);
      const sp = c.getSpacedPoints(m), su = sp.map((p) => {
        const rel = p.clone().sub(centro);
        return rel.addScaledVector(eixo, -rel.dot(eixo)).normalize();
      });
      geos.push(mecha(sp, su, { larg: comp * 0.42, esp: 0.048, cunha: 0.01, cor: corDoCabelo(base, rnd), semente: rnd() * 9, raiz: 0.02, ponta: 0.45, escurece: 0.78 }));
    }
  };
  const anel = (phi, qtd, raio, comp, fase) => {
    for (let i = 0; i < qtd; i++) {
      const beta = fase + (i / qtd) * Math.PI * 2 + (rnd() - 0.5) * 0.3;
      const nq = V(Math.sin(phi) * Math.sin(beta), Math.cos(phi), Math.sin(phi) * Math.cos(beta));
      const eixo = Y.clone().cross(nq).normalize().applyAxisAngle(nq, (rnd() - 0.5) * 0.9);
      const r = raio * (0.9 + rnd() * 0.25);
      cachoBarril(BC.clone().addScaledVector(nq, 0.34 + r * 0.55), eixo, r, comp * (0.9 + rnd() * 0.2), 1.5 + rnd() * 0.35);
    }
  };
  anel(1.2, 10, 0.115, 0.25, 0.2);
  anel(0.72, 7, 0.11, 0.23, 0.6);
  anel(0.22, 3, 0.1, 0.22, 0.1);

  /* Cachos caindo perto do rosto e na nuca.
     Cada um nasce dentro do penteado, por baixo das mechas presas. Sai pela borda do cabelo
     ainda liso e só depois começa a enrolar. */
  const cachoPendente = (a, o) => {
    const lado = Math.sign(a), e0 = linha(a), ruido = rnd() * 9;
    for (const fio of o.fios ?? [0, 1, 2]) {
      const leque = (fio - 1) * 0.075; // na raiz as mechas se abrem e depois se juntam
      const fim = couro(a + leque * 0.4, e0 - 0.13, o.fora), eixo = couro(a, e0 - 0.13, o.fora);
      const guia = new THREE.CatmullRomCurve3([
        couro(a + leque, e0 + 0.36, 0.02), couro(a + leque, e0 + 0.17, 0.028), couro(a + leque * 0.8, e0 + 0.02, 0.04), fim.clone(),
        eixo.clone().add(V(lado * o.abre * 0.35, -o.comp * 0.3, o.frente * 0.3)),
        eixo.clone().add(V(lado * o.abre * 0.8, -o.comp * 0.65, o.frente * 0.7)),
        eixo.clone().add(V(lado * o.abre, -o.comp, o.frente)),
      ]);
      const n = 260, pts = [], ups = [];
      const ini = 0.2; // até aqui a mecha desce lisa
      const u0 = upCouro(guia.getPointAt(ini)), fase = Math.atan2(u0.z, u0.x);
      for (let i = 0; i <= n; i++) {
        const t = i / n, p = guia.getPointAt(t), h = clamp((t - ini) / (1 - ini), 0, 1);
        const junta = (fio - 1) * (1 - h * h); // as três mechas se fecham numa ponta só
        const th = fase + junta * 0.55 + lado * Math.pow(h, 1.12) * o.voltas * Math.PI * 2;
        const rad = V(Math.cos(th), 0, Math.sin(th)), w = ss(0, 0.16, h);
        const r = o.raio * ss(0.02, 0.36, h) * (1 - 0.35 * h) * (1 + 0.1 * Math.sin(h * 15 + ruido)) * (1 - 0.1 * junta);
        pts.push(p.addScaledVector(rad, r));
        ups.push(upCouro(p).lerp(rad, w).normalize());
      }
      const c = new THREE.CatmullRomCurve3(pts), m = Math.round(c.getLength() / 0.014);
      c.arcLengthDivisions = 800;
      const sp = [], su = [];
      for (let i = 0; i <= m; i++) {
        const t = c.getUtoTmapping(i / m);
        sp.push(c.getPoint(t));
        su.push(ups[Math.round(t * n)]);
      }
      geos.push(mecha(sp, su, { larg: o.larg, esp: 0.046, cor: corDoCabelo(base, rnd, 0.7), semente: rnd() * 9, raiz: 0.12, raizMin: 0.7, cunha: 0.1, ponta: 0.08, iniPonta: 0.74, tomFim: 1.1, escurece: 0.9 }));
    }
  };
  for (const lado of [-1, 1]) {
    cachoPendente(lado * 1.12, { comp: 1.02, raio: 0.082, voltas: 3, fora: 0.075, abre: 0.075, frente: 0.06, larg: 0.088 });
    cachoPendente(lado * 1.5, { comp: 0.8, raio: 0.098, voltas: 2.7, fora: 0.08, abre: 0.12, frente: 0.03, larg: 0.105 });
    cachoPendente(lado * 1.95, { comp: 0.66, raio: 0.095, voltas: 2.3, fora: 0.08, abre: 0.1, frente: -0.05, larg: 0.105 });
    cachoPendente(lado * 2.62, { comp: 0.5, raio: 0.08, voltas: 1.9, fora: 0.065, abre: 0.04, frente: -0.07, larg: 0.09 });
  }
  return mergeGeometries(geos);
}

/* ---------- Joias ---------- */
class Joalheiro {
  constructor() {
    this.ouro = [];
    this.brancos = [];
    this.roxos = [];
  }
  tubo(pts, r, lados = 8) {
    const c = new THREE.CatmullRomCurve3(pts);
    this.ouro.push(arame(c, r, clamp(Math.round(c.getLength() / 0.008), 6, 400), lados));
  }
  bola(p, r) {
    this.ouro.push(new THREE.SphereGeometry(r, 12, 8).translate(p.x, p.y, p.z));
  }
  aro(p, frente, raio, grossura, ex = 1, ey = 1, giro = 0) {
    const g = new THREE.TorusGeometry(raio, grossura, 8, 32).scale(ex, ey, 1);
    g.applyMatrix4(this.matriz(p, frente, 1, 1, 1, giro));
    this.ouro.push(g);
  }
  matriz(p, frente, sx, sy, sz, giro = 0) {
    const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), frente.clone().normalize());
    q.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), giro));
    return new THREE.Matrix4().compose(p, q, V(sx, sy, sz));
  }
  pedra(lista, p, frente, r, ex = 1, ey = 1, giro = 0) {
    lista.push(this.matriz(p, frente, r * ex, r * ey, r, giro));
  }
}

function montarTiara(J) {
  const base = (s) => {
    const a = s * 0.92, e = 1.0 - 0.1 * s * s;
    return { p: couro(a, e, 0.3 - 0.05 * s * s), n: normalCouro(a, e) };
  };
  const up = (s) => base(s).n.multiplyScalar(0.45).add(V(0, 0.62, 0)).normalize();
  const frente = (s) => {
    const t = base(Math.min(1, s + 0.01)).p.sub(base(Math.max(-1, s - 0.01)).p).normalize();
    return t.cross(up(s)).normalize();
  };
  const alt = (s) => 0.06 + 0.2 * Math.pow(1 - Math.abs(s), 1.4);
  const crista = (s) => base(s).p.addScaledVector(up(s), alt(s) * (0.48 + 0.52 * Math.pow(Math.abs(Math.cos(Math.PI * s * 4)), 5)));
  const amostra = (f, n = 160) => Array.from({ length: n + 1 }, (_, i) => f(-1 + (2 * i) / n));
  J.tubo(amostra((s) => base(s).p), 0.012);
  J.tubo(amostra((s) => base(s).p.addScaledVector(up(s), 0.026)), 0.007);
  J.tubo(amostra(crista), 0.0075);
  for (let k = -4; k <= 4; k++) {
    const s = k / 4, b = base(s).p, c = crista(s);
    J.tubo([b, b.clone().lerp(c, 0.5).addScaledVector(frente(s), 0.01), c], 0.006);
    J.pedra(J.brancos, c.clone().addScaledVector(up(s), 0.014), frente(s), k ? 0.016 : 0.022);
  }
  for (let k = -4; k < 4; k++) {
    const s = (k + 0.5) / 4, c = base(s).p.addScaledVector(up(s), alt(s) * 0.34);
    J.aro(c, frente(s), 0.024 * (0.6 + 0.4 * (1 - Math.abs(s))), 0.005);
    J.pedra(Math.abs(k + 0.5) < 1.5 ? J.roxos : J.brancos, c, frente(s), 0.016 * (0.6 + 0.4 * (1 - Math.abs(s))));
  }
  for (let i = -15; i <= 15; i++) {
    const s = i / 16;
    J.pedra(J.brancos, base(s).p.addScaledVector(up(s), 0.013).addScaledVector(frente(s), 0.008), frente(s), 0.0085);
  }
  // Pedra roxa em gota, no centro
  const c0 = base(0).p.addScaledVector(up(0), 0.13), f0 = frente(0);
  J.pedra(J.roxos, c0, f0, 0.034, 0.75, 1.25);
  J.aro(c0.clone().addScaledVector(f0, -0.006), f0, 0.036, 0.006, 0.78, 1.28);
}

function enfeite(J, p, n, rnd, esc = 1) {
  const lado = n.clone().cross(Math.abs(n.y) > 0.9 ? V(1, 0, 0) : Y).normalize();
  const raiz = p.clone().addScaledVector(n, -0.07);
  for (const b of [-1, 0, 1]) {
    const dir = n.clone().multiplyScalar(Math.cos(b * 0.55)).addScaledVector(lado, Math.sin(b * 0.55)).normalize();
    const fim = p.clone().addScaledVector(dir, (0.05 + rnd() * 0.035 + (b ? 0 : 0.025)) * esc).addScaledVector(lado, b * 0.03 * esc);
    J.tubo([raiz, p.clone().addScaledVector(lado, 0.015 * b), fim], 0.0045 * esc, 6);
    J.pedra(J.roxos, fim, dir, 0.03 * esc);
    const u = dir.clone().cross(lado).normalize(), v = dir.clone().cross(u);
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + rnd();
      J.pedra(J.brancos, fim.clone().addScaledVector(u, Math.cos(a) * 0.034 * esc).addScaledVector(v, Math.sin(a) * 0.034 * esc).addScaledVector(dir, -0.01), dir, 0.015 * esc);
    }
    
  }
}

function montarEnfeites(J) {
  const rnd = sorteio(5);
  for (const sg of [-1, 1]) {
    for (const [a, e, off, esc] of [[0.95, 0.78, 0.3, 1], [1.45, 0.42, 0.165, 0.9], [2.25, 0.5, 0.135, 0.85]]) {
      const n = normalCouro(sg * a, e);
      enfeite(J, couro(sg * a, e, off), n, rnd, esc);
    }
  }
  for (const d of [V(0.75, 0.55, 0.3), V(-0.75, 0.55, 0.3), V(0.35, 0.92, -0.2), V(-0.4, 0.9, 0.05), V(0.85, 0.2, -0.5), V(-0.8, 0.25, -0.55), V(0, 0.6, -0.8)]) {
    d.normalize();
    enfeite(J, BC.clone().addScaledVector(d, 0.5), d, rnd, 0.95);
  }
}

function montarGargantilha(J) {
  const c = (th) => {
    const y = 0.25 - 0.06 * Math.pow(Math.max(0, Math.cos(th)), 3), raio = raioPescoco(y, th) + 0.011;
    return V(raio * Math.sin(th), y, eixoPescoco(y) + raio * Math.cos(th));
  };
  const fora = (th) => V(Math.sin(th), 0, Math.cos(th));
  const elos = 118;
  for (let i = 0; i < elos; i++) {
    const th = (i / elos) * Math.PI * 2, p = c(th);
    const t = c(th + 0.01).sub(c(th - 0.01)).normalize();
    const z = (i % 2 ? Y.clone() : fora(th)).addScaledVector(t, -0).normalize();
    const y = z.clone().cross(t).normalize(), z2 = t.clone().cross(y);
    const g = new THREE.TorusGeometry(0.0125, 0.0042, 6, 14).scale(1.35, 1, 1);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(t, y, z2).setPosition(p));
    J.ouro.push(g);
  }
  for (const [th, esc] of [[0, 1.25], [0.28, 0.8], [-0.28, 0.8], [0.54, 0.62], [-0.54, 0.62], [0.8, 0.5], [-0.8, 0.5], [1.05, 0.4], [-1.05, 0.4]]) {
    const f = fora(th), p = c(th).addScaledVector(f, 0.014);
    J.pedra(J.roxos, p, f, 0.036 * esc, 0.75, 1);
    J.aro(p.clone().addScaledVector(f, -0.004), f, 0.037 * esc, 0.0055, 0.78, 1.04);
    if (th) J.bola(c(th + Math.sign(th) * 0.15).addScaledVector(f, 0.012), 0.008);
  }
  // Pingente em gota no centro
  const f = fora(0), topo = c(0).addScaledVector(f, 0.012).add(V(0, -0.045, 0));
  J.aro(topo, V(1, 0, 0), 0.008, 0.0025);
  const gota = topo.clone().add(V(0, -0.04, 0.004));
  J.pedra(J.roxos, gota, f, 0.026, 0.72, 1.3);
  J.aro(gota.clone().addScaledVector(f, -0.004), f, 0.027, 0.004, 0.75, 1.33);
}

/* ---------- A peça inteira ---------- */
function montarManequim() {
  const g = new THREE.Group();
  const poe = (geo, mat) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    g.add(m);
    return m;
  };
  const pele = new THREE.MeshPhysicalMaterial({
    color: "#f3efe9", roughness: 0.46, clearcoat: 0.25, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: new THREE.Color("#ffffff"), sheenRoughness: 0.6,
  });
  poe(superficie(sdf, V(-1.26, -1.48, -0.98), V(1.26, 2.64, 1.0), 0.027), pele);

  const [fios, relevo] = texturaFios();
  const cabelo = new THREE.MeshPhysicalMaterial({
    color: "#ffffff", vertexColors: true, map: fios, bumpMap: relevo, bumpScale: 1.2, roughness: 0.38,
    anisotropy: 0.75, anisotropyRotation: Math.PI / 2, sheen: 0.55, sheenRoughness: 0.42, sheenColor: new THREE.Color("#ffa46b"),
    specularIntensity: 0.75, specularColor: new THREE.Color("#ffe2c8"),
  });
  poe(montarCabelo(), cabelo);

  const J = new Joalheiro();
  montarTiara(J);
  montarEnfeites(J);
  montarGargantilha(J);
  poe(mergeGeometries(J.ouro), novoOuro(riscos(), "#ffd58c", 0.34, 0.2));
  const gema = brilhante(1);
  const cristal = new THREE.MeshPhysicalMaterial({
    color: "#eef4ff", metalness: 1, roughness: 0, flatShading: true, iridescence: 0.7, iridescenceIOR: 1.9,
    iridescenceThicknessRange: [420, 420], envMapIntensity: 2.6, emissive: "#c9cdd6", emissiveIntensity: 0.18,
  });
  const ametista = new THREE.MeshPhysicalMaterial({
    color: "#7a35c2", metalness: 0.15, roughness: 0.02, flatShading: true, clearcoat: 1, clearcoatRoughness: 0,
    envMapIntensity: 2.2, emissive: "#3c1170", emissiveIntensity: 0.45, iridescence: 0.25, iridescenceIOR: 1.6,
  });
  for (const [lista, mat] of [[J.brancos, cristal], [J.roxos, ametista]]) {
    const m = new THREE.InstancedMesh(gema, mat, lista.length);
    lista.forEach((mt, i) => m.setMatrixAt(i, mt));
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

export function iniciar(el, opcoes = {}) {
  return palco(el, {
    ...opcoes,
    montar: montarManequim,
    camera: { fov: 24, z: 11.4, y: 1.15, alvo: 0.81 },
    luz: { forca: 2.1, pos: [-3.6, 6.2, 6.4], alvo: 0.9, area: 2.4, mapa: 2048, longe: 20, suave: 4, bias: -0.0004, normalBias: 0.02 },
    luzesExtras: (cena) => {
      const contra = new THREE.DirectionalLight("#ffd6b0", 1.2); // contraluz: contorno dourado no cabelo
      contra.position.set(3.5, 4, -6);
      cena.add(contra);
    },
    exposicao: 1.0,
    mouseTilt: 0.05,
  });
}
