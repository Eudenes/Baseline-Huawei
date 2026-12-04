/* site_status.js — aba 2 · Status do site (painel ao vivo).
   Roda LST ALMAF / DSP BRD / DSP RRU / DSP CELL / DSP ULOCELL / DSP NRCELL / DSP NRDUCELL no site pelo helper
   (window.MAE.api("/run")) e mostra: veredito do site, placas e rádios, células 4G/3G/5G, alarmes ativos
   (com filtros do que não importa), eventos da sessão e as respostas brutas.
   · Ao abrir a aba: atualiza na hora. Com a aba aberta: atualiza a cada 15 s (contagem regressiva na tela).
   · Aba fechada ou navegador minimizado: não consulta o MAE.
   · Comando que o site não suporta (ex.: DSP NRCELL num site sem 5G) é pulado nas atualizações automáticas.
   Núcleo sem DOM: js/site_status_core.js (window.SITE_STATUS_CORE). Exporta window.SITE_STATUS. */
(function () {
  "use strict";
  var $ = function (id) { return document.getElementById(id); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
  var C = window.SITE_STATUS_CORE, pane = $("pane-st");
  if (!pane) return;
  if (!C) { pane.innerHTML = '<div class="card"><p class="muted">Núcleo da aba (js/site_status_core.js) não carregado.</p></div>'; return; }

  var EVERY = 15000, BUSY_RETRY = 3000, LS_F = "siteStatus.filtros.v1", LS_P = "siteStatus.pausado";
  var S = {
    site: "", followLoaded: true, lastLoaded: "",
    phase: "idle", nextAt: 0, running: false, paused: false,
    lastAt: 0, lastDur: 0, model: null, prev: null, resp: null,
    msg: "", msgT: "warn", events: [], skip: {}, naMsg: {}, changed: {},
    showHidden: false, filtersOpen: false, filters: loadFilters(), regd: false
  };
  try { S.paused = localStorage.getItem(LS_P) === "1"; } catch (e) {}

  function loadFilters() {
    try { var f = JSON.parse(localStorage.getItem(LS_F) || "null"); if (Array.isArray(f)) return f; } catch (e) {}
    return JSON.parse(JSON.stringify(C.DEFAULT_FILTERS));
  }
  function saveFilters() { try { localStorage.setItem(LS_F, JSON.stringify(S.filters)); } catch (e) {} }

  // ---------------------------------------------------------------- estilo
  var css = document.createElement("style");
  css.textContent = [
    "#pane-st{--ok:#12a150;--okbg:#e7f7ee;--wr:#d97706;--wrbg:#fff5e1;--dn:#d92d20;--dnbg:#fdecea;--na:#98a2b3;--nabg:#f2f4f7}",
    "#pane-st .ss-top{display:flex;flex-wrap:wrap;align-items:center;gap:14px 22px;padding:12px 16px;position:sticky;top:var(--head-h,64px);z-index:20;box-shadow:0 4px 14px rgba(16,24,40,.06)}",
    "#pane-st .ss-site{display:flex;flex-direction:column;gap:3px}",
    "#pane-st .ss-site label{font-size:11px;font-weight:600;color:var(--c-muted);text-transform:uppercase;letter-spacing:.04em}",
    "#pane-st #ssSite{font:600 16px var(--mono);padding:7px 10px;border:1px solid var(--c-border);border-radius:8px;min-width:230px;background:#fff;color:var(--c-text)}",
    "#pane-st #ssSite:focus{outline:2px solid var(--c-accent);outline-offset:-1px}",
    "#pane-st .ss-follow{font-size:11.5px;color:var(--c-muted)}#pane-st .ss-follow a{color:var(--c-accent);cursor:pointer}",
    "#pane-st .ss-clock{display:flex;align-items:center;gap:10px;margin-left:auto}",
    "#pane-st .ss-ring{position:relative;width:52px;height:52px;flex:0 0 52px}",
    "#pane-st .ss-ring svg{width:52px;height:52px;transform:rotate(-90deg)}",
    "#pane-st .ss-ring circle{fill:none;stroke-width:5}",
    "#pane-st .ss-ring .bg{stroke:var(--c-border)}#pane-st .ss-ring .fg{stroke:var(--c-accent);stroke-linecap:round;transition:stroke-dashoffset .2s linear}",
    "#pane-st .ss-ring b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:700 16px var(--font);color:var(--c-text)}",
    "#pane-st .ss-ring.run svg{animation:ssSpin 1s linear infinite}#pane-st .ss-ring.run .fg{stroke-dashoffset:110!important}",
    "#pane-st .ss-ring.pause .fg{stroke:var(--na)}",
    "@keyframes ssSpin{to{transform:rotate(270deg)}}",
    "#pane-st .ss-ctx b{display:block;font-size:13.5px}#pane-st .ss-ctx span{font-size:12px;color:var(--c-muted)}",
    "#pane-st .ss-act{display:flex;gap:8px}",
    "#pane-st .ss-msg{margin:10px 0 0;padding:9px 14px;border-radius:8px;font-size:13px}",
    "#pane-st .ss-msg.warn{background:var(--wrbg);color:#8a4b00;border:1px solid #f5d49a}#pane-st .ss-msg.err{background:var(--dnbg);color:#9b1c13;border:1px solid #f6b9b3}",
    "#pane-st .ss-msg.ok{background:var(--okbg);color:#0b6b35;border:1px solid #a6e3bf}",
    "#pane-st .ss-verdict{display:flex;gap:16px;align-items:flex-start;margin-top:14px;padding:16px 18px;border-radius:12px;border:1px solid var(--c-border);background:#fff;border-left:8px solid var(--na)}",
    "#pane-st .ss-verdict.ok{border-left-color:var(--ok);background:linear-gradient(90deg,var(--okbg),#fff 55%)}",
    "#pane-st .ss-verdict.warn{border-left-color:var(--wr);background:linear-gradient(90deg,var(--wrbg),#fff 55%)}",
    "#pane-st .ss-verdict.down{border-left-color:var(--dn);background:linear-gradient(90deg,var(--dnbg),#fff 55%)}",
    "#pane-st .ss-vic{width:46px;height:46px;border-radius:50%;display:flex;align-items:center;justify-content:center;font:700 24px var(--font);color:#fff;background:var(--na);flex:0 0 46px}",
    "#pane-st .ok .ss-vic{background:var(--ok)}#pane-st .warn .ss-vic{background:var(--wr)}#pane-st .down .ss-vic{background:var(--dn)}",
    "#pane-st .ss-verdict h2{margin:0;font-size:20px;letter-spacing:.01em}#pane-st .ss-verdict p{margin:2px 0 0;color:var(--c-muted);font-size:13px}",
    "#pane-st .ss-iss{list-style:none;margin:8px 0 0;padding:0;display:flex;flex-direction:column;gap:4px}",
    "#pane-st .ss-iss li{font-size:13px;display:flex;gap:8px;align-items:baseline}",
    "#pane-st .ss-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin:14px 0}",
    "#pane-st .ss-k{background:#fff;border:1px solid var(--c-border);border-radius:12px;padding:10px 14px 12px;position:relative;overflow:hidden;cursor:pointer;transition:transform .12s,box-shadow .12s}",
    "#pane-st .ss-k:hover{transform:translateY(-1px);box-shadow:0 6px 16px rgba(16,24,40,.08)}",
    "#pane-st .ss-k::before{content:'';position:absolute;left:0;right:0;top:0;height:4px;background:var(--na)}",
    "#pane-st .ss-k.ok::before{background:var(--ok)}#pane-st .ss-k.warn::before{background:var(--wr)}#pane-st .ss-k.down::before{background:var(--dn)}",
    "#pane-st .ss-k small{display:block;font-size:11px;font-weight:600;color:var(--c-muted);text-transform:uppercase;letter-spacing:.04em;margin-top:2px}",
    "#pane-st .ss-k b{display:block;font-size:26px;line-height:1.15;margin-top:4px;font-variant-numeric:tabular-nums}",
    "#pane-st .ss-k b i{font-style:normal;font-size:15px;color:var(--c-muted);font-weight:600}",
    "#pane-st .ss-k span{font-size:12px;color:var(--c-muted)}#pane-st .ss-k span.bad{color:var(--dn);font-weight:600}#pane-st .ss-k span.wr{color:var(--wr);font-weight:600}",
    "#pane-st .ss-k.na{opacity:.6}",
    "#pane-st .ss-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:14px;align-items:start}",
    "@media (max-width:1250px){#pane-st .ss-grid{grid-template-columns:1fr}}",
    "#pane-st section.card{margin:0 0 14px}",
    "#pane-st .ss-h{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:0 0 10px}",
    "#pane-st .ss-h h3{margin:0;font-size:15px}#pane-st .ss-h .sp{flex:1}",
    "#pane-st .ss-cnt{font-size:11.5px;font-weight:700;border-radius:10px;padding:2px 8px;background:var(--nabg);color:var(--c-muted)}",
    "#pane-st .led{display:inline-block;width:10px;height:10px;border-radius:50%;background:var(--na);flex:0 0 10px;box-shadow:0 0 0 3px rgba(152,162,179,.18)}",
    "#pane-st .led.ok{background:var(--ok);box-shadow:0 0 0 3px rgba(18,161,80,.16)}",
    "#pane-st .led.warn{background:var(--wr);box-shadow:0 0 0 3px rgba(217,119,6,.18)}",
    "#pane-st .led.down{background:var(--dn);box-shadow:0 0 0 3px rgba(217,45,32,.2);animation:ssPulse 1.4s ease-in-out infinite}",
    "@keyframes ssPulse{50%{box-shadow:0 0 0 7px rgba(217,45,32,.05)}}",
    "#pane-st .chg{animation:ssFlash 2.4s ease-out 1}@keyframes ssFlash{0%{background:#fff1a8}100%{background:transparent}}",
    "@media (prefers-reduced-motion:reduce){#pane-st .led.down,#pane-st .chg,#pane-st .ss-ring.run svg{animation:none}}",
    // alarmes
    "#pane-st .ss-alm{display:flex;flex-direction:column;gap:6px}",
    "#pane-st .al{display:grid;grid-template-columns:6px 84px minmax(0,1fr) auto;gap:0 12px;align-items:center;border:1px solid var(--c-border);border-radius:10px;padding:8px 10px 8px 0;background:#fff;overflow:hidden}",
    "#pane-st .al .bar{align-self:stretch;margin:-8px 0;background:var(--na)}",
    "#pane-st .al.critical .bar{background:#b42318}#pane-st .al.major .bar{background:#f04438}#pane-st .al.minor .bar{background:#f79009}#pane-st .al.warning .bar{background:#2e90fa}",
    "#pane-st .sev{font-size:10.5px;font-weight:700;text-transform:uppercase;letter-spacing:.04em;border-radius:6px;padding:3px 0;text-align:center}",
    "#pane-st .sev.critical{background:#b42318;color:#fff}#pane-st .sev.major{background:#fee4e2;color:#b42318}#pane-st .sev.minor{background:#fef0c7;color:#93370d}#pane-st .sev.warning{background:#d1e9ff;color:#175cd3}",
    "#pane-st .al .nm{font-weight:600;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#pane-st .al .nm em{font-style:normal;font-weight:500;color:var(--c-muted);font-size:12px;margin-left:6px;font-family:var(--mono)}",
    "#pane-st .al .lc{font-size:12px;color:var(--c-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#pane-st .al .tm{text-align:right;font-size:12px;color:var(--c-muted);white-space:nowrap;display:flex;align-items:center;gap:8px}",
    "#pane-st .al .tm b{display:block;color:var(--c-text);font-weight:600}",
    "#pane-st .al .hide{border:1px solid var(--c-border);background:#fff;border-radius:6px;padding:3px 7px;font-size:11.5px;cursor:pointer;color:var(--c-muted);opacity:0;transition:opacity .15s}",
    "#pane-st .al:hover .hide,#pane-st .al .hide:focus{opacity:1}#pane-st .al .hide:hover{color:var(--c-accent);border-color:var(--c-accent)}",
    "#pane-st .al.hid{opacity:.5;background:var(--c-alt)}",
    "#pane-st .ss-empty{padding:18px;text-align:center;color:var(--c-muted);font-size:13px;border:1px dashed var(--c-border);border-radius:10px}",
    "#pane-st .ss-empty.good{color:#0b6b35;background:var(--okbg);border-color:#a6e3bf}",
    "#pane-st .ss-flt{background:var(--c-alt);border:1px solid var(--c-border);border-radius:10px;padding:10px 12px;margin:0 0 10px}",
    "#pane-st .ss-flt p{margin:0 0 8px;font-size:12.5px;color:var(--c-muted)}",
    "#pane-st .fr{display:flex;gap:8px;align-items:center;margin:0 0 6px}",
    "#pane-st .fr select,#pane-st .fr input[type=text]{border:1px solid var(--c-border);border-radius:6px;padding:5px 8px;font:13px var(--font);background:#fff}",
    "#pane-st .fr input[type=text]{flex:1 1 auto;min-width:120px}",
    "#pane-st .fr .x{border:0;background:none;color:var(--c-muted);font-size:17px;cursor:pointer;line-height:1}#pane-st .fr .x:hover{color:var(--dn)}",
    "#pane-st label.tg{display:inline-flex;gap:6px;align-items:center;font-size:12.5px;color:var(--c-muted);cursor:pointer}",
    // hardware
    "#pane-st .ss-sub{font-size:11.5px;font-weight:700;color:var(--c-muted);text-transform:uppercase;letter-spacing:.05em;margin:4px 0 8px}",
    "#pane-st .hw{display:grid;grid-template-columns:repeat(auto-fill,minmax(122px,1fr));gap:8px;margin-bottom:12px}",
    "#pane-st .hb{border:1px solid var(--c-border);border-radius:10px;padding:8px 10px;background:#fff;position:relative;cursor:default}",
    "#pane-st .hb.down{border-color:#f6b9b3;background:var(--dnbg)}#pane-st .hb.warn{border-color:#f5d49a;background:var(--wrbg)}",
    "#pane-st .hb .r1{display:flex;align-items:center;justify-content:space-between;font-size:11px;color:var(--c-muted);font-family:var(--mono)}",
    "#pane-st .hb .ty{font-weight:700;font-size:15px;margin:3px 0 1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#pane-st .hb .st{font-size:11.5px;color:var(--c-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#pane-st .hb .ab{position:absolute;top:-7px;right:-6px;background:var(--dn);color:#fff;border-radius:9px;font:700 10.5px var(--font);padding:1px 6px}",
    // células
    "#pane-st .ss-cells{display:grid;grid-template-columns:repeat(auto-fit,minmax(330px,1fr));gap:14px}",
    "#pane-st .ct h4{display:flex;align-items:center;gap:8px;margin:0 0 6px;font-size:13.5px}",
    "#pane-st .tech{font:700 11px var(--font);color:#fff;border-radius:6px;padding:2px 7px}",
    "#pane-st .tech.LTE{background:#3F5FBF}#pane-st .tech.UMTS{background:var(--umts,#B03A6F)}#pane-st .tech.NR{background:#1C7C72}",
    "#pane-st table.cl{width:100%;border-collapse:collapse;font-size:12.5px}",
    "#pane-st .cl th{text-align:left;font-size:11px;color:var(--c-muted);font-weight:600;padding:4px 6px;border-bottom:1px solid var(--c-border)}",
    "#pane-st .cl td,#pane-st .cl th{font-family:var(--font)}",
    "#pane-st .cl td{padding:5px 6px;border-bottom:1px solid #eef0f4;vertical-align:middle}",
    "#pane-st .cl tr.down td{background:var(--dnbg)}#pane-st .cl tr.warn td{background:var(--wrbg)}",
    "#pane-st .cl td.id{font-family:var(--mono)!important;font-weight:700}",
    "#pane-st .cl td.nm{max-width:190px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#pane-st .bd{font-size:10.5px;font-weight:700;border-radius:5px;padding:1px 6px;background:var(--nabg);color:#475467;white-space:nowrap}",
    "#pane-st .cl .why{font-size:11.5px;color:#9b1c13}",
    "#pane-st .na-note{font-size:12.5px;color:var(--c-muted);padding:8px 0}",
    // eventos / brutos
    "#pane-st .ev{list-style:none;margin:0;padding:0;max-height:260px;overflow:auto;font-size:12.5px}",
    "#pane-st .ev li{display:flex;gap:8px;align-items:baseline;padding:4px 0;border-bottom:1px solid #eef0f4}",
    "#pane-st .ev time{font-family:var(--mono);color:var(--c-muted);font-size:11.5px;flex:0 0 auto}",
    "#pane-st details.raw{border:1px solid var(--c-border);border-radius:8px;margin:0 0 6px;background:#fff}",
    "#pane-st details.raw summary{cursor:pointer;padding:7px 10px;font-size:12.5px;display:flex;gap:8px;align-items:center}",
    "#pane-st details.raw summary code{font-family:var(--mono);font-weight:700}",
    "#pane-st details.raw pre{margin:0;max-height:300px;overflow:auto;background:var(--mono-bg,#111827);color:#d0d7de;font:12px/1.4 var(--mono);padding:10px 12px;border-radius:0 0 8px 8px;white-space:pre}",
    "#pane-st .pill{font-size:10.5px;font-weight:700;border-radius:9px;padding:1px 7px}",
    "#pane-st .pill.ok{background:var(--okbg);color:#0b6b35}#pane-st .pill.na{background:var(--nabg);color:#475467}#pane-st .pill.err{background:var(--dnbg);color:#9b1c13}#pane-st .pill.skip{background:var(--nabg);color:#98a2b3}",
    "@media (max-width:820px){#pane-st .ss-kpis{grid-template-columns:repeat(2,minmax(0,1fr))!important}#pane-st .ss-k b{font-size:22px}" +
    "#pane-st .hw{grid-template-columns:repeat(2,minmax(0,1fr))!important}#pane-st .ss-top{position:static}#pane-st .ss-clock{margin-left:0}" +
    "#pane-st .al{grid-template-columns:6px 70px minmax(0,1fr)!important}#pane-st .al .tm{grid-column:3;justify-content:flex-start;text-align:left}#pane-st .al .hide{opacity:1}}"
  ].join("\n");
  document.head.appendChild(css);

  // ---------------------------------------------------------------- estrutura
  pane.innerHTML =
    '<div class="card ss-top">' +
      '<div class="ss-site"><label for="ssSite">Site</label>' +
        '<input id="ssSite" list="ssNeList" autocomplete="off" spellcheck="false" placeholder="ex.: SR-TJMO01">' +
        '<datalist id="ssNeList"></datalist><span class="ss-follow" id="ssFollow"></span></div>' +
      '<div class="ss-clock"><div class="ss-ring" id="ssRing"><svg viewBox="0 0 52 52"><circle class="bg" cx="26" cy="26" r="21"/>' +
        '<circle class="fg" id="ssArc" cx="26" cy="26" r="21" stroke-dasharray="131.95" stroke-dashoffset="0"/></svg><b id="ssSec">–</b></div>' +
        '<div class="ss-ctx"><b id="ssPhase">Aguardando</b><span id="ssLast">Nenhuma leitura ainda</span></div></div>' +
      '<div class="ss-act"><button class="primary" type="button" id="ssNow">⟳ Atualizar agora</button>' +
        '<button class="ghost" type="button" id="ssPause">⏸ Pausar</button></div>' +
    '</div>' +
    '<div id="ssMsg"></div>' +
    '<div id="ssVerdict"></div>' +
    '<div class="ss-kpis" id="ssKpis"></div>' +
    '<div class="ss-grid">' +
      '<section class="card" id="ssAlmSec"></section>' +
      '<section class="card" id="ssHwSec"></section>' +
    '</div>' +
    '<section class="card" id="ssCellSec"></section>' +
    '<div class="ss-grid">' +
      '<section class="card" id="ssEvSec"></section>' +
      '<section class="card" id="ssRawSec"></section>' +
    '</div>';

  // ---------------------------------------------------------------- utilidades
  function visible() { return !pane.hidden && !document.hidden; }
  function loadedSite() { var l = $("neLbl"); return l ? (l.textContent || "").split("·")[0].trim() : ""; }
  function hhmmss(t) { return t ? new Date(t).toLocaleTimeString("pt-BR") : "—"; }
  function parseT(s) {
    var m = String(s || "").match(/(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2}):(\d{2})/);
    return m ? new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]).getTime() : 0;
  }
  function age(s) {
    var t = parseT(s); if (!t) return "";
    var m = Math.max(0, Math.round((Date.now() - t) / 60000));
    if (m < 1) return "agora"; if (m < 60) return "há " + m + " min";
    var h = Math.floor(m / 60); if (h < 48) return "há " + h + " h" + (m % 60 ? " " + (m % 60) + " min" : "");
    return "há " + Math.floor(h / 24) + " dias";
  }
  function shortT(s) { var t = parseT(s); return t ? new Date(t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) : esc(s); }
  var LVTXT = { ok: "No ar", warn: "Atenção", down: "Fora", na: "—" };
  var SEVTXT = { critical: "Crítico", major: "Maior", minor: "Menor", warning: "Aviso" };
  function msg(t, type) { S.msg = t || ""; S.msgT = type || "warn"; $("ssMsg").innerHTML = S.msg ? '<div class="ss-msg ' + S.msgT + '">' + S.msg + "</div>" : ""; }

  // ---------------------------------------------------------------- relógio (contagem regressiva)
  function paintClock() {
    var ring = $("ssRing"), arc = $("ssArc"), sec = $("ssSec"), ph = $("ssPhase");
    ring.className = "ss-ring" + (S.running ? " run" : S.paused ? " pause" : "");
    if (S.running) { sec.textContent = "⟳"; ph.textContent = "Atualizando…"; arc.style.strokeDashoffset = "110"; }
    else if (S.paused) { sec.textContent = "❚❚"; ph.textContent = "Pausado"; arc.style.strokeDashoffset = "0"; }
    else if (S.nextAt) {
      var left = Math.max(0, S.nextAt - Date.now()), tot = S.phase === "busy" ? BUSY_RETRY : EVERY;
      sec.textContent = Math.ceil(left / 1000);
      ph.textContent = (S.phase === "busy" ? "MAE ocupado · nova tentativa em " : "Próxima atualização em ") + Math.ceil(left / 1000) + " s";
      arc.style.strokeDashoffset = String(131.95 * (1 - left / tot));
    } else { sec.textContent = "–"; ph.textContent = visible() ? "Aguardando" : "Parado (aba fechada)"; arc.style.strokeDashoffset = "131.95"; }
    $("ssLast").textContent = S.lastAt ? "Última leitura " + hhmmss(S.lastAt) + " · " + (S.lastDur / 1000).toFixed(1).replace(".", ",") + " s" : "Nenhuma leitura ainda";
    $("ssPause").textContent = S.paused ? "▶ Retomar" : "⏸ Pausar";
    $("ssNow").disabled = S.running;
  }
  function schedule(ms, phase) { S.phase = phase || "wait"; S.nextAt = (S.paused || !visible()) ? 0 : Date.now() + ms; paintClock(); }
  setInterval(function () {
    if (!visible()) {
      if (S.nextAt) { S.nextAt = 0; paintClock(); }
      if (S.regd && !S.running && window.MAE && !window.MAE.state().busy) { S.regd = false; window.MAE.api("/unreg", {}).catch(function () {}); }
      return;
    }
    if (S.nextAt && !S.running && !S.paused && Date.now() >= S.nextAt) refresh(false);
    else paintClock();
  }, 250);
  document.addEventListener("visibilitychange", function () { if (visible() && !S.paused) refresh(false); });

  // ---------------------------------------------------------------- site
  function syncSite() {
    var l = loadedSite();
    if (l && l !== S.lastLoaded) { S.lastLoaded = l; if (S.followLoaded || !S.site) setSite(l, true); }
    if (!S.site && window.MAE && $("maeSite") && $("maeSite").value.trim()) setSite($("maeSite").value.trim(), true);
    paintFollow();
  }
  function setSite(ne, follow) {
    ne = String(ne || "").trim();
    var hit = window.MAE ? (window.MAE.neList() || []).filter(function (n) { return n.name.toUpperCase() === ne.toUpperCase(); })[0] : null;
    if (hit) ne = hit.name;
    if (ne !== S.site) { S.site = ne; S.model = S.prev = S.resp = null; S.events = []; S.changed = {}; renderAll(); }
    S.followLoaded = !!follow;
    $("ssSite").value = ne; paintFollow();
  }
  function paintFollow() {
    var l = S.lastLoaded || loadedSite();
    $("ssFollow").innerHTML = !S.site ? "Carregue um site na aba 1 ou digite aqui"
      : S.followLoaded || !l || l === S.site ? "Segue o site carregado na aba 1"
      : 'Site digitado à mão · <a id="ssBack">voltar para ' + esc(l) + "</a>";
  }
  $("ssSite").addEventListener("change", function () { setSite(this.value, this.value.trim() === loadedSite()); refresh(true); });
  $("ssSite").addEventListener("keydown", function (e) { if (e.key === "Enter") this.blur(); });
  $("ssSite").addEventListener("focus", function () {
    var l = window.MAE ? window.MAE.neList() || [] : [];
    if ($("ssNeList").childElementCount !== l.length)
      $("ssNeList").innerHTML = l.map(function (n) { return '<option value="' + esc(n.name) + '">' + esc(n.type) + "</option>"; }).join("");
  });
  pane.addEventListener("click", function (e) { if (e.target.id === "ssBack") { setSite(loadedSite(), true); refresh(true); } });

  // ---------------------------------------------------------------- leitura no MAE
  async function refresh(manual) {
    if (S.running) return;
    syncSite();
    var M = window.MAE;
    if (!M) { msg("Painel do MAE (mae_bridge.js) não carregado.", "err"); return schedule(EVERY, "blocked"); }
    var st = M.state();
    if (!st.online) { msg('Helper offline. Ligue o helper na <a data-goto="in" style="cursor:pointer;color:inherit;font-weight:600;text-decoration:underline">aba 1 · Executar no MAE</a> — esta aba tenta de novo sozinha.', "warn"); return schedule(EVERY, "blocked"); }
    if (!st.logged) { msg('Faça login no MAE na <a data-goto="in" style="cursor:pointer;color:inherit;font-weight:600;text-decoration:underline">aba 1 · Executar no MAE</a> — esta aba tenta de novo sozinha.', "warn"); return schedule(EVERY, "blocked"); }
    if (!S.site) { msg("Escolha o site (campo acima) ou carregue um site na aba 1.", "warn"); return schedule(EVERY, "blocked"); }
    if (st.busy) { msg("O MAE está executando outra tarefa. A leitura do status roda assim que ele liberar.", "warn"); return schedule(BUSY_RETRY, "busy"); }
    var site = S.site, cmds = C.CMDS.filter(function (c) { return manual || !S.skip[site + "|" + c.key]; });
    S.running = true; S.nextAt = 0; paintClock();
    var t0 = Date.now();
    try {
      var r = await M.api("/run", { ne: site, cmds: cmds.map(function (c) { return c.cmd; }), stopOnError: false });
      if (!Array.isArray(r)) throw new Error("Resposta inesperada do helper.");
      if (r[0] && /^REG NE/.test(r[0].cmd) && !r[0].ok) throw new Error("REG NE falhou para " + site + ": " + String(r[0].resp || "").trim().split("\n").pop());
      if (site !== S.site) return;                        // site mudou durante a leitura
      S.regd = true;
      var resp = {};
      r.forEach(function (x) { if (!/^REG NE/.test(x.cmd)) resp[x.cmd] = x; });
      C.CMDS.forEach(function (c) {                       // comando pulado → mantém o "não se aplica" anterior
        if (!resp[c.cmd] && S.naMsg[site + "|" + c.key]) resp[c.cmd] = { ok: false, resp: "RETCODE = 1  " + S.naMsg[site + "|" + c.key], cached: true };
      });
      S.resp = resp; S.lastAt = Date.now(); S.lastDur = S.lastAt - t0;
      rebuild(true);
      C.CMDS.forEach(function (c) {
        var k = site + "|" + c.key, cm = S.model.cmd[c.key];
        if (cm.st === "na") { S.skip[k] = true; S.naMsg[k] = cm.msg; } else if (manual) { delete S.skip[k]; delete S.naMsg[k]; }
      });
      msg("");
    } catch (e) {
      msg("Falha na leitura de " + esc(site) + ": " + esc(e.message) + " — nova tentativa em 15 s.", "err");
    } finally {
      S.running = false;
      schedule(EVERY, "wait");
    }
  }

  function names() {
    if (!window.PL_TOOL || !window.PL_TOOL.exportData || loadedSite().toUpperCase() !== S.site.toUpperCase()) return [];
    try { return window.PL_TOOL.exportData().cells || []; } catch (e) { return []; }
  }
  // newRead = leitura nova (calcula eventos e destaques); false = só reaplicou filtros
  function rebuild(newRead) {
    if (!S.resp) return renderAll();
    var m = C.build(S.resp, { names: names(), filters: S.filters });
    if (newRead) {
      S.changed = {};
      if (S.model) {
        S.prev = S.model;
        C.diff(S.prev, m).forEach(function (ev) { S.events.unshift({ at: S.lastAt, l: ev.l, t: ev.t }); });
        var lv = {};
        S.prev.hw.forEach(function (h) { lv["hw:" + h.key] = h.level; });
        ["LTE", "UMTS", "NR"].forEach(function (t) { S.prev.cells[t].forEach(function (c) { lv[t + ":" + c.id] = c.level; }); });
        m.hw.forEach(function (h) { var p = lv["hw:" + h.key]; if (p && p !== h.level) S.changed["hw:" + h.key] = 1; });
        ["LTE", "UMTS", "NR"].forEach(function (t) { m.cells[t].forEach(function (c) { var p = lv[t + ":" + c.id]; if (p && p !== c.level) S.changed[t + ":" + c.id] = 1; }); });
      } else S.events.unshift({ at: S.lastAt, l: m.verdict, t: "Primeira leitura de " + S.site + ": " + verdictTitle(m.verdict) });
      S.events = S.events.slice(0, 80);
    }
    S.model = m;
    renderAll();
  }

  // ---------------------------------------------------------------- desenho
  function verdictTitle(v) { return { ok: "Site OK — tudo no ar", warn: "Atenção no site", down: "Falha no site", na: "Sem dados" }[v] || v; }
  function led(l) { return '<span class="led ' + (l || "na") + '"></span>'; }
  function renderAll() {
    var m = S.model;
    renderVerdict(m); renderKpis(m); renderAlarms(m); renderHw(m); renderCells(m); renderEvents(); renderRaw(m); badge(m);
  }
  function badge(m) {
    var b = $("bdg-st"); if (!b) return;
    if (!m || m.verdict === "na") { b.textContent = ""; return; }
    var n = m.issues.filter(function (i) { return i.l !== "ok"; }).length;
    b.textContent = m.verdict === "ok" ? "OK" : (m.verdict === "down" ? "✖ " : "! ") + n;
    b.style.background = m.verdict === "ok" ? "" : m.verdict === "down" ? "#fdecea" : "#fff5e1";
    b.style.color = m.verdict === "ok" ? "" : m.verdict === "down" ? "#b42318" : "#8a4b00";
  }
  function renderVerdict(m) {
    if (!m) { $("ssVerdict").innerHTML = '<div class="ss-verdict"><div class="ss-vic">?</div><div><h2>' + (S.site ? esc(S.site) + " · aguardando a primeira leitura" : "Nenhum site escolhido") + "</h2><p>Os comandos rodam sozinhos ao abrir esta aba e a cada 15 s enquanto ela estiver aberta.</p></div></div>"; return; }
    var icon = { ok: "✓", warn: "!", down: "✖", na: "?" }[m.verdict];
    var iss = m.issues.slice(0, 7).map(function (i) { return "<li>" + led(i.l) + "<span>" + esc(i.t) + "</span></li>"; }).join("");
    if (m.issues.length > 7) iss += '<li class="muted">… e mais ' + (m.issues.length - 7) + "</li>";
    var sub = m.verdict === "ok" ? "Placas, rádios e células no ar e nenhum alarme crítico ou maior (fora os filtrados)." : m.verdict === "na" ? "Nenhuma tabela reconhecida nas respostas — veja as respostas brutas no fim da página." : "";
    $("ssVerdict").innerHTML = '<div class="ss-verdict ' + m.verdict + '"><div class="ss-vic">' + icon + "</div><div><h2>" + esc(S.site) + " · " + verdictTitle(m.verdict) + "</h2>" +
      (sub ? "<p>" + sub + "</p>" : "") + (iss ? '<ul class="ss-iss">' + iss + "</ul>" : "") + "</div></div>";
  }
  function kpi(target, label, c, unit) {
    var lvl = !c.total ? "na" : c.down ? "down" : c.warn ? "warn" : "ok";
    var up = c.ok, extra = [];
    if (c.down) extra.push('<span class="bad">' + c.down + " fora</span>");
    if (c.warn) extra.push('<span class="wr">' + c.warn + " atenção</span>");
    return '<div class="ss-k ' + lvl + '" data-scroll="' + target + '" title="Ir para a lista"><small>' + label + "</small><b>" + (c.total ? up + "<i>/" + c.total + "</i>" : "—") + "</b>" +
      (c.total ? (extra.join(" · ") || "<span>" + unit + "</span>") : "<span>sem dados / não se aplica</span>") + "</div>";
  }
  function renderKpis(m) {
    if (!m) { $("ssKpis").innerHTML = ""; return; }
    var s = m.sum, a = s.alm, al = a.critical ? "down" : a.major ? "warn" : "ok";
    $("ssKpis").innerHTML =
      kpi("ssHwSec", "Placas BBU", s.bbu, "todas OK") + kpi("ssHwSec", "Rádios RRU/AAU", s.rf, "todos OK") +
      kpi("ssCellSec", "Células 4G", s.LTE, "no ar") + kpi("ssCellSec", "Células 3G", s.UMTS, "no ar") + kpi("ssCellSec", "Células 5G", s.NR, "no ar") +
      '<div class="ss-k ' + (m.cmd.alm.st === "ok" ? al : "na") + '" data-scroll="ssAlmSec" title="Ir para os alarmes"><small>Alarmes ativos</small><b>' + a.total + "</b><span>" +
      (a.total ? [a.critical ? '<span class="bad">' + a.critical + " crít.</span>" : "", a.major ? '<span class="wr">' + a.major + " maior</span>" : "", a.minor ? a.minor + " menor" : "", a.warning ? a.warning + " aviso" : ""].filter(Boolean).join(" · ") : "nenhum") +
      (a.hidden ? " · " + a.hidden + " filtrado(s)" : "") + "</span></div>";
  }
  function renderAlarms(m) {
    var hd = '<div class="ss-h"><h3>Alarmes ativos</h3>' + (m ? '<span class="ss-cnt">' + m.sum.alm.total + "</span>" : "") + '<span class="sp"></span>' +
      (m && m.sum.alm.hidden ? '<label class="tg"><input type="checkbox" id="ssShowHid"' + (S.showHidden ? " checked" : "") + "> mostrar filtrados (" + m.sum.alm.hidden + ")</label>" : "") +
      '<button class="ghost sm" type="button" id="ssFltBtn">⚙ Filtros (' + S.filters.filter(function (f) { return f.on !== false && f.t; }).length + ")</button></div>";
    var flt = !S.filtersOpen ? "" : '<div class="ss-flt"><p>Alarmes que batem com um filtro ativo <b>não aparecem</b> na lista nem contam no veredito. Vale para todos os sites e fica salvo neste navegador.</p>' +
      S.filters.map(function (f, i) {
        return '<div class="fr" data-i="' + i + '"><input type="checkbox" data-k="on"' + (f.on !== false ? " checked" : "") + ' title="Ativo">' +
          '<select data-k="f"><option value="name"' + (f.f === "name" ? " selected" : "") + '>Nome contém</option><option value="id"' + (f.f === "id" ? " selected" : "") + '>ID do alarme =</option><option value="any"' + (f.f === "any" ? " selected" : "") + ">Qualquer campo contém</option></select>" +
          '<input type="text" data-k="t" value="' + esc(f.t) + '" placeholder="ex.: X2 · 29204 · SCTP"><button type="button" class="x" data-del="' + i + '" title="Remover">×</button></div>';
      }).join("") +
      '<div class="fr"><button class="ghost sm" type="button" id="ssFltAdd">+ Adicionar filtro</button><button class="ghost sm" type="button" id="ssFltDef">Restaurar padrão</button></div></div>';
    var body;
    if (!m) body = '<div class="ss-empty">Aguardando leitura…</div>';
    else if (m.cmd.alm.st !== "ok") body = '<div class="ss-empty">LST ALMAF ' + (m.cmd.alm.st === "na" ? "não suportado: " + esc(m.cmd.alm.msg) : m.cmd.alm.st === "err" ? "com erro: " + esc(m.cmd.alm.msg) : "não executado") + "</div>";
    else {
      var list = m.alarms.filter(function (a) { return S.showHidden || !a.hidden; });
      body = !list.length ? '<div class="ss-empty good">✓ Nenhum alarme ativo' + (m.sum.alm.hidden ? " (fora " + m.sum.alm.hidden + " filtrado" + (m.sum.alm.hidden > 1 ? "s" : "") + ")" : "") + "</div>"
        : '<div class="ss-alm">' + list.map(function (a, i) {
          return '<div class="al ' + a.sev + (a.hidden ? " hid" : "") + '"><span class="bar"></span><span class="sev ' + a.sev + '">' + SEVTXT[a.sev] + "</span>" +
            '<div style="min-width:0"><div class="nm" title="' + esc(a.name) + '">' + esc(a.name) + "<em>ID " + esc(a.id) + "</em></div>" +
            '<div class="lc" title="' + esc(a.loc + (a.extra ? "\n" + a.extra : "")) + '">' + esc(a.short || "—") + "</div></div>" +
            '<div class="tm"><div><b>' + shortT(a.time) + "</b>" + esc(age(a.time)) + "</div>" +
            (a.hidden ? "" : '<button type="button" class="hide" data-hide="' + i + '" title="Criar filtro para não mostrar mais este alarme (ID ' + esc(a.id) + ')">ocultar</button>') + "</div></div>";
        }).join("") + "</div>";
      S._list = list;
    }
    $("ssAlmSec").innerHTML = hd + flt + body;
  }
  function hwTile(h) {
    var src = h.src.brd || h.src.rru, sts = [];
    [h.src.brd, h.src.rru].forEach(function (x) { if (x) x.states.forEach(function (s) { if (sts.indexOf(s.v) < 0) sts.push(s.v); }); });
    var tip = [(h.rf ? "Rádio " : "Placa ") + (h.type || "") + " · " + h.key + (h.name ? " · " + h.name : "")].concat(
      [h.src.brd, h.src.rru].filter(Boolean).map(function (x) { return x.states.map(function (s) { return s.k + ": " + s.v; }).join("\n"); }), h.reasons,
      (h.alarms || []).map(function (a) { return "⚠ " + a.name + " (" + a.id + ")"; })).filter(Boolean).join("\n");
    var bad = sts.filter(function (v) { return C.classify(v) !== "ok"; });
    return '<div class="hb ' + h.level + (S.changed["hw:" + h.key] ? " chg" : "") + '" title="' + esc(tip) + '">' +
      (h.alarms && h.alarms.length ? '<span class="ab">' + h.alarms.length + "</span>" : "") +
      '<div class="r1"><span>' + (h.rf ? "SRN " + esc(h.srn) : "Slot " + esc(h.slot) + (h.srn !== "0" ? " · SRN " + esc(h.srn) : "")) + "</span>" + led(h.level) + "</div>" +
      '<div class="ty">' + esc(h.type || "?") + "</div>" +
      '<div class="st">' + esc(h.name || (bad.length ? bad.join(" · ") : (src ? LVTXT[h.level] : "—"))) + "</div>" +
      (h.name && bad.length ? '<div class="st" style="color:#9b1c13">' + esc(bad.join(" · ")) + "</div>" : "") + "</div>";
  }
  function cmdNote(m, keys) {
    return keys.map(function (k) {
      var c = m.cmd[k], cmd = C.CMDS.filter(function (x) { return x.key === k; })[0].cmd;
      return c.st === "ok" ? "" : '<div class="na-note">' + esc(cmd) + " — " + (c.st === "na" ? "não se aplica a este site (" + esc(c.msg) + ")" : c.st === "err" ? "erro: " + esc(c.msg) : "não executado") + "</div>";
    }).join("");
  }
  function renderHw(m) {
    var hd = '<div class="ss-h"><h3>Hardware</h3>' + (m ? '<span class="ss-cnt">' + m.hw.length + "</span>" : "") + '<span class="sp"></span><span class="muted" style="font-size:12px">passe o mouse para ver os estados</span></div>';
    if (!m) { $("ssHwSec").innerHTML = hd + '<div class="ss-empty">Aguardando leitura…</div>'; return; }
    var bbu = m.hw.filter(function (h) { return !h.rf; }), rf = m.hw.filter(function (h) { return h.rf; });
    $("ssHwSec").innerHTML = hd +
      '<div class="ss-sub">BBU · placas (' + bbu.length + ")</div>" + (bbu.length ? '<div class="hw">' + bbu.map(hwTile).join("") + "</div>" : '<div class="na-note">Nenhuma placa lida.</div>') +
      '<div class="ss-sub">Rádios · RRU / AAU (' + rf.length + ")</div>" + (rf.length ? '<div class="hw">' + rf.map(hwTile).join("") + "</div>" : '<div class="na-note">Nenhum rádio lido.</div>') +
      cmdNote(m, ["brd", "rru"]);
  }
  function cellTable(t, list) {
    var cols = t === "NR" ? "<th></th><th>ID</th><th>Nome</th><th>Banda</th><th>CU (NRCELL)</th><th>DU (NRDUCELL)</th>" : "<th></th><th>ID</th><th>Nome</th><th>Banda</th><th>Estado</th>";
    return '<table class="cl"><thead><tr>' + cols + "</tr></thead><tbody>" + list.map(function (c) {
      var stx = function (h) { return h ? h.states.map(function (s) { return '<span style="color:' + (s.l === "ok" ? "inherit" : s.l === "down" ? "#b42318" : "#8a4b00") + '">' + esc(s.v) + "</span>"; }).join(" · ") || "—" : '<span class="muted">—</span>'; };
      var why = c.level !== "ok" ? c.reasons.concat((c.alarms || []).map(function (a) { return "⚠ " + a.name; })) : (c.alarms || []).map(function (a) { return "⚠ " + a.name; });
      var st = t === "NR" ? "<td>" + stx(c.src.cu) + "</td><td>" + stx(c.src.du) + "</td>" : "<td>" + stx(c.src.cell || c.src.uloc) + "</td>";
      return '<tr class="' + (c.level === "ok" ? "" : c.level) + (S.changed[t + ":" + c.id] ? " chg" : "") + '"><td>' + led(c.level) + '</td><td class="id">' + esc(c.id) + "</td>" +
        '<td class="nm" title="' + esc(c.name) + '">' + esc(c.name || "—") + (c.nb ? ' <span class="bd">NB</span>' : "") + "</td>" +
        "<td>" + (c.band ? '<span class="bd">' + esc(c.band + (c.freq ? " · " + c.freq : "")) + "</span>" : "") + "</td>" + st + "</tr>" +
        (why.length ? '<tr class="' + (c.level === "ok" ? "" : c.level) + '"><td></td><td colspan="' + (t === "NR" ? 5 : 4) + '" class="why">' + esc(why.join(" · ")) + "</td></tr>" : "");
    }).join("") + "</tbody></table>";
  }
  function renderCells(m) {
    var hd = '<div class="ss-h"><h3>Células</h3><span class="sp"></span><span class="muted" style="font-size:12px">nomes e bandas vêm da leitura da aba 1, quando é o mesmo site</span></div>';
    if (!m) { $("ssCellSec").innerHTML = hd + '<div class="ss-empty">Aguardando leitura…</div>'; return; }
    var T = [["LTE", "4G · LTE / NB-IoT", "DSP CELL", ["cell"]], ["UMTS", "3G · UMTS", "DSP ULOCELL", ["uloc"]], ["NR", "5G · NR", "DSP NRCELL + DSP NRDUCELL", ["nrcell", "nrdu"]]];
    $("ssCellSec").innerHTML = hd + '<div class="ss-cells">' + T.map(function (x) {
      var list = m.cells[x[0]], c = m.sum[x[0]];
      if (!list.length && x[3].every(function (k) { return m.cmd[k].st !== "ok"; })) return '<div class="ct"><h4><span class="tech ' + x[0] + '">' + x[1] + "</span></h4>" + cmdNote(m, x[3]) + "</div>";
      return '<div class="ct"><h4><span class="tech ' + x[0] + '">' + x[1] + '</span><span class="muted" style="font-weight:500;font-size:12px">' + c.ok + " de " + c.total + " no ar · " + x[2] + "</span></h4>" +
        (list.length ? cellTable(x[0], list) : '<div class="na-note">Nenhuma célula.</div>') + cmdNote(m, x[3]) + "</div>";
    }).join("") + "</div>";
  }
  function renderEvents() {
    var hd = '<div class="ss-h"><h3>Eventos desta sessão</h3><span class="sp"></span><span class="muted" style="font-size:12px">o que mudou entre uma leitura e outra</span></div>';
    $("ssEvSec").innerHTML = hd + (S.events.length ? '<ul class="ev">' + S.events.map(function (e) {
      return "<li><time>" + hhmmss(e.at) + "</time>" + led(e.l) + "<span>" + esc(e.t) + "</span></li>";
    }).join("") + "</ul>" : '<div class="ss-empty">Nada mudou ainda.</div>');
  }
  function renderRaw(m) {
    var open = {}; [].forEach.call(pane.querySelectorAll("details.raw[open]"), function (d) { open[d.getAttribute("data-k")] = 1; });
    var hd = '<div class="ss-h"><h3>Comandos e respostas</h3><span class="sp"></span><span class="muted" style="font-size:12px">para conferir o que o MAE devolveu</span></div>';
    if (!m || !S.resp) { $("ssRawSec").innerHTML = hd + '<div class="ss-empty">' + C.CMDS.map(function (c) { return esc(c.cmd); }).join(" · ") + "</div>"; return; }
    $("ssRawSec").innerHTML = hd + C.CMDS.map(function (c) {
      var r = S.resp[c.cmd], st = m.cmd[c.key].st, lbl = { ok: "OK", na: "não se aplica", err: "erro", skip: "não executado" }[st];
      return '<details class="raw" data-k="' + c.key + '"' + (open[c.key] ? " open" : "") + "><summary><code>" + esc(c.cmd) + '</code><span class="pill ' + st + '">' + lbl + "</span>" +
        (r && r.cached ? '<span class="muted" style="font-size:11.5px">pulado nas atualizações automáticas</span>' : "") + "</summary><pre>" + esc(r ? r.resp : "") + "</pre></details>";
    }).join("");
  }

  // ---------------------------------------------------------------- eventos da tela
  $("ssNow").addEventListener("click", function () { refresh(true); });
  $("ssPause").addEventListener("click", function () {
    S.paused = !S.paused;
    try { localStorage.setItem(LS_P, S.paused ? "1" : "0"); } catch (e) {}
    if (S.paused) { S.nextAt = 0; paintClock(); } else refresh(false);
  });
  pane.addEventListener("click", function (e) {
    var el = e.target.closest("[data-scroll]");
    if (el) { var t = $(el.getAttribute("data-scroll")); if (t) t.scrollIntoView({ behavior: "smooth", block: "start" }); return; }
    if (e.target.id === "ssFltBtn") { S.filtersOpen = !S.filtersOpen; renderAlarms(S.model); return; }
    if (e.target.id === "ssFltAdd") { S.filters.push({ f: "name", t: "", on: true }); saveFilters(); renderAlarms(S.model); var ins = pane.querySelectorAll(".ss-flt input[type=text]"); if (ins.length) ins[ins.length - 1].focus(); return; }
    if (e.target.id === "ssFltDef") { if (!confirm("Voltar os filtros para o padrão (só X2)?")) return; S.filters = JSON.parse(JSON.stringify(C.DEFAULT_FILTERS)); saveFilters(); rebuild(false); return; }
    var d = e.target.getAttribute("data-del");
    if (d !== null) { S.filters.splice(+d, 1); saveFilters(); rebuild(false); return; }
    var h = e.target.getAttribute("data-hide");
    if (h !== null && S._list && S._list[+h]) {
      var a = S._list[+h];
      if (!confirm("Não mostrar mais o alarme \"" + a.name + "\" (ID " + a.id + ") em nenhum site?\n\nDá para desfazer em ⚙ Filtros.")) return;
      S.filters.push({ f: "id", t: a.id, on: true, nome: a.name }); saveFilters(); rebuild(false);
    }
  });
  pane.addEventListener("change", function (e) {
    if (e.target.id === "ssShowHid") { S.showHidden = e.target.checked; renderAlarms(S.model); return; }
    var fr = e.target.closest(".fr[data-i]"); if (!fr) return;
    var f = S.filters[+fr.getAttribute("data-i")], k = e.target.getAttribute("data-k"); if (!f || !k) return;
    f[k] = k === "on" ? e.target.checked : e.target.value.trim();
    saveFilters(); rebuild(false);
  });

  // ---------------------------------------------------------------- API
  window.SITE_STATUS = {
    onShow: function () { syncSite(); if (!S.paused) refresh(false); else paintClock(); },
    refresh: function () { return refresh(true); },
    _t: { S: S, rebuild: rebuild }
  };
  syncSite(); renderAll(); paintClock();
})();
