// Botão "Instalar app": no Android abre o convite do navegador; no iPhone, que não tem convite, mostra o passo a passo.
const $ = i => document.getElementById(i);
const instalado = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const iphone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const guarda = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v); } catch { return null; } };

if (!instalado()) {
  const caixa = document.createElement("div");
  caixa.className = "box"; caixa.id = "cxinst";
  caixa.innerHTML = '<p>Instale o app para abrir pela tela inicial, em tela cheia e sem internet.</p><button class="pri" data-instalar>Instalar app</button> &nbsp; <button class="link" id="agoranao">Agora não</button>';
  $("tbanner").before(caixa);
  caixa.hidden = guarda("instalar-nao") === "1";
  $("agoranao").onclick = () => { guarda("instalar-nao", "1"); caixa.hidden = true; };

  // também na tela de entrada; em Ajustes o botão já está na página
  const b = document.createElement("button");
  b.className = "link"; b.dataset.instalar = ""; b.textContent = "Instalar app";
  document.querySelector("#porta div")?.append(b);

  const guia = document.createElement("dialog");
  guia.id = "guia";
  guia.innerHTML = `<form method="dialog"><h3>Instalar no celular</h3><ol>${(iphone
    ? ["Abra esta página no Safari.", "Toque no botão Compartilhar, o quadrado com uma seta para cima.", "Role a lista e toque em “Adicionar à Tela de Início”.", "Toque em “Adicionar”. Na primeira vez, entre de novo com o Google."]
    : ["Abra esta página no Chrome.", "Toque no menu de três pontinhos, no canto da tela.", "Toque em “Instalar app” ou “Adicionar à tela inicial”.", "Confirme em “Instalar”."]).map(t => `<li>${t}</li>`).join("")}</ol><button class="pri">Entendi</button></form>`;
  document.body.append(guia);

  document.addEventListener("click", async e => {
    if (!e.target.closest("[data-instalar]")) return;
    const p = window.convite;
    if (!p) { guia.showModal(); return; }
    window.convite = null; // o convite só vale uma vez
    p.prompt();
    await p.userChoice;
  });
  addEventListener("appinstalled", () => document.querySelectorAll("#cxinst,#ajapp,#porta [data-instalar]").forEach(x => x.hidden = true));
} else $("ajapp").hidden = true;
