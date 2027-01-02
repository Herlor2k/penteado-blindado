/* ============ CONFIGURAÇÃO ============ */
const CONFIG = {
  // Link de pagamento usado nos botões de compra. Vazio: o botão avisa que o pagamento ainda não foi liberado.
  checkout: "",
  // Preço enviado ao Pixel. Se mudar o preço na página, mude aqui também.
  preco: 19.9,
  // ID do Meta Pixel. Vazio: o Pixel não é carregado.
  pixel: "",
};

/* ---------- Meta Pixel ---------- */
if (CONFIG.pixel) {
  !(function (f, b, e, v, n, t, s) {
    if (f.fbq) return;
    n = f.fbq = function () {
      n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
    };
    if (!f._fbq) f._fbq = n;
    n.push = n;
    n.loaded = !0;
    n.version = "2.0";
    n.queue = [];
    t = b.createElement(e);
    t.async = !0;
    t.src = v;
    s = b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t, s);
  })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
  fbq.disablePushState = true; // descer até a oferta não conta como nova visita
  fbq("init", CONFIG.pixel);
  fbq("track", "PageView");
}

/* ---------- Links de pagamento ----------
   O clique avisa o Pixel (InitiateCheckout) e só então abre o checkout. */
let saindo = false;
window.addEventListener("pageshow", () => (saindo = false));

function irParaCheckout(e) {
  if (saindo) return e.preventDefault(); // clique repetido
  if (typeof fbq !== "function") return; // sem Pixel, segue o link normal
  fbq("track", "InitiateCheckout", {
    value: CONFIG.preco,
    currency: "BRL",
    content_name: "Penteado Blindado",
    num_items: 1,
  });
  if (e.ctrlKey || e.metaKey || e.shiftKey) return; // abriu em outra aba
  e.preventDefault();
  saindo = true;
  // Tempo curto para o aviso sair antes de trocar de página.
  setTimeout(() => (location.href = CONFIG.checkout), 300);
}

document.querySelectorAll("[data-checkout]").forEach((a) => {
  if (CONFIG.checkout) {
    a.href = CONFIG.checkout;
    a.addEventListener("click", irParaCheckout);
    return;
  }
  a.addEventListener("click", (e) => {
    e.preventDefault();
    if (a.nextElementSibling?.classList.contains("pay-note")) return;
    const note = document.createElement("p");
    note.className = "pay-note";
    note.setAttribute("role", "status");
    note.textContent = "O pagamento ainda não foi liberado. Volte em breve.";
    a.after(note);
  });
});

/* ---------- Espaços de imagem ----------
   Cada .slot procura img/<nome>.webp, depois .png e .jpg.
   Se nenhum existir, aparece o aviso com o nome, a descrição e o tamanho da imagem. */
const ICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="m4 17 5-4.5 3.5 3L16 12l4.5 4.5"/></svg>';

const ICON_VIDEO =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="3"/><path d="m10 9 5 3-5 3z"/></svg>';

function showEmpty(slot) {
  // Depoimento que ainda não existe não aparece para o visitante.
  if (slot.closest("[data-auto]")) return slot.closest("li").remove();
  const nome = slot.dataset.img || slot.dataset.video;
  const n = nome.split("-")[0];
  const ph = document.createElement("div");
  ph.className = "slot-ph";
  ph.innerHTML = `${slot.dataset.video ? ICON_VIDEO : ICON}<b>${slot.dataset.video ? "Vídeo" : "Imagem"} ${n}</b><span></span><small>${nome} · ${slot.dataset.size} px</small>`;
  ph.querySelector("span").textContent = slot.dataset.label;
  slot.append(ph);
}

function loadSlot(slot) {
  if (slot.dataset.video) return showEmpty(slot); // vídeo ainda não enviado
  const exts = ["webp", "png", "jpg"];
  const next = () => {
    const ext = exts.shift();
    if (!ext) return showEmpty(slot);
    const img = new Image();
    img.alt = slot.dataset.alt || "";
    img.decoding = "async";
    img.onload = () => {
      slot.append(img);
      slot.classList.add("ok");
      const auto = slot.closest("[data-auto][hidden]");
      if (auto) {
        // O primeiro depoimento existe: mostra a seção e procura os outros.
        auto.hidden = false;
        auto.querySelectorAll(".slot:not(.ok)").forEach(loadSlot);
      }
    };
    img.onerror = next;
    img.src = `img/${slot.dataset.img}.${ext}`;
  };
  next();
}

/* Faixas dos 10 penteados: duplica os cards para o movimento dar a volta sem emenda.
   A cópia fica escondida para leitores de tela, que leem cada penteado uma vez só. */
