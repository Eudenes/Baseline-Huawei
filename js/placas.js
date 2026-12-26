/* Abas 5 e 6 · Placas & Células, Dimensionamento BBP e Conexão física (Rodadas 1 e 2). Exporta window.PL_TOOL.
   (saiu do index.html na v7.45 — mesmo código, mesma ordem de carga) */
(function () {
  "use strict";
  // ================= CONFIGURAÇÃO =================
  var EXCLUDED_SLOTS = ["16", "18", "19"];
  var JOIN = " + ";
  var ROUND1_SECTIONS = [
    { key: "brd", cmd: "DSP BRD:;", title: "Display Board", required: true },
    { key: "bbeq", cmd: "LST BASEBANDEQM:;", title: "List Baseband Equipment Configuration", required: true },
    { key: "bbp", cmd: "LST BBP:;", title: "List BBP", required: false },
    { key: "cell", cmd: "LST CELL:;", title: "Display static parameters of cells", required: false },
    { key: "sec", cmd: "LST EUCELLSECTOREQM:;", title: "List Cell Sector Equipment", required: false },
    { key: "prb", cmd: "LST EUPRBSECTOREQM:;", title: "List PRB Sector Equipment", required: false },
    { key: "uloc", cmd: "LST ULOCELL:MODE=ALLLOCALCELL;", title: "List Local Cell Configuration", required: false },
    { key: "ulocs", cmd: "DSP ULOCELL:;", title: "Display Local Cell Status", required: false },
    { key: "ulsec", cmd: "LST ULOCELLSECTOREQM:;", title: "List Local Cell Sector Equipment", required: false },
    { key: "chain", cmd: "LST RRUCHAIN:;", title: "List RRUCHAIN Configure Information", required: false },
    { key: "rru", cmd: "LST RRU:;", title: "List RRU/RFU Configure Information", required: false },
    // SECTOR pelo LST (nome do setor); as portas de antena de cada setor vêm na rodada 2 (LST SECTOR:SECTORID=n)
    { key: "sector", cmd: "LST SECTOR:;", byCmd: true, required: false },
    { key: "seceq", cmd: "LST SECTOREQM:;", title: "List Sector Equipment Configuration", required: false },
    { key: "nrcell", cmd: "LST NRDUCELL:;", byCmd: true, required: false },
    { key: "nrtrp", cmd: "LST NRDUCELLTRP:;", byCmd: true, required: false },
    { key: "nrcov", cmd: "LST NRDUCELLCOVERAGE:;", byCmd: true, required: false },
    // LampSite (RHUB + pRRU): a célula LTE liga em grupo de Sector Equipment (não existe EUCELLSECTOREQM)
    { key: "eugrp", cmd: "LST EUSECTOREQMGROUP:;", byCmd: true, required: false },
    { key: "eugri", cmd: "LST EUSECTOREQMID2GROUP:;", byCmd: true, required: false },
    { key: "rhub", cmd: "LST RHUB:;", byCmd: true, required: false }
  ];
  var ROUND1_CMDS = ROUND1_SECTIONS.map(function (s) {
    return s.cmd;
  });
  var LTE_BAND_FREQ = {
    "1": "2100",
    "2": "1900",
    "3": "1800",
    "4": "1700/2100",
    "5": "850",
    "7": "2600",
    "8": "900",
    "12": "700",
    "13": "700",
    "14": "700",
    "17": "700",
    "18": "850",
    "19": "850",
    "20": "800",
    "25": "1900",
    "26": "850",
    "28": "700",
    "29": "700 SDL",
    "30": "2300",
    "32": "1500 SDL",
    "34": "2000 TDD",
    "38": "2600 TDD",
    "39": "1900 TDD",
    "40": "2300 TDD",
    "41": "2500 TDD",
    "42": "3500 TDD",
    "43": "3700 TDD",
    "46": "5200 TDD",
    "48": "3500 TDD",
    "66": "1700/2100",
    "71": "600"
  };
  // UMTS: banda a partir do UARFCN de downlink (3GPP TS 25.101)
  var UMTS_DL_BANDS = [
    { band: "1", freq: "2100", min: 10562, max: 10838 },
    { band: "2", freq: "1900", min: 9662, max: 9938, extra: [412, 437, 462, 487, 512, 537, 562, 587, 612, 637, 662, 687] },
    { band: "4", freq: "1700/2100", min: 1537, max: 1738, extra: [1887, 1912, 1937, 1962, 1987, 2012, 2037, 2062, 2087] },
    { band: "5", freq: "850", min: 4357, max: 4458, extra: [1007, 1012, 1032, 1037, 1062, 1087] },
    { band: "8", freq: "900", min: 2937, max: 3088 }
  ];
  // banda UMTS (nº e MHz) a partir do UARFCN de descida
  function umtsBandFromUarfcn(u) {
    var n = parseInt(u, 10);
    if (isNaN(n)) return null;
    for (var i = 0; i < UMTS_DL_BANDS.length; i++) {
      var b = UMTS_DL_BANDS[i];
      if ((n >= b.min && n <= b.max) || (b.extra && b.extra.indexOf(n) !== -1)) return b;
    }
    return null;
  }
  var PALETTE = [
    "#1C7C72",
    "#C2571A",
    "#3F5FBF",
    "#A2367D",
    "#6F8A12",
    "#B8860B",
    "#2E8BC0",
    "#8E44AD",
    "#C0392B",
    "#16A085",
    "#7F6A4D",
    "#D35400"
  ];
  // ================= ESTADO =================
  // Estado da aba (Rodada 1 e 2): boards = placas por Cab_Sub_Slot; cells = células por "TEC:LocalCellId".
  // Na Conexão física: phys = o que foi lido (chains, rrus, sectors, secEqs); pModel = grafo do diagrama (nodes/edges/fwd/bwd);
  // chainOps/antOps/rruEdits = edições pendentes. XT = estado das tabelas (ordenar/filtrar/colunas) por chave.
  var boards = {},
    cells = {};
  var round1Done = false;
  function isExcluded(slot) {
    return EXCLUDED_SLOTS.indexOf(String(slot).trim()) !== -1;
  }
  function key(cab, srn, slot) {
    return cab + "_" + srn + "_" + slot;
  }
  function getOrCreate(cab, srn, slot) {
    var k = key(cab, srn, slot);
    if (!boards[k]) boards[k] = { cab: String(cab), srn: String(srn), slot: String(slot), basebandList: [] };
    return boards[k];
  }
  // célula do site (cria se ainda não existir) por tecnologia + Local Cell ID
  function getCell(id, tech) {
    id = String(id).trim();
    tech = tech || "LTE";
    var k = tech + ":" + id;
    if (!cells[k]) cells[k] = { k: k, tech: tech, localCellId: id, links: [], sectorEqms: [], basebandIds: [], prbIds: [] };
    return cells[k];
  }
  // lista sem repetidos, sem vazios e sem NULL
  function uniq(arr) {
    var o = [];
    arr.forEach(function (x) {
      if (x !== undefined && x !== null && x !== "" && String(x).toUpperCase() !== "NULL" && o.indexOf(String(x)) === -1) o.push(String(x));
    });
    return o;
  }
  // recalcula os campos derivados da célula (setores, basebands, PRB…) a partir das ligações lidas
  function refreshCell(c) {
    if (c.tech !== "NR")
      c.sectorEqms = uniq(
        c.links.map(function (l) {
          return l.sec;
        })
      );
    c.basebandIds = uniq(
      c.links.map(function (l) {
        return l.bb;
      })
    );
    c.prbIds = uniq(
      c.links
        .filter(function (l) {
          return l.src === "PRB";
        })
        .map(function (l) {
          return l.prb;
        })
    );
    c.rsPower = uniq(
      c.links.map(function (l) {
        return l.rs;
      })
    ).join(" | ");
  }
  // NR com NRDUCELLTRP BasebandEqmId = 255 (automático, comum em LampSite/5900): a célula usa as BBP que trabalham em NR
  function autoNrBaseband() {
    var auto = Object.keys(cells).some(function (k) {
      var c = cells[k];
      return c.tech === "NR" && c.basebandIds.indexOf("255") >= 0;
    });
    if (!auto) return;
    Object.keys(boards).forEach(function (k) {
      var b = boards[k];
      if (!/(^|[&;,\s])NR\s*:\s*YES/i.test(String(b.bbpWorkStandard || ""))) return;
      if (
        !b.basebandList.some(function (x) {
          return x.id === "255";
        })
      )
        b.basebandList.push({ id: "255", type: "auto (NR)" });
    });
  }
  function cellTech(c) {
    if (c.tech === "NR") return "NR";
    if (c.tech === "UMTS") return "UMTS";
    return String(c.nbiot || "").toUpperCase() === "TRUE" || c.prbIds.length > 0 ? "NB-IoT" : "LTE";
  }
  // ================= PARSING =================
  function normalize(text) {
    return String(text || "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/&amp;/g, "&")
      .replace(/\u00a0/g, " ")
      .replace(/\t/g, "    ");
  }
  // linha que encerra a tabela de uma resposta MML (rodapé, próximo relatório, eco, RETCODE…)
  function isStopLine(t) {
    return (
      t.indexOf("(Number of results") === 0 ||
      t.indexOf("---") === 0 ||
      t.indexOf("+++") === 0 ||
      t.indexOf("To be continued") === 0 ||
      t.indexOf("%%") === 0 ||
      /^\d+ reports? in total/.test(t)
    );
  }
  var FV_RE = /^\s*([A-Za-z0-9][A-Za-z0-9 .,()_\/+-]*?)\s+=\s+(.*)$/;
  // Lê todas as ocorrências do título; aceita tabela em colunas OU "campo = valor"
  function parseTitledTables(lines, titleStr) {
    var header = null,
      rows = [];
    for (var i = 0; i < lines.length; i++) {
      if (lines[i].trim() !== titleStr) continue;
      var j = i + 1;
      while (j < lines.length && !/^-{3,}$/.test(lines[j].trim())) j++;
      if (j >= lines.length) continue;
      j++;
      while (j < lines.length && lines[j].trim() === "") j++;
      if (j >= lines.length) continue;
      if (FV_RE.test(lines[j])) {
        var firstKey = null,
          cur = null;
        for (; j < lines.length; j++) {
          var tt = lines[j].trim();
          if (tt === "") continue;
          if (isStopLine(tt)) break;
          var m = lines[j].match(FV_RE);
          if (!m) continue;
          var k = m[1].trim(),
            v = m[2].trim();
          if (firstKey === null) firstKey = k;
          if (k === firstKey || !cur) {
            cur = {};
            rows.push(cur);
          }
          if (cur[k] === undefined) cur[k] = v;
        }
        if (!header && rows.length) header = Object.keys(rows[0]);
        i = j - 1;
        continue;
      }
      var h = lines[j]
        .trim()
        .split(/\s{2,}/)
        .map(function (s) {
          return s.trim();
        })
        .filter(Boolean);
      if (h.length < 2) continue;
      if (!header) header = h;
      j++;
      while (j < lines.length) {
        var t = lines[j].trim();
        if (t === "") {
          j++;
          continue;
        }
        if (isStopLine(t)) break;
        var cols = t.split(/\s{2,}/).map(function (s) {
          return s.trim();
        });
        if (cols.length < h.length - 1) break;
        var row = {};
        for (var c = 0; c < h.length; c++) row[h[c]] = cols[c] !== undefined ? cols[c] : "";
        rows.push(row);
        j++;
      }
      i = j - 1;
    }
    return header ? { header: header, rows: rows } : null;
  }
  // lê um bloco no formato vertical "Campo = valor" (1 resultado)
  function parseFieldValueBlock(text) {
    var result = {};
    normalize(text)
      .split(/\r?\n/)
      .forEach(function (l) {
        var m = l.match(FV_RE);
        if (m && result[m[1].trim()] === undefined) result[m[1].trim()] = m[2].trim();
      });
    return result;
  }
  // separa as respostas pelo eco %%/*n*/CMD%% (formato da Rodada 2)
  function splitBlocksByCommand(text) {
    return normalize(text)
      .split(/(?=%%\/\*\d+\*\/)/)
      .filter(function (p) {
        return p.trim() !== "";
      });
  }
  function extractCommand(block) {
    var m = block.match(/%%\/\*\d+\*\/(.*?)%%/);
    return m ? m[1].trim() : null;
  }
  // Work Standard das RRUs/placas só com os modos ativos ("LTE:1&UMTS:0" → "LTE")
  function simplifyWorkStandard(raw) {
    if (!raw || raw.toUpperCase() === "NULL") return null;
    var active = [];
    raw.split("&").forEach(function (p) {
      var idx = p.lastIndexOf(":");
      if (
        idx !== -1 &&
        p
          .slice(idx + 1)
          .trim()
          .toUpperCase() === "YES"
      )
        active.push(p.slice(0, idx).trim());
    });
    return active.length ? active.join(", ") : null;
  }
  // valor da coluna (nome exato ou ignorando maiúsculas)
  function col(row, name) {
    if (row[name] !== undefined) return row[name];
    var lower = name.toLowerCase();
    for (var k in row) if (k.toLowerCase() === lower) return row[k];
    return undefined;
  }
  function nn(v) {
    return v === undefined || v === null || String(v).toUpperCase() === "NULL" ? "" : v;
  }
  // banda da célula (nº e faixa de frequência); NB-IoT herda do setor quando não tem
  function bandInfo(c) {
    if (c.tech === "NR") {
      if (!c.band) return null;
      var nb = String(c.band).replace(/^n/i, "");
      return { num: "n" + nb, freq: NR_BAND_FREQ[nb] || "" };
    }
    if (c.tech === "UMTS") {
      var u = umtsBandFromUarfcn(c.dlEarfcn);
      return u ? { num: u.band, freq: u.freq } : c.dlEarfcn ? { num: "?", freq: "" } : null;
    }
    if (c.band) return { num: c.band, freq: LTE_BAND_FREQ[c.band] || "" };
    if (c.bandInferred) return { num: c.bandInferred.band, freq: LTE_BAND_FREQ[c.bandInferred.band] || "", via: c.bandInferred.sector };
    return null;
  }
  // texto da banda para a tabela ("B3 → 1800")
  function bandText(c) {
    var b = bandInfo(c);
    if (!b) return "";
    var s = b.num + " → " + (b.freq || "?");
    if (b.via) s += " (via setor " + b.via + ")";
    return s;
  }
  // ================= UI HELPERS =================
  function $(id) {
    return document.getElementById(id);
  }
  function showMsg(id, text, type) {
    var el = $(id);
    el.textContent = text;
    el.className = "msg " + (type || "ok");
  }
  function clearMsg(id) {
    var el = $(id);
    el.textContent = "";
    el.className = "msg";
  }
  function escapeHtml(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }
  // HTML de uma tabela simples (cabeçalho + linhas) dentro de .table-wrap
  function tableHtml(header, rows, cellFn, rowAttrFn) {
    if (!rows.length) return "";
    var parts = ['<div class="table-wrap"><table class="grid"><thead><tr>'];
    header.forEach(function (h) {
      parts.push("<th>" + escapeHtml(h) + "</th>");
    });
    parts.push("</tr></thead><tbody>");
    rows.forEach(function (r, ri) {
      parts.push("<tr" + (rowAttrFn ? rowAttrFn(r, ri) : "") + ">");
      header.forEach(function (h) {
        var v = cellFn ? cellFn(r, h) : r[h];
        var content =
          v && typeof v === "object" && v.html !== undefined
            ? v.html
            : v === undefined || v === null || v === ""
              ? '<span class="muted">—</span>'
              : escapeHtml(v);
        parts.push("<td>" + content + "</td>");
      });
      parts.push("</tr>");
    });
    parts.push("</tbody></table></div>");
    return parts.join("");
  }
  // copia o texto e mostra "Copiado!" no botão (com plano B)
  function copyText(text, btn) {
    var done = function (ok) {
      var original = btn.textContent;
      btn.textContent = ok ? "Copiado!" : "Selecione e copie";
      setTimeout(function () {
        btn.textContent = original;
      }, 1600);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard
        .writeText(text)
        .then(function () {
          done(true);
        })
        .catch(function () {
          fallbackCopy(text, done);
        });
    } else fallbackCopy(text, done);
  }
  // plano B para copiar (textarea + execCommand) quando a API do navegador não deixa
  function fallbackCopy(text, done) {
    try {
      var ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      var ok = document.execCommand("copy");
      document.body.removeChild(ta);
      done(ok);
    } catch (e) {
      done(false);
    }
  }
  function pos(r) {
    return "CN" + r.cab + "/SRN" + r.srn + "/SLOT" + r.slot;
  }
  // ================= RODADA 1 =================
  window.PL_TOOL = window.PL_TOOL || {};
  window.PL_TOOL.cmds = ROUND1_CMDS.slice();
  window.PL_TOOL.run1 = function (t) {
    $("in1").value = t;
    $("btn1").click();
  };
  var round2Cmds = [];
  // BASEBANDEQM (card abaixo do Dimensionamento BBP): bbEqs = lidos no LST BASEBANDEQM (rodada 1) [{id, tp ULDL|UL|DL, dem}]
  // edições: bbNew = novos [{id, tp, dem, brds:[chave CN_SRN_SN]}] · bbDel = removidos {"id|tp":1} · bbBrd = placas depois da edição {"id|tp":[chaves]}
  var bbEqs = [],
    bbNew = [],
    bbDel = {},
    bbBrd = {};
  // secDet = detalhe de cada SECTOR lido na rodada 2 (LST SECTOR:SECTORID=n): { id: { name, ants:[{k,ch}], eqs:[ids] } }
  var secDet = {};
  $("btn1").addEventListener("click", function () {
    var lines = normalize($("in1").value).split(/\r?\n/);
    boards = {};
    cells = {};
    var found = {},
      counts = {},
      excluded = 0;
    ROUND1_SECTIONS.forEach(function (s) {
      var p = s.byCmd ? parseByCmd($("in1").value, s.cmd) : parseTitledTables(lines, s.title);
      found[s.key] = p && p.rows.length ? p.rows : null;
      counts[s.key] = found[s.key] ? found[s.key].length : 0;
    });
    // coleta antiga (histórico de antes da v8.9) com DSP SECTOR: ainda aceita, com as portas e a faixa TX/RX
    var oldSec = parseTitledTables(lines, "Display Sector State");
    found.sectorDsp = oldSec && oldSec.rows.length ? oldSec.rows : null;
    secDet = {};
    var brdCmds = [],
      bbCmds = [];
    (found.brd || []).forEach(function (r) {
      var cab = col(r, "Cabinet No."),
        srn = col(r, "Subrack No."),
        slot = col(r, "Slot No.");
      if (slot === undefined) return;
      if (isExcluded(slot)) {
        excluded++;
        return;
      }
      var b = getOrCreate(cab, srn, slot);
      b.configType = col(r, "Config Type");
      b.subBoardType = col(r, "SubBoard Type");
      b.adminState = col(r, "Administrative State");
      b.standbyStatus = col(r, "Standby Status");
      b.opState = col(r, "Operational State");
      b.alarmStatus = col(r, "Alarm Status");
      b.availStatus = col(r, "Availability Status");
      b.workMode = col(r, "WorkMode");
      var c = "DSP BRDMFRINFO:CN=" + cab + ",SRN=" + srn + ",SN=" + slot + ";";
      if (brdCmds.indexOf(c) === -1) brdCmds.push(c);
    });
    bbEqs = [];
    bbNew = [];
    bbDel = {};
    bbBrd = {};
    (found.bbeq || []).forEach(function (r) {
      var id = col(r, "Baseband Equipment ID");
      if (id === undefined || id === "") return;
      var type = (col(r, "Baseband Equipment Type") || "").trim();
      var tp = type === "Combined UL and DL" || type === "ULDL" ? "ULDL" : type === "UL" ? "UL" : type === "DL" ? "DL" : null;
      if (tp) bbEqs.push({ id: String(id), tp: tp, dem: demCode(col(r, "UMTS UL Demodulation Mode")) });
      if (tp) {
        var c = "LST BASEBANDEQM:BASEBANDEQMID=" + id + ",BASEBANDEQMTYPE=" + tp + ";";
        if (bbCmds.indexOf(c) === -1) bbCmds.push(c);
      }
    });
    (found.bbp || []).forEach(function (r) {
      var slot = col(r, "Slot No.");
      if (slot === undefined || isExcluded(slot)) return;
      getOrCreate(col(r, "Cabinet No."), col(r, "Subrack No."), slot).bbpWorkStandard = col(r, "Base Band Work Standard");
    });
    (found.cell || []).forEach(function (r) {
      var id = col(r, "Local Cell ID");
      if (id === undefined || id === "") return;
      var c = getCell(id, "LTE");
      c.cellName = col(r, "Cell Name");
      c.nbiot = col(r, "NB-IoT Cell Flag");
      c.band = nn(col(r, "Frequency band"));
      c.dlEarfcn = nn(col(r, "Downlink EARFCN"));
      c.ulBandwidth = nn(col(r, "Uplink bandwidth"));
      c.dlBandwidth = nn(col(r, "Downlink bandwidth"));
      c.cellId = nn(col(r, "Cell ID"));
      c.pci = nn(col(r, "Physical cell ID"));
      c.rsi = nn(col(r, "Root sequence index"));
      c.txrx = nn(col(r, "Cell transmission and reception mode"));
      c.crsPort = nn(col(r, "CRS Port Number"));
      c.activeState = nn(col(r, "Cell active state"));
      c.adminState = nn(col(r, "Cell admin state"));
      c.fromSource = true;
    });
    (found.sec || []).forEach(function (r) {
      var id = col(r, "Local cell ID");
      if (id === undefined || id === "") return;
      var c = getCell(id, "LTE");
      c.links.push({
        src: "CELL",
        sec: col(r, "Sector equipment ID"),
        bb: col(r, "Baseband equipment ID"),
        rs: col(r, "Reference signal power(0.1dBm)")
      });
      refreshCell(c);
    });
    (found.prb || []).forEach(function (r) {
      var id = col(r, "Local Cell ID");
      if (id === undefined || id === "") return;
      var c = getCell(id, "LTE");
      c.links.push({
        src: "PRB",
        prb: col(r, "PRB ID"),
        sec: col(r, "Sector Equipment ID"),
        bb: col(r, "Baseband Equipment ID"),
        rs: col(r, "Reference Signal Power(0.1dBm)")
      });
      refreshCell(c);
    });
    // LampSite: EUSECTOREQMGROUP (baseband/RS do grupo) + EUSECTOREQMID2GROUP (Sector Equipment de cada grupo)
    var eqGrp = {};
    (found.eugrp || []).forEach(function (r) {
      var id = colAny(r, ["Local cell ID"]),
        g = colAny(r, ["Sector equipment group ID"]);
      if (id === undefined || id === "") return;
      var rs = nn(colAny(r, ["Reference signal power(0.1dBm)"]));
      eqGrp[id + "_" + g] = { bb: nn(colAny(r, ["Baseband equipment ID"])), rs: rs === "32767" ? "" : rs, used: false };
    });
    (found.eugri || []).forEach(function (r) {
      var id = colAny(r, ["Local cell ID"]),
        g = colAny(r, ["Sector equipment group ID"]),
        se = nn(colAny(r, ["Sector equipment ID"]));
      if (id === undefined || id === "" || se === "") return;
      var gi = eqGrp[id + "_" + g] || {},
        c = getCell(id, "LTE");
      gi.used = true;
      c.links.push({ src: "GRP", grp: g, sec: se, bb: gi.bb || "", rs: gi.rs || "" });
      c.sectorGroup = true;
      refreshCell(c);
    });
    Object.keys(eqGrp).forEach(function (k) {
      // grupo sem item lido: liga só a baseband
      if (eqGrp[k].used) return;
      var c = getCell(k.split("_")[0], "LTE");
      c.links.push({ src: "GRP", grp: k.split("_")[1], bb: eqGrp[k].bb, rs: eqGrp[k].rs });
      c.sectorGroup = true;
      refreshCell(c);
    });
    (found.uloc || []).forEach(function (r) {
      var id = col(r, "Local Cell ID");
      if (id === undefined || id === "") return;
      var c = getCell(id, "UMTS");
      c.cellName = nn(col(r, "Cell Name"));
      c.cellId = nn(col(r, "Cell ID"));
      c.localCellType = nn(col(r, "Local Cell Type"));
      c.cellScale = nn(col(r, "Cell Scale Indication"));
      c.dlBbId = nn(col(r, "DL Baseband Equipment ID"));
      c.radius = nn(col(r, "Local Cell Radius(m)"));
      c.links.push({ src: "ULOCELL", bb: nn(col(r, "UL Baseband Equipment ID")) });
      refreshCell(c);
      c.fromSource = true;
    });
    (found.ulocs || []).forEach(function (r) {
      var id = col(r, "Local Cell ID");
      if (id === undefined || id === "") return;
      var c = getCell(id, "UMTS");
      c.dlEarfcn = nn(col(r, "DL Frequency Channel Number"));
      c.ulUarfcn = nn(col(r, "UL Frequency Channel Number"));
      c.localCellStatus = nn(col(r, "Local Cell Status"));
      c.activeState = nn(col(r, "Cell Operation Status"));
      c.adminState = nn(col(r, "Local Cell Administration Status"));
      if (!c.cellId) c.cellId = nn(col(r, "Cell ID"));
    });
    (found.ulsec || []).forEach(function (r) {
      var id = col(r, "Local Cell ID"),
        se = nn(col(r, "Sector Equipment ID"));
      if (id === undefined || id === "" || se === "") return;
      var c = getCell(id, "UMTS");
      var mp = nn(col(r, "Max Output Power(0.1dBm)")),
        pr = nn(col(r, "Sector Equipment Property"));
      c.links.push({ src: "ULSEC", sec: se, maxPower: mp, prop: pr });
      c.maxPower = uniq(
        c.links
          .filter(function (l) {
            return l.src === "ULSEC";
          })
          .map(function (l) {
            return l.maxPower;
          })
      ).join(" | ");
      c.secEqProp = uniq(
        c.links
          .filter(function (l) {
            return l.src === "ULSEC";
          })
          .map(function (l) {
            return l.prop;
          })
      ).join(" | ");
      refreshCell(c);
    });
    inferNbBands();
    parsePhys(found, lines);
    physDirty = true;
    autoNrBaseband();
    Object.keys(phys.rrus).forEach(function (k) {
      var u = phys.rrus[k];
      getOrCreate(u.cab, u.srn, u.slot);
      var c = "DSP BRDMFRINFO:CN=" + u.cab + ",SRN=" + u.srn + ",SN=" + u.slot + ";";
      if (brdCmds.indexOf(c) === -1) brdCmds.push(c);
    });
    $("check1").innerHTML = ROUND1_SECTIONS.map(function (s) {
      var ok = !!found[s.key];
      var cls = ok ? "ok" : s.required ? "miss" : "opt";
      return (
        '<div class="' +
        cls +
        '">' +
        (ok ? "✓ " : s.required ? "✗ " : "○ ") +
        escapeHtml(s.cmd) +
        (ok ? " — " + counts[s.key] + " registro(s)" : s.required ? " — não encontrado" : " — não encontrado (opcional)") +
        "</div>"
      );
    }).join("");
    var missingReq = ROUND1_SECTIONS.filter(function (s) {
      return s.required && !found[s.key];
    });
    var anyCells = Object.keys(cells).length > 0;
    if (!found.brd && !found.bbeq && !anyCells) {
      showMsg("msg1", "Não reconheci nenhuma resposta. Confira se colou as saídas completas.", "warn");
      round1Done = false;
      lockRound2();
      renderConsolidated();
      return;
    }
    var cl = sortedCells();
    var msg =
      Object.keys(boards).length +
      " placa(s), " +
      cl.length +
      " célula(s) lidas (" +
      cl.filter(function (c) {
        return cellTech(c) === "LTE";
      }).length +
      " LTE, " +
      cl.filter(function (c) {
        return cellTech(c) === "NB-IoT";
      }).length +
      " NB-IoT, " +
      cl.filter(function (c) {
        return cellTech(c) === "UMTS";
      }).length +
      " UMTS, " +
      cl.filter(function (c) {
        return cellTech(c) === "NR";
      }).length +
      " NR).";
    if (excluded) msg += " " + excluded + " placa(s) ignorada(s) (slots " + EXCLUDED_SLOTS.join(", ") + ").";
    if (!anyCells) msg += "\nNenhuma célula encontrada — confira LST CELL / LST ULOCELL.";
    if (missingReq.length)
      msg +=
        "\nFaltou: " +
        missingReq
          .map(function (s) {
            return s.cmd;
          })
          .join(", ") +
        " — cole de novo com eles e reprocesse.";
    showMsg("msg1", msg, missingReq.length || !anyCells ? "warn" : "ok");
    $("step1").classList.toggle("done", !missingReq.length && anyCells);
    det1Ready = true;
    det2Ready = false;
    $("det2Body").innerHTML = "";
    var ulCmds = sortedCells()
      .filter(function (c) {
        return c.tech === "UMTS";
      })
      .map(function (c) {
        return "LST ULOCELL:MODE=LOCALCELL,ULOCELLID=" + c.localCellId + ";";
      });
    // DSP CLKSTAT precisa da placa de controle (sem parâmetro dá erro): vai na Rodada 2 com o slot lido no DSP BRD — igual à aba 2 · Status do site
    var mpts = Object.keys(boards)
      .map(function (k) {
        return boards[k];
      })
      .filter(function (b) {
        return /MPT|GTMU|MDUC/i.test(b.configType || "");
      });
    var mpt =
      mpts.filter(function (b) {
        return /active/i.test(b.standbyStatus || "") && !/standby/i.test(b.standbyStatus || "");
      })[0] || mpts[0];
    // já veio na Rodada 1 (o Executar no MAE acrescenta depois do DSP BRD)? então não repete na Rodada 2
    var clkInR1 = /%%(?:\/\*\d+\*\/)?\s*DSP CLKSTAT:\s*SRN/i.test($("in1").value || "");
    var clkCmds = clkInR1 ? [] : ["DSP CLKSTAT:SRN=" + (mpt ? mpt.srn : "0") + ",SN=" + (mpt ? mpt.slot : "7") + ";"]; // sem MPT no DSP BRD: padrão slot 7
    // LST SECTOR aberto por setor: traz as portas de antena (RRU/porta) e os SECTOREQMs de cada SECTOR
    var secCmds = (found.sector || [])
      .map(function (r) {
        return nn(col(r, "Sector ID"));
      })
      .filter(function (id, i, a) {
        return id !== "" && a.indexOf(id) === i;
      })
      .map(function (id) {
        return "LST SECTOR:SECTORID=" + id + ";";
      });
    round2Cmds = brdCmds.concat(bbCmds, ulCmds, secCmds, clkCmds);
    round1Done = true;
    $("step2").classList.remove("locked");
    $("instr2").innerHTML =
      "Rode os <strong>" +
      round2Cmds.length +
      "</strong> comandos abaixo (" +
      brdCmds.length +
      " DSP BRDMFRINFO + " +
      bbCmds.length +
      " LST BASEBANDEQM" +
      (ulCmds.length ? " + " + ulCmds.length + " LST ULOCELL" : "") +
      (secCmds.length ? " + " + secCmds.length + " LST SECTOR" : "") +
      (clkCmds.length ? " + DSP CLKSTAT" : "") +
      ") e cole <strong>todas as respostas juntas</strong>.";
    $("cmdsRound2").textContent = round2Cmds.join("\n");
    $("cmdsRound2Box").style.display = "";
    $("in2").disabled = false;
    $("btn2").disabled = false;
    renderConsolidated();
  });
  $("copyRound2").addEventListener("click", function (e) {
    copyText(round2Cmds.join("\n"), e.target);
  });
  // trava a Rodada 2 até a Rodada 1 ser processada
  function lockRound2() {
    $("step2").classList.add("locked");
    $("cmdsRound2Box").style.display = "none";
    $("in2").disabled = true;
    $("btn2").disabled = true;
  }
  // banda do NB-IoT pelo setor: usa a banda da célula LTE que divide o mesmo setor
  function inferNbBands() {
    var bySector = {};
    sortedCells().forEach(function (c) {
      if (c.tech === "LTE" && c.band)
        c.sectorEqms.forEach(function (s) {
          if (!bySector[s]) bySector[s] = c;
        });
    });
    sortedCells().forEach(function (c) {
      c.bandInferred = null;
      if (c.tech !== "LTE" || c.band) return;
      for (var i = 0; i < c.sectorEqms.length; i++) {
        var host = bySector[c.sectorEqms[i]];
        if (host && host !== c) {
          c.bandInferred = { band: host.band, sector: c.sectorEqms[i] };
          break;
        }
      }
    });
  }
  // ================= RODADA 2 =================
  // Extrai as posições de uma resposta de LST BASEBANDEQM:BASEBANDEQMID=...
  // Formatos aceitos:
  //  a) campo = valor com Cabinet/Subrack/Slot (uma placa)
  //  b) tabela "List Baseband Equipment Board Configuration" (uma ou várias placas)
  //  c) tabela "List Baseband Equipment Configuration" com colunas de slot
  function basebandPositions(block, cmdId, cmdType) {
    var blines = normalize(block).split(/\r?\n/);
    var fv = parseFieldValueBlock(block);
    var id = fv["Baseband Equipment ID"] !== undefined && fv["Baseband Equipment ID"] !== "" ? fv["Baseband Equipment ID"] : cmdId;
    var type = fv["Baseband Equipment Type"] || cmdType || "";
    var out = [],
      seen = {};
    function add(cab, srn, slot, pid, ptype) {
      if (slot === undefined || slot === "") return;
      var k = key(cab, srn, slot) + "#" + pid;
      if (seen[k]) return;
      seen[k] = 1;
      out.push({ cab: cab, srn: srn, slot: slot, id: String(pid), type: ptype });
    }
    var boardTbl = parseTitledTables(blines, "List Baseband Equipment Board Configuration");
    if (boardTbl)
      boardTbl.rows.forEach(function (r) {
        add(col(r, "Cabinet No."), col(r, "Subrack No."), col(r, "Slot No."), id, type);
      });
    var cfgTbl = parseTitledTables(blines, "List Baseband Equipment Configuration");
    if (cfgTbl)
      cfgTbl.rows.forEach(function (r) {
        var rid = col(r, "Baseband Equipment ID");
        add(
          col(r, "Cabinet No."),
          col(r, "Subrack No."),
          col(r, "Slot No."),
          rid !== undefined && rid !== "" ? rid : id,
          col(r, "Baseband Equipment Type") || type
        );
      });
    if (!out.length && fv["Slot No."] !== undefined) add(fv["Cabinet No."], fv["Subrack No."], fv["Slot No."], id, type);
    return out;
  }
  // resposta do LST SECTOR:SECTORID=n: nome, portas de antena (tabela "List Sector Antenna Configuration",
  // sem a coluna Sector ID — por isso o setor vem do eco do comando) e os SECTOREQMs que usam este SECTOR
  function parseSectorDetail(block, id) {
    var bl = normalize(block).split(/\r?\n/),
      fv = parseFieldValueBlock(block);
    if (!/RETCODE\s*=\s*0\b/.test(block)) return null;
    var out = { id: String(id), name: nn(fv["Sector Name"] || ""), ants: [], eqs: [] };
    var at = parseTitledTables(bl, "List Sector Antenna Configuration");
    (at ? at.rows : []).forEach(function (r) {
      var k = rkey(col(r, "Cabinet No."), col(r, "Subrack No."), col(r, "Slot No.")),
        ch = nn(col(r, "Antenna Channel No.")) || "BEAM";
      if (
        !out.ants.some(function (a) {
          return a.k === k && a.ch === ch;
        })
      )
        out.ants.push({ k: k, ch: ch });
    });
    // SECTOREQMs: formato vertical ("Sector Equipment ID  =  60") ou tabela quando há mais de um
    var re = /Sector Equipment ID\s*=\s*(\d+)/g,
      mm;
    while ((mm = re.exec(block))) if (out.eqs.indexOf(mm[1]) < 0) out.eqs.push(mm[1]);
    var et = parseTitledTables(bl, "List Sector Equipment Configuration");
    (et ? et.rows : []).forEach(function (r) {
      var v = nn(col(r, "Sector Equipment ID"));
      if (v !== "" && out.eqs.indexOf(String(v)) < 0) out.eqs.push(String(v));
    });
    return out;
  }
  var TYPE_LABEL = { "ULDL": "Combined UL and DL", "UL": "UL", "DL": "DL" };
  // UMTS UL Demodulation Mode por Baseband Equipment (2 = 2 canais/2R, 4 = 4 canais/4R) — rodada 2
  var bbDemod = {};
  $("btn2").addEventListener("click", function () {
    if (!round1Done) return;
    var blocks = splitBlocksByCommand($("in2").value);
    var mfr = 0,
      bbPos = [],
      ignored = 0,
      ulPw = 0,
      secN = 0;
    secDet = {};
    Object.keys(boards).forEach(function (k) {
      boards[k].basebandList = [];
    });
    bbDemod = {};
    blocks.forEach(function (block) {
      var cmd = extractCommand(block);
      if (!cmd) return; // cabeçalho antes do 1º comando
      var m;
      if ((m = cmd.match(/DSP BRDMFRINFO:CN=(\d+),SRN=(\d+),SN=(\d+)/i))) {
        if (isExcluded(m[3])) return;
        var f = parseFieldValueBlock(block);
        if (!f["Type"] && !f["Description"]) {
          ignored++;
          return;
        }
        var b = getOrCreate(m[1], m[2], m[3]);
        b.mfrType = f["Type"];
        b.serialNumber = f["Serial Number"];
        b.description = f["Description"];
        b.dateManufacture = f["Date of Manufacture"];
        b.vendor = f["Vendor"];
        b.issueNumber = f["Issue Number"];
        mfr++;
      } else if ((m = cmd.match(/LST BASEBANDEQM:BASEBANDEQMID=(\d+)(?:,BASEBANDEQMTYPE=(\w+))?/i))) {
        var dm = /(\d)\s*-?\s*Channels?\s+Demodulation/i.exec(String(parseFieldValueBlock(block)["UMTS UL Demodulation Mode"] || ""));
        if (dm) bbDemod[m[1]] = Math.max(bbDemod[m[1]] || 0, +dm[1]);
        var positions = basebandPositions(block, m[1], TYPE_LABEL[(m[2] || "").toUpperCase()] || "");
        if (!positions.length) {
          ignored++;
          return;
        }
        positions.forEach(function (p) {
          if (isExcluded(p.slot)) return;
          var bd = getOrCreate(p.cab, p.srn, p.slot);
          if (
            !bd.basebandList.some(function (x) {
              return x.id === p.id && x.type === p.type; // mesmo ID em UL e DL (3G) = duas entradas (antes o DL sumia)
            })
          )
            bd.basebandList.push({ id: p.id, type: p.type });
          bbPos.push(p);
        });
      } else if ((m = cmd.match(/LST ULOCELL:.*ULOCELLID=(\d+)/i))) {
        var uf = parseFieldValueBlock(block),
          uc = cells["UMTS:" + m[1]],
          ump = uf["Max Output Power(0.1dBm)"];
        if (!uc || ump === undefined) {
          ignored++;
          return;
        }
        uc.locMaxPower = nn(ump);
        ulPw++;
        var use = nn(uf["Sector Equipment ID"]);
        if (
          use !== "" &&
          !uc.links.some(function (l) {
            return l.src === "ULSEC" && String(l.sec) === String(use);
          })
        ) {
          uc.links.push({ src: "ULSEC", sec: use, maxPower: "", prop: nn(uf["Sector Equipment Property"]) });
          refreshCell(uc);
        }
      } else if ((m = cmd.match(/LST SECTOR:\s*SECTORID=(\d+)/i))) {
        if (!/RETCODE/.test(block)) return; // eco do comando sem resposta (cópia do MAE repete o comando)
        var sd = parseSectorDetail(block, m[1]);
        if (!sd) {
          ignored++;
          return;
        }
        secDet[m[1]] = sd;
        secN++;
      } else ignored++;
    });
    autoNrBaseband();
    if (phys) {
      sectorFinish();
      physDirty = true;
    }
    if (!mfr && !bbPos.length && !ulPw && !secN) {
      showMsg(
        "msg2",
        "Não reconheci nenhuma resposta de DSP BRDMFRINFO, LST BASEBANDEQM:BASEBANDEQMID=... nem LST SECTOR:SECTORID=... Confira se colou os blocos completos, com as linhas %%/*...*/.",
        "warn"
      );
      $("step2").classList.remove("done");
      renderConsolidated();
      return;
    }
    var orphanCells = sortedCells().filter(function (c) {
      return !boardsForCell(c).length;
    });
    var multi = allBasebandIds().filter(function (id) {
      return boardsForBaseband(id).length > 1;
    });
    var msg =
      mfr +
      " placa(s) com dados de fabricação; " +
      bbPos.length +
      " posição(ões) de baseband" +
      (ulPw ? "; " + ulPw + " célula(s) 3G com Max Output Power" : "") +
      (secN ? "; " + secN + " SECTOR(s) com as portas de antena" : "") +
      ".";
    if (multi.length)
      msg +=
        "\nBaseband com mais de uma placa: " +
        multi
          .map(function (id) {
            return "BB " + id + " (" + boardsForBaseband(id).map(pos).join(JOIN) + ")";
          })
          .join("; ");
    if (ignored) msg += "\n" + ignored + " bloco(s) não reconhecido(s) (ex.: slot vazio ou comando com falha).";
    if (orphanCells.length)
      msg +=
        "\n" +
        orphanCells.length +
        " célula(s) sem placa: " +
        orphanCells
          .map(function (c) {
            return cellTech(c) + " " + c.localCellId;
          })
          .join(", ");
    showMsg("msg2", msg, ignored || orphanCells.length ? "warn" : "ok");
    $("step2").classList.toggle("done", !orphanCells.length);
    det2Ready = true;
    physDirty = true;
    renderConsolidated();
  });
  // ================= CONSOLIDAÇÃO =================
  function sortedBoards() {
    return Object.keys(boards)
      .map(function (k) {
        return boards[k];
      })
      .sort(function (a, b) {
        return +a.cab - +b.cab || +a.srn - +b.srn || +a.slot - +b.slot;
      });
  }
  // células em ordem: LTE, NR, UMTS e por Local Cell ID
  function sortedCells() {
    return Object.keys(cells)
      .map(function (k) {
        return cells[k];
      })
      .sort(function (a, b) {
        var o = { LTE: 0, NR: 1, UMTS: 2 };
        return (o[a.tech] || 0) - (o[b.tech] || 0) || +a.localCellId - +b.localCellId;
      });
  }
  // placas que atendem um Baseband Equipment
  function boardsForBaseband(bbId) {
    return sortedBoards().filter(function (b) {
      return b.basebandList.some(function (x) {
        return x.id === String(bbId);
      });
    });
  }
  // placas que atendem uma célula (pelos basebands dela)
  function boardsForCell(c) {
    var out = [];
    c.basebandIds.forEach(function (id) {
      boardsForBaseband(id).forEach(function (b) {
        if (out.indexOf(b) === -1) out.push(b);
      });
    });
    return out;
  }
  // todos os Baseband Equipment do site (das placas e das células)
  function allBasebandIds() {
    var ids = [];
    sortedBoards().forEach(function (b) {
      b.basebandList.forEach(function (x) {
        ids.push(x.id);
      });
    });
    sortedCells().forEach(function (c) {
      c.basebandIds.forEach(function (x) {
        ids.push(x);
      });
    });
    return uniq(ids).sort(function (a, b) {
      return +a - +b;
    });
  }
  function bbColor(id) {
    var i = allBasebandIds().indexOf(String(id));
    return i === -1 ? null : PALETTE[i % PALETTE.length];
  }
  // tipo(s) do Baseband Equipment (UL/DL…)
  function bbTypeOf(id) {
    var t = [];
    sortedBoards().forEach(function (b) {
      b.basebandList.forEach(function (x) {
        if (x.id === String(id)) t.push(x.type);
      });
    });
    return uniq(t).join("/");
  }
  // Uma linha por Baseband × célula; todas as placas do baseband ficam na mesma linha
  function buildRows() {
    var out = [],
      usedCells = {},
      usedBoards = {};
    var allCells = sortedCells();
    allBasebandIds().forEach(function (bb) {
      var bList = boardsForBaseband(bb);
      var cList = allCells.filter(function (c) {
        return c.basebandIds.indexOf(bb) !== -1;
      });
      bList.forEach(function (b) {
        usedBoards[key(b.cab, b.srn, b.slot)] = 1;
      });
      if (!cList.length) {
        if (bList.length) out.push({ bb: bb, boards: bList, cell: null });
        return;
      }
      cList.forEach(function (c) {
        usedCells[c.k] = 1;
        out.push({ bb: bb, boards: bList, cell: c, orphan: !bList.length });
      });
    });
    sortedBoards().forEach(function (b) {
      if (usedBoards[key(b.cab, b.srn, b.slot)]) return;
      var u = phys && phys.rrus[rkey(b.cab, b.srn, b.slot)];
      if (!u) {
        out.push({ bb: null, boards: [b], cell: null });
        return;
      }
      var cl = cellsForRru(u.k);
      if (!cl.length) {
        out.push({ bb: null, boards: [b], cell: null, rru: u });
        return;
      }
      cl.forEach(function (c) {
        out.push({ bb: null, boards: [b], cell: c, rru: u });
      });
    });
    allCells.forEach(function (c) {
      if (!usedCells[c.k]) out.push({ bb: null, boards: [], cell: c, orphan: true });
    });
    return out;
  }
  // junta um campo de várias placas num texto (" + ")
  function joinBoards(bs, fn, sep) {
    if (bs.length === 1) {
      var v1 = fn(bs[0]);
      return v1 === undefined || v1 === null ? "" : v1;
    }
    return bs
      .map(function (b) {
        var v = fn(b);
        return v === undefined || v === null || v === "" ? "?" : v;
      })
      .join(sep || JOIN);
  }
  // junta um campo de várias placas em HTML (uma por linha)
  function joinHtml(bs, fn) {
    if (bs.length === 1) {
      var v1 = fn(bs[0]);
      return v1 === undefined || v1 === null ? "" : v1;
    }
    return {
      html: bs
        .map(function (b) {
          var v = fn(b);
          return v === undefined || v === null || v === "" ? '<span class="muted">?</span>' : escapeHtml(v);
        })
        .join('<span class="sep">+</span>')
    };
  }
  var RESULT_COLS = [
    "Baseband Equipment",
    "Posição",
    "Modelo",
    "Padrão ativo",
    "Local Cell ID",
    "Cell Name",
    "Frequency band",
    "Downlink EARFCN",
    "Uplink bandwidth",
    "Sector Eq.",
    "RRU / AAU",
    "Description"
  ];
  // RRUs/AAUs que atendem a célula (pelo diagrama da Conexão física)
  function rrusForCell(c) {
    if (!pModel || !pModel.nodes["C:" + c.k]) return [];
    var b = reach("C:" + c.k, pModel.bwd, true);
    return pModel.order.R.filter(function (id) {
      return b[id] && !pModel.nodes[id].isNew;
    }).map(function (id) {
      return pModel.nodes[id].u;
    });
  }
  function rruLabel(u) {
    var n = rruEdits[u.k] !== undefined ? rruEdits[u.k] : u.name;
    return n || "CN" + u.cab + "/SRN" + u.srn + "/SLOT" + u.slot;
  }
  // valor de uma coluna da tabela consolidada (tela ou exportação CSV)
  function resultValue(r, h, forExport) {
    var bs = r.boards || [],
      c = r.cell;
    switch (h) {
      case "Baseband Equipment":
        if (r.bb === null || r.bb === undefined) return "";
        if (forExport) return r.bb;
        var tp = bbTypeOf(r.bb);
        return {
          html:
            '<span class="bb-badge">' +
            escapeHtml(r.bb) +
            "</span>" +
            (tp && tp !== "Combined UL and DL" ? '<span class="bb-type">' + escapeHtml(tp) + "</span>" : "")
        };
      case "Posição":
        if (!bs.length) return forExport ? "SEM PLACA" : { html: '<span class="tag-warn">⚠ sem placa</span>' };
        return forExport ? joinBoards(bs, pos) : joinHtml(bs, pos);
      case "Modelo":
        if (!bs.length) return "";
        return forExport
          ? joinBoards(bs, function (b) {
              return b.mfrType;
            })
          : joinHtml(bs, function (b) {
              return b.mfrType;
            });
      case "Padrão ativo":
        if (r.rru) return r.rru.mode || "";
        return uniq(
          bs.map(function (b) {
            return simplifyWorkStandard(b.bbpWorkStandard);
          })
        ).join(" / ");
      case "Local Cell ID":
        return c ? c.localCellId : "";
      case "Cell Name":
        if (!c) return "";
        if (forExport) return c.cellName || "";
        var t = cellTech(c),
          tag = "";
        if (t === "NB-IoT")
          tag = '<span class="tag tag-nb">NB-IoT' + (c.prbIds.length ? " PRB " + escapeHtml(c.prbIds.join(",")) : "") + "</span>";
        if (t === "UMTS") tag = '<span class="tag tag-umts">UMTS</span>';
        if (t === "NR") tag = '<span class="tag tag-nr">NR' + (c.pci ? " PCI " + escapeHtml(c.pci) : "") + "</span>";
        return { html: escapeHtml(c.cellName || "") + tag };
      case "Frequency band":
        if (!c) return "";
        var bi = bandInfo(c);
        if (forExport || !bi || !bi.via) return bandText(c);
        return { html: escapeHtml(bi.num + " → " + bi.freq) + '<span class="tag-inf">(via setor ' + escapeHtml(bi.via) + ")</span>" };
      case "Downlink EARFCN":
        return c ? c.dlEarfcn : "";
      case "Uplink bandwidth":
        return c ? c.ulBandwidth : "";
      case "Sector Eq.":
        return c ? c.sectorEqms.join(", ") : "";
      case "RRU / AAU":
        if (r.rru && !c) return rruLabel(r.rru);
        if (!c) return "";
        return rrusForCell(c).map(rruLabel).join(", ");
      case "Description":
        if (!bs.length) return "";
        return forExport
          ? joinBoards(
              bs,
              function (b) {
                return b.description;
              },
              " | "
            )
          : joinHtml(bs, function (b) {
              return b.description;
            });
    }
  }
  // texto da linha inteira (para a pesquisa)
  function rowText(r) {
    var t = RESULT_COLS.map(function (h) {
      var v = resultValue(r, h, true);
      return v === undefined || v === null ? "" : v;
    }).join(" ");
    if (r.cell) t += " " + cellTech(r.cell) + " prb " + r.cell.prbIds.join(" ");
    return t.toLowerCase();
  }
  // linha com pendência? (sem placa, sem baseband, placa sem Rodada 2…)
  function isIssue(r) {
    return !!(
      r.orphan ||
      (r.boards || []).some(function (b) {
        return !b.mfrType;
      }) ||
      (r.cell && !r.cell.basebandIds.length) ||
      (r.cell && !r.cell.fromSource)
    );
  }
  var bbFilter = null;
  // legenda dos Baseband Equipment (cor, placas e células)
  function renderLegend() {
    var ids = allBasebandIds(),
      cl = sortedCells();
    $("legend").innerHTML =
      ids
        .map(function (id) {
          var nb = boardsForBaseband(id).map(pos).join(JOIN) || "sem placa";
          var mine = cl.filter(function (c) {
            return c.basebandIds.indexOf(id) !== -1;
          });
          var techs = uniq(mine.map(cellTech)).join("/");
          return (
            '<div class="item' +
            (bbFilter === id ? " active" : "") +
            '" data-bb="' +
            escapeHtml(id) +
            '" style="--bbc:' +
            bbColor(id) +
            '">' +
            '<span class="sw"></span><strong>BB ' +
            escapeHtml(id) +
            '</strong><span class="muted">' +
            escapeHtml(nb) +
            " · " +
            mine.length +
            " célula(s)" +
            (techs ? " " + escapeHtml(techs) : "") +
            "</span></div>"
          );
        })
        .join("") + (ids.length ? '<div class="item' + (bbFilter === null ? " active" : "") + '" data-all="1">Todos</div>' : "");
  }
  $("legend").addEventListener("click", function (e) {
    var it = e.target.closest(".item");
    if (!it) return;
    if (it.hasAttribute("data-all")) {
      bbFilter = null;
      renderConsolidated();
      return;
    }
    var id = it.getAttribute("data-bb");
    bbFilter = bbFilter === id ? null : id;
    renderConsolidated();
  });
  // desenha a tabela consolidada (placa × célula) com filtros, pesquisa e pendências
  function renderConsolidated() {
    if (physDirty) {
      physDirty = false;
      renderPhys();
    }
    var bl = sortedBoards(),
      cl = sortedCells(),
      allRows = buildRows();
    var orphans = cl.filter(function (c) {
      return !boardsForCell(c).length;
    }).length;
    $("statTotal").textContent = bl.length;
    $("statModelo").textContent = bl.filter(function (b) {
      return b.mfrType;
    }).length;
    $("statBaseband").textContent = bl.filter(function (b) {
      return b.basebandList.length;
    }).length;
    $("statCells").textContent = cl.length;
    $("statLte").textContent = cl.filter(function (c) {
      return cellTech(c) === "LTE";
    }).length;
    $("statNb").textContent = cl.filter(function (c) {
      return cellTech(c) === "NB-IoT";
    }).length;
    $("statUmts").textContent = cl.filter(function (c) {
      return cellTech(c) === "UMTS";
    }).length;
    $("statNr").textContent = cl.filter(function (c) {
      return cellTech(c) === "NR";
    }).length;
    $("statCellsLinked").textContent = cl.length - orphans;
    $("statCellsOrphan").textContent = orphans;
    renderLegend();
    renderDetails();
    renderBbp();
    renderBbeq();
    var wrap = $("resultWrap");
    if (!allRows.length) {
      wrap.innerHTML = '<p class="empty-note">Ainda não há nada processado. Comece pela rodada 1.</p>';
      $("rowCount").textContent = "";
      return;
    }
    var q = $("filterInput").value.trim().toLowerCase();
    var tf = $("techFilter").value;
    var onlyCells = $("onlyCells").checked,
      onlyIssues = $("onlyIssues").checked;
    var rows = allRows.filter(function (r) {
      if (bbFilter !== null && r.bb !== bbFilter) return false;
      if (tf && (!r.cell || cellTech(r.cell) !== tf)) return false;
      if (onlyCells && !r.cell) return false;
      if (onlyIssues && !isIssue(r)) return false;
      if (q && rowText(r).indexOf(q) === -1) return false;
      return true;
    });
    var baseRows = rows;
    rows = xtApply("res", rows, resText);
    $("rowCount").textContent = rows.length + " de " + allRows.length + " linha(s)" + xtSummary("res");
    if (!rows.length) {
      wrap.innerHTML = '<p class="empty-note">Nenhuma linha corresponde ao filtro — use "Limpar filtros".</p>';
      return;
    }
    var prevKey = null;
    renderGrid(
      wrap,
      "res",
      RESULT_COLS,
      rows,
      function (r, h) {
        return resultValue(r, h, false);
      },
      function (r, i) {
        var cls = [],
          style = "";
        var color = r.bb !== null && r.bb !== undefined ? bbColor(r.bb) : r.rru ? physColorForRru(r.rru) : null;
        if (color) {
          cls.push("bb");
          style = ' style="--bbc:' + color + '"';
        }
        var k = (r.bb === null ? "-" : r.bb) + "|" + (r.boards || []).map(pos).join(",");
        if (i > 0 && k !== prevKey) cls.push("grp-start");
        prevKey = k;
        return (cls.length ? ' class="' + cls.join(" ") + '"' : "") + style;
      },
      function (r) {
        return (
          "res|" +
          (r.bb === null || r.bb === undefined ? "-" : r.bb) +
          "|" +
          (r.cell ? r.cell.k : "-") +
          "|" +
          (r.boards || []).map(pos).join(",") +
          "|" +
          (r.rru ? r.rru.k : "")
        );
      },
      renderConsolidated,
      { baseRows: baseRows, getText: resText }
    );
  }
  function resText(r, h) {
    var v = resultValue(r, h, true);
    return v === undefined || v === null ? "" : String(v);
  }
  var filterTimer = null;
  $("filterInput").addEventListener("input", function () {
    clearTimeout(filterTimer);
    filterTimer = setTimeout(renderConsolidated, 150);
  });
  ["techFilter", "onlyCells", "onlyIssues"].forEach(function (id) {
    $(id).addEventListener("change", renderConsolidated);
  });
  $("resClear").addEventListener("click", function () {
    xtReset("res", true);
    bbFilter = null;
    $("filterInput").value = "";
    $("techFilter").value = "";
    $("onlyCells").checked = false;
    $("onlyIssues").checked = false;
    renderConsolidated();
  });
  // ================= EXPORTAR CSV =================
  var SEP = ";";
  // valor pronto para CSV (aspas quando precisa)
  function csvEscape(v) {
    if (v === undefined || v === null) return "";
    var s = String(v);
    if (s.indexOf(SEP) !== -1 || /["\r\n]/.test(s)) s = '"' + s.replace(/"/g, '""') + '"';
    return s;
  }
  // exporta a tabela consolidada em CSV (separador ;, para o Excel)
  function toCsv() {
    var mainCols = xtCols("res", RESULT_COLS);
    var headers = mainCols.concat([
      "Tipo do Baseband",
      "Qtd. placas no Baseband",
      "Tecnologia",
      "Banda (nº)",
      "Frequência (MHz)",
      "PRB ID (NB-IoT)",
      "UL UARFCN (UMTS)",
      "Physical cell ID",
      "Root sequence index",
      "Cell transmission and reception mode",
      "Downlink bandwidth",
      "Cell ID",
      "Cell active/operation state",
      "Cell admin state",
      "Local Cell Status (UMTS)",
      "DL Baseband Equipment ID (UMTS)",
      "Sector equipment ID",
      "Reference signal power(0.1dBm)",
      "Max Output Power(0.1dBm) (UMTS)",
      "Sector Equipment Property (UMTS)",
      "Cabinet No.",
      "Subrack No.",
      "Slot No.",
      "Config Type",
      "SubBoard Type",
      "Administrative State",
      "Standby Status",
      "Operational State",
      "Alarm Status",
      "Availability Status",
      "WorkMode",
      "Serial Number",
      "Date of Manufacture",
      "Vendor",
      "Issue Number",
      "Base Band Work Standard (raw)"
    ]);
    var lines = [headers.join(SEP)];
    buildRows().forEach(function (r) {
      var bs = r.boards || [],
        c = r.cell || null;
      function bj(f) {
        return bs.length
          ? joinBoards(bs, function (b) {
              return b[f];
            }).replace(/^(\?( \+ )?)+$/, "")
          : "";
      }
      var main = mainCols.map(function (h) {
        return resultValue(r, h, true);
      });
      var bi = c ? bandInfo(c) : null;
      var extra = [
        r.bb !== null && r.bb !== undefined ? bbTypeOf(r.bb) : "",
        bs.length,
        c ? cellTech(c) : "",
        bi ? bi.num : "",
        bi ? bi.freq : "",
        c ? c.prbIds.join(" | ") : "",
        c && c.ulUarfcn,
        c && c.pci,
        c && c.rsi,
        c && c.txrx,
        c && c.dlBandwidth,
        c && c.cellId,
        c && c.activeState,
        c && c.adminState,
        c && c.localCellStatus,
        c && c.dlBbId,
        c ? c.sectorEqms.join(" | ") : "",
        c && c.rsPower,
        c && c.maxPower,
        c && c.secEqProp,
        bj("cab"),
        bj("srn"),
        bj("slot"),
        bj("configType"),
        bj("subBoardType"),
        bj("adminState"),
        bj("standbyStatus"),
        bj("opState"),
        bj("alarmStatus"),
        bj("availStatus"),
        bj("workMode"),
        bj("serialNumber"),
        bj("dateManufacture"),
        bj("vendor"),
        bj("issueNumber"),
        bs.length
          ? joinBoards(
              bs,
              function (b) {
                return b.bbpWorkStandard;
              },
              " | "
            )
          : ""
      ];
      lines.push(main.concat(extra).map(csvEscape).join(SEP));
    });
    return "\uFEFF" + lines.join("\r\n");
  }
  $("exportBtn").addEventListener("click", function () {
    if (!Object.keys(boards).length && !Object.keys(cells).length) {
      showMsg("exportMsg", "Processe a rodada 1 antes de exportar.", "warn");
      return;
    }
    var csv = toCsv(),
      fallback = $("csvFallbackWrap");
    try {
      var blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      var a = document.createElement("a");
      var d = new Date(),
        p2 = function (n) {
          return (n < 10 ? "0" : "") + n;
        };
      a.href = URL.createObjectURL(blob);
      a.download =
        "levantamento-placas-celulas_" +
        d.getFullYear() +
        p2(d.getMonth() + 1) +
        p2(d.getDate()) +
        "-" +
        p2(d.getHours()) +
        p2(d.getMinutes()) +
        ".csv";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () {
        URL.revokeObjectURL(a.href);
      }, 2000);
      showMsg("exportMsg", "CSV gerado (separador ';', UTF-8 — abre direto no Excel).", "ok");
      fallback.innerHTML = "";
    } catch (e) {
      showMsg("exportMsg", "Não consegui baixar o arquivo. Copie o CSV abaixo e cole numa planilha.", "warn");
      fallback.innerHTML =
        '<textarea readonly style="min-height:140px;margin-top:10px;">' +
        escapeHtml(csv) +
        "</textarea>" +
        '<div class="row"><button class="ghost" type="button" id="copyCsv">Copiar CSV</button></div>';
      $("copyCsv").addEventListener("click", function (ev) {
        copyText(csv, ev.target);
      });
    }
  });
  // ================= RESET =================
  window.PL_TOOL.reset = function () {
    phys = null;
    nrCells = {};
    rruEdits = {};
    newObjs = [];
    undoReset();
    chainOps = [];
    antOps = [];
    rmvSet = {};
    rstSet = {};
    secDet = {};
    bbEqs = [];
    bbNew = [];
    bbDel = {};
    bbBrd = {};
    antWire = null;
    rewire = null;
    physDirty = true;
    xtReset("res");
    xtReset("pt");
    xtReset("d1");
    xtReset("d2");
    det1Ready = false;
    det2Ready = false;
    boards = {};
    cells = {};
    round1Done = false;
    round2Cmds = [];
    bbFilter = null;
    $("in1").value = "";
    $("in2").value = "";
    ["msg1", "msg2", "exportMsg"].forEach(clearMsg);
    ["check1", "det1Body", "det2Body", "csvFallbackWrap"].forEach(function (id) {
      $(id).innerHTML = "";
    });
    $("step1").classList.remove("done");
    $("step2").classList.remove("done");
    $("filterInput").value = "";
    $("techFilter").value = "";
    lockRound2();
    renderConsolidated();
  };
  // ================= FILTRO / ORDENAÇÃO POR COLUNA (estilo Excel) =================
  var XT = {};
  function xtNew() {
    return { sort: null, dir: 1, f: {}, order: null, colSel: [], anchor: null, rowSel: {} };
  }
  function xtState(k) {
    return XT[k] || (XT[k] = xtNew());
  }
  // keepLayout = true: limpa só filtros/ordenação (mantém ordem das colunas e destaques)
  function xtReset(k, keepLayout) {
    var old = XT[k],
      n = xtNew();
    if (keepLayout && old) {
      n.order = old.order;
      n.colSel = old.colSel;
      n.anchor = old.anchor;
      n.rowSel = old.rowSel;
    }
    XT[k] = n;
  }
  function xtSummary(k) {
    var st = xtState(k),
      n = Object.keys(st.f).length;
    return (n ? " · " + n + " filtro(s) de coluna" : "") + (st.sort ? " · ordenado por " + st.sort + (st.dir > 0 ? " ▲" : " ▼") : "");
  }
  // compara dois valores (números como número, vazios no fim)
  function xtCmp(x, y) {
    var nx = Number(x),
      ny = Number(y);
    if (x !== "" && y !== "" && !isNaN(nx) && !isNaN(ny)) return nx - ny;
    if (x === "" && y !== "") return 1;
    if (y === "" && x !== "") return -1;
    return x.localeCompare(y, "pt-BR", { numeric: true, sensitivity: "base" });
  }
  // aplica os filtros de coluna (menos a coluna except, para montar o menu dela)
  function xtFilterRows(st, rows, getText, except) {
    return rows.filter(function (r) {
      for (var c in st.f) {
        if (c === except) continue;
        if (st.f[c].indexOf(getText(r, c)) === -1) return false;
      }
      return true;
    });
  }
  // filtra e ordena as linhas conforme o estado da tabela k
  function xtApply(k, rows, getText) {
    var st = xtState(k),
      out = xtFilterRows(st, rows, getText, null);
    if (st.sort) {
      var c = st.sort;
      out = out
        .map(function (r, i) {
          return [r, i];
        })
        .sort(function (a, b) {
          return xtCmp(getText(a[0], c), getText(b[0], c)) * st.dir || a[1] - b[1];
        })
        .map(function (x) {
          return x[0];
        });
    }
    return out;
  }
  // põe o botão ▾ (ordenar/filtrar) no título de cada coluna
  function xtDecorate(wrapEl, k, cols, baseRows, getText, rerender) {
    var st = xtState(k);
    wrapEl.querySelectorAll("thead th").forEach(function (th, i) {
      var c = cols[i];
      if (c === undefined) return;
      var b = document.createElement("button");
      b.type = "button";
      b.className = "xt-btn" + (st.f[c] ? " on" : "") + (st.sort === c ? " sorted" : "");
      b.textContent = (st.sort === c ? (st.dir > 0 ? "▲" : "▼") : "") + (st.f[c] ? "▼" : "▾");
      b.title = "Ordenar / filtrar";
      b.addEventListener("click", function (e) {
        e.stopPropagation();
        xtOpenMenu(b, k, c, baseRows, getText, rerender);
      });
      th.appendChild(b);
    });
  }
  var xtMenuEl = null;
  function xtClose() {
    if (xtMenuEl) {
      xtMenuEl.remove();
      xtMenuEl = null;
    }
  }
  document.addEventListener("mousedown", function (e) {
    if (xtMenuEl && !xtMenuEl.contains(e.target) && !e.target.closest(".xt-btn")) xtClose();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") xtClose();
  });
  // abre o menu ▾ da coluna: ordenar, limpar filtro e lista de valores com pesquisa
  function xtOpenMenu(btn, k, c, baseRows, getText, rerender) {
    xtClose();
    var st = xtState(k);
    var pool = xtFilterRows(st, baseRows, getText, c);
    var vals = uniq(
      pool.map(function (r) {
        return getText(r, c);
      })
    );
    var hasBlank = pool.some(function (r) {
      return getText(r, c) === "";
    });
    vals.sort(xtCmp);
    if (hasBlank) vals.push("");
    var cur = st.f[c];
    var m = document.createElement("div");
    m.className = "xt-menu";
    m.innerHTML =
      '<div class="xt-h">' +
      escapeHtml(c) +
      "</div>" +
      '<button type="button" class="xt-act" data-s="1">▲ Ordenar A→Z / menor→maior</button>' +
      '<button type="button" class="xt-act" data-s="-1">▼ Ordenar Z→A / maior→menor</button>' +
      (st.sort === c ? '<button type="button" class="xt-act" data-s="0">✕ Remover ordenação</button>' : "") +
      '<button type="button" class="xt-act" data-clr="1"' +
      (cur ? "" : " disabled") +
      ">✕ Limpar filtro desta coluna</button>" +
      '<input type="search" class="xt-q" placeholder="Pesquisar">' +
      '<label class="xt-all"><input type="checkbox" checked> (Selecionar tudo)</label>' +
      '<div class="xt-list">' +
      vals
        .map(function (v) {
          var on = !cur || cur.indexOf(v) !== -1;
          return (
            '<label data-v="' +
            escapeHtml(v.toLowerCase()) +
            '"><input type="checkbox" value="' +
            escapeHtml(v) +
            '"' +
            (on ? " checked" : "") +
            "> " +
            (v === "" ? "<em>(Vazias)</em>" : escapeHtml(v)) +
            "</label>"
          );
        })
        .join("") +
      "</div>" +
      '<div class="xt-foot"><button type="button" class="primary xt-ok">OK</button><button type="button" class="ghost xt-cancel">Cancelar</button></div>';
    document.body.appendChild(m);
    xtMenuEl = m;
    var r = btn.getBoundingClientRect();
    var left = Math.min(r.left + window.scrollX, window.scrollX + document.documentElement.clientWidth - m.offsetWidth - 8);
    m.style.left = Math.max(8, left) + "px";
    m.style.top = r.bottom + window.scrollY + 4 + "px";
    var boxes = function () {
      return Array.prototype.slice.call(m.querySelectorAll(".xt-list input"));
    };
    var visible = function () {
      return boxes().filter(function (b) {
        return b.parentNode.style.display !== "none";
      });
    };
    var all = m.querySelector(".xt-all input");
    var syncAll = function () {
      var v = visible();
      all.checked =
        v.length > 0 &&
        v.every(function (b) {
          return b.checked;
        });
      all.indeterminate =
        !all.checked &&
        v.some(function (b) {
          return b.checked;
        });
    };
    syncAll();
    all.addEventListener("change", function () {
      visible().forEach(function (b) {
        b.checked = all.checked;
      });
      syncAll();
    });
    m.querySelector(".xt-list").addEventListener("change", syncAll);
    var q = m.querySelector(".xt-q");
    q.addEventListener("input", function () {
      var t = q.value.trim().toLowerCase();
      m.querySelectorAll(".xt-list label").forEach(function (l) {
        l.style.display = !t || l.getAttribute("data-v").indexOf(t) !== -1 ? "" : "none";
      });
      if (t)
        boxes().forEach(function (b) {
          b.checked = b.parentNode.style.display !== "none";
        });
      syncAll();
    });
    q.focus();
    m.querySelectorAll(".xt-act[data-s]").forEach(function (b) {
      b.addEventListener("click", function () {
        var s = +b.getAttribute("data-s");
        st.sort = s ? c : null;
        st.dir = s || 1;
        xtClose();
        rerender();
      });
    });
    m.querySelector("[data-clr]").addEventListener("click", function () {
      delete st.f[c];
      xtClose();
      rerender();
    });
    m.querySelector(".xt-cancel").addEventListener("click", xtClose);
    m.querySelector(".xt-ok").addEventListener("click", function () {
      var sel = boxes()
        .filter(function (b) {
          return b.checked;
        })
        .map(function (b) {
          return b.value;
        });
      if (sel.length === vals.length) delete st.f[c];
      else st.f[c] = sel;
      xtClose();
      rerender();
    });
    q.addEventListener("keydown", function (e) {
      if (e.key === "Enter") m.querySelector(".xt-ok").click();
    });
  }
  // ================= TABELAS INTERATIVAS (v12) =================
  // Arrastar colunas · destacar coluna(s) · Alt = seleção vertical de células · clique na linha = destaque fixo
  var det1Ready = false,
    det2Ready = false;
  var D1_COLS = [
    "Tecnologia",
    "Local Cell ID",
    "Cell Name",
    "Banda",
    "DL EARFCN/UARFCN",
    "UL BW",
    "Sector Eq.",
    "RRU / AAU",
    "Baseband ID",
    "PRB ID",
    "Max Output Power(0.1dBm)"
  ];
  var D2_COLS = ["Posição", "Modelo", "Descrição", "Nº de Série", "Baseband ID"];
  // tabela de detalhe 1: uma linha por célula (banda, setor, RRU, baseband, PRB, potência)
  function renderDet1() {
    if (!det1Ready) {
      $("det1Body").innerHTML = "";
      return;
    }
    renderGrid(
      $("det1Body"),
      "d1",
      D1_COLS,
      sortedCells(),
      function (c, h) {
        return {
          "Tecnologia": cellTech(c),
          "Local Cell ID": c.localCellId,
          "Cell Name": c.cellName,
          "Banda": bandText(c),
          "DL EARFCN/UARFCN": c.dlEarfcn,
          "UL BW": c.ulBandwidth,
          "Sector Eq.": c.sectorEqms.join(", "),
          "RRU / AAU": rrusForCell(c).map(rruLabel).join(", "),
          "Baseband ID": c.basebandIds.join(", "),
          "PRB ID": c.prbIds.join(", "),
          "Max Output Power(0.1dBm)": c.maxPower
        }[h];
      },
      null,
      function (c) {
        return "d1|" + c.k;
      },
      renderDet1
    );
  }
  // tabela de detalhe 2: uma linha por placa (modelo, série, baseband)
  function renderDet2() {
    if (!det2Ready) {
      $("det2Body").innerHTML = "";
      return;
    }
    renderGrid(
      $("det2Body"),
      "d2",
      D2_COLS,
      sortedBoards(),
      function (b, h) {
        return {
          "Posição": pos(b),
          "Modelo": b.mfrType,
          "Descrição": b.description,
          "Nº de Série": b.serialNumber,
          "Baseband ID": b.basebandList
            .map(function (x) {
              return x.id + (x.type ? " (" + x.type + ")" : "");
            })
            .join(", ")
        }[h];
      },
      null,
      function (b) {
        return "d2|" + key(b.cab, b.srn, b.slot);
      },
      renderDet2
    );
  }
  function renderDetails() {
    renderDet1();
    renderDet2();
  }

  // ordem das colunas escolhida pelo usuário (colunas novas no fim)
  function xtCols(k, base) {
    var st = xtState(k);
    if (!st.order) return base.slice();
    var o = st.order.filter(function (c) {
      return base.indexOf(c) !== -1;
    });
    base.forEach(function (c) {
      if (o.indexOf(c) === -1) o.push(c);
    });
    return o;
  }
  // Renderiza a tabela na ordem de colunas do usuário e liga as interações
  function renderGrid(wrap, k, baseCols, rows, cellFn, rowAttrFn, rowIdFn, rerender, xt) {
    var st = xtState(k),
      cols = xtCols(k, baseCols);
    wrap.innerHTML = tableHtml(cols, rows, cellFn, rowAttrFn);
    var seen = {};
    wrap.querySelectorAll("tbody tr").forEach(function (tr, i) {
      var rid = rowIdFn ? rowIdFn(rows[i], i) : String(i);
      seen[rid] = (seen[rid] || 0) + 1;
      if (seen[rid] > 1) rid += "#" + seen[rid];
      tr.setAttribute("data-rid", rid);
      if (st.rowSel[rid]) tr.classList.add("row-sel");
    });
    wrap.querySelectorAll("thead th").forEach(function (th, i) {
      th.setAttribute("data-ci", i);
    });
    wrap._grid = { k: k, cols: cols, rerender: rerender };
    wrap._cellRect = null;
    paintColSel(wrap);
    if (!wrap._gridBound) bindGrid(wrap);
    if (xt) xtDecorate(wrap, k, cols, xt.baseRows, xt.getText, rerender);
    return cols;
  }
  function gridScroller(wrap) {
    var tw = wrap.querySelector(".table-wrap");
    if (tw && getComputedStyle(tw).overflowX !== "visible") return tw;
    return wrap;
  }
  // pinta as colunas destacadas
  function paintColSel(wrap) {
    var g = wrap._grid;
    if (!g) return;
    var sel = xtState(g.k).colSel,
      idx = [];
    g.cols.forEach(function (c, i) {
      if (sel.indexOf(c) !== -1) idx.push(i);
    });
    wrap.querySelectorAll(".col-sel").forEach(function (el) {
      el.classList.remove("col-sel");
    });
    if (!idx.length) return;
    wrap.querySelectorAll("thead th").forEach(function (th, i) {
      if (idx.indexOf(i) !== -1) th.classList.add("col-sel");
    });
    wrap.querySelectorAll("tbody tr").forEach(function (tr) {
      idx.forEach(function (i) {
        if (tr.cells[i]) tr.cells[i].classList.add("col-sel");
      });
    });
  }
  // pinta o retângulo de células selecionado com Alt
  function paintCellRect(wrap) {
    wrap.querySelectorAll("td.cell-sel").forEach(function (el) {
      el.classList.remove("cell-sel");
    });
    var r = wrap._cellRect;
    if (!r) return;
    var r1 = Math.min(r.r1, r.r2),
      r2 = Math.max(r.r1, r.r2),
      c1 = Math.min(r.c1, r.c2),
      c2 = Math.max(r.c1, r.c2);
    var trs = wrap.querySelectorAll("tbody tr");
    for (var i = r1; i <= r2 && i < trs.length; i++)
      for (var j = c1; j <= c2; j++) if (trs[i].cells[j]) trs[i].cells[j].classList.add("cell-sel");
  }
  var activeGrid = null,
    gridSuppressClick = false;
  // limpa a seleção retangular das outras tabelas
  function clearCellRects(except) {
    document.querySelectorAll("td.cell-sel").forEach(function (el) {
      var w = el.closest(".grid-host");
      if (w && w !== except) {
        w._cellRect = null;
      }
      if (!except || !except.contains(el)) el.classList.remove("cell-sel");
    });
  }
  // rola a tabela quando o mouse chega perto da borda (arrastar coluna/seleção)
  function autoScroll(sc, x, y) {
    var r = sc.getBoundingClientRect(),
      m = 40,
      sp = 22;
    if (x > r.right - m) sc.scrollLeft += sp;
    else if (x < r.left + m) sc.scrollLeft -= sp;
    if (y === null) return;
    if (y > r.bottom - m) sc.scrollTop += sp;
    else if (y < r.top + m + 30) sc.scrollTop -= sp;
  }
  // liga os eventos da tabela: arrastar coluna, destacar coluna, Alt = seleção retangular, clique na linha
  function bindGrid(wrap) {
    wrap._gridBound = true;
    wrap.classList.add("grid-host");
    wrap.addEventListener("mousedown", function (e) {
      var g = wrap._grid;
      if (!g || e.button !== 0) return;
      if (e.target.closest(".xt-btn, input, button, select, textarea")) return;
      activeGrid = wrap;
      var th = e.target.closest("thead th"),
        td = e.target.closest("tbody td");
      if (th && wrap.contains(th)) {
        headerDown(wrap, th, e);
        return;
      }
      if (td && wrap.contains(td)) {
        if (e.altKey) {
          e.preventDefault();
          cellSelStart(wrap, td, e);
          return;
        }
        if (wrap._cellRect) {
          wrap._cellRect = null;
          paintCellRect(wrap);
        }
      }
    });
    wrap.addEventListener("click", function (e) {
      var g = wrap._grid;
      if (!g) return;
      if (gridSuppressClick || e.altKey) {
        gridSuppressClick = false;
        return;
      }
      var tr = e.target.closest("tbody tr");
      if (!tr || !wrap.contains(tr)) return;
      if (e.target.closest("input, button, select, textarea, a")) return;
      var ws = window.getSelection && String(window.getSelection());
      if (ws && ws.length) return; // seleção de texto normal
      toggleRow(wrap, tr, e.ctrlKey || e.metaKey);
    });
  }
  // destaca/desdestaca a linha (Ctrl = várias)
  function toggleRow(wrap, tr, multi) {
    var st = xtState(wrap._grid.k),
      rid = tr.getAttribute("data-rid"),
      was = !!st.rowSel[rid],
      n = Object.keys(st.rowSel).length;
    if (multi) {
      if (was) delete st.rowSel[rid];
      else st.rowSel[rid] = 1;
    } else {
      st.rowSel = {};
      if (!was || n > 1) st.rowSel[rid] = 1;
    }
    wrap.querySelectorAll("tbody tr").forEach(function (x) {
      x.classList.toggle("row-sel", !!st.rowSel[x.getAttribute("data-rid")]);
    });
  }
  // mouse no título: clique destaca a coluna (Shift = intervalo); arrastar muda a coluna de lugar
  function headerDown(wrap, th, e) {
    e.preventDefault();
    var g = wrap._grid,
      st = xtState(g.k),
      ci = +th.getAttribute("data-ci"),
      c = g.cols[ci];
    var sx = e.clientX,
      sy = e.clientY,
      dragging = false,
      moving = null,
      ind = null,
      ghost = null,
      insIdx = null,
      lx = sx,
      ly = sy,
      raf = null;
    var sc = gridScroller(wrap);
    function ths() {
      return Array.prototype.slice.call(wrap.querySelectorAll("thead th"));
    }
    function place() {
      var list = ths(),
        x = lx,
        idx = list.length;
      for (var i = 0; i < list.length; i++) {
        var r = list[i].getBoundingClientRect();
        if (x < r.left + r.width / 2) {
          idx = i;
          break;
        }
      }
      insIdx = idx;
      var ref = idx < list.length ? list[idx].getBoundingClientRect() : list[list.length - 1].getBoundingClientRect();
      var bx = idx < list.length ? ref.left : ref.right,
        sr = sc.getBoundingClientRect();
      ind.style.left = Math.max(sr.left, Math.min(sr.right, bx)) - 1 + "px";
      ind.style.top = sr.top + "px";
      ind.style.height = Math.min(sr.height, wrap.querySelector("table").getBoundingClientRect().height) + "px";
      ghost.style.left = lx + 14 + "px";
      ghost.style.top = ly + 12 + "px";
    }
    function loop() {
      if (!dragging) return;
      autoScroll(sc, lx, null);
      place();
      raf = requestAnimationFrame(loop);
    }
    function move(ev) {
      lx = ev.clientX;
      ly = ev.clientY;
      if (!dragging) {
        if (e.altKey || Math.abs(lx - sx) + Math.abs(ly - sy) < 6) return;
        dragging = true;
        moving =
          st.colSel.indexOf(c) !== -1
            ? g.cols.filter(function (x) {
                return st.colSel.indexOf(x) !== -1;
              })
            : [c];
        ths().forEach(function (h, i) {
          if (moving.indexOf(g.cols[i]) !== -1) h.classList.add("col-moving");
        });
        ind = document.createElement("div");
        ind.className = "col-drop";
        document.body.appendChild(ind);
        ghost = document.createElement("div");
        ghost.className = "col-ghost";
        ghost.textContent = moving.length > 1 ? moving.length + " colunas: " + moving.join(", ") : moving[0];
        document.body.appendChild(ghost);
        document.body.classList.add("col-dragging");
        raf = requestAnimationFrame(loop);
      }
      place();
    }
    function up() {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      if (dragging) {
        dragging = false;
        cancelAnimationFrame(raf);
        ind.remove();
        ghost.remove();
        document.body.classList.remove("col-dragging");
        var rest = g.cols.filter(function (x) {
          return moving.indexOf(x) === -1;
        });
        var ins = g.cols.slice(0, insIdx).filter(function (x) {
          return moving.indexOf(x) === -1;
        }).length;
        var order = rest.slice(0, ins).concat(moving).concat(rest.slice(ins));
        if (order.join("\u0001") !== g.cols.join("\u0001")) {
          var keepL = sc.scrollLeft,
            keepT = sc.scrollTop;
          st.order = order;
          g.rerender();
          var sc2 = gridScroller(wrap);
          sc2.scrollLeft = keepL;
          sc2.scrollTop = keepT;
        } else
          ths().forEach(function (h) {
            h.classList.remove("col-moving");
          });
        return;
      }
      // clique simples no título
      if (e.altKey) {
        // seleção vertical (só dados) da(s) coluna(s)
        var nrows = wrap.querySelectorAll("tbody tr").length;
        if (!nrows) return;
        var a = e.shiftKey && wrap._cellRect ? wrap._cellRect.c1 : ci;
        clearCellRects(wrap);
        wrap._cellRect = { r1: 0, r2: nrows - 1, c1: a, c2: ci };
        paintCellRect(wrap);
        return;
      }
      if (e.shiftKey && st.anchor !== null && g.cols.indexOf(st.anchor) !== -1) {
        var i1 = g.cols.indexOf(st.anchor),
          i2 = ci;
        st.colSel = g.cols.slice(Math.min(i1, i2), Math.max(i1, i2) + 1);
      } else if (e.ctrlKey || e.metaKey) {
        var p = st.colSel.indexOf(c);
        if (p === -1) st.colSel.push(c);
        else st.colSel.splice(p, 1);
        st.anchor = c;
      } else {
        st.colSel = st.colSel.length === 1 && st.colSel[0] === c ? [] : [c];
        st.anchor = c;
      }
      paintColSel(wrap);
    }
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }
  // Alt + arrastar: seleção retangular de células (para copiar)
  function cellSelStart(wrap, td, e) {
    clearCellRects(wrap);
    var tr = td.parentNode,
      sc = gridScroller(wrap),
      lx = e.clientX,
      ly = e.clientY,
      raf = null,
      on = true;
    wrap._cellRect = { r1: tr.sectionRowIndex, c1: td.cellIndex, r2: tr.sectionRowIndex, c2: td.cellIndex };
    paintCellRect(wrap);
    document.body.classList.add("cell-selecting");
    function upd() {
      var el = document.elementFromPoint(lx, ly),
        t = el && el.closest ? el.closest("tbody td") : null;
      if (t && wrap.contains(t)) {
        var rr = t.parentNode.sectionRowIndex,
          cc = t.cellIndex;
        if (rr !== wrap._cellRect.r2 || cc !== wrap._cellRect.c2) {
          wrap._cellRect.r2 = rr;
          wrap._cellRect.c2 = cc;
          paintCellRect(wrap);
        }
      }
    }
    function loop() {
      if (!on) return;
      autoScroll(sc, lx, ly);
      upd();
      raf = requestAnimationFrame(loop);
    }
    function move(ev) {
      lx = ev.clientX;
      ly = ev.clientY;
      upd();
    }
    function up() {
      on = false;
      cancelAnimationFrame(raf);
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
      document.body.classList.remove("cell-selecting");
      gridSuppressClick = true;
      setTimeout(function () {
        gridSuppressClick = false;
      }, 0);
      var r = wrap._cellRect;
      var n = (Math.abs(r.r2 - r.r1) + 1) * (Math.abs(r.c2 - r.c1) + 1);
      gridToast(n + " célula(s) selecionada(s) — Ctrl+C para copiar");
    }
    raf = requestAnimationFrame(loop);
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }
  // texto de uma célula sem o botão ▾
  function cellText(td) {
    if (!td) return "";
    var cl = td.cloneNode(true);
    cl.querySelectorAll(".xt-btn").forEach(function (b) {
      b.remove();
    });
    var t = cl.textContent.replace(/\s+/g, " ").trim();
    return t === "—" ? "" : t;
  }
  // texto para copiar: seleção retangular, linhas destacadas ou a tabela visível (TSV)
  function gridCopyText(wrap) {
    if (!wrap || !wrap._grid) return null;
    var trs = wrap.querySelectorAll("tbody tr"),
      out = [];
    if (wrap._cellRect) {
      var r = wrap._cellRect,
        r1 = Math.min(r.r1, r.r2),
        r2 = Math.max(r.r1, r.r2),
        c1 = Math.min(r.c1, r.c2),
        c2 = Math.max(r.c1, r.c2);
      for (var i = r1; i <= r2; i++) {
        var line = [];
        for (var j = c1; j <= c2; j++) line.push(cellText(trs[i] && trs[i].cells[j]));
        out.push(line.join("\t"));
      }
      return out.join("\r\n");
    }
    var g = wrap._grid,
      st = xtState(g.k),
      idx = [];
    g.cols.forEach(function (c, i) {
      if (st.colSel.indexOf(c) !== -1) idx.push(i);
    });
    var rowsSel = Array.prototype.filter.call(trs, function (tr) {
      return tr.classList.contains("row-sel");
    });
    if (!idx.length && !rowsSel.length) return null;
    if (!idx.length)
      idx = g.cols.map(function (c, i) {
        return i;
      });
    var useRows = rowsSel.length ? rowsSel : Array.prototype.slice.call(trs);
    out.push(
      idx
        .map(function (i) {
          return g.cols[i];
        })
        .join("\t")
    );
    useRows.forEach(function (tr) {
      out.push(
        idx
          .map(function (i) {
            return cellText(tr.cells[i]);
          })
          .join("\t")
      );
    });
    return out.join("\r\n");
  }
  var toastT = null;
  // balão rápido no rodapé ("Copiado…")
  function gridToast(msg) {
    var t = document.querySelector(".grid-toast");
    if (!t) {
      t = document.createElement("div");
      t.className = "grid-toast";
      document.body.appendChild(t);
    }
    t.textContent = msg;
    clearTimeout(toastT);
    toastT = setTimeout(function () {
      t.remove();
    }, 1800);
  }
  document.addEventListener("copy", function (e) {
    var ae = document.activeElement;
    if (ae && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) return;
    var ws = window.getSelection && String(window.getSelection());
    if (ws && ws.length) return;
    var txt = gridCopyText(activeGrid);
    if (!txt) return;
    e.clipboardData.setData("text/plain", txt);
    e.preventDefault();
    gridToast("Copiado (" + txt.split("\r\n").length + " linha(s)) — cole no Excel");
  });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    document.querySelectorAll(".grid-host").forEach(function (w) {
      if (!w._grid) return;
      w._cellRect = null;
      paintCellRect(w);
      var st = xtState(w._grid.k);
      st.colSel = [];
      paintColSel(w);
    });
  });
  document.addEventListener("click", function (e) {
    var b = e.target.closest(".xt-reorder");
    if (!b) return;
    var k = b.getAttribute("data-k"),
      st = xtState(k);
    st.order = null;
    if (k === "res") renderConsolidated();
    else renderPhysTable();
  });
  // ================= CONEXÃO FÍSICA (v10) =================
  var phys = null,
    physDirty = true,
    rruEdits = {},
    nrCells = {},
    pModel = null,
    physSel = null;
  // edições de RRU Chain: [{ id, type: "mod"|"add", no, cab, srn, slot, port }] · rewire = chain sendo reconectada (ponta seguindo o mouse)
  var chainOps = [],
    chainOpSeq = 0,
    rewire = null;
  // conexões de antena (RRU→SECTOR→SECTOREQM): antOps = edições (mover/nova/remover) · antWire = ligação sendo editada
  var antOps = [],
    antOpSeq = 0,
    antWire = null;
  // rmvSet = objetos marcados na lixeira (remoção): "brd:CN_SRN_SN" · "chain:RCN" · "rru:CN_SRN_SN" · "sec:ID" · "eq:ID" → 1
  var rmvSet = {};
  // rstSet = placas/RRUs marcadas para reset: "CN_SRN_SN" → { how: "BRD" (RST BRD) | "BRDPWROFF" (desliga a alimentação), force: FOCRST=YES }
  var rstSet = {};
  var view = { s: 1, x: 0, y: 0 };
  var NR_BAND_FREQ = {
    "1": "2100",
    "2": "1900",
    "3": "1800",
    "5": "850",
    "7": "2600",
    "8": "900",
    "20": "800",
    "28": "700",
    "38": "2600 TDD",
    "40": "2300 TDD",
    "41": "2500 TDD",
    "66": "1700/2100",
    "71": "600",
    "77": "3700 TDD",
    "78": "3500 TDD",
    "79": "4700 TDD",
    "257": "28 GHz",
    "258": "26 GHz",
    "260": "39 GHz",
    "261": "28 GHz"
  };
  var RANGE_BANDS = [
    { b: "28", f: "700", lo: 758, hi: 803 },
    { b: "20", f: "800", lo: 791, hi: 821 },
    { b: "5", f: "850", lo: 869, hi: 894 },
    { b: "8", f: "900", lo: 925, hi: 960 },
    { b: "3", f: "1800", lo: 1805, hi: 1880 },
    { b: "1", f: "2100", lo: 2110, hi: 2170 },
    { b: "40", f: "2300 TDD", lo: 2300, hi: 2400 },
    { b: "38", f: "2600 TDD", lo: 2570, hi: 2620 },
    { b: "7", f: "2600", lo: 2620, hi: 2690 },
    { b: "78", f: "3500", lo: 3300, hi: 3800, nrOnly: true },
    { b: "77", f: "3700", lo: 3300, hi: 4200, nrOnly: true }
  ];
  // banda do SECTOR: faixa TX (coleta antiga com DSP SECTOR) → banda das células dos SECTOREQMs dele → nome do setor ("L1800_SEC01")
  function bandFromSector(s) {
    var m = String(s.tx || "").match(/(\d+)~(\d+)/);
    if (m) {
      var lo = m[1] / 10,
        hi = m[2] / 10,
        nr = (s.modes || []).some(function (x) {
          return /NR/i.test(x);
        });
      for (var i = 0; i < RANGE_BANDS.length; i++) {
        var b = RANGE_BANDS[i];
        if (lo >= b.lo && hi <= b.hi && (!b.nrOnly || nr)) return (nr ? "n" : "B") + b.b + " · " + b.f + " MHz";
      }
    }
    var eqs = phys ? eqsOfSector(s.id).concat(s.eqIds || []) : [];
    var bs = uniq(
      sortedCells()
        .filter(function (c) {
          return (c.sectorEqms || []).some(function (x) {
            return eqs.indexOf(String(x)) >= 0;
          });
        })
        .map(function (c) {
          var bi = bandInfo(c);
          if (!bi || !bi.freq) return "";
          var t = cellTech(c);
          return (t === "UMTS" ? "U" : t === "NR" ? "" : "B") + bi.num + " · " + bi.freq + " MHz";
        })
        .filter(Boolean)
    );
    if (bs.length) return bs.join(" / ");
    var nm = /(?:^|[^0-9])(600|700|800|850|900|1500|1800|1900|2100|2300|2600|3500)(?![0-9])/.exec(s.name || "");
    return nm ? nm[1] + " MHz (pelo nome)" : "";
  }
  // coluna por vários nomes possíveis
  function colAny(row, names) {
    for (var i = 0; i < names.length; i++) {
      var v = col(row, names[i]);
      if (v !== undefined) return v;
    }
    var norm = function (s) {
      return String(s)
        .toLowerCase()
        .replace(/[^a-z0-9]/g, "");
    };
    for (var j = 0; j < names.length; j++) {
      var n = norm(names[j]);
      for (var k in row) if (norm(k) === n) return row[k];
    }
    return undefined;
  }
  // tabela da resposta de um comando específico (pelo eco), com cabeçalho e linhas
  function parseByCmd(text, cmd) {
    var want = cmd.replace(/\s/g, "").toUpperCase(),
      rows = [],
      header = null;
    splitBlocksByCommand(text).forEach(function (b) {
      var c = extractCommand(b);
      if (!c || c.replace(/\s/g, "").toUpperCase() !== want) return;
      var ls = normalize(b).split(/\r?\n/),
        title = null;
      // título = última linha com texto antes da linha de "-----" (a cópia do MAE às vezes põe linha em branco entre os dois)
      for (var i = 0; i < ls.length && !title; i++) {
        if (!/^-{3,}$/.test(ls[i].trim())) continue;
        for (var q = i - 1; q >= 0; q--) {
          var tq = ls[q].trim();
          if (!tq) continue;
          if (!/^(RETCODE|%%|\+\+\+|O&M)/.test(tq)) title = tq;
          break;
        }
      }
      if (!title) return;
      var p = parseTitledTables(ls, title);
      if (p) {
        header = header || p.header;
        rows = rows.concat(p.rows);
      }
    });
    return header ? { header: header, rows: rows } : null;
  }
  // chave Cab_Sub_Slot
  function rkey(cab, srn, slot) {
    return [cab, srn, slot]
      .map(function (x) {
        return String(x).trim();
      })
      .join("_");
  }
  // junta as portas de antena de cada SECTOR (rodada 2: LST SECTOR:SECTORID=n; coleta antiga: DSP SECTOR), completa o
  // SECTOREQM sem tabela de antenas com as portas do seu SECTOR e refaz o "original" das edições de antena.
  // Roda no fim da rodada 1 e de novo depois da rodada 2 (idempotente).
  function sectorFinish() {
    if (!phys) return;
    Object.keys(secDet).forEach(function (id) {
      var d = secDet[id],
        s = phys.sectors[id] || (phys.sectors[id] = { id: id, name: "", modes: [], rx: "", tx: "", ants: [], dspAnts: [] });
      if (d.name) s.name = d.name;
      s.eqIds = d.eqs.slice();
    });
    Object.keys(phys.sectors).forEach(function (id) {
      var s = phys.sectors[id],
        d = secDet[id];
      s.ants = (d && d.ants.length ? d.ants : s.dspAnts || []).map(function (a) {
        return { k: a.k, ch: a.ch };
      });
      s.antsRead = !!(d || (s.dspAnts && s.dspAnts.length));
    });
    Object.keys(phys.secEqs).forEach(function (id) {
      var e = phys.secEqs[id],
        s = phys.sectors[e.sector];
      if (e.ownAnts) return;
      e.ants = s
        ? s.ants.map(function (a) {
            return { k: a.k, ch: a.ch };
          })
        : [];
      e.fromSector = !!(s && s.ants.length);
    });
    // original (para a troca de porta de antena: o efetivo = original + antOps)
    phys.orig = { sec: {}, eq: {} };
    Object.keys(phys.sectors).forEach(function (id) {
      phys.orig.sec[id] = phys.sectors[id].ants.map(function (a) {
        return { k: a.k, ch: a.ch };
      });
    });
    Object.keys(phys.secEqs).forEach(function (id) {
      phys.orig.eq[id] = phys.secEqs[id].ants.map(function (a) {
        return { k: a.k, ch: a.ch, mode: a.mode };
      });
    });
    applyAntOps();
  }
  // Conexão física: lê RRUCHAIN, RRU, SECTOR, SECTOREQM e células NR e monta o modelo placa → RRU → setor → célula
  function parsePhys(found, lines) {
    phys = { chains: {}, rrus: {}, sectors: {}, secEqs: {} };
    nrCells = {};
    (found.chain || []).forEach(function (r) {
      var no = col(r, "Chain No.");
      if (no === undefined) return;
      phys.chains[no] = {
        no: no,
        cab: col(r, "Head Cabinet No."),
        srn: col(r, "Head Subrack No."),
        slot: col(r, "Head Slot No."),
        port: col(r, "Head Port No."),
        topo: col(r, "Topo Type"),
        proto: col(r, "Protocol Type"),
        rate: col(r, "CPRI Line Rate(Gbit/s)")
      };
    });
    (found.rru || []).forEach(function (r) {
      var cab = col(r, "Cabinet No."),
        srn = col(r, "Subrack No."),
        slot = col(r, "Slot No.");
      if (srn === undefined) return;
      var k = rkey(cab, srn, slot);
      phys.rrus[k] = {
        k: k,
        cab: cab,
        srn: srn,
        slot: slot,
        chain: col(r, "RRU Chain No."),
        pos: col(r, "RRU Position"),
        type: col(r, "RRU type"),
        mode: col(r, "RF Unit Working Mode"),
        rx: col(r, "Number of RX channels"),
        tx: col(r, "Number of TX channels"),
        name: nn(col(r, "RRU Name")),
        admin: col(r, "Administrative State"),
        ports: []
      };
    });
    // RHUB (LampSite): entra como nó da cadeia — a BBP liga na RHUB e as RRUCHAIN dos pRRU têm a RHUB como cabeça
    (found.rhub || []).forEach(function (r) {
      var cab = colAny(r, ["Cabinet No."]),
        srn = colAny(r, ["Subrack No."]),
        slot = colAny(r, ["Slot No."]);
      if (srn === undefined) return;
      var k = rkey(cab, srn, slot);
      phys.rrus[k] = {
        k: k,
        cab: cab,
        srn: srn,
        slot: slot || "0",
        chain: colAny(r, ["RHUB Chain No.", "Chain No.", "RRU Chain No."]),
        pos: colAny(r, ["RHUB Position", "Position"]) || "0",
        type: "RHUB",
        mode: "",
        rx: "0",
        tx: "0",
        name: nn(colAny(r, ["RHUB Name", "Name"])),
        admin: colAny(r, ["Administrative State"]),
        ports: [],
        isRhub: true
      };
    });
    // SECTOR: LST SECTOR (id + nome); coleta antiga com DSP SECTOR traz também portas, modo e faixa TX/RX
    (found.sector || []).forEach(function (r) {
      var id = nn(col(r, "Sector ID"));
      if (id === "") return;
      var s = phys.sectors[id] || (phys.sectors[id] = { id: id, name: "", modes: [], rx: "", tx: "", ants: [] });
      s.name = nn(col(r, "Sector Name")) || s.name;
    });
    (found.sectorDsp || []).forEach(function (r) {
      var id = col(r, "Sector ID");
      if (id === undefined) return;
      var s = phys.sectors[id] || (phys.sectors[id] = { id: id, name: "", modes: [], rx: "", tx: "", ants: [] });
      var m = col(r, "Mode");
      if (m && s.modes.indexOf(m) === -1) s.modes.push(m);
      s.rx = col(r, "RX Frequency Range(0.1MHz)") || s.rx;
      s.tx = col(r, "TX Frequency Range(0.1MHz)") || s.tx;
      var k = rkey(col(r, "Cabinet No."), col(r, "Subrack No."), col(r, "Slot No."));
      var ch = nn(col(r, "Antenna Channel No.")) || "BEAM";
      if (!antHas(s.ants, { k: k, ch: ch })) s.ants.push({ k: k, ch: ch });
    });
    Object.keys(phys.sectors).forEach(function (id) {
      phys.sectors[id].dspAnts = phys.sectors[id].ants.slice();
    });
    (found.seceq || []).forEach(function (r) {
      var id = col(r, "Sector Equipment ID");
      if (id === undefined) return;
      var e = { id: id, sector: col(r, "Sector ID"), cfg: col(r, "Antenna Config Mode"), ants: [], beam: nn(col(r, "Beam Shape")) };
      var rs = nn(col(r, "RRU Slot No."));
      if (rs !== "") {
        e.ants.push({ k: rkey(col(r, "RRU Cabinet No."), col(r, "RRU Subrack No."), rs), ch: "BEAM" });
        if (nn(col(r, "RRU2 Slot No.")) !== "")
          e.ants.push({ k: rkey(col(r, "RRU2 Cabinet No."), col(r, "RRU2 Subrack No."), col(r, "RRU2 Slot No.")), ch: "BEAM" });
      }
      phys.secEqs[id] = e;
    });
    var ant = parseTitledTables(lines, "List Sector Equipment Antenna Configuration");
    (ant ? ant.rows : []).forEach(function (r) {
      var id = col(r, "Sector Equipment ID"),
        e = phys.secEqs[id];
      if (!e) e = phys.secEqs[id] = { id: id, sector: id, cfg: "ANTENNAPORT", ants: [] };
      e.ants.push({
        k: rkey(col(r, "Cabinet No."), col(r, "Subrack No."), col(r, "Slot No.")),
        ch: col(r, "Antenna Channel No."),
        mode: col(r, "Antenna RX/TX Mode")
      });
    });
    Object.keys(phys.secEqs).forEach(function (id) {
      phys.secEqs[id].ownAnts = phys.secEqs[id].ants.length > 0;
    });
    sectorFinish();
    // NR: as células entram no mesmo mapa "cells" (tech NR) -> aparecem no consolidado ligadas à placa via Baseband do TRP
    var trpToCell = {};
    function nrc(id) {
      id = String(id).trim();
      var c = getCell(id, "NR");
      c.fromSource = true;
      nrCells[id] = c;
      return c;
    }
    (found.nrtrp || []).forEach(function (r) {
      var trp = colAny(r, ["NR DU Cell TRP ID"]),
        cid = colAny(r, ["NR DU Cell ID"]);
      if (trp === undefined || cid === undefined) return;
      trpToCell[trp] = cid;
      var c = nrc(cid);
      c.links.push({ src: "NRTRP", bb: nn(colAny(r, ["Baseband Equipment ID"])) });
      var bb2 = nn(colAny(r, ["Secondary Baseband Equipment ID"]));
      if (bb2 !== "" && bb2 !== "255") c.links.push({ src: "NRTRP2", bb: bb2 });
      c.trxMode = nn(colAny(r, ["Transmit and Receive Mode"]));
      c.trpId = trp;
      refreshCell(c);
    });
    (found.nrcell || []).forEach(function (r) {
      var id = colAny(r, ["NR DU Cell ID"]);
      if (id === undefined) return;
      var c = nrc(id);
      c.cellName = nn(colAny(r, ["NR DU Cell Name", "Cell Name"]));
      c.band = nn(colAny(r, ["Frequency Band", "Frequency band"]));
      c.dlEarfcn = nn(colAny(r, ["Downlink NARFCN", "DL NARFCN"]));
      c.ulUarfcn = nn(colAny(r, ["Uplink NARFCN", "UL NARFCN"]));
      c.ulBandwidth = nn(colAny(r, ["Uplink Bandwidth", "Uplink bandwidth"]));
      c.dlBandwidth = nn(colAny(r, ["Downlink Bandwidth", "Downlink bandwidth"]));
      c.pci = nn(colAny(r, ["Physical Cell ID", "Physical cell ID"]));
      c.cellId = nn(colAny(r, ["Cell ID"]));
      c.duplex = nn(colAny(r, ["Duplex Mode"]));
      c.scs = nn(colAny(r, ["Subcarrier Spacing(KHz)"]));
      c.gscn = nn(colAny(r, ["SSB Frequency Position"]));
      c.rsi = nn(colAny(r, ["Logical Root Sequence Index"]));
      c.adminState = nn(colAny(r, ["Cell Administration State"]));
      c.txrx = c.txrx || "";
    });
    (found.nrcov || []).forEach(function (r) {
      var trp = colAny(r, ["NR DU Cell TRP ID"]),
        se = colAny(r, ["Sector Equipment ID"]);
      if (trp === undefined) return;
      var c = nrc(trpToCell[trp] !== undefined ? trpToCell[trp] : trp);
      if (se !== undefined && nn(se) !== "" && c.sectorEqms.indexOf(String(se)) === -1) c.sectorEqms.push(String(se));
    });
  }
  function freqTxt(v) {
    var m = String(v || "").match(/\{?(\d+)~(\d+)\}?/);
    return m ? m[1] / 10 + "–" + m[2] / 10 + " MHz" : v || "";
  }
  function validName(n) {
    return n !== "" && !/["';]/.test(n) && n.length <= 64;
  }
  function rruModel(u) {
    var b = boards[key(u.cab, u.srn, u.slot)];
    return b && b.mfrType ? b.mfrType : "";
  }
  // nº de portas de antena: "4T4R" / "2T2R" / "1T2R" do DSP BRDMFRINFO (rodada 2); sem ele, LST RRU (RX/TX)
  function rruTR(u) {
    var b = boards[key(u.cab, u.srn, u.slot)],
      m = b && b.description ? String(b.description).match(/(\d+)T(\d+)R/i) : null;
    return m ? { t: +m[1], r: +m[2], src: "mfr" } : { t: +u.tx || 0, r: +u.rx || 0, src: "rru" };
  }
  // todas as portas de antena da RRU (as usadas + as livres do modelo 2T2R/4T4R)
  function rruAllPorts(u) {
    var used = u.ports.slice();
    if (
      used.some(function (p) {
        return !/^R\d[A-H]$/.test(p);
      })
    )
      return used; // AAU/BEAM: só o que existe
    if (!used.length && /AIRU|AAU/i.test(u.type || "")) return used;
    var tr = rruTR(u),
      n = Math.min(8, Math.max(tr.t, tr.r)),
      out = used.slice();
    for (var i = 0; i < n; i++) {
      var nm = "R0" + "ABCDEFGH".charAt(i);
      if (out.indexOf(nm) < 0) out.push(nm);
    }
    return out.sort();
  }
  function physCells() {
    return sortedCells().filter(function (c) {
      return c.sectorEqms.length > 0;
    });
  }
  // edição pendente de uma RRU Chain (add/mover/remover)
  function chainOpFor(no) {
    return (
      chainOps.filter(function (o) {
        return String(o.no) === String(no);
      })[0] || null
    );
  }
  // RRU Chain efetiva (já com as edições: chain movida de porta ou chain nova)
  function chainOf(no) {
    var c = phys && phys.chains[no],
      op = chainOpFor(no);
    if (op && op.type === "add")
      return {
        no: String(op.no),
        cab: op.cab,
        srn: op.srn,
        slot: op.slot,
        port: op.port,
        topo: "CHAIN",
        proto: "",
        isNew: true,
        opId: op.id
      };
    if (!c) return null;
    if (op) return Object.assign({}, c, { cab: op.cab, srn: op.srn, slot: op.slot, port: op.port, moved: true, orig: c, opId: op.id });
    return c;
  }
  // RRU Chains que vão existir depois das edições
  function effChainNos() {
    var out = phys ? Object.keys(phys.chains) : [];
    chainOps.forEach(function (o) {
      if (o.type === "add" && out.indexOf(String(o.no)) < 0) out.push(String(o.no));
    });
    return out;
  }
  // RCNs já usados (chains lidas + editadas) — para sugerir o próximo livre
  function usedChainNos() {
    var u = {};
    if (phys) {
      Object.keys(phys.chains).forEach(function (n) {
        u[n] = 1;
      });
      Object.keys(phys.rrus).forEach(function (k) {
        u[String(phys.rrus[k].chain)] = 1;
      });
    }
    chainOps.forEach(function (o) {
      if (o.type === "add") u[String(o.no)] = 1;
    });
    return u;
  }
  // nº sugerido para chain nova: primeiro buraco a partir da menor chain do site (ex.: 80, 82 → 81); sem buraco, a seguinte à maior
  function nextChainNo() {
    var u = usedChainNos(),
      ns = Object.keys(u)
        .map(Number)
        .filter(function (n) {
          return !isNaN(n);
        });
    var lo = ns.length ? Math.min.apply(null, ns) : 0;
    for (var i = lo; i < 250; i++) if (!u[String(i)]) return i;
    for (i = 0; i < lo; i++) if (!u[String(i)]) return i;
    return 250;
  }
  function portOwner(cab, srn, slot, port) {
    // nº da chain (efetiva) que ocupa a porta, ou null
    var bk = rkey(cab, srn, slot),
      r = null;
    effChainNos().forEach(function (no) {
      var c = chainOf(no);
      if (c && rkey(c.cab, c.srn, c.slot) === bk && String(c.port) === String(port)) r = no;
    });
    return r;
  }
  // muda a posição (CN/SRN/SN/porta) de uma RRU Chain: edita a chain nova ou registra MOD da existente
  function setChainPos(no, cab, srn, slot, port) {
    var op = chainOpFor(no),
      c = phys.chains[no];
    if (op && op.type === "add") {
      op.cab = cab;
      op.srn = srn;
      op.slot = slot;
      op.port = port;
      return;
    }
    if (!c) return;
    var same = rkey(c.cab, c.srn, c.slot) === rkey(cab, srn, slot) && String(c.port) === String(port);
    if (same) {
      if (op) chainOps.splice(chainOps.indexOf(op), 1);
      return;
    }
    if (op) {
      op.cab = cab;
      op.srn = srn;
      op.slot = slot;
      op.port = port;
      return;
    }
    chainOps.push({ id: ++chainOpSeq, type: "mod", no: String(no), cab: cab, srn: srn, slot: slot, port: port });
  }
  function addChain(cab, srn, slot, port) {
    chainOps.push({ id: ++chainOpSeq, type: "add", no: String(nextChainNo()), cab: cab, srn: srn, slot: slot, port: port });
  }
  // comandos MML de uma edição de RRU Chain (ADD/MOD/RMV RRUCHAIN)
  function chainCmdFor(op) {
    var cab = String(op.cab).trim();
    if (op.type === "add")
      return [
        "ADD RRUCHAIN:RCN=" +
          op.no +
          ",TT=CHAIN,BM=COLD,AT=LOCALPORT," +
          (cab !== "0" && cab !== "" ? "HCN=" + cab + "," : "") +
          "HSRN=" +
          op.srn +
          ",HSN=" +
          op.slot +
          ",HPN=" +
          op.port +
          ",PROTOCOL=DEFAULT,CR=AUTO,USERDEFRATENEGOSW=OFF;"
      ];
    return [
      "MOD RRUCHAIN:RCN=" + op.no + ",BRKPOS1=0;",
      "MOD RRUCHAIN:RCN=" +
        op.no +
        ",TT=CHAIN,AT=LOCALPORT,HCN=" +
        (cab || "0") +
        ",HSRN=" +
        op.srn +
        ",HSN=" +
        op.slot +
        ",HPN=" +
        op.port +
        ",BRKPOS1=255;"
    ];
  }
  // motivo de uma chain nova estar inválida (RCN repetido, porta ocupada…) ou vazio
  function chainOpBad(op) {
    if (op.type !== "add") return "";
    if (!/^\d+$/.test(String(op.no))) return "RCN inválido";
    var dup =
      (phys && phys.chains[op.no]) ||
      chainOps.some(function (o) {
        return o !== op && o.type === "add" && String(o.no) === String(op.no);
      }) ||
      (phys &&
        Object.keys(phys.rrus).some(function (k) {
          return String(phys.rrus[k].chain) === String(op.no);
        }));
    return dup ? "RCN " + op.no + " já existe" : "";
  }
  // ordem de execução: cada comando só sai quando a porta de destino já foi liberada pelas chains que saem dela
  function chainCmdsOrdered() {
    var occ = {},
      pend = chainOps
        .filter(function (o) {
          return !chainOpBad(o);
        })
        .slice(),
      out = [],
      cyc = false;
    if (phys)
      Object.keys(phys.chains).forEach(function (no) {
        var c = phys.chains[no];
        occ[rkey(c.cab, c.srn, c.slot) + "_" + c.port] = String(no);
      });
    while (pend.length) {
      var i = -1;
      for (var j = 0; j < pend.length; j++) {
        var t = occ[rkey(pend[j].cab, pend[j].srn, pend[j].slot) + "_" + pend[j].port];
        if (!t || t === String(pend[j].no)) {
          i = j;
          break;
        }
      }
      if (i < 0) {
        cyc = true;
        i = 0;
      }
      var op = pend.splice(i, 1)[0];
      Object.keys(occ).forEach(function (pk) {
        if (occ[pk] === String(op.no)) delete occ[pk];
      });
      occ[rkey(op.cab, op.srn, op.slot) + "_" + op.port] = String(op.no);
      out = out.concat(chainCmdFor(op));
    }
    return { cmds: out, cyc: cyc };
  }
  function chainPosTxt(c) {
    return "CN" + c.cab + "/SRN" + c.srn + "/SLOT" + c.slot + " porta " + c.port;
  }
  // ================= CONEXÕES DE ANTENA (RRU → SECTOR → SECTOREQM) =================
  // SECTOR importa as portas de antena da RRU; SECTOREQM importa as portas do seu SECTOR (um SECTOREQM nunca usa dois SECTORs;
  // um SECTOR pode alimentar vários SECTOREQMs). Cada ligação é um "objeto": pode ser movida (plugue), criada (+) ou removida.
  // antOps: { id, kind: "sec"|"eq", act: "move"|"add"|"del", sec|eq, from:{k,ch}, to:{k,ch} } (sem act = move: histórico antigo)
  function antKey(a) {
    return a.k + "|" + a.ch;
  }
  function antHas(list, a) {
    return list.some(function (x) {
      return x.k === a.k && x.ch === a.ch;
    });
  }
  function antIdx(list, a) {
    for (var i = 0; i < list.length; i++) if (list[i].k === a.k && list[i].ch === a.ch) return i;
    return -1;
  }
  function eqsOfSector(sec) {
    return Object.keys(phys.secEqs).filter(function (id) {
      return String(phys.secEqs[id].sector) === String(sec);
    });
  }
  // depois das edições: recalcula portas usadas, portas sem SECTOREQM e o que mudou na Conexão física
  function physPost() {
    // diff, portas sem SECTOREQM e portas usadas por RRU, a partir do estado efetivo
    Object.keys(phys.rrus).forEach(function (k) {
      phys.rrus[k].ports = [];
    });
    function addPort(k, ch) {
      var u = phys.rrus[k];
      if (u && ch && u.ports.indexOf(ch) === -1) u.ports.push(ch);
    }
    Object.keys(phys.sectors).forEach(function (id) {
      phys.sectors[id].ants.forEach(function (a) {
        addPort(a.k, a.ch);
      });
    });
    Object.keys(phys.secEqs).forEach(function (id) {
      var e = phys.secEqs[id],
        s = phys.sectors[e.sector];
      e.ants.forEach(function (a) {
        addPort(a.k, a.ch);
      });
      e.diff = s
        ? e.ants.filter(function (a) {
            return !antHas(s.ants, a);
          })
        : [];
    });
    Object.keys(phys.sectors).forEach(function (id) {
      var s = phys.sectors[id],
        es = eqsOfSector(id).map(function (x) {
          return phys.secEqs[x];
        });
      s.unused = es.length
        ? s.ants.filter(function (a) {
            return !es.some(function (e) {
              return antHas(e.ants, a);
            });
          })
        : [];
    });
    Object.keys(phys.rrus).forEach(function (k) {
      phys.rrus[k].ports.sort();
    });
  }
  // aplica as edições de ligação de antena (mover/ligar/desligar porta) sobre o estado lido do site
  function applyAntOps() {
    if (!phys || !phys.orig) return;
    Object.keys(phys.sectors).forEach(function (id) {
      phys.sectors[id].ants = (phys.orig.sec[id] || []).map(function (a) {
        return { k: a.k, ch: a.ch };
      });
    });
    Object.keys(phys.secEqs).forEach(function (id) {
      phys.secEqs[id].ants = (phys.orig.eq[id] || []).map(function (a) {
        return { k: a.k, ch: a.ch, mode: a.mode };
      });
    });
    antOps.forEach(function (op) {
      op.bad = "";
      var act = op.act || "move";
      if (op.kind === "sec") {
        var s = phys.sectors[op.sec];
        if (!s) {
          op.bad = "SECTOR " + op.sec + " não existe neste site";
          return;
        }
        if (act !== "add") {
          var i = antIdx(s.ants, op.from);
          if (i < 0) {
            op.bad = "a porta " + op.from.ch + " não está no SECTOR " + op.sec;
            return;
          }
        }
        if (act !== "del") {
          if (antHas(s.ants, op.to)) {
            op.bad = "a porta " + op.to.ch + " já está no SECTOR " + op.sec;
            return;
          }
          if (!phys.rrus[op.to.k]) {
            op.bad = "RRU de destino não existe";
            return;
          }
        }
        if (act === "add") {
          s.ants.push({ k: op.to.k, ch: op.to.ch });
          return;
        }
        if (act === "del") {
          s.ants.splice(i, 1);
          eqsOfSector(op.sec).forEach(function (id) {
            var e = phys.secEqs[id],
              j = antIdx(e.ants, op.from);
            if (j >= 0) e.ants.splice(j, 1);
          });
          return;
        }
        s.ants[i] = { k: op.to.k, ch: op.to.ch };
        eqsOfSector(op.sec).forEach(function (id) {
          var e = phys.secEqs[id];
          if (antHas(e.ants, op.to)) return;
          e.ants.forEach(function (a) {
            if (a.k === op.from.k && a.ch === op.from.ch) {
              a.k = op.to.k;
              a.ch = op.to.ch;
            }
          });
        });
      } else {
        var e = phys.secEqs[op.eq],
          sc = e && phys.sectors[e.sector];
        if (!e) {
          op.bad = "SECTOREQM " + op.eq + " não existe neste site";
          return;
        }
        if (!sc) {
          op.bad = "SECTOR " + e.sector + " do SECTOREQM " + op.eq + " não foi lido (LST SECTOR)";
          return;
        }
        var ia = -1;
        if (act !== "add") {
          ia = antIdx(e.ants, op.from);
          if (ia < 0) {
            op.bad = "a porta " + op.from.ch + " não está no SECTOREQM " + op.eq;
            return;
          }
        }
        if (act !== "del") {
          if (!antHas(sc.ants, op.to)) {
            op.bad = "a porta " + op.to.ch + " não é do SECTOR " + e.sector + " (o SECTOREQM só usa portas do seu SECTOR)";
            return;
          }
          if (antHas(e.ants, op.to)) {
            op.bad = "a porta " + op.to.ch + " já está no SECTOREQM " + op.eq;
            return;
          }
        }
        if (act === "add") e.ants.push({ k: op.to.k, ch: op.to.ch });
        else if (act === "del") e.ants.splice(ia, 1);
        else e.ants[ia] = { k: op.to.k, ch: op.to.ch, mode: e.ants[ia].mode };
      }
    });
    physPost();
  }
  function antPortTxt(a) {
    var u = phys && phys.rrus[a.k];
    return a.ch + " (" + (u ? rruEdits[a.k] || u.name || "SRN" + u.srn : a.k) + ")";
  }
  function antParts(a) {
    var p = String(a.k).split("_");
    return "ANT1CN=" + (p[0] === "" || p[0] === undefined ? "0" : p[0]) + ",ANT1SRN=" + p[1] + ",ANT1SN=" + p[2] + ",ANT1N=" + a.ch;
  }
  function antType(m) {
    m = String(m || "").toUpperCase();
    return /TX/.test(m) ? "RXTX_MODE" : /RX/.test(m) ? "RX_MODE" : "RXTX_MODE";
  }
  // script na ordem que o MAE aceita: libera a porta antes de ocupar (mesma ordem dos scripts validados em campo).
  // DEA/ACT só das células dos SECTOREQMs alterados (mexer só no SECTOR, sem tocar SECTOREQM, não derruba célula).
  function antCmds() {
    var out = { cmds: [], warn: [] };
    if (!phys || !phys.orig || !antOps.length) return out;
    var secCh = {},
      eqCh = {},
      releasing = {};
    Object.keys(phys.sectors).forEach(function (id) {
      var o = phys.orig.sec[id] || [],
        n = phys.sectors[id].ants;
      var rm = o.filter(function (a) {
          return !antHas(n, a);
        }),
        ad = n.filter(function (a) {
          return !antHas(o, a);
        });
      if (rm.length || ad.length) {
        secCh[id] = { rm: rm, ad: ad, orig: o, now: n };
        rm.forEach(function (a) {
          releasing[antKey(a)] = 1;
        });
      }
    });
    Object.keys(phys.secEqs).forEach(function (id) {
      var o = phys.orig.eq[id] || [],
        n = phys.secEqs[id].ants,
        eq = phys.secEqs[id];
      var rm = o.filter(function (a) {
          return !antHas(n, a);
        }),
        ad = n.filter(function (a) {
          return !antHas(o, a);
        });
      if (!rm.length && !ad.length) return;
      eqCh[id] = { rm: rm, ad: ad, orig: o, now: n };
      if (eq.cfg && !/ANTENNAPORT/i.test(eq.cfg))
        out.warn.push("SECTOREQM " + id + " está em " + eq.cfg + " (não ANTENNAPORT): confira antes de rodar.");
      if (eq.fromSector)
        out.warn.push("SECTOREQM " + id + ": sem a tabela de antenas do LST SECTOREQM, usei as portas do SECTOR e modo RXTX_MODE.");
    });
    var secIds = Object.keys(secCh).sort(function (a, b) {
        return +a - +b;
      }),
      eqIds = Object.keys(eqCh).sort(function (a, b) {
        return +a - +b;
      });
    if (!secIds.length && !eqIds.length) return out;
    secIds.forEach(function (id) {
      secCh[id].ad.forEach(function (a) {
        if (releasing[antKey(a)]) return;
        Object.keys(phys.sectors).forEach(function (o) {
          if (o !== id && antHas(phys.sectors[o].ants, a))
            out.warn.push("A porta " + antPortTxt(a) + " fica no SECTOR " + id + " e também no SECTOR " + o + ".");
        });
      });
      if (!secCh[id].now.length) out.warn.push("SECTOR " + id + " fica sem nenhuma porta de antena.");
      else if (
        secCh[id].rm.length >= secCh[id].orig.length &&
        secCh[id].ad.some(function (a) {
          return releasing[antKey(a)];
        })
      )
        out.warn.push(
          "SECTOR " +
            id +
            " fica sem nenhuma porta entre o DELETE e o ADD (o MAE pode recusar): troque uma porta por vez ou passe por uma porta livre."
        );
      if (
        secCh[id].ad.length &&
        eqsOfSector(id).length &&
        secCh[id].ad.some(function (a) {
          return !eqsOfSector(id).some(function (e) {
            return antHas(phys.secEqs[e].ants, a);
          });
        })
      )
        out.warn.push("SECTOR " + id + ": porta nova sem nenhum SECTOREQM (ligue no SECTOREQM pelo + se a célula deve usar).");
    });
    eqIds.forEach(function (id) {
      if (!eqCh[id].now.length) out.warn.push("SECTOREQM " + id + " fica sem nenhuma porta (o MAE recusa): deixe ao menos uma.");
      else if (
        eqCh[id].rm.length >= eqCh[id].orig.length &&
        eqCh[id].ad.every(function (a) {
          // porta que só entra no SECTOR depois do DELETE (estava presa em outro SECTOR da troca) → o ADD dela vem no fim
          var sc = secCh[String(phys.secEqs[id].sector)];
          return !!sc && antHas(sc.ad, a) && !!releasing[antKey(a)];
        })
      )
        out.warn.push("SECTOREQM " + id + " fica sem nenhuma porta entre o DELETE e o ADD (o MAE pode recusar).");
    });
    var eqAff = {};
    eqIds.forEach(function (id) {
      eqAff[id] = 1;
    });
    var cl = sortedCells().filter(function (c) {
      return (c.sectorEqms || []).some(function (s) {
        return eqAff[String(s)];
      });
    });
    var dea = [],
      act = [];
    cl.forEach(function (c) {
      var t = cellTech(c);
      if (t === "NR") {
        dea.push("DEA NRDUCELL:NRDUCELLID=" + c.localCellId + ";");
        act.push("ACT NRDUCELL:NRDUCELLID=" + c.localCellId + ";");
      } else if (t === "UMTS") {
        dea.push(
          "// 3G: ULOCELL " + c.localCellId + " usa SECTOREQM " + c.sectorEqms.join("/") + " — desative a célula no RNC (DEA UCELL) antes"
        );
        act.push("// 3G: reative a célula da ULOCELL " + c.localCellId + " no RNC (ACT UCELL)");
      } else {
        dea.push("DEA CELL:LOCALCELLID=" + c.localCellId + ";");
        act.push("ACT CELL:LOCALCELLID=" + c.localCellId + ";");
      }
    });
    if (eqIds.length && !cl.length)
      out.warn.push(
        "Nenhuma célula encontrada nos SECTOREQMs alterados (" +
          eqIds.join(", ") +
          "): confira LST CELL / EUCELLSECTOREQM / ULOCELLSECTOREQM na rodada 1 antes de rodar."
      );
    var addFirst = [],
      addLate = [],
      eqDel = [],
      eqAddEarly = [],
      eqAddLate = [],
      secDel = [],
      secAddedLate = {};
    secIds.forEach(function (id) {
      secCh[id].ad.forEach(function (a) {
        var c = "MOD SECTOR:SECTORID=" + id + ",OPMODE=ADD,ANTNUM=1," + antParts(a) + ";";
        if (releasing[antKey(a)]) {
          addLate.push(c);
          secAddedLate[id + "#" + antKey(a)] = 1;
        } else addFirst.push(c);
      });
      secCh[id].rm.forEach(function (a) {
        secDel.push("MOD SECTOR:SECTORID=" + id + ",OPMODE=DELETE,ANTNUM=1," + antParts(a) + ";");
      });
    });
    eqIds.forEach(function (id) {
      var sec = String(phys.secEqs[id].sector);
      eqCh[id].rm.forEach(function (a) {
        eqDel.push("MOD SECTOREQM:SECTOREQMID=" + id + ",ANTCFGMODE=ANTENNAPORT,OPMODE=DELETE,ANTNUM=1," + antParts(a) + ";");
      });
      eqCh[id].ad.forEach(function (a) {
        var c =
          "MOD SECTOREQM:SECTOREQMID=" +
          id +
          ",ANTCFGMODE=ANTENNAPORT,OPMODE=ADD,ANTNUM=1," +
          antParts(a) +
          ",ANTTYPE1=" +
          antType(a.mode) +
          ";";
        if (secAddedLate[sec + "#" + antKey(a)]) eqAddLate.push(c);
        else eqAddEarly.push(c);
      });
    });
    var cmds = [
      "// Conexões de antena: " +
        antOps
          .filter(function (o) {
            return !o.bad;
          })
          .map(antOpTxt)
          .join(" · ")
    ];
    // SECTOREQM: ADD das portas novas ANTES do DELETE das que saem — o MAE recusa tirar a última porta do SECTOREQM
    // ("When ANTCFGMODE is set to ANTENNAPORT, at least one sector equipment antenna must be configured") e o
    // MOD SECTOR DELETE só passa depois que nenhum SECTOREQM usa mais a porta.
    [dea, addFirst, eqAddEarly, eqDel, secDel, addLate, eqAddLate, act].forEach(function (g) {
      if (g.length) {
        cmds = cmds.concat(g);
        cmds.push("");
      }
    });
    while (cmds.length && cmds[cmds.length - 1] === "") cmds.pop();
    out.cmds = cmds;
    return out;
  }
  // texto de uma edição de antena para a lista ("SECTOR 1: R0A → R0B")
  function antOpTxt(o) {
    var who = o.kind === "sec" ? "SECTOR " + o.sec : "SECTOREQM " + o.eq,
      act = o.act || "move";
    if (act === "add") return who + ": + " + antPortTxt(o.to);
    if (act === "del") return who + ": − " + antPortTxt(o.from);
    return who + ": " + antPortTxt(o.from) + " → " + antPortTxt(o.to);
  }
  function opTarget(o) {
    return o.kind + ":" + (o.kind === "sec" ? o.sec : o.eq);
  }
  // registra uma edição de antena (desfaz a ligação oposta se o usuário voltar atrás)
  function addAntOp(op) {
    op.act = op.act || "move";
    var tg = opTarget(op),
      same = function (a, b) {
        return a && b && a.k === b.k && a.ch === b.ch;
      };
    // a ligação criada/movida nesta mesma edição é ajustada em vez de empilhar (A→B e depois B→C vira A→C; + e depois − some)
    var prev =
      op.act !== "add"
        ? antOps.filter(function (o) {
            return opTarget(o) === tg && (o.act || "move") !== "del" && same(o.to, op.from);
          })[0]
        : null;
    if (prev) {
      if (op.act === "del") {
        if ((prev.act || "move") === "add") antOps.splice(antOps.indexOf(prev), 1);
        else {
          prev.act = "del";
          delete prev.to;
        }
      } else {
        prev.to = op.to;
        if ((prev.act || "move") === "move" && same(prev.to, prev.from)) antOps.splice(antOps.indexOf(prev), 1);
      }
    } else {
      var undel =
        op.act === "add"
          ? antOps.filter(function (o) {
              return opTarget(o) === tg && o.act === "del" && same(o.from, op.to);
            })[0]
          : null;
      if (undel) antOps.splice(antOps.indexOf(undel), 1);
      else {
        op.id = ++antOpSeq;
        antOps.push(op);
      }
    }
  }
  // lista das edições de antena pendentes (com desfazer)
  function renderAntOps() {
    var box = $("antOpsBox");
    if (!box) return;
    if (!antOps.length) {
      box.innerHTML = "";
      return;
    }
    var E = escapeHtml,
      K = { move: "mover", add: "nova", del: "remover" };
    box.innerHTML =
      '<div class="cho-h">Conexões de antena (SECTOR / SECTOREQM)</div>' +
      antOps
        .map(function (o) {
          var a = o.act || "move";
          return (
            '<div class="cho-r"><span class="cho-k ant ' +
            a +
            '">' +
            K[a] +
            "</span> " +
            E(antOpTxt(o)) +
            (o.bad ? ' <span class="tag-warn">ignorada: ' + E(o.bad) + "</span>" : "") +
            ' <button class="ghost sm" type="button" data-antundo="' +
            o.id +
            '">desfazer</button></div>'
          );
        })
        .join("");
  }
  // ---- ligação sendo editada: a ponta solta segue o mouse até clicar num destino verde ----
  // modos: secmove (porta do SECTOR → outra porta de RRU) · rrumove (porta da RRU → outra porta: leva todos os SECTORs dela)
  //        secadd (+ do SECTOR → porta de RRU) · rruadd (+ da RRU → SECTOR) · eqmove · eqadd (+ do SECTOREQM → porta do SECTOR) · soadd (+ da porta do SECTOR → SECTOREQM)
  var AW_SRC = { secmove: "sa", rrumove: "ra", secadd: "sadd", rruadd: "ra", eqmove: "ei", eqadd: "eadd", soadd: "so" };
  // nó de origem do arrasto de ligação de antena
  function awSrcN(w) {
    if (w.mode === "secadd") return "sadd:" + w.sec;
    if (w.mode === "eqadd") return "eadd:" + w.eq;
    if (w.mode === "rrumove" || w.mode === "rruadd") return "ra:" + antKey(w.port);
    if (w.mode === "soadd") return "so:" + w.sec + "|" + antKey(w.port);
    if (w.mode === "secmove") return "sa:" + w.sec + "|" + antKey(w.port);
    return "ei:" + w.eq + "|" + antKey(w.port);
  }
  function sectorsWith(p) {
    return Object.keys(phys.sectors).filter(function (id) {
      return antHas(phys.sectors[id].ants, p);
    });
  }
  // esta porta pode receber a ligação que está sendo arrastada?
  function awTargetOk(w, n) {
    var m;
    if (w.mode === "secmove" || w.mode === "secadd") {
      m = /^ra:(.*)\|(R\d[A-H])$/.exec(n);
      return !!m && !antHas(phys.sectors[w.sec].ants, { k: m[1], ch: m[2] });
    }
    if (w.mode === "rrumove") {
      m = /^ra:(.*)\|(R\d[A-H])$/.exec(n);
      return (
        !!m &&
        !(m[1] === w.port.k && m[2] === w.port.ch) &&
        sectorsWith(w.port).every(function (s) {
          return !antHas(phys.sectors[s].ants, { k: m[1], ch: m[2] });
        })
      );
    }
    if (w.mode === "rruadd") {
      m = /^sadd:(.*)$/.exec(n);
      return !!m && !!phys.sectors[m[1]] && !antHas(phys.sectors[m[1]].ants, w.port);
    }
    if (w.mode === "eqmove" || w.mode === "eqadd") {
      var e = phys.secEqs[w.eq];
      m = /^so:([^|]*)\|(.*)\|([^|]*)$/.exec(n);
      return !!m && String(m[1]) === String(e.sector) && !antHas(e.ants, { k: m[2], ch: m[3] });
    }
    if (w.mode === "soadd") {
      m = /^eadd:(.*)$/.exec(n);
      var e2 = m && phys.secEqs[m[1]];
      return !!e2 && String(e2.sector) === String(w.sec) && !antHas(e2.ants, w.port);
    }
    return false;
  }
  function awCanRemove(w) {
    return w.mode === "secmove" || w.mode === "rrumove" || w.mode === "eqmove";
  }
  // texto de ajuda enquanto liga uma antena
  function awInfo(w) {
    var p = w.port ? antPortTxt(w.port) : "";
    switch (w.mode) {
      case "secmove":
        return "SECTOR " + w.sec + " · " + p + ": clique na nova porta de antena da RRU (verde)";
      case "rrumove":
        return (
          "Porta " +
          p +
          " (SECTOR " +
          sectorsWith(w.port).join(", ") +
          "): clique na nova porta de RRU (verde) — os SECTORs e SECTOREQMs dela vão juntos"
        );
      case "secadd":
        return "SECTOR " + w.sec + ": clique na porta de antena da RRU que vai entrar no SECTOR (verde)";
      case "rruadd":
        return "Porta " + p + ": clique no “+ porta” do SECTOR que vai receber esta porta (verde)";
      case "eqmove":
        return "SECTOREQM " + w.eq + " · " + p + ": clique na nova porta do SECTOR " + phys.secEqs[w.eq].sector + " (verde)";
      case "eqadd":
        return "SECTOREQM " + w.eq + ": clique na porta do SECTOR " + phys.secEqs[w.eq].sector + " que vai entrar (verde)";
      case "soadd":
        return "SECTOR " + w.sec + " · " + p + ": clique no “+ porta” do SECTOREQM que vai receber (verde)";
    }
    return "";
  }
  // começa a ligar uma porta de antena (marca destinos possíveis)
  function startAntWire(w, ev) {
    antWire = w;
    w.mouse = ev ? { x: ev.clientX, y: ev.clientY } : null;
    var st = $("physStage"),
      src = awSrcN(w),
      any = false;
    st.classList.add("antwiring");
    st.querySelectorAll("[data-n]").forEach(function (el) {
      var n = el.getAttribute("data-n"),
        ok = awTargetOk(w, n);
      el.classList.toggle("asrc", n === src);
      el.classList.toggle("adrop", ok);
      if (ok) any = true;
    });
    $("antRemove").hidden = !awCanRemove(w);
    $("antRemove").textContent = w.mode === "rrumove" ? "🗑 Remover esta porta dos SECTORs" : "🗑 Remover esta conexão";
    $("physSelInfo").textContent =
      (any ? awInfo(w) : "Nenhum destino possível para esta ligação") + " · Esc cancela" + (awCanRemove(w) ? " · Del remove" : "") + ".";
    drawAntWire();
  }
  // cancela/encerra o modo de ligar antena
  function stopAntWire() {
    antWire = null;
    var st = $("physStage");
    st.classList.remove("antwiring");
    st.querySelectorAll(".adrop, .asrc").forEach(function (x) {
      x.classList.remove("adrop");
      x.classList.remove("asrc");
    });
    var lay = document.getElementById("awLayer");
    if (lay) lay.innerHTML = "";
    $("antRemove").hidden = true;
  }
  function antCommit() {
    applyAntOps();
    renderPhys(true);
    renderConsolidated();
  }
  // tira a ligação de antena que está sendo editada
  function removeAntWire() {
    var w = antWire;
    if (!w || !awCanRemove(w)) return;
    stopAntWire();
    if (w.mode === "secmove") addAntOp({ kind: "sec", act: "del", sec: w.sec, from: w.port });
    else if (w.mode === "eqmove") addAntOp({ kind: "eq", act: "del", eq: w.eq, from: w.port });
    else
      sectorsWith(w.port).forEach(function (s) {
        addAntOp({ kind: "sec", act: "del", sec: s, from: w.port });
      });
    antCommit();
  }
  // solta a ligação de antena numa porta (cria a edição)
  function endAntWire(target) {
    if (!antWire) return;
    var w = antWire,
      el = target && target.closest && target.closest(".pport.adrop");
    stopAntWire();
    if (!el) {
      applySel();
      return;
    }
    var n = el.getAttribute("data-n"),
      m;
    if (w.mode === "secmove" || w.mode === "secadd" || w.mode === "rrumove") {
      m = /^ra:(.*)\|(R\d[A-H])$/.exec(n);
      var to = { k: m[1], ch: m[2] };
      if (w.mode === "secmove") addAntOp({ kind: "sec", act: "move", sec: w.sec, from: w.port, to: to });
      else if (w.mode === "secadd") addAntOp({ kind: "sec", act: "add", sec: w.sec, to: to });
      else
        sectorsWith(w.port).forEach(function (s) {
          addAntOp({ kind: "sec", act: "move", sec: s, from: w.port, to: to });
        });
    } else if (w.mode === "rruadd") {
      addAntOp({ kind: "sec", act: "add", sec: n.slice(5), to: w.port });
    } else if (w.mode === "soadd") {
      addAntOp({ kind: "eq", act: "add", eq: n.slice(5), to: w.port });
    } else {
      m = /^so:([^|]*)\|(.*)\|([^|]*)$/.exec(n);
      var t2 = { k: m[2], ch: m[3] };
      addAntOp({ kind: "eq", act: w.mode === "eqadd" ? "add" : "move", eq: w.eq, from: w.port, to: t2 });
    }
    antCommit();
  }
  // desenha a linha tracejada seguindo o mouse enquanto liga uma antena
  function drawAntWire() {
    var layer = document.getElementById("awLayer");
    if (!layer) return;
    if (!antWire || !antWire.mouse) {
      layer.innerHTML = "";
      return;
    }
    var st = $("physStage"),
      sr = st.getBoundingClientRect(),
      s = view.s,
      m = stagePt(antWire.mouse.x, antWire.mouse.y);
    var src = st.querySelector('[data-n="' + cssEsc(awSrcN(antWire)) + '"]');
    if (!src) {
      layer.innerHTML = "";
      return;
    }
    var r = src.getBoundingClientRect(),
      right = src.classList.contains("r");
    var x2 = ((right ? r.right : r.left) - sr.left) / s,
      y2 = (r.top + r.height / 2 - sr.top) / s,
      dx = Math.max(30, Math.abs(x2 - m.x) / 2);
    var c1 = m.x + (m.x < x2 ? dx : -dx),
      c2 = x2 + (right ? dx : -dx);
    layer.innerHTML =
      '<path class="lk awire" d="M' +
      m.x +
      "," +
      m.y +
      " C" +
      c1 +
      "," +
      m.y +
      " " +
      c2 +
      "," +
      y2 +
      " " +
      x2 +
      "," +
      y2 +
      '"/>' +
      plugSvg(m.x, m.y, "live");
  }
  // ✕ de desfazer direto no item alterado: acha a edição que criou/moveu/removeu aquela porta
  function samePort(a, b) {
    return !!a && !!b && a.k === b.k && a.ch === b.ch;
  }
  // edição de antena pendente para este SECTOR/porta
  function antOpForSec(sec, a, del) {
    return (
      antOps
        .filter(function (o) {
          return (
            o.kind === "sec" &&
            String(o.sec) === String(sec) &&
            (del ? o.act === "del" && samePort(o.from, a) : (o.act || "move") !== "del" && samePort(o.to, a))
          );
        })
        .pop() || null
    );
  }
  // edição de antena pendente para este SECTOREQM/porta
  function antOpForEq(eq, a, del) {
    var e = phys.secEqs[eq];
    var o = antOps
      .filter(function (x) {
        return (
          x.kind === "eq" &&
          String(x.eq) === String(eq) &&
          (del ? x.act === "del" && samePort(x.from, a) : (x.act || "move") !== "del" && samePort(x.to, a))
        );
      })
      .pop();
    if (o) return o;
    if (!e) return null;
    return del
      ? antOpForSec(e.sector, a, true)
      : antOps
          .filter(function (x) {
            return x.kind === "sec" && String(x.sec) === String(e.sector) && (x.act || "move") === "move" && samePort(x.to, a);
          })
          .pop() || null;
  }
  function undoX(op) {
    return op ? '<span class="aundo" data-antundo="' + op.id + '" title="Desfazer: ' + escapeHtml(antOpTxt(op)) + '">✕</span>' : "";
  }
  function undoAntOp(id) {
    antOps = antOps.filter(function (o) {
      return o.id !== id;
    });
    antCommit();
  }
  // botão pequeno de ligar/desligar porta no diagrama
  function antBtn(act, attrs, title, add) {
    return (
      '<span class="pbtn ' +
      (add ? "add" : "unplug") +
      '" data-act="' +
      act +
      '" ' +
      attrs +
      ' title="' +
      escapeHtml(title) +
      '">' +
      (add ? "+" : UNPLUG_SVG) +
      "</span>"
    );
  }
  function antAttrs(o) {
    return Object.keys(o)
      .map(function (k) {
        return "data-" + k + '="' + escapeHtml(o[k]) + '"';
      })
      .join(" ");
  }
  // monta o grafo da Conexão física (placa → chain → RRU → SECTOR → SECTOREQM → célula) com as ligações
  function buildModel() {
    var M = { nodes: {}, edges: [], fwd: {}, bwd: {} };
    function node(id, o) {
      o.id = id;
      M.nodes[id] = o;
      M.fwd[id] = [];
      M.bwd[id] = [];
      return o;
    }
    function edge(a, b, pa, pb, cls) {
      if (!M.nodes[a] || !M.nodes[b]) return;
      M.edges.push({ a: a, b: b, pa: pa, pb: pb, cls: cls });
      if (M.fwd[a].indexOf(b) < 0) M.fwd[a].push(b);
      if (M.bwd[b].indexOf(a) < 0) M.bwd[b].push(a);
    }
    effChainNos().forEach(function (no) {
      var c = chainOf(no),
        k = rkey(c.cab, c.srn, c.slot);
      if (phys.rrus[k] && phys.rrus[k].isRhub) return; // cabeça = RHUB (LampSite): liga na RHUB, não numa placa
      var b = M.nodes["B:" + k] || node("B:" + k, { t: "B", k: k, cab: c.cab, srn: c.srn, slot: c.slot, ports: {} });
      b.ports[c.port] = c;
    });
    // placas BBP sem nenhuma RRU chain também aparecem (com as 6 portas livres)
    Object.keys(boards).forEach(function (bk) {
      var bd = boards[bk];
      if (!isBbpBoard(bd)) return;
      var k = rkey(bd.cab, bd.srn, bd.slot);
      if (!M.nodes["B:" + k]) node("B:" + k, { t: "B", k: k, cab: bd.cab, srn: bd.srn, slot: bd.slot, ports: {} });
    });
    Object.keys(phys.rrus).forEach(function (k) {
      node("R:" + k, { t: "R", u: phys.rrus[k] });
    });
    Object.keys(phys.sectors).forEach(function (id) {
      node("S:" + id, { t: "S", s: phys.sectors[id] });
    });
    Object.keys(phys.secEqs).forEach(function (id) {
      node("E:" + id, { t: "E", e: phys.secEqs[id] });
    });
    physCells().forEach(function (c) {
      node("C:" + c.k, { t: "C", c: c });
    });
    newIntoModel(M, node, edge); // objetos novos (+ no pé das colunas)
    // RRU chain: só a RRU de menor RRU Position liga na porta da placa; as demais (cascata) ligam na RRU anterior da mesma cadeia
    var chainNos = {};
    Object.keys(phys.rrus).forEach(function (k) {
      chainNos[phys.rrus[k].chain] = 1;
    });
    Object.keys(chainNos).forEach(function (no) {
      var list = chainRrus(no),
        c = chainOf(no);
      list.forEach(function (u, i) {
        var n = M.nodes["R:" + u.k];
        n.prev = i > 0 ? list[i - 1].k : null;
        n.next = i < list.length - 1 ? list[i + 1].k : null;
        n.idx = i;
        if (i === 0) {
          if (!c) return;
          var bk = rkey(c.cab, c.srn, c.slot);
          if (phys.rrus[bk] && phys.rrus[bk].isRhub) {
            // pRRU pendurado na RHUB
            edge("R:" + bk, "R:" + u.k, "hp:" + bk + "_" + c.port, "ri:" + u.k, "fo");
            M.edges[M.edges.length - 1].chain = no;
            return;
          }
          edge("B:" + bk, "R:" + u.k, "bp:" + bk + "_" + c.port, "ri:" + u.k, "fo");
          M.edges[M.edges.length - 1].chain = no;
        } else {
          edge("R:" + list[i - 1].k, "R:" + u.k, "ro:" + list[i - 1].k, "ri:" + u.k, "fo casc");
          M.edges[M.edges.length - 1].chain = no;
        }
      });
    });
    Object.keys(phys.sectors).forEach(function (id) {
      phys.sectors[id].ants.forEach(function (a) {
        edge("R:" + a.k, "S:" + id, "ra:" + a.k + "|" + a.ch, "sa:" + id + "|" + a.k + "|" + a.ch, "rf");
      });
    });
    // SECTOR -> Sector Equipment porta a porta (a mesma porta do SECTOR pode ir para SECEQs diferentes)
    Object.keys(phys.secEqs).forEach(function (id) {
      var e = phys.secEqs[id],
        s = phys.sectors[e.sector];
      if (!e.ants.length) {
        if (s)
          edge(
            "S:" + e.sector,
            "E:" + id,
            s.ants.length ? "so:" + e.sector + "|" + s.ants[0].k + "|" + s.ants[0].ch : "",
            "ei:" + id + "|*",
            "se"
          );
        return;
      }
      e.ants.forEach(function (a) {
        var pk = a.k + "|" + a.ch;
        if (
          s &&
          s.ants.some(function (x) {
            return x.k === a.k && x.ch === a.ch;
          })
        )
          edge("S:" + e.sector, "E:" + id, "so:" + e.sector + "|" + pk, "ei:" + id + "|" + pk, "se");
        else edge("R:" + a.k, "E:" + id, "ra:" + pk, "ei:" + id + "|" + pk, "rf");
      });
    });
    physCells().forEach(function (c) {
      c.sectorEqms.forEach(function (s) {
        edge("E:" + s, "C:" + c.k, "eo:" + s, "ci:" + c.k, "ce");
      });
    });
    function ids(t) {
      return Object.keys(M.nodes).filter(function (i) {
        return M.nodes[i].t === t;
      });
    }
    var bO = ids("B").sort(function (a, b) {
      var x = M.nodes[a],
        y = M.nodes[b];
      return +x.cab - +y.cab || +x.srn - +y.srn || +x.slot - +y.slot;
    });
    var portSeq = [];
    bO.forEach(function (bid) {
      var b = M.nodes[bid];
      Object.keys(b.ports)
        .sort(function (x, y) {
          return +x - +y;
        })
        .forEach(function (p) {
          portSeq.push(String(b.ports[p].no));
        });
    });
    // posição do primeiro pai na ordem (para alinhar o diagrama)
    function firstIdx(id, order) {
      var m = 1e9;
      M.bwd[id].forEach(function (p) {
        var i = order.indexOf(p);
        if (i >= 0 && i < m) m = i;
      });
      return m;
    }
    var rO = ids("R").sort(function (a, b) {
      var ua = M.nodes[a].u,
        ub = M.nodes[b].u,
        ia = portSeq.indexOf(String(ua.chain)),
        ib = portSeq.indexOf(String(ub.chain));
      return (ia < 0 ? 999 : ia) - (ib < 0 ? 999 : ib) || +ua.pos - +ub.pos || +ua.srn - +ub.srn;
    });
    var sO = ids("S").sort(function (a, b) {
      return firstIdx(a, rO) - firstIdx(b, rO) || +M.nodes[a].s.id - +M.nodes[b].s.id;
    });
    var up = sO.concat(rO);
    var eO = ids("E").sort(function (a, b) {
      return firstIdx(a, up) - firstIdx(b, up) || +M.nodes[a].e.id - +M.nodes[b].e.id;
    });
    var cO = ids("C").sort(function (a, b) {
      var ca = M.nodes[a].c,
        cb = M.nodes[b].c;
      return firstIdx(a, eO) - firstIdx(b, eO) || (ca.tech === "NR") - (cb.tech === "NR") || +ca.localCellId - +cb.localCellId;
    });
    M.order = { B: bO, R: rO, S: sO, E: eO, C: cO };
    return M;
  }
  // noRR: não atravessa RRU -> RRU (cascata), para não misturar as células da RRU de cima com as da cascata
  function reach(start, adj, noRR) {
    var seen = {},
      st = [start];
    function isR(id) {
      var n = pModel && pModel.nodes[id];
      return n && n.t === "R";
    }
    while (st.length) {
      var x = st.pop();
      (adj[x] || []).forEach(function (y) {
        if (noRR && isR(x) && isR(y)) return;
        if (!seen[y]) {
          seen[y] = 1;
          st.push(y);
        }
      });
    }
    return seen;
  }
  // tudo o que depende de um nó (RRU Chain inteira, RRU em cascata…) para destacar ao clicar
  function cascade(id) {
    var s = {},
      k;
    if (/^CH:/.test(id)) {
      // RRU chain inteira: todas as RRUs da cadeia (cabeça + cascata) e o que elas alimentam
      chainRrus(id.slice(3)).forEach(function (u) {
        var c = cascade("R:" + u.k);
        for (k in c) s[k] = 1;
      });
      var hc = chainOf(id.slice(3));
      if (hc) s["B:" + rkey(hc.cab, hc.srn, hc.slot)] = 1;
      return s;
    }
    s[id] = 1;
    var f = reach(id, pModel.fwd, true),
      b = reach(id, pModel.bwd);
    for (k in f) s[k] = 1;
    for (k in b) s[k] = 1;
    return s;
  }
  // RRUs de uma chain, da cabeça para a ponta
  function chainRrus(no) {
    return Object.keys(phys.rrus)
      .map(function (k) {
        return phys.rrus[k];
      })
      .filter(function (u) {
        return String(u.chain) === String(no);
      })
      .sort(function (a, b) {
        return +a.pos - +b.pos || +a.srn - +b.srn;
      });
  }
  // células alimentadas por uma RRU
  function cellsForRru(k) {
    if (!pModel || !pModel.nodes["R:" + k]) return [];
    var f = reach("R:" + k, pModel.fwd, true);
    return pModel.order.C.filter(function (id) {
      return f[id] && !pModel.nodes[id].isNew;
    }).map(function (id) {
      return pModel.nodes[id].c;
    });
  }
  // cor por placa (comum às duas tabelas)
  function physBoardKeys() {
    if (!pModel) return [];
    var out = [];
    pModel.order.R.forEach(function (rid) {
      if (pModel.nodes[rid].isNew) return;
      var ch = chainOf(pModel.nodes[rid].u.chain);
      var k = ch ? rkey(ch.cab, ch.srn, ch.slot) : "";
      if (out.indexOf(k) < 0) out.push(k);
    });
    return out;
  }
  function physColorForBoardKey(bk) {
    var i = physBoardKeys().indexOf(bk);
    return PALETTE[(i < 0 ? 0 : i) % PALETTE.length];
  }
  // cor da RRU no diagrama (a do RHUB/placa que alimenta)
  function physColorForRru(u) {
    var ch = phys && chainOf(u.chain),
      k = ch ? rkey(ch.cab, ch.srn, ch.slot) : "",
      h = phys && phys.rrus[k];
    if (h && h.isRhub && h !== u) return physColorForRru(h); // pRRU: cor da placa onde a RHUB liga
    return physColorForBoardKey(k);
  }
  // RHUB (LampSite): chains penduradas nela, por porta CPRI_E (Head Port No. da RRUCHAIN)
  function rhubChains(k) {
    var out = {};
    effChainNos().forEach(function (no) {
      var c = chainOf(no);
      if (c && rkey(c.cab, c.srn, c.slot) === k) out[String(c.port)] = no;
    });
    return out;
  }
  // ================= LIXEIRA (RMV BRD / RRUCHAIN / RRU / SECTOR / SECTOREQM) =================
  // nome legível de um item da lixeira ("SECTOR 81", "RRU 0/81/0")
  function rmvTxt(key) {
    var i = key.indexOf(":"),
      t = key.slice(0, i),
      v = key.slice(i + 1);
    if (t === "brd") return "BBP " + v.split("_").join("/");
    if (t === "chain") return "RRU Chain " + v;
    if (t === "rru") {
      var u = phys && phys.rrus[v];
      return "RRU " + v.split("_").join("/") + (u && u.name ? " (" + u.name + ")" : "");
    }
    if (t === "sec") return "SECTOR " + v;
    return "SECTOREQM " + v;
  }
  // SECTOREQMs que usam um SECTOR (LST SECTOREQM da rodada 1 + LST SECTOR:SECTORID da rodada 2)
  function eqsUsingSector(id) {
    var s = phys.sectors[id];
    return uniq(
      eqsOfSector(id)
        .concat((s && s.eqIds) || [])
        .map(String)
    );
  }
  // células ligadas a uma lista de SECTOREQMs
  function cellsOfEqs(eqs) {
    return sortedCells().filter(function (c) {
      return (c.sectorEqms || []).some(function (x) {
        return eqs.indexOf(String(x)) >= 0;
      });
    });
  }
  // script de remoção, na ordem que o MAE aceita: DEA das células → RMV SECTOREQM → RMV SECTOR → RMV RRU → RMV RRUCHAIN → RMV BRD.
  // Item com dependência que continua no site sai comentado (o MAE recusaria) e vira aviso.
  function rmvCmds() {
    var out = { cmds: [], warn: [] },
      keys = Object.keys(rmvSet);
    if (!phys || !keys.length) return out;
    var of = function (t) {
      return keys
        .filter(function (k) {
          return k.indexOf(t + ":") === 0;
        })
        .map(function (k) {
          return k.slice(t.length + 1);
        });
    };
    var eqR = of("eq"),
      secR = of("sec"),
      rruR = of("rru"),
      chR = of("chain"),
      brdR = of("brd");
    // SECTOREQM/SECTOR só saem com as células dependentes desativadas (DEA)
    var eqAll = eqR.slice();
    secR.forEach(function (id) {
      eqsUsingSector(id).forEach(function (e) {
        if (eqAll.indexOf(e) < 0) eqAll.push(e);
      });
    });
    var dea = [],
      act = [];
    cellsOfEqs(eqAll).forEach(function (c) {
      var t = cellTech(c),
        rest = (c.sectorEqms || []).filter(function (x) {
          return (
            eqR.indexOf(String(x)) < 0 &&
            !secR.some(function (sid) {
              return eqsUsingSector(sid).indexOf(String(x)) >= 0;
            })
          );
        }).length;
      if (t === "NR") {
        dea.push("DEA NRDUCELL:NRDUCELLID=" + c.localCellId + ";");
        act.push(
          rest
            ? "ACT NRDUCELL:NRDUCELLID=" + c.localCellId + ";"
            : "// NRDUCELL " + c.localCellId + " ficou sem SECTOREQM: continua desativada"
        );
      } else if (t === "UMTS") {
        dea.push(
          "// 3G: ULOCELL " + c.localCellId + " usa SECTOREQM " + c.sectorEqms.join("/") + " — desative a célula no RNC (DEA UCELL) antes"
        );
        if (rest) act.push("// 3G: reative a célula da ULOCELL " + c.localCellId + " no RNC (ACT UCELL)");
      } else {
        dea.push("DEA CELL:LOCALCELLID=" + c.localCellId + ";");
        act.push(
          rest ? "ACT CELL:LOCALCELLID=" + c.localCellId + ";" : "// CELL " + c.localCellId + " ficou sem SECTOREQM: continua desativada"
        );
      }
    });
    if ((eqR.length || secR.length) && !dea.length)
      out.warn.push(
        "Nenhuma célula encontrada nos SECTOR/SECTOREQM da lixeira: confira LST CELL / EUCELLSECTOREQM / ULOCELLSECTOREQM antes de rodar."
      );
    var block = function (cmd, why) {
      if (!why) return cmd;
      out.warn.push(cmd.replace(/;$/, "") + ": " + why + ".");
      return "// " + cmd + "   ← bloqueado: " + why;
    };
    var eqC = eqR.map(function (id) {
      return "RMV SECTOREQM:SECTOREQMID=" + id + ";";
    });
    var secC = secR.map(function (id) {
      var keep = eqsUsingSector(id).filter(function (e) {
        return eqR.indexOf(e) < 0;
      });
      return block(
        "RMV SECTOR:SECTORID=" + id + ";",
        keep.length ? "ainda usado pelo SECTOREQM " + keep.join(", ") + " (ponha na lixeira também)" : ""
      );
    });
    var rruC = rruR.map(function (k) {
      var u = phys.rrus[k],
        p = k.split("_");
      return "RMV RRU:CN=" + (u ? u.cab : p[0]) + ",SRN=" + (u ? u.srn : p[1]) + ",SN=" + (u ? u.slot : p[2]) + ";";
    });
    var chC = chR.map(function (no) {
      var keep = chainRrus(no).filter(function (u) {
        return rruR.indexOf(u.k) < 0;
      });
      return block(
        "RMV RRUCHAIN:RCN=" + no + ";",
        keep.length
          ? "a RRU " +
              keep
                .map(function (u) {
                  return u.cab + "/" + u.srn + "/" + u.slot;
                })
                .join(", ") +
              " ainda está nesta chain (ponha a RRU na lixeira também)"
          : ""
      );
    });
    var brdC = brdR.map(function (k) {
      var p = k.split("_"),
        keep = effChainNos().filter(function (no) {
          var c = chainOf(no);
          return c && rkey(c.cab, c.srn, c.slot) === k && chR.indexOf(String(no)) < 0;
        });
      return block(
        "RMV BRD:CN=" + p[0] + ",SRN=" + p[1] + ",SN=" + p[2] + ";",
        keep.length ? "ainda tem RRU Chain " + keep.join(", ") + " nesta placa (ponha a chain na lixeira também)" : ""
      );
    });
    var cmds = ["// Remoção: " + keys.map(rmvTxt).join(" · ")];
    [dea, eqC, secC, rruC, chC, brdC, act].forEach(function (g) {
      if (g.length) {
        cmds = cmds.concat(g);
        cmds.push("");
      }
    });
    while (cmds.length && cmds[cmds.length - 1] === "") cmds.pop();
    out.cmds = cmds;
    return out;
  }
  // botão da lixeira num card/porta do diagrama (marca/desmarca a remoção)
  function rmvBtn(key, what) {
    var on = !!rmvSet[key];
    return (
      '<span class="pdel' +
      (on ? " on" : "") +
      '" data-rmv="' +
      escapeHtml(key) +
      '" title="' +
      escapeHtml(on ? "Desfazer a remoção de " + what : "Remover " + what + " (vai para o script de remoção)") +
      '">' +
      (on ? "↺" : TRASH_SVG) +
      "</span>"
    );
  }
  var TRASH_SVG =
    '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path fill="currentColor" d="M6 1h4l1 1h3v2H2V2h3zM3 5h10l-1 10H4zm3 2v6h1V7zm3 0v6h1V7z"/></svg>';
  // lista dos itens na lixeira (com desfazer)
  function renderRmvOps() {
    var box = $("rmvOpsBox");
    if (!box) return;
    var ks = Object.keys(rmvSet),
      rs = Object.keys(rstSet);
    box.innerHTML =
      (rs.length
        ? '<div class="cho-h">Resets</div>' +
          rs
            .map(function (k) {
              return (
                '<div class="cho-r"><span class="cho-k ant rst">reset</span> ' +
                escapeHtml(rstTxt(k)) +
                ' <button class="ghost sm" type="button" data-rstundo="' +
                escapeHtml(k) +
                '">desfazer</button></div>'
              );
            })
            .join("")
        : "") +
      (ks.length
        ? '<div class="cho-h">Remoções (lixeira)</div>' +
          ks
            .map(function (k) {
              return (
                '<div class="cho-r"><span class="cho-k ant del">remover</span> ' +
                escapeHtml(rmvTxt(k)) +
                ' <button class="ghost sm" type="button" data-rmvundo="' +
                escapeHtml(k) +
                '">desfazer</button></div>'
              );
            })
            .join("")
        : "");
  }
  // ================= RESET (RST BRD / RST BRDPWROFF) das placas BBP e das RRUs =================
  // nome legível do item com reset marcado ("RRU 0/81/0 (L18_2) · RST BRDPWROFF forçado")
  function rstTxt(k) {
    var o = rstSet[k] || {},
      u = phys && phys.rrus[k],
      b = boards[k];
    return (
      (u ? (u.isRhub ? "RHUB " : "RRU ") : "Placa " + ((b && (b.mfrType || b.configType)) || "") + " ") +
      k.split("_").join("/") +
      (u && u.name ? " (" + u.name + ")" : "") +
      " · RST " +
      (o.how || "BRD") +
      (o.force ? " forçado" : "")
    );
  }
  // script dos resets (vai no fim, depois das edições e remoções). Reset derruba as células da placa/RRU até ela voltar.
  function rstCmds() {
    var out = { cmds: [], warn: [] },
      ks = Object.keys(rstSet);
    if (!ks.length) return out;
    out.cmds.push("// Reset: " + ks.map(rstTxt).join(" · "));
    ks.forEach(function (k) {
      var o = rstSet[k],
        p = k.split("_");
      if (rmvSet["brd:" + k] || rmvSet["rru:" + k]) {
        out.warn.push(rstTxt(k) + ": está na lixeira também — o reset saiu do script.");
        return;
      }
      out.cmds.push(
        "RST " +
          (o.how === "BRDPWROFF" ? "BRDPWROFF" : "BRD") +
          ":CN=" +
          p[0] +
          ",SRN=" +
          p[1] +
          ",SN=" +
          p[2] +
          (o.force ? ",FOCRST=YES" : "") +
          ";"
      );
    });
    out.warn.push("Reset derruba as células servidas pela placa/RRU até ela voltar (alguns minutos).");
    return out;
  }
  var POWER_SVG =
    '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 3v8"/><path d="M6.4 6.6a8 8 0 1 0 11.2 0"/></svg>';
  // botão de reset no card (abre o menu: RST BRD ou RST BRDPWROFF e se é forçado)
  function rstBtn(k, what) {
    var on = rstSet[k];
    return (
      '<span class="prst' +
      (on ? " on" : "") +
      '" data-rst="' +
      escapeHtml(k) +
      '" data-what="' +
      escapeHtml(what) +
      '" title="' +
      escapeHtml(on ? "Reset marcado: " + rstTxt(k) + " (clique para mudar ou tirar)" : "Reset " + what + " (RST BRD / RST BRDPWROFF)") +
      '">' +
      POWER_SVG +
      "</span>"
    );
  }
  // menu flutuante do reset, ao lado do botão: tipo de reset + forçado → põe/tira do script
  function rstMenu(btn) {
    var k = btn.getAttribute("data-rst"),
      what = btn.getAttribute("data-what"),
      cur = rstSet[k] || { how: "BRD", force: false },
      pop = $("rstPop");
    if (!pop) {
      pop = document.createElement("div");
      pop.id = "rstPop";
      pop.setAttribute("role", "dialog");
      document.body.appendChild(pop);
      document.addEventListener("mousedown", function (e) {
        if (!pop.hidden && !pop.contains(e.target) && !e.target.closest(".prst")) pop.hidden = true;
      });
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape") pop.hidden = true;
      });
    }
    pop.innerHTML =
      '<div class="rp-h">Reset · ' +
      escapeHtml(what) +
      '</div><label class="rp-o"><input type="radio" name="rpHow" value="BRD"' +
      (cur.how !== "BRDPWROFF" ? " checked" : "") +
      "><span><b>RST BRD</b><br><small>reinicia a placa</small></span></label>" +
      '<label class="rp-o"><input type="radio" name="rpHow" value="BRDPWROFF"' +
      (cur.how === "BRDPWROFF" ? " checked" : "") +
      "><span><b>RST BRDPWROFF</b><br><small>desliga e liga a alimentação</small></span></label>" +
      '<label class="rp-f"><input type="checkbox" id="rpForce"' +
      (cur.force ? " checked" : "") +
      '> Forçado <span class="muted">(FOCRST=YES)</span></label>' +
      '<div class="rp-b"><button class="primary sm" type="button" id="rpOk">' +
      (rstSet[k] ? "Atualizar" : "Pôr no script") +
      "</button>" +
      (rstSet[k] ? '<button class="danger sm" type="button" id="rpDel">Tirar do script</button>' : "") +
      '<button class="ghost sm" type="button" id="rpNo">Cancelar</button></div>';
    pop.hidden = false;
    var r = btn.getBoundingClientRect(),
      w = pop.offsetWidth,
      h = pop.offsetHeight;
    pop.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left - 10)) + "px";
    pop.style.top = (r.bottom + h + 8 > window.innerHeight ? Math.max(8, r.top - h - 6) : r.bottom + 6) + "px";
    $("rpOk").onclick = function () {
      var how = pop.querySelector("input[name=rpHow]:checked");
      rstSet[k] = { how: how ? how.value : "BRD", force: $("rpForce").checked };
      pop.hidden = true;
      renderPhys(true);
    };
    if ($("rpDel"))
      $("rpDel").onclick = function () {
        delete rstSet[k];
        pop.hidden = true;
        renderPhys(true);
      };
    $("rpNo").onclick = function () {
      pop.hidden = true;
    };
    $("rpOk").focus();
  }
  // ================= CRIAR OBJETOS NOVOS (+ no pé das colunas: BBP, RRU, SECTOR, SECTOREQM, Célula) =================
  // Cada "+" abre uma janelinha com os campos obrigatórios (os mesmos dos scripts de ampliação validados em campo) já sugeridos
  // pelos dados do site; o objeto entra tracejado no diagrama, ligado aos vizinhos, e o script sai na ordem de dependência:
  // ADD BRD → BASEBANDEQM → ADD RRUCHAIN → ADD RRU → ADD SECTOR → ADD SECTOREQM → ADD CELL → EUCELLSECTOREQM → CELLOP → UBL → ACT.
  // newObjs = objetos a criar (id interno = newSeq). Campos por tipo:
  //   brd  { slot, bt, bbws:{GSM,UMTS,LTE_FDD,LTE_TDD,NBIOT,NR → 0|1}, bbMode:"none"|"add"|"new", bbId, bbTp }
  //   rru  { port:"CN_SRN_SLOT_PORTA" (porta da BBP), rcn, srn, rt, rs, rn, tr:"4T4R" }
  //   sec  { sid, name, rru (chave da RRU), ants:[{k,ch}] }
  //   eq   { eid, sec, ants:[{k,ch}] }
  //   cell { lcid, cellId, name, band, dl, bw, pci, rsi, txrx, eq, bb, tas:"0,2", erpd }
  var newObjs = [],
    newSeq = 0;
  // RS e RT da RRU: listas da base de comandos da aba 16 (data/mml/comm › ADD RRU com RT=MRRU, RAN20)
  // prettier-ignore
  var NEW_RS = ["GO","UO","LO","TDL","MO","RO","GU","GL","GT","GM","UL","UT","UM","LFTD","LM","TL","CU","CL","CM","UR","LR","TR","TM","RM","WL","GUL","GUT","GUM","GLFTD","GLM","ULFTD","ULM","CLM","ULR","UTR","UTM","URM","LRM","TRM","LFTDR"];
  var NEW_RS_TXT = { GO: "só GSM", UO: "só UMTS", LO: "só LTE FDD", TDL: "só LTE TDD", MO: "só NB-IoT", UL: "UMTS + LTE", GL: "GSM + LTE" };
  NEW_RS_TXT.LM = "LTE + NB-IoT";
  NEW_RS_TXT.GU = "GSM + UMTS";
  NEW_RS_TXT.GUL = "GSM + UMTS + LTE";
  NEW_RS_TXT.ULM = "UMTS + LTE + NB-IoT";
  NEW_RS_TXT.GLM = "GSM + LTE + NB-IoT"; // no RS da Huawei, M = NB-IoT (LM = LTE + NB-IoT)
  var NEW_RT = ["MRRU", "LRRU", "MRXU", "PRRU", "GRRU", "ORRU", "AIRU", "MRIU", "MPMU"];
  var NEW_TR = ["2T2R", "4T4R", "8T8R"];
  var NEW_BT = ["UBBP", "LBBP", "WBBP", "UBBP-W"];
  var NEW_BBWS = [
    ["GSM", "GSM"],
    ["UMTS", "UMTS"],
    ["LTE_FDD", "LTE FDD"],
    ["LTE_TDD", "LTE TDD"],
    ["NBIOT", "NB-IoT"],
    ["NR", "NR"]
  ];
  var NEW_BANDS = [
    ["1", "B1 · 2100"],
    ["3", "B3 · 1800"],
    ["5", "B5 · 850"],
    ["7", "B7 · 2600"],
    ["8", "B8 · 900"],
    ["28", "B28 · 700"]
  ];
  // largura de banda LTE (MHz) → valor do ADD CELL
  var NEW_BW = { "5": "CELL_BW_N25", "10": "CELL_BW_N50", "15": "CELL_BW_N75", "20": "CELL_BW_N100" };
  var NEW_NAME = { brd: "BBP", rru: "RRU", sec: "SECTOR", eq: "SECTOREQM", cell: "célula", cells: "células" };
  function newOf(t) {
    return newObjs.filter(function (o) {
      return o.t === t;
    });
  }
  function newById(id) {
    return (
      newObjs.filter(function (o) {
        return o.id === id;
      })[0] || null
    );
  }
  function kParts(k) {
    var p = String(k).split("_");
    return { cn: p[0], srn: p[1], sn: p[2] };
  }
  function isNum(v) {
    return /^\d+$/.test(String(v === undefined || v === null ? "" : v).trim());
  }
  // porta da BBP da RRU nova ("0_0_1_2") → { cab, srn, slot, port }
  function newHead(o) {
    var p = String(o.port || "").split("_");
    return { cab: p[0] || "0", srn: p[1] || "0", slot: p[2] || "", port: p[3] || "" };
  }
  function newRruKey(o) {
    return rkey("0", o.srn, "0");
  }
  // portas de antena da RRU nova pelo TX/RX escolhido (4T4R → R0A…R0D)
  function newRruPorts(o) {
    var m = /(\d+)T(\d+)R/.exec(o.tr || ""),
      n = m ? Math.min(8, Math.max(+m[1], +m[2])) : 0,
      out = [];
    for (var i = 0; i < n; i++) out.push("R0" + "ABCDEFGH".charAt(i));
    return out;
  }
  // IDs já usados no site (lidos + novos), sem contar o objeto em edição — para sugerir e validar
  function usedIds(t, except) {
    var u = {};
    function add(v) {
      if (v !== undefined && v !== null && String(v).trim() !== "") u[String(v).trim()] = 1;
    }
    Object.keys(boards).forEach(function (bk) {
      var p = bk.split("_");
      if (t === "slot" && p[0] === "0" && p[1] === "0") add(p[2]);
      if (t === "srn" && p[1] !== "0") add(p[1]);
    });
    if (phys) {
      if (t === "srn")
        Object.keys(phys.rrus).forEach(function (k) {
          add(phys.rrus[k].srn);
        });
      if (t === "sec") Object.keys(phys.sectors).forEach(add);
      if (t === "eq") Object.keys(phys.secEqs).forEach(add);
    }
    if (t === "rcn") Object.keys(usedChainNos()).forEach(add);
    if (t === "lcid")
      sortedCells().forEach(function (c) {
        if (c.tech !== "NR" && c.tech !== "UMTS") add(c.localCellId); // LTE e NB-IoT dividem o Local Cell ID
      });
    newObjs.forEach(function (o) {
      if (o === except) return;
      if (t === "slot" && o.t === "brd") add(o.slot);
      if (t === "srn" && o.t === "rru") add(o.srn);
      if (t === "rcn" && o.t === "rru") add(o.rcn);
      if (t === "sec" && o.t === "sec") add(o.sid);
      if (t === "eq" && o.t === "eq") add(o.eid);
      if (t === "lcid" && o.t === "cell") add(o.lcid);
    });
    return u;
  }
  function nextFree(used, from, to) {
    for (var i = from; i <= to; i++) if (!used[String(i)]) return String(i);
    return "";
  }
  // SRN/RCN sugerido para a RRU nova: o mesmo número livre nos dois (padrão dos scripts: RCN=90, SRN=90)
  function nextRruNo(except) {
    var a = usedIds("rcn", except),
      b = usedIds("srn", except),
      ns = Object.keys(a)
        .concat(Object.keys(b))
        .map(Number)
        .filter(function (n) {
          return n >= 60 && n <= 250;
        });
    var lo = ns.length ? Math.min.apply(null, ns) : 60;
    for (var i = lo; i <= 250; i++) if (!a[i] && !b[i]) return String(i);
    for (i = 60; i < lo; i++) if (!a[i] && !b[i]) return String(i);
    return "";
  }
  // BBPs do site (lidas, sem as marcadas na lixeira, + novas)
  function allBbps() {
    var out = [];
    sortedBoards()
      .filter(isBbpBoard)
      .forEach(function (b) {
        if (rmvSet["brd:" + rkey(b.cab, b.srn, b.slot)]) return;
        out.push({
          cab: String(b.cab),
          srn: String(b.srn),
          slot: String(b.slot),
          txt: (b.mfrType || b.configType || "BBP") + " · slot " + b.slot
        });
      });
    newOf("brd").forEach(function (o) {
      out.push({ cab: "0", srn: "0", slot: String(o.slot), txt: o.bt + " · slot " + o.slot + " (nova)", isNew: true });
    });
    return out;
  }
  // portas livres das BBPs: sem RRU Chain lida/editada e sem RRU nova (a RRU em edição continua vendo a dela)
  function freeBbpPorts(except) {
    var out = [];
    allBbps().forEach(function (b) {
      for (var p = 0; p < 6; p++) {
        if (portOwner(b.cab, b.srn, b.slot, String(p)) !== null) continue;
        var v = [b.cab, b.srn, b.slot, p].join("_");
        if (
          newOf("rru").some(function (o) {
            return o !== except && o.port === v;
          })
        )
          continue;
        out.push([v, b.txt + " · porta " + p]);
      }
    });
    return out;
  }
  // RRUs (lidas + novas) com as portas de antena R0A…: [{ k, name, ports, isNew }]
  function allRruList() {
    var out = [];
    if (phys)
      Object.keys(phys.rrus).forEach(function (k) {
        var u = phys.rrus[k];
        if (u.isRhub || rmvSet["rru:" + k]) return;
        var ps = rruAllPorts(u).filter(function (p) {
          return /^R\d[A-H]$/.test(p);
        });
        if (ps.length) out.push({ k: k, name: (rruEdits[k] || u.name || u.type || "RRU") + " · SRN " + u.srn, ports: ps, isNew: false });
      });
    newOf("rru").forEach(function (o) {
      out.push({ k: newRruKey(o), name: (o.rn || "RRU") + " · SRN " + o.srn + " (nova)", ports: newRruPorts(o), isNew: true });
    });
    return out;
  }
  // SECTORs (lidos + novos): [{ id, name, ants, isNew }]
  function allSecList() {
    var out = [];
    if (phys)
      Object.keys(phys.sectors).forEach(function (id) {
        if (rmvSet["sec:" + id]) return;
        var s = phys.sectors[id];
        out.push({ id: String(id), name: s.name || "", ants: s.ants, isNew: false });
      });
    newOf("sec").forEach(function (o) {
      out.push({ id: String(o.sid), name: o.name, ants: o.ants, isNew: true });
    });
    return out;
  }
  function secById(id) {
    return (
      allSecList().filter(function (s) {
        return s.id === String(id);
      })[0] || null
    );
  }
  // SECTOREQMs (lidos + novos): [{ id, sector, ants, isNew }]
  function allEqList() {
    var out = [];
    if (phys)
      Object.keys(phys.secEqs).forEach(function (id) {
        if (rmvSet["eq:" + id]) return;
        var e = phys.secEqs[id];
        out.push({ id: String(id), sector: String(e.sector), ants: e.ants, isNew: false });
      });
    newOf("eq").forEach(function (o) {
      out.push({ id: String(o.eid), sector: String(o.sec), ants: o.ants, isNew: true });
    });
    return out;
  }
  // BASEBANDEQMs que a célula pode usar: os da aba 5 (lidos + novos de lá) + os novos criados junto com a BBP aqui
  function bbChoices() {
    var seen = {},
      out = [];
    bbList().forEach(function (e) {
      if (e.del || seen[e.id]) return;
      seen[e.id] = 1;
      out.push([e.id, "BASEBANDEQM " + e.id + " · " + e.tp + (e.isNew ? " (novo na aba 5)" : "")]);
    });
    newOf("brd").forEach(function (o) {
      if (o.bbMode !== "new" || seen[o.bbId]) return;
      seen[o.bbId] = 1;
      out.push([String(o.bbId), "BASEBANDEQM " + o.bbId + " · " + o.bbTp + " (novo, BBP slot " + o.slot + ")"]);
    });
    return out;
  }
  // mesma lista, com texto curto (cabe na grade de 3 colunas da célula)
  function bbChoicesShort() {
    return bbChoices().map(function (x) {
      return [x[0], x[1].replace(/^BASEBANDEQM /, "").replace(/ \(.*\)$/, "")];
    });
  }
  function bbwsTxt(w) {
    return NEW_BBWS.map(function (x) {
      return x[0] + "-" + (w && w[x[0]] ? 1 : 0);
    })
      .filter(function (s) {
        return s !== "NR-0"; // NR só entra quando marcado (igual aos scripts de campo)
      })
      .join("&");
  }
  function antTxt(list) {
    return list
      .map(function (a) {
        return a.ch;
      })
      .join("/");
  }
  // campos com erro do objeto (ou dos valores da janelinha): { campo: "motivo" }
  function newValidate(t, v, except) {
    var er = {};
    function req(f, txt) {
      if (v[f] === undefined || v[f] === null || String(v[f]).trim() === "") er[f] = txt || "obrigatório";
    }
    function num(f, lo, hi, set, what) {
      if (er[f]) return;
      if (!isNum(v[f])) return (er[f] = "número de " + lo + " a " + hi);
      var n = +v[f];
      if (n < lo || n > hi) return (er[f] = "de " + lo + " a " + hi);
      if (set && set[String(n)]) er[f] = (what || "ID") + " " + n + " já existe no site";
    }
    if (t === "brd") {
      req("slot");
      num("slot", 0, 5, usedIds("slot", except), "slot");
      req("bt");
      if (
        !NEW_BBWS.some(function (x) {
          return v.bbws && v.bbws[x[0]];
        })
      )
        er.bbws = "marque ao menos um modo";
      if (
        v.bbMode === "add" &&
        !bbList().some(function (e) {
          return !e.del && e.id === String(v.bbId);
        })
      )
        er.bbId = "escolha um BASEBANDEQM existente";
      if (v.bbMode === "new") {
        var taken = {};
        bbList().forEach(function (e) {
          taken[e.id] = 1;
        });
        newOf("brd").forEach(function (o) {
          if (o !== except && o.bbMode === "new") taken[String(o.bbId)] = 1;
        });
        req("bbId");
        num("bbId", 0, 23, taken, "BASEBANDEQM");
      }
    }
    if (t === "rru") {
      req("port", "escolha a porta da BBP");
      if (
        !er.port &&
        !freeBbpPorts(except).some(function (x) {
          return x[0] === v.port;
        })
      )
        er.port = "porta ocupada ou BBP inexistente";
      req("rcn");
      num("rcn", 0, 250, usedIds("rcn", except), "RCN");
      req("srn");
      num("srn", 60, 254, usedIds("srn", except), "SRN");
      req("rt");
      req("rs", "escolha o RS (modo de trabalho)");
      req("tr", "escolha 2T2R, 4T4R ou 8T8R");
      if (!validName(String(v.rn || "").trim())) er.rn = "nome vazio, com aspas/; ou > 64";
    }
    if (t === "sec") {
      req("sid");
      num("sid", 0, 65535, usedIds("sec", except), "SECTOR");
      if (!validName(String(v.name || "").trim())) er.name = "nome vazio, com aspas/; ou > 64";
      if (!v.ants || !v.ants.length) er.ants = "marque ao menos uma porta";
      else {
        var rr = allRruList();
        if (
          v.ants.some(function (a) {
            return !rr.some(function (r) {
              return r.k === a.k && r.ports.indexOf(a.ch) >= 0;
            });
          })
        )
          er.ants = "porta de RRU que não existe mais";
      }
    }
    if (t === "eq") {
      req("eid");
      num("eid", 0, 65535, usedIds("eq", except), "SECTOREQM");
      var s = secById(v.sec);
      if (!s) er.sec = "escolha o SECTOR";
      if (!v.ants || !v.ants.length) er.ants = "marque ao menos uma porta";
      else if (
        s &&
        v.ants.some(function (a) {
          return !antHas(s.ants, a);
        })
      )
        er.ants = "o SECTOREQM só usa portas do seu SECTOR";
    }
    if (t === "cell") {
      req("lcid");
      num("lcid", 0, 255, usedIds("lcid", except), "Local Cell ID");
      req("cellId");
      num("cellId", 0, 255);
      if (!validName(String(v.name || "").trim())) er.name = "nome vazio, com aspas/; ou > 64";
      req("band");
      if (v.kind === "nb") {
        // NB-IoT em guard band: PRB DL/UL e a portadora LTE âncora (EARFCN + largura)
        req("nbDl");
        num("nbDl", 0, 262143);
        req("nbUl");
        num("nbUl", 0, 262143);
        req("lteDl", "EARFCN da LTE âncora");
        num("lteDl", 0, 262143);
        if (!NEW_BW[v.lteBw]) er.lteBw = "largura da LTE âncora";
      } else {
        req("dl");
        num("dl", 0, 262143);
        req("bw");
        req("rsi", "do eRPD");
        num("rsi", 0, 837);
      }
      req("pci", "do eRPD");
      num("pci", 0, 503);
      req("txrx");
      if (
        !allEqList().some(function (e) {
          return e.id === String(v.eq);
        })
      )
        er.eq = "escolha o SECTOREQM";
      req("bb", "escolha o BASEBANDEQM");
      if (!/^\d+(\s*,\s*\d+)*$/.test(String(v.tas || "").trim())) er.tas = "IDs separados por vírgula (ex.: 0 ou 0,2)";
    }
    return er;
  }
  // comandos da criação, na ordem de dependência; objeto com erro sai comentado e com aviso
  function newCmds() {
    var out = [],
      warn = [];
    if (!newObjs.length) return { cmds: out, warn: warn };
    function ok(o) {
      var er = newValidate(o.t, o, o),
        ks = Object.keys(er);
      if (!ks.length) return true;
      warn.push(
        "Nova " +
          NEW_NAME[o.t] +
          " " +
          newLabel(o) +
          ": " +
          ks
            .map(function (k) {
              return k + " " + er[k];
            })
            .join(", ") +
          " — corrija no ✎ do cartão."
      );
      out.push("// " + NEW_NAME[o.t] + " " + newLabel(o) + " bloqueada: corrija no ✎ do cartão tracejado");
      return false;
    }
    function ants(list, withType) {
      return list
        .map(function (a, i) {
          var q = kParts(a.k),
            n = i + 1;
          return (
            ",ANT" +
            n +
            "CN=" +
            q.cn +
            ",ANT" +
            n +
            "SRN=" +
            q.srn +
            ",ANT" +
            n +
            "SN=" +
            q.sn +
            ",ANT" +
            n +
            "N=" +
            a.ch +
            (withType ? ",ANTTYPE" + n + "=RXTX_MODE" : "")
          );
        })
        .join("");
    }
    out.push("// ===== Criação de objetos (Conexão física) =====");
    var brds = newOf("brd").filter(ok);
    brds.forEach(function (o) {
      out.push("ADD BRD:SN=" + o.slot + ",BT=" + o.bt + ",BBWS=" + bbwsTxt(o.bbws) + ";");
    });
    brds.forEach(function (o) {
      if (o.bbMode === "add")
        out.push("MOD BASEBANDEQM:BASEBANDEQMID=" + o.bbId + ",BASEBANDEQMTYPE=" + bbTypeOf(o.bbId) + ",OPMODE=ADD,SN=" + o.slot + ";");
      if (o.bbMode === "new")
        out.push(
          "ADD BASEBANDEQM:BASEBANDEQMID=" +
            o.bbId +
            ",BASEBANDEQMTYPE=" +
            o.bbTp +
            (o.bbTp === "DL" ? "" : ",UMTSDEMMODE=NULL") +
            ",CN1=0,SRN1=0,SN1=" +
            o.slot +
            ";"
        );
    });
    var rrus = newOf("rru").filter(ok);
    rrus.forEach(function (o) {
      var h = newHead(o);
      out = out.concat(chainCmdFor({ type: "add", no: o.rcn, cab: h.cab, srn: h.srn, slot: h.slot, port: h.port }));
    });
    rrus.forEach(function (o) {
      var m = /(\d+)T(\d+)R/.exec(o.tr);
      out.push(
        "ADD RRU:CN=0,SRN=" +
          o.srn +
          ",SN=0,TP=TRUNK,RCN=" +
          o.rcn +
          ",PS=0,RT=" +
          o.rt +
          ",RS=" +
          o.rs +
          ',RN="' +
          String(o.rn).trim() +
          '",RXNUM=' +
          m[2] +
          ",TXNUM=" +
          m[1] +
          ",ALMPROCSW=ON,ALMPROCTHRHLD=20,ALMTHRHLD=15,MNTMODE=NORMAL,RFDCPWROFFALMDETECTSW=OFF,RFTXSIGNDETECTSW=OFF,DORMANCYSW=OFF,TEMPERATUREALMDETENHSW=OFF,DCUVADSW=OFF;"
      );
    });
    newOf("sec")
      .filter(ok)
      .forEach(function (o) {
        out.push(
          "ADD SECTOR:SECTORID=" +
            o.sid +
            ',SECNAME="' +
            String(o.name).trim() +
            '",ANTNUM=' +
            o.ants.length +
            ants(o.ants) +
            ",CREATESECTOREQM=FALSE;"
        );
      });
    newOf("eq")
      .filter(ok)
      .forEach(function (o) {
        out.push(
          "ADD SECTOREQM:SECTOREQMID=" +
            o.eid +
            ",SECTORID=" +
            o.sec +
            ",ANTCFGMODE=ANTENNAPORT,ANTNUM=" +
            o.ants.length +
            ants(o.ants, true) +
            ";"
        );
      });
    var allCs = newOf("cell").filter(ok),
      cs = allCs.filter(function (o) {
        return o.kind !== "nb";
      }),
      nbs = allCs.filter(function (o) {
        return o.kind === "nb";
      });
    cs.forEach(function (o) {
      out.push(
        "ADD CELL:LOCALCELLID=" +
          o.lcid +
          ',CELLNAME="' +
          String(o.name).trim() +
          '",NBCELLFLAG=FALSE,FREQBAND=' +
          o.band +
          ",ULEARFCNCFGIND=NOT_CFG,DLEARFCN=" +
          o.dl +
          ",ULBANDWIDTH=" +
          NEW_BW[o.bw] +
          ",DLBANDWIDTH=" +
          NEW_BW[o.bw] +
          ",CELLID=" +
          o.cellId +
          ",PHYCELLID=" +
          o.pci +
          ",FDDTDDIND=CELL_FDD,EUCELLSTANDBYMODE=ACTIVE,ROOTSEQUENCEIDX=" +
          o.rsi +
          ",HIGHSPEEDFLAG=LOW_SPEED,CUSTOMIZEDBANDWIDTHCFGIND=NOT_CFG,UEPOWERMAXCFGIND=CFG,UEPOWERMAX=23,MULTIRRUCELLFLAG=BOOLEAN_FALSE,TXRXMODE=" +
          o.txrx +
          ";"
      );
    });
    cs.forEach(function (o) {
      out.push("ADD EUCELLSECTOREQM:LOCALCELLID=" + o.lcid + ",SECTOREQMID=" + o.eq + ",BASEBANDEQMID=" + o.bb + ";");
    });
    if (cs.length) out.push("// espera 20 s antes da lista de CELLOP (evita System Busy)", "#WAIT 20");
    cs.forEach(function (o) {
      String(o.tas)
        .split(",")
        .forEach(function (ta) {
          out.push("ADD CELLOP:LOCALCELLID=" + o.lcid + ",TRACKINGAREAID=" + ta.trim() + ",MMECFGNUM=CELL_MME_CFG_NUM_0;");
        });
    });
    cs.forEach(function (o) {
      out.push("UBL CELL:LOCALCELLID=" + o.lcid + ";");
    });
    cs.forEach(function (o) {
      out.push("ACT CELL:LOCALCELLID=" + o.lcid + ";");
    });
    // NB-IoT (scripts de campo): ADD CELL NBCELLFLAG=TRUE → CELLOP → PRB guard band → EUPRBSECTOREQM → UBL → ACT
    if (nbs.length) out.push("// ----- NB-IoT -----");
    nbs.forEach(function (o) {
      out.push(
        "ADD CELL:LOCALCELLID=" +
          o.lcid +
          ',CELLNAME="' +
          String(o.name).trim() +
          '",NBCELLFLAG=TRUE,COVERAGELEVELTYPE=COVERAGE_LEVEL_0-1&COVERAGE_LEVEL_1-1&COVERAGE_LEVEL_2-1,CELLID=' +
          o.cellId +
          ",PHYCELLID=" +
          o.pci +
          ",FDDTDDIND=CELL_FDD,EUCELLSTANDBYMODE=ACTIVE,HIGHSPEEDFLAG=LOW_SPEED,CUSTOMIZEDBANDWIDTHCFGIND=NOT_CFG,UEPOWERMAXCFGIND=NOT_CFG,MULTIRRUCELLFLAG=BOOLEAN_FALSE,TXRXMODE=" +
          o.txrx +
          ";"
      );
    });
    if (nbs.length) out.push("// espera 20 s antes da lista de CELLOP (evita System Busy)", "#WAIT 20");
    nbs.forEach(function (o) {
      String(o.tas)
        .split(",")
        .forEach(function (ta) {
          out.push("ADD CELLOP:LOCALCELLID=" + o.lcid + ",TRACKINGAREAID=" + ta.trim() + ",MMECFGNUM=CELL_MME_CFG_NUM_0;");
        });
    });
    nbs.forEach(function (o) {
      out.push(
        "ADD PRB:LOCALCELLID=" +
          o.lcid +
          ",PRBID=" +
          o.lcid +
          ",DEPLOYMODE=GUARD_BAND,WORKMODE=UL_DL,ANCHORCARRIERFLAG=TRUE,FREQBAND=" +
          o.band +
          ",ULEARFCNCFGIND=CFG,LTEULRBINDEX=255,ULEARFCN=" +
          o.nbUl +
          ",ULFREQOFFSET=POS_0,LTEDLRBINDEX=255,DLEARFCN=" +
          o.nbDl +
          ",DLFREQOFFSET=NEG_2,NRCELLGBCFGIND=NOT_CFG,LTEBANDWIDTH=LTE_SYSTEM_BW_" +
          o.lteBw +
          "M,LTEDLEARFCN=" +
          o.lteDl +
          ";"
      );
    });
    nbs.forEach(function (o) {
      out.push("ADD EUPRBSECTOREQM:LOCALCELLID=" + o.lcid + ",PRBID=" + o.lcid + ",SECTOREQMID=" + o.eq + ",BASEBANDEQMID=" + o.bb + ";");
    });
    nbs.forEach(function (o) {
      out.push("UBL CELL:LOCALCELLID=" + o.lcid + ";");
    });
    nbs.forEach(function (o) {
      out.push("ACT CELL:LOCALCELLID=" + o.lcid + ";");
    });
    if (nbs.length)
      warn.push(
        "NB-IoT: o Tracking Area do CELLOP (ex.: 40) tem de existir no site (CNOPERATORTA do IoT com MMECAPINFO); o script não cria."
      );
    if (allCs.length) warn.push("Células novas: depois de ativar, aplique o Baseline (aba 8) e as vizinhanças/CA (aba 4).");
    return { cmds: out, warn: warn };
  }
  // tipo (ULDL/UL/DL) de um BASEBANDEQM existente — para o MOD BASEBANDEQM da BBP nova
  function bbTypeOf(id) {
    var e = bbList().filter(function (x) {
      return !x.del && x.id === String(id);
    })[0];
    return e ? e.tp : "ULDL";
  }
  function newLabel(o) {
    if (o.t === "brd") return "slot " + o.slot;
    if (o.t === "rru") return "SRN " + o.srn;
    if (o.t === "sec") return o.sid;
    if (o.t === "eq") return o.eid;
    return o.lcid + (o.name ? " (" + o.name + ")" : "");
  }
  // SECTORs novos que usam a porta de uma RRU (para o cartão da RRU lida mostrar "→ S90 (novo)")
  function newSecsOnPort(k, ch) {
    return newOf("sec")
      .filter(function (o) {
        return antHas(o.ants, { k: k, ch: ch });
      })
      .map(function (o) {
        return o.sid;
      });
  }
  // põe os objetos novos no modelo do diagrama (nós tracejados + ligações com o que já existe)
  function newIntoModel(M, node, edge) {
    newOf("brd").forEach(function (o) {
      var k = rkey("0", "0", o.slot);
      var b = M.nodes["B:" + k] || node("B:" + k, { t: "B", k: k, cab: "0", srn: "0", slot: String(o.slot), ports: {} });
      b.isNew = true;
      b.nobj = o;
    });
    newOf("rru").forEach(function (o) {
      var h = newHead(o),
        bk = rkey(h.cab, h.srn, h.slot),
        k = newRruKey(o);
      var b = M.nodes["B:" + bk] || node("B:" + bk, { t: "B", k: bk, cab: h.cab, srn: h.srn, slot: h.slot, ports: {} });
      b.ports[h.port] = { no: String(o.rcn), isNew: true, ownNew: true };
      node("R:" + k, {
        t: "R",
        isNew: true,
        nobj: o,
        u: {
          k: k,
          cab: "0",
          srn: String(o.srn),
          slot: "0",
          chain: String(o.rcn),
          pos: "0",
          type: o.rt,
          mode: o.rs,
          name: o.rn,
          ports: [],
          isNew: true
        }
      });
      edge("B:" + bk, "R:" + k, "bp:" + bk + "_" + h.port, "ri:" + k, "fo");
    });
    newOf("sec").forEach(function (o) {
      node("S:" + o.sid, { t: "S", isNew: true, nobj: o, s: { id: String(o.sid), name: o.name, modes: [], ants: o.ants } });
      o.ants.forEach(function (a) {
        edge("R:" + a.k, "S:" + o.sid, "ra:" + a.k + "|" + a.ch, "sa:" + o.sid + "|" + a.k + "|" + a.ch, "rf");
      });
    });
    newOf("eq").forEach(function (o) {
      node("E:" + o.eid, {
        t: "E",
        isNew: true,
        nobj: o,
        e: { id: String(o.eid), sector: String(o.sec), ants: o.ants, cfg: "ANTENNAPORT" }
      });
      o.ants.forEach(function (a) {
        var pk = a.k + "|" + a.ch;
        edge("S:" + o.sec, "E:" + o.eid, "so:" + o.sec + "|" + pk, "ei:" + o.eid + "|" + pk, "se");
      });
    });
    newOf("cell").forEach(function (o) {
      var k = "N" + o.lcid;
      node("C:" + k, {
        t: "C",
        isNew: true,
        nobj: o,
        c: { k: k, cellName: o.name, localCellId: String(o.lcid), tech: "LTE", sectorEqms: [String(o.eq)] }
      });
      edge("E:" + o.eq, "C:" + k, "eo:" + o.eq, "ci:" + k, "ce");
    });
  }
  // ícones do cartão novo: ✎ editar e ✕ desfazer
  function newIcons(o) {
    return (
      '<span class="nico nundo" data-nundo="' +
      o.id +
      '" title="Desfazer: tira esta ' +
      NEW_NAME[o.t] +
      ' nova (e o que depende dela)">✕</span><span class="nico nedit" data-nedit="' +
      o.id +
      '" title="Editar">✎</span>'
    );
  }
  // cartão tracejado de um objeto novo (RRU, SECTOR, SECTOREQM ou célula), com as mesmas portas-âncora do diagrama
  function newCardHtml(id) {
    var n = pModel.nodes[id],
      o = n.nobj,
      E = escapeHtml,
      h = [],
      bad = Object.keys(newValidate(o.t, o, o)).length;
    h.push('<div class="pcard pnew' + (bad ? " pnbad" : "") + '" data-node="' + E(id) + '">');
    if (o.t === "rru") {
      var hd = newHead(o);
      h.push('<div class="pport l" data-n="ri:' + E(n.u.k) + '">in · CPRI · chain ' + E(o.rcn) + " (nova)</div>");
      h.push(
        '<div class="pc-t">' +
          newIcons(o) +
          E(o.rt) +
          ' <span class="pt">nova · ' +
          E(o.rs || "RS?") +
          " · " +
          E(o.tr || "?") +
          "</span></div>"
      );
      h.push(
        '<div class="pc-s">CN0/SRN' +
          E(o.srn) +
          "/SLOT0 · Chain " +
          E(o.rcn) +
          "<br>BBP slot " +
          E(hd.slot) +
          " porta " +
          E(hd.port) +
          "</div>"
      );
      h.push('<div class="pc-s pn-name">' + E(o.rn) + "</div>");
      newRruPorts(o).forEach(function (p) {
        var ss = newSecsOnPort(n.u.k, p);
        h.push(
          '<div class="pport r ant' +
            (ss.length ? "" : " free") +
            '" data-n="ra:' +
            E(n.u.k + "|" + p) +
            '">' +
            E(p) +
            ' <span class="pt">' +
            (ss.length ? "→ S" + E(ss.join(",")) : "livre") +
            "</span></div>"
        );
      });
    } else if (o.t === "sec") {
      h.push('<div class="pc-t">' + newIcons(o) + "SECTOR " + E(o.sid) + ' <span class="pt">novo · ' + E(o.name) + "</span></div>");
      o.ants.forEach(function (a) {
        var pk = a.k + "|" + a.ch,
          eqs = newOf("eq")
            .filter(function (q) {
              return String(q.sec) === String(o.sid) && antHas(q.ants, a);
            })
            .map(function (q) {
              return q.eid;
            });
        h.push(
          '<div class="prow"><div class="pport l ant" data-n="sa:' +
            E(o.sid + "|" + pk) +
            '">' +
            E(a.ch) +
            ' <span class="pt">' +
            E(rruNameOf(a.k)) +
            '</span></div><div class="pport r ' +
            (eqs.length ? "out" : "free") +
            '" data-n="so:' +
            E(o.sid + "|" + pk) +
            '">' +
            (eqs.length ? "→ " + E(eqs.join(", ")) : "—") +
            "</div></div>"
        );
      });
    } else if (o.t === "eq") {
      h.push(
        '<div class="pc-t">' +
          newIcons(o) +
          "SECTOREQM " +
          E(o.eid) +
          ' <span class="pt">novo · Sector ' +
          E(o.sec) +
          " · ANTENNAPORT</span></div>"
      );
      o.ants.forEach(function (a) {
        h.push(
          '<div class="pport l ant" data-n="ei:' +
            E(o.eid + "|" + a.k + "|" + a.ch) +
            '">' +
            E(a.ch) +
            ' <span class="pt">' +
            E(rruNameOf(a.k)) +
            " · RX/TX</span></div>"
        );
      });
      h.push('<div class="pport r" data-n="eo:' + E(o.eid) + '">células</div>');
    } else if (o.t === "cell") {
      h.push('<div class="pport l" data-n="ci:' + E(n.c.k) + '">SECTOREQM ' + E(o.eq) + "</div>");
      h.push(
        '<div class="pc-t">' +
          newIcons(o) +
          E(o.name || "Célula " + o.lcid) +
          ' <span class="tag">' +
          (o.kind === "nb" ? "NB-IoT" : "LTE") +
          " · nova</span></div>"
      );
      if (o.kind === "nb")
        h.push(
          '<div class="pc-s">LCID ' +
            E(o.lcid) +
            " · B" +
            E(o.band) +
            " · PRB DL " +
            E(o.nbDl) +
            " / UL " +
            E(o.nbUl) +
            "<br>âncora LTE " +
            E(o.lteDl) +
            " · " +
            E(o.lteBw) +
            " MHz · PCI " +
            E(o.pci) +
            " · " +
            E(o.txrx) +
            " · BB " +
            E(o.bb) +
            " · TA " +
            E(o.tas) +
            "</div>"
        );
      else
        h.push(
          '<div class="pc-s">LCID ' +
            E(o.lcid) +
            " · B" +
            E(o.band) +
            " · EARFCN " +
            E(o.dl) +
            " · " +
            E(o.bw) +
            " MHz<br>PCI " +
            E(o.pci) +
            " · RSI " +
            E(o.rsi) +
            " · " +
            E(o.txrx) +
            " · BB " +
            E(o.bb) +
            " · TA " +
            E(o.tas) +
            "</div>"
        );
    }
    if (bad) h.push('<div class="tag-warn pc-s">⚠ com erro: clique no ✎</div>');
    h.push("</div>");
    return h.join("");
  }
  function rruNameOf(k) {
    var u = phys && phys.rrus[k];
    if (u) return rruEdits[k] || u.name || k;
    var o = newOf("rru").filter(function (x) {
      return newRruKey(x) === k;
    })[0];
    return o ? o.rn : k;
  }
  // botão "+" no pé da coluna
  function newAddBtn(t, txt, tip) {
    return (
      '<button class="ghost sm padd" type="button" data-newadd="' +
      t +
      '" title="' +
      escapeHtml(tip) +
      '">+ ' +
      escapeHtml(txt) +
      "</button>"
    );
  }
  // tira um objeto novo e, em cascata, o que dependia dele (RRU → portas dos SECTORs novos → SECTOREQM → célula)
  function newRemove(id) {
    var o = newById(id);
    if (!o) return;
    var gone = [o],
      changed = true;
    while (changed) {
      changed = false;
      newObjs.forEach(function (x) {
        if (gone.indexOf(x) >= 0) return;
        var dead = false,
          rk = gone
            .filter(function (g) {
              return g.t === "rru";
            })
            .map(newRruKey);
        if (x.t === "rru")
          dead = gone.some(function (g) {
            return g.t === "brd" && x.port.indexOf("0_0_" + g.slot + "_") === 0;
          });
        if ((x.t === "sec" || x.t === "eq") && rk.length) {
          var keep = x.ants.filter(function (a) {
            return rk.indexOf(a.k) < 0;
          });
          if (!keep.length) dead = true;
        }
        if (x.t === "eq")
          dead =
            dead ||
            gone.some(function (g) {
              return g.t === "sec" && String(g.sid) === String(x.sec);
            });
        if (x.t === "cell")
          dead = gone.some(function (g) {
            return g.t === "eq" && String(g.eid) === String(x.eq);
          });
        if (dead) {
          gone.push(x);
          changed = true;
        }
      });
    }
    var rk2 = gone
      .filter(function (g) {
        return g.t === "rru";
      })
      .map(newRruKey);
    newObjs = newObjs.filter(function (x) {
      return gone.indexOf(x) < 0;
    });
    newObjs.forEach(function (x) {
      if ((x.t === "sec" || x.t === "eq") && rk2.length)
        x.ants = x.ants.filter(function (a) {
          return rk2.indexOf(a.k) < 0;
        });
    });
    renderPhys(true);
    var msg =
      "Desfeito: " +
      NEW_NAME[o.t] +
      " " +
      newLabel(o) +
      (gone.length > 1 ? " e mais " + (gone.length - 1) + " objeto(s) novo(s) que dependiam dele." : ".");
    setTimeout(function () {
      $("physSelInfo").textContent = msg; // depois do redesenho (que repõe o texto padrão)
    }, 60);
  }
  // ---------- janelinha de criação/edição ----------
  // np = janelinha aberta: { t (tipo), edit (objeto novo em edição ou null), v (valores dos campos), next (abrir o próximo passo) }
  var np = null;
  var NP_TITLE = {
    brd: "Nova placa BBP",
    rru: "Nova RRU",
    sec: "Novo SECTOR",
    eq: "Novo SECTOREQM",
    cell: "Nova célula",
    cells: "Novas células (LTE e NB-IoT)"
  };
  var NP_SUB = {
    brd: "ADD BRD + BASEBANDEQM",
    rru: "ADD RRUCHAIN + ADD RRU",
    sec: "ADD SECTOR (+ SECTOREQM)",
    eq: "ADD SECTOREQM",
    cell: "ADD CELL + EUCELLSECTOREQM (ou PRB) + CELLOP + UBL + ACT",
    cells: "uma linha por célula · ADD CELL + EUCELLSECTOREQM / PRB + CELLOP + UBL + ACT"
  };
  var NP_NEXT = { brd: "rru", rru: "sec", sec: "cells", eq: "cells" };
  // valores sugeridos ao abrir (from = objeto do passo anterior, para já vir ligado nele)
  function npDefaults(t, from) {
    var v = {};
    if (t === "brd") {
      v.slot = nextFree(usedIds("slot"), 0, 5);
      v.bt = "UBBP";
      v.bbws = { LTE_FDD: 1 };
      var bl = bbChoices();
      v.bbMode = bl.length ? "add" : "new";
      v.bbId = bl.length ? bl[0][0] : bbNextId();
      v.bbTp = "ULDL";
    } else if (t === "rru") {
      var fp = freeBbpPorts();
      if (from && from.t === "brd")
        fp = fp.filter(function (x) {
          return x[0].indexOf("0_0_" + from.slot + "_") === 0;
        });
      v.port = fp.length ? fp[0][0] : "";
      v.rcn = v.srn = nextRruNo();
      v.rt = "MRRU";
      v.rs = "";
      v.tr = "";
      v.rn = "RRU_";
      v.qty = "1";
    } else if (t === "sec") {
      var rr = allRruList(),
        r0 = from && from.t === "rru" ? newRruKey(from) : rr.length ? rr[0].k : "";
      v.rru = r0;
      var rinfo = rr.filter(function (r) {
        return r.k === r0;
      })[0];
      var used = usedIds("sec"),
        pref = from && from.t === "rru" ? String(from.srn) : "";
      v.sid = pref && !used[pref] ? pref : nextFree(used, 80, 65535);
      v.name = from && from.t === "rru" ? String(from.rn || "").replace(/^RRU_/i, "") : "";
      v.ants = rinfo
        ? rinfo.ports.map(function (p) {
            return { k: r0, ch: p };
          })
        : [];
      v.mkEq = true;
      v.qty = from && from._qty ? String(from._qty) : "1"; // veio de "3 RRUs e seguir": já propõe 3 SECTORs
    } else if (t === "eq") {
      var sl = allSecList(),
        s0 = from && from.t === "sec" ? String(from.sid) : sl.length ? sl[0].id : "";
      v.sec = s0;
      var ue = usedIds("eq");
      v.eid = s0 && !ue[s0] ? s0 : nextFree(ue, 80, 65535);
      var so = secById(s0);
      v.ants = so ? so.ants.slice() : [];
      v.qty = from && from._qty ? String(from._qty) : "1";
    } else if (t === "cell") {
      var el = allEqList(),
        e0 =
          from && (from.t === "eq" || from.t === "sec")
            ? String(from.t === "eq" ? from.eid : from.sid)
            : el.length
              ? el[el.length - 1].id
              : "";
      if (
        from &&
        from.t === "sec" &&
        !el.some(function (e) {
          return e.id === e0;
        })
      )
        e0 = el.length ? el[el.length - 1].id : "";
      v.eq = e0;
      v.lcid = nextFree(usedIds("lcid"), 0, 255);
      v.cellId = v.lcid;
      v.name = "";
      v.band = "";
      v.dl = "";
      v.bw = "20";
      v.pci = "";
      v.rsi = "";
      v.txrx = txrxOfEq(e0);
      var bc = bbChoices();
      v.bb = bc.length ? bc[0][0] : "";
      v.tas = "0";
      v.erpd = "";
      v.kind = "lte";
    } else if (t === "cells") {
      // tabela: as células do eRPD que faltam no site; sem eRPD, uma linha LTE em branco
      v.rows = rowsFromErpd() || [];
      if (!v.rows.length) v.rows = [blankRow([], "lte")];
      syncMaps(v);
      // veio do SECTOR/SECTOREQM recém-criado: o setor 1 já aponta para ele
      var fe = from && (from.t === "eq" ? from.eid : from.t === "sec" ? from.sid : null);
      if (
        fe != null &&
        allEqList().some(function (e) {
          return e.id === String(fe);
        })
      )
        v.secEq["1"] = String(fe);
    }
    return v;
  }
  // TXRXMODE sugerido pelo nº de portas do SECTOREQM (2 → 2T2R, 4 → 4T4R…)
  function txrxOfEq(id) {
    var e = allEqList().filter(function (x) {
      return x.id === String(id);
    })[0];
    var n = e ? e.ants.length : 0;
    return n >= 8 ? "8T8R" : n >= 4 ? "4T4R" : n === 1 ? "1T1R" : "2T2R";
  }
  // ---------- eRPD (PCI, Root Sequence, EARFCN… da célula) ----------
  // usa o eRPD já carregado nas abas 12/14 (window.TB_ERPD) ou o carregado aqui; casa o site pelo nome sem o prefixo (SR-, 4G-…)
  function erpdCells(withIot) {
    var E2 = window.TB_ERPD,
      ne = (($("neLbl") && $("neLbl").textContent) || "").split("·")[0].trim().toUpperCase(),
      core = ne.replace(/^[A-Z0-9]{2}-/, "");
    if (!E2 || !E2.sites || !ne) return null;
    var out = [];
    E2.sites.forEach(function (s, nm) {
      var c2 = String(nm)
        .toUpperCase()
        .replace(/^[A-Z0-9]{2}-/, "");
      if (String(nm).toUpperCase() !== ne && c2 !== core) return;
      s.cells.forEach(function (c) {
        if (withIot || !c.iot) out.push(c);
      });
    });
    return out.sort(function (a, b) {
      return a.cellId - b.cellId;
    });
  }
  // aplica uma linha do eRPD nos campos da célula
  function npFromErpd(cid) {
    var c = (erpdCells() || []).filter(function (x) {
      return String(x.cellId) === String(cid);
    })[0];
    if (!c) return;
    var v = np.v,
      bw = String(c.bw || "").replace(/[^\d.]/g, "");
    v.erpd = String(cid);
    if (c.iot) {
      var r = rowFromErpd(c, erpdCells(true));
      ["kind", "name", "cellId", "pci", "tas", "band", "nbDl", "nbUl", "lteDl", "lteBw"].forEach(function (k) {
        v[k] = r[k];
      });
      if (!usedIds("lcid", np.edit)[String(c.cellId)]) v.lcid = String(c.cellId);
      return;
    }
    v.kind = "lte";
    v.name = c.name || v.name;
    v.cellId = String(c.cellId);
    if (!usedIds("lcid", np.edit)[String(c.cellId)]) v.lcid = String(c.cellId);
    if (c.pci != null) v.pci = String(c.pci);
    if (c.rsi != null) v.rsi = String(c.rsi);
    if (c.dl != null) v.dl = String(c.dl);
    if (c.band != null) v.band = String(c.band);
    if (NEW_BW[bw]) v.bw = bw;
  }
  async function npLoadErpd(file) {
    var st = $("npErpdSt");
    try {
      if (!window.XLSX || !window.SRAN20Core) throw new Error("leitor de planilha não carregou");
      var wb = window.XLSX.read(await file.arrayBuffer(), { type: "array" });
      window.TB_ERPD = window.SRAN20Core.parseERPD(window.XLSX, wb);
      if (np && np.t === "cells") {
        var named = np.v.rows.some(function (r) {
          return String(r.name || "").trim();
        });
        var fr = !named && rowsFromErpd();
        if (fr && fr.length) {
          np.v.rows = fr;
          syncMaps(np.v);
        }
      }
      npRender();
    } catch (err) {
      if (st) st.textContent = "✖ " + err.message;
    }
  }
  // ---------- várias células de uma vez (+ Células): uma linha por célula, LTE e NB-IoT ----------
  // np.v (t = "cells") = { rows:[linha], secEq:{setor → SECTOREQM}, bbBy:{DL EARFCN (ou "NB") → BASEBANDEQM} }
  // linha = { on, kind:"lte"|"nb", lcid, cellId, name, sec (1–4), band, dl, bw, pci, rsi, txrx ("" = pelo SECTOREQM), tas,
  //           nbDl, nbUl, lteDl, lteBw } — SECTOREQM e BASEBANDEQM vêm das ligações acima da tabela (setor e portadora)
  var ROW_F = ["kind", "lcid", "cellId", "name", "band", "dl", "bw", "pci", "rsi", "txrx", "tas", "nbDl", "nbUl", "lteDl", "lteBw"];
  // setor pela letra do fim do nome (A/E/I/M = 1, B/F/J/N = 2…; NB-IoT "IA" = setor da A)
  function secIdx(name, sector) {
    var s = String(
      sector ||
        String(name || "")
          .split("-")
          .pop() ||
        ""
    ).toUpperCase();
    if (s.length === 2 && s.charAt(0) === "I") s = s.charAt(1);
    var i = "ABCDEFGHIJKLMNOP".indexOf(s.charAt(0));
    return String(i < 0 ? 1 : (i % 4) + 1);
  }
  // PRB do NB-IoT (guard band) pela portadora LTE âncora do mesmo setor e pela tabela EARFCN do eRPD (ou a padrão da aba 12)
  function nbPrb(c, cells) {
    var want = String(c.sector || "").replace(/^I/, ""),
      an = null,
      sec = null;
    cells.forEach(function (x) {
      if (x.iot) return;
      if (x.sector === want) {
        if (!sec) sec = x;
        if (c.band != null && x.band === c.band && !an) an = x;
      }
    });
    an =
      an ||
      sec ||
      cells.filter(function (x) {
        return !x.iot;
      })[0] ||
      null;
    var bw = an ? String(an.bw || "").replace(/[^\d.]/g, "") : "",
      C = window.SRAN20Core,
      tb = (window.TB_ERPD && window.TB_ERPD.earfcn) || (C && C.earfcnMap ? C.earfcnMap(C.DEFAULT_EARFCN) : null),
      t = an && tb && tb.get ? tb.get(an.dl + "_" + +bw) : null;
    return {
      band: String((t && t.band) || (an && an.band) || c.band || ""),
      nbDl: String(t ? t.dl : c.dl != null ? c.dl : ""),
      nbUl: String(t ? t.ul : c.ulIot != null ? c.ulIot : ""),
      lteDl: an && an.dl != null ? String(an.dl) : "",
      lteBw: NEW_BW[bw] ? bw : ""
    };
  }
  // linha da tabela a partir de uma célula do eRPD
  function rowFromErpd(c, cells) {
    var r = { on: true, kind: c.iot ? "nb" : "lte", lcid: String(c.cellId), cellId: String(c.cellId), name: c.name || "", txrx: "" };
    r.sec = secIdx(c.name, c.sector);
    r.pci = c.pci != null ? String(c.pci) : "";
    if (c.iot) {
      var p = nbPrb(c, cells);
      Object.keys(p).forEach(function (k) {
        r[k] = p[k];
      });
      r.tas = "40";
    } else {
      var bw = String(c.bw || "").replace(/[^\d.]/g, "");
      r.band = c.band != null ? String(c.band) : "";
      r.dl = c.dl != null ? String(c.dl) : "";
      r.bw = NEW_BW[bw] ? bw : "20";
      r.rsi = c.rsi != null ? String(c.rsi) : "";
      r.tas = "0";
    }
    return r;
  }
  // células do eRPD deste site que ainda não existem (nem no site nem nas novas)
  function rowsFromErpd() {
    var cells = erpdCells(true);
    if (!cells || !cells.length) return null;
    var used = usedIds("lcid");
    return cells
      .filter(function (c) {
        return !used[String(c.cellId)];
      })
      .map(function (c) {
        return rowFromErpd(c, cells);
      })
      .sort(function (a, b) {
        return (a.kind === "nb") - (b.kind === "nb") || +a.lcid - +b.lcid; // LTE primeiro, depois NB-IoT
      });
  }
  // linha nova: copia a anterior com LCID/CELLID/PCI +1, próximo setor e a letra do nome +1
  function blankRow(rows, kind) {
    var prev = rows
      .filter(function (r) {
        return r.kind === kind;
      })
      .slice(-1)[0];
    var used = usedIds("lcid");
    rows.forEach(function (r) {
      used[String(r.lcid)] = 1;
    });
    if (prev) {
      var r = JSON.parse(JSON.stringify(prev)),
        n = isNum(prev.lcid) ? +prev.lcid + 1 : 0;
      while (used[String(n)] && n < 255) n++;
      r.lcid = String(n);
      r.cellId = isNum(prev.cellId) ? String(+prev.cellId + (n - +prev.lcid)) : r.lcid;
      if (isNum(prev.pci)) r.pci = String((+prev.pci + 1) % 504);
      r.sec = String((+prev.sec % 3) + 1);
      r.name = String(prev.name || "").replace(/([A-Z])$/, function (m) {
        return String.fromCharCode(m.charCodeAt(0) + 1);
      });
      r.on = true;
      return r;
    }
    var l = nextFree(used, kind === "nb" ? 39 : 0, 255);
    return kind === "nb"
      ? {
          on: true,
          kind: "nb",
          lcid: l,
          cellId: l,
          name: "",
          sec: "1",
          pci: "",
          txrx: "",
          tas: "40",
          band: "3",
          nbDl: "",
          nbUl: "",
          lteDl: "",
          lteBw: "15"
        }
      : { on: true, kind: "lte", lcid: l, cellId: l, name: "", sec: "1", band: "", dl: "", bw: "20", pci: "", rsi: "", txrx: "", tas: "0" };
  }
  // ligações padrão: setor n → n-ésimo SECTOREQM (os novos primeiro); 1ª portadora → 1º BASEBANDEQM, 2ª → 2º…; NB-IoT → o último
  function syncMaps(v) {
    v.secEq = v.secEq || {};
    v.bbBy = v.bbBy || {};
    var eqs = allEqList(),
      nw = eqs.filter(function (e) {
        return e.isNew;
      }),
      L = (nw.length ? nw : eqs).slice().sort(function (a, b) {
        return +a.id - +b.id;
      }),
      bl = bbChoices();
    var on = v.rows.filter(function (r) {
      return r.on;
    });
    on.forEach(function (r) {
      if (v.secEq[r.sec] === undefined) v.secEq[r.sec] = L[+r.sec - 1] ? L[+r.sec - 1].id : L.length ? L[L.length - 1].id : "";
    });
    carrierKeys(v).forEach(function (k, i) {
      if (v.bbBy[k] === undefined) v.bbBy[k] = bl.length ? (k === "NB" ? bl[bl.length - 1][0] : bl[Math.min(i, bl.length - 1)][0]) : "";
    });
  }
  // portadoras das linhas marcadas (DL EARFCN das LTE, em ordem) + "NB" se houver NB-IoT
  function carrierKeys(v) {
    var ks = [],
      nb = false;
    v.rows.forEach(function (r) {
      if (!r.on) return;
      if (r.kind === "nb") nb = true;
      else if (String(r.dl).trim() !== "" && ks.indexOf(String(r.dl).trim()) < 0) ks.push(String(r.dl).trim());
    });
    ks.sort(function (a, b) {
      return +a - +b;
    });
    if (nb) ks.push("NB");
    return ks;
  }
  // célula (objeto novo) de uma linha, com SECTOREQM/BASEBANDEQM das ligações
  function rowObj(v, r) {
    var o = { t: "cell" };
    ROW_F.forEach(function (f) {
      if (r[f] !== undefined) o[f] = String(r[f]).trim();
    });
    o.eq = v.secEq[r.sec] || "";
    o.bb = v.bbBy[r.kind === "nb" ? "NB" : String(r.dl).trim()] || "";
    if (!o.txrx) o.txrx = txrxOfEq(o.eq);
    return o;
  }
  // erros por linha (campo → motivo), contando LCID repetido entre as linhas
  function rowsErrors(v) {
    var cnt = {},
      out = [];
    v.rows.forEach(function (r) {
      if (r.on) cnt[String(r.lcid).trim()] = (cnt[String(r.lcid).trim()] || 0) + 1;
    });
    v.rows.forEach(function (r) {
      if (!r.on) return out.push({});
      var er = newValidate("cell", rowObj(v, r), null);
      if (cnt[String(r.lcid).trim()] > 1) er.lcid = "LCID repetido na tabela";
      out.push(er);
    });
    return out;
  }
  // caixa do eRPD (arrastar o arquivo ou Carregar…), usada na célula sozinha e na tabela
  function erpdBox(inner) {
    return (
      '<div class="np-erpd" data-drop="erpd">' +
      inner +
      '<div class="np-dropl"><button class="ghost sm" type="button" data-nperpd>Carregar eRPD…</button><span class="muted u-fs-12">ou arraste o arquivo aqui</span>' +
      '<input type="file" id="npErpdFile" accept=".xlsx,.xlsm,.xls" hidden> <small class="np-e" id="npErpdSt"></small></div></div>'
    );
  }
  // tabela de várias células
  function cellsHtml() {
    var v = np.v,
      E = escapeHtml,
      h = [],
      ec = erpdCells(true),
      ers = rowsErrors(v);
    var site = (($("neLbl") && $("neLbl").textContent) || "").split("·")[0].trim();
    h.push(
      erpdBox(
        '<div class="np-l">eRPD</div><div class="muted u-fs-12">' +
          (ec && ec.length
            ? ec.length +
              " célula(s) de " +
              E(site) +
              " no eRPD. " +
              '<button class="ghost sm" type="button" data-fillerpd>Puxar as que faltam no site</button>'
            : window.TB_ERPD
              ? "O eRPD carregado não tem " + E(site || "este site") + "."
              : "Nenhum eRPD carregado (abas 12/14).") +
          "</div>"
      )
    );
    var secs = [];
    v.rows.forEach(function (r) {
      if (r.on && secs.indexOf(r.sec) < 0) secs.push(r.sec);
    });
    secs.sort();
    var eqOpts = allEqList().map(function (e) {
        return [e.id, e.id + " · S" + e.sector + " · " + antTxt(e.ants) + (e.isNew ? " (novo)" : "")];
      }),
      bbOpts = bbChoicesShort();
    function sel(attr, key, opts, cur) {
      return (
        "<select " +
        attr +
        '="' +
        E(key) +
        '"' +
        (cur ? "" : ' class="np-bad"') +
        '><option value="">—</option>' +
        opts
          .map(function (o) {
            return '<option value="' + E(o[0]) + '"' + (String(o[0]) === String(cur) ? " selected" : "") + ">" + E(o[1]) + "</option>";
          })
          .join("") +
        "</select>"
      );
    }
    h.push('<div class="np-maps"><div><div class="np-l">Setor → SECTOREQM <b class="np-req">*</b></div><div class="np-mg">');
    secs.forEach(function (s) {
      h.push('<label class="np-m"><span>Setor ' + E(s) + "</span>" + sel("data-se", s, eqOpts, v.secEq[s]) + "</label>");
    });
    h.push('</div></div><div><div class="np-l">Portadora → BASEBANDEQM <b class="np-req">*</b></div><div class="np-mg">');
    carrierKeys(v).forEach(function (k) {
      h.push(
        '<label class="np-m"><span>' +
          (k === "NB" ? "NB-IoT" : "EARFCN " + E(k)) +
          "</span>" +
          sel("data-bb", k, bbOpts, v.bbBy[k]) +
          "</label>"
      );
    });
    h.push("</div></div></div>");
    function inp(i, f, w, ph) {
      var r = v.rows[i],
        bad = ers[i] && ers[i][f];
      return (
        '<input type="text" data-r="' +
        i +
        '" data-c="' +
        f +
        '" class="np-mono np-w' +
        w +
        (bad ? " np-bad" : "") +
        '" value="' +
        E(r[f] === undefined ? "" : r[f]) +
        '" placeholder="' +
        E(ph || "") +
        '"' +
        (bad ? ' title="' + E(bad) + '"' : "") +
        ' spellcheck="false" autocomplete="off">'
      );
    }
    function rsel(i, f, opts, rr) {
      var r = v.rows[i],
        bad = ers[i] && ers[i][f];
      return (
        '<select data-r="' +
        i +
        '" data-c="' +
        f +
        '"' +
        (rr ? " data-rr" : "") +
        (bad ? ' class="np-bad" title="' + E(bad) + '"' : "") +
        ">" +
        opts
          .map(function (o) {
            return '<option value="' + E(o[0]) + '"' + (String(o[0]) === String(r[f]) ? " selected" : "") + ">" + E(o[1]) + "</option>";
          })
          .join("") +
        "</select>"
      );
    }
    var bwO = [
        ["5", "5"],
        ["10", "10"],
        ["15", "15"],
        ["20", "20"]
      ],
      bandO = NEW_BANDS.map(function (b) {
        return [b[0], "B" + b[0]];
      });
    h.push(
      '<div class="np-tw"><table class="np-tab" data-tbx="off"><thead><tr><th></th><th>Tipo</th><th>LCID</th><th>CELLID</th><th>Nome (CELLNAME)</th><th>Setor</th><th>Banda</th><th>DL EARFCN</th><th>MHz</th><th>PCI</th><th>RSI</th><th>TXRX</th><th>TA</th><th>NB-IoT: UL · âncora LTE</th><th></th></tr></thead><tbody>'
    );
    v.rows.forEach(function (r, i) {
      var er = ers[i] || {},
        nb = r.kind === "nb",
        o = rowObj(v, r),
        ek = Object.keys(er);
      h.push('<tr class="' + (r.on ? "" : "off") + (nb ? " nb" : "") + '">');
      h.push('<td><input type="checkbox" data-r="' + i + '" data-c="on"' + (r.on ? " checked" : "") + "></td>");
      h.push(
        "<td>" +
          rsel(
            i,
            "kind",
            [
              ["lte", "LTE"],
              ["nb", "NB-IoT"]
            ],
            true
          ) +
          "</td>"
      );
      h.push("<td>" + inp(i, "lcid", 1) + "</td><td>" + inp(i, "cellId", 1) + "</td><td>" + inp(i, "name", 3, "4G-XXXX01-18-A") + "</td>");
      h.push(
        "<td>" +
          rsel(
            i,
            "sec",
            [
              ["1", "1"],
              ["2", "2"],
              ["3", "3"],
              ["4", "4"]
            ],
            true
          ) +
          "</td>"
      );
      h.push("<td>" + rsel(i, "band", [["", "—"]].concat(bandO)) + "</td>");
      h.push("<td>" + (nb ? inp(i, "nbDl", 2, "PRB DL") : inp(i, "dl", 2)) + "</td>");
      h.push("<td>" + (nb ? '<span class="muted">0,2</span>' : rsel(i, "bw", bwO)) + "</td>");
      h.push("<td>" + inp(i, "pci", 1) + "</td><td>" + (nb ? '<span class="muted">—</span>' : inp(i, "rsi", 1)) + "</td>");
      h.push(
        "<td>" +
          rsel(
            i,
            "txrx",
            [["", "auto " + o.txrx]].concat(
              ["1T1R", "2T2R", "4T4R", "8T8R"].map(function (x) {
                return [x, x];
              })
            )
          ) +
          "</td>"
      );
      h.push("<td>" + inp(i, "tas", 1) + "</td>");
      h.push(
        "<td>" +
          (nb
            ? inp(i, "nbUl", 2, "PRB UL") + " " + inp(i, "lteDl", 2, "LTE DL") + " " + rsel(i, "lteBw", [["", "—"]].concat(bwO))
            : '<span class="muted">—</span>') +
          "</td>"
      );
      h.push(
        '<td class="np-rx">' +
          (r.on && ek.length
            ? '<span class="tag-warn" title="' +
              E(
                ek
                  .map(function (k) {
                    return k + ": " + er[k];
                  })
                  .join("\n")
              ) +
              '">⚠</span>'
            : "") +
          '<span class="nico nundo" data-delrow="' +
          i +
          '" title="Tirar esta linha">✕</span></td></tr>'
      );
    });
    h.push("</tbody></table></div>");
    h.push(
      '<div class="np-dropl"><button class="ghost sm" type="button" data-addrow="lte">+ Linha LTE</button><button class="ghost sm" type="button" data-addrow="nb">+ Linha NB-IoT</button>' +
        '<span class="muted u-fs-12">A linha nova copia a anterior (LCID, PCI +1, próximo setor). NB-IoT: TA padrão 40 e PRB em guard band da portadora âncora.</span></div>'
    );
    return h.join("");
  }
  // valida a tabela, marca os erros e libera o "Criar N células"
  function cellsCheck() {
    setTimeout(npFit, 0);
    var pop = $("newPop"),
      v = np.v,
      ers = rowsErrors(v),
      on = 0,
      bad = 0;
    v.rows.forEach(function (r, i) {
      if (!r.on) return;
      on++;
      if (Object.keys(ers[i]).length) bad++;
    });
    var b = pop.querySelector("[data-npok]");
    if (b) {
      b.disabled = !on || bad > 0;
      b.textContent = "Criar " + on + " célula(s)";
    }
    var c = pop.querySelector(".np-cnt");
    if (c) c.textContent = bad ? bad + " linha(s) com erro (passe o mouse no ⚠)" : on ? "" : "marque ao menos uma linha";
  }
  // grava as linhas marcadas como células novas
  function cellsSave() {
    var v = np.v,
      ers = rowsErrors(v);
    if (
      v.rows.some(function (r, i) {
        return r.on && Object.keys(ers[i]).length;
      })
    )
      return;
    v.rows.forEach(function (r) {
      if (!r.on) return;
      var o = rowObj(v, r);
      o.id = ++newSeq;
      newObjs.push(o);
    });
    npHide();
    renderPhys(true);
  }
  // ---------- campos da janelinha ----------
  function npField(f, label, ctl, req, hint) {
    return (
      '<label class="np-f"><span class="np-l">' +
      label +
      (req ? ' <b class="np-req">*</b>' : "") +
      "</span>" +
      ctl +
      '<small class="np-e" data-e="' +
      f +
      '"></small>' +
      (hint ? '<small class="np-h">' + hint + "</small>" : "") +
      "</label>"
    );
  }
  function npSel(f, opts, blank, rr) {
    var cur = String(np.v[f] === undefined ? "" : np.v[f]);
    return (
      '<select data-f="' +
      f +
      '"' +
      (rr ? " data-rr" : "") +
      ">" +
      (blank ? '<option value="">' + escapeHtml(blank) + "</option>" : "") +
      opts
        .map(function (o) {
          var val = Array.isArray(o) ? o[0] : o,
            tx = Array.isArray(o) ? o[1] : o;
          return '<option value="' + escapeHtml(val) + '"' + (String(val) === cur ? " selected" : "") + ">" + escapeHtml(tx) + "</option>";
        })
        .join("") +
      "</select>"
    );
  }
  function npTxt(f, ph, mono, rr) {
    return (
      '<input type="text" data-f="' +
      f +
      '"' +
      (rr ? " data-rr" : "") +
      ' class="' +
      (mono ? "np-mono" : "") +
      '" value="' +
      escapeHtml(np.v[f] === undefined ? "" : np.v[f]) +
      '" placeholder="' +
      escapeHtml(ph || "") +
      '" spellcheck="false" autocomplete="off">'
    );
  }
  // caixinhas das portas de antena (de uma RRU ou de um SECTOR)
  function npPorts(list, k) {
    if (!list.length) return '<div class="muted u-fs-12">sem portas</div>';
    return (
      '<div class="np-chk">' +
      list
        .map(function (a) {
          var on = antHas(np.v.ants || [], a),
            others = allSecList()
              .filter(function (s) {
                return (!np.edit || s.id !== String(np.edit.sid)) && antHas(s.ants, a);
              })
              .map(function (s) {
                return "S" + s.id;
              });
          return (
            '<label class="np-c' +
            (on ? " on" : "") +
            '"><input type="checkbox" data-fp="' +
            escapeHtml(a.k + "|" + a.ch) +
            '"' +
            (on ? " checked" : "") +
            ">" +
            escapeHtml(a.ch) +
            (k === "sec" && others.length ? ' <small class="muted">' + escapeHtml(others.join(",")) + "</small>" : "") +
            "</label>"
          );
        })
        .join("") +
      "</div>"
    );
  }
  // monta o conteúdo da janelinha conforme o tipo (sem perder o que já foi digitado)
  function npRender() {
    var pop = $("newPop"),
      v = np.v,
      t = np.t,
      E = escapeHtml,
      h = [];
    h.push(
      '<div class="np-hd"><div><div class="np-t">' +
        (np.edit ? "Editar " + NEW_NAME[t] + " nova" : NP_TITLE[t]) +
        '</div><div class="np-s">' +
        NP_SUB[t] +
        "</div>" +
        npTrail(t) +
        "</div>"
    );
    h.push('<button class="ghost sm" type="button" data-npx title="Fechar (Esc)">✕</button></div><div class="np-bd">');
    if (t === "brd") {
      h.push(
        '<div class="np-g2">' +
          npField("slot", "Slot (SN)", npTxt("slot", "0–5", true), true) +
          npField("bt", "Tipo (BT)", npSel("bt", NEW_BT), true) +
          "</div>"
      );
      h.push(
        npField(
          "bbws",
          "Modos da placa (BBWS)",
          '<div class="np-chk">' +
            NEW_BBWS.map(function (x) {
              var on = v.bbws && v.bbws[x[0]];
              return (
                '<label class="np-c' +
                (on ? " on" : "") +
                '"><input type="checkbox" data-fc="' +
                x[0] +
                '"' +
                (on ? " checked" : "") +
                ">" +
                E(x[1]) +
                "</label>"
              );
            }).join("") +
            "</div>",
          true
        )
      );
      h.push(
        npField(
          "bbMode",
          "BASEBANDEQM",
          npSel(
            "bbMode",
            [
              ["add", "Entrar num BASEBANDEQM existente (MOD … OPMODE=ADD)"],
              ["new", "Criar BASEBANDEQM novo (ADD BASEBANDEQM)"],
              ["none", "Não mexer agora"]
            ],
            "",
            true
          ),
          false,
          "Os BASEBANDEQM lidos ficam no card da aba 5."
        )
      );
      if (v.bbMode === "add")
        h.push(
          npField(
            "bbId",
            "BASEBANDEQM existente",
            npSel(
              "bbId",
              bbChoices().filter(function (x) {
                return !/\(novo, BBP/.test(x[1]);
              }),
              "— escolha —"
            ),
            true
          )
        );
      if (v.bbMode === "new")
        h.push(
          '<div class="np-g2">' +
            npField("bbId", "BASEBANDEQMID", npTxt("bbId", "0–23", true), true) +
            npField(
              "bbTp",
              "Tipo",
              npSel("bbTp", [
                ["ULDL", "ULDL (UL e DL)"],
                ["UL", "UL"],
                ["DL", "DL"]
              ]),
              true
            ) +
            "</div>"
        );
    } else if (t === "rru") {
      var fp = freeBbpPorts(np.edit);
      h.push(npField("port", "Porta da BBP (RRU Chain)", npSel("port", fp, fp.length ? "" : "nenhuma porta livre — crie uma BBP"), true));
      h.push(
        '<div class="np-g2">' +
          npField("rcn", "RRU Chain (RCN)", npTxt("rcn", "", true), true) +
          npField("srn", "SRN da RRU", npTxt("srn", "60–254", true), true) +
          "</div>"
      );
      h.push(
        '<div class="np-g2">' +
          npField("rt", "Tipo (RT)", npSel("rt", NEW_RT), true) +
          npField(
            "rs",
            "Modo (RS)",
            npSel(
              "rs",
              NEW_RS.map(function (x) {
                return [x, x + (NEW_RS_TXT[x] ? " · " + NEW_RS_TXT[x] : "")];
              }),
              "— escolha —"
            ),
            true
          ) +
          "</div>"
      );
      h.push(
        npField(
          "tr",
          "Portas (TX/RX)",
          npSel("tr", NEW_TR, "— escolha —", true),
          true,
          "O modelo só aparece depois do ADD (rodada 2); informe pelo hardware instalado."
        )
      );
      h.push(npField("rn", "Nome (RN)", npTxt("rn", "RRU_L1800_SEC01", true), true));
    } else if (t === "sec") {
      var rr = allRruList();
      h.push(
        '<div class="np-g2">' +
          npField("sid", "SECTORID", npTxt("sid", "", true), true) +
          npField("name", "Nome (SECNAME)", npTxt("name", "L1800_SEC01", true), true) +
          "</div>"
      );
      h.push(
        npField(
          "rru",
          "RRU",
          npSel(
            "rru",
            rr.map(function (r) {
              return [r.k, r.name];
            }),
            rr.length ? "" : "nenhuma RRU",
            true
          ),
          true
        )
      );
      var ri = rr.filter(function (r) {
        return r.k === v.rru;
      })[0];
      h.push(
        npField(
          "ants",
          "Portas de antena",
          npPorts(
            ri
              ? ri.ports.map(function (p) {
                  return { k: ri.k, ch: p };
                })
              : [],
            "sec"
          ),
          true,
          "Ex.: RRU 4T4R para 2 setores = R0A/R0C num e R0B/R0D no outro."
        )
      );
      if (!np.edit)
        h.push(
          '<label class="np-cb"><input type="checkbox" data-fb="mkEq"' +
            (v.mkEq ? " checked" : "") +
            "> Criar o SECTOREQM junto (mesmo ID, mesmas portas, RXTX_MODE)</label>"
        );
    } else if (t === "eq") {
      var sl = allSecList();
      h.push(
        '<div class="np-g2">' +
          npField("eid", "SECTOREQMID", npTxt("eid", "", true), true) +
          npField(
            "sec",
            "SECTOR",
            npSel(
              "sec",
              sl.map(function (s) {
                return [s.id, "SECTOR " + s.id + (s.name ? " · " + s.name : "") + (s.isNew ? " (novo)" : "")];
              }),
              "— escolha —",
              true
            ),
            true
          ) +
          "</div>"
      );
      var so = secById(v.sec);
      h.push(
        npField(
          "ants",
          "Portas do SECTOR",
          npPorts(so ? so.ants : [], "eq"),
          true,
          "O SECTOREQM só usa portas do seu SECTOR (ANTENNAPORT, RXTX_MODE)."
        )
      );
    } else if (t === "cells") {
      h.push(cellsHtml());
    } else if (t === "cell") {
      var ec = erpdCells(true);
      h.push(
        erpdBox(
          ec && ec.length
            ? npField(
                "erpd",
                "Puxar do eRPD",
                npSel(
                  "erpd",
                  ec.map(function (c) {
                    return [String(c.cellId), c.cellId + " · " + c.name + " · PCI " + c.pci + (c.iot ? " · NB-IoT" : " · EARFCN " + c.dl)];
                  }),
                  "— escolha a célula do eRPD —",
                  true
                )
              )
            : '<div class="np-l">eRPD</div><div class="muted u-fs-12">' +
                (window.TB_ERPD ? "O eRPD carregado não tem este site." : "Nenhum eRPD carregado (abas 12/14).") +
                "</div>"
        )
      );
      var el = allEqList(),
        nb = v.kind === "nb";
      h.push(
        '<div class="np-g2">' +
          npField(
            "kind",
            "Tipo",
            npSel(
              "kind",
              [
                ["lte", "LTE"],
                ["nb", "NB-IoT (guard band)"]
              ],
              "",
              true
            ),
            true
          ) +
          npField(
            "eq",
            "SECTOREQM",
            npSel(
              "eq",
              el.map(function (e) {
                return [e.id, e.id + " · Sector " + e.sector + " · " + antTxt(e.ants) + (e.isNew ? " (novo)" : "")];
              }),
              "— escolha —",
              true
            ),
            true
          ) +
          "</div>"
      );
      h.push(
        '<div class="np-g3">' +
          npField("lcid", "Local Cell ID", npTxt("lcid", "", true), true) +
          npField("cellId", "CELLID", npTxt("cellId", "", true), true) +
          npField("pci", "PCI", npTxt("pci", "0–503", true), true) +
          "</div>"
      );
      h.push(npField("name", "Nome (CELLNAME)", npTxt("name", nb ? "4G-XXXX01-18-IA" : "4G-XXXX01-18-A", true), true));
      var bwO = [
        ["5", "5"],
        ["10", "10"],
        ["15", "15"],
        ["20", "20"]
      ];
      if (nb) {
        h.push(
          '<div class="np-g3">' +
            npField("band", "Banda", npSel("band", NEW_BANDS, "—"), true) +
            npField("nbDl", "PRB DL EARFCN", npTxt("nbDl", "", true), true) +
            npField("nbUl", "PRB UL EARFCN", npTxt("nbUl", "", true), true) +
            "</div>"
        );
        h.push(
          '<div class="np-g3">' +
            npField("lteDl", "Âncora EARFCN", npTxt("lteDl", "", true), true) +
            npField("lteBw", "Âncora MHz", npSel("lteBw", bwO, "—"), true) +
            npField("txrx", "TXRXMODE", npSel("txrx", ["1T1R", "2T2R", "4T4R", "8T8R"]), true) +
            "</div>"
        );
      } else {
        h.push(
          '<div class="np-g3">' +
            npField("band", "Banda", npSel("band", NEW_BANDS, "—"), true) +
            npField("dl", "DL EARFCN", npTxt("dl", "", true), true) +
            npField("bw", "Largura (MHz)", npSel("bw", bwO), true) +
            "</div>"
        );
        h.push(
          '<div class="np-g3">' +
            npField("rsi", "Root Sequence", npTxt("rsi", "0–837", true), true) +
            npField("txrx", "TXRXMODE", npSel("txrx", ["1T1R", "2T2R", "4T4R", "8T8R"]), true) +
            "<span></span></div>"
        );
      }
      h.push(
        '<div class="np-g2">' +
          npField("bb", "BASEBANDEQM", npSel("bb", bbChoicesShort(), "—"), true) +
          npField(
            "tas",
            "Tracking Area (CELLOP)",
            npTxt("tas", nb ? "40" : "0", true),
            true,
            nb ? "NB-IoT: normalmente 40." : "0 = TIM; RAN Sharing: 0,2."
          ) +
          "</div>"
      );
    }
    if (!np.edit && NP_MULTI[t])
      h.push(
        '<div class="np-g2">' +
          npField(
            "qty",
            "Quantas criar",
            npSel(
              "qty",
              ["1", "2", "3", "4", "5", "6"].map(function (x) {
                return [x, x === "1" ? "1 (só esta)" : x + " em sequência"];
              }),
              "",
              true
            ),
            false,
            t === "rru"
              ? "Próximas portas livres, SRN/RCN +1 e o número do nome +1."
              : t === "sec"
                ? "Uma por RRU da lista (a partir desta), mesmas portas, ID e nome +1."
                : "Um por SECTOR da lista (a partir deste), com as portas dele."
          ) +
          "</div>" +
          '<div class="np-prev" id="npPrev"></div>'
      );
    h.push('</div><div class="np-ft">');
    var ch = !np.edit && np.chain && np.chain.length ? np.chain[np.chain.length - 1] : null;
    if (ch)
      h.push(
        '<button class="ghost sm" type="button" data-npback title="Desfaz o que foi criado no passo anterior e reabre o formulário dele, com o que você tinha preenchido">← Voltar: ' +
          NEW_NAME[ch.t] +
          "</button>"
      );
    var nx = !np.edit && NP_NEXT[t];
    h.push('<button class="primary sm" type="button" data-npok>' + (np.edit ? "Salvar" : "Criar") + "</button>");
    if (nx) h.push('<button class="ghost sm" type="button" data-npok="next">Criar e seguir → ' + NEW_NAME[nx] + "</button>");
    h.push('<button class="ghost sm" type="button" data-npx>Cancelar</button><span class="np-cnt muted"></span></div>');
    pop.innerHTML = h.join("");
    npCheck();
    var fl = $("npErpdFile");
    if (fl)
      fl.addEventListener("change", function () {
        if (fl.files[0]) npLoadErpd(fl.files[0]);
      });
  }
  // ---------- várias RRU / SECTOR / SECTOREQM de uma vez ("Quantas criar") ----------
  // a 1ª é a da tela; as seguintes andam juntas: próxima porta livre da BBP, SRN/RCN/ID livres seguintes, próxima RRU
  // (SECTOR) ou próximo SECTOR (SECTOREQM) da lista e o número do fim do nome +1 (SEC01 → SEC02)
  var NP_MULTI = { rru: 1, sec: 1, eq: 1 };
  function incName(nm, k) {
    return String(nm || "").replace(/(\d+)(?!.*\d)/, function (m) {
      var x = String(+m + k);
      while (x.length < m.length) x = "0" + x;
      return x;
    });
  }
  function npSeries(t, v) {
    var n = np && !np.edit && NP_MULTI[t] ? Math.max(1, Math.min(8, +v.qty || 1)) : 1,
      out = [{ v: v, er: newValidate(t, v, np ? np.edit : null) }],
      ov = v.ov || {};
    if (n === 1) return out;
    function next(used, from) {
      var x = +from;
      do x++;
      while (used[String(x)] && x < 65535);
      return String(x);
    }
    // valores digitados na linha da série valem por cima do automático
    function apply(i, w) {
      var o = ov[i] || {};
      Object.keys(o).forEach(function (f) {
        w[f] = JSON.parse(JSON.stringify(o[f]));
      });
      return o;
    }
    var i, w;
    if (t === "rru") {
      var fp = freeBbpPorts().map(function (x) {
          return x[0];
        }),
        uS = usedIds("srn"),
        uR = usedIds("rcn"),
        tied = String(v.rcn) === String(v.srn),
        prev = v;
      [uS, uR].forEach(function (u) {
        u[String(v.srn)] = 1;
        u[String(v.rcn)] = 1;
      });
      var takenP = {};
      takenP[v.port] = 1;
      for (i = 1; i < n; i++) {
        w = JSON.parse(JSON.stringify(v));
        delete w.ov;
        // automático: próxima porta livre depois da anterior, SRN/RCN seguintes livres, número do nome +1
        var pi = fp.indexOf(prev.port),
          pp = "";
        for (var j = pi + 1; j < fp.length && !pp; j++) if (!takenP[fp[j]]) pp = fp[j];
        w.port = pp;
        if (isNum(prev.srn) && isNum(prev.rcn)) {
          var both = {};
          Object.keys(uS).forEach(function (k) {
            both[k] = 1;
          });
          Object.keys(uR).forEach(function (k) {
            both[k] = 1;
          });
          w.srn = next(tied ? both : uS, prev.srn);
          w.rcn = tied ? w.srn : next(uR, prev.rcn);
        }
        w.rn = incName(prev.rn, 1);
        apply(i, w);
        takenP[w.port] = 1;
        uS[String(w.srn)] = uR[String(w.rcn)] = 1;
        out.push({ v: w, er: newValidate("rru", w, null) });
        if (!w.port) out[i].er.port = "faltam portas livres na BBP";
        prev = w;
      }
    }
    if (t === "sec") {
      var rr = allRruList(),
        keys = rr.map(function (r) {
          return r.k;
        }),
        us = usedIds("sec"),
        nch = (v.ants || []).length || 1,
        prevS = v;
      us[String(v.sid)] = 1;
      for (i = 1; i < n; i++) {
        w = JSON.parse(JSON.stringify(v));
        delete w.ov;
        var o = ov[i] || {},
          pk = keys.indexOf(prevS.rru);
        // automático: próxima RRU da lista; se a pessoa escolheu a MESMA RRU (4T4R com 2 setores), as portas que sobraram dela
        w.rru = o.rru !== undefined ? o.rru : pk >= 0 && rr[pk + 1] ? rr[pk + 1].k : "";
        if (isNum(prevS.sid)) w.sid = next(us, prevS.sid);
        w.name = incName(prevS.name, 1);
        var r = rr[keys.indexOf(w.rru)] || null,
          busy = {};
        out.forEach(function (x) {
          (x.v.ants || []).forEach(function (a) {
            if (a.k === w.rru) busy[a.ch] = 1;
          });
        });
        var chs = (v.ants || []).map(function (a) {
            return a.ch;
          }),
          free = r
            ? r.ports.filter(function (p) {
                return !busy[p];
              })
            : [],
          same = r
            ? r.ports.filter(function (p) {
                return chs.indexOf(p) >= 0 && !busy[p];
              })
            : [];
        var pick = same.length === chs.length ? same : free.slice(0, nch);
        w.ants = pick.map(function (p) {
          return { k: w.rru, ch: p };
        });
        apply(i, w);
        us[String(w.sid)] = 1;
        var e2 = newValidate("sec", w, null);
        if (!r) e2.rru = "escolha a RRU (faltam RRUs na lista)";
        out.push({ v: w, er: e2 });
        prevS = w;
      }
    }
    if (t === "eq") {
      var sl = allSecList(),
        sids = sl.map(function (x) {
          return x.id;
        }),
        ue = usedIds("eq"),
        prevE = v;
      ue[String(v.eid)] = 1;
      for (i = 1; i < n; i++) {
        w = JSON.parse(JSON.stringify(v));
        delete w.ov;
        var o3 = ov[i] || {},
          pe = sids.indexOf(String(prevE.sec));
        w.sec = o3.sec !== undefined ? o3.sec : pe >= 0 && sl[pe + 1] ? sl[pe + 1].id : "";
        var sx = sl[sids.indexOf(String(w.sec))] || null;
        w.eid = sx && !ue[sx.id] ? sx.id : isNum(prevE.eid) ? next(ue, prevE.eid) : ""; // mesmo ID do SECTOR quando livre
        w.ants = sx ? sx.ants.slice() : [];
        apply(i, w);
        ue[String(w.eid)] = 1;
        var e3 = newValidate("eq", w, null);
        if (!sx) e3.sec = "escolha o SECTOR (faltam SECTORs na lista)";
        out.push({ v: w, er: e3 });
        prevE = w;
      }
    }
    // repetidos dentro da própria série
    var seen = {};
    out.forEach(function (x, k) {
      (t === "rru" ? ["port", "srn", "rcn"] : t === "sec" ? ["sid"] : ["eid"]).forEach(function (f) {
        var key = f + "=" + x.v[f];
        if (seen[key] !== undefined) x.er[f] = f.toUpperCase() + " repetido na série (item " + (seen[key] + 1) + ")";
        else seen[key] = k;
      });
    });
    return out;
  }
  // linhas editáveis da série ("Vai criar"): a 1ª é a da tela; as outras vêm preenchidas e aceitam edição
  function npSerHtml(t, ser) {
    var E = escapeHtml,
      h = [
        '<div class="np-l">Vai criar <span class="muted">(edite as linhas 2 em diante; ↺ volta ao automático)</span></div><div class="np-tw"><table class="np-tab" data-tbx="off"><thead><tr><th>#</th>'
      ];
    if (t === "rru") h.push("<th>Porta da BBP</th><th>SRN</th><th>RCN</th><th>TX/RX</th><th>Nome (RN)</th>");
    if (t === "sec") h.push("<th>SECTORID</th><th>Nome</th><th>RRU</th><th>Portas</th>");
    if (t === "eq") h.push("<th>ID</th><th>SECTOR</th><th>Portas</th>");
    h.push("<th></th></tr></thead><tbody>");
    var fp = freeBbpPorts(),
      rr = allRruList(),
      sl = allSecList();
    function inp(i, f, val, cls, er) {
      return (
        '<input type="text" data-ov="' +
        i +
        "|" +
        f +
        '" class="np-mono ' +
        cls +
        (er && er[f] ? " np-bad" : "") +
        '" value="' +
        E(val === undefined ? "" : val) +
        '"' +
        (er && er[f] ? ' title="' + E(er[f]) + '"' : "") +
        ' spellcheck="false" autocomplete="off">'
      );
    }
    function sel(i, f, opts, val, er) {
      return (
        '<select data-ov="' +
        i +
        "|" +
        f +
        '"' +
        (er && er[f] ? ' class="np-bad" title="' + E(er[f]) + '"' : "") +
        '><option value="">—</option>' +
        opts
          .map(function (o) {
            return '<option value="' + E(o[0]) + '"' + (String(o[0]) === String(val) ? " selected" : "") + ">" + E(o[1]) + "</option>";
          })
          .join("") +
        "</select>"
      );
    }
    function ports(i, list, ants, er) {
      return (
        '<span class="np-chk' +
        (er && er.ants ? " np-badc" : "") +
        '"' +
        (er && er.ants ? ' title="' + E(er.ants) + '"' : "") +
        ">" +
        list
          .map(function (a) {
            var on = antHas(ants || [], a);
            return (
              '<label class="np-c' +
              (on ? " on" : "") +
              '"><input type="checkbox" data-ova="' +
              i +
              "|" +
              E(a.k + "|" + a.ch) +
              '"' +
              (on ? " checked" : "") +
              ">" +
              E(a.ch) +
              "</label>"
            );
          })
          .join("") +
        "</span>"
      );
    }
    ser.forEach(function (x, i) {
      var w = x.v,
        er = x.er,
        ks = Object.keys(er),
        first = i === 0;
      h.push("<tr" + (first ? ' class="np-first"' : "") + "><td>" + (i + 1) + "</td>");
      if (first) {
        h.push('<td colspan="' + (t === "rru" ? 5 : t === "sec" ? 4 : 3) + '" class="muted">' + E(npSerTxt(t, w)) + " · campos acima</td>");
      } else if (t === "rru") {
        h.push(
          "<td>" +
            sel(
              i,
              "port",
              fp.concat(
                fp.some(function (p) {
                  return p[0] === w.port;
                }) || !w.port
                  ? []
                  : [[w.port, w.port]]
              ),
              w.port,
              er
            ) +
            "</td><td>" +
            inp(i, "srn", w.srn, "np-w1", er) +
            "</td><td>" +
            inp(i, "rcn", w.rcn, "np-w1", er) +
            "</td><td>" +
            sel(
              i,
              "tr",
              NEW_TR.map(function (x2) {
                return [x2, x2];
              }),
              w.tr,
              er
            ) +
            "</td><td>" +
            inp(i, "rn", w.rn, "np-w3", er) +
            "</td>"
        );
      } else if (t === "sec") {
        var rs = rr.filter(function (r) {
          return r.k === w.rru;
        })[0];
        h.push(
          "<td>" +
            inp(i, "sid", w.sid, "np-w1", er) +
            "</td><td>" +
            inp(i, "name", w.name, "np-w3", er) +
            "</td><td>" +
            sel(
              i,
              "rru",
              rr.map(function (r) {
                return [r.k, r.name];
              }),
              w.rru,
              er
            ) +
            "</td><td>" +
            ports(
              i,
              rs
                ? rs.ports.map(function (p) {
                    return { k: rs.k, ch: p };
                  })
                : [],
              w.ants,
              er
            ) +
            "</td>"
        );
      } else {
        var sx = sl.filter(function (s) {
          return s.id === String(w.sec);
        })[0];
        h.push(
          "<td>" +
            inp(i, "eid", w.eid, "np-w1", er) +
            "</td><td>" +
            sel(
              i,
              "sec",
              sl.map(function (s) {
                return [s.id, "SECTOR " + s.id + (s.name ? " · " + s.name : "")];
              }),
              w.sec,
              er
            ) +
            "</td><td>" +
            ports(i, sx ? sx.ants : [], w.ants, er) +
            "</td>"
        );
      }
      h.push(
        '<td class="np-rx">' +
          (ks.length
            ? '<span class="tag-warn" title="' +
              E(
                ks
                  .map(function (k) {
                    return k + ": " + er[k];
                  })
                  .join("\n")
              ) +
              '">⚠</span>'
            : "") +
          (!first && np.v.ov && np.v.ov[i]
            ? '<span class="nico" data-ovreset="' + i + '" title="Voltar esta linha ao automático">↺</span>'
            : "") +
          "</td></tr>"
      );
    });
    h.push("</tbody></table></div>");
    return h.join("");
  }
  // texto curto de cada item da série (prévia "Vai criar")
  function npSerTxt(t, w) {
    if (t === "rru") {
      var h = newHead(w);
      return "SRN " + w.srn + " · RCN " + w.rcn + " · BBP slot " + h.slot + " porta " + h.port + " · " + (w.rn || "");
    }
    if (t === "sec") return "SECTOR " + w.sid + " · " + (w.name || "") + " · " + rruNameOf(w.rru) + " " + antTxt(w.ants || []);
    return "SECTOREQM " + w.eid + " · Sector " + w.sec + " · " + antTxt(w.ants || []);
  }
  // valida e mostra o erro de cada campo; "Criar" só libera sem erro
  function npCheck() {
    if (np.t === "cells") return cellsCheck();
    var pop = $("newPop"),
      er = newValidate(np.t, np.v, np.edit);
    pop.querySelectorAll("[data-e]").forEach(function (el) {
      var f = el.getAttribute("data-e");
      el.textContent = er[f] || "";
      var ctl = el.parentNode.querySelector("[data-f]");
      if (ctl) ctl.classList.toggle("np-bad", !!er[f] && String(np.v[f] === undefined ? "" : np.v[f]) !== "");
    });
    var n = Object.keys(er).length,
      ser = npSeries(np.t, np.v),
      bad = ser.filter(function (x, i) {
        return i > 0 && Object.keys(x.er).length;
      }).length;
    pop.querySelectorAll("[data-npok]").forEach(function (b) {
      b.disabled = n > 0 || bad > 0;
    });
    var ok = pop.querySelector("[data-npok]:not([data-npok=next])");
    if (ok && !np.edit) ok.textContent = ser.length > 1 ? "Criar " + ser.length : "Criar";
    var pv = $("npPrev");
    // não redesenha a série enquanto a pessoa digita nela (perderia o foco); o change/blur redesenha
    if (pv && !(document.activeElement && pv.contains(document.activeElement) && np._typing))
      pv.innerHTML = ser.length > 1 ? npSerHtml(np.t, ser) : "";
    pop.classList.toggle("np-ser", ser.length > 1);
    var c = pop.querySelector(".np-cnt");
    if (c) c.textContent = n ? n + " campo(s) a preencher" : bad ? bad + " item(ns) da série com erro" : "";
    npFit();
  }
  // a janelinha cresceu (prévia, NB-IoT…): sobe o que for preciso para o rodapé (Criar) continuar na tela
  function npFit() {
    var pop = $("newPop");
    if (!pop || pop.hidden) return;
    var r = pop.getBoundingClientRect();
    if (r.bottom > window.innerHeight - 8) pop.style.top = Math.max(8, window.innerHeight - r.height - 8) + "px";
    if (r.right > window.innerWidth - 8) pop.style.left = Math.max(8, window.innerWidth - r.width - 8) + "px";
  }
  // trilha da sequência "Criar e seguir" no título (BBP ✓ › RRU ✓ › SECTOR)
  function npTrail(t) {
    if (!np || np.edit || !np.chain || !np.chain.length) return "";
    return (
      '<div class="np-trail">' +
      np.chain
        .map(function (c) {
          return NEW_NAME[c.t] + " ✓";
        })
        .concat(["<b>" + NEW_NAME[t] + "</b>"])
        .join(" › ") +
      "</div>"
    );
  }
  // edição numa linha da série (2ª em diante): vira valor fixo daquela linha (v.ov[i]); o resto segue automático
  function npSerInput(e, el, v) {
    v.ov = v.ov || {};
    if (el.hasAttribute("data-ov")) {
      var pr = el.getAttribute("data-ov").split("|"),
        ix = +pr[0],
        fx = pr[1];
      (v.ov[ix] = v.ov[ix] || {})[fx] = el.value;
      if ((np.t === "sec" && fx === "rru") || (np.t === "eq" && fx === "sec")) delete v.ov[ix].ants; // outra RRU/SECTOR: portas no automático
    } else {
      var pa = el.getAttribute("data-ova").split("|"),
        ia = +pa[0],
        a = { k: pa[1], ch: pa[2] },
        cur = (npSeries(np.t, v)[ia] || { v: { ants: [] } }).v.ants.filter(function (x) {
          return !(x.k === a.k && x.ch === a.ch);
        });
      if (el.checked) cur.push(a);
      cur.sort(function (x, y) {
        return x.ch < y.ch ? -1 : x.ch > y.ch ? 1 : 0;
      });
      (v.ov[ia] = v.ov[ia] || {}).ants = cur;
    }
    if (e.type === "input" && el.type === "text") {
      np._typing = true; // digitando: só revalida o botão, sem redesenhar a tabela
      npCheck();
      np._typing = false;
      return;
    }
    if (e.type === "input") return; // select/caixinha: o change logo em seguida redesenha
    // change/blur: redesenha a série (as linhas seguintes recalculam) e devolve o foco para onde a pessoa clicou
    setTimeout(function () {
      var ae = document.activeElement,
        key = ae && ae.getAttribute && (ae.getAttribute("data-ov") || ae.getAttribute("data-ova"));
      npCheck();
      if (key) {
        var back = $("newPop").querySelector('[data-ov="' + key + '"],[data-ova="' + key + '"]');
        if (back) back.focus();
      }
    }, 0);
  }
  // "← Voltar": desfaz o passo anterior da sequência e reabre o formulário dele como estava
  function npBack() {
    var pop = $("newPop"),
      last = np.chain[np.chain.length - 1],
      rest = np.chain.slice(0, -1),
      l = pop.style.left,
      tp = pop.style.top;
    newObjs = newObjs.filter(function (x) {
      return last.ids.indexOf(x.id) < 0;
    });
    renderPhys(true);
    newPop(last.t, null, null);
    np.v = last.v;
    np.chain = rest;
    pop.style.left = l;
    pop.style.top = tp;
    npRender();
  }
  // ---------- Ctrl+Z / Ctrl+Y na Conexão física ----------
  // undoSt/redoSt = fotos (JSON) das edições da aba: nomes de RRU, chains, portas, lixeira, reset e objetos novos
  var undoSt = [],
    redoSt = [],
    undoLast = null,
    undoAt = 0,
    undoMute = false;
  function physState() {
    return { r: rruEdits, c: chainOps, a: antOps, m: rmvSet, s: rstSet, n: newObjs };
  }
  // chamado a cada refreshMod: se o estado mudou, guarda o anterior (digitação seguida no mesmo nome de RRU vira um passo só)
  function undoTrack() {
    if (undoMute) return;
    var st = physState(),
      j = JSON.stringify(st);
    if (undoLast === null) {
      undoLast = j;
      return;
    }
    if (j === undoLast) return;
    var now = Date.now(),
      prev = JSON.parse(undoLast),
      onlyName = JSON.stringify([prev.c, prev.a, prev.m, prev.s, prev.n]) === JSON.stringify([st.c, st.a, st.m, st.s, st.n]);
    if (!(onlyName && now - undoAt < 1200)) {
      undoSt.push(undoLast);
      if (undoSt.length > 80) undoSt.shift();
    }
    undoAt = now;
    undoLast = j;
    redoSt = [];
  }
  function undoReset() {
    undoSt = [];
    redoSt = [];
    undoLast = null;
  }
  function undoApply(j, msg) {
    var o = JSON.parse(j);
    undoMute = true;
    rruEdits = o.r || {};
    chainOps = o.c || [];
    antOps = o.a || [];
    rmvSet = o.m || {};
    rstSet = o.s || {};
    newObjs = o.n || [];
    newSeq = newObjs.reduce(function (m, x) {
      return Math.max(m, +x.id || 0);
    }, newSeq);
    renderPhys(true);
    undoLast = j;
    undoMute = false;
    setTimeout(function () {
      $("physSelInfo").textContent = msg;
    }, 60);
  }
  // Ctrl+Z desfaz e Ctrl+Y (ou Ctrl+Shift+Z) refaz, com a aba 6 na tela e fora de campos de texto
  document.addEventListener("keydown", function (e) {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    var k = String(e.key || "").toLowerCase(),
      redo = k === "y" || (k === "z" && e.shiftKey);
    if (k !== "z" && k !== "y") return;
    var pane = $("pane-ph");
    if (!pane || pane.hidden || !phys) return;
    var ae = document.activeElement;
    if (ae && (/^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) || ae.isContentEditable)) return; // dentro de campo: desfazer do navegador
    e.preventDefault();
    npHide();
    if (redo) {
      if (!redoSt.length) return ($("physSelInfo").textContent = "Nada para refazer.");
      undoSt.push(undoLast);
      undoApply(redoSt.pop(), "Refeito (Ctrl+Y). " + redoSt.length + " para refazer.");
    } else {
      if (!undoSt.length) return ($("physSelInfo").textContent = "Nada para desfazer.");
      redoSt.push(undoLast);
      undoApply(undoSt.pop(), "Desfeito (Ctrl+Z). " + undoSt.length + " passo(s) para trás · Ctrl+Y refaz.");
    }
  });
  // fecha a janelinha lembrando o tamanho que a pessoa deixou (canto ↘) para o mesmo tipo
  var npSize = {},
    npPos = {}; // tamanho (canto ↘) e posição (arrastada pelo título) por tipo de janelinha
  function npHide() {
    var pop = $("newPop");
    if (!pop) return;
    if (np && (pop.style.width || pop.style.height)) npSize[np.t] = { w: pop.style.width, h: pop.style.height };
    pop.hidden = true;
  }
  // abre a janelinha perto do botão clicado
  function newPop(t, edit, anchor, from) {
    var pop = $("newPop");
    if (!pop) {
      pop = document.createElement("div");
      pop.id = "newPop";
      pop.setAttribute("role", "dialog");
      pop.setAttribute("aria-modal", "false");
      document.body.appendChild(pop);
      document.addEventListener("keydown", function (e) {
        if (e.key === "Escape" && !pop.hidden) npHide();
      });
      // arrastar pela barra do título para tirar a janelinha da frente do diagrama (a posição fica guardada para o mesmo tipo)
      pop.addEventListener("pointerdown", function (e) {
        var hd = e.target.closest(".np-hd");
        if (!hd || e.target.closest("button,select,input") || e.button !== 0) return;
        var r0 = pop.getBoundingClientRect(),
          dx = e.clientX - r0.left,
          dy = e.clientY - r0.top;
        e.preventDefault();
        pop.classList.add("np-drag");
        function mv(ev) {
          pop.style.left = Math.max(0, Math.min(window.innerWidth - 60, ev.clientX - dx)) + "px";
          pop.style.top = Math.max(0, Math.min(window.innerHeight - 40, ev.clientY - dy)) + "px";
        }
        function up() {
          pop.classList.remove("np-drag");
          document.removeEventListener("pointermove", mv);
          document.removeEventListener("pointerup", up);
          if (np) npPos[np.t] = { l: pop.style.left, t: pop.style.top };
        }
        document.addEventListener("pointermove", mv);
        document.addEventListener("pointerup", up);
      });
      if (window.ResizeObserver) new ResizeObserver(npFit).observe(pop); // puxou o canto ↘ além da tela: sobe a janelinha
      pop.addEventListener("input", npInput);
      pop.addEventListener("change", npInput);
      // eRPD arrastado para a janelinha (caixa do eRPD ou qualquer ponto dela)
      pop.addEventListener("dragover", function (e) {
        if (!e.dataTransfer || [].indexOf.call(e.dataTransfer.types || [], "Files") < 0) return;
        e.preventDefault();
        var z = pop.querySelector("[data-drop]");
        if (z) z.classList.add("drag");
      });
      pop.addEventListener("dragleave", function (e) {
        var z = pop.querySelector("[data-drop]");
        if (z && !pop.contains(e.relatedTarget)) z.classList.remove("drag");
      });
      pop.addEventListener("drop", function (e) {
        var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (!f) return;
        e.preventDefault();
        if (!/\.xls[xmb]?$/i.test(f.name)) {
          var st = $("npErpdSt");
          if (st) st.textContent = "✖ arraste a planilha do eRPD (.xlsx)";
          return;
        }
        npLoadErpd(f);
      });
      pop.addEventListener("click", function (e) {
        if (e.target.closest("[data-npback]") && np && np.chain && np.chain.length) return npBack();
        var orr = e.target.closest("[data-ovreset]");
        if (orr && np && np.v.ov) {
          delete np.v.ov[+orr.getAttribute("data-ovreset")];
          return npCheck();
        }
        var bt = e.target.closest("[data-addrow],[data-delrow],[data-fillerpd]");
        if (bt && np && np.t === "cells") {
          var V = np.v;
          if (bt.hasAttribute("data-addrow")) V.rows.push(blankRow(V.rows, bt.getAttribute("data-addrow")));
          else if (bt.hasAttribute("data-delrow")) V.rows.splice(+bt.getAttribute("data-delrow"), 1);
          else {
            // junta as células do eRPD que faltam (sem repetir LCID já na tabela)
            var have = {};
            V.rows.forEach(function (r) {
              have[String(r.lcid)] = 1;
            });
            (rowsFromErpd() || []).forEach(function (r) {
              if (!have[r.lcid]) V.rows.push(r);
            });
            V.rows = V.rows.filter(function (r) {
              return String(r.name || "").trim() || r.pci;
            });
            if (!V.rows.length) V.rows.push(blankRow([], "lte"));
          }
          syncMaps(V);
          npRender();
          return;
        }
        if (e.target.closest("[data-nperpd]")) {
          $("npErpdFile").click();
          return;
        }
        if (e.target.closest("[data-npx]")) {
          npHide();
          return;
        }
        var ok = e.target.closest("[data-npok]");
        if (ok && !ok.disabled) npSave(ok.getAttribute("data-npok") === "next");
      });
    }
    np = { t: t, edit: edit || null, v: edit ? JSON.parse(JSON.stringify(edit)) : npDefaults(t, from) };
    if (np.v.ants) np.v.ants = np.v.ants.slice();
    if (t === "cell" && !np.v.kind) np.v.kind = "lte";
    pop.classList.toggle("np-wide", t === "cells");
    pop.style.width = npSize[t] ? npSize[t].w : "";
    pop.style.height = npSize[t] ? npSize[t].h : "";
    npRender();
    pop.hidden = false;
    var w = pop.offsetWidth,
      hh = pop.offsetHeight,
      r =
        anchor && anchor.getBoundingClientRect
          ? anchor.getBoundingClientRect()
          : { left: (window.innerWidth - w) / 2, top: 80, bottom: 80, right: 0 };
    pop.style.left = Math.max(8, Math.min(window.innerWidth - w - 8, r.left)) + "px";
    pop.style.top = Math.max(8, Math.min(window.innerHeight - hh - 8, r.bottom + 6)) + "px";
    if (npPos[t]) {
      pop.style.left = npPos[t].l;
      pop.style.top = npPos[t].t;
    }
    npFit();
    var f1 = pop.querySelector(".np-bd select, .np-bd input");
    if (f1) f1.focus();
  }
  // campo alterado: guarda o valor; os que mudam a tela (RRU, SECTOR, eRPD, modo do BASEBANDEQM…) redesenham a janelinha
  function npInput(e) {
    var el = e.target,
      v = np && np.v;
    if (!v) return;
    if (el.hasAttribute("data-ov") || el.hasAttribute("data-ova")) return npSerInput(e, el, v);
    if (np.t === "cells" && (el.hasAttribute("data-r") || el.hasAttribute("data-se") || el.hasAttribute("data-bb"))) {
      if (el.hasAttribute("data-se")) v.secEq[el.getAttribute("data-se")] = el.value;
      else if (el.hasAttribute("data-bb")) v.bbBy[el.getAttribute("data-bb")] = el.value;
      else {
        var r = v.rows[+el.getAttribute("data-r")],
          c = el.getAttribute("data-c"),
          old = r[c];
        r[c] = c === "on" ? el.checked : el.value;
        if (c === "lcid" && String(r.cellId) === String(old)) r.cellId = r.lcid; // CELLID acompanha o LCID
        if (c === "kind") {
          var nr = blankRow([], r.kind);
          ["band", "dl", "bw", "rsi", "nbDl", "nbUl", "lteDl", "lteBw", "tas"].forEach(function (k) {
            r[k] = nr[k];
          });
        }
      }
      // mudou o que define ligações/colunas: redesenha; texto digitado: só revalida (mantém o foco)
      if (e.type === "change" && (el.tagName === "SELECT" || el.type === "checkbox" || el.getAttribute("data-c") === "dl")) {
        syncMaps(v);
        var sx = $("newPop").querySelector(".np-bd").scrollTop;
        npRender();
        $("newPop").querySelector(".np-bd").scrollTop = sx;
      } else cellsCheck();
      return;
    }
    if (el.hasAttribute("data-f")) {
      var f = el.getAttribute("data-f");
      v[f] = el.value;
      if (e.type === "change" && el.hasAttribute("data-rr")) {
        if (np.t === "sec" && f === "rru") {
          var ri = allRruList().filter(function (r) {
            return r.k === v.rru;
          })[0];
          v.ants = ri
            ? ri.ports.map(function (p) {
                return { k: ri.k, ch: p };
              })
            : [];
        }
        if (np.t === "eq" && f === "sec") {
          var so = secById(v.sec);
          v.ants = so ? so.ants.slice() : [];
          if (!np.edit && !usedIds("eq")[v.sec]) v.eid = v.sec;
        }
        if (np.t === "cell" && f === "eq") v.txrx = txrxOfEq(v.eq);
        if (np.t === "cell" && f === "erpd") npFromErpd(v.erpd);
        if (np.t === "cell" && f === "kind" && !v.erpd) v.tas = v.kind === "nb" ? "40" : "0";
        if (np.t === "brd" && f === "bbMode") {
          var bl = bbChoices().filter(function (x) {
            return !/\(novo, BBP/.test(x[1]);
          });
          v.bbId = v.bbMode === "add" ? (bl.length ? bl[0][0] : "") : bbNextIdNew(np.edit);
        }
        if (np.t === "rru" && f === "tr" && !np.edit) {
          // nada a mudar além do texto; mantém o foco
        }
        npRender();
        return;
      }
      if (np.t === "rru" && f === "srn" && e.type === "input" && np.v._rcnTied !== false && !np.edit) v.rcn = v.srn; // RCN acompanha o SRN (padrão 90/90)
      if (np.t === "rru" && f === "rcn") v._rcnTied = false;
      if (np.t === "cell" && f === "lcid" && e.type === "input" && String(v.cellId) === String(np._lastL || v.cellId)) {
        v.cellId = v.lcid;
        var cf = $("newPop").querySelector('[data-f="cellId"]');
        if (cf) cf.value = v.cellId;
      }
      if (np.t === "rru" && f === "srn") {
        var rf = $("newPop").querySelector('[data-f="rcn"]');
        if (rf) rf.value = v.rcn;
      }
      np._lastL = v.lcid;
    } else if (el.hasAttribute("data-fc")) {
      v.bbws = v.bbws || {};
      v.bbws[el.getAttribute("data-fc")] = el.checked ? 1 : 0;
      el.parentNode.classList.toggle("on", el.checked);
    } else if (el.hasAttribute("data-fp")) {
      var p = el.getAttribute("data-fp").split("|"),
        a = { k: p[0], ch: p[1] };
      v.ants = (v.ants || []).filter(function (x) {
        return !(x.k === a.k && x.ch === a.ch);
      });
      if (el.checked) v.ants.push(a);
      v.ants.sort(function (x, y) {
        return x.ch < y.ch ? -1 : x.ch > y.ch ? 1 : 0;
      });
      el.parentNode.classList.toggle("on", el.checked);
    } else if (el.hasAttribute("data-fb")) v[el.getAttribute("data-fb")] = el.checked;
    npCheck();
  }
  // BASEBANDEQMID livre contando também os novos desta aba
  function bbNextIdNew(except) {
    var used = {};
    bbList().forEach(function (e) {
      used[e.id] = 1;
    });
    newOf("brd").forEach(function (o) {
      if (o !== except && o.bbMode === "new") used[String(o.bbId)] = 1;
    });
    return nextFree(used, 0, 23);
  }
  // grava o objeto (novo ou editado), corrige as referências se um ID mudou e, se pedido, abre o próximo passo
  function npSave(goNext) {
    if (np.t === "cells") return cellsSave();
    var t = np.t,
      v = np.v,
      o = np.edit;
    if (Object.keys(newValidate(t, v, o)).length) return;
    var keep = [
      "slot",
      "bt",
      "bbws",
      "bbMode",
      "bbId",
      "bbTp",
      "port",
      "rcn",
      "srn",
      "rt",
      "rs",
      "rn",
      "tr",
      "sid",
      "name",
      "rru",
      "ants",
      "eid",
      "sec"
    ];
    keep = keep.concat([
      "lcid",
      "cellId",
      "band",
      "dl",
      "bw",
      "pci",
      "rsi",
      "txrx",
      "eq",
      "bb",
      "tas",
      "erpd",
      "kind",
      "nbDl",
      "nbUl",
      "lteDl",
      "lteBw"
    ]);
    var old = o ? JSON.parse(JSON.stringify(o)) : null;
    if (!o) {
      // novo: grava a série inteira (1 ou mais) e, no "seguir", o próximo passo já vem com a mesma quantidade
      var ser = npSeries(t, v);
      if (
        ser.some(function (x) {
          return Object.keys(x.er).length;
        })
      )
        return;
      var first = null,
        firstEq = null,
        ids = [];
      ser.forEach(function (x) {
        var no = { id: ++newSeq, t: t };
        ids.push(no.id);
        keep.forEach(function (f) {
          if (x.v[f] !== undefined) no[f] = typeof x.v[f] === "string" ? x.v[f].trim() : JSON.parse(JSON.stringify(x.v[f]));
        });
        newObjs.push(no);
        if (!first) first = no;
        if (t === "sec" && v.mkEq) {
          var ue0 = usedIds("eq"),
            eid0 = !ue0[no.sid] ? no.sid : nextFree(ue0, 80, 65535),
            q = { id: ++newSeq, t: "eq", eid: eid0, sec: no.sid, ants: no.ants.slice() };
          newObjs.push(q);
          ids.push(q.id);
          if (!firstEq) firstEq = q;
        }
      });
      var chain = (np.chain || []).concat([{ t: t, v: JSON.parse(JSON.stringify(v)), ids: ids }]);
      npHide();
      renderPhys(true);
      if (goNext && NP_NEXT[t]) {
        var nxt = JSON.parse(JSON.stringify(firstEq || first));
        nxt._qty = ser.length;
        newPop(NP_NEXT[t], null, $("physStage").querySelector('[data-newadd="' + NP_NEXT[t] + '"]'), nxt);
        np.chain = chain; // passos já criados nesta sequência: "← Voltar" desfaz o último e reabre o formulário dele
        npRender();
      }
      return;
    }
    keep.forEach(function (f) {
      if (v[f] !== undefined) o[f] = typeof v[f] === "string" ? v[f].trim() : JSON.parse(JSON.stringify(v[f]));
    });
    if (old) {
      // ID mudou na edição: leva junto quem apontava para o ID antigo
      if (t === "rru" && old.srn !== o.srn) {
        var ok2 = rkey("0", old.srn, "0"),
          nk = newRruKey(o);
        newObjs.forEach(function (x) {
          (x.ants || []).forEach(function (a) {
            if (a.k === ok2) a.k = nk;
          });
          if (x.rru === ok2) x.rru = nk;
        });
      }
      if (t === "rru") {
        var ps = newRruPorts(o),
          kk = newRruKey(o);
        newObjs.forEach(function (x) {
          if (x.ants)
            x.ants = x.ants.filter(function (a) {
              return a.k !== kk || ps.indexOf(a.ch) >= 0;
            });
        });
      }
      if (t === "sec") {
        newOf("eq").forEach(function (q) {
          if (String(q.sec) !== String(old.sid)) return;
          q.sec = o.sid;
          q.ants = q.ants.filter(function (a) {
            return antHas(o.ants, a);
          });
          if (!q.ants.length) q.ants = o.ants.slice();
        });
      }
      if (t === "eq" && old.eid !== o.eid)
        newOf("cell").forEach(function (c) {
          if (String(c.eq) === String(old.eid)) c.eq = o.eid;
        });
    }
    var made = o;
    if (t === "sec" && !old && v.mkEq) {
      var ue = usedIds("eq"),
        eid = !ue[o.sid] ? o.sid : nextFree(ue, 80, 65535);
      made = { id: ++newSeq, t: "eq", eid: eid, sec: o.sid, ants: o.ants.slice() };
      newObjs.push(made);
    }
    npHide();
    renderPhys(true);
    if (goNext && NP_NEXT[t]) {
      var btn = $("physStage").querySelector('[data-newadd="' + NP_NEXT[t] + '"]');
      newPop(NP_NEXT[t], null, btn, made);
    }
  }
  // modos da BBP nova em texto curto ("LTE FDD+NB-IoT")
  function bwsShort(w) {
    return NEW_BBWS.filter(function (x) {
      return w && w[x[0]];
    })
      .map(function (x) {
        return x[1];
      })
      .join("+");
  }
  // todos os comandos de edição da Conexão física (chains, nomes de RRU, antenas)
  function modCmds() {
    var out = chainCmdsOrdered().cmds.slice();
    Object.keys(rruEdits).forEach(function (k) {
      var u = phys && phys.rrus[k],
        v = rruEdits[k];
      if (!u || v === u.name || !validName(v)) return;
      out.push("MOD RRU:CN=" + u.cab + ",SRN=" + u.srn + ",SN=" + u.slot + ',RN="' + v + '";');
    });
    var ac = antCmds().cmds;
    if (ac.length) {
      if (out.length) out.push("");
      out = out.concat(ac);
    }
    var rc = rmvCmds().cmds;
    if (rc.length) {
      if (out.length) out.push("");
      out = out.concat(rc);
    }
    // criação (objetos novos): depois da lixeira, para poder reaproveitar ID/porta liberados
    var nc = newCmds().cmds;
    if (nc.length) {
      if (out.length) out.push("");
      out = out.concat(nc);
    }
    var tc = rstCmds().cmds;
    if (tc.length) {
      if (out.length) out.push("");
      out = out.concat(tc);
    }
    return out;
  }
  // atualiza a caixa de comandos da Conexão física e os avisos
  function refreshMod() {
    var c = modCmds(),
      bad = Object.keys(rruEdits).filter(function (k) {
        return phys && phys.rrus[k] && !validName(rruEdits[k]);
      });
    $("modBox").style.display =
      c.length || chainOps.length || antOps.length || newObjs.length || Object.keys(rmvSet).length || Object.keys(rstSet).length
        ? ""
        : "none";
    $("modCmds").textContent = c.join("\n");
    var warn = [];
    if (bad.length)
      warn.push(
        "Nome inválido (vazio, com aspas/ponto-e-vírgula ou > 64 caracteres) em: " +
          bad
            .map(function (k) {
              return phys.rrus[k].name;
            })
            .join(", ")
      );
    chainOps.forEach(function (o) {
      var b = chainOpBad(o);
      if (b) warn.push("Nova RRU Chain: " + b + " — escolha outro RCN.");
    });
    antOps.forEach(function (o) {
      if (o.bad) warn.push("Troca de porta ignorada (" + antOpTxt(o) + "): " + o.bad + ".");
    });
    warn = warn.concat(antCmds().warn, rmvCmds().warn, rstCmds().warn, newCmds().warn);
    if (chainCmdsOrdered().cyc)
      warn.push(
        "Troca circular de portas entre RRU Chains: os comandos não conseguem liberar a porta antes de ocupar. Passe uma das chains por uma porta livre."
      );
    $("modWarn").textContent = warn.join(" · ");
    $("modWarn").className = warn.length ? "msg warn" : "msg";
    renderChainOps();
    renderAntOps();
    renderRmvOps();
    undoTrack();
  }
  // desenha o diagrama da Conexão física (colunas placa → chain → RRU → setor → célula) e liga os eventos
  function renderPhys(keepView) {
    var stage = $("physStage");
    pModel = null;
    physSel = null;
    rewire = null;
    antWire = null;
    var stg0 = $("physStage");
    if (stg0) stg0.classList.remove("antwiring");
    if (
      !phys ||
      (!Object.keys(phys.rrus).length &&
        !Object.keys(phys.chains).length &&
        !Object.keys(boards).some(function (bk) {
          return isBbpBoard(boards[bk]);
        }))
    ) {
      stage.innerHTML =
        '<p class="empty-note u-p-16">Inclua LST RRUCHAIN, LST RRU, LST SECTOR e LST SECTOREQM na rodada 1 (e a rodada 2 para as portas dos setores) para montar o diagrama.</p>';
      $("modBox").style.display = "none";
      $("ptWrap").innerHTML = "";
      $("physSelInfo").textContent = "";
      view = { s: 1, x: 0, y: 0 };
      applyView();
      return;
    }
    pModel = buildModel();
    var M = pModel,
      E = escapeHtml,
      h = [];
    function col0(title, n) {
      h.push('<div class="pcol"><div class="pcol-h">' + title + ' <span class="muted">(' + n + ")</span></div>");
    }
    h.push('<div class="pg">');
    col0("Placas (BBU)", M.order.B.length);
    M.order.B.forEach(function (id) {
      var b = M.nodes[id],
        bd = boards[key(b.cab, b.srn, b.slot)] || {};
      var bbpRm = isBbpBoard(bd);
      h.push(
        '<div class="pcard' +
          (rmvSet["brd:" + b.k] ? " rmv" : "") +
          (b.isNew ? " pnew" : "") +
          '" data-node="' +
          E(id) +
          '" style="border-left:5px solid ' +
          physColorForBoardKey(b.k) +
          '"><div class="pc-t">' +
          (bbpRm ? rmvBtn("brd:" + b.k, "a placa " + (bd.mfrType || bd.configType || "BBP") + " (RMV BRD)") : "") +
          (bbpRm ? rstBtn(b.k, "placa " + (bd.mfrType || bd.configType || "BBP") + " " + b.k.split("_").join("/")) : "") +
          (b.isNew
            ? newIcons(b.nobj) + E(b.nobj.bt) + ' <span class="pt">nova · ' + E(bwsShort(b.nobj.bbws)) + "</span>"
            : E(bd.mfrType || bd.configType || "Placa")) +
          '</div><div class="pc-s">CN' +
          E(b.cab) +
          "/SRN" +
          E(b.srn) +
          "/SLOT" +
          E(b.slot) +
          (bd.description ? '<br><span class="muted">' + E(bd.description) + "</span>" : "") +
          "</div>"
      );
      // BBP: sempre mostra as 6 portas (0 a 5), mesmo sem RRU chain usando
      var pl = Object.keys(b.ports);
      if (isBbpBoard(bd) || !(bd.mfrType || bd.configType))
        for (var pi = 0; pi < 6; pi++) if (pl.indexOf(String(pi)) < 0) pl.push(String(pi));
      pl.sort(function (x, y) {
        return +x - +y;
      }).forEach(function (p) {
        var c = b.ports[p];
        if (c && c.ownNew) {
          h.push(
            '<div class="pport r bpt newch" data-n="bp:' +
              E(b.k + "_" + p) +
              '">Porta ' +
              E(p) +
              ' <span class="pt">nova · ch ' +
              E(c.no) +
              " (RRU nova)</span></div>"
          );
          return;
        }
        if (!c) {
          h.push(
            '<div class="pport r free bpt" data-n="bp:' +
              E(b.k + "_" + p) +
              '">Porta ' +
              E(p) +
              ' <span class="pt">livre</span>' +
              (b.isNew ? "" : '<span class="pbtn add" data-act="add" title="Criar RRU Chain nesta porta (ADD RRUCHAIN)">+</span>') +
              "</div>"
          );
          return;
        }
        h.push(
          '<div class="pport r bpt' +
            (c.isNew ? " newch" : c.moved ? " movedch" : " hasch") +
            (rmvSet["chain:" + c.no] ? " rmvch" : "") +
            '" data-n="bp:' +
            E(b.k + "_" + p) +
            '">Porta ' +
            E(p) +
            ' <span class="pt">' +
            (c.isNew ? "nova" : c.proto === "eCPRI" ? "eCPRI" : "CPRI") +
            " · ch " +
            E(c.no) +
            "</span>" +
            '<span class="pbtn unplug" data-act="unplug" data-ch="' +
            E(c.no) +
            '" title="Desconectar esta ponta da RRU Chain ' +
            E(c.no) +
            ' e ligar em outra porta">' +
            UNPLUG_SVG +
            "</span>" +
            (c.isNew || c.moved ? "" : rmvBtn("chain:" + c.no, "a RRU Chain " + c.no + " (RMV RRUCHAIN)")) +
            "</div>"
        );
      });
      h.push("</div>");
    });
    h.push(newAddBtn("brd", "BBP", "Criar placa BBP (ADD BRD) e ligar num BASEBANDEQM"));
    h.push("</div>");
    col0("RRU / AAU", M.order.R.length);
    M.order.R.forEach(function (id) {
      if (M.nodes[id].isNew) return void h.push(newCardHtml(id));
      var rn = M.nodes[id],
        u = rn.u,
        cur = rruEdits[u.k] !== undefined ? rruEdits[u.k] : u.name,
        ch = chainOf(u.chain),
        mdl = rruModel(u),
        tr = rruTR(u);
      var proto = ch ? (ch.proto === "eCPRI" ? "eCPRI" : "CPRI") : "";
      var prevU = rn.prev ? phys.rrus[rn.prev] : null,
        nextU = rn.next ? phys.rrus[rn.next] : null;
      var hub = ch && phys.rrus[rkey(ch.cab, ch.srn, ch.slot)];
      var inTxt = prevU
        ? "in · cascata ← Pos " + E(prevU.pos) + " (" + E(rruEdits[prevU.k] || prevU.name) + ")"
        : hub && hub.isRhub
          ? "in · CPRI_E ← RHUB " + E(hub.srn) + " porta " + E(ch.port)
          : ch
            ? "in · " + proto
            : "sem cadeia";
      if (u.isRhub) {
        // RHUB: 8 portas CPRI_E (RJ45 com PoE) para os pRRU
        var hc = rhubChains(u.k),
          np = Math.max(
            8,
            Object.keys(hc).reduce(function (m, x) {
              return Math.max(m, +x + 1);
            }, 0)
          );
        h.push(
          '<div class="pcard" data-node="' +
            E(id) +
            '" style="border-left:5px solid ' +
            physColorForRru(u) +
            '"><div class="pport l" data-n="ri:' +
            E(u.k) +
            '">' +
            inTxt +
            "</div>" +
            '<div class="pc-t">' +
            rstBtn(u.k, "RHUB " + u.cab + "/" + u.srn + "/" + u.slot) +
            E(mdl || "RHUB") +
            ' <span class="pt">RHUB · LampSite</span></div>' +
            '<div class="pc-s">CN' +
            E(u.cab) +
            "/SRN" +
            E(u.srn) +
            "/SLOT" +
            E(u.slot) +
            " · Chain " +
            E(u.chain) +
            " · " +
            np +
            " portas CPRI_E (RJ45 + PoE)" +
            (mdl ? "" : '<br><span class="tag-warn">modelo: rode a rodada 2</span>') +
            "</div>" +
            '<label class="pc-l">RHUB Name<input class="rn' +
            (cur !== u.name ? " edited" : "") +
            '" data-k="' +
            E(u.k) +
            '" value="' +
            E(cur) +
            '"></label>'
        );
        for (var hp = 0; hp < np; hp++) {
          var cno = hc[String(hp)],
            pu = cno !== undefined ? chainRrus(cno)[0] : null;
          h.push(
            '<div class="pport r' +
              (cno !== undefined ? " out" : " free") +
              '" data-n="hp:' +
              E(u.k + "_" + hp) +
              '">CPRI_E' +
              hp +
              (cno !== undefined
                ? ' <span class="pt">→ chain ' + E(cno) + (pu ? " · " + E(rruEdits[pu.k] || pu.name || pu.type) : "") + "</span>"
                : ' <span class="pt">livre</span>') +
              "</div>"
          );
        }
        h.push("</div>");
        return;
      }
      h.push(
        '<div class="pcard' +
          (prevU ? " cascaded" : "") +
          (rmvSet["rru:" + u.k] ? " rmv" : "") +
          '" data-node="' +
          E(id) +
          '" style="border-left:5px solid ' +
          physColorForRru(u) +
          '"><div class="pport l' +
          (prevU ? " casc" : "") +
          '" data-n="ri:' +
          E(u.k) +
          '">' +
          inTxt +
          "</div>" +
          '<div class="pc-t">' +
          rmvBtn("rru:" + u.k, "a RRU " + u.cab + "/" + u.srn + "/" + u.slot + " (RMV RRU)") +
          rstBtn(u.k, "RRU " + u.cab + "/" + u.srn + "/" + u.slot + (u.name ? " (" + u.name + ")" : "")) +
          E(mdl || u.type || "RRU") +
          ' <span class="pt">' +
          E(u.type || "") +
          " · " +
          E(u.mode || "") +
          "</span></div>" +
          '<div class="pc-s">CN' +
          E(u.cab) +
          "/SRN" +
          E(u.srn) +
          "/SLOT" +
          E(u.slot) +
          " · Chain " +
          E(u.chain) +
          " · Pos " +
          E(u.pos) +
          " · " +
          (tr.src === "mfr" ? E(tr.t) + "T" + E(tr.r) + "R" : E(u.rx) + "RX/" + E(u.tx) + "TX") +
          (mdl ? "" : '<br><span class="tag-warn">modelo: rode a rodada 2</span>') +
          "</div>" +
          '<label class="pc-l">RRU Name<input class="rn' +
          (cur !== u.name ? " edited" : "") +
          '" data-k="' +
          E(u.k) +
          '" value="' +
          E(cur) +
          '"></label>'
      );
      if (nextU)
        h.push(
          '<div class="pport l casc" data-n="ro:' +
            E(u.k) +
            '">out · cascata → Pos ' +
            E(nextU.pos) +
            " (" +
            E(rruEdits[nextU.k] || nextU.name) +
            ")</div>"
        );
      else h.push('<div class="pport l free" data-n="ro:' + E(u.k) + '">out · cascata <span class="pt">livre</span></div>');
      rruAllPorts(u).forEach(function (p) {
        var used = u.ports.indexOf(p) >= 0,
          nsP = used ? [] : newSecsOnPort(u.k, p);
        var canR = /^R\d[A-H]$/.test(p),
          secsP = used ? sectorsWith({ k: u.k, ch: p }) : [];
        h.push(
          '<div class="pport r ant' +
            (used || nsP.length ? "" : " free") +
            (canR ? " apt" + (used && secsP.length ? " apt2" : "") : "") +
            '" data-n="ra:' +
            E(u.k + "|" + p) +
            '">' +
            E(p) +
            (used
              ? secsP.length
                ? ' <span class="pt">→ S' + E(secsP.join(",")) + "</span>"
                : ""
              : nsP.length
                ? ' <span class="pt">→ S' + E(nsP.join(",")) + " (novo)</span>"
                : ' <span class="pt">livre</span>') +
            (canR
              ? used && secsP.length
                ? antBtn(
                    "rrumove",
                    antAttrs({ k: u.k, ch: p }),
                    "Desconectar esta porta da RRU e ligar em outra porta (leva o(s) SECTOR(s) " + secsP.join(", ") + " junto) · Del remove"
                  ) + antBtn("rruadd", antAttrs({ k: u.k, ch: p }) + ' style="right:30px"', "Ligar esta porta em mais um SECTOR", true)
                : antBtn("rruadd", antAttrs({ k: u.k, ch: p }), "Ligar esta porta livre num SECTOR (MOD SECTOR OPMODE=ADD)", true)
              : "") +
            "</div>"
        );
      });
      h.push("</div>");
    });
    h.push(newAddBtn("rru", "RRU", "Criar RRU numa porta livre da BBP (ADD RRUCHAIN + ADD RRU)"));
    h.push("</div>");
    col0("Sector", M.order.S.length);
    M.order.S.forEach(function (id) {
      if (M.nodes[id].isNew) return void h.push(newCardHtml(id));
      var s = M.nodes[id].s,
        bf = bandFromSector(s);
      h.push(
        '<div class="pcard' +
          (rmvSet["sec:" + s.id] ? " rmv" : "") +
          '" data-node="' +
          E(id) +
          '"><div class="pc-t">' +
          rmvBtn("sec:" + s.id, "o SECTOR " + s.id + " (RMV SECTOR; as células dele saem com DEA)") +
          "SECTOR " +
          E(s.id) +
          ' <span class="pt">' +
          E(s.name || s.modes.join("/")) +
          "</span></div>" +
          (bf ? '<div class="pc-b">' + E(bf) + "</div>" : "") +
          (s.tx || s.rx ? '<div class="pc-s">RX ' + E(freqTxt(s.rx)) + "<br>TX " + E(freqTxt(s.tx)) + "</div>" : "") +
          (!s.antsRead ? '<div class="tag-warn pc-s">portas: rode a rodada 2 (LST SECTOR:SECTORID=' + E(s.id) + ")</div>" : "")
      );
      s.ants.forEach(function (a) {
        var u = phys.rrus[a.k],
          pk = a.k + "|" + a.ch;
        var eqs = pModel.edges
          .filter(function (x) {
            return x.pa === "so:" + s.id + "|" + pk;
          })
          .map(function (x) {
            return M.nodes[x.b].e.id;
          });
        var mvS = !antHas((phys.orig && phys.orig.sec[s.id]) || s.ants, a),
          canS = /^R\d[A-H]$/.test(a.ch),
          canEq = canS && eqsOfSector(s.id).length > 0;
        h.push(
          '<div class="prow"><div class="pport l ant' +
            (canS ? " apt" : "") +
            (mvS ? " antmv" : "") +
            '" data-n="sa:' +
            E(s.id + "|" + pk) +
            '"' +
            (mvS ? ' title="porta trocada (nova)"' : "") +
            ">" +
            (mvS ? undoX(antOpForSec(s.id, a)) : "") +
            E(a.ch) +
            ' <span class="pt">' +
            E(u ? rruEdits[a.k] || u.name : a.k) +
            "</span>" +
            (canS
              ? antBtn(
                  "secmove",
                  antAttrs({ sec: s.id, k: a.k, ch: a.ch }),
                  "Desconectar esta porta do SECTOR " + s.id + " e ligar em outra porta de RRU · Del remove"
                )
              : "") +
            "</div>" +
            '<div class="pport r ' +
            (eqs.length ? "out" : "free") +
            (canEq ? " apt" : "") +
            '" data-n="so:' +
            E(s.id + "|" + pk) +
            '">' +
            (eqs.length ? "→ " + E(eqs.join(", ")) : "—") +
            (canEq &&
            eqsOfSector(s.id).some(function (x) {
              return !antHas(phys.secEqs[x].ants, a);
            })
              ? antBtn("soadd", antAttrs({ sec: s.id, k: a.k, ch: a.ch }), "Ligar esta porta do SECTOR em um SECTOREQM", true)
              : "") +
            "</div></div>"
        );
      });
      h.push(
        '<div class="prow"><div class="pport l ant free sadd apt" data-n="sadd:' +
          E(s.id) +
          '">+ porta <span class="pt">da RRU</span>' +
          antBtn("secadd", antAttrs({ sec: s.id }), "Ligar mais uma porta de RRU neste SECTOR", true) +
          "</div></div>"
      );
      ((phys.orig && phys.orig.sec[s.id]) || []).forEach(function (a) {
        if (antHas(s.ants, a)) return;
        var op = antOpForSec(s.id, a, true);
        if (!op) return;
        var u = phys.rrus[a.k];
        h.push(
          '<div class="prow"><div class="pport l ant aghost" title="porta removida do SECTOR (clique no ✕ para desfazer)">' +
            undoX(op) +
            E(a.ch) +
            ' <span class="pt">' +
            E(u ? rruEdits[a.k] || u.name : a.k) +
            " · removida</span></div></div>"
        );
      });
      if (s.unused && s.unused.length)
        h.push(
          '<div class="tag-warn pc-s">⚠ Sem SECTOREQM: ' +
            E(
              s.unused
                .map(function (a) {
                  return a.ch;
                })
                .join(", ")
            ) +
            "</div>"
        );
      h.push("</div>");
    });
    h.push(newAddBtn("sec", "SECTOR", "Criar SECTOR com portas de uma RRU (ADD SECTOR; o SECTOREQM pode vir junto)"));
    h.push("</div>");
    col0("SECTOREQM", M.order.E.length);
    M.order.E.forEach(function (id) {
      if (M.nodes[id].isNew) return void h.push(newCardHtml(id));
      var e = M.nodes[id].e;
      h.push(
        '<div class="pcard' +
          (rmvSet["eq:" + e.id] ? " rmv" : "") +
          '" data-node="' +
          E(id) +
          '"><div class="pc-t">' +
          rmvBtn("eq:" + e.id, "o SECTOREQM " + e.id + " (RMV SECTOREQM; as células dele saem com DEA)") +
          "SECTOREQM " +
          E(e.id) +
          ' <span class="pt">Sector ' +
          E(e.sector) +
          " · " +
          E(e.cfg || "") +
          (e.beam ? " · " + E(e.beam) : "") +
          "</span></div>"
      );
      if (!e.ants.length) h.push('<div class="pport l" data-n="ei:' + E(e.id) + '|*">Sector ' + E(e.sector) + "</div>");
      e.ants.forEach(function (a) {
        var u = phys.rrus[a.k],
          md = /^RX$/i.test(a.mode || "") ? "RX" : a.mode ? "RX/TX" : "";
        var mvE = !antHas((phys.orig && phys.orig.eq[e.id]) || e.ants, a),
          canE = /^R\d[A-H]$/.test(a.ch) && !!phys.sectors[e.sector];
        h.push(
          '<div class="pport l ant' +
            (canE ? " apt" : "") +
            (mvE ? " antmv" : "") +
            '" data-n="ei:' +
            E(e.id + "|" + a.k + "|" + a.ch) +
            '" title="' +
            E(u ? rruEdits[a.k] || u.name : a.k) +
            (mvE ? " · porta trocada (nova)" : "") +
            '">' +
            (mvE ? undoX(antOpForEq(e.id, a)) : "") +
            E(a.ch) +
            ' <span class="pt">' +
            E(u ? rruEdits[a.k] || u.name : a.k) +
            (md ? " · " + md : "") +
            "</span>" +
            (canE
              ? antBtn(
                  "eqmove",
                  antAttrs({ eq: e.id, k: a.k, ch: a.ch }),
                  "Desconectar esta porta do SECTOREQM " + e.id + " e ligar em outra porta do SECTOR " + e.sector + " · Del remove"
                )
              : "") +
            "</div>"
        );
      });
      if (phys.sectors[e.sector] && (!e.cfg || /ANTENNAPORT/i.test(e.cfg)))
        h.push(
          '<div class="pport l ant free sadd apt" data-n="eadd:' +
            E(e.id) +
            '">+ porta <span class="pt">do SECTOR ' +
            E(e.sector) +
            "</span>" +
            antBtn("eqadd", antAttrs({ eq: e.id }), "Ligar mais uma porta do SECTOR " + e.sector + " neste SECTOREQM", true) +
            "</div>"
        );
      ((phys.orig && phys.orig.eq[e.id]) || []).forEach(function (a) {
        if (antHas(e.ants, a)) return;
        var op = antOpForEq(e.id, a, true);
        if (!op) return;
        var u = phys.rrus[a.k];
        h.push(
          '<div class="pport l ant aghost" title="porta removida do SECTOREQM (clique no ✕ para desfazer)">' +
            undoX(op) +
            E(a.ch) +
            ' <span class="pt">' +
            E(u ? rruEdits[a.k] || u.name : a.k) +
            " · removida</span></div>"
        );
      });
      if (e.diff && e.diff.length)
        h.push(
          '<div class="tag-warn pc-s">⚠ Fora do SECTOR ' +
            E(e.sector) +
            ": " +
            E(
              e.diff
                .map(function (a) {
                  return a.ch;
                })
                .join(", ")
            ) +
            "</div>"
        );
      if (e.fromSector) h.push('<div class="pc-s muted">(portas do SECTOR)</div>');
      h.push('<div class="pport r" data-n="eo:' + E(e.id) + '">células</div></div>');
    });
    h.push(newAddBtn("eq", "SECTOREQM", "Criar SECTOREQM com portas de um SECTOR (ADD SECTOREQM)"));
    h.push("</div>");
    col0("Células", M.order.C.length);
    M.order.C.forEach(function (id) {
      if (M.nodes[id].isNew) return void h.push(newCardHtml(id));
      var c = M.nodes[id].c,
        t = cellTech(c);
      h.push(
        '<div class="pcard" data-node="' +
          E(id) +
          '"><div class="pport l" data-n="ci:' +
          E(c.k) +
          '">SECTOREQM ' +
          E(c.sectorEqms.join(", ")) +
          "</div>" +
          '<div class="pc-t">' +
          E(c.cellName || "Cell " + c.localCellId) +
          ' <span class="tag ' +
          (t === "NB-IoT" ? "tag-nb" : t === "NR" ? "tag-nr" : t === "UMTS" ? "tag-umts" : "") +
          '">' +
          E(t) +
          "</span></div>" +
          '<div class="pc-s">LCID ' +
          E(c.localCellId) +
          (bandText(c) ? " · Banda " + E(bandText(c)) : "") +
          (c.dlEarfcn ? " · " + (t === "NR" ? "NARFCN " : t === "UMTS" ? "UARFCN " : "EARFCN ") + E(c.dlEarfcn) : "") +
          (t === "UMTS" && c.maxPower && c.maxPower !== "65535" ? " · Pmax " + E(c.maxPower) : "") +
          (c.pci ? " · PCI " + E(c.pci) : "") +
          "</div></div>"
      );
    });
    h.push(newAddBtn("cells", "Células (LTE / NB-IoT)", "Criar várias células de uma vez, do eRPD ou linha a linha (LTE e NB-IoT)"));
    h.push('</div></div><svg class="psvg"></svg>');
    stage.innerHTML = h.join("");
    stage.querySelectorAll("input.rn").forEach(function (inp) {
      inp.addEventListener("input", function () {
        var k = inp.getAttribute("data-k");
        rruEdits[k] = inp.value.trim();
        inp.classList.toggle("edited", rruEdits[k] !== phys.rrus[k].name);
        inp.classList.toggle("bad", !validName(rruEdits[k]));
        refreshMod();
        renderPhysTable();
        renderConsolidated();
      });
    });
    refreshMod();
    renderPhysTable();
    if (keepView === true) {
      requestAnimationFrame(function () {
        drawLinks();
        applySel();
      });
      return;
    }
    physNeedFit = true;
    requestAnimationFrame(function () {
      drawLinks();
      if ($("physStage").offsetWidth) {
        fitWidth();
        physNeedFit = false;
      }
      applySel();
    });
  }
  // desenha as linhas (SVG) entre os cartões do diagrama
  function drawLinks() {
    var st = $("physStage"),
      svg = st.querySelector("svg.psvg");
    if (!svg || !pModel) return;
    var sr = st.getBoundingClientRect(),
      s = view.s;
    svg.setAttribute("width", st.offsetWidth);
    svg.setAttribute("height", st.offsetHeight);
    var idx = {};
    st.querySelectorAll("[data-n]").forEach(function (el) {
      idx[el.getAttribute("data-n")] = el;
    });
    var paths = [],
      labels = [],
      rwNo = rewire ? String(rewire.no) : null;
    pModel.edges.forEach(function (l) {
      var a = idx[l.pa],
        b = idx[l.pb];
      if (!a || !b) return;
      if (rwNo !== null && String(l.chain) === rwNo && !/\bcasc\b/.test(l.cls)) return; // ponta solta: desenhada seguindo o mouse
      var ra = a.getBoundingClientRect(),
        rb = b.getBoundingClientRect();
      var d,
        y1 = (ra.top + ra.height / 2 - sr.top) / s,
        y2 = (rb.top + rb.height / 2 - sr.top) / s;
      if (/\bcasc\b/.test(l.cls)) {
        // cascata: da saída da RRU de cima para a entrada da RRU de baixo, pela esquerda
        var xa = (ra.left - sr.left) / s,
          xb = (rb.left - sr.left) / s,
          bx = Math.min(xa, xb) - 40;
        d = "M" + xa + "," + y1 + " C" + bx + "," + y1 + " " + bx + "," + y2 + " " + xb + "," + y2;
      } else {
        var x1 = (ra.right - sr.left) / s,
          x2 = (rb.left - sr.left) / s,
          dx = Math.max(30, (x2 - x1) / 2);
        d = "M" + x1 + "," + y1 + " C" + (x1 + dx) + "," + y1 + " " + (x2 - dx) + "," + y2 + " " + x2 + "," + y2;
      }
      var chA = l.chain !== undefined ? ' data-chain="' + escapeHtml(l.chain) + '"' : "";
      if (chA)
        paths.push(
          '<path class="lkhit"' +
            chA +
            ' d="' +
            d +
            '"><title>RRU Chain ' +
            escapeHtml(l.chain) +
            " — clique para destacar a cadeia</title></path>"
        );
      paths.push(
        '<path class="lk ' +
          l.cls +
          (rwNo !== null && String(l.chain) === rwNo ? " rw" : "") +
          '"' +
          chA +
          ' data-a="' +
          escapeHtml(l.a) +
          '" data-b="' +
          escapeHtml(l.b) +
          '" d="' +
          d +
          '"/>'
      );
      if (chA && !/\bcasc\b/.test(l.cls)) labels.push(chainLabel(l.chain, x1 + 8, y1 - 5, l.a, l.b));
    });
    // RRU Chain sem RRU: fio com a ponta solta (tomadinha)
    effChainNos().forEach(function (no) {
      if (rwNo === String(no) || chainRrus(no).length) return;
      var c = chainOf(no),
        el = c && idx["bp:" + rkey(c.cab, c.srn, c.slot) + "_" + c.port];
      if (!el) return;
      var r = el.getBoundingClientRect(),
        x1 = (r.right - sr.left) / s,
        y1 = (r.top + r.height / 2 - sr.top) / s,
        nb = "B:" + rkey(c.cab, c.srn, c.slot);
      var d = "M" + x1 + "," + y1 + " C" + (x1 + 25) + "," + y1 + " " + (x1 + 30) + "," + (y1 + 10) + " " + (x1 + 52) + "," + (y1 + 10);
      paths.push(
        '<path class="lkhit" data-chain="' +
          escapeHtml(no) +
          '" d="' +
          d +
          '"><title>RRU Chain ' +
          escapeHtml(no) +
          " — ponta solta (a RRU se associa quando for criada)</title></path>"
      );
      paths.push(
        '<path class="lk fo loose' +
          (c.isNew ? " new" : "") +
          '" data-chain="' +
          escapeHtml(no) +
          '" data-a="' +
          nb +
          '" data-b="' +
          nb +
          '" d="' +
          d +
          '"/>'
      );
      paths.push(plugSvg(x1 + 52, y1 + 10, "loose", nb));
      labels.push(chainLabel(no, x1 + 8, y1 - 5, nb, nb));
    });
    paths.push('<g id="rwLayer"></g><g id="awLayer"></g>');
    svg.innerHTML = paths.concat(labels).join("");
    drawRewire();
    drawAntWire();
  }
  var UNPLUG_SVG =
    '<svg viewBox="0 0 24 20" width="22" height="18" aria-hidden="true"><path d="M1 10h6" stroke="currentColor" stroke-width="2" fill="none"/><rect x="7" y="4" width="8" height="12" rx="2" fill="currentColor"/><path d="M15 7h5M15 13h5" stroke="currentColor" stroke-width="2"/><circle cx="18" cy="4.5" r="4.2" fill="#C0392B" stroke="#fff" stroke-width="1"/><path d="M16.2 2.7l3.6 3.6M19.8 2.7l-3.6 3.6" stroke="#fff" stroke-width="1.4"/></svg>';
  // tomadinha na ponta solta do fio (x,y = ponta do cabo; plugue apontando para a direita)
  function plugSvg(x, y, cls, nb) {
    return (
      '<g class="plug ' +
      (cls || "") +
      '"' +
      (nb ? ' data-a="' + nb + '" data-b="' + nb + '"' : "") +
      ' transform="translate(' +
      x +
      "," +
      y +
      ')"><rect x="0" y="-6" width="11" height="12" rx="2.5"/><path d="M11 -3h6M11 3h6"/></g>'
    );
  }
  // rótulo do nº da chain sobre a linha
  function chainLabel(no, x, y, a, b) {
    return (
      '<text class="chlbl" data-a="' +
      escapeHtml(a) +
      '" data-b="' +
      escapeHtml(b) +
      '" x="' +
      x +
      '" y="' +
      y +
      '">RCN ' +
      escapeHtml(no) +
      "</text>"
    );
  }
  // reconexão: a ponta da placa fica seguindo o mouse até clicar numa porta livre de placa
  function stagePt(cx, cy) {
    var sr = $("physStage").getBoundingClientRect();
    return { x: (cx - sr.left) / view.s, y: (cy - sr.top) / view.s };
  }
  // desenha a linha que segue o mouse ao mover uma RRU Chain
  function drawRewire() {
    var layer = document.getElementById("rwLayer");
    if (!layer) return;
    if (!rewire || !rewire.mouse) {
      layer.innerHTML = "";
      return;
    }
    var st = $("physStage"),
      sr = st.getBoundingClientRect(),
      s = view.s,
      m = stagePt(rewire.mouse.x, rewire.mouse.y),
      d,
      us = chainRrus(rewire.no);
    var tgt = us.length ? st.querySelector('[data-n="ri:' + cssEsc(us[0].k) + '"]') : null;
    if (tgt) {
      var r = tgt.getBoundingClientRect(),
        x2 = (r.left - sr.left) / s,
        y2 = (r.top + r.height / 2 - sr.top) / s,
        dx = Math.max(30, Math.abs(x2 - m.x) / 2);
      d = "M" + (m.x + 17) + "," + m.y + " C" + (m.x + 17 + dx) + "," + m.y + " " + (x2 - dx) + "," + y2 + " " + x2 + "," + y2;
      layer.innerHTML =
        '<path class="lk fo rw live" d="' +
        d +
        '"/>' +
        '<g class="plug live" transform="translate(' +
        (m.x + 17) +
        "," +
        m.y +
        ') scale(-1,1)"><rect x="0" y="-6" width="11" height="12" rx="2.5"/><path d="M11 -3h6M11 3h6"/></g>' +
        '<text class="chlbl" x="' +
        (m.x + 22) +
        '" y="' +
        (m.y - 10) +
        '">RCN ' +
        escapeHtml(rewire.no) +
        "</text>";
    } else {
      d = "M" + (m.x - 52) + "," + (m.y - 10) + " C" + (m.x - 30) + "," + (m.y - 10) + " " + (m.x - 25) + "," + m.y + " " + m.x + "," + m.y;
      layer.innerHTML =
        '<path class="lk fo rw live" d="' +
        d +
        '"/>' +
        plugSvg(m.x, m.y, "live") +
        '<text class="chlbl" x="' +
        (m.x - 50) +
        '" y="' +
        (m.y - 16) +
        '">RCN ' +
        escapeHtml(rewire.no) +
        "</text>";
    }
  }
  function cssEsc(v) {
    return window.CSS && CSS.escape ? CSS.escape(v) : String(v).replace(/["\\]/g, "\\$&");
  }
  // começa a mover uma RRU Chain para outra porta
  function startRewire(no, ev) {
    rewire = { no: String(no), mouse: ev ? { x: ev.clientX, y: ev.clientY } : null };
    var st = $("physStage");
    st.classList.add("rewiring");
    st.querySelectorAll(".pport.bpt").forEach(function (el) {
      var p = parseBp(el.getAttribute("data-n")),
        own = p && portOwner(p.cab, p.srn, p.slot, p.port);
      el.classList.toggle("drop-ok", !!p && (own === null || String(own) === String(no)));
    });
    $("physSelInfo").textContent =
      "RRU Chain " + no + ": clique numa porta livre de placa (verde) para ligar a ponta · Esc ou clique fora para cancelar.";
    drawLinks();
  }
  // solta a RRU Chain numa porta de placa (registra a edição)
  function endRewire(target) {
    if (!rewire) return;
    var el = target && target.closest && target.closest(".pport.bpt.drop-ok"),
      no = rewire.no;
    rewire = null;
    var st = $("physStage");
    st.classList.remove("rewiring");
    st.querySelectorAll(".drop-ok").forEach(function (x) {
      x.classList.remove("drop-ok");
    });
    if (el) {
      var p = parseBp(el.getAttribute("data-n"));
      setChainPos(no, p.cab, p.srn, p.slot, p.port);
      renderPhys(true);
    } else {
      drawLinks();
      applySel();
    }
  }
  function parseBp(n) {
    var m = /^bp:(.*)_(.*)_(.*)_(.*)$/.exec(n || "");
    return m ? { cab: m[1], srn: m[2], slot: m[3], port: m[4] } : null;
  }
  // lista das edições de RRU Chain pendentes (com desfazer)
  function renderChainOps() {
    var box = $("chainOpsBox");
    if (!box) return;
    if (!chainOps.length) {
      box.innerHTML = "";
      return;
    }
    var E = escapeHtml;
    box.innerHTML =
      '<div class="cho-h">Edições de RRU Chain</div>' +
      chainOps
        .map(function (o) {
          var bad = chainOpBad(o);
          if (o.type === "add")
            return (
              '<div class="cho-r"><span class="cho-k new">nova</span> RRU Chain <label>RCN <input class="cho-no' +
              (bad ? " bad" : "") +
              '" data-id="' +
              o.id +
              '" value="' +
              E(o.no) +
              '" size="4"></label> em ' +
              E(chainPosTxt(o)) +
              ' <span class="muted">— ponta livre até criar a RRU</span>' +
              (bad ? ' <span class="tag-warn">' + E(bad) + "</span>" : "") +
              ' <button class="ghost sm" type="button" data-undo="' +
              o.id +
              '">remover</button></div>'
            );
          var c = phys.chains[o.no];
          return (
            '<div class="cho-r"><span class="cho-k mov">mover</span> RRU Chain ' +
            E(o.no) +
            ": " +
            E(c ? chainPosTxt(c) : "?") +
            " → <b>" +
            E(chainPosTxt(o)) +
            '</b> <button class="ghost sm" type="button" data-undo="' +
            o.id +
            '">desfazer</button></div>'
          );
        })
        .join("");
  }
  // descrição de um nó para a dica
  function nodeLabel(id) {
    if (/^CH:/.test(id)) {
      var no = id.slice(3),
        c = chainOf(no),
        us = chainRrus(no);
      return (
        "RRU Chain " +
        no +
        (c ? " (CN" + c.cab + "/SRN" + c.srn + "/SLOT" + c.slot + " porta " + c.port + ")" : "") +
        " · " +
        us
          .map(function (u) {
            return "Pos " + u.pos + " " + (rruEdits[u.k] || u.name);
          })
          .join(" → ")
      );
    }
    var n = pModel.nodes[id];
    if (!n) return id;
    if (n.t === "B") {
      var bd = boards[key(n.cab, n.srn, n.slot)] || {};
      return (bd.mfrType || "Placa") + " CN" + n.cab + "/SRN" + n.srn + "/SLOT" + n.slot;
    }
    if (n.t === "R") return (rruModel(n.u) || n.u.type) + " " + n.u.name;
    if (n.t === "S") return "SECTOR " + n.s.id;
    if (n.t === "E") return "SECTOREQM " + n.e.id;
    return n.c.cellName || "Cell " + n.c.localCellId;
  }
  // destaca o nó clicado e tudo o que depende dele
  function applySel() {
    var st = $("physStage");
    if (!pModel) return;
    var set = physSel ? cascade(physSel) : null,
      chSel = physSel && /^CH:/.test(physSel) ? physSel.slice(3) : null;
    st.querySelectorAll("[data-node]").forEach(function (el) {
      var id = el.getAttribute("data-node");
      el.classList.toggle("sel", !!set && !!set[id]);
      el.classList.toggle("dim", !!set && !set[id]);
      el.classList.toggle(
        "focus",
        id === physSel || (!!chSel && pModel.nodes[id] && pModel.nodes[id].t === "R" && String(pModel.nodes[id].u.chain) === chSel)
      );
    });
    st.querySelectorAll("path.lk, g.plug, text.chlbl").forEach(function (p) {
      if (!p.hasAttribute("data-a")) return;
      var on = !!set && !!set[p.getAttribute("data-a")] && !!set[p.getAttribute("data-b")];
      p.classList.toggle("hl", on);
      p.classList.toggle("dim", !!set && !on);
    });
    if (!set) {
      $("physSelInfo").textContent = "Clique num item para destacar a cascata.";
      return;
    }
    var cnt = { B: 0, R: 0, S: 0, E: 0, C: 0 };
    Object.keys(set).forEach(function (id) {
      var n = pModel.nodes[id];
      if (n) cnt[n.t]++;
    });
    $("physSelInfo").textContent =
      "Selecionado: " +
      nodeLabel(physSel) +
      " → " +
      cnt.B +
      " placa(s), " +
      cnt.R +
      " RRU(s), " +
      cnt.S +
      " sector(s), " +
      cnt.E +
      " SECTOREQM, " +
      cnt.C +
      " célula(s). Clique no fundo ou Esc para limpar.";
  }
  // clique no diagrama: seleciona nó, chip ou porta
  function handlePhysClick(target) {
    if (!pModel) return;
    var chip = target.closest("[data-n]"),
      card = target.closest("[data-node]"),
      id = card ? card.getAttribute("data-node") : null;
    var hit = target.closest && target.closest("path.lkhit, path.lk[data-chain]");
    if (hit) id = "CH:" + hit.getAttribute("data-chain");
    else if (chip) {
      var n = chip.getAttribute("data-n");
      var e = pModel.edges.filter(function (x) {
        return x.pa === n;
      })[0];
      if (e && n.indexOf("bp:") === 0 && e.chain !== undefined) id = "CH:" + e.chain;
      else if (e && (n.indexOf("ra:") === 0 || n.indexOf("ro:") === 0)) id = e.b;
    }
    physSel = id && id !== physSel ? id : null;
    applySel();
  }
  function applyView() {
    $("physStage").style.transform = "translate(" + view.x + "px," + view.y + "px) scale(" + view.s + ")";
    $("zoomPct").textContent = Math.round(view.s * 100) + "%";
    if (rewire) drawRewire();
  }
  // zoom do diagrama mantendo o ponto do mouse parado
  function zoomAt(f, cx, cy) {
    var ns = Math.min(3, Math.max(0.1, view.s * f));
    view.x = cx - ((cx - view.x) * ns) / view.s;
    view.y = cy - ((cy - view.y) * ns) / view.s;
    view.s = ns;
    applyView();
  }
  function zoomCenter(f) {
    var w = $("physWrap");
    zoomAt(f, w.clientWidth / 2, w.clientHeight / 2);
  }
  // enquadra o diagrama inteiro
  function fitAll() {
    var w = $("physWrap"),
      st = $("physStage"),
      sw = st.offsetWidth,
      sh = st.offsetHeight;
    if (!sw || !sh) return;
    var s = Math.min(w.clientWidth / sw, w.clientHeight / sh, 1.5) * 0.97;
    view = { s: s, x: (w.clientWidth - sw * s) / 2, y: (w.clientHeight - sh * s) / 2 };
    applyView();
  }
  // ajusta o diagrama à largura
  function fitWidth() {
    var w = $("physWrap"),
      st = $("physStage"),
      sw = st.offsetWidth;
    if (!sw) return;
    var s = Math.min(w.clientWidth / sw, 1) * 0.98;
    view = { s: s, x: (w.clientWidth - sw * s) / 2, y: 6 };
    applyView();
  }
  // navegação do diagrama: arrastar, roda = zoom, botões −/+/100%/Ajustar/Ver tudo/Tela cheia
  function setupNav() {
    var w = $("physWrap"),
      drag = null;
    w.addEventListener("mousedown", function (e) {
      if (e.button !== 0 || e.target.closest("input,button,textarea,select,.pbtn,.aundo,.pdel,.prst")) return;
      drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y, moved: false };
      w.classList.add("grabbing");
      e.preventDefault();
    });
    window.addEventListener("mousemove", function (e) {
      if (rewire) {
        rewire.mouse = { x: e.clientX, y: e.clientY };
        drawRewire();
      }
      if (antWire) {
        antWire.mouse = { x: e.clientX, y: e.clientY };
        drawAntWire();
      }
      if (!drag) return;
      var dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      if (Math.abs(dx) + Math.abs(dy) > 4) drag.moved = true;
      if (drag.moved) {
        view.x = drag.vx + dx;
        view.y = drag.vy + dy;
        applyView();
      }
    });
    window.addEventListener("mouseup", function (e) {
      if (!drag) return;
      w.classList.remove("grabbing");
      if (!drag.moved) {
        if (antWire) endAntWire(e.target);
        else if (rewire) endRewire(e.target);
        else handlePhysClick(e.target);
      }
      drag = null;
    });
    // Roda: rola para baixo/cima · Shift+roda: lateral · Ctrl+roda (ou pinça do touchpad): zoom
    w.addEventListener(
      "wheel",
      function (e) {
        e.preventDefault();
        var r = w.getBoundingClientRect();
        if (e.ctrlKey || e.metaKey) {
          zoomAt(e.deltaY < 0 ? 1.12 : 1 / 1.12, e.clientX - r.left, e.clientY - r.top);
          return;
        }
        var k = e.deltaMode === 1 ? 30 : 1;
        if (e.shiftKey) view.x -= (e.deltaX || e.deltaY) * k;
        else {
          view.x -= e.deltaX * k;
          view.y -= e.deltaY * k;
        }
        applyView();
      },
      { passive: false }
    );
    $("zoomIn").addEventListener("click", function () {
      zoomCenter(1.2);
    });
    $("zoomOut").addEventListener("click", function () {
      zoomCenter(1 / 1.2);
    });
    $("zoom100").addEventListener("click", function () {
      var wv = $("physWrap");
      zoomAt(1 / view.s, wv.clientWidth / 2, wv.clientHeight / 2);
    });
    $("zoomFit").addEventListener("click", fitAll);
    $("zoomWidth").addEventListener("click", fitWidth);
    // ⟳ Atualizar do MAE: relê o site inteiro (Rodada 1 + Rodada 2 pela aba 1) e redesenha a Conexão física.
    // As edições pendentes da aba são descartadas (depois de executar, o site já está com elas).
    $("physRefresh").addEventListener("click", async function () {
      var btn = this,
        stx = $("physRefreshSt"),
        M = window.MAE;
      var ne = (($("neLbl") && $("neLbl").textContent) || "").split("·")[0].trim();
      if (!M || !M.loadSite) {
        stx.textContent = "Painel do MAE não carregado.";
        return;
      }
      var s0 = M.state();
      if (!s0.online || !s0.logged) {
        stx.textContent = "Conecte no MAE (aba Entrada → Executar no MAE).";
        return;
      }
      if (s0.busy) {
        stx.textContent = window.MAE.busyText();
        return;
      }
      if (!ne || /^—|^-$/.test(ne)) {
        stx.textContent = "Nenhum site carregado: leia o site na aba Entrada primeiro.";
        return;
      }
      var pend =
        Object.keys(rruEdits).length +
        chainOps.length +
        antOps.length +
        newObjs.length +
        Object.keys(rmvSet).length +
        Object.keys(rstSet).length;
      if (
        pend &&
        !confirm(
          "Atualizar " +
            ne +
            " do MAE?\n\nAs " +
            pend +
            " edição(ões) pendentes desta aba (portas, chains, nomes, lixeira) serão descartadas."
        )
      )
        return;
      btn.disabled = true;
      var t0 = Date.now();
      stx.textContent = "lendo " + ne + " no MAE (Rodada 1 + Rodada 2)…";
      try {
        var r = await M.loadSite(ne, true);
        if (!r || !r.ok) throw new Error((r && r.error) || "falha na leitura");
        rruEdits = {};
        newObjs = [];
        undoReset();
        chainOps = [];
        antOps = [];
        rmvSet = {};
        rstSet = {};
        applyAntOps();
        physDirty = false;
        renderPhys(true);
        renderConsolidated();
        stx.textContent =
          "✔ atualizado às " +
          new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }) +
          " (" +
          Math.round((Date.now() - t0) / 1000) +
          " s)";
      } catch (e) {
        stx.textContent = "✖ " + e.message;
      } finally {
        btn.disabled = false;
      }
    });
    $("zoomFull").addEventListener("click", function () {
      var sec = $("physSec");
      if (document.fullscreenElement) document.exitFullscreen();
      else if (sec.requestFullscreen) sec.requestFullscreen();
    });
    document.addEventListener("fullscreenchange", function () {
      $("zoomFull").textContent = document.fullscreenElement ? "Sair da tela cheia" : "Tela cheia";
      setTimeout(fitAll, 120);
    });
    document.addEventListener("keydown", function (e) {
      if (antWire && (e.key === "Delete" || e.key === "Backspace") && !/INPUT|TEXTAREA|SELECT/.test((e.target && e.target.tagName) || "")) {
        e.preventDefault();
        removeAntWire();
        return;
      }
      if (e.key !== "Escape") return;
      if (antWire) {
        stopAntWire();
        applySel();
        return;
      }
      if (rewire) {
        endRewire(null);
        return;
      }
      if (physSel) {
        physSel = null;
        applySel();
      }
    });
    $("physStage").addEventListener("click", function (e) {
      // + no pé da coluna, ✎ e ✕ dos cartões novos
      var nb = e.target.closest("[data-newadd],[data-nedit],[data-nundo]");
      if (nb && phys && !rewire && !antWire) {
        e.stopPropagation();
        if (nb.hasAttribute("data-newadd")) newPop(nb.getAttribute("data-newadd"), null, nb);
        else if (nb.hasAttribute("data-nedit")) {
          var no = newById(+nb.getAttribute("data-nedit"));
          if (no) newPop(no.t, no, nb);
        } else newRemove(+nb.getAttribute("data-nundo"));
        return;
      }
      var tb = e.target.closest(".prst");
      if (tb && phys && !rewire && !antWire) {
        e.stopPropagation();
        rstMenu(tb);
        return;
      }
      var rb = e.target.closest(".pdel");
      if (rb && phys && !rewire && !antWire) {
        e.stopPropagation();
        var rk = rb.getAttribute("data-rmv");
        if (rmvSet[rk]) delete rmvSet[rk];
        else rmvSet[rk] = 1;
        renderPhys(true);
        return;
      }
      var ux = e.target.closest(".aundo");
      if (ux && phys) {
        e.stopPropagation();
        if (antWire) stopAntWire();
        undoAntOp(+ux.getAttribute("data-antundo"));
        return;
      }
      var b = e.target.closest(".pbtn");
      if (!b || !phys) return;
      e.stopPropagation();
      if (rewire) {
        endRewire(b);
        return;
      }
      if (antWire) {
        if (b.closest(".adrop")) endAntWire(b);
        else {
          stopAntWire();
          applySel();
        }
        return;
      }
      var act = b.getAttribute("data-act");
      if (AW_SRC[act]) {
        if (physSel) {
          physSel = null;
          applySel();
        }
        var d = b.dataset,
          w = { mode: act };
        if (d.sec !== undefined) w.sec = d.sec;
        if (d.eq !== undefined) w.eq = d.eq;
        if (d.k !== undefined) w.port = { k: d.k, ch: d.ch };
        startAntWire(w, e);
        return;
      }
      var p = parseBp((b.closest("[data-n]") || {}).getAttribute ? b.closest("[data-n]").getAttribute("data-n") : "");
      if (b.getAttribute("data-act") === "add" && p) {
        addChain(p.cab, p.srn, p.slot, p.port);
        renderPhys(true);
      } else if (b.getAttribute("data-act") === "unplug") startRewire(b.getAttribute("data-ch"), e);
    });
    $("chainOpsBox").addEventListener("click", function (e) {
      var u = e.target.closest("[data-undo]");
      if (!u) return;
      var id = +u.getAttribute("data-undo");
      chainOps = chainOps.filter(function (o) {
        return o.id !== id;
      });
      renderPhys(true);
    });
    $("chainOpsBox").addEventListener("change", function (e) {
      var inp = e.target.closest("input.cho-no");
      if (!inp) return;
      var op = chainOps.filter(function (o) {
        return o.id === +inp.getAttribute("data-id");
      })[0];
      if (op) {
        op.no = inp.value.trim();
        renderPhys(true);
      }
    });
    $("antRemove").addEventListener("click", removeAntWire);
    $("rmvOpsBox").addEventListener("click", function (e) {
      var ru = e.target.closest("[data-rstundo]");
      if (ru) {
        delete rstSet[ru.getAttribute("data-rstundo")];
        renderPhys(true);
        return;
      }
      var u = e.target.closest("[data-rmvundo]");
      if (!u) return;
      delete rmvSet[u.getAttribute("data-rmvundo")];
      renderPhys(true);
    });
    $("antOpsBox").addEventListener("click", function (e) {
      var u = e.target.closest("[data-antundo]");
      if (!u) return;
      var id = +u.getAttribute("data-antundo");
      antOps = antOps.filter(function (o) {
        return o.id !== id;
      });
      applyAntOps();
      renderPhys(true);
      renderConsolidated();
    });
    $("copyMod").addEventListener("click", function (e) {
      copyText(modCmds().join("\n"), e.target);
    });
    $("resetEdits").addEventListener("click", function () {
      rruEdits = {};
      newObjs = [];
      chainOps = [];
      antOps = [];
      rmvSet = {};
      rstSet = {};
      applyAntOps();
      renderPhys(true);
      renderConsolidated();
    });
    $("ptFilter").addEventListener("input", renderPhysTable);
    $("ptExport").addEventListener("click", exportPhysCsv);
    $("ptClear").addEventListener("click", function () {
      xtReset("pt", true);
      $("ptFilter").value = "";
      renderPhysTable();
    });
  }
  var PT_COLS = [
    "Placa",
    "Modelo placa",
    "Porta",
    "Protocolo",
    "Chain",
    "RRU (posição)",
    "Modelo RRU",
    "RRU type",
    "RRU Name",
    "Working Mode",
    "RX/TX",
    "Sector",
    "Banda (setor)",
    "Portas SECTOR",
    "TX (MHz)",
    "Sector Eq.",
    "Portas SECEQ",
    "Local Cell ID",
    "Cell Name",
    "Tecnologia",
    "Frequency band",
    "Downlink EARFCN",
    "Uplink bandwidth"
  ];
  // linhas da tabela da Conexão física (uma por RRU com porta, chain, setor e células)
  function physRows() {
    if (!pModel) return [];
    var M = pModel,
      out = [];
    M.order.R.forEach(function (rid) {
      if (M.nodes[rid].isNew) return; // a tabela mostra o site como está; os objetos novos só no diagrama
      var u = M.nodes[rid].u,
        ch = chainOf(u.chain),
        bd = ch ? boards[key(ch.cab, ch.srn, ch.slot)] || {} : {};
      var name = rruEdits[u.k] !== undefined ? rruEdits[u.k] : u.name;
      var base = {
        _b: ch ? rkey(ch.cab, ch.srn, ch.slot) : "",
        _r: u.k,
        "Placa": ch ? "CN" + ch.cab + "/SRN" + ch.srn + "/SLOT" + ch.slot : "",
        "Modelo placa": bd.mfrType || bd.configType || "",
        "Porta": ch ? ch.port : "",
        "Protocolo": ch ? (ch.proto === "eCPRI" ? "eCPRI" : "CPRI") : "",
        "Chain": u.chain,
        "RRU (posição)": "CN" + u.cab + "/SRN" + u.srn + "/SLOT" + u.slot,
        "Modelo RRU": rruModel(u),
        "RRU type": u.type,
        "RRU Name": name,
        "Working Mode": u.mode,
        "RX/TX": u.rx + "/" + u.tx
      };
      var down = M.fwd[rid].filter(function (x) {
        return (M.nodes[x].t === "S" || M.nodes[x].t === "E") && !M.nodes[x].isNew;
      });
      if (!down.length) {
        out.push(base);
        return;
      }
      down.forEach(function (sid) {
        var sn = M.nodes[sid],
          r1 = Object.assign({}, base),
          eList;
        if (sn.t === "S") {
          r1["Sector"] = sn.s.id;
          r1["Banda (setor)"] = bandFromSector(sn.s);
          r1["Portas SECTOR"] = sn.s.ants
            .filter(function (a) {
              return a.k === u.k;
            })
            .map(function (a) {
              return a.ch;
            })
            .join(", ");
          r1["TX (MHz)"] = freqTxt(sn.s.tx);
          eList = M.fwd[sid].filter(function (x) {
            return !M.nodes[x].isNew;
          });
        } else eList = [sid];
        if (!eList.length) {
          out.push(r1);
          return;
        }
        eList.forEach(function (eid) {
          var e = M.nodes[eid].e,
            r2 = Object.assign({}, r1);
          r2["Sector Eq."] = e.id;
          r2["Portas SECEQ"] = e.ants
            .filter(function (a) {
              return a.k === u.k;
            })
            .map(function (a) {
              return a.ch;
            })
            .join(", ");
          var cl = M.fwd[eid].filter(function (x) {
            return !M.nodes[x].isNew;
          });
          if (!cl.length) {
            out.push(r2);
            return;
          }
          cl.forEach(function (cid) {
            var c = M.nodes[cid].c,
              r3 = Object.assign({}, r2);
            r3["Local Cell ID"] = c.localCellId;
            r3["Cell Name"] = c.cellName;
            r3["Tecnologia"] = cellTech(c);
            r3["Frequency band"] = bandText(c);
            r3["Downlink EARFCN"] = c.dlEarfcn;
            r3["Uplink bandwidth"] = c.ulBandwidth;
            out.push(r3);
          });
        });
      });
    });
    return out;
  }
  function ptText(r, h) {
    var v = r[h];
    return v === undefined || v === null ? "" : String(v);
  }
  // tabela da Conexão física (abaixo do diagrama) com pesquisa
  function renderPhysTable() {
    var all = physRows(),
      q = $("ptFilter").value.trim().toLowerCase();
    if (!all.length) {
      $("ptWrap").innerHTML = '<p class="empty-note">Sem dados de conexão física.</p>';
      $("ptCount").textContent = "";
      return;
    }
    var base = all.filter(function (r) {
      return (
        !q ||
        PT_COLS.map(function (h) {
          return r[h] || "";
        })
          .join(" ")
          .toLowerCase()
          .indexOf(q) !== -1
      );
    });
    var rows = xtApply("pt", base, ptText);
    $("ptCount").textContent = rows.length + " de " + all.length + " linha(s)" + xtSummary("pt");
    if (!rows.length) {
      $("ptWrap").innerHTML = '<p class="empty-note">Nenhuma linha corresponde ao filtro — use "Limpar filtros".</p>';
      return;
    }
    var prev = null;
    renderGrid(
      $("ptWrap"),
      "pt",
      PT_COLS,
      rows,
      function (r, h) {
        if (h === "Placa" && r[h]) return { html: '<span class="bb-badge">' + escapeHtml(r[h]) + "</span>" };
        if (h === "Portas SECEQ" && r["Portas SECTOR"] !== undefined && r[h] !== undefined && r[h] !== r["Portas SECTOR"])
          return { html: '<span class="tag-warn">⚠ ' + escapeHtml(r[h]) + "</span>" };
        return r[h];
      },
      function (r, i) {
        var cls = "bb";
        if (i > 0 && r._r !== prev) cls += " grp-start";
        prev = r._r;
        return ' class="' + cls + '" style="--bbc:' + physColorForBoardKey(r._b) + '"';
      },
      function (r) {
        return (
          "pt|" +
          r._r +
          "|" +
          (r["Sector"] || "") +
          "|" +
          (r["Sector Eq."] || "") +
          "|" +
          (r["Tecnologia"] || "") +
          ":" +
          (r["Local Cell ID"] || "")
        );
      },
      renderPhysTable,
      { baseRows: base, getText: ptText }
    );
  }
  // exporta a tabela da Conexão física em CSV
  function exportPhysCsv() {
    var rows = physRows();
    if (!rows.length) return;
    var cols = xtCols("pt", PT_COLS);
    var lines = [cols.join(SEP)].concat(
      rows.map(function (r) {
        return cols
          .map(function (h) {
            return csvEscape(r[h]);
          })
          .join(SEP);
      })
    );
    var blob = new Blob(["\uFEFF" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "conexao-fisica.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }
  window.addEventListener("resize", function () {
    requestAnimationFrame(drawLinks);
  });
  setupNav();
  var physNeedFit = false;
  window.PL_TOOL.onShowPhys = function () {
    if (!pModel) return;
    drawLinks();
    if (physNeedFit && $("physStage").offsetWidth) {
      fitWidth();
      physNeedFit = false;
    }
    applySel();
  };
  window.PL_TOOL.hasPhys = function () {
    return !!pModel;
  };
  window.PL_TOOL.getRru = function () {
    var o = JSON.parse(JSON.stringify(rruEdits));
    if (chainOps.length) o.__chains = JSON.parse(JSON.stringify(chainOps));
    if (Object.keys(rmvSet).length) o.__rmv = Object.keys(rmvSet);
    if (Object.keys(rstSet).length) o.__rst = JSON.parse(JSON.stringify(rstSet));
    if (newObjs.length) o.__new = JSON.parse(JSON.stringify(newObjs));
    if (antOps.length)
      o.__ants = antOps.map(function (x) {
        return { id: x.id, kind: x.kind, sec: x.sec, eq: x.eq, from: x.from, to: x.to };
      });
    return o;
  };
  window.PL_TOOL.setRru = function (o) {
    o = Object.assign({}, o || {});
    chainOps = Array.isArray(o.__chains) ? o.__chains : [];
    delete o.__chains;
    antOps = Array.isArray(o.__ants) ? o.__ants : [];
    delete o.__ants;
    rmvSet = {};
    (Array.isArray(o.__rmv) ? o.__rmv : []).forEach(function (k) {
      rmvSet[k] = 1;
    });
    delete o.__rmv;
    rstSet = o.__rst && typeof o.__rst === "object" ? o.__rst : {};
    delete o.__rst;
    newObjs = Array.isArray(o.__new) ? o.__new : [];
    undoReset();
    delete o.__new;
    newSeq = newObjs.reduce(function (m, x) {
      return Math.max(m, +x.id || 0);
    }, 0);
    antOpSeq = antOps.reduce(function (m, x) {
      return Math.max(m, +x.id || 0);
    }, 0);
    applyAntOps();
    chainOpSeq = chainOps.reduce(function (m, x) {
      return Math.max(m, +x.id || 0);
    }, 0);
    rruEdits = o;
    physDirty = true;
    renderConsolidated();
  };
  window.PL_TOOL.cellIds = function () {
    var cl = sortedCells();
    return {
      lte: cl
        .filter(function (c) {
          return cellTech(c) === "LTE";
        })
        .map(function (c) {
          return c.localCellId;
        }),
      nb: cl
        .filter(function (c) {
          return cellTech(c) === "NB-IoT";
        })
        .map(function (c) {
          return c.localCellId;
        }),
      nr: cl
        .filter(function (c) {
          return cellTech(c) === "NR";
        })
        .map(function (c) {
          return c.localCellId;
        })
    };
  };
  window.PL_TOOL.cellCount = function () {
    return Object.keys(cells).length;
  };
  window.PL_TOOL.exportData = function () {
    return {
      cells: sortedCells().map(function (c) {
        var b = bandInfo(c) || {};
        return {
          tech: cellTech(c),
          localCellId: c.localCellId,
          cellName: c.cellName || "",
          band: b.num || "",
          freq: b.freq || "",
          dlArfcn: c.dlEarfcn || "",
          ulArfcn: c.ulUarfcn || "",
          ulBandwidth: c.ulBandwidth || "",
          dlBandwidth: c.dlBandwidth || "",
          pci: c.pci || "",
          prach: c.rsi || "",
          cellId: c.cellId || "",
          adminState: c.adminState || ""
        };
      }),
      boards: sortedBoards().map(function (b) {
        return {
          cab: b.cab,
          srn: b.srn,
          slot: b.slot,
          position: pos(b),
          module: b.mfrType || b.configType || "",
          partNumber: b.mfrType || "",
          serialNumber: b.serialNumber || "",
          description: b.description || ""
        };
      })
    };
  };
  // ================= EXPORT PARA A ABA POTÊNCIA =================
  // usado pela aba RanSharing (js/rs_4g.js): células com Sector Equipment/baseband + setores, Sector Equipment e RRUs
  window.PL_TOOL.rsModel = function () {
    var P = phys || { sectors: {}, secEqs: {}, rrus: {} };
    return JSON.parse(
      JSON.stringify({
        cells: sortedCells().map(function (c) {
          var b = bandInfo(c) || {};
          return {
            id: String(c.localCellId),
            tech: cellTech(c),
            name: c.cellName || "",
            band: b.num || "",
            freq: b.freq || "",
            dl: c.dlEarfcn || "",
            dlbw: c.dlBandwidth || "",
            ulbw: c.ulBandwidth || "",
            pci: c.pci || "",
            rsi: c.rsi || "",
            txrx: c.txrx || "",
            secs: (c.sectorEqms || []).filter(function (x) {
              return x !== undefined && x !== null && x !== "";
            }),
            links: (c.links || []).map(function (l) {
              return { src: l.src, sec: l.sec, bb: l.bb };
            })
          };
        }),
        sectors: P.sectors || {},
        secEqs: P.secEqs || {},
        rrus: P.rrus || {}
      })
    );
  };
  window.PL_TOOL.parseTitled = function (text, title) {
    return parseTitledTables(normalize(text).split(/\r?\n/), title);
  };
  window.PL_TOOL.powerModel = function () {
    var P = phys || { secEqs: {}, rrus: {} };
    // portas TX das antenas dos SECTOREQM
    function txAnts(seIds) {
      var out = [],
        seen = {};
      seIds.forEach(function (se) {
        var e = P.secEqs[se];
        if (!e) return;
        e.ants.forEach(function (a) {
          if (a.mode && /RX/i.test(a.mode) && !/TX/i.test(a.mode)) return; // porta só RX não conta potência
          var k = a.k + "#" + a.ch;
          if (seen[k]) return;
          seen[k] = 1;
          out.push({ k: a.k, ch: a.ch });
        });
      });
      return out;
    }
    function ports(txrx) {
      var m = /(\d+)\s*T\s*\d*\s*R?/i.exec(String(txrx || ""));
      return m ? +m[1] : null;
    }
    var rrus = {};
    // dados de uma RRU para o modelo de potência (modelo, potência, portas, chain)
    function rruInfo(k) {
      if (rrus[k]) return rrus[k];
      var u = P.rrus[k],
        b = boards[k] || {},
        pp = k.split("_");
      rrus[k] = {
        k: k,
        cab: u ? u.cab : pp[0],
        srn: u ? u.srn : pp[1],
        slot: u ? u.slot : pp[2],
        type: u ? u.type || "" : "",
        tx: u ? u.tx || "" : "",
        name: u ? u.name || "" : "",
        model: b.mfrType || "",
        desc: b.description || "",
        hasMfr: !!(b.mfrType || b.description)
      };
      return rrus[k];
    }
    var out = { cells: [], umts: [], nr: [], rrus: rrus };
    sortedCells().forEach(function (c) {
      var t = cellTech(c);
      // NR só entra na lista nr (id + RRUs): a aba Potência avisa quando ela divide a AAU com o LTE
      if (t === "NR") {
        var nk = [];
        txAnts(c.sectorEqms || []).forEach(function (a) {
          if (nk.indexOf(a.k) === -1) nk.push(a.k);
        });
        var hws = nk.map(function (k) {
          var had = !!rrus[k],
            u = rruInfo(k);
          if (!had) delete rrus[k]; // a lista rrus continua só com as RRUs de LTE/3G
          return u;
        });
        out.nr.push({
          id: String(c.localCellId),
          name: c.cellName || "",
          rrus: nk,
          hw: hws,
          trp: c.trpId != null ? String(c.trpId) : "",
          band: c.band || "",
          dl: c.dlEarfcn || "",
          bwRaw: c.dlBandwidth || "",
          txrx: c.trxMode || ""
        });
        return;
      }
      var bi = bandInfo(c) || {};
      var secs = c.sectorEqms.slice(),
        ants = txAnts(secs);
      var ks = [];
      ants.forEach(function (a) {
        if (ks.indexOf(a.k) === -1) ks.push(a.k);
      });
      ks.forEach(rruInfo);
      var o = {
        id: String(c.localCellId),
        name: c.cellName || "",
        tech: t,
        band: bi.num || "",
        freq: bi.freq || "",
        bwRaw: c.dlBandwidth || "",
        txrx: c.txrx || "",
        ports: ports(c.txrx),
        secs: secs,
        ants: ants,
        rrus: ks,
        dl: c.dlEarfcn || "",
        crs: c.crsPort || ""
      };
      if (t === "UMTS") {
        o.locMp = c.locMaxPower || "";
        o.mp = {};
        c.links.forEach(function (l) {
          if (l.src === "ULSEC" && l.sec !== undefined) o.mp[String(l.sec)] = l.maxPower;
        });
        o.bb = [];
        c.links.forEach(function (l) {
          if (l.src === "ULOCELL" && l.bb != null && l.bb !== "" && o.bb.indexOf(String(l.bb)) < 0) o.bb.push(String(l.bb));
        }); // UL baseband (aba RanSharing · criar célula)
        o.ul = c.ulUarfcn || "";
        o.dlbb = c.dlBbId != null ? String(c.dlBbId) : "";
        out.umts.push(o);
      } else out.cells.push(o);
    });
    out.hasR2 = Object.keys(boards).some(function (k) {
      return boards[k].mfrType || boards[k].description;
    });
    // basebands e placas (aba RanSharing · criar célula 3G: baseband nova, UBBP, demodulação)
    out.bbs = [];
    out.bbps = [];
    Object.keys(boards).forEach(function (k) {
      var b = boards[k];
      (b.basebandList || []).forEach(function (x) {
        out.bbs.push({ id: String(x.id), type: x.type || "", cab: b.cab, srn: b.srn, slot: b.slot, demod: bbDemod[x.id] || 0 });
      });
      if (/BBP/i.test(b.configType || b.mfrType || ""))
        out.bbps.push({
          cab: b.cab,
          srn: b.srn,
          slot: b.slot,
          type: b.configType || "",
          model: b.mfrType || "",
          std: b.bbpWorkStandard || ""
        });
    });
    out.hasPhys = !!phys && Object.keys(P.secEqs).length > 0;
    return out;
  };
  // ================= DIMENSIONAMENTO BBP (planilha "dimensionamento bbp") =================
  // dados numa linha só, de propósito (não formatar)
  // prettier-ignore
  var BBP_SPECS = [{"type": "LBBP", "code": "WD22LBBPD2", "name": "LBBPd2", "note": "Em modo LM somente cell com BW10M", "bbu": "BBU3900", "info": "LTE Baseband Processing Unit D  (3 cell 4T4R)", "rat": "LTE FDD /LTE NB-IoT /LTE TDD /LM co-BBP", "bom": "WD2DLBBPD200", "v": [6, 3, "4T4R", null, null, null, "3 LTE + 3 IoT", null, null, null, null, null, null, null, null, null, null, null]}, {"type": "UBBP", "code": null, "name": "UBBPd1", "note": null, "bbu": "BBU3900, BBU3910, BBU5900, BBU5900A", "info": null, "rat": "GSM /UMTS /GU co-BBP", "bom": "WD2DUBBPD100", "v": [null, null, null, null, 6, 24, null, null, null, null, "12 CARRIER + 6 UMTS", null, null, null, null, null, null, null]}, {"type": "UBBP", "code": null, "name": "UBBPd2", "note": null, "bbu": "BBU3900, BBU3910, BBU5900, BBU5900A", "info": null, "rat": "GSM /UMTS /GU co-BBP", "bom": "WD2DUBBPD200", "v": [null, null, null, null, 6, 24, null, null, null, null, "12 CARRIER + 6 UMTS", null, null, null, null, null, null, null]}, {"type": "UBBP", "code": null, "name": "UBBPd3", "note": null, "bbu": "BBU3900, BBU3910, BBU5900, BBU5900A", "info": null, "rat": "GSM /UMTS /LTE FDD /LTE NB-IoT /GU co-BBP /GL co-BBP /LM co-BBP", "bom": "WD2DUBBPD300", "v": [6, 3, "4T4R", null, 6, 24, "3 LTE + 3 IoT", null, null, "12 CARRIER + 3 LTE", "12 CARRIER + 6 UMTS", null, null, null, null, null, null, null]}, {"type": "UBBP", "code": "WD22UBBPd4", "name": "UBBPd4", "note": "Em modo LM somente cell com BW10M", "bbu": "BBU3900, BBU3910, BBU5900, BBU5900A", "info": "Baseband Processing and Interface Unit", "rat": "GSM /UMTS /LTE FDD /LTE NB-IoT /LTE TDD /GU co-BBP /GL co-BBP /LM co-BBP", "bom": "WD2DUBBPD400", "v": [6, 3, "4T4R", 6, 6, 24, "3 LTE + 3 IoT", null, null, "12 CARRIER + 3 LTE", "12 CARRIER + 6 UMTS", null, null, null, null, null, null, null]}, {"type": "UBBP", "code": "WD26UBBPd5", "name": "UBBPd5", "note": null, "bbu": "BBU3900, BBU3910, BBU5900, BBU5900A", "info": "Baseband Processing and Interface Unit", "rat": "GSM /UMTS /LTE FDD /LTE NB-IoT /GU co-BBP /GL co-BBP /LM co-BBP", "bom": "WD2DUBBPD500", "v": [6, 6, "4T4R", null, 6, 36, "3 LTE + 3 IoT", null, null, "18 CARRIER + 3 LTE", "18 CARRIER + 6 UMTS", null, null, null, null, null, null, null]}, {"type": "UBBP", "code": "WD22UBBPd6", "name": "UBBPd6", "note": null, "bbu": "BBU3900, BBU3910, BBU5900, BBU5900A", "info": "Baseband Processing and Interface Unit", "rat": "GSM /UMTS /LTE FDD /LTE NB-IoT /LTE TDD /GU co-BBP /GL co-BBP /UL co-BBP /LM co-BBP /UM co-BBP /LT co-BBP /GUL co-BBP /ULM co-BBP /LTM co-BBP", "bom": "WD2DUBBPD600", "v": [9, 6, "4T4R", null, 12, 48, "3 LTE + 3 IoT", "6 UMTS + 6 IoT", "3 LTE + 6 UMTS", "24 CARRIER + 3 LTE", "24 CARRIER + 6 UMTS", "6 UMTS + 3 LTE + 3IoT", "12 CARRIER + 6 UMTS + 3 LTE", null, null, null, null, null]}, {"type": "UBBP", "code": null, "name": "UBBPd9", "note": null, "bbu": "BBU3900, BBU3910, BBU5900, BBU5900A", "info": null, "rat": "LTE TDD", "bom": "WD2DUBBPD900", "v": [null, null, null, 3, null, null, null, null, null, null, null, null, null, null, null, null, null, null]}, {"type": "UBBP", "code": "WD22UBBPe2", "name": "UBBPe2", "note": null, "bbu": "BBU3900, BBU3910, BBU5900, BBU5900A", "info": "Baseband Processing and Interface Unit", "rat": "UMTS /LTE FDD /LTE NB-IoT /LM co-BBP", "bom": "WD2DUBBPE200", "v": [9, 3, "4T4R", null, 6, null, "3 LTE + 6 IoT", null, null, null, null, null, null, null, null, null, null, null]}, {"type": "UBBP", "code": "WD22UBBPe4", "name": "UBBPe4", "note": null, "bbu": "BBU3900, BBU3910, BBU5900, BBU5900A", "info": "Baseband Processing and Interface Unit", "rat": "UMTS /LTE FDD /LTE NB-IoT /LTE TDD /UL co-BBP /LM co-BBP /UM co-BBP /LT co-BBP /ULM co-BBP /TM co-BBP /LTM co-BBP", "bom": "WD2DUBBPE400", "v": [12, 6, "4T4R", null, 12, null, "6 LTE + 6 IoT", "6 UMTS + 6 IoT", "3 LTE + 6 UMTS", null, null, "6 UMTS + 3 LTE + 3IoT", null, null, null, null, null, null]}, {"type": "UBBP", "code": "WD23UBBPex2", "name": "UBBPex2", "note": null, "bbu": "BBU3910, BBU5900, BBU5900A", "info": "Baseband Processing and Interface Unit ex2", "rat": "LTE FDD", "bom": "WD2DUBBPEX20", "v": [null, 2, "4T4R", null, null, null, null, null, null, null, null, null, null, null, null, null, 2, null]}, {"type": "UBBP-W", "code": "WD22UBBPfw1", "name": "UBBPfw1", "note": null, "bbu": "BBU5900", "info": "Baseband Processing and Interface Unit", "rat": "LTE TDD /NR TDD", "bom": "WD2DUBBPFW10", "v": [null, null, "4T4R", null, null, null, null, null, null, null, null, null, null, null, null, 3, null, 3]}, {"type": "UBBP", "code": "WD23UBBPg1", "name": "UBBPg1", "note": null, "bbu": "BBU3900, BBU3910, BBU5900, BBU5900A", "info": "Universal Baseband Processing Unit g1", "rat": "UMTS /LTE FDD /LTE NB-IoT /LTE TDD /NR FDD /UL co-BBP /LM co-BBP /UM co-BBP /LT co-BBP /ULM co-BBP /TM co-BBP /LTM co-BBP", "bom": "WD2DUBBPG100", "v": [9, 6, "4T4R", null, 12, null, "6 LTE + 9 IoT", "6 UMTS + 9 IoT", "3 LTE + 6 UMTS", null, null, "6 UMTS + 3 LTE + 3 IoT", null, null, null, null, null, null]}, {"type": "UBBP", "code": "WD22UBBPg1a", "name": "UBBPg1a", "note": null, "bbu": "BBU3900, BBU3910, BBU5900, BBU5900A", "info": "Universal Baseband Processing Unit g1a", "rat": "UMTS /LTE FDD /LTE NB-IoT /LTE TDD /NR FDD /UL co-BBP /LM co-BBP /UM co-BBP /ULM co-BBP /LT co-BBP /TM co-BBP /LTM co-BBP /LN (FDD) co-BBP /LMN (FDD) co-BBP", "bom": "WD2DUBBPG1A0", "v": [9, 6, "4T4R", null, 12, null, "6 LTE + 9 IoT", "6 UMTS + 9 IoT", "3 LTE + 6 UMTS", null, null, "6 UMTS + 3 LTE + 3 IoT", null, null, null, null, null, null]}, {"type": "UBBP", "code": "WD22UBBPg2", "name": "UBBPg2", "note": null, "bbu": "BBU3910, BBU5900, BBU5900A", "info": "Universal Baseband Processing Unit g2", "rat": "UMTS /LTE FDD /LTE NB-IoT /LTE TDD /NR FDD /UL co-BBP /UM co-BBP /LM co-BBP /LT co-BBP /TM co-BBP /ULM co-BBP /LTM co-BBP /LN (FDD) co-BBP /LMN (FDD) co-BBP", "bom": "WD2DUBBPG200", "v": [15, 12, "4T4R", null, 12, null, "12 LTE + 9 IoT", "6 UMTS + 18 IoT", "6 LTE + 6 UMTS", null, null, "6 UMTS + 6 LTE + 6 IoT", null, null, null, null, null, null]}, {"type": "UBBP", "code": "WD22UBBPg2a", "name": "UBBPg2a", "note": "Necessita de licença específica.", "bbu": "BBU3910, BBU5900, BBU5900A", "info": "Universal Baseband Processing Unit g2a", "rat": "UMTS /LTE FDD /LTE TDD /LTE NB-IoT /NR TDD /NR FDD /UL co-BBP /UM co-BBP /LM co-BBP /LT co-BBP /TM co-BBP /ULM co-BBP /LTM co-BBP /LN (FDD) co-BBP /LMN (FDD) co-BBP /TN (FDD) co-BBP /TN (TDD) co-BBP /LN (TDD) co-BBP /LMN (TDD) co-BBP", "bom": "WD2DUBBPG2A0", "v": [15, 12, "4T4R", null, 12, null, "12 LTE + 9 IoT", "6 UMTS + 18 IoT", "6 LTE + 6 UMTS", null, null, "6 UMTS + 6 LTE + 6 IoT", null, "6 LTE + 3 NR", "6 LTE + 6 Iot + 3 NR", 3, 3, 3]}, {"type": "UBBP", "code": "WD22UBBPg3", "name": "UBBPg3", "note": null, "bbu": "BBU5900, BBU5900A", "info": "Universal Baseband Processing Unit g3", "rat": "UMTS /LTE FDD /LTE TDD /LTE NB-IoT /NR TDD /NR FDD /UL co-BBP /UM co-BBP /LM co-BBP /LT co-BBP /TM co-BBP /ULM co-BBP /LTM co-BBP /TN co-BBP /TN (TDD) co-BBP /LN (FDD) co-BBP /LMN (FDD) co-BBP /LN (TDD) co-BBP /LMN (TDD) co-BBP /LN (FDD) N (TDD) co-BBP /LMN (FDD) N (TDD) co-BBP /N (FDD) N (TDD) co-BBP", "bom": "WD2DUBBPG300", "v": [27, 24, "4T4R", null, 12, null, "24 LTE + 9 IoT", "12 UMTS + 36 IoT", "12 LTE + 12 UMTS", null, null, "12 UMTS + 12 LTE + 9 IoT", null, "12 LTE + 3 NR", "12 LTE +  9 Iot + 3 NR", 3, 6, 3]}, {"type": "UBBP", "code": "WD22UBBPg3b", "name": "UBBPg3b", "note": null, "bbu": "BBU5900, BBU5900A", "info": "Universal Baseband Processing Unit g3b", "rat": "UMTS /LTE FDD /LTE TDD /LTE NB-IoT /NR TDD /NR FDD /UL co-BBP /UM co-BBP /LM co-BBP /LT co-BBP /TM co-BBP /ULM co-BBP /LTM co-BBP /TN (TDD) co-BBP /LN (TDD) co-BBP /LMN (TDD) co-BBP /LN (FDD) co-BBP /LMN (FDD) co-BBP /TN (FDD) co-BBP /LN (TDD) co-BBP /LMN (TDD) co-BBP", "bom": "WD2DUBBPG3B0", "v": [45, 12, "4T4R", null, 12, null, "12 LTE + 9 IoT", "6 UMTS + 18 IoT", "9 LTE + 6 UMTS", null, null, "6 UMTS + 9 LTE + 6 IoT", null, "6 LTE + 3 NR", "6 LTE + 6 Iot + 3 NR", 3, 3, 3]}, {"type": "WBBP", "code": "QWL1WBBPD2", "name": "WBBPD2", "note": null, "bbu": "BBU3900", "info": "WCDMA Baseband Process Unit D", "rat": "UMTS", "bom": "QWMDWBBPD200", "v": [null, null, null, null, 6, null, null, null, null, null, null, null, null, null, null, null, null, null]}, {"type": "WBBP", "code": "QWL1WBBPF4", "name": "WBBPF4", "note": null, "bbu": "BBU3900", "info": "Baseband Processing Unit (CE:UL512/DL768)", "rat": "UMTS", "bom": "QWMDWBBPF400", "v": [null, null, null, null, 6, null, null, null, null, null, null, null, null, null, null, null, null, null]}, {"type": "WBBP", "code": "QWL1WBBPf5", "name": "WBBPf5", "note": null, "bbu": "BBU3900", "info": "Baseband Processing Unit (CE:UL384/DL512)", "rat": "UMTS", "bom": "QWMDWBBPF500", "v": [null, null, null, null, 6, null, null, null, null, null, null, null, null, null, null, null, null, null]}];
  // índice das colunas de capacidade (v[])
  var BI = {
    NB: 0,
    LTE: 1,
    MIMO: 2,
    TDD: 3,
    UMTS: 4,
    GSM: 5,
    LM: 6,
    UM: 7,
    UL: 8,
    GL: 9,
    GU: 10,
    ULM: 11,
    GUL: 12,
    LN: 13,
    LMN: 14,
    NR: 15,
    M32: 16,
    M64: 17
  };
  var BBP_TECHS = ["LTE", "NB", "UMTS", "NR"];
  // UMTS: nº máx. de células 4R por placa (BBU Technical Specifications V100R016C10_09, tabelas 1-28 a 1-31).
  // Mistura 2R + 4R: (2R + 2 × 4R) ≤ nº de células 2R; nas placas UBBPd2/d4/d5/e2: (2R + 4R) ≤ 6.
  var BBP_UMTS4R = {
    ubbpd1: 3,
    ubbpd2: 6,
    ubbpd3: 3,
    ubbpd4: 6,
    ubbpd5: 6,
    ubbpd6: 6,
    ubbpe1: 3,
    ubbpe2: 6,
    ubbpe3: 6,
    ubbpe4: 6,
    ubbpe5: 6,
    ubbpe6: 6,
    ubbpg1: 6,
    ubbpg1a: 6,
    ubbpg2: 6,
    ubbpg2a: 6,
    ubbpg3: 6,
    ubbpg3b: 6,
    wbbpd2: 3,
    wbbpf4: 6,
    wbbpf5: 3
  };
  var BBP_UMTS_SUM1 = { ubbpd2: 1, ubbpd4: 1, ubbpd5: 1, ubbpe2: 1 };
  var BBP_TLBL = { LTE: "LTE", NB: "NB-IoT", UMTS: "UMTS", NR: "NR", GSM: "GSM" };
  var BBP_COMBO = { "LTE+NB": "LM", "NB+UMTS": "UM", "LTE+UMTS": "UL", "LTE+NB+UMTS": "ULM", "LTE+NR": "LN", "LTE+NB+NR": "LMN" };
  var TDD_BANDS = ["33", "34", "35", "36", "37", "38", "39", "40", "41", "42", "43", "44", "45", "46", "48"];
  function bbpNorm(s) {
    return String(s || "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }
  // especificação da placa BBP (tabela BBP_SPECS) que casa com o modelo/descrição lido
  function bbpSpecFor(b) {
    var cands = [b.mfrType, b.description].map(bbpNorm).filter(Boolean),
      best = null,
      bl = 0;
    BBP_SPECS.forEach(function (sp) {
      [sp.name, sp.code, sp.bom].forEach(function (n) {
        n = bbpNorm(n);
        if (n.length < 5) return;
        cands.forEach(function (c) {
          if ((c === n || c.indexOf(n) !== -1) && n.length > bl) {
            best = sp;
            bl = n.length;
          }
        });
      });
    });
    return best;
  }
  function isBbpBoard(b) {
    return /BBP/i.test(b.configType || "") || /BBP/i.test(b.mfrType || "") || !!bbpSpecFor(b);
  }
  function bbpNum(v) {
    var n = parseInt(v, 10);
    return isNaN(n) ? null : n;
  }
  // lê a combinação de capacidade da doc ("3 LTE + 1 IoT") → {LTE:3, IOT:1}
  function bbpParseCombo(s) {
    if (!s) return null;
    var o = {},
      m,
      re = /(\d+)\s*(LTE|IoT|UMTS|NR|CARRIER)/gi;
    while ((m = re.exec(s))) {
      var k = m[2].toUpperCase();
      k = k === "IOT" ? "NB" : k === "CARRIER" ? "GSM" : k;
      o[k] = (o[k] || 0) + +m[1];
    }
    return Object.keys(o).length ? o : null;
  }
  // limites de uma placa para um conjunto de tecnologias (null = modo não suportado)
  function bbpLimits(sp, set, lteTdd) {
    var key = set.slice().sort().join("+");
    if (set.length === 1) {
      var t = set[0],
        v = null;
      if (t === "LTE") v = bbpNum(sp.v[lteTdd ? BI.TDD : BI.LTE]);
      else v = bbpNum(sp.v[BI[t]]);
      if (v === null) return null;
      var o = {};
      o[t] = v;
      return { mode: BBP_TLBL[t] + (t === "LTE" && lteTdd ? " TDD" : ""), lim: o };
    }
    var col = BBP_COMBO[key];
    if (!col) return null;
    var c = bbpParseCombo(sp.v[BI[col]]);
    if (!c) return null;
    for (var i = 0; i < set.length; i++) if (c[set[i]] === undefined) return null;
    return { mode: col, lim: c };
  }
  // soma a capacidade das placas de um grupo
  function bbpSumLimits(specs, set, lteTdd) {
    var tot = null,
      mode = "",
      partial = false;
    specs.forEach(function (sp) {
      var l = sp ? bbpLimits(sp, set, lteTdd) : null;
      if (!l) {
        partial = true;
        return;
      }
      mode = l.mode;
      tot = tot || {};
      Object.keys(l.lim).forEach(function (k) {
        tot[k] = (tot[k] || 0) + l.lim[k];
      });
    });
    return tot ? { mode: mode, lim: tot, partial: partial } : null;
  }
  // agrupa as placas BBP que dividem os mesmos Baseband Equipment
  function bbpGroups() {
    var list = sortedBoards().filter(isBbpBoard),
      parent = {};
    function f(x) {
      while (parent[x] !== x) x = parent[x] = parent[parent[x]];
      return x;
    }
    list.forEach(function (b) {
      parent[key(b.cab, b.srn, b.slot)] = key(b.cab, b.srn, b.slot);
    });
    var byBb = {};
    list.forEach(function (b) {
      b.basebandList.forEach(function (x) {
        (byBb[x.id] = byBb[x.id] || []).push(key(b.cab, b.srn, b.slot));
      });
    });
    Object.keys(byBb).forEach(function (id) {
      var a = byBb[id];
      for (var i = 1; i < a.length; i++) parent[f(a[i])] = f(a[0]);
    });
    var g = {};
    list.forEach(function (b) {
      var r = f(key(b.cab, b.srn, b.slot));
      (g[r] = g[r] || []).push(b);
    });
    return Object.keys(g).map(function (r) {
      var bs = g[r],
        bbIds = uniq(
          [].concat.apply(
            [],
            bs.map(function (b) {
              return b.basebandList.map(function (x) {
                return x.id;
              });
            })
          )
        );
      var cl = sortedCells().filter(function (c) {
        return c.basebandIds.some(function (id) {
          return bbIds.indexOf(id) !== -1;
        });
      });
      return { boards: bs, bbIds: bbIds, cells: cl };
    });
  }
  // nº de antenas TX da célula (32T32R → 32); null se não informado
  function bbpTx(c) {
    var m = /(\d+)\s*T/i.exec(String(c.txrx || ""));
    return m ? +m[1] : null;
  }
  // largura de banda da célula (MHz) para o dimensionamento
  function bbpBwMHz(c) {
    var s = String(c.dlBandwidth || "").toUpperCase(),
      m = /N(6|15|25|50|75|100)\b/.exec(s);
    if (m) return { 6: 1.4, 15: 3, 25: 5, 50: 10, 75: 15, 100: 20 }[m[1]];
    m = /(\d+(?:\.\d+)?)/.exec(s);
    return m ? +m[1] : null;
  }
  function bbpIsTdd(c) {
    var b = bandInfo(c);
    return !!(b && TDD_BANDS.indexOf(String(b.num)) !== -1);
  }
  // dimensionamento de um grupo BBP: capacidade × uso (células, portadoras, MIMO) e o que dá para expandir
  function bbpAnalyze(g) {
    var specs = g.boards.map(bbpSpecFor),
      used = {},
      r = { g: g, specs: specs, used: used, avail: {}, expand: [], notes: [], warn: [] };
    // Massive MIMO (32T/64T): a planilha conta PORTADORAS por AAU (colunas 32x32 / 64x64), não células.
    // Células em sector split (mesma AAU + mesmo EARFCN) são 1 portadora.
    var mm = { 32: {}, 64: {} },
      mmCells = { 32: 0, 64: 0 },
      big = [];
    g.cells.forEach(function (c) {
      var t = cellTech(c);
      t = t === "NB-IoT" ? "NB" : t;
      var tx = t === "LTE" ? bbpTx(c) : null;
      if (tx && tx >= 16) {
        var k = tx >= 64 ? 64 : 32,
          key = (c.sectorEqms && c.sectorEqms.length ? c.sectorEqms.join("+") : "cel" + c.localCellId) + "#" + (c.dlEarfcn || "?");
        mm[k][key] = (mm[k][key] || 0) + 1;
        mmCells[k]++;
        return;
      }
      if (tx && tx > 4) big.push(c);
      if (
        t === "UMTS" &&
        c.basebandIds.some(function (id) {
          return (bbDemod[id] || 0) >= 4;
        })
      ) {
        r.u4 = (r.u4 || 0) + 1;
        return;
      }
      if (t === "UMTS") r.u2 = (r.u2 || 0) + 1;
      used[t] = (used[t] || 0) + 1;
    });
    // UMTS 4R (demodulação de 4 canais, típico de AAU/RRU 4T4R): conta 2× (ou 1× nas UBBPd2/d4/d5/e2)
    if (r.u4) {
      var sum1 = specs.every(function (sp) {
        return sp && BBP_UMTS_SUM1[bbpNorm(sp.name)];
      });
      r.u4w = sum1 ? 1 : 2;
      used.UMTS = (used.UMTS || 0) + r.u4 * r.u4w;
      var l4 = 0,
        l4ok = true;
      specs.forEach(function (sp) {
        var v = sp ? BBP_UMTS4R[bbpNorm(sp.name)] : undefined;
        if (v === undefined) l4ok = false;
        else l4 += v;
      });
      r.u4cap = l4ok ? l4 : null;
      var b4 = g.bbIds.filter(function (id) {
        return (bbDemod[id] || 0) >= 4;
      });
      r.notes.push(
        "UMTS 4R = célula em baseband com demodulação de 4 canais (BB " +
          b4.join(", ") +
          "); pela doc conta " +
          (r.u4w === 2 ? "2×" : "1× (limite 2R + 4R ≤ 6)") +
          " no limite de 2R"
      );
      if (r.u4cap != null && r.u4 > r.u4cap) r.warn.push("UMTS 4R: " + r.u4 + " células, a placa aceita no máximo " + r.u4cap);
    }
    r.mm = {};
    r.mmCells = mmCells;
    [32, 64].forEach(function (k) {
      var n = Object.keys(mm[k]).length;
      if (n) r.mm[k] = n;
    });
    var set = BBP_TECHS.filter(function (t) {
      return used[t];
    });
    var lteCells = g.cells.filter(function (c) {
      return cellTech(c) === "LTE" && !((bbpTx(c) || 0) >= 16);
    });
    var nTdd = lteCells.filter(bbpIsTdd).length;
    r.lteTdd = lteCells.length > 0 && nTdd === lteCells.length;
    if (nTdd && nTdd < lteCells.length)
      r.warn.push(
        "LTE FDD e TDD no mesmo grupo (" +
          (lteCells.length - nTdd) +
          " FDD + " +
          nTdd +
          " TDD): a planilha não tem esse modo — usei a coluna LTE FDD para todas; confira"
      );
    if (big.length)
      r.warn.push(
        big.length +
          " célula(s) acima de 4T4R (" +
          uniq(
            big.map(function (c) {
              return c.txrx;
            })
          ).join(", ") +
          ": " +
          big
            .map(function (c) {
              return c.localCellId;
            })
            .join(", ") +
          ") — a planilha vale até 4T4R; elas consomem mais baseband do que 1 célula"
      );
    if (
      used.NR &&
      g.cells.some(function (c) {
        return cellTech(c) === "NR" && !bbpIsTdd(c);
      })
    )
      r.notes.push("NR FDD avaliado pela coluna NR (TDD) da planilha");
    r.set = set;
    specs.forEach(function (sp) {
      if (sp && sp.note && r.notes.indexOf(sp.note) === -1) r.notes.push(sp.note);
    });
    if (
      !g.boards.some(function (b) {
        return b.mfrType;
      })
    ) {
      r.status = "nodata";
      return r;
    }
    if (
      specs.every(function (s) {
        return !s;
      })
    ) {
      r.status = "unmapped";
      return r;
    }
    if (
      specs.some(function (s) {
        return !s;
      })
    )
      r.notes.push(
        "Placa sem modelo na planilha: " +
          g.boards
            .filter(function (b, i) {
              return !specs[i];
            })
            .map(function (b) {
              return b.mfrType || pos(b);
            })
            .join(", ")
      );
    var mmOver = false,
      mmFull = false,
      mmBad = false;
    Object.keys(r.mm).forEach(function (k) {
      var col = +k === 64 ? BI.M64 : BI.M32,
        cap = 0,
        part = false;
      specs.forEach(function (sp) {
        var v = sp ? bbpNum(sp.v[col]) : null;
        if (v === null) part = true;
        else cap += v;
      });
      r.mmCap = r.mmCap || {};
      r.mmCap[k] = cap;
      if (!cap) {
        mmBad = true;
        r.warn.push(
          "Massive MIMO " +
            k +
            "T" +
            k +
            "R: a planilha não prevê esse modo para " +
            specs
              .map(function (s) {
                return s ? s.name : "?";
              })
              .join(" + ")
        );
        return;
      }
      if (part) r.notes.push("Nem todas as placas do grupo suportam Massive MIMO " + k + "T" + k + "R");
      if (r.mm[k] > cap) mmOver = true;
      else if (r.mm[k] === cap) mmFull = true;
    });
    if (r.u4 && set.length > 1)
      r.notes.push("UMTS 4R em modo misto: apliquei o mesmo peso (2×) do modo UMTS puro — a doc só detalha o UMTS puro");
    if (Object.keys(r.mm).length && set.length)
      r.warn.push("Massive MIMO e células comuns no mesmo grupo: a planilha não tem esse modo misto — avaliei separado; confira");
    if (!set.length && Object.keys(r.mm).length) {
      r.status = mmBad ? "unsupported" : mmOver ? "over" : mmFull ? "full" : "expand";
      return r;
    }
    if (!set.length) {
      r.status = "free";
      BBP_TECHS.forEach(function (t) {
        var l = bbpSumLimits(specs, [t], false);
        if (l) r.expand.push({ t: t, n: l.lim[t], mode: l.mode });
      });
      return r;
    }
    var cap = bbpSumLimits(specs, set, r.lteTdd);
    r.cap = cap;
    if (!cap) {
      r.status = "unsupported";
      return r;
    }
    if (cap.partial)
      r.notes.push(
        "Nem todas as placas do grupo suportam o modo " +
          set
            .map(function (t) {
              return BBP_TLBL[t];
            })
            .join("+")
      );
    var over = false,
      full = true;
    set.forEach(function (t) {
      var a = cap.lim[t] - used[t];
      r.avail[t] = a;
      if (a < 0) over = true;
      if (a > 0) full = false;
    });
    // tecnologias que poderiam entrar na placa
    BBP_TECHS.forEach(function (t) {
      if (used[t]) return;
      var ns = set.concat([t]),
        l = bbpSumLimits(specs, ns, r.lteTdd);
      if (!l) return;
      var ok = set.every(function (u) {
        return used[u] <= l.lim[u];
      });
      // LBBPd2 / UBBPd4: no modo LM só célula de até 10 MHz
      var bw10 =
        l.mode === "LM" &&
        specs.some(function (sp) {
          return sp && /BW10M/i.test(sp.note || "");
        }) &&
        g.cells.some(function (c) {
          return cellTech(c) === "LTE" && (bbpBwMHz(c) || 0) > 10;
        });
      r.expand.push({ t: t, n: l.lim[t], mode: l.mode, ok: ok && !bw10, lim: l.lim, bw10: bw10 });
    });
    if (r.u4cap != null && r.u4 > r.u4cap) over = true;
    if (mmBad) r.status = "unsupported";
    else r.status = over || mmOver ? "over" : full && (!Object.keys(r.mm).length || mmFull) ? "full" : "expand";
    // LBBPd2 / UBBPd4: "Em modo LM somente cell com BW10M"
    if (
      r.cap &&
      r.cap.mode === "LM" &&
      specs.some(function (sp) {
        return sp && /BW10M/i.test(sp.note || "");
      })
    ) {
      var wide = g.cells.filter(function (c) {
        return cellTech(c) === "LTE" && (bbpBwMHz(c) || 0) > 10;
      });
      if (wide.length) {
        r.warn.push(
          "Modo LM nesta placa só aceita célula de até 10 MHz — acima: " +
            wide
              .map(function (c) {
                return c.localCellId + " (" + c.dlBandwidth + ")";
              })
              .join(", ")
        );
        if (r.status !== "over") r.status = "unsupported";
      }
    }
    return r;
  }
  var BBP_STATUS = {
    free: ["Livre", "#2f9e5b", "#e3f6ea"],
    expand: ["Ampliável", "#1d4ed8", "#e0eaff"],
    full: ["Ocupada", "#b45309", "#fff3dc"],
    over: ["Excedida", "#b42318", "#fde7e7"],
    unsupported: ["Modo não suportado", "#b42318", "#fde7e7"],
    unmapped: ["Modelo fora da planilha", "#667085", "#eceef2"],
    nodata: ["Rode a rodada 2", "#667085", "#eceef2"]
  };
  var bbpFilter = "";
  function bbpBar(u, c) {
    var p = c ? Math.min(100, Math.round((u / c) * 100)) : 0,
      col = u > c ? "#b42318" : u === c ? "#d97706" : "#2f9e5b";
    return '<span class="bbp-bar" title="' + p + '%"><i style="width:' + p + "%;background:" + col + '"></i></span>';
  }
  function bbpRowsData() {
    return bbpGroups().map(bbpAnalyze);
  }
  // texto do que ainda cabe no grupo BBP
  function bbpExpandTxt(r, html) {
    var E = html
        ? escapeHtml
        : function (s) {
            return s;
          },
      out = [];
    if (r.status === "free")
      return (
        r.expand
          .map(function (e) {
            return BBP_TLBL[e.t] + " até " + e.n;
          })
          .join(html ? " · " : " | ") +
        (r.expand.length ? (html ? '<br><span class="muted">' : " (") + "ou modos mistos conforme planilha" + (html ? "</span>" : ")") : "")
      );
    r.set.forEach(function (t) {
      if (r.avail[t] > 0) out.push("+" + r.avail[t] + " " + BBP_TLBL[t]);
    });
    Object.keys(r.mm || {}).forEach(function (k) {
      var cp = (r.mmCap || {})[k];
      if (cp > r.mm[k]) out.push("+" + (cp - r.mm[k]) + " portadora(s) Massive MIMO " + k + "T" + k + "R");
    });
    r.expand.forEach(function (e) {
      var lim = r.set
        .map(function (u) {
          return BBP_TLBL[u] + " ≤ " + e.lim[u];
        })
        .join(", ");
      out.push(
        (e.ok ? "" : "⚠ ") +
          "+ até " +
          e.n +
          " " +
          BBP_TLBL[e.t] +
          " (modo " +
          e.mode +
          (lim ? "; " + lim : "") +
          (e.bw10 ? " — exige LTE de até 10 MHz" : e.ok ? "" : " — exige reduzir") +
          ")"
      );
    });
    return out.length ? out.map(E).join(html ? "<br>" : " | ") : "—";
  }
  // ================= BASEBANDEQM (aba 5 · card abaixo do Dimensionamento BBP) =================
  // UMTS UL Demodulation Mode: texto do LST → valor do MML
  var DEM_OPTS = [
    ["NULL", "NULL"],
    ["DEM_2_CHAN", "2-Channels Demodulation Mode"],
    ["DEM_4_CHAN", "4-Channels Demodulation Mode"],
    ["DEM_ECON_4_CHAN", "Economical 4-Channels Demodulation Mode"],
    ["DEM_ADPT_CHAN", "Self-adaption Demodulation Mode"]
  ];
  function demCode(t) {
    t = String(t || "").trim();
    for (var i = 0; i < DEM_OPTS.length; i++)
      if (DEM_OPTS[i][0] === t || DEM_OPTS[i][1].toLowerCase() === t.toLowerCase()) return DEM_OPTS[i][0];
    return "NULL";
  }
  var TP_TXT = { ULDL: "Combined UL and DL", UL: "UL", DL: "DL" };
  // tipo (ULDL/UL/DL) a partir do rótulo guardado na placa ("Combined UL and DL")
  function tpOfLabel(l) {
    l = String(l || "");
    return /combined|ULDL/i.test(l) ? "ULDL" : /^UL$/i.test(l.trim()) ? "UL" : /^DL$/i.test(l.trim()) ? "DL" : "";
  }
  function bbKey(id, tp) {
    return String(id) + "|" + tp;
  }
  // placas lidas (rodada 2) de um Baseband Equipment + tipo
  function bbOrigBrds(id, tp) {
    return sortedBoards()
      .filter(function (b) {
        return b.basebandList.some(function (x) {
          return x.id === String(id) && (tpOfLabel(x.type) === tp || !tpOfLabel(x.type));
        });
      })
      .map(function (b) {
        return key(b.cab, b.srn, b.slot);
      });
  }
  // lista efetiva (lidos + novos), com as placas antes e depois das edições
  function bbList() {
    var out = bbEqs.map(function (e) {
      var k = bbKey(e.id, e.tp),
        o = bbOrigBrds(e.id, e.tp);
      return {
        k: k,
        id: e.id,
        tp: e.tp,
        dem: e.dem,
        orig: o,
        brds: bbBrd[k] ? bbBrd[k].slice() : o.slice(),
        del: !!bbDel[k],
        isNew: false
      };
    });
    bbNew.forEach(function (n) {
      out.push({ k: bbKey(n.id, n.tp), id: n.id, tp: n.tp, dem: n.dem, orig: [], brds: n.brds.slice(), del: false, isNew: true });
    });
    return out.sort(function (a, b) {
      return +a.id - +b.id || a.tp.localeCompare(b.tp);
    });
  }
  // placas BBP do site (as que podem entrar num Baseband Equipment)
  function bbpBoards() {
    return sortedBoards().filter(isBbpBoard);
  }
  function brdTxt(k) {
    var b = boards[k],
      p = k.split("_");
    return p.join("/") + (b ? " · " + (b.mfrType || b.configType || "") : "");
  }
  // células que usam o Baseband Equipment (pelo ID)
  function bbCells(id) {
    return sortedCells().filter(function (c) {
      return c.basebandIds.indexOf(String(id)) >= 0;
    });
  }
  // próximo BASEBANDEQMID livre (0~23)
  function bbNextId() {
    var used = {};
    bbList().forEach(function (e) {
      used[e.id] = 1;
    });
    for (var i = 0; i <= 23; i++) if (!used[String(i)]) return String(i);
    return "";
  }
  // comandos: ADD dos novos → MOD OPMODE=ADD das placas que entram → MOD OPMODE=DELETE das que saem → RMV dos removidos.
  // Placa entra antes de sair (o Baseband Equipment nunca fica sem placa no meio do script). Bloqueado sai comentado + aviso.
  function bbCmds() {
    var out = { cmds: [], warn: [] },
      add = [],
      mAdd = [],
      mDel = [],
      rmv = [];
    var L = bbList(),
      parts = function (k) {
        var p = k.split("_");
        return { cn: p[0], srn: p[1], sn: p[2] };
      };
    var block = function (cmd, why) {
      out.warn.push(cmd.replace(/;$/, "") + ": " + why + ".");
      return "// " + cmd + "   ← bloqueado: " + why;
    };
    L.forEach(function (e) {
      var head = "BASEBANDEQMID=" + e.id + ",BASEBANDEQMTYPE=" + e.tp;
      if (e.isNew) {
        var clash = L.filter(function (o) {
          return o !== e && !o.del && o.id === e.id && (o.tp === e.tp || o.tp === "ULDL" || e.tp === "ULDL");
        });
        if (!e.brds.length) return out.warn.push("Novo BASEBANDEQM " + e.id + " (" + e.tp + ") sem placa: escolha ao menos uma.");
        var c =
          "ADD BASEBANDEQM:" +
          head +
          (e.tp === "DL" ? "" : ",UMTSDEMMODE=" + (e.dem || "NULL")) + // UMTSDEMMODE só existe para UL/ULDL
          e.brds
            .slice(0, 6)
            .map(function (k, i) {
              var q = parts(k);
              return ",CN" + (i + 1) + "=" + q.cn + ",SRN" + (i + 1) + "=" + q.srn + ",SN" + (i + 1) + "=" + q.sn;
            })
            .join("") +
          ";";
        add.push(clash.length ? block(c, "o ID " + e.id + " já existe como " + clash[0].tp) : c);
        if (e.brds.length > 6) out.warn.push("BASEBANDEQM " + e.id + ": o MAE aceita no máximo 6 placas (as demais ficaram de fora).");
        return;
      }
      if (e.del) {
        var cl = bbCells(e.id);
        var r = "RMV BASEBANDEQM:" + head + ";";
        rmv.push(
          cl.length
            ? block(
                r,
                "usado pelas células " +
                  cl
                    .map(function (c) {
                      return cellTech(c) + " " + c.localCellId;
                    })
                    .join(", ") +
                  " (troque o baseband delas antes)"
              )
            : r
        );
        return;
      }
      e.brds.forEach(function (k) {
        if (e.orig.indexOf(k) >= 0) return;
        var q = parts(k);
        mAdd.push("MOD BASEBANDEQM:" + head + ",OPMODE=ADD,CN=" + q.cn + ",SRN=" + q.srn + ",SN=" + q.sn + ";");
      });
      e.orig.forEach(function (k) {
        if (e.brds.indexOf(k) >= 0) return;
        var q = parts(k),
          c = "MOD BASEBANDEQM:" + head + ",OPMODE=DELETE,CN=" + q.cn + ",SRN=" + q.srn + ",SN=" + q.sn + ";";
        mDel.push(e.brds.length ? c : block(c, "o BASEBANDEQM " + e.id + " ficaria sem placa (use a lixeira para remover o baseband)"));
      });
      if (e.brds.length > 6) out.warn.push("BASEBANDEQM " + e.id + ": mais de 6 placas (o MAE aceita no máximo 6).");
    });
    var all = [add, mAdd, mDel, rmv].filter(function (g) {
      return g.length;
    });
    all.forEach(function (g, i) {
      out.cmds = out.cmds.concat(g);
      if (i < all.length - 1) out.cmds.push("");
    });
    return out;
  }
  // card BASEBANDEQM: uma linha por Baseband Equipment (ID + tipo) com as placas editáveis, células e lixeira
  function renderBbeq() {
    var wrap = $("bbeqWrap");
    if (!wrap) return;
    var E = escapeHtml,
      L = bbList(),
      bbps = bbpBoards(),
      r2 = det2Ready;
    if (!L.length && !bbps.length) {
      wrap.innerHTML = '<p class="empty-note">Sem BASEBANDEQM lido. Inclua LST BASEBANDEQM na rodada 1 e rode a rodada 2.</p>';
    } else {
      wrap.innerHTML =
        (r2 ? "" : '<p class="msg warn">Placas de cada baseband: rode a rodada 2 (LST BASEBANDEQM:BASEBANDEQMID=…).</p>') +
        '<table class="bbeq-t"><thead><tr><th>Baseband ID</th><th>Tipo</th><th>Demodulação UMTS</th><th>Placas (process units)</th><th>Células</th><th>Situação</th><th></th></tr></thead><tbody>' +
        (L.length
          ? L.map(function (e) {
              var cl = bbCells(e.id),
                chg = e.isNew ? "novo" : e.del ? "remover" : e.brds.join() !== e.orig.join() ? "alterado" : "";
              var chips = e.brds
                .map(function (k) {
                  var nw = e.orig.indexOf(k) < 0;
                  return (
                    '<span class="bbeq-chip' +
                    (nw ? " nw" : "") +
                    '">' +
                    E(brdTxt(k)) +
                    (e.del
                      ? ""
                      : ' <span class="bbeq-x" data-bbrm="' +
                        E(e.k) +
                        '" data-b="' +
                        E(k) +
                        '" title="Tirar esta placa do baseband">✕</span>') +
                    "</span>"
                  );
                })
                .concat(
                  e.orig
                    .filter(function (k) {
                      return e.brds.indexOf(k) < 0;
                    })
                    .map(function (k) {
                      return (
                        '<span class="bbeq-chip out">' +
                        E(brdTxt(k)) +
                        ' <span class="bbeq-x" data-bbback="' +
                        E(e.k) +
                        '" data-b="' +
                        E(k) +
                        '" title="Desfazer: a placa volta">↺</span></span>'
                      );
                    })
                )
                .join("");
              var free = bbps.filter(function (b) {
                return e.brds.indexOf(key(b.cab, b.srn, b.slot)) < 0;
              });
              var sel =
                e.del || !free.length
                  ? ""
                  : '<select class="bbeq-add" data-bbadd="' +
                    E(e.k) +
                    '"><option value="">+ placa…</option>' +
                    free
                      .map(function (b) {
                        var k = key(b.cab, b.srn, b.slot);
                        return '<option value="' + E(k) + '">' + E(brdTxt(k)) + "</option>";
                      })
                      .join("") +
                    "</select>";
              return (
                '<tr data-bb="' +
                E(e.k) +
                '"' +
                (e.del ? ' class="bbeq-del"' : e.isNew ? ' class="bbeq-new"' : "") +
                "><td><b>" +
                E(e.id) +
                "</b></td><td>" +
                E(TP_TXT[e.tp] || e.tp) +
                "</td><td>" +
                E(e.tp === "DL" ? "—" : e.dem) +
                '</td><td><div class="bbeq-brds">' +
                (chips || (r2 || e.isNew ? '<span class="muted">sem placa</span>' : '<span class="muted">rode a rodada 2</span>')) +
                sel +
                "</div></td><td>" +
                E(
                  cl
                    .map(function (c) {
                      return cellTech(c) + " " + c.localCellId;
                    })
                    .join(", ") || "—"
                ) +
                "</td><td>" +
                (chg ? '<span class="tag-warn">' + chg + "</span>" : "") +
                '</td><td><button class="' +
                (e.del || e.isNew ? "ghost" : "danger") +
                ' sm" type="button" data-bbdel="' +
                E(e.k) +
                '" title="' +
                (e.isNew ? "Tirar o BASEBANDEQM novo" : e.del ? "Desfazer a remoção" : "Remover este BASEBANDEQM (RMV BASEBANDEQM)") +
                '">' +
                (e.del ? "↺ desfazer" : e.isNew ? "✕ tirar" : "🗑") +
                "</button></td></tr>"
              );
            }).join("")
          : '<tr><td colspan="7" class="muted">Nenhum BASEBANDEQM lido.</td></tr>') +
        "</tbody></table>";
    }
    // formulário do novo BASEBANDEQM
    var nf = $("bbeqNewBrd");
    if (nf) {
      var cur = nf.value;
      nf.innerHTML =
        '<option value="">placa…</option>' +
        bbps
          .map(function (b) {
            var k = key(b.cab, b.srn, b.slot);
            return '<option value="' + E(k) + '"' + (k === cur ? " selected" : "") + ">" + E(brdTxt(k)) + "</option>";
          })
          .join("");
      if (
        !$("bbeqNewId").value ||
        bbList().some(function (e) {
          return e.id === $("bbeqNewId").value;
        })
      )
        $("bbeqNewId").value = bbNextId();
      $("bbeqNewDem").disabled = $("bbeqNewTp").value === "DL";
    }
    var c = bbCmds();
    $("bbeqBox").style.display = c.cmds.length || c.warn.length ? "" : "none";
    $("bbeqCmds").textContent = c.cmds.join("\n");
    $("bbeqWarn").textContent = c.warn.join(" · ");
    $("bbeqWarn").className = c.warn.length ? "msg warn" : "msg";
  }
  // eventos do card BASEBANDEQM
  (function bbeqEvents() {
    var sec = $("bbeqSec");
    if (!sec) return;
    function brdsOf(k) {
      var e = bbList().filter(function (x) {
        return x.k === k;
      })[0];
      return e ? e : null;
    }
    // grava a nova lista de placas do baseband (novo: no próprio item; lido: em bbBrd, ou limpa se voltou ao original)
    function setBrds(k, list) {
      var n = bbNew.filter(function (x) {
        return bbKey(x.id, x.tp) === k;
      })[0];
      if (n) n.brds = list;
      else {
        var e = brdsOf(k);
        if (e && list.join() === e.orig.join()) delete bbBrd[k];
        else bbBrd[k] = list;
      }
      renderBbeq();
    }
    sec.addEventListener("click", function (ev) {
      var t = ev.target,
        k;
      if ((k = t.getAttribute("data-bbrm"))) {
        var e = brdsOf(k);
        if (e)
          setBrds(
            k,
            e.brds.filter(function (x) {
              return x !== t.getAttribute("data-b");
            })
          );
      } else if ((k = t.getAttribute("data-bbback"))) {
        var e2 = brdsOf(k);
        if (e2) setBrds(k, e2.brds.concat([t.getAttribute("data-b")]));
      } else if ((k = t.getAttribute("data-bbdel"))) {
        var ni = bbNew.findIndex(function (x) {
          return bbKey(x.id, x.tp) === k;
        });
        if (ni >= 0) bbNew.splice(ni, 1);
        else if (bbDel[k]) delete bbDel[k];
        else bbDel[k] = 1;
        renderBbeq();
      } else if (t.id === "bbeqNewAdd") {
        var id = $("bbeqNewId").value.trim(),
          tp = $("bbeqNewTp").value,
          b = $("bbeqNewBrd").value;
        if (!/^\d+$/.test(id) || +id > 23) return ($("bbeqNewMsg").textContent = "ID de 0 a 23.");
        if (!b) return ($("bbeqNewMsg").textContent = "Escolha a placa.");
        if (
          bbList().some(function (e) {
            return e.k === bbKey(id, tp);
          })
        )
          return ($("bbeqNewMsg").textContent = "BASEBANDEQM " + id + " (" + tp + ") já existe.");
        $("bbeqNewMsg").textContent = "";
        bbNew.push({ id: id, tp: tp, dem: tp === "DL" ? "" : $("bbeqNewDem").value, brds: [b] });
        $("bbeqNewId").value = "";
        renderBbeq();
      } else if (t.id === "bbeqReset") {
        bbNew = [];
        bbDel = {};
        bbBrd = {};
        renderBbeq();
      } else if (t.id === "bbeqCopy") copyText($("bbeqCmds").textContent, t);
    });
    sec.addEventListener("change", function (ev) {
      var t = ev.target,
        k = t.getAttribute("data-bbadd");
      if (k && t.value) {
        var e = brdsOf(k);
        if (e) setBrds(k, e.brds.concat([t.value]));
      } else if (t.id === "bbeqNewTp") $("bbeqNewDem").disabled = t.value === "DL";
    });
  })();
  // card Dimensionamento BBP (situação de cada grupo de placas)
  function renderBbp() {
    var wrap = $("bbpWrap");
    if (!wrap) return;
    var rows = bbpRowsData(),
      cnt = {};
    rows.forEach(function (r) {
      cnt[r.status] = (cnt[r.status] || 0) + 1;
    });
    $("bbpChips").innerHTML =
      '<div class="status-chip"><strong>' +
      rows.length +
      "</strong>grupo(s) BBP</div>" +
      ["free", "expand", "full", "over", "unsupported", "unmapped", "nodata"]
        .filter(function (k) {
          return cnt[k];
        })
        .map(function (k) {
          var s = BBP_STATUS[k];
          return (
            '<button type="button" class="status-chip bbp-chip' +
            (bbpFilter === k ? " on" : "") +
            '" data-bst="' +
            k +
            '" style="border-color:' +
            s[1] +
            '"><strong style="color:' +
            s[1] +
            '">' +
            cnt[k] +
            "</strong>" +
            s[0] +
            "</button>"
          );
        })
        .join("");
    if (!rows.length) {
      wrap.innerHTML =
        '<p class="empty-note">Nenhuma placa BBP lida. Processe a rodada 1 (DSP BRD) e a rodada 2 (DSP BRDMFRINFO + LST BASEBANDEQM).</p>';
      return;
    }
    var vis = rows.filter(function (r) {
      return !bbpFilter || r.status === bbpFilter;
    });
    var h = [
      '<div class="table-wrap"><table class="bbp-t"><thead><tr><th>Posição</th><th>Modelo</th><th>Baseband</th><th>Células em uso</th><th>Modo</th><th>Uso × capacidade</th><th>Disponível / ampliação</th><th>Status</th><th>Observações</th></tr></thead><tbody>'
    ];
    vis.forEach(function (r) {
      var g = r.g,
        st = BBP_STATUS[r.status];
      var models = g.boards
        .map(function (b, i) {
          var sp = r.specs[i];
          return (
            escapeHtml(b.mfrType || b.configType || "?") +
            (sp && bbpNorm(sp.name) !== bbpNorm(b.mfrType) ? ' <span class="muted">(' + escapeHtml(sp.name) + ")</span>" : "")
          );
        })
        .join('<span class="sep">+</span>');
      var usedTxt =
        BBP_TECHS.filter(function (t) {
          return r.used[t];
        })
          .map(function (t) {
            if (t === "UMTS" && r.u4)
              return (
                (r.u2 || 0) +
                r.u4 +
                ' UMTS <span class="muted">(' +
                (r.u2 || 0) +
                "×2R + " +
                r.u4 +
                "×4R" +
                (r.u4w === 2 ? " = " + r.used.UMTS + " equiv. 2R" : "") +
                ")</span>"
              );
            return r.used[t] + " " + BBP_TLBL[t];
          })
          .concat(
            Object.keys(r.mm).map(function (k) {
              return (
                r.mmCells[k] +
                " LTE " +
                k +
                "T" +
                k +
                'R <span class="muted">(' +
                r.mm[k] +
                " portadora" +
                (r.mm[k] > 1 ? "s" : "") +
                " AAU × EARFCN)</span>"
              );
            })
          )
          .join(" + ") || '<span class="muted">nenhuma</span>';
      var bars = "";
      if (r.cap)
        bars = r.set
          .map(function (t) {
            return (
              '<div class="bbp-line"><span class="bbp-k">' +
              BBP_TLBL[t] +
              "</span>" +
              bbpBar(r.used[t], r.cap.lim[t]) +
              '<span class="mono">' +
              r.used[t] +
              "/" +
              r.cap.lim[t] +
              "</span></div>"
            );
          })
          .join("");
      Object.keys(r.mm).forEach(function (k) {
        var cp = (r.mmCap || {})[k];
        if (cp)
          bars +=
            '<div class="bbp-line"><span class="bbp-k">' +
            k +
            "T" +
            k +
            "R</span>" +
            bbpBar(r.mm[k], cp) +
            '<span class="mono">' +
            r.mm[k] +
            "/" +
            cp +
            "</span></div>";
      });
      if (!bars && r.status === "free") bars = '<span class="muted">0% — sem células</span>';
      else if (!bars) bars = '<span class="muted">—</span>';
      var bb =
        g.bbIds
          .map(function (id) {
            return '<span class="bb-badge" style="--bbc:' + (bbColor(id) || "#667085") + '">' + escapeHtml(id) + "</span>";
          })
          .join(" ") || '<span class="muted">—</span>';
      h.push(
        "<tr><td>" +
          g.boards.map(pos).map(escapeHtml).join('<span class="sep">+</span>') +
          "</td><td>" +
          models +
          "</td><td>" +
          bb +
          "</td><td>" +
          usedTxt +
          "</td><td>" +
          (escapeHtml(
            [
              r.cap
                ? r.cap.mode
                : r.set.length
                  ? r.set
                      .map(function (t) {
                        return BBP_TLBL[t];
                      })
                      .join("+")
                  : ""
            ]
              .concat(
                Object.keys(r.mm).map(function (k) {
                  return "Massive MIMO " + k + "T" + k + "R";
                })
              )
              .filter(Boolean)
              .join(" + ")
          ) || "—") +
          "</td><td>" +
          bars +
          "</td><td>" +
          bbpExpandTxt(r, true) +
          '</td><td><span class="bbp-st" style="color:' +
          st[1] +
          ";background:" +
          st[2] +
          '">' +
          st[0] +
          "</span></td><td>" +
          (r.warn
            .map(function (w) {
              return '<span class="bbp-warn">⚠ ' + escapeHtml(w) + "</span>";
            })
            .concat(r.notes.map(escapeHtml))
            .join("<br>") || '<span class="muted">—</span>') +
          "</td></tr>"
      );
    });
    h.push("</tbody></table></div>");
    wrap.innerHTML = h.join("");
  }
  // tabela de referência das placas BBP (capacidade por modo)
  function bbpRefTable() {
    var hd = [
      "Board",
      "Code",
      "BOM",
      "NB-IoT",
      "LTE FDD",
      "MIMO",
      "LTE TDD",
      "UMTS",
      "GSM",
      "LM",
      "UM",
      "UL",
      "GL",
      "GU",
      "ULM",
      "GUL",
      "LN",
      "LMN",
      "NR TDD",
      "32x32",
      "64x64",
      "Atenção",
      "BBU"
    ];
    var h = [
      '<div class="table-wrap" style="max-height:420px"><table class="bbp-t"><thead><tr>' +
        hd
          .map(function (x) {
            return "<th>" + x + "</th>";
          })
          .join("") +
        "</tr></thead><tbody>"
    ];
    BBP_SPECS.forEach(function (s) {
      var c = [s.name, s.code, s.bom].concat(s.v).concat([s.note, s.bbu]);
      h.push(
        "<tr>" +
          c
            .map(function (v, i) {
              return (
                "<td" +
                (i === 0 ? ' style="font-weight:700"' : "") +
                ">" +
                (v === null || v === undefined ? '<span class="muted">—</span>' : escapeHtml(v)) +
                "</td>"
              );
            })
            .join("") +
          "</tr>"
      );
    });
    $("bbpRef").innerHTML = h.join("") + "</tbody></table></div>";
  }
  bbpRefTable();
  $("bbpChips").addEventListener("click", function (e) {
    var b = e.target.closest("[data-bst]");
    if (!b) return;
    var k = b.getAttribute("data-bst");
    bbpFilter = bbpFilter === k ? "" : k;
    renderBbp();
  });
  $("bbpExport").addEventListener("click", function () {
    var rows = bbpRowsData();
    if (!rows.length) return;
    var hd = [
      "Posição",
      "Modelo",
      "Modelo (planilha)",
      "Baseband",
      "LTE",
      "NB-IoT",
      "UMTS",
      "NR",
      "Modo",
      "Cap. LTE",
      "Cap. NB-IoT",
      "Cap. UMTS",
      "Cap. NR",
      "Disponível / ampliação",
      "Status",
      "Massive MIMO",
      "Observações"
    ];
    var L = [hd.join(SEP)];
    rows.forEach(function (r) {
      var lim = r.cap ? r.cap.lim : {};
      L.push(
        [
          r.g.boards.map(pos).join(" + "),
          r.g.boards
            .map(function (b) {
              return b.mfrType || b.configType || "";
            })
            .join(" + "),
          r.specs
            .map(function (s) {
              return s ? s.name : "?";
            })
            .join(" + "),
          r.g.bbIds.join(" | "),
          r.used.LTE || 0,
          r.used.NB || 0,
          r.used.UMTS || 0,
          r.used.NR || 0,
          r.cap ? r.cap.mode : "",
          lim.LTE === undefined ? "" : lim.LTE,
          lim.NB === undefined ? "" : lim.NB,
          lim.UMTS === undefined ? "" : lim.UMTS,
          lim.NR === undefined ? "" : lim.NR,
          bbpExpandTxt(r, false),
          BBP_STATUS[r.status][0],
          Object.keys(r.mm)
            .map(function (k) {
              return k + "T" + k + "R: " + r.mm[k] + "/" + ((r.mmCap || {})[k] || "?") + " portadoras (" + r.mmCells[k] + " células)";
            })
            .join(" | "),
          r.warn.concat(r.notes).join(" | ")
        ]
          .map(csvEscape)
          .join(SEP)
      );
    });
    var blob = new Blob(["\uFEFF" + L.join("\r\n")], { type: "text/csv;charset=utf-8" }),
      a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "dimensionamento-bbp.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
  });

  renderConsolidated();
})();
