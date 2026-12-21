/* site_status_core.js — núcleo (sem DOM) da aba 2 · Status do site.
   Lê as respostas MML e devolve o modelo da tela:
   · hardware  — DSP BRD (Cab/Sub/Slot, Config Type, Availability Status, Alarm Status) + nome do LST RRU + DSP RRU;
   · células   — DSP CELL (4G), DSP ULOCELL + frequência do LST ULOCELL (3G), DSP NRDUCELL/DSP NRCELL + nome do LST NRDUCELL (5G);
   · alarmes   — LST ALMAF (cabeçalho "ALARM <CSN> <tipo> <severidade> <domínio> <ID> <categoria>" + campos),
                 com os filtros do usuário (o que não importa não aparece nem conta);
   · veredito do site e diferenças entre duas leituras.
   Roda no navegador (window.SITE_STATUS_CORE) e no node (module.exports) para teste. */
(function (root) {
  "use strict";

  // live = roda a cada atualização · cfg = configuração (nomes): roda na 1ª leitura do site e no "Atualizar agora"
  var CMDS = [
    { key: "alm", cmd: "LST ALMAF:;" },
    { key: "brd", cmd: "DSP BRD:;" },
    { key: "rru", cmd: "DSP RRU:;" },
    { key: "cell", cmd: "DSP CELL:;" },
    { key: "uloc", cmd: "DSP ULOCELL:;" },
    { key: "nrcell", cmd: "DSP NRCELL:;" },
    { key: "nrdu", cmd: "DSP NRDUCELL:;" },
    { key: "lrru", cmd: "LST RRU:;", cfg: true },
    { key: "luloc", cmd: "LST ULOCELL:MODE=ALLLOCALCELL;", cfg: true },
    { key: "uecnt", cmd: "DSP CELLUECNT:;" },
    { key: "nrue", cmd: "DSP NRCELLUENUMBER:;" },
    { key: "vswr", cmd: "DSP VSWR:;" },
    { key: "clk", cmd: "DSP CLKSTAT:SRN=0,SN=7;", dyn: true }, // sempre com a placa: padrão UMPT no slot 7; a tela troca pelo slot achado no DSP BRD
    { key: "gnss", cmd: "DSP GNSS:;" },
    { key: "ret", cmd: "DSP RET:;" },
    { key: "retsub", cmd: "DSP RETSUBUNIT:;" },
    { key: "lnrdu", cmd: "LST NRDUCELL:;", cfg: true },
    { key: "almport", cmd: "LST ALMPORT:CT=ALL;", cfg: true },
    { key: "lic", cmd: "LST LICENSECTRL:FUNCTIONTYPE=eNodeB;" }, // licença de emergência (Emergency Switch State)
    { key: "d2l", cmd: "CHK DATA2LIC:;", cfg: true } // configuração × licença (Check Result + itens acima do licenciado)
  ];

  // Filtro padrão: tudo que fala de X2 (X2 Interface Fault, gNodeB X2 Interface Fault, SCTP com Service Type=X2-AP).
  var DEFAULT_FILTERS = [{ f: "any", t: "X2", on: true }];

  // Alarmes externos (porta de alarme da UPEU/EMUA…): o LST ALMAF mostra só "Extend Alarm" com o ID da porta
  // (o LST ALMPORT diz qual ID cada porta usa). Nome padrão da operação para cada ID:
  var EXT_ALARMS = {
    65201: "PORTA ABERTA",
    65202: "FALHA DE AC",
    65203: "BATERIA EM DESCARGA",
    65204: "FALHA DE RETIFICADOR",
    65205: "SENSOR DE FUMAÇA",
    65206: "TEMPERATURA ALTA",
    65207: "EXAUSTOR 1",
    65208: "DISJUNTOR CONSUMIDOR",
    65209: "DISJUNTOR GERAL",
    65210: "FALHA NA FONTE CC",
    65211: "BATERIA LITIO DESLIGADA",
    65212: "BATERIA LITIO DESCARREGADA",
    65213: "FALHA AR CONDICIONADO 01",
    65214: "FALHA AR CONDICIONADO 02",
    65215: "FALHA DE AC EM CONCENTRADOR",
    65216: "FALHA DE AC EM CONCENTRADOR LVD",
    65217: "FALHA DA BATERIA DE LITIO",
    65218: "COMBUSTIVEL BAIXO GMG",
    65219: "FALHA AR CONDICIONADO 01 # CENTRAL CANOAS TX",
    65220: "FALHA AR CONDICIONADO 02 # CENTRAL CANOAS TX",
    65221: "FALHA DE AC # REPETIDOR MW CKGMW01",
    65222: "FALHA DE AC NA FCC",
    65223: "FALHA COMUNICAÇÃO BATERIA LITIO",
    65224: "COMBUSTIVEL BAIXO GMG",
    65225: "FUSIVEL CC ROMPIDO",
    65226: "GMG EM FUNCIONAMENTO",
    65227: "FALHA NO GMG",
    65228: "GMG PORTA ABERTA",
    65229: "FALHA NO AR CONDICIONADO 1",
    65230: "FALHA NO AR CONDICIONADO 2",
    65231: "DEFEITO OU BLOQUEIO NO SISTEMA DE INCENDIO",
    65232: "Falha no PLC"
  };
  var VSWR_LIMIT = 1.5; // limiar padrão quando o LST RRU não traz o "VSWR alarm threshold(0.1)"

  // ------------------------------------------------------------------ parser MML genérico (tabelas com título)
  function normalize(text) {
    return String(text || "")
      .replace(/\r/g, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/&amp;/g, "&")
      .replace(/ /g, " ")
      .replace(/\t/g, "    ");
  }
  var FV_RE = /^\s*([A-Za-z][^=]*?)\s+=\s+(.*)$/;
  function isDash(l) {
    return /^\s*-{3,}\s*$/.test(l || "");
  }
  // linha que encerra a tabela de uma resposta MML (rodapé, próximo relatório, eco, RETCODE…)
  function isStop(t) {
    return (
      t.indexOf("(Number of results") === 0 ||
      t.indexOf("---") === 0 ||
      t.indexOf("+++") === 0 ||
      t.indexOf("To be continued") === 0 ||
      t.indexOf("%%") === 0 ||
      t.indexOf("RETCODE") === 0 ||
      /^\d+ reports? in total/.test(t)
    );
  }
  function isTitleAt(lines, i) {
    var t = (lines[i] || "").trim();
    return !!t && !isStop(t) && !FV_RE.test(lines[i]) && isDash(lines[i + 1]);
  }
  function clean(v) {
    v = String(v == null ? "" : v).trim();
    return v.toUpperCase() === "NULL" ? "" : v;
  }
  // posição de início de cada coluna no cabeçalho da tabela MML (colunas separadas por 2+ espaços)
  function colStarts(h) {
    var s = [],
      re = /\S+(?: \S+)*/g,
      m;
    while ((m = re.exec(h))) s.push({ at: m.index, name: m[0] });
    return s;
  }
  // recorta uma linha de dados pelas posições das colunas; se não alinhar, divide por 2+ espaços
  function sliceRow(line, cols) {
    var okPos = cols.every(function (c, i) {
      return i === 0 || c.at >= line.length || line.charAt(c.at - 1) === " ";
    });
    var row = {};
    if (okPos) {
      cols.forEach(function (c, i) {
        row[c.name] = clean(line.substring(c.at, i + 1 < cols.length ? cols[i + 1].at : line.length));
      });
      return row;
    }
    var parts = line.trim().split(/\s{2,}/);
    cols.forEach(function (c, i) {
      row[c.name] = clean(parts[i]);
    });
    return row;
  }
  // Todas as tabelas de um texto (partes "To be continued" com o mesmo título viram uma tabela só)
  function parseTables(text) {
    var lines = normalize(text).split("\n"),
      out = [],
      byTitle = {};
    // tabela da resposta com esse título (cria se ainda não existir)
    function tbl(title) {
      if (!byTitle[title]) {
        byTitle[title] = { title: title, rows: [] };
        out.push(byTitle[title]);
      }
      return byTitle[title];
    }
    for (var i = 0; i < lines.length; i++) {
      if (!isTitleAt(lines, i)) continue;
      var T = tbl(lines[i].trim()),
        j = i + 2;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j >= lines.length) break;
      if (FV_RE.test(lines[j])) {
        // vertical "Campo = valor"
        var cur = null,
          gap = false;
        for (; j < lines.length; j++) {
          var t = lines[j].trim();
          if (!t) {
            gap = true;
            continue;
          }
          if (isStop(t) || isTitleAt(lines, j)) break;
          var m = lines[j].match(FV_RE);
          if (!m) continue;
          var k = m[1].trim();
          if (!cur || cur[k] !== undefined || (gap && Object.keys(cur).length > 1)) {
            cur = {};
            T.rows.push(cur);
          }
          cur[k] = clean(m[2]);
          gap = false;
        }
      } else {
        // colunas (o MAE põe uma linha em branco depois do cabeçalho)
        var cols = colStarts(lines[j]);
        if (cols.length < 2) continue;
        for (j = j + 1; j < lines.length && !lines[j].trim(); j++) {}
        for (; j < lines.length; j++) {
          var tt = lines[j].trim();
          if (!tt || isStop(tt) || isTitleAt(lines, j)) break;
          T.rows.push(sliceRow(lines[j], cols));
        }
      }
      i = j - 1;
    }
    return out.filter(function (t) {
      return t.rows.length;
    });
  }
  function allRows(text) {
    return parseTables(text).reduce(function (a, t) {
      return a.concat(t.rows);
    }, []);
  }
  function retInfo(resp) {
    var m = String(resp || "").match(/RETCODE\s*=\s*(-?\d+)\s*([^\n\r]*)/);
    return m ? { code: parseInt(m[1], 10), text: m[2].trim() } : null;
  }

  // ------------------------------------------------------------------ campos e estados
  function lk(k) {
    return String(k)
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }
  function field(row, re) {
    for (var k in row) if (re.test(lk(k))) return row[k];
    return undefined;
  }

  // ok | warn | down | ""
  function classify(v) {
    var s =
      " " +
      String(v || "")
        .toLowerCase()
        .replace(/[_-]+/g, " ") +
      " ";
    if (!s.trim()) return "";
    if (/\b(unblock(ed)?|unlock(ed)?)\b/.test(s)) return "ok";
    if (
      /\b(disabled?|unavailable|not available|failed|failure|faulty|fault|offline|off line|not installed|uninstall(ed)?|deactivated?|inactive|abnormal|out of service|not exist|nonexistent|missing|down|power off|communication lost|lost|critical)\b/.test(
        s
      )
    )
      return "down";
    if (
      /\b(block(ed)?|lock(ed)?|degraded|dependency|power sav\w*|shut ?down|shutting|testing|test|initiali[sz]\w*|starting|loading|unknown|partial\w*|commissioning|major|minor|warning)\b/.test(
        s
      )
    )
      return "warn";
    if (/\b(enabled?|normal|available|activated?|active|online|on line|in service|ok|up|setup|running|working|connected|none)\b/.test(s))
      return "ok";
    return "warn";
  }
  var RANK = { ok: 0, na: 0, warn: 1, down: 2 };
  function worst(a, b) {
    if (!a || a === "na") return b || a;
    if (!b || b === "na") return a;
    return RANK[b] > RANK[a] ? b : a;
  }
  function st(v) {
    return { v: v || "", l: classify(v) || "na" };
  }

  // ------------------------------------------------------------------ hardware
  function hwKey(cab, srn, slot) {
    return [cab, srn, slot]
      .map(function (x) {
        return String(x == null || x === "" ? "0" : x).trim();
      })
      .join("/");
  }
  function rowKey(r) {
    var srn = field(r, /^subrack no$/);
    if (srn === undefined) return null;
    return hwKey(field(r, /^cabinet no$/), srn, field(r, /^slot no$/));
  }
  // junta DSP BRD (placas), DSP RRU (estado das RRUs) e LST RRU (nome) numa lista de hardware por Cab/Sub/Slot
  function buildHw(brd, rru, lrru) {
    var map = {},
      list = [];
    function get(r) {
      var k = rowKey(r);
      if (!k) return null;
      if (!map[k]) {
        var p = k.split("/");
        map[k] = {
          key: k,
          cab: p[0],
          srn: p[1],
          slot: p[2],
          type: "",
          name: "",
          avail: st(""),
          alarm: st(""),
          op: st(""),
          admin: "",
          rruSt: [],
          level: "na",
          rf: false
        };
        list.push(map[k]);
      }
      return map[k];
    }
    brd.forEach(function (r) {
      var h = get(r);
      if (!h) return;
      h.type = field(r, /^(config type|board type)$/) || h.type;
      h.avail = st(field(r, /^availability status$/));
      h.alarm = st(field(r, /^alarm status$/));
      h.op = st(field(r, /^operational state$/));
      h.admin = field(r, /^administrative state$/) || "";
      h.inBrd = true;
    });
    lrru.forEach(function (r) {
      var h = get(r);
      if (!h) return;
      h.name = field(r, /^rru name$/) || h.name;
      h.rf = true;
      if (!h.type) h.type = field(r, /^rru type$/) || "";
      h.mode = field(r, /^rf unit working mode$/) || "";
    });
    rru.forEach(function (r) {
      var h = get(r);
      if (!h) return;
      h.rf = true;
      Object.keys(r).forEach(function (k) {
        var n = lk(k);
        if (/(operational state|availability status|running state|^state$|^status$)/.test(n) && r[k])
          h.rruSt.push({ k: k, v: r[k], l: classify(r[k]) || "na" });
      });
      if (!h.name) h.name = field(r, /^rru name$/) || "";
    });
    list.forEach(function (h) {
      if (!h.rf) h.rf = parseInt(h.srn, 10) >= 60 || /RRU|RFU|AAU|^PRRU/i.test(h.type);
      var l = "na";
      [h.op, h.avail].forEach(function (s) {
        if (s.v) l = worst(l, s.l);
      });
      h.rruSt.forEach(function (s) {
        l = worst(l, s.l);
      });
      if (h.alarm.v && h.alarm.l !== "ok") l = worst(l === "na" ? "ok" : l, h.alarm.l === "down" ? "down" : "warn");
      if (/block|lock/i.test(h.admin) && !/unblock|unlock/i.test(h.admin)) {
        h.blocked = true;
        l = worst(l === "na" ? "ok" : l, "warn");
      }
      h.level = l;
    });
    return list.sort(function (a, b) {
      return +a.cab - +b.cab || +a.srn - +b.srn || +a.slot - +b.slot;
    });
  }

  // ------------------------------------------------------------------ células
  function num(v) {
    var n = parseInt(v, 10);
    return isNaN(n) ? null : n;
  }
  function sortById(a, b) {
    var x = parseInt(a.id, 10),
      y = parseInt(b.id, 10);
    return isNaN(x) || isNaN(y) ? String(a.id).localeCompare(String(b.id)) : x - y;
  }
  // "Reason for latest state change" (DSP CELL) → texto curto. Variações achadas nos 228 sites do histórico (dez/2026).
  var REASONS = [
    [/license restriction/i, "Sem licença (config. não aplicada)"],
    [/bandwidth license/i, "Sem licença de banda"],
    [/cell number-related license/i, "Sem licença de nº de células"],
    [/cell power license/i, "Sem licença de potência"],
    [/nb-iot/i, "Sem licença NB-IoT"],
    [/license/i, "Sem licença"],
    [/bbp does not support|baseband resource allocation fails/i, "BBP não suporta a célula"],
    [/primary baseband resources are insufficient|baseband resources? (are )?insufficient/i, "Banda base insuficiente"],
    [/no rru carrier resources/i, "RRU sem portadora livre"],
    [/power exceeds the rru capability/i, "Potência acima da RRU"],
    [/frequency is not supported|bandwidth exceeds the rru/i, "Freq./banda não suportada pela RRU"],
    [/channel test is ongoing/i, "Teste de canal da RRU em andamento"],
    [/s1 link.*abnormal/i, "Link S1 com falha"],
    [/^no information$/i, "Sem informação"]
  ];
  // motivo curto do estado da célula (traduz os motivos conhecidos; os outros mostram o começo)
  function shortReason(r) {
    r = String(r || "").trim();
    if (!r || /^cell setup succeeded/i.test(r)) return "";
    for (var i = 0; i < REASONS.length; i++) if (REASONS[i][0].test(r)) return REASONS[i][1];
    return r.length > 42 ? r.slice(0, 40).replace(/\s+\S*$/, "") + "…" : r; // motivo novo: mostra o começo (texto todo no mouse)
  }
  // células LTE do DSP CELL: id, nome, estado e motivo
  function cellsLTE(rows) {
    return rows
      .map(function (r) {
        var id = field(r, /^local cell id$/);
        if (id === undefined || id === "") return null;
        var s = st(field(r, /^cell instance state$/));
        var rs = field(r, /^reason for latest state change$/) || "";
        return {
          id: String(id),
          name: field(r, /^cell name$/) || "",
          state: s.v,
          level: s.v ? s.l : "na",
          reason: rs,
          why: s.v && s.l !== "ok" ? shortReason(rs) : ""
        };
      })
      .filter(Boolean)
      .sort(sortById);
  }
  // 3G: frequência em MHz (2100, 1900, 1800, 1700, 850, 900) pela banda ou, sem ela, pelo UARFCN de descida
  // (DSP ULOCELL traz "DL Frequency Channel Number"; o LST ULOCELL:MODE=ALLLOCALCELL não traz banda nem UARFCN)
  var UBAND = { 1: "2100", 2: "1900", 3: "1800", 4: "1700", 5: "850", 6: "850", 8: "900", 19: "850" };
  // frequência de uma célula 3G (banda/UARFCN → "850", "2100"…) para mostrar no nome
  function umtsFreq(r) {
    var b = String(field(r, /^(frequency band|band indicator|freq band)$/) || ""),
      m = b.match(/(\d+)/);
    if (m && UBAND[+m[1]]) return UBAND[+m[1]];
    var dl = +(
      field(r, /^(dl frequency channel number|downlink frequency channel number|downlink uarfcn|dl uarfcn|uarfcn downlink)$/) || 0
    );
    if (!dl) return "";
    if (dl >= 10562 && dl <= 10838) return "2100";
    if ((dl >= 9662 && dl <= 9938) || (dl >= 412 && dl <= 687)) return "1900";
    if (dl >= 1162 && dl <= 1513) return "1800";
    if ((dl >= 1537 && dl <= 1738) || (dl >= 1887 && dl <= 2087)) return "1700";
    if ((dl >= 4357 && dl <= 4458) || (dl >= 1007 && dl <= 1087) || (dl >= 712 && dl <= 763)) return "850";
    if (dl >= 2937 && dl <= 3088) return "900";
    return "";
  }
  // células 3G do DSP ULOCELL, com nome e frequência do LST ULOCELL
  function cellsUMTS(rows, cfg) {
    var nm = {},
      cfgCid = {};
    cfg.forEach(function (r) {
      var id = field(r, /^local cell id$/);
      if (id) {
        nm[id] = umtsFreq(r);
        cfgCid[id] = field(r, /^cell id$/);
      }
    });
    // Cell ID NULL (DSP ULOCELL ou LST ULOCELL) = a célula não está montada na RNC → fora do ar, mesmo com "Local Cell Available"
    function noCid(v) {
      return v !== undefined && (String(v).trim() === "" || /^null$/i.test(String(v).trim()));
    }
    var seen = {};
    var out = rows
      .map(function (r) {
        var id = field(r, /^local cell id$/);
        if (id === undefined || id === "") return null;
        seen[id] = 1;
        var a = st(field(r, /^local cell status$/)),
          o = st(field(r, /^cell operation status$/)),
          ad = field(r, /^local cell administration status$/) || "";
        var l = worst(a.v ? a.l : "na", o.v ? o.l : "na"),
          state = a.v || o.v;
        if (o.v && o.l !== "ok") state += " · " + o.v;
        if (/block/i.test(ad) && !/unblock/i.test(ad)) {
          l = worst(l === "na" ? "ok" : l, "warn");
          state += " · " + ad;
        }
        var cid = field(r, /^cell id$/),
          why = "";
        if (noCid(cid) || (cid === undefined && noCid(cfgCid[id]))) {
          l = "down";
          state += " · Cell ID NULL";
          why = "Fora da RNC (Cell ID NULL)";
        }
        return {
          id: String(id),
          name: nm[id] || umtsFreq(r),
          state: state,
          level: l,
          reason: why ? "Cell ID NULL: célula sem setup na RNC (fora do ar)" : "",
          why: why
        };
      })
      .filter(Boolean);
    Object.keys(nm).forEach(function (id) {
      if (!seen[id] && rows.length) out.push({ id: id, name: nm[id], state: "sem status no DSP", level: "warn", reason: "" });
    });
    return out.sort(sortById);
  }
  // células 5G: junta DSP NRDUCELL, DSP NRCELL e o nome do LST NRDUCELL
  function cellsNR(du, cu, cfg) {
    var map = {},
      nm = {};
    cfg.forEach(function (r) {
      var id = field(r, /^nr du cell id$/);
      if (id !== undefined) nm[id] = field(r, /^nr du cell name$|^cell name$/) || "";
    });
    function add(rows, idRe, src) {
      rows.forEach(function (r) {
        var id = field(r, idRe);
        if (id === undefined || id === "") return;
        var c = map[id] || (map[id] = { id: String(id), name: "", states: [], level: "na", reason: "" });
        if (!c.name) c.name = field(r, /^(nr du cell name|nr cell name|cell name)$/) || "";
        // só as colunas de estado de verdade (não "Time of Cell State Change…", "Symbol Shutdown State", "Power Saving State")
        Object.keys(r).forEach(function (k) {
          var n = lk(k);
          if (/^(cell available state|nr cell state|nr du cell state|cell availability state|operational state)$/.test(n) && r[k]) {
            var s = st(r[k]),
              lbl = (n === "nr du cell state" ? "DU" : n === "nr cell state" ? "CU" : "Available") + ": " + s.v;
            if (c.states.indexOf(lbl) < 0) c.states.push(lbl);
            if (s.l !== "ok") c.bad = true;
            c.level = worst(c.level, s.l);
          }
          if (/latest state change reason/.test(n) && r[k] && !c.reason) c.reason = r[k];
        });
      });
    }
    add(du, /^nr du cell id$/, "DU");
    add(cu, /^nr cell id$/, "CU");
    return Object.keys(map)
      .map(function (k) {
        var c = map[k];
        if (!c.name) c.name = nm[k] || "";
        c.state = c.level === "ok" ? "Normal" : c.states.join(" · "); // tudo OK → "Normal" (detalhe no mouse)
        c.why = c.level !== "ok" ? shortReason(c.reason) : "";
        c.reason = c.states.join(" · ") + (c.reason ? " — " + c.reason : "");
        return c;
      })
      .sort(sortById);
  }

  // ------------------------------------------------------------------ alarmes (LST ALMAF)
  var SEV = { critical: 1, major: 2, minor: 3, warning: 4 };
  // severidade do alarme normalizada (critical, major, minor, warning)
  function sevOf(v) {
    var s = String(v || "").toLowerCase();
    if (/crit/.test(s)) return "critical";
    if (/major/.test(s)) return "major";
    if (/minor/.test(s)) return "minor";
    return "warning";
  }
  function kv(s) {
    // "A=1, B=NULL, C=x" → [{k,v}] sem NULL
    return String(s || "")
      .split(/,\s*(?=[^,=]+=)/)
      .map(function (p) {
        var i = p.indexOf("=");
        return i > 0 ? { k: p.slice(0, i).trim(), v: p.slice(i + 1).trim() } : { k: "", v: p.trim() };
      })
      .filter(function (x) {
        return x.v && x.v.toUpperCase() !== "NULL";
      });
  }
  var HEAD_RE = /^\s*ALARM\s+(\d+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\d+)\s*(.*)$/;
  var AFV_RE = /^\s*([^=]*?)\s*=\s+(.*)$/;
  // lê o LST ALMAF: um alarme por bloco "ALARM <CSN> …", com campos, local (placa/porta) e descrição
  function parseAlarms(text, ports) {
    var lines = normalize(text).split("\n"),
      out = [],
      cur = null,
      last = "";
    lines.forEach(function (l) {
      var h = l.match(HEAD_RE);
      if (h) {
        cur = { csn: h[1], kind: h[2], sev: sevOf(h[3]), sevTxt: h[3], domain: h[4], id: h[5], cat: h[6].trim(), f: {} };
        out.push(cur);
        last = "";
        return;
      }
      if (!cur) return;
      var t = l.trim();
      if (!t || isStop(t)) {
        if (t) cur = null;
        return;
      }
      var m = l.match(AFV_RE);
      if (!m) return;
      var k = m[1].trim(),
        v = m[2].trim();
      if (!k && last) {
        cur.f[last] += ", " + v;
        return;
      } // continuação ("  =  51893")
      if (k) {
        cur.f[k] = v;
        last = k;
      }
    });
    if (!out.length) {
      // formato alternativo (tabela com título)
      allRows(text).forEach(function (r) {
        var name = field(r, /^alarm name$/);
        if (!name) return;
        out.push({
          csn: field(r, /serial/) || "",
          kind: field(r, /^alarm type$/) || "",
          sev: sevOf(field(r, /severity|level/)),
          sevTxt: field(r, /severity|level/) || "",
          domain: "",
          id: field(r, /^alarm id$/) || "",
          cat: "",
          f: r
        });
      });
    }
    return out
      .map(function (a) {
        var g = function (re) {
          for (var k in a.f) if (re.test(lk(k))) return a.f[k];
          return "";
        };
        var x = {
          csn: a.csn,
          id: a.id,
          sev: a.sev,
          sevTxt: a.sevTxt,
          cat: a.cat,
          kind: a.kind,
          name: g(/^alarm name$/),
          time: g(/^alarm raised time$/),
          loc: g(/^location info$/),
          sp: g(/^special info$/),
          sp1: g(/^special info1$/),
          serial: g(/^sync serial no$/)
        };
        x.locKv = kv(x.loc);
        x.spKv = kv(x.sp);
        x.sp1Kv = kv(x.sp1);
        if (/^extend(ed)? alarm$/i.test(x.name) || EXT_ALARMS[x.id]) {
          // alarme externo → nome da porta
          var LL = {};
          x.locKv.forEach(function (p) {
            LL[lk(p.k)] = p.v;
          });
          var pk =
            LL["subrack no"] !== undefined ? hwKey(LL["cabinet no"], LL["subrack no"], LL["slot no"]) + "/" + (LL["port no"] || "0") : "";
          var pt = ports && pk ? ports[pk] : null;
          var nm = EXT_ALARMS[x.id] || (pt && pt.label) || LL["user label"] || "";
          x.ext = true;
          x.port = LL["port no"] || "";
          x.name = (x.name || "Extend Alarm") + (nm ? " - " + nm : " (ID " + x.id + ")");
        }
        var L = {};
        x.locKv.forEach(function (p) {
          L[lk(p.k)] = p.v;
        });
        x.hw = L["subrack no"] !== undefined ? hwKey(L["cabinet no"], L["subrack no"], L["slot no"]) : "";
        x.cell = L["local cell id"] || L["nr du cell id"] || "";
        x.uid = x.serial || x.csn || [x.id, x.loc, x.time].join("|");
        return x;
      })
      .sort(function (p, q) {
        return SEV[p.sev] - SEV[q.sev] || String(q.time).localeCompare(String(p.time));
      });
  }
  // um filtro de alarme bate com este alarme? (por ID, por qualquer campo ou por nome)
  function ruleHit(rule, a) {
    if (!rule || rule.on === false || !String(rule.t || "").trim()) return false;
    var t = String(rule.t).trim().toLowerCase();
    if (rule.f === "id") return String(a.id).trim() === t;
    if (rule.f === "any") return [a.name, a.id, a.loc, a.sp, a.sp1].join(" ").toLowerCase().indexOf(t) >= 0;
    return String(a.name).toLowerCase().indexOf(t) >= 0;
  }

  // ------------------------------------------------------------------ modelo
  // resp: { "<comando>": { resp } }   opts: { filters }
  // resposta de um comando (os "dyn" podem ter vindo com parâmetros: DSP CLKSTAT:SRN=0,SN=7;)
  function respFor(resp, c) {
    if (resp[c.cmd] || !c.dyn) return resp[c.cmd];
    var pre = c.cmd.split(":")[0] + ":";
    for (var k in resp) if (k.indexOf(pre) === 0) return resp[k];
    return undefined;
  }
  // placa de controle principal (UMPT/LMPT/WMPT/GTMU…) para o DSP CLKSTAT
  function mainBoard(hw) {
    var b = (hw || []).filter(function (h) {
      return !h.rf && /MPT|GTMU|MDUC/i.test(h.type);
    });
    return b[0] || null;
  }
  // LST LICENSECTRL (formato vertical): estado da licença de emergência e quanto resta dela
  function licCtrl(text) {
    var lt = normalize(text),
      lg = function (re) {
        var mm = lt.match(re);
        return mm ? mm[1].trim() : "";
      };
    var L = {
      state: lg(/Emergency Switch State\s*=\s*(\S+)/i).toUpperCase(),
      times: num(lg(/Remaining Emergency Times\s*=\s*(\S+)/i)),
      days: num(lg(/Remaining Emergency Days\s*=\s*(\S+)/i))
    };
    if (!L.state && L.times == null && L.days == null) return null;
    L.on = L.state === "ON";
    L.level = L.on ? "warn" : L.state ? "ok" : "na";
    return L;
  }
  // CHK DATA2LIC:; — "Check Result" (uma ou várias linhas) e a tabela "Check Result with Resource Item"
  // (cada linha = item da licença que a configuração usa além do comprado: Allocated × MO Amount)
  function licCheck(text) {
    var results = [],
      items = [];
    parseTables(text).forEach(function (t) {
      t.rows.forEach(function (r) {
        if (r["License Identifier"] || r["License Item"])
          items.push({
            op: r["Operator Name"] || r["Operator Index"] || "",
            id: r["License Identifier"] || "",
            item: r["License Item"] || "",
            type: r["Item Type"] || "",
            alloc: num(r["Allocated"]),
            amount: num(r["MO Amount"]),
            mo: r["MO Information"] || ""
          });
        else if (r["Check Result"]) results.push(r["Check Result"]);
      });
    });
    if (!results.length && !items.length) return null;
    // sem a linha "Check Result" (só a tabela de itens): resume em português
    if (!results.length) results.push("Configuração acima do licenciado em " + items.length + " item(ns)");
    var fine = results.every(function (x) {
      return /not out of range/i.test(x);
    });
    return { results: results, items: items, ok: fine && !items.length };
  }
  // blocos do print "Status da Licença" (mesmo desenho na aba 2 e no e-mail da aba 9; quem desenha é o DOC_MAIL)
  function licBlocks(L, D) {
    var out = [];
    if (L) {
      out.push({ t: "sub", s: "Licença de emergência" });
      out.push({
        t: "table",
        head: null, // sem cabeçalho: campo à esquerda, valor à direita
        rows: [
          [{ s: "Emergency Switch State" }, { s: L.state || "—", l: L.on ? "warn" : L.state ? "ok" : "na", pill: true }],
          [
            { s: "Remaining Emergency Times" },
            { s: L.times == null ? "—" : String(L.times), l: L.times === 0 ? "down" : L.times === 1 ? "warn" : "" }
          ],
          [{ s: "Remaining Emergency Days" }, { s: L.days == null ? "—" : String(L.days) }]
        ]
      });
    }
    if (D) {
      out.push({ t: "sub", s: "CHK DATA2LIC" });
      out.push({
        t: "table",
        head: ["Check Result"],
        rows: (D.results.length ? D.results : ["—"]).map(function (x) {
          return [{ s: x, l: /not out of range/i.test(x) ? "ok" : "warn", pill: true }];
        })
      });
      if (D.items.length) {
        out.push({ t: "sub", s: "Itens acima do licenciado (" + D.items.length + ")" });
        out.push({
          t: "table",
          head: ["Operador", "License Identifier", "License Item", "Allocated", "MO Amount", "MO Information"],
          rows: D.items.map(function (i) {
            return [
              { s: i.op },
              { s: i.id, mono: true },
              { s: i.item },
              { s: i.alloc == null ? "—" : String(i.alloc) },
              { s: i.amount == null ? "—" : String(i.amount), l: i.amount != null && i.alloc != null && i.amount > i.alloc ? "down" : "" },
              { s: i.mo, mono: true, max: 360 }
            ];
          })
        });
      }
    }
    if (!out.length) out.push({ t: "text", s: "Sem resposta do LST LICENSECTRL / CHK DATA2LIC." });
    return out;
  }
  // monta o modelo completo da aba a partir das respostas: estado de cada comando, hardware, células,
  // VSWR, RET, sincronismo, licença, alarmes (com filtros) e o veredito do site (OK / ATENÇÃO / FALHA)
  function build(resp, opts) {
    opts = opts || {};
    var cmd = {};
    CMDS.forEach(function (c) {
      var r = respFor(resp, c);
      if (!r) {
        cmd[c.key] = { st: "skip" };
        return;
      }
      var ri = retInfo(r.resp);
      if (ri && ri.code !== 0) cmd[c.key] = { st: "na", msg: ri.text || "RETCODE = " + ri.code };
      else if (!ri)
        cmd[c.key] = {
          st: "err",
          msg: (
            String(r.resp || "")
              .trim()
              .split("\n")
              .pop() || "sem resposta"
          ).slice(0, 160)
        };
      else cmd[c.key] = { st: "ok", text: r.resp };
    });
    var rows = function (k) {
      return cmd[k].st === "ok" ? cmd[k].rows || (cmd[k].rows = allRows(cmd[k].text)) : [];
    };

    var hw = buildHw(rows("brd"), rows("rru"), rows("lrru"));
    // usuários instantâneos: 4G DSP CELLUECNT (Cell Total Counter, Cell CA Counter) · 5G DSP NRCELLUENUMBER (Total RRC Number, só a tabela por célula)
    var ueL = {},
      ueN = {};
    rows("uecnt").forEach(function (r) {
      var id = field(r, /^local cell id$/);
      if (id) ueL[id] = { ue: num(field(r, /^cell total counter$/)), ca: num(field(r, /^cell ca counter$/)) };
    });
    if (cmd.nrue.st === "ok")
      parseTables(cmd.nrue.text).forEach(function (t) {
        t.rows.forEach(function (r) {
          if (field(r, /^operator id$/) !== undefined) return;
          var id = field(r, /^nr cell id$/);
          if (id) ueN[id] = { ue: num(field(r, /^total rrc number$/)) };
        });
      });
    var cells = {
      LTE: cellsLTE(rows("cell")),
      UMTS: cellsUMTS(rows("uloc"), rows("luloc")),
      NR: cellsNR(rows("nrdu"), rows("nrcell"), rows("lnrdu"))
    };
    cells.LTE.forEach(function (c) {
      var u = ueL[c.id];
      if (u) {
        c.ue = u.ue;
        c.ca = u.ca;
      }
    });
    cells.NR.forEach(function (c) {
      var u = ueN[c.id];
      if (u) c.ue = u.ue;
    });
    var ports = {};
    rows("almport").forEach(function (r) {
      var k = rowKey(r);
      if (!k) return;
      ports[k + "/" + (field(r, /^port no$/) || "0")] = {
        id: field(r, /^alarm id$/) || "",
        sw: field(r, /^switch$/) || "",
        label: field(r, /^user label$/) || ""
      };
    });
    var alarms = cmd.alm.st === "ok" ? parseAlarms(cmd.alm.text, ports) : [];

    // VSWR (DSP VSWR) — limiar por RRU do LST RRU
    var thr = {};
    rows("lrru").forEach(function (r) {
      var k = rowKey(r),
        t = parseFloat(field(r, /^vswr alarm threshold 0 1$/));
      if (k && t > 0) thr[k] = t / 10;
    });
    var hwByKey = {};
    hw.forEach(function (h) {
      hwByKey[h.key] = h;
    });
    var vswr = rows("vswr")
      .map(function (r) {
        var k = rowKey(r);
        if (!k) return null;
        var raw = parseFloat(field(r, /^vswr 0 01$/));
        var v = isNaN(raw) ? null : raw / 100,
          lim = thr[k] || VSWR_LIMIT;
        var h = hwByKey[k] || {};
        return {
          key: k,
          name: h.name || "",
          type: h.type || "",
          tx: field(r, /^tx channel no$/) || "",
          port: field(r, /^rf port$/) || "",
          v: v,
          lim: lim,
          time: field(r, /^vswr test time$/) || "",
          level: v == null ? "na" : v >= lim ? "down" : v >= lim - 0.1 ? "warn" : "ok"
        };
      })
      .filter(Boolean)
      .sort(function (a, b) {
        return a.key.localeCompare(b.key, undefined, { numeric: true }) || +a.tx - +b.tx;
      });

    // RET (DSP RET + DSP RETSUBUNIT)
    var retMap = {},
      rets = [];
    function retOf(r) {
      var no = field(r, /^device no$/);
      if (no === undefined || !/^\d+$/.test(no)) return null;
      if (!retMap[no]) {
        retMap[no] = { no: no, name: "", fail: "", subs: [], level: "na" };
        rets.push(retMap[no]);
      }
      if (!retMap[no].name) retMap[no].name = field(r, /^device name$/) || "";
      return retMap[no];
    }
    rows("ret").forEach(function (r) {
      var o = retOf(r);
      if (!o) return;
      var f = field(r, /^query failure reason$/) || field(r, /^meaning of antenna device response error code$/) || "";
      if (f) o.fail = f;
    });
    rows("retsub").forEach(function (r) {
      var o = retOf(r);
      if (!o) return;
      var on = field(r, /^online status$/) || "",
        f = field(r, /^query failure reason$/) || "";
      o.subs.push({ sub: field(r, /^subunit no$/) || "", on: on, tilt: field(r, /^actual tilt 0 1degree$/) || "" });
      if (f && !o.fail) o.fail = f;
    });
    rets.forEach(function (o) {
      var st = o.subs
          .map(function (x) {
            return x.on;
          })
          .filter(Boolean),
        uniq = st.filter(function (v, i) {
          return st.indexOf(v) === i;
        });
      o.status = uniq.join(" / ") || (o.fail ? "" : "OK");
      if (o.fail) o.status = (o.status ? o.status + " · " : "") + o.fail;
      var l = o.fail ? "down" : "ok";
      uniq.forEach(function (v) {
        l = worst(l, classify(v) || "warn");
      });
      o.level = l;
    });
    rets.sort(function (a, b) {
      return +a.no - +b.no;
    });

    // Sincronismo (DSP CLKSTAT + DSP GNSS)
    var ck = rows("clk")[0] || {},
      gn = rows("gnss")[0] || null;
    function pllSt(v) {
      var x = String(v || "").toLowerCase();
      return { v: v || "", l: !x ? "na" : /^locked$/.test(x) ? "ok" : /hold|tracking|fast/.test(x) ? "warn" : "down" };
    }
    var sync = {
      src: field(ck, /^current clock source$/) || "",
      srcSt: st(field(ck, /^current clock source state$/)),
      pll: pllSt(field(ck, /^pll status$/)),
      mode: field(ck, /^clock synchronization mode$/) || "",
      work: field(ck, /^clock working mode$/) || "",
      slot: [field(ck, /^cabinet no$/), field(ck, /^subrack no$/), field(ck, /^slot no$/)]
        .filter(function (x) {
          return x !== undefined;
        })
        .join("/")
    };
    sync.isGnss = /gnss|gps/i.test(sync.src);
    if (gn) {
      var g = function (re) {
          return field(gn, re);
        },
        n6 = function (v) {
          var x = parseFloat(v);
          return isNaN(x) ? null : x / 1e6;
        };
      sync.gnss = {
        card: st(g(/^gnss card state$/)),
        mode: g(/^gnss work mode$/) || "",
        hold: g(/^hold status$/) || "",
        link: g(/^link active state$/) || "",
        gpsN: num(g(/^gps satellites traced$/)),
        gloN: num(g(/^glonass satellites traced$/)),
        bdsN: num(g(/^bds satellites traced$/)),
        galN: num(g(/^galileo satellites traced$/)),
        lon: n6(g(/^antenna longitude 1e 6 degree$/)),
        lat: n6(g(/^antenna latitude 1e 6 degree$/)),
        alt: g(/^antenna altitude m$/) || ""
      };
      var G = sync.gnss;
      G.satN = (G.gpsN || 0) + (G.gloN || 0) + (G.bdsN || 0) + (G.galN || 0);
    }
    var sl = "na";
    [sync.pll, sync.srcSt].forEach(function (x) {
      if (x.v) sl = worst(sl, x.l);
    });
    if (sync.isGnss && sync.gnss) {
      if (sync.gnss.card.v) sl = worst(sl, sync.gnss.card.l);
      if (sync.gnss.satN < 4) sl = worst(sl, "warn");
    }
    sync.level = sl;
    var rules = opts.filters || DEFAULT_FILTERS;
    alarms.forEach(function (a) {
      a.hidden = rules.some(function (r) {
        return ruleHit(r, a);
      });
    });
    var vis = alarms.filter(function (a) {
      return !a.hidden;
    });
    var hwMap = {};
    hw.forEach(function (h) {
      hwMap[h.key] = h;
      h.alarms = [];
    });
    vis.forEach(function (a) {
      if (a.hw && hwMap[a.hw]) hwMap[a.hw].alarms.push(a);
    });

    var TN = { LTE: "4G", UMTS: "3G", NR: "5G" },
      issues = [];
    var bbu = hw.filter(function (h) {
        return !h.rf;
      }),
      rf = hw.filter(function (h) {
        return h.rf;
      });
    function cnt(list, l) {
      return list.filter(function (x) {
        return x.level === l;
      }).length;
    }
    [
      [bbu, "placa(s)"],
      [rf, "rádio(s)"]
    ].forEach(function (g) {
      var d = cnt(g[0], "down"),
        w = cnt(g[0], "warn");
      if (d) issues.push({ l: "down", t: d + " " + g[1] + " fora" });
      if (w) issues.push({ l: "warn", t: w + " " + g[1] + " com alarme" });
    });
    ["LTE", "UMTS", "NR"].forEach(function (t) {
      var d = cnt(cells[t], "down"),
        w = cnt(cells[t], "warn");
      if (d) issues.push({ l: "down", t: d + " célula(s) " + TN[t] + " fora" });
      if (w) issues.push({ l: "warn", t: w + " célula(s) " + TN[t] + " com atenção" });
    });
    var ac = { critical: 0, major: 0, minor: 0, warning: 0 };
    vis.forEach(function (a) {
      ac[a.sev]++;
    });
    if (ac.critical) issues.push({ l: "down", t: ac.critical + " alarme(s) crítico(s)" });
    if (ac.major) issues.push({ l: "warn", t: ac.major + " alarme(s) maior(es)" });
    var vd = cnt(vswr, "down");
    if (vd) issues.push({ l: "down", t: vd + " canal(is) com VSWR acima do limiar" });
    if (sync.pll.v && sync.pll.l !== "ok") issues.push({ l: sync.pll.l, t: "Sincronismo: PLL " + sync.pll.v });
    else if (sync.srcSt.v && sync.srcSt.l !== "ok") issues.push({ l: "warn", t: "Sincronismo: fonte " + sync.src + " " + sync.srcSt.v });
    if (sync.isGnss && sync.gnss && sync.gnss.gpsN != null && sync.gnss.satN < 4)
      issues.push({ l: "warn", t: "GNSS com " + sync.gnss.satN + " satélite(s)" });
    // Licença de emergência (LST LICENSECTRL:FUNCTIONTYPE=eNodeB;) — formato vertical "Campo = valor"
    var lic = cmd.lic.st === "ok" ? licCtrl(cmd.lic.text) : null;
    if (lic) {
      if (lic.on)
        issues.push({ l: "warn", t: "Licença de emergência ATIVA" + (lic.days != null ? " (" + lic.days + " dia(s) restante(s))" : "") });
    }
    // Configuração × licença (CHK DATA2LIC:;): itens configurados acima do licenciado
    var d2l = cmd.d2l.st === "ok" ? licCheck(cmd.d2l.text) : null;
    if (d2l && !d2l.ok)
      issues.push({
        l: "warn",
        t: d2l.items.length ? "Licença: " + d2l.items.length + " item(ns) acima do licenciado" : "Licença: configuração fora da licença"
      });
    var rd = rets.filter(function (o) {
      return o.level !== "ok";
    }).length;
    if (rd) issues.push({ l: "warn", t: rd + " RET com falha/indisponível" });
    var verdict = "ok";
    issues.forEach(function (i) {
      verdict = worst(verdict, i.l);
    });
    if (!hw.length && !cells.LTE.length && !cells.UMTS.length && !cells.NR.length && cmd.alm.st !== "ok" && !sync.pll.v) verdict = "na";
    issues.sort(function (a, b) {
      return RANK[b.l] - RANK[a.l];
    });
    return {
      cmd: cmd,
      hw: hw,
      bbu: bbu,
      rf: rf,
      cells: cells,
      vswr: vswr,
      rets: rets,
      sync: sync,
      lic: lic,
      d2l: d2l,
      ports: ports,
      alarms: alarms,
      visible: vis,
      almCount: ac,
      hiddenCount: alarms.length - vis.length,
      issues: issues,
      verdict: verdict
    };
  }

  // ------------------------------------------------------------------ diferenças entre leituras
  var LV = { ok: "OK", warn: "ATENÇÃO", down: "FORA", na: "—" };
  // compara duas leituras e devolve os eventos (placa caiu/voltou, célula mudou de estado, alarme novo/sumiu…)
  function diff(prev, cur) {
    if (!prev || !cur) return [];
    var ev = [];
    function mapOf(list, kf) {
      var o = {};
      list.forEach(function (x) {
        o[kf(x)] = x;
      });
      return o;
    }
    var ph = mapOf(prev.hw, function (h) {
      return h.key;
    });
    cur.hw.forEach(function (h) {
      var p = ph[h.key],
        lbl = (h.rf ? "Rádio " : "Placa ") + (h.type || "") + " " + h.key + (h.name ? " " + h.name : "");
      if (p && p.level !== h.level) ev.push({ l: h.level, t: lbl + ": " + LV[p.level] + " → " + LV[h.level] });
    });
    var TN = { LTE: "Célula 4G", UMTS: "Célula 3G", NR: "Célula 5G" };
    ["LTE", "UMTS", "NR"].forEach(function (t) {
      var pc = mapOf(prev.cells[t], function (c) {
        return c.id;
      });
      cur.cells[t].forEach(function (c) {
        var p = pc[c.id];
        if (p && p.level !== c.level)
          ev.push({ l: c.level, t: TN[t] + " " + c.id + (c.name ? " " + c.name : "") + ": " + LV[p.level] + " → " + LV[c.level] });
      });
    });
    var pa = mapOf(prev.visible, function (a) {
        return a.uid;
      }),
      ca = mapOf(cur.visible, function (a) {
        return a.uid;
      });
    cur.visible.forEach(function (a) {
      if (!pa[a.uid]) ev.push({ l: a.sev === "critical" ? "down" : "warn", t: "Novo alarme: " + a.name });
    });
    prev.visible.forEach(function (a) {
      if (!ca[a.uid]) ev.push({ l: "ok", t: "Alarme limpo: " + a.name });
    });
    return ev;
  }

  // Resultado do STR VSWRTEST (tabela "VSWR Query Result" do relatório final)
  function parseVswrTest(text) {
    return allRows(text)
      .filter(function (r) {
        return field(r, /^vswr 0 01$/) !== undefined && field(r, /^test result$/) !== undefined;
      })
      .map(function (r) {
        var raw = parseFloat(field(r, /^vswr 0 01$/));
        return {
          key: rowKey(r),
          tx: field(r, /^tx channel no$/) || "",
          sector: field(r, /^sector no$/) || "",
          v: isNaN(raw) ? null : raw / 100,
          res: field(r, /^test result$/) || ""
        };
      });
  }
  // Texto MML colado/coletado (Rodada 1, histórico) → { "<comando>": { resp } } no mesmo formato do /run.
  // Cada resposta do MAE começa em "+++ SITE data" e traz o eco "%%/*n*/CMD;%%". Parte sem eco
  // ("To be continued") fica com o comando anterior. Só guarda os comandos desta aba (CMDS).
  function normCmd(s) {
    var c = String(s || "")
      .toUpperCase()
      .replace(/\s+/g, "");
    return /;$/.test(c) ? c : c + ";";
  }
  // separa uma coleta de texto (Rodada 1/2 ou log) em respostas por comando, no mesmo formato do /run do helper
  function respFromText(text) {
    var lines = String(text || "")
        .replace(/\r\n?/g, "\n")
        .split("\n"),
      chunks = [],
      cur = null;
    var HDR = /^\s*\+\+\+\s/,
      ECHO = /%%(?:\/\*\d+\*\/)?\s*([^%\n]*?)\s*%%/;
    var hasHdr = lines.some(function (l) {
      return HDR.test(l);
    });
    lines.forEach(function (l) {
      if (!cur || (hasHdr ? HDR.test(l) : ECHO.test(l))) {
        cur = [];
        chunks.push(cur);
      }
      cur.push(l);
    });
    var out = {},
      last = null;
    chunks.forEach(function (ch) {
      var t = ch.join("\n"),
        m = t.match(ECHO),
        c = null;
      if (m) {
        var k = normCmd(m[1]);
        c =
          CMDS.filter(function (x) {
            var n = normCmd(x.cmd);
            return n === k || (x.dyn && k.indexOf(n.split(":")[0] + ":") === 0);
          })[0] || null;
        last = c;
      } else c = last;
      if (!c) return;
      if (out[c.cmd]) out[c.cmd].resp += "\n" + t;
      else out[c.cmd] = { cmd: c.cmd, resp: t, ok: true };
    });
    return out;
  }
  var API = {
    respFromText: respFromText,
    respFor: respFor,
    mainBoard: mainBoard,
    CMDS: CMDS,
    DEFAULT_FILTERS: DEFAULT_FILTERS,
    EXT_ALARMS: EXT_ALARMS,
    parseVswrTest: parseVswrTest,
    parseTables: parseTables,
    licCtrl: licCtrl,
    licCheck: licCheck,
    licBlocks: licBlocks,
    parseAlarms: parseAlarms,
    classify: classify,
    build: build,
    diff: diff,
    ruleHit: ruleHit,
    retInfo: retInfo,
    kv: kv,
    shortReason: shortReason
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else root.SITE_STATUS_CORE = API;
})(typeof window !== "undefined" ? window : this);
