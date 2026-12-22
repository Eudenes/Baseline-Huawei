/* mae_bridge.js — painel "Executar no MAE" da aba Entrada do Baseline Huawei.
   Incluído no index.html com <script src="js/mae_bridge.js"></script> (antes de </body>).
   Precisa do tools/mml_helper_v2.py rodando no PC (http://127.0.0.1:8765).
   Liga-se direto aos elementos da aba Entrada:
     Rodada 1: comandos #uniCmds · respostas #uniIn · processar #uniGo
     Rodada 2: comandos #cmdsRound2 · respostas #in2 · processar #btn2
   A senha vai só para o helper (memória do processo); aqui só o usuário fica no localStorage. */
(function () {
  "use strict";
  var CFG = {
    helper: "http://127.0.0.1:8765",
    batch: 1, // comandos por chamada /run: 1 = mede o tempo de cada comando (localhost, custo desprezível) e o "Parar" responde na hora
    neTypes: /BTS3900|BTS5900|DBS|NODEB|GNODEB/i,
    poll: 10000,
    minVersion: 2.1, // helper mais antigo = lento (espera 1,5 s por comando)
    latest: 3.8, // versão do helper publicada em tools/ (suba junto com VERSION do mml_helper_v2.py)
    installer: "tools/Instalar_Helper_MML.bat"
  };
  var WRITE_RE = /^\s*(ADD|MOD|RMV|SET|ACT|DLD|RST|BLK|UBL|STR|STP)\s/i;
  var $ = function (id) {
    return document.getElementById(id);
  };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  };
  var autoNe = false,
    neList = [],
    abort = false,
    busy = false,
    busyWho = "",
    maes = [], // gerências MAE do helper 3.7+ [{name, addr, logged, error, ne}] (sites novos estão no MAE 50.9)
    busySince = 0, // quando o painel ficou ocupado (para mostrar há quanto tempo e achar trava)
    inflight = 0, // chamadas ao helper em andamento
    lastApi = 0, // fim da última chamada ao helper
    goRunning = false, // a leitura Rodada 1+2 desta aba está rodando (o Parar interrompe ela)
    online = false,
    logged = false,
    logLines = [],
    transcript = [];

  if (!$("pane-in") || !$("uniCmds") || !$("uniIn") || !$("uniGo")) {
    console.warn("[MAE] aba Entrada não encontrada");
    return;
  }

  // ---------- estilo (usa as variáveis de cor do Baseline) ----------
  var st = document.createElement("style");
  st.textContent =
    "#maeBox{margin-bottom:20px}" +
    "#maeBox .mae-st{font-size:13px;font-weight:400;color:var(--text-muted)}" +
    "#maeDot{width:10px;height:10px;border-radius:50%;background:var(--c-faint);display:inline-block;align-self:center}" +
    "#maeDot.on{background:var(--success)}#maeDot.off{background:var(--accent)}" +
    "#maeBox input[type=text],#maeBox input[type=password]{font-family:var(--font);font-size:13.5px;padding:8px 10px;border:1px solid var(--border);border-radius:6px;background:var(--surface);color:var(--text)}" +
    "#maeBox input:disabled{background:var(--surface-alt);opacity:.7}" +
    "#maeBox label.chk{font-size:13px;color:var(--text-muted);display:flex;gap:5px;align-items:center}" +
    "#maeSite{min-width:300px;font-family:Consolas,'Courier New',monospace!important}" +
    "#maeLog{margin:10px 0 0;background:var(--mono-bg);border:1px solid var(--mono-border);color:#c9d1d9;font:12.5px/1.45 Consolas,'Courier New',monospace;border-radius:6px;padding:8px 12px;max-height:220px;overflow:auto;white-space:pre-wrap;display:none}" +
    "#maeLog .ok{color:#3fb950}#maeLog .er{color:#f85149}#maeLog .in{color:#79c0ff}" +
    "#maeInfo{font-size:13px;color:var(--text-muted)}" +
    "#maeBox .mae-note{font-size:13px;color:var(--text-muted);margin:8px 0 0}" +
    "#maeOld{color:var(--warning)!important;background:var(--warning-bg);padding:6px 10px;border-radius:6px}#maeOld a{color:inherit;font-weight:600;cursor:pointer}" +
    "#maeBox a.mae-btn{display:inline-block;font-family:'Segoe UI',Arial,sans-serif;font-weight:600;font-size:13.5px;border-radius:6px;padding:9px 16px;border:1px solid var(--border);color:var(--text);text-decoration:none;cursor:pointer}" +
    "#maeBox.mae-off{padding-top:10px;padding-bottom:10px}#maeBox.mae-off>.instr,#maeBox.mae-off>.row{display:none}" +
    "#maeBox.mae-off .step-head{margin-bottom:4px}#maeBox.mae-off #maeHelp{display:flex;align-items:center;gap:8px 16px;flex-wrap:wrap}" +
    "#maeBox.mae-off #maeHelp .row{margin:0}#maeBox.mae-off #maeHelp .mae-note{margin:0;flex:1 1 420px}" +
    "#maeBox a.mae-btn:hover{border-color:var(--accent);color:var(--accent)}";
  document.head.appendChild(st);

  // ---------- painel ----------
  var box = document.createElement("section");
  box.className = "step";
  box.id = "maeBox";
  box.innerHTML =
    '<div class="step-head"><span id="maeDot"></span><h2>Executar no MAE</h2><span class="mae-st" id="maeSt">verificando helper…</span></div>' +
    '<p class="instr">Roda a <strong>Rodada 1</strong> e a <strong>Rodada 2</strong> direto no site escolhido, um comando por vez, e já cola e processa as respostas abaixo.</p>' +
    '<div class="row">' +
    '<input class="u-w-150" type="text" id="maeUser" placeholder="Usuário MAE" autocomplete="username">' +
    '<input class="u-w-170" type="password" id="maePwd" placeholder="Senha" autocomplete="current-password">' +
    '<button class="primary" type="button" id="maeLogin">Conectar</button>' +
    '<button class="ghost" type="button" id="maeLogout">Sair</button>' +
    "</div>" +
    // outra gerência com usuário/senha próprios (helper 3.8): aparece depois do login quando há 2+ gerências
    '<div class="row" id="maeOtherRow" hidden>' +
    '<span class="u-fs-12 muted">Outra gerência (senha/perfil diferente):</span>' +
    '<select id="maeOtherSel"></select>' +
    '<input class="u-w-150" type="text" id="maeOtherUser" placeholder="Usuário" autocomplete="off">' +
    '<input class="u-w-170" type="password" id="maeOtherPwd" placeholder="Senha" autocomplete="new-password">' +
    '<button class="ghost" type="button" id="maeOtherGo">Entrar nesta</button>' +
    "</div>" +
    '<div class="row">' +
    '<input type="text" id="maeSite" list="maeNeList" placeholder="Buscar site (ex.: SR-TJMO01)" autocomplete="off" spellcheck="false" disabled>' +
    '<datalist id="maeNeList"></datalist>' +
    '<label class="chk"><input type="checkbox" id="maeAllTypes"> todos os tipos de NE</label>' +
    '<button class="ghost" type="button" id="maeReload" disabled>Atualizar lista</button>' +
    '<span id="maeInfo"></span>' +
    "</div>" +
    '<div class="row">' +
    '<button class="primary" type="button" id="maeGo" disabled>▶ Confirmar: Rodada 1 + Rodada 2</button>' +
    '<button class="ghost" type="button" id="maeOnly1" disabled>Só Rodada 1</button>' +
    '<button class="ghost" type="button" id="maeStop" disabled>Parar</button>' +
    '<button class="ghost" type="button" id="maeExport" disabled>Exportar log (.txt)</button>' +
    "</div>" +
    '<div id="maeHelp" hidden><div class="row">' +
    '<button class="ghost" type="button" id="maeStart">Iniciar helper</button>' +
    '<a class="ghost mae-btn" id="maeInstall" download="Instalar_Helper_MML.bat">Instalar neste PC (1ª vez)</a>' +
    '</div><p class="mae-note">Opcional: sem ele, copie os comandos abaixo, rode no MAE e cole as respostas. <b>1ª vez neste PC:</b> clique em <b>Instalar</b>, abra o arquivo e aguarde o “PRONTO”. ' +
    "<b>Já instalou:</b> clique em <b>Iniciar helper</b> e marque “sempre permitir”.</p></div>" +
    '<p class="mae-note" id="maeOld" hidden><span id="maeOldTxt">⚠ Há uma versão nova do helper.</span> <a id="maeInstall2" download="Instalar_Helper_MML.bat">⬇ Atualizar helper</a> → abra o arquivo baixado e aguarde o “PRONTO” (ele para o helper antigo, instala o novo e liga de novo sozinho).</p>' +
    '<div id="maeLog" aria-live="polite"></div>';
  var pane = $("pane-in");
  pane.insertBefore(box, pane.firstChild);

  // ---------- utilidades ----------
  function now() {
    return new Date().toLocaleTimeString();
  }
  // escreve uma linha com hora no log da aba 1 (e guarda para o Exportar log)
  function log(msg, cls) {
    var el = $("maeLog");
    el.style.display = "block";
    var d = document.createElement("div");
    if (cls) d.className = cls;
    d.textContent = "[" + now() + "] " + msg;
    el.appendChild(d);
    el.scrollTop = el.scrollHeight;
    logLines.push("[" + now() + "] " + msg);
    $("maeExport").disabled = false;
  }
  // lista de comandos de uma caixa <pre>: uma por linha, sem linhas vazias nem comentários //
  function cmdsFrom(id) {
    var el = $(id);
    if (!el) return [];
    return (el.textContent || "")
      .split(/\r?\n/)
      .map(function (s) {
        return s.trim();
      })
      .filter(function (s) {
        return s && s.indexOf("//") !== 0;
      });
  }
  // O MAE pela NBI ecoa "%%CMD;%%"; o cliente MML ecoa "%%/*n*/CMD;%%" — formato que a Rodada 2 do
  // Baseline exige para separar as respostas. Acrescenta o "/*n*/" quando faltar (não altera o resto).
  var serial = 0;
  function withSerial(resp) {
    return String(resp || "").replace(/%%(?!\/\*\d+\*\/)([^%\r\n]+)%%/g, function (_, c) {
      return "%%/*" + ++serial + "*/" + c + "%%";
    });
  }
  var sleep = function (ms) {
    return new Promise(function (r) {
      setTimeout(r, ms);
    });
  };

  // chama o helper local (GET sem body, POST com JSON); helper fora do ar → marca offline e lança erro
  function api(path, body) {
    var opt = body === undefined ? {} : { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) };
    inflight++;
    var done = function () {
      inflight = Math.max(0, inflight - 1);
      lastApi = Date.now();
    };
    return fetch(CFG.helper + path, opt)
      .finally(done)
      .then(
        function (r) {
          return r.json();
        },
        function () {
          online = false;
          refresh();
          throw new Error("helper offline (" + CFG.helper + ")");
        }
      )
      .then(function (j) {
        if (j && j.error) throw new Error(j.error);
        return j;
      });
  }

  var helperVersion = null;
  // atualiza a tela do painel: bolinha de status, versão do helper, aviso de helper antigo e botões habilitados
  function refresh(userTxt) {
    var old = online && helperVersion !== null && helperVersion < CFG.latest;
    $("maeOld").hidden = !old;
    if (old)
      $("maeOldTxt").textContent =
        helperVersion < CFG.minVersion
          ? "⚠ O helper deste PC (v" + helperVersion + ") é antigo e mais lento."
          : "⚠ Há um helper novo (v" +
            CFG.latest +
            "; este PC tem v" +
            helperVersion +
            ") com funções novas (ex.: janela “Escolher pasta” no BKP).";
    var dot = $("maeDot");
    dot.className = online ? (logged ? "on" : "") : "off";
    $("maeSt").textContent = !online
      ? "helper offline"
      : logged
        ? "conectado como " + (userTxt || $("maeUser").value || "")
        : "helper OK · não conectado";
    if (online && helperVersion !== null)
      $("maeSt").textContent += " · helper v" + helperVersion + (helperVersion < CFG.latest ? " (nova: v" + CFG.latest + ")" : "");
    // gerências (helper 3.7+): em qual o login entrou e quantos sites cada uma tem
    if (online && maes.length > 1)
      $("maeSt").textContent +=
        " · " +
        maes
          .map(function (m) {
            return m.name + (m.logged ? " ✓" + (m.ne ? " (" + m.ne + ")" : "") : logged ? " ✖" : "");
          })
          .join(" · ");
    // quem está usando o painel (v8.18): sem isso o "ocupado" não dizia quem — e um ocupado preso sem chamada ao helper há
    // mais de 2 min é trava (a tarefa terminou sem liberar): o Parar libera
    if (busy) {
      var secs = busySince ? Math.round((Date.now() - busySince) / 1000) : 0,
        stuck = !inflight && lastApi && Date.now() - Math.max(lastApi, busySince) > 120000;
      $("maeSt").textContent +=
        " · ⏳ ocupado: " +
        (busyWho || "outra tarefa") +
        " (há " +
        (secs < 90 ? secs + " s" : Math.round(secs / 60) + " min") +
        ")" +
        (stuck ? " — parece travado: clique em Parar para liberar" : "");
    }
    $("maeHelp").hidden = online;
    // sem o helper nada do painel funciona: mostra só o que dá para fazer (ligar/instalar), numa faixa compacta
    box.classList.toggle("mae-off", !online);
    $("maeLogin").disabled = !online || busy;
    $("maeLogout").disabled = !online || !logged || busy;
    ["maeSite", "maeReload", "maeGo", "maeOnly1"].forEach(function (i) {
      $(i).disabled = !online || !logged || busy;
    });
    $("maeAllTypes").disabled = busy;
    // linha "Outra gerência": só com 2+ gerências e depois do login; já vem na 1ª que falhou
    var multi = online && logged && maes.length > 1 && helperVersion >= 3.8;
    $("maeOtherRow").hidden = !multi;
    if (multi) {
      var sel = $("maeOtherSel"),
        cur = sel.value,
        opts = maes
          .map(function (m) {
            return '<option value="' + esc(m.name) + '">' + esc(m.name + (m.logged ? " ✓ " + (m.user || "") : " ✖")) + "</option>";
          })
          .join("");
      if (sel.innerHTML !== opts) {
        sel.innerHTML = opts;
        var bad = maes.filter(function (m) {
          return !m.logged;
        })[0];
        sel.value = cur && !bad ? cur : bad ? bad.name : maes[maes.length - 1].name;
      }
      $("maeOtherGo").disabled = busy;
    }
    $("maeStop").disabled = !busy;
    lockButtons();
  }

  // ---------- MAE ocupado: trava só os botões que mandam comando para o MAE (as abas continuam navegáveis) ----------
  // Os botões ganham a classe .mae-locked (+ aviso no mouse) e o clique é barrado; não mexe no .disabled de cada aba.
  var LOCK_IDS = ["r4ReadMae", "r4TxReadMae", "lsRun", "swStatus"];
  var OWN_IDS = ["maeLogin", "maeLogout", "maeSite", "maeReload", "maeGo", "maeOnly1"];
  // texto da dica dos botões bloqueados enquanto o MAE executa outra tarefa
  function busyWhy() {
    return (
      "Bloqueado: o MAE está executando " +
      (busyWho || "outro comando") +
      ". Espere terminar (ou pare a execução) para usar este botão — dá para navegar nas outras abas normalmente."
    );
  }
  // trava/destrava todos os botões que usam o MAE (.mae-run, [data-mae-lock] e LOCK_IDS) enquanto um está rodando
  function lockButtons() {
    var els = [].slice.call(document.querySelectorAll("button.mae-run, [data-mae-lock]"));
    LOCK_IDS.forEach(function (id) {
      var e = $(id);
      if (e && els.indexOf(e) < 0) els.push(e);
    });
    els.forEach(function (el) {
      if (busy) {
        if (!el.classList.contains("mae-locked")) {
          el.setAttribute("data-mae-title", el.getAttribute("title") || "");
          el.classList.add("mae-locked");
          el.setAttribute("aria-disabled", "true");
        }
        el.title = busyWhy();
      } else if (el.classList.contains("mae-locked")) {
        el.classList.remove("mae-locked");
        el.removeAttribute("aria-disabled");
        var t = el.getAttribute("data-mae-title");
        if (t) el.title = t;
        else el.removeAttribute("title");
        el.removeAttribute("data-mae-title");
      }
    });
    OWN_IDS.forEach(function (id) {
      var e = $(id);
      if (!e) return;
      if (busy) {
        if (!e.hasAttribute("data-mae-title")) e.setAttribute("data-mae-title", e.getAttribute("title") || "");
        e.title = busyWhy();
      } else if (e.hasAttribute("data-mae-title")) {
        var t = e.getAttribute("data-mae-title");
        if (t) e.title = t;
        else e.removeAttribute("title");
        e.removeAttribute("data-mae-title");
      }
    });
  }
  var lockCss = document.createElement("style");
  lockCss.textContent =
    ".mae-locked{opacity:.45!important;cursor:not-allowed!important;filter:grayscale(.4)}" +
    "#maeToast{position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:9999;max-width:min(560px,92vw);background:var(--c-text);color:#fff;font:13px/1.4 'Segoe UI',Arial,sans-serif;padding:10px 16px;border-radius:8px;box-shadow:0 6px 22px rgba(0,0,0,.3)}";
  document.head.appendChild(lockCss);
  var toastT = null;
  document.addEventListener(
    "click",
    function (e) {
      var b = e.target && e.target.closest && e.target.closest(".mae-locked");
      if (!b) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      var t = $("maeToast");
      if (!t) {
        t = document.createElement("div");
        t.id = "maeToast";
        document.body.appendChild(t);
      }
      t.textContent = busyWhy();
      t.hidden = false;
      clearTimeout(toastT);
      toastT = setTimeout(function () {
        t.hidden = true;
      }, 4000);
    },
    true
  );

  // preenche a lista de sites (datalist) com os NEs do MAE — só BTS3900/5900, a menos que "todos os tipos" esteja marcado
  function fillList() {
    var all = $("maeAllTypes").checked;
    var l = neList.filter(function (n) {
      return all || CFG.neTypes.test(n.type);
    });
    $("maeNeList").innerHTML = l
      .map(function (n) {
        return (
          '<option value="' +
          esc(n.name) +
          '">' +
          esc(n.type + " · " + n.ip + (n.mae && maes.length > 1 ? " · " + n.mae : "")) +
          "</option>"
        );
      })
      .join("");
    $("maeInfo").textContent = "";
    showSite();
  }
  // mostra tipo e IP do site digitado (ou quantos sites há na lista)
  function showSite() {
    var v = $("maeSite").value.trim().toUpperCase();
    var n = neList.filter(function (x) {
      return x.name.toUpperCase() === v;
    })[0];
    if (n) $("maeInfo").textContent = n.name + " · " + n.type + " · " + n.ip + (n.mae && maes.length > 1 ? " · " + n.mae : "");
    else if (neList.length) fillInfoCount();
  }
  // mostra quantos sites há na lista do MAE
  function fillInfoCount() {
    var all = $("maeAllTypes").checked;
    var c = neList.filter(function (n) {
      return all || CFG.neTypes.test(n.type);
    }).length;
    $("maeInfo").textContent = c + " sites na lista" + (all ? "" : " (BTS3900/BTS5900)");
  }

  // lê a lista de NEs do MAE (LST NE pelo helper); force = ignora o cache do helper
  function loadNe(force) {
    log("Carregando lista de NEs (LST NE)…", "in");
    return api("/ne", force ? {} : undefined).then(function (l) {
      neList = Array.isArray(l) ? l : [];
      fillList();
      log(neList.length + " NEs carregados.", "ok");
    });
  }

  // ---------- execução ----------
  function confirmWrites(cmds, label) {
    var w = cmds.filter(function (c) {
      return WRITE_RE.test(c);
    });
    if (!w.length) return true;
    return confirm(
      label +
        " contém " +
        w.length +
        " comando(s) de ALTERAÇÃO no site:\n\n" +
        w.slice(0, 12).join("\n") +
        (w.length > 12 ? "\n… e mais " + (w.length - 12) : "") +
        "\n\nExecutar mesmo assim?"
    );
  }

  // executa uma rodada no site em lotes de CFG.batch comandos e devolve o texto das respostas (com eco %%/*n*/CMD%%).
  // Pede confirmação se houver comando de alteração; na Rodada 1 acrescenta o DSP CLKSTAT da placa de controle
  async function runRound(ne, cmds, label) {
    if (!cmds.length) throw new Error("Nenhum comando na " + label + ".");
    if (!confirmWrites(cmds, label)) throw new Error("Cancelado pelo usuário.");
    log(label + ": " + cmds.length + " comandos em " + ne + "…", "in");
    // DSP CLKSTAT precisa da placa de controle: na Rodada 1 entra sozinho logo depois do DSP BRD, com o SRN/SN lido nele
    cmds = cmds.slice();
    var clkDone =
      label !== "Rodada 1" ||
      !window.SITE_STATUS_CORE ||
      cmds.some(function (c) {
        return /^DSP CLKSTAT:\s*\S/i.test(c);
      });
    var resp = [],
      okN = 0,
      erN = 0,
      tr = Date.now(),
      tms = [],
      tReg = 0;
    for (var i = 0; i < cmds.length; i += CFG.batch) {
      if (abort) throw new Error("Interrompido pelo usuário (" + label + ", " + i + " de " + cmds.length + " comandos).");
      var tc = performance.now();
      var r = await api("/run", { ne: ne, cmds: cmds.slice(i, i + CFG.batch), stopOnError: false });
      var dt = (performance.now() - tc) / 1000;
      if (Array.isArray(r) && r[0] && /^REG NE/.test(r[0].cmd))
        tReg = dt; // 1ª chamada inclui o REG NE
      else if (CFG.batch === 1 && Array.isArray(r) && r[0]) tms.push({ cmd: r[0].cmd, s: dt });
      if (!Array.isArray(r)) throw new Error("Resposta inesperada do helper.");
      if (r[0] && /^REG NE/.test(r[0].cmd) && !r[0].ok) {
        throw new Error(
          "REG NE falhou para " +
            ne +
            " — resposta do MAE:\n" +
            String(r[0].resp || "")
              .trim()
              .slice(-600)
        );
      }
      r.forEach(function (x) {
        if (/^REG NE/.test(x.cmd)) return;
        transcript.push(x);
        resp.push(withSerial(x.resp));
        if (!clkDone && /^DSP BRD:?;?$/i.test(String(x.cmd || "").replace(/\s+/g, ""))) {
          clkDone = true;
          try {
            var C = window.SITE_STATUS_CORE,
              mb = C.mainBoard(C.build({ "DSP BRD:;": x }).hw);
            // sem placa de controle reconhecida no DSP BRD: usa o padrão SRN=0,SN=7 (UMPT) — nunca sem a placa
            var srn = mb ? mb.srn : "0",
              sn = mb ? mb.slot : "7";
            cmds.push("DSP CLKSTAT:SRN=" + srn + ",SN=" + sn + ";");
            log("DSP CLKSTAT entra na Rodada 1 com a placa de controle (SRN=" + srn + ", SN=" + sn + (mb ? "" : ", padrão") + ").", "in");
          } catch (e) {
            console.warn("[CLKSTAT]", e);
          }
        }
        if (x.ok) okN++;
        else erN++;
        log(
          (x.ok ? "✔ " : "✖ ") +
            x.cmd +
            (CFG.batch === 1 && !/^REG NE/.test(r[0].cmd) ? "  · " + dt.toFixed(1).replace(".", ",") + " s" : ""),
          x.ok ? "ok" : "er"
        );
      });
    }
    log(
      label + ": " + okN + " ok" + (erN ? ", " + erN + " com erro" : "") + " em " + Math.round((Date.now() - tr) / 1000) + " s.",
      erN ? "er" : "ok"
    );
    // diagnóstico de lentidão: média por comando e os mais demorados (o tempo é da resposta do MAE/site; o helper espera só ~0,1 s após o END)
    if (tms.length) {
      var tot = tms.reduce(function (a, x) {
          return a + x.s;
        }, 0),
        top = tms
          .slice()
          .sort(function (a, b) {
            return b.s - a.s;
          })
          .slice(0, 5);
      var f1 = function (v) {
        return v.toFixed(1).replace(".", ",");
      };
      log(
        "⏱ " +
          label +
          ": média " +
          f1(tot / tms.length) +
          " s/comando" +
          (tReg ? " · 1ª chamada (REG NE + 1º comando) " + f1(tReg) + " s" : "") +
          " · mais lentos: " +
          top
            .map(function (x) {
              return x.cmd.replace(/:?;$/, "") + " " + f1(x.s) + " s";
            })
            .join(" | ") +
          " · os 5 somam " +
          Math.round(
            (top.reduce(function (a, x) {
              return a + x.s;
            }, 0) *
              100) /
              (tot || 1)
          ) +
          "% do tempo.",
        "in"
      );
    }
    return resp.join("\n");
  }

  // cronômetro (aba 3 › BKP › passo 5): guarda o tempo de cada rodada para comparar com o backup XML
  function tRec(kind, ne, secs, n) {
    try {
      var k = "tbTempos.v1",
        l = JSON.parse(localStorage.getItem(k) || "[]");
      if (!Array.isArray(l)) l = [];
      l.push({ kind: kind, ne: ne, at: Date.now(), secs: secs, n: n });
      localStorage.setItem(k, JSON.stringify(l.slice(-80)));
      window.dispatchEvent(new Event("tb-tempos"));
    } catch (e) {}
  }

  // neArg: site vindo de outra aba (ex.: RanSharing). Retorna { ok, error } para quem chamou.
  async function go(both, neArg) {
    if (neArg) $("maeSite").value = String(neArg).trim();
    var ne = $("maeSite").value.trim();
    if (!ne) {
      if (!neArg) {
        alert("Escolha um site.");
        $("maeSite").focus();
      }
      return { ok: false, error: "Escolha um site." };
    }
    if (busy) return { ok: false, error: "O painel do MAE está ocupado." };
    var hit = neList.filter(function (n) {
      return n.name.toUpperCase() === ne.toUpperCase();
    })[0];
    if (hit) {
      ne = hit.name;
      $("maeSite").value = ne;
    } else if (neList.length && !confirm(ne + " não está na lista de NEs do MAE. Continuar mesmo assim?"))
      return { ok: false, error: "Cancelado pelo usuário." };
    var result = { ok: true, ne: ne };
    var c1 = cmdsFrom("uniCmds");
    abort = false;
    busy = true;
    busyWho = "a leitura do site " + ne + " (aba Entrada)";
    busySince = Date.now();
    goRunning = true;
    transcript = [];
    refresh();
    var t0 = Date.now();
    try {
      // ---- Rodada 1 ----
      var tr1 = performance.now();
      var txt1 = await runRound(ne, c1, "Rodada 1");
      $("uniIn").value = txt1;
      $("uniIn").dispatchEvent(new Event("input", { bubbles: true }));
      $("uniGo").click();
      tRec("r1", ne, (performance.now() - tr1) / 1000, c1.length);
      log("Rodada 1 colada e processada.", "ok");
      if (!both) {
        log("Concluído (só Rodada 1) em " + Math.round((Date.now() - t0) / 1000) + " s.", "ok");
        return result;
      }

      // ---- Rodada 2 ----
      await sleep(50);
      if ($("in2").disabled) {
        var m = ($("msg1") && $("msg1").textContent) || "";
        throw new Error("A Rodada 1 não gerou a Rodada 2" + (m ? ": " + m : "."));
      }
      var c2 = cmdsFrom("cmdsRound2");
      if (!c2.length) {
        log("Rodada 2 sem comandos — fim.", "in");
        return result;
      }
      if (abort) throw new Error("Interrompido pelo usuário antes da Rodada 2.");
      var tr2 = performance.now();
      var txt2 = await runRound(ne, c2, "Rodada 2");
      $("in2").value = txt2;
      $("in2").dispatchEvent(new Event("input", { bubbles: true }));
      $("btn2").click();
      tRec("r2", ne, (performance.now() - tr2) / 1000, c2.length);
      log("Rodada 2 colada e processada. " + ne + " concluído em " + Math.round((Date.now() - t0) / 1000) + " s ✅", "ok");
    } catch (e) {
      log(e.message, "er");
      result = { ok: false, ne: ne, error: e.message };
    } finally {
      await api("/unreg", {}).catch(function () {});
      busy = false;
      busyWho = "";
      busySince = 0;
      goRunning = false;
      refresh();
    }
    return result;
  }

  // baixa o log da execução (.txt) com os comandos e as respostas
  function exportLog() {
    var ne = $("maeSite").value.trim() || "MAE";
    var d = new Date(),
      p = function (n) {
        return (n < 10 ? "0" : "") + n;
      };
    var stamp = d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "-" + p(d.getHours()) + p(d.getMinutes());
    var txt = "Executar no MAE — " + ne + " — " + d.toLocaleString() + "\r\n\r\n" + logLines.join("\r\n");
    if (transcript.length) {
      txt += "\r\n\r\n==================== RESPOSTAS ====================\r\n";
      transcript.forEach(function (x) {
        txt += "\r\n### " + (x.ok ? "OK " : "ERRO ") + x.cmd + "\r\n" + String(x.resp || "").replace(/\r?\n/g, "\r\n") + "\r\n";
      });
    }
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([txt], { type: "text/plain;charset=utf-8" }));
    a.download = "MAE_" + ne.replace(/[^\w.-]+/g, "_") + "_" + stamp + ".txt";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
    }, 2000);
  }

  // ---------- eventos ----------
  try {
    $("maeUser").value = localStorage.getItem("maeUser") || "";
  } catch (e) {}
  $("maeLogin").addEventListener("click", function () {
    var u = $("maeUser").value.trim(),
      pw = $("maePwd").value;
    if (!u || !pw) {
      alert("Informe usuário e senha do MAE.");
      return;
    }
    busy = true;
    busyWho = "o login";
    refresh();
    log("Conectando como " + u + "…", "in");
    api("/login", { user: u, pwd: pw })
      .then(function (r) {
        try {
          localStorage.setItem("maeUser", u);
        } catch (e) {}
        logged = true;
        autoNe = true;
        busy = false;
        if (Array.isArray(r.maes)) maes = r.maes;
        refresh(r.user || u);
        // várias gerências: diz em quais o login entrou (uma recusada não impede as outras)
        if (maes.length > 1)
          maes.forEach(function (m) {
            log(
              m.name + " (" + m.addr + "): " + (m.logged ? "login OK" : "login falhou — " + (m.error || "sem resposta")),
              m.logged ? "ok" : "er"
            );
          });
        log("Login OK.", "ok");
        return loadNe(false);
      })
      .catch(function (e) {
        logged = false;
        log("Login: " + e.message, "er");
      })
      .then(function () {
        $("maePwd").value = "";
        busy = false;
        refresh();
      });
  });
  // entra só na gerência escolhida com usuário/senha próprios (as outras continuam conectadas)
  $("maeOtherGo").addEventListener("click", function () {
    var name = $("maeOtherSel").value,
      u = $("maeOtherUser").value.trim() || $("maeUser").value.trim(),
      pw = $("maeOtherPwd").value;
    if (!name || !u || !pw) return alert("Informe usuário e senha desta gerência.");
    busy = true;
    busyWho = "o login na " + name;
    refresh();
    log("Conectando em " + name + " como " + u + "…", "in");
    api("/login", { user: u, pwd: pw, only: name })
      .then(function (r) {
        if (Array.isArray(r.maes)) maes = r.maes;
        log(name + ": login OK.", "ok");
        busy = false;
        return loadNe(true);
      })
      .catch(function (e) {
        log(e.message, "er");
        api("/").then(
          function (s) {
            if (Array.isArray(s.maes)) maes = s.maes;
            refresh();
          },
          function () {}
        );
      })
      .then(function () {
        $("maeOtherPwd").value = "";
        busy = false;
        busyWho = "";
        refresh();
      });
  });
  $("maeOtherPwd").addEventListener("keydown", function (e) {
    if (e.key === "Enter") $("maeOtherGo").click();
  });
  $("maePwd").addEventListener("keydown", function (e) {
    if (e.key === "Enter") $("maeLogin").click();
  });
  $("maeLogout").addEventListener("click", function () {
    api("/logout", {})
      .catch(function () {})
      .then(function () {
        logged = false;
        autoNe = false;
        neList = [];
        fillList();
        $("maeInfo").textContent = "";
        refresh();
        log("Desconectado.", "in");
      });
  });
  $("maeReload").addEventListener("click", function () {
    loadNe(true).catch(function (e) {
      log(e.message, "er");
    });
  });
  $("maeAllTypes").addEventListener("change", fillList);
  $("maeSite").addEventListener("input", showSite);
  $("maeGo").addEventListener("click", function () {
    go(true);
  });
  $("maeOnly1").addEventListener("click", function () {
    go(false);
  });
  // Parar: interrompe a leitura desta aba; se o ocupado é de outra aba, oferece liberar o painel (trava que não soltou)
  $("maeStop").addEventListener("click", function () {
    if (goRunning) {
      abort = true;
      log("Parando após o bloco atual…", "er");
      return;
    }
    if (!busy) return;
    var desde = busySince ? new Date(busySince).toLocaleTimeString("pt-BR") : "?";
    if (
      !confirm(
        "O painel está marcado como ocupado por: " +
          (busyWho || "outra tarefa") +
          " (desde " +
          desde +
          ")" +
          (inflight
            ? ".\n\nHá " + inflight + " comando(s) em andamento no helper agora."
            : ".\n\nNenhum comando está em andamento no helper agora.") +
          "\n\nSe nada está rodando de verdade (a janela daquela execução foi fechada ou travou), liberar o painel?"
      )
    )
      return;
    busy = false;
    busyWho = "";
    busySince = 0;
    api("/unreg", {}).catch(function () {});
    log("Painel liberado à mão (estava preso como ocupado).", "in");
    refresh();
  });
  $("maeExport").addEventListener("click", exportLog);
  $("maeInstall").href = $("maeInstall2").href = CFG.installer + "?v=" + CFG.latest; // ?v= evita baixar o instalador antigo do cache
  $("maeStart").addEventListener("click", function () {
    log("Iniciando o helper…", "in");
    location.href = "mmlhelper://start";
    var n = 0,
      t = setInterval(function () {
        // procura o helper a cada 1 s por 20 s
        if (online || ++n > 20) {
          clearInterval(t);
          if (!online) log('Helper não respondeu. Se é a 1ª vez neste PC, use "Instalar neste PC".', "er");
          return;
        }
        check(false);
      }, 1000);
  });

  // ---------- status do helper (verifica a cada 10 s, sem atrapalhar o resto da página) ----------
  function check(first) {
    if (busy) return;
    fetch(CFG.helper + "/")
      .then(function (r) {
        return r.json();
      })
      .then(
        function (s) {
          var was = online;
          online = true;
          logged = !!s.logged;
          helperVersion = parseFloat(s.version || "2.0") || 2.0;
          maes = Array.isArray(s.maes) ? s.maes : [];
          refresh(s.user);
          if (!was && !first) log("Helper conectado (MAE " + s.mae + ").", "ok");
          if (first) log("Helper OK (MAE " + s.mae + ").", "ok");
          if (!logged) autoNe = false;
          if (logged && !autoNe && !neList.length && !busy)
            (autoNe = true),
              loadNe(false).catch(function (e) {
                log(e.message, "er");
              });
        },
        function () {
          if (online || first) {
            online = false;
            logged = false;
            refresh();
          }
        }
      );
  }
  // ---------- usado por mae_exec.js (botões "Executar no site" das outras abas) ----------
  window.MAE = {
    api: api,
    state: function () {
      return {
        online: online,
        logged: logged,
        busy: busy,
        who: busyWho,
        user: $("maeUser").value,
        version: helperVersion,
        latest: CFG.latest
      };
    },
    installer: CFG.installer,
    neList: function () {
      return neList;
    },
    setBusy: function (v, who) {
      busy = !!v;
      busyWho = busy ? String(who || "") : "";
      busySince = busy ? Date.now() : 0;
      refresh();
    },
    // texto padrão de "ocupado" para as abas: diz quem está usando e como liberar se travou
    busyText: function () {
      return (
        "O painel do MAE está ocupado com " +
        (busyWho || "outra tarefa") +
        " — tente em instantes (se estiver preso: aba Entrada › Executar no MAE › Parar libera)."
      );
    },
    // carrega o site na aba Entrada (Rodada 1 + Rodada 2) — usado pela aba RanSharing
    loadSite: function (ne, both) {
      return go(both !== false, ne);
    },
    log: log
  };

  refresh();
  check(true);
  setInterval(function () {
    check(false);
  }, CFG.poll);
})();
