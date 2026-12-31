/* Aba 1 · Entrada & histórico: integração entre as abas, Rodada 1/2, histórico local + compartilhado, Reler potência.
   (saiu do index.html na v7.45 — mesmo código, mesma ordem de carga) */
/* ================= Integração: abas + entrada única + histórico ================= */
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
  var TABS = ["in", "st", "sw", "ca", "pl", "ph", "pw", "bl", "doc", "rs4g", "rs", "s20", "s4g", "eng", "mml", "ed"];
  // IMPEDITIVO — a aba de número 13 NUNCA pode existir (a numeração pula do 12 para o 14).
  // Se alguém criar uma aba com o número 13, ela é retirada da tela e aparece um aviso vermelho.
  (function () {
    var bad = [].slice.call(document.querySelectorAll(".app-tab .tn")).filter(function (n) {
      return n.textContent.trim() === "13";
    });
    bad.forEach(function (n) {
      var b = n.closest(".app-tab"),
        id = b.id.replace(/^tab-/, ""),
        p = $("pane-" + id);
      b.remove();
      if (p) p.remove();
      var i = TABS.indexOf(id);
      if (i >= 0) TABS.splice(i, 1);
    });
    if (bad.length) {
      var w = document.createElement("div");
      w.style.cssText = "background:var(--c-danger);color:#fff;padding:8px 14px;font:600 13px Segoe UI,Arial,sans-serif;text-align:center";
      w.textContent = "Aba 13 bloqueada: no Baseline não existe aba de número 13 — renumere para 14 ou mais.";
      document.body.insertBefore(w, document.body.firstChild);
      console.error("Baseline: aba 13 é proibida e foi removida.");
    }
  })();
  var CA_CMDS = [
    "DSP CELL:;",
    "LST EUTRANINTERNFREQ:;",
    "LST UTRANNFREQ:;",
    "LST NRNFREQ:;",
    "LST NRCELLEUTRANNFREQ:;",
    "LST EUTRANINTERFREQNCELL:;",
    "LST EUTRANEXTERNALCELL:;",
    "LST PCCFREQCFG:;",
    "LST SCCFREQCFG:;",
    "LST ENODEBFUNCTION:;",
    "LST GNODEBFUNCTION:;",
    "LST CNOPERATORTA:;",
    "LST GNBTRACKINGAREA:;"
  ];
  // usado pela aba 4 (Inter-Freq & CA): copiar os comandos de leitura e colar a resposta ali mesmo
  window.RODADA1 = {
    cmds: CA_CMDS.slice(),
    // troca na coleta do site as respostas coladas, preenche as tabelas da aba 4 (matriz CA + vizinhanças IRAT) e salva no histórico;
    // sem site carregado, só preenche as tabelas. Devolve { ok, txt } com o recado da tela
    fill: function (t) {
      var k = cur.r1 ? window.TB_MANUAL.keep(t) : null;
      if (k && !k.ok) return k;
      if (!k) $("uniIn").value = t;
      if (window.CA_TOOL) window.CA_TOOL.run(k ? cur.r1 : t);
      if (window.IRAT_TOOL) window.IRAT_TOOL.refresh();
      if (k) manSave();
      return k || { ok: true, txt: "Tabelas preenchidas. Não salvo no histórico: carregue o site na aba Entrada." };
    }
  };
  var ALL_CMDS = (window.PL_TOOL.cmds || []).slice();
  CA_CMDS.concat([
    "LST ALMAF:;",
    "LST PDSCHCFG:;",
    "LST CELLDLPCPDSCHPA:;",
    "LST RET:;",
    "DSP RET:;",
    "DSP RETSUBUNIT:;",
    "LST RETDEVICEDATA:;",
    "DSP RETDEVICEDATA:;",
    "LST RETPORT:;",
    "DSP RETPORT:;",
    // aba 2 · Status do site (mesma lista de SITE_STATUS_CORE.CMDS): a coleta vira a "foto" do site e vai para o histórico
    "DSP BRD:;",
    "DSP RRU:;",
    "DSP CELL:;",
    "DSP ULOCELL:;",
    "DSP NRCELL:;",
    "DSP NRDUCELL:;",
    "LST RRU:;",
    "LST ULOCELL:MODE=ALLLOCALCELL;",
    "DSP CELLUECNT:;",
    "DSP NRCELLUENUMBER:;",
    "DSP VSWR:;",
    "DSP GNSS:;",
    "LST NRDUCELL:;",
    "LST ALMPORT:CT=ALL;",
    "LST LICENSECTRL:FUNCTIONTYPE=eNodeB;"
  ]).forEach(function (c) {
    if (ALL_CMDS.indexOf(c) === -1) ALL_CMDS.push(c);
  });
  $("uniCmds").textContent = ALL_CMDS.join("\n");

  // ---------- abas ----------
  var curTab = null;
  // cascata: os blocos principais da aba aparecem um após o outro ao abrir a aba (só os 12 primeiros visíveis)
  function cascata(p) {
    if (!p || (window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    requestAnimationFrame(function () {
      var vh = window.innerHeight,
        n = 0,
        els = [];
      var box = p,
        kids;
      while (
        (kids = [].filter.call(box.children, function (c) {
          return c.getBoundingClientRect().height > 0 && !/^(SCRIPT|STYLE|IFRAME)$/.test(c.tagName);
        })).length === 1
      )
        box = kids[0];
      if (p.querySelector("iframe")) return; // aba de Relatórios (iframe) fica como está
      kids.forEach(function (el) {
        if (n >= 12) return;
        var r = el.getBoundingClientRect();
        if (!r.height || r.top > vh) return;
        el.classList.remove("anim-in");
        el.style.setProperty("--i", n++);
        els.push(el);
      });
      if (!els.length) return;
      void p.offsetWidth;
      els.forEach(function (el) {
        el.classList.add("anim-in");
      });
      setTimeout(
        function () {
          els.forEach(function (el) {
            el.classList.remove("anim-in");
            el.style.removeProperty("--i");
          });
        },
        320 + n * 45 + 80
      );
    });
  }
  // mostra a aba t (esconde as outras), atualiza aria e o hash da URL e chama o gancho onShow da aba
  // tabScroll = posição da rolagem de cada aba ao sair dela (volta no mesmo ponto quando a aba abre de novo)
  var tabScroll = {};
  // volta a rolagem da página para y (de novo nos 2 quadros seguintes: algumas abas redesenham ao abrir)
  function restoreScroll(y) {
    var go = function () {
      window.scrollTo({ top: y, left: 0, behavior: "instant" });
    };
    go();
    requestAnimationFrame(function () {
      go();
      requestAnimationFrame(go);
    });
  }
  function show(t) {
    var prev = curTab;
    if (prev === "st" && t !== "st") stFlush();
    if (prev && prev !== t) tabScroll[prev] = window.scrollY;
    TABS.forEach(function (x) {
      var on = x === t;
      $("tab-" + x).setAttribute("aria-selected", on ? "true" : "false");
      $("tab-" + x).tabIndex = on ? 0 : -1;
      $("pane-" + x).hidden = !on;
    });
    curTab = t;
    // animação curta de entrada (só quando muda de aba de verdade)
    if (prev && prev !== t) {
      var p = $("pane-" + t);
      p.classList.remove("pane-in-down", "pane-in-up");
      void p.offsetWidth; // reinicia a animação se trocar rápido
      p.classList.add(TABS.indexOf(t) > TABS.indexOf(prev) ? "pane-in-down" : "pane-in-up");
      p.addEventListener("animationend", function fim(e) {
        if (e.target !== p) return;
        p.classList.remove("pane-in-down", "pane-in-up");
        p.removeEventListener("animationend", fim);
      });
    }
    if (t === "ph")
      requestAnimationFrame(function () {
        window.PL_TOOL.onShowPhys();
      });
    if (t === "pw" && window.PW_TOOL) window.PW_TOOL.render();
    if (t === "rs" && window.RS_TAB) {
      window.RS_TAB.load();
      window.scrollTo(0, 0);
    }
    if (t === "rs4g" && window.RS4G) window.RS4G.onShow();
    if (t === "eng" && window.ENGSI) window.ENGSI.onShow();
    if (t === "st" && window.SITE_STATUS) window.SITE_STATUS.onShow();
    if (t === "ed" && window.SITE_EDIT) window.SITE_EDIT.onShow();
    var tip = $("tip");
    if (tip) tip.style.display = "none";
    if (prev && prev !== t) cascata($("pane-" + t));
    if (prev && prev !== t && t !== "rs") restoreScroll(tabScroll[t] || 0);
  }
  TABS.forEach(function (t, i) {
    var b = $("tab-" + t);
    b.addEventListener("click", function () {
      show(t);
    });
    b.addEventListener("keydown", function (e) {
      // menu na vertical (computador) = ↑ ↓; na horizontal (celular) = ← →
      var d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
      if (!d) return;
      e.preventDefault();
      var n = TABS[(i + d + TABS.length) % TABS.length];
      show(n);
      $("tab-" + n).focus();
    });
  });
  document.addEventListener("click", function (e) {
    var g = e.target.closest("[data-goto]");
    if (g) show(g.getAttribute("data-goto"));
  });

  function caLoaded() {
    return !$("work").classList.contains("hidden");
  }
  // selos do menu lateral (✓, nº de células, placas, mudanças de potência…) de cada aba
  function badges() {
    var caOk = caLoaded();
    $("caEmpty").style.display = caOk ? "none" : "";
    $("bdg-ca").textContent = caOk ? "✓" : "";
    var n = parseInt($("statCells").textContent, 10) || 0,
      b = parseInt($("statTotal").textContent, 10) || 0;
    $("bdg-pl").textContent = n || b ? n + " cél." : "";
    $("bdg-ph").textContent = window.PL_TOOL.hasPhys() ? "✓" : "";
    var c4 = parseInt($("count4G").textContent, 10) || 0,
      c5 = parseInt($("count5G").textContent, 10) || 0;
    $("bdg-bl").textContent = c4 || c5 ? c4 + c5 + " cél." : "";
    $("bdg-in").textContent = cur.ne || "";
    if (window.PW_TOOL) $("bdg-pw").textContent = window.PW_TOOL.badge();
    $("uniGoto").hidden = !(caOk || n || b);
  }

  // ---------- Baseline: preencher com as células do site ----------
  function fillBaseline(silent) {
    var ids = window.PL_TOOL.cellIds(),
      l = ids.lte.slice();
    if ($("blNb").checked) l = l.concat(ids.nb);
    l.sort(function (a, b) {
      return a - b;
    });
    if (!l.length && !ids.nr.length) {
      if (!silent) $("blFillMsg").textContent = "Nenhuma célula carregada.";
      return;
    }
    $("input4G").value = l.join("\n");
    $("input5G").value = ids.nr.join("\n");
    $("input4G").dispatchEvent(new Event("input"));
    $("input5G").dispatchEvent(new Event("input"));
    $("blFillMsg").textContent =
      l.length + " célula(s) 4G e " + ids.nr.length + " NR preenchidas" + (cur.ne ? " (" + cur.ne + ")" : "") + ".";
    badges();
  }
  $("blFill").addEventListener("click", function () {
    fillBaseline(false);
    scheduleSave();
  });

  // ---------- histórico ----------
  // Fica salvo neste navegador (localStorage) e
  // também no histórico compartilhado (Google Drive, via Apps Script — veja google-apps-script/Historico.gs).
  var HKEY = "baselineHuawei.historico.v1";
  // cur = site aberto agora: id no histórico, ne (nome), r1/r2 = texto das Rodadas 1 e 2, r2At = quando a Rodada 2 entrou,
  // stAt = hora do último status (aba 2) juntado à coleta, aux = leituras que ficam fora das Rodadas (ver AUX)
  var cur = { id: null, ne: "", r1: "", r2: "", r2At: null, created: null, stAt: null, aux: null },
    loading = false,
    saveT = null;
  // histórico deste navegador (localStorage); lista vazia se não houver ou estiver corrompido
  function hLoad() {
    try {
      return JSON.parse(localStorage.getItem(HKEY) || "[]");
    } catch (e) {
      return [];
    }
  }
  // grava o histórico local; se o navegador estiver cheio, apaga as coletas mais antigas que já estão na nuvem e tenta de novo
  function hWrite(list) {
    try {
      localStorage.setItem(HKEY, JSON.stringify(list));
      return true;
    } catch (e) {
      // armazenamento do navegador cheio (r1 + r2 de muitos sites): tira daqui as coletas mais antigas que já estão
      // na nuvem — elas continuam no histórico compartilhado (abrem pelo "Abrir") — e tenta de novo
      if (typeof remote !== "undefined" && remote.length) {
        var rm = {};
        remote.forEach(function (r) {
          rm[r.id] = r;
        });
        var old = list
          .filter(function (x) {
            return x.id !== cur.id && rm[x.id] && (rm[x.id].updated || 0) >= (x.updated || 0);
          })
          .sort(function (a, b) {
            return (a.updated || 0) - (b.updated || 0);
          });
        while (old.length) {
          var x = old.shift();
          list.splice(list.indexOf(x), 1);
          try {
            localStorage.setItem(HKEY, JSON.stringify(list));
            histMsg(
              "Armazenamento deste navegador cheio: coletas antigas já compartilhadas ficaram só na nuvem (abrem normalmente pelo histórico).",
              "warn"
            );
            return true;
          } catch (e2) {}
        }
      }
      histMsg(
        "Não foi possível salvar no histórico deste navegador (armazenamento cheio ou bloqueado)." +
          (ghOn() ? " O site continua sendo enviado ao histórico compartilhado." : " Exporte o histórico e apague sites antigos."),
        "warn"
      );
      return false;
    }
  }

  function histMsg(t, type) {
    var el = $("histMsg");
    el.textContent = t || "";
    el.className = t ? "msg " + (type || "ok") : "msg";
  }
  // nome do site da coleta: o que o CA_TOOL achou ou o 1º "+++ SITE" do texto
  function neFrom(text) {
    var n = window.CA_TOOL.ne();
    if (n) return n;
    var m = String(text || "").match(/\+\+\+\s+(\S+)/);
    return m ? m[1] : "SEM-NOME";
  }
  function fmt(ts) {
    var d = new Date(ts);
    return d.toLocaleDateString("pt-BR") + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }
  // ---------- leituras fora das Rodadas 1 e 2 (RNC da aba 4, varredura de RET, leituras do RanSharing) ----------
  // Cada módulo guarda a sua no localStorage, por site; aqui elas entram na coleta do histórico para abrir em outro computador.
  // AUX: id → chave do localStorage. AUXAT = hora em que cada chave mudou neste navegador
  var AUXAT = "baselineHuawei.auxAt";
  function neCore(n) {
    return String(n || "")
      .toUpperCase()
      .replace(/\s+/g, "")
      .replace(/^(SR|4G|5G|NR|MR|LTE|LR)-/, "");
  }
  var AUX = {
    irRnc: function (n) {
      return "TB_IRAT_RNC_" + n;
    },
    retScan: function (n) {
      return "retald.scan." + n;
    },
    r4Read: function (n) {
      return "rs4g.read." + neCore(n);
    },
    r4Tx: function (n) {
      return "rs4g.txread." + neCore(n);
    },
    r4Rnc: function (n) {
      return "rs4g.rnc." + neCore(n);
    }
  };
  function auxTimes() {
    try {
      return JSON.parse(localStorage.getItem(AUXAT) || "{}") || {};
    } catch (e) {
      return {};
    }
  }
  // leituras deste site guardadas neste navegador: { id: { v: texto, at: hora } } (null se não houver)
  function auxLocal(ne) {
    var o = {},
      tm = auxTimes();
    if (!ne || ne === "SEM-NOME") return null;
    Object.keys(AUX).forEach(function (id) {
      var k = AUX[id](ne),
        v = null;
      try {
        v = localStorage.getItem(k);
      } catch (e) {}
      if (v != null) o[id] = { v: v, at: tm[k] || 0 };
    });
    return Object.keys(o).length ? o : null;
  }
  // devolve ao navegador as leituras da coleta aberta que forem mais novas que as daqui
  function auxRestore(e) {
    if (!e.aux) return;
    var loc = auxLocal(e.ne) || {},
      tm = auxTimes(),
      n = 0;
    Object.keys(AUX).forEach(function (id) {
      var x = e.aux[id];
      if (!x || (loc[id] && loc[id].at >= x.at)) return;
      try {
        localStorage.setItem(AUX[id](e.ne), x.v);
        tm[AUX[id](e.ne)] = x.at;
        n++;
      } catch (err) {}
    });
    if (!n) return;
    try {
      localStorage.setItem(AUXAT, JSON.stringify(tm));
    } catch (err) {}
  }
  // guarda na coleta a leitura ao vivo da aba 2 que ainda não foi salva
  function stFlush(quiet) {
    if (window.SITE_STATUS && window.SITE_STATUS.flush)
      try {
        window.SITE_STATUS.flush(quiet);
      } catch (x) {
        console.warn("[Status]", x);
      }
  }
  // "foto" do site para o histórico: Rodadas 1 e 2 + edições de CA, RRU, Potência e Baseline
  function snapshot() {
    return {
      ne: cur.ne,
      r1: cur.r1,
      r2: cur.r2,
      r2At: cur.r2At || null,
      stAt: cur.stAt || null,
      aux: cur.aux || null,
      ca: window.CA_TOOL.getEdits(),
      rru: window.PL_TOOL.getRru(),
      pw: window.PW_TOOL ? window.PW_TOOL.getEdits() : null,
      bl: { in4G: $("input4G").value, in5G: $("input5G").value, nb: $("blNb").checked },
      cells: window.PL_TOOL.cellCount(),
      boards: parseInt($("statTotal").textContent, 10) || 0
    };
  }
  // indicadores (funcionam tanto no registro completo quanto no resumo vindo da nuvem)
  function flags(e) {
    if (e.full === false) return { r2: !!e.hasR2, ca: !!e.hasCa, rru: !!e.hasRru, pw: !!e.hasPw };
    return {
      r2: !!e.r2,
      ca: !!(
        e.ca &&
        Object.keys(e.ca).some(function (k) {
          return e.ca[k] && Object.keys(e.ca[k]).length;
        })
      ),
      rru: !!(e.rru && Object.keys(e.rru).length),
      pw: !!(e.pw && e.pw.c && Object.keys(e.pw.c).length)
    };
  }
  // versão resumida de uma entrada do histórico (sem r1/r2) — é o que a lista da nuvem guarda
  function summary(e) {
    var f = flags(e);
    return {
      id: e.id,
      ne: e.ne,
      created: e.created,
      updated: e.updated,
      r2At: e.r2At || null,
      cells: e.cells || 0,
      boards: e.boards || 0,
      hasR2: f.r2,
      hasCa: f.ca,
      hasRru: f.rru,
      hasPw: f.pw,
      full: false
    };
  }
  // salva o site atual no histórico local (só se algo mudou) e agenda o envio para a nuvem
  // (quiet = página fechando: só local; a nuvem recebe na próxima abertura)
  function saveNow(quiet) {
    clearTimeout(saveT);
    saveT = null;
    if (!cur.r1 || loading) return;
    var list = hLoad(),
      s = snapshot(),
      now = Date.now(),
      e = null;
    if (cur.id)
      e = list.filter(function (x) {
        return x.id === cur.id;
      })[0];
    if (
      e &&
      Object.keys(s).every(function (k) {
        return JSON.stringify(e[k] == null ? null : e[k]) === JSON.stringify(s[k]);
      })
    )
      return;
    if (!e) {
      e = { id: cur.id || "h" + now, created: cur.created || now };
      cur.id = e.id;
      list.push(e);
    }
    Object.keys(s).forEach(function (k) {
      e[k] = s[k];
    });
    e.updated = now;
    cur.created = e.created;
    hWrite(list);
    if (ghOn()) {
      ghLocalCopy[e.id] = e;
      if (quiet !== true) ghQueue(e.id, 20000);
    }
    renderHist();
  }
  function scheduleSave() {
    if (!cur.r1 || loading) return;
    clearTimeout(saveT);
    saveT = setTimeout(saveNow, 800);
  }

  // ---------- histórico compartilhado (Google Drive, via Google Apps Script) ----------
  // Endereço do "App da Web" publicado no Google Apps Script (termina com /exec).
  // Configurado uma única vez aqui no código: nenhum computador precisa configurar nada.
  // Site com login (Cloudflare): passa pelo Worker (/api/hist), que confere a sessão e acrescenta a chave; a chave nunca chega ao navegador.
  var HIST_URL = window.TB_CF
    ? location.origin + "/api/hist"
    : "https://script.google.com/macros/s/AKfycbx0jKll4isi6nkpzdCFqo_V6MJHdGoEo5m5OBopWzjzb4DE0uzXIj-ESWhJEy7zV7a4/exec";
  window.TB_HIST_URL = HIST_URL; // a aba 15 · ENG-SI usa o mesmo Apps Script (EngSi.gs)
  var remote = [],
    remoteDel = {},
    ghLoaded = false,
    ghBusy = 0,
    ghErr = "",
    ghLast = 0;
  var ghPend = {},
    ghTimers = {},
    ghChain = Promise.resolve(),
    ghLocalCopy = {};
  function ghOn() {
    return !!window.TB_CF || /^https:\/\/script\.google(usercontent)?\.com\//.test(HIST_URL);
  }
  // chama o Apps Script do histórico compartilhado (GET com parâmetros ou POST com JSON)
  function rCall(get, body) {
    var url = HIST_URL + (get ? "?" + get + "&t=" + Date.now() : "");
    var opt = body
      ? { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) }
      : { cache: "no-store" };
    return fetch(url, opt)
      .then(function (r) {
        if (r.status === 401) throw new Error("sua sessão terminou: recarregue a página e entre de novo");
        if (!r.ok) throw new Error("Google " + r.status);
        return r.json();
      })
      .then(
        function (d) {
          if (!d || !d.ok) throw new Error((d && d.erro) || "resposta inválida do Google");
          return d;
        },
        function (err) {
          throw new Error(
            /Google|resposta|sessão|login/.test(err.message) ? err.message : "sem conexão com o Google (" + err.message + ")"
          );
        }
      );
  }
  // recebe o índice da nuvem (sites e apagados) e marca as entradas como resumo
  function ghApplyIndex(ix) {
    remote = (ix && ix.sites) || [];
    remoteDel = (ix && ix.deleted) || {};
    remote.forEach(function (s) {
      s.full = false;
    });
    ghLoaded = true;
  }
  // enfileira uma tarefa da nuvem (uma por vez) e atualiza o status de envio
  function ghRun(task) {
    ghBusy++;
    ghStatus();
    ghChain = ghChain
      .then(task)
      .then(
        function () {
          ghErr = "";
          ghLast = Date.now();
        },
        function (err) {
          ghErr = err && err.message ? err.message : String(err);
        }
      )
      .then(function () {
        ghBusy--;
        ghStatus();
        renderHist();
      });
    return ghChain;
  }
  // envia um site completo; o Google devolve o índice atualizado
  function ghPush(id) {
    return ghRun(function () {
      delete ghPend[id];
      var e = hLoad().filter(function (x) {
          return x.id === id;
        })[0],
        lc = ghLocalCopy[id];
      if (lc && (!e || (lc.updated || 0) > (e.updated || 0))) e = lc; // salvar local falhou (navegador cheio): vale a cópia em memória
      if (!e || !e.r1) return;
      var rs = remote.filter(function (x) {
        return x.id === id;
      })[0];
      if (rs && (rs.updated || 0) >= (e.updated || 0)) return; // a nuvem já tem esta versão
      var data = {};
      Object.keys(e).forEach(function (k) {
        if (k !== "synced") data[k] = e[k];
      });
      var s = summary(e);
      delete s.full;
      return rCall(null, { a: "put", site: data, resumo: s }).then(function (d) {
        ghApplyIndex(d.index);
        delete ghLocalCopy[id];
      });
    });
  }
  // agenda o envio de um site para a nuvem (delay em ms; várias edições seguidas viram um envio só)
  function ghQueue(id, delay) {
    if (!ghOn()) return;
    ghPend[id] = 1;
    ghStatus();
    clearTimeout(ghTimers[id]);
    ghTimers[id] = setTimeout(function () {
      delete ghTimers[id];
      ghPush(id);
    }, delay || 0);
  }
  // envia já tudo o que estava agendado (ao sair da página ou no botão Sincronizar)
  function ghFlush() {
    Object.keys(ghTimers).forEach(function (id) {
      clearTimeout(ghTimers[id]);
      delete ghTimers[id];
      ghPush(id);
    });
  }
  // baixa o índice; apaga localmente o que foi excluído em outra máquina; envia o que só existe aqui
  function ghPull() {
    if (!ghOn()) {
      ghStatus();
      return Promise.resolve();
    }
    return ghRun(function () {
      return rCall("a=index").then(function (d) {
        ghApplyIndex(d.index);
        var list = hLoad(),
          rm = {},
          changed = false;
        remote.forEach(function (s) {
          rm[s.id] = s;
        });
        list = list.filter(function (e) {
          var del = remoteDel[e.id];
          if (del && (e.updated || 0) <= del) {
            changed = true;
            if (cur.id === e.id) cur.id = null;
            return false;
          }
          return true;
        });
        if (changed) hWrite(list);
        list.forEach(function (e) {
          var s = rm[e.id];
          if (!remoteDel[e.id] && (!s || (e.updated || 0) > (s.updated || 0))) ghPend[e.id] = 1;
        });
      });
    }).then(function () {
      Object.keys(ghPend).forEach(function (id) {
        if (!ghTimers[id]) ghQueue(id, 0);
      });
    });
  }
  // texto e cor do status do histórico compartilhado (desligado, enviando, erro, sincronizado)
  function ghStatus() {
    var el = $("ghStatus");
    if (!el) return;
    var n = Object.keys(ghPend).length,
      t,
      c;
    if (!ghOn()) {
      t = "Desligado — o histórico está só neste navegador.";
      c = "off";
    } else if (ghBusy) {
      t = "Sincronizando com o Google Drive...";
      c = "busy";
    } else if (ghErr) {
      t = "Erro: " + ghErr + " — os sites continuam salvos neste navegador e serão enviados depois.";
      c = "err";
    } else if (n) {
      t = n + " site(s) aguardando envio...";
      c = "busy";
    } else if (ghLoaded) {
      t =
        "Sincronizado" +
        (ghLast ? " às " + new Date(ghLast).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : "") +
        " · " +
        remote.length +
        " site(s) compartilhado(s)";
      c = "ok";
    } else {
      t = "Conectando...";
      c = "busy";
    }
    el.textContent = t;
    el.className = "gh-st " + c;
  }
  // junta histórico local, cópias recém-enviadas e a lista da nuvem (fica o mais novo de cada site)
  function allEntries() {
    var m = {};
    hLoad().forEach(function (e) {
      m[e.id] = e;
    });
    Object.keys(ghLocalCopy).forEach(function (id) {
      var c = ghLocalCopy[id];
      if (!m[id] || (c.updated || 0) > (m[id].updated || 0)) m[id] = c;
    });
    remote.forEach(function (s) {
      var l = m[s.id];
      if (!l || (s.updated || 0) > (l.updated || 0)) m[s.id] = s;
    });
    return Object.keys(m).map(function (k) {
      return m[k];
    });
  }
  // etiqueta de onde a coleta está: só neste PC, enviando ou compartilhada
  function whereTag(e) {
    if (!ghOn()) return "";
    var s = remote.filter(function (x) {
      return x.id === e.id;
    })[0];
    if (e.full === false) return '<span class="pill gh">☁ compartilhado</span>';
    if (ghPend[e.id]) return '<span class="pill">⏳ enviando</span>';
    if (s && (s.updated || 0) >= (e.updated || 0)) return '<span class="pill gh">☁ compartilhado</span>';
    return '<span class="pill">só neste PC</span>';
  }
  // desenha a tabela do histórico (filtro por nome, abrir, apagar, onde está)
  function renderHist() {
    var list = allEntries().sort(function (a, b) {
      return b.updated - a.updated;
    });
    var q = $("histFilter").value.trim().toLowerCase();
    var vis = list.filter(function (e) {
      return !q || String(e.ne).toLowerCase().indexOf(q) !== -1;
    });
    $("histCount").textContent = list.length ? vis.length + " de " + list.length + " coleta(s)" : "";
    var h =
      "<thead><tr><th>Site</th><th>Coletado em</th><th>Rodada 2 em</th><th>Atualizado em</th><th>Células</th><th>Placas</th><th>Conteúdo</th><th></th></tr></thead><tbody>";
    if (!vis.length)
      h +=
        '<tr><td colspan="8" class="muted">' +
        (list.length ? "Nenhum site corresponde ao filtro." : "Nenhum site no histórico ainda. Processe uma entrada para salvar.") +
        "</td></tr>";
    vis.forEach(function (e) {
      var f = flags(e);
      h +=
        '<tr class="' +
        (e.id === cur.id ? "cur" : "") +
        '"><td class="ne">' +
        esc(e.ne) +
        "</td><td>" +
        fmt(e.created) +
        "</td><td>" +
        (e.r2At ? fmt(e.r2At) : f.r2 ? '<span class="muted">sem registro</span>' : "—") +
        "</td><td>" +
        fmt(e.updated) +
        "</td><td>" +
        (e.cells || 0) +
        "</td><td>" +
        (e.boards || 0) +
        "</td><td>" +
        whereTag(e) +
        '<span class="pill ok">Rodada 1</span>' +
        (f.r2 ? '<span class="pill ok">Rodada 2</span>' : '<span class="pill">sem rodada 2</span>') +
        (f.ca ? '<span class="pill ok">edições CA</span>' : "") +
        (f.rru ? '<span class="pill ok">RRU Name</span>' : "") +
        (f.pw ? '<span class="pill ok">edições Potência</span>' : "") +
        '</td><td class="act"><button class="primary sm" type="button" data-hopen="' +
        esc(e.id) +
        '">' +
        (e.id === cur.id ? "Recarregar" : "Abrir") +
        '</button><button class="danger sm" type="button" data-hdel="' +
        esc(e.id) +
        '">Excluir</button></td></tr>';
    });
    $("histTbl").innerHTML = h + "</tbody>";
    var qs = $("histQuick"),
      keep = cur.id || "";
    qs.innerHTML =
      '<option value="">— histórico (' +
      list.length +
      ") —</option>" +
      list
        .map(function (e) {
          return (
            '<option value="' +
            esc(e.id) +
            '"' +
            (e.id === keep ? " selected" : "") +
            ">" +
            esc(e.ne) +
            " · " +
            fmt(e.updated) +
            "</option>"
          );
        })
        .join("");
    ghStatus();
  }
  // abre uma coleta salva: reprocessa a Rodada 1 e 2 e restaura as edições de todas as abas
  function openLocal(e) {
    // coleta mais nova deste site? (só ela recebe as leituras da RNC/RET/RanSharing feitas depois de salvar)
    var newest = !allEntries().some(function (x) {
        return x.ne === e.ne && x.id !== e.id && (x.updated || 0) > (e.updated || 0);
      }),
      stAt = e.stAt || e.created;
    loading = true;
    try {
      auxRestore(e);
      $("uniIn").value = e.r1;
      process(e.r1, e.id);
      cur.created = e.created;
      cur.stAt = e.stAt || null;
      cur.aux = newest ? auxLocal(e.ne) : e.aux || null;
      if (window.SITE_STATUS && window.SITE_STATUS.loadText)
        try {
          window.SITE_STATUS.loadText(e.r1, stAt);
        } catch (x) {
          console.warn("[Status]", x);
        }
      if (e.r2) {
        cur.r2 = e.r2;
        cur.r2At = e.r2At || null;
        $("in2").value = e.r2;
        $("btn2").click();
      }
      if (e.ca) window.CA_TOOL.setEdits(e.ca);
      window.PL_TOOL.setRru(e.rru || {});
      if (window.PW_TOOL) window.PW_TOOL.setEdits(e.pw || null);
      if (e.bl) {
        $("blNb").checked = !!e.bl.nb;
        $("input4G").value = e.bl.in4G || "";
        $("input5G").value = e.bl.in5G || "";
        $("input4G").dispatchEvent(new Event("input"));
        $("input5G").dispatchEvent(new Event("input"));
      }
    } finally {
      loading = false;
    }
    window.dispatchEvent(new CustomEvent("tb:site-open", { detail: { ne: e.ne } })); // abas 4, 6 e 10 releem o que veio na coleta
    if (JSON.stringify(cur.aux) !== JSON.stringify(e.aux || null)) scheduleSave();
    badges();
    renderHist();
    histMsg(
      "Site " + e.ne + " carregado (coleta de " + fmt(e.created) + (stAt !== e.created ? ", último status de " + fmt(stAt) : "") + ").",
      "ok"
    );
  }
  // abre pelo id: usa a cópia local ou baixa da nuvem se lá estiver mais nova
  function openEntry(id) {
    stFlush();
    var l = hLoad().filter(function (x) {
        return x.id === id;
      })[0],
      r = remote.filter(function (x) {
        return x.id === id;
      })[0];
    if (r && ghOn() && (!l || (r.updated || 0) > (l.updated || 0))) {
      histMsg("Baixando " + r.ne + " do histórico compartilhado...", "ok");
      rCall("a=get&id=" + encodeURIComponent(id))
        .then(function (d) {
          var e = d.site;
          var list = hLoad().filter(function (x) {
            return x.id !== id;
          });
          list.push(e);
          hWrite(list);
          openLocal(e);
        })
        .catch(function (err) {
          histMsg("Não consegui baixar o site: " + (err.message || err), "warn");
        });
      return;
    }
    if (l) openLocal(l);
  }
  $("histTbl").addEventListener("click", function (ev) {
    var o = ev.target.closest("[data-hopen]"),
      d = ev.target.closest("[data-hdel]");
    if (o) openEntry(o.getAttribute("data-hopen"));
    if (d) {
      var id = d.getAttribute("data-hdel"),
        e = allEntries().filter(function (x) {
          return x.id === id;
        })[0];
      var inGh =
        remote.some(function (x) {
          return x.id === id;
        }) && ghOn();
      if (
        !e ||
        !confirm(
          "Excluir o site " +
            e.ne +
            " (" +
            fmt(e.created) +
            ") do histórico" +
            (inGh ? " — deste navegador E do histórico compartilhado (some para todas as máquinas)" : "") +
            "?"
        )
      )
        return;
      hWrite(
        hLoad().filter(function (x) {
          return x.id !== id;
        })
      );
      delete ghPend[id];
      clearTimeout(ghTimers[id]);
      delete ghTimers[id];
      if (cur.id === id) cur.id = null;
      if (inGh) {
        ghRun(function () {
          return rCall(null, { a: "del", id: id }).then(function (d) {
            ghApplyIndex(d.index);
          });
        });
      }
      renderHist();
    }
  });
  $("histQuick").addEventListener("change", function () {
    if (this.value) {
      openEntry(this.value);
    }
  });
  $("histFilter").addEventListener("input", renderHist);
  $("histClear").addEventListener("click", function () {
    if (!hLoad().length || !confirm("Apagar o histórico guardado NESTE navegador? (o histórico compartilhado continua lá)")) return;
    localStorage.removeItem(HKEY);
    cur.id = null;
    renderHist();
    histMsg("Histórico deste navegador apagado.", "ok");
  });
  $("histExport").addEventListener("click", function () {
    var list = hLoad();
    if (!list.length) {
      histMsg("Histórico vazio.", "warn");
      return;
    }
    var b = new Blob([JSON.stringify({ app: "BaselineHuawei", v: 1, sites: list }, null, 1)], { type: "application/json" }),
      a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = "historico-baseline-huawei_" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  });
  $("histImport").addEventListener("change", function (ev) {
    var f = ev.target.files[0];
    if (!f) return;
    var rd = new FileReader();
    rd.onload = function () {
      try {
        var d = JSON.parse(rd.result),
          inc = Array.isArray(d) ? d : d.sites;
        if (!Array.isArray(inc)) throw new Error("formato");
        var list = hLoad(),
          ids = {},
          n = 0,
          chg = [];
        list.forEach(function (e) {
          ids[e.id] = e;
        });
        inc.forEach(function (e) {
          if (!e || !e.id || !e.r1) return;
          if (!ids[e.id] || (e.updated || 0) > (ids[e.id].updated || 0)) {
            ids[e.id] = e;
            n++;
            chg.push(e.id);
          }
        });
        if (
          hWrite(
            Object.keys(ids).map(function (k) {
              return ids[k];
            })
          )
        ) {
          chg.forEach(function (id) {
            ghQueue(id, 0);
          });
          renderHist();
          histMsg(
            n + " coleta(s) importada(s)/atualizada(s)" + (ghOn() && n ? " e enviada(s) ao histórico compartilhado" : "") + ".",
            "ok"
          );
        }
      } catch (x) {
        histMsg("Arquivo inválido — use um .json exportado por esta ferramenta.", "warn");
      }
      ev.target.value = "";
    };
    rd.readAsText(f);
  });
  $("ghSync").addEventListener("click", function () {
    ghFlush();
    ghPull();
  });
  setInterval(function () {
    if (ghOn() && !ghBusy && document.visibilityState === "visible") ghPull();
  }, 120000);
  window.addEventListener("focus", function () {
    if (ghOn() && !ghBusy && Date.now() - ghLast > 30000) ghPull();
  });

  // ---------- processamento ----------
  // inProc: a Rodada 2 reaberta pelo próprio processamento (mesma coleta salva) não troca de aba
  var inProc = false;
  // processa a Rodada 1 (marca inProc para a Rodada 2 reaberta não trocar de aba)
  function process(t, fromId) {
    inProc = true;
    try {
      return process0(t, fromId);
    } finally {
      inProc = false;
    }
  }
  // Rodada 1 → todas as abas: CA, Placas/Células, Potência, RET; acha o site e reaproveita a Rodada 2 salva se a coleta for a mesma
  function process0(t, fromId) {
    var caOk = window.CA_TOOL.run(t);
    window.PL_TOOL.run1(t);
    if (window.PW_TOOL) window.PW_TOOL.setText(t);
    cur.r1 = t;
    cur.r2 = "";
    cur.r2At = null;
    cur.created = null;
    cur.stAt = null;
    cur.ne = neFrom(t);
    cur.aux = auxLocal(cur.ne);
    $("neLbl").textContent = cur.ne;
    if (window.RETALD)
      try {
        window.RETALD.setText(t, cur.ne);
      } catch (e) {
        console.warn("[RET]", e);
      }
    if (window.ALMPORT)
      try {
        window.ALMPORT.setText(t, cur.ne); // aba 6 · alarmes externos (LST ALMPORT da Rodada 1)
      } catch (e) {
        console.warn("[ALMPORT]", e);
      }
    if (fromId) cur.id = fromId;
    else {
      var same = hLoad().filter(function (e) {
        return e.ne === cur.ne && e.r1 === t;
      })[0];
      cur.id = same ? same.id : null;
      cur.created = same ? same.created : null;
      cur.stAt = (same && same.stAt) || null;
      if (same && same.r2) {
        /* mesma coleta: mantém rodada 2 salva */ cur.r2 = same.r2;
        cur.r2At = same.r2At || null;
        $("in2").value = same.r2;
        $("btn2").click();
      }
    }
    return caOk;
  }
  // botão Processar da aba 1: processa o texto colado e salva no histórico
  function runAll() {
    var t = $("uniIn").value;
    if (!t.trim()) {
      $("parseMsg").textContent = "Cole o retorno ou carregue o arquivo.";
      return;
    }
    histMsg("");
    stFlush(); // a leitura ao vivo do site que estava aberto vai para a coleta dele antes da troca
    process(t, null);
    fillBaseline(true);
    badges();
    if (window.SITE_STATUS && window.SITE_STATUS.loadText)
      try {
        window.SITE_STATUS.loadText(t, cur.stAt || cur.created || Date.now());
      } catch (e) {
        console.warn("[Status]", e);
      }
    saveNow();
    if (cur.id) ghQueue(cur.id, 0);
    histMsg("Site " + cur.ne + " salvo no histórico" + (ghOn() ? " e compartilhado" : "") + ".", "ok");
  }
  $("uniGo").addEventListener("click", runAll);
  $("uniSample").addEventListener("click", function () {
    $("uniIn").value = window.CA_TOOL.sample;
    runAll();
  });
  $("uniReset").addEventListener("click", function () {
    if (!confirm("Limpar todos os dados da tela e começar uma nova apuração? (o histórico é mantido)")) return;
    stFlush();
    saveNow();
    $("uniIn").value = "";
    $("uniFile").value = "";
    window.CA_TOOL.clear();
    window.PL_TOOL.reset();
    if (window.PW_TOOL) window.PW_TOOL.reset();
    cur = { id: null, ne: "", r1: "", r2: "", r2At: null, created: null, stAt: null, aux: null };
    $("input4G").value = "";
    $("input5G").value = "";
    $("count4G").textContent = "0";
    $("count5G").textContent = "0";
    $("blFillMsg").textContent = "";
    badges();
    renderHist();
    histMsg("");
    show("in");
  });
  $("uniCopy").addEventListener("click", function () {
    var btn = this,
      txt = ALL_CMDS.join("\n");
    var done = function (ok) {
      var o = btn.textContent;
      btn.textContent = ok ? "Copiado!" : "Selecione e copie";
      setTimeout(function () {
        btn.textContent = o;
      }, 1500);
    };
    var fb = function () {
      try {
        var ta = document.createElement("textarea");
        ta.value = txt;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        var ok = document.execCommand("copy");
        ta.remove();
        done(ok);
      } catch (x) {
        done(false);
      }
    };
    if (navigator.clipboard && window.isSecureContext)
      navigator.clipboard.writeText(txt).then(function () {
        done(true);
      }, fb);
    else fb();
  });
  // lê os .txt soltos/arrastados na caixa da Rodada 1, junta na ordem e processa
  function readFiles(fs) {
    fs = [].slice.call(fs);
    if (!fs.length) return;
    var acc = [],
      n = 0;
    fs.forEach(function (f, i) {
      var rd = new FileReader();
      rd.onload = function () {
        acc[i] = rd.result;
        if (++n === fs.length) {
          $("uniIn").value = acc.join("\n");
          runAll();
        }
      };
      rd.readAsText(f);
    });
  }
  $("uniFile").addEventListener("change", function (e) {
    readFiles(e.target.files);
  });
  var ui = $("uniIn");
  ui.addEventListener("dragover", function (e) {
    e.preventDefault();
    ui.classList.add("drop-hl");
  });
  ui.addEventListener("dragleave", function () {
    ui.classList.remove("drop-hl");
  });
  ui.addEventListener("drop", function (e) {
    ui.classList.remove("drop-hl");
    if (e.dataTransfer.files.length) {
      e.preventDefault();
      readFiles(e.dataTransfer.files);
    }
  });
  // rodada 2: salva no histórico e atualiza indicadores
  $("btn2").addEventListener("click", function () {
    // terminou a Rodada 2 na aba Entrada (colada à mão ou pelo MAE) → vai direto para a aba 2 · Status do site
    var jump = !loading && !inProc && !$("pane-in").hidden && !!$("in2").value.trim();
    setTimeout(function () {
      if (!loading && cur.r1 && $("in2").value !== cur.r2) {
        cur.r2 = $("in2").value;
        cur.r2At = Date.now();
        saveNow();
        if (cur.id) ghQueue(cur.id, 0);
        histMsg("Rodada 2 de " + cur.ne + " registrada em " + fmt(cur.r2At) + ".", "ok");
      }
      if (window.PW_TOOL) window.PW_TOOL.render();
      // Rodada 2 → aba 2 · Status do site (DSP CLKSTAT com a placa de controle → card Sincronismo)
      if (window.SITE_STATUS && window.SITE_STATUS.addText && $("in2").value.trim())
        try {
          window.SITE_STATUS.addText($("in2").value, cur.r2At || Date.now());
        } catch (x) {
          console.warn("[Status]", x);
        }
      badges();
      if (jump) show("st");
    }, 0);
  });
  // edições nas abas (matriz CA, RRU Name, Baseline) → salva automaticamente
  ["pane-ca", "pane-ph", "pane-bl", "pane-pw"].forEach(function (p) {
    ["click", "change", "input"].forEach(function (ev) {
      $(p).addEventListener(ev, scheduleSave);
    });
  });
  ["input4G", "input5G"].forEach(function (id) {
    $(id).addEventListener("input", function () {
      setTimeout(badges, 0);
    });
  });
  window.addEventListener("beforeunload", function (ev) {
    if (saveT) saveNow();
    stFlush(true);
    if (Object.keys(ghTimers).length) {
      ghFlush();
      ev.preventDefault();
      ev.returnValue = "";
    }
  });
  // ---------- aba 7 · Potência: ⟳ Reler potência do site (sem refazer a Rodada 1) ----------
  // Roda só os LST de potência: LTE (PDSCHCFG + CELLDLPCPDSCHPA, guardados na Rodada 1) e 3G (LST ULOCELL:MODE=LOCALCELL,
  // guardados na Rodada 2). Troca as respostas antigas desses comandos pelas novas (o resto da coleta fica igual), reprocessa
  // e salva no histórico — Potência LTE/3G, RanSharing (RNC MAXTXPOWER) e Status leem a coleta atualizada.
  var PW_LTE = ["LST PDSCHCFG:;", "LST CELLDLPCPDSCHPA:;"],
    PW_NR = "LST NRDUCELLTRP:;";
  // comandos da releitura: LTE sempre; 5G (Max Transmit Power) só se a Rodada 1 trouxe alguma TRP
  function pwR1() {
    return /NR DU Cell TRP ID/i.test(cur.r1 || "") ? PW_LTE.concat(PW_NR) : PW_LTE.slice();
  }
  // comando normalizado para comparar (sem /*n*/, espaços e ; final, maiúsculo)
  function cmdKey(c) {
    return String(c || "")
      .replace(/\/\*\d+\*\//g, "")
      .replace(/\s+/g, "")
      .replace(/;+$/, "")
      .toUpperCase();
  }
  // a linha i começa um relatório? É o +++ ou o eco %%CMD%% que o helper põe logo acima dele (sem +++ no texto: qualquer eco)
  function repStart(lines, i, hasHdr) {
    var hdr = function (x) {
        return /^\s*\+\+\+/.test(x || "");
      },
      eco = function (x) {
        return /^\s*%%[^%]+%%\s*$/.test(x || "");
      };
    if (!hasHdr) return /^\s*%%[^%]+%%/.test(lines[i]);
    return hdr(lines[i]) ? !eco(lines[i - 1]) : eco(lines[i]) && hdr(lines[i + 1]);
  }
  // o comando k está na lista? (CLKSTAT e VSWRTEST valem com qualquer parâmetro: a leitura nova substitui a antiga)
  function hasKey(keys, k) {
    if (keys.indexOf(k) !== -1) return true;
    var p = (k.match(/^(DSPCLKSTAT|STRVSWRTEST):/) || [])[0];
    return (
      !!p &&
      keys.some(function (x) {
        return x.indexOf(p) === 0;
      })
    );
  }
  // tira da coleta os relatórios (+++ … %%CMD%% …) dos comandos refeitos e acrescenta as respostas novas
  // (parte sem eco, "To be continued", acompanha o comando anterior)
  function swapReports(text, keys, fresh) {
    var lines = String(text || "").split("\n"),
      out = [],
      chunk = [],
      head = true;
    var hasHdr = lines.some(function (l) {
      return /^\s*\+\+\+/.test(l);
    });
    var drop = false; // o último relatório com eco saiu?
    function flush() {
      if (!chunk.length) return;
      var m = null;
      for (var i = 0; i < chunk.length && !m; i++) m = chunk[i].match(/%%(?:\/\*\d+\*\/)?([^%\r\n]+)%%/);
      if (m) drop = hasKey(keys, cmdKey(m[1]));
      if (!drop) out = out.concat(chunk);
      chunk = [];
    }
    lines.forEach(function (l, i) {
      var start = repStart(lines, i, hasHdr);
      if (start) {
        if (head) {
          out = out.concat(chunk);
          chunk = [];
          head = false;
        } else flush();
      }
      chunk.push(l);
    });
    if (head) out = out.concat(chunk);
    else flush();
    return out.join("\n").replace(/\s+$/, "") + "\n" + fresh;
  }
  // Reler potência: roda os comandos no site e devolve o texto das respostas no formato da coleta (eco %%/*n*/CMD%%)
  async function pwRunCmds(ne, cmds) {
    var r = await window.MAE.api("/run", { ne: ne, cmds: cmds, stopOnError: false }),
      n = 0;
    if (!Array.isArray(r)) throw new Error("resposta inesperada do helper");
    if (r[0] && /^REG NE/.test(r[0].cmd) && !r[0].ok) throw new Error("REG NE falhou para " + ne);
    var txt = r
      .filter(function (x) {
        return !/^(REG|UNREG) NE/i.test(x.cmd || "");
      })
      .map(function (x) {
        n++;
        var resp = String(x.resp || "");
        if (!/%%[^%\r\n]+%%/.test(resp)) resp = "%%" + x.cmd + "%%\n" + resp; // garante o eco do comando
        return resp.replace(/%%(?!\/\*\d+\*\/)([^%\r\n]+)%%/g, function (_, c) {
          return "%%/*" + ++pwSerial + "*/" + c + "%%";
        });
      })
      .join("\n");
    return {
      txt: txt,
      n: n,
      bad: r
        .filter(function (x) {
          return !/^(REG|UNREG) NE/i.test(x.cmd || "") && !x.ok;
        })
        .map(function (x) {
          return x.cmd;
        })
    };
  }
  var pwSerial = 900000;
  $("pwReread").addEventListener("click", async function () {
    var btn = this,
      st = $("pwRereadSt"),
      M = window.MAE,
      ne = cur.ne;
    if (!cur.r1 || !ne || ne === "SEM-NOME") {
      st.textContent = "Carregue o site na aba Entrada primeiro (Rodada 1).";
      return;
    }
    if (!M) {
      st.textContent = "Painel do MAE não carregado.";
      return;
    }
    var s = M.state();
    if (!s.online || !s.logged) {
      st.textContent = "Conecte no MAE (aba Entrada → Executar no MAE).";
      return;
    }
    if (s.busy) {
      st.textContent = window.MAE.busyText();
      return;
    }
    var r2cmds = ($("cmdsRound2").textContent || "")
      .split("\n")
      .map(function (l) {
        return l.trim();
      })
      .filter(function (l) {
        return /^LST ULOCELL:MODE=LOCALCELL/i.test(l);
      });
    var has3g = r2cmds.length && !!cur.r2;
    var t0 = Date.now();
    btn.disabled = true;
    M.setBusy(true, "a releitura de potência (aba Potência)");
    st.textContent = "lendo potência em " + ne + " (" + (pwR1().length + (has3g ? r2cmds.length : 0)) + " comandos)…";
    try {
      var cmdsR1 = pwR1(),
        a = await pwRunCmds(ne, cmdsR1);
      var r1 = swapReports(cur.r1, cmdsR1.map(cmdKey), a.txt);
      cur.r1 = r1;
      $("uniIn").value = r1;
      $("in1").value = r1;
      if (window.PW_TOOL) window.PW_TOOL.setText(r1);
      var bad = a.bad;
      if (has3g) {
        var b = await pwRunCmds(ne, r2cmds);
        bad = bad.concat(b.bad);
        $("in2").value = swapReports($("in2").value || cur.r2, r2cmds.map(cmdKey), b.txt);
        $("btn2").click(); // reprocessa a Rodada 2 (Max Output Power 3G) e salva
      }
      saveNow();
      if (cur.id && ghOn()) ghQueue(cur.id, 0);
      st.textContent =
        "✔ potência relida às " +
        new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) +
        " (" +
        Math.round((Date.now() - t0) / 100) / 10 +
        " s" +
        (has3g ? "" : r2cmds.length ? " · 3G: rode a Rodada 2 uma vez" : "") +
        ")" +
        (bad.length ? " · com erro: " + bad.join(" ") : "");
      M.log("Potência relida em " + ne + (bad.length ? " (erro em " + bad.length + ")" : ""), bad.length ? "er" : "ok");
    } catch (e) {
      st.textContent = "✖ " + e.message;
    } finally {
      await M.api("/unreg", {}).catch(function () {});
      M.setBusy(false);
      btn.disabled = false;
      setTimeout(badges, 0);
    }
  });
  window.TB_PW_REREAD = { swap: swapReports, key: cmdKey };

  // ---------- modo manual (sem helper): copiar os comandos de uma aba e colar a resposta do MAE ----------
  // Abas 6 (Conexão física), 6 › RET e 7 (Potência): "📋 Copiar comandos" leva a lista LST/DSP para o cliente MML;
  // a saída colada no campinho troca na coleta (Rodada 1 / Rodada 2) só as respostas desses comandos e atualiza as abas.
  // comandos da Rodada 2 que estão na tela agora
  function r2Lines() {
    return ($("cmdsRound2").textContent || "")
      .split("\n")
      .map(function (l) {
        return l.trim();
      })
      .filter(function (l) {
        return /^[A-Z]{2,4} [A-Z0-9]+:.*;$/i.test(l);
      });
  }
  // separa um texto do MAE em relatórios por comando (cada +++ … ou, sem cabeçalho, cada %%CMD%%)
  function splitReports(text) {
    var lines = String(text || "")
        .replace(/\r/g, "")
        .split("\n"),
      out = [],
      chunk = [];
    var hasHdr = lines.some(function (l) {
      return /^\s*\+\+\+/.test(l);
    });
    function flush() {
      var m = null;
      for (var i = 0; i < chunk.length && !m; i++) m = chunk[i].match(/%%(?:\/\*\d+\*\/)?([^%\r\n]+)%%/);
      if (m) out.push({ key: cmdKey(m[1]), txt: chunk.join("\n") });
      else if (out.length && chunk.length) out[out.length - 1].txt += "\n" + chunk.join("\n"); // continuação do comando anterior
      chunk = [];
    }
    lines.forEach(function (l, i) {
      if (repStart(lines, i, hasHdr)) flush();
      chunk.push(l);
    });
    flush();
    return out;
  }
  // comandos ao vivo da aba 2 (a hora deles vira a hora do último status da coleta)
  function stKeys() {
    return ((window.SITE_STATUS_CORE && window.SITE_STATUS_CORE.CMDS) || [])
      .filter(function (c) {
        return !c.cfg;
      })
      .map(function (c) {
        return cmdKey(c.cmd);
      });
  }
  // o texto colado é de outro site? (nome depois do +++ que não aparece na coleta aberta) → devolve o nome
  function otherSite(text) {
    var names = function (t) {
      return (String(t || "").match(/^\s*\+\+\+[ \t]+\S+/gm) || []).map(function (l) {
        return l.replace(/^\s*\+\+\+\s+/, "").toUpperCase();
      });
    };
    var ok = names(cur.r1).concat(String(cur.ne).toUpperCase()),
      bad = names(text).filter(function (n) {
        return ok.indexOf(n) === -1;
      });
    return bad[0] || "";
  }
  function otherMsg(n) {
    return { ok: false, other: true, txt: "O texto colado é do site " + n + ", e o site aberto é " + cur.ne + ". Nada foi alterado." };
  }
  // resposta avulsa do helper ({cmd, resp}) → relatório completo, com +++ e o eco do comando
  function asReport(ne, x) {
    var t = String(x.resp || "").replace(/\r/g, ""),
      eco = "%%" + x.cmd + "%%",
      hasEco = /%%[^%\n]+%%/.test(t);
    if (/^\s*\+\+\+/m.test(t)) return hasEco ? t : t.replace(/^(\s*\+\+\+.*)$/m, "$1\n" + eco);
    var d = new Date(),
      p = function (n) {
        return (n < 10 ? "0" : "") + n;
      };
    return (
      "+++    " +
      ne +
      "        " +
      [d.getFullYear(), p(d.getMonth() + 1), p(d.getDate())].join("-") +
      " " +
      [p(d.getHours()), p(d.getMinutes()), p(d.getSeconds())].join(":") +
      "\n" +
      (hasEco ? "" : eco + "\n") +
      t
    );
  }
  // junta o texto colado na coleta: comando da Rodada 2 → in2, o resto → Rodada 1 (ok = filtro opcional de comandos aceitos;
  // only1 = ainda não há Rodada 2: tudo vai para a 1)
  function mergePasted(text, ok, only1) {
    var k2 = only1 ? [] : r2Lines().map(cmdKey),
      now = Date.now(),
      live = false,
      a1 = [],
      a2 = [],
      t1 = [],
      t2 = [];
    splitReports(text).forEach(function (r) {
      if (ok && !ok(r.key)) return;
      if (stKeys().indexOf(r.key) !== -1) live = true;
      var is2 = k2.indexOf(r.key) !== -1,
        ks = is2 ? a2 : a1;
      if (ks.indexOf(r.key) === -1) ks.push(r.key);
      (is2 ? t2 : t1).push(r.txt);
    });
    var r2 = $("in2").value || cur.r2 || "";
    // DSP CLKSTAT pode estar na Rodada 1 ou na 2: a leitura nova tira a antiga dos dois lugares
    var clk = a1.concat(a2).filter(function (k) {
      return /^DSPCLKSTAT:/.test(k);
    });
    if (clk.length && r2) r2 = swapReports(r2, clk, "");
    if (live) cur.stAt = now;
    return {
      n1: a1.length,
      n2: a2.length,
      r1: a1.length || clk.length ? swapReports(cur.r1, a1.concat(clk), t1.join("\n")) : cur.r1,
      r2: a2.length ? swapReports(r2, a2, t2.join("\n")) : r2
    };
  }
  // copia para a área de transferência e mostra "Copiado!" no botão
  function manCopy(txt, btn) {
    var done = function (ok) {
      if (!btn) return;
      var o = btn.textContent;
      btn.textContent = ok ? "Copiado!" : "Não copiou — selecione na mão";
      setTimeout(function () {
        btn.textContent = o;
      }, 1500);
    };
    var fb = function () {
      var ta = document.createElement("textarea");
      ta.value = txt;
      document.body.appendChild(ta);
      ta.select();
      var ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (e) {}
      ta.remove();
      done(ok);
    };
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(txt).then(function () {
        done(true);
      }, fb);
    else fb();
  }
  // grava a coleta atualizada no histórico
  function manSave() {
    saveNow();
    if (cur.id && ghOn()) ghQueue(cur.id, 0);
    setTimeout(badges, 0);
  }
  var hora = function () {
    return new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
  };
  var PW_KEYS = PW_LTE.concat(PW_NR).map(cmdKey);
  window.TB_MANUAL = {
    copy: manCopy,
    // Potência: LST PDSCHCFG + LST CELLDLPCPDSCHPA e os LST ULOCELL:MODE=LOCALCELL (3G) da Rodada 2
    pwCmds: function () {
      return pwR1().concat(
        r2Lines().filter(function (l) {
          return /^LST ULOCELL:MODE=LOCALCELL/i.test(l);
        })
      );
    },
    // Potência colada: troca só esses comandos e reprocessa Potência LTE/3G (como o ⟳ Reler potência)
    pwApply: function (text) {
      if (!cur.r1) return { ok: false, txt: "Carregue o site na aba Entrada primeiro (Rodada 1)." };
      if (otherSite(text)) return otherMsg(otherSite(text));
      var m = mergePasted(text, function (k) {
        return PW_KEYS.indexOf(k) !== -1 || /^LSTULOCELL:MODE=LOCALCELL/.test(k);
      });
      if (!m.n1 && !m.n2) return { ok: false, txt: "Não achei LST PDSCHCFG / CELLDLPCPDSCHPA / NRDUCELLTRP / ULOCELL no texto colado." };
      if (m.n1) {
        cur.r1 = m.r1;
        $("uniIn").value = m.r1;
        $("in1").value = m.r1;
        if (window.PW_TOOL) window.PW_TOOL.setText(m.r1);
      }
      if (m.n2) {
        $("in2").value = m.r2;
        $("btn2").click(); // reprocessa a Rodada 2 (3G) e salva
      }
      manSave();
      return { ok: true, txt: "✔ potência atualizada às " + hora() + " (" + (m.n1 + m.n2) + " resposta(s) colada(s))" };
    },
    // Conexão física: Rodada 1 inteira de placas/RRU/setores + Rodada 2 (BRDMFRINFO, SECTOR:SECTORID…)
    physCmds: function () {
      return (window.PL_TOOL.cmds || []).concat(r2Lines());
    },
    // texto colado com qualquer comando da coleta: troca as respostas e reprocessa todas as abas (Rodada 1 + 2)
    fullApply: function (text) {
      if (!cur.r1) return { ok: false, txt: "Carregue o site na aba Entrada primeiro (Rodada 1)." };
      if (otherSite(text)) return otherMsg(otherSite(text));
      var m = mergePasted(text);
      if (!m.n1 && !m.n2) return { ok: false, txt: "Não reconheci resposta MML no texto colado (esperado +++ … %%COMANDO%% … --- END)." };
      var id = cur.id,
        created = cur.created,
        stAt = cur.stAt,
        aux = cur.aux,
        r2At = m.n2 ? Date.now() : cur.r2At,
        r2 = m.r2;
      $("uniIn").value = m.r1;
      $("in1").value = m.r1;
      process(m.r1, id || null);
      if (id) cur.created = created;
      cur.stAt = stAt;
      cur.aux = aux;
      if (window.SITE_STATUS && window.SITE_STATUS.loadText)
        try {
          window.SITE_STATUS.loadText(m.r1, stAt || created || Date.now());
        } catch (x) {
          console.warn("[Status]", x);
        }
      if (r2.trim()) {
        $("in2").value = r2;
        cur.r2 = $("in2").value;
        cur.r2At = r2At;
        $("btn2").click();
      }
      manSave();
      return { ok: true, txt: "✔ atualizado às " + hora() + " (" + (m.n1 + m.n2) + " resposta(s) colada(s))" };
    },
    // texto de outro site? (null = é do site aberto, ou não há site aberto)
    other: function (text) {
      var n = cur.r1 ? otherSite(text) : "";
      return n ? otherMsg(n) : null;
    },
    // só guarda na coleta (histórico) as respostas de leitura coladas, sem reprocessar (a aba já leu sozinha — ex.: Status, RET).
    // quiet = página fechando (não chama a nuvem). Devolve { ok, txt }; other = o texto é de outro site
    keep: function (text, quiet) {
      if (!cur.r1) return { ok: false, txt: "Não salvo no histórico: carregue o site na aba Entrada." };
      if (otherSite(text)) return otherMsg(otherSite(text));
      var m = mergePasted(
        text,
        function (k) {
          return /^(LST|DSP|CHK|STRVSWRTEST)/.test(k);
        },
        !cur.r2
      );
      if (!m.n1 && !m.n2) return { ok: false, txt: "Não reconheci resposta MML no texto colado (esperado +++ … %%COMANDO%% … --- END)." };
      // texto colado na aba 1 e ainda não processado não é tocado
      if ($("uniIn").value === cur.r1) $("uniIn").value = m.r1;
      $("in1").value = m.r1;
      cur.r1 = m.r1;
      if (cur.r2 && $("in2").value === cur.r2) {
        $("in2").value = m.r2;
        cur.r2 = $("in2").value;
      }
      if (quiet) saveNow(true);
      else manSave();
      return { ok: true, txt: "✔ salvo no histórico às " + hora() + " (" + (m.n1 + m.n2) + " resposta(s))" };
    },
    // o mesmo, para respostas lidas pelo helper: list = [{cmd, resp}] do site ne (só guarda se for o site aberto;
    // resposta com erro não troca a leitura boa que já está na coleta)
    keepResp: function (ne, list, quiet) {
      if (!cur.r1 || String(ne).toUpperCase() !== String(cur.ne).toUpperCase()) return { ok: false };
      list = list.filter(function (x) {
        return x && !/^(REG|UNREG) NE/i.test(x.cmd || "") && /RETCODE\s*=\s*0\b/i.test(x.resp || "");
      });
      if (!list.length) return { ok: false };
      return window.TB_MANUAL.keep(
        list
          .map(function (x) {
            return asReport(cur.ne, x);
          })
          .join("\n"),
        quiet
      );
    },
    // um módulo gravou a leitura id (ver AUX) do site ne no navegador: marca a hora e leva para a coleta aberta
    aux: function (id, ne) {
      var k = AUX[id](ne),
        tm = auxTimes();
      tm[k] = Date.now();
      try {
        localStorage.setItem(AUXAT, JSON.stringify(tm));
      } catch (e) {}
      if (!cur.r1 || k !== AUX[id](cur.ne)) return;
      var a = {},
        novo = (auxLocal(cur.ne) || {})[id];
      // sempre na ordem de AUX (o histórico compara o texto do JSON para saber se mudou)
      Object.keys(AUX).forEach(function (x) {
        var v = x === id ? novo : (cur.aux || {})[x];
        if (v) a[x] = v;
      });
      cur.aux = a;
      manSave();
    },
    // relatórios de um comando dentro da coleta (texto completo, com o +++)
    reports: function (text, prefix) {
      return splitReports(text)
        .filter(function (r) {
          return r.key.indexOf(prefix) === 0;
        })
        .map(function (r) {
          return r.txt;
        });
    }
  };
  // liga um botão "Copiar comandos" e um campinho "colar resposta" (Ctrl+V) a uma aba
  function manBind(btnId, inId, stId, cmds, apply) {
    var b = $(btnId),
      inp = $(inId);
    if (b)
      b.addEventListener("click", function () {
        var c = cmds();
        if (!c.length) {
          $(stId).textContent = "Carregue o site na aba Entrada primeiro.";
          return;
        }
        manCopy(c.join("\n"), b);
      });
    if (inp)
      inp.addEventListener("paste", function (e) {
        var cd = e.clipboardData || window.clipboardData,
          txt = cd ? cd.getData("text") : "";
        e.preventDefault();
        inp.value = "";
        if (!txt.trim()) return;
        var r = apply(txt);
        $(stId).textContent = r.ok ? r.txt : "✖ " + r.txt;
      });
  }
  manBind("pwCopyCmds", "pwPasteIn", "pwRereadSt", window.TB_MANUAL.pwCmds, window.TB_MANUAL.pwApply);
  // Placas & Células (aba 5): mesma lista da Conexão física (Rodada 1 de placas/RRU/setores/células + Rodada 2); colar reprocessa todas as abas
  manBind("plCopyCmds", "plPasteIn", "plPasteSt", window.TB_MANUAL.physCmds, window.TB_MANUAL.fullApply);
  // Conexão física: depois de colar, as edições pendentes da aba saem (o site já está com elas, como no ⟳ Atualizar do MAE)
  manBind("physCopyCmds", "physPasteIn", "physRefreshSt", window.TB_MANUAL.physCmds, function (t) {
    var r = window.TB_MANUAL.fullApply(t);
    if (r.ok && $("resetEdits")) $("resetEdits").click();
    return r;
  });

  renderHist();
  ghPull();
  badges();
  show("in");
})();
