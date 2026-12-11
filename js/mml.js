/* Aba 16 · Comandos MML — editor de comandos no mesmo arranjo do MML Command do MAE:
   à esquerda a árvore de comandos (busca, favoritos, recentes); à direita, em cima, Resposta / Script / Histórico / Ajuda MML
   e, embaixo, o Command Editor (comando + ★ + NE + ▶ Executar, painel de parâmetros em grade e a linha MML montada).
   Base RAN20 extraída do software da BTS (tools/mml_extract.py → data/mml/<pasta>/index.json + help/<id>.json):
   obrigatórios (*), campos condicionais (child_select), listas, switches (fieldarray), escolha múltipla (ATL), faixas
   validadas, avisos de risco do MAE. LST/DSP rodam direto e a resposta entra na aba Resposta; alterações vão pela janela
   do ▶ Executar no site (js/mae_exec.js, campos mmlOne e mmlScript), que pede confirmação. Exporta window.MML. */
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

  // parts = pastas de data/mml juntadas numa lista só (o site roda os comandos do eNodeB e os comuns da BBU no mesmo NE)
  var BASES = [
    { id: "site4g", name: "Site LTE · eNodeB + BBU", parts: ["enodeb", "comm"] },
    { id: "site3g", name: "Site 3G · NodeB + BBU", parts: ["nodeb", "comm"] },
    { id: "enodeb", name: "Só eNodeB (LTE)", parts: ["enodeb"] },
    { id: "comm", name: "Só BBU / comum (COMM)", parts: ["comm"] },
    { id: "nodeb", name: "Só NodeB (3G)", parts: ["nodeb"] }
  ];
  var DATA_V = "20261211b"; // sobe quando a base em data/mml mudar (cache do navegador)

  // Glossário do estado:
  //   PART[pasta] = promessa do index.json da pasta; DB[base] = base montada ({cmds, by: {NOME: cmd}, src})
  //   S.ne base escolhida · S.cmd comando aberto · S.V valores por índice do parâmetro · S.help ajuda do comando
  //   S.sug sugestões do autocomplete · S.sel sugestão destacada · S.all mostrar opcionais · S.tab aba de cima
  //   S.hist execuções da sessão [{t, ne, cmd, ok, msg}]
  // Comando (index.json): n nome, d descrição, g grupo "A › B", r risco, cf avisos [{p, m}], h id da ajuda, m obrigatórios,
  //   src pasta de origem, p parâmetros. Parâmetro: i índice, n nome, d descrição, t tipo (enum/fieldarray/string/complex/
  //   IPv4/IPv6/password; sem t = número), df padrão, r faixas, l tamanho, e lista, mv escolha múltipla, f switches,
  //   c sub-campos, cs condicionais [{v, x, o: abre, m: obriga}], pr formato.
  var PART = {},
    DB = {},
    S = { ne: "", cmd: null, V: {}, help: null, sug: [], sel: 0, all: true, tab: "resp", hist: [] };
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
  S.all = LS.get("all", true);

  var st = document.createElement("style");
  st.textContent = [
    // arranjo: árvore à esquerda; à direita a saída em cima e o editor embaixo (como no MAE)
    // campos no mesmo visual das outras abas (BKP/SW): borda fina, cantos 6px, foco vermelho suave
    "#pane-mml input[type=text],#pane-mml input[type=search],#pane-mml input[type=number],#pane-mml input[type=password],#pane-mml select,#pane-mml textarea{font-family:var(--font);font-size:13px;padding:7px 9px;border:1px solid var(--c-border);border-radius:6px;background:var(--c-surface);color:var(--c-text)}",
    "#pane-mml input:focus,#pane-mml select:focus,#pane-mml textarea:focus{outline:none;border-color:var(--c-accent);box-shadow:0 0 0 3px rgba(199,0,11,.12)}",
    "#pane-mml .mm-app{display:grid;grid-template-columns:300px minmax(0,1fr);gap:12px;align-items:start}",
    "#pane-mml .mm-nav{position:sticky;top:calc(var(--head-h,60px) + 8px);height:calc(100vh - var(--head-h,60px) - 28px);display:flex;flex-direction:column}",
    "#pane-mml .mm-main{display:flex;flex-direction:column;gap:12px;min-width:0}",
    "#pane-mml .mm-f-lbl{display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:600;color:var(--c-muted);margin-top:8px}",
    "#pane-mml .mm-f-lbl select,#pane-mml .mm-f-lbl input{width:100%}",
    "#pane-mml .mm-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}",
    "#pane-mml .mm-chip{font:11.5px var(--mono);border:1px solid var(--c-border);border-radius:12px;padding:2px 8px;cursor:pointer;background:var(--c-alt);color:var(--c-text)}",
    "#pane-mml .mm-chip:hover{border-color:var(--c-accent);color:var(--c-accent)}",
    "#pane-mml .mm-sec{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--c-muted);margin:12px 0 2px}",
    // árvore de comandos
    "#pane-mml .mm-tree{flex:1;overflow:auto;border:1px solid var(--c-border);border-radius:8px;padding:6px 4px;margin-top:10px;font-size:12.5px;background:var(--c-alt);min-height:120px}",
    "#pane-mml .mm-tree details{margin-left:10px}#pane-mml .mm-tree>details{margin-left:0}",
    "#pane-mml .mm-tree summary{cursor:pointer;padding:2px 4px;border-radius:4px;color:var(--c-text)}",
    "#pane-mml .mm-tree summary:hover{background:var(--c-surface)}#pane-mml .mm-tree summary i{color:var(--c-muted);font-style:normal;font-size:11px}",
    "#pane-mml .mm-leaf{display:block;margin-left:18px;padding:2px 6px;border-radius:4px;cursor:pointer;font-family:var(--mono);font-size:12px;color:var(--c-link);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#pane-mml .mm-leaf:hover{background:var(--c-surface)}#pane-mml .mm-leaf.on{background:var(--c-accent);color:#fff}",
    "#pane-mml .mm-leaf small{font-family:var(--font);color:var(--c-muted);margin-left:6px}#pane-mml .mm-leaf.on small{color:#fff}",
    "#pane-mml .mm-flat .mm-leaf{margin-left:0}",
    // saída (Resposta / Script / Histórico / Ajuda): abas no mesmo visual das abas da BKP/SW
    "#pane-mml .mm-sub{display:flex;flex-wrap:wrap;gap:4px;padding:0 0 0 10px;align-items:flex-end}",
    "#pane-mml .mm-sub [role=tab]{font:700 12.5px var(--font);text-transform:uppercase;letter-spacing:.06em;background:var(--c-ghost);border:1px solid var(--c-ghost-h);border-bottom:0;border-radius:9px 9px 0 0;padding:8px 16px;cursor:pointer;color:#3d4656;user-select:none}",
    "#pane-mml .mm-sub [role=tab]:hover{background:var(--c-alt);color:var(--c-text)}",
    "#pane-mml .mm-sub [role=tab][aria-selected=true]{background:var(--c-accent);border-color:var(--c-accent);color:#fff;padding-top:10px}",
    "#pane-mml .mm-pan{border:1px solid var(--c-border);border-top:3px solid var(--c-accent);border-radius:0 10px 10px 10px;background:var(--c-surface);padding:12px 14px;height:38vh;min-height:240px;display:flex;flex-direction:column}",
    "#pane-mml .mm-pan>[data-p]{flex:1;display:flex;flex-direction:column;min-height:0}#pane-mml .mm-pan>[data-p][hidden]{display:none}",
    "#pane-mml .mm-pan textarea{flex:1;width:100%;resize:none;font-family:var(--mono);font-size:12px;line-height:1.45;min-height:0;background:var(--c-alt)}",
    "#pane-mml .mm-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}",
    "#pane-mml .mm-scroll{flex:1;overflow:auto;min-height:0}",
    "#pane-mml .mm-help{font-size:12.5px;line-height:1.5}#pane-mml .mm-help h3{margin:0 0 6px;font-size:14px}",
    "#pane-mml .mm-help h4{margin:12px 0 4px;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--c-muted)}",
    "#pane-mml .mm-help p{margin:3px 0}#pane-mml .mm-help pre{white-space:pre-wrap;font:12px var(--mono);background:var(--c-alt);padding:8px;border-radius:6px}",
    "#pane-mml .mm-help .hp{border-top:1px solid var(--c-line2);padding:6px 4px}#pane-mml .mm-help .hp b{font-family:var(--mono)}#pane-mml .mm-help .hp.on{background:var(--c-note-bg)}",
    // editor
    "#pane-mml .mm-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap}",
    "#pane-mml .mm-q{position:relative;flex:1;min-width:260px}#pane-mml .mm-q input{width:100%;font-family:var(--mono);font-size:14px;font-weight:600;padding:8px 10px}",
    "#pane-mml .mm-star{font-size:20px;line-height:1;cursor:pointer;color:var(--c-muted);user-select:none;padding:4px}#pane-mml .mm-star.on{color:var(--c-gold)}",
    "#pane-mml .mm-ne{display:flex;align-items:center;gap:6px;font-size:12.5px;font-weight:600;color:var(--c-muted)}#pane-mml .mm-ne input{width:140px;font-family:var(--mono);text-transform:uppercase}",
    "#pane-mml .mm-sug{position:absolute;left:0;right:0;top:100%;z-index:40;background:var(--c-surface);border:1px solid var(--c-border);border-radius:8px;box-shadow:0 10px 28px rgba(0,0,0,.16);max-height:340px;overflow:auto;margin-top:3px}",
    "#pane-mml .mm-sug div{padding:6px 10px;cursor:pointer;border-bottom:1px solid var(--c-line2);font-size:12.5px}#pane-mml .mm-sug div.on,#pane-mml .mm-sug div:hover{background:var(--c-alt)}",
    "#pane-mml .mm-sug b{font-family:var(--mono)}#pane-mml .mm-sug small{display:block;color:var(--c-muted);font-size:11px}",
    "#pane-mml .mm-meta{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:12px;color:var(--c-muted);margin:8px 0 10px;min-height:18px}",
    "#pane-mml .mm-meta b{color:var(--c-text)}",
    "#pane-mml .mm-risk{font-size:11px;font-weight:700;border-radius:10px;padding:1px 8px;background:var(--c-warnbg);color:var(--c-warn)}#pane-mml .mm-risk.r3{background:var(--c-danger);color:#fff}",
    "#pane-mml .mm-sw{margin-left:auto;display:flex;gap:6px;align-items:center;font-size:12.5px;font-weight:600;color:var(--c-text);cursor:pointer}",
    // painel de parâmetros em grade (rótulo à direita, controle ao lado — como no MAE)
    "#pane-mml .mm-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(340px,1fr));gap:8px 18px;max-height:34vh;overflow:auto;border:1px solid var(--c-border);border-radius:8px;padding:12px 12px 12px 6px}",
    "#pane-mml .mm-f{display:grid;grid-template-columns:46% minmax(0,1fr);gap:8px;align-items:center}",
    "#pane-mml .mm-f .lb{text-align:right;font-size:12px;line-height:1.25;color:var(--c-text);cursor:help}",
    "#pane-mml .mm-f .lb span{display:block;font:11px var(--mono);color:var(--c-muted)}#pane-mml .mm-f.req .lb,#pane-mml .mm-f.req .lb span{color:var(--c-danger)}",
    "#pane-mml .mm-f input,#pane-mml .mm-f select{width:100%;font-family:var(--mono);font-size:12.5px;padding:5px 8px;min-width:0}",
    "#pane-mml .mm-f.bad input,#pane-mml .mm-f.bad select,#pane-mml .mm-f.bad summary{border-color:var(--c-danger)}",
    "#pane-mml .mm-cx{display:flex;gap:4px}#pane-mml .mm-cx input{flex:1}",
    "#pane-mml .mm-dd{position:relative;min-width:0}#pane-mml .mm-dd summary{list-style:none;cursor:pointer;border:1px solid var(--c-border);border-radius:6px;padding:6px 22px 6px 8px;font:12px var(--mono);background:var(--c-surface);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;position:relative}",
    "#pane-mml .mm-dd summary::-webkit-details-marker{display:none}#pane-mml .mm-dd summary::after{content:'▾';position:absolute;right:8px;color:var(--c-muted)}",
    "#pane-mml .mm-dd .pn{position:absolute;z-index:35;left:0;min-width:100%;width:max-content;max-width:460px;max-height:280px;overflow:auto;background:var(--c-surface);border:1px solid var(--c-border);border-radius:8px;box-shadow:0 10px 28px rgba(0,0,0,.16);padding:6px 8px}",
    "#pane-mml .mm-dd label{display:flex;gap:6px;align-items:center;font:11.5px var(--mono);padding:2px 0;white-space:nowrap}#pane-mml .mm-dd label input{width:auto}#pane-mml .mm-dd select{width:64px;flex:none}",
    "#pane-mml .mm-empty{grid-column:1/-1}",
    "#pane-mml .mm-line{margin-top:10px;background:var(--mono-bg);border:1px solid var(--mono-border);color:var(--mono-text);font:13px/1.5 var(--mono);border-radius:6px;padding:9px 12px;white-space:pre-wrap;word-break:break-all;min-height:40px}",
    "#pane-mml .mm-warn{font-size:12px;margin-top:6px;max-height:90px;overflow:auto}#pane-mml .mm-warn div{padding:2px 0}#pane-mml .mm-warn .w{color:var(--c-warn)}#pane-mml .mm-warn .e{color:var(--c-danger)}",
    "#pane-mml #mx-mmlOne{display:none}",
    "@media (max-width:1100px){#pane-mml .mm-app{grid-template-columns:1fr}#pane-mml .mm-nav{position:static;height:auto;max-height:60vh}#pane-mml .mm-pan{height:auto;min-height:280px}}"
  ].join("\n");
  document.head.appendChild(st);

  pane.innerHTML =
    '<div class="mm-app">' +
    // ----- esquerda: árvore de comandos
    '<aside class="step mm-nav">' +
    '<div class="step-head"><span class="step-num">1</span><h2>Comandos</h2></div>' +
    '<label class="mm-f-lbl">Base<select id="mmlBase">' +
    BASES.map(function (b) {
      return '<option value="' + b.id + '">' + esc(b.name) + "</option>";
    }).join("") +
    "</select></label>" +
    '<label class="mm-f-lbl">Procurar<input id="mmlFind" type="search" placeholder="nome ou descrição do comando" autocomplete="off" spellcheck="false"></label>' +
    '<div id="mmlChips"></div>' +
    '<div class="mm-tree" id="mmlTree"><div class="empty-note">Carregando…</div></div>' +
    '<p class="instr u-mt-8" id="mmlInfo"></p>' +
    "</aside>" +
    '<div class="mm-main">' +
    // ----- direita, em cima: Resposta / Script / Histórico / Ajuda
    "<section>" +
    '<nav class="mm-sub" role="tablist" id="mmlTabs">' +
    '<span role="tab" tabindex="0" data-t="resp" aria-selected="true">Resposta</span>' +
    '<span role="tab" tabindex="0" data-t="scr" aria-selected="false">Script</span>' +
    '<span role="tab" tabindex="0" data-t="hist" aria-selected="false">Histórico</span>' +
    '<span role="tab" tabindex="0" data-t="help" aria-selected="false">Ajuda MML</span>' +
    "</nav>" +
    '<div class="mm-pan">' +
    '<div data-p="resp"><textarea id="mmlResp" readonly spellcheck="false" placeholder="As respostas dos comandos executados aparecem aqui (a mais nova embaixo)."></textarea>' +
    '<div class="mm-row"><button class="ghost sm" type="button" id="mmlRespCopy">Copiar resposta</button><button class="ghost sm" type="button" id="mmlRespClr">Limpar</button><span class="muted u-fs-12" id="mmlSt"></span></div></div>' +
    '<div data-p="scr" hidden><textarea id="mmlScript" spellcheck="false" placeholder="Monte o comando no editor e clique em + Adicionar ao script (ou digite aqui). Uma linha por comando; linhas // são ignoradas."></textarea>' +
    '<div class="mm-row"><button class="primary sm" type="button" id="mmlRead" title="Roda só as linhas LST/DSP no NE e mostra em Resposta">▶ Consultar LST/DSP</button>' +
    '<button class="ghost sm" type="button" id="mmlCopy">Copiar</button><button class="ghost sm" type="button" id="mmlClr">Limpar</button></div></div>' +
    '<div data-p="hist" hidden><div class="mm-scroll" id="mmlHist"></div></div>' +
    '<div data-p="help" hidden><div class="mm-scroll mm-help" id="mmlHelp"><div class="empty-note">Escolha um comando.</div></div></div>' +
    "</div>" +
    "</section>" +
    // ----- direita, embaixo: editor de comando
    '<section class="step">' +
    '<div class="step-head"><span class="step-num">2</span><h2>Editor de comando</h2>' +
    '<label class="mm-sw"><input type="checkbox" id="mmlAll"> Mostrar opcionais</label></div>' +
    '<div class="mm-bar u-mt-8">' +
    '<span class="mm-star" id="mmlFav" title="Favoritar">☆</span>' +
    '<div class="mm-q"><input id="mmlQ" type="text" autocomplete="off" spellcheck="false" placeholder="Digite o comando (ex.: LST CELL) ou cole uma linha MML e Enter"><div class="mm-sug" id="mmlSug" hidden></div></div>' +
    '<label class="mm-ne">NE<input id="mmlNe" type="text" placeholder="site da Entrada" title="Vazio = site carregado na Entrada"></label>' +
    '<button class="run" type="button" id="mmlRun" title="LST/DSP: roda e mostra em Resposta. Alteração: abre a janela de execução, com confirmação.">▶ Executar</button>' +
    "</div>" +
    '<div class="mm-meta" id="mmlMeta"></div>' +
    '<div class="mm-grid" id="mmlForm"><div class="empty-note mm-empty">Escolha um comando na árvore ou digite acima.</div></div>' +
    '<div class="mm-line" id="mmlLine">—</div>' +
    '<div class="mm-warn" id="mmlWarn"></div>' +
    '<div class="mm-row"><button class="ghost" type="button" id="mmlAdd">+ Adicionar ao script</button><button class="ghost" type="button" id="mmlCopyLine">Copiar linha</button><button class="ghost" type="button" id="mmlReset">Limpar campos</button>' +
    '<textarea id="mmlOne" hidden></textarea><span id="mmlOneAnchor"></span></div>' +
    "</section>" +
    "</div></div>";
  $("mmlAll").checked = S.all;

  // ------------------------------------------------------------------ base
  // cada pasta de data/mml é baixada uma vez só e marcada com a origem (c.src = pasta, para achar a ajuda)
  function loadPart(id) {
    if (!PART[id])
      PART[id] = fetch("data/mml/" + id + "/index.json?v=" + DATA_V)
        .then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        })
        .then(function (d) {
          d.cmds.forEach(function (c) {
            c.src = id;
            c.U = c.n.toUpperCase();
            c.L = (c.n + " " + c.d + " " + (c.g || "")).toLowerCase();
          });
          return d;
        });
    return PART[id];
  }
  // carrega a base escolhida (junta as pastas dela), monta o índice por nome e desenha a árvore
  function loadBase(ne) {
    S.ne = ne;
    LS.set("ne", ne);
    var B = BASES.filter(function (b) {
      return b.id === ne;
    })[0];
    var go = DB[ne]
      ? Promise.resolve(DB[ne])
      : Promise.all(B.parts.map(loadPart)).then(function (ds) {
          var d = { cmds: [], by: {}, src: B.parts };
          ds.forEach(function (x) {
            x.cmds.forEach(function (c) {
              if (d.by[c.U]) return; // mesmo comando nas duas pastas: fica o da 1ª
              d.by[c.U] = c;
              d.cmds.push(c);
            });
          });
          d.cmds.sort(function (a, b) {
            return a.U < b.U ? -1 : 1;
          });
          return (DB[ne] = d);
        });
    $("mmlInfo").textContent = "Carregando a base…";
    return go
      .then(function (d) {
        $("mmlInfo").textContent = d.cmds.length + " comandos · RAN20 (V100R020C10SPC270)";
        drawTree();
        drawChips();
        return d;
      })
      .catch(function (e) {
        $("mmlInfo").textContent = "✖ Não consegui carregar a base: " + e.message;
      });
  }
  function db() {
    return DB[S.ne];
  }
  $("mmlBase").addEventListener("change", function () {
    loadBase(this.value);
  });

  // ------------------------------------------------------------------ árvore de comandos
  // grupos do MAE ("A › B › C") viram pastas; com texto na busca, mostra a lista filtrada
  function drawTree() {
    var d = db(),
      el = $("mmlTree"),
      q = $("mmlFind").value.trim();
    if (!d) return;
    if (q) {
      var L = suggest(q, 300);
      el.innerHTML = L.length
        ? '<div class="mm-flat">' + L.map(leaf).join("") + "</div>"
        : '<div class="empty-note">Nenhum comando com “' + esc(q) + "”.</div>";
      return;
    }
    var root = { k: {}, c: [] };
    d.cmds.forEach(function (c) {
      if (c.hide) return;
      var node = root;
      (c.g || "Outros").split(" › ").forEach(function (g) {
        node = node.k[g] || (node.k[g] = { k: {}, c: [], n: 0 });
        node.n++;
      });
      node.c.push(c);
    });
    // pasta → <details> com contagem; comandos da pasta no fim
    function draw(node) {
      return (
        Object.keys(node.k)
          .map(function (g) {
            var x = node.k[g];
            return "<details><summary>" + esc(g) + " <i>" + x.n + "</i></summary>" + draw(x) + "</details>";
          })
          .join("") + node.c.map(leaf).join("")
      );
    }
    el.innerHTML = draw(root);
  }
  function leaf(c) {
    return (
      '<span class="mm-leaf' +
      (S.cmd === c ? " on" : "") +
      '" data-c="' +
      esc(c.U) +
      '" title="' +
      esc(c.n + " — " + c.d + "\n" + (c.g || "")) +
      '">' +
      esc(c.n) +
      "<small>" +
      esc(c.d) +
      "</small></span>"
    );
  }
  $("mmlFind").addEventListener("input", drawTree);
  $("mmlTree").addEventListener("click", function (e) {
    var l = e.target.closest("[data-c]");
    if (l) openCmd(db().by[l.getAttribute("data-c")]);
  });

  // ------------------------------------------------------------------ favoritos e recentes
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
      (f.length ? '<div class="mm-sec">★ Favoritos</div><div class="mm-chips">' + f.map(chip).join("") + "</div>" : "") +
      (h.length ? '<div class="mm-sec">Recentes</div><div class="mm-chips">' + h.slice(0, 8).map(chip).join("") + "</div>" : "");
  }
  $("mmlChips").addEventListener("click", function (e) {
    var c = e.target.closest("[data-c]");
    if (c && db() && db().by[c.getAttribute("data-c")]) openCmd(db().by[c.getAttribute("data-c")]);
  });
  function pushRecent(n) {
    var h = LS.get("hist." + S.ne, []).filter(function (x) {
      return x !== n;
    });
    h.unshift(n);
    LS.set("hist." + S.ne, h.slice(0, 20));
    drawChips();
  }
  $("mmlFav").addEventListener("click", function () {
    if (!S.cmd) return;
    var f = favs(),
      k = f.indexOf(S.cmd.U);
    if (k >= 0) f.splice(k, 1);
    else f.unshift(S.cmd.U);
    LS.set("fav." + S.ne, f);
    drawStar();
    drawChips();
  });
  function drawStar() {
    var on = !!S.cmd && favs().indexOf(S.cmd.U) >= 0;
    $("mmlFav").textContent = on ? "★" : "☆";
    $("mmlFav").classList.toggle("on", on);
  }

  // ------------------------------------------------------------------ autocomplete do editor
  // sugestões: começa com o texto → contém no nome → todas as palavras na descrição/grupo
  function suggest(q, max) {
    var d = db();
    if (!d) return [];
    q = q.trim();
    if (!q) return [];
    var U = q.toUpperCase().replace(/\s+/g, " "),
      UN = U.replace(/\s/g, ""),
      words = q.toLowerCase().split(/\s+/),
      a = [],
      b = [],
      c = [];
    d.cmds.forEach(function (x) {
      if (x.hide) return;
      if (x.U.indexOf(U) === 0) a.push(x);
      else if (x.U.replace(/\s/g, "").indexOf(UN) >= 0) b.push(x);
      else if (
        words.every(function (w) {
          return x.L.indexOf(w) >= 0;
        })
      )
        c.push(x);
    });
    return a.concat(b, c).slice(0, max || 40);
  }
  function drawSug() {
    var el = $("mmlSug");
    if (!S.sug.length) return (el.hidden = true);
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
    S.sug = /:/.test(this.value) ? [] : suggest(this.value);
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
      if (/[:;]/.test(v)) return fromLine(v);
      var ex = db() && db().by[v.toUpperCase().replace(/\s+/g, " ")];
      if (ex) return openCmd(ex);
      if (S.sug[S.sel]) openCmd(S.sug[S.sel]);
    } else if (e.key === "Escape") $("mmlSug").hidden = true;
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

  // ------------------------------------------------------------------ regras do formulário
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
      req = {},
      changed = true;
    S.cmd.p.forEach(function (p) {
      (p.cs || []).forEach(function (c) {
        (c.o || []).forEach(function (i) {
          ctl[i] = 1;
        });
      });
    });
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
    if (p.mv) return v.length ? v.join("&") : "";
    if (p.t === "fieldarray")
      return Object.keys(v)
        .filter(function (k) {
          return v[k] !== "";
        })
        .map(function (k) {
          return k + "-" + v[k];
        })
        .join("&");
    if (p.t === "complex")
      return v.some(function (x) {
        return x !== "" && x != null;
      })
        ? v.join("&")
        : "";
    if (p.t === "string" || p.t === "password" || p.t === "IPv4" || p.t === "IPv6") return '"' + String(v).replace(/"/g, "") + '"';
    return String(v).trim();
  }
  function rangeTxt(p) {
    return (p.r || [])
      .map(function (r) {
        return r[1] == null ? r[0] : r[0] + "~" + r[1];
      })
      .join(", ");
  }
  // confere faixa/tamanho/formato; devolve o texto do erro ou ""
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
      var n = +v;
      return p.r.some(function (r) {
        return n >= r[0] && n <= (r[1] == null ? r[0] : r[1]);
      })
        ? ""
        : "fora da faixa " + rangeTxt(p);
    }
    return "";
  }
  // linha MML completa + pendências (obrigatório vazio, fora da faixa) + avisos do MAE para os parâmetros usados
  function buildLine() {
    var L = layout(),
      parts = [],
      errs = [],
      used = [];
    S.cmd.p.forEach(function (p) {
      if (!L.vis[p.i]) return;
      var v = mmlVal(p),
        e = check(p);
      if (e) errs.push(p.n.toUpperCase() + ": " + e);
      if (v === "") {
        if (L.req[p.i]) errs.push(p.n.toUpperCase() + ": obrigatório");
        return;
      }
      parts.push(p.n.toUpperCase() + "=" + v);
      used.push(p.n.toUpperCase());
    });
    var warns = (S.cmd.cf || [])
      .filter(function (c) {
        return c.p.some(function (x) {
          return used.indexOf(x.toUpperCase()) >= 0;
        });
      })
      .map(function (c) {
        return c.m;
      });
    return { line: S.cmd.n + ":" + parts.join(",") + ";", errs: errs, warns: warns, L: L };
  }

  // ------------------------------------------------------------------ editor
  // abre o comando (valores vazios ou os da linha colada), marca na árvore e busca a ajuda
  function openCmd(c, vals) {
    if (!c) return;
    S.cmd = c;
    S.V = vals || {};
    $("mmlQ").value = c.n;
    $("mmlSug").hidden = true;
    pushRecent(c.U);
    [].forEach.call($("mmlTree").querySelectorAll(".mm-leaf"), function (x) {
      x.classList.toggle("on", x.getAttribute("data-c") === c.U);
    });
    $("mmlMeta").innerHTML =
      "<b>" +
      esc(c.d) +
      "</b><span>·</span><span>" +
      esc(c.g || "") +
      "</span>" +
      (c.r ? '<span class="mm-risk r' + c.r + '">' + (c.r >= 3 ? "risco alto" : "risco") + "</span>" : "");
    drawStar();
    drawForm();
    loadHelp(c);
  }
  function plain(html) {
    var d = document.createElement("div");
    d.innerHTML = html || "";
    return d.textContent.trim();
  }
  // controle de cada tipo de parâmetro (lista, lista múltipla, switches, sub-campos, texto, número)
  function ctrl(p) {
    var v = S.V[p.i];
    if (p.mv || p.t === "fieldarray") {
      var sum, body;
      if (p.mv) {
        var sel = v || [];
        sum = sel.length ? sel.join("&") : "-Selecione-";
        body = p.e
          .map(function (e) {
            return (
              '<label><input type="checkbox" data-i="' +
              p.i +
              '" data-m="' +
              esc(e[0]) +
              '"' +
              (sel.indexOf(e[0]) >= 0 ? " checked" : "") +
              ">" +
              esc(e[0]) +
              (e[1] ? " (" + esc(e[1]) + ")" : "") +
              "</label>"
            );
          })
          .join("");
      } else {
        var o = v || {};
        sum = mmlVal(p) || "-Não alterar-";
        body = p.f
          .map(function (f) {
            var x = o[f[0]] == null ? "" : o[f[0]];
            return (
              '<label><select data-i="' +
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
          .join("");
      }
      return (
        '<details class="mm-dd" data-dd="' +
        p.i +
        '"><summary title="' +
        esc(sum) +
        '">' +
        esc(sum) +
        '</summary><div class="pn">' +
        body +
        "</div></details>"
      );
    }
    if (p.t === "enum")
      return (
        '<select data-i="' +
        p.i +
        '"><option value="">' +
        (p.df != null ? "-Padrão " + esc(p.df) + "-" : "-Selecione-") +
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
              (e[1] ? " (" + esc(e[1]) + ")" : "") +
              "</option>"
            );
          })
          .join("") +
        "</select>"
      );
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
              esc(c[0] + (c[1] != null ? " " + c[1] + "~" + c[2] : "")) +
              '">'
            );
          })
          .join("") +
        "</div>"
      );
    }
    var num = !p.t && p.r,
      one = num && p.r.length === 1,
      ph = p.t === "string" ? (p.l ? (p.l[0] || 0) + "–" + p.l[1] + " car." : "") : p.t === "IPv4" ? "0.0.0.0" : num ? rangeTxt(p) : "";
    if (p.df != null) ph = "padrão " + p.df + (ph ? " · " + ph : "");
    return (
      '<input data-i="' +
      p.i +
      '" type="' +
      (p.t === "password" ? "password" : one ? "number" : "text") +
      '"' +
      (one ? ' min="' + p.r[0][0] + '" max="' + (p.r[0][1] == null ? p.r[0][0] : p.r[0][1]) + '"' : "") +
      ' autocomplete="off" spellcheck="false" value="' +
      esc(v == null ? "" : v) +
      '" placeholder="' +
      esc(ph) +
      '">'
    );
  }
  // painel de parâmetros: grade com rótulo à direita (descrição + NOME), obrigatórios em vermelho com *
  function drawForm() {
    var c = S.cmd;
    if (!c) return;
    var L = layout(),
      hp = (S.help && S.help.p) || {};
    var vis = c.p.filter(function (p) {
      return L.vis[p.i];
    });
    var ps = vis.filter(function (p) {
      return S.all || L.req[p.i] || mmlVal(p) !== "";
    });
    var hid = vis.length - ps.length;
    $("mmlForm").innerHTML =
      (ps.length
        ? ps
            .map(function (p) {
              var e = check(p),
                N = p.n.toUpperCase();
              return (
                '<div class="mm-f' +
                (L.req[p.i] ? " req" : "") +
                (e ? " bad" : "") +
                '" data-p="' +
                p.i +
                '"><div class="lb" data-h="' +
                esc(N) +
                '" title="' +
                esc((e ? "⚠ " + e + "\n\n" : "") + (plain(hp[N]).slice(0, 900) || p.d) + "\n\nClique: ajuda completa") +
                '">' +
                (L.req[p.i] ? "* " : "") +
                esc(p.d) +
                "<span>(" +
                esc(N) +
                ")</span></div>" +
                ctrl(p) +
                "</div>"
              );
            })
            .join("")
        : '<div class="empty-note mm-empty">' + (c.p.length ? "Sem parâmetros obrigatórios." : "Comando sem parâmetros.") + "</div>") +
      (hid > 0 ? '<div class="mm-empty muted u-fs-12">' + hid + " opcionais escondidos — ligue “Mostrar opcionais”.</div>" : "");
    drawLine();
  }
  // linha MML montada + pendências e avisos
  function drawLine() {
    if (!S.cmd) return;
    var b = buildLine();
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
  // digitação: guarda o valor; campo que abre/fecha outros redesenha a grade, os demais só atualizam a linha
  function onField(e) {
    var t = e.target,
      i = t.getAttribute && t.getAttribute("data-i");
    if (i == null) return;
    i = +i;
    var p = P(i);
    if (t.hasAttribute("data-m"))
      S.V[i] = [].filter
        .call($("mmlForm").querySelectorAll('[data-i="' + i + '"][data-m]'), function (x) {
          return x.checked;
        })
        .map(function (x) {
          return x.getAttribute("data-m");
        });
    else if (t.hasAttribute("data-f")) (S.V[i] = S.V[i] || {})[t.getAttribute("data-f")] = t.value;
    else if (t.hasAttribute("data-c")) {
      var a =
        S.V[i] ||
        (S.V[i] = p.c.map(function () {
          return "";
        }));
      a[+t.getAttribute("data-c")] = t.value.trim();
    } else S.V[i] = t.value;
    if (p.cs) {
      var wasOpen = !!t.closest("details");
      drawForm();
      var dd = $("mmlForm").querySelector('[data-dd="' + i + '"]');
      if (wasOpen && dd) dd.open = true;
      return;
    }
    var box = t.closest(".mm-f");
    if (box) {
      box.classList.toggle("bad", !!check(p));
      var sm = box.querySelector("summary");
      if (sm) sm.textContent = mmlVal(p) || (p.mv ? "-Selecione-" : "-Não alterar-");
    }
    drawLine();
  }
  $("mmlForm").addEventListener("input", onField);
  $("mmlForm").addEventListener("change", onField);
  // clique no rótulo: abre a Ajuda MML já no parâmetro
  $("mmlForm").addEventListener("click", function (e) {
    var lb = e.target.closest(".lb");
    if (!lb) return;
    showTab("help");
    [].forEach.call($("mmlHelp").querySelectorAll(".hp.on"), function (x) {
      x.classList.remove("on");
    });
    var h = $("mmlHelp").querySelector('[data-hp="' + lb.getAttribute("data-h") + '"]');
    if (h) {
      h.classList.add("on");
      h.scrollIntoView({ block: "nearest" });
    }
  });
  // fecha a lista suspensa aberta ao clicar fora dela
  document.addEventListener("click", function (e) {
    [].forEach.call(pane.querySelectorAll("details.mm-dd[open]"), function (d) {
      if (!d.contains(e.target)) d.open = false;
    });
  });
  $("mmlAll").addEventListener("change", function () {
    S.all = this.checked;
    LS.set("all", S.all);
    drawForm();
  });
  $("mmlReset").addEventListener("click", function () {
    S.V = {};
    drawForm();
  });
  $("mmlCopyLine").addEventListener("click", function () {
    if (S.cmd) copyTxt(buildLine().line, this);
  });
  $("mmlAdd").addEventListener("click", function () {
    if (!S.cmd) return;
    var b = buildLine();
    if (b.errs.length && !confirm("Há pendências:\n\n" + b.errs.join("\n") + "\n\nAdicionar assim mesmo?")) return;
    var ta = $("mmlScript");
    ta.value = (ta.value.replace(/\s+$/, "") ? ta.value.replace(/\s+$/, "") + "\n" : "") + b.line;
    ta.dispatchEvent(new Event("input"));
    showTab("scr");
  });

  // ------------------------------------------------------------------ ajuda
  // ajuda do comando: função, observações, significado de cada parâmetro, exemplo e campos da saída
  function loadHelp(c) {
    S.help = null;
    var el = $("mmlHelp");
    if (!c.h) return (el.innerHTML = '<div class="empty-note">Sem ajuda para este comando.</div>');
    el.innerHTML = '<p class="muted">Carregando ajuda…</p>';
    fetch("data/mml/" + c.src + "/help/" + c.h + ".json?v=" + DATA_V)
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (h) {
        if (S.cmd !== c) return;
        S.help = h;
        var ps = Object.keys(h.p || {});
        el.innerHTML =
          "<h3>" +
          esc(h.t) +
          "</h3>" +
          (h.f ? "<h4>Função</h4>" + h.f : "") +
          (h.nt ? "<h4>Observações</h4>" + h.nt : "") +
          (ps.length
            ? "<h4>Parâmetros</h4>" +
              ps
                .map(function (k) {
                  return '<div class="hp" data-hp="' + esc(k) + '"><b>' + esc(k) + "</b>" + h.p[k] + "</div>";
                })
                .join("")
            : "") +
          (h.ex ? "<h4>Exemplo</h4><pre>" + esc(h.ex) + "</pre>" : "") +
          (h.o
            ? "<h4>Campos da saída</h4>" +
              h.o
                .map(function (o) {
                  return '<div class="hp"><b>' + esc(o[0]) + "</b>" + o[1] + "</div>";
                })
                .join("")
            : "");
        drawForm(); // os rótulos ganham o significado no title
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
      $("mmlMeta").innerHTML = '<span class="u-c-c-danger">✖ Comando não encontrado nesta base: ' + esc(m ? m[1] : line) + "</span>";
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
      c.p.forEach(function (p) {
        if (p.n.toUpperCase() !== name) return;
        if (p.mv) V[p.i] = val.split("&");
        else if (p.t === "fieldarray") {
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

  // ------------------------------------------------------------------ abas de cima
  function showTab(t) {
    S.tab = t;
    [].forEach.call($("mmlTabs").children, function (b) {
      b.setAttribute("aria-selected", b.getAttribute("data-t") === t ? "true" : "false");
    });
    [].forEach.call(pane.querySelectorAll(".mm-pan>[data-p]"), function (p) {
      p.hidden = p.getAttribute("data-p") !== t;
    });
  }
  $("mmlTabs").addEventListener("click", function (e) {
    var b = e.target.closest("[data-t]");
    if (b) showTab(b.getAttribute("data-t"));
  });
  $("mmlTabs").addEventListener("keydown", function (e) {
    var b = e.target.closest("[data-t]");
    if (b && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      showTab(b.getAttribute("data-t"));
    }
  });

  // ------------------------------------------------------------------ execução
  function neName() {
    var v = ($("mmlNe").value || "").trim().toUpperCase();
    if (v) return v;
    var l = $("neLbl");
    return l ? l.textContent.split("·")[0].trim() : "";
  }
  function hora() {
    return new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  }
  // copia o texto e mostra "Copiado!" no botão por 1,4 s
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
  // histórico da sessão (clique numa linha → o comando volta para o editor)
  function drawHist() {
    $("mmlHist").innerHTML = S.hist.length
      ? "<table><thead><tr><th>Hora</th><th>NE</th><th>Comando</th><th>Resultado</th></tr></thead><tbody>" +
        S.hist
          .map(function (h, k) {
            return (
              '<tr data-h="' +
              k +
              '" class="u-cur-pointer"><td>' +
              esc(h.t) +
              "</td><td>" +
              esc(h.ne) +
              '</td><td class="u-ff-consolas-monospace">' +
              esc(h.cmd) +
              "</td><td>" +
              (h.ok ? "✓ " : "✖ ") +
              esc(h.msg || "") +
              "</td></tr>"
            );
          })
          .join("") +
        "</tbody></table>"
      : '<div class="empty-note">Nada executado nesta sessão.</div>';
  }
  $("mmlHist").addEventListener("click", function (e) {
    var r = e.target.closest("[data-h]");
    if (r) fromLine(S.hist[+r.getAttribute("data-h")].cmd);
  });
  // roda leituras (LST/DSP) no NE pelo MAE e acrescenta as respostas (eco %% para o clique no comando)
  async function runRead(cmds) {
    var stEl = $("mmlSt"),
      ne = neName(),
      M = window.MAE;
    showTab("resp");
    if (!ne) return (stEl.textContent = "Carregue o site na Entrada ou digite o NE.");
    if (!M) return (stEl.textContent = "Painel do MAE não carregado.");
    var ms = M.state();
    if (!ms.online || !ms.logged) return (stEl.textContent = "Conecte no MAE (aba Entrada → Executar no MAE).");
    if (ms.busy) return (stEl.textContent = "O painel do MAE está ocupado — tente em instantes.");
    stEl.textContent = "executando em " + ne + "…";
    M.setBusy(true, "a aba Comandos MML");
    var h = hora();
    try {
      var r = await M.api("/run", { ne: ne, cmds: cmds });
      if (!Array.isArray(r)) throw new Error("resposta inválida do helper");
      if (r[0] && /^REG NE/i.test(r[0].cmd || "") && !r[0].ok) throw new Error("REG NE falhou para " + ne);
      r = r.filter(function (y) {
        return !/^(REG|UNREG) NE/i.test(y.cmd || "");
      });
      var ta = $("mmlResp");
      ta.value =
        (ta.value ? ta.value.replace(/\s+$/, "") + "\n\n" : "") +
        r
          .map(function (y) {
            S.hist.unshift({ t: h, ne: ne, cmd: y.cmd || "", ok: /RETCODE\s*=\s*0\b/.test(y.resp || "") });
            return "%%/*0*/" + (y.cmd || "") + "%%\n" + (y.resp || "");
          })
          .join("\n");
      ta.scrollTop = ta.scrollHeight;
      stEl.textContent = ne + " · " + h + " ✓";
    } catch (e) {
      stEl.textContent = "✖ " + e.message;
      S.hist.unshift({ t: h, ne: ne, cmd: cmds.join(" "), ok: false, msg: e.message });
    } finally {
      await M.api("/unreg", {}).catch(function () {});
      M.setBusy(false);
      drawHist();
    }
  }
  // ▶ Executar: leitura roda direto; alteração vai para a janela de execução (confirmação, como o ▶ Executar no site)
  $("mmlRun").addEventListener("click", function () {
    if (!S.cmd) return $("mmlQ").focus();
    var b = buildLine();
    if (b.errs.length && !confirm("Há pendências:\n\n" + b.errs.join("\n") + "\n\nExecutar assim mesmo?")) return;
    if (/^(LST|DSP) /.test(S.cmd.U)) return runRead([b.line]);
    $("mmlOne").value = b.line;
    S.hist.unshift({ t: hora(), ne: neName(), cmd: b.line, ok: true, msg: "enviado para a janela de execução" });
    drawHist();
    var x = $("mx-mmlOne");
    if (x) x.click();
  });
  $("mmlRead").addEventListener("click", function () {
    var cmds = $("mmlScript")
      .value.split("\n")
      .map(function (l) {
        return l.trim();
      })
      .filter(function (l) {
        return /^(LST|DSP)\s/i.test(l);
      });
    if (!cmds.length) {
      showTab("resp");
      $("mmlSt").textContent = "Nenhuma linha LST/DSP no script (o resto vai pelo ▶ Executar no site).";
      return;
    }
    runRead(cmds);
  });
  $("mmlCopy").addEventListener("click", function () {
    copyTxt($("mmlScript").value, this);
  });
  $("mmlClr").addEventListener("click", function () {
    $("mmlScript").value = "";
  });
  $("mmlRespCopy").addEventListener("click", function () {
    copyTxt($("mmlResp").value, this);
  });
  $("mmlRespClr").addEventListener("click", function () {
    $("mmlResp").value = "";
    $("mmlSt").textContent = "";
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
  drawHist();
  var started = false;
  // carrega a base só quando a aba abre pela primeira vez
  function onShow() {
    if (started) return;
    started = true;
    loadBase(ne0);
  }
  new MutationObserver(function () {
    if (!pane.hidden) onShow();
  }).observe(pane, { attributes: true, attributeFilter: ["hidden"] });
  if (!pane.hidden) onShow();

  window.MML = { onShow: onShow, neName: neName, _t: { S: S, DB: DB, buildLine: buildLine, fromLine: fromLine } };
})();
