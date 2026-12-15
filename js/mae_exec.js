/* mae_exec.js — botões "▶ Executar no site" nos campos de script das abas.
   Usa a conexão do painel "Executar no MAE" (aba Entrada / mae_bridge.js).
   · Remove comentários e linhas que não são comando MML antes de executar.
   · Executa serialmente (um comando por vez) no site carregado (#neLbl).
   · Tela de acompanhamento com % e status de cada linha.
   · Baseline: repete no fim as linhas que falharam e sugere ajuste na ordem. */
(function () {
  "use strict";
  var $ = function (id) {
    return document.getElementById(id);
  };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  };
  if (!window.MAE) {
    console.warn("[MAE] mae_bridge.js não carregado");
    return;
  }

  // campo do script · botão ao lado do qual entra o "Executar" · nome na tela · opções
  var FIELDS = [
    { id: "out", after: "btnCopyOut", name: "Inter-Freq · 3 Script" },
    { id: "ir45Out", after: "ir45Copy", name: "Inter-Freq · 5 NRNFREQ 4G→5G (BTS)" },
    { id: "clOut", after: "clCopy", name: "Inter-Freq · 7 Clonar / Redeclarar" },
    { id: "ir43Out", after: "ir43Copy", name: "Inter-Freq · 6 UTRANNFREQ (BTS)" },
    { id: "ir54Out", after: "ir54Copy", name: "Inter-Freq · 9 NRCELLEUTRANNFREQ 5G→4G (BTS)" },
    {
      id: "irOut",
      after: "irDl",
      name: "Inter-Freq · 8 vizinhança 3G (RNC)",
      askOnFail: true,
      own: "Informe a RNC no bloco 8.1 da aba Inter-Freq & CA (campo RNC).",
      site: function () {
        return window.IRAT_TOOL && window.IRAT_TOOL.rncName ? window.IRAT_TOOL.rncName() : "";
      },
      label: "▶ Executar na RNC"
    },
    { id: "bbeqCmds", after: "bbeqCopy", name: "Placas · BASEBANDEQM", askOnFail: true },
    { id: "modCmds", after: "copyMod", name: "Conexão física · comandos", askOnFail: true },
    { id: "retCmds", after: "retCopy", name: "Conexão física · RET", guard: "ret", askOnFail: true },
    { id: "retPortCmds", after: "retPortCopy", name: "Conexão física · porta RET", askOnFail: true },
    { id: "almCmds", after: "almCopy", name: "Conexão física · alarmes externos", askOnFail: true },
    { id: "retRmvCmds", after: "retRmvCopy", name: "Conexão física · remover RET", askOnFail: true, label: "▶ Remover no site" },
    { id: "pwScript", after: "pwCopy", name: "Potência · script" },
    { id: "pwRb", after: "pwCopyRb", name: "Potência · rollback", label: "▶ Executar rollback" },
    { id: "pwU3Script", after: "pwU3Copy", name: "Potência · 3G (UMTS)" },
    { id: "pwU3Rb", after: "pwU3CopyRb", name: "Potência · 3G rollback", label: "▶ Executar rollback" },
    { id: "output", after: "copy", name: "Baseline · saída gerada", retry: true },
    { id: "rs4Out", after: "rs4Copy", name: "RanSharing · script", guard: true, askOnFail: true, site: rs4Site },
    { id: "r4TxOut", after: "r4TxCopy", name: "RanSharing · TX VIVO", guard: "tx", askOnFail: true, site: rs4Site },
    {
      id: "r4NewOut",
      after: "r4NewCopy",
      name: "RanSharing · criar 3G no site",
      askOnFail: true,
      own: "Escolha o site na seção 2 da aba RanSharing.",
      site: function () {
        return window.RS4G && window.RS4G.site3g ? window.RS4G.site3g() : rs4Site();
      }
    },
    {
      id: "r4RncNewOut",
      after: "r4RncNewCopy",
      name: "RanSharing · criar 3G na RNC",
      askOnFail: true,
      own: "Informe a RNC na seção 9 da aba RanSharing (vem da planilha MOU 3G).",
      site: function () {
        return window.RS4G && window.RS4G.rncName ? window.RS4G.rncName() : "";
      },
      label: "▶ Executar na RNC"
    },
    {
      id: "r4RncOut",
      after: "r4RncCopy",
      name: "RS_3G · RNC",
      askOnFail: true,
      own: "Informe a RNC na seção 9 da aba RanSharing (vem da planilha MOU 3G).",
      site: function () {
        return window.RS4G && window.RS4G.rncName ? window.RS4G.rncName() : "";
      },
      label: "▶ Executar na RNC"
    },
    {
      id: "r4TxPingOut",
      after: "mx-r4TxOut",
      name: "RanSharing · só PING VIVO",
      guard: "tx",
      askOnFail: true,
      site: rs4Site,
      pingOnly: true,
      label: "▶ Testar só os PINGs com o core VIVO"
    }
  ];
  var BATCH = 5;
  var MML_RE = /^(?:[A-Z][A-Z0-9]*\s+[A-Z0-9_]+|PING)\s*:.*;$/i; // PING não tem objeto ("PING:SN=...;")
  var PSEUDO_RE = /^#(WAIT|UNTIL)\b/i;

  // ---------- estilo ----------
  var st = document.createElement("style");
  st.textContent = [
    "#mxOv{position:fixed;inset:0;background:rgba(15,20,30,.55);z-index:9998;display:flex;align-items:center;justify-content:center;font-family:'Segoe UI',Arial,sans-serif;font-size:13px;color:var(--c-text)}",
    "#mxBox{background:#fff;border-radius:12px;width:min(1180px,96vw);height:min(900px,92vh);display:flex;flex-direction:column;box-shadow:0 12px 40px rgba(0,0,0,.35);overflow:hidden}",
    "#mxHead{padding:14px 18px 10px;border-bottom:1px solid var(--c-border)}",
    "#mxHead h3{margin:0;font-size:17px;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}",
    "#mxHead h3 small{font-weight:400;color:var(--c-muted);font-size:13px}",
    "#mxBar{height:14px;background:var(--c-alt2);border-radius:7px;overflow:hidden;margin:10px 0 6px;position:relative}",
    "#mxFill{height:100%;width:0;background:var(--c-ok);transition:width .25s}#mxFill.p2{background:var(--c-info)}",
    "#mxPct{position:absolute;inset:0;text-align:center;font:600 11px/14px Consolas,monospace;color:var(--c-text)}",
    "#mxStats{display:flex;gap:14px;flex-wrap:wrap;color:var(--c-muted)}#mxStats b{color:var(--c-text)}",
    ".mx-ok{color:var(--c-ok)!important}.mx-er{color:var(--c-accent)!important}.mx-rt{color:var(--c-info)!important}",
    "#mxBody{flex:1;overflow:auto;padding:0 18px 12px}",
    "#mxBody table{border-collapse:collapse;width:100%;font:12.5px/1.35 Consolas,'Courier New',monospace}",
    "#mxBody th{position:sticky;top:0;background:var(--c-alt);color:var(--c-muted);font-weight:500;text-align:left;padding:6px 8px;border-bottom:1px solid var(--c-border);z-index:1}",
    "#mxBody td{padding:4px 8px;border-bottom:1px solid var(--c-line2);vertical-align:top}",
    "#mxBody td.n{color:var(--c-faint);text-align:right;width:44px}#mxBody td.s{width:118px;white-space:nowrap;font-family:'Segoe UI',Arial,sans-serif}",
    "#mxBody td.c{word-break:break-all}#mxBody td.m{color:var(--c-warn);width:34%;font-family:'Segoe UI',Arial,sans-serif}",
    "#mxBody tr.run td{background:var(--c-warnbg)}#mxBody tr.er td{background:var(--c-danger-bg2)}#mxBody tr.rt td{background:var(--c-info-bg)}",
    "#mxBody.onlyfail tr.ok,#mxBody.onlyfail tr.pd{display:none}",
    "#mxBody.reord td.n{width:96px;white-space:nowrap}#mxBody.reord td.n button{padding:0 6px;margin-right:2px}",
    "#mxBody tr.mv td{cursor:grab}#mxBody tr.mv:not(.er) td{background:var(--c-note-bg)}#mxBody tr.dov td{box-shadow:inset 0 3px 0 var(--c-info)}",
    "#mxFoot{padding:10px 18px;border-top:1px solid var(--c-border);display:flex;gap:8px;flex-wrap:wrap;align-items:center}",
    "#mxFoot .sp{flex:1}",
    "#mxFoot label{color:var(--c-muted);display:flex;gap:5px;align-items:center}",
    ".mx-card{border:1px solid var(--c-border);border-radius:10px;padding:12px 14px;margin:12px 0}",
    ".mx-card h4{margin:0 0 8px;font-size:14px}.mx-card p{margin:6px 0;color:var(--c-text2)}",
    ".mx-warn{background:var(--c-warnbg);color:var(--c-warn);border-radius:6px;padding:8px 10px;margin:8px 0}",
    "#mxAsk{margin-top:8px;border:2px solid var(--c-accent);background:var(--c-danger-bg2);border-radius:8px;padding:8px 12px;color:#7a0007}",
    "#mxAsk .bt{display:flex;gap:8px;margin-top:8px;flex-wrap:wrap}",
    "#mxMini{position:fixed;right:18px;bottom:18px;z-index:9997;max-width:min(520px,90vw);font:600 13px 'Segoe UI',Arial,sans-serif;border:0;border-radius:22px;padding:10px 16px;cursor:pointer;box-shadow:0 6px 22px rgba(0,0,0,.28);background:var(--c-text);color:#fff;text-align:left}",
    "#mxMini.ok{background:var(--c-ok)}#mxMini.er{background:var(--c-accent)}#mxMini small{display:block;font-weight:400;opacity:.85;font-size:11.5px}",
    ".mx-pre{background:var(--mono-bg);color:var(--mono-text);font:12.5px/1.4 Consolas,monospace;border-radius:6px;padding:8px 10px;max-height:150px;overflow:auto;white-space:pre}"
  ].join("\n");
  document.head.appendChild(st);

  // ---------- leitura do script ----------
  function readField(id) {
    var el = $(id);
    if (!el) return "";
    return el.tagName === "TEXTAREA" || el.tagName === "INPUT" ? el.value : el.textContent;
  }
  // limpa o script da caixa: tira comentários e vazios e liga cada //SE FALHAR: ao comando de cima
  function cleanScript(txt) {
    var cmds = [],
      skipped = [];
    String(txt || "")
      .split(/\r?\n/)
      .forEach(function (raw, n) {
        var l = raw.trim();
        // "//SE FALHAR: CMD;" logo abaixo de um comando = alternativa automática se ele falhar (ex.: ADD UCELLSETUP com posição lógica)
        var alt = /^\/\/\s*SE\s+FALHAR\s*:\s*(.+;)\s*$/i.exec(l);
        if (alt && cmds.length && MML_RE.test(alt[1].trim())) {
          cmds[cmds.length - 1].alt = alt[1].trim();
          return;
        }
        if (!l || /^(\/\/|\/\*|\*|--|;)/.test(l)) return; // vazio ou comentário
        if (PSEUDO_RE.test(l)) {
          cmds.push({ line: n + 1, cmd: l });
          return;
        }
        l = l
          .replace(/;\s*\/\/.*$/, ";")
          .replace(/;\s*\/\*.*\*\/\s*$/, ";")
          .trim(); // comentário no fim da linha
        if (MML_RE.test(l)) cmds.push({ line: n + 1, cmd: l });
        else skipped.push(raw.trim());
      });
    return { cmds: cmds, skipped: skipped };
  }
  // RanSharing: roda no site escolhido na própria aba (não no da Entrada)
  function rs4Site() {
    try {
      return (window.RS4G && window.RS4G._t.state.site) || "";
    } catch (e) {
      return "";
    }
  }
  function siteName() {
    return (($("neLbl") && $("neLbl").textContent) || "").trim();
  }
  // nome do NE no cabeçalho "+++    NOME   data" das respostas da Rodada 1 (ignora "NMS SERVER")
  function siteFromR1() {
    var t = ($("uniIn") && $("uniIn").value) || "",
      re = /^\s*\+\+\+\s+(\S+)/gm,
      m;
    while ((m = re.exec(t))) if (!/^NMS$/i.test(m[1])) return m[1];
    return "";
  }
  // motivo do erro da resposta (RETCODE ≠ 0) ou vazio
  function retMsg(resp) {
    var m = /RETCODE\s*=\s*(\d+)\s+([^\r\n]*)/.exec(resp || "");
    if (m) return m[1] === "0" ? "" : m[1] + " · " + m[2].trim();
    if (/\[TIMEOUT/.test(resp || "")) return "sem resposta (timeout)";
    return (resp || "").trim().split(/\r?\n/).slice(-1)[0] || "sem RETCODE";
  }
  // comando → verbo, objeto e parâmetros
  function parseCmd(c) {
    var m = /^([A-Z]+)\s+([A-Z0-9_]+)\s*:(.*);$/i.exec(c) || [];
    var params = (m[3] || "")
      .split(",")
      .map(function (p) {
        return p.trim().toUpperCase();
      })
      .filter(Boolean);
    return { verb: (m[1] || "").toUpperCase(), obj: (m[2] || "").toUpperCase(), first: params[0] || "", params: params };
  }

  // ---------- tela ----------
  var ov = null,
    items = [],
    abort = false,
    running = false,
    field = null,
    ne = "",
    stopMsg = "",
    lastAid = "",
    labelOk = null,
    stopAt = null,
    askRes = null,
    endTxt = "",
    reord = false; // reord = modo "mudar a ordem" ligado (só fora do Baseline, depois de uma falha)
  // abre a janela de execução com a lista de comandos (estado de cada um)
  function openScreen(f, cmds, skipped) {
    field = f;
    ne = (f.site && f.site()) || siteName();
    abort = false;
    items = cmds.map(function (c, i) {
      return { idx: i, line: c.line, cmd: c.cmd, alt: c.alt || "", st: "pd", msg: "", msg1: "", resp: "" };
    });
    if (ov) ov.remove();
    endTxt = "";
    stopAt = null;
    ov = document.createElement("div");
    ov.id = "mxOv";
    var writes = cmds.filter(function (c) {
      return /^(ADD|MOD|RMV|SET|ACT|DLD|RST|BLK|UBL|STR|STP|DEA|DEL)\s/i.test(c.cmd);
    }).length;
    var known = (window.MAE.neList() || []).some(function (n) {
      return n.name === ne;
    });
    ov.innerHTML =
      '<div id="mxBox" role="dialog" aria-modal="true">' +
      '<div id="mxHead"><h3>' +
      esc(f.label ? f.label.replace("▶ ", "") : "Executar no site") +
      " <small>" +
      esc(f.name) +
      "</small></h3>" +
      '<div class="u-mt-6" id="mxSite">Site: <b>' +
      esc(ne) +
      "</b> · <b>" +
      cmds.length +
      "</b> comandos" +
      (writes ? ' (<b class="mx-er">' + writes + " de alteração</b>)" : "") +
      (skipped.length ? " · " + skipped.length + " linha(s) que não são comando foram ignoradas" : "") +
      (f.retry ? " · falhas são repetidas no fim" : "") +
      "</div>" +
      '<div id="mxBar"><div id="mxFill"></div><div id="mxPct">0%</div></div>' +
      '<div id="mxStats"></div><div id="mxAsk" hidden></div></div>' +
      '<div id="mxBody">' +
      (!known && (window.MAE.neList() || []).length
        ? '<div class="mx-warn">⚠ ' + esc(ne) + " não está na lista de NEs do MAE.</div>"
        : "") +
      (skipped.length
        ? '<details class="u-m-8-0"><summary class="mx-warn u-cur-pointer">Linhas ignoradas (não parecem comando MML): ' +
          skipped.length +
          '</summary><div class="mx-pre">' +
          esc(skipped.slice(0, 200).join("\n")) +
          "</div></details>"
        : "") +
      '<div id="mxAna"></div>' +
      '<table><thead><tr><th>#</th><th>Status</th><th>Comando</th><th>Mensagem do MAE</th></tr></thead><tbody id="mxRows">' +
      items.map(rowHtml).join("") +
      "</tbody></table></div>" +
      '<div id="mxFoot">' +
      '<button class="run" id="mxGo">▶ Executar agora em ' +
      esc(ne) +
      "</button>" +
      '<button class="danger" id="mxStop" disabled>Parar</button>' +
      '<button class="run" id="mxResume" hidden></button>' +
      '<button class="ghost" id="mxMin" hidden title="Esconde esta janela para navegar nas outras abas; a execução continua. Use o aviso no canto da tela para voltar.">⤓ Minimizar (navegar nas abas)</button>' +
      '<label><input type="checkbox" id="mxOnlyFail"> só falhas</label>' +
      '<span class="sp"></span>' +
      '<button class="ghost" id="mxReord" hidden title="Arraste as linhas que não rodaram (ou use ↑ ↓) e continue só com elas, na nova ordem">⇅ Mudar a ordem</button>' +
      '<button class="ghost" id="mxCopyOrd" hidden>Copiar script nesta ordem</button>' +
      '<button class="ghost" id="mxCopyFail" disabled>Copiar falhas</button>' +
      '<button class="ghost" id="mxReorder" disabled hidden>Copiar script com ordem sugerida</button>' +
      '<button class="ghost" id="mxExport" disabled>Exportar log (.txt)</button>' +
      '<button class="ghost" id="mxClose">Fechar</button>' +
      "</div></div>";
    document.body.appendChild(ov);
    stats();
    $("mxGo").onclick = function () {
      run();
    };
    $("mxStop").onclick = function () {
      abort = true;
      $("mxStop").disabled = true;
      $("mxStop").textContent = "Parando…";
      if (askRes) askRes("stop");
    };
    $("mxMin").onclick = minimize;
    $("mxClose").onclick = function () {
      if (
        running &&
        !confirm("A execução está em andamento. Parar e fechar?\n\n(Para só navegar nas outras abas sem parar, use “Minimizar”.)")
      )
        return;
      abort = true;
      if (askRes) askRes("stop");
      ov.remove();
      ov = null;
      mini();
    };
    $("mxOnlyFail").onchange = function () {
      $("mxBody").classList.toggle("onlyfail", this.checked);
    };
    $("mxCopyFail").onclick = function () {
      copy(
        items
          .filter(function (it) {
            return it.st === "er";
          })
          .map(function (it) {
            return it.cmd;
          })
          .join("\n"),
        this
      );
    };
    $("mxExport").onclick = exportLog;
    reord = false;
    $("mxReord").onclick = function () {
      setReord(!reord);
    };
    $("mxCopyOrd").onclick = function () {
      copy(
        items
          .map(function (it) {
            return it.cmd;
          })
          .join("\n"),
        this
      );
    };
    // ↑ ↓ e arrastar (só no modo "mudar a ordem"; só as linhas que não deram certo se movem)
    $("mxRows").addEventListener("click", function (e) {
      var b = e.target.closest("[data-mv]");
      if (!b || !reord || running) return;
      var i = +b.closest("tr").getAttribute("data-i"),
        d = +b.getAttribute("data-mv"),
        j = i + d; // pode passar por cima das que já deram certo (elas não rodam de novo)
      if (j < 0 || j >= items.length) return;
      moveItem(i, j);
    });
    var dragI = null;
    $("mxRows").addEventListener("dragstart", function (e) {
      var tr = e.target.closest("tr");
      if (!reord || running || !tr) return;
      dragI = +tr.getAttribute("data-i");
      e.dataTransfer.effectAllowed = "move";
      try {
        e.dataTransfer.setData("text/plain", String(dragI));
      } catch (x) {}
    });
    $("mxRows").addEventListener("dragover", function (e) {
      if (dragI == null) return;
      e.preventDefault();
      var tr = e.target.closest("tr");
      Array.prototype.forEach.call($("mxRows").querySelectorAll("tr.dov"), function (x) {
        if (x !== tr) x.classList.remove("dov");
      });
      if (tr) tr.classList.add("dov");
    });
    $("mxRows").addEventListener("drop", function (e) {
      if (dragI == null) return;
      e.preventDefault();
      var tr = e.target.closest("tr"),
        from = dragI;
      dragI = null;
      if (tr) moveItem(from, +tr.getAttribute("data-i"));
    });
    $("mxRows").addEventListener("dragend", function () {
      dragI = null;
      Array.prototype.forEach.call($("mxRows").querySelectorAll("tr.dov"), function (x) {
        x.classList.remove("dov");
      });
    });
  }
  // linha da tabela de um comando (no modo "mudar a ordem" ganha ↑ ↓ e pode ser arrastada)
  function rowHtml(it) {
    var mv = reord && movable(it);
    return (
      '<tr class="pd' +
      (mv ? " mv" : "") +
      '" id="mxr' +
      it.idx +
      '" data-i="' +
      it.idx +
      '"' +
      (mv ? ' draggable="true" title="Arraste para mudar a ordem"' : "") +
      '><td class="n">' +
      (mv
        ? '<button class="ghost sm" type="button" data-mv="-1" title="Subir">↑</button><button class="ghost sm" type="button" data-mv="1" title="Descer">↓</button> '
        : "") +
      it.line +
      (it.moved ? ' <span class="mx-rt" title="Linha movida">↕</span>' : "") +
      '</td><td class="s">• aguardando</td><td class="c">' +
      esc(it.cmd) +
      '</td><td class="m"></td></tr>'
    );
  }
  // ainda pode mudar de lugar (não rodou ou falhou)
  function movable(it) {
    return it.st !== "ok" && it.st !== "rt";
  }
  // redesenha a tabela inteira (depois de mudar a ordem) mantendo o estado de cada linha
  function renderRows() {
    items.forEach(function (it, i) {
      it.idx = i;
    });
    $("mxRows").innerHTML = items.map(rowHtml).join("");
    items.forEach(setRow);
    $("mxBody").classList.toggle("reord", reord);
  }
  // move um comando que não rodou para a posição de outro e refaz o botão de continuar
  function moveItem(from, to) {
    if (from === to || !items[from] || !items[to] || !movable(items[from])) return;
    var it = items.splice(from, 1)[0];
    items.splice(to, 0, it);
    it.moved = true;
    renderRows();
    resumeBtn();
    var tr = $("mxr" + it.idx);
    if (tr) tr.scrollIntoView({ block: "nearest" });
  }
  // liga/desliga o modo "mudar a ordem"
  function setReord(v) {
    reord = !!v;
    $("mxReord").textContent = reord ? "✔ Terminar de mudar a ordem" : "⇅ Mudar a ordem";
    $("mxCopyOrd").hidden = !reord;
    var tip = $("mxRTip");
    if (reord && !tip)
      $("mxAna").insertAdjacentHTML(
        "beforebegin",
        '<div class="mx-warn" id="mxRTip">⇅ Arraste as linhas que falharam ou não rodaram (ou use ↑ ↓). As que já deram certo não rodam de novo; o botão verde executa as que faltam na ordem da tabela.</div>'
      );
    else if (!reord && tip) tip.remove();
    renderRows();
  }
  // botão "Continuar": roda só o que não deu certo, na ordem da tabela, a partir da 1ª linha pendente/com falha
  function resumeBtn() {
    var rf = null;
    for (var q = 0; q < items.length; q++)
      if (movable(items[q])) {
        rf = q;
        break;
      }
    var rb = $("mxResume");
    if (rf == null) {
      rb.hidden = true;
      return;
    }
    var moved = items.some(function (it) {
      return it.moved;
    });
    var nPend = items.filter(movable).length;
    rb.hidden = false;
    rb.textContent = moved
      ? nPend === 1
        ? "▶ Executar a que falta"
        : "▶ Executar as " + nPend + " que faltam nesta ordem"
      : "▶ Continuar da linha " + items[rf].line;
    rb.title =
      "Executa de novo o comando da linha " +
      items[rf].line +
      " (" +
      items[rf].cmd +
      ") e segue com os próximos que ainda não deram certo, na ordem da tabela";
    rb.onclick = function () {
      run(rf);
    };
  }

  // atualiza a linha de um comando na janela
  function setRow(it) {
    var tr = $("mxr" + it.idx);
    if (!tr) return;
    var lab = {
      pd: "• aguardando",
      run: "⏳ executando",
      ok: "✔ ok",
      er: "✖ falhou",
      rt: field && field.retry ? "↻ ok na 2ª" : "↻ ok ao repetir",
      er2: "✖ falhou 2×"
    }[it.st];
    tr.className = (it.st === "er2" ? "er" : it.st) + (reord && movable(it) ? " mv" : "");
    tr.children[1].innerHTML =
      '<span class="' + ({ ok: "mx-ok", er: "mx-er", er2: "mx-er", rt: "mx-rt" }[it.st] || "") + '">' + lab + "</span>";
    tr.children[3].textContent = it.st === "rt" ? "1ª: " + it.msg1 : it.msg;
  }
  // contadores e barra da execução (ok, falhou, repetir…)
  function stats(phase, done, total) {
    if (!ov) {
      mini();
      return;
    }
    var c = { ok: 0, er: 0, rt: 0, er2: 0, pd: 0 };
    items.forEach(function (it) {
      c[it.st === "run" ? "pd" : it.st]++;
    });
    var pct = total ? Math.round((done * 100) / total) : 0;
    $("mxFill").style.width = pct + "%";
    $("mxFill").className = phase === 2 ? "p2" : "";
    $("mxPct").textContent = (phase === 2 ? "2ª tentativa · " : "") + pct + "%" + (total ? " (" + done + "/" + total + ")" : "");
    $("mxStats").innerHTML =
      '<span class="mx-ok">✔ <b class="mx-ok">' +
      c.ok +
      "</b> ok</span>" +
      (field && (field.retry || c.rt)
        ? '<span class="mx-rt">↻ <b class="mx-rt">' + c.rt + "</b> " + (field.retry ? "ok na 2ª" : "ok ao repetir") + "</span>"
        : "") +
      '<span class="mx-er">✖ <b class="mx-er">' +
      (c.er + c.er2) +
      "</b> falha(s)</span><span>• <b>" +
      c.pd +
      "</b> pendente(s)</span>";
    mini();
  }

  // ---------- minimizar: a janela some, a execução continua e um aviso no canto leva de volta ----------
  function minimize() {
    if (!ov) return;
    ov.style.display = "none";
    mini();
  }
  function showOv() {
    if (ov) ov.style.display = "";
    mini();
  }
  // botão flutuante com o progresso quando a janela está minimizada
  function mini() {
    var m = $("mxMini");
    if (!m) {
      m = document.createElement("button");
      m.type = "button";
      m.id = "mxMini";
      m.onclick = showOv;
      document.body.appendChild(m);
    }
    if (!ov || ov.style.display !== "none") {
      m.hidden = true;
      return;
    }
    var c = count(),
      done = items.length - c.pd - c.run,
      pct = items.length ? Math.round((done * 100) / items.length) : 0;
    m.hidden = false;
    m.className = running ? "" : c.er + c.er2 || /✖/.test(endTxt) ? "er" : "ok";
    m.innerHTML =
      (running
        ? "⏳ " + esc(field.name) + " · " + pct + "% (" + done + "/" + items.length + ")"
        : esc((endTxt || "Execução terminada") + " · " + field.name)) +
      "<small>" +
      esc(ne) +
      " · " +
      c.ok +
      " ok" +
      (c.er + c.er2 ? " · " + (c.er + c.er2) + " falha(s)" : "") +
      " — clique para abrir</small>";
    m.title = "Abrir a janela da execução";
  }

  // ---------- comandos vigiados (só no script RanSharing: field.guard) ----------
  // CFM CB: não pode falhar → 2ª tentativa com outro NAME → se falhar de novo, pergunta antes de seguir.
  // DSP APP: só segue com o Application State do eNodeB = Available; senão espera 20 s e consulta de novo.
  // TX VIVO (field.guard "tx"): PING roda sozinho e só depois sai o próximo (OK/NOK pela resposta);
  // MOD DEVIP de USERLABEL só roda depois de confirmar.
  function isPing(it) {
    return /^PING\s*:/i.test(it.cmd);
  }
  function isLabel(it) {
    return /^MOD\s+DEVIP\s*:.*USERLABEL\s*=/i.test(it.cmd);
  }
  // este comando é "vigiado" (PING, USER LABEL, CFM, DSP APP, alternativa //SE FALHAR)?
  function isGuard(it) {
    if (it.alt) return true;
    if (!field || !field.guard) return false;
    if (field.guard === "tx") return isPing(it) || isLabel(it) || /^CFM\s+CB\s*:/i.test(it.cmd);
    if (field.guard === "ret") return isRetWait(it);
    return /^(CFM\s+CB|DSP\s+APP)\s*:/i.test(it.cmd);
  }
  function isRetWait(it) {
    return /^DSP\s+(RET|RETSUBUNIT)\s*:/i.test(it.cmd);
  }
  // RET: repete o DSP RET / DSP RETSUBUNIT até todos os RET cadastrados neste script responderem (js/ret_ald.js decide)
  async function guardRet(it) {
    var touched = items.filter(function (x) {
      return x.idx < it.idx && /^(ADD|MOD)\s+RET(SUBUNIT|DEVICEDATA)?\s*:/i.test(x.cmd);
    });
    var okT = touched.filter(function (x) {
        return x.st === "ok" || x.st === "rt";
      }),
      seen = {},
      exp = [],
      tilts = [];
    okT.forEach(function (x) {
      var no = (/DEVICENO\s*=\s*(\d+)/i.exec(x.cmd) || [])[1];
      if (!no) return;
      var sn = (/SERIALNO\s*=\s*"([^"]*)"/i.exec(x.cmd) || [])[1] || "";
      if (!seen[no]) {
        seen[no] = { no: no, serial: sn };
        exp.push(seen[no]);
      } else if (sn) seen[no].serial = sn;
      var t = /^MOD\s+RETSUBUNIT\s*:.*TILT\s*=\s*(-?\d+)/i.exec(x.cmd);
      if (t) tilts.push({ no: no, sub: (/SUBUNITNO\s*=\s*(\d+)/i.exec(x.cmd) || [])[1] || "1", tilt: t[1] });
    });
    if (touched.length && !exp.length) {
      it.st = "pd";
      it.msg = "pulado: nenhum comando de RET deu certo";
      setRow(it);
      return true;
    }
    for (var n = 1; ; n++) {
      var x = await runOne(it.cmd);
      it.resp += (it.resp ? "\n----- consulta " + n + " -----\n" : "") + (x.resp || "");
      var r = window.RETALD ? window.RETALD.check(it.cmd, x.resp || "", exp, tilts) : { done: x.ok, msg: x.ok ? "" : retMsg(x.resp) };
      if (r.done) {
        it.st = r.warn ? "er" : "ok";
        it.msg = r.msg + (n > 1 ? " (" + n + "ª consulta)" : "");
        setRow(it);
        return true;
      }
      it.st = "run";
      it.msg = r.msg + " · consulta " + n + " · nova consulta em 8 s…";
      setRow(it);
      if (
        n % 15 === 0 &&
        !confirm(
          "Os RET ainda não ficaram prontos em " +
            ne +
            " após " +
            n +
            " consultas (~" +
            Math.round((n * 8) / 60) +
            " min).\n" +
            r.msg +
            "\n\nOK = continuar esperando\nCancelar = decidir o que fazer"
        )
      ) {
        var go = confirm(
          "Seguir com os próximos comandos mesmo assim?\n\nOK = seguir (o Sector ID pode falhar nos RET que não conectaram)\nCancelar = parar a execução aqui"
        );
        it.st = "er";
        it.msg = r.msg + " · não ficou pronto";
        setRow(it);
        if (!go) stopMsg = "Parado: os RET não ficaram prontos (" + r.msg + ").";
        return go;
      }
      if (!(await sleep(8000))) {
        it.st = "pd";
        it.msg = "";
        setRow(it);
        return false;
      }
    }
  }
  function pingParse(resp) {
    if (window.RS4G && window.RS4G.pingParse) return window.RS4G.pingParse(resp);
    var ok = /RETCODE\s*=\s*0\b/.test(resp || "") && /reply from|bytes\s*=/i.test(resp || "");
    return { known: /RETCODE/.test(resp || ""), ok: ok, msg: ok ? "OK" : retMsg(resp) || "NOK" };
  }
  // PING vigiado: só segue se responder; senão pergunta o que fazer
  async function guardPing(it) {
    var dst = (/DSTIP\s*=\s*"?([\d.]+)/i.exec(it.cmd) || [])[1] || "";
    var x = await runOne(it.cmd),
      resp = x.resp || "",
      r = pingParse(resp);
    // se o resultado chegou depois do RETCODE, o helper entrega a sobra junto com a próxima resposta
    for (var n = 1; !r.known && !/RETCODE\s*=\s*[1-9]/.test(resp) && n <= 4 && !abort; n++) {
      it.msg = "aguardando o fim do PING (" + n + "/4)…";
      setRow(it);
      if (!(await sleep(5000))) break;
      var y = await runOne("LST ENODEBFUNCTION:;");
      var extra = String(y.resp || ""),
        cut = extra.search(/%%(?:\/\*\d+\*\/)?\s*LST\s+ENODEBFUNCTION/i);
      resp += "\n" + (cut > 0 ? extra.slice(0, cut) : "");
      r = pingParse(resp);
    }
    it.resp += resp;
    it.st = r.ok ? "ok" : "er";
    it.msg = (r.msg || (r.ok ? "OK" : "NOK")) + (dst ? " · " + dst : "");
    setRow(it);
    try {
      window.dispatchEvent(new CustomEvent("mae:ping", { detail: { ne: ne, ip: dst, ok: r.ok, msg: r.msg, resp: resp } }));
    } catch (e) {}
    window.MAE.log("PING " + dst + " em " + ne + ": " + (r.msg || (r.ok ? "OK" : "NOK")), r.ok ? "ok" : "er");
    return true; // PING NOK não para: segue para o próximo teste
  }
  // MOD DEVIP de USER LABEL: pergunta uma vez se ajusta todos
  async function guardLabel(it) {
    if (labelOk === null) {
      var l = items.filter(isLabel).map(function (x) {
        return "  " + x.cmd;
      });
      labelOk = confirm(
        "Ajustar o USER LABEL de " +
          l.length +
          " IP(s) em " +
          ne +
          "?\n\n" +
          l.join("\n") +
          "\n\nOK = executar · Cancelar = pular só estes MOD DEVIP"
      );
    }
    if (!labelOk) {
      it.st = "pd";
      it.msg = "pulado (USER LABEL não confirmado)";
      setRow(it);
      return true;
    }
    var x = await runOne(it.cmd);
    it.resp += x.resp || "";
    it.st = x.ok ? "ok" : "er";
    it.msg = x.ok ? "" : retMsg(x.resp);
    setRow(it);
    if (!x.ok && field.askOnFail && !(await recover(it))) return false;
    return true;
  }
  // espera ms (interrompe se o usuário parar)
  function sleep(ms) {
    return new Promise(function (res) {
      var t0 = Date.now(),
        h = setInterval(function () {
          if (abort || Date.now() - t0 >= ms) {
            clearInterval(h);
            res(!abort);
          }
        }, 250);
    });
  }
  // roda um comando no site (REG NE se precisar)
  async function runOne(cmd) {
    var r = await window.MAE.api("/run", { ne: ne, cmds: [cmd], stopOnError: false });
    if (r[0] && /^REG NE/.test(r[0].cmd)) {
      if (!r[0].ok) throw new Error("REG NE falhou para " + ne + ": " + retMsg(r[0].resp));
      r = r.slice(1);
    }
    return r[0] || { ok: false, resp: "sem resposta do helper" };
  }
  // data e hora curtas para nome de arquivo
  function stamp() {
    var d = new Date(),
      p = function (n) {
        return (n < 10 ? "0" : "") + n;
      };
    return p(d.getDate()) + p(d.getMonth() + 1) + "_" + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }
  // comando com alternativa ("//SE FALHAR:" na linha de baixo): tenta o 1º; se falhar, roda a alternativa
  async function guardAlt(it) {
    var x = await runOne(it.cmd);
    it.resp += x.resp || "";
    if (x.ok) {
      it.st = "ok";
      setRow(it);
      return true;
    }
    var m1 = retMsg(x.resp);
    it.msg = "1ª falhou (" + m1 + ") · tentando a alternativa";
    setRow(it);
    var x2 = await runOne(it.alt);
    it.resp += "\n----- alternativa: " + it.alt + " -----\n" + (x2.resp || "");
    var tr = $("mxr" + it.idx);
    if (tr) tr.children[2].textContent = it.alt;
    if (x2.ok) {
      it.cmd = it.alt;
      it.msg1 = m1;
      it.st = "rt";
      setRow(it);
      window.MAE.log("1º comando falhou (" + m1 + "), ok com a alternativa: " + it.alt, "in");
      return true;
    }
    it.st = "er2";
    it.msg = retMsg(x2.resp) + " (1ª: " + m1 + ")";
    setRow(it);
    if (field.askOnFail) return await recover(it);
    return false;
  }
  // CFM CB vigiado: trata o "já existe" e outros retornos esperados
  async function guardCfm(it) {
    var x = await runOne(it.cmd);
    it.resp += x.resp || "";
    if (x.ok) {
      it.st = "ok";
      setRow(it);
      return true;
    }
    var m1 = retMsg(x.resp),
      m = /NAME\s*=\s*"([^"]*)"/i.exec(it.cmd),
      base = (m ? m[1] : "Pre_RS").slice(0, 20);
    var cmd2 = m
      ? it.cmd.replace(/NAME\s*=\s*"[^"]*"/i, 'NAME="' + base + "_" + stamp() + '"')
      : it.cmd.replace(/:/, ':NAME="' + base + "_" + stamp() + '",');
    it.msg = "1ª falhou (" + m1 + ") · tentando " + (/NAME\s*=\s*"[^"]*"/i.exec(cmd2) || [""])[0];
    setRow(it);
    var x2 = await runOne(cmd2);
    it.resp += "\n----- 2ª tentativa: " + cmd2 + " -----\n" + (x2.resp || "");
    var tr = $("mxr" + it.idx);
    if (tr) tr.children[2].textContent = cmd2;
    if (x2.ok) {
      it.cmd = cmd2;
      it.msg1 = m1;
      it.st = "rt";
      setRow(it);
      window.MAE.log("CFM CB: 1º nome falhou, ok com " + cmd2, "in");
      return true;
    }
    it.st = "er2";
    it.msg = retMsg(x2.resp);
    setRow(it);
    var go = confirm(
      "O CFM CB (ponto de rollback) falhou 2 vezes em " +
        ne +
        ".\n\n1ª: " +
        it.cmd +
        "\n   → " +
        m1 +
        "\n2ª: " +
        cmd2 +
        "\n   → " +
        it.msg +
        "\n\nOK = continuar SEM ponto de rollback\nCancelar = parar a execução aqui"
    );
    if (!go) stopMsg = "Parado: CFM CB falhou 2 vezes (" + it.msg + ").";
    return go;
  }
  // estado da aplicação (DSP APP): Available ou não
  function appState(resp, aid) {
    var L = String(resp || "")
        .replace(/\r/g, "")
        .replace(/\t/g, "    ")
        .split("\n"),
      recs = [],
      i,
      j;
    for (i = 0; i < L.length; i++) {
      if (/application\s+state/i.test(L[i]) && !/=/.test(L[i])) {
        var h = L[i].trim().split(/\s{2,}/);
        for (j = i + 1; j < L.length; j++) {
          var t = L[j].trim();
          if (!t || /^-+$/.test(t)) continue;
          if (/^\(Number|^---|^\+\+\+|^%%|^RETCODE|^To be continued/.test(t)) break;
          var c = t.split(/\s{2,}/);
          if (c.length < 2) continue;
          var o = {};
          h.forEach(function (k, x) {
            o[k.toLowerCase()] = c[x] || "";
          });
          recs.push(o);
        }
        break;
      }
    }
    if (!recs.length) {
      var cur = null;
      L.forEach(function (l) {
        var m = /^\s*([A-Za-z][A-Za-z0-9 ._()\/-]*?)\s+=\s+(.*)$/.exec(l);
        if (!m) return;
        var k = m[1].trim().toLowerCase();
        if (!cur || cur[k] !== undefined) {
          cur = {};
          recs.push(cur);
        }
        cur[k] = m[2].trim();
      });
    }
    var g = function (r, re) {
      for (var k in r) if (re.test(k)) return r[k];
      return "";
    };
    recs = recs.filter(function (r) {
      return g(r, /application\s+state/) !== "";
    });
    if (!recs.length) return "";
    var pick =
      recs.filter(function (r) {
        return aid && g(r, /application\s+id|^aid$/) === String(aid);
      })[0] ||
      recs.filter(function (r) {
        return Object.keys(r).some(function (k) {
          return /enodeb/i.test(r[k]);
        });
      })[0] ||
      (recs.length === 1 ? recs[0] : null);
    return pick ? g(pick, /application\s+state/) : "";
  }
  // DSP APP vigiado: espera o eNodeB ficar Available (repete a cada 20 s)
  async function guardApp(it) {
    var aid = (/AID\s*=\s*(\d+)/i.exec(it.cmd) || [])[1] || lastAid;
    for (var n = 1; ; n++) {
      var x = await runOne(it.cmd);
      it.resp += (it.resp ? "\n----- consulta " + n + " -----\n" : "") + (x.resp || "");
      var st = x.ok ? appState(x.resp, aid) : "";
      if (/^available$/i.test(st)) {
        it.st = "ok";
        it.msg = "eNodeB Available" + (n > 1 ? " (" + n + "ª consulta)" : "");
        setRow(it);
        return true;
      }
      it.st = "run";
      it.msg =
        (x.ok ? "Application State do eNodeB = " + (st || "não identificado") : retMsg(x.resp)) +
        " · consulta " +
        n +
        " · aguardando 20 s…";
      setRow(it);
      if (
        n % 15 === 0 &&
        !confirm(
          "O eNodeB" +
            (aid ? " (AID " + aid + ")" : "") +
            " ainda não está Available em " +
            ne +
            " após " +
            n +
            " consultas (~" +
            Math.round((n * 20) / 60) +
            " min).\nÚltimo estado: " +
            (st || "não identificado") +
            "\n\nOK = continuar esperando\nCancelar = parar a execução"
        )
      ) {
        it.st = "er";
        it.msg = "eNodeB não ficou Available (" + (st || "?") + ")";
        setRow(it);
        stopMsg = "Parado: eNodeB não ficou Available após " + n + " consultas.";
        return false;
      }
      if (!(await sleep(20000))) {
        it.st = "pd";
        it.msg = "";
        setRow(it);
        return false;
      }
    }
  }

  // RanSharing: comando com erro → pergunta: executar de novo (e seguir daqui se der certo), pular ou parar
  function ask(it) {
    return new Promise(function (res) {
      showOv();
      var b = $("mxAsk");
      askRes = function (a) {
        askRes = null;
        b.hidden = true;
        b.innerHTML = "";
        b.onclick = null;
        res(a);
      };
      b.innerHTML =
        "<b>✖ O comando da linha " +
        it.line +
        " falhou em " +
        esc(ne) +
        ':</b><div class="mx-pre" style="margin:6px 0;max-height:70px">' +
        esc(it.cmd) +
        "</div>→ " +
        esc(it.msg || "erro") +
        '<div class="bt"><button class="run" type="button" data-a="retry">↻ Executar este comando de novo</button><button class="ghost" type="button" data-a="skip">Pular e continuar</button><button class="danger" type="button" data-a="stop">Parar aqui</button></div>' +
        '<div class="u-fs-12 u-mt-6">Se a nova tentativa der certo, a execução continua a partir daqui. Se parar, dá para continuar depois com <b>Continuar da linha ' +
        it.line +
        "</b>.</div>";
      b.onclick = function (e) {
        var a = e.target.getAttribute && e.target.getAttribute("data-a");
        if (a && askRes) askRes(a);
      };
      b.hidden = false;
      var tr = $("mxr" + it.idx);
      if (tr) tr.scrollIntoView({ block: "nearest" });
    });
  }
  // devolve true = seguir com os próximos · false = parar. "System Busy" repete sozinho (até 2×, 20 s entre elas)
  async function recover(it) {
    var m0 = it.msg,
      auto = 0;
    for (;;) {
      var a;
      if (abort) a = "stop";
      else if (/busy/i.test(it.msg || "") && auto < 2) {
        auto++;
        it.st = "run";
        it.msg = "System Busy — esperando 20 s para repetir sozinho (" + auto + "/2)…";
        setRow(it);
        a = (await sleep(20000)) ? "retry" : "stop";
      } else a = await ask(it);
      if (a === "stop") {
        stopAt = it.idx;
        if (it.st === "run") {
          it.st = "er";
          it.msg = m0;
          setRow(it);
        }
        stopMsg = stopMsg || "Parado após o erro na linha " + it.line + ": " + it.cmd + " → " + (it.msg || "erro") + ".";
        return false;
      }
      if (a === "skip") {
        window.MAE.log("Pulado após erro em " + ne + ": " + it.cmd, "in");
        return true;
      }
      it.st = "run";
      it.msg = "executando de novo…";
      setRow(it);
      var x;
      try {
        x = await runOne(it.cmd);
      } catch (e) {
        it.st = "er";
        it.msg = e.message;
        setRow(it);
        continue;
      }
      it.resp += "\n----- nova tentativa -----\n" + (x.resp || "");
      if (x.ok) {
        it.msg1 = m0;
        it.msg = "";
        it.st = "rt";
        setRow(it);
        window.MAE.log("OK ao repetir em " + ne + ": " + it.cmd, "ok");
        return true;
      }
      it.st = "er";
      it.msg = retMsg(x.resp);
      setRow(it);
    }
  }
  // executa uma lista de comandos (fase 1 = em ordem; fase 2 = repetir os que falharam)
  async function runList(list, phase) {
    var i = 0;
    while (i < list.length) {
      if (abort) return false;
      if (phase === 1 && isGuard(list[i])) {
        var g = list[i];
        g.st = "run";
        setRow(g);
        var tg = $("mxr" + g.idx);
        if (tg && !$("mxOnlyFail").checked) tg.scrollIntoView({ block: "nearest" });
        var go = g.alt
          ? await guardAlt(g)
          : field.guard === "ret"
            ? await guardRet(g)
            : isPing(g) && field.guard === "tx"
              ? await guardPing(g)
              : isLabel(g) && field.guard === "tx"
                ? await guardLabel(g)
                : /^CFM/i.test(g.cmd)
                  ? await guardCfm(g)
                  : await guardApp(g);
        i++;
        stats(phase, i, list.length);
        if (!go) {
          if (g.st !== "ok" && g.st !== "rt" && stopAt == null) stopAt = g.idx;
          abort = true;
          return false;
        }
        continue;
      }
      var part = [];
      var ask = !!(field.askOnFail && phase === 1);
      while (i < list.length && part.length < BATCH && !(phase === 1 && isGuard(list[i]))) part.push(list[i++]);
      part.forEach(function (it) {
        it.st = "run";
        setRow(it);
        var m = /^RST\s+APP\s*:.*AID\s*=\s*(\d+)/i.exec(it.cmd);
        if (m) lastAid = m[1];
      });
      var tr = $("mxr" + part[0].idx);
      if (tr && !$("mxOnlyFail").checked) tr.scrollIntoView({ block: "nearest" });
      var r;
      try {
        r = await window.MAE.api("/run", {
          ne: ne,
          cmds: part.map(function (it) {
            return it.cmd;
          }),
          stopOnError: ask
        });
      } catch (e) {
        part.forEach(function (it) {
          it.st = "pd";
          setRow(it);
        });
        throw e;
      }
      if (r[0] && /^REG NE/.test(r[0].cmd)) {
        if (!r[0].ok) {
          part.forEach(function (it) {
            it.st = "pd";
            setRow(it);
          });
          throw new Error("REG NE falhou para " + ne + ": " + retMsg(r[0].resp));
        }
        r = r.slice(1);
      }
      if (ask && r.length && r.length < part.length) {
        // o helper parou no erro: o resto volta para a fila
        var back = part.length - r.length;
        part.slice(r.length).forEach(function (it) {
          it.st = "pd";
          setRow(it);
        });
        part = part.slice(0, r.length);
        i -= back;
      }
      part.forEach(function (it, k) {
        var x = r[k] || { ok: false, resp: "sem resposta do helper" };
        it.resp += (it.resp ? "\n----- 2ª tentativa -----\n" : "") + (x.resp || "");
        if (phase === 1) {
          it.st = x.ok ? "ok" : "er";
          it.msg = x.ok ? "" : retMsg(x.resp);
        } else {
          if (x.ok) {
            it.msg1 = it.msg;
            it.msg = "";
            it.st = "rt";
          } else {
            it.st = "er2";
            it.msg = retMsg(x.resp);
          }
        }
        setRow(it);
      });
      stats(phase, i, list.length);
      var bad = ask
        ? part.filter(function (it) {
            return it.st === "er" && !/^#/.test(it.cmd);
          })[0]
        : null;
      if (bad && !(await recover(bad))) {
        abort = true;
        return false;
      }
    }
    return true;
  }

  // execução completa: confirmação, fase 1, repetições, análise do que falhou e log
  async function run(from) {
    var resume = typeof from === "number";
    var s = window.MAE.state();
    if (!s.online || !s.logged) {
      alert('Conecte no painel "Executar no MAE" (aba Entrada) primeiro.');
      return;
    }
    for (var w = 0; w < 40 && window.MAE.state().busy; w++)
      await new Promise(function (r) {
        setTimeout(r, 250);
      });
    if (window.MAE.state().busy) {
      alert("O painel do MAE já está executando algo. Aguarde terminar.");
      return;
    }
    running = true;
    window.MAE.setBusy(true, field.name + " em " + ne);
    stopMsg = "";
    labelOk = null;
    stopAt = null;
    endTxt = "";
    abort = false;
    if (!resume) {
      lastAid = "";
      items.forEach(function (it) {
        it.st = "pd";
        it.msg = "";
        it.msg1 = "";
        it.resp = "";
        setRow(it);
      });
    }
    if (reord) setReord(false);
    $("mxReord").hidden = true;
    $("mxCopyOrd").hidden = true;
    var list = resume
      ? items.slice(from).filter(function (it) {
          return movable(it); // o que já deu certo não roda de novo
        })
      : items;
    if (resume)
      list.forEach(function (it) {
        if (it.st !== "ok" && it.st !== "rt") {
          it.st = "pd";
          it.msg = "";
          setRow(it);
        }
      });
    $("mxGo").disabled = true;
    $("mxGo").textContent = "Executando…";
    $("mxStop").disabled = false;
    $("mxStop").textContent = "Parar";
    $("mxClose").textContent = "Fechar";
    $("mxResume").hidden = true;
    $("mxMin").hidden = false;
    var t0 = Date.now(),
      err = null;
    window.MAE.log(
      field.name +
        ": " +
        (resume
          ? "continuando da linha " + items[from].line + " (" + list.length + " comandos)"
          : "executando " + items.length + " comandos") +
        " em " +
        ne +
        "…",
      "in"
    );
    stats();
    try {
      var ok = await runList(list, 1);
      var fails = items.filter(function (it) {
        return it.st === "er";
      });
      if (ok && field.retry && fails.length) {
        $("mxSite").insertAdjacentHTML("beforeend", ' · <b class="mx-rt">repetindo ' + fails.length + " falha(s)…</b>");
        await runList(fails, 2);
      }
    } catch (e) {
      err = e;
    }
    await window.MAE.api("/unreg", {}).catch(function () {});
    running = false;
    window.MAE.setBusy(false);
    try {
      window.dispatchEvent(
        new CustomEvent("mae:done", {
          detail: {
            id: field.id,
            ne: ne,
            ok: !err && !stopMsg && !abort,
            items: items.map(function (it) {
              return { cmd: it.cmd, st: it.st, msg: it.msg, resp: it.resp };
            })
          }
        })
      );
    } catch (e) {}
    var c = count(),
      secs = Math.round((Date.now() - t0) / 1000);
    if (!ov) {
      window.MAE.log(
        field.name + " em " + ne + ": janela fechada · " + c.ok + " ok" + (c.er + c.er2 ? ", " + (c.er + c.er2) + " falha(s)" : ""),
        c.er + c.er2 || err ? "er" : "in"
      );
      mini();
      return;
    }
    $("mxStop").disabled = true;
    $("mxStop").textContent = "Parar";
    $("mxGo").textContent = "▶ Executar tudo de novo";
    $("mxGo").disabled = false;
    $("mxMin").hidden = true;
    $("mxCopyFail").disabled = !(c.er + c.er2);
    $("mxExport").disabled = false;
    var head = err
      ? "✖ " + err.message
      : stopMsg
        ? "✖ " + stopMsg
        : abort
          ? "Interrompido pelo usuário."
          : "Concluído em " + secs + " s.";
    if (err || stopMsg || abort) {
      var rf = stopAt;
      if (rf == null)
        for (var q = 0; q < items.length; q++)
          if (items[q].st === "pd" || items[q].st === "run") {
            rf = q;
            break;
          }
      if (rf != null) resumeBtn();
    }
    // fora do Baseline (que tem a própria análise de ordem): com falha ou pendente, dá para mudar a ordem e continuar
    if (!field.retry && items.some(movable)) {
      $("mxReord").hidden = false;
      $("mxReord").textContent = "⇅ Mudar a ordem";
      if (!$("mxResume").hidden || items.some(movable)) resumeBtn();
    }
    endTxt = err || stopMsg ? "✖ Parado" : abort ? "✖ Interrompido" : "✔ Concluído";
    $("mxSite").insertAdjacentHTML(
      "beforeend",
      '<div style="margin-top:4px" class="' + (err || abort ? "mx-er" : "mx-ok") + '"><b>' + esc(head) + "</b></div>"
    );
    window.MAE.log(
      field.name +
        " em " +
        ne +
        ": " +
        c.ok +
        " ok" +
        (c.rt ? ", " + c.rt + " ok na 2ª" : "") +
        (c.er + c.er2 ? ", " + (c.er + c.er2) + " falha(s)" : "") +
        " · " +
        head,
      c.er + c.er2 || err ? "er" : "ok"
    );
    if (field.retry && !err && !abort) analyse();
    mini();
  }
  // contadores por estado
  function count() {
    var c = { ok: 0, er: 0, rt: 0, er2: 0, pd: 0, run: 0 };
    items.forEach(function (it) {
      c[it.st]++;
    });
    return c;
  }

  // ---------- análise da ordem (Baseline) ----------
  function anchorFor(it) {
    // candidato: comando POSTERIOR que deu certo de primeira; preferência: mesmo objeto > mesma chave (ex.: LOCALCELLID=1)
    var p = parseCmd(it.cmd),
      best = null,
      bestScore = 0;
    for (var j = it.idx + 1; j < items.length; j++) {
      var o = items[j];
      if (o.st !== "ok") continue;
      var q = parseCmd(o.cmd),
        sc = 0;
      if (q.obj === p.obj) sc += 3;
      if (p.first && q.first === p.first) sc += 2;
      if (sc && q.verb === "ADD") sc += 1;
      if (sc >= bestScore && sc > 0) {
        best = o;
        bestScore = sc;
      }
    }
    return best;
  }
  // análise do final: o que falhou, o que foi repetido e o que fazer
  function analyse() {
    var rt = items.filter(function (it) {
      return it.st === "rt";
    });
    var er2 = items.filter(function (it) {
      return it.st === "er2";
    });
    var h = '<div class="mx-card"><h4>Status da execução e sugestões de ordem</h4>';
    if (!rt.length && !er2.length) {
      h += '<p class="mx-ok"><b>Tudo certo de primeira — a ordem dos comandos está boa.</b></p></div>';
      $("mxAna").innerHTML = h;
      return;
    }
    if (rt.length) {
      rt.forEach(function (it) {
        it.anchor = anchorFor(it);
      });
      h +=
        '<p><b class="mx-rt">↻ ' +
        rt.length +
        " comando(s) falharam na 1ª vez e funcionaram na 2ª</b> — eles dependem de algo que vem <b>depois</b> no script. Sugestão de nova posição:</p>" +
        "<table><thead><tr><th>#</th><th>Comando</th><th>Erro na 1ª vez</th><th>Mover para depois de</th></tr></thead><tbody>" +
        rt
          .map(function (it) {
            return (
              '<tr><td class="n">' +
              it.line +
              '</td><td class="c">' +
              esc(it.cmd) +
              '</td><td class="m">' +
              esc(it.msg1) +
              '</td><td class="c">' +
              (it.anchor ? "<b>linha " + it.anchor.line + "</b> · " + esc(it.anchor.cmd) : "<b>fim do script</b>") +
              "</td></tr>"
            );
          })
          .join("") +
        "</tbody></table>" +
        "<p>“Mover para depois de” é a provável dependência (mesmo objeto ou mesma célula, executada com sucesso mais adiante). Use <b>Copiar script com ordem sugerida</b> para já levar o script reordenado.</p>";
      $("mxReorder").hidden = false;
      $("mxReorder").disabled = false;
      $("mxReorder").onclick = function () {
        copy(reordered(), this);
      };
    }
    if (er2.length) {
      var byMsg = {};
      er2.forEach(function (it) {
        var k = it.msg || "?";
        (byMsg[k] = byMsg[k] || []).push(it);
      });
      h +=
        '<p><b class="mx-er">✖ ' +
        er2.length +
        " comando(s) falharam nas 2 tentativas</b> — não é ordem: revise o parâmetro, a licença/funcionalidade do site ou se o objeto existe. Agrupado pela mensagem do MAE:</p>" +
        "<table><thead><tr><th>Qtde</th><th>Mensagem do MAE</th><th>Exemplos (linha · comando)</th></tr></thead><tbody>" +
        Object.keys(byMsg)
          .sort(function (a, b) {
            return byMsg[b].length - byMsg[a].length;
          })
          .map(function (k) {
            var l = byMsg[k];
            return (
              '<tr><td class="n">' +
              l.length +
              '</td><td class="m">' +
              esc(k) +
              '</td><td class="c">' +
              l
                .slice(0, 3)
                .map(function (it) {
                  return it.line + " · " + esc(it.cmd);
                })
                .join("<br>") +
              (l.length > 3 ? "<br>… +" + (l.length - 3) : "") +
              "</td></tr>"
            );
          })
          .join("") +
        "</tbody></table>";
    }
    $("mxAna").innerHTML = h + "</div>";
  }
  // lista na ordem real de execução (com os repetidos no lugar onde rodaram)
  function reordered() {
    var moved = {},
      after = {};
    items.forEach(function (it) {
      if (it.st === "rt") {
        moved[it.idx] = 1;
        var a = it.anchor ? it.anchor.idx : items.length - 1;
        (after[a] = after[a] || []).push(it);
      }
    });
    var out = [];
    items.forEach(function (it) {
      if (!moved[it.idx]) out.push(it.cmd);
      (after[it.idx] || []).forEach(function (m) {
        out.push(m.cmd);
      });
    });
    return out.join("\n");
  }

  // ---------- utilidades ----------
  function copy(txt, btn) {
    var done = function () {
      var o = btn.textContent;
      btn.textContent = "Copiado!";
      setTimeout(function () {
        btn.textContent = o;
      }, 1400);
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, fb);
    else fb();
    function fb() {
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
      done();
    }
  }
  // baixa o log da execução (.txt)
  function exportLog() {
    var d = new Date(),
      p = function (n) {
        return (n < 10 ? "0" : "") + n;
      };
    var stamp = d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes());
    var lab = { pd: "PENDENTE", run: "PENDENTE", ok: "OK", er: "FALHOU", rt: "OK NA 2a", er2: "FALHOU 2x" };
    var t =
      field.name +
      " — " +
      ne +
      " — " +
      d.toLocaleString() +
      "\r\n\r\n" +
      items
        .map(function (it) {
          return (
            ("    " + it.line).slice(-5) +
            "  " +
            (lab[it.st] + "          ").slice(0, 10) +
            "  " +
            it.cmd +
            (it.msg ? "   [" + it.msg + "]" : "") +
            (it.st === "rt" ? "   [1a: " + it.msg1 + "]" : "")
          );
        })
        .join("\r\n");
    if (
      field.retry &&
      items.some(function (it) {
        return it.st === "rt";
      })
    )
      t += "\r\n\r\n===== SCRIPT COM ORDEM SUGERIDA =====\r\n" + reordered().replace(/\n/g, "\r\n");
    t +=
      "\r\n\r\n===== RESPOSTAS =====\r\n" +
      items
        .filter(function (it) {
          return it.resp;
        })
        .map(function (it) {
          return "### " + it.line + " " + it.cmd + "\r\n" + it.resp.replace(/\r?\n/g, "\r\n");
        })
        .join("\r\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([t], { type: "text/plain;charset=utf-8" }));
    a.download = "EXEC_" + ne.replace(/[^\w.-]+/g, "_") + "_" + field.id + "_" + stamp + ".txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  // ---------- botões ----------
  function start(f) {
    if (running) {
      showOv();
      return;
    }
    var s = window.MAE.state();
    if (!s.online || !s.logged) {
      alert('Para executar no site, conecte primeiro no painel "Executar no MAE" da aba Entrada (usuário e senha do MAE).');
      return;
    }
    if (f.pingOnly || f.own) {
      // só PING / NE próprio (ex.: RNC): vale o NE do campo, sem exigir a Rodada 1 da Entrada
      if (!(f.site && f.site())) {
        alert(f.own || "Escolha o site na etapa 0 do RanSharing e rode o “Ler TX do MAE” antes.");
        return;
      }
    } else if (!siteName()) {
      alert("Nenhum site carregado. Carregue o site na aba Entrada (Rodada 1).");
      return;
    }
    var r1 = f.pingOnly || f.own ? "" : siteFromR1();
    if (r1 && r1.toUpperCase() !== siteName().toUpperCase()) {
      alert(
        "Por segurança, não vou executar: o site carregado (" +
          siteName() +
          ") é diferente do site das respostas da Rodada 1 (" +
          r1 +
          ").\n\nRode de novo a Rodada 1 do site certo na aba Entrada."
      );
      return;
    }
    var sc = cleanScript(readField(f.id));
    if (!sc.cmds.length) {
      alert("Não há comandos para executar neste campo (gere o script antes).");
      return;
    }
    openScreen(f, sc.cmds, sc.skipped);
  }
  FIELDS.forEach(function (f) {
    var ref = $(f.after),
      field = $(f.id);
    if (!ref || !field) {
      console.warn("[MAE] campo não encontrado:", f.id);
      return;
    }
    var b = document.createElement("button");
    b.type = "button";
    b.className = "mae-run";
    b.id = "mx-" + f.id;
    b.textContent = f.label || "▶ Executar no site";
    b.title = "Executa este script (sem comentários), um comando por vez, no site carregado — pelo painel Executar no MAE";
    b.addEventListener("click", function () {
      start(f);
    });
    ref.insertAdjacentElement("afterend", b);
  });
})();
