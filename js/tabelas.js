/* ===== Tabelas padrão (todas as abas) =====
   REGRA: toda tabela de dados das abas ganha sozinha o mesmo conjunto de recursos da tabela de Placas & Células:
   - ▾ no cabeçalho: ordenar A→Z / Z→A e filtrar por valores (com pesquisa), igual ao filtro estilo Excel;
   - caixa "Pesquisar na tabela" + contador de linhas + "Copiar tabela" (TSV para o Excel) nas tabelas com 6+ linhas;
   - largura das colunas: arraste a borda direita do título (duplo clique volta ao automático) — fica salva neste PC;
   - área da tabela redimensionável pelo canto ↘ (para baixo e para os lados); cabeçalho fixo ao rolar.
   Ordenar/filtrar só mexe na tela (as linhas guardam os data-* de origem), e é reaplicado quando a aba redesenha a tabela.
   Ficam de fora: tabelas que já têm o seu próprio (Placas & Células `.grid-host`, alarmes `.at` da aba 2),
   janelas (role="dialog") e qualquer tabela com data-tbx="off". */
(function () {
  "use strict";
  var LSW = "baselineHuawei.tbxLarguras.v1";
  var ST = {},
    W = loadW(),
    seq = 0,
    menuEl = null;

  // larguras de coluna salvas neste PC
  function loadW() {
    try {
      return JSON.parse(localStorage.getItem(LSW) || "{}") || {};
    } catch (e) {
      return {};
    }
  }
  function saveW() {
    try {
      localStorage.setItem(LSW, JSON.stringify(W));
    } catch (e) {}
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }

  // ---------- CSS (mesmo visual do filtro das Placas: .xt-menu, .xt-act, .xt-q, .xt-list…)
  var css = document.createElement("style");
  var I = "!important";
  css.textContent = [
    "table.tbx-on th.tbx-b{padding-right:24px" + I + "}",
    "table.tbx-on.tbx-sticky > thead > tr > th{position:sticky;top:0;z-index:2}",
    "table.tbx-on th > button.tbx-btn{all:unset;box-sizing:border-box" +
      I +
      ";position:absolute" +
      I +
      ";right:3px" +
      I +
      ";top:50%" +
      I +
      ";transform:translateY(-50%)" +
      I +
      ";border:1px solid var(--c-border)" +
      I +
      ";background:var(--c-surface)" +
      I +
      ";color:var(--c-muted)" +
      I +
      ";border-radius:4px" +
      I +
      ";font:400 11px/1 var(--font)" +
      I +
      ";padding:3px 4px" +
      I +
      ";cursor:pointer" +
      I +
      ";min-width:17px" +
      I +
      ";text-align:center" +
      I +
      ";box-shadow:none" +
      I +
      ";margin:0" +
      I +
      ";height:auto" +
      I +
      ";width:auto" +
      I +
      "}",
    "table.tbx-on th > button.tbx-btn::before{content:'▾'}",
    "table.tbx-on th > button.tbx-btn.on::before{content:'▼'}",
    "table.tbx-on th > button.tbx-btn.up::before{content:'▲'}",
    "table.tbx-on th > button.tbx-btn.dn::before{content:'▼'}",
    "table.tbx-on th > button.tbx-btn:hover{border-color:var(--c-accent)" + I + ";color:var(--c-accent)" + I + "}",
    "table.tbx-on th > button.tbx-btn.on,table.tbx-on th > button.tbx-btn.up,table.tbx-on th > button.tbx-btn.dn{background:var(--c-accent)" +
      I +
      ";color:#fff" +
      I +
      ";border-color:var(--c-accent)" +
      I +
      "}",
    "table.tbx-on th > .tbx-rz{position:absolute;top:0;right:-3px;width:7px;height:100%;cursor:col-resize;z-index:3}",
    "table.tbx-on th > .tbx-rz:hover,table.tbx-on th > .tbx-rz.drag{background:rgba(199,0,11,.35)}",
    "tr.tbx-hide{display:none" + I + "}",
    ".tbx-wrap{overflow:auto;max-width:100%}",
    ".tbx-rsz{resize:both;overflow:auto}",
    ".tbx-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:4px 0 6px}",
    ".tbx-bar input{flex:0 1 260px;min-width:150px;padding:5px 9px;border:1px solid var(--c-border);border-radius:6px;background:var(--c-surface);color:var(--c-text);font:12.5px var(--font);margin:0}",
    ".tbx-bar input:focus{outline:none;border-color:var(--c-accent);box-shadow:0 0 0 2px rgba(199,0,11,.15)}",
    ".tbx-bar .tbx-n{font-size:12px;color:var(--c-muted)}",
    ".tbx-bar .tbx-clr{font-size:12px;padding:3px 9px}",
    "table.tbx-fix > tbody > tr > *,table.tbx-fix th[data-tbxc]{overflow:hidden;text-overflow:ellipsis}"
  ].join("\n");
  document.head.appendChild(css);
  var dyn = document.createElement("style");
  dyn.id = "tbxWidths";
  document.head.appendChild(dyn);

  // ---------- estrutura da tabela
  function headRows(t) {
    if (t.tHead && t.tHead.rows.length) return [].slice.call(t.tHead.rows);
    var r = t.rows[0];
    return r &&
      r.cells.length &&
      [].every.call(r.cells, function (c) {
        return c.tagName === "TH";
      })
      ? [r]
      : [];
  }
  // colunas finais do cabeçalho (vale para cabeçalho em 2 linhas com colspan/rowspan): leaf[i] = th da coluna i
  function headMap(hrs) {
    var occ = [],
      leaf = [],
      n = 0;
    hrs.forEach(function (tr, ri) {
      occ[ri] = occ[ri] || [];
      var c = 0;
      [].forEach.call(tr.cells, function (th) {
        while (occ[ri][c]) c++;
        var cs = th.colSpan || 1,
          rs = th.rowSpan || 1;
        for (var a = 0; a < rs; a++) {
          occ[ri + a] = occ[ri + a] || [];
          for (var b = 0; b < cs; b++) occ[ri + a][c + b] = 1;
        }
        if (cs === 1 && ri + rs >= hrs.length) leaf[c] = th;
        c += cs;
        n = Math.max(n, c);
      });
    });
    return { leaf: leaf, n: n };
  }
  // linhas de dados (todas as tbody, menos as de cabeçalho)
  function bodyRows(t, hrs) {
    var out = [];
    [].forEach.call(t.tBodies, function (tb) {
      [].forEach.call(tb.rows, function (r) {
        if (hrs.indexOf(r) === -1) out.push(r);
      });
    });
    return out;
  }
  function isData(r) {
    return !(r.cells.length === 1 && r.cells[0].colSpan > 1);
  }
  // esta tabela ganha o padrão? (dentro de uma aba, com cabeçalho, fora de janelas e das tabelas que têm o seu próprio)
  function eligible(t) {
    if (t._tbxSkip) return false;
    if (t.classList.contains("at") || t.closest("[role=dialog],[data-tbx=off],.xt-menu")) return false;
    if (!t.closest(".pane") || !t.tBodies.length) return false;
    return headRows(t).length > 0;
  }
  // id da coluna para a largura salva: nome do título (+ #n se repetido) — sobrevive a reordenar colunas
  function colIds(leaf) {
    var seen = {};
    return leaf.map(function (th) {
      var n =
        hdrText(th)
          .replace(/\(\d+\/\d+\)|\d+ c[ée]l[^·]*/g, "")
          .trim() || "?";
      seen[n] = (seen[n] || 0) + 1;
      return seen[n] > 1 ? n + "#" + seen[n] : n;
    });
  }
  // alça de largura na borda direita do título (arrastar = largura; duplo clique = automática)
  function addRz(t, th, ci) {
    if (th.querySelector(":scope > .tbx-rz")) return;
    var h = document.createElement("span");
    h.className = "tbx-rz";
    h.title = "Arraste para mudar a largura · duplo clique = automática";
    h.addEventListener("mousedown", function (e) {
      startResize(t, th, ci, e);
    });
    h.addEventListener("click", function (e) {
      e.stopPropagation();
    });
    h.addEventListener("dblclick", function (e) {
      e.stopPropagation();
      var gg = t._tbx;
      if (W[gg.wk]) {
        delete W[gg.wk][gg.cid[ci]];
        if (!Object.keys(W[gg.wk]).length) delete W[gg.wk];
        saveW();
        paintWidths();
      }
    });
    th.appendChild(h);
  }
  function spans(r) {
    return [].some.call(r.cells, function (c) {
      return c.colSpan > 1 || c.rowSpan > 1;
    });
  }
  // texto do título sem os botões/controles
  function hdrText(th) {
    var c = th.cloneNode(true);
    [].forEach.call(c.querySelectorAll(".tbx-btn,.tbx-rz,.xt-btn,input,button,select"), function (x) {
      x.remove();
    });
    return c.textContent.replace(/\s+/g, " ").trim();
  }
  // chave estável da tabela (aba + id/classe + títulos) — o estado volta quando a aba redesenha
  function keyOf(t, hrs) {
    var pane = t.closest(".pane"),
      pid = pane ? pane.id : "";
    // tabela com id = identidade fixa; sem id = classe + os 4 primeiros títulos sem números (títulos com contadores mudam a cada edição)
    var sig = t.id
      ? ""
      : [].slice
          .call(hrs[0].cells, 0, 4)
          .map(function (c) {
            return hdrText(c).replace(/[\d.,]+/g, "");
          })
          .join("|")
          .slice(0, 160);
    return (
      pid +
      "#" +
      (t.id ||
        t.className
          .replace(/\btbx-\S+/g, "")
          .trim()
          .split(/\s+/)[0] ||
        "t") +
      "#" +
      sig
    );
  }
  // valor de uma célula para ordenar/filtrar (texto, campo, seleção ou ✓)
  function cellVal(td) {
    if (!td) return "";
    var s = td.querySelector("select");
    if (s) return s.options[s.selectedIndex] ? s.options[s.selectedIndex].text.trim() : "";
    var i = td.querySelector("input:not([type=checkbox]):not([type=radio]),textarea");
    if (i) return String(i.value || "").trim();
    var cb = td.querySelector("input[type=checkbox]");
    var tx = td.textContent.replace(/\s+/g, " ").trim();
    if (cb && !tx) return cb.checked ? "✓" : "–";
    return tx;
  }
  // compara dois valores (números como número, vazios no fim)
  function cmp(x, y) {
    var nx = Number(String(x).replace(",", ".")),
      ny = Number(String(y).replace(",", "."));
    if (x !== "" && y !== "" && !isNaN(nx) && !isNaN(ny)) return nx - ny;
    if (x === "" && y !== "") return 1;
    if (y === "" && x !== "") return -1;
    return String(x).localeCompare(String(y), "pt-BR", { numeric: true, sensitivity: "base" });
  }
  function state(k) {
    return ST[k] || (ST[k] = { sort: -1, dir: 1, f: {}, q: "" });
  }

  // ---------- aplicar ordenação + filtros (só na tela)
  function apply(t) {
    var g = t._tbx;
    if (!g) return;
    var st = state(g.k),
      rows = bodyRows(t, g.hrs);
    rows.forEach(function (r) {
      if (r._tbxI == null) r._tbxI = g.n++;
    });
    var q = g.qOk ? st.q.toLowerCase() : "",
      shown = 0,
      total = 0;
    rows.forEach(function (r) {
      if (!isData(r)) return;
      total++;
      var ok = true;
      if (g.clean)
        for (var c in st.f) {
          if (st.f[c].indexOf(cellVal(r.cells[+c])) === -1) {
            ok = false;
            break;
          }
        }
      if (ok && q) {
        var tx = (
          r.textContent +
          " " +
          [].map
            .call(r.querySelectorAll("input,select,textarea"), function (i) {
              return i.value;
            })
            .join(" ")
        ).toLowerCase();
        ok = tx.indexOf(q) !== -1;
      }
      r.classList.toggle("tbx-hide", !ok);
      if (ok) shown++;
    });
    if (g.clean) {
      [].forEach.call(t.tBodies, function (tb) {
        var rs = [].filter.call(tb.rows, function (r) {
          return g.hrs.indexOf(r) === -1;
        });
        if (rs.length < 2) return;
        var ord = rs.slice().sort(function (a, b) {
          if (st.sort >= 0) {
            var d = cmp(cellVal(a.cells[st.sort]), cellVal(b.cells[st.sort])) * st.dir;
            if (d) return d;
          }
          return a._tbxI - b._tbxI;
        });
        if (
          ord.some(function (r, i) {
            return r !== rs[i];
          })
        )
          ord.forEach(function (r) {
            tb.appendChild(r);
          });
      });
      g.leaf.forEach(function (th, i) {
        var b = th && th.querySelector(":scope > .tbx-btn");
        if (!b) return;
        b.classList.toggle("on", !!st.f[i]);
        b.classList.toggle("up", st.sort === i && st.dir > 0);
        b.classList.toggle("dn", st.sort === i && st.dir < 0);
      });
    }
    if (g.bar) {
      var act = st.q || Object.keys(st.f).length || st.sort >= 0;
      g.bar.querySelector(".tbx-n").textContent = (shown === total ? total : shown + " de " + total) + " linha" + (total === 1 ? "" : "s");
      g.bar.querySelector(".tbx-clr").hidden = !act;
      var inp = g.bar.querySelector("input");
      if (inp.value !== st.q && document.activeElement !== inp) inp.value = st.q;
    }
    if (g.mo) g.mo.takeRecords();
  }

  // ---------- larguras de coluna (salvas neste PC)
  function paintWidths() {
    var out = [];
    document.querySelectorAll("table[data-tbxk]").forEach(function (t) {
      var g = t._tbx,
        w = g && W[g.wk],
        fix = false;
      if (w) {
        var id = t.getAttribute("data-tbxk");
        g.leaf.forEach(function (th, ci) {
          var px = w[g.cid[ci]];
          if (!px) return;
          fix = true;
          var d = "{width:" + px + "px!important;min-width:" + px + "px!important;max-width:" + px + "px!important}";
          out.push(
            'table[data-tbxk="' +
              id +
              '"] > tbody > tr > *:nth-child(' +
              (+ci + 1) +
              '),table[data-tbxk="' +
              id +
              '"] th[data-tbxc="' +
              ci +
              '"]' +
              d
          );
        });
      }
      t.classList.toggle("tbx-fix", fix);
    });
    dyn.textContent = out.join("\n");
  }
  // arrasta a borda do título para mudar a largura da coluna
  function startResize(t, th, ci, e) {
    e.preventDefault();
    e.stopPropagation();
    var g = t._tbx,
      x0 = e.clientX,
      w0 = th.getBoundingClientRect().width,
      h = e.target;
    h.classList.add("drag");
    function mv(ev) {
      var w = Math.max(28, Math.round(w0 + ev.clientX - x0));
      (W[g.wk] = W[g.wk] || {})[g.cid[ci]] = w;
      paintWidths();
    }
    function up() {
      h.classList.remove("drag");
      document.removeEventListener("mousemove", mv);
      document.removeEventListener("mouseup", up);
      saveW();
    }
    document.addEventListener("mousemove", mv);
    document.addEventListener("mouseup", up);
  }

  // ---------- menu ▾ (mesmo do filtro das Placas)
  function closeMenu() {
    if (menuEl) {
      menuEl.remove();
      menuEl = null;
    }
  }
  document.addEventListener("mousedown", function (e) {
    if (menuEl && !menuEl.contains(e.target) && !e.target.closest(".tbx-btn")) closeMenu();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeMenu();
  });
  window.addEventListener("resize", closeMenu);
  // abre o menu ▾ da coluna (mesmo visual do filtro das Placas)
  function openMenu(t, btn, ci) {
    closeMenu();
    var g = t._tbx,
      st = state(g.k),
      name = hdrText(g.leaf[ci]) || "Coluna " + (ci + 1);
    var pool = bodyRows(t, g.hrs)
      .filter(isData)
      .filter(function (r) {
        for (var c in st.f) {
          if (+c === ci) continue;
          if (st.f[c].indexOf(cellVal(r.cells[+c])) === -1) return false;
        }
        return true;
      });
    var seen = {},
      vals = [];
    pool.forEach(function (r) {
      var v = cellVal(r.cells[ci]);
      if (!seen.hasOwnProperty(v)) {
        seen[v] = 1;
        vals.push(v);
      }
    });
    vals.sort(function (a, b) {
      return a === "" ? 1 : b === "" ? -1 : cmp(a, b);
    });
    var cur = st.f[ci];
    var m = document.createElement("div");
    m.className = "xt-menu";
    m.innerHTML =
      '<div class="xt-h">' +
      esc(name) +
      "</div>" +
      '<button type="button" class="xt-act" data-s="1">▲ Ordenar A→Z / menor→maior</button>' +
      '<button type="button" class="xt-act" data-s="-1">▼ Ordenar Z→A / maior→menor</button>' +
      (st.sort === ci ? '<button type="button" class="xt-act" data-s="0">✕ Remover ordenação</button>' : "") +
      '<button type="button" class="xt-act" data-clr="1"' +
      (cur ? "" : " disabled") +
      ">✕ Limpar filtro desta coluna</button>" +
      '<input type="search" class="xt-q" placeholder="Pesquisar">' +
      '<label class="xt-all"><input type="checkbox" checked> (Selecionar tudo)</label>' +
      '<div class="xt-list">' +
      vals
        .map(function (v) {
          var on = !cur || cur.indexOf(v) !== -1;
          return (
            '<label data-v="' +
            esc(v.toLowerCase()) +
            '"><input type="checkbox" value="' +
            esc(v) +
            '"' +
            (on ? " checked" : "") +
            "> " +
            (v === "" ? "<em>(Vazias)</em>" : esc(v)) +
            "</label>"
          );
        })
        .join("") +
      "</div>" +
      '<div class="xt-foot"><button type="button" class="primary xt-ok">OK</button><button type="button" class="ghost xt-cancel">Cancelar</button></div>';
    document.body.appendChild(m);
    menuEl = m;
    var r = btn.getBoundingClientRect();
    m.style.left = Math.max(8, Math.min(r.left + scrollX, scrollX + document.documentElement.clientWidth - m.offsetWidth - 8)) + "px";
    m.style.top = r.bottom + scrollY + 4 + "px";
    var boxes = function () {
      return [].slice.call(m.querySelectorAll(".xt-list input"));
    };
    var visible = function () {
      return boxes().filter(function (b) {
        return b.parentNode.style.display !== "none";
      });
    };
    var all = m.querySelector(".xt-all input");
    var sync = function () {
      var v = visible();
      all.checked =
        v.length > 0 &&
        v.every(function (b) {
          return b.checked;
        });
      all.indeterminate =
        !all.checked &&
        v.some(function (b) {
          return b.checked;
        });
    };
    sync();
    all.addEventListener("change", function () {
      visible().forEach(function (b) {
        b.checked = all.checked;
      });
      sync();
    });
    m.querySelector(".xt-list").addEventListener("change", sync);
    var q = m.querySelector(".xt-q");
    q.addEventListener("input", function () {
      var s = q.value.trim().toLowerCase();
      m.querySelectorAll(".xt-list label").forEach(function (l) {
        l.style.display = !s || l.getAttribute("data-v").indexOf(s) !== -1 ? "" : "none";
      });
      if (s)
        boxes().forEach(function (b) {
          b.checked = b.parentNode.style.display !== "none";
        });
      sync();
    });
    q.focus();
    m.querySelectorAll(".xt-act[data-s]").forEach(function (b) {
      b.addEventListener("click", function () {
        var s = +b.getAttribute("data-s");
        st.sort = s ? ci : -1;
        st.dir = s || 1;
        closeMenu();
        applyKey(g.k);
      });
    });
    m.querySelector("[data-clr]").addEventListener("click", function () {
      delete st.f[ci];
      closeMenu();
      applyKey(g.k);
    });
    m.querySelector(".xt-cancel").addEventListener("click", closeMenu);
    m.querySelector(".xt-ok").addEventListener("click", function () {
      var sel = boxes()
        .filter(function (b) {
          return b.checked;
        })
        .map(function (b) {
          return b.value;
        });
      if (sel.length === vals.length) delete st.f[ci];
      else st.f[ci] = sel;
      closeMenu();
      applyKey(g.k);
    });
    q.addEventListener("keydown", function (e) {
      if (e.key === "Enter") m.querySelector(".xt-ok").click();
    });
  }
  function applyKey(k) {
    document.querySelectorAll("table.tbx-on").forEach(function (t) {
      if (t._tbx && t._tbx.k === k) apply(t);
    });
  }

  // ---------- área rolável + barra de pesquisa
  function scroller(t) {
    var p = t.parentElement;
    for (var i = 0; i < 2 && p && !p.classList.contains("pane"); i++) {
      var cs = getComputedStyle(p);
      if (/auto|scroll/.test(cs.overflowX + " " + cs.overflowY)) return p;
      if (p.children.length > 1) break;
      p = p.parentElement;
    }
    return null;
  }
  // o card já tem pesquisa própria (ex.: ENG-SI, Placas): não põe uma segunda
  function ownSearch(sc) {
    var box = sc.closest("section,.card,.ph-card") || sc.parentElement;
    return [].some.call(box.querySelectorAll("input"), function (i) {
      return !i.closest(".tbx-bar,table") && /buscar|pesquis|filtrar/i.test(i.placeholder || "");
    });
  }
  // barra "Pesquisar na tabela" acima da tabela (reaproveita se já existe)
  function makeBar(t, g, sc) {
    var host = sc || t;
    var prev = host.previousElementSibling;
    if (prev && prev.classList.contains("tbx-bar")) {
      g.bar = prev;
      return;
    }
    var b = document.createElement("div");
    b.className = "tbx-bar";
    b.innerHTML =
      '<input type="search" placeholder="🔍 Pesquisar na tabela" aria-label="Pesquisar na tabela"><span class="tbx-n"></span>' +
      '<button type="button" class="ghost sm tbx-clr" hidden title="Tira pesquisa, filtros e ordenação desta tabela">✕ Limpar filtros</button>' +
      '<button type="button" class="ghost sm tbx-cp" title="Copia as linhas visíveis (com o cabeçalho) para colar no Excel">⧉ Copiar tabela</button>';
    host.parentNode.insertBefore(b, host);
    g.bar = b;
  }
  // liga a pesquisa, o Limpar filtros e o Copiar tabela da barra
  function bindBar(g) {
    if (g.bar._tbxBound) return;
    g.bar._tbxBound = 1;
    var k = g.k,
      inp = g.bar.querySelector("input"),
      tm;
    inp.addEventListener("input", function () {
      clearTimeout(tm);
      tm = setTimeout(function () {
        state(k).q = inp.value.trim();
        applyKey(k);
      }, 120);
    });
    g.bar.querySelector(".tbx-clr").addEventListener("click", function () {
      ST[k] = null;
      inp.value = "";
      applyKey(k);
    });
    g.bar.querySelector(".tbx-cp").addEventListener("click", function () {
      var btn = this,
        t = null;
      document.querySelectorAll("table.tbx-on").forEach(function (x) {
        if (!t && x._tbx && x._tbx.k === k && x.offsetParent) t = x;
      });
      if (!t) return;
      var g2 = t._tbx,
        line = function (cells) {
          return [].map
            .call(cells, function (c) {
              return cellVal(c).replace(/\t|\n/g, " ");
            })
            .join("\t");
        };
      var txt = [
        g2.clean
          ? g2.leaf
              .map(function (th) {
                return hdrText(th);
              })
              .join("\t")
          : line(g2.hrs[g2.hrs.length - 1].cells)
      ]
        .concat(
          bodyRows(t, g2.hrs)
            .filter(function (r) {
              return isData(r) && !r.classList.contains("tbx-hide");
            })
            .map(function (r) {
              return line(r.cells);
            })
        )
        .join("\n");
      var done = function () {
        var o = btn.textContent;
        btn.textContent = "✓ Copiado";
        setTimeout(function () {
          btn.textContent = o;
        }, 1500);
      };
      if (navigator.clipboard && navigator.clipboard.writeText)
        navigator.clipboard.writeText(txt).then(done, function () {
          fallback(txt);
          done();
        });
      else {
        fallback(txt);
        done();
      }
    });
  }

  // plano B para copiar (textarea + execCommand)
  function fallback(txt) {
    var ta = document.createElement("textarea");
    ta.value = txt;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
    } catch (e) {}
    ta.remove();
  }

  // ---------- ligar uma tabela
  // tabelas de Placas & Células (.grid-host) já têm ordenar/filtrar/arrastar: aqui só ganham a largura das colunas
  function enhanceGrid(t) {
    var hrs = headRows(t),
      leaf = [].slice.call(hrs[hrs.length - 1].cells),
      host = t.closest(".grid-host");
    var wk = (t.closest(".pane") || {}).id + "#grid#" + (host.id || "g");
    if (t._tbx && t._tbx.leaf[0] === leaf[0] && leaf[0].querySelector(".tbx-rz")) return;
    t._tbx = { k: wk, wk: wk, grid: true, hrs: hrs, leaf: leaf, cid: colIds(leaf), n: 0 };
    t.classList.add("tbx-on");
    if (!t.getAttribute("data-tbxk")) t.setAttribute("data-tbxk", "t" + ++seq);
    leaf.forEach(function (th, ci) {
      th.setAttribute("data-tbxc", ci);
      if (getComputedStyle(th).position === "static") th.style.position = "relative";
      addRz(t, th, ci);
    });
    paintWidths();
  }
  // liga uma tabela: ▾ nos títulos, alças de largura, área redimensionável, barra de pesquisa e observador de mudanças
  function enhance(t) {
    if (t.closest(".grid-host")) return enhanceGrid(t);
    var hrs = headRows(t),
      rows = bodyRows(t, hrs),
      data = rows.filter(isData),
      k = keyOf(t, hrs);
    if (!data.length) return; // sem linhas ainda: liga quando os dados chegarem
    var hm = headMap(hrs);
    var clean =
      hm.n > 0 &&
      data.every(function (r) {
        return !spans(r) && r.cells.length === hm.n;
      }) &&
      hm.leaf.length === hm.n &&
      hm.leaf.every(Boolean);
    var qOk = !data.some(function (r) {
      return [].some.call(r.cells, function (c) {
        return c.rowSpan > 1;
      });
    });
    var old = t._tbx;
    if (
      old &&
      old.k === k &&
      old.clean === clean &&
      (!clean ||
        hm.leaf.every(function (th) {
          return th.classList.contains("tbx-th");
        }))
    ) {
      apply(t);
      return;
    }
    if (!clean)
      [].forEach.call(t.querySelectorAll(".tbx-btn,.tbx-rz"), function (x) {
        x.remove();
      });
    var g = (t._tbx = {
      k: k,
      wk:
        k.replace(/#[^#]*$/, "") +
        "#" +
        colIds(hm.leaf)
          .slice(0, 6)
          .join("|")
          .replace(/[\d.,]+/g, ""),
      cid: colIds(hm.leaf),
      n: old ? old.n : 0,
      clean: clean,
      qOk: qOk,
      hrs: hrs,
      leaf: hm.leaf,
      bar: null,
      mo: old && old.mo
    });
    t.classList.add("tbx-on");
    if (!t.getAttribute("data-tbxk")) t.setAttribute("data-tbxk", "t" + ++seq);
    if (hrs.length === 1 && t.tHead) {
      var th0 = hrs[0].cells[0],
        cs0 = th0 && getComputedStyle(th0);
      if (cs0 && cs0.position !== "sticky" && cs0.backgroundColor !== "rgba(0, 0, 0, 0)") t.classList.add("tbx-sticky");
    }
    if (clean)
      hm.leaf.forEach(function (th, ci) {
        th.classList.add("tbx-th");
        th.setAttribute("data-tbxc", ci);
        if (getComputedStyle(th).position === "static") th.style.position = "relative";
        var own = th.querySelector("input,button:not(.tbx-btn),select,textarea"); // título com controles próprios (ex.: RMV/ADD da matriz): sem ▾
        if (hdrText(th) && !own && !th.querySelector(":scope > .tbx-btn")) {
          var b = document.createElement("button");
          b.type = "button";
          b.className = "tbx-btn";
          b.title = "Ordenar / filtrar";
          b.addEventListener("click", function (e) {
            e.preventDefault();
            e.stopPropagation();
            openMenu(t, b, ci);
          });
          b.addEventListener("mousedown", function (e) {
            e.stopPropagation();
          });
          th.appendChild(b);
          th.classList.add("tbx-b");
        }
        addRz(t, th, ci);
      });
    // área rolável redimensionável pelo canto (igual às tabelas de Placas)
    var sc = scroller(t);
    if (!sc) {
      var wrap = document.createElement("div");
      wrap.className = "tbx-wrap";
      t.parentNode.insertBefore(wrap, t);
      wrap.appendChild(t);
      sc = wrap;
    }
    if (getComputedStyle(sc).resize === "none") {
      sc.classList.add("tbx-rsz");
      if (!sc.title) sc.title = "↘ Arraste o canto inferior direito para aumentar a área";
    }
    if (qOk && data.length >= 6 && !ownSearch(sc)) {
      makeBar(t, g, sc);
      bindBar(g);
    }
    if (!g.mo) {
      g.mo = new MutationObserver(function () {
        clearTimeout(t._tbxT);
        t._tbxT = setTimeout(function () {
          if (t.isConnected) enhance(t);
        }, 60);
      });
      g.mo.observe(t, { childList: true, subtree: true });
    }
    apply(t);
    paintWidths();
  }

  // procura tabelas novas nas abas e liga as que ainda não têm o padrão
  function scan() {
    document.querySelectorAll(".pane table").forEach(function (t) {
      try {
        if (eligible(t)) enhance(t);
      } catch (e) {
        t._tbxSkip = true;
        if (window.console) console.warn("tabelas.js", e);
      }
    });
  }
  var pend = null;
  function later() {
    if (pend) return;
    pend = setTimeout(function () {
      pend = null;
      scan();
    }, 150);
  }
  new MutationObserver(function (ms) {
    for (var i = 0; i < ms.length; i++) {
      var a = ms[i].addedNodes;
      for (var j = 0; j < a.length; j++) {
        var n = a[j];
        if (n.nodeType === 1 && (n.tagName === "TABLE" || (n.querySelector && n.querySelector("table")))) {
          later();
          return;
        }
      }
    }
  }).observe(document.body, { childList: true, subtree: true });
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", scan);
  else scan();
  setInterval(scan, 3000);
  window.TABELAS = { scan: scan, _t: { ST: ST, W: W, keyOf: keyOf, cellVal: cellVal } };
})();
