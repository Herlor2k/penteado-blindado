/* ============ GRAMPO U EM 3D ============
   Modelado por código: arame torcido à mão, folhas com nervura, pérolas e cristais.
   Como gerar o arquivo da página: veja o topo de comum.js. */
import * as THREE from "three";
import { V, sorteio, arame, brilhante, riscos, novoOuro, palco } from "./comum.js";

/* ---------- Folha de metal: curva, com nervuras e borda fina ---------- */
function folha(comp, larg, dobra, giro) {
  const U = 46, W = 22;
  const pos = [], uv = [], idx = [];
  const ponto = (u, v, lado) => {
    const perfil = Math.pow(Math.sin(Math.PI * Math.pow(u, 0.72)), 0.86) * (1 - 0.18 * u);
    const x = v * larg * 0.5 * perfil;
    const av = Math.abs(v);
    const nerv = Math.pow(Math.abs(Math.sin((u * 8.5 - av * 1.9) * Math.PI)), 5) * 0.02 * perfil * (1 - av) * comp;
    const centro = Math.exp(-av * av * 190) * 0.028 * comp * (1 - u * 0.8);
    const concha = av * av * 0.16 * larg * perfil;
    const ondula = Math.sin(u * 15 + v * 2) * av * av * 0.018 * comp;
    const esp = 0.02 * comp * (1 - Math.pow(av, 4)) * Math.sin(Math.PI * Math.min(1, u * 0.98 + 0.01));
    let z = concha + ondula + (lado ? -esp : nerv + centro);
    const ang = giro * u;
    const xx = x * Math.cos(ang) - z * Math.sin(ang);
    z = x * Math.sin(ang) + z * Math.cos(ang);
    return [xx, u * comp * (1 - 0.12 * dobra * u), z + dobra * comp * u * u * 0.42];
  };
  for (const lado of [0, 1]) {
    const base = pos.length / 3;
    for (let i = 0; i <= U; i++)
      for (let j = 0; j <= W; j++) {
        pos.push(...ponto(i / U, (j / W) * 2 - 1, lado));
        uv.push((j / W) * larg * 2, (i / U) * comp * 2);
      }
    for (let i = 0; i < U; i++)
      for (let j = 0; j < W; j++) {
        const a = base + i * (W + 1) + j, b = a + W + 1;
        lado ? idx.push(a, b, a + 1, b, b + 1, a + 1) : idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ---------- A peça ---------- */
function montarGrampo() {
  const g = new THREE.Group();
  const tx = riscos();
  const ouro = novoOuro(tx);
  const ouroFolha = ouro.clone();
  ouroFolha.color.set("#fccb7c");
  ouroFolha.roughness = 0.52;
  ouroFolha.bumpScale = 0.5;
  const perola = new THREE.MeshPhysicalMaterial({
    color: "#e9d3c6", metalness: 0.42, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.05,
    iridescence: 0.9, iridescenceIOR: 1.45, iridescenceThicknessRange: [330, 330], envMapIntensity: 0.95,
    sheen: 0.35, sheenRoughness: 0.4, sheenColor: new THREE.Color("#ffc9cf"),
  });
  const cristal = new THREE.MeshPhysicalMaterial({
    color: "#eef4ff", metalness: 1, roughness: 0, flatShading: true, iridescence: 0.7, iridescenceIOR: 1.9,
    iridescenceThicknessRange: [420, 420], envMapIntensity: 2.6, emissive: "#b9c0cc", emissiveIntensity: 0.16,
  });
  const poe = (geo, mat, pai = g) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = m.receiveShadow = true;
    pai.add(m);
    return m;
  };

  /* Corpo em U, com as ondinhas que seguram o cabelo */
  const meia = 0.4, topo = 1.18, pe = -2.5;
  const pts = [];
  const perna = (s, de, ate) => {
    for (let i = 0; i <= 60; i++) {
      const t = i / 60, y = THREE.MathUtils.lerp(de, ate, t);
      const env = THREE.MathUtils.smoothstep(y, -1.5, -1.05) * (1 - THREE.MathUtils.smoothstep(y, 0.0, 0.45));
      const abre = THREE.MathUtils.smoothstep(-y, 1.2, 2.5) * 0.07;
      pts.push(V(s * (meia + abre) + Math.sin((y + 1.5) * 10.5) * 0.072 * env * s, y, Math.sin(y * 1.1) * 0.03));
    }
  };
  perna(-1, pe, topo - meia);
  for (let i = 1; i < 24; i++) {
    const a = Math.PI - (i / 24) * Math.PI;
    pts.push(V(Math.cos(a) * meia, topo - meia + Math.sin(a) * meia, 0.02));
  }
  perna(1, topo - meia, pe);
  const corpo = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  corpo.arcLengthDivisions = 1200;
  const fio = 0.058;
  const grossura = (t) => fio * (0.72 + 0.28 * THREE.MathUtils.smoothstep(Math.min(t, 1 - t), 0, 0.12));
  poe(arame(corpo, grossura, 620, 28), ouro);
  for (const s of [0, 1]) {
    const b = poe(new THREE.SphereGeometry(0.078, 40, 28), ouro);
    b.position.copy(corpo.getPointAt(s));
    b.scale.y = 1.12;
  }

  /* Galho que abraça o arco */
  const galho = new THREE.CatmullRomCurve3([V(-1.34, 0.72, 0.1), V(-0.92, 1.04, 0.2), V(-0.42, 1.14, 0.17), V(0.02, 1.2, 0.12), V(0.46, 1.2, 0.18), V(0.96, 1.32, 0.2), V(1.38, 1.66, 0.08)]);
  poe(arame(galho, (t) => 0.034 * (0.55 + 0.45 * Math.sin(Math.PI * t)), 160, 16), ouro);

  /* Voltas de arame fino prendendo o galho no grampo */
  for (const [ini, fim, voltas] of [[0.437, 0.463, 7], [0.487, 0.519, 9], [0.54, 0.566, 7]]) {
    const v = [];
    for (let i = 0; i <= voltas * 18; i++) {
      const t = i / (voltas * 18), p = corpo.getPointAt(ini + (fim - ini) * t), d = corpo.getTangentAt(ini + (fim - ini) * t);
      const n = V(-d.y, d.x, 0).normalize(), a = t * voltas * Math.PI * 2;
      v.push(p.clone().addScaledVector(n, Math.cos(a) * (fio + 0.02)).add(V(0, 0, Math.sin(a) * (fio + 0.03) + 0.015)));
    }
    poe(arame(new THREE.CatmullRomCurve3(v), 0.0165, voltas * 26, 10), ouro);
  }

  /* Haste curta ligando um enfeite ao galho */
  const haste = (de, ate, r = 0.017) => {
    const meio = de.clone().lerp(ate, 0.5).add(V(0, 0, -0.06));
    poe(arame(new THREE.QuadraticBezierCurve3(de, meio, ate), r, 24, 10), ouro);
  };

  /* Folhas: [posição no galho, ângulo, comprimento, largura, dobra, inclinação] */
  const folhas = [
    [0.0, 62, 0.86, 0.33, 0.35, -0.25], [0.1, 18, 0.72, 0.3, 0.55, 0.2], [0.15, 122, 0.78, 0.32, 0.5, -0.45],
    [0.27, 8, 0.74, 0.31, 0.6, 0.15], [0.31, 142, 0.6, 0.27, 0.6, -0.5], [0.43, 14, 0.66, 0.29, 0.75, 0.1],
    [0.58, -14, 0.7, 0.3, 0.7, 0.1], [0.69, -138, 0.58, 0.26, 0.6, -0.5], [0.74, -4, 0.78, 0.32, 0.55, 0.15],
    [0.87, -104, 0.76, 0.31, 0.5, -0.4], [0.91, 6, 0.68, 0.29, 0.5, 0.2], [1.0, -44, 0.84, 0.32, 0.35, -0.2],
  ];
  folhas.forEach(([t, ang, c, l, dobra, inc], i) => {
    const grupo = new THREE.Group();
    grupo.position.copy(galho.getPointAt(t));
    grupo.rotation.set(inc, 0, THREE.MathUtils.degToRad(ang), "ZXY");
    poe(folha(c, l, dobra, i % 2 ? 0.5 : -0.5), ouroFolha, grupo);
    g.add(grupo);
  });

  /* Pérolas em cúpulas de ouro: [x, y, z, raio] */
  const perolas = [
    [0.0, 1.27, 0.38, 0.255], [-0.46, 1.16, 0.37, 0.185], [0.47, 1.34, 0.36, 0.195], [-0.86, 1.24, 0.3, 0.135],
    [0.94, 1.12, 0.3, 0.14], [0.27, 0.93, 0.34, 0.12], [-0.24, 0.87, 0.33, 0.105], [1.2, 1.84, 0.34, 0.1], [-1.2, 0.56, 0.2, 0.1],
  ];
  const rnd = sorteio(21);
  perolas.forEach(([x, y, z, r]) => {
    const grupo = new THREE.Group();
    grupo.position.set(x, y, z);
    grupo.lookAt(x * 1.9, y + (y - 1.15) * 0.9, z + 2.4);
    const p = poe(new THREE.SphereGeometry(r, 64, 48), perola, grupo);
    p.scale.set(1, 0.97 + rnd() * 0.05, 0.96);
    const copa = poe(new THREE.LatheGeometry([[0.05, -1.14], [0.5, -1.02], [0.86, -0.66], [0.95, -0.42], [0.9, -0.44], [0.8, -0.66]].map(([a, b]) => new THREE.Vector2(a * r, b * r)), 36), ouro, grupo);
    copa.rotation.x = Math.PI / 2;
    g.add(grupo);
    haste(V(x, y, z - r), galho.getPointAt(THREE.MathUtils.clamp((x + 1.36) / 2.74, 0.02, 0.98)));
  });

  /* Cristais cravados e bolinhas de ouro */
  [[-0.66, 0.93, 0.36, 0.088], [0.73, 1.49, 0.32, 0.092], [-0.24, 1.47, 0.34, 0.09], [0.66, 0.98, 0.33, 0.078], [0.3, 1.64, 0.42, 0.074], [-1.08, 0.98, 0.26, 0.07]].forEach(([x, y, z, r]) => {
    const grupo = new THREE.Group();
    grupo.position.set(x, y, z);
    grupo.lookAt(x * 1.6, y + (y - 1.15) * 0.8, z + 2.6);
    poe(brilhante(r), cristal, grupo);
    const aro = poe(new THREE.TorusGeometry(r * 1.03, r * 0.17, 14, 40), ouro, grupo);
    aro.position.z = -r * 0.06;
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2 + 0.4;
      poe(new THREE.SphereGeometry(r * 0.17, 14, 10), ouro, grupo).position.set(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, r * 0.2);
    }
    g.add(grupo);
    haste(V(x, y, z - r * 0.5), galho.getPointAt(THREE.MathUtils.clamp((x + 1.36) / 2.74, 0.02, 0.98)), 0.014);
  });
  [[-0.17, 1.12, 0.52], [0.24, 1.15, 0.5], [-0.66, 1.34, 0.34], [0.72, 1.2, 0.4], [0.05, 1.58, 0.36], [-0.43, 1.4, 0.38], [1.05, 1.42, 0.3], [-1.0, 0.8, 0.3]].forEach(([x, y, z], i) => {
    poe(new THREE.SphereGeometry(0.038 + (i % 3) * 0.008, 24, 18), ouro).position.set(x, y, z);
    haste(V(x, y, z), galho.getPointAt(THREE.MathUtils.clamp((x + 1.36) / 2.74, 0.02, 0.98)), 0.011);
  });
  return g;
}

export function iniciar(el, opcoes = {}) {
  return palco(el, {
    ...opcoes,
    montar: montarGrampo,
    camera: { fov: 26, z: 13.6 },
    luz: { forca: 1.5, pos: [-3.2, 5.5, 6] },
    baseY: 0.12, inclinaZ: -0.42, deslocaX: -0.34, rotX: 0.1, rotY: -0.28,
  });
}
