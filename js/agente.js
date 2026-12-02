/* agente.js — aba 15 · Agente do Baseline Huawei (A ABA 13 NÃO EXISTE: a numeração pula do 12 para o 14).
   Faz desta aba o "agente" dos pedidos do portal (portal.html):
   · o portal grava site + palavra (ex.: PING) na fila da planilha Google (Agente.gs, mesmo /exec do Histórico);
   · esta aba, aberta num PC com VPN + helper logado no MAE, pega o pedido, traduz a palavra nos comandos
     LST/DSP cadastrados, roda pelo helper (/run) e devolve SÓ o resumo em português (AGENTE_CORE.traduzir);
   · mostra e edita a tradução (palavras → comandos) e o log de todos os pedidos.
   Trava: só LST/DSP (aqui, no núcleo e no Apps Script). Exporta window.AGENTE. */
(function () {
  "use strict";
  var TAB_NUM = 15;
  if (TAB_NUM === 13) throw new Error("A aba 13 é proibida no Baseline.");
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var C = window.AGENTE_CORE, pane = $("pane-ag");
  if (!pane) return;
  if (!C) { pane.innerHTML = '<div class="card"><p class="muted">Núcleo do agente (js/agente_core.js) não carregado.</p></div>'; return; }
  var URL = window.TB_HIST_URL || "", LS = "agenteCfgV1";
  var PORTAL = location.href.replace(/[#?].*$/, "").replace(/[^\/]*$/, "") + "portal.html";

  var cfg = (function () { try { return JSON.parse(localStorage.getItem(LS)) || {}; } catch (e) { return {}; } })();
  cfg.nome = cfg.nome || "PC-" + Math.random().toString(36).slice(2, 6).toUpperCase();
  cfg.intervalo = cfg.intervalo || 15;
  var S = { ligado: false, timer: null, rodando: false, palavras: [], fila: [], eventos: [], info: null, edit: null, msg: "", msgT: "ok", filtro: "", nesEnviados: 0, status: "" };
  function salvaCfg() { try { localStorage.setItem(LS, JSON.stringify({ nome: cfg.nome, chave: cfg.chave || "", intervalo: cfg.intervalo })); } catch (e) {} }

  // ---------------------------------------------------------------- estilo
  var css = document.createElement("style");
  css.textContent = [
    "#pane-ag .ag-row{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin:6px 0}",
    "#pane-ag label.f{display:flex;flex-direction:column;gap:2px;font-size:11.5px;color:var(--c-muted)}",
    "#pane-ag input[type=text],#pane-ag input[type=password],#pane-ag input[type=number],#pane-ag input[type=search],#pane-ag textarea{border:1px solid var(--c-border);border-radius:6px;padding:6px 8px;font:13px var(--font);background:#fff;color:var(--c-text)}",
    "#pane-ag textarea{font:12.5px var(--mono);width:100%;min-height:110px;box-sizing:border-box}",
    "#pane-ag .ag-st{display:flex;gap:8px;flex-wrap:wrap;margin:6px 0}",
    "#pane-ag .ag-k{background:var(--c-alt);border:1px solid var(--c-border);border-radius:8px;padding:6px 12px;font-size:12px}",
    "#pane-ag .ag-k b{display:block;font-size:15px}",
    "#pane-ag .ag-k.on{border-color:var(--c-ok)}#pane-ag .ag-k.on b{color:var(--c-ok)}#pane-ag .ag-k.off b{color:var(--c-accent)}#pane-ag .ag-k.wa b{color:var(--c-warn)}",
    "#pane-ag .ag-wrap{max-height:56vh;overflow:auto;border:1px solid var(--c-border);border-radius:8px}",
    "#pane-ag table.ag-t{border-collapse:collapse;width:100%;font-size:12.5px}",
    "#pane-ag .ag-t th{position:sticky;top:0;background:var(--c-alt);text-align:left;padding:6px 8px;font-size:11.5px;color:var(--c-muted);font-weight:600;white-space:nowrap}",
    "#pane-ag .ag-t td{border-top:1px solid var(--c-border);padding:5px 8px;vertical-align:top}",
    "#pane-ag .ag-t .mono{font-family:var(--mono)}#pane-ag .ag-t pre{margin:0;white-space:pre-wrap;font:12px var(--font)}",
    "#pane-ag .pill.ok{background:var(--c-okbg);color:var(--c-ok)}#pane-ag .pill.erro{background:#fde8e8;color:#a32020}",
    "#pane-ag .pill.pendente{background:var(--c-warnbg);color:var(--c-warn)}#pane-ag .pill.executando{background:#e6effc;color:#1f4e9a}",
    "#pane-ag .ag-msg{padding:7px 10px;border-radius:8px;margin:6px 0;font-size:12.5px}",
    "#pane-ag .ag-msg.ok{background:var(--c-okbg);color:var(--c-ok)}#pane-ag .ag-msg.er{background:#fde8e8;color:#a32020}",
    "#pane-ag .ag-ev{font:11.5px var(--mono);color:var(--c-muted);max-height:120px;overflow:auto;margin-top:6px;white-space:pre-wrap}",
    "#pane-ag a.ag-lnk{color:#1f4e9a}"
  ].join("\n");
  document.head.appendChild(css);

  // ---------------------------------------------------------------- Google (mesmo Apps Script do Histórico)
  function gget(q) {
    return fetch(URL + "?" + q + "&t=" + Date.now(), { cache: "no-store" }).then(function (r) { if (!r.ok) throw new Error("Google " + r.status); return r.json(); })
      .then(function (j) { if (!j.ok) throw new Error(j.erro || "erro no Google"); return j; });
  }
  function gpost(body) {
    body.chave = cfg.chave || "";
    return fetch(URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) })
      .then(function (r) { if (!r.ok) throw new Error("Google " + r.status); return r.json(); })
      .then(function (j) { if (!j.ok) throw new Error(j.erro || "erro no Google"); return j; });
  }
  function ev(t) {
    var h = new Date().toLocaleTimeString("pt-BR");
    S.eventos.unshift(h + "  " + t); S.eventos.length = Math.min(S.eventos.length, 80);
    var e = $("agEv"); if (e) e.textContent = S.eventos.join("\n");
  }
  // mensagem sem redesenhar a aba (não apaga o que está sendo digitado)
  function msg(t, tipo) {
    S.msg = t; S.msgT = tipo || "ok";
    var e = $("agMsg"); if (e) e.innerHTML = msgHtml();
  }
  function msgHtml() { return S.msg ? '<div class="ag-msg ' + (S.msgT === "er" ? "er" : "ok") + '">' + esc(S.msg) + "</div>" : ""; }

  // ---------------------------------------------------------------- dados
  function carregarPalavras() {
    return gget("a=ag_palavras&chave=" + encodeURIComponent(cfg.chave || "")).then(function (j) { S.palavras = j.palavras || []; });
  }
  function carregarFila() {
    return gget("a=ag_fila&n=150&chave=" + encodeURIComponent(cfg.chave || "")).then(function (j) { S.fila = j.fila || []; });
  }
  function carregarInfo() {
    return gget("a=ag_info").then(function (j) { S.info = j; });
  }
  function atualizar() {
    if (!URL) return Promise.resolve(msg("Endereço do Apps Script (TB_HIST_URL) não encontrado.", "er"));
    return Promise.all([carregarPalavras(), carregarFila(), carregarInfo()]).then(function () { render(); }, function (e) { msg(e.message, "er"); });
  }

  // ---------------------------------------------------------------- execução
  function maeState() { return window.MAE ? window.MAE.state() : { online: false, logged: false, busy: false }; }

  async function ciclo() {
    if (!S.ligado || S.rodando) return;
    var st = maeState();
    if (!st.online) { S.status = "helper offline"; return pintaStatus(); }
    if (!st.logged) { S.status = "helper sem login no MAE"; return pintaStatus(); }
    if (st.busy) { S.status = "MAE ocupado em outra aba · aguardando"; return pintaStatus(); }
    S.rodando = true; S.status = "procurando pedidos…"; pintaStatus();
    var pedidos = 0;
    try {
      if (!S.nesEnviados && window.MAE.neList().length) await enviarNes(true);
      for (var volta = 0; volta < 20 && S.ligado; volta++) {
        var j = await gpost({ a: "ag_pegar", agente: cfg.nome });
        if (!j.pedido) break;
        pedidos++;
        await executar(j.pedido, j.comandos);
      }
      S.status = "ligado · último contato " + new Date().toLocaleTimeString("pt-BR");
    } catch (e) {
      S.status = "erro: " + e.message; ev("erro: " + e.message);
    } finally {
      S.rodando = false;
      if (pedidos) carregarFila().then(render, function () {}); else pintaStatus();
    }
  }

  async function executar(p, comandos) {
    var t0 = Date.now(), fim = { a: "ag_fim", id: p.id, ok: false, resumo: "", erro: "" };
    ev("pedido " + p.palavra + " em " + p.site + " (" + p.quem + ")");
    var site = C.validarSite(p.site), v = C.validarComandos(comandos);
    if (!site) fim.erro = "nome de site inválido";
    else if (!comandos) fim.erro = "palavra " + p.palavra + " sem comandos cadastrados";
    else if (v.erro) fim.erro = "tradução da palavra inválida: " + v.erro;
    else {
      window.MAE.setBusy(true, "Agente");
      try {
        var res = await window.MAE.api("/run", { ne: site, cmds: v.cmds.map(function (c) { return c.cmd; }), stopOnError: false });
        var t = C.traduzir(site, p.palavra, v.cmds, res);
        fim.ok = t.ok; fim.resumo = t.resumo; fim.erro = t.erro;
      } catch (e) {
        fim.erro = /Nao logado/i.test(e.message) ? "helper sem login no MAE" : e.message;
      } finally {
        window.MAE.setBusy(false);
      }
    }
    await gpost(fim);
    ev((fim.ok ? "ok " : "erro ") + p.site + " · " + p.palavra + " em " + Math.round((Date.now() - t0) / 1000) + "s" + (fim.erro ? " · " + fim.erro : ""));
  }

  function ligar(on) {
    S.ligado = on;
    clearInterval(S.timer);
    if (on) {
      if (!cfg.chave && S.info && S.info.temChave) { S.ligado = false; return msg("Informe a chave do agente antes de ligar.", "er"); }
      S.timer = setInterval(ciclo, cfg.intervalo * 1000);
      ev("agente ligado (" + cfg.nome + ", a cada " + cfg.intervalo + "s)");
      ciclo();
    } else { S.status = "desligado"; ev("agente desligado"); }
    var b = $("bdg-ag"); if (b) b.textContent = on ? "ON" : "";
    render();
  }

  async function enviarNes(silencioso) {
    var nes = window.MAE && window.MAE.neList ? window.MAE.neList() : [];
    if (!nes.length) {
      try { nes = await window.MAE.api("/ne"); } catch (e) { if (!silencioso) msg("Não consegui ler a lista de sites: " + e.message, "er"); return; }
    }
    var j = await gpost({ a: "ag_nes", nes: nes.map(function (n) { return { name: n.name, type: n.type }; }) });
    S.nesEnviados = j.total;
    ev("lista de sites enviada ao portal: " + j.total);
    if (!silencioso) msg(j.total + " sites enviados para a lista do portal.");
  }

  // ---------------------------------------------------------------- palavras
  function salvarPalavra() {
    var pal = C.validarPalavra($("agPal").value), v = C.validarComandos($("agCmds").value);
    if (!pal) return msg("Palavra: 2 a 20 letras/números, sem espaço (ex.: PING, ALARMES).", "er");
    if (v.erro) return msg(v.erro, "er");
    var txt = $("agCmds").value.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean).join("\n");
    gpost({ a: "ag_palavra", palavra: pal, descricao: $("agDesc").value.trim(), comandos: txt, ativo: $("agAtivo").checked })
      .then(function (j) { S.palavras = j.palavras; S.edit = null; render(); msg("Palavra " + pal + " salva."); }, function (e) { msg(e.message, "er"); });
  }
  function apagarPalavra(p) {
    if (!confirm("Apagar a palavra " + p + "? O portal deixa de oferecer.")) return;
    gpost({ a: "ag_palavra_del", palavra: p }).then(function (j) { S.palavras = j.palavras; render(); msg("Palavra " + p + " apagada."); }, function (e) { msg(e.message, "er"); });
  }
  function criarPadrao() {
    var d = C.PADRAO[0];
    gpost({ a: "ag_palavra", palavra: d.palavra, descricao: d.descricao, comandos: d.comandos, ativo: true })
      .then(function (j) { S.palavras = j.palavras; render(); msg("Palavra PING criada."); }, function (e) { msg(e.message, "er"); });
  }

  // ---------------------------------------------------------------- tela
  function quando(ms) { return ms ? new Date(ms).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }) : ""; }

  function pintaStatus() {
    var e = $("agStatus"); if (!e) return;
    var st = maeState();
    e.innerHTML = '<div class="ag-k ' + (S.ligado ? "on" : "off") + '">Agente<b>' + (S.ligado ? "LIGADO" : "DESLIGADO") + "</b></div>" +
      '<div class="ag-k ' + (st.online && st.logged ? "on" : "wa") + '">Helper / MAE<b>' + (!st.online ? "offline" : st.logged ? "logado" : "sem login") + "</b></div>" +
      '<div class="ag-k">Situação<b style="font-size:12.5px">' + esc(S.status || "—") + "</b></div>" +
      (S.info ? '<div class="ag-k">Último agente na fila<b style="font-size:12.5px">' + esc(S.info.agente || "—") + " " + esc(quando(S.info.ultimoAgente)) + "</b></div>" : "");
  }

  function cardAgente() {
    var semChave = S.info && !S.info.temChave;
    return '<div class="card"><h3 style="margin-top:0">Agente de comandos</h3>' +
      '<p class="muted" style="margin:0 0 6px">A equipe pede pelo <a class="ag-lnk" href="' + esc(PORTAL) + '" target="_blank" rel="noopener">portal</a> (site + palavra, ex.: PING). ' +
      "Esta aba, aberta num PC com VPN e helper logado, pega o pedido, roda os comandos da tabela abaixo (só LST/DSP) e devolve só o resumo. " +
      "Deixe a aba visível: com ela em segundo plano o navegador pode atrasar a checagem para 1 vez por minuto.</p>" +
      '<div id="agStatus" class="ag-st"></div>' +
      '<div class="ag-row">' +
      '<label class="f">Nome deste agente<input type="text" id="agNome" value="' + esc(cfg.nome) + '" style="width:130px"></label>' +
      '<label class="f">Chave do agente<input type="password" id="agChave" value="' + esc(cfg.chave || "") + '" style="width:150px" autocomplete="off"></label>' +
      '<label class="f">Checar a cada (s)<input type="number" id="agInt" min="5" max="300" value="' + cfg.intervalo + '" style="width:80px"></label>' +
      (S.ligado ? '<button type="button" class="danger" id="agOff">■ Parar agente</button>' : '<button type="button" class="primary" id="agOn">▶ Ligar agente</button>') +
      '<button type="button" class="ghost sm" id="agNes">Enviar lista de sites ao portal</button>' +
      '<button type="button" class="ghost sm" id="agAtu">↻ Atualizar</button></div>' +
      (semChave ? '<div class="ag-msg er">Ainda não há chave do agente: qualquer um com o endereço do Apps Script pode mexer nas palavras. Defina abaixo.</div>' : "") +
      '<details' + (semChave ? " open" : "") + '><summary class="muted" style="cursor:pointer;font-size:12.5px">Chave do agente e código do portal</summary><div class="ag-row">' +
      '<label class="f">Nova chave do agente<input type="password" id="agNovaChave" style="width:150px" autocomplete="new-password"></label>' +
      '<label class="f">Código do portal (vazio = sem código)<input type="text" id="agCodigo" style="width:150px"></label>' +
      '<button type="button" class="ghost sm" id="agCfgSalvar">Salvar na planilha</button></div>' +
      '<p class="muted" style="font-size:12px;margin:2px 0 0">A chave protege a fila e a tradução (só quem tem a chave liga agente e edita palavras). O código, se houver, é pedido no portal.</p></details>' +
      '<div class="ag-ev" id="agEv">' + esc(S.eventos.join("\n")) + "</div></div>";
  }

  function cardPalavras() {
    var temPing = S.palavras.some(function (p) { return p.palavra === "PING"; }), e = S.edit || {};
    var linhas = S.palavras.map(function (p) {
      return "<tr><td class='mono'><b>" + esc(p.palavra) + "</b></td><td>" + esc(p.descricao) + "</td><td class='mono'><pre style='font-family:var(--mono)'>" + esc(p.comandos || "") +
        "</pre></td><td>" + (p.ativo ? '<span class="pill ok">ativa</span>' : '<span class="pill">desligada</span>') + "</td>" +
        '<td style="white-space:nowrap"><button type="button" class="ghost sm" data-ed="' + esc(p.palavra) + '">Editar</button> ' +
        '<button type="button" class="ghost sm" data-del="' + esc(p.palavra) + '">Apagar</button></td></tr>';
    }).join("");
    return '<div class="card"><h3 style="margin-top:0">Tradução: palavra → comandos</h3>' +
      '<p class="muted" style="margin:0 0 6px">Só <b>LST</b>/<b>DSP</b>, um por linha terminando em <code>;</code>. Linha com <code>?</code> na frente é opcional ' +
      "(se o site não tiver aquela tecnologia, o comando falha e some do resumo). O resumo já traduz células (2G/3G/4G/5G no ar), alarmes ativos, placas/RRU e, nos demais, o número de resultados.</p>" +
      (temPing ? "" : '<p><button type="button" class="primary sm" id="agPadrao">Criar a palavra PING padrão</button> <span class="muted" style="font-size:12px">células no ar + alarmes ativos</span></p>') +
      '<div class="ag-wrap"><table class="ag-t"><thead><tr><th>Palavra</th><th>Descrição</th><th>Comandos</th><th>Situação</th><th></th></tr></thead><tbody>' +
      (linhas || '<tr><td colspan="5" class="muted">Nenhuma palavra cadastrada.</td></tr>') + "</tbody></table></div>" +
      '<h4 style="margin:12px 0 4px">' + (S.edit ? "Editar " + esc(e.palavra) : "Nova palavra") + "</h4>" +
      '<div class="ag-row"><label class="f">Palavra<input type="text" id="agPal" value="' + esc(e.palavra || "") + '" style="width:130px;text-transform:uppercase"' + (S.edit ? " readonly" : "") + "></label>" +
      '<label class="f" style="flex:1 1 260px">Descrição (aparece no portal)<input type="text" id="agDesc" value="' + esc(e.descricao || "") + '"></label>' +
      '<label class="f" style="flex-direction:row;align-items:center;gap:4px"><input type="checkbox" id="agAtivo"' + (e.ativo === false ? "" : " checked") + "> ativa no portal</label></div>" +
      '<textarea id="agCmds" placeholder="?DSP CELL:;&#10;LST ALMAF:;">' + esc(e.comandos || "") + "</textarea>" +
      '<div class="ag-row"><button type="button" class="primary sm" id="agPalSalvar">Salvar palavra</button>' +
      (S.edit ? '<button type="button" class="ghost sm" id="agPalCancel">Cancelar</button>' : "") + "</div></div>";
  }

  function cardLog() {
    var f = S.filtro.toUpperCase();
    var rows = S.fila.filter(function (x) { return !f || (x.site + " " + x.palavra + " " + x.quem + " " + x.status + " " + (x.agente || "")).toUpperCase().indexOf(f) >= 0; });
    var tr = rows.map(function (x) {
      var dur = x.fim && x.criado ? Math.round((x.fim - x.criado) / 1000) + "s" : "";
      return "<tr><td style='white-space:nowrap'>" + esc(quando(x.criado)) + "</td><td class='mono'><b>" + esc(x.site) + "</b></td><td class='mono'>" + esc(x.palavra) +
        "</td><td>" + esc(x.quem) + '</td><td><span class="pill ' + esc(x.status) + '">' + esc(x.status) + "</span></td><td>" + esc(dur) + "</td><td>" + esc(x.agente || "") +
        "</td><td><pre>" + esc(x.resumo || "") + (x.erro ? (x.resumo ? "\n" : "") + "⚠ " + esc(x.erro) : "") + "</pre></td></tr>";
    }).join("");
    return '<div class="card"><h3 style="margin-top:0">Log dos pedidos</h3><div class="ag-row">' +
      '<input type="search" id="agFiltro" placeholder="Filtrar por site, palavra, pessoa…" value="' + esc(S.filtro) + '" style="flex:1 1 240px;max-width:340px">' +
      '<span class="muted" style="font-size:12px">' + rows.length + " de " + S.fila.length + " (últimos 150)</span></div>" +
      '<div class="ag-wrap"><table class="ag-t"><thead><tr><th>Quando</th><th>Site</th><th>Palavra</th><th>Quem</th><th>Situação</th><th>Tempo</th><th>Agente</th><th>Resumo</th></tr></thead><tbody>' +
      (tr || '<tr><td colspan="8" class="muted">Nenhum pedido ainda.</td></tr>') + "</tbody></table></div></div>";
  }

  function render() {
    var foco = document.activeElement && document.activeElement.id;
    pane.innerHTML = '<div id="agMsg">' + msgHtml() + "</div>" + cardAgente() + cardPalavras() + cardLog();
    pintaStatus();
    if (foco === "agFiltro" && $("agFiltro")) { var i = $("agFiltro"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
  }

  pane.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.id === "agOn") return ligar(true);
    if (b.id === "agOff") return ligar(false);
    if (b.id === "agAtu") return atualizar();
    if (b.id === "agNes") return enviarNes(false).catch(function (er) { msg(er.message, "er"); });
    if (b.id === "agPadrao") return criarPadrao();
    if (b.id === "agPalSalvar") return salvarPalavra();
    if (b.id === "agPalCancel") { S.edit = null; return render(); }
    if (b.id === "agCfgSalvar") {
      var nova = $("agNovaChave").value.trim(), cod = $("agCodigo").value.trim();
      if (!nova && !cod && !confirm("Salvar sem chave nova e sem código (portal aberto)?")) return;
      var body = { a: "ag_cfg", codigo: cod };
      if (nova) body.novaChave = nova;
      return gpost(body).then(function () {
        if (nova) { cfg.chave = nova; salvaCfg(); }
        msg("Salvo na planilha." + (nova ? " A chave nova já ficou neste PC." : ""));
        return atualizar();
      }, function (er) { msg(er.message, "er"); });
    }
    if (b.dataset.ed) { S.edit = S.palavras.filter(function (p) { return p.palavra === b.dataset.ed; })[0] || null; render(); var c = $("agCmds"); if (c) c.focus(); return; }
    if (b.dataset.del) return apagarPalavra(b.dataset.del);
  });
  pane.addEventListener("change", function (e) {
    var id = e.target.id;
    if (id === "agNome") { cfg.nome = e.target.value.trim().slice(0, 40) || cfg.nome; salvaCfg(); }
    if (id === "agChave") { cfg.chave = e.target.value.trim(); salvaCfg(); atualizar(); }
    if (id === "agInt") { cfg.intervalo = Math.min(300, Math.max(5, Number(e.target.value) || 15)); salvaCfg(); if (S.ligado) ligar(true); }
  });
  pane.addEventListener("input", function (e) {
    if (e.target.id === "agFiltro") { S.filtro = e.target.value; render(); }
  });

  var carregado = false;
  window.AGENTE = {
    onShow: function () { if (!carregado) { carregado = true; atualizar(); } else carregarFila().then(render, function () {}); },
    ligar: ligar,
    _t: { S: S, cfg: cfg, ciclo: ciclo, executar: executar }
  };
  render();
  setInterval(function () { if (!pane.hidden) pintaStatus(); }, 3000);
  setInterval(function () { if (!pane.hidden && !S.rodando) carregarFila().then(function () { if (!document.activeElement || !/^ag(Pal|Desc|Cmds|NovaChave|Codigo|Nome|Chave|Int)$/.test(document.activeElement.id)) render(); }, function () {}); }, 30000);
})();
