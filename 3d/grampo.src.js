/* ============ GRAMPO U EM 3D ============
   Fonte da cena. O arquivo usado na página é grampo.js, gerado a partir deste com o esbuild:
   npx esbuild grampo.src.js --bundle --minify --format=esm --outfile=grampo.js  (precisa do pacote three)

   O grampo é modelado por código: arame torcido à mão, folhas com nervura, pérolas e cristais. */
import * as THREE from "three";

const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

/* Números "aleatórios" sempre iguais, para a peça sair idêntica em todo aparelho. */
function sorteio(semente) {
  return () => {
    semente = (semente + 0x6d2b79f5) | 0;
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Estúdio: as luzes que o metal reflete ---------- */
function estudio() {
  const s = new THREE.Scene();
  s.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(30, 32, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        vertexShader: "varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "varying vec3 p;void main(){vec3 b=mix(vec3(.07,.026,.026),vec3(.40,.28,.22),smoothstep(-.9,.9,p.y));gl_FragColor=vec4(b,1.);}",
      })
    )
  );
  const painel = (w, h, pos, cor, forca) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(cor).multiplyScalar(forca), side: THREE.DoubleSide })
    );
    m.position.set(...pos);
    m.lookAt(0, 0, 0);
    s.add(m);
  };
  painel(9, 5, [-3, 11, 5], "#fff3e0", 9); // luz principal, no alto
  painel(2.2, 13, [-11, 1, 3], "#ffe2c2", 7); // faixa lateral quente
  painel(1.3, 13, [11, 2, 1], "#ffffff", 11); // faixa fina do outro lado
  painel(8, 1.4, [2, -3, 13], "#fff0e6", 5); // risco de luz na frente
  painel(10, 7, [-5, 5, 14], "#ffe9d2", 1.5); // enchimento suave
  painel(9, 4, [0, -11, 4], "#d98a7c", 1.1); // rebatedor rosado
  painel(4, 7, [4, 3, -12], "#ffd9a8", 6); // contraluz
  return s;
}

