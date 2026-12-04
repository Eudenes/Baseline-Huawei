/* Aba 9 · Documentação lógica › 5 · E-mail de resposta (licença / log / CDD + BULKLOAD / tráfego / alarme)
   Monta a resposta padrão do e-mail de REUSO / TECH LINE já com os prints e os anexos:
   - prints: CHK DATA2LIC (licença), DSP CELLUECNT (tráfego) e a tela de alarmes (LST ALMAF, mesmos filtros da aba 2),
     lidos no MAE pelo helper ou do TXT de logs; desenhados em imagem (PNG) no estilo da tela do MAE;
   - anexos: BULKLOAD e CDD gerados no card 4 e o TXT de Logs (capturados sozinhos) ou escolhidos do PC;
   - saída: (a) copiar o corpo (texto + prints) para colar na resposta do Outlook e anexar os arquivos baixados;
            (b) baixar um .eml pronto (Para, Cc, Assunto, prints e anexos) que abre no Outlook como rascunho.
   Regionais/destinatários em REGIONAIS. window.DOC_MAIL (setFile, setLogs) é chamado pelo script do card 4. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var host = $("docMail");
  if (!host) return;
  var HELPER = "http://127.0.0.1:8765", LS = "docMail.v1";

  // ------------------------------------------------------------ regionais
  // papel: quem é marcado em cada bloco do e-mail (lic = licença, log = logs, doc = CDD + BULKLOAD, traf = tráfego)
  var P = function (n, e) { return { n: n, e: e }; };
  var REGIONAIS = {
    SUL: {
      nome: "Sul",
      to: [P("Mauricio Parussini", "mparussini@timbrasil.com.br"), P("Renato Barros", "renato.barros@telebitbrasil.com"),
        P("Marco Fiorani", "marco.fiorani@telebitbrasil.com"), P("Andressa Gabriel De Oliveira", "agoliveira@timbrasil.com.br"),
        P("Elisabeth da Silva Martins", "esmartins@timbrasil.com.br")],
      cc: [P("Engenharia de RF", "engenhariarf@telebitbrasil.com"), P("Severino Bandeira", "severino.bandeira@telebitbrasil.com"),
        P("Antonio Douglas Barreto", "a.d.barreto@telebitbrasil.com"), P("Irlandyr Albuquerque", "irlandyr.albuquerque@telebitbrasil.com"),
        P("ValidationHub", "validationhub@telebitbrasil.com"), P("Marcos Junior", "marcos.junior@telebitbrasil.com"),
        P("Arão Abreu", "arao.abreu@telebitbrasil.com")],
      papel: { lic: "mparussini@timbrasil.com.br", log: "marco.fiorani@telebitbrasil.com", doc: "validationhub@telebitbrasil.com", traf: "esmartins@timbrasil.com.br" }
    }
  };
  function who(reg, mail) { return reg.to.concat(reg.cc).filter(function (p) { return p.e === mail; })[0] || P(mail, mail); }

  // ------------------------------------------------------------ estado
  var S = { site: "", files: {}, extra: [], shots: {}, almTxt: "", busy: false };
  var cfg = {}; try { cfg = JSON.parse(localStorage.getItem(LS) || "{}") || {}; } catch (e) { cfg = {}; }
  function saveCfg() { try { localStorage.setItem(LS, JSON.stringify(cfg)); } catch (e) {} }
  function loadedNe() { return ((($("neLbl") && $("neLbl").textContent) || "").split("·")[0] || "").trim(); }
  function site() { return ($("docSite") && $("docSite").value.trim()) || loadedNe(); }
  function greet() { var h = new Date().getHours(); return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite"; }

  // ------------------------------------------------------------ tela
  var css = '#docMail .dm-row{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin:8px 0}' +
    '#docMail .dm-row label{display:block;font-size:12.5px;color:var(--c-muted,#666);margin-bottom:3px}' +
    '#docMail .dm-row .f{flex:1 1 220px}#docMail .dm-row .f.w{flex:3 1 420px}' +
    '#docMail .dm-rcp{font-size:12.5px;line-height:1.6;border:1px solid var(--c-border,#ddd);border-radius:8px;padding:6px 10px;margin:6px 0}' +
    '#docMail .dm-rcp b{display:inline-block;width:34px}' +
    '#docMail .dm-shots{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px;margin:8px 0}' +
    '#docMail .dm-shot{border:1px solid var(--c-border,#ddd);border-radius:8px;padding:8px;min-width:0}' +
    '#docMail .dm-shot h4{margin:0 0 6px;font-size:13px;display:flex;justify-content:space-between;align-items:center;gap:6px}' +
    '#docMail .dm-shot .im{overflow:auto;max-height:220px;background:#fafafa;border:1px dashed var(--c-border,#ddd);border-radius:6px;min-height:44px}' +
    '#docMail .dm-shot .im img{display:block;max-width:none}#docMail .dm-shot .im .e{padding:12px;font-size:12px;color:var(--c-muted,#888)}' +
    '#docMail .dm-shot details{margin-top:6px;font-size:12px}#docMail .dm-shot textarea{width:100%;min-height:90px;font-family:var(--mono,Consolas,monospace);font-size:11px}' +
    '#docMail .dm-att{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}#docMail .dm-att span{font-size:12px;border:1px solid var(--c-border,#ddd);border-radius:14px;padding:3px 10px}' +
    '#docMail .dm-att span.ok{border-color:var(--c-ok,#1a7f37);color:var(--c-ok,#1a7f37)}#docMail .dm-att span.no{color:var(--c-muted,#888)}' +
    '#docMail .dm-att span a{margin-left:6px;cursor:pointer;color:inherit;text-decoration:none}' +
    '#docMail .dm-prev{border:1px solid var(--c-border,#ddd);border-radius:8px;padding:12px 14px;background:#fff;color:#000;max-height:520px;overflow:auto;' +
    'font-family:Aptos,Calibri,Arial,sans-serif;font-size:11pt}#docMail .dm-prev img{max-width:100%;height:auto}' +
    '#docMail .dm-act{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}#docMail textarea.alm{width:100%;min-height:44px}';
  host.innerHTML = '<style>' + css + '</style>' +
    '<h2><span class="n">5</span>E-mail de resposta</h2>' +
    '<p class="muted">Resposta padrão do e-mail de REUSO / TECH LINE: licença, log, CDD + BULKLOAD, tráfego e alarme, com os prints e as pessoas da regional já marcadas. ' +
    'Gere o card 4 antes (os arquivos entram aqui sozinhos), leia os prints e use um dos botões no fim.</p>' +
    '<div class="dm-row"><div class="f"><label for="dmReg">Regional</label><select id="dmReg"></select></div>' +
    '<div class="f"><label for="dmHi">Saudação</label><select id="dmHi"><option>Bom dia</option><option>Boa tarde</option><option>Boa noite</option></select></div>' +
    '<div class="f w"><label for="dmSubj">Assunto do e-mail recebido (só para o .eml)</label><input id="dmSubj" placeholder="REUSO-ULC_SR-PRS476 / PRQIG_0065 / OC:1390143 - 1800MHz - TECH LINE - REQ-00000450"></div></div>' +
    '<div class="dm-rcp" id="dmRcp"></div>' +
    '<div class="dm-act"><button class="ghost sm" type="button" id="dmCpTo">Copiar Para</button><button class="ghost sm" type="button" id="dmCpCc">Copiar Cc</button></div>' +
    '<h3 style="margin:14px 0 4px;font-size:14px">Prints</h3>' +
    '<div class="dm-act"><button class="primary" type="button" id="dmRead">📷 Ler prints no MAE</button><button class="ghost" type="button" id="dmFromLog">Ler do TXT de logs</button></div>' +
    '<p class="muted" style="font-size:12.5px;margin:4px 0">Roda <span class="mono">CHK DATA2LIC:;</span>, <span class="mono">DSP CELLUECNT:;</span> e <span class="mono">LST ALMAF:;</span> no site (só leitura). ' +
    'Sem MAE: “Ler do TXT de logs” usa o TXT anexado (tráfego e alarmes) e a licença pode ser colada na caixa.</p>' +
    '<div id="dmMsg" class="doc-status" aria-live="polite"></div>' +
    '<div class="dm-shots">' + shotBox("lic", "Licença · CHK DATA2LIC") + shotBox("ue", "Tráfego · DSP CELLUECNT") + shotBox("alm", "Alarmes · LST ALMAF") + '</div>' +
    '<label for="dmAlm" style="font-size:12.5px">Comentário do alarme (vai logo abaixo do print)</label><textarea id="dmAlm" class="alm" placeholder="Ex.: GPS. Necessário troca de USCU."></textarea>' +
    '<h3 style="margin:14px 0 4px;font-size:14px">Anexos</h3><div class="dm-att" id="dmAtt"></div>' +
    '<label class="ghost sm" style="display:inline-block;cursor:pointer;font-size:12.5px">+ Adicionar arquivo do PC <input type="file" id="dmAdd" multiple hidden></label>' +
    '<h3 style="margin:14px 0 4px;font-size:14px">Prévia (dá para editar o texto aqui antes de copiar)</h3>' +
    '<div class="dm-prev" id="dmPrev" contenteditable="true"></div>' +
    '<div class="dm-act"><button class="primary" type="button" id="dmCopy">📋 Copiar e-mail (texto + prints)</button>' +
    '<button class="primary" type="button" id="dmEml">✉ Baixar e-mail pronto (.eml com anexos)</button>' +
    '<button class="ghost" type="button" id="dmDlAtt">⬇ Baixar anexos</button><button class="ghost" type="button" id="dmRedo">↺ Refazer texto</button></div>' +
    '<div id="dmOut" class="doc-status" aria-live="polite"></div>' +
    '<p class="muted" style="font-size:12.5px;margin:6px 0 0"><b>Copiar</b>: no Outlook, abra <i>Responder a todos</i> e cole (Ctrl+V). A área de transferência do navegador não leva arquivos: ' +
    'arraste os anexos (botão “Baixar anexos”). <b>.eml</b>: dê duplo clique no arquivo baixado; o Outlook abre um rascunho com Para, Cc, assunto “RES: …”, prints e anexos — confira e envie. ' +
    'O .eml é uma mensagem nova (sem o histórico do e-mail anterior abaixo); o Outlook agrupa pela conversa do assunto.</p>';

  function shotBox(k, t) {
    return '<div class="dm-shot" data-k="' + k + '"><h4>' + t + '<button class="ghost sm" type="button" data-cpimg="' + k + '" title="Copia só esta imagem">Copiar imagem</button></h4>' +
      '<div class="im" id="dmIm-' + k + '"><div class="e">sem print</div></div>' +
      '<details><summary>Colar a resposta manualmente</summary><textarea data-raw="' + k + '" placeholder="Cole aqui a resposta do MML"></textarea></details></div>';
  }

  Object.keys(REGIONAIS).forEach(function (k) { var o = document.createElement("option"); o.value = k; o.textContent = REGIONAIS[k].nome; $("dmReg").appendChild(o); });
  if (cfg.reg && REGIONAIS[cfg.reg]) $("dmReg").value = cfg.reg;
  $("dmHi").value = greet();
  function reg() { return REGIONAIS[$("dmReg").value] || REGIONAIS.SUL; }

  function addrTxt(list) { return list.map(function (p) { return p.n + " <" + p.e + ">"; }).join("; "); }
  function drawRcp() {
    var r = reg();
    $("dmRcp").innerHTML = '<div><b>Para</b>' + r.to.map(function (p) { return esc(p.n); }).join("; ") + '</div><div><b>Cc</b>' + r.cc.map(function (p) { return esc(p.n); }).join("; ") + '</div>';
  }

  // ------------------------------------------------------------ desenho dos prints (PNG, 2x para ficar nítido)
  var SC = 2, MONO = '12px Consolas, "Courier New", monospace', SANS = '13px "Segoe UI", Arial, sans-serif';
  function canvas(w, h) { var c = document.createElement("canvas"); c.width = w * SC; c.height = h * SC; var g = c.getContext("2d"); g.scale(SC, SC); return { c: c, g: g, w: w, h: h }; }
  function cleanResp(t) {
    t = String(t || "").replace(/\r/g, "").replace(/<br\s*\/?>/gi, "\n");
    var a = t.indexOf("+++"); if (a > 0) t = t.slice(a);
    var e = t.lastIndexOf("---    END"); if (e >= 0) t = t.slice(0, e + 10);
    return t.replace(/\t/g, "    ").replace(/\s+$/, "");
  }
  // estilo da janela de resultado do MAE: cabeçalho com ✔ verde, comando + site, texto em fonte fixa
  function consoleShot(cmd, ne, text, ok) {
    var lines = cleanResp(text).split("\n"), t = canvas(10, 10);
    t.g.font = MONO; var cw = 0; lines.forEach(function (l) { cw = Math.max(cw, t.g.measureText(l).width); });
    var lh = 15, pad = 14, head = 40, w = Math.min(Math.max(360, Math.ceil(cw) + pad * 2 + 20), 1400), h = head + lines.length * lh + pad * 2;
    t = canvas(w, h); var g = t.g;
    g.fillStyle = "#fff"; g.fillRect(0, 0, w, h);
    g.strokeStyle = "#000"; g.lineWidth = 2; g.strokeRect(1, 1, w - 2, h - 2);
    g.fillStyle = "#f5f6f7"; g.fillRect(2, 2, w - 4, head);
    g.strokeStyle = "#d9d9d9"; g.lineWidth = 1; g.beginPath(); g.moveTo(2, head + 2.5); g.lineTo(w - 2, head + 2.5); g.stroke();
    g.fillStyle = ok === false ? "#e5413e" : "#1aaa55"; g.beginPath(); g.arc(16, 22, 7, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#fff"; g.lineWidth = 2; g.beginPath();
    if (ok === false) { g.moveTo(13, 19); g.lineTo(19, 25); g.moveTo(19, 19); g.lineTo(13, 25); } else { g.moveTo(12.5, 22); g.lineTo(15, 24.5); g.lineTo(19.5, 19.5); }
    g.stroke();
    g.fillStyle = "#333"; g.font = SANS; g.textBaseline = "middle"; g.fillText(cmd, 30, 14); g.fillText(ne, 30, 31);
    g.font = MONO; g.fillStyle = "#222"; g.textBaseline = "top";
    lines.forEach(function (l, i) { g.fillText(l, pad + 6, head + pad + i * lh); });
    return t;
  }
  var SEVC = { critical: ["#e3000f", "#fff", "Critical"], major: ["#f58b00", "#000", "Major"], minor: ["#ffc107", "#000", "Minor"], warning: ["#3fa9f5", "#000", "Warning"] };
  function alarmShot(ne, list) {
    var cols = [["Severidade", 90], ["Alarm ID", 70], ["Nome", 0], ["Site", 0], ["Ocorrência", 0], ["Localização", 0]];
    var rows = list.map(function (a) {
      var loc = String(a.loc || "").replace(/\s+/g, " "); if (loc.length > 70) loc = loc.slice(0, 68) + "…";
      return [a.sev, a.id, a.name, ne, a.time || "", loc];
    });
    var t = canvas(10, 10), g = t.g; g.font = SANS;
    cols.forEach(function (c, i) {
      if (c[1]) return; var w = g.measureText(c[0]).width;
      rows.forEach(function (r) { w = Math.max(w, g.measureText(String(r[i])).width); }); c[1] = Math.ceil(w) + 20;
    });
    var W = cols.reduce(function (s, c) { return s + c[1]; }, 0) + 2, rh = 24, head = 34, top = 30;
    var H = top + head + Math.max(1, rows.length) * rh + 2;
    t = canvas(W, H); g = t.g; g.textBaseline = "middle";
    g.fillStyle = "#fff"; g.fillRect(0, 0, W, H);
    g.fillStyle = "#2b2f36"; g.fillRect(0, 0, W, top); g.fillStyle = "#fff"; g.font = '600 ' + SANS;
    g.fillText("Current Alarms - [" + ne + "]", 10, top / 2);
    var cnt = { critical: 0, major: 0, minor: 0, warning: 0 }; list.forEach(function (a) { cnt[a.sev] = (cnt[a.sev] || 0) + 1; });
    var bx = W - 8; ["warning", "minor", "major", "critical"].forEach(function (k) {
      bx -= 44; g.fillStyle = SEVC[k][0]; g.fillRect(bx, 6, 40, 18); g.fillStyle = SEVC[k][1]; g.font = SANS;
      g.textAlign = "center"; g.fillText(String(cnt[k]), bx + 20, 15); g.textAlign = "left";
    });
    g.fillStyle = "#f2f3f5"; g.fillRect(1, top, W - 2, head); g.fillStyle = "#333"; g.font = '600 ' + SANS;
    var x = 1; cols.forEach(function (c) { g.fillText(c[0], x + 10, top + head / 2); x += c[1]; });
    g.font = SANS;
    if (!rows.length) { g.fillStyle = "#1a7f37"; g.fillText("Sem alarmes ativos", 12, top + head + rh / 2); }
    rows.forEach(function (r, ri) {
      var y = top + head + ri * rh; x = 1;
      g.strokeStyle = "#e5e6e8"; g.beginPath(); g.moveTo(1, y + rh - 0.5); g.lineTo(W - 1, y + rh - 0.5); g.stroke();
      cols.forEach(function (c, ci) {
        if (ci === 0) { var s = SEVC[r[0]] || SEVC.warning; g.fillStyle = s[0]; g.fillRect(x + 3, y + 3, c[1] - 6, rh - 6); g.fillStyle = s[1]; g.textAlign = "center"; g.fillText(s[2], x + c[1] / 2, y + rh / 2); g.textAlign = "left"; }
        else { g.fillStyle = ci === 2 ? "#1f6fd1" : "#222"; g.fillText(String(r[ci]), x + 10, y + rh / 2); }
        x += c[1];
      });
    });
    g.strokeStyle = "#000"; g.lineWidth = 2; g.strokeRect(1, 1, W - 2, H - 2);
    return t;
  }
  function setShot(k, t, raw) {
    S.shots[k] = { url: t.c.toDataURL("image/png"), w: t.w, h: t.h, canvas: t.c, raw: raw || "" };
    $("dmIm-" + k).innerHTML = '<img alt="" src="' + S.shots[k].url + '" width="' + t.w + '" height="' + t.h + '">';
  }

  // ------------------------------------------------------------ leitura (MAE / TXT de logs / colado)
  function say(id, cls, t) { $(id).className = "doc-status" + (cls ? " " + cls : ""); $(id).textContent = t; }
  function filters() {
    var C = window.SITE_STATUS_CORE, sS = window.SITE_STATUS && window.SITE_STATUS._t && window.SITE_STATUS._t.S;
    return (sS && sS.filters) || (C && C.DEFAULT_FILTERS) || [];
  }
  function alarmsFrom(text) {
    var C = window.SITE_STATUS_CORE; if (!C) return [];
    var rules = filters(), ord = { critical: 1, major: 2, minor: 3, warning: 4 };
    return C.parseAlarms(text).filter(function (a) { return !rules.some(function (r) { return C.ruleHit(r, a); }); })
      .sort(function (a, b) { return (ord[a.sev] || 9) - (ord[b.sev] || 9) || String(b.time).localeCompare(String(a.time)); });
  }
  function almHint(list) {
    if (!list.length) return "Sem alarmes ativos.";
    if (list.some(function (a) { return /gps|gnss|clock reference|satellite/i.test(a.name); })) return "GPS. ";
    return "";
  }
  function apply(k, text) {
    var ne = site() || "SITE";
    if (k === "lic") setShot("lic", consoleShot("CHK DATA2LIC:;", ne, text, !/RETCODE\s*=\s*[1-9]/.test(text)), text);
    if (k === "ue") setShot("ue", consoleShot("DSP CELLUECNT:;", ne, text, !/RETCODE\s*=\s*[1-9]/.test(text)), text);
    if (k === "alm") {
      var list = alarmsFrom(text); setShot("alm", alarmShot(ne, list), text);
      var cur = $("dmAlm").value.trim();
      if (!cur || cur === S.almTxt.trim()) { S.almTxt = almHint(list); $("dmAlm").value = S.almTxt; }
    }
  }
  async function readMae() {
    var M = window.MAE, ne = site();
    if (!M) return say("dmMsg", "err", "Painel do MAE não carregado.");
    var st = M.state();
    if (!st.online || !st.logged) return say("dmMsg", "err", "Conecte no MAE na aba 1 primeiro (ou use “Ler do TXT de logs”).");
    if (st.busy || S.busy) return say("dmMsg", "err", "O MAE está ocupado — tente de novo em alguns segundos.");
    if (!ne) return say("dmMsg", "err", "Nenhum site carregado.");
    var hit = (M.neList() || []).filter(function (x) { return x.name.toUpperCase() === ne.toUpperCase(); })[0]; if (hit) ne = hit.name;
    S.busy = true; M.setBusy(true, "E-mail de resposta"); say("dmMsg", "", "Lendo os prints de " + ne + "…");
    try {
      var cmds = ["CHK DATA2LIC:;", "DSP CELLUECNT:;", "LST ALMAF:;"], key = { "CHK DATA2LIC": "lic", "DSP CELLUECNT": "ue", "LST ALMAF": "alm" }, got = 0;
      var r = await M.api("/run", { ne: ne, cmds: cmds, stopOnError: false });
      if (!Array.isArray(r)) throw new Error("resposta inesperada do helper");
      r.forEach(function (x) {
        var c = String(x.cmd || "").replace(/:.*$/, "").trim().toUpperCase(); if (!key[c]) return;
        var raw = String(x.resp || ""); pane(key[c]).value = raw; apply(key[c], raw); got++;
      });
      say("dmMsg", got === 3 ? "ok" : "err", got === 3 ? "Prints atualizados (" + new Date().toLocaleTimeString().slice(0, 5) + ")." : "Só " + got + " de 3 comandos voltaram.");
      redo();
    } catch (e) { say("dmMsg", "err", "Falha ao ler: " + e.message); }
    finally { S.busy = false; M.setBusy(false); }
  }
  function pane(k) { return host.querySelector('textarea[data-raw="' + k + '"]'); }
  // blocos de um comando dentro do TXT de logs (todas as partes "To be continued")
  function logBlock(txt, cmd) {
    var t = String(txt || "").replace(/\r/g, ""), re = new RegExp("%%(?:/\\*\\d+\\*/)?" + cmd.replace(/\s+/g, "\\s+") + "\\s*:", "ig"), m, out = [];
    while ((m = re.exec(t))) {
      var a = t.lastIndexOf("+++", m.index), e = t.indexOf("---    END", m.index);
      out.push(t.slice(a >= 0 ? a : m.index, e >= 0 ? e + 10 : undefined));
    }
    return out.join("\n\n");
  }
  async function readLog() {
    var f = S.files.logs;
    if (!f) return say("dmMsg", "err", "Nenhum TXT de logs: gere no card 4 (Coletar também os Logs) ou adicione o arquivo em Anexos.");
    var txt = await f.blob.text(), n = 0;
    [["DSP CELLUECNT", "ue"], ["LST ALMAF", "alm"], ["CHK DATA2LIC", "lic"]].forEach(function (p) {
      var b = logBlock(txt, p[0]); if (!b) return; pane(p[1]).value = b; apply(p[1], b); n++;
    });
    say("dmMsg", n ? "ok" : "err", n ? "Prints lidos do " + f.name + (S.shots.lic ? "." : " · licença: cole o CHK DATA2LIC:; na caixa ou leia no MAE.") : "O TXT não tem DSP CELLUECNT / LST ALMAF.");
    redo();
  }

  // ------------------------------------------------------------ anexos
  var KIND = [["bulk", /^BULKLOAD/i, "BULKLOAD"], ["cdd", /^CDD/i, "CDD"], ["logs", /_LOGS_|\.txt$/i, "Logs (TXT)"]];
  function setFile(k, blob, name) { S.files[k] = { blob: blob, name: name }; drawAtt(); }
  function drawAtt() {
    var h = KIND.map(function (k) {
      var f = S.files[k[0]];
      return f ? '<span class="ok">✔ ' + esc(f.name) + '<a data-rm="' + k[0] + '" title="Tirar">✕</a></span>' : '<span class="no">' + k[2] + ': pendente</span>';
    }).concat(S.extra.map(function (f, i) { return '<span class="ok">✔ ' + esc(f.name) + '<a data-rmx="' + i + '" title="Tirar">✕</a></span>'; }));
    $("dmAtt").innerHTML = h.join("");
  }
  function attList() { return KIND.map(function (k) { return S.files[k[0]]; }).filter(Boolean).concat(S.extra); }
  async function setLogs(r) {
    var f = (r && r.files || []).filter(function (x) { return /\.txt$/i.test(x.name); })[0] || (r && r.files || [])[0];
    if (!f || !r.id) return;
    try {
      var res = await fetch(HELPER + "/job/file?id=" + encodeURIComponent(r.id) + "&name=" + encodeURIComponent(f.name));
      if (!res.ok) throw new Error();
      setFile("logs", await res.blob(), f.name);
    } catch (e) { say("dmOut", "err", "Não peguei o TXT de logs do helper — adicione o arquivo em Anexos."); }
  }

  // ------------------------------------------------------------ corpo do e-mail
  function mention(reg, mail) { var p = who(reg, mail); return '<a href="mailto:' + esc(p.e) + '" style="color:#0563c1">@' + esc(p.n) + '</a>'; }
  function img(k) { var s = S.shots[k]; return s ? '<p><img data-shot="' + k + '" src="' + s.url + '" width="' + s.w + '" height="' + s.h + '" style="border:0"></p>' : '<p style="color:#c00">[print ' + k + ' pendente]</p>'; }
  function body() {
    var r = reg(), p = r.papel, br = "<p>&nbsp;</p>", alm = $("dmAlm").value.trim();
    return '<div style="font-family:Aptos,Calibri,Arial,sans-serif;font-size:11pt">' +
      "<p>" + esc($("dmHi").value) + ",</p>" + br +
      "<p>" + mention(r, p.lic) + " , licença executada sem pendência:</p>" + img("lic") + br +
      "<p>" + mention(r, p.log) + " , anexo o log.</p>" + br +
      "<p>" + mention(r, p.doc) + " , anexo CDD e Bulkload.</p>" + br +
      "<p>" + mention(r, p.traf) + " , segue print com tráfego:</p>" + img("ue") + br +
      "<p><b>Alarme:</b></p>" + img("alm") +
      (alm ? alm.split(/\n/).map(function (l) { return "<p>" + esc(l) + "</p>"; }).join("") : "") + "</div>";
  }
  function redo() { $("dmPrev").innerHTML = body(); }
  function finalHtml() {                     // prévia (editada) com as imagens atuais
    var d = document.createElement("div"); d.innerHTML = $("dmPrev").innerHTML;
    d.querySelectorAll("img[data-shot]").forEach(function (im) { var s = S.shots[im.getAttribute("data-shot")]; if (s) im.src = s.url; });
    return d.innerHTML;
  }
  function plain(html) { var d = document.createElement("div"); d.innerHTML = html.replace(/<\/p>/g, "</p>\n"); return d.textContent.replace(/\n{3,}/g, "\n\n").trim(); }

  async function copyMail() {
    var html = finalHtml(), doc = '<html><body>' + html + '</body></html>';
    try {
      if (!window.ClipboardItem || !navigator.clipboard) throw new Error("x");
      await navigator.clipboard.write([new ClipboardItem({ "text/html": new Blob([doc], { type: "text/html" }), "text/plain": new Blob([plain(html)], { type: "text/plain" }) })]);
    } catch (e) {                            // fallback: seleciona a prévia e copia
      var sel = window.getSelection(), rg = document.createRange(); rg.selectNodeContents($("dmPrev")); sel.removeAllRanges(); sel.addRange(rg);
      var ok = document.execCommand("copy"); sel.removeAllRanges(); if (!ok) return say("dmOut", "err", "O navegador bloqueou a cópia. Selecione a prévia e use Ctrl+C.");
    }
    var miss = KIND.filter(function (k) { return !S.files[k[0]]; }).map(function (k) { return k[2]; });
    say("dmOut", "ok", "Copiado. No Outlook: Responder a todos → Ctrl+V. Anexe: " + (attList().map(function (f) { return f.name; }).join(", ") || "—") + (miss.length ? " · pendente: " + miss.join(", ") : "") +
      ". Se um print não aparecer ao colar, use “Copiar imagem” no quadro dele.");
  }
  async function copyImg(k) {
    var s = S.shots[k]; if (!s) return say("dmMsg", "err", "Este print ainda não existe.");
    try { var b = await new Promise(function (r) { s.canvas.toBlob(r, "image/png"); }); await navigator.clipboard.write([new ClipboardItem({ "image/png": b })]); say("dmMsg", "ok", "Imagem copiada — cole no e-mail (Ctrl+V)."); }
    catch (e) { say("dmMsg", "err", "O navegador não deixou copiar a imagem (abra pela página publicada, https)."); }
  }

  // ------------------------------------------------------------ .eml (MIME)
  function b64(u8) { var s = "", C = 0x8000; for (var i = 0; i < u8.length; i += C) s += String.fromCharCode.apply(null, u8.subarray(i, i + C)); return btoa(s).replace(/.{76}/g, "$&\r\n"); }
  function utf8(s) { return new TextEncoder().encode(s); }
  function hdr(s) { return /^[\x20-\x7e]*$/.test(s) ? s : "=?UTF-8?B?" + btoa(String.fromCharCode.apply(null, utf8(s))) + "?="; }
  function addr(list) { return list.map(function (p) { return (/^[\x20-\x7e]*$/.test(p.n) ? '"' + p.n + '"' : hdr(p.n)) + " <" + p.e + ">"; }).join(",\r\n "); }
  function mime(name) {
    var n = name.toLowerCase();
    return /\.xlsm$/.test(n) ? "application/vnd.ms-excel.sheet.macroEnabled.12" : /\.xlsx$/.test(n) ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" :
      /\.txt$/.test(n) ? "text/plain" : /\.png$/.test(n) ? "image/png" : /\.jpe?g$/.test(n) ? "image/jpeg" : /\.pdf$/.test(n) ? "application/pdf" : "application/octet-stream";
  }
  function subject() {
    var s = $("dmSubj").value.trim().replace(/^((RES|RE|ENC|FW|FWD)\s*:\s*)+/i, "");
    return "RES: " + (s || site());
  }
  async function buildEml() {
    var r = reg(), B1 = "=_mix_" + Date.now().toString(36), B2 = "=_rel_" + Math.random().toString(36).slice(2);
    var d = document.createElement("div"); d.innerHTML = $("dmPrev").innerHTML; var used = [];
    d.querySelectorAll("img[data-shot]").forEach(function (im) { var k = im.getAttribute("data-shot"); if (!S.shots[k]) return; im.src = "cid:" + k + "@telebit"; used.push(k); });
    var html = '<html><head><meta charset="utf-8"></head><body>' + d.innerHTML + "</body></html>";
    var out = ["X-Unsent: 1", "To: " + addr(r.to), "Cc: " + addr(r.cc), "Subject: " + hdr(subject()), "MIME-Version: 1.0",
      'Content-Type: multipart/mixed; boundary="' + B1 + '"', "", "--" + B1, 'Content-Type: multipart/related; boundary="' + B2 + '"; type="text/html"', "",
      "--" + B2, "Content-Type: text/html; charset=UTF-8", "Content-Transfer-Encoding: base64", "", b64(utf8(html))];
    used.forEach(function (k) {
      var u = S.shots[k].url, bin = atob(u.slice(u.indexOf(",") + 1)), a = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
      out.push("--" + B2, 'Content-Type: image/png; name="' + k + '.png"', "Content-Transfer-Encoding: base64", "Content-ID: <" + k + "@telebit>",
        'Content-Disposition: inline; filename="' + k + '.png"', "", b64(a));
    });
    out.push("--" + B2 + "--");
    var atts = attList();
    for (var j = 0; j < atts.length; j++) {
      var f = atts[j], u8 = new Uint8Array(await f.blob.arrayBuffer());
      out.push("--" + B1, "Content-Type: " + mime(f.name) + '; name="' + hdr(f.name) + '"', "Content-Transfer-Encoding: base64",
        'Content-Disposition: attachment; filename="' + hdr(f.name) + '"', "", b64(u8));
    }
    out.push("--" + B1 + "--", "");
    return new Blob([out.join("\r\n")], { type: "message/rfc822" });
  }
  function dl(blob, name) { var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
  async function eml() {
    try {
      var miss = ["lic", "ue", "alm"].filter(function (k) { return !S.shots[k]; }), mf = KIND.filter(function (k) { return !S.files[k[0]]; }).map(function (k) { return k[2]; });
      if ((miss.length || mf.length) && !confirm("Faltando: " + (miss.length ? "prints (" + miss.join(", ") + ") " : "") + (mf.length ? "anexos (" + mf.join(", ") + ")" : "") + "\n\nGerar o .eml assim mesmo?")) return;
      if (!$("dmSubj").value.trim()) say("dmOut", "", "Sem o assunto original: o .eml sai com “RES: " + site() + "”.");
      dl(await buildEml(), "RES_" + (site() || "email").replace(/[^\w.-]+/g, "_") + ".eml");
      say("dmOut", "ok", "E-mail baixado. Dê duplo clique no .eml: abre no Outlook como rascunho com Para, Cc, prints e " + attList().length + " anexo(s). Confira e envie.");
    } catch (e) { say("dmOut", "err", "Falha ao montar o .eml: " + e.message); }
  }
  async function dlAtt() {
    var l = attList(); if (!l.length) return say("dmOut", "err", "Nenhum anexo ainda.");
    for (var i = 0; i < l.length; i++) { dl(l[i].blob, l[i].name); await new Promise(function (r) { setTimeout(r, 500); }); }
  }
  function copyTxt(t, what) {
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { say("dmOut", "ok", what + " copiado."); }, function () { prompt("Copie (Ctrl+C):", t); });
  }

  // ------------------------------------------------------------ eventos
  host.addEventListener("click", function (e) {
    var t = e.target, id = t.id;
    if (id === "dmRead") return readMae();
    if (id === "dmFromLog") return readLog();
    if (id === "dmCopy") return copyMail();
    if (id === "dmEml") return eml();
    if (id === "dmDlAtt") return dlAtt();
    if (id === "dmRedo") return redo();
    if (id === "dmCpTo") return copyTxt(addrTxt(reg().to), "Para");
    if (id === "dmCpCc") return copyTxt(addrTxt(reg().cc), "Cc");
    if (t.getAttribute("data-cpimg")) return copyImg(t.getAttribute("data-cpimg"));
    if (t.getAttribute("data-rm")) { delete S.files[t.getAttribute("data-rm")]; return drawAtt(); }
    if (t.getAttribute("data-rmx")) { S.extra.splice(+t.getAttribute("data-rmx"), 1); return drawAtt(); }
  });
  host.addEventListener("change", function (e) {
    var t = e.target;
    if (t.id === "dmReg") { cfg.reg = t.value; saveCfg(); drawRcp(); redo(); }
    if (t.id === "dmHi") redo();
    if (t.id === "dmAlm") redo();
    if (t.getAttribute("data-raw") && t.value.trim()) { apply(t.getAttribute("data-raw"), t.value); redo(); }
    if (t.id === "dmAdd") {
      Array.prototype.forEach.call(t.files, function (f) {
        var k = KIND.filter(function (x) { return x[1].test(f.name); })[0];
        if (k && !S.files[k[0]]) S.files[k[0]] = { blob: f, name: f.name }; else S.extra.push({ blob: f, name: f.name });
      });
      t.value = ""; drawAtt();
    }
  });
  // site novo carregado → zera prints e anexos do site anterior
  function onSite() {
    var s = loadedNe(); if (!s || s === S.site) return;
    var first = !S.site; S.site = s; if (first) return;
    S.files = {}; S.extra = []; S.shots = {}; S.almTxt = ""; $("dmAlm").value = "";
    ["lic", "ue", "alm"].forEach(function (k) { $("dmIm-" + k).innerHTML = '<div class="e">sem print</div>'; pane(k).value = ""; });
    drawAtt(); redo();
  }
  if ($("neLbl") && window.MutationObserver) new MutationObserver(function () { setTimeout(onSite, 200); }).observe($("neLbl"), { childList: true, characterData: true, subtree: true });
  S.site = loadedNe();
  drawRcp(); drawAtt(); redo();

  window.DOC_MAIL = { setFile: setFile, setLogs: setLogs, regionais: REGIONAIS,
    _t: { S: S, consoleShot: consoleShot, alarmShot: alarmShot, logBlock: logBlock, buildEml: buildEml, body: body } };
})();
