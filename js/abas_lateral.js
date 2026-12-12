/* Menu de abas na lateral: nome de cada aba, recolher/expandir e altura do cabeçalho (--head-h).
   (saiu do index.html na v7.45 — mesmo código, mesma ordem de carga) */
/* Abas na lateral: põe o nome de cada aba num <span class="tl"> (some no modo recolhido, vira dica ao passar o mouse),
   acompanha a altura do cabeçalho (--head-h) e lembra recolhido/expandido neste navegador. */
(function () {
  "use strict";
  var head = document.querySelector(".app-head"),
    nav = document.querySelector(".app-tabs"),
    KEY = "baselineHuawei.sideMini";
  [].slice.call(nav.querySelectorAll(".app-tab")).forEach(function (b) {
    var txt = "";
    [].slice.call(b.childNodes).forEach(function (n) {
      if (n.nodeType === 3 && n.textContent.trim()) {
        var s = document.createElement("span");
        s.className = "tl";
        s.textContent = n.textContent;
        b.replaceChild(s, n);
        txt += n.textContent;
      }
    });
    if (txt && !b.title) b.title = txt.trim();
  });
  function sync() {
    document.body.style.setProperty("--head-h", head.offsetHeight + "px");
  }
  // recolhe/expande o menu lateral e guarda a escolha
  function setMini(on) {
    document.body.classList.toggle("side-mini", on);
    // largura escolhida na alça só vale com o menu aberto
    if (on) document.body.style.removeProperty("--side-w");
    else if (sideW) document.body.style.setProperty("--side-w", sideW + "px");
    var t = document.getElementById("sideToggle");
    t.querySelector(".sti").textContent = on ? "»" : "«";
    try {
      localStorage.setItem(KEY, on ? "1" : "0");
    } catch (e) {}
    setTimeout(function () {
      window.dispatchEvent(new Event("resize"));
    }, 200); // diagramas (Conexão física etc.) se ajustam
  }
  // largura do menu ajustável: alça na borda direita do menu (arrastar; duplo clique volta ao padrão)
  var WKEY = "baselineHuawei.sideW",
    sideW = 0;
  try {
    sideW = +localStorage.getItem(WKEY) || 0;
  } catch (e) {}
  var grip = document.createElement("div");
  grip.id = "sideGrip";
  grip.title = "Arraste para alargar ou estreitar o menu (duplo clique volta ao padrão)";
  document.body.appendChild(grip);
  grip.addEventListener("mousedown", function (e) {
    e.preventDefault();
    document.body.classList.add("side-drag");
    function move(ev) {
      sideW = Math.max(170, Math.min(420, ev.clientX));
      document.body.style.setProperty("--side-w", sideW + "px");
    }
    function up() {
      document.body.classList.remove("side-drag");
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      try {
        localStorage.setItem(WKEY, sideW);
      } catch (x) {}
      window.dispatchEvent(new Event("resize"));
    }
    document.addEventListener("mousemove", move);
    document.addEventListener("mouseup", up);
  });
  grip.addEventListener("dblclick", function () {
    sideW = 0;
    document.body.style.removeProperty("--side-w");
    try {
      localStorage.removeItem(WKEY);
    } catch (x) {}
    window.dispatchEvent(new Event("resize"));
  });
  var mini = false;
  try {
    mini = localStorage.getItem(KEY) === "1";
  } catch (e) {}
  setMini(mini);
  document.getElementById("sideToggle").addEventListener("click", function () {
    setMini(!document.body.classList.contains("side-mini"));
  });
  sync();
  window.addEventListener("resize", sync);
  if (window.ResizeObserver) new ResizeObserver(sync).observe(head);
})();
