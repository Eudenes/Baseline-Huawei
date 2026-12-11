/* Aba 16 · Comandos MML — editor de comandos no estilo do Command Editor do MAE.
   Base de comandos extraída do software RAN20 da BTS (tools/mml_extract.py → data/mml/<ne>/index.json + help/<id>.json):
   autocomplete, parâmetros obrigatórios/opcionais, campos condicionais (child_select), listas, switches (fieldarray),
   faixas validadas, avisos de risco do MAE e ajuda de cada comando. Monta o script, consulta (LST/DSP) pelo MAE e
   executa no site com o ▶ Executar no site (js/mae_exec.js, campo mmlScript). Exporta window.MML. */
(function () {
  "use strict";
  var $ = function (id) {
    return document.getElementById(id);
  };
  var pane = $("pane-mml");
  if (!pane) return;
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // Bases disponíveis (pasta data/mml/<id>). Nova base (COMM, RNC…) = nova linha aqui.
  var BASES = [
    { id: "enodeb", name: "eNodeB · LTE (site)" },
    { id: "nodeb", name: "NodeB · 3G (site)" }
  ];
  var DATA_V = "20261211a"; // sobe quando a base em data/mml mudar (cache do navegador)

  // Glossário do estado:
  //   DB[ne]  = base carregada ({cmds:[...], by:{nome: cmd}})
  //   S.ne    = base escolhida; S.cmd = comando aberto; S.V = valores digitados por índice do parâmetro
  //   S.help  = ajuda do comando aberto; S.sug = sugestões do autocomplete; S.sel = sugestão destacada
  // Comando (index.json): n nome, d descrição, g grupo, r risco (2/3), mc pede confirmação, m obrigatórios (índices),
  //   cf avisos [{p:[params], m:msg}], h id da ajuda, p parâmetros.
  // Parâmetro: i índice, n nome, d descrição, t tipo (enum/fieldarray/string/complex/IPv4/IPv6/password; sem t = número),
  //   df padrão, r faixas [[min,max]], l tamanho [min,max], e lista [[nome,desc]], f switches, c sub-campos [[nome,min,max]],
  //   cs condicionais [{v: valor, x: até, o: índices que abrem, m: obrigatórios que abrem}], pr formato.
  var DB = {},
    S = { ne: "", cmd: null, V: {}, help: null, sug: [], sel: 0, showHelp: {} };
  var LS = {
    get: function (k, d) {
      try {
        var v = localStorage.getItem("mml." + k);
        return v ? JSON.parse(v) : d;
      } catch (e) {
        return d;
      }
    },
    set: function (k, v) {
      try {
        localStorage.setItem("mml." + k, JSON.stringify(v));
      } catch (e) {}
    }
  };

  var st = document.createElement("style");
  st.textContent = [
    "#pane-mml .mm-top{display:flex;flex-wrap:wrap;gap:10px;align-items:flex-end}",
    "#pane-mml .mm-top label{display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:600;color:var(--c-muted)}",
    "#pane-mml .mm-q{position:relative;flex:1;min-width:280px}#pane-mml .mm-q input{width:100%;font-family:var(--mono);font-size:14px}",
    "#pane-mml .mm-sug{position:absolute;left:0;right:0;top:100%;z-index:30;background:var(--c-surface);border:1px solid var(--c-border);border-radius:8px;box-shadow:0 8px 24px rgba(0,0,0,.15);max-height:360px;overflow:auto;margin-top:2px}",
    "#pane-mml .mm-sug div{padding:5px 10px;cursor:pointer;border-bottom:1px solid var(--c-border);font-size:12.5px}#pane-mml .mm-sug div.on,#pane-mml .mm-sug div:hover{background:var(--c-alt)}",
    "#pane-mml .mm-sug b{font-family:var(--mono);font-size:13px}#pane-mml .mm-sug small{color:var(--c-muted);display:block}",
    "#pane-mml .mm-chips{display:flex;flex-wrap:wrap;gap:5px;margin-top:8px;font-size:12px;align-items:center}",
    "#pane-mml .mm-chip{font-family:var(--mono);font-size:11.5px;border:1px solid var(--c-border);border-radius:12px;padding:2px 9px;cursor:pointer;background:var(--c-surface)}#pane-mml .mm-chip:hover{border-color:var(--c-accent)}",
    "#pane-mml .mm-grid{display:grid;grid-template-columns:minmax(0,3fr) minmax(0,2fr);gap:12px;margin-top:12px}@media(max-width:1100px){#pane-mml .mm-grid{grid-template-columns:1fr}}",
    "#pane-mml .mm-h{display:flex;gap:8px;align-items:center;flex-wrap:wrap}#pane-mml .mm-h h3{margin:0;font-family:var(--mono);font-size:16px}",
    "#pane-mml .mm-risk{font-size:11px;font-weight:700;border-radius:10px;padding:1px 8px;background:var(--c-warnbg);color:var(--c-warn)}#pane-mml .mm-risk.r3{background:var(--c-danger);color:#fff}",
    "#pane-mml .mm-g{font-size:12px;color:var(--c-muted);margin:2px 0 8px}",
    "#pane-mml .mm-ps{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:8px 12px}",
    "#pane-mml .mm-p{display:flex;flex-direction:column;gap:3px;font-size:12px}#pane-mml .mm-p.wide{grid-column:1/-1}",
    "#pane-mml .mm-p .nm{font-family:var(--mono);font-weight:700;font-size:12px}#pane-mml .mm-p .nm i{color:var(--c-danger);font-style:normal}",
    "#pane-mml .mm-p .ds{color:var(--c-muted);font-size:11.5px}#pane-mml .mm-p input,#pane-mml .mm-p select{width:100%;font-family:var(--mono);font-size:12.5px}",
    "#pane-mml .mm-p.bad input,#pane-mml .mm-p.bad select{border-color:var(--c-danger)}#pane-mml .mm-p .er{color:var(--c-danger);font-size:11px}",
    "#pane-mml .mm-p .hq{border:0;background:none;color:var(--c-link);cursor:pointer;font-size:11px;padding:0;margin-left:4px}",
    "#pane-mml .mm-p .hp{background:var(--c-alt);border-radius:6px;padding:6px 8px;font-size:11.5px;max-height:220px;overflow:auto}#pane-mml .mm-p .hp p{margin:2px 0}",
    "#pane-mml .mm-fa{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:3px 10px;border:1px solid var(--c-border);border-radius:6px;padding:6px;max-height:260px;overflow:auto}",
    "#pane-mml .mm-fa label{display:flex;gap:5px;align-items:center;font-family:var(--mono);font-size:11px;font-weight:400}#pane-mml .mm-fa select{width:62px;flex:none}",
    "#pane-mml .mm-cx{display:flex;gap:4px}#pane-mml .mm-cx input{width:70px}",
    "#pane-mml details.mm-opt{margin-top:10px}#pane-mml details.mm-opt summary{cursor:pointer;font-weight:600;font-size:13px}",
    "#pane-mml .mm-line{font-family:var(--mono);font-size:13px;background:var(--c-alt);border:1px solid var(--c-border);border-radius:6px;padding:8px 10px;word-break:break-all;margin-top:12px}",
    "#pane-mml .mm-warn{font-size:12px;margin-top:6px}#pane-mml .mm-warn div{padding:3px 0}#pane-mml .mm-warn .w{color:var(--c-warn)}#pane-mml .mm-warn .e{color:var(--c-danger)}",
    "#pane-mml .mm-help{font-size:12.5px;max-height:760px;overflow:auto}#pane-mml .mm-help h4{margin:10px 0 4px;font-size:13px}#pane-mml .mm-help p{margin:3px 0}",
    "#pane-mml .mm-help pre{white-space:pre-wrap;font-size:12px;background:var(--c-alt);padding:6px 8px;border-radius:6px}",
    "#pane-mml .mm-help table{border-collapse:collapse;width:100%;font-size:11.5px}#pane-mml .mm-help td{border-top:1px solid var(--c-border);padding:3px 4px;vertical-align:top}#pane-mml .mm-help td:first-child{font-family:var(--mono);white-space:nowrap}",
    "#pane-mml .mm-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}",
    "#pane-mml textarea.mm-ta{width:100%;font-family:var(--mono);font-size:12.5px;min-height:150px}",
    "#pane-mml .mm-ne input{width:150px;text-transform:uppercase;font-family:var(--mono)}"
  ].join("\n");
  document.head.appendChild(st);

  pane.innerHTML =
    '<section class="card">' +
    '<div class="mm-top">' +
    '<label>Base<select id="mmlBase">' +
    BASES.map(function (b) {
      return '<option value="' + b.id + '">' + esc(b.name) + "</option>";
    }).join("") +
    "</select></label>" +
    '<label class="mm-q">Comando (digite parte do nome ou da descrição; ou cole uma linha MML e Enter)' +
    '<input id="mmlQ" type="text" autocomplete="off" spellcheck="false" placeholder="ex.: LST CELL, MOD CELLRESEL, reselection…"><div class="mm-sug" id="mmlSug" hidden></div></label>' +
    "</div>" +
    '<div class="mm-chips" id="mmlChips"></div>' +
    '<p class="muted u-fs-12" id="mmlInfo">Carregando a base…</p>' +
    "</section>" +
    '<div class="mm-grid">' +
    '<section class="card" id="mmlForm"><div class="empty-note">Escolha um comando acima.</div></section>' +
    '<section class="card mm-help" id="mmlHelp"><div class="empty-note">A ajuda do comando aparece aqui.</div></section>' +
    "</div>" +
    '<section class="card u-mt-8">' +
    '<div class="mm-h"><h3>Script</h3><span class="muted u-fs-12">uma linha por comando · linhas // são ignoradas · clique num LST/DSP para ir à resposta</span></div>' +
    '<textarea id="mmlScript" class="mm-ta" spellcheck="false" placeholder="Monte o comando acima e clique em + Adicionar ao script (ou digite aqui)."></textarea>' +
    '<div class="mm-row">' +
    '<label class="mm-ne">NE <input id="mmlNe" type="text" placeholder="site da Entrada" title="Vazio = site carregado na Entrada. Digite outro NE para rodar nele."></label>' +
    '<button class="primary" type="button" id="mmlRead" title="Roda só as linhas LST/DSP do script no NE, pelo MAE, e mostra a resposta abaixo">▶ Consultar (LST/DSP)</button>' +
    '<button class="ghost" type="button" id="mmlCopy">Copiar</button>' +
    '<button class="ghost" type="button" id="mmlClr">Limpar</button>' +
    '<span class="muted" id="mmlSt"></span>' +
    "</div>" +
    '<textarea id="mmlResp" class="mm-ta u-mt-8" readonly placeholder="Resposta da consulta."></textarea>' +
    "</section>";

  // ------------------------------------------------------------------ base
  // carrega a base escolhida (index.json) e monta o índice por nome
  function loadBase(ne) {
    S.ne = ne;
    LS.set("ne", ne);
    if (DB[ne]) return Promise.resolve(DB[ne]);
    $("mmlInfo").textContent = "Carregando a base " + ne + "…";
    return fetch("data/mml/" + ne + "/index.json?v=" + DATA_V)
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (d) {
        d.by = {};
        d.cmds.forEach(function (c) {
          c.U = c.n.toUpperCase();
          c.L = (c.n + " " + c.d + " " + (c.g || "")).toLowerCase();
          d.by[c.U] = c;
        });
        DB[ne] = d;
        $("mmlInfo").textContent =
          d.cmds.length +
          " comandos (" +
          d.src +
          ", RAN20). Obrigatórios com *; campos que dependem de outro aparecem quando ele é escolhido.";
        return d;
      })
      .catch(function (e) {
        $("mmlInfo").textContent = "✖ Não consegui carregar a base " + ne + ": " + e.message;
      });
  }
  function db() {
    return DB[S.ne];
  }

  // ------------------------------------------------------------------ autocomplete
  // sugestões: começa com o texto → contém no nome → todas as palavras na descrição/grupo
  function suggest(q) {
    var d = db();
    if (!d) return [];
    q = q.trim();
    if (!q) return [];
    var U = q.toUpperCase().replace(/\s+/g, " "),
      words = q.toLowerCase().split(/\s+/),
      a = [],
      b = [],
      c = [];
    d.cmds.forEach(function (x) {
      if (x.hide) return;
      if (x.U.indexOf(U) === 0) a.push(x);
      else if (x.U.indexOf(U) >= 0 || x.U.replace(/\s/g, "").indexOf(U.replace(/\s/g, "")) >= 0) b.push(x);
      else if (
        words.every(function (w) {
          return x.L.indexOf(w) >= 0;
        })
      )
        c.push(x);
    });
    return a.concat(b, c).slice(0, 40);
  }
  function drawSug() {
    var el = $("mmlSug");
    if (!S.sug.length) {
      el.hidden = true;
      return;
    }
    el.innerHTML = S.sug
      .map(function (x, k) {
        return (
          '<div data-k="' +
          k +
          '"' +
          (k === S.sel ? ' class="on"' : "") +
          "><b>" +
          esc(x.n) +
          "</b> " +
          esc(x.d) +
          "<small>" +
          esc(x.g || "") +
          "</small></div>"
        );
      })
      .join("");
    el.hidden = false;
    var on = el.querySelector(".on");
    if (on) on.scrollIntoView({ block: "nearest" });
  }
  $("mmlQ").addEventListener("input", function () {
    S.sug = suggest(this.value.split(":")[0]);
    S.sel = 0;
    drawSug();
  });
  $("mmlQ").addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!S.sug.length) return;
      S.sel = (S.sel + (e.key === "ArrowDown" ? 1 : S.sug.length - 1)) % S.sug.length;
      drawSug();
    } else if (e.key === "Enter") {
      e.preventDefault();
      var v = this.value.trim();
      if (/:/.test(v) || /;$/.test(v)) return fromLine(v);
      var ex = db() && db().by[v.toUpperCase().replace(/\s+/g, " ")];
      if (ex) return openCmd(ex);
      if (S.sug[S.sel]) openCmd(S.sug[S.sel]);
    } else if (e.key === "Escape") {
      $("mmlSug").hidden = true;
    }
  });
  $("mmlSug").addEventListener("mousedown", function (e) {
    var d = e.target.closest("[data-k]");
    if (!d) return;
    e.preventDefault();
    openCmd(S.sug[+d.getAttribute("data-k")]);
  });
  $("mmlQ").addEventListener("blur", function () {
    setTimeout(function () {
      $("mmlSug").hidden = true;
    }, 150);
  });
  $("mmlBase").addEventListener("change", function () {
    var ne = this.value;
    loadBase(ne).then(function () {
      S.cmd = null;
      $("mmlForm").innerHTML = '<div class="empty-note">Escolha um comando acima.</div>';
      $("mmlHelp").innerHTML = '<div class="empty-note">A ajuda do comando aparece aqui.</div>';
      drawChips();
    });
  });

  // ------------------------------------------------------------------ favoritos e histórico
  function favs() {
    return LS.get("fav." + S.ne, []);
  }
  function drawChips() {
    var f = favs(),
      h = LS.get("hist." + S.ne, []);
    var chip = function (n) {
      return '<span class="mm-chip" data-c="' + esc(n) + '">' + esc(n) + "</span>";
    };
    $("mmlChips").innerHTML =
      (f.length ? '<b class="u-fs-12">★</b> ' + f.map(chip).join("") : "") +
      (h.length ? ' <span class="muted u-fs-12">Recentes:</span> ' + h.slice(0, 12).map(chip).join("") : "");
  }
  $("mmlChips").addEventListener("click", function (e) {
    var c = e.target.closest("[data-c]");
    if (c && db() && db().by[c.getAttribute("data-c")]) openCmd(db().by[c.getAttribute("data-c")]);
  });
  function pushHist(n) {
    var h = LS.get("hist." + S.ne, []).filter(function (x) {
      return x !== n;
    });
    h.unshift(n);
    LS.set("hist." + S.ne, h.slice(0, 20));
    drawChips();
  }

  // ------------------------------------------------------------------ regras do formulário
  // parâmetro por índice
  function P(i) {
    for (var k = 0; k < S.cmd.p.length; k++) if (S.cmd.p[k].i === i) return S.cmd.p[k];
    return null;
  }
  // o valor atual casa com a condição do child_select? (lista: nome igual; número: dentro de v..x)
  function csHit(c, val) {
    if (val === "" || val == null) return false;
    if (c.x != null && c.v != null && !isNaN(+val)) return +val >= +c.v && +val <= +c.x;
    return String(val).toUpperCase() === String(c.v).toUpperCase();
  }
  // quem aparece e quem é obrigatório: parâmetro citado em algum child_select só aparece quando o "pai" escolhe o valor
  function layout() {
    var ctl = {},
      vis = {},
      req = {};
    S.cmd.p.forEach(function (p) {
      (p.cs || []).forEach(function (c) {
        (c.o || []).forEach(function (i) {
          ctl[i] = 1;
        });
      });
    });
    // abre em cascata (pai visível + valor escolhido → filhos visíveis)
    var changed = true;
    S.cmd.p.forEach(function (p) {
      if (!ctl[p.i]) vis[p.i] = 1;
    });
    while (changed) {
      changed = false;
      S.cmd.p.forEach(function (p) {
        if (!vis[p.i] || !p.cs) return;
        p.cs.forEach(function (c) {
          if (!csHit(c, S.V[p.i])) return;
          (c.o || []).forEach(function (i) {
            if (!vis[i]) {
              vis[i] = 1;
              changed = true;
            }
          });
          (c.m || []).forEach(function (i) {
            req[i] = 1;
          });
        });
      });
    }
    (S.cmd.m || []).forEach(function (i) {
      if (vis[i]) req[i] = 1;
    });
    return { vis: vis, req: req };
  }
  // valor do parâmetro no formato MML (vazio = não entra na linha)
  function mmlVal(p) {
    var v = S.V[p.i];
    if (v == null || v === "") return "";
    if (p.t === "fieldarray") {
      return Object.keys(v)
        .filter(function (k) {
          return v[k] !== "";
        })
        .map(function (k) {
          return k + "-" + v[k];
        })
        .join("&");
    }
    if (p.t === "complex") {
      return v.some(function (x) {
        return x !== "" && x != null;
      })
        ? v.join("&")
        : "";
    }
    if (p.t === "string" || p.t === "password" || p.t === "IPv4" || p.t === "IPv6") return '"' + String(v).replace(/"/g, "") + '"';
    return String(v).trim();
  }
  // confere faixa/tamanho; devolve texto do erro ou ""
  function check(p) {
    var v = S.V[p.i];
    if (v == null || v === "" || typeof v === "object") return "";
    if (p.t === "string" || p.t === "password") {
      if (p.l && ((p.l[0] != null && v.length < p.l[0]) || (p.l[1] != null && v.length > p.l[1])))
        return "tamanho " + (p.l[0] || 0) + "–" + p.l[1];
      return "";
    }
    if (p.t === "IPv4") return /^\d{1,3}(\.\d{1,3}){3}$/.test(v) ? "" : "IPv4 inválido";
    if (!p.t && p.r) {
      if (!/^-?\d+(\.\d+)?$/.test(String(v).trim())) return "número";
      var n = +v,
        ok = p.r.some(function (r) {
          var mx = r[1] == null ? r[0] : r[1];
          return n >= r[0] && n <= mx;
        });
      return ok ? "" : "fora da faixa " + rangeTxt(p);
    }
    return "";
  }
  function rangeTxt(p) {
    return (p.r || [])
      .map(function (r) {
        return r[1] == null ? r[0] : r[0] + "~" + r[1];
      })
      .join(", ");
  }
  // linha MML completa + lista de pendências (obrigatório vazio, fora da faixa) e avisos do MAE
  function buildLine() {
    var L = layout(),
      parts = [],
      errs = [],
      used = [];
    S.cmd.p.forEach(function (p) {
      if (!L.vis[p.i]) return;
      var v = mmlVal(p),
        e = check(p);
      if (e) errs.push(p.n + ": " + e);
      if (v === "") {
        if (L.req[p.i]) errs.push(p.n + ": obrigatório");
        return;
      }
      parts.push(p.n.toUpperCase() + "=" + v);
      used.push(p.n.toUpperCase());
    });
    var warns = (S.cmd.cf || [])
      .filter(function (c) {
        return (
          !c.p.length ||
          c.p.some(function (x) {
            return used.indexOf(x.toUpperCase()) >= 0;
          })
        );
      })
      .map(function (c) {
        return c.m;
      });
    return { line: S.cmd.n + ":" + parts.join(",") + ";", errs: errs, warns: warns, L: L };
  }

  // ------------------------------------------------------------------ tela do comando
  // abre o comando: zera valores (ou usa os da linha colada), desenha o formulário e busca a ajuda
  function openCmd(c, vals) {
    if (!c) return;
    S.cmd = c;
    S.V = vals || {};
    S.showHelp = {};
    $("mmlQ").value = c.n;
    $("mmlSug").hidden = true;
    pushHist(c.n);
    drawForm();
    loadHelp(c);
  }
  function inputHtml(p) {
    var v = S.V[p.i];
    if (p.t === "enum") {
      return (
        '<select data-i="' +
        p.i +
        '"><option value="">' +
        (p.df != null ? "— (padrão " + esc(p.df) + ")" : "—") +
        "</option>" +
        p.e
          .map(function (e) {
            return (
              '<option value="' +
              esc(e[0]) +
              '"' +
              (v === e[0] ? " selected" : "") +
              ">" +
              esc(e[0]) +
              (e[1] ? " · " + esc(e[1]) : "") +
              "</option>"
            );
          })
          .join("") +
        "</select>"
      );
    }
    if (p.t === "fieldarray") {
      var o = v || {};
      return (
        '<div class="mm-fa">' +
        p.f
          .map(function (f) {
            var x = o[f[0]] == null ? "" : o[f[0]];
            return (
              '<label title="' +
              esc(f[1] || f[0]) +
              '"><select data-i="' +
              p.i +
              '" data-f="' +
              esc(f[0]) +
              '"><option value=""' +
              (x === "" ? " selected" : "") +
              '>—</option><option value="1"' +
              (x === "1" ? " selected" : "") +
              '>On</option><option value="0"' +
              (x === "0" ? " selected" : "") +
              ">Off</option></select>" +
              esc(f[0]) +
              "</label>"
            );
          })
          .join("") +
        "</div>"
      );
    }
    if (p.t === "complex") {
      var a = v || [];
      return (
        '<div class="mm-cx">' +
        p.c
          .map(function (c, k) {
            return (
              '<input data-i="' +
              p.i +
              '" data-c="' +
              k +
              '" value="' +
              esc(a[k] == null ? "" : a[k]) +
              '" placeholder="' +
              esc(c[0]) +
              '" title="' +
              esc(c[0] + " " + (c[1] != null ? c[1] + "~" + c[2] : "")) +
              '">'
            );
          })
          .join("") +
        "</div>"
      );
    }
    var ph =
      p.t === "string" ? (p.l ? "texto " + (p.l[0] || 0) + "–" + p.l[1] : "texto") : p.t === "IPv4" ? "0.0.0.0" : p.r ? rangeTxt(p) : "";
    if (p.df != null) ph += (ph ? " · " : "") + "padrão " + p.df;
    return (
      '<input data-i="' +
      p.i +
      '" type="' +
      (p.t === "password" ? "password" : "text") +
      '" autocomplete="off" spellcheck="false" value="' +
      esc(v == null ? "" : v) +
      '" placeholder="' +
      esc(ph) +
      '">'
    );
  }
  function paramHtml(p, L) {
    var e = check(p),
      miss = L.req[p.i] && mmlVal(p) === "",
      hp = S.help && S.help.p && S.help.p[p.n.toUpperCase()];
    return (
      '<div class="mm-p' +
      (p.t === "fieldarray" ? " wide" : "") +
      (e ? " bad" : "") +
      '" data-p="' +
      p.i +
      '"><div><span class="nm">' +
      esc(p.n.toUpperCase()) +
      (L.req[p.i] ? "<i> *</i>" : "") +
      "</span>" +
      (hp ? '<button type="button" class="hq" data-h="' + p.i + '">?</button>' : "") +
      '</div><span class="ds">' +
      esc(p.d) +
      (p.pr ? " · " + esc(p.pr) : "") +
      "</span>" +
      inputHtml(p) +
      (e ? '<span class="er">' + esc(e) + "</span>" : miss ? '<span class="er">obrigatório</span>' : "") +
      (hp && S.showHelp[p.i] ? '<div class="hp">' + hp + "</div>" : "") +
      "</div>"
    );
  }
  // desenha o formulário: obrigatórios em cima, opcionais num bloco que abre/fecha
  function drawForm() {
    var c = S.cmd,
      b = buildLine(),
      L = b.L,
      fav = favs().indexOf(c.n) >= 0;
    var vis = c.p.filter(function (p) {
        return L.vis[p.i];
      }),
      req = vis.filter(function (p) {
        return L.req[p.i];
      }),
      opt = vis.filter(function (p) {
        return !L.req[p.i];
      });
    var optOpen = $("mmlOpt") ? $("mmlOpt").open : opt.length <= 8 || /^(LST|DSP) /.test(c.n);
    $("mmlForm").innerHTML =
      '<div class="mm-h"><h3>' +
      esc(c.n) +
      "</h3>" +
      (c.r ? '<span class="mm-risk r' + c.r + '">' + (c.r >= 3 ? "risco alto" : "risco") + "</span>" : "") +
      '<button type="button" class="ghost sm" id="mmlFav">' +
      (fav ? "★ Favorito" : "☆ Favoritar") +
      "</button></div>" +
      '<div class="mm-g">' +
      esc(c.d) +
      " · " +
      esc(c.g || "") +
      "</div>" +
      (req.length
        ? '<div class="mm-ps">' +
          req
            .map(function (p) {
              return paramHtml(p, L);
            })
            .join("") +
          "</div>"
        : '<p class="muted u-fs-12">Sem parâmetros obrigatórios.</p>') +
      (opt.length
        ? '<details class="mm-opt" id="mmlOpt"' +
          (optOpen ? " open" : "") +
          "><summary>Opcionais (" +
          opt.length +
          ')</summary><div class="mm-ps u-mt-8">' +
          opt
            .map(function (p) {
              return paramHtml(p, L);
            })
            .join("") +
          "</div></details>"
        : "") +
      '<div class="mm-line" id="mmlLine">' +
      esc(b.line) +
      "</div>" +
      '<div class="mm-warn" id="mmlWarn"></div>' +
      '<div class="mm-row"><button class="primary" type="button" id="mmlAdd">+ Adicionar ao script</button><button class="ghost" type="button" id="mmlCopyLine">Copiar linha</button><button class="ghost" type="button" id="mmlReset">Limpar campos</button></div>';
    drawLine(b);
  }
  // atualiza só a linha e as pendências (sem redesenhar os campos enquanto digita)
  function drawLine(b) {
    b = b || buildLine();
    $("mmlLine").textContent = b.line;
    $("mmlWarn").innerHTML =
      b.errs
        .map(function (e) {
          return '<div class="e">✖ ' + esc(e) + "</div>";
        })
        .join("") +
      b.warns
        .map(function (w) {
          return '<div class="w">⚠ ' + esc(w) + "</div>";
        })
        .join("");
    return b;
  }
  // digitação nos campos: guarda o valor; se o campo controla outros (child_select), redesenha o formulário
  function onField(e) {
    var t = e.target,
      i = t.getAttribute && t.getAttribute("data-i");
    if (i == null) return;
    i = +i;
    var p = P(i);
    if (t.hasAttribute("data-f")) {
      var o = S.V[i] || (S.V[i] = {});
      o[t.getAttribute("data-f")] = t.value;
    } else if (t.hasAttribute("data-c")) {
      var a =
        S.V[i] ||
        (S.V[i] = p.c.map(function () {
          return "";
        }));
      a[+t.getAttribute("data-c")] = t.value.trim();
    } else S.V[i] = t.value;
    if (p.cs) {
      // campo que abre/fecha outros: redesenha e devolve o foco
      var focus = document.activeElement && document.activeElement.getAttribute("data-i");
      drawForm();
      if (focus != null && e.type === "input") {
        var el = $("mmlForm").querySelector('[data-i="' + focus + '"]');
        if (el) el.focus();
      }
      return;
    }
    // só marca o campo (sem redesenhar, para não perder o clique nos botões)
    var box = t.closest(".mm-p"),
      er = check(p);
    if (box) {
      box.classList.toggle("bad", !!er);
      var sp = box.querySelector(".er");
      if (er || (sp && mmlVal(p) !== "")) {
        if (!sp) {
          sp = document.createElement("span");
          sp.className = "er";
          box.appendChild(sp);
        }
        sp.textContent = er;
        if (!er) sp.remove();
      }
    }
    drawLine();
  }
  $("mmlForm").addEventListener("input", onField);
  $("mmlForm").addEventListener("change", onField);
  $("mmlForm").addEventListener("click", function (e) {
    var t = e.target;
    if (t.getAttribute("data-h") != null) {
      var i = t.getAttribute("data-h");
      S.showHelp[i] = !S.showHelp[i];
      drawForm();
    } else if (t.id === "mmlFav") {
      var f = favs(),
        k = f.indexOf(S.cmd.n);
      if (k >= 0) f.splice(k, 1);
      else f.unshift(S.cmd.n);
      LS.set("fav." + S.ne, f);
      drawForm();
      drawChips();
    } else if (t.id === "mmlAdd") {
      var b = buildLine();
      if (b.errs.length && !confirm("Há pendências:\n\n" + b.errs.join("\n") + "\n\nAdicionar assim mesmo?")) return;
      var ta = $("mmlScript");
      ta.value = (ta.value.replace(/\s+$/, "") ? ta.value.replace(/\s+$/, "") + "\n" : "") + b.line;
      ta.dispatchEvent(new Event("input"));
      $("mmlSt").textContent = "Adicionado ✓";
    } else if (t.id === "mmlCopyLine") copyTxt(buildLine().line, t);
    else if (t.id === "mmlReset") {
      S.V = {};
      drawForm();
    }
  });

  // ------------------------------------------------------------------ ajuda
  // busca a ajuda (função, observações, exemplo, campos da saída) e o significado de cada parâmetro
  function loadHelp(c) {
    S.help = null;
    var el = $("mmlHelp");
    if (!c.h) {
      el.innerHTML = '<div class="empty-note">Sem ajuda para este comando.</div>';
      return;
    }
    el.innerHTML = '<p class="muted">Carregando ajuda…</p>';
    fetch("data/mml/" + S.ne + "/help/" + c.h + ".json?v=" + DATA_V)
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (h) {
        if (S.cmd !== c) return;
        S.help = h;
        el.innerHTML =
          "<h3>" +
          esc(h.t) +
          "</h3>" +
          (h.f ? "<h4>Função</h4>" + h.f : "") +
          (h.nt ? "<details><summary><b>Observações</b></summary>" + h.nt + "</details>" : "") +
          (h.ex ? "<h4>Exemplo</h4><pre>" + esc(h.ex) + "</pre>" : "") +
          (h.o
            ? "<details><summary><b>Campos da saída (" +
              h.o.length +
              ")</b></summary><table>" +
              h.o
                .map(function (o) {
                  return "<tr><td>" + esc(o[0]) + "</td><td>" + o[1] + "</td></tr>";
                })
                .join("") +
              "</table></details>"
            : "") +
          '<p class="muted u-fs-12 u-mt-8">No formulário, o <b>?</b> ao lado do parâmetro mostra o significado dele.</p>';
        drawForm();
      })
      .catch(function () {
        el.innerHTML = '<div class="empty-note">Ajuda não encontrada.</div>';
      });
  }

  // ------------------------------------------------------------------ linha colada → formulário
  // separa "A=1,B="x,y",C=S1-1&S2-0" respeitando aspas
  function splitParams(s) {
    var out = [],
      cur = "",
      q = false;
    for (var k = 0; k < s.length; k++) {
      var ch = s[k];
      if (ch === '"') q = !q;
      if (ch === "," && !q) {
        out.push(cur);
        cur = "";
      } else cur += ch;
    }
    if (cur.trim()) out.push(cur);
    return out;
  }
  // abre o comando de uma linha MML colada e preenche os campos com os valores dela
  function fromLine(line) {
    var m = line.trim().match(/^([A-Z]{2,4}\s+[A-Z0-9_]+)\s*:?(.*?);?\s*$/i);
    var c = m && db() && db().by[m[1].toUpperCase().replace(/\s+/g, " ")];
    if (!c) {
      $("mmlInfo").textContent = "✖ Comando não encontrado nesta base: " + (m ? m[1] : line);
      return;
    }
    var V = {};
    splitParams(m[2] || "").forEach(function (kv) {
      var k = kv.indexOf("=");
      if (k < 0) return;
      var name = kv.slice(0, k).trim().toUpperCase(),
        val = kv
          .slice(k + 1)
          .trim()
          .replace(/^"|"$/g, "");
      var ps = c.p.filter(function (p) {
        return p.n.toUpperCase() === name;
      });
      ps.forEach(function (p) {
        if (p.t === "fieldarray") {
          var o = {};
          val.split("&").forEach(function (x) {
            var mm = x.match(/^(.*)-([01])$/);
            if (mm) o[mm[1]] = mm[2];
          });
          V[p.i] = o;
        } else if (p.t === "complex") V[p.i] = val.split("&");
        else V[p.i] = val;
      });
    });
    openCmd(c, V);
  }

  // ------------------------------------------------------------------ script e consulta
  function neName() {
    var v = ($("mmlNe").value || "").trim().toUpperCase();
    if (v) return v;
    var l = $("neLbl");
    return l ? l.textContent.split("·")[0].trim() : "";
  }
  function copyTxt(t, btn) {
    var o = btn.textContent;
    (navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(t) : Promise.reject())
      .catch(function () {
        var ta = document.createElement("textarea");
        ta.value = t;
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand("copy");
        } catch (x) {}
        ta.remove();
      })
      .then(function () {
        btn.textContent = "Copiado!";
        setTimeout(function () {
          btn.textContent = o;
        }, 1400);
      });
  }
  $("mmlCopy").addEventListener("click", function () {
    copyTxt($("mmlScript").value, this);
  });
  $("mmlClr").addEventListener("click", function () {
    $("mmlScript").value = "";
    $("mmlResp").value = "";
    $("mmlSt").textContent = "";
  });
  // ▶ Consultar: roda só as linhas LST/DSP do script no NE, pelo MAE, e cola a resposta (com eco %% para o clique no comando)
  $("mmlRead").addEventListener("click", async function () {
    var btn = this,
      st = $("mmlSt"),
      ne = neName();
    var cmds = $("mmlScript")
      .value.split("\n")
      .map(function (l) {
        return l.trim();
      })
      .filter(function (l) {
        return /^(LST|DSP)\s/i.test(l);
      });
    if (!cmds.length) return (st.textContent = "Nenhuma linha LST/DSP no script (os demais comandos vão pelo ▶ Executar no site).");
    if (!ne) return (st.textContent = "Carregue o site na Entrada ou digite o NE.");
    if (!window.MAE) return (st.textContent = "Painel do MAE não carregado.");
    var ms = window.MAE.state();
    if (!ms.online || !ms.logged) return (st.textContent = "Conecte no MAE (aba Entrada → Executar no MAE).");
    if (ms.busy) return (st.textContent = "O painel do MAE está ocupado — tente em instantes.");
    btn.disabled = true;
    st.textContent = "consultando " + ne + " (" + cmds.length + " comandos)…";
    window.MAE.setBusy(true, "a consulta da aba Comandos MML");
    try {
      var r = await window.MAE.api("/run", { ne: ne, cmds: cmds });
      if (!Array.isArray(r)) throw new Error("resposta inválida do helper");
      if (r[0] && /^REG NE/i.test(r[0].cmd || "") && !r[0].ok) throw new Error("REG NE falhou para " + ne);
      $("mmlResp").value = r
        .filter(function (y) {
          return !/^(REG|UNREG) NE/i.test(y.cmd || "");
        })
        .map(function (y) {
          return "%%/*0*/" + (y.cmd || "") + "%%\n" + (y.resp || "");
        })
        .join("\n");
      st.textContent = ne + " · " + new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) + " ✓";
    } catch (e) {
      st.textContent = "✖ " + e.message;
    } finally {
      await window.MAE.api("/unreg", {}).catch(function () {});
      window.MAE.setBusy(false);
      btn.disabled = false;
    }
  });

  // ------------------------------------------------------------------ início
  var ne0 = LS.get("ne", BASES[0].id);
  if (
    !BASES.some(function (b) {
      return b.id === ne0;
    })
  )
    ne0 = BASES[0].id;
  $("mmlBase").value = ne0;
  var started = false;
  // carrega a base só quando a aba abre pela primeira vez
  function onShow() {
    if (started) return;
    started = true;
    loadBase(ne0).then(drawChips);
  }
  new MutationObserver(function () {
    if (!pane.hidden) onShow();
  }).observe(pane, { attributes: true, attributeFilter: ["hidden"] });
  if (!pane.hidden) onShow();

  window.MML = { onShow: onShow, neName: neName, _t: { S: S, DB: DB, buildLine: buildLine, fromLine: fromLine } };
})();
