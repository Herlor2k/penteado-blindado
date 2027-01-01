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

function showEmpty(slot) {
  // Depoimento que ainda não existe não aparece para o visitante.
  if (slot.closest("[data-auto]")) return slot.closest("li").remove();
  const n = slot.dataset.img.split("-")[0];
  const ph = document.createElement("div");
  ph.className = "slot-ph";
  ph.innerHTML = `${ICON}<b>Imagem ${n}</b><span></span><small>${slot.dataset.img} · ${slot.dataset.size} px</small>`;
  ph.querySelector("span").textContent = slot.dataset.label;
  slot.append(ph);
}

function loadSlot(slot) {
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

const slots = [...document.querySelectorAll(".slot")];
const slotIO = new IntersectionObserver(
  (entries) =>
    entries.forEach((en) => {
      if (!en.isIntersecting || en.target.dataset.pedida) return;
      // Na galeria que arrasta para o lado, carrega todas as fotos juntas.
      const galeria = en.target.closest(".places");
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

/* ---------- Consulta rápida (demonstração, tirada das páginas de correção do Guia 1) ---------- */
const ANSWERS = [
  [
    "Olhe o centro do coque. Se ele ficou no lugar, o problema é só a ponta da torção.",
    "Confira se o grampo pegou cabelo firme junto ao elástico, e não só a torção.",
    "Com o apoio firme, teste textura apenas na parte interna e repita o giro da cabeça.",
  ],
  [
    "Sustente o peso com a mão. Mais spray não redistribui o peso do comprimento.",
    "Divida o comprimento em duas bases próximas na nuca, cada uma com o seu elástico.",
    "Solte metade por vez e veja se a união desce antes de fechar o desenho.",
  ],
  [
    "Olhe de frente e dos dois perfis para ver quanto da peça aparece.",
    "Diminua o enchimento ou redistribua a camada de cabelo que cobre a estrutura.",
    "Se ainda aparecer, reserve mais cabelo liso na superfície para cobrir.",
  ],
];
const askBtns = [...document.querySelectorAll(".ask button")];
const answerList = document.querySelector("[data-answer]");
askBtns.forEach((b, i) =>
  b.addEventListener("click", () => {
    askBtns.forEach((x) => x.setAttribute("aria-pressed", x === b));
    answerList.replaceChildren(
      ...ANSWERS[i].map((t) => {
        const li = document.createElement("li");
        li.textContent = t;
        return li;
      })
    );
  })
);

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