/* ---------- Arame: um tubo que muda de espessura ao longo do caminho ---------- */
function arame(curva, raio, passos = 200, lados = 20, achatar = 1) {
  const f = curva.computeFrenetFrames(passos, false);
  const pos = [], nor = [], uv = [], idx = [];
  const comp = curva.getLength();
  for (let i = 0; i <= passos; i++) {
    const t = i / passos;
    const c = curva.getPointAt(t);
    const r = typeof raio === "function" ? raio(t) : raio;
    for (let j = 0; j <= lados; j++) {
      const a = (j / lados) * Math.PI * 2;
      const n = f.normals[i].clone().multiplyScalar(Math.cos(a)).addScaledVector(f.binormals[i], Math.sin(a) * achatar);
      pos.push(c.x + n.x * r, c.y + n.y * r, c.z + n.z * r);
      n.normalize();
      nor.push(n.x, n.y, n.z);
      uv.push(t * comp * 1.6, j / lados);
    }
  }
  for (let i = 0; i < passos; i++)
    for (let j = 0; j < lados; j++) {
      const a = i * (lados + 1) + j, b = a + lados + 1;
      idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}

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

/* ---------- Cristal lapidado (brilhante) ---------- */
function brilhante(r) {
  const n = 8, pos = [];
  const anel = (raio, y, fase) => Array.from({ length: n }, (_, i) => {
    const a = ((i + fase) / n) * Math.PI * 2;
    return V(Math.cos(a) * raio, Math.sin(a) * raio, y);
  });
  const mesa = anel(r * 0.56, r * 0.42, 0.5), meio = anel(r * 0.82, r * 0.25, 0), cinta = anel(r, 0, 0.5);
  const topo = V(0, 0, r * 0.42), fundo = V(0, 0, -r * 0.8);
  const tri = (...p) => p.forEach((q) => pos.push(q.x, q.y, q.z));
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    tri(topo, mesa[i], mesa[k]);
    tri(mesa[i], meio[k], mesa[k]);
    tri(mesa[i], meio[i], meio[k]);
    tri(meio[k], cinta[i], cinta[k]);
    tri(meio[i], cinta[i], meio[k]);
    tri(cinta[i], fundo, cinta[k]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/* ---------- Riscos finos de uso, para o ouro não parecer plástico ---------- */
function riscos() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const x = c.getContext("2d");
  const r = sorteio(7);
  x.fillStyle = "#808080";
  x.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 2600; i++) {
    const v = 128 + (r() - 0.5) * 90;
    x.strokeStyle = `rgba(${v},${v},${v},${0.12 + r() * 0.25})`;
    x.lineWidth = 0.4 + r() * 0.9;
    const a = r() * 512, b = r() * 512, l = 12 + r() * 110;
    x.beginPath();
    x.moveTo(a, b);
    x.lineTo(a + l, b + (r() - 0.5) * 7);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/* ---------- A peça ---------- */
function montarGrampo() {
  const g = new THREE.Group();
  const tx = riscos();
  const ouro = new THREE.MeshPhysicalMaterial({
    color: "#ffd287", metalness: 1, roughness: 0.2, roughnessMap: tx, bumpMap: tx, bumpScale: 0.25,
    clearcoat: 0.35, clearcoatRoughness: 0.12,
  });
  ouro.roughness = 0.36; // o mapa é cinza médio, então o valor final fica perto de 0,18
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

/* ---------- Palco ---------- */
export function iniciar(el, { parado = false, calmo = false } = {}) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: parado });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 0.1, 60);
  camera.position.set(0, 0, 13.6);

  function iluminar() {
    const pm = new THREE.PMREMGenerator(renderer);
    cena.environment = pm.fromScene(estudio(), 0.012, 0.1, 60, { size: 512 }).texture;
    pm.dispose();
  }
  iluminar();
  const sol = new THREE.DirectionalLight("#fff1dc", 1.5);
  sol.position.set(-3.2, 5.5, 6);
  sol.castShadow = true;
  sol.shadow.mapSize.set(1024, 1024);
  Object.assign(sol.shadow.camera, { left: -2.6, right: 2.6, top: 2.6, bottom: -2.6, near: 1, far: 16 });
  sol.shadow.radius = 5;
  sol.shadow.bias = -0.0006;
  sol.shadow.normalBias = 0.012;
  cena.add(sol);

  const grampo = montarGrampo();
  grampo.position.y = 0.12;
  const eixo = new THREE.Group(); // gira a peça
  eixo.add(grampo);
  const inclina = new THREE.Group(); // mantém a peça na diagonal
  inclina.rotation.z = -0.42;
  inclina.position.x = -0.34;
  inclina.add(eixo);
  cena.add(inclina);

  let tempo = 0, antes = 0, arrasto = 0, vel = 0, pegou = null;
  const mouse = { x: 0, y: 0 }, alvo = { x: 0, y: 0 };

  function desenhar(agora = 0) {
    const dt = antes && agora ? Math.min((agora - antes) / 1000, 0.05) : 0;
    antes = agora;
    tempo += dt;
    const r = el.getBoundingClientRect();
    const rolagem = THREE.MathUtils.clamp((innerHeight - r.top) / (innerHeight + r.height), 0, 1);
    const k = 1 - Math.exp(-dt * 5);
    mouse.x += (alvo.x - mouse.x) * k;
    mouse.y += (alvo.y - mouse.y) * k;
    if (pegou === null) {
      arrasto += vel * dt;
      vel *= Math.exp(-dt * 2.2);
      // Depois do giro, volta devagar para a frente mais próxima.
      const frente = Math.round(arrasto / (Math.PI * 2)) * Math.PI * 2;
      arrasto += (frente - arrasto) * (1 - Math.exp(-dt * (Math.abs(vel) < 0.6 ? 1.1 : 0)));
    }
    const quieto = parado || calmo; // calmo: só se mexe quando a pessoa arrasta
    const e = quieto ? 1 : Math.min(1, tempo / 1.9);
    const chega = 1 - Math.pow(1 - e, 4);
    eixo.rotation.y = (quieto ? -0.28 : Math.sin(tempo * 0.55) * 0.5) + (chega - 1) * 5.2 + arrasto + mouse.x * 0.35 + (quieto ? 0 : (rolagem - 0.5) * 0.9);
    eixo.rotation.x = (quieto ? 0.1 : Math.sin(tempo * 0.43 + 1) * 0.08) + mouse.y * 0.22;
    inclina.position.y = quieto ? 0 : Math.sin(tempo * 0.9) * 0.05;
    inclina.scale.setScalar(0.72 + 0.28 * chega);
    cena.environmentRotation.y = quieto ? 0.3 : Math.sin(tempo * 0.35) * 0.9;
    renderer.render(cena, camera);
  }

  function ajustar() {
    const w = el.clientWidth, h = el.clientHeight;
    if (!w || !h) return;
    renderer.setPixelRatio(parado ? 1 : Math.min(2, Math.max(devicePixelRatio, 1.5)));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    desenhar(antes);
  }

  const tela = renderer.domElement;
  tela.setAttribute("aria-hidden", "true");
  tela.addEventListener("webglcontextlost", () => el.classList.remove("cena-ok"));
  tela.addEventListener("webglcontextrestored", () => {
    iluminar();
    ajustar();
    el.classList.add("cena-ok");
  });
  ajustar();
  el.append(tela);
  el.classList.add("cena-ok");
  new ResizeObserver(ajustar).observe(el);
  if (parado) return;

  /* Arrastar gira a peça. No celular, arrastar para cima ou para baixo continua rolando a página. */
  tela.addEventListener("pointerdown", (ev) => {
    pegou = ev.clientX;
    vel = 0;
    tela.setPointerCapture(ev.pointerId);
  });
  tela.addEventListener("pointermove", (ev) => {
    if (pegou === null) return;
    const d = (ev.clientX - pegou) * 0.012;
    pegou = ev.clientX;
    arrasto += d;
    vel = d * 60;
  });
  for (const fim of ["pointerup", "pointercancel"]) tela.addEventListener(fim, () => (pegou = null));
  if (!calmo && matchMedia("(hover:hover)").matches)
    addEventListener("pointermove", (ev) => {
      alvo.x = (ev.clientX / innerWidth) * 2 - 1;
      alvo.y = (ev.clientY / innerHeight) * 2 - 1;
    }, { passive: true });

  new IntersectionObserver(([en]) => {
    antes = 0;
    renderer.setAnimationLoop(en.isIntersecting ? desenhar : null);
  }).observe(el);
}
