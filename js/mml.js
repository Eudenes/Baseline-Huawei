/* Aba 16 · Comandos MML — editor de comandos no mesmo arranjo do MML Command do MAE, ocupando a tela até embaixo:
   à esquerda o site (NE) e a árvore de comandos (BBU/comum, eNodeB e NodeB juntos; busca, favoritos, recentes);
   à direita, em cima, Resposta / Histórico / Ajuda MML (altura ajustável arrastando a barra) e, embaixo, o editor:
   comando com autocomplete, grade de parâmetros e o SCRIPT (caixa escura editável, um comando por linha, aceita listas
   grandes). A linha do comando aberto acompanha o formulário e vice-versa; clicar numa linha do script abre aquele
   comando no formulário e na árvore. ▶ Executar roda o script (ou só as linhas selecionadas) e a resposta vem
   direto no site, uma resposta por vez (ACT SOFTWARE/CFGFILE e RST de site pedem "ATIVAR <NE>").
   Base RAN20 extraída do software da BTS (tools/mml_extract.py → data/mml/<pasta>/index.json + help/<id>.json).
   Exporta window.MML. */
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

  // pastas de data/mml que formam a base única (comando repetido: vale o da 1ª pasta da lista)
  var PARTS = [
    { id: "comm", name: "BBU / comum" },
    { id: "enodeb", name: "eNodeB · LTE" },
    { id: "nodeb", name: "NodeB · 3G" },
    { id: "gnodeb", name: "gNodeB · NR" }
  ];
  var DATA_V = "20261222a"; // sobe quando a base em data/mml mudar (cache do navegador)

  // Glossário do estado:
  //   DB = base única {cmds (sem repetidos), by: {NOME: cmd}, parts: {pasta: [cmds]}}
  //   S.cmd comando aberto · S.V valores por índice do parâmetro · S.help ajuda do comando
  //   S.line linha do script ligada ao formulário (-1 = nenhuma) · S.sync true enquanto o script é reescrito pelo formulário
  //   S.touched a linha atual já foi trabalhada (campo mexido, Enter no comando, linha do script) — senão o próximo comando escolhido
  //   na árvore usa a mesma linha (só navegando)
  //   S.sug sugestões do autocomplete · S.sel sugestão destacada · S.all mostrar opcionais · S.tab aba de cima
  //   S.hist execuções da sessão [{t, ne, cmd, ok, msg}] · S.hi posição no histórico do ↑ (−1 = fora) · S.hiKeep texto antes do ↑
  //   S.blk seleção em coluna no script {a:{l,c}, b:{l,c}} (Alt + arrastar) ou null
  // Comando (index.json): n nome, d descrição, g grupo "A › B", r risco, cf avisos [{p, m}], h id da ajuda, m obrigatórios,
  //   src pasta de origem, p parâmetros. Parâmetro: i índice, n nome, d descrição, t tipo (enum/fieldarray/string/complex/
  //   IPv4/IPv6/password; sem t = número), df padrão, r faixas, l tamanho, e lista, mv escolha múltipla, f switches,
  //   c sub-campos, cs condicionais [{v, x, o: abre, m: obriga}], pr formato.
  var DB = null,
    S = {
      cmd: null,
      V: {},
      help: null,
      line: -1,
      sync: false,
      touched: false,
      hi: -1,
      hiKeep: "",
      blk: null,
      sug: [],
      sel: 0,
      all: true,
      tab: "resp",
      hist: []
    };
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
    // campos no mesmo visual das outras abas (BKP/SW): borda fina, cantos 6px, foco vermelho suave
    "#pane-mml input[type=text],#pane-mml input[type=search],#pane-mml input[type=number],#pane-mml input[type=password],#pane-mml select,#pane-mml textarea{font-family:var(--font);font-size:13px;padding:7px 9px;border:1px solid var(--c-border);border-radius:6px;background:var(--c-surface);color:var(--c-text)}",
    "#pane-mml input:focus,#pane-mml select:focus,#pane-mml textarea:focus{outline:none;border-color:var(--c-accent);box-shadow:0 0 0 3px rgba(199,0,11,.12)}",
    // arranjo de tela cheia: altura calculada pelo JS (fit) até o fim da janela
    "#pane-mml .mm-app{display:grid;grid-template-columns:var(--mm-nav-w,310px) 12px minmax(0,1fr);height:600px}",
    "#pane-mml .mm-vsplit{cursor:col-resize;display:flex;align-items:center;justify-content:center;user-select:none}",
    "#pane-mml .mm-vsplit::before{content:'';width:4px;height:56px;border-radius:3px;background:var(--c-border)}#pane-mml .mm-vsplit:hover::before,#pane-mml .mm-vsplit.drag::before{background:var(--c-accent)}",
    // rodapé some só nesta aba (ela ocupa a tela toda)
    "body.mml-on .app-foot{display:none}",
    "#pane-mml .mm-nav{display:flex;flex-direction:column;min-height:0;margin:0}",
    "#pane-mml .mm-main{display:flex;flex-direction:column;min-width:0;min-height:0}",
    "#pane-mml .mm-f-lbl{display:flex;flex-direction:column;gap:4px;font-size:12.5px;font-weight:600;color:var(--c-muted);margin-top:8px}",
    "#pane-mml .mm-f-lbl input{width:100%}#pane-mml .mm-site input{font-family:var(--mono);font-weight:600;text-transform:uppercase}",
    "#pane-mml .mm-chips{display:flex;flex-wrap:wrap;gap:4px;margin-top:4px}",
    "#pane-mml .mm-chip{font:11.5px var(--mono);border:1px solid var(--c-border);border-radius:12px;padding:2px 8px;cursor:pointer;background:var(--c-alt);color:var(--c-text)}",
    "#pane-mml .mm-chip:hover{border-color:var(--c-accent);color:var(--c-accent)}",
    "#pane-mml .mm-sec{font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.05em;color:var(--c-muted);margin:10px 0 2px}",
    // árvore: hierarquia com setas, linhas-guia por nível, pasta em negrito e contagem em selo
    "#pane-mml .mm-tree{position:relative;flex:1;overflow:auto;border:1px solid var(--c-border);border-radius:8px;padding:6px 6px 10px;margin-top:10px;font-size:12.5px;background:var(--c-surface);min-height:120px}",
    "#pane-mml .mm-tree details>div{margin-left:9px;padding-left:9px;border-left:1px dashed var(--c-border)}",
    "#pane-mml .mm-tree summary{list-style:none;cursor:pointer;padding:3px 6px;border-radius:5px;color:var(--c-text);display:flex;align-items:center;gap:6px}",
    "#pane-mml .mm-tree summary::-webkit-details-marker{display:none}",
    "#pane-mml .mm-tree summary::before{content:'▸';color:var(--c-muted);font-size:11px;width:10px;transition:transform .12s}",
    "#pane-mml .mm-tree details[open]>summary::before{transform:rotate(90deg)}",
    "#pane-mml .mm-tree summary:hover{background:var(--c-alt)}",
    "#pane-mml .mm-tree summary i{margin-left:auto;font-style:normal;font-size:10.5px;color:var(--c-muted);background:var(--c-alt);border:1px solid var(--c-border);border-radius:9px;padding:0 6px}",
    "#pane-mml .mm-tree .l0>summary{font-weight:700;color:var(--c-accent);text-transform:uppercase;font-size:11.5px;letter-spacing:.05em;border-bottom:1px solid var(--c-line2);border-radius:0;margin-top:4px}",
    "#pane-mml .mm-tree .l1>summary{font-weight:600}",
    "#pane-mml .mm-leaf{display:block;padding:2px 6px;border-radius:5px;cursor:pointer;font-family:var(--mono);font-size:12px;color:var(--c-link);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#pane-mml .mm-leaf:hover{background:var(--c-alt)}#pane-mml .mm-leaf.on{background:var(--c-accent);color:#fff}",
    "#pane-mml .mm-leaf small{font-family:var(--font);color:var(--c-muted);margin-left:6px}#pane-mml .mm-leaf.on small{color:#fff}",
    // saída (Resposta / Histórico / Ajuda): abas no mesmo visual das abas da BKP/SW; altura ajustável pela barra
    "#pane-mml .mm-sub{display:flex;flex-wrap:wrap;gap:4px;padding:0 0 0 10px;align-items:flex-end}",
    "#pane-mml .mm-sub [role=tab]{font:700 12.5px var(--font);text-transform:uppercase;letter-spacing:.06em;background:var(--c-ghost);border:1px solid var(--c-ghost-h);border-bottom:0;border-radius:9px 9px 0 0;padding:8px 16px;cursor:pointer;color:#3d4656;user-select:none}",
    "#pane-mml .mm-sub [role=tab]:hover{background:var(--c-alt);color:var(--c-text)}",
    "#pane-mml .mm-sub [role=tab][aria-selected=true]{background:var(--c-accent);border-color:var(--c-accent);color:#fff;padding-top:10px}",
    "#pane-mml .mm-pan{border:1px solid var(--c-border);border-top:3px solid var(--c-accent);border-radius:0 10px 10px 10px;background:var(--c-surface);padding:10px 12px;height:280px;display:flex;flex-direction:column;min-height:110px;flex:0 1 auto}",
    // a resposta encolhe (até 110 px) quando a janela é baixa, para o editor caber sem rolar a página
    "#pane-mml .mm-out{display:flex;flex-direction:column;flex:0 1 auto;min-height:0}",
    "#pane-mml .mm-pan>[data-p]{flex:1;display:flex;flex-direction:column;min-height:0}#pane-mml .mm-pan>[data-p][hidden]{display:none}",
    "#pane-mml .mm-pan textarea{flex:1;width:100%;resize:none;font-family:var(--mono);font-size:12px;line-height:1.45;min-height:0;background:var(--c-alt)}",
    "#pane-mml .mm-split{height:12px;cursor:row-resize;display:flex;align-items:center;justify-content:center;flex:none;user-select:none}",
    "#pane-mml .mm-split::before{content:'';width:56px;height:4px;border-radius:3px;background:var(--c-border)}#pane-mml .mm-split:hover::before,#pane-mml .mm-split.drag::before{background:var(--c-accent)}",
    "#pane-mml .mm-row{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}",
    "#pane-mml .mm-find{display:flex;gap:4px;align-items:center}#pane-mml .mm-find input{width:220px;padding:5px 8px;font-family:var(--mono);font-size:12.5px}",
    "#pane-mml .mm-scroll{flex:1;overflow:auto;min-height:0}",
    "#pane-mml .mm-help{font-size:12.5px;line-height:1.5}#pane-mml .mm-help h3{margin:0 0 6px;font-size:14px}",
    "#pane-mml .mm-help h4{margin:12px 0 4px;font-size:12px;text-transform:uppercase;letter-spacing:.04em;color:var(--c-muted)}",
    "#pane-mml .mm-help p{margin:3px 0}#pane-mml .mm-help pre{white-space:pre-wrap;font:12px var(--mono);background:var(--c-alt);padding:8px;border-radius:6px}",
    "#pane-mml .mm-help .hp{border-top:1px solid var(--c-line2);padding:6px 4px}#pane-mml .mm-help .hp b{font-family:var(--mono)}#pane-mml .mm-help .hp.on{background:var(--c-note-bg)}",
    // editor (ocupa o resto da altura)
    "#pane-mml .mm-ed{flex:1;display:flex;flex-direction:column;min-height:auto;margin:0}",
    "#pane-mml .mm-bar{display:flex;gap:8px;align-items:center;flex-wrap:wrap}",
    "#pane-mml .mm-q{position:relative;flex:1;min-width:260px}#pane-mml .mm-q input{width:100%;font-family:var(--mono);font-size:14px;font-weight:600;padding:8px 10px}",
    "#pane-mml .mm-star{font-size:20px;line-height:1;cursor:pointer;color:var(--c-muted);user-select:none;padding:4px}#pane-mml .mm-star.on{color:var(--c-gold)}",
    "#pane-mml .mm-sug{position:absolute;left:0;right:0;top:100%;z-index:40;background:var(--c-surface);border:1px solid var(--c-border);border-radius:8px;box-shadow:0 10px 28px rgba(0,0,0,.16);max-height:340px;overflow:auto;margin-top:3px}",
    "#pane-mml .mm-sug div{padding:6px 10px;cursor:pointer;border-bottom:1px solid var(--c-line2);font-size:12.5px}#pane-mml .mm-sug div.on,#pane-mml .mm-sug div:hover{background:var(--c-alt)}",
    "#pane-mml .mm-sug b{font-family:var(--mono)}#pane-mml .mm-sug small{display:block;color:var(--c-muted);font-size:11px}",
    "#pane-mml .mm-meta{display:flex;flex-wrap:wrap;gap:8px;align-items:center;font-size:12px;color:var(--c-muted);margin:8px 0;min-height:18px}",
    "#pane-mml .mm-meta b{color:var(--c-text)}#pane-mml .mm-meta[hidden]{display:none}",
    "#pane-mml .mm-edh{display:flex;align-items:center;gap:12px;flex-wrap:nowrap;margin-bottom:10px}#pane-mml .mm-edh h2{white-space:nowrap;margin:0}",
    "#pane-mml .mm-edh .mm-bar{flex:1;min-width:0;flex-wrap:nowrap}#pane-mml .mm-edh .mm-sw{margin-left:4px;white-space:nowrap}",
    "#pane-mml #mmlSt{margin-left:auto;align-self:center;text-align:right;padding-right:4px}",
    // trilhos de ícones à direita da resposta e do script (v8.13): mais área útil; o nome aparece ao passar o mouse
    "#pane-mml .mm-tw{flex:1;display:flex;gap:8px;min-height:0}#pane-mml .mm-tws{flex:0 0 auto;margin-top:4px}",
    "#pane-mml .mm-twa{flex:1;position:relative;display:flex;min-width:0;min-height:0}#pane-mml .mm-tws .mm-swrap{flex:1;margin-top:0;min-width:0}",
    "#pane-mml .mm-rail{display:flex;flex-direction:column;gap:6px;flex:0 0 34px}#pane-mml .mm-rail-sp{flex:1;min-height:4px}",
    "#pane-mml .mm-ib{position:relative;width:34px;height:34px;padding:0;display:inline-flex;align-items:center;justify-content:center;color:var(--c-text2,#3d4656)}",
    "#pane-mml .mm-ib:hover:not(:disabled){color:var(--c-accent)}#pane-mml .mm-ib:disabled{opacity:.4;cursor:default}",
    "#pane-mml .mm-ib.on{color:var(--c-accent);box-shadow:inset 0 0 0 1.5px var(--c-accent)}#pane-mml .mm-ib.done{color:var(--c-ok)}",
    "#pane-mml .mm-ib::after{content:attr(data-tip);position:absolute;right:calc(100% + 8px);top:50%;transform:translate(4px,-50%);background:var(--c-text);color:#fff;font:600 12px/1 var(--font);letter-spacing:0;text-transform:none;padding:7px 10px;border-radius:6px;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .12s ease .3s,transform .12s ease .3s;z-index:30;box-shadow:0 4px 14px rgba(0,0,0,.18)}",
    "#pane-mml .mm-ib:hover::after,#pane-mml .mm-ib:focus-visible::after{opacity:1;transform:translate(0,-50%)}",
    "#pane-mml .mm-findpop{position:absolute;top:8px;right:22px;display:flex;gap:6px;align-items:center;background:var(--c-surface);border:1px solid var(--c-border);border-radius:8px;padding:6px 8px;box-shadow:0 6px 20px rgba(0,0,0,.14);z-index:5}",
    "#pane-mml .mm-findpop[hidden]{display:none}#pane-mml .mm-findpop input{width:230px;padding:5px 8px}",
    "#pane-mml .mm-risk{font-size:11px;font-weight:700;border-radius:10px;padding:1px 8px;background:var(--c-warnbg);color:var(--c-warn)}#pane-mml .mm-risk.r3{background:var(--c-danger);color:#fff}",
    "#pane-mml .mm-sw{margin-left:auto;display:flex;gap:6px;align-items:center;font-size:12.5px;font-weight:600;color:var(--c-text);cursor:pointer}",
    // grade de parâmetros (rótulo à direita, controle ao lado — como no MAE)
    "#pane-mml .mm-grid{flex:1 1 0;min-height:70px;display:grid;grid-template-columns:repeat(auto-fill,minmax(360px,1fr));align-content:start;gap:10px 26px;overflow:auto;border:1px solid var(--c-border);border-radius:8px;padding:12px 12px 12px 6px}",
    // legibilidade: rótulo em fonte normal 12,5 px (peso 500) e nome técnico menor em maiúsculas espaçadas, campo com fonte
    // normal 13 px e altura 32 px; obrigatório em vermelho com * (como no MAE)
    "#pane-mml .mm-f{display:grid;grid-template-columns:44% minmax(0,1fr);gap:10px;align-items:center;min-height:34px}",
    "#pane-mml .mm-f .lb{text-align:right;font-size:12.5px;font-weight:500;line-height:1.3;color:var(--c-text);cursor:help}",
    "#pane-mml .mm-f .lb span{display:block;margin-top:1px;font:600 10.5px var(--font);letter-spacing:.04em;color:var(--c-muted)}",
    "#pane-mml .mm-f.req .lb{color:var(--c-danger)}#pane-mml .mm-f.req .lb span{color:var(--c-danger);opacity:.75}",
    "#pane-mml .mm-f input,#pane-mml .mm-f select{width:100%;height:32px;font-family:var(--font);font-size:13px;font-variant-numeric:tabular-nums;padding:5px 9px;min-width:0}",
    "#pane-mml .mm-f input::placeholder{color:var(--c-muted);opacity:.7}",
    "#pane-mml .mm-f.bad input,#pane-mml .mm-f.bad select,#pane-mml .mm-f.bad summary{border-color:var(--c-danger)}",
    "#pane-mml .mm-cx{display:flex;gap:4px}#pane-mml .mm-cx input{flex:1}",
    "#pane-mml .mm-dd{position:relative;min-width:0}#pane-mml .mm-dd summary{list-style:none;cursor:pointer;border:1px solid var(--c-border);border-radius:6px;height:32px;padding:7px 22px 6px 9px;font:13px var(--font);background:var(--c-surface);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;position:relative}",
    "#pane-mml .mm-dd summary::-webkit-details-marker{display:none}#pane-mml .mm-dd summary::after{content:'▾';position:absolute;right:8px;color:var(--c-muted)}",
    "#pane-mml .mm-dd .pn{position:absolute;z-index:35;left:0;min-width:100%;width:max-content;max-width:460px;max-height:280px;overflow:auto;background:var(--c-surface);border:1px solid var(--c-border);border-radius:8px;box-shadow:0 10px 28px rgba(0,0,0,.16);padding:6px 8px}",
    "#pane-mml .mm-dd label{display:flex;gap:6px;align-items:center;font:11.5px var(--mono);padding:2px 0;white-space:nowrap}#pane-mml .mm-dd label input{width:auto}#pane-mml .mm-dd select{width:64px;flex:none}",
    "#pane-mml .mm-empty{grid-column:1/-1}",
    // script: caixa escura editável (um comando por linha)
    "#pane-mml .mm-sh{display:flex;align-items:center;gap:8px;margin-top:10px;font-size:12px;color:var(--c-muted)}#pane-mml .mm-sh b{color:var(--c-text);font-size:12.5px;text-transform:uppercase;letter-spacing:.05em}",
    "#pane-mml .mm-swrap{position:relative;flex:0 0 auto;margin-top:4px}#pane-mml .mm-swrap textarea{width:100%;display:block}",
    "#pane-mml .mm-blk{position:absolute;inset:0;pointer-events:none;overflow:hidden;border-radius:6px}#pane-mml .mm-blk i{position:absolute;background:rgba(120,170,255,.35);min-width:2px}",
    "#pane-mml textarea.mm-script.blk{caret-color:transparent}#pane-mml textarea.mm-script.blk::selection{background:transparent}",
    "#pane-mml textarea.mm-script{white-space:pre;overflow-wrap:normal;overflow-x:auto;flex:0 0 auto;height:130px;min-height:70px;resize:vertical;background:var(--mono-bg);border-color:var(--mono-border);color:var(--mono-text);font-family:var(--mono);font-size:13px;line-height:1.55;padding:9px 12px}",
    "#pane-mml textarea.mm-script:focus{border-color:var(--c-accent)}",
    "#pane-mml .mm-warn{font-size:12px;margin-top:6px;max-height:70px;overflow:auto;flex:none}#pane-mml .mm-warn div{padding:2px 0}#pane-mml .mm-warn .w{color:var(--c-warn)}#pane-mml .mm-warn .e{color:var(--c-danger)}",
    "@media (max-width:820px){#pane-mml .mm-ed>div:first-child{flex-wrap:wrap}#pane-mml .mm-q{flex:1 1 100%;min-width:0}}",
    "@media (max-width:1100px){#pane-mml .mm-app{grid-template-columns:minmax(0,1fr);height:auto!important}#pane-mml .mm-nav{max-height:60vh}#pane-mml .mm-ed{min-height:520px}}"
  ].join("\n");
  document.head.appendChild(st);

  // ícones (traço 1,8 px, 18 px — mesmo desenho dos ícones de interface padrão) dos trilhos laterais da resposta e do script
  var IC = {
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    download: '<path d="M12 4v11"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>',
    eraser: '<path d="M4 20h16"/><path d="M14 4l6 6-9 9H7l-3-3z"/><path d="m10 8 6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
    close: '<path d="M6 6l12 12M18 6 6 18"/>'
  };
  // botão-ícone do trilho: o nome da função aparece ao passar o mouse (data-tip) e vai para leitores de tela (aria-label)
  function ib(id, ic, tip, extra) {
    return (
      '<button class="ghost sm mm-ib" type="button" id="' +
      id +
      '" data-tip="' +
      tip +
      '" aria-label="' +
      tip +
      '"' +
      (extra || "") +
      '><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      IC[ic] +
      "</svg></button>"
    );
  }
  pane.innerHTML =
    '<div class="mm-app" id="mmlApp">' +
    // ----- esquerda: site e árvore de comandos
    '<aside class="step mm-nav">' +
    '<div class="step-head"><span class="step-num">1</span><h2>Site e comandos</h2></div>' +
    '<label class="mm-f-lbl mm-site">Site (NE) onde executar<input id="mmlNe" type="text" list="mmlNeList" autocomplete="off" spellcheck="false" placeholder="site da Entrada"></label>' +
    '<datalist id="mmlNeList"></datalist>' +
    '<label class="mm-f-lbl">Procurar comando<input id="mmlFind" type="search" placeholder="nome ou descrição" autocomplete="off" spellcheck="false"></label>' +
    '<div id="mmlChips"></div>' +
    '<div class="mm-tree" id="mmlTree"><div class="empty-note">Carregando…</div></div>' +
    '<p class="instr u-mt-8 u-m-0" id="mmlInfo"></p>' +
    "</aside>" +
    '<div class="mm-vsplit" id="mmlVSplit" title="Arraste para alargar ou estreitar a árvore (duplo clique volta ao padrão)"></div>' +
    '<div class="mm-main">' +
    // ----- direita, em cima: Resposta / Histórico / Ajuda
    '<section class="mm-out">' +
    '<nav class="mm-sub" role="tablist" id="mmlTabs">' +
    '<span role="tab" tabindex="0" data-t="resp" aria-selected="true">Resposta</span>' +
    '<span role="tab" tabindex="0" data-t="hist" aria-selected="false">Histórico</span>' +
    '<span role="tab" tabindex="0" data-t="help" aria-selected="false">Ajuda MML</span>' +
    '<span class="muted u-fs-12" id="mmlSt"></span>' + // status da execução, à direita das sub-abas
    "</nav>" +
    '<div class="mm-pan" id="mmlPan">' +
    '<div data-p="resp"><div class="mm-tw">' +
    '<div class="mm-twa"><textarea id="mmlResp" readonly spellcheck="false" placeholder="As respostas aparecem aqui (a mais nova embaixo)."></textarea>' +
    // busca flutuante no canto da resposta (abre pela lupa ou Ctrl+F)
    '<div class="mm-findpop" id="mmlRespFindBox" hidden><input id="mmlRespQ" type="search" placeholder="Pesquisar na resposta" autocomplete="off" spellcheck="false">' +
    '<span class="muted u-fs-12" id="mmlRespN"></span>' +
    '<button class="ghost sm" type="button" id="mmlRespPrev" title="Anterior (Shift+Enter)">▲</button><button class="ghost sm" type="button" id="mmlRespNext" title="Próxima (Enter / F3)">▼</button>' +
    '<button class="ghost sm" type="button" id="mmlFindX" title="Fechar (Esc)">✕</button></div></div>' +
    '<div class="mm-rail">' +
    ib("mmlRespCopy", "copy", "Copiar resposta") +
    ib("mmlRespFind", "search", "Pesquisar na resposta (Ctrl+F)") +
    ib("mmlRespTxt", "download", "Exportar resposta (.txt)") +
    '<span class="mm-rail-sp"></span>' +
    ib("mmlRespClr", "eraser", "Limpar resposta") +
    "</div></div></div>" +
    '<div data-p="hist" hidden><div class="mm-scroll" id="mmlHist"></div></div>' +
    '<div data-p="help" hidden><div class="mm-scroll mm-help" id="mmlHelp"><div class="empty-note">Escolha um comando.</div></div></div>' +
    "</div>" +
    "</section>" +
    '<div class="mm-split" id="mmlSplit" title="Arraste para aumentar ou diminuir a área da resposta (duplo clique volta ao padrão)"></div>' +
    // ----- direita, embaixo: editor
    '<section class="step mm-ed">' +
    // cabeçalho do editor numa linha só: título · comando (ocupa o resto) · Executar · Mostrar opcionais (v8.12)
    '<div class="step-head mm-edh"><span class="step-num">2</span><h2>Editor de comando</h2>' +
    '<div class="mm-bar">' +
    '<span class="mm-star" id="mmlFav" title="Favoritar">☆</span>' +
    '<div class="mm-q"><input id="mmlQ" type="text" autocomplete="off" spellcheck="false" placeholder="Digite o comando (ex.: LST CELL) ou cole uma linha MML e Enter"><div class="mm-sug" id="mmlSug" hidden></div></div>' +
    '<span class="mm-risk" id="mmlRisk" hidden></span>' +
    '<button class="run" type="button" id="mmlRun" title="Roda o script (ou só as linhas selecionadas). Só LST/DSP: resposta aqui. Com alteração: janela de execução, com confirmação.">▶ Executar</button>' +
    "</div>" +
    '<label class="mm-sw"><input type="checkbox" id="mmlAll"> Mostrar opcionais</label></div>' +
    '<div class="mm-meta" id="mmlMeta" hidden></div>' +
    '<div class="mm-grid" id="mmlForm"><div class="empty-note mm-empty">Escolha um comando na árvore ou digite acima.</div></div>' +
    '<div class="mm-split" id="mmlHSplit" title="Arraste para aumentar ou diminuir o script (duplo clique volta ao padrão)"></div>' +
    '<div class="mm-sh"><b>Script</b><span>um comando por linha · pode colar uma lista · a linha do comando aberto acompanha os campos · clique numa linha para editá-la nos campos · <b class="u-fs-12">Alt + arrastar</b> seleciona em coluna · linhas // são ignoradas</span></div>' +
    '<div class="mm-tw mm-tws"><div class="mm-swrap"><textarea id="mmlScript" class="mm-script" wrap="off" spellcheck="false" placeholder="LST CELL:;"></textarea><div class="mm-blk" id="mmlBlk"></div></div>' +
    '<div class="mm-rail">' +
    ib("mmlBack", "undo", "Voltar o último script executado", " disabled") +
    ib("mmlCopy", "copy", "Copiar script") +
    '<span class="mm-rail-sp"></span>' +
    ib("mmlClr", "trash", "Limpar script") +
    "</div></div>" +
    '<div id="mmlWarn" hidden></div>' +
    "</section>" +
    "</div></div>";
  $("mmlAll").checked = S.all;

  // ------------------------------------------------------------------ altura: tela cheia + barra de arrastar
  // a aba ocupa exatamente a altura da janela (do topo da aba até a borda de baixo, sem rolar a página);
  // a área da resposta tem a altura escolhida na barra (guardada no navegador) e encolhe se não couber
  function fit() {
    var app = $("mmlApp");
    if (pane.hidden || window.innerWidth <= 1100) return;
    var doc = document.documentElement,
      top = app.getBoundingClientRect().top + window.scrollY,
      h = Math.max(360, window.innerHeight - top - 10);
    app.style.height = h + "px";
    // o que ainda passar da janela (margens de baixo da página, cabeçalho maior) sai da altura da aba
    var over = doc.scrollHeight - window.innerHeight;
    if (over > 0) app.style.height = Math.max(360, h - over) + "px";
    if (window.scrollY) window.scrollTo(0, 0);
  }
  window.addEventListener("resize", fit);
  var ph = LS.get("ph", 0);
  if (ph) $("mmlPan").style.height = ph + "px";
  (function () {
    var bar = $("mmlSplit"),
      y0 = 0,
      h0 = 0;
    function move(e) {
      var max = $("mmlApp").clientHeight - 330;
      var h = Math.max(110, Math.min(max, h0 + (e.clientY - y0)));
      $("mmlPan").style.height = h + "px";
    }
    function up() {
      bar.classList.remove("drag");
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      LS.set("ph", $("mmlPan").offsetHeight);
    }
    bar.addEventListener("mousedown", function (e) {
      e.preventDefault();
      y0 = e.clientY;
      h0 = $("mmlPan").offsetHeight;
      bar.classList.add("drag");
      document.addEventListener("mousemove", move);
      document.addEventListener("mouseup", up);
    });
    bar.addEventListener("dblclick", function () {
      $("mmlPan").style.height = "";
      LS.set("ph", 0);
    });
  })();

  // ------------------------------------------------------------------ site (NE)
  function neName() {
    var v = ($("mmlNe").value || "").trim().toUpperCase();
    if (v) return v;
    var l = $("neLbl");
    return l ? l.textContent.split("·")[0].trim() : "";
  }
  // lista de sites: NEs do MAE (todos os tipos, inclusive RNC) + sites do histórico
  function fillNeList() {
    var seen = {},
      out = [];
    function add(n, t) {
      n = String(n || "").trim();
      if (!n || seen[n.toUpperCase()]) return;
      seen[n.toUpperCase()] = 1;
      out.push('<option value="' + esc(n) + '">' + esc(t || "") + "</option>");
    }
    try {
      (window.MAE && window.MAE.neList ? window.MAE.neList() : []).forEach(function (n) {
        add(n.name, n.type + (n.ip ? " · " + n.ip : ""));
      });
    } catch (e) {}
    [].forEach.call(($("histQuick") || { options: [] }).options, function (o) {
      if (o.value) add(o.textContent.split("·")[0], "histórico");
    });
    $("mmlNeList").innerHTML = out.join("");
    var l = $("neLbl");
    $("mmlNe").placeholder = (l && l.textContent.split("·")[0].trim()) || "digite ou escolha o site";
  }
  $("mmlNe").addEventListener("focus", fillNeList);

  // ------------------------------------------------------------------ base
  // baixa as três pastas e junta numa base só (o comando errado para o NE volta com erro na resposta)
  function loadBase() {
    $("mmlInfo").textContent = "Carregando a base…";
    return Promise.all(
      PARTS.map(function (pt) {
        return fetch("data/mml/" + pt.id + "/index.json?v=" + DATA_V).then(function (r) {
          if (!r.ok) throw new Error("HTTP " + r.status);
          return r.json();
        });
      })
    )
      .then(function (ds) {
        var d = { cmds: [], by: {}, parts: {} };
        ds.forEach(function (x, k) {
          var id = PARTS[k].id;
          d.parts[id] = [];
          x.cmds.forEach(function (c) {
            c.src = id;
            c.U = c.n.toUpperCase();
            c.L = (c.n + " " + c.d + " " + (c.g || "")).toLowerCase();
            if (d.by[c.U]) return; // repetido: fica o da 1ª pasta (BBU)
            d.by[c.U] = c;
            d.cmds.push(c);
            d.parts[id].push(c);
          });
        });
        d.cmds.sort(function (a, b) {
          return a.U < b.U ? -1 : 1;
        });
        DB = d;
        $("mmlInfo").textContent = d.cmds.length + " comandos (BBU + eNodeB + NodeB + gNodeB) · RAN20 V100R020C10SPC270";
        drawTree();
        drawChips();
      })
      .catch(function (e) {
        $("mmlInfo").textContent = "✖ Não consegui carregar a base: " + e.message;
      });
  }

  // ------------------------------------------------------------------ árvore de comandos
  // 1º nível = origem (BBU / eNodeB / NodeB); depois os grupos do MAE ("A › B › C"); com texto na busca, lista filtrada
  function drawTree() {
    var el = $("mmlTree"),
      q = $("mmlFind").value.trim();
    if (!DB) return;
    if (q) {
      var L = suggest(q);
      el.innerHTML = L.length ? L.map(leaf).join("") : '<div class="empty-note">Nenhum comando com “' + esc(q) + "”.</div>";
      markLeaf();
      return;
    }
    // pasta → <details class="lN"> com contagem; comandos da pasta no fim
    function draw(node, lvl) {
      return (
        Object.keys(node.k)
          .map(function (g) {
            var x = node.k[g];
            return (
              '<details class="l' +
              Math.min(lvl, 2) +
              '"><summary>' +
              esc(g) +
              " <i>" +
              x.n +
              "</i></summary><div>" +
              draw(x, lvl + 1) +
              "</div></details>"
            );
          })
          .join("") + node.c.map(leaf).join("")
      );
    }
    el.innerHTML = PARTS.map(function (pt) {
      var root = { k: {}, c: [], n: 0 };
      DB.parts[pt.id].forEach(function (c) {
        if (c.hide) return;
        var node = root;
        root.n++;
        (c.g || "Outros").split(" › ").forEach(function (g) {
          node = node.k[g] || (node.k[g] = { k: {}, c: [], n: 0 });
          node.n++;
        });
        node.c.push(c);
      });
      return '<details class="l0"><summary>' + esc(pt.name) + " <i>" + root.n + "</i></summary><div>" + draw(root, 1) + "</div></details>";
    }).join("");
    markLeaf();
  }
  function leaf(c) {
    return (
      '<span class="mm-leaf" data-c="' +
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
  // destaca o comando aberto na árvore, abre as pastas dele e rola até ele (só dentro da árvore)
  function markLeaf() {
    var tree = $("mmlTree"),
      hit = null;
    [].forEach.call(tree.querySelectorAll(".mm-leaf"), function (x) {
      var on = !!S.cmd && x.getAttribute("data-c") === S.cmd.U;
      x.classList.toggle("on", on);
      if (on) hit = x;
    });
    if (!hit) return;
    for (var p = hit.parentElement; p && p !== tree; p = p.parentElement) if (p.tagName === "DETAILS") p.open = true;
    var tr = tree.getBoundingClientRect(),
      hr = hit.getBoundingClientRect();
    if (hr.top < tr.top || hr.bottom > tr.bottom) tree.scrollTop += hr.top - tr.top - tree.clientHeight / 2;
  }
  $("mmlFind").addEventListener("input", drawTree);
  $("mmlTree").addEventListener("click", function (e) {
    var l = e.target.closest("[data-c]");
    if (l) openCmd(DB.by[l.getAttribute("data-c")]);
  });

  // ------------------------------------------------------------------ favoritos e recentes
  function favs() {
    return LS.get("fav", []);
  }
  function drawChips() {
    var f = favs(),
      h = LS.get("hist", []);
    var chip = function (n) {
      return '<span class="mm-chip" data-c="' + esc(n) + '">' + esc(n) + "</span>";
    };
    $("mmlChips").innerHTML =
      (f.length ? '<div class="mm-sec">★ Favoritos</div><div class="mm-chips">' + f.map(chip).join("") + "</div>" : "") +
      (h.length ? '<div class="mm-sec">Recentes</div><div class="mm-chips">' + h.slice(0, 8).map(chip).join("") + "</div>" : "");
  }
  $("mmlChips").addEventListener("click", function (e) {
    var c = e.target.closest("[data-c]");
    if (c && DB && DB.by[c.getAttribute("data-c")]) openCmd(DB.by[c.getAttribute("data-c")]);
  });
  function pushRecent(n) {
    var h = LS.get("hist", []).filter(function (x) {
      return x !== n;
    });
    h.unshift(n);
    LS.set("hist", h.slice(0, 20));
    drawChips();
  }
  $("mmlFav").addEventListener("click", function () {
    if (!S.cmd) return;
    var f = favs(),
      k = f.indexOf(S.cmd.U);
    if (k >= 0) f.splice(k, 1);
    else f.unshift(S.cmd.U);
    LS.set("fav", f);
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
    if (!DB) return [];
    q = q.trim();
    if (!q) return [];
    var U = q.toUpperCase().replace(/\s+/g, " "),
      UN = U.replace(/\s/g, ""),
      words = q.toLowerCase().split(/\s+/),
      a = [],
      b = [],
      c = [];
    DB.cmds.forEach(function (x) {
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
    return a.concat(b, c); // sem limite: mostra todos os que casam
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
    S.hi = -1;
    S.sug = /:/.test(this.value) ? [] : suggest(this.value);
    S.sel = 0;
    drawSug();
  });
  $("mmlQ").addEventListener("keydown", function (e) {
    if ((e.key === "ArrowDown" || e.key === "ArrowUp") && $("mmlSug").hidden) {
      // ↑/↓ sem lista de sugestões aberta: comandos executados antes (mais novo primeiro), como no terminal
      e.preventDefault();
      var rh = LS.get("runhist", []);
      if (!rh.length) return;
      if (S.hi < 0) S.hiKeep = this.value;
      S.hi = e.key === "ArrowUp" ? Math.min(S.hi + 1, rh.length - 1) : S.hi - 1;
      if (S.hi < 0) {
        S.hi = -1;
        this.value = S.hiKeep || "";
      } else this.value = rh[S.hi];
      this.setSelectionRange(this.value.length, this.value.length);
    } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!S.sug.length) return;
      S.sel = (S.sel + (e.key === "ArrowDown" ? 1 : S.sug.length - 1)) % S.sug.length;
      drawSug();
    } else if (e.key === "Enter") {
      // Enter: abre o comando e leva o foco ao ▶ Executar (o 2º Enter executa); Ctrl+Enter: põe como comando novo no script
      e.preventDefault();
      var v = this.value.trim(),
        nova = e.ctrlKey || e.metaKey;
      S.hi = -1;
      if (nova) S.touched = true; // linha atual fica; o comando vai numa linha nova
      if (/[:;]/.test(v)) {
        pasteLine(v);
        if (!nova) $("mmlRun").focus();
        return;
      }
      var ex = DB && DB.by[v.toUpperCase().replace(/\s+/g, " ")];
      var pick = ex || S.sug[S.sel];
      if (!pick) return;
      if (pick !== S.cmd || nova) openCmd(pick);
      $("mmlSug").hidden = true;
      S.touched = true; // Enter no comando = escolha de verdade (fica na linha)
      if (!nova) $("mmlRun").focus();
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
  // quem aparece e quem é obrigatório: parâmetro citado em algum child_select só aparece quando o "pai" tem o valor
  // (escolhido ou, se vazio, o padrão do pai)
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
          var cur = S.V[p.i] === "" || S.V[p.i] == null ? p.df : S.V[p.i]; // vazio = vale o padrão (como no MAE: ALMTP padrão ALL já abre os filhos)
          if (!csHit(c, cur)) return;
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
    // mesmo parâmetro em mais de uma variante (ex.: SN do RST BRD: um "solto" e um por faixa de SRN): fica só uma na tela —
    // a aberta pela condição (a solta some quando ela aparece). O valor é o mesmo para todas (espelhado em onField).
    var byName = {};
    S.cmd.p.forEach(function (p) {
      if (vis[p.i]) (byName[p.n.toUpperCase()] = byName[p.n.toUpperCase()] || []).push(p);
    });
    Object.keys(byName).forEach(function (n) {
      var g = byName[n];
      if (g.length < 2) return;
      var keep =
        g.filter(function (p) {
          return ctl[p.i];
        })[0] || g[0];
      g.forEach(function (p) {
        if (p === keep) return;
        if (req[p.i]) req[keep.i] = 1;
        delete vis[p.i];
        delete req[p.i];
        if ((S.V[keep.i] == null || S.V[keep.i] === "") && S.V[p.i] != null && S.V[p.i] !== "") S.V[keep.i] = S.V[p.i];
      });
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

  // ------------------------------------------------------------------ script (caixa escura) ↔ formulário
  function lines() {
    return $("mmlScript").value.split("\n");
  }
  // índice da linha onde está o cursor
  function caretLine() {
    var ta = $("mmlScript");
    return ta.value.slice(0, ta.selectionStart).split("\n").length - 1;
  }
  // escreve a linha do comando aberto no script (sem mexer nas outras linhas)
  function writeLine(txt) {
    var ta = $("mmlScript"),
      L = lines();
    if (S.line < 0) return;
    while (L.length <= S.line) L.push("");
    L[S.line] = txt;
    var keep = ta === document.activeElement ? null : ta.scrollTop;
    S.sync = true;
    ta.value = L.join("\n");
    S.sync = false;
    if (keep != null) ta.scrollTop = keep;
  }
  // linha só com o comando (CMD:; sem parâmetros)
  function bareLine(t) {
    return !t.trim() || /^([A-Z]{2,4}\s+[A-Z0-9_]+|[A-Z][A-Z0-9_]+)\s*:?\s*;?\s*$/i.test(t.trim());
  }
  // escolhe a linha do script para um comando novo: a atual se estiver vazia ou se foi só navegação (sem mexer);
  // senão, linha nova no fim
  function takeLine() {
    var L = lines();
    if (S.line >= 0 && S.line < L.length && (!L[S.line].trim() || (!S.touched && bareLine(L[S.line])))) return S.line;
    if (L.length && !L[L.length - 1].trim()) return L.length - 1;
    return L.length;
  }

  // ------------------------------------------------------------------ editor
  // abre o comando: valores (da linha colada/clicada ou vazios), linha do script ligada, árvore e ajuda
  function openCmd(c, vals, lineIdx) {
    if (!c) return;
    S.cmd = c;
    S.V = vals || {};
    S.line = lineIdx != null ? lineIdx : takeLine();
    S.touched = lineIdx != null;
    $("mmlQ").value = c.n;
    $("mmlSug").hidden = true;
    pushRecent(c.U);
    $("mmlMeta").hidden = true;
    $("mmlQ").title = c.n + " — " + c.d + "\n" + (c.g || "");
    $("mmlRisk").hidden = !c.r;
    $("mmlRisk").className = "mm-risk" + (c.r >= 3 ? " r3" : "");
    $("mmlRisk").textContent = c.r >= 3 ? "risco alto" : "risco";
    drawStar();
    drawForm(lineIdx != null);
    if ($("mmlFind").value.trim() && !$("mmlTree").querySelector('[data-c="' + c.U + '"]')) {
      $("mmlFind").value = "";
      drawTree();
    } else markLeaf();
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
              (String(v).toUpperCase() === String(e[0]).toUpperCase() ? " selected" : "") +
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
  // grade de parâmetros: rótulo à direita (descrição + NOME), obrigatórios em vermelho com *; noWrite = veio do script
  function drawForm(noWrite) {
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
    drawLine(noWrite);
  }
  // linha do comando no script + pendências e avisos
  function drawLine(noWrite) {
    if (!S.cmd) return;
    var b = buildLine();
    if (!noWrite) writeLine(b.line);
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
  // digitação nos campos: guarda o valor; campo que abre/fecha outros redesenha a grade, os demais só a linha
  function onField(e) {
    var t = e.target,
      i = t.getAttribute && t.getAttribute("data-i");
    if (i == null || !S.cmd) return; // campo saindo da tela (editor limpo) não conta
    i = +i;
    var p = P(i);
    if (!p) return;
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
    } else {
      S.V[i] = t.value;
      // variantes do mesmo parâmetro (mesmo nome) guardam o mesmo valor: trocar a condição não perde o que foi digitado
      S.cmd.p.forEach(function (q) {
        if (q !== p && q.n.toUpperCase() === p.n.toUpperCase() && !q.mv && !q.c && q.t !== "fieldarray") S.V[q.i] = t.value;
      });
    }
    S.touched = true;
    if (p.cs) {
      var wasOpen = !!t.closest("details");
      // a grade é redesenhada (abre/fecha campos): o cursor volta para o mesmo campo, na mesma posição
      var sel = null;
      try {
        sel = [t.selectionStart, t.selectionEnd];
      } catch (x) {}
      var key = '[data-i="' + i + '"]' + (t.hasAttribute("data-c") ? '[data-c="' + t.getAttribute("data-c") + '"]' : "");
      var hadFocus = document.activeElement === t;
      drawForm();
      var dd = $("mmlForm").querySelector('[data-dd="' + i + '"]');
      if (wasOpen && dd) dd.open = true;
      var nt = $("mmlForm").querySelector("input" + key + ",select" + key);
      if (hadFocus && nt && !t.hasAttribute("data-m")) {
        nt.focus();
        try {
          if (sel && sel[0] != null) nt.setSelectionRange(sel[0], sel[1]);
        } catch (x) {}
      }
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
    drawForm(true);
  });
  // fecha a linha atual do script e deixa o editor livre para o próximo comando
  function newLine() {
    var ta = $("mmlScript");
    if (ta.value && !/\n$/.test(ta.value)) ta.value += "\n";
    S.line = lines().length - 1;
    S.cmd = null;
    S.V = {};
    $("mmlQ").value = "";
    clearEditor();
    $("mmlQ").focus();
  }
  // (v8.14: o botão "+ Nova linha" saiu do trilho do script; a linha nova continua com Ctrl+Enter no campo do comando)
  // editor vazio (sem comando aberto)
  function clearEditor() {
    S.cmd = null;
    S.V = {};
    $("mmlQ").value = "";
    $("mmlQ").title = "";
    $("mmlRisk").hidden = true;
    $("mmlForm").innerHTML = '<div class="empty-note mm-empty">Escolha um comando na árvore ou digite acima.</div>';
    drawStar();
    markLeaf();
  }
  // Ctrl+Enter num campo: o comando fica no script e o editor fica livre para o próximo
  $("mmlForm").addEventListener("keydown", function (e) {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      if (!S.cmd) return;
      S.touched = true;
      newLine();
    }
  });
  // ↶ Voltar script: devolve o último bloco executado (acrescenta se já houver algo no script)
  $("mmlBack").addEventListener("click", function () {
    var last = LS.get("lastScript", "");
    if (!last) return;
    var ta = $("mmlScript");
    ta.value = (ta.value.replace(/\s+$/, "") ? ta.value.replace(/\s+$/, "") + "\n" : "") + last;
    S.line = -1;
    clearEditor();
  });
  // depois de executar: guarda o bloco para o ↶ Voltar e limpa o script e o editor
  function afterRun(block) {
    LS.set("lastScript", block);
    $("mmlBack").disabled = false;
    $("mmlScript").value = "";
    S.line = -1;
    S.touched = false;
    clearEditor();
  }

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
        drawForm(true); // os rótulos ganham o significado no title
      })
      .catch(function () {
        el.innerHTML = '<div class="empty-note">Ajuda não encontrada.</div>';
      });
  }

  // ------------------------------------------------------------------ linha MML → formulário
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
  // lê uma linha MML: {c: comando da base, V: valores} ou null
  function parseLine(line) {
    var m = String(line || "")
      .trim()
      .match(/^([A-Z]{2,4}\s+[A-Z0-9_]+|[A-Z][A-Z0-9_]+(?=\s*[:;]|\s*$))\s*:?(.*?);?\s*$/i); // "LST CELL:…" ou de uma palavra só ("PING:…")
    var c = m && DB && DB.by[m[1].toUpperCase().replace(/\s+/g, " ")];
    if (!c) return null;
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
    return { c: c, V: V };
  }
  // linha colada no campo do comando: entra no script e abre no formulário
  function pasteLine(line) {
    var r = parseLine(line);
    if (!r) {
      $("mmlMeta").hidden = false;
      $("mmlMeta").innerHTML = '<span class="u-c-c-danger">✖ Comando não encontrado na base: ' + esc(line.split(":")[0]) + "</span>";
      return;
    }
    var idx = takeLine();
    S.line = idx;
    writeLine(line.trim().replace(/;?$/, ";"));
    openCmd(r.c, r.V, idx);
  }
  // cursor numa linha do script: abre aquele comando no formulário (e na árvore)
  function syncFromScript() {
    if (S.sync || !DB) return;
    var i = caretLine(),
      t = lines()[i] || "";
    if (i === S.line && S.cmd && t.toUpperCase().indexOf(S.cmd.U) === 0) {
      // editando a própria linha do comando aberto: atualiza os campos com o que foi digitado
      var r0 = parseLine(t);
      if (r0 && r0.c === S.cmd) {
        S.V = r0.V;
        drawForm(true);
      }
      return;
    }
    var r = parseLine(t);
    if (r) openCmd(r.c, r.V, i);
    else if (i !== S.line) S.line = -1;
  }
  $("mmlScript").addEventListener("click", function (e) {
    if (!e.altKey) syncFromScript();
  });
  $("mmlScript").addEventListener("keyup", function (e) {
    if (/^(Arrow|Page|Home|End)/.test(e.key)) syncFromScript();
  });
  var typing = 0;
  $("mmlScript").addEventListener("input", function () {
    if (S.sync) return;
    clearTimeout(typing);
    typing = setTimeout(syncFromScript, 400);
  });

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
        if (btn.classList.contains("mm-ib")) {
          // botão-ícone: o aviso sai na própria dica e o ícone fica verde por um instante
          var tp = btn.getAttribute("data-tip");
          btn.setAttribute("data-tip", "Copiado!");
          btn.classList.add("done");
          setTimeout(function () {
            btn.setAttribute("data-tip", tp);
            btn.classList.remove("done");
          }, 1300);
          return;
        }
        btn.textContent = "Copiado!";
        setTimeout(function () {
          btn.textContent = o;
        }, 1400);
      });
  }
  // histórico da sessão (clique numa linha → o comando volta para o script e o formulário)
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
    if (r) pasteLine(S.hist[+r.getAttribute("data-h")].cmd);
  });
  // roda leituras (LST/DSP) no NE pelo MAE e acrescenta as respostas (eco %% para o clique no comando)
  async function runRead(cmds) {
    var stEl = $("mmlSt"),
      ne = neName(),
      M = window.MAE;
    showTab("resp");
    if (!ne) return (stEl.textContent = "Escolha o site no bloco 1 (ou carregue na Entrada).");
    if (!M) return (stEl.textContent = "Painel do MAE não carregado.");
    var ms = M.state();
    if (!ms.online || !ms.logged) return (stEl.textContent = "Conecte no MAE (aba Entrada → Executar no MAE).");
    if (ms.busy) return (stEl.textContent = window.MAE.busyText());
    stEl.textContent = "executando " + cmds.length + " comando(s) em " + ne + "…";
    M.setBusy(true, "a aba Comandos MML");
    var h = hora(),
      ta = $("mmlResp"),
      feitos = 0;
    // um comando por vez: cada resposta entra na tela assim que chega e a resposta rola até o fim
    try {
      for (var k = 0; k < cmds.length; k++) {
        stEl.textContent = "executando " + (k + 1) + " de " + cmds.length + " em " + ne + "…";
        var r = await M.api("/run", { ne: ne, cmds: [cmds[k]] });
        if (!Array.isArray(r)) throw new Error("resposta inválida do helper");
        if (r[0] && /^REG NE/i.test(r[0].cmd || "") && !r[0].ok) throw new Error("REG NE falhou para " + ne);
        r = r.filter(function (y) {
          return !/^(REG|UNREG) NE/i.test(y.cmd || "");
        });
        ta.value =
          (ta.value ? ta.value.replace(/\s+$/, "") + "\n\n" : "") +
          r
            .map(function (y) {
              S.hist.unshift({ t: hora(), ne: ne, cmd: y.cmd || "", ok: /RETCODE\s*=\s*0\b/.test(y.resp || "") });
              return "%%/*0*/" + (y.cmd || "") + "%%\n" + (y.resp || "");
            })
            .join("\n");
        ta.scrollTop = ta.scrollHeight;
        RF.hits = [];
        RF.q = "";
        feitos++;
        drawHist();
      }
      stEl.textContent = ne + " · " + feitos + " comando(s) · " + h + " ✓";
    } catch (e) {
      stEl.textContent = "✖ " + e.message + (feitos ? " (" + feitos + " de " + cmds.length + " executados)" : "");
      S.hist.unshift({ t: hora(), ne: ne, cmd: cmds.slice(feitos).join(" "), ok: false, msg: e.message });
    } finally {
      await M.api("/unreg", {}).catch(function () {});
      M.setBusy(false);
      drawHist();
      ta.scrollTop = ta.scrollHeight; // terminou: vai para o fim da resposta
      var ae = document.activeElement;
      if (!$("pane-mml").hidden && (!ae || ae === document.body || ae.id === "mmlRun")) $("mmlQ").focus();
    }
  }
  // ▶ Executar: roda o script (ou só as linhas selecionadas) direto no site, resposta a resposta na aba Resposta
  $("mmlRun").addEventListener("click", function () {
    var ta = $("mmlScript"),
      txt = ta.selectionEnd > ta.selectionStart ? ta.value.slice(ta.selectionStart, ta.selectionEnd) : ta.value;
    var cmds = txt
      .split("\n")
      .map(function (l) {
        return l.trim();
      })
      .filter(function (l) {
        return l && !/^\/\//.test(l);
      });
    if (!cmds.length) {
      $("mmlQ").focus();
      return;
    }
    if (S.cmd && S.line >= 0) {
      var b = buildLine();
      if (
        b.errs.length &&
        cmds.indexOf((lines()[S.line] || "").trim()) >= 0 &&
        !confirm("Linha " + (S.line + 1) + " com pendências:\n\n" + b.errs.join("\n") + "\n\nExecutar assim mesmo?")
      )
        return;
    }
    // guarda os comandos executados para o ↑ do campo do comando (mais novo primeiro, sem repetir)
    var rh = LS.get("runhist", []);
    cmds
      .slice()
      .reverse()
      .forEach(function (l) {
        rh = [l].concat(
          rh.filter(function (x) {
            return x !== l;
          })
        );
      });
    LS.set("runhist", rh.slice(0, 200));
    // tudo roda direto aqui (sem janela vigiada); só o que reinicia o site pede "ATIVAR <NE>" (regra fixa)
    var boot = cmds.filter(function (l) {
      return /^(ACT\s+(SOFTWARE|CFGFILE)|RST\s+(BTS|NE|BTSNODE|SYS))\b/i.test(l);
    });
    if (boot.length) {
      var alvo = "ATIVAR " + (neName() || "").toUpperCase();
      var dig = prompt(boot.join("\n") + "\n\nEstes comandos reiniciam o site. Para confirmar, digite: " + alvo);
      if ((dig || "").trim().toUpperCase() !== alvo) return;
    }
    afterRun(ta.value.replace(/\s+$/, ""));
    $("mmlQ").focus(); // cursor de volta no campo do comando para o próximo
    runRead(cmds);
  });
  $("mmlCopy").addEventListener("click", function () {
    copyTxt($("mmlScript").value, this);
  });
  $("mmlClr").addEventListener("click", function () {
    $("mmlScript").value = "";
    S.line = S.cmd ? 0 : -1;
    if (S.cmd) drawLine();
  });
  $("mmlRespCopy").addEventListener("click", function () {
    copyTxt($("mmlResp").value, this);
  });
  $("mmlRespClr").addEventListener("click", function () {
    $("mmlResp").value = "";
    $("mmlSt").textContent = "";
    $("mmlRespN").textContent = "";
  });

  // ------------------------------------------------------------------ pesquisar e exportar a resposta
  var RF = { q: "", hits: [], k: -1 }; // busca na resposta: texto, posições achadas, posição atual
  // acha todas as ocorrências (sem diferenciar maiúsculas) e seleciona a próxima/anterior, rolando até ela
  function respFind(dir) {
    var ta = $("mmlResp"),
      q = $("mmlRespQ").value;
    if (!q) {
      $("mmlRespN").textContent = "";
      return;
    }
    if (q !== RF.q || !RF.hits.length) {
      RF.q = q;
      RF.hits = [];
      RF.k = -1;
      var T = ta.value.toLowerCase(),
        Q = q.toLowerCase(),
        i = T.indexOf(Q);
      while (i >= 0) {
        RF.hits.push(i);
        i = T.indexOf(Q, i + Q.length);
      }
    }
    if (!RF.hits.length) {
      $("mmlRespN").textContent = "nada encontrado";
      return;
    }
    RF.k = (RF.k + (dir < 0 ? RF.hits.length - 1 : 1)) % RF.hits.length;
    var p = RF.hits[RF.k];
    ta.focus();
    ta.setSelectionRange(p, p + q.length);
    var lh = parseFloat(getComputedStyle(ta).lineHeight) || 17,
      ln = ta.value.slice(0, p).split("\n").length - 1;
    ta.scrollTop = Math.max(0, ln * lh - ta.clientHeight / 2);
    $("mmlRespN").textContent = RF.k + 1 + " de " + RF.hits.length;
  }
  $("mmlRespQ").addEventListener("input", function () {
    RF.hits = [];
    RF.q = "";
    $("mmlRespN").textContent = "";
  });
  $("mmlRespQ").addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === "F3") {
      e.preventDefault();
      respFind(e.shiftKey ? -1 : 1);
    }
  });
  // com o foco na resposta (depois de achar), Enter/F3 seguem para a próxima e Shift volta
  $("mmlResp").addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === "F3") && $("mmlRespQ").value) {
      e.preventDefault();
      respFind(e.shiftKey ? -1 : 1);
    }
  });
  // abre/fecha a busca flutuante da resposta (lupa, Ctrl+F na resposta, Esc fecha)
  function findOpen(v) {
    $("mmlRespFindBox").hidden = !v;
    $("mmlRespFind").classList.toggle("on", v);
    if (v) {
      $("mmlRespQ").focus();
      $("mmlRespQ").select();
    } else $("mmlResp").focus();
  }
  $("mmlRespFind").addEventListener("click", function () {
    findOpen($("mmlRespFindBox").hidden);
  });
  $("mmlFindX").addEventListener("click", function () {
    findOpen(false);
  });
  $("mmlRespFindBox").addEventListener("keydown", function (e) {
    if (e.key === "Escape") findOpen(false);
  });
  $("mmlResp").addEventListener("keydown", function (e) {
    if ((e.ctrlKey || e.metaKey) && (e.key === "f" || e.key === "F")) {
      e.preventDefault();
      findOpen(true);
    }
  });
  $("mmlRespNext").addEventListener("click", function () {
    respFind(1);
  });
  $("mmlRespPrev").addEventListener("click", function () {
    respFind(-1);
  });
  // baixa a resposta inteira em .txt (nome: NE_MML_AAAAMMDD_HHMM.txt)
  $("mmlRespTxt").addEventListener("click", function () {
    var t = $("mmlResp").value;
    if (!t.trim()) {
      $("mmlSt").textContent = "Resposta vazia — nada para exportar.";
      return;
    }
    var d = new Date(),
      z = function (n) {
        return (n < 10 ? "0" : "") + n;
      };
    var nome =
      (neName() ? neName().replace(/[^\w.-]+/g, "_") + "_" : "") +
      "MML_" +
      d.getFullYear() +
      z(d.getMonth() + 1) +
      z(d.getDate()) +
      "_" +
      z(d.getHours()) +
      z(d.getMinutes()) +
      ".txt";
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([t.replace(/\n/g, "\r\n")], { type: "text/plain;charset=utf-8" }));
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1000);
  });

  // ------------------------------------------------------------------ altura do script (barra entre a grade e o script)
  (function () {
    var bar = $("mmlHSplit"),
      ta = $("mmlScript"),
      y0 = 0,
      h0 = 0;
    var sh = LS.get("sh", 0);
    if (sh) ta.style.height = sh + "px";
    function move(e) {
      var ed = pane.querySelector(".mm-ed");
      var h = Math.max(70, Math.min(ed.clientHeight - 230, h0 - (e.clientY - y0)));
      ta.style.height = h + "px";
    }
    function up() {
      bar.classList.remove("drag");
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      LS.set("sh", ta.offsetHeight);
    }
    bar.addEventListener("mousedown", function (e) {
      e.preventDefault();
      y0 = e.clientY;
      h0 = ta.offsetHeight;
      bar.classList.add("drag");
      document.addEventListener("mousemove", move);
      document.addEventListener("mouseup", up);
    });
    bar.addEventListener("dblclick", function () {
      ta.style.height = "";
      LS.set("sh", 0);
    });
  })();

  // ------------------------------------------------------------------ divisória árvore | editor (arrastar para os lados)
  (function () {
    var bar = $("mmlVSplit"),
      app = $("mmlApp"),
      x0 = 0,
      w0 = 0;
    var w = LS.get("navw", 0);
    if (w) app.style.setProperty("--mm-nav-w", w + "px");
    function move(e) {
      var nw = Math.max(220, Math.min(app.clientWidth - 560, w0 + (e.clientX - x0)));
      app.style.setProperty("--mm-nav-w", nw + "px");
    }
    function up() {
      bar.classList.remove("drag");
      document.removeEventListener("mousemove", move);
      document.removeEventListener("mouseup", up);
      LS.set("navw", pane.querySelector(".mm-nav").offsetWidth);
    }
    bar.addEventListener("mousedown", function (e) {
      e.preventDefault();
      x0 = e.clientX;
      w0 = pane.querySelector(".mm-nav").offsetWidth;
      bar.classList.add("drag");
      document.addEventListener("mousemove", move);
      document.addEventListener("mouseup", up);
    });
    bar.addEventListener("dblclick", function () {
      app.style.removeProperty("--mm-nav-w");
      LS.set("navw", 0);
    });
  })();

  // ------------------------------------------------------------------ seleção em coluna no script (Alt + arrastar, como no Notepad++)
  // com a coluna selecionada: digitar escreve em todas as linhas, Backspace/Delete apagam, Ctrl+C/X/V copiam/recortam/colam
  var BLK = (function () {
    var ta = $("mmlScript"),
      lay = $("mmlBlk"),
      drag = false;
    // medidas da fonte mono do script: largura de 1 caractere, altura da linha e recuos
    function metrics() {
      var cs = getComputedStyle(ta),
        cv = metrics.cv || (metrics.cv = document.createElement("canvas")),
        cx = cv.getContext("2d");
      cx.font = cs.fontWeight + " " + cs.fontSize + " " + cs.fontFamily;
      var lh = parseFloat(cs.lineHeight);
      if (isNaN(lh)) lh = parseFloat(cs.fontSize) * 1.55;
      return { cw: cx.measureText("MMMMMMMMMM").width / 10, lh: lh, pl: parseFloat(cs.paddingLeft) + 1, pt: parseFloat(cs.paddingTop) + 1 };
    }
    // posição do mouse → {l: linha, c: coluna}
    function at(e) {
      var m = metrics(),
        r = ta.getBoundingClientRect();
      var l = Math.floor((e.clientY - r.top - m.pt + ta.scrollTop) / m.lh),
        c = Math.round((e.clientX - r.left - m.pl + ta.scrollLeft) / m.cw);
      return { l: Math.max(0, Math.min(lines().length - 1, l)), c: Math.max(0, c) };
    }
    function box() {
      var b = S.blk;
      return { l0: Math.min(b.a.l, b.b.l), l1: Math.max(b.a.l, b.b.l), c0: Math.min(b.a.c, b.b.c), c1: Math.max(b.a.c, b.b.c) };
    }
    // desenha o destaque da coluna (ou o cursor em várias linhas, quando a largura é zero)
    function draw() {
      if (!S.blk) {
        lay.innerHTML = "";
        ta.classList.remove("blk");
        return;
      }
      ta.classList.add("blk");
      var m = metrics(),
        B = box(),
        h = "";
      for (var l = B.l0; l <= B.l1; l++)
        h +=
          '<i style="top:' +
          (m.pt + l * m.lh - ta.scrollTop) +
          "px;left:" +
          (m.pl + B.c0 * m.cw - ta.scrollLeft) +
          "px;width:" +
          Math.max(2, (B.c1 - B.c0) * m.cw) +
          "px;height:" +
          m.lh +
          'px"></i>';
      lay.innerHTML = h;
    }
    function clear() {
      if (!S.blk) return;
      S.blk = null;
      draw();
    }
    // aplica a mudança em cada linha do bloco (linha curta é completada com espaços até a coluna)
    function edit(fn, nc) {
      var L = lines(),
        B = box();
      for (var l = B.l0; l <= B.l1; l++) {
        var t = L[l] || "";
        while (t.length < B.c0) t += " ";
        L[l] = fn(t, l - B.l0).replace(/\s+$/, "");
      }
      ta.value = L.join("\n");
      S.blk = { a: { l: B.l0, c: nc }, b: { l: B.l1, c: nc } };
      draw();
      ta.dispatchEvent(new Event("input"));
    }
    function text() {
      var L = lines(),
        B = box(),
        out = [];
      for (var l = B.l0; l <= B.l1; l++) out.push((L[l] || "").slice(B.c0, B.c1));
      return out.join("\n");
    }
    function del() {
      var B = box();
      edit(function (t) {
        return t.slice(0, B.c0) + t.slice(B.c1);
      }, B.c0);
    }
    function put(str) {
      var B = box(),
        parts = String(str).replace(/\r/g, "").replace(/\n$/, "").split("\n"),
        n = B.l1 - B.l0 + 1;
      var w = parts.length === n ? parts[0].length : parts[0].length;
      edit(function (t, k) {
        var ins = parts.length === n ? parts[k] : parts[0];
        return t.slice(0, B.c0) + ins + t.slice(B.c1);
      }, B.c0 + w);
    }
    ta.addEventListener("mousedown", function (e) {
      if (!e.altKey || e.button !== 0) return clear();
      e.preventDefault();
      ta.focus();
      var p = at(e);
      S.blk = { a: p, b: p };
      drag = true;
      draw();
    });
    document.addEventListener("mousemove", function (e) {
      if (!drag) return;
      S.blk.b = at(e);
      draw();
    });
    document.addEventListener("mouseup", function () {
      drag = false;
    });
    ta.addEventListener("scroll", draw);
    ta.addEventListener("blur", function () {
      setTimeout(function () {
        if (document.activeElement !== ta) clear();
      }, 0);
    });
    ta.addEventListener("keydown", function (e) {
      if (!S.blk) return;
      var B = box(),
        k = e.key,
        mod = e.ctrlKey || e.metaKey;
      if (mod && (k === "c" || k === "C" || k === "x" || k === "X")) {
        e.preventDefault();
        var t = text();
        (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).catch(function () {});
        if (k === "x" || k === "X") del();
        return;
      }
      if (mod && (k === "v" || k === "V")) return; // vai pelo evento paste
      if (mod || k === "Alt" || k === "Shift" || k === "Control" || k === "Meta") return;
      if (k === "Backspace" || k === "Delete") {
        e.preventDefault();
        if (B.c1 > B.c0) return del();
        var c = k === "Backspace" ? B.c0 - 1 : B.c0;
        if (c < 0) return;
        edit(
          function (t) {
            return t.slice(0, c) + t.slice(c + 1);
          },
          k === "Backspace" ? B.c0 - 1 : B.c0
        );
        return;
      }
      if (k.length === 1) {
        e.preventDefault();
        return put(k);
      }
      clear(); // setas, Esc, Enter… voltam à edição normal
    });
    ta.addEventListener("paste", function (e) {
      if (!S.blk) return;
      e.preventDefault();
      put((e.clipboardData || window.clipboardData).getData("text"));
    });
    return { clear: clear };
  })();

  // ------------------------------------------------------------------ início
  drawHist();
  $("mmlBack").disabled = !LS.get("lastScript", "");
  var started = false;
  // carrega a base na primeira vez que a aba abre; a cada abertura ajusta a altura e a lista de sites
  function onShow() {
    requestAnimationFrame(fit);
    fillNeList();
    if (started) return;
    started = true;
    loadBase();
  }
  new MutationObserver(function () {
    document.body.classList.toggle("mml-on", !pane.hidden); // esconde o rodapé só nesta aba
    if (!pane.hidden) onShow();
  }).observe(pane, { attributes: true, attributeFilter: ["hidden"] });
  document.body.classList.toggle("mml-on", !pane.hidden);
  if (!pane.hidden) onShow();

  window.MML = {
    onShow: onShow,
    neName: neName,
    _t: {
      S: S,
      buildLine: buildLine,
      parseLine: parseLine,
      db: function () {
        return DB;
      }
    }
  };
})();
