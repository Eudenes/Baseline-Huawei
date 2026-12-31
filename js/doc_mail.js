/* Aba 9 · Documentação lógica › 5 · E-mail de resposta (licença / log / CDD + BULKLOAD / tráfego / alarme)
   Monta a resposta padrão do e-mail de REUSO / TECH LINE já com os prints e os anexos:
   - prints: licença (CHK DATA2LIC, por enquanto no estilo da tela do MAE); células com tráfego e alarmes no estilo da
     aba 2 · Status do site, com a logo da Telebit (núcleo SITE_STATUS_CORE.build, mesmos filtros de alarme da aba 2).
     Lidos no MAE pelo helper ou do TXT de logs; desenhados em PNG;
   - anexos: BULKLOAD, CDD e TXT de Logs do card 4 (capturados sozinhos) ou escolhidos do PC;
   - saída: copiar o corpo (texto + prints) e colar na resposta do Outlook; “Baixar anexos” baixa os 3 arquivos.
   Regionais/destinatários em REGIONAIS. window.DOC_MAIL (setFile, setLogs) é chamado pelo script do card 4. */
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
  var host = $("docMail");
  if (!host) return;
  var HELPER = "http://127.0.0.1:8765",
    LS = "docMail.v1";

  // ------------------------------------------------------------ regionais
  // papel: quem é marcado em cada bloco do e-mail (lic = licença, log = logs, doc = CDD + BULKLOAD, traf = tráfego)
  var P = function (n, e) {
    return { n: n, e: e };
  };
  var REGIONAIS = {
    SUL: {
      nome: "Sul",
      to: [
        P("Mauricio Parussini", "mparussini@timbrasil.com.br"),
        P("Renato Barros", "renato.barros@telebitbrasil.com"),
        P("Marco Fiorani", "marco.fiorani@telebitbrasil.com"),
        P("Andressa Gabriel De Oliveira", "agoliveira@timbrasil.com.br"),
        P("Elisabeth da Silva Martins", "esmartins@timbrasil.com.br")
      ],
      cc: [
        P("Engenharia de RF", "engenhariarf@telebitbrasil.com"),
        P("Severino Bandeira", "severino.bandeira@telebitbrasil.com"),
        P("Antonio Douglas Barreto", "a.d.barreto@telebitbrasil.com"),
        P("Irlandyr Albuquerque", "irlandyr.albuquerque@telebitbrasil.com"),
        P("ValidationHub", "validationhub@telebitbrasil.com"),
        P("Marcos Junior", "marcos.junior@telebitbrasil.com"),
        P("Arão Abreu", "arao.abreu@telebitbrasil.com")
      ],
      papel: {
        lic: "mparussini@timbrasil.com.br",
        log: "marco.fiorani@telebitbrasil.com",
        doc: "validationhub@telebitbrasil.com",
        traf: "esmartins@timbrasil.com.br"
      }
    }
  };
  // Regionais editáveis (✏️ Editar regional / + Nova regional): ficam na planilha do histórico (aba "mail_regionais",
  // MailRegionais.gs) para valer em todos os PCs, com cópia neste navegador. As de cima são só o ponto de partida.
  // Campos extras: fonte, tam (pt) e tpl = texto padrão salvo da prévia, com marcadores [[saudacao]] [[@lic]] [[print:lic]] [[comentario]].
  var LS_REGS = "docMail.regs.v1",
    FONTES = ["Aptos", "Calibri", "Arial", "Segoe UI", "Verdana", "Tahoma", "Times New Roman", "Georgia"],
    TAMS = [9, 10, 11, 12, 13, 14];
  var PAPEIS = [
    ["lic", "Licença"],
    ["log", "Log"],
    ["doc", "CDD + BULKLOAD"],
    ["traf", "Tráfego"]
  ];
  var REGS = JSON.parse(JSON.stringify(REGIONAIS));
  try {
    var lsr = JSON.parse(localStorage.getItem(LS_REGS) || "null");
    if (lsr && typeof lsr === "object" && Object.keys(lsr).length) REGS = lsr;
  } catch (e) {}
  var SH = { st: "", at: "", busy: false };
  // CSS da fonte da regional (padrão Aptos 11) para o corpo do e-mail
  function fontCss(r) {
    return (
      "font-family:" +
      (r.fonte && r.fonte !== "Aptos" ? "'" + r.fonte + "'," : "") +
      "Aptos,Calibri,Arial,sans-serif;font-size:" +
      (r.tam || 11) +
      "pt"
    );
  }
  // pessoa (nome + e-mail) da regional pelo endereço
  function who(reg, mail) {
    return (
      reg.to.concat(reg.cc).filter(function (p) {
        return p.e === mail;
      })[0] || P(mail, mail)
    );
  }

  // ------------------------------------------------------------ estado
  var S = { site: "", files: {}, extra: [], shots: {}, almTxt: "", busy: false };
  var cfg = {};
  try {
    cfg = JSON.parse(localStorage.getItem(LS) || "{}") || {};
  } catch (e) {
    cfg = {};
  }
  function saveCfg() {
    try {
      localStorage.setItem(LS, JSON.stringify(cfg));
    } catch (e) {}
  }
  function loadedNe() {
    return ((($("neLbl") && $("neLbl").textContent) || "").split("·")[0] || "").trim();
  }
  function site() {
    return ($("docSite") && $("docSite").value.trim()) || loadedNe();
  }
  function greet() {
    var h = new Date().getHours();
    return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  }

  // ------------------------------------------------------------ tela
  var css =
    "#docMail .dm-row{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end;margin:8px 0}" +
    "#docMail .dm-row label{display:block;font-size:12.5px;color:var(--c-muted,#666);margin-bottom:3px}" +
    "#docMail .dm-row .f{flex:1 1 220px}#docMail .dm-row .f.w{flex:3 1 420px}" +
    "#docMail .dm-rcp{font-size:12.5px;line-height:1.6;border:1px solid var(--c-border);border-radius:8px;padding:6px 10px;margin:6px 0}" +
    "#docMail .dm-rcp b{display:inline-block;width:34px}" +
    "#docMail .dm-shots{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:10px;margin:8px 0}" +
    "#docMail .dm-shot{border:1px solid var(--c-border);border-radius:8px;padding:8px;min-width:0}" +
    "#docMail .dm-shot h4{margin:0 0 6px;font-size:13px;display:flex;justify-content:space-between;align-items:center;gap:6px}" +
    "#docMail .dm-shot .im{overflow:auto;max-height:220px;background:var(--c-alt);border:1px dashed var(--c-border);border-radius:6px;min-height:44px}" +
    "#docMail .dm-shot .im img{display:block;max-width:none}#docMail .dm-shot .im .e{padding:12px;font-size:12px;color:var(--c-muted)}" +
    "#docMail .dm-shot details{margin-top:6px;font-size:12px}#docMail .dm-shot textarea{width:100%;min-height:90px;font-family:var(--mono,Consolas,monospace);font-size:11px}" +
    "#docMail .dm-att{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}#docMail .dm-att span{font-size:12px;border:1px solid var(--c-border);border-radius:14px;padding:3px 10px}" +
    "#docMail .dm-att span.ok{border-color:var(--c-ok,#1a7f37);color:var(--c-ok,#1a7f37)}#docMail .dm-att span.no{color:var(--c-muted)}" +
    "#docMail .dm-att span a{margin-left:6px;cursor:pointer;color:inherit;text-decoration:none}" +
    "#docMail .dm-prev{border:1px solid var(--c-border);border-radius:8px;padding:12px 14px;background:#fff;color:#000;max-height:520px;overflow:auto;" +
    "font-family:Aptos,Calibri,Arial,sans-serif;font-size:11pt}#docMail .dm-prev img{max-width:100%;height:auto}" +
    "#docMail .dm-ed{border:1px solid var(--c-accent);border-radius:8px;padding:10px 12px;margin:8px 0;background:var(--c-surface,#fff)}" +
    "#docMail .dm-ed label{display:block;font-size:12.5px;color:var(--c-muted,#666);margin:6px 0 3px}#docMail .dm-ed textarea{width:100%;min-height:90px;font-size:12.5px}" +
    "#docMail .dm-ed .g{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:8px}#docMail .dm-ed select,#docMail .dm-ed input{width:100%}" +
    "#docMail .dm-sh{font-size:12px;color:var(--c-muted);margin:2px 0 6px}#docMail .dm-sh.warn{color:var(--c-warn,#b54708)}" +
    "#docMail .dm-act{display:flex;gap:8px;flex-wrap:wrap;margin-top:10px}#docMail textarea.alm{width:100%;min-height:44px}";
  host.innerHTML =
    "<style>" +
    css +
    "</style>" +
    '<h2><span class="n">5</span>E-mail de resposta</h2>' +
    '<p class="muted">Resposta padrão do e-mail de REUSO / TECH LINE: licença, log, CDD + BULKLOAD, tráfego e alarme, com os prints e as pessoas da regional já marcadas. ' +
    "Gere o card 4 antes (os arquivos entram aqui sozinhos), leia os prints e use um dos botões no fim.</p>" +
    '<div class="dm-row"><div class="f"><label for="dmReg">Regional</label><select id="dmReg"></select></div>' +
    '<div class="f"><label for="dmHi">Saudação</label><select id="dmHi"><option>Bom dia</option><option>Boa tarde</option><option>Boa noite</option></select></div>' +
    '<div><button class="ghost sm" type="button" id="dmEdit">✏️ Editar regional</button> <button class="ghost sm" type="button" id="dmNew">+ Nova regional</button></div></div>' +
    '<div class="dm-ed" id="dmEd" hidden></div><div class="dm-sh" id="dmSh"></div>' +
    '<div class="dm-rcp" id="dmRcp"></div>' +
    '<div class="dm-act"><button class="ghost sm" type="button" id="dmCpTo">Copiar Para</button><button class="ghost sm" type="button" id="dmCpCc">Copiar Cc</button></div>' +
    '<h3 class="u-m-14-0-4 u-fs-14">Prints</h3>' +
    '<div class="dm-act"><button class="primary" type="button" id="dmRead">📷 Ler prints no MAE</button><button class="ghost" type="button" id="dmFromLog">Ler do TXT de logs</button>' +
    '<button class="ghost" type="button" data-tab2="all" title="Os três prints com o que a aba 2 já leu deste site (sem rodar nada no MAE)">⇢ Importar tudo da aba 2</button></div>' +
    '<p class="muted u-fs-12_5 u-m-4-0">Roda no site (só leitura) o <span class="mono">CHK DATA2LIC:;</span> e os comandos da aba 2 (células, usuários e alarmes). ' +
    "Os três prints saem no visual da nossa plataforma, com a logo da Telebit (a licença é o quadro Status da Licença da aba 2: emergência + Check Result). " +
    "Sem MAE: “Ler do TXT de logs” usa o TXT anexado (células e alarmes) e a licença pode ser colada na caixa.</p>" +
    '<div id="dmMsg" class="doc-status" aria-live="polite"></div>' +
    '<div class="dm-shots">' +
    shotBox("lic", "Licença · CHK DATA2LIC") +
    shotBox("ue", "Células e tráfego") +
    shotBox("alm", "Alarmes ativos") +
    "</div>" +
    '<label class="u-fs-12_5" for="dmAlm">Comentário do alarme (vai logo abaixo do print)</label><textarea id="dmAlm" class="alm" placeholder="Ex.: GPS. Necessário troca de USCU."></textarea>' +
    '<h3 class="u-m-14-0-4 u-fs-14">Anexos</h3><div class="dm-att" id="dmAtt"></div>' +
    '<label class="ghost sm" style="display:inline-block;cursor:pointer;font-size:12.5px">+ Adicionar arquivo do PC <input type="file" id="dmAdd" multiple hidden></label>' +
    '<h3 class="u-m-14-0-4 u-fs-14">Prévia (dá para editar o texto aqui antes de copiar)</h3>' +
    '<div class="dm-prev" id="dmPrev" contenteditable="true"></div>' +
    '<div class="dm-act"><button class="primary" type="button" id="dmCopy">📋 Copiar e-mail (texto + prints)</button>' +
    '<button class="primary" type="button" id="dmDlAtt">⬇ Baixar anexos (CDD, BULKLOAD e Logs)</button><button class="ghost" type="button" id="dmRedo">↺ Refazer texto</button></div>' +
    '<div class="dm-act"><button class="ghost" type="button" id="dmSaveTpl" title="Os próximos e-mails desta regional saem com este texto (vale para todos os PCs)">💾 Salvar este texto como padrão da regional</button>' +
    '<button class="ghost" type="button" id="dmResetTpl" title="Esquece o texto salvo e volta ao texto original da ferramenta">Voltar ao texto original</button></div>' +
    '<div id="dmOut" class="doc-status" aria-live="polite"></div>' +
    '<p class="muted u-fs-12_5 u-m-6-0-0">No Outlook, abra o e-mail recebido → <i>Responder a todos</i> → Ctrl+V. ' +
    "O navegador não copia arquivos junto: baixe os 3 anexos e arraste para a resposta.</p>";

  // caixa de um print (com botões copiar e baixar)
  function shotBox(k, t) {
    return (
      '<div class="dm-shot" data-k="' +
      k +
      '"><h4>' +
      t +
      '<button class="ghost sm" type="button" data-cpimg="' +
      k +
      '" title="Copia só esta imagem">Copiar imagem</button></h4>' +
      '<div class="u-mb-6"><button class="ghost sm" type="button" data-tab2="' +
      k +
      '" title="Monta este print com o que a aba 2 já leu deste site (sem rodar nada no MAE)">⇢ Importar da aba 2</button></div>' +
      '<div class="im" id="dmIm-' +
      k +
      '"><div class="e">sem print</div></div>' +
      '<details><summary>Colar a resposta manualmente</summary><textarea data-raw="' +
      k +
      '" placeholder="' +
      (k === "lic"
        ? "Cole o CHK DATA2LIC:; (e, se quiser, o LST LICENSECTRL)"
        : k === "ue"
          ? "Cole DSP CELL:; + DSP CELLUECNT:;"
          : "Cole o LST ALMAF:;") +
      '"></textarea></details></div>'
    );
  }

  // preenche o seletor de regionais
  function fillRegs() {
    var sel = $("dmReg"),
      cur = sel.value || cfg.reg;
    sel.innerHTML = "";
    Object.keys(REGS)
      .sort(function (a, b) {
        return String(REGS[a].nome).localeCompare(REGS[b].nome);
      })
      .forEach(function (k) {
        var o = document.createElement("option");
        o.value = k;
        o.textContent = REGS[k].nome || k;
        sel.appendChild(o);
      });
    if (cur && REGS[cur]) sel.value = cur;
  }
  fillRegs();
  $("dmHi").value = greet();
  function reg() {
    return REGS[$("dmReg").value] || REGS[Object.keys(REGS)[0]] || REGIONAIS.SUL;
  }

  // lista de destinatários no formato "Nome <email>"; …
  function addrTxt(list) {
    return list
      .map(function (p) {
        return p.n + " <" + p.e + ">";
      })
      .join("; ");
  }
  // mostra Para/Cc da regional escolhida
  function drawRcp() {
    var r = reg();
    $("dmRcp").innerHTML =
      "<div><b>Para</b>" +
      r.to
        .map(function (p) {
          return esc(p.n);
        })
        .join("; ") +
      "</div><div><b>Cc</b>" +
      r.cc
        .map(function (p) {
          return esc(p.n);
        })
        .join("; ") +
      "</div>";
  }

  // ------------------------------------------------------------ desenho dos prints (PNG, 2x para ficar nítido)
  var SC = 2,
    MONO = '12px Consolas, "Courier New", monospace',
    SANS = '13px "Segoe UI", Arial, sans-serif';
  // canvas em alta resolução (SC×) para os prints
  function canvas(w, h) {
    var c = document.createElement("canvas");
    c.width = w * SC;
    c.height = h * SC;
    var g = c.getContext("2d");
    g.scale(SC, SC);
    return { c: c, g: g, w: w, h: h };
  }
  // resposta MML limpa (do +++ até o END, sem <br>)
  function cleanResp(t) {
    t = String(t || "")
      .replace(/\r/g, "")
      .replace(/<br\s*\/?>/gi, "\n");
    var a = t.indexOf("+++");
    if (a > 0) t = t.slice(a);
    var e = t.lastIndexOf("---    END");
    if (e >= 0) t = t.slice(0, e + 10);
    return t.replace(/\t/g, "    ").replace(/\s+$/, "");
  }
  // estilo da janela de resultado do MAE: cabeçalho com ✔ verde, comando + site, texto em fonte fixa
  function consoleShot(cmd, ne, text, ok) {
    var lines = cleanResp(text).split("\n"),
      t = canvas(10, 10);
    t.g.font = MONO;
    var cw = 0;
    lines.forEach(function (l) {
      cw = Math.max(cw, t.g.measureText(l).width);
    });
    var lh = 15,
      pad = 14,
      head = 40,
      w = Math.min(Math.max(360, Math.ceil(cw) + pad * 2 + 20), 1400),
      h = head + lines.length * lh + pad * 2;
    t = canvas(w, h);
    var g = t.g;
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#000";
    g.lineWidth = 2;
    g.strokeRect(1, 1, w - 2, h - 2);
    g.fillStyle = "#f5f6f7";
    g.fillRect(2, 2, w - 4, head);
    g.strokeStyle = "#d9d9d9";
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(2, head + 2.5);
    g.lineTo(w - 2, head + 2.5);
    g.stroke();
    g.fillStyle = ok === false ? "#e5413e" : "#1aaa55";
    g.beginPath();
    g.arc(16, 22, 7, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#fff";
    g.lineWidth = 2;
    g.beginPath();
    if (ok === false) {
      g.moveTo(13, 19);
      g.lineTo(19, 25);
      g.moveTo(19, 19);
      g.lineTo(13, 25);
    } else {
      g.moveTo(12.5, 22);
      g.lineTo(15, 24.5);
      g.lineTo(19.5, 19.5);
    }
    g.stroke();
    g.fillStyle = "#333";
    g.font = SANS;
    g.textBaseline = "middle";
    g.fillText(cmd, 30, 14);
    g.fillText(ne, 30, 31);
    g.font = MONO;
    g.fillStyle = "#222";
    g.textBaseline = "top";
    lines.forEach(function (l, i) {
      g.fillText(l, pad + 6, head + pad + i * lh);
    });
    return t;
  }
  // ---------- visual da plataforma (aba 2 · Status do site) com a logo da Telebit
  var LOGO = new Image(),
    LOGO_OK = new Promise(function (ok) {
      LOGO.onload = LOGO.onerror = function () {
        ok();
      };
    });
  // logo da TIM (vetor do site oficial do Grupo TIM, só a parte "TIM"): prints da aba 2 e do e-mail (aba 9)
  var LOGO_TIM = new Image(),
    LOGO_TIM_OK = new Promise(function (ok) {
      LOGO_TIM.onload = LOGO_TIM.onerror = function () {
        ok();
      };
    });
  // prettier-ignore
  LOGO_TIM.src = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxNTA2IiBoZWlnaHQ9IjQxMiIgdmlld0JveD0iLTEgLTAuNyAxNTAuNiA0MS4yIj48cGF0aCBmaWxsPSIjMDAzM2ExIiBkPSJNODUuMy41Yy44LDAsLjkuMS45LDIuOXYyLjZjMCwyLjctLjIsMy0uOSwzaC04Ljl2MjkuOWMwLC43LS44LjgtMy44LjhoLTEuNmMtMywwLTMuNS0uMi0zLjUtLjhWOWgtOC45Yy0uNywwLS45LS4yLS45LTN2LTIuNmMwLTIuOS4yLTIuOS45LTIuOSwwLDAsMjYuNywwLDI2LjcsMFpNMTAxLjIsMS4zYzAtLjYtLjgtLjgtMy43LS44aC0xLjdjLTMsMC0zLjUuMy0zLjUuOHYzNy41YzAsLjcuNS44LDMuNS44aDEuN2MyLjksMCwzLjctLjIsMy43LS44VjEuM1pNMTQ0LjUuNWgtMi42Yy0zLjMsMC0zLjUuNC0zLjguOWwtNS4yLDEyLjRjLTEuNyw0LjEtMy41LDguNi00LjIsMTAuOS0uNi0yLjMtMS44LTUuNC00LjItMTEuMWwtNS4yLTEyLjJjLS4zLS43LTEuNi0uOS00LjQtLjloLTIuOWMtMi45LDAtMy40LjMtMy40Ljh2MzcuNWMwLC43LjYuOCwzLjUuOGgxLjZjMi45LDAsMy44LS4yLDMuOC0uOHYtMjIuMmguMnMuMywxLC43LDJsNS45LDEzLjljLjMuNi42LjksMy4zLjloMS44YzIuOCwwLDMtLjIsMy4zLS45bDUuNC0xMy40Yy41LTEuMy45LTIuNS45LTIuNWguMnYyMi4yYzAsLjcuNi44LDMuNy44aDEuNmMyLjksMCwzLjctLjIsMy43LS44VjEuM2MwLS42LS44LS44LTMuNy0uOGgwWiIvPjxwYXRoIGZpbGw9IiNlYjAwMjgiIGQ9Ik00NSw4LjhIMi42Yy0uNiwwLTEuMi0uMy0xLjYtLjctLjQtLjQtLjctMS0uNy0xLjZ2LTMuOWMwLS42LjMtMS4yLjctMS42UzIsLjMsMi42LjNoNDIuM2MuNiwwLDEuMi4zLDEuNi43LjQuNC43LDEsLjcsMS42djMuOWMwLC42LS4yLDEuMi0uNywxLjYtLjQuNC0xLC43LTEuNi43aC4xWk0xOS4xLDE1LjhIMi42Yy0uNiwwLTEuMi4zLTEuNi43LS40LjQtLjcsMS0uNywxLjZ2My45YzAsLjYuMiwxLjIuNywxLjYuNC40LDEsLjcsMS42LjdoMTYuNXYtOC40aDBaTTQ2LjYsMTYuNWMtLjQtLjQtMS0uNy0xLjYtLjdoLTE2LjV2OC40aDE2LjVjLjYsMCwxLjItLjMsMS42LS43LjQtLjQuNy0xLC43LTEuNnYtMy45YzAtLjYtLjItMS4yLS43LTEuNmgwWk00Ni42LDMxLjljLS40LS40LTEtLjctMS42LS43aC0xNi41djguNGgxNi41Yy42LDAsMS4yLS4zLDEuNi0uNy40LS40LjctMSwuNy0xLjZ2LTMuOWMwLS42LS4yLTEuMi0uNy0xLjZoMFpNMTkuMSwzMS4ySDIuNmMtLjYsMC0xLjIuMy0xLjYuNy0uNC40LS43LDEtLjcsMS42djMuOWMwLC42LjIsMS4yLjcsMS42LjQuNCwxLC43LDEuNi43aDE2LjV2LTguNGgwWiIvPjwvc3ZnPg==";
  // dados numa linha só, de propósito (não formatar)
  // prettier-ignore
  LOGO.src = "data:image/jpeg;base64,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";
  var LOGOS_OK = Promise.all([LOGO_OK, LOGO_TIM_OK]); // os prints esperam os dois logos carregarem
  var FONT = '"Segoe UI", Inter, Arial, sans-serif',
    FMONO = 'Consolas, "Courier New", monospace';
  var K = {
    line: "#e6e9ef",
    muted: "#667085",
    txt: "#1d2433",
    ok: "#0f9d58",
    okbg: "#e6f6ee",
    okfg: "#0b6b3c",
    wr: "#e08a00",
    wrbg: "#fff4de",
    wrfg: "#8a4b00",
    dn: "#d92d20",
    dnbg: "#fdeceb",
    dnfg: "#a8160c",
    na: "#98a2b3",
    nabg: "#f1f3f6",
    accent: "#c7000b"
  };
  var SEV = {
    critical: ["#e5484d", "#fff", "Critical"],
    major: ["#f97316", "#1d2433", "Major"],
    minor: ["#facc15", "#1d2433", "Minor"],
    warning: ["#60a5fa", "#fff", "Warning"]
  };
  var TECH = { LTE: ["4G", "#3F5FBF"], UMTS: ["3G", "#B03A6F"], NR: ["5G", "#1C7C72"] };
  // retângulo de cantos arredondados no canvas
  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r);
    g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r);
    g.arcTo(x, y, x + w, y, r);
    g.closePath();
  }
  // etiqueta colorida no canvas (devolve a largura)
  function chip(g, x, y, txt, bg, fg, font, padX, h) {
    g.font = font;
    var w = Math.ceil(g.measureText(txt).width) + padX * 2;
    g.fillStyle = bg;
    rr(g, x, y, w, h, 5);
    g.fill();
    g.fillStyle = fg;
    g.textBaseline = "middle";
    g.fillText(txt, x + padX, y + h / 2 + 0.5);
    return w;
  }
  // corta o texto com … para caber na largura
  function fit(g, s, w) {
    s = String(s == null ? "" : s);
    if (g.measureText(s).width <= w) return s;
    while (s.length > 1 && g.measureText(s + "…").width > w) s = s.slice(0, -1);
    return s + "…";
  }
  // data e hora para o rodapé dos prints
  function when() {
    var d = new Date(),
      p = function (n) {
        return (n < 10 ? "0" : "") + n;
      };
    return p(d.getDate()) + "/" + p(d.getMonth() + 1) + "/" + d.getFullYear() + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }
  // cabeçalho: logo à esquerda, título + site, e à direita o bloco que cada print quiser (usuários / severidades)
  var HEAD = 64,
    BIGF = "400 24px "; // nome do site: destaque de todos os prints
  // logos do cabeçalho (TIM e Telebit), da esquerda para a direita: [imagem, x, y, largura, altura]
  function headLogos() {
    var x = 16,
      out = [];
    if (LOGO_TIM.naturalWidth) {
      var tw = (LOGO_TIM.naturalWidth * 26) / LOGO_TIM.naturalHeight;
      out.push([LOGO_TIM, x, 20, tw, 26]);
      x += tw + 16;
    }
    if (LOGO.naturalWidth) {
      var lw = (LOGO.naturalWidth * 38) / LOGO.naturalHeight;
      out.push([LOGO, x, 14, lw, 38]);
      x += lw;
    }
    return { list: out, tx: out.length ? x + 18 : 16 }; // tx = onde começa o texto
  }
  // moldura padrão dos prints (logos, título, site e data). O nome do site é o destaque; o título do quadro vai pequeno embaixo
  function frame(w, h, title, ne, right) {
    var t = canvas(w, h),
      g = t.g;
    rr(g, 0, 0, w, h, 10);
    g.clip();
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, h);
    g.fillStyle = K.accent;
    g.fillRect(0, 0, w, 4);
    var L = headLogos(),
      tx = L.tx;
    L.list.forEach(function (l) {
      g.drawImage(l[0], l[1], l[2], l[3], l[4]);
    });
    g.strokeStyle = K.line;
    g.beginPath();
    g.moveTo(tx - 9.5, 16);
    g.lineTo(tx - 9.5, HEAD - 10);
    g.stroke();
    g.textBaseline = "alphabetic";
    g.fillStyle = K.txt;
    g.font = BIGF + FONT;
    g.fillText(ne, tx, 36);
    g.fillStyle = K.muted;
    g.font = "12px " + FONT;
    g.fillText(title + " · " + when(), tx, 54);
    g.strokeStyle = K.line;
    g.beginPath();
    g.moveTo(0, HEAD + 0.5);
    g.lineTo(w, HEAD + 0.5);
    g.stroke();
    if (right) right(g, w);
    g.strokeStyle = K.line;
    g.lineWidth = 1;
    rr(g, 0.5, 0.5, w - 1, h - 1, 10);
    g.stroke();
    return t;
  }
  // largura mínima do print para o cabeçalho caber: logos + site (ou título e data) + o que vai à direita
  function headW(title, ne, rightW) {
    var g = canvas(10, 10).g;
    g.font = BIGF + FONT;
    var w = g.measureText(ne).width;
    g.font = "12px " + FONT;
    w = Math.max(w, g.measureText(title + " · " + when()).width);
    return Math.ceil(headLogos().tx + w + 24 + (rightW || 0));
  }
  // bolinha de estado (verde/amarela/vermelha/cinza) no canvas
  function led(g, x, y, l) {
    g.fillStyle = l === "ok" ? K.ok : l === "warn" ? K.wr : l === "down" ? K.dn : K.na;
    g.beginPath();
    g.arc(x, y, 4.5, 0, Math.PI * 2);
    g.fill();
  }
  function pillC(l) {
    return l === "ok" ? [K.okbg, K.okfg] : l === "warn" ? [K.wrbg, K.wrfg] : l === "down" ? [K.dnbg, K.dnfg] : [K.nabg, "#475467"];
  }

  // células com usuários (DSP CELLUECNT / DSP NRCELLUENUMBER), como no quadro “Células” da aba 2
  function cellsShot(ne, m) {
    var techs = ["LTE", "UMTS", "NR"].filter(function (k) {
      return m.cells[k].length;
    });
    var all = [].concat.apply(
      [],
      techs.map(function (k) {
        return m.cells[k];
      })
    );
    var tot = all.reduce(function (a, c) {
        return a + (c.ue || 0);
      }, 0),
      hasUe = all.some(function (c) {
        return c.ue != null;
      });
    var rh = 30,
      subH = 34,
      thH = 26,
      pad = 16,
      W = 640;
    var t0 = canvas(10, 10),
      g0 = t0.g;
    g0.font = "13px " + FONT;
    var nameW = Math.max(
      140,
      Math.ceil(
        Math.max.apply(
          null,
          all
            .map(function (c) {
              return g0.measureText(c.name || "—").width;
            })
            .concat([0])
        )
      ) + 16
    );
    var stW = Math.max(
      120,
      Math.ceil(
        Math.max.apply(
          null,
          all
            .map(function (c) {
              g0.font = "600 12px " + FONT;
              return g0.measureText(c.state || "—").width;
            })
            .concat([0])
        )
      ) + 30
    );
    var cols = [
      ["", 22],
      ["ID", 52],
      ["Name", nameW],
      ["Estado", stW],
      ["Usuários", 78],
      ["CA", 54]
    ];
    W = Math.max(
      W,
      pad * 2 +
        cols.reduce(function (s, c) {
          return s + c[1];
        }, 0)
    );
    var H =
      HEAD +
      12 +
      techs.reduce(function (s, k) {
        return s + subH + thH + m.cells[k].length * rh + 8;
      }, 0) +
      (techs.length ? 8 : 50);
    W = Math.max(W, headW("Células e tráfego", ne, hasUe ? 150 : 0));
    var t = frame(W, H, "Células e tráfego", ne, function (g, w) {
        if (!hasUe) return;
        var num = tot.toLocaleString("pt-BR");
        g.font = "800 24px " + FONT;
        var nw = g.measureText(num).width;
        g.textBaseline = "alphabetic";
        g.fillStyle = K.txt;
        g.textAlign = "right";
        g.fillText(num, w - 18, 38);
        g.fillStyle = K.muted;
        g.font = "11.5px " + FONT;
        g.fillText("usuários agora", w - 18, 53);
        var px = w - 18 - nw - 22;
        g.fillStyle = "#3F5FBF"; // ícone de pessoa
        g.beginPath();
        g.arc(px + 8, 21, 5, 0, Math.PI * 2);
        g.fill();
        g.beginPath();
        g.arc(px + 8, 38, 10, Math.PI, 0);
        g.fill();
        g.textAlign = "left";
      }),
      g = t.g,
      y = HEAD + 12;
    if (!techs.length) {
      g.fillStyle = K.muted;
      g.font = "13px " + FONT;
      g.textBaseline = "middle";
      g.fillText("Nenhuma célula lida.", pad, y + 20);
      return t;
    }
    techs.forEach(function (k) {
      var list = m.cells[k],
        okN = list.filter(function (c) {
          return c.level === "ok";
        }).length,
        x = pad;
      var sub = list.reduce(function (a, c) {
          return a + (c.ue || 0);
        }, 0),
        hasCa =
          k === "LTE" &&
          list.some(function (c) {
            return c.ca != null;
          });
      x += chip(g, x, y + 7, TECH[k][0], TECH[k][1], "#fff", "800 11px " + FONT, 7, 20) + 8;
      x += chip(g, x, y + 7, okN + "/" + list.length + " OK", K.nabg, "#475467", "700 11.5px " + FONT, 8, 20) + 8;
      if (
        list.some(function (c) {
          return c.ue != null;
        })
      )
        chip(g, x, y + 7, sub.toLocaleString("pt-BR") + " usuários", K.nabg, "#475467", "700 11.5px " + FONT, 8, 20);
      y += subH;
      x = pad;
      g.font = "600 11px " + FONT;
      g.fillStyle = K.muted;
      g.textBaseline = "middle";
      cols.forEach(function (c, i) {
        if (i === 5 && !hasCa) return;
        var r = i >= 4;
        if (r) {
          g.textAlign = "right";
          g.fillText(c[0], x + c[1] - 8, y + thH / 2);
          g.textAlign = "left";
        } else g.fillText(c[0], x + 8, y + thH / 2);
        x += c[1];
      });
      g.strokeStyle = K.line;
      g.beginPath();
      g.moveTo(pad, y + thH - 0.5);
      g.lineTo(W - pad, y + thH - 0.5);
      g.stroke();
      y += thH;
      list.forEach(function (c) {
        if (c.level === "down" || c.level === "warn") {
          g.fillStyle = c.level === "down" ? "#fff7f6" : "#fffbf2";
          g.fillRect(pad, y, W - pad * 2, rh);
        }
        x = pad;
        led(g, x + 11, y + rh / 2, c.level);
        x += cols[0][1];
        g.fillStyle = K.txt;
        g.font = "13px " + FMONO;
        g.fillText(String(c.id), x + 8, y + rh / 2);
        x += cols[1][1];
        g.font = "13px " + FONT;
        g.fillText(fit(g, c.name || "—", cols[2][1] - 12), x + 8, y + rh / 2);
        x += cols[2][1];
        var pc = pillC(c.level);
        chip(g, x + 8, y + 6, fit(g, c.state || "—", cols[3][1] - 30), pc[0], pc[1], "600 12px " + FONT, 8, rh - 12);
        x += cols[3][1];
        g.textAlign = "right";
        g.textBaseline = "middle";
        [
          [c.ue, 4],
          [c.ca, 5]
        ].forEach(function (v) {
          if (v[1] === 5 && !hasCa) return;
          var z = !v[0];
          g.font = (z ? "400 " : "700 ") + "13px " + FMONO;
          g.fillStyle = z ? "#b0b6c0" : K.txt;
          g.fillText(v[0] == null ? "—" : String(v[0]), x + cols[v[1]][1] - 8, y + rh / 2);
          x += cols[v[1]][1];
        });
        g.textAlign = "left";
        g.strokeStyle = "#f0f2f5";
        g.beginPath();
        g.moveTo(pad, y + rh - 0.5);
        g.lineTo(W - pad, y + rh - 0.5);
        g.stroke();
        y += rh;
      });
      y += 8;
    });
    return t;
  }
  function flatKv(l) {
    return (l || [])
      .map(function (p) {
        return (p.k ? p.k + "=" : "") + p.v;
      })
      .join(", ");
  }
  // alarmes ativos, como na tabela da aba 2 (mesmos filtros)
  function alarmShot(ne, list) {
    var rh = 28,
      thH = 30,
      pad = 16;
    var cols = [
      ["Severity", 86],
      ["ID", 66],
      ["Alarm name", 0],
      ["Alarm raised time", 150],
      ["Location info", 0]
    ];
    var t0 = canvas(10, 10),
      g0 = t0.g;
    g0.font = "600 12.5px " + FONT;
    cols[2][1] = Math.min(
      330,
      Math.max(
        160,
        Math.ceil(
          Math.max.apply(
            null,
            list
              .map(function (a) {
                return g0.measureText(a.name).width;
              })
              .concat([0])
          )
        ) + 18
      )
    );
    g0.font = "12px " + FMONO;
    cols[4][1] = Math.min(
      520,
      Math.max(
        220,
        Math.ceil(
          Math.max.apply(
            null,
            list
              .map(function (a) {
                return g0.measureText(flatKv(a.locKv)).width;
              })
              .concat([0])
          )
        ) + 18
      )
    );
    var W = Math.max(
      720,
      pad * 2 +
        cols.reduce(function (s, c) {
          return s + c[1];
        }, 0)
    );
    var H = HEAD + 14 + (list.length ? thH + list.length * rh : 54) + 16;
    var cnt = { critical: 0, major: 0, minor: 0, warning: 0 };
    list.forEach(function (a) {
      cnt[a.sev] = (cnt[a.sev] || 0) + 1;
    });
    W = Math.max(W, headW("Alarmes ativos", ne, 190));
    var t = frame(W, H, "Alarmes ativos", ne, function (g, w) {
        var x = w - 18;
        ["warning", "minor", "major", "critical"].forEach(function (k) {
          g.font = "700 12px " + FONT;
          var s = String(cnt[k]),
            bw = Math.max(38, g.measureText(s).width + 12);
          x -= bw;
          g.fillStyle = SEV[k][0];
          rr(g, x, 22, bw, 22, 3);
          g.fill();
          g.fillStyle = SEV[k][1];
          g.textAlign = "center";
          g.textBaseline = "middle";
          g.fillText(s, x + bw / 2, 33.5);
          g.textAlign = "left";
          x -= 4;
        });
      }),
      g = t.g,
      y = HEAD + 14;
    if (!list.length) {
      g.fillStyle = K.okbg;
      rr(g, pad, y, W - pad * 2, 54, 10);
      g.fill();
      g.fillStyle = K.okfg;
      g.font = "600 14px " + FONT;
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("✓ Nenhum alarme ativo", W / 2, y + 27);
      g.textAlign = "left";
      y += 54;
    } else {
      var tw = W - pad * 2;
      g.strokeStyle = K.line;
      rr(g, pad + 0.5, y + 0.5, tw - 1, thH + list.length * rh - 1, 8);
      g.save();
      g.clip();
      g.fillStyle = "#f7f8fb";
      g.fillRect(pad, y, tw, thH);
      var x = pad;
      g.fillStyle = "#344054";
      g.font = "700 11.5px " + FONT;
      g.textBaseline = "middle";
      cols.forEach(function (c) {
        g.fillText(c[0], x + 8, y + thH / 2);
        x += c[1];
      });
      g.strokeStyle = K.line;
      g.beginPath();
      g.moveTo(pad, y + thH - 0.5);
      g.lineTo(pad + tw, y + thH - 0.5);
      g.stroke();
      y += thH;
      list.forEach(function (a) {
        x = pad;
        var s = SEV[a.sev] || SEV.warning;
        g.fillStyle = s[0];
        rr(g, x + 6, y + 5, cols[0][1] - 12, rh - 10, 3);
        g.fill();
        g.fillStyle = s[1];
        g.font = "600 12px " + FONT;
        g.textAlign = "center";
        g.fillText(s[2], x + cols[0][1] / 2, y + rh / 2);
        g.textAlign = "left";
        x += cols[0][1];
        g.fillStyle = K.txt;
        g.font = "12.5px " + FMONO;
        g.fillText(a.id, x + 8, y + rh / 2);
        x += cols[1][1];
        g.fillStyle = "#1d4ed8";
        g.font = "600 12.5px " + FONT;
        g.fillText(fit(g, a.name, cols[2][1] - 14), x + 8, y + rh / 2);
        x += cols[2][1];
        g.fillStyle = K.txt;
        g.font = "12.5px " + FONT;
        g.fillText(a.time || "", x + 8, y + rh / 2);
        x += cols[3][1];
        g.fillStyle = "#344054";
        g.font = "12px " + FMONO;
        g.fillText(fit(g, flatKv(a.locKv), cols[4][1] - 14), x + 8, y + rh / 2);
        g.strokeStyle = "#eef0f4";
        g.beginPath();
        g.moveTo(pad, y + rh - 0.5);
        g.lineTo(pad + tw, y + rh - 0.5);
        g.stroke();
        y += rh;
      });
      g.restore();
      g.strokeStyle = K.line;
      rr(g, pad + 0.5, HEAD + 14.5, tw - 1, thH + list.length * rh - 1, 8);
      g.stroke();
    }
    return t;
  }
  // print genérico no visual da plataforma: blocos = subtítulo (sub), título de quadro (h), texto (text) e tabelas
  // (head + rows de células {s, l = ok/warn/down/na, pill, sev, mono, max}). badge = {s, l} no canto direito do cabeçalho.
  // Usado pelos botões 🖼 da aba 2 e pelo print de licença do e-mail.
  function blocksShot(title, ne, blocks, badge) {
    var pad = 16,
      rh = 28,
      thH = 30,
      g0 = canvas(10, 10).g;
    // fonte da célula; com falha/atenção sai em negrito, e a coluna tem de ser medida nessa mesma fonte (senão o nome corta com …)
    var cellFont = function (c) {
      if ((c.pill && c.l) || c.sev) return "600 12px " + FONT;
      return (c.l === "down" || c.l === "warn" ? "700 " : "") + (c.pill ? "12px " + FONT : c.mono ? "12px " + FMONO : "12.5px " + FONT);
    };
    // largura de cada coluna (maior entre cabeçalho e células, com teto por coluna)
    blocks.forEach(function (b) {
      if (b.t !== "table") return;
      b.hh = b.head ? thH : 0; // tabela sem cabeçalho (campo · valor)
      if (!b.head)
        b.head = (b.rows[0] || []).map(function () {
          return "";
        });
      b.w = b.head.map(function (h, i) {
        g0.font = "700 11.5px " + FONT;
        var w = g0.measureText(h || "").width,
          cap = 420;
        b.rows.forEach(function (r) {
          var c = r[i] || { s: "" };
          if (c.max) cap = c.max;
          g0.font = cellFont(c);
          w = Math.max(w, g0.measureText(c.s || "").width + (c.pill || c.sev ? 16 : 0));
        });
        return Math.min(cap, Math.ceil(w) + 20);
      });
      b.tw = b.w.reduce(function (a, x) {
        return a + x;
      }, 0);
    });
    var W = 560,
      H = HEAD + 10,
      hF = "700 12.5px " + FONT; // título de quadro: pequeno, o destaque é o site
    g0.font = "700 12px " + FONT;
    W = Math.max(W, headW(title, ne, badge && badge.s ? g0.measureText(badge.s).width + 40 : 0));
    blocks.forEach(function (b) {
      if (b.t === "table") {
        W = Math.max(W, b.tw + pad * 2);
        H += b.hh + b.rows.length * rh + 12;
      } else {
        g0.font = b.t === "h" ? hF : (b.t === "sub" ? "700 12.5px " : "12.5px ") + FONT;
        W = Math.max(W, Math.ceil(g0.measureText(b.s).width) + pad * 2 + 10);
        H += b.t === "h" ? 34 : b.t === "sub" ? 26 : 24;
      }
    });
    W = Math.min(W, 1600);
    H += 8;
    var t = frame(W, H, title, ne, function (g, w) {
        if (!badge || !badge.s) return;
        g.font = "700 12px " + FONT;
        var c = pillC(badge.l),
          bw = Math.ceil(g.measureText(badge.s).width) + 22;
        chip(g, w - 18 - bw, 21, badge.s, c[0], c[1], "700 12px " + FONT, 11, 24);
      }),
      g = t.g,
      y = HEAD + 10;
    blocks.forEach(function (b) {
      g.textBaseline = "middle";
      g.textAlign = "left";
      if (b.t === "h") {
        g.fillStyle = K.accent;
        g.fillRect(pad, y + 9, 3, 18);
        g.fillStyle = K.txt;
        g.font = hF;
        g.fillText(b.s, pad + 10, y + 18);
        y += 34;
        return;
      }
      if (b.t === "sub" || b.t === "text") {
        g.fillStyle = b.t === "sub" ? "#344054" : b.l ? pillC(b.l)[1] : K.muted;
        g.font = (b.t === "sub" ? "700 12.5px " : "12.5px ") + FONT;
        g.fillText(fit(g, b.s, W - pad * 2), pad, y + 13);
        y += b.t === "sub" ? 26 : 24;
        return;
      }
      var tw = Math.min(b.tw, W - pad * 2),
        th = b.hh + b.rows.length * rh;
      g.save();
      g.strokeStyle = K.line;
      rr(g, pad + 0.5, y + 0.5, tw - 1, th - 1, 8);
      g.stroke();
      g.clip();
      if (b.hh) {
        g.fillStyle = "#f7f8fb";
        g.fillRect(pad, y, tw, thH);
        var x = pad;
        g.fillStyle = "#344054";
        g.font = "700 11.5px " + FONT;
        b.head.forEach(function (h, i) {
          g.fillText(fit(g, h, b.w[i] - 16), x + 9, y + thH / 2);
          x += b.w[i];
        });
        g.strokeStyle = K.line;
        g.beginPath();
        g.moveTo(pad, y + thH - 0.5);
        g.lineTo(pad + tw, y + thH - 0.5);
        g.stroke();
      }
      var yy = y + b.hh;
      b.rows.forEach(function (r, ri) {
        if (ri % 2) {
          g.fillStyle = "#fbfcfd";
          g.fillRect(pad, yy, tw, rh);
        }
        x = pad;
        b.head.forEach(function (_, i) {
          var c = r[i] || { s: "" },
            cw = b.w[i];
          g.font = cellFont(c);
          if ((c.pill && c.l) || c.sev) {
            var col = c.sev ? [(SEV[c.sev] || SEV.warning)[0], (SEV[c.sev] || SEV.warning)[1]] : pillC(c.l);
            chip(g, x + 7, yy + 5, fit(g, c.s, cw - 30), col[0], col[1], cellFont(c), 8, rh - 10);
          } else {
            g.fillStyle = c.l === "ok" ? K.okfg : c.l === "warn" ? K.wrfg : c.l === "down" ? K.dn : K.txt;
            g.textBaseline = "middle";
            g.fillText(fit(g, c.s, cw - 16), x + 9, yy + rh / 2);
          }
          x += cw;
        });
        g.strokeStyle = "#eef0f4";
        g.beginPath();
        g.moveTo(pad, yy + rh - 0.5);
        g.lineTo(pad + tw, yy + rh - 0.5);
        g.stroke();
        yy += rh;
      });
      g.restore();
      y += th + 12;
    });
    return t;
  }
  // print "Status da Licença" a partir das respostas (LST LICENSECTRL e/ou CHK DATA2LIC), igual ao da aba 2
  function licShot(ne, text) {
    var C = window.SITE_STATUS_CORE;
    if (!C) return null;
    var L = C.licCtrl(text),
      D = C.licCheck(text);
    if (!L && !D) return null;
    return blocksShot("Status da Licença", ne, C.licBlocks(L, D), licBadge(L, D));
  }
  // selo do canto do print de licença: OK / acima da licença / emergência ativa
  function licBadge(L, D) {
    if (L && L.on) return { s: "Emergência ATIVA", l: "warn" };
    if (D && !D.ok) return { s: D.items.length ? D.items.length + " item(ns) acima da licença" : "Fora da licença", l: "down" };
    if (D) return { s: "Licença OK", l: "ok" };
    return null;
  }
  // moldura do print, gravada no próprio PNG (o Outlook não desenha sombra de CSS): borda de 2¼ pt (3 px a 96 dpi)
  // e sombra externa leve com deslocamento inferior direito, como o estilo básico de imagem do Outlook
  var FRAME = { bw: 3, color: "#BFBFBF", dx: 3, dy: 3, blur: 5, shadow: "rgba(0,0,0,0.28)", pad: 9 };
  function framePrint(t) {
    var sc = t.c.width / t.w || 1,
      F = FRAME,
      w = t.w + 2 * F.bw,
      h = t.h + 2 * F.bw,
      W = w + F.pad,
      H = h + F.pad,
      c = document.createElement("canvas");
    c.width = Math.round(W * sc);
    c.height = Math.round(H * sc);
    var g = c.getContext("2d");
    g.scale(sc, sc);
    g.fillStyle = "#fff"; // fundo branco (o e-mail é branco; evita sombra preta em visualizador sem transparência)
    g.fillRect(0, 0, W, H);
    g.save();
    g.shadowColor = F.shadow;
    g.shadowBlur = F.blur * sc;
    g.shadowOffsetX = F.dx * sc;
    g.shadowOffsetY = F.dy * sc;
    g.fillStyle = F.color;
    g.fillRect(0, 0, w, h);
    g.restore();
    g.drawImage(t.c, F.bw, F.bw, t.w, t.h);
    return { c: c, w: W, h: H };
  }
  function setShot(k, t, raw) {
    t = framePrint(t);
    S.shots[k] = { url: t.c.toDataURL("image/png"), w: t.w, h: t.h, canvas: t.c, raw: raw || "" };
    $("dmIm-" + k).innerHTML = '<img alt="" src="' + S.shots[k].url + '" width="' + t.w + '" height="' + t.h + '">';
  }

  // ------------------------------------------------------------ leitura (MAE / TXT de logs / colado)
  function say(id, cls, t) {
    $(id).className = "doc-status" + (cls ? " " + cls : "");
    $(id).textContent = t;
  }
  function filters() {
    var C = window.SITE_STATUS_CORE,
      sS = window.SITE_STATUS && window.SITE_STATUS._t && window.SITE_STATUS._t.S;
    return (sS && sS.filters) || (C && C.DEFAULT_FILTERS) || [];
  }
  // comandos da aba 2 usados nos prints (sem VSWR, RET, GNSS e relógio, que não entram no e-mail)
  var USE = { alm: 1, brd: 1, rru: 1, cell: 1, uloc: 1, nrcell: 1, nrdu: 1, lrru: 1, luloc: 1, uecnt: 1, nrue: 1, lnrdu: 1, almport: 1 };
  // comandos de status usados nos prints (mesma lista da aba 2)
  function statusCmds() {
    var C = window.SITE_STATUS_CORE;
    return C
      ? C.CMDS.filter(function (c) {
          return USE[c.key];
        }).map(function (c) {
          return c.cmd;
        })
      : [];
  }
  // sugestão de texto a partir dos alarmes (GPS, VSWR, enlace…)
  function almHint(list) {
    if (!list.length) return "Sem alarmes ativos.";
    if (
      list.some(function (a) {
        return /gps|gnss|clock reference|satellite/i.test(a.name);
      })
    )
      return "GPS. ";
    return "";
  }
  // print de licença no visual da aba 2 (Status da Licença); sem nada reconhecível, cai no visual do MAE
  function setLic(text) {
    var t = licShot(site() || "SITE", text);
    setShot("lic", t || consoleShot("CHK DATA2LIC:;", site() || "SITE", text, !/RETCODE\s*=\s*[1-9]/.test(text)), text);
  }
  // "⇢ Importar da aba 2": monta o print (k = lic / ue / alm, ou "all" = os três) com o que a aba 2 já leu do mesmo site
  async function fromTab2(k) {
    var SS = window.SITE_STATUS && window.SITE_STATUS._t && window.SITE_STATUS._t.S,
      ne = site();
    await LOGOS_OK;
    if (!SS || !SS.model || !SS.resp) return say("dmMsg", "err", "A aba 2 ainda não leu este site.");
    if (ne && SS.site && SS.site.toUpperCase() !== ne.toUpperCase())
      return say("dmMsg", "err", "A aba 2 está em " + SS.site + ", não em " + ne + ".");
    var feitos = [];
    if (k === "lic" || k === "all") {
      var txt = ["LST LICENSECTRL:FUNCTIONTYPE=eNodeB;", "CHK DATA2LIC:;"]
        .map(function (c) {
          return SS.resp[c] ? String(SS.resp[c].resp || "") : "";
        })
        .filter(Boolean)
        .join("\n\n");
      if (txt) {
        pane("lic").value = txt;
        setLic(txt);
        feitos.push("licença");
      }
    }
    if (k !== "lic") {
      var n = await fromResp(SS.resp, k === "all" ? "" : k);
      if (n) feitos.push(k === "ue" ? "células" : k === "alm" ? "alarmes" : "células e alarmes");
    }
    if (!feitos.length) return say("dmMsg", "err", "A aba 2 ainda não tem esses comandos deste site.");
    say("dmMsg", "ok", "Importado da aba 2: " + feitos.join(", ") + ".");
    redo();
  }
  // resp = { "LST ALMAF:;": {resp}, "DSP CELL:;": {resp}, … } → modelo da aba 2 → prints de células e alarmes
  async function fromResp(resp, only) {
    var C = window.SITE_STATUS_CORE;
    if (!C) throw new Error("núcleo da aba 2 não carregado");
    await LOGOS_OK;
    var m = C.build(resp, { filters: filters() }),
      ne = site() || "SITE",
      ord = { critical: 1, major: 2, minor: 3, warning: 4 };
    var raw = Object.keys(resp)
      .map(function (k) {
        return String(resp[k].resp || "");
      })
      .join("\n\n");
    var got = 0;
    if (only !== "alm" && (m.cmd.cell.st === "ok" || m.cmd.uloc.st === "ok" || m.cmd.nrdu.st === "ok")) {
      setShot("ue", cellsShot(ne, m), raw);
      got++;
    }
    if (only !== "ue" && m.cmd.alm.st === "ok") {
      var list = m.visible.slice().sort(function (a, b) {
        return (ord[a.sev] || 9) - (ord[b.sev] || 9) || String(b.time).localeCompare(String(a.time));
      });
      setShot("alm", alarmShot(ne, list), raw);
      got++;
      var cur = $("dmAlm").value.trim();
      if (!cur || cur === S.almTxt.trim()) {
        S.almTxt = almHint(list);
        $("dmAlm").value = S.almTxt;
      }
    }
    return got;
  }
  // texto colado (uma ou várias respostas MML) → mapa por comando
  function respMap(txt) {
    var out = {},
      cmds = statusCmds().concat(["LST LICENSECTRL:FUNCTIONTYPE=eNodeB;", "CHK DATA2LIC:;"]);
    cmds.forEach(function (c) {
      var b = logBlock(txt, c.replace(/:.*$/, ""));
      if (b) out[c] = { resp: b };
    });
    return out;
  }
  // lê no MAE licença, células, tráfego e alarmes do site e gera os prints
  async function readMae() {
    var M = window.MAE,
      ne = site();
    if (!M) return say("dmMsg", "err", "Painel do MAE não carregado.");
    var st = M.state();
    if (!st.online || !st.logged) return say("dmMsg", "err", "Conecte no MAE na aba 1 primeiro (ou use “Ler do TXT de logs”).");
    if (st.busy || S.busy) return say("dmMsg", "err", "O MAE está ocupado — tente de novo em alguns segundos.");
    if (!ne) return say("dmMsg", "err", "Nenhum site carregado.");
    var hit = (M.neList() || []).filter(function (x) {
      return x.name.toUpperCase() === ne.toUpperCase();
    })[0];
    if (hit) ne = hit.name;
    S.busy = true;
    M.setBusy(true, "E-mail de resposta");
    say("dmMsg", "", "Lendo licença, células e alarmes de " + ne + "…");
    try {
      var r = await M.api("/run", {
        ne: ne,
        cmds: ["LST LICENSECTRL:FUNCTIONTYPE=eNodeB;", "CHK DATA2LIC:;"].concat(statusCmds()),
        stopOnError: false
      });
      if (!Array.isArray(r)) throw new Error("resposta inesperada do helper");
      var resp = {};
      r.forEach(function (x) {
        if (!/^REG NE/.test(x.cmd)) resp[x.cmd] = x;
      });
      var n = 0;
      if (resp["CHK DATA2LIC:;"]) {
        pane("lic").value = [resp["LST LICENSECTRL:FUNCTIONTYPE=eNodeB;"], resp["CHK DATA2LIC:;"]]
          .map(function (x) {
            return x && /RETCODE\s*=\s*0\b/.test(x.resp || "") ? x.resp : "";
          })
          .filter(Boolean)
          .join("\n\n");
        await LOGOS_OK;
        setLic(pane("lic").value || resp["CHK DATA2LIC:;"].resp || "");
        n++;
      }
      n += await fromResp(resp);
      say(
        "dmMsg",
        n === 3 ? "ok" : "err",
        n === 3 ? "Prints atualizados (" + when().slice(11) + ")." : "Só " + n + " de 3 prints saíram — veja a resposta nas caixas."
      );
      redo();
    } catch (e) {
      say("dmMsg", "err", "Falha ao ler: " + e.message);
    } finally {
      S.busy = false;
      M.setBusy(false);
    }
  }
  function pane(k) {
    return host.querySelector('textarea[data-raw="' + k + '"]');
  }
  // blocos de um comando dentro do TXT de logs (todas as partes "To be continued")
  function logBlock(txt, cmd) {
    var t = String(txt || "").replace(/\r/g, ""),
      re = new RegExp("%%(?:/\\*\\d+\\*/)?" + cmd.replace(/\s+/g, "\\s+") + "\\s*:", "ig"),
      m,
      out = [];
    while ((m = re.exec(t))) {
      var a = t.lastIndexOf("+++", m.index),
        e = t.indexOf("---    END", m.index);
      out.push(t.slice(a >= 0 ? a : m.index, e >= 0 ? e + 10 : undefined));
    }
    return out.join("\n\n");
  }
  // lê o TXT de logs (card 4) e gera os prints sem MAE
  async function readLog() {
    var f = S.files.logs;
    if (!f) return say("dmMsg", "err", "Nenhum TXT de logs: gere no card 4 (Coletar também os Logs) ou adicione o arquivo em Anexos.");
    try {
      var txt = await f.blob.text(),
        resp = respMap(txt),
        n = 0;
      if (resp["CHK DATA2LIC:;"]) {
        pane("lic").value =
          (resp["LST LICENSECTRL:FUNCTIONTYPE=eNodeB;"] ? resp["LST LICENSECTRL:FUNCTIONTYPE=eNodeB;"].resp + "\n\n" : "") +
          resp["CHK DATA2LIC:;"].resp;
        await LOGOS_OK;
        setLic(pane("lic").value);
        n++;
      }
      n += await fromResp(resp);
      say(
        "dmMsg",
        n ? "ok" : "err",
        n
          ? "Prints lidos do " + f.name + (S.shots.lic ? "." : " · licença: cole o CHK DATA2LIC:; na caixa ou leia no MAE.")
          : "O TXT não tem DSP CELL / LST ALMAF."
      );
      redo();
    } catch (e) {
      say("dmMsg", "err", "Falha ao ler o TXT: " + e.message);
    }
  }

  // ------------------------------------------------------------ anexos
  var KIND = [
    ["bulk", /^BULKLOAD/i, "BULKLOAD"],
    ["cdd", /^CDD/i, "CDD"],
    ["logs", /_LOGS_|\.txt$/i, "Logs (TXT)"]
  ];
  function setFile(k, blob, name) {
    S.files[k] = { blob: blob, name: name };
    drawAtt();
  }
  // lista de anexos (BULKLOAD, CDD, logs e extras)
  function drawAtt() {
    var h = KIND.map(function (k) {
      var f = S.files[k[0]];
      return f
        ? '<span class="ok">✔ ' + esc(f.name) + '<a data-rm="' + k[0] + '" title="Tirar">✕</a></span>'
        : '<span class="no">' + k[2] + ": pendente</span>";
    }).concat(
      S.extra.map(function (f, i) {
        return '<span class="ok">✔ ' + esc(f.name) + '<a data-rmx="' + i + '" title="Tirar">✕</a></span>';
      })
    );
    $("dmAtt").innerHTML = h.join("");
  }
  // todos os anexos
  function attList() {
    return KIND.map(function (k) {
      return S.files[k[0]];
    })
      .filter(Boolean)
      .concat(S.extra);
  }
  // recebe o TXT de logs coletado no card 4
  async function setLogs(r) {
    var f =
      ((r && r.files) || []).filter(function (x) {
        return /\.txt$/i.test(x.name);
      })[0] || ((r && r.files) || [])[0];
    if (!f || !r.id) return;
    try {
      var res = await fetch(HELPER + "/job/file?id=" + encodeURIComponent(r.id) + "&name=" + encodeURIComponent(f.name));
      if (!res.ok) throw new Error();
      setFile("logs", await res.blob(), f.name);
    } catch (e) {
      say("dmOut", "err", "Não peguei o TXT de logs do helper — adicione o arquivo em Anexos.");
    }
  }

  // ------------------------------------------------------------ corpo do e-mail
  function mention(reg, mail, k) {
    var p = who(reg, mail);
    return '<a href="mailto:' + esc(p.e) + '"' + (k ? ' data-t="@' + k + '"' : "") + ' style="color:#0563c1">@' + esc(p.n) + "</a>";
  }
  // <img> de um print para o corpo do e-mail
  function imgTag(k) {
    var s = S.shots[k];
    return s
      ? '<img data-shot="' + k + '" src="' + s.url + '" width="' + s.w + '" height="' + s.h + '">' // borda e sombra já vêm no PNG (framePrint)
      : '<span data-shot="' + k + '" style="color:#c00">[print ' + k + " pendente]</span>";
  }
  function img(k) {
    return "<p>" + imgTag(k) + "</p>";
  }
  function hiTag() {
    return '<span data-t="saudacao">' + esc($("dmHi").value) + "</span>";
  }
  // comentário/alarme digitado → parágrafos do e-mail
  function almTag() {
    var alm = $("dmAlm").value.trim();
    return (
      '<div data-t="comentario">' +
      (alm
        ? alm
            .split(/\n/)
            .map(function (l) {
              return "<p>" + esc(l) + "</p>";
            })
            .join("")
        : "") +
      "</div>"
    );
  }
  // texto salvo (marcadores) → HTML do e-mail
  function fromTpl(r) {
    var p = r.papel || {};
    return r.tpl
      .replace(/\[\[saudacao\]\]/g, hiTag)
      .replace(/\[\[comentario\]\]/g, almTag)
      .replace(/\[\[@(lic|log|doc|traf)\]\]/g, function (_, k) {
        return p[k] ? mention(r, p[k], k) : "";
      })
      .replace(/\[\[print:(lic|ue|alm)\]\]/g, function (_, k) {
        return imgTag(k);
      });
  }
  // prévia (editada) → texto salvo com marcadores
  function toTpl() {
    var d = document.createElement("div");
    d.innerHTML = $("dmPrev").innerHTML;
    var w =
      d.firstElementChild &&
      d.children.length === 1 &&
      d.firstElementChild.tagName === "DIV" &&
      /font-family/.test(d.firstElementChild.getAttribute("style") || "")
        ? d.firstElementChild
        : d;
    w.querySelectorAll("[data-t]").forEach(function (el) {
      el.replaceWith(document.createTextNode("[[" + el.getAttribute("data-t") + "]]"));
    });
    w.querySelectorAll("[data-shot]").forEach(function (el) {
      el.replaceWith(document.createTextNode("[[print:" + el.getAttribute("data-shot") + "]]"));
    });
    return w.innerHTML;
  }
  // monta a prévia do e-mail da regional (texto padrão salvo ou o modelo, com os prints)
  function body() {
    var r = reg(),
      p = r.papel,
      br = "<p>&nbsp;</p>";
    $("dmPrev").style.cssText = fontCss(r).replace(/;/g, " !important;") + " !important";
    if (r.tpl) return '<div style="' + fontCss(r) + '">' + fromTpl(r) + "</div>";
    return (
      '<div style="' +
      fontCss(r) +
      '">' +
      "<p>" +
      hiTag() +
      ",</p>" +
      br +
      "<p>" +
      mention(r, p.lic, "lic") +
      " , licença executada sem pendência:</p>" +
      img("lic") +
      br +
      "<p>" +
      mention(r, p.log, "log") +
      " , anexo o log.</p>" +
      br +
      "<p>" +
      mention(r, p.doc, "doc") +
      " , anexo CDD e Bulkload.</p>" +
      br +
      "<p>" +
      mention(r, p.traf, "traf") +
      " , segue print com tráfego:</p>" +
      img("ue") +
      br +
      "<p><b>Alarme:</b></p>" +
      img("alm") +
      almTag() +
      "</div>"
    );
  }
  function redo() {
    $("dmPrev").innerHTML = body();
  }
  // HTML final do e-mail (a prévia editada + imagens atuais)
  function finalHtml() {
    // prévia (editada) com as imagens atuais
    var d = document.createElement("div");
    d.innerHTML = $("dmPrev").innerHTML;
    d.querySelectorAll("img[data-shot]").forEach(function (im) {
      var s = S.shots[im.getAttribute("data-shot")];
      if (s) im.src = s.url;
      im.style.border = ""; // a moldura agora vem no PNG (framePrint); tira a borda CSS de prévias antigas
    });
    d.querySelectorAll("[data-t]").forEach(function (el) {
      el.removeAttribute("data-t");
    });
    return d.innerHTML;
  }
  function plain(html) {
    var d = document.createElement("div");
    d.innerHTML = html.replace(/<\/p>/g, "</p>\n");
    return d.textContent.replace(/\n{3,}/g, "\n\n").trim();
  }

  // copia o e-mail em HTML para colar na resposta do Outlook
  async function copyMail() {
    var html = finalHtml(),
      doc = "<html><body>" + html + "</body></html>";
    try {
      if (!window.ClipboardItem || !navigator.clipboard) throw new Error("x");
      await navigator.clipboard.write([
        new ClipboardItem({
          "text/html": new Blob([doc], { type: "text/html" }),
          "text/plain": new Blob([plain(html)], { type: "text/plain" })
        })
      ]);
    } catch (e) {
      // fallback: seleciona a prévia e copia
      var sel = window.getSelection(),
        rg = document.createRange();
      rg.selectNodeContents($("dmPrev"));
      sel.removeAllRanges();
      sel.addRange(rg);
      var ok = document.execCommand("copy");
      sel.removeAllRanges();
      if (!ok) return say("dmOut", "err", "O navegador bloqueou a cópia. Selecione a prévia e use Ctrl+C.");
    }
    var miss = KIND.filter(function (k) {
      return !S.files[k[0]];
    }).map(function (k) {
      return k[2];
    });
    say(
      "dmOut",
      "ok",
      "Copiado. No Outlook: Responder a todos → Ctrl+V. Anexe: " +
        (attList()
          .map(function (f) {
            return f.name;
          })
          .join(", ") || "—") +
        (miss.length ? " · pendente: " + miss.join(", ") : "") +
        ". Se um print não aparecer ao colar, use “Copiar imagem” no quadro dele."
    );
  }
  // copia um print como imagem
  async function copyImg(k) {
    var s = S.shots[k];
    if (!s) return say("dmMsg", "err", "Este print ainda não existe.");
    try {
      var b = await new Promise(function (r) {
        s.canvas.toBlob(r, "image/png");
      });
      await navigator.clipboard.write([new ClipboardItem({ "image/png": b })]);
      say("dmMsg", "ok", "Imagem copiada — cole no e-mail (Ctrl+V).");
    } catch (e) {
      say("dmMsg", "err", "O navegador não deixou copiar a imagem (abra pela página publicada, https).");
    }
  }

  // baixa um arquivo
  function dl(blob, name) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 4000);
  }
  // baixa os 3 anexos (CDD, BULKLOAD, Logs) + extras; faltando algum, oferece gerar pelo card 4
  async function dlAtt() {
    var order = ["cdd", "bulk", "logs"],
      miss = order.filter(function (k) {
        return !S.files[k];
      });
    if (miss.length) {
      var nm = miss.map(function (k) {
        return KIND.filter(function (x) {
          return x[0] === k;
        })[0][2];
      });
      if (
        confirm(
          "Ainda não tenho: " +
            nm.join(", ") +
            ".\n\nGerar agora pelo card 4 (BULKLOAD + CDD" +
            (miss.indexOf("logs") >= 0 ? " + coleta dos Logs no MAE" : "") +
            ")? Os arquivos baixam ao terminar."
        )
      ) {
        if ($("docLogs")) $("docLogs").checked = miss.indexOf("logs") >= 0;
        if ($("docGenerate")) $("docGenerate").click();
        return say("dmOut", "", "Gerando pelo card 4 — CDD e BULKLOAD baixam agora; o TXT de Logs baixa quando a coleta terminar.");
      }
    }
    var l = order
      .map(function (k) {
        return S.files[k];
      })
      .filter(Boolean)
      .concat(S.extra);
    if (!l.length) return say("dmOut", "err", "Nenhum anexo ainda.");
    for (var i = 0; i < l.length; i++) {
      dl(l[i].blob, l[i].name);
      await new Promise(function (r) {
        setTimeout(r, 500);
      });
    }
    say(
      "dmOut",
      "ok",
      "Baixados: " +
        l
          .map(function (f) {
            return f.name;
          })
          .join(", ") +
        ". Arraste para a resposta no Outlook."
    );
  }
  // copia um texto (Para, Cc, assunto) e avisa
  function copyTxt(t, what) {
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(
      function () {
        say("dmOut", "ok", what + " copiado.");
      },
      function () {
        prompt("Copie (Ctrl+C):", t);
      }
    );
  }

  // ------------------------------------------------------------ regionais: editar, salvar, compartilhar
  function parseAddr(t) {
    var out = [],
      seen = {},
      re = /([^;<>\n,]*?)\s*<\s*([^<>\s]+@[^<>\s]+)\s*>|([^\s;<>,]+@[^\s;<>,]+)/g,
      m;
    while ((m = re.exec(String(t || "")))) {
      var e = (m[2] || m[3] || "").trim().toLowerCase(),
        n = (m[1] || "").replace(/^["'\s]+|["'\s]+$/g, "").trim();
      if (!e || seen[e]) continue;
      seen[e] = 1;
      out.push(P(n || e.split("@")[0], e));
    }
    return out;
  }
  // destinatários um por linha (para o editor)
  function addrLines(l) {
    return (l || [])
      .map(function (p) {
        return p.n + " <" + p.e + ">";
      })
      .join("\n");
  }
  var ED = { id: null };
  // seletor de quem faz cada papel (quem recebe o "Olá", quem assina…)
  function papelSel(k, list, cur) {
    return (
      '<select data-papel="' +
      k +
      '"><option value="">— ninguém —</option>' +
      list
        .map(function (p) {
          return '<option value="' + esc(p.e) + '"' + (p.e === cur ? " selected" : "") + ">" + esc(p.n) + "</option>";
        })
        .join("") +
      "</select>"
    );
  }
  // seletores de papéis com as pessoas da regional
  function drawPapeis(papel) {
    var list = parseAddr($("dmEdTo").value + "\n" + $("dmEdCc").value);
    $("dmEdPap").innerHTML = PAPEIS.map(function (x) {
      return "<div><label>Marcado em: " + x[1] + "</label>" + papelSel(x[0], list, (papel || {})[x[0]]) + "</div>";
    }).join("");
  }
  // papéis escolhidos no editor
  function curPapel() {
    var o = {};
    $("dmEdPap")
      .querySelectorAll("[data-papel]")
      .forEach(function (s) {
        o[s.getAttribute("data-papel")] = s.value;
      });
    return o;
  }
  // abre o editor de regional (nova ou a atual)
  function openEd(novo) {
    var r = novo ? { nome: "", to: [], cc: [], papel: {}, fonte: "Aptos", tam: 11 } : reg();
    ED.id = novo ? null : $("dmReg").value;
    var ed = $("dmEd");
    ed.hidden = false;
    ed.innerHTML =
      "<b>" +
      (novo ? "Nova regional" : "Editar regional · " + esc(r.nome)) +
      "</b>" +
      '<div class="g"><div><label for="dmEdNome">Nome da regional</label><input id="dmEdNome" value="' +
      esc(r.nome) +
      '" placeholder="Ex.: Nordeste"></div>' +
      '<div><label for="dmEdFonte">Fonte do e-mail</label><select id="dmEdFonte">' +
      FONTES.map(function (f) {
        return "<option" + (f === (r.fonte || "Aptos") ? " selected" : "") + ">" + f + "</option>";
      }).join("") +
      "</select></div>" +
      '<div><label for="dmEdTam">Tamanho da letra</label><select id="dmEdTam">' +
      TAMS.map(function (n) {
        return '<option value="' + n + '"' + (n === (+r.tam || 11) ? " selected" : "") + ">" + n + "</option>";
      }).join("") +
      "</select></div></div>" +
      '<label for="dmEdTo">Para — um por linha (Nome &lt;e-mail&gt;). Dá para colar direto do Outlook.</label><textarea id="dmEdTo">' +
      esc(addrLines(r.to)) +
      "</textarea>" +
      '<label for="dmEdCc">Cc — um por linha</label><textarea id="dmEdCc">' +
      esc(addrLines(r.cc)) +
      "</textarea>" +
      '<div class="g" id="dmEdPap"></div>' +
      '<div class="dm-act"><button class="primary" type="button" id="dmEdSave">💾 Salvar regional</button>' +
      (novo ? "" : '<button class="ghost danger" type="button" id="dmEdDel">Excluir regional</button>') +
      '<button class="ghost" type="button" id="dmEdCancel">Cancelar</button></div>';
    drawPapeis(r.papel);
    $("dmEdTo").addEventListener("input", function () {
      drawPapeis(curPapel());
    });
    $("dmEdCc").addEventListener("input", function () {
      drawPapeis(curPapel());
    });
    $("dmEdNome").focus();
  }
  // fecha o editor de regional
  function closeEd() {
    var ed = $("dmEd");
    if (ed) {
      ed.hidden = true;
      ed.innerHTML = "";
    }
    ED.id = null;
  }
  // nome → id da regional (SUL, NORDESTE_1…)
  function slug(n) {
    return (
      String(n)
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "_")
        .replace(/^_|_$/g, "")
        .slice(0, 30) || "REG"
    );
  }
  // salva a regional editada (neste PC e na planilha)
  function saveEd() {
    var nome = $("dmEdNome").value.trim(),
      to = parseAddr($("dmEdTo").value),
      cc = parseAddr($("dmEdCc").value);
    if (!nome) return say("dmOut", "err", "Dê um nome para a regional.");
    if (!to.length) return say("dmOut", "err", "Coloque pelo menos um e-mail no Para.");
    var id = ED.id;
    if (!id) {
      id = slug(nome);
      var b = id,
        i = 2;
      while (REGS[id]) id = b + "_" + i++;
    }
    var old = REGS[id] || {};
    REGS[id] = { nome: nome, to: to, cc: cc, papel: curPapel(), fonte: $("dmEdFonte").value, tam: +$("dmEdTam").value, tpl: old.tpl || "" };
    if (!REGS[id].tpl) delete REGS[id].tpl;
    cfg.reg = id;
    saveCfg();
    fillRegs();
    $("dmReg").value = id;
    closeEd();
    drawRcp();
    redo();
    storeRegs("Regional " + nome + " salva.");
  }
  // apaga a regional (precisa sobrar pelo menos uma)
  function delReg() {
    var id = ED.id;
    if (!id || !REGS[id]) return;
    if (Object.keys(REGS).length < 2) return say("dmOut", "err", "Precisa ficar pelo menos uma regional.");
    if (!confirm("Excluir a regional " + REGS[id].nome + "? Some para todos que usam a ferramenta.")) return;
    var nome = REGS[id].nome;
    delete REGS[id];
    closeEd();
    fillRegs();
    cfg.reg = $("dmReg").value;
    saveCfg();
    drawRcp();
    redo();
    storeRegs("Regional " + nome + " excluída.");
  }
  // salva o texto da prévia como padrão da regional
  function saveTpl() {
    var id = $("dmReg").value,
      r = REGS[id];
    if (!r) return;
    if (
      !confirm(
        "Salvar o texto da prévia como padrão da regional " +
          r.nome +
          "?\n\nOs próximos e-mails desta regional saem com este texto (prints, pessoas marcadas, saudação e comentário do alarme continuam entrando sozinhos)."
      )
    )
      return;
    r.tpl = toTpl();
    redo();
    storeRegs("Texto padrão da regional " + r.nome + " salvo.");
  }
  // volta a regional para o texto modelo
  function resetTpl() {
    var id = $("dmReg").value,
      r = REGS[id];
    if (!r) return;
    if (!r.tpl) {
      redo();
      return say("dmOut", "ok", "Esta regional já usa o texto original.");
    }
    if (!confirm("Voltar ao texto original da ferramenta na regional " + r.nome + "? O texto salvo é apagado para todos.")) return;
    delete r.tpl;
    redo();
    storeRegs("Regional " + r.nome + " voltou ao texto original.");
  }
  function hUrl() {
    return window.TB_HIST_URL || "";
  }
  // usuário do MAE (vai junto no "alterado por")
  function me() {
    try {
      return (window.MAE && window.MAE.state().user) || "";
    } catch (e) {
      return "";
    }
  }
  // estado do compartilhamento das regionais (planilha)
  function drawSh() {
    var el = $("dmSh");
    if (!el) return;
    el.className = "dm-sh" + (SH.st === "old" || SH.st === "err" ? " warn" : "");
    el.textContent = SH.busy
      ? "Salvando na planilha…"
      : SH.st === "ok"
        ? "✓ Regionais compartilhadas: valem para todos que usam a ferramenta" +
          (SH.at ? " · última alteração " + new Date(SH.at).toLocaleString("pt-BR") : "")
        : SH.st === "old"
          ? "⚠ O Apps Script do histórico ainda não guarda as regionais — por enquanto valem só neste navegador (veja o README, MailRegionais.gs)."
          : SH.st === "err"
            ? "⚠ Sem conexão com a planilha — as regionais ficaram salvas neste navegador e sobem na próxima gravação."
            : "";
  }
  // salva as regionais neste PC e envia para a planilha
  function storeRegs(msg) {
    try {
      localStorage.setItem(LS_REGS, JSON.stringify(REGS));
    } catch (e) {}
    say("dmOut", "ok", msg + (SH.st === "old" ? " (só neste navegador)" : ""));
    var u = hUrl();
    if (!u || SH.st === "old") return drawSh();
    SH.busy = true;
    drawSh();
    fetch(u, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ a: "mail_reg", by: me(), regs: REGS })
    })
      .then(function (r) {
        return r.json();
      })
      .then(function (d) {
        SH.busy = false;
        if (!d || !d.ok || !d.regs) {
          SH.st = "old";
          return drawSh();
        }
        SH.st = "ok";
        SH.at = d.at || "";
        drawSh();
      })
      .catch(function () {
        SH.busy = false;
        SH.st = "err";
        drawSh();
      });
  }
  // baixa as regionais da planilha (aba mail_regionais)
  function pullRegs() {
    var u = hUrl();
    if (!u) return;
    fetch(u + "?a=mail_reg&t=" + Date.now(), { cache: "no-store" })
      .then(function (r) {
        return r.json();
      })
      .then(function (d) {
        if (!d || !d.ok || !d.regs) {
          SH.st = "old";
          return drawSh();
        }
        SH.st = "ok";
        SH.at = d.at || "";
        if (!Object.keys(d.regs).length) return storeRegs("Regionais enviadas para a planilha."); // planilha nova: sobe as deste navegador
        if (!$("dmEd").hidden) return drawSh(); // não atrapalha quem está editando
        REGS = d.regs;
        try {
          localStorage.setItem(LS_REGS, JSON.stringify(REGS));
        } catch (e) {}
        fillRegs();
        drawRcp();
        redo();
        drawSh();
      })
      .catch(function () {
        SH.st = "err";
        drawSh();
      });
  }

  // ------------------------------------------------------------ eventos
  host.addEventListener("click", function (e) {
    var t = e.target,
      id = t.id;
    if (id === "dmRead") return readMae();
    if (id === "dmFromLog") return readLog();
    if (id === "dmCopy") return copyMail();
    if (id === "dmDlAtt") return dlAtt();
    if (id === "dmRedo") return redo();
    if (id === "dmEdit") return openEd(false);
    if (id === "dmNew") return openEd(true);
    if (id === "dmEdSave") return saveEd();
    if (id === "dmEdDel") return delReg();
    if (id === "dmEdCancel") return closeEd();
    if (id === "dmSaveTpl") return saveTpl();
    if (id === "dmResetTpl") return resetTpl();
    if (id === "dmCpTo") return copyTxt(addrTxt(reg().to), "Para");
    if (id === "dmCpCc") return copyTxt(addrTxt(reg().cc), "Cc");
    if (t.getAttribute("data-cpimg")) return copyImg(t.getAttribute("data-cpimg"));
    if (t.getAttribute("data-tab2")) return fromTab2(t.getAttribute("data-tab2"));
    if (t.getAttribute("data-rm")) {
      delete S.files[t.getAttribute("data-rm")];
      return drawAtt();
    }
    if (t.getAttribute("data-rmx")) {
      S.extra.splice(+t.getAttribute("data-rmx"), 1);
      return drawAtt();
    }
  });
  host.addEventListener("change", function (e) {
    var t = e.target;
    if (t.id === "dmReg") {
      cfg.reg = t.value;
      saveCfg();
      closeEd();
      drawRcp();
      redo();
    }
    if (t.id === "dmHi") redo();
    if (t.id === "dmAlm") redo();
    if (t.getAttribute("data-raw") && t.value.trim()) {
      var k = t.getAttribute("data-raw");
      if (window.TB_MANUAL) window.TB_MANUAL.keep(t.value); // guarda na coleta do site (histórico)
      if (k === "lic") {
        setLic(t.value);
        redo();
      } else
        fromResp(respMap(t.value)).then(function (n) {
          say(
            "dmMsg",
            n ? "ok" : "err",
            n ? "Print refeito com o texto colado." : "Cole as respostas de DSP CELL / DSP CELLUECNT (células) ou LST ALMAF (alarmes)."
          );
          redo();
        });
    }
    if (t.id === "dmAdd") {
      Array.prototype.forEach.call(t.files, function (f) {
        var k = KIND.filter(function (x) {
          return x[1].test(f.name);
        })[0];
        if (k && !S.files[k[0]]) S.files[k[0]] = { blob: f, name: f.name };
        else S.extra.push({ blob: f, name: f.name });
      });
      t.value = "";
      drawAtt();
    }
  });
  // site novo carregado → zera prints e anexos do site anterior
  function onSite() {
    var s = loadedNe();
    if (!s || s === S.site) return;
    var first = !S.site;
    S.site = s;
    if (first) return;
    S.files = {};
    S.extra = [];
    S.shots = {};
    S.almTxt = "";
    $("dmAlm").value = "";
    ["lic", "ue", "alm"].forEach(function (k) {
      $("dmIm-" + k).innerHTML = '<div class="e">sem print</div>';
      pane(k).value = "";
    });
    drawAtt();
    redo();
  }
  if ($("neLbl") && window.MutationObserver)
    new MutationObserver(function () {
      setTimeout(onSite, 200);
    }).observe($("neLbl"), { childList: true, characterData: true, subtree: true });
  S.site = loadedNe();
  drawRcp();
  drawAtt();
  redo();
  setTimeout(pullRegs, 1500);

  window.DOC_MAIL = {
    setFile: setFile,
    setLogs: setLogs,
    regionais: function () {
      return REGS;
    },
    blocksShot: blocksShot,
    framePrint: framePrint, // borda 2¼ pt + sombra leve: a aba 2 usa no "Copiar imagem"
    logoReady: function () {
      return LOGOS_OK;
    },
    _t: {
      S: S,
      consoleShot: consoleShot,
      framePrint: framePrint,
      cellsShot: cellsShot,
      alarmShot: alarmShot,
      logBlock: logBlock,
      respMap: respMap,
      fromResp: fromResp,
      body: body,
      toTpl: toTpl,
      parseAddr: parseAddr
    }
  };
})();
