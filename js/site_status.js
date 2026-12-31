/* site_status.js — aba 2 · Status do site (painel ao vivo).
   Roda no site, pelo helper (window.MAE.api("/run")), LST ALMAF + DSP BRD/RRU/CELL/ULOCELL/NRCELL/NRDUCELL
   e, só na 1ª leitura do site ou no "Atualizar agora", os de configuração (LST RRU, LST ULOCELL, LST NRDUCELL — nomes).
   · Ao abrir a aba atualiza na hora; com a aba aberta, a cada 15 s (contagem regressiva no topo).
   · Aba fechada ou navegador minimizado: não consulta o MAE.
   · Comando que o site não suporta (ex.: 5G num site sem NR) é pulado nas atualizações automáticas.
   Núcleo sem DOM: js/site_status_core.js (window.SITE_STATUS_CORE). Exporta window.SITE_STATUS. */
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
  var C = window.SITE_STATUS_CORE,
    pane = $("pane-st");
  if (!pane) return;
  if (!C) {
    pane.innerHTML = '<div class="card"><p class="muted">Núcleo da aba (js/site_status_core.js) não carregado.</p></div>';
    return;
  }

  var LS_COL = "siteStatus.colunas",
    LS_ORD = "siteStatus.ordem",
    LS_W = "siteStatus.larguras";
  var ACOLS = [
    { k: "sev", h: "Severity", w: "80px" },
    { k: "id", h: "ID", w: "62px" },
    { k: "name", h: "Alarm name", w: "22%" },
    { k: "time", h: "Alarm raised time", w: "124px" },
    { k: "loc", h: "Location info", w: "" },
    { k: "sp", h: "Special info", w: "17%" },
    { k: "sp1", h: "Special info1", w: "12%" }
  ];
  var EVERY = 15000,
    BUSY_RETRY = 3000,
    LS_F = "siteStatus.filtros.v2",
    LS_P = "siteStatus.pausado";
  // Estado da aba (nomes curtos): S = estado (site, respostas, modelo, eventos, filtros, VSWR, licença…);
  // C = SITE_STATUS_CORE (núcleo sem DOM); SH = estado do compartilhamento dos filtros na planilha; m = modelo montado por C.build
  var S = {
    site: "",
    followLoaded: true,
    lastLoaded: "",
    phase: "idle",
    nextAt: 0,
    running: false,
    paused: false,
    lastAt: 0,
    lastDur: 0,
    model: null,
    resp: null,
    cfg: {},
    events: [],
    skip: {},
    naMsg: {},
    changed: {},
    snap: false,
    showHidden: false,
    openAlm: {},
    mainSlot: {},
    ord: loadJSON(LS_ORD, null),
    colW: loadJSON(LS_W, null) || {},
    filtersOpen: false,
    filters: loadFilters(),
    regd: false
  };
  try {
    S.paused = localStorage.getItem(LS_P) === "1";
  } catch (e) {}
  // lê um JSON do localStorage; devolve d se não existir ou estiver corrompido
  function loadJSON(k, d) {
    try {
      var v = JSON.parse(localStorage.getItem(k) || "null");
      return v == null ? d : v;
    } catch (e) {
      return d;
    }
  }
  // ordem das colunas da tabela de alarmes (salva pelo usuário + colunas novas no fim)
  function colOrder() {
    var o = loadJSON(LS_COL, []),
      keys = ACOLS.map(function (c) {
        return c.k;
      });
    o = (Array.isArray(o) ? o : []).filter(function (k) {
      return keys.indexOf(k) >= 0;
    });
    keys.forEach(function (k) {
      if (o.indexOf(k) < 0) o.push(k);
    });
    return o;
  }
  var SEVR = { critical: 1, major: 2, minor: 3, warning: 4 };
  // valor usado para ordenar um alarme pela coluna k (severidade e ID numéricos, resto texto)
  function sortVal(a, k) {
    if (k === "sev") return SEVR[a.sev] || 9;
    if (k === "id") return parseInt(a.id, 10) || 0;
    if (k === "time") return a.time || "";
    if (k === "loc") return a.loc || "";
    if (k === "sp") return a.sp || "";
    if (k === "sp1") return a.sp1 || "";
    return String(a.name || "").toLowerCase();
  }
  // ordena os alarmes pela coluna escolhida; empate → severidade e depois o mais recente
  function sortAlarms(list) {
    var o = S.ord;
    if (!o || !o.k) return list;
    return list.slice().sort(function (x, y) {
      var a = sortVal(x, o.k),
        b = sortVal(y, o.k),
        r = a < b ? -1 : a > b ? 1 : 0;
      return (o.d === "desc" ? -r : r) || SEVR[x.sev] - SEVR[y.sev] || String(y.time).localeCompare(String(x.time));
    });
  }
  // filtros de alarme salvos neste PC (ou o padrão)
  function loadFilters() {
    try {
      var f = JSON.parse(localStorage.getItem(LS_F) || "null");
      if (Array.isArray(f)) return f;
    } catch (e) {}
    return JSON.parse(JSON.stringify(C.DEFAULT_FILTERS));
  }
  function saveLocal() {
    try {
      localStorage.setItem(LS_F, JSON.stringify(S.filters));
    } catch (e) {}
  }
  // ---- filtros compartilhados: planilha do histórico (Apps Script, aba "alm_filtros") — valem para todo mundo
  var SH = { st: "loading", at: "", busy: false, t: null, lastGet: 0 };
  function hUrl() {
    return window.TB_HIST_URL || "";
  }
  // usuário logado no MAE (vai junto no filtro, "criado por")
  function me() {
    try {
      return (window.MAE && window.MAE.state().user) || "";
    } catch (e) {
      return "";
    }
  }
  // aplica a lista de filtros que veio da planilha, mantendo os que estão sendo digitados agora
  function applyShared(list) {
    var editing = S.filters.filter(function (f) {
      return !String(f.t || "").trim();
    });
    S.filters = (list || [])
      .map(function (x) {
        return { f: x.f, t: x.t, on: x.on !== false, by: x.by || "", at: x.at || "" };
      })
      .concat(editing);
    saveLocal();
    rebuild(false);
  }
  // baixa os filtros compartilhados da planilha (no máx. 1 vez por minuto, a não ser forçado)
  function pullFilters(force) {
    var u = hUrl();
    if (!u) {
      SH.st = "off";
      return;
    }
    if (!force && Date.now() - SH.lastGet < 60000) return;
    SH.lastGet = Date.now();
    fetch(u + "?a=alm_flt&t=" + Date.now(), { cache: "no-store" })
      .then(function (r) {
        return r.json();
      })
      .then(function (d) {
        if (!d || !d.ok || !Array.isArray(d.filters)) {
          SH.st = "old";
          renderAlarms(S.model);
          return;
        }
        SH.st = "ok";
        SH.at = d.at || "";
        if (!d.at && !d.filters.length) {
          pushFilters();
          return;
        } // planilha nova: sobe os filtros deste navegador
        var ae = document.activeElement;
        if (ae && ae.closest && ae.closest("#pane-st .flt")) return; // não atrapalha quem está digitando
        applyShared(d.filters);
      })
      .catch(function () {
        SH.st = "err";
        renderAlarms(S.model);
      });
  }
  // envia os filtros para a planilha (com atraso curto, para juntar várias edições)
  function pushFilters() {
    var u = hUrl();
    if (!u || SH.st === "old") return;
    clearTimeout(SH.t);
    SH.t = setTimeout(function () {
      SH.busy = true;
      renderFltState();
      fetch(u, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          a: "alm_flt",
          by: me(),
          filters: S.filters.filter(function (f) {
            return String(f.t || "").trim();
          })
        })
      })
        .then(function (r) {
          return r.json();
        })
        .then(function (d) {
          SH.busy = false;
          if (!d || !d.ok || !Array.isArray(d.filters)) {
            SH.st = "old";
            renderAlarms(S.model);
            return;
          }
          SH.st = "ok";
          SH.at = d.at || "";
          SH.lastGet = Date.now();
          var ae = document.activeElement;
          if (ae && ae.closest && ae.closest("#pane-st .flt")) {
            renderFltState();
            return;
          }
          applyShared(d.filters);
        })
        .catch(function () {
          SH.busy = false;
          SH.st = "err";
          renderAlarms(S.model);
        });
    }, 700);
  }
  function saveFilters() {
    saveLocal();
    pushFilters();
  }
  // texto do status dos filtros compartilhados (salvando, ok, Apps Script antigo, erro)
  function fltStateTxt() {
    return SH.busy
      ? "Salvando na planilha…"
      : SH.st === "ok"
        ? "✓ Compartilhado: vale para todos que usam a ferramenta" +
          (SH.at ? " · última alteração " + new Date(SH.at).toLocaleString("pt-BR") : "")
        : SH.st === "old"
          ? "⚠ O Apps Script do histórico ainda não tem os filtros compartilhados — por enquanto valem só neste navegador (veja o README)."
          : SH.st === "err"
            ? "⚠ Sem conexão com a planilha — usando a última cópia deste navegador."
            : SH.st === "off"
              ? "Filtros só neste navegador."
              : "Carregando filtros da planilha…";
  }
  function renderFltState() {
    var e = $("ssFltSt");
    if (e) {
      e.textContent = fltStateTxt();
      e.className = "fst " + (SH.st === "ok" && !SH.busy ? "ok" : SH.st === "old" || SH.st === "err" ? "wr" : "");
    }
  }

  // ---------------------------------------------------------------- estilo
  var P = "#pane-st ";
  var css = document.createElement("style");
  css.textContent = [
    "#pane-st{--ok:#0f9d58;--okbg:#e6f6ee;--okfg:#0b6b3c;--wr:#e08a00;--wrbg:#fff4de;--wrfg:#8a4b00;--dn:#d92d20;--dnbg:#fdeceb;--dnfg:#a8160c;--na:#98a2b3;--nabg:#f1f3f6;--line:#e6e9ef}",
    P +
      ".ss-card{background:#fff;border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin:0 0 14px;box-shadow:0 1px 2px rgba(16,24,40,.04)}",
    P + ".ss-h{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 12px}",
    P + ".ss-h h3{margin:0;font-size:15px;font-weight:700;letter-spacing:.01em}",
    P + ".ss-h .cpy{padding:3px 9px;font-size:12px}",
    P + ".ss-h .sp{flex:1}" + P + ".ss-h .hint{font-size:12px;color:var(--c-muted)}",
    P + ".n{font:700 11.5px var(--font);border-radius:10px;padding:2px 8px;background:var(--nabg);color:var(--c-text2)}",
    // barra do topo
    P +
      ".ss-bar{display:flex;align-items:center;gap:14px 24px;flex-wrap:wrap;position:sticky;top:var(--head-h,64px);z-index:20;padding:14px 18px;border-left:6px solid var(--na)}",
    P +
      ".ss-bar.ok{border-left-color:var(--ok)}" +
      P +
      ".ss-bar.warn{border-left-color:var(--wr)}" +
      P +
      ".ss-bar.down{border-left-color:var(--dn)}",
    P + ".ss-id{display:flex;flex-direction:column;gap:6px;min-width:0;flex:1 1 380px}",
    P + ".ss-l1{display:flex;align-items:center;gap:12px;flex-wrap:wrap}",
    P +
      "#ssSite{font:700 22px var(--mono);letter-spacing:.02em;border:1px solid transparent;border-radius:8px;padding:2px 8px;margin-left:-8px;width:250px;background:transparent;color:var(--c-text)}",
    P + "#ssSite:hover{border-color:var(--line)}" + P + "#ssSite:focus{border-color:var(--c-accent);outline:0;background:#fff}",
    P +
      ".vd{font:800 12px var(--font);letter-spacing:.08em;border-radius:7px;padding:5px 11px;color:#fff;background:var(--na);text-transform:uppercase}",
    P + ".vd.ok{background:var(--ok)}" + P + ".vd.warn{background:var(--wr)}" + P + ".vd.down{background:var(--dn)}",
    P + ".ss-sum{display:flex;gap:6px 14px;flex-wrap:wrap;font-size:13px;color:#344054}",
    P + ".ss-sum span{display:inline-flex;align-items:center;gap:6px}",
    P + ".ss-follow{font-size:11.5px;color:var(--c-muted)}" + P + ".ss-follow a{color:var(--c-accent);cursor:pointer}",
    P + ".ss-clock{display:flex;align-items:center;gap:10px}",
    P + ".ring{position:relative;width:48px;height:48px}",
    P + ".ring svg{width:48px;height:48px;transform:rotate(-90deg)}" + P + ".ring circle{fill:none;stroke-width:4.5}",
    P +
      ".ring .bg{stroke:var(--line)}" +
      P +
      ".ring .fg{stroke:var(--c-accent);stroke-linecap:round;transition:stroke-dashoffset .25s linear}",
    P +
      ".ring b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 15px var(--font);font-variant-numeric:tabular-nums}",
    P + ".ring.run svg{animation:ssSpin .9s linear infinite}" + P + ".ring.pause .fg{stroke:var(--na)}",
    "@keyframes ssSpin{to{transform:rotate(270deg)}}",
    P + ".ss-ctx b{display:block;font-size:13px}" + P + ".ss-ctx span{font-size:12px;color:var(--c-muted)}",
    P + ".ss-act{display:flex;gap:8px;flex-wrap:wrap;align-items:center}",
    P +
      ".ss-act .ss-paste{margin-left:auto;width:150px;max-width:40vw;font-size:12px;padding:4px 8px;border:1px solid var(--c-border);border-radius:6px;background:var(--c-surface);color:var(--c-text)}",
    P + ".ss-msg{margin:-4px 0 14px;padding:9px 14px;border-radius:10px;font-size:13px}",
    P +
      ".ss-msg.warn{background:var(--wrbg);color:var(--wrfg)}" +
      P +
      ".ss-msg.err{background:var(--dnbg);color:var(--dnfg)}" +
      P +
      ".ss-msg.info{background:var(--c-info-bg);color:#1d4b8f;border:1px solid #c9dcfb}",
    // indicadores
    P + ".led{display:inline-block;width:9px;height:9px;border-radius:50%;background:var(--na);flex:0 0 9px}",
    P + ".led.ok{background:var(--ok)}" + P + ".led.warn{background:var(--wr)}",
    P + ".led.down{background:var(--dn);animation:ssPulse 1.6s infinite}",
    "@keyframes ssPulse{0%{box-shadow:0 0 0 0 rgba(217,45,32,.45)}70%{box-shadow:0 0 0 7px rgba(217,45,32,0)}100%{box-shadow:0 0 0 0 rgba(217,45,32,0)}}",
    P +
      ".pl{display:inline-block;font:600 12px var(--font);border-radius:6px;padding:2px 8px;white-space:nowrap;background:var(--nabg);color:var(--c-text2)}",
    P +
      ".why{display:block;margin-top:3px;font:600 11.5px var(--font);color:var(--dnfg);white-space:normal;cursor:help}" +
      P +
      ".why.warn{color:var(--wrfg)}",
    P +
      ".pl.ok{background:var(--okbg);color:var(--okfg)}" +
      P +
      ".pl.warn{background:var(--wrbg);color:var(--wrfg)}" +
      P +
      ".pl.down{background:var(--dnbg);color:var(--dnfg)}",
    P + ".chg td{animation:ssFlash 2.5s ease-out 1}@keyframes ssFlash{0%{background:#fff1a8}100%{background:transparent}}",
    "@media (prefers-reduced-motion:reduce){" + P + ".led.down," + P + ".chg td," + P + ".ring.run svg{animation:none}}",
    // alarmes
    P +
      ".al{border:1px solid var(--line);border-left:5px solid var(--na);border-radius:10px;padding:10px 14px;margin:0 0 8px;background:#fff}",
    P +
      ".al.critical{border-left-color:var(--c-danger)}" +
      P +
      ".al.major{border-left-color:#f04438}" +
      P +
      ".al.minor{border-left-color:#f79009}" +
      P +
      ".al.warning{border-left-color:#2e90fa}",
    P + ".al.hid{opacity:.55;background:var(--c-alt)}",
    P + ".al-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap}",
    P + ".sev{font:800 10.5px var(--font);letter-spacing:.06em;text-transform:uppercase;border-radius:5px;padding:3px 8px}",
    P +
      ".sev.critical{background:var(--c-danger);color:#fff}" +
      P +
      ".sev.major{background:var(--c-danger-bg);color:var(--c-danger)}" +
      P +
      ".sev.minor{background:#fef0c7;color:#93370d}" +
      P +
      ".sev.warning{background:#d1e9ff;color:#175cd3}",
    P + ".al-nm{font-size:14.5px;font-weight:700}",
    P + ".al-id{font:12px var(--mono);color:var(--c-muted)}",
    P +
      ".al-tm{margin-left:auto;text-align:right;font-size:12.5px;white-space:nowrap}" +
      P +
      ".al-tm b{font-weight:600}" +
      P +
      ".al-tm span{color:var(--c-muted);margin-left:6px}",
    P + ".al-f{display:grid;grid-template-columns:96px minmax(0,1fr);gap:4px 10px;margin:8px 0 0;font-size:12px}",
    P + ".al-f dt{color:var(--c-muted);font-weight:600;padding-top:3px}" + P + ".al-f dd{margin:0;display:flex;flex-wrap:wrap;gap:4px}",
    P + ".kv{display:inline-flex;border:1px solid var(--line);border-radius:6px;overflow:hidden;font:12px var(--mono);background:#fff}",
    P +
      ".kv i{font-style:normal;background:var(--c-bg);color:var(--c-muted);padding:1px 6px;border-right:1px solid var(--line)}" +
      P +
      ".kv b{font-weight:600;color:var(--c-text);padding:1px 6px}",
    P +
      ".hide{border:1px solid var(--line);background:#fff;border-radius:5px;padding:1px 6px;font-size:11px;cursor:pointer;color:var(--c-faint);line-height:1.3}" +
      P +
      ".hide:hover{color:var(--c-accent);border-color:var(--c-accent);background:#fff}",
    P + ".at-wrap{border:1px solid var(--line);border-radius:10px;overflow:auto;max-height:420px}",
    P + "table.at{width:100%;min-width:980px;border-collapse:collapse;table-layout:fixed;font:12.5px var(--font)}",
    P +
      ".at th{position:sticky;top:0;z-index:1;background:var(--c-alt);text-align:left;font:700 11.5px var(--font);color:#344054;padding:7px 8px;border-bottom:1px solid var(--line);border-right:1px solid var(--c-line2);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    P +
      ".at td{padding:4px 8px;border-bottom:1px solid var(--c-line2);border-right:1px solid var(--c-bg);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;vertical-align:middle;font-family:var(--font)}",
    P + ".at tr.ar{cursor:pointer}" + P + ".at tr.ar:hover td{background:var(--c-bg)}" + P + ".at tr.open td{background:var(--c-ghost)}",
    P + ".at tr.hid td{color:var(--c-faint)}" + P + ".at tr.hid .sv{opacity:.5}",
    P + ".at td.mono{font-family:var(--mono)}" + P + ".at td.an{font-weight:600;color:#1d4ed8}",
    P + ".at td.tm{font-variant-numeric:tabular-nums}",
    P + ".at td.tx{font-family:var(--mono);font-size:12px;color:#344054}",
    P + ".sv{display:block;text-align:center;font:600 12px var(--font);border-radius:3px;padding:2px 0;color:var(--c-text)}",
    P +
      ".sv.critical{background:#e5484d;color:#fff}" +
      P +
      ".sv.major{background:#f97316}" +
      P +
      ".sv.minor{background:#facc15}" +
      P +
      ".sv.warning{background:#60a5fa;color:#fff}",
    P + ".at tr.ad td{white-space:normal;background:var(--c-alt);padding:8px 12px 10px}" + P + ".at tr.ad .al-f{margin:0}",
    P +
      ".at th[data-col]{cursor:pointer;user-select:none}" +
      P +
      ".at th[data-col]:hover{background:var(--c-line2)}" +
      P +
      ".at th.srt{color:#1d4ed8}",
    P +
      ".at th .rz{position:absolute;top:0;right:0;width:8px;height:100%;cursor:col-resize;z-index:2;touch-action:none}" +
      P +
      ".at th .rz:hover," +
      P +
      ".at th .rz.on{background:linear-gradient(to right,transparent 5px,var(--c-accent) 5px,var(--c-accent) 7px,transparent 7px)}" +
      P +
      ".at.rsz,.at.rsz *{cursor:col-resize!important;user-select:none}" +
      P +
      ".at th.drg{opacity:.45}" +
      P +
      ".at th.dov{box-shadow:inset 3px 0 0 var(--c-accent)}" +
      P +
      "#ssColReset{font-weight:500;color:var(--c-accent);cursor:pointer;font-size:11px}",
    P +
      ".fr .by{font-size:11px;color:var(--c-muted);min-width:70px}" +
      P +
      ".fst{display:block;margin-top:4px;font-size:12px}" +
      P +
      ".fst.ok{color:var(--okfg)}" +
      P +
      ".fst.wr{color:var(--wrfg);font-weight:600}",
    P +
      ".sc{display:inline-flex;gap:4px}" +
      P +
      ".sc b{min-width:38px;text-align:center;font:700 12px var(--font);border-radius:3px;padding:2px 6px;border:1px solid rgba(0,0,0,.12)}",
    P +
      ".sc b.critical{background:#e5484d;color:#fff}" +
      P +
      ".sc b.major{background:#f97316}" +
      P +
      ".sc b.minor{background:#facc15}" +
      P +
      ".sc b.warning{background:#60a5fa;color:#fff}",
    P + ".ss-empty{padding:16px;text-align:center;color:var(--c-muted);font-size:13px;border:1px dashed var(--line);border-radius:10px}",
    P + ".ss-empty.good{color:var(--okfg);background:var(--okbg);border:0}",
    P + ".flt{background:var(--c-alt);border:1px solid var(--line);border-radius:10px;padding:10px 12px;margin:0 0 12px}",
    P + ".flt p{margin:0 0 8px;font-size:12.5px;color:var(--c-muted)}",
    P + ".fr{display:flex;gap:8px;align-items:center;margin:0 0 6px}",
    P +
      ".fr select," +
      P +
      ".fr input[type=text]{border:1px solid var(--line);border-radius:6px;padding:5px 8px;font:13px var(--font);background:#fff}",
    P + ".fr input[type=text]{flex:1 1 auto;min-width:120px}",
    P +
      ".fr .x{border:0;background:none;color:var(--c-muted);font-size:18px;cursor:pointer;line-height:1}" +
      P +
      ".fr .x:hover{color:var(--dn)}",
    P + "label.tg{display:inline-flex;gap:6px;align-items:center;font-size:12.5px;color:var(--c-muted);cursor:pointer}",
    // tabelas (hardware e células)
    P + ".ss-grid{display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,1fr);gap:14px;align-items:start}",
    "@media (max-width:1250px){" + P + ".ss-grid{grid-template-columns:1fr}}",
    P +
      ".sub{display:flex;align-items:center;gap:8px;font:700 11.5px var(--font);color:var(--c-muted);text-transform:uppercase;letter-spacing:.06em;margin:16px 0 6px}",
    P + ".ss-h+.sub{margin-top:0}",
    P + "table.tb{width:100%;border-collapse:collapse;font:13px var(--font)}",
    P +
      ".tb th{text-align:left;font:600 11px var(--font);color:var(--c-muted);padding:6px 8px;border-bottom:1px solid var(--line);white-space:nowrap}",
    P + ".tb td{padding:6px 8px;border-bottom:1px solid var(--c-line2);vertical-align:middle;font-family:var(--font)}",
    P + ".tb tr:last-child td{border-bottom:0}",
    P + ".tb tr.down td{background:var(--c-danger-bg2)}" + P + ".tb tr.warn td{background:var(--c-note-bg)}",
    P + ".tb td.led-c{width:18px;padding-right:0}",
    P +
      ".lic-it{max-height:340px;overflow:auto}" +
      P +
      ".lic-it td.mo{max-width:280px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    P +
      ".pos{font:700 13.5px var(--mono)!important;white-space:nowrap}" +
      P +
      ".pos i{font-style:normal;color:#c0c6d0;margin:0 3px;font-weight:400}",
    P + ".ty{font-weight:700;letter-spacing:.02em}",
    P + ".nm{font-family:var(--mono)!important;font-size:12.5px}",
    P +
      ".ab{display:inline-block;margin-left:6px;font:700 10.5px var(--font);background:var(--dn);color:#fff;border-radius:9px;padding:1px 6px;cursor:pointer;transition:transform .12s}" +
      P +
      ".ab:hover{transform:scale(1.12)}",
    "@keyframes ssFlash{0%,50%,100%{background:transparent}25%,75%{background:#ffe08a}}",
    P + ".at tr.flash td{animation:ssFlash 1.25s ease-in-out 2}" + P + ".at tr.flash td:first-child{box-shadow:inset 4px 0 0 #e0a100}",
    "@media (prefers-reduced-motion:reduce){" + P + ".at tr.flash td{animation:none;background:#ffe08a}}",
    P + ".tech{font:800 11px var(--font);color:#fff;border-radius:5px;padding:2px 7px;letter-spacing:.04em}",
    P + ".tech.LTE{background:#3F5FBF}" + P + ".tech.UMTS{background:var(--c-umts)}" + P + ".tech.NR{background:#1C7C72}",
    P + ".na-note{font-size:12.5px;color:var(--c-muted);padding:10px 0 0}",
    P +
      ".at .act{display:flex;gap:4px;align-items:center}" +
      P +
      ".clr{border:1px solid var(--line);background:#fff;border-radius:5px;padding:2px 5px;line-height:0;cursor:pointer;color:var(--c-muted)}" +
      P +
      ".clr:hover{color:#fff;background:var(--c-accent);border-color:var(--c-accent)}",
    P +
      ".tb.sy td{padding:7px 8px}" +
      P +
      ".tb.sy td.sk{width:180px;color:var(--c-muted);font-weight:600;font-size:12.5px}" +
      P +
      ".mono{font-family:var(--mono)}" +
      P +
      ".map{margin-left:8px;font-size:12px;color:var(--c-accent)}",
    P +
      ".tb th.r," +
      P +
      ".tb td.r{text-align:right}" +
      P +
      ".tb td.ue{font:700 13px var(--mono)!important;font-variant-numeric:tabular-nums}" +
      P +
      ".tb td.ue.z{color:#b0b6c0;font-weight:400}",
    P +
      ".vw{font:700 14px var(--mono)}" +
      P +
      ".vw.down{color:var(--dnfg)}" +
      P +
      ".vw.warn{color:var(--wrfg)}" +
      P +
      ".vw.ok{color:var(--okfg)}",
    P + ".lim{font-size:11px;color:var(--c-muted);margin-left:6px}",
    P +
      ".vbar{height:6px;border-radius:4px;background:var(--line);overflow:hidden;margin:8px 0 4px}" +
      P +
      ".vbar i{display:block;height:100%;background:var(--c-accent);transition:width .4s}",
    P +
      ".vmsg{font-size:12.5px;color:var(--c-muted);margin:2px 0 8px}" +
      P +
      ".vmsg.ok{color:var(--okfg)}" +
      P +
      ".vmsg.er{color:var(--dnfg)}",
    // rodapé
    P +
      "details.ss-card{padding:0}" +
      P +
      "details.ss-card>summary{cursor:pointer;padding:13px 18px;font-weight:700;font-size:14px;list-style:none;display:flex;align-items:center;gap:10px}",
    P + "details.ss-card>summary::-webkit-details-marker{display:none}",
    P + "details.ss-card>summary::before{content:'▸';color:var(--c-muted)}" + P + "details.ss-card[open]>summary::before{content:'▾'}",
    P + "details.ss-card>div{padding:0 18px 14px}",
    P + ".ev{list-style:none;margin:0;padding:0;max-height:260px;overflow:auto;font-size:12.5px}",
    P + ".ev li{display:flex;gap:8px;align-items:center;padding:4px 0;border-bottom:1px solid var(--c-line2)}",
    P + ".ev time{font:11.5px var(--mono);color:var(--c-muted)}",
    P + "details.raw{border:1px solid var(--line);border-radius:8px;margin:0 0 6px}",
    P + "details.raw summary{cursor:pointer;padding:6px 10px;font-size:12.5px;display:flex;gap:8px;align-items:center}",
    P + "details.raw summary code{font:700 12px var(--mono)}",
    P +
      "details.raw pre{margin:0;max-height:280px;overflow:auto;background:var(--mono-bg);color:var(--c-ghost-h);font:12px/1.4 var(--mono);padding:10px 12px;border-radius:0 0 8px 8px;white-space:pre}",
    "@media (max-width:820px){" +
      P +
      ".ss-bar{position:static}" +
      P +
      "#ssSite{font-size:18px;width:100%}" +
      P +
      ".al-tm{margin-left:0;text-align:left}" +
      P +
      ".al-f{grid-template-columns:1fr!important}" +
      P +
      ".al-f dt{padding:4px 0 0}}"
  ].join("\n");
  document.head.appendChild(css);

  // ---------------------------------------------------------------- estrutura
  pane.innerHTML =
    '<div class="ss-card ss-bar" id="ssBar">' +
    '<div class="ss-id"><div class="ss-l1"><input id="ssSite" list="ssNeList" autocomplete="off" spellcheck="false" placeholder="SITE" title="Clique para trocar o site">' +
    '<datalist id="ssNeList"></datalist><span class="vd" id="ssVd">—</span></div>' +
    '<div class="ss-sum" id="ssSum"></div><span class="ss-follow" id="ssFollow"></span></div>' +
    '<div class="ss-clock"><div class="ring" id="ssRing"><svg viewBox="0 0 48 48"><circle class="bg" cx="24" cy="24" r="20"/>' +
    '<circle class="fg" id="ssArc" cx="24" cy="24" r="20" stroke-dasharray="125.66" stroke-dashoffset="125.66"/></svg><b id="ssSec">–</b></div>' +
    '<div class="ss-ctx"><b id="ssPhase">Aguardando</b><span id="ssLast">Nenhuma leitura ainda</span></div></div>' +
    '<div class="ss-act"><button class="ghost" type="button" id="ssCopyAll" title="Copia o status inteiro como texto alinhado, pronto para colar no WhatsApp">📋 Copiar tudo</button><button class="ghost" type="button" id="ssImgAll" title="Copia o status inteiro como uma imagem com a logo da Telebit">🖼 Copiar como imagem</button><button class="ghost" type="button" id="ssCopyCmds" title="Copia a lista de comandos (LST/DSP) para rodar no WinFiol/MAE na mão, sem o helper">📋 Copiar comandos</button><button class="primary" type="button" id="ssNow">⟳ Atualizar agora</button><button class="ghost" type="button" id="ssPause">Pausar</button><input type="text" id="ssPasteIn" class="ss-paste" spellcheck="false" placeholder="colar resposta ⌃V" title="Clique aqui e cole (Ctrl+V) a saída do MAE para montar o status — modo manual, sem helper"></div>' +
    "</div>" +
    '<div id="ssMsg"></div>' +
    '<section class="ss-card" id="ssAlmSec"></section>' +
    '<div class="ss-grid"><section class="ss-card" id="ssHwSec"></section><section class="ss-card" id="ssCellSec"></section></div>' +
    '<div class="ss-grid"><section class="ss-card" id="ssVswrSec"></section><div><section class="ss-card" id="ssSyncSec"></section><section class="ss-card" id="ssRetSec"></section><section class="ss-card" id="ssLicSec"></section></div></div>' +
    '<div class="ss-grid"><details class="ss-card" id="ssEvSec"></details><details class="ss-card" id="ssRawSec"></details></div>';

  // ---------------------------------------------------------------- utilidades
  function visible() {
    return !pane.hidden && !document.hidden;
  }
  function loadedSite() {
    var l = $("neLbl");
    return l ? (l.textContent || "").split("·")[0].trim() : "";
  }
  function hhmmss(t) {
    return t ? new Date(t).toLocaleTimeString("pt-BR") : "—";
  }
  function parseT(s) {
    var m = String(s || "").match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() : 0;
  }
  function age(s) {
    var t = parseT(s);
    if (!t) return "";
    var m = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (m < 1) return "agora";
    if (m < 60) return "há " + m + " min";
    var h = Math.floor(m / 60);
    if (h < 48) return "há " + h + " h" + (m % 60 ? " " + (m % 60) + " min" : "");
    return "há " + Math.floor(h / 24) + " dias";
  }
  function shortT(s) {
    var t = parseT(s);
    if (!t) return esc(s);
    var d = new Date(t),
      p = function (n) {
        return (n < 10 ? "0" : "") + n;
      };
    return (
      p(d.getDate()) + "/" + p(d.getMonth() + 1) + "/" + String(d.getFullYear()).slice(2) + " " + p(d.getHours()) + ":" + p(d.getMinutes())
    );
  }
  function fmtT(s) {
    var t = parseT(s);
    return t ? new Date(t).toLocaleString("pt-BR") : esc(s);
  }
  function led(l) {
    return '<span class="led ' + (l || "na") + '"></span>';
  }
  function pill(s, title) {
    return s && s.v
      ? '<span class="pl ' + s.l + '"' + (title ? ' title="' + esc(title) + '"' : "") + ">" + esc(s.v) + "</span>"
      : '<span class="pl">—</span>';
  }
  var SEVTXT = { critical: "Critical", major: "Major", minor: "Minor", warning: "Warning" };
  var VDTXT = { ok: "Site OK", warn: "Atenção", down: "Falha", na: "Sem dados" };
  function msg(t, type) {
    $("ssMsg").innerHTML = t ? '<div class="ss-msg ' + (type || "warn") + '">' + t + "</div>" : "";
  }
  function cmdOf(k) {
    return C.CMDS.filter(function (c) {
      return c.key === k;
    })[0];
  }

  // ---------------------------------------------------------------- relógio
  function paintClock() {
    var ring = $("ssRing"),
      arc = $("ssArc"),
      sec = $("ssSec"),
      ph = $("ssPhase");
    ring.className = "ring" + (S.running ? " run" : S.paused ? " pause" : "");
    if (S.running) {
      sec.textContent = "";
      ph.textContent = "Atualizando…";
      arc.style.strokeDashoffset = "95";
    } else if (S.paused) {
      sec.textContent = "II";
      ph.textContent = "Pausado";
      arc.style.strokeDashoffset = "0";
    } else if (S.nextAt) {
      var left = Math.max(0, S.nextAt - Date.now()),
        tot = S.phase === "busy" ? BUSY_RETRY : EVERY,
        s = Math.ceil(left / 1000);
      sec.textContent = s;
      ph.textContent = S.phase === "busy" ? "MAE ocupado · tenta em " + s + " s" : "Próxima em " + s + " s";
      arc.style.strokeDashoffset = String(125.66 * (1 - left / tot));
    } else {
      sec.textContent = "–";
      ph.textContent = visible() ? "Aguardando" : "Parado";
      arc.style.strokeDashoffset = "125.66";
    }
    $("ssLast").textContent = !S.lastAt
      ? "Nenhuma leitura ainda"
      : S.snap
        ? "Foto da coleta · " +
          new Date(S.lastAt).toLocaleString("pt-BR", {
            day: "2-digit",
            month: "2-digit",
            year: "2-digit",
            hour: "2-digit",
            minute: "2-digit"
          })
        : "Leitura " + hhmmss(S.lastAt) + " · " + (S.lastDur / 1000).toFixed(1).replace(".", ",") + " s";
    $("ssPause").textContent = S.paused ? "▶ Retomar" : "Pausar";
    $("ssNow").disabled = S.running;
  }
  function schedule(ms, phase) {
    S.phase = phase || "wait";
    S.nextAt = S.paused || !visible() ? 0 : Date.now() + ms;
    paintClock();
  }
  setInterval(function () {
    if (!visible()) {
      if (S.nextAt) {
        S.nextAt = 0;
        paintClock();
      }
      if (S.regd && !S.running && window.MAE && !window.MAE.state().busy) {
        S.regd = false;
        window.MAE.api("/unreg", {}).catch(function () {});
      }
      return;
    }
    if (S.nextAt && !S.running && !S.paused && Date.now() >= S.nextAt) refresh(false);
    else paintClock();
  }, 250);
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) keepFlush();
    if (visible() && !S.paused) refresh(false);
  });

  // ---------------------------------------------------------------- site
  function syncSite() {
    var l = loadedSite();
    if (l && l !== S.lastLoaded) {
      S.lastLoaded = l;
      if (S.followLoaded || !S.site) setSite(l, true);
    }
    if (!S.site && $("maeSite") && $("maeSite").value.trim()) setSite($("maeSite").value.trim(), true);
    paintFollow();
  }
  // troca o site da aba (follow = segue o site carregado na aba 1); limpa a leitura anterior
  function setSite(ne, follow) {
    ne = String(ne || "").trim();
    var hit = window.MAE
      ? (window.MAE.neList() || []).filter(function (n) {
          return n.name.toUpperCase() === ne.toUpperCase();
        })[0]
      : null;
    if (hit) ne = hit.name;
    if (ne !== S.site) {
      S.site = ne;
      S.model = S.resp = null;
      S.licMsg = null;
      S.events = [];
      S.changed = {};
      renderAll();
    }
    S.followLoaded = !!follow;
    $("ssSite").value = ne;
    paintFollow();
  }
  // texto abaixo do nome: se a aba segue o site da aba 1 ou foi digitado à mão
  function paintFollow() {
    var l = S.lastLoaded || loadedSite();
    $("ssFollow").innerHTML = !S.site
      ? "Digite o site ou carregue um na aba 1"
      : S.followLoaded || !l || l === S.site
        ? "Segue o site carregado na aba 1 · clique no nome para trocar"
        : 'Site digitado à mão · <a id="ssBack">voltar para ' + esc(l) + "</a>";
  }
  $("ssSite").addEventListener("change", function () {
    setSite(this.value, this.value.trim() === loadedSite());
    refresh(true);
  });
  $("ssSite").addEventListener("keydown", function (e) {
    if (e.key === "Enter") this.blur();
  });
  $("ssSite").addEventListener("focus", function () {
    var l = window.MAE ? window.MAE.neList() || [] : [];
    if ($("ssNeList").childElementCount !== l.length)
      $("ssNeList").innerHTML = l
        .map(function (n) {
          return '<option value="' + esc(n.name) + '">' + esc(n.type) + "</option>";
        })
        .join("");
  });

  // ---------------------------------------------------------------- leitura no MAE
  var LINK =
    ' na <a data-goto="in" style="cursor:pointer;color:inherit;font-weight:700;text-decoration:underline">aba 1 · Executar no MAE</a> — esta aba tenta de novo sozinha.';
  // DSP CLKSTAT precisa da placa de controle: usa o slot achado no DSP BRD (antes disso, o padrão SRN=0,SN=7 da UMPT)
  function dynCmd(c, site) {
    return c.key === "clk" && S.mainSlot[site] ? "DSP CLKSTAT:" + S.mainSlot[site] + ";" : c.cmd;
  }
  // leitura ao vivo no MAE (a cada 15 s com a aba visível): roda os comandos de status, guarda a configuração
  // que não muda (cfg) em cache, monta o modelo e redesenha; erros e MAE ocupado reagendam sozinhos
  // ---- último status no histórico ----
  // KQ = respostas da leitura ao vivo ainda não guardadas na coleta (comando → resposta), do site KQ.site.
  // Vão para o histórico no "Atualizar agora", ao sair da aba, ao minimizar/fechar e a cada 5 min (não a cada 15 s: o histórico vai à nuvem)
  var KQ = { site: "", r: {}, last: 0 },
    KEEP_GAP = 5 * 60000;
  function keepLater(site, list) {
    if (KQ.site !== site) KQ = { site: site, r: {}, last: KQ.last };
    list.forEach(function (x) {
      if (x && x.cmd) KQ.r[x.cmd.split(":")[0] === "DSP CLKSTAT" ? "clk" : x.cmd] = x;
    });
  }
  function keepFlush(quiet) {
    var l = Object.keys(KQ.r).map(function (k) {
      return KQ.r[k];
    });
    if (!l.length || !window.TB_MANUAL) return;
    KQ.r = {};
    KQ.last = Date.now();
    window.TB_MANUAL.keepResp(KQ.site, l, quiet);
  }
  async function refresh(manual) {
    if (S.running) return;
    syncSite();
    var M = window.MAE;
    if (!M) {
      msg("Painel do MAE (mae_bridge.js) não carregado.", "err");
      return schedule(EVERY, "blocked");
    }
    var stt = M.state();
    if (!stt.online) {
      // sem helper, a aba 2 trabalha no copia-e-cola: não mostra aviso de helper (fica só na aba 1)
      if (!S.snap) msg("");
      return schedule(EVERY, "blocked");
    }
    if (!stt.logged) {
      msg(snapNote() + "Faça login no MAE" + LINK, S.snap ? "info" : "warn");
      return schedule(EVERY, "blocked");
    }
    if (!S.site) {
      msg("Escolha o site (clique no nome no topo) ou carregue um site na aba 1.");
      return schedule(EVERY, "blocked");
    }
    if (S.vswrJob || S.clearing || S.licBusy) {
      return schedule(BUSY_RETRY, "busy");
    }
    if (stt.busy) {
      msg("O MAE está executando outra tarefa. A leitura roda assim que ele liberar.");
      return schedule(BUSY_RETRY, "busy");
    }
    var site = S.site,
      cache = S.cfg[site] || (S.cfg[site] = {});
    var cmds = C.CMDS.filter(function (c) {
      if (manual) return true;
      if (S.skip[site + "|" + c.key]) return false;
      return !c.cfg || !cache[c.cmd];
    });
    S.running = true;
    S.nextAt = 0;
    paintClock();
    if (!S.model) renderAll();
    var t0 = Date.now();
    try {
      // 1ª leitura: DSP CLKSTAT vai com o padrão SRN=0,SN=7; se o DSP BRD mostrar a placa de controle em outro slot, repete logo abaixo
      var clkLater =
        !S.mainSlot[site] &&
        cmds.some(function (c) {
          return c.key === "clk";
        });
      var r = await M.api("/run", {
        ne: site,
        cmds: cmds.map(function (c) {
          return c.dyn ? dynCmd(c, site) : c.cmd;
        }),
        stopOnError: false
      });
      if (!Array.isArray(r)) throw new Error("Resposta inesperada do helper.");
      if (r[0] && /^REG NE/.test(r[0].cmd) && !r[0].ok)
        throw new Error(
          "REG NE falhou para " +
            site +
            ": " +
            String(r[0].resp || "")
              .trim()
              .split("\n")
              .pop()
        );
      if (site !== S.site) return;
      S.regd = true;
      var resp = {};
      r.forEach(function (x) {
        if (!/^REG NE/.test(x.cmd)) resp[x.cmd] = x;
      });
      C.CMDS.forEach(function (c) {
        if (c.cfg && resp[c.cmd]) cache[c.cmd] = resp[c.cmd];
        if (!resp[c.cmd] && c.cfg && cache[c.cmd]) resp[c.cmd] = cache[c.cmd];
        if (!resp[c.cmd] && S.naMsg[site + "|" + c.key])
          resp[c.cmd] = { resp: "RETCODE = 1  " + S.naMsg[site + "|" + c.key], cached: true };
      });
      S.resp = resp;
      S.lastAt = Date.now();
      S.lastDur = S.lastAt - t0;
      S.snap = false;
      keepLater(site, r);
      rebuild(true);
      var mb = C.mainBoard(S.model.hw);
      if (mb) S.mainSlot[site] = "SRN=" + mb.srn + ",SN=" + mb.slot;
      if (clkLater && S.mainSlot[site] && S.mainSlot[site] !== "SRN=0,SN=7" && site === S.site) {
        delete resp["DSP CLKSTAT:SRN=0,SN=7;"]; // a leitura no slot padrão não vale: a placa de controle está em outro slot
        var ck = "DSP CLKSTAT:" + S.mainSlot[site] + ";",
          r2 = await M.api("/run", { ne: site, cmds: [ck], stopOnError: false });
        (Array.isArray(r2) ? r2 : []).forEach(function (x) {
          if (!/^(REG|UNREG) NE/.test(x.cmd)) resp[x.cmd] = x;
        });
        keepLater(site, Array.isArray(r2) ? r2 : []);
        S.resp = resp;
        rebuild(false);
      }
      C.CMDS.forEach(function (c) {
        var k = site + "|" + c.key,
          cm = S.model.cmd[c.key];
        if (cm.st === "na" && !c.dyn) {
          S.skip[k] = true;
          S.naMsg[k] = cm.msg;
        } else if (manual) {
          delete S.skip[k];
          delete S.naMsg[k];
        }
      });
      msg("");
      if (manual || pane.hidden || Date.now() - KQ.last > KEEP_GAP) keepFlush();
    } catch (e) {
      msg("Falha na leitura de " + esc(site) + ": " + esc(e.message) + " — nova tentativa em 15 s.", "err");
    } finally {
      S.running = false;
      if (!S.model) renderAll();
      // o card da licença foi desenhado durante a leitura (botões travados): redesenha já liberado (v8.16 — antes ficava sempre cinza)
      else renderLic(S.model);
      schedule(EVERY, "wait");
    }
  }
  // monta o modelo a partir das respostas; newRead = leitura nova → registra os eventos (o que mudou) e destaca as mudanças
  function rebuild(newRead) {
    if (!S.resp) return renderAll();
    var m = C.build(S.resp, { filters: S.filters });
    if (newRead) {
      S.changed = {};
      if (S.model) {
        C.diff(S.model, m).forEach(function (ev) {
          S.events.unshift({ at: S.lastAt, l: ev.l, t: ev.t });
        });
        var lv = {};
        S.model.hw.forEach(function (h) {
          lv["hw:" + h.key] = h.level;
        });
        ["LTE", "UMTS", "NR"].forEach(function (t) {
          S.model.cells[t].forEach(function (c) {
            lv[t + ":" + c.id] = c.level;
          });
        });
        m.hw.forEach(function (h) {
          var p = lv["hw:" + h.key];
          if (p && p !== h.level) S.changed["hw:" + h.key] = 1;
        });
        ["LTE", "UMTS", "NR"].forEach(function (t) {
          m.cells[t].forEach(function (c) {
            var p = lv[t + ":" + c.id];
            if (p && p !== c.level) S.changed[t + ":" + c.id] = 1;
          });
        });
      } else S.events.unshift({ at: S.lastAt, l: m.verdict, t: "Primeira leitura de " + S.site + ": " + VDTXT[m.verdict] });
      S.events = S.events.slice(0, 80);
    }
    S.model = m;
    renderAll();
  }

  // ---------------------------------------------------------------- desenho
  // enquanto a 1ª leitura do site roda: skeleton (brilho passando) no lugar de "Aguardando leitura…"
  function waitBox() {
    return S.running
      ? '<div class="skel" role="status" aria-label="Lendo no MAE…"><i></i><i></i><i></i><i></i></div>'
      : '<div class="ss-empty">Aguardando leitura…</div>';
  }
  // redesenha todos os cards da aba
  function renderAll() {
    var m = S.model;
    renderBar(m);
    renderAlarms(m);
    renderHw(m);
    renderCells(m);
    renderVswr(m);
    renderRet(m);
    renderSync(m);
    renderLic(m);
    renderEvents();
    renderRaw(m);
    badge(m);
  }
  // selo da aba 2 no menu (OK / ATENÇÃO / FALHA)
  function badge(m) {
    var b = $("bdg-st");
    if (!b) return;
    if (!m || m.verdict === "na") {
      b.textContent = "";
      b.style.background = b.style.color = "";
      return;
    }
    b.textContent = m.verdict === "ok" ? "OK" : m.verdict === "down" ? "FALHA" : "ATENÇÃO";
    b.style.background = m.verdict === "ok" ? "" : m.verdict === "down" ? "#fdeceb" : "#fff4de";
    b.style.color = m.verdict === "ok" ? "" : m.verdict === "down" ? "#a8160c" : "#8a4b00";
  }
  // barra do topo: veredito do site e resumo dos problemas
  function renderBar(m) {
    var v = m ? m.verdict : "na";
    $("ssBar").className = "ss-card ss-bar " + v;
    $("ssVd").className = "vd " + v;
    $("ssVd").textContent = m ? VDTXT[v] : "—";
    $("ssSum").innerHTML = !m
      ? '<span class="muted">' + (S.site ? "Aguardando a primeira leitura…" : "Nenhum site escolhido") + "</span>"
      : m.issues.length
        ? m.issues
            .map(function (i) {
              return "<span>" + led(i.l) + esc(i.t) + "</span>";
            })
            .join("")
        : "<span>" + led("ok") + "Placas, rádios e células no ar · nenhum alarme crítico ou maior</span>";
  }
  function flat(list) {
    return (
      list
        .map(function (p) {
          return (p.k ? p.k + "=" : "") + p.v;
        })
        .join(", ") || "—"
    );
  }
  // célula <td> da tabela de alarmes para a coluna k
  function cell(a, k) {
    if (k === "sev") return '<td><span class="sv ' + a.sev + '">' + SEVTXT[a.sev] + "</span></td>";
    if (k === "id") return '<td class="mono">' + esc(a.id) + "</td>";
    if (k === "name") return '<td class="an">' + esc(a.name) + "</td>";
    if (k === "time") return '<td class="tm" title="' + esc(fmtT(a.time) + " · " + age(a.time)) + '">' + shortT(a.time) + "</td>";
    var v = flat(k === "loc" ? a.locKv : k === "sp" ? a.spKv : a.sp1Kv);
    return '<td class="tx" title="' + esc(v) + '">' + esc(v) + "</td>";
  }
  function chips(list) {
    return list.length
      ? list
          .map(function (p) {
            return '<span class="kv">' + (p.k ? "<i>" + esc(p.k) + "</i>" : "") + "<b>" + esc(p.v) + "</b></span>";
          })
          .join("")
      : '<span class="muted">—</span>';
  }
  // card de alarmes: tabela estilo Current Alarms do MAE, filtros, ocultos, ordenação, detalhe ao clicar e limpar alarme
  function renderAlarms(m) {
    var ac = m ? m.almCount : null;
    var hd =
      '<div class="ss-h"><h3>Alarmes ativos</h3>' +
      (m
        ? '<span class="n">' +
          m.visible.length +
          "</span>" +
          '<span class="sc">' +
          ["critical", "major", "minor", "warning"]
            .map(function (s) {
              return '<b class="' + s + '" title="' + SEVTXT[s] + '">' + ac[s] + "</b>";
            })
            .join("") +
          "</span>"
        : "") +
      '<span class="sp"></span>' +
      (m && m.hiddenCount
        ? '<label class="tg"><input type="checkbox" id="ssShowHid"' +
          (S.showHidden ? " checked" : "") +
          "> mostrar filtrados (" +
          m.hiddenCount +
          ")</label>"
        : "") +
      '<button class="ghost sm" type="button" id="ssFltBtn">⚙ Filtros (' +
      S.filters.filter(function (f) {
        return f.on !== false && f.t;
      }).length +
      ")</button></div>";
    var flt = !S.filtersOpen
      ? ""
      : '<div class="flt"><p>Alarme que bate com um filtro ativo <b>não aparece</b> e não conta no status do site, em todos os sites. <span id="ssFltSt"></span></p>' +
        S.filters
          .map(function (f, i) {
            return (
              '<div class="fr" data-i="' +
              i +
              '"><input type="checkbox" data-k="on"' +
              (f.on !== false ? " checked" : "") +
              ' title="Ativo">' +
              '<select data-k="f"><option value="any"' +
              (f.f === "any" ? " selected" : "") +
              '>Qualquer campo contém</option><option value="name"' +
              (f.f === "name" ? " selected" : "") +
              '>Alarm name contém</option><option value="id"' +
              (f.f === "id" ? " selected" : "") +
              ">ID do alarme =</option></select>" +
              '<input type="text" data-k="t" value="' +
              esc(f.t) +
              '" placeholder="ex.: X2 · 29204 · Xn"><span class="by">' +
              (f.by ? "por " + esc(f.by) : "") +
              '</span><button type="button" class="x" data-del="' +
              i +
              '" title="Remover (para todos)">×</button></div>'
            );
          })
          .join("") +
        '<div class="fr"><button class="ghost sm" type="button" id="ssFltAdd">+ Adicionar filtro</button><button class="ghost sm" type="button" id="ssFltDef">Restaurar padrão</button></div></div>';
    var body;
    if (!m) body = waitBox();
    else if (m.cmd.alm.st !== "ok")
      body =
        '<div class="ss-empty">LST ALMAF ' +
        (m.cmd.alm.st === "na"
          ? "não suportado: " + esc(m.cmd.alm.msg)
          : m.cmd.alm.st === "err"
            ? "com erro: " + esc(m.cmd.alm.msg)
            : "não executado") +
        "</div>";
    else {
      var list = sortAlarms(
        m.alarms.filter(function (a) {
          return S.showHidden || !a.hidden;
        })
      );
      var order = colOrder(),
        cols = order.map(function (k) {
          return ACOLS.filter(function (c) {
            return c.k === k;
          })[0];
        });
      var customCols =
        !!S.ord ||
        Object.keys(S.colW).length > 0 ||
        order.join() !==
          ACOLS.map(function (c) {
            return c.k;
          }).join();
      var wFix = cols.every(function (c) {
        return S.colW[c.k] > 0;
      });
      S._list = list;
      body = !list.length
        ? '<div class="ss-empty good">✓ Nenhum alarme ativo' +
          (m.hiddenCount ? " (fora " + m.hiddenCount + " filtrado" + (m.hiddenCount > 1 ? "s" : "") + ")" : "") +
          "</div>"
        : '<div class="at-wrap"><table class="at"' +
          (wFix ? ' style="width:' + tableW(cols) + 'px;min-width:0"' : "") +
          "><colgroup>" +
          cols
            .map(function (c) {
              var w = S.colW[c.k] > 0 ? S.colW[c.k] + "px" : c.w;
              return '<col data-w="' + c.k + '"' + (w ? ' style="width:' + w + '"' : "") + ">";
            })
            .join("") +
          '<col class="u-w-104"></colgroup>' +
          "<thead><tr>" +
          cols
            .map(function (c) {
              var on = S.ord && S.ord.k === c.k;
              return (
                '<th draggable="true" data-col="' +
                c.k +
                '" title="Clique para ordenar · arraste para mudar a ordem · puxe a borda direita para alargar (duplo clique na borda ajusta ao texto)"' +
                (on ? ' class="srt"' : "") +
                ">" +
                c.h +
                (on ? (S.ord.d === "desc" ? " ▼" : " ▲") : "") +
                '<span class="rz" data-rz="' +
                c.k +
                '"></span></th>'
              );
            })
            .join("") +
          "<th>" +
          (customCols ? '<a id="ssColReset" title="Voltar a ordem e a ordenação padrão">padrão</a>' : "") +
          "</th></tr></thead><tbody>" +
          list
            .map(function (a, i) {
              var open = !!S.openAlm[a.uid];
              var fl = S.flash && Date.now() < S.flash.until && S.flash.uids.indexOf(a.uid) >= 0;
              return (
                '<tr class="ar' +
                (a.hidden ? " hid" : "") +
                (open ? " open" : "") +
                (fl ? " flash" : "") +
                '" data-alm="' +
                esc(a.uid) +
                '" title="Clique para ver os campos completos">' +
                cols
                  .map(function (c) {
                    return cell(a, c.k);
                  })
                  .join("") +
                '<td><div class="act">' +
                (a.csn
                  ? '<button type="button" class="clr" data-clr="' +
                    i +
                    '" title="Limpar este alarme no site (RMV ALMFLT:CSN=' +
                    esc(a.csn) +
                    ';)">' +
                    ERASER +
                    "</button>"
                  : "") +
                (a.hidden
                  ? ""
                  : '<button type="button" class="hide" data-hide="' +
                    i +
                    '" title="Criar filtro pelo ID ' +
                    esc(a.id) +
                    ' (não mostrar mais)">ocultar</button>') +
                "</div></td></tr>" +
                (open
                  ? '<tr class="ad"><td colspan="' +
                    (cols.length + 1) +
                    '"><dl class="al-f"><dt>Categoria</dt><dd>' +
                    esc(a.cat || "—") +
                    (a.csn ? ' <span class="muted">· CSN ' + esc(a.csn) + "</span>" : "") +
                    "</dd>" +
                    "<dt>Location info</dt><dd>" +
                    chips(a.locKv) +
                    "</dd><dt>Special info</dt><dd>" +
                    chips(a.spKv) +
                    "</dd><dt>Special info1</dt><dd>" +
                    chips(a.sp1Kv) +
                    "</dd></dl></td></tr>"
                  : "")
              );
            })
            .join("") +
          "</tbody></table></div>";
    }
    $("ssAlmSec").innerHTML = hd + flt + body;
    renderFltState();
  }
  function tableW(cols) {
    return (
      cols.reduce(function (t, c) {
        return t + (S.colW[c.k] || 100);
      }, 0) + 104
    );
  }
  function pos(h) {
    return '<span class="pos">' + esc(h.cab) + "<i>/</i>" + esc(h.srn) + "<i>/</i>" + esc(h.slot) + "</span>";
  }
  // linha da tabela de hardware (placa ou RRU) com estado, alarmes e nome
  function hwRow(h, rf) {
    var ab =
      h.alarms && h.alarms.length
        ? '<span class="ab" data-hwalm="' +
          esc(h.key) +
          '" title="' +
          esc(
            h.alarms
              .map(function (a) {
                return a.name + " (" + a.id + ")";
              })
              .join("\n") + "\n\nClique para mostrar na tabela de alarmes"
          ) +
          '">⚠ ' +
          h.alarms.length +
          "</span>"
        : "";
    var extra = [h.op.v && h.op.l !== "ok" ? "Operational State: " + h.op.v : "", h.blocked ? "Administrative State: " + h.admin : ""]
      .concat(
        h.rruSt
          .filter(function (s) {
            return s.l !== "ok";
          })
          .map(function (s) {
            return s.k + ": " + s.v;
          })
      )
      .filter(Boolean);
    return (
      '<tr class="' +
      (h.level === "ok" ? "" : h.level) +
      (S.changed["hw:" + h.key] ? " chg" : "") +
      '"' +
      (extra.length ? ' title="' + esc(extra.join("\n")) + '"' : "") +
      ">" +
      '<td class="led-c">' +
      led(h.level) +
      "</td><td>" +
      pos(h) +
      '</td><td class="ty">' +
      esc(h.type || "—") +
      ab +
      "</td>" +
      (rf ? '<td class="nm">' + esc(h.name || "—") + "</td>" : "") +
      "<td>" +
      pill(h.avail) +
      "</td><td>" +
      pill(h.alarm) +
      "</td></tr>"
    );
  }
  // tabela de hardware (BBU ou RF)
  function hwTable(list, rf) {
    return (
      '<table class="tb"><thead><tr><th></th><th>Cab / Sub / Slot</th><th>Config Type</th>' +
      (rf ? "<th>RRU Name</th>" : "") +
      "<th>Availability Status</th><th>Alarm Status</th></tr></thead><tbody>" +
      list
        .map(function (h) {
          return hwRow(h, rf);
        })
        .join("") +
      "</tbody></table>"
    );
  }
  // aviso dos comandos que deram erro no card
  function cmdNote(m, keys) {
    return keys
      .map(function (k) {
        var c = m.cmd[k];
        if (c.st === "ok" || c.st === "skip" || c.st === "na") return "";
        return '<div class="na-note">' + esc(cmdOf(k).cmd) + " — erro: " + esc(c.msg) + "</div>";
      })
      .join("");
  }
  function cntTxt(list) {
    var ok = list.filter(function (x) {
      return x.level === "ok";
    }).length;
    return '<span class="n">' + ok + "/" + list.length + " OK</span>";
  }
  // card Hardware: placas da BBU e módulos RF
  function renderHw(m) {
    var hd = '<div class="ss-h"><h3>Hardware</h3><span class="sp"></span><span class="hint">DSP BRD · nome do LST RRU</span></div>';
    if (!m) {
      $("ssHwSec").innerHTML = hd + waitBox();
      return;
    }
    $("ssHwSec").innerHTML =
      hd +
      '<div class="sub">BBU · placas ' +
      cntTxt(m.bbu) +
      "</div>" +
      (m.bbu.length ? hwTable(m.bbu, false) : '<div class="na-note">Nenhuma placa lida.</div>') +
      '<div class="sub">Rádios · RRU / RFU / AAU ' +
      cntTxt(m.rf) +
      "</div>" +
      (m.rf.length ? hwTable(m.rf, true) : '<div class="na-note">Nenhum rádio lido.</div>') +
      cmdNote(m, ["brd"]);
  }
  // card Células: LTE, NR e UMTS com estado e motivo
  function renderCells(m) {
    var hd =
      '<div class="ss-h"><h3>Células</h3><span class="sp"></span><span class="hint">ID · Name (3G: frequência) · estado</span></div>';
    if (!m) {
      $("ssCellSec").innerHTML = hd + waitBox();
      return;
    }
    var T = [
      ["LTE", "4G", "Cell instance state"],
      ["UMTS", "3G", "Local Cell Status"],
      ["NR", "5G", "Cell State (CU · DU)"]
    ];
    var html = T.map(function (x) {
      var list = m.cells[x[0]];
      if (!list.length) return "";
      var hasUe = list.some(function (c) {
          return c.ue != null;
        }),
        hasCa =
          x[0] === "LTE" &&
          list.some(function (c) {
            return c.ca != null;
          });
      var tot = list.reduce(function (a, c) {
        return a + (c.ue || 0);
      }, 0);
      return (
        '<div class="sub"><span class="tech ' +
        x[0] +
        '">' +
        x[1] +
        "</span> " +
        cntTxt(list) +
        (hasUe ? '<span class="n" title="Usuários agora (soma das células)">👤 ' + tot.toLocaleString("pt-BR") + "</span>" : "") +
        "</div>" +
        '<table class="tb"><thead><tr><th></th><th>ID</th><th>' +
        (x[0] === "UMTS" ? "Freq. (MHz)" : "Name") +
        "</th><th>" +
        x[2] +
        "</th>" +
        (hasUe
          ? '<th class="r" title="' +
            (x[0] === "NR" ? "Total RRC Number (DSP NRCELLUENUMBER)" : "Cell Total Counter (DSP CELLUECNT)") +
            '">Usuários</th>'
          : "") +
        (hasCa ? '<th class="r" title="Cell CA Counter (DSP CELLUECNT)">CA</th>' : "") +
        "</tr></thead><tbody>" +
        list
          .map(function (c) {
            return (
              '<tr class="' +
              (c.level === "ok" ? "" : c.level) +
              (S.changed[x[0] + ":" + c.id] ? " chg" : "") +
              '"><td class="led-c">' +
              led(c.level) +
              '</td><td class="pos">' +
              esc(c.id) +
              "</td>" +
              '<td class="nm">' +
              esc(c.name || "—") +
              "</td><td>" +
              pill({ v: c.state, l: c.level }, c.reason) +
              (c.why ? '<span class="why ' + c.level + '" title="' + esc(c.reason) + '">' + esc(c.why) + "</span>" : "") +
              "</td>" +
              (hasUe ? '<td class="r ue' + (c.ue ? "" : " z") + '">' + (c.ue == null ? "—" : c.ue) + "</td>" : "") +
              (hasCa ? '<td class="r ue' + (c.ca ? "" : " z") + '">' + (c.ca == null ? "—" : c.ca) + "</td>" : "") +
              "</tr>"
            );
          })
          .join("") +
        "</tbody></table>"
      );
    }).join("");
    var none = T.filter(function (x) {
      return !m.cells[x[0]].length;
    }).map(function (x) {
      return x[1];
    });
    $("ssCellSec").innerHTML =
      hd +
      (html || '<div class="ss-empty">Nenhuma célula lida.</div>') +
      (none.length && html ? '<div class="na-note">Sem células ' + none.join(" e ") + " neste site.</div>" : "") +
      cmdNote(m, ["cell", "uloc", "nrdu", "nrcell"]);
  }
  // ---------------------------------------------------------------- VSWR (DSP VSWR + STR VSWRTEST)
  var VSWR_CMD = "STR VSWRTEST:TMODE=SINGLE_ARFCN;",
    VSWR_MINV = 3.4;
  function nf(v, d) {
    return v == null ? "—" : v.toFixed(d).replace(".", ",");
  }
  // porta TX em letra, como está escrito na RRU em campo: 0 → A, 1 → B … 7 → H (o DSP VSWR traz número)
  function txLetra(tx) {
    var n = parseInt(tx, 10);
    return isNaN(n) || n < 0 || n > 25 ? String(tx) : String.fromCharCode(65 + n);
  }
  // card VSWR: valores por porta e o teste de VSWR (STR VSWRTEST pelo /job)
  function renderVswr(m) {
    var job = S.vswrJob,
      t = S.vswrTest;
    var hd =
      '<div class="ss-h"><h3>VSWR</h3>' +
      (m ? cntTxt(m.vswr) : "") +
      '<span class="sp"></span>' +
      '<button class="ghost sm" type="button" id="ssVswrRun"' +
      (job ? " disabled" : "") +
      ' title="Roda ' +
      VSWR_CMD +
      ' no site (pede confirmação)">▶ Testar VSWR</button>' +
      '<button class="ghost sm" type="button" id="ssVswrCopy" title="Copia o comando do teste de VSWR para rodar no MAE na mão (modo sem helper)">📋</button></div>';
    var st = S.vswrMsg ? '<div class="vmsg ' + (S.vswrMsg.c || "") + '">' + S.vswrMsg.t + "</div>" : "";
    if (job) st = '<div class="vbar"><i style="width:' + (S.vswrPct || 2) + '%"></i></div>' + st;
    if (!m) {
      $("ssVswrSec").innerHTML = hd + st + waitBox();
      return;
    }
    var tmap = {};
    if (t && t.site === S.site)
      t.rows.forEach(function (r) {
        tmap[r.key + "/" + r.tx] = r;
      });
    var body = !m.vswr.length
      ? '<div class="ss-empty">' +
        (m.cmd.vswr.st === "na" ? "DSP VSWR não se aplica a este site." : "Sem resultado de VSWR — rode ▶ Testar VSWR.") +
        "</div>"
      : '<table class="tb"><thead><tr><th></th><th>RRU</th><th>RRU Name</th><th>TX</th><th>VSWR</th><th class="ncp">Teste em</th>' +
        (t && t.site === S.site ? '<th class="ncp">Último STR</th>' : "") +
        "</tr></thead><tbody>" +
        m.vswr
          .map(function (v) {
            var p = v.key.split("/"),
              tr = tmap[v.key + "/" + v.tx];
            return (
              '<tr class="' +
              (v.level === "ok" ? "" : v.level) +
              '"><td class="led-c">' +
              led(v.level) +
              "</td><td>" +
              pos({ cab: p[0], srn: p[1], slot: p[2] }) +
              "</td>" +
              '<td class="nm">' +
              esc(v.name || "—") +
              '</td><td class="pos" title="TX ' +
              esc(v.tx) +
              ' no DSP VSWR">' +
              esc(txLetra(v.tx)) +
              "</td>" +
              '<td><span class="vw ' +
              v.level +
              '">' +
              nf(v.v, 2) +
              '</span><span class="lim ncp">limiar ' +
              nf(v.lim, 1) +
              "</span></td>" +
              '<td class="ncp" title="' +
              esc(fmtT(v.time) + " · " + age(v.time)) +
              '">' +
              shortT(v.time) +
              "</td>" +
              (t && t.site === S.site
                ? '<td class="ncp">' +
                  (tr
                    ? nf(tr.v, 2) + ' <span class="pl ' + (/success/i.test(tr.res) ? "ok" : "down") + '">' + esc(tr.res) + "</span>"
                    : "—") +
                  "</td>"
                : "") +
              "</tr>"
            );
          })
          .join("") +
        "</tbody></table>";
    $("ssVswrSec").innerHTML = hd + st + body;
  }
  function sleep(ms) {
    return new Promise(function (r) {
      setTimeout(r, ms);
    });
  }
  // roda o teste de VSWR no site em segundo plano (/job) e mostra o progresso
  async function runVswr() {
    var M = window.MAE,
      site = S.site;
    if (!M || !site) return;
    var stt = M.state();
    if (!stt.online || !stt.logged) {
      S.vswrMsg = { c: "er", t: "Conecte no MAE na aba 1 primeiro." };
      return renderVswr(S.model);
    }
    if (stt.version != null && stt.version < VSWR_MINV) {
      S.vswrMsg = { c: "er", t: "O teste precisa do helper v" + VSWR_MINV + "+ (este PC tem v" + stt.version + ")." };
      return renderVswr(S.model);
    }
    if (stt.busy || S.running) {
      S.vswrMsg = { c: "er", t: "O MAE está ocupado — tente de novo em alguns segundos." };
      return renderVswr(S.model);
    }
    if (
      !confirm(
        "Rodar o teste de VSWR em " +
          site +
          "?\n\n" +
          VSWR_CMD +
          "\n\nLeva 1 a 2 minutos. Durante o teste a atualização automática desta aba fica parada."
      )
    )
      return;
    S.vswrJob = "…";
    S.vswrPct = 2;
    S.vswrMsg = { t: "Iniciando o teste em " + esc(site) + "…" };
    renderVswr(S.model);
    M.log("VSWR: " + VSWR_CMD + " em " + site + "…", "in");
    var t0 = Date.now();
    try {
      var v = await M.api("/job/start", {
        ne: site,
        title: "Teste de VSWR",
        meta: { kind: "vswr" },
        steps: [
          { cmd: VSWR_CMD, label: "STR VSWRTEST", long: true, need: "success", maxsec: 600, quiet: 60 },
          { cmd: "DSP VSWR:;", label: "DSP VSWR" }
        ]
      });
      S.vswrJob = v.id;
      for (;;) {
        await sleep(1500);
        v = await M.api("/job/status?id=" + encodeURIComponent(S.vswrJob));
        if (v.state !== "running" && v.state !== "queued") break;
        var s0 = v.steps[0] || {},
          secs = Math.round((Date.now() - t0) / 1000);
        S.vswrPct = v.cur >= 1 ? 100 : Math.max(2, s0.pct || 0);
        S.vswrMsg = {
          t:
            (v.cur >= 1
              ? "Lendo DSP VSWR…"
              : (s0.pct != null ? s0.pct + "%" : "aguardando o site começar…") + (s0.pct === 99 ? " · aguardando Status = Success" : "")) +
            " · " +
            secs +
            " s"
        };
        renderVswr(S.model);
      }
      v = await M.api("/job/status?full=1&id=" + encodeURIComponent(S.vswrJob));
      var a = v.steps[0] || {},
        b = v.steps[1] || {},
        rows = C.parseVswrTest(a.resp || "");
      S.vswrTest = { site: site, at: Date.now(), rows: rows };
      if (window.TB_MANUAL)
        window.TB_MANUAL.keepResp(
          site,
          [rows.length && { cmd: VSWR_CMD, resp: a.resp }, b.ok && { cmd: "DSP VSWR:;", resp: b.resp }].filter(Boolean)
        );
      if (b.ok && S.resp && site === S.site) {
        S.resp["DSP VSWR:;"] = { ok: true, resp: b.resp };
        rebuild(false);
      }
      var okN = rows.filter(function (r) {
        return /success/i.test(r.res);
      }).length;
      S.vswrMsg = a.ok
        ? {
            c: "ok",
            t:
              "✔ Teste concluído (Status = Success) · " +
              okN +
              " de " +
              rows.length +
              " canais com sucesso · " +
              Math.round((Date.now() - t0) / 1000) +
              " s"
          }
        : { c: "er", t: "✖ " + esc(a.msg || v.note || "o teste não terminou com Success") };
      M.log("VSWR: teste em " + site + (a.ok ? " concluído" : " falhou"), a.ok ? "ok" : "er");
    } catch (e) {
      S.vswrMsg = { c: "er", t: "✖ " + esc(e.message) };
      M.log("VSWR: teste em " + site + " falhou: " + e.message, "er");
    } finally {
      S.vswrJob = null;
      renderVswr(S.model);
      renderLic(S.model);
      schedule(BUSY_RETRY, "wait");
    }
  }
  // ---------------------------------------------------------------- RET (DSP RET + DSP RETSUBUNIT)
  // ---------------------------------------------------------------- limpar alarme (RMV ALMFLT:CSN=n;)
  var ERASER =
    '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path fill="currentColor" d="M15.1 3.3a2 2 0 0 1 2.8 0l3.8 3.8a2 2 0 0 1 0 2.8L12.4 19H20v2H8.6a2 2 0 0 1-1.4-.6l-4-4a2 2 0 0 1 0-2.8zM13.7 4.7 7.4 11l5.6 5.6 6.3-6.3zM6 12.4 4.6 13.8l4 4h2.3l.7-.7z"/></svg>';
  // limpa um alarme (RMV ALMFLT) depois de confirmar
  async function clearAlarm(a) {
    var M = window.MAE,
      site = S.site,
      cmd = "RMV ALMFLT:CSN=" + a.csn + ";";
    if (!M || !site) return;
    var stt = M.state();
    if (!stt.online || !stt.logged) {
      msg("Conecte no MAE na aba 1 para limpar alarmes.", "err");
      return;
    }
    if (S.running || S.vswrJob || stt.busy) {
      msg("O MAE está ocupado — tente limpar de novo em alguns segundos.");
      return;
    }
    if (
      !confirm(
        "Limpar o alarme no site " +
          site +
          "?\n\n" +
          a.name +
          " (ID " +
          a.id +
          ")\nRaised: " +
          a.time +
          "\n\n" +
          cmd +
          "\n\nSe a falha continuar, o site gera o alarme de novo."
      )
    )
      return;
    S.clearing = true;
    msg("Limpando o alarme CSN " + esc(a.csn) + "…");
    M.log("Alarme: " + cmd + " em " + site, "in");
    try {
      var r = await M.api("/run", { ne: site, cmds: [cmd], stopOnError: true });
      var x =
          (r || []).filter(function (y) {
            return !/^REG NE/.test(y.cmd);
          })[0] || {},
        ri = C.retInfo(x.resp);
      if (ri && ri.code === 0) {
        msg("✔ Alarme " + esc(a.name) + " (CSN " + esc(a.csn) + ") limpo. Relendo os alarmes…", "ok");
        M.log("Alarme CSN " + a.csn + " limpo", "ok");
        S.events.unshift({ at: Date.now(), l: "ok", t: "Alarme limpo à mão (RMV ALMFLT): " + a.name });
      } else {
        msg(
          "✖ O site recusou: " +
            esc(
              ri
                ? ri.text
                : String(x.resp || "sem resposta")
                    .trim()
                    .split("\n")
                    .pop()
            ),
          "err"
        );
        M.log("RMV ALMFLT CSN " + a.csn + " falhou", "er");
      }
    } catch (e) {
      msg("✖ Falha ao limpar: " + esc(e.message), "err");
    } finally {
      S.clearing = false;
      setTimeout(function () {
        refresh(false);
      }, 300);
    }
  }
  // ---------------------------------------------------------------- sincronismo (DSP CLKSTAT + DSP GNSS)
  function coord(v) {
    return v == null ? "—" : v.toFixed(6);
  }
  // card Sincronismo: fonte de relógio e PLL (DSP CLKSTAT) e GPS (DSP GNSS)
  function renderSync(m) {
    var hd = '<div class="ss-h"><h3>Sincronismo</h3><span class="sp"></span><span class="hint">DSP CLKSTAT · DSP GNSS</span></div>';
    if (!m) {
      $("ssSyncSec").innerHTML = hd + waitBox();
      return;
    }
    var y = m.sync;
    if (!y.src && !y.pll.v) {
      $("ssSyncSec").innerHTML =
        hd +
        '<div class="ss-empty">' +
        (m.cmd.clk.st === "ok"
          ? "Sem dados de relógio."
          : "DSP CLKSTAT ainda não leu (a 1ª leitura descobre o slot da placa de controle).") +
        "</div>";
      return;
    }
    var row = function (k, v) {
      return '<tr><td class="sk">' + k + "</td><td>" + v + "</td></tr>";
    };
    var h =
      '<table class="tb sy"><tbody>' +
      row("Current Clock Source", "<b>" + esc(y.src || "—") + "</b> " + pill(y.srcSt)) +
      row("PLL Status", pill(y.pll) + (y.mode ? ' <span class="muted">· ' + esc(y.mode) + "</span>" : ""));
    if (y.isGnss && y.gnss) {
      var G = y.gnss,
        sat = G.satN,
        sl = sat >= 4 ? "ok" : sat > 0 ? "warn" : "down";
      h +=
        row(
          "GPS Satellites Traced",
          '<span class="vw ' +
            sl +
            '">' +
            (G.gpsN == null ? "—" : G.gpsN) +
            "</span>" +
            (G.gloN || G.bdsN || G.galN
              ? ' <span class="muted">· GLONASS ' + (G.gloN || 0) + " · BDS " + (G.bdsN || 0) + " · GALILEO " + (G.galN || 0) + "</span>"
              : "") +
            (G.card.v ? " " + pill(G.card, "GNSS Card State") : "")
        ) +
        row("Antenna Latitude", '<span class="mono">' + coord(G.lat) + "</span>") +
        row(
          "Antenna Longitude",
          '<span class="mono">' +
            coord(G.lon) +
            "</span>" +
            (G.lat != null && G.lon != null
              ? ' <a class="map" target="_blank" rel="noopener" href="https://www.google.com/maps?q=' +
                G.lat.toFixed(6) +
                "," +
                G.lon.toFixed(6) +
                '">mapa ↗</a>'
              : "")
        );
    } else if (y.isGnss) h += row("GNSS", '<span class="muted">DSP GNSS sem resposta</span>');
    $("ssSyncSec").innerHTML = hd + h + "</tbody></table>";
  }
  // card RET: estado de cada RET e tilt
  function renderRet(m) {
    var hd =
      '<div class="ss-h"><h3>RET</h3>' +
      (m ? cntTxt(m.rets) : "") +
      '<span class="sp"></span><span class="hint">DSP RET · DSP RETSUBUNIT</span></div>';
    if (!m) {
      $("ssRetSec").innerHTML = hd + waitBox();
      return;
    }
    $("ssRetSec").innerHTML =
      hd +
      (!m.rets.length
        ? '<div class="ss-empty">' + (m.cmd.ret.st === "na" ? "DSP RET não se aplica a este site." : "Nenhum RET cadastrado.") + "</div>"
        : '<table class="tb"><thead><tr><th></th><th>ID</th><th>Device Name</th><th>Status</th></tr></thead><tbody>' +
          m.rets
            .map(function (r) {
              return (
                '<tr class="' +
                (r.level === "ok" ? "" : r.level) +
                '"><td class="led-c">' +
                led(r.level) +
                '</td><td class="pos">' +
                esc(r.no) +
                '</td><td class="nm">' +
                esc(r.name || "—") +
                "</td>" +
                "<td>" +
                pill(
                  { v: r.status, l: r.level },
                  r.subs
                    .map(function (x) {
                      return "Subunit " + x.sub + ": " + x.on + (x.tilt ? " · tilt " + (x.tilt / 10).toFixed(1) + "°" : "");
                    })
                    .join("\n")
                ) +
                "</td></tr>"
              );
            })
            .join("") +
          "</tbody></table>");
  }
  // ---------------------------------------------------------------- licença de emergência (LST/SET LICENSECTRL)
  var LIC_ON = "SET LICENSECTRL:FUNCTIONTYPE=eNodeB;",
    LIC_OFF = "SET LICENSECTRL:SWITCH=OFF,FUNCTIONTYPE=eNodeB;";
  // card Status da Licença: licença de emergência (LST LICENSECTRL, botões Ativar/Desativar) +
  // configuração × licença (CHK DATA2LIC: Check Result e itens acima do licenciado)
  function renderLic(m) {
    var L = m && m.lic,
      D = m && m.d2l,
      busy = S.licBusy || S.running || S.vswrJob || S.clearing;
    var onDis = busy || !L || L.on || L.times === 0,
      offDis = busy || !L || !L.on;
    var hd =
      '<div class="ss-h"><h3>Status da Licença</h3><span class="sp"></span>' +
      '<button class="primary sm" type="button" id="ssLicOn"' +
      (onDis ? " disabled" : "") +
      ' title="' +
      esc(LIC_ON + (L && L.times === 0 ? " — sem ativações restantes" : " (pede confirmação; ativações limitadas)")) +
      '">⚡ Ativar emergência</button>' +
      '<button class="ghost sm" type="button" id="ssLicOff"' +
      (offDis ? " disabled" : "") +
      ' title="' +
      esc(LIC_OFF + " (pede confirmação)") +
      '">Desativar emergência</button></div>';
    var st = S.licMsg ? '<div class="vmsg ' + (S.licMsg.c || "") + '">' + S.licMsg.t + "</div>" : "";
    if (!m) {
      $("ssLicSec").innerHTML = hd + st + waitBox();
      return;
    }
    var row = function (k, v) {
      return '<tr><td class="sk">' + k + "</td><td>" + v + "</td></tr>";
    };
    var em;
    if (!L)
      em =
        '<div class="ss-empty">' +
        (m.cmd.lic.st === "na"
          ? "LST LICENSECTRL não se aplica a este site (sem eNodeB?)."
          : m.cmd.lic.st === "skip"
            ? "LST LICENSECTRL ainda não leu."
            : "Sem resposta do LST LICENSECTRL.") +
        "</div>";
    else {
      var tl = L.times == null ? "na" : L.times === 0 ? "down" : L.times === 1 ? "warn" : "ok";
      em =
        '<table class="tb sy"><tbody>' +
        row(
          "Emergency Switch State",
          pill({ v: L.state || "—", l: L.on ? "warn" : L.state ? "ok" : "na" }) +
            (L.on ? ' <span class="muted">· licença de emergência ativa</span>' : "")
        ) +
        row("Remaining Emergency Times", '<span class="vw ' + tl + '">' + (L.times == null ? "—" : L.times) + "</span>") +
        row("Remaining Emergency Days", '<span class="vw">' + (L.days == null ? "—" : L.days) + "</span>") +
        "</tbody></table>";
    }
    // CHK DATA2LIC: uma linha por "Check Result" e, se houver, a tabela dos itens acima do licenciado
    var ck;
    if (!D)
      ck =
        '<div class="ss-empty">' +
        (m.cmd.d2l.st === "na"
          ? "CHK DATA2LIC não se aplica a este site."
          : m.cmd.d2l.st === "skip"
            ? "CHK DATA2LIC ainda não leu."
            : "Sem resposta do CHK DATA2LIC.") +
        "</div>";
    else {
      ck =
        '<table class="tb sy"><thead><tr><th>Check Result</th></tr></thead><tbody>' +
        (D.results.length ? D.results : ["—"])
          .map(function (x) {
            return "<tr><td>" + pill({ v: x, l: /not out of range/i.test(x) ? "ok" : "warn" }) + "</td></tr>";
          })
          .join("") +
        "</tbody></table>";
      if (D.items.length)
        ck +=
          '<div class="sub">Itens acima do licenciado (' +
          D.items.length +
          ")</div>" +
          '<div class="lic-it"><table class="tb sy"><thead><tr><th>Operador</th><th>License Identifier</th><th>License Item</th><th>Allocated</th><th>MO Amount</th><th>MO Information</th></tr></thead><tbody>' +
          D.items
            .map(function (i) {
              var over = i.amount != null && i.alloc != null && i.amount > i.alloc;
              return (
                "<tr><td>" +
                esc(i.op) +
                '</td><td class="mono">' +
                esc(i.id) +
                "</td><td>" +
                esc(i.item) +
                "</td><td>" +
                (i.alloc == null ? "—" : i.alloc) +
                '</td><td><span class="vw ' +
                (over ? "down" : "ok") +
                '">' +
                (i.amount == null ? "—" : i.amount) +
                '</span></td><td class="mono mo" title="' +
                esc(i.mo) +
                '">' +
                esc(i.mo) +
                "</td></tr>"
              );
            })
            .join("") +
          "</tbody></table></div>";
    }
    $("ssLicSec").innerHTML = hd + st + '<div class="sub">Licença de emergência</div>' + em + '<div class="sub">CHK DATA2LIC</div>' + ck;
  }
  // ativa/desativa a licença de emergência no site (confirma antes)
  async function licSwitch(on) {
    var M = window.MAE,
      site = S.site,
      L = S.model && S.model.lic,
      cmd = on ? LIC_ON : LIC_OFF;
    if (!M || !site || !L) return;
    var stt = M.state();
    if (!stt.online || !stt.logged) {
      S.licMsg = { c: "er", t: "Conecte no MAE na aba 1 primeiro." };
      return renderLic(S.model);
    }
    if (S.running || S.vswrJob || S.clearing || stt.busy) {
      S.licMsg = { c: "er", t: "O MAE está ocupado — tente de novo em alguns segundos." };
      return renderLic(S.model);
    }
    if (on && L.times === 0) {
      S.licMsg = { c: "er", t: "Sem ativações de emergência restantes neste site." };
      return renderLic(S.model);
    }
    var q = on
      ? "ATIVAR a licença de emergência em " +
        site +
        "?\n\nA ativação é LIMITADA: restam " +
        (L.times == null ? "?" : L.times) +
        " ativação(ões)" +
        (L.days != null ? " · " + L.days + " dia(s) de emergência" : "") +
        ".\nDepois de usada, a ativação não volta.\n\n" +
        cmd
      : "DESATIVAR a licença de emergência em " + site + "?\n\n" + cmd;
    if (!confirm(q)) return;
    S.licBusy = true;
    S.licMsg = { t: (on ? "Ativando" : "Desativando") + " a licença de emergência em " + esc(site) + "…" };
    renderLic(S.model);
    M.log("Licença de emergência: " + cmd + " em " + site, "in");
    try {
      var r = await M.api("/run", { ne: site, cmds: [cmd], stopOnError: true });
      var x =
          (r || []).filter(function (y) {
            return !/^REG NE/.test(y.cmd);
          })[0] || {},
        ri = C.retInfo(x.resp);
      if (ri && ri.code === 0) {
        S.licMsg = { c: "ok", t: "✔ Licença de emergência " + (on ? "ativada" : "desativada") + ". Relendo o status…" };
        if (S.cfg[site]) delete S.cfg[site]["CHK DATA2LIC:;"]; // relê o CHK DATA2LIC na próxima leitura
        M.log("Licença de emergência " + (on ? "ativada" : "desativada") + " em " + site, "ok");
        S.events.unshift({
          at: Date.now(),
          l: on ? "warn" : "ok",
          t: "Licença de emergência " + (on ? "ATIVADA" : "desativada") + " (" + cmd + ")"
        });
      } else {
        S.licMsg = {
          c: "er",
          t:
            "✖ O site recusou: " +
            esc(
              ri
                ? ri.text
                : String(x.resp || "sem resposta")
                    .trim()
                    .split("\n")
                    .pop()
            )
        };
        M.log("SET LICENSECTRL falhou em " + site, "er");
      }
    } catch (e) {
      S.licMsg = { c: "er", t: "✖ Falha: " + esc(e.message) };
    } finally {
      S.licBusy = false;
      renderLic(S.model);
      setTimeout(function () {
        refresh(false);
      }, 300);
    }
  }
  // lista de eventos desta sessão (o que mudou entre leituras)
  function renderEvents() {
    var open = $("ssEvSec").open;
    $("ssEvSec").innerHTML =
      '<summary>Eventos desta sessão <span class="n">' +
      S.events.length +
      "</span></summary><div>" +
      (S.events.length
        ? '<ul class="ev">' +
          S.events
            .map(function (e) {
              return "<li><time>" + hhmmss(e.at) + "</time>" + led(e.l) + "<span>" + esc(e.t) + "</span></li>";
            })
            .join("") +
          "</ul>"
        : '<div class="ss-empty">Nada mudou ainda.</div>') +
      "</div>";
    $("ssEvSec").open = open;
  }
  // respostas brutas de cada comando (para conferir)
  function renderRaw(m) {
    var wasOpen = $("ssRawSec").open,
      open = {};
    [].forEach.call(pane.querySelectorAll("details.raw[open]"), function (d) {
      open[d.getAttribute("data-k")] = 1;
    });
    var body =
      !m || !S.resp
        ? '<div class="ss-empty">' +
          C.CMDS.map(function (c) {
            return esc(c.cmd);
          }).join(" · ") +
          "</div>"
        : C.CMDS.map(function (c) {
            var r = C.respFor(S.resp, c),
              stt = m.cmd[c.key].st,
              lbl = { ok: "OK", na: "não se aplica", err: "erro", skip: "não executado" }[stt];
            return (
              '<details class="raw" data-k="' +
              c.key +
              '"' +
              (open[c.key] ? " open" : "") +
              "><summary><code>" +
              esc(c.dyn && r && r.cmd ? r.cmd : c.cmd) +
              '</code><span class="pl ' +
              (stt === "ok" ? "ok" : stt === "err" ? "down" : "") +
              '">' +
              lbl +
              "</span>" +
              (c.cfg ? '<span class="muted u-fs-11_5">configuração · lida na 1ª leitura</span>' : "") +
              "</summary><pre>" +
              esc(r ? r.resp : "") +
              "</pre></details>"
            );
          }).join("");
    $("ssRawSec").innerHTML = "<summary>Comandos e respostas brutas</summary><div>" + body + "</div>";
    $("ssRawSec").open = wasOpen;
  }

  // ---------------------------------------------------------------- eventos da tela
  $("ssNow").addEventListener("click", function () {
    refresh(true);
  });
  // ---- modo manual (sem helper): copiar os comandos (LST/DSP) e colar a resposta do MAE ----
  // monta o status a partir de um texto colado do MAE (mesmo parser da atualização automática)
  function applyPasted(txt) {
    if (!txt || !txt.trim()) return;
    var resp = C.respFromText(txt);
    if (!resp || !Object.keys(resp).length) {
      msg("Não reconheci resposta MML no texto colado (esperado +++ … --- END com o eco do comando).", "err");
      return;
    }
    // guarda na coleta do site (histórico): ao abrir de novo, a aba mostra este status
    var own = !!S.site && S.site === loadedSite(),
      kept = own && window.TB_MANUAL ? window.TB_MANUAL.keep(txt) : { ok: false, txt: "Não salvo no histórico: carregue o site na aba 1." };
    if (kept.other) {
      msg(esc(kept.txt), "err");
      return;
    }
    KQ.r = {}; // o que foi colado é mais novo que a leitura ao vivo pendente
    S.paused = true;
    try {
      localStorage.setItem(LS_P, "1");
    } catch (ex) {}
    // só os comandos colados trocam; o resto da tela continua com a última leitura do site
    var n = Object.keys(resp).length,
      all = {},
      cache = S.cfg[S.site] || (S.cfg[S.site] = {});
    Object.keys(S.resp || {}).forEach(function (k) {
      if (!(resp["DSP CLKSTAT:SRN=0,SN=7;"] && /^DSP CLKSTAT:/.test(k))) all[k] = S.resp[k];
    });
    Object.keys(resp).forEach(function (k) {
      all[k] = resp[k];
    });
    C.CMDS.forEach(function (c) {
      if (c.cfg && resp[c.cmd]) cache[c.cmd] = resp[c.cmd];
    });
    S.resp = all;
    S.lastAt = Date.now();
    S.snap = true;
    S.regd = false;
    S.nextAt = 0;
    var vrows = C.parseVswrTest(txt);
    if (vrows && vrows.length) S.vswrTest = { site: S.site || "", at: Date.now(), rows: vrows };
    rebuild(true);
    if ($("ssPause")) $("ssPause").textContent = "▶ Retomar";
    msg(
      "Status atualizado com " +
        n +
        " resposta(s) coladas (modo manual). " +
        (kept.ok ? "<b>Salvo no histórico.</b>" : esc(kept.txt)) +
        " “▶ Retomar” volta ao helper.",
      kept.ok ? "info" : "warn"
    );
  }
  pane.addEventListener("click", function (e) {
    if (e.target && e.target.id === "ssCopyCmds")
      copyTxt(
        C.CMDS.map(function (c) {
          return c.dyn ? dynCmd(c, S.site) : c.cmd; // DSP CLKSTAT com a placa de controle achada (ou o padrão SN=7)
        }).join("\n"),
        e.target
      );
  });
  // Ctrl+V no campinho discreto da barra: pega o texto todo, monta o status e limpa o campo
  pane.addEventListener("paste", function (e) {
    if (!e.target || e.target.id !== "ssPasteIn") return;
    var cd = e.clipboardData || window.clipboardData;
    var txt = cd ? cd.getData("text") : "";
    e.preventDefault();
    e.target.value = "";
    applyPasted(txt);
  });
  pane.addEventListener("click", function (e) {
    if (e.target.id === "ssVswrRun") return runVswr();
    if (e.target.id === "ssVswrCopy") return copyTxt(VSWR_CMD, e.target);
    if (e.target.id === "ssLicOn") return licSwitch(true);
    if (e.target.id === "ssLicOff") return licSwitch(false);
    var b = e.target.closest && e.target.closest("button[data-clr]");
    if (b && S._list && S._list[+b.getAttribute("data-clr")]) {
      e.stopPropagation();
      clearAlarm(S._list[+b.getAttribute("data-clr")]);
    }
  });
  $("ssPause").addEventListener("click", function () {
    S.paused = !S.paused;
    try {
      localStorage.setItem(LS_P, S.paused ? "1" : "0");
    } catch (e) {}
    if (S.paused) {
      S.nextAt = 0;
      paintClock();
    } else refresh(false);
  });
  // ⚠ N no Hardware: clique → rola até a tabela de alarmes e pisca os alarmes daquela placa/rádio
  function flashHw(key) {
    var h =
      S.model &&
      S.model.hw.filter(function (x) {
        return x.key === key;
      })[0];
    if (!h || !h.alarms || !h.alarms.length) return;
    S.flash = {
      uids: h.alarms.map(function (a) {
        return a.uid;
      }),
      until: Date.now() + 2600
    };
    renderAlarms(S.model);
    var rows = [].filter.call(pane.querySelectorAll("tr.ar[data-alm]"), function (r) {
      return S.flash.uids.indexOf(r.getAttribute("data-alm")) >= 0;
    });
    if (rows.length) rows[0].scrollIntoView({ behavior: "smooth", block: "center" });
    else $("ssAlmSec").scrollIntoView({ behavior: "smooth", block: "start" });
    clearTimeout(S.flashT);
    S.flashT = setTimeout(function () {
      S.flash = null;
      pane.querySelectorAll("tr.ar.flash").forEach(function (r) {
        r.classList.remove("flash");
      });
    }, 2600);
  }
  pane.addEventListener("click", function (e) {
    var id = e.target.id;
    var hk = e.target.closest("[data-hwalm]");
    if (hk) {
      flashHw(hk.getAttribute("data-hwalm"));
      return;
    }
    if (id === "ssBack") {
      setSite(loadedSite(), true);
      refresh(true);
      return;
    }
    if (id === "ssFltBtn") {
      S.filtersOpen = !S.filtersOpen;
      renderAlarms(S.model);
      return;
    }
    if (id === "ssFltAdd") {
      S.filters.push({ f: "any", t: "", on: true });
      saveFilters();
      renderAlarms(S.model);
      var ins = pane.querySelectorAll(".flt input[type=text]");
      if (ins.length) ins[ins.length - 1].focus();
      return;
    }
    if (id === "ssFltDef") {
      if (!confirm("Voltar os filtros para o padrão (qualquer campo contém X2)?")) return;
      S.filters = JSON.parse(JSON.stringify(C.DEFAULT_FILTERS));
      saveFilters();
      rebuild(false);
      return;
    }
    var d = e.target.getAttribute("data-del");
    if (d !== null) {
      S.filters.splice(+d, 1);
      saveFilters();
      rebuild(false);
      return;
    }
    var h = e.target.getAttribute("data-hide");
    var row = h === null && !e.target.closest("button") && e.target.closest("tr.ar");
    if (row) {
      var u = row.getAttribute("data-alm");
      if (S.openAlm[u]) delete S.openAlm[u];
      else S.openAlm[u] = 1;
      renderAlarms(S.model);
      return;
    }
    if (h !== null && S._list && S._list[+h]) {
      var a = S._list[+h];
      if (
        !confirm(
          'Não mostrar mais o alarme "' +
            a.name +
            '" (ID ' +
            a.id +
            ") em nenhum site, para TODOS os usuários?\n\nDá para desfazer em ⚙ Filtros."
        )
      )
        return;
      S.filters.push({ f: "id", t: a.id, on: true, by: me() });
      saveFilters();
      rebuild(false);
    }
  });
  pane.addEventListener("click", function (e) {
    if (e.target.id === "ssColReset") {
      S.ord = null;
      S.colW = {};
      try {
        localStorage.removeItem(LS_ORD);
        localStorage.removeItem(LS_COL);
        localStorage.removeItem(LS_W);
      } catch (x) {}
      renderAlarms(S.model);
      return;
    }
    if (e.target.closest && e.target.closest(".rz")) return;
    if (Date.now() < rz.until) return;
    var th = e.target.closest("#pane-st th[data-col]");
    if (!th) return;
    var k = th.getAttribute("data-col"),
      o = S.ord;
    S.ord =
      !o || o.k !== k
        ? { k: k, d: k === "time" ? "desc" : "asc" }
        : o.d === (k === "time" ? "desc" : "asc")
          ? { k: k, d: k === "time" ? "asc" : "desc" }
          : null;
    try {
      if (S.ord) localStorage.setItem(LS_ORD, JSON.stringify(S.ord));
      else localStorage.removeItem(LS_ORD);
    } catch (x) {}
    renderAlarms(S.model);
  });
  // Largura das colunas: puxar a borda direita do título (mouse ou toque); duplo clique = ajusta ao texto mais longo.
  var rz = { k: null, x: 0, w: 0, until: 0, moved: false };
  function rzTable() {
    return pane.querySelector("table.at");
  }
  function rzFreeze() {
    // fixa em px a largura atual de todas as colunas (a partir daí a tabela cresce e rola na horizontal)
    var t = rzTable();
    if (!t) return;
    [].forEach.call(t.querySelectorAll("th[data-col]"), function (th) {
      var k = th.getAttribute("data-col");
      if (!(S.colW[k] > 0)) S.colW[k] = Math.round(th.getBoundingClientRect().width);
    });
  }
  // aplica as larguras salvas nas colunas da tabela de alarmes
  function rzApply() {
    var t = rzTable();
    if (!t) return;
    var cols = colOrder().map(function (k) {
      return { k: k };
    });
    [].forEach.call(t.querySelectorAll("col[data-w]"), function (c) {
      var w = S.colW[c.getAttribute("data-w")];
      if (w > 0) c.style.width = w + "px";
    });
    t.style.width = tableW(cols) + "px";
    t.style.minWidth = "0";
  }
  function rzSave() {
    try {
      localStorage.setItem(LS_W, JSON.stringify(S.colW));
    } catch (x) {}
  }
  pane.addEventListener("pointerdown", function (e) {
    var h = e.target.closest && e.target.closest(".rz");
    if (!h) return;
    e.preventDefault();
    e.stopPropagation();
    rzFreeze();
    rz.k = h.getAttribute("data-rz");
    rz.x = e.clientX;
    rz.w = S.colW[rz.k] || 100;
    rz.moved = false;
    h.classList.add("on");
    var t = rzTable();
    if (t) t.classList.add("rsz");
    rzApply();
  });
  document.addEventListener("pointermove", function (e) {
    if (!rz.k) return;
    if (Math.abs(e.clientX - rz.x) > 2) rz.moved = true;
    S.colW[rz.k] = Math.max(40, Math.min(1600, Math.round(rz.w + e.clientX - rz.x)));
    rzApply();
  });
  document.addEventListener("pointerup", function () {
    if (!rz.k) return;
    rz.k = null;
    rz.until = Date.now() + 300;
    rzSave();
    var t = rzTable();
    if (t) {
      t.classList.remove("rsz");
      [].forEach.call(t.querySelectorAll(".rz.on"), function (x) {
        x.classList.remove("on");
      });
    }
    if (rz.moved) renderAlarms(S.model);
  });
  pane.addEventListener("dblclick", function (e) {
    var h = e.target.closest && e.target.closest(".rz"),
      t = rzTable();
    if (!h || !t) return;
    e.preventDefault();
    rzFreeze();
    var k = h.getAttribute("data-rz"),
      i = colOrder().indexOf(k),
      max = 60;
    [].forEach.call(t.querySelectorAll("tbody tr.ar"), function (tr) {
      var td = tr.children[i];
      if (td) max = Math.max(max, td.scrollWidth + 2);
    });
    var th = h.parentNode;
    max = Math.max(max, th.scrollWidth + 14);
    S.colW[k] = Math.min(1600, max);
    rz.until = Date.now() + 300;
    rzSave();
    renderAlarms(S.model);
  });

  var dragCol = null;
  pane.addEventListener("dragstart", function (e) {
    if (rz.k || (e.target.closest && e.target.closest(".rz"))) {
      e.preventDefault();
      return;
    }
    var th = e.target.closest && e.target.closest("th[data-col]");
    if (!th) return;
    dragCol = th.getAttribute("data-col");
    th.classList.add("drg");
    try {
      e.dataTransfer.setData("text/plain", dragCol);
      e.dataTransfer.effectAllowed = "move";
    } catch (x) {}
  });
  pane.addEventListener("dragover", function (e) {
    var th = dragCol && e.target.closest && e.target.closest("th[data-col]");
    if (!th) return;
    e.preventDefault();
    [].forEach.call(pane.querySelectorAll("th.dov"), function (x) {
      x.classList.remove("dov");
    });
    th.classList.add("dov");
  });
  pane.addEventListener("dragend", function () {
    dragCol = null;
    [].forEach.call(pane.querySelectorAll("th.dov,th.drg"), function (x) {
      x.classList.remove("dov");
      x.classList.remove("drg");
    });
  });
  pane.addEventListener("drop", function (e) {
    var th = dragCol && e.target.closest && e.target.closest("th[data-col]");
    if (!th) return;
    e.preventDefault();
    var to = th.getAttribute("data-col"),
      o = colOrder();
    if (to !== dragCol) {
      o.splice(o.indexOf(dragCol), 1);
      o.splice(o.indexOf(to) + (o.indexOf(to) >= colOrder().indexOf(dragCol) ? 1 : 0), 0, dragCol);
    }
    try {
      localStorage.setItem(LS_COL, JSON.stringify(o));
    } catch (x) {}
    dragCol = null;
    renderAlarms(S.model);
  });
  pane.addEventListener("change", function (e) {
    if (e.target.id === "ssShowHid") {
      S.showHidden = e.target.checked;
      renderAlarms(S.model);
      return;
    }
    var fr = e.target.closest(".fr[data-i]");
    if (!fr) return;
    var f = S.filters[+fr.getAttribute("data-i")],
      k = e.target.getAttribute("data-k");
    if (!f || !k) return;
    f[k] = k === "on" ? e.target.checked : e.target.value.trim();
    f.by = me();
    saveFilters();
    rebuild(false);
  });

  // ---------------------------------------------------------------- foto da coleta (Rodada 1 / histórico)
  // Os comandos desta aba também rodam na Rodada 1; o texto dela (que vai para o histórico) vira uma "foto"
  // do site na hora da coleta. Sem VPN/MAE, a aba mostra essa foto; com o MAE, a leitura ao vivo substitui.
  function snapNote() {
    return S.snap
      ? "Mostrando a <b>foto da coleta de " + esc(new Date(S.lastAt).toLocaleString("pt-BR")) + "</b> (dados salvos, não ao vivo). "
      : "";
  }
  // "foto" da coleta: mostra o status a partir do texto da Rodada 1/2 (sem MAE) até a leitura ao vivo chegar
  function loadText(text, at) {
    var ne = loadedSite();
    if (!ne) return false;
    var resp = C.respFromText(text);
    if (!Object.keys(resp).length) return false;
    S.lastLoaded = ne;
    setSite(ne, true);
    var cache = S.cfg[S.site] || (S.cfg[S.site] = {});
    at = at || Date.now();
    // coleta recente: aproveita a configuração (LST RRU, LST ULOCELL…) para a leitura ao vivo não repetir
    if (Date.now() - at < 30 * 60000)
      C.CMDS.forEach(function (c) {
        if (c.cfg && resp[c.cmd]) cache[c.cmd] = resp[c.cmd];
      });
    S.resp = resp;
    S.lastAt = at;
    S.lastDur = 0;
    S.snap = true;
    // último teste de VSWR guardado na coleta (com a hora do +++ dele)
    var vt = window.TB_MANUAL ? window.TB_MANUAL.reports(text, "STRVSWRTEST").pop() : "",
      vr = vt ? C.parseVswrTest(vt) : [],
      vd = vt && vt.match(/\+\+\+\s+\S+\s+(\d{4}-\d\d-\d\d)\s+(\d\d:\d\d:\d\d)/);
    if (vr && vr.length) S.vswrTest = { site: S.site, at: vd ? new Date(vd[1] + "T" + vd[2]).getTime() : at, rows: vr };
    KQ.r = {};
    S.model = null;
    S.changed = {};
    S.model = C.build(resp, { filters: S.filters });
    S.events = [{ at: at, l: S.model.verdict, t: "Foto da coleta de " + S.site + ": " + VDTXT[S.model.verdict] }];
    var mb = C.mainBoard(S.model.hw);
    if (mb) S.mainSlot[S.site] = "SRN=" + mb.srn + ",SN=" + mb.slot;
    msg(snapNote() + "Com o helper e o MAE ligados, a leitura ao vivo substitui a foto.", "info");
    renderAll();
    paintClock();
    return true;
  }

  // Rodada 2 (DSP CLKSTAT:SRN=…,SN=… e outros): junta as respostas à leitura atual da aba sem trocar o que já está na tela
  function addText(text, at) {
    var ne = loadedSite();
    if (!ne) return false;
    var add = C.respFromText(text);
    if (!Object.keys(add).length) return false;
    if (!S.resp || S.site !== ne) return loadText(text, at);
    Object.keys(add).forEach(function (k) {
      // comando com parâmetros (DSP CLKSTAT:SRN=0,SN=7;) substitui o mesmo comando lido sem parâmetro
      var pre = k.split(":")[0] + ":";
      if (/:\s*\S/.test(k.replace(/;$/, "")))
        Object.keys(S.resp).forEach(function (o) {
          if (o !== k && o.indexOf(pre) === 0 && !/:\s*\S/.test(o.replace(/;$/, ""))) delete S.resp[o];
        });
      S.resp[k] = add[k];
    });
    rebuild(false);
    var mb = C.mainBoard(S.model && S.model.hw);
    if (mb && !S.mainSlot[S.site]) S.mainSlot[S.site] = "SRN=" + mb.srn + ",SN=" + mb.slot;
    return true;
  }

  // ---------------------------------------------------------------- API
  // ---------------------------------------------------------------- copiar como texto (WhatsApp)
  // Tabelas viram texto em bloco ``` (fonte fixa no WhatsApp), com colunas alinhadas pelo maior valor.
  var HALIAS = {
    "cab / sub / slot": "Slot",
    "config type": "Tipo",
    "rru name": "Nome",
    "availability status": "Disponível",
    "alarm status": "Alarme",
    "cell instance state": "Estado",
    "local cell status": "Estado",
    "cell state (cu · du)": "Estado"
  };
  var SEVICO = { critical: "🔴", major: "🟠", minor: "🟡", warning: "🔵" };
  // .ncp = não copiar (ex.: limiar e data do teste no VSWR)
  function plain(el) {
    if (el.querySelector && el.querySelector(".ncp")) {
      el = el.cloneNode(true);
      [].forEach.call(el.querySelectorAll(".ncp"), function (x) {
        x.remove();
      });
    }
    return (el.innerText || el.textContent || "")
      .replace(/[▲▼]/g, "")
      .replace(/\s*\n+\s*/g, " · ")
      .replace(/\s+/g, " ")
      .trim();
  }
  // tabela da tela → cabeçalho, linhas (texto e <td>) e as colunas que valem copiar (sem .ncp nem colunas vazias)
  function tableGrid(tb, onlyRows) {
    var ths = tb.querySelectorAll("thead th"),
      skip = [].map.call(ths, function (th) {
        return th.classList.contains("ncp");
      });
    var head = [].map.call(ths, function (th) {
      var t = plain(th);
      return HALIAS[t.toLowerCase()] || t;
    });
    var trs = [].filter.call(tb.querySelectorAll("tbody tr"), function (tr) {
      return (tr.children.length > 1 || ths.length === 1) && (!onlyRows || onlyRows.indexOf(tr) >= 0);
    });
    var rows = trs.map(function (tr) {
      return [].map.call(tr.children, plain);
    });
    if (!rows.length) return null;
    var n = Math.max(head.length, rows[0].length);
    var keep = [];
    for (var c = 0; c < n; c++) {
      if (skip[c]) continue;
      var any =
        ((head[c] || "") !== "" && !/^padrão$/i.test(head[c] || "")) ||
        rows.some(function (r) {
          return (r[c] || "") !== "";
        });
      if (
        any &&
        !(
          head[c] === "" &&
          rows.every(function (r) {
            return /^(ocultar)?$/i.test(r[c] || "");
          })
        )
      )
        keep.push(c);
    }
    return { head: head, rows: rows, trs: trs, keep: keep };
  }
  // tabela → texto alinhado para o WhatsApp (bloco ```), sem as colunas marcadas .ncp
  function tableText(tb, onlyRows) {
    var G = tableGrid(tb, onlyRows);
    if (!G) return "";
    var head = G.head,
      rows = G.rows,
      keep = G.keep;
    var all = [
      keep.map(function (c) {
        return head[c] || "";
      })
    ].concat(
      rows.map(function (r) {
        return keep.map(function (c) {
          return r[c] || "";
        });
      })
    );
    var w = keep.map(function (_, i) {
      return Math.max.apply(
        null,
        all.map(function (r) {
          return r[i].length;
        })
      );
    });
    var line = function (r) {
      return r
        .map(function (v, i) {
          return i === r.length - 1 ? v : v + new Array(w[i] - v.length + 3).join(" ");
        })
        .join("")
        .replace(/\s+$/, "");
    };
    return (
      "```\n" +
      line(all[0]) +
      "\n" +
      w
        .map(function (x) {
          return new Array(x + 1).join("-");
        })
        .join("  ") +
      "\n" +
      all.slice(1).map(line).join("\n") +
      "\n```"
    );
  }
  // alarmes em texto para o WhatsApp (um por linha, com emoji da severidade)
  function alarmsText() {
    var m = S.model;
    if (!m || m.cmd.alm.st !== "ok") return "";
    var list = m.alarms.filter(function (a) {
      return S.showHidden || !a.hidden;
    });
    if (!list.length) return "✅ Nenhum alarme ativo";
    return list
      .map(function (a) {
        var t = shortT(a.time).replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
        var loc = (a.locKv || [])
          .map(function (p) {
            return (p.k ? p.k + "=" : "") + p.v;
          })
          .join(", ");
        return (
          (SEVICO[a.sev] || "⚪") +
          " *" +
          a.name +
          "* (" +
          a.id +
          ")\n   " +
          (SEVTXT[a.sev] || a.sev) +
          (t ? " · " + t : "") +
          (loc ? "\n   " + loc : "")
        );
      })
      .join("\n");
  }
  // um card inteiro em texto para o WhatsApp
  function sectionText(sec) {
    var h3 = sec.querySelector(".ss-h h3"),
      title = h3 ? h3.textContent.trim() : "";
    if (sec.id === "ssAlmSec") {
      var at = alarmsText();
      return at ? "*" + title + "*\n" + at : "";
    }
    var out = [],
      sub = "";
    [].forEach.call(sec.querySelectorAll(".sub, table, .ss-empty, .na-note"), function (el) {
      if (el.closest("table") && el.tagName !== "TABLE") return;
      if (el.classList.contains("sub")) {
        sub = plain(el);
        return;
      }
      if (el.tagName === "TABLE") {
        var t = tableText(el);
        if (t) out.push((sub ? "_" + sub + "_\n" : "") + t);
        sub = "";
        return;
      }
      var tx = plain(el);
      if (tx && !/aguardando|^sem células/i.test(tx)) out.push(tx);
    });
    return out.length ? "*" + title + "*\n" + out.join("\n") : "";
  }
  // ---------------------------------------------------------------- copiar como imagem (logos TIM e Telebit, desenho do DOC_MAIL)
  // nível (ok/warn/down/na) de uma célula da tela, pelas classes do selo/valor/linha
  function cellLevel(td) {
    var el = td.querySelector(".pl, .vw, .led") || td.parentNode,
      c = (el && el.className) || "";
    var m = String(c).match(/\b(ok|warn|down)\b/);
    return m ? m[1] : "";
  }
  // tabela da tela → bloco de tabela do print
  function tableBlock(tb) {
    var G = tableGrid(tb);
    if (!G || !G.keep.length) return null;
    return {
      t: "table",
      head: G.keep.map(function (c) {
        return G.head[c] || "";
      }),
      rows: G.trs.map(function (tr, ri) {
        return G.keep.map(function (c) {
          var td = tr.children[c];
          if (!td) return { s: "" };
          return {
            s: G.rows[ri][c] || "",
            l: cellLevel(td),
            pill: !!td.querySelector(".pl"),
            mono: td.classList.contains("mono") || !!td.querySelector(".mono")
          };
        });
      })
    };
  }
  // alarmes do modelo → bloco de tabela (mesmas colunas do print de alarmes do e-mail)
  function alarmBlocks() {
    var m = S.model;
    if (!m || m.cmd.alm.st !== "ok") return [];
    var list = m.alarms.filter(function (a) {
      return S.showHidden || !a.hidden;
    });
    if (!list.length) return [{ t: "text", s: "✓ Nenhum alarme ativo", l: "ok" }];
    return [
      {
        t: "table",
        head: ["Severidade", "ID", "Alarme", "Hora", "Local"],
        rows: list.map(function (a) {
          return [
            { s: SEVTXT[a.sev] || a.sev, sev: a.sev },
            { s: String(a.id), mono: true },
            { s: a.name },
            { s: shortT(a.time).replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">") },
            {
              s: (a.locKv || [])
                .map(function (p) {
                  return (p.k ? p.k + "=" : "") + p.v;
                })
                .join(", "),
              mono: true,
              max: 460
            }
          ];
        })
      }
    ];
  }
  // um quadro da aba → blocos do print (licença e alarmes saem do modelo; o resto, das tabelas da tela)
  function sectionBlocks(sec) {
    if (sec.id === "ssAlmSec") return alarmBlocks();
    if (sec.id === "ssLicSec") return S.model ? C.licBlocks(S.model.lic, S.model.d2l) : [];
    var out = [];
    [].forEach.call(sec.querySelectorAll(".sub, table, .ss-empty, .na-note"), function (el) {
      if (el.closest("table") && el.tagName !== "TABLE") return;
      if (el.classList.contains("sub")) return out.push({ t: "sub", s: el.textContent.replace(/\s+/g, " ").trim() }); // sem o MAIÚSCULAS do CSS
      if (el.tagName === "TABLE") {
        var b = tableBlock(el);
        if (b) out.push(b);
        return;
      }
      var tx = plain(el);
      if (tx && !/aguardando|^sem células/i.test(tx)) out.push({ t: "text", s: tx });
    });
    // subtítulo sem nada embaixo não entra
    return out.filter(function (b, i) {
      return b.t !== "sub" || (out[i + 1] && out[i + 1].t !== "sub");
    });
  }
  function secTitle(sec) {
    var h3 = sec.querySelector(".ss-h h3");
    return h3 ? h3.textContent.trim() : "";
  }
  // desenha os blocos e copia o PNG (sem permissão de copiar: baixa o arquivo)
  function copyImage(title, blocks, badge, btn) {
    var D = window.DOC_MAIL;
    if (!D || !D.blocksShot) return;
    var name = (S.site || "SITE") + "_" + title.replace(/[^\w]+/g, "_") + ".png";
    var done = function (t) {
      if (!btn) return;
      var o = btn.textContent;
      btn.textContent = t;
      setTimeout(function () {
        btn.textContent = o;
      }, 1600);
    };
    var blob = D.logoReady().then(function () {
      var t = D.blocksShot(title, S.site || "—", blocks.length ? blocks : [{ t: "text", s: "Sem dados." }], badge);
      if (D.framePrint) t = D.framePrint(t); // mesma moldura dos prints do e-mail (borda 2¼ pt + sombra leve)
      return new Promise(function (r) {
        t.c.toBlob(r, "image/png");
      });
    });
    function baixar() {
      blob.then(function (b) {
        var a = document.createElement("a");
        a.href = URL.createObjectURL(b);
        a.download = name;
        document.body.appendChild(a);
        a.click();
        setTimeout(function () {
          URL.revokeObjectURL(a.href);
          a.remove();
        }, 4000);
        done("⬇ PNG baixado");
      });
    }
    if (navigator.clipboard && window.ClipboardItem && window.isSecureContext)
      navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]).then(function () {
        done("✓ Imagem copiada");
      }, baixar);
    else baixar();
  }
  var SECS = ["ssAlmSec", "ssHwSec", "ssCellSec", "ssVswrSec", "ssSyncSec", "ssRetSec", "ssLicSec"];
  // verdict = true só no "Copiar tudo"; o 📋 de cada quadro leva só o site e a hora (o conteúdo é o do quadro)
  function headTxt(verdict) {
    var m = S.model,
      v = m ? m.verdict : "na";
    return (
      "📡 *" +
      (S.site || "—") +
      "*" +
      (!verdict ? "" : " · " + (v === "ok" ? "✅ " : v === "down" ? "❌ " : v === "warn" ? "⚠️ " : "") + VDTXT[v]) +
      (S.lastAt ? "\n🕒 " + new Date(S.lastAt).toLocaleString("pt-BR") : "")
    );
  }
  // copia o texto e mostra "✓ Copiado" no botão
  function copyTxt(t, btn) {
    function ok() {
      if (!btn) return;
      var o = btn.textContent;
      btn.textContent = "✓ Copiado";
      setTimeout(function () {
        btn.textContent = o;
      }, 1400);
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(t).then(ok, function () {
        fb();
      });
      return;
    }
    fb();
    function fb() {
      var ta = document.createElement("textarea");
      ta.value = t;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        ok();
      } catch (e) {}
      ta.remove();
    }
  }
  // botões 📋 e 🖼 em cada quadro (colocados de novo sempre que o quadro é redesenhado)
  function addCopyBtn(sec) {
    var h = sec.querySelector(".ss-h");
    if (!h || h.querySelector(".cpy")) return;
    var im = document.createElement("button");
    im.type = "button";
    im.className = "ghost sm cpy";
    im.textContent = "🖼 Imagem";
    im.title = "Copia este quadro como imagem (com o nome do site e os logos TIM e Telebit), pronta para colar no WhatsApp ou no e-mail";
    im.setAttribute("data-img", sec.id);
    h.appendChild(im);
    var b = document.createElement("button");
    b.type = "button";
    b.className = "ghost sm cpy";
    b.textContent = "📋 Copiar";
    b.title = "Copia este quadro como texto alinhado, pronto para colar no WhatsApp";
    b.setAttribute("data-copy", sec.id);
    h.appendChild(b);
  }
  SECS.forEach(function (id) {
    var sec = $(id);
    if (!sec) return;
    addCopyBtn(sec);
    new MutationObserver(function () {
      addCopyBtn(sec);
    }).observe(sec, { childList: true });
  });
  pane.addEventListener("click", function (e) {
    var bi = e.target.closest("[data-img]");
    if (bi) {
      e.stopPropagation();
      var sc = $(bi.getAttribute("data-img"));
      copyImage(secTitle(sc), sectionBlocks(sc), null, bi);
      return;
    }
    if (e.target.id === "ssImgAll") {
      var all = [];
      SECS.forEach(function (id) {
        var sc = $(id),
          bl = sc ? sectionBlocks(sc) : [];
        if (bl.length) all = all.concat([{ t: "h", s: secTitle(sc) }], bl);
      });
      var v = S.model ? S.model.verdict : "na";
      copyImage("Status do site", all, { s: VDTXT[v], l: v }, e.target);
      return;
    }
    var b = e.target.closest("[data-copy]");
    if (b) {
      e.stopPropagation();
      var t = sectionText($(b.getAttribute("data-copy")));
      copyTxt(t ? headTxt(false) + "\n\n" + t : headTxt(false), b);
      return;
    }
    if (e.target.id === "ssCopyAll")
      copyTxt(
        [headTxt(true)]
          .concat(
            SECS.map(function (id) {
              return sectionText($(id));
            }).filter(Boolean)
          )
          .join("\n\n"),
        e.target
      );
  });
  // selecionar com o mouse e Ctrl+C dentro de uma tabela: copia só as linhas marcadas, já alinhadas
  pane.addEventListener("copy", function (e) {
    var sel = window.getSelection();
    if (!sel || sel.isCollapsed || !e.clipboardData) return;
    var tbs = [].filter.call(pane.querySelectorAll("table"), function (tb) {
      return sel.containsNode(tb, true);
    });
    if (!tbs.length) return;
    var out = tbs
      .map(function (tb) {
        var rows = [].filter.call(tb.querySelectorAll("tbody tr"), function (tr) {
          return sel.containsNode(tr, true);
        });
        return rows.length ? tableText(tb, rows) : "";
      })
      .filter(Boolean);
    if (!out.length) return;
    e.clipboardData.setData("text/plain", out.join("\n"));
    e.preventDefault();
  });

  window.SITE_STATUS = {
    // ao abrir a aba: segue o site da aba 1, baixa os filtros e faz a leitura (ou espera, se a coleta acabou de acontecer)
    onShow: function () {
      syncSite();
      pullFilters(false);
      if (S.paused) return paintClock();
      // acabou de coletar (Rodada 1 pelo MAE): não repete os mesmos comandos — a 1ª leitura ao vivo vem no ciclo normal
      if (S.snap && Date.now() - S.lastAt < EVERY) return schedule(EVERY - (Date.now() - S.lastAt), "wait");
      refresh(false);
    },
    loadText: loadText,
    addText: addText,
    flush: keepFlush, // guarda já no histórico a leitura ao vivo pendente (ao sair da aba, trocar de site ou fechar a página)
    refresh: function () {
      return refresh(true);
    },
    _t: { S: S, rebuild: rebuild }
  };
  syncSite();
  renderAll();
  paintClock();
  pullFilters(true);
})();
