/* ============ PALCO 3D COMPARTILHADO ============
   Fonte das cenas 3D da página. Os arquivos que a página usa (grampo.js, manequim.js e nucleo-*.js)
   são gerados a partir desta pasta com o esbuild, rodando dentro da pasta 3d com o pacote three instalado:
   npx esbuild src/grampo.js src/manequim.js --bundle --splitting --format=esm --minify --outdir=. --chunk-names=nucleo-[hash] */
import * as THREE from "three";
export { THREE };

export const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

/* Números "aleatórios" sempre iguais, para a peça sair idêntica em todo aparelho. */
export function sorteio(semente) {
  return () => {
    semente = (semente + 0x6d2b79f5) | 0;
    let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------- Estúdio: as luzes que o metal reflete ---------- */
export function estudio() {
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
export function arame(curva, raio, passos = 200, lados = 20, achatar = 1) {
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
/* ---------- Cristal lapidado (brilhante) ---------- */
export function brilhante(r) {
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
export function riscos() {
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

/* ---------- Ouro com riscos finos ---------- */
export function novoOuro(tx, cor = "#ffd287", aspereza = 0.36, relevo = 0.25) {
  // O mapa de riscos é cinza médio, então a aspereza final fica em torno da metade deste valor.
  return new THREE.MeshPhysicalMaterial({
    color: cor, metalness: 1, roughness: aspereza, roughnessMap: tx, bumpMap: tx, bumpScale: relevo,
    clearcoat: 0.35, clearcoatRoughness: 0.12,
  });
}

/* ---------- Palco: luz, giro contínuo e arrastar ----------
   Cada cena passa a peça (montar) e o enquadramento. */
export function palco(el, cfg) {
  const { montar, parado = false, calmo = false, camera: cam, luz, segundosPorVolta = 24 } = cfg;
  const { inclinaZ = 0, deslocaX = 0, baseY = 0, rotX = 0, rotY = 0, exposicao = 1.02, mouseTilt = 0.12 } = cfg;
  const velocidade = (Math.PI * 2) / segundosPorVolta;
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: parado });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = exposicao;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(cam.fov, 1, 0.1, 80);
  camera.position.set(0, cam.y ?? 0, cam.z);
  camera.lookAt(0, cam.alvo ?? cam.y ?? 0, 0);

  function iluminar() {
    const pm = new THREE.PMREMGenerator(renderer);
    cena.environment = pm.fromScene(estudio(), 0.012, 0.1, 60, { size: 512 }).texture;
    pm.dispose();
  }
  iluminar();
  const sol = new THREE.DirectionalLight(luz.cor ?? "#fff1dc", luz.forca);
  sol.position.set(...luz.pos);
  sol.target.position.set(0, luz.alvo ?? 0, 0);
  cena.add(sol.target);
  sol.castShadow = true;
  sol.shadow.mapSize.set(luz.mapa ?? 1024, luz.mapa ?? 1024);
  const a = luz.area ?? 2.6;
  Object.assign(sol.shadow.camera, { left: -a, right: a, top: a, bottom: -a, near: 1, far: luz.longe ?? 16 });
  sol.shadow.radius = luz.suave ?? 5;
  sol.shadow.bias = luz.bias ?? -0.0006;
  sol.shadow.normalBias = luz.normalBias ?? 0.012;
  cena.add(sol);
  cfg.luzesExtras?.(cena);

  const peca = montar();
  peca.position.y = baseY;
  const eixo = new THREE.Group(); // gira a peça
  eixo.add(peca);
  const inclina = new THREE.Group(); // inclinação fixa da peça
  inclina.rotation.z = inclinaZ;
  inclina.position.x = deslocaX;
  inclina.add(eixo);
  cena.add(inclina);

  let antes = 0, giro = 0, arrasto = 0, vel = 0, pegou = null;
  const mouse = { y: 0 }, alvo = { y: 0 };

  function desenhar(agora = 0) {
    const dt = antes && agora ? Math.min((agora - antes) / 1000, 0.05) : 0;
    antes = agora;
    const k = 1 - Math.exp(-dt * 5);
    mouse.y += (alvo.y - mouse.y) * k;
    if (pegou === null) {
      arrasto += vel * dt;
      vel *= Math.exp(-dt * 2.2);
    }
    // Giro leve e contínuo. Para só enquanto a pessoa segura a peça.
    if (!parado && pegou === null) giro += dt * velocidade;
    eixo.rotation.y = rotY + giro + arrasto;
    eixo.rotation.x = rotX + mouse.y * mouseTilt;
    cena.environmentRotation.y = 0.3;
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
  if (parado) return { girar: (y) => { eixo.rotation.y = rotY + y; renderer.render(cena, camera); } };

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
      alvo.y = (ev.clientY / innerHeight) * 2 - 1;
    }, { passive: true });

  new IntersectionObserver(([en]) => {
    antes = 0;
    renderer.setAnimationLoop(en.isIntersecting ? desenhar : null);
  }).observe(el);
}