document.querySelectorAll(".trilho").forEach((t) =>
  [...t.children].forEach((li) => {
    const c = li.cloneNode(true);
    c.setAttribute("aria-hidden", "true");
    t.append(c);
  })
);

const slots = [...document.querySelectorAll(".slot")];
const slotIO = new IntersectionObserver(
  (entries) =>
    entries.forEach((en) => {
      if (!en.isIntersecting || en.target.dataset.pedida) return;
      // Nas galerias que andam para o lado, carrega todas as fotos juntas.
      const galeria = en.target.closest(".places, .faixas");
      (galeria ? galeria.querySelectorAll(".slot") : [en.target]).forEach((s) => {
        s.dataset.pedida = "1";
        slotIO.unobserve(s);
        loadSlot(s);
      });
    }),
  { rootMargin: "900px" }
);
slots.forEach((s) => {
  const auto = s.closest("[data-auto]");
  // Depoimentos: procura só o primeiro. Os outros vêm depois, se ele existir.
  if (auto) return s === auto.querySelector(".slot") && loadSlot(s);
  // O topo e a peça da divisa carregam na hora. Aba fechada também, porque não entra na tela.
  s.closest(".hero, .chave, [hidden]") ? loadSlot(s) : slotIO.observe(s);
});

/* ---------- Abas ---------- */
const tabs = [...document.querySelectorAll("[role=tab]")];
function openTab(tab, focus) {
  tabs.forEach((t) => {
    const on = t === tab;
    t.setAttribute("aria-selected", on);
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute("aria-controls")).hidden = !on;
  });
  if (focus) tab.focus();
}
tabs.forEach((t, i) => {
  t.addEventListener("click", () => openTab(t));
  t.addEventListener("keydown", (e) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (step) openTab(tabs[(i + step + tabs.length) % tabs.length], true);
  });
});

/* ---------- 1. Tipos de cabelo ---------- */
const FIOS = {
  liso: ["Poucas curvas ao longo do fio. Uma mecha pode escorregar sobre a outra.", "Antes de prender, teste se a mecha desliza."],
  ondulado: ["Curvas em forma de S, mais abertas ou mais fechadas.", "Escolha a onda que vai aparecer e prenda sem esticar."],
  cacheado: ["Espirais de tamanhos variados.", "Separe as mechas pelos espaços que já existem entre os cachos."],
  crespo: ["Curvas bem fechadas ou em zigue-zague.", "Trabalhe em porções pequenas, sem puxar a frente."],
};
function mostraFio(nome) {
  const [olhe, dica] = FIOS[nome];
  document.querySelectorAll("[data-foto]").forEach((f) => (f.hidden = f.dataset.foto !== nome));
  document.querySelector("[data-fio-o]").textContent = olhe;
  document.querySelector("[data-fio-dica]").innerHTML = `<b>Na hora de pentear:</b> ${dica}`;
}
const fioBtns = [...document.querySelectorAll("[data-fio]")];
fioBtns.forEach((b) =>
  b.addEventListener("click", () => {
    fioBtns.forEach((x) => x.setAttribute("aria-pressed", x === b));
    mostraFio(b.dataset.fio);
  })
);

/* ---------- 2. Coque em etapas ---------- */
const passos = [...document.querySelectorAll("[data-passo]")];
const volta = document.querySelector("[data-volta]");
const avanca = document.querySelector("[data-avanca]");
let passo = 0;
function mostraPasso(n) {
  passo = n;
  passos.forEach((p, i) => (p.hidden = i !== n));
  document.querySelector("[data-conta]").textContent = `${n + 1} de ${passos.length}`;
  volta.disabled = n === 0;
  avanca.textContent = n === passos.length - 1 ? "Ver de novo" : "Próxima etapa";
}
volta.addEventListener("click", () => {
  mostraPasso(passo - 1);
  if (volta.disabled) avanca.focus();
});
avanca.addEventListener("click", () => mostraPasso((passo + 1) % passos.length));

