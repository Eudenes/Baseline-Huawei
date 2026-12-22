/* Índice da aba: nas abas compridas (várias telas de altura) mostra, fixa no topo, uma faixa com os blocos da aba.
   Clique vai direto ao bloco; o bloco que está na tela fica marcado. Montado pelos <h2> visíveis; não precisa de cadastro. */
(function () {
  "use strict";
  var PANES = ["ca", "pl", "ph", "doc", "rs4g"], // abas com índice
    MIN_BLOCKS = 3, // menos blocos que isso: não vale a faixa
    cur = null, // { pane, bar, items:[{h, a}] } da aba aberta
    tick = 0;

  function headH() {
    return parseInt(getComputedStyle(document.body).getPropertyValue("--head-h"), 10) || 0;
  }
  // altura fixa no topo da tela (no celular o cabeçalho rola junto)
  function topFix() {
    var hd = document.querySelector(".app-head");
    return hd && getComputedStyle(hd).position === "sticky" ? headH() : 0;
  }
  // nome curto do bloco: número + título, sem o texto cinza e sem o que vem depois do " — "
  function label(h) {
    var c = h.cloneNode(true),
      n = c.querySelector(".n"),
      num = n ? n.textContent.trim() : "";
    [].slice.call(c.querySelectorAll(".n,.mute,.muted,.ir-badge,.ret-site,.alm-site,button,small")).forEach(function (x) {
      x.remove();
    });
    var t = c.textContent.replace(/\s+/g, " ").trim(),
      p = t.split(" — ");
    // "Conexão física — tabela": o nome antes do traço se repete, vale o que vem depois
    if (p.length > 1 && /^(Conexão física|3G)$/.test(p[0]) && p[1].length < 28) t = p[0] === "Conexão física" ? "Tabela" : t;
    else t = p[0];
    t = t.replace(/\s*\(.*$/, ""); // "(NodeB existente)", "(RAN Sharing 4G…" ficam só no título
    return { num: num, text: t };
  }
  function blocks(pane) {
    return [].slice.call(pane.querySelectorAll("h2")).filter(function (h) {
      return h.offsetParent && !h.closest(".r4-hero,dialog,[role=dialog]");
    });
  }
  // monta (ou refaz) a faixa da aba aberta
  function build() {
    var pane = PANES.map(function (t) {
      return document.getElementById("pane-" + t);
    }).filter(function (p) {
      return p && !p.hidden;
    })[0];
    if (!pane) {
      cur = null;
      return;
    }
    var hs = blocks(pane),
      bar = pane.querySelector(":scope > .aba-idx"),
      sig = hs
        .map(function (h) {
          return h.textContent;
        })
        .join("|");
    if (hs.length < MIN_BLOCKS || pane.scrollHeight < window.innerHeight * 1.6) {
      if (bar) bar.remove();
      cur = null;
      return;
    }
    if (bar && cur && cur.bar === bar && cur.sig === sig && cur.items[0].h === hs[0]) return mark();
    if (bar) bar.remove();
    bar = document.createElement("nav");
    bar.className = "aba-idx";
    bar.setAttribute("aria-label", "Blocos desta aba");
    var items = hs.map(function (h) {
      var a = document.createElement("button"),
        l = label(h);
      a.type = "button";
      a.className = "aba-idx-i";
      if (l.num) {
        var b = document.createElement("b");
        b.textContent = l.num;
        a.appendChild(b);
      }
      a.appendChild(document.createTextNode(l.text));
      a.addEventListener("click", function () {
        var y = h.getBoundingClientRect().top + window.scrollY - topFix() - bar.offsetHeight - 18,
          calm = window.matchMedia && matchMedia("(prefers-reduced-motion:reduce)").matches;
        window.scrollTo({ top: Math.max(0, y), behavior: calm ? "auto" : "smooth" });
      });
      bar.appendChild(a);
      return { h: h, a: a };
    });
    pane.insertBefore(bar, pane.firstChild);
    cur = { pane: pane, bar: bar, items: items, sig: sig };
    mark();
  }
  // marca o bloco que está no topo da tela
  function mark() {
    if (!cur) return;
    var y = topFix() + cur.bar.offsetHeight + 40,
      on = cur.items[0],
      end = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    cur.items.forEach(function (it) {
      if (it.h.getBoundingClientRect().top <= y) on = it;
    });
    if (end && window.scrollY > 0) on = cur.items[cur.items.length - 1];
    if (cur.on === on) return;
    cur.on = on;
    cur.items.forEach(function (it) {
      if (it === on) it.a.setAttribute("aria-current", "true");
      else it.a.removeAttribute("aria-current");
    });
    // mantém o item marcado visível quando a faixa rola de lado
    cur.bar.scrollLeft = on.a.offsetLeft - cur.bar.clientWidth / 2 + on.a.offsetWidth / 2;
  }
  function soon() {
    clearTimeout(tick);
    tick = setTimeout(build, 200);
  }
  window.addEventListener("scroll", mark, { passive: true });
  window.addEventListener("resize", soon);
  // trocou de aba (atributo hidden) ou a aba ganhou/perdeu blocos: refaz
  if (window.MutationObserver) {
    var mo = new MutationObserver(function (L) {
      for (var i = 0; i < L.length; i++)
        if (!cur || !cur.bar.contains(L[i].target)) {
          soon();
          return;
        }
    });
    PANES.forEach(function (t) {
      var p = document.getElementById("pane-" + t);
      if (p) mo.observe(p, { attributes: true, attributeFilter: ["hidden"], childList: true, subtree: true });
    });
    var w = document.getElementById("work");
    if (w) mo.observe(w, { attributes: true, attributeFilter: ["class"] });
  }
})();
