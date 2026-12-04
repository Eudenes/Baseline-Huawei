/* site_status_core.js — núcleo (sem DOM) da aba 2 · Status do site.
   Lê as respostas MML de LST ALMAF / DSP BRD / DSP CELL / DSP ULOCELL / DSP NRCELL / DSP NRDUCELL / DSP RRU
   e devolve um modelo pronto para a tela: hardware (BBU e rádios), células por tecnologia, alarmes
   (com filtros do usuário), veredito do site e diferenças entre duas leituras.
   Roda no navegador (window.SITE_STATUS_CORE) e no node (module.exports) para teste. */
(function (root) {
  "use strict";

  // Comandos da aba (ordem = ordem de execução). Para incluir outro, acrescente aqui e trate em build().
  var CMDS = [
    { key: "alm", cmd: "LST ALMAF:;" },
    { key: "brd", cmd: "DSP BRD:;" },
    { key: "rru", cmd: "DSP RRU:;" },
    { key: "cell", cmd: "DSP CELL:;" },
    { key: "uloc", cmd: "DSP ULOCELL:;" },
    { key: "nrcell", cmd: "DSP NRCELL:;" },
    { key: "nrdu", cmd: "DSP NRDUCELL:;" }
  ];

  // Filtro padrão: alarmes que não interessam na operação do dia a dia (o usuário edita na tela).
  var DEFAULT_FILTERS = [
    { f: "name", t: "X2", on: true }
  ];

  // ------------------------------------------------------------------ parser MML genérico
  function normalize(text) {
    return String(text || "").replace(/\r/g, "").replace(/<br\s*\/?>/gi, "\n").replace(/&amp;/g, "&")
      .replace(/ /g, " ").replace(/\t/g, "    ");
  }
  var FV_RE = /^\s*([A-Za-z][^=]*?)\s+=\s+(.*)$/;
  function isDash(l) { return /^\s*-{3,}\s*$/.test(l || ""); }
  function isStop(t) {
    return t.indexOf("(Number of results") === 0 || t.indexOf("---") === 0 || t.indexOf("+++") === 0 ||
      t.indexOf("To be continued") === 0 || t.indexOf("%%") === 0 || t.indexOf("RETCODE") === 0 || /^\d+ reports? in total/.test(t);
  }
  function isTitleAt(lines, i) {
    var t = (lines[i] || "").trim();
    return !!t && !isStop(t) && !FV_RE.test(lines[i]) && isDash(lines[i + 1]);
  }
  function clean(v) { v = String(v == null ? "" : v).trim(); return v.toUpperCase() === "NULL" ? "" : v; }

  // colunas pelo início de cada nome no cabeçalho (o MML alinha os valores à esquerda na mesma posição)
  function colStarts(h) {
    var s = [], re = /\S+(?: \S+)*/g, m;
    while ((m = re.exec(h))) s.push({ at: m.index, name: m[0] });
    return s;
  }
  function sliceRow(line, cols) {
    var okPos = cols.every(function (c, i) { return i === 0 || c.at >= line.length || line.charAt(c.at - 1) === " "; });
    var row = {};
    if (okPos) {
      cols.forEach(function (c, i) {
        var end = i + 1 < cols.length ? cols[i + 1].at : line.length;
        row[c.name] = clean(line.substring(c.at, end));
      });
      return row;
    }
    var parts = line.trim().split(/\s{2,}/);
    cols.forEach(function (c, i) { row[c.name] = clean(parts[i]); });
    return row;
  }

  // Todas as tabelas de um texto: [{ title, rows:[{campo:valor}] }] (mesmo título em várias partes = uma tabela)
  function parseTables(text) {
    var lines = normalize(text).split("\n"), out = [], byTitle = {};
    function tbl(title) { if (!byTitle[title]) { byTitle[title] = { title: title, rows: [] }; out.push(byTitle[title]); } return byTitle[title]; }
    for (var i = 0; i < lines.length; i++) {
      if (!isTitleAt(lines, i)) continue;
      var T = tbl(lines[i].trim()), j = i + 2;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j >= lines.length) break;
      if (FV_RE.test(lines[j])) {                       // formato vertical "Campo = valor" (1 ou mais registros)
        var cur = null, gap = false;
        for (; j < lines.length; j++) {
          var t = lines[j].trim();
          if (!t) { gap = true; continue; }
          if (isStop(t) || isTitleAt(lines, j)) break;
          var m = lines[j].match(FV_RE);
          if (!m) continue;
          var k = m[1].trim();
          if (!cur || cur[k] !== undefined || (gap && Object.keys(cur).length > 1)) { cur = {}; T.rows.push(cur); }
          cur[k] = clean(m[2]); gap = false;
        }
      } else {                                           // formato em colunas
        var cols = colStarts(lines[j]);
        if (cols.length < 2) continue;
        for (j = j + 1; j < lines.length; j++) {
          var tt = lines[j].trim();
          if (!tt || isStop(tt) || isTitleAt(lines, j)) break;
          T.rows.push(sliceRow(lines[j], cols));
        }
      }
      i = j - 1;
    }
    return out.filter(function (t) { return t.rows.length; });
  }
  function allRows(text) { return parseTables(text).reduce(function (a, t) { return a.concat(t.rows); }, []); }

  function retInfo(resp) {
    var m = String(resp || "").match(/RETCODE\s*=\s*(-?\d+)\s*([^\n\r]*)/);
    return m ? { code: parseInt(m[1], 10), text: m[2].trim() } : null;
  }

  // ------------------------------------------------------------------ campos por padrão de nome
  function lk(k) { return String(k).toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(); }
  function field(row, re) { for (var k in row) if (re.test(lk(k))) return row[k]; return undefined; }
  function fieldKeys(row, re) { return Object.keys(row).filter(function (k) { return re.test(lk(k)); }); }

  var RE_PRIMARY = /(operational state|operation state|operation status|availability status|available status|instance state|available state|local cell status|^cell state$|^cell status$|running state|working state|^state$|^status$)/;
  var RE_ADMIN = /administrat/;
  var RE_ALARMST = /^alarm status$/;
  var RE_REASON = /(reason|cause)/;

  // classifica um valor de estado: ok | warn | down | ""
  function classify(v) {
    var s = " " + String(v || "").toLowerCase().replace(/[_-]+/g, " ") + " ";
    if (!s.trim()) return "";
    if (/\b(unblock(ed)?|unlock(ed)?)\b/.test(s)) return "ok";
    if (/\b(disabled?|unavailable|not available|failed|failure|faulty|fault|offline|off line|not installed|uninstall(ed)?|deactivated?|inactive|abnormal|out of service|not exist|nonexistent|missing|down|power off)\b/.test(s)) return "down";
    if (/\b(block(ed)?|lock(ed)?|degraded|dependency|power sav\w*|shut ?down|shutting|testing|test|initiali[sz]\w*|starting|loading|unknown|partial\w*|commissioning)\b/.test(s)) return "warn";
    if (/\b(enabled?|normal|available|activated?|active|online|on line|in service|ok|up|setup|running|working|connected|none)\b/.test(s)) return "ok";
    return "warn";
  }
  var RANK = { ok: 0, na: 0, warn: 1, down: 2 };
  function worst(a, b) { if (!a || a === "na") return b || a; if (!b || b === "na") return a; return RANK[b] > RANK[a] ? b : a; }

  // saúde de uma linha: { level, states:[{k,v,l}], blocked, alarm, reason }
  function health(row) {
    var h = { level: "na", states: [], blocked: false, alarm: false, reason: "" };
    fieldKeys(row, RE_PRIMARY).forEach(function (k) {
      if (RE_REASON.test(lk(k)) || RE_ADMIN.test(lk(k)) || RE_ALARMST.test(lk(k))) return;
      var v = row[k]; if (!v) return;
      var l = classify(v); h.states.push({ k: k, v: v, l: l }); h.level = worst(h.level, l);
    });
    fieldKeys(row, RE_ADMIN).forEach(function (k) {
      var v = row[k]; if (!v) return;
      if (classify(v) === "warn" || classify(v) === "down") { h.blocked = true; h.states.push({ k: k, v: v, l: "warn" }); h.level = worst(h.level === "na" ? "ok" : h.level, "warn"); }
    });
    fieldKeys(row, RE_ALARMST).forEach(function (k) {
      var v = row[k]; if (!v) return;
      var l = classify(v); if (l !== "ok") { h.alarm = true; h.states.push({ k: k, v: v, l: "warn" }); h.level = worst(h.level === "na" ? "ok" : h.level, "warn"); }
    });
    var rs = fieldKeys(row, RE_REASON).map(function (k) { return row[k]; }).filter(Boolean);
    h.reason = rs.join(" · ");
    return h;
  }

  // ------------------------------------------------------------------ hardware
  function hwKey(cab, srn, slot) { return [cab, srn, slot].map(function (x) { return String(x == null ? "" : x).trim(); }).join("/"); }
  function hwFrom(rows, src, map) {
    rows.forEach(function (r) {
      var cab = field(r, /^cabinet no$/), srn = field(r, /^subrack no$/), slot = field(r, /^slot no$/);
      if (srn === undefined && slot === undefined) return;
      var k = hwKey(cab || "0", srn, slot || "0"), h = health(r);
      var o = map[k] || (map[k] = { key: k, cab: cab || "0", srn: srn || "", slot: slot || "0", type: "", name: "", src: {}, level: "na", reasons: [] });
      var type = field(r, /^(board type|config type|rru type|rf unit type|type|board name)$/);
      if (type && (!o.type || src === "brd")) o.type = type;
      var nm = field(r, /^(rru name|board name|name)$/); if (nm && !o.name) o.name = nm;
      o.src[src] = h; o.level = worst(o.level, h.level);
      if (h.blocked) o.blocked = true;
      if (h.reason && h.level !== "ok") o.reasons.push(h.reason);
      o.rf = (parseInt(o.srn, 10) >= 60) || src === "rru";
    });
  }

  // ------------------------------------------------------------------ células
  function cellsFrom(rows, idRe, map, src, tech) {
    rows.forEach(function (r) {
      var id = field(r, idRe); if (id === undefined || id === "") return;
      var o = map[id] || (map[id] = { id: String(id), tech: tech, name: "", src: {}, level: "na", reasons: [], band: "" });
      var nm = field(r, /^(cell name|nr du cell name|nr cell name|local cell name)$/); if (nm && !o.name) o.name = nm;
      var h = health(r); o.src[src] = h; o.level = worst(o.level, h.level);
      if (h.blocked) o.blocked = true;
      if (h.reason && h.level !== "ok") o.reasons.push(h.reason);
    });
  }
  function sortById(a, b) { var x = parseInt(a.id, 10), y = parseInt(b.id, 10); return (isNaN(x) || isNaN(y)) ? String(a.id).localeCompare(String(b.id)) : x - y; }

  // ------------------------------------------------------------------ alarmes
  var SEV = { critical: 1, major: 2, minor: 3, warning: 4 };
  function sevOf(v) {
    var s = String(v || "").toLowerCase();
    if (/crit|cr[ií]tic/.test(s)) return "critical";
    if (/major|maior|princip/.test(s)) return "major";
    if (/minor|menor/.test(s)) return "minor";
    if (/warn|aviso|advert/.test(s)) return "warning";
    return "warning";
  }
  function parseLoc(s) {
    var o = {};
    String(s || "").split(/,\s*/).forEach(function (p) { var i = p.indexOf("="); if (i > 0) o[p.slice(0, i).trim()] = p.slice(i + 1).trim(); });
    return o;
  }
  function locShort(loc) {
    var L = parseLoc(loc), get = function (re) { for (var k in L) if (re.test(lk(k))) return L[k]; return undefined; };
    var parts = [], cab = get(/^cabinet no$/), srn = get(/^subrack no$/), slot = get(/^slot no$/);
    if (srn !== undefined) parts.push((parseInt(srn, 10) >= 60 ? "RRU " : "Slot ") + hwKey(cab || 0, srn, slot || 0));
    var bt = get(/^board type$/); if (bt) parts.push(bt);
    var c = get(/^(local cell id|nr du cell id|nr cell id|cell id)$/); if (c !== undefined) parts.push("Célula " + c);
    var cn = get(/^cell name$/); if (cn) parts.push(cn);
    var port = get(/port no$/); if (port !== undefined) parts.push("Porta " + port);
    return parts.length ? parts.join(" · ") : String(loc || "").slice(0, 90);
  }
  function locKeys(loc) {
    var L = parseLoc(loc), get = function (re) { for (var k in L) if (re.test(lk(k))) return L[k]; return undefined; };
    var srn = get(/^subrack no$/), cell = get(/^(local cell id|nr du cell id|nr cell id)$/);
    return { hw: srn !== undefined ? hwKey(get(/^cabinet no$/) || 0, srn, get(/^slot no$/) || 0) : "", cell: cell !== undefined ? String(cell) : "" };
  }
  function alarmsFrom(rows) {
    return rows.map(function (r) {
      var name = field(r, /^(alarm name|name)$/) || "", id = field(r, /^alarm id$/) || "";
      if (!name && !id) return null;
      var loc = field(r, /^location (info|information)$|^location$/) || "";
      var a = {
        serial: field(r, /serial/) || "", id: String(id), name: name,
        sev: sevOf(field(r, /severity|alarm level|^level$/)),
        time: field(r, /(raised time|occurrence time|occur time|alarm time|^time$)/) || "",
        loc: loc, short: locShort(loc), keys: locKeys(loc),
        type: field(r, /^(alarm type|event type|type)$/) || "",
        extra: field(r, /(additional|special) info/) || ""
      };
      a.uid = a.serial || [a.id, a.loc, a.time].join("|");
      return a;
    }).filter(Boolean).sort(function (x, y) { return (SEV[x.sev] - SEV[y.sev]) || String(y.time).localeCompare(String(x.time)); });
  }
  function ruleHit(rule, a) {
    if (!rule || rule.on === false || !String(rule.t || "").trim()) return false;
    var t = String(rule.t).trim().toLowerCase();
    if (rule.f === "id") return String(a.id).trim() === t;
    if (rule.f === "any") return (a.name + " " + a.id + " " + a.loc).toLowerCase().indexOf(t) >= 0;
    return String(a.name).toLowerCase().indexOf(t) >= 0;
  }
  function applyFilters(alarms, rules) {
    alarms.forEach(function (a) { a.hidden = (rules || []).some(function (r) { return ruleHit(r, a); }); });
    return alarms;
  }

  // ------------------------------------------------------------------ modelo completo
  // resp: { "DSP BRD:;": {ok, resp}, … }   opts: { names: [{tech, localCellId, cellName, band, freq}], filters: [...] }
  function build(resp, opts) {
    opts = opts || {};
    var cmd = {};
    CMDS.forEach(function (c) {
      var r = resp[c.cmd];
      if (!r) { cmd[c.key] = { st: "skip" }; return; }
      var ri = retInfo(r.resp);
      if (ri && ri.code !== 0) cmd[c.key] = { st: "na", msg: ri.text || ("RETCODE = " + ri.code) };
      else if (!ri) cmd[c.key] = { st: "err", msg: (String(r.resp || "").trim().split("\n").pop() || "sem resposta").slice(0, 160) };
      else cmd[c.key] = { st: "ok", rows: allRows(r.resp) };
    });
    var rows = function (k) { return cmd[k].st === "ok" ? cmd[k].rows : []; };

    var hw = {}; hwFrom(rows("brd"), "brd", hw); hwFrom(rows("rru"), "rru", hw);
    var hwl = Object.keys(hw).map(function (k) { return hw[k]; }).sort(function (a, b) {
      return (+a.cab - +b.cab) || (+a.srn - +b.srn) || (+a.slot - +b.slot);
    });

    var lte = {}, umts = {}, nr = {};
    cellsFrom(rows("cell"), /^local cell id$/, lte, "cell", "LTE");
    cellsFrom(rows("uloc"), /^local cell id$/, umts, "uloc", "UMTS");
    cellsFrom(rows("nrcell"), /^(nr cell id|cell id)$/, nr, "cu", "NR");
    cellsFrom(rows("nrdu"), /^(nr du cell id|cell id)$/, nr, "du", "NR");
    var names = {};
    (opts.names || []).forEach(function (c) {
      var t = c.tech === "NR" ? "NR" : (c.tech === "UMTS" ? "UMTS" : "LTE");
      names[t + ":" + c.localCellId] = c;
    });
    function enrich(map, t) {
      return Object.keys(map).map(function (k) {
        var c = map[k], n = names[t + ":" + c.id];
        if (n) { if (!c.name) c.name = n.cellName || ""; c.band = n.band || ""; c.freq = n.freq || ""; if (n.tech === "NB-IoT") c.nb = true; }
        return c;
      }).sort(sortById);
    }
    var cells = { LTE: enrich(lte, "LTE"), UMTS: enrich(umts, "UMTS"), NR: enrich(nr, "NR") };

    var alarms = applyFilters(alarmsFrom(rows("alm")), opts.filters || DEFAULT_FILTERS);
    var vis = alarms.filter(function (a) { return !a.hidden; });
    vis.forEach(function (a) {                          // alarme visível marca a placa/célula correspondente
      if (a.keys.hw && hw[a.keys.hw]) (hw[a.keys.hw].alarms = hw[a.keys.hw].alarms || []).push(a);
      if (a.keys.cell) ["LTE", "UMTS", "NR"].forEach(function (t) { cells[t].forEach(function (c) { if (c.id === a.keys.cell) (c.alarms = c.alarms || []).push(a); }); });
    });

    // ---- resumo e veredito
    function cnt(list) { var o = { ok: 0, warn: 0, down: 0, na: 0, total: list.length }; list.forEach(function (x) { o[x.level || "na"]++; }); return o; }
    var sum = {
      bbu: cnt(hwl.filter(function (h) { return !h.rf; })), rf: cnt(hwl.filter(function (h) { return h.rf; })),
      LTE: cnt(cells.LTE), UMTS: cnt(cells.UMTS), NR: cnt(cells.NR),
      alm: { critical: 0, major: 0, minor: 0, warning: 0, total: vis.length, hidden: alarms.length - vis.length }
    };
    vis.forEach(function (a) { sum.alm[a.sev]++; });
    var issues = [], TN = { LTE: "4G", UMTS: "3G", NR: "5G" };
    hwl.forEach(function (h) {
      if (h.level !== "down" && h.level !== "warn") return;
      var st = (h.src.brd || h.src.rru || { states: [] }).states.filter(function (s) { return s.l !== "ok"; }).map(function (s) { return s.v; });
      issues.push({ l: h.level, t: (h.rf ? "Rádio " : "Placa ") + (h.type || "") + " (" + h.key + ")" + (h.name ? " " + h.name : "") + ": " + (st.join(" · ") || h.level) });
    });
    ["LTE", "UMTS", "NR"].forEach(function (t) {
      var d = cells[t].filter(function (c) { return c.level === "down"; }), w = cells[t].filter(function (c) { return c.level === "warn"; });
      if (d.length) issues.push({ l: "down", t: d.length + " célula(s) " + TN[t] + " fora do ar: " + d.map(function (c) { return c.id + (c.name ? " " + c.name : ""); }).slice(0, 6).join(", ") + (d.length > 6 ? "…" : "") });
      if (w.length) issues.push({ l: "warn", t: w.length + " célula(s) " + TN[t] + " com atenção (bloqueada/degradada): " + w.map(function (c) { return c.id; }).slice(0, 8).join(", ") });
    });
    if (sum.alm.critical) issues.push({ l: "down", t: sum.alm.critical + " alarme(s) crítico(s)" });
    if (sum.alm.major) issues.push({ l: "warn", t: sum.alm.major + " alarme(s) maior(es)" });
    var verdict = "ok";
    issues.forEach(function (i) { verdict = worst(verdict, i.l); });
    var anyData = hwl.length || cells.LTE.length || cells.UMTS.length || cells.NR.length || cmd.alm.st === "ok";
    if (!anyData) verdict = "na";
    issues.sort(function (a, b) { return RANK[b.l] - RANK[a.l]; });

    return { cmd: cmd, hw: hwl, cells: cells, alarms: alarms, sum: sum, issues: issues, verdict: verdict };
  }

  // ------------------------------------------------------------------ diferenças entre duas leituras
  var TNAME = { LTE: "Célula 4G", UMTS: "Célula 3G", NR: "Célula 5G" };
  var LV = { ok: "OK", warn: "ATENÇÃO", down: "FORA", na: "—" };
  function diff(prev, cur) {
    if (!prev || !cur) return [];
    var ev = [];
    function mapOf(list, kf) { var o = {}; list.forEach(function (x) { o[kf(x)] = x; }); return o; }
    var ph = mapOf(prev.hw, function (h) { return h.key; });
    cur.hw.forEach(function (h) {
      var p = ph[h.key], lbl = (h.rf ? "Rádio " : "Placa ") + (h.type || "") + " " + h.key;
      if (!p) ev.push({ l: h.level, t: lbl + " apareceu (" + LV[h.level] + ")" });
      else if (p.level !== h.level) ev.push({ l: h.level, t: lbl + ": " + LV[p.level] + " → " + LV[h.level] });
    });
    ["LTE", "UMTS", "NR"].forEach(function (t) {
      var pc = mapOf(prev.cells[t], function (c) { return c.id; });
      cur.cells[t].forEach(function (c) {
        var p = pc[c.id]; if (!p || p.level === c.level) return;
        ev.push({ l: c.level, t: TNAME[t] + " " + c.id + (c.name ? " " + c.name : "") + ": " + LV[p.level] + " → " + LV[c.level] });
      });
    });
    var pa = mapOf(prev.alarms, function (a) { return a.uid; }), ca = mapOf(cur.alarms, function (a) { return a.uid; });
    cur.alarms.forEach(function (a) { if (!a.hidden && !pa[a.uid]) ev.push({ l: a.sev === "critical" ? "down" : "warn", t: "Novo alarme: " + a.name + " (" + a.id + ") " + a.short }); });
    prev.alarms.forEach(function (a) { if (!a.hidden && !ca[a.uid]) ev.push({ l: "ok", t: "Alarme limpo: " + a.name + " (" + a.id + ") " + a.short }); });
    return ev;
  }

  var API = {
    CMDS: CMDS, DEFAULT_FILTERS: DEFAULT_FILTERS,
    parseTables: parseTables, classify: classify, health: health, build: build, diff: diff,
    applyFilters: applyFilters, ruleHit: ruleHit, locShort: locShort, retInfo: retInfo
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else root.SITE_STATUS_CORE = API;
})(typeof window !== "undefined" ? window : this);