/* ---------- 3. Situações (respostas tiradas dos guias) ---------- */
const QUIZ = [
  {
    q: "A cliente virou a cabeça e uma mecha do coque se abriu. O que você faz primeiro?",
    op: ["Passo bastante spray", "Olho se o centro do coque saiu do lugar", "Desmancho e começo de novo"],
    certa: 1,
    porque: "Se o centro ficou firme, só a ponta da mecha soltou. Basta prender essa ponta de novo junto ao elástico.",
  },
  {
    q: "O penteado ficou lindo na foto, mas a cliente diz que está apertado. E agora?",
    op: ["Alivio a pressão antes de continuar", "Digo que logo ela se acostuma", "Tiro mais uma foto"],
    certa: 0,
    porque: "O conforto vem antes da foto. Apoie o peso do cabelo com a mão, solte o que está puxando e prenda de novo.",
  },
  {
    q: "A cliente tem muito cabelo, e a nuca continua úmida. O que você faz?",
    op: ["Aumento o calor do secador", "Prendo assim mesmo", "Separo camadas menores e seco por dentro"],
    certa: 2,
    porque: "Com camadas menores, o ar chega à parte de dentro sem você precisar insistir no calor.",
  },
];
const quizQ = document.querySelector("[data-quiz-q]");
const quizOp = document.querySelector("[data-quiz-op]");
const quizR = document.querySelector("[data-quiz-r]");
function mostraQuiz(n, foco) {
  const item = QUIZ[n];
  document.querySelector("[data-quiz-n]").textContent = `Situação ${n + 1} de ${QUIZ.length}`;
  quizQ.textContent = item.q;
  quizR.replaceChildren();
  quizOp.replaceChildren(
    ...item.op.map((texto, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = texto;
      b.addEventListener("click", () => {
        const acertou = i === item.certa;
        [...quizOp.children].forEach((x, k) => {
          x.disabled = true;
          if (k === item.certa) x.classList.add("certa");
          else if (k === i) x.classList.add("errada");
        });
        const p = document.createElement("p");
        const forte = document.createElement("b");
        forte.textContent = acertou ? "Isso mesmo. " : "Ainda não, e tudo bem. ";
        p.append(forte, item.porque);
        const prox = document.createElement("button");
        prox.type = "button";
        prox.className = "prox";
        prox.textContent = n === QUIZ.length - 1 ? "Recomeçar" : "Próxima situação";
        prox.addEventListener("click", () => mostraQuiz((n + 1) % QUIZ.length, true));
        quizR.replaceChildren(p, prox);
        prox.focus({ preventScroll: true });
      });
      return b;
    })
  );
  if (foco) quizOp.firstElementChild.focus({ preventScroll: true });
}
mostraQuiz(0);

/* ---------- Conta de atendimentos ---------- */
const qtd = document.getElementById("qtd");
const valor = document.getElementById("valor");
const brl = (n) => `R$ ${n.toLocaleString("pt-BR")}`;
function calc() {
  [qtd, valor].forEach((r) =>
    r.style.setProperty("--p", `${((r.value - r.min) / (r.max - r.min)) * 100}%`)
  );
  document.getElementById("qtd-v").textContent = qtd.value;
  document.getElementById("valor-v").textContent = brl(+valor.value);
  document.getElementById("total").textContent = brl(qtd.value * valor.value * 4);
}
[qtd, valor].forEach((r) => r.addEventListener("input", calc));
calc();

/* ---------- Botão fixo no celular ----------
   Aparece depois do topo e some quando outro botão já está na tela. */
const sticky = document.querySelector(".sticky");
const seen = new Set();
const stickyIO = new IntersectionObserver((entries) => {
  entries.forEach((en) => (en.isIntersecting ? seen.add(en.target) : seen.delete(en.target)));
  sticky.classList.toggle("on", seen.size === 0);
});
document.querySelectorAll(".hero, #oferta, main .btn").forEach((el) => stickyIO.observe(el));

/* ---------- Ampliar as páginas do guia ---------- */
const zoom = document.querySelector(".zoom");
document.querySelectorAll("[data-zoom]").forEach((b) =>
  b.addEventListener("click", () => {
    const img = zoom.querySelector("img");
    img.src = b.dataset.zoom;
    img.alt = b.querySelector("img").alt;
    zoom.showModal();
    zoom.querySelector("div").scrollTop = 0;
  })
);
// Fecha no X ou tocando fora da página.
zoom.addEventListener("click", (e) => e.target.closest("img") || zoom.close());

/* ---------- Grampo 3D ----------
   Só baixa depois que a página carregou, quando chega perto da tela.
   Sem placa de vídeo ou com economia de dados, fica a imagem parada.
   O giro é lento e contínuo. Com "reduzir movimento" ligado, ele só não segue o mouse. */
function pode3d() {
  if (navigator.connection?.saveData) return false;
  try {
    const gl = document.createElement("canvas").getContext("webgl2", { failIfMajorPerformanceCaveat: true });
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
    return Boolean(gl);
  } catch {
    return false;
  }
}
function abre3d() {
  if (!pode3d()) return;
  const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const io = new IntersectionObserver(
    (entradas) =>
      entradas.forEach((en) => {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        import(`./3d/${en.target.dataset.cena}.js`)
          .then((m) => m.iniciar(en.target, { calmo }))
          .catch((e) => console.warn("A peça 3D não abriu:", e));
      }),
    { rootMargin: "500px" }
  );
  document.querySelectorAll("[data-cena]").forEach((el) => io.observe(el));
}
document.readyState === "complete" ? abre3d() : addEventListener("load", abre3d, { once: true });
