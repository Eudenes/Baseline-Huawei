/* =====================================================================
   Visual para celular (todas as abas)
   Só age em telas até 820 px. Fica sempre como o ÚLTIMO <style> da página,
   para valer também sobre o CSS que as abas carregadas por JS injetam.
   ===================================================================== */
(function () {
  "use strict";
  // "Ver como no computador": no celular força a página com 1280 px de largura (igual ao PC) e libera o zoom.
  // O "Versão para computador" do Chrome no iPhone não resolve sozinho, porque a página pede width=device-width.
  var PC_KEY = "baselineHuawei.verPC";
  var phone = Math.min(screen.width || 9999, screen.height || 9999) <= 820;
  var verPC = false;
  try {
    verPC = phone && localStorage.getItem(PC_KEY) === "1";
  } catch (e) {}
  // a troca do viewport é feita logo no <head> do index.html (antes de desenhar a página)
  function pcBtn() {
    if (!phone || document.getElementById("verPcBtn")) return;
    var b = document.createElement("button");
    b.type = "button";
    b.id = "verPcBtn";
    b.textContent = verPC ? "📱 Ver como celular" : "🖥 Ver como no computador";
    b.title = verPC ? "Volta ao visual de celular" : "Mostra a página igual ao computador (dá para afastar e aproximar o zoom)";
    b.style.cssText =
      "position:fixed;right:8px;bottom:8px;z-index:9999;font-size:" +
      (verPC ? "34px" : "12px") +
      ";padding:" +
      (verPC ? "14px 24px" : "6px 10px") +
      ";border-radius:16px;border:1px solid #ccc;background:rgba(255,255,255,.92);color:#333;box-shadow:0 1px 4px rgba(0,0,0,.2);opacity:.85";
    b.addEventListener("click", function () {
      try {
        localStorage.setItem(PC_KEY, verPC ? "0" : "1");
      } catch (e) {}
      location.replace(location.pathname + "?vista=" + (verPC ? "cel" : "pc") + Date.now().toString(36));
    }); // navegação nova (o reload manteria o zoom antigo)
    document.body.appendChild(b);
  }
  if (document.body) pcBtn();
  else document.addEventListener("DOMContentLoaded", pcBtn);
  if (verPC) return; // visual de computador: não aplica o CSS de celular

  var CSS = [
    "@media (max-width:820px){",
    "body{font-size:14px}",
    /* cabeçalho compacto e não fixo (no celular ele ocuparia meia tela) */
    ".app-head{position:relative!important}",
    ".app-top{flex-wrap:wrap;gap:8px!important;padding:8px 10px 6px!important}",
    ".app-logo{height:30px!important}",
    ".app-title h1{font-size:15px!important}",
    ".app-title span{display:none}",
    ".app-ne{margin-left:0!important;width:100%;flex-wrap:wrap;gap:6px!important}",
    ".app-ne select{max-width:none!important;flex:1 1 180px;min-width:0;font-size:14px!important;padding:6px!important}",
    /* abas: rolagem lateral com o dedo */
    ".app-tabs{padding:0 6px!important;gap:2px!important;scrollbar-width:none;-webkit-overflow-scrolling:touch;scroll-snap-type:x proximity}",
    ".app-tabs::-webkit-scrollbar{display:none}",
    ".app-tab{padding:9px 11px!important;font-size:12.5px!important;scroll-snap-align:start}",
    "main.app{padding:8px 6px 18px!important}",
    /* grades viram uma coluna; linhas quebram */
    ".pane div,.pane section,.pane form,.pane fieldset,.pane aside{grid-template-columns:minmax(0,1fr)!important;min-width:0}",
    ".pane div:not([class^='se-']):not([class^='mm-']){flex-wrap:wrap}",
    ".pane section,.pane .step,.pane .card,.pane [class*='-card']{padding:12px!important;border-radius:10px}",
    ".pane h2{font-size:16px!important}.pane h3{font-size:15px!important}",
    /* tabelas largas: rolam de lado dentro da própria caixa */
    ".pane table{display:block;overflow-x:auto;-webkit-overflow-scrolling:touch;max-width:100%}",
    ".pane pre{white-space:pre;overflow-x:auto;max-width:100%;font-size:12px!important}",
    /* campos: largura total e 16 px (o iPhone não dá zoom ao tocar) */
    ".pane textarea{width:100%!important;max-width:100%;font-size:16px!important;min-height:140px}",
    ".pane input:not([type=checkbox]):not([type=radio]):not([type=file]):not(.ed),.pane select:not(.ed){font-size:16px!important;max-width:100%}",
    ".pane input[type=file]{max-width:100%;font-size:13px}",
    ".pane button{min-height:36px}",
    ".pane dd,.pane small,.pane code{overflow-wrap:anywhere}",
    "#pane-mml .mm-tree *{white-space:normal!important;min-width:0}",
    ".pane img,.pane canvas{max-width:100%;height:auto}",
    /* janelas e painéis flutuantes */
    "dialog,[role=dialog],.modal,[class*='modal']{max-width:96vw!important;width:auto}",
    "#pane-rs{margin:-8px -6px -18px!important}",
    "#rsFrame{margin:0!important;width:100%!important;height:calc(100vh - 120px)!important}",
    "}",
    "@media (max-width:480px){",
    ".app-tab .tn{display:none}",
    ".pane section,.pane .step{padding:10px!important}",
    "}"
  ].join("\n");

  // página do RAN Sharing (iframe srcdoc, mesma origem): coluna única no celular
  var FRAME_CSS = [
    "@media (max-width:820px){",
    "body{font-size:14px}",
    "header{flex-wrap:wrap!important;gap:6px}",
    ".wrap{flex-direction:column!important;flex-wrap:wrap!important}",
    ".wrap>*{width:100%!important;max-width:100%!important;min-width:0!important;flex:1 1 auto!important;position:static!important;height:auto!important;max-height:none!important}",
    "div,section{grid-template-columns:1fr!important;min-width:0}",
    "table{display:block;overflow-x:auto;max-width:100%}",
    "img,canvas{max-width:100%;height:auto}",
    "input:not([type=checkbox]):not([type=radio]),select,textarea{font-size:16px!important;max-width:100%}",
    "}"
  ].join("\n");
  // aplica o CSS de celular também dentro dos iframes (aba de Relatórios)
  function frames() {
    Array.prototype.forEach.call(document.querySelectorAll("iframe"), function (f) {
      function put() {
        try {
          var d = f.contentDocument;
          if (!d || !d.head || d.getElementById("mob-css")) return;
          var st = d.createElement("style");
          st.id = "mob-css";
          st.textContent = FRAME_CSS;
          d.head.appendChild(st);
        } catch (e) {
          /* outra origem: não dá para mexer */
        }
      }
      if (!f._mob) {
        f._mob = 1;
        f.addEventListener("load", put);
      }
      put();
    });
  }
  setInterval(frames, 1500);

  // põe o CSS de celular por último no <head> (para valer por cima dos estilos injetados pelas abas)
  function add() {
    var st = document.getElementById("mob-css");
    if (st && st === document.head.lastElementChild) return;
    if (st) st.remove();
    st = document.createElement("style");
    st.id = "mob-css";
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  add();
  if (document.readyState !== "complete") window.addEventListener("load", add);
  // se outra aba injetar CSS depois, volta a ficar por último
  try {
    new MutationObserver(function () {
      var l = document.head.lastElementChild;
      if (l && l.id !== "mob-css" && (l.tagName === "STYLE" || l.tagName === "LINK")) add();
    }).observe(document.head, { childList: true });
  } catch (e) {
    /* navegador antigo: fica só com o add() inicial */
  }
})();
