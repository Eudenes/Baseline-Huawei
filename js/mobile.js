/* =====================================================================
   Visual para celular (todas as abas)
   Só age em telas até 820 px. Fica sempre como o ÚLTIMO <style> da página,
   para valer também sobre o CSS que as abas carregadas por JS injetam.
   ===================================================================== */
(function () {
  "use strict";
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
    ".pane div,.pane section,.pane form,.pane fieldset,.pane aside{grid-template-columns:1fr!important;min-width:0}",
    ".pane div{flex-wrap:wrap}",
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
  function frames() {
    Array.prototype.forEach.call(document.querySelectorAll("iframe"), function (f) {
      function put() {
        try {
          var d = f.contentDocument; if (!d || !d.head || d.getElementById("mob-css")) return;
          var st = d.createElement("style"); st.id = "mob-css"; st.textContent = FRAME_CSS; d.head.appendChild(st);
        } catch (e) { /* outra origem: não dá para mexer */ }
      }
      if (!f._mob) { f._mob = 1; f.addEventListener("load", put); }
      put();
    });
  }
  setInterval(frames, 1500);

  function add() {
    var st = document.getElementById("mob-css");
    if (st && st === document.head.lastElementChild) return;
    if (st) st.remove();
    st = document.createElement("style"); st.id = "mob-css"; st.textContent = CSS;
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
  } catch (e) { /* navegador antigo: fica só com o add() inicial */ }
})();
