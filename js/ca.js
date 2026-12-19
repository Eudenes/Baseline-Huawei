/* Aba 4 · Inter-Freq & CA (blocos 1–4 e 7): matriz Célula × DL EARFCN, CA, clonar. Exporta window.CA_TOOL.
   (saiu do index.html na v7.45 — mesmo código, mesma ordem de carga) */
(function () {
  "use strict";
  // dados numa linha só, de propósito (não formatar)
  // prettier-ignore
  var SAMPLE = "+++    SR-CUEC51\nLST EUTRANINTERNFREQ:;\n1  400  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  8dB\n1  425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  12dB\n1  1425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  8dB\n1  1575  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  15M  5dB\n1  3075  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  12dB\n1  3200  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  3dB\n1  9410  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  14dB\n1  9460  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  8dB\n2  400  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  8dB\n2  425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  12dB\n2  1425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  8dB\n2  1575  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  15M  5dB\n2  3075  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  12dB\n2  3200  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  3dB\n2  9410  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  14dB\n2  9460  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  8dB\n3  400  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  8dB\n3  425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  12dB\n3  1425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  8dB\n3  1575  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  15M  5dB\n3  3075  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  12dB\n3  3200  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  3dB\n3  9410  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  14dB\n3  9460  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  8dB\n9  400  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  3dB\n9  425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  8dB\n9  1575  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  15M  -2dB\n9  3075  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  8dB\n9  3150  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  -3dB\n9  3200  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  -3dB\n9  9410  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  14dB\n9  9460  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  4dB\n10  400  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  3dB\n10  425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  8dB\n10  1575  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  15M  -2dB\n10  3075  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  8dB\n10  3150  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  -3dB\n10  3200  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  -3dB\n10  9410  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  14dB\n10  9460  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  4dB\n11  400  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  3dB\n11  425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  8dB\n11  1575  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  15M  -2dB\n11  3075  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  8dB\n11  3150  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  -3dB\n11  3200  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  -3dB\n11  9410  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  14dB\n11  9460  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  4dB\n13  400  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  -8dB\n13  425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  2dB\n13  1425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  -8dB\n13  1575  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  15M  -8dB\n13  3075  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  2dB\n13  3150  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  -8dB\n13  3200  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  -8dB\n14  400  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  -8dB\n14  425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  2dB\n14  1425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  -8dB\n14  1575  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  15M  -8dB\n14  3075  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  2dB\n14  3150  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  -8dB\n14  3200  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  -8dB\n15  400  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  -8dB\n15  425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  2dB\n15  1425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  -8dB\n15  1575  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  15M  -8dB\n15  3075  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  2dB\n15  3150  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  -8dB\n15  3200  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  -8dB\n39  9362  Not configure  NULL  Configure  7  1  Not configure  NULL  NULL  1.4M  0dB\n40  9362  Not configure  NULL  Configure  7  1  Not configure  NULL  NULL  1.4M  0dB\n41  9362  Not configure  NULL  Configure  7  1  Not configure  NULL  NULL  1.4M  0dB\n43  1377  Not configure  NULL  Configure  7  1  Not configure  NULL  NULL  1.4M  0dB\n44  1377  Not configure  NULL  Configure  7  1  Not configure  NULL  NULL  1.4M  0dB\n45  1377  Not configure  NULL  Configure  7  1  Not configure  NULL  NULL  1.4M  0dB\n129  400  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  6dB\n129  425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  10dB\n129  1425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  6dB\n129  3075  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  10dB\n129  3150  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  6dB\n129  3200  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  6dB\n129  9410  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  14dB\n129  9460  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  6dB\n130  400  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  6dB\n130  425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  10dB\n130  1425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  6dB\n130  3075  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  10dB\n130  3150  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  6dB\n130  3200  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  6dB\n130  9410  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  14dB\n130  9460  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  6dB\n131  400  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  6dB\n131  425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  10dB\n131  1425  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  6dB\n131  3075  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  5M  10dB\n131  3150  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  6dB\n131  3200  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  6dB\n131  9410  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  10M  14dB\n131  9460  Not configure  NULL  Configure  7  2  Not configure  NULL  NULL  20M  6dB\nLST CELL:;\n1  4C-CUEC51-26-A  False  Normal  Normal  FALSE  NULL  7  Not configure  NULL  3350  20M  20M  1  122\n2  4C-CUEC51-26-B  False  Normal  Normal  FALSE  NULL  7  Not configure  NULL  3350  20M  20M  2  120\n3  4C-CUEC51-26-C  False  Normal  Normal  FALSE  NULL  7  Not configure  NULL  3350  20M  20M  3  121\n9  4C-CUEC51-18-A  False  Normal  Normal  FALSE  NULL  3  Not configure  NULL  1425  10M  10M  9  49\n10  4C-CUEC51-18-B  False  Normal  Normal  FALSE  NULL  3  Not configure  NULL  1425  10M  10M  10  48\n11  4C-CUEC51-18-C  False  Normal  Normal  FALSE  NULL  3  Not configure  NULL  1425  10M  10M  11  50\n13  4C-CUEC51-07-A  False  Normal  Normal  FALSE  NULL  28  Not configure  NULL  9460  20M  20M  13  472\n14  4C-CUEC51-07-B  False  Normal  Normal  FALSE  NULL  28  Not configure  NULL  9460  20M  20M  14  471\n15  4C-CUEC51-07-C  False  Normal  Normal  FALSE  NULL  28  Not configure  NULL  9460  20M  20M  15  473\n17  4C-CUEC51-08-A  False  Normal  Normal  FALSE  NULL  5  Not configure  NULL  2560  10M  10M  17  472\n18  4C-CUEC51-08-B  False  Normal  Normal  FALSE  NULL  5  Not configure  NULL  2560  10M  10M  18  471\n19  4C-CUEC51-08-C  False  Normal  Normal  FALSE  NULL  5  Not configure  NULL  2560  10M  10M  19  473\n21  4C-CUEC51-21-A  False  Normal  Normal  FALSE  NULL  1  Not configure  NULL  525  15M  15M  21  472\n22  4C-CUEC51-21-B  False  Normal  Normal  FALSE  NULL  1  Not configure  NULL  525  15M  15M  22  471\n23  4C-CUEC51-21-C  False  Normal  Normal  FALSE  NULL  1  Not configure  NULL  525  15M  15M  23  473\n39  4C-CUEC51-18-IA  False  Normal  Normal  TRUE  COVERAGE_LEVEL_0:On&COVERAGE_LEVEL_1:On&COVERAGE_LEVEL_2:On  NULL  NULL  NULL  NULL  NULL  NULL  39  49\n40  4C-CUEC51-18-IB  False  Normal  Normal  TRUE  COVERAGE_LEVEL_0:On&COVERAGE_LEVEL_1:On&COVERAGE_LEVEL_2:On  NULL  NULL  NULL  NULL  NULL  NULL  40  48\n41  4C-CUEC51-18-IC  False  Normal  Normal  TRUE  COVERAGE_LEVEL_0:On&COVERAGE_LEVEL_1:On&COVERAGE_LEVEL_2:On  NULL  NULL  NULL  NULL  NULL  NULL  41  50\n43  4C-CUEC51-07-IA  False  Normal  Normal  TRUE  COVERAGE_LEVEL_0:On&COVERAGE_LEVEL_1:On&COVERAGE_LEVEL_2:On  NULL  NULL  NULL  NULL  NULL  NULL  43  472\n44  4C-CUEC51-07-IB  False  Normal  Normal  TRUE  COVERAGE_LEVEL_0:On&COVERAGE_LEVEL_1:On&COVERAGE_LEVEL_2:On  NULL  NULL  NULL  NULL  NULL  NULL  44  471\n45  4C-CUEC51-07-IC  False  Normal  Normal  TRUE  COVERAGE_LEVEL_0:On&COVERAGE_LEVEL_1:On&COVERAGE_LEVEL_2:On  NULL  NULL  NULL  NULL  NULL  NULL  45  473\n129  4C-CUEC51-18-I  False  Normal  Normal  FALSE  NULL  3  Not configure  NULL  1575  15M  15M  129  49\n130  4C-CUEC51-18-J  False  Normal  Normal  FALSE  NULL  3  Not configure  NULL  1575  15M  15M  130  48\n131  4C-CUEC51-18-K  False  Normal  Normal  FALSE  NULL  3  Not configure  NULL  1575  15M  15M  131  50\nLST PCCFREQCFG:;\nPCC Downlink EARFCN  Preferred PCC Priority\n525  7  -105  -20  7  -105  -20\n1425  1  -105  -20  1  -105  -20\n1575  1  -105  -20  1  -105  -20\n3150  1  -105  -20  1  -105  -20\nLST SCCFREQCFG:;\n1425  1575  1  0  0  75  50  Auto  65535  0  111111  65535  PRED_RMV_SCC_FLAG:Off  0\n1425  3150  6  0  0  75  50  Auto  65535  0  111111  65535  PRED_RMV_SCC_FLAG:Off  0\n1575  1425  1  0  0  75  50  Auto  65535  0  111111  65535  PRED_RMV_SCC_FLAG:Off  0\n3150  1425  6  0  0  75  50  Auto  65535  0  111111  65535  PRED_RMV_SCC_FLAG:Off  0";
  var MBW = [
    ["1.4M", "MBW6"],
    ["3M", "MBW15"],
    ["5M", "MBW25"],
    ["10M", "MBW50"],
    ["15M", "MBW75"],
    ["20M", "MBW100"]
  ];
  var MBW_CODE = {};
  MBW.forEach(function (m) {
    MBW_CODE[m[0]] = m[1];
  });
  var QOFF = [-24, -22, -20, -18, -16, -14, -12, -10, -8, -6, -5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24];
  var BANDS = [
    [1, 0, 599, 2110],
    [2, 600, 1199, 1930],
    [3, 1200, 1949, 1805],
    [4, 1950, 2399, 2110],
    [5, 2400, 2649, 869],
    [7, 2750, 3449, 2620],
    [8, 3450, 3799, 925],
    [12, 5010, 5179, 729],
    [17, 5730, 5849, 734],
    [20, 6150, 6449, 791],
    [26, 8690, 9039, 859],
    [28, 9210, 9659, 758],
    [38, 37750, 38249, 2570],
    [40, 38650, 39649, 2300],
    [41, 39650, 41589, 2496],
    [42, 41590, 43589, 3400],
    [43, 43590, 45589, 3600],
    [66, 66436, 67335, 2110]
  ];

  // Estado da aba (nomes curtos): S = tudo o que foi lido e editado — cells (células), freqs (EUTRANINTERNFREQ por célula),
  // site (frequências do site), act (ações RMV/ADD na matriz), ovr/mod (offset/prio editados), pcc/scc e caAct (CA), manCols (colunas manuais).
  // hist = pilha do Desfazer. K(cid, dl) = chave "célula|DL" das casas da matriz.
  var S = {};
  var hist = [];
  var $ = function (id) {
    return document.getElementById(id);
  };
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  // banda LTE e frequência DL (MHz) de um EARFCN pela tabela BANDS
  function bandOf(n) {
    n = +n;
    for (var i = 0; i < BANDS.length; i++) {
      var b = BANDS[i];
      if (n >= b[1] && n <= b[2]) return { band: b[0], mhz: (b[3] + 0.1 * (n - b[1])).toFixed(1) };
    }
    return null;
  }
  function bandNo(n) {
    var b = bandOf(n);
    return b ? b.band : 0;
  }
  function bandTxt(n) {
    var b = bandOf(n);
    return b ? "B" + b.band + " · " + b.mhz : "—";
  }
  function offNum(s) {
    var m = String(s).match(/-?\d+/);
    return m ? parseInt(m[0], 10) : 0;
  }
  function mbwVal(m) {
    return parseFloat(m) || 0;
  }
  function K(c, d) {
    return c + "|" + d;
  }
  function maxF() {
    var v = parseInt($("optMax").value, 10);
    return v >= 1 && v <= 8 ? v : 8;
  }
  function snap() {
    hist.push(JSON.stringify({ act: S.act, ovr: S.ovr, cols: S.manCols, bd: S.bandDef, ca: S.caAct, pp: S.pccPrm, md: S.mod }));
    if (hist.length > 80) hist.shift();
  }
  // desfaz a última edição da matriz/CA/clonar (pilha hist)
  function undo() {
    if (!hist.length) return;
    var h = JSON.parse(hist.pop());
    S.act = h.act;
    S.ovr = h.ovr;
    S.manCols = h.cols;
    S.bandDef = h.bd;
    S.caAct = h.ca || {};
    S.pccPrm = h.pp || {};
    S.mod = h.md || {};
    renderAll();
  }

  /* ---------- parser ---------- */
  var RE_FREQ =
    /^\s*(\d+)\s+(\d+)\s+(Not configure|Configure)\s+(\S+)\s+(Not configure|Configure)\s+(\S+)\s+(\S+)\s+(Not configure|Configure)\s+(\S+)\s+(\S+)\s+(\S+)\s+(-?\d+dB)/;
  var RE_CELL =
    /^\s*(\d+)\s+(\S+)\s+(True|False)\s+(\S+)\s+(\S+)\s+(TRUE|FALSE)\s+(\S+)\s+(\S+)\s+(Not configure|Configure|NULL)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\S+)\s+(\d+)\s+(\d+)/i;
  // lê a Rodada 1 (texto) e monta o estado da aba: células, EUTRANINTERNFREQ, PCC/SCC, frequências do site e externas
  function parse(txt) {
    txt = txt
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/\r/g, "")
      .replace(/\\_/g, "_")
      .replace(/\\\*/g, "*");
    var cells = {},
      order = [],
      freqs = {},
      ne = "",
      nF = 0,
      sec = "",
      pcc = {},
      scc = {},
      caSeen = { p: false, s: false };
    txt.split("\n").forEach(function (l) {
      var m;
      if (!ne) {
        m = l.match(/^\s*\+\+\+\s+(\S+)/);
        if (m) ne = m[1];
      }
      m = l.match(/\b(?:LST|DSP)\s+([A-Z0-9]+)\s*:/i);
      if (m) {
        sec = m[1].toUpperCase();
        if (sec === "PCCFREQCFG") caSeen.p = true;
        if (sec === "SCCFREQCFG") caSeen.s = true;
        return;
      }
      if (sec === "PCCFREQCFG") {
        m = l.match(/^\s*(\d+)\s+(\d+)\s+(-?\d+)\s+(-?\d+)\s+(\d+)\b/);
        if (m) {
          pcc[m[1]] = { dl: m[1], prio: +m[2], nsa: +m[5] };
        }
        return;
      }
      if (sec === "SCCFREQCFG") {
        m = l.match(/^\s*(\d+)\s+(\d+)\s+(\d+)\s+(-?\d+)\s+(-?\d+)\b/);
        if (m) {
          scc[m[1] + ">" + m[2]] = { p: m[1], s: m[2], prio: +m[3], a2: +m[4], a4: +m[5] };
        }
        return;
      }
      m = l.match(RE_FREQ);
      if (m) {
        var c = m[1];
        freqs[c] = freqs[c] || {};
        if (!freqs[c][m[2]]) {
          freqs[c][m[2]] = { dl: m[2], prio: parseInt(m[6], 10), mbw: m[11], off: offNum(m[12]) };
          nF++;
        }
        return;
      }
      m = l.match(RE_CELL);
      if (m) {
        var id = m[1];
        if (!cells[id]) order.push(id);
        cells[id] = {
          id: id,
          name: m[2],
          nb: /TRUE/i.test(m[6]),
          band: m[8],
          dl: m[11] === "NULL" ? null : m[11],
          bw: m[13] === "NULL" ? null : m[13],
          pci: m[15]
        };
      }
    });
    Object.keys(freqs).forEach(function (c) {
      if (!cells[c]) {
        cells[c] = { id: c, name: "(fora do LST CELL)", nb: false, dl: null, bw: null, pci: "", unknown: true };
        order.push(c);
      }
    });
    order.sort(function (a, b) {
      return a - b;
    });
    // group LTE by carrier order of appearance, NB-IoT at end
    var lte = order.filter(function (i) {
        return !cells[i].nb;
      }),
      nb = order.filter(function (i) {
        return cells[i].nb;
      });
    return { ne: ne, cells: cells, order: lte.concat(nb), freqs: freqs, nF: nF, pcc: pcc, scc: scc, caSeen: caSeen };
  }

  /* ---------- model ---------- */
  function isLte(id) {
    var c = S.cells[id];
    return c && !c.nb && !c.unknown && c.dl;
  }
  function exists(cid, dl) {
    return !!(S.freqs[cid] && S.freqs[cid][dl]);
  }
  function isMand(cid, dl) {
    return isLte(cid) && S.site[dl] && S.cells[cid].dl !== dl;
  }
  // estado de uma casa da matriz Célula × DL: serv (própria), keep, del, add (obrigatória), man (manual), miss, none
  function state(cid, dl) {
    var c = S.cells[cid],
      a = S.act[K(cid, dl)];
    if (c.dl === dl) return "serv";
    if (exists(cid, dl)) return a === "del" ? "del" : "keep";
    if (isMand(cid, dl)) return a === "noadd" ? "miss" : "add";
    return a === "add" ? "man" : "none";
  }
  // muda uma casa da matriz para o estado pedido (del/keep/add/none), gravando só o que difere do automático
  function setState(cid, dl, want) {
    // want: 'del'|'keep'|'add'|'none'
    var k = K(cid, dl),
      c = S.cells[cid];
    if (c.dl === dl) return;
    if (exists(cid, dl)) {
      if (want === "del") S.act[k] = "del";
      else if (want === "keep") delete S.act[k];
      return;
    }
    if (isMand(cid, dl)) {
      if (want === "add") delete S.act[k];
      else if (want === "none") S.act[k] = "noadd";
      return;
    }
    if (want === "add") S.act[k] = "add";
    else if (want === "none") {
      delete S.act[k];
      delete S.ovr[k];
    }
  }
  // próximo estado ao clicar numa casa (alterna manter↔RMV, adicionar↔não)
  function toggle(cid, dl) {
    var s = state(cid, dl);
    if (s === "keep") return "del";
    if (s === "del") return "keep";
    if (s === "add" || s === "man") return "none";
    if (s === "miss" || s === "none") return "add";
    return null;
  }
  // inheritance: same band in THIS cell (as imported). Tie: most frequent offset -> wider MBW -> closest EARFCN
  function inherit(cid, dl) {
    var b = bandNo(dl),
      refs = [];
    var f = S.freqs[cid] || {};
    Object.keys(f).forEach(function (d) {
      if (d !== dl && bandNo(d) === b) refs.push(f[d]);
    });
    if (refs.length) {
      var cnt = {};
      refs.forEach(function (r) {
        cnt[r.off] = (cnt[r.off] || 0) + 1;
      });
      refs.sort(function (x, y) {
        return cnt[y.off] - cnt[x.off] || mbwVal(y.mbw) - mbwVal(x.mbw) || Math.abs(x.dl - dl) - Math.abs(y.dl - dl);
      });
      return { off: refs[0].off, prio: refs[0].prio, src: "inh", ref: refs[0].dl };
    }
    var d = S.bandDef[b] || { off: 0, prio: 7 };
    return { off: d.off, prio: d.prio, src: "def", ref: "B" + b };
  }
  // Measurement BW da coluna: do site, da coluna manual ou o mais comum nas células
  function colMbw(dl) {
    if (S.site[dl]) return S.site[dl].mbw;
    if (S.manCols[dl] && S.manCols[dl].mbw) return S.manCols[dl].mbw;
    var cnt = {};
    Object.keys(S.freqs).forEach(function (c) {
      var f = S.freqs[c][dl];
      if (f) cnt[f.mbw] = (cnt[f.mbw] || 0) + 1;
    });
    var best = null;
    Object.keys(cnt).forEach(function (m) {
      if (!best || cnt[m] > cnt[best]) best = m;
    });
    return best || "20M";
  }
  // Offset/Prio que um ADD vai usar: valor fixo da coluna, editado na casa ou herdado da banda/célula
  function addParams(cid, dl) {
    var k = K(cid, dl),
      o = S.ovr[k],
      mc = S.manCols[dl],
      p;
    if (mc && mc.fix && !exists(cid, dl)) p = { off: mc.off, prio: mc.prio, src: "fix", ref: "fixo" };
    else p = inherit(cid, dl);
    var r = { off: p.off, prio: p.prio, mbw: colMbw(dl), src: p.src, ref: p.ref };
    if (o) {
      if (o.off != null) r.off = o.off;
      if (o.prio != null) r.prio = o.prio;
      if (o.mbw) r.mbw = o.mbw;
      r.src = "ed";
    }
    return r;
  }
  // MOD de uma relação existente (offset/prio editados) ou null
  function modOf(cid, dl) {
    var f = S.freqs[cid] && S.freqs[cid][dl],
      m = S.mod && S.mod[K(cid, dl)];
    if (!f || !m) return null;
    var r = { prio: m.prio != null ? m.prio : f.prio, off: m.off != null ? m.off : f.off };
    return r.prio !== f.prio || r.off !== f.off ? r : null;
  }
  function effEx(cid, dl) {
    var f = S.freqs[cid][dl],
      m = modOf(cid, dl);
    return m ? { dl: f.dl, mbw: f.mbw, prio: m.prio, off: m.off } : f;
  }
  // colunas da matriz: todas as DL EARFCN (das células, do site e manuais) em ordem
  function columns() {
    var set = {};
    Object.keys(S.freqs).forEach(function (c) {
      Object.keys(S.freqs[c]).forEach(function (d) {
        set[d] = 1;
      });
    });
    Object.keys(S.site).forEach(function (d) {
      set[d] = 1;
    });
    Object.keys(S.manCols).forEach(function (d) {
      set[d] = 1;
    });
    return Object.keys(set).sort(function (a, b) {
      return a - b;
    });
  }
  // contadores de uma linha da matriz (mantém, RMV, ADD, faltando)
  function rowStats(cid, cols) {
    var keep = 0,
      del = 0,
      add = 0,
      miss = 0,
      cur = 0;
    cols.forEach(function (d) {
      var s = state(cid, d);
      if (s === "keep") {
        keep++;
        cur++;
      } else if (s === "del") {
        del++;
        cur++;
      } else if (s === "add" || s === "man") add++;
      else if (s === "miss") miss++;
    });
    return { cur: cur, del: del, add: add, miss: miss, fin: keep + add, over: keep + add > maxF() };
  }

  /* ---------- render matrix ---------- */
  function visibleRows(cols) {
    var v = $("fltView").value;
    return S.order.filter(function (id) {
      var c = S.cells[id],
        st = rowStats(id, cols);
      if (v === "lte") return !c.nb;
      if (v === "pend") return st.over || st.miss > 0;
      if (v === "chg") return st.del + st.add > 0;
      return true;
    });
  }
  // desenha a matriz Célula × DL EARFCN com legenda de cores e cabeçalho RMV/ADD em todas
  function renderMatrix() {
    var cols = columns(),
      rows = visibleRows(cols),
      h = "<thead><tr>";
    h += '<th class="stk c0 fh">Cell</th><th class="stk c1 fh">Nome</th><th class="stk c2 fh">Servidora</th>';
    cols.forEach(function (d) {
      var have = 0,
        dels = 0,
        elig = 0,
        adds = 0;
      S.order.forEach(function (id) {
        var s = state(id, d);
        if (s === "keep" || s === "del") {
          have++;
          if (s === "del") dels++;
        }
        if (isLte(id) && S.cells[id].dl !== d && !exists(id, d)) {
          elig++;
          if (s === "add" || s === "man") adds++;
        }
      });
      var site = !!S.site[d],
        man = !!S.manCols[d];
      h +=
        '<th class="colh' +
        (site ? " sitecol" : "") +
        '"><div class="ear">' +
        d +
        '</div><div class="bd">' +
        bandTxt(d) +
        " · " +
        colMbw(d) +
        "</div>" +
        "<div>" +
        (site
          ? '<span class="tag t-site">SITE</span>'
          : man
            ? '<span class="tag u-bg-man u-c-c-info-text">NOVA</span>'
            : '<span class="tag t-ext">EXTERNA</span>') +
        (man && !have ? ' <button type="button" class="ghost sm" data-rmcol="' + d + '" title="Remover coluna">✕</button>' : "") +
        "</div>" +
        '<div class="cnt">' +
        have +
        ' cél. configuradas</div><div class="bulk">' +
        '<label class="r' +
        (have ? "" : " dis") +
        '" title="Marca RMV desta DL em todas as células onde está configurada"><input type="checkbox" data-bulkdel="' +
        d +
        '"' +
        (have && dels === have ? " checked" : "") +
        (have ? "" : " disabled") +
        ">RMV todas (" +
        dels +
        "/" +
        have +
        ")</label>" +
        '<label class="a' +
        (elig ? "" : " dis") +
        '" title="Adiciona esta DL em todas as células LTE que não a possuem"><input type="checkbox" data-bulkadd="' +
        d +
        '"' +
        (elig && adds === elig ? " checked" : "") +
        (elig ? "" : " disabled") +
        ">ADD todas (" +
        adds +
        "/" +
        elig +
        ")</label>" +
        "</div></th>";
    });
    h += '<th class="fh">Final</th><th class="fh">Ações</th></tr></thead><tbody>';
    var prevDl = null;
    rows.forEach(function (id) {
      var c = S.cells[id],
        st = rowStats(id, cols),
        grp = prevDl !== null && c.dl !== prevDl;
      prevDl = c.dl;
      h +=
        '<tr class="' +
        (grp ? "grp " : "") +
        (st.over ? "over" : "") +
        '"><td class="stk c0 mono"><b>' +
        id +
        '</b></td><td class="stk c1">' +
        esc(c.name) +
        (c.nb ? ' <span class="tag t-nb">NB</span>' : "") +
        "</td>" +
        '<td class="stk c2 mono">' +
        (c.dl ? c.dl + ' <span class="mute">' + c.bw + "</span>" : "—") +
        "</td>";
      cols.forEach(function (d) {
        var s = state(id, d),
          txt = "",
          cls = "x " + s;
        if (s === "serv") txt = "serv";
        else if (s === "keep" || s === "del") {
          var f = S.freqs[id][d],
            mm = s === "keep" && modOf(id, d);
          txt = mm ? mm.off + "<small>MOD P" + mm.prio + "</small>" : f.off + "<small>" + f.mbw + " · P" + f.prio + "</small>";
          if (mm) cls += " modc";
        } else if (s === "add" || s === "man") {
          var p = addParams(id, d);
          txt =
            p.off +
            "<small>P" +
            p.prio +
            " ADD " +
            (p.src === "inh" ? "⇐" + p.ref : p.src === "def" ? "padrão" : p.src === "fix" ? "fixo" : "edit.") +
            "</small>";
        } else if (s === "miss") txt = "falta";
        else txt = "+";
        h += '<td class="' + cls + '" tabindex="' + (s === "serv" ? -1 : 0) + '" data-c="' + id + '" data-d="' + d + '">' + txt + "</td>";
      });
      h +=
        '<td class="fin"><span class="meter ' +
        (st.over ? "m-err" : "m-ok") +
        '" title="atual → final">' +
        st.cur +
        "→" +
        st.fin +
        "/" +
        maxF() +
        "</span></td>" +
        '<td class="act">' +
        (c.dl && !c.nb
          ? '<button type="button" class="ghost sm" data-rep="' +
            id +
            '" title="Copia RMV/ADD desta linha para as células com DL ' +
            c.dl +
            '">Replicar p/ DL ' +
            c.dl +
            "</button>"
          : "") +
        "</td></tr>";
    });
    h += "</tbody>";
    $("mx").innerHTML = h;
  }

  /* ---------- add list ---------- */
  function optHtml(list, sel, fmt) {
    return list
      .map(function (v) {
        var val = Array.isArray(v) ? v[0] : v;
        return '<option value="' + val + '"' + (String(val) === String(sel) ? " selected" : "") + ">" + (fmt ? fmt(v) : val) + "</option>";
      })
      .join("");
  }
  // lista dos ADD que vão para o script (com origem do offset/prio)
  function renderAddList() {
    var cols = columns(),
      h =
        "<tr><th>Cell</th><th>Nome</th><th>DL EARFCN</th><th>Banda</th><th>MBW</th><th>Offset(dB)</th><th>Prio</th><th>Origem</th><th></th></tr>",
      n = 0;
    S.order.forEach(function (id) {
      cols.forEach(function (d) {
        var s = state(id, d);
        if (s !== "add" && s !== "man") return;
        n++;
        var p = addParams(id, d),
          k = K(id, d);
        var srcTxt =
          p.src === "inh"
            ? "herdado de DL " + p.ref
            : p.src === "def"
              ? "padrão " + p.ref + " (sem ref. na célula)"
              : p.src === "fix"
                ? "valor fixo da coluna"
                : "editado";
        h +=
          '<tr><td class="mono"><b>' +
          id +
          "</b></td><td>" +
          esc(S.cells[id].name) +
          '</td><td class="mono"><b>' +
          d +
          "</b> " +
          (s === "add" ? '<span class="tag t-site">OBRIG</span>' : '<span class="tag u-bg-man u-c-c-info-text">MANUAL</span>') +
          "</td><td>" +
          bandTxt(d) +
          "</td>" +
          '<td><select data-ek="' +
          k +
          '" data-ef="mbw">' +
          optHtml(MBW, p.mbw) +
          "</select></td>" +
          '<td><select data-ek="' +
          k +
          '" data-ef="off">' +
          optHtml(QOFF, p.off) +
          "</select></td>" +
          '<td><input type="number" min="0" max="7" style="width:48px" data-ek="' +
          k +
          '" data-ef="prio" value="' +
          p.prio +
          '"></td>' +
          '<td class="src ' +
          p.src +
          '">' +
          srcTxt +
          "</td><td>" +
          (S.ovr[k] ? '<button type="button" class="ghost sm" data-rst="' + k + '" title="Voltar ao valor herdado">↺</button>' : "") +
          "</td></tr>";
      });
    });
    if (!n) h += '<tr><td colspan="9" class="mute">Nenhum ADD.</td></tr>';
    $("al").innerHTML = h;
  }
  // padrões de Offset/Prio por banda (editáveis)
  function renderBandDef() {
    var bands = {};
    columns().forEach(function (d) {
      var b = bandNo(d);
      if (b) bands[b] = 1;
    });
    var h = "";
    Object.keys(bands)
      .sort(function (a, b) {
        return a - b;
      })
      .forEach(function (b) {
        var d = S.bandDef[b] || { off: 0, prio: 7 };
        h +=
          '<label class="f">B' +
          b +
          ' Offset / Prio<span class="row u-gap-4"><select data-bd="' +
          b +
          '" data-bf="off">' +
          optHtml(QOFF, d.off) +
          '</select><input type="number" min="0" max="7" style="width:48px" data-bd="' +
          b +
          '" data-bf="prio" value="' +
          d.prio +
          '"></span></label>';
      });
    $("bandDef").innerHTML = h;
  }

  /* ---------- script ---------- */
  function addCmd(cid, d, p) {
    var s =
      "ADD EUTRANINTERNFREQ:LOCALCELLID=" +
      cid +
      ",DLEARFCN=" +
      d +
      ",ULEARFCNCFGIND=NOT_CFG,CELLRESELPRIORITYCFGIND=CFG,CELLRESELPRIORITY=" +
      p.prio +
      ",SPEEDDEPENDSPCFGIND=NOT_CFG,MEASBANDWIDTH=" +
      (MBW_CODE[p.mbw] || p.mbw);
    if ($("optQoff").value === "1") s += ",QOFFSETFREQ=dB" + p.off;
    return s + ",PMAXCFGIND=NOT_CFG,QQUALMINCFGIND=NOT_CFG,INTERFREQCIOADJLIMITCFGIND=NOT_CFG;";
  }
  // script da matriz: RMV, ADD e MOD de EUTRANINTERNFREQ (por célula ou por tipo) + avisos
  function buildScript() {
    var cols = columns(),
      cm = $("optCmt").value === "1",
      byType = $("optOrder").value === "type",
      out = [],
      R = [],
      A = [],
      warns = [],
      nR = 0,
      nA = 0;
    if (cm) out.push("// ===== EUTRANINTERNFREQ - " + (S.ne || "NE") + " - " + new Date().toLocaleString("pt-BR") + " =====");
    S.order.forEach(function (id) {
      var c = S.cells[id],
        st = rowStats(id, cols),
        r = [],
        a = [];
      cols.forEach(function (d) {
        var s = state(id, d);
        if (s === "keep") {
          var mm = modOf(id, d);
          if (mm)
            a.push(
              "MOD EUTRANINTERNFREQ:LOCALCELLID=" +
                id +
                ",DLEARFCN=" +
                d +
                ",CELLRESELPRIORITYCFGIND=CFG,CELLRESELPRIORITY=" +
                mm.prio +
                ",QOFFSETFREQ=dB" +
                mm.off +
                ";"
            );
        }
        if (s === "del") r.push("RMV EUTRANINTERNFREQ:LOCALCELLID=" + id + ",DLEARFCN=" + d + ";");
        if (s === "add" || s === "man") {
          var p = addParams(id, d);
          a.push(addCmd(id, d, p) + (cm && p.src === "inh" ? "  // offset/prio herdados de DL " + p.ref : ""));
        }
        if (s === "miss") warns.push("Cell " + id + ": DL " + d + " (freq. do site) não adicionada");
      });
      if (st.over) warns.push("Cell " + id + " (" + c.name + "): final " + st.fin + " > " + maxF());
      if (!r.length && !a.length) return;
      nR += r.length;
      nA += a.length;
      if (byType) {
        if (r.length) {
          if (cm) R.push("// Cell " + id + " - " + c.name);
          R.push.apply(R, r);
        }
        if (a.length) {
          if (cm) A.push("// Cell " + id + " - " + c.name);
          A.push.apply(A, a);
        }
      } else {
        if (cm) {
          out.push("");
          out.push(
            "// Cell " +
              id +
              " - " +
              c.name +
              " (DL " +
              (c.dl || "NB-IoT") +
              ") : " +
              st.cur +
              " -> " +
              st.fin +
              (st.over ? "  !!! ACIMA DO LIMITE" : "")
          );
        }
        out.push.apply(out, r);
        out.push.apply(out, a);
      }
    });
    if (byType) {
      if (R.length) {
        if (cm) {
          out.push("");
          out.push("// ----- REMOÇÕES -----");
        }
        out.push.apply(out, R);
      }
      if (A.length) {
        if (cm) {
          out.push("");
          out.push("// ----- ADIÇÕES -----");
        }
        out.push.apply(out, A);
      }
    }
    var ca = { lines: [], n: 0 };
    if ($("optCa").value === "1") {
      ca = caScript(cm);
      out.push.apply(out, ca.lines);
      caWarns().forEach(function (w) {
        warns.push(w);
      });
    }
    if (nR + nA + ca.n) {
      if (cm) {
        out.push("");
        out.push("// ----- VERIFICAÇÃO -----");
      }
      if (nR + nA) out.push("LST EUTRANINTERNFREQ:;");
      if (ca.n) {
        out.push("LST PCCFREQCFG:;");
        out.push("LST SCCFREQCFG:;");
      }
    } else if (cm) out.push("// Nenhuma alteração.");
    nA += 0;
    $("out").value = out.join("\n");
    var nM = out.filter(function (l) {
      return /^MOD EUTRANINTERNFREQ/.test(l);
    }).length;
    $("outStat").textContent = nR + " RMV · " + nM + " MOD · " + (nA - nM) + " ADD" + (ca.n ? " · CA: " + ca.n + " cmd" : "");
    $("warnBox").innerHTML = warns.length
      ? '<div class="msg err"><b>Atenção (' + warns.length + "):</b><br>" + warns.map(esc).join("<br>") + "</div>"
      : nR + nA
        ? '<div class="msg ok">Todas as células LTE com as frequências do site e dentro do limite de ' + maxF() + ".</div>"
        : "";
  }

  /* ---------- Carrier Aggregation ---------- */
  function siteDls() {
    return Object.keys(S.site).sort(function (a, b) {
      return a - b;
    });
  }
  // colunas da matriz de CA: frequências do site + PCC/SCC já configuradas
  function caCols() {
    var set = {};
    siteDls().forEach(function (d) {
      set[d] = 1;
    });
    Object.keys(S.pcc).forEach(function (d) {
      set[d] = 1;
    });
    Object.keys(S.scc).forEach(function (k) {
      set[S.scc[k].p] = 1;
      set[S.scc[k].s] = 1;
    });
    return Object.keys(set).sort(function (a, b) {
      return a - b;
    });
  }
  // estado de uma frequência como PCC (keep/del/add/man/miss/none)
  function pState(d) {
    var a = S.caAct["P|" + d];
    if (S.pcc[d]) return a === "del" ? "del" : "keep";
    if (S.site[d]) return a === "noadd" ? "miss" : "add";
    return a === "add" ? "man" : "none";
  }
  // estado de um par PCC → SCC
  function sState(p, s) {
    if (p === s) return "serv";
    var k = p + ">" + s,
      a = S.caAct["S|" + k];
    if (S.scc[k]) return a === "del" ? "del" : "keep";
    if (S.site[p] && S.site[s]) return a === "noadd" ? "miss" : "add";
    return a === "add" ? "man" : "none";
  }
  // próximo estado ao clicar numa casa da matriz de CA
  function caToggle(cur) {
    return cur === "keep"
      ? "del"
      : cur === "del"
        ? "keep"
        : cur === "add" || cur === "man"
          ? "none"
          : cur === "miss" || cur === "none"
            ? "add"
            : null;
  }
  // grava a ação de CA só quando difere do automático
  function caSet(key, exists, isSite, want) {
    if (exists) {
      if (want === "del") S.caAct[key] = "del";
      else delete S.caAct[key];
      return;
    }
    if (isSite) {
      if (want === "none") S.caAct[key] = "noadd";
      else delete S.caAct[key];
      return;
    }
    if (want === "add") S.caAct[key] = "add";
    else delete S.caAct[key];
  }
  function pFinal(d) {
    var s = pState(d);
    return s === "keep" || s === "add" || s === "man";
  }
  // parâmetros de uma PCC (prioridade e NSA) editados ou padrão
  function pPrm(d) {
    var o = S.pccPrm[d] || {},
      dp = clamp7($("caDefPrio").value, 7),
      dn = clamp7($("caDefNsa").value, 7);
    return { prio: o.prio != null ? o.prio : dp, nsa: o.nsa != null ? o.nsa : dn };
  }
  function clamp7(v, def) {
    v = parseInt(v, 10);
    return v >= 0 && v <= 7 ? v : def;
  }
  // desenha a matriz de CA (PCC × SCC) com os avisos de comandos que faltaram
  function renderCa() {
    var cols = caCols(),
      info = "";
    if (!S.caSeen.p || !S.caSeen.s)
      info =
        '<div class="msg info">' +
        (!S.caSeen.p ? "<b>LST PCCFREQCFG</b> " : "") +
        (!S.caSeen.p && !S.caSeen.s ? "e " : "") +
        (!S.caSeen.s ? "<b>LST SCCFREQCFG</b> " : "") +
        "não encontrado(s) na entrada — tudo é tratado como inexistente (ADD pode falhar se já existir).</div>";
    if (siteDls().length < 2) info += '<div class="msg err">Site com menos de 2 portadoras LTE — sem combinação de CA.</div>';
    $("caInfo").innerHTML = info;
    if (!cols.length) {
      $("caMx").innerHTML = '<tr><td class="mute">Sem frequências.</td></tr>';
      return;
    }
    var h = '<thead><tr><th class="rh">PCC ↓ · SCC →</th><th>PCC cfg</th><th>Pref. prio</th><th>NSA prio</th>';
    cols.forEach(function (d) {
      h +=
        '<th><div class="mono u-fs-13 u-fw-700">' +
        d +
        '</div><div class="mute u-fs-10">' +
        bandTxt(d) +
        "</div>" +
        (S.site[d] ? '<span class="tag t-site">SITE</span>' : '<span class="tag t-ext">EXT</span>') +
        "</th>";
    });
    h += "</tr></thead><tbody>";
    cols.forEach(function (p) {
      var ps = pState(p),
        pc = S.pcc[p],
        pp = pPrm(p),
        edit = ps === "add" || ps === "man";
      var ptxt =
        ps === "keep" ? "existe" : ps === "del" ? "RMV" : ps === "add" ? "ADD" : ps === "man" ? "ADD" : ps === "miss" ? "falta" : "+";
      h +=
        '<tr><th class="rh"><span class="mono u-fs-13">' +
        p +
        '</span> <span class="mute">' +
        bandTxt(p) +
        "</span></th>" +
        '<td class="x ' +
        ps +
        '" tabindex="0" data-pcc="' +
        p +
        '">' +
        ptxt +
        "</td>" +
        "<td>" +
        (edit
          ? '<input type="number" min="0" max="7" data-pp="' + p + '" data-pf="prio" value="' + pp.prio + '">'
          : pc
            ? '<span class="mono">' + pc.prio + "</span>"
            : "—") +
        "</td>" +
        "<td>" +
        (edit
          ? '<input type="number" min="0" max="7" data-pp="' + p + '" data-pf="nsa" value="' + pp.nsa + '">'
          : pc
            ? '<span class="mono">' + pc.nsa + "</span>"
            : "—") +
        "</td>";
      cols.forEach(function (s) {
        var st = sState(p, s),
          t = "";
        if (st === "serv") {
          h += '<td class="x serv">—</td>';
          return;
        }
        var e = S.scc[p + ">" + s];
        t = st === "keep" || st === "del" ? String(e.prio) : st === "add" || st === "man" ? "ADD" : st === "miss" ? "falta" : "+";
        h +=
          '<td class="x ' +
          st +
          '" tabindex="0" data-sp="' +
          p +
          '" data-ss="' +
          s +
          '" title="PCC ' +
          p +
          " → SCC " +
          s +
          (e ? " · prio " + e.prio + " · A2 " + e.a2 + " · A4 " + e.a4 : "") +
          '">' +
          t +
          "</td>";
      });
      h += "</tr>";
    });
    $("caMx").innerHTML = h + "</tbody>";
  }
  // script de CA: RMV/ADD de PCCFREQCFG e SCCFREQCFG
  function caScript(cm) {
    var cols = caCols(),
      rS = [],
      rP = [],
      aP = [],
      aS = [],
      L = [];
    cols.forEach(function (p) {
      cols.forEach(function (s) {
        if (p === s) return;
        var st = sState(p, s);
        if (st === "del") rS.push("RMV SCCFREQCFG:PCCDLEARFCN=" + p + ",SCCDLEARFCN=" + s + ";");
        if (st === "add" || st === "man") aS.push("ADD SCCFREQCFG:PCCDLEARFCN=" + p + ",SCCDLEARFCN=" + s + ";");
      });
    });
    cols.forEach(function (d) {
      var st = pState(d);
      if (st === "del") rP.push("RMV PCCFREQCFG:PCCDLEARFCN=" + d + ";");
      if (st === "add" || st === "man") {
        var pp = pPrm(d);
        aP.push("ADD PCCFREQCFG:PCCDLEARFCN=" + d + ",PREFERREDPCCPRIORITY=" + pp.prio + ",NSAPCCANCHORINGPRIORITY=" + pp.nsa + ";");
      }
    });
    var n = rS.length + rP.length + aP.length + aS.length;
    if (!n) return { lines: [], n: 0 };
    if (cm) {
      L.push("");
      L.push("// ===== CARRIER AGGREGATION - freq. do site: " + siteDls().join(", ") + " =====");
    }
    if (rS.length) {
      if (cm) L.push("// RMV SCC");
      L.push.apply(L, rS);
    }
    if (rP.length) {
      if (cm) L.push("// RMV PCC");
      L.push.apply(L, rP);
    }
    if (aP.length) {
      if (cm) L.push("// ADD PCC");
      L.push.apply(L, aP);
    }
    if (aS.length) {
      if (cm) L.push("// ADD SCC");
      L.push.apply(L, aS);
    }
    return { lines: L, n: n };
  }
  // avisos de CA (SCC sem PCC, frequência fora do site…)
  function caWarns() {
    var w = [],
      cols = caCols();
    cols.forEach(function (p) {
      cols.forEach(function (s) {
        if (p === s) return;
        var st = sState(p, s);
        if ((st === "add" || st === "man" || st === "keep") && !pFinal(p))
          w.push("CA: SCC " + p + "→" + s + " sem PCCFREQCFG " + p + " configurado");
        if (st === "miss") w.push("CA: par do site " + p + "→" + s + " não adicionado");
      });
    });
    siteDls().forEach(function (d) {
      if (pState(d) === "miss") w.push("CA: PCC " + d + " (freq. do site) não adicionado");
    });
    return w;
  }
  var caMx = $("caMx");
  // clique numa casa da matriz de CA
  function caClick(td) {
    if (!td) return;
    var p, s, cur, want;
    if ((p = td.getAttribute("data-pcc"))) {
      cur = pState(p);
      want = caToggle(cur);
      if (!want) return;
      snap();
      caSet("P|" + p, !!S.pcc[p], !!S.site[p], want);
      renderAll();
      return;
    }
    p = td.getAttribute("data-sp");
    s = td.getAttribute("data-ss");
    if (!p) return;
    cur = sState(p, s);
    want = caToggle(cur);
    if (!want) return;
    snap();
    caSet("S|" + p + ">" + s, !!S.scc[p + ">" + s], !!(S.site[p] && S.site[s]), want);
    renderAll();
    var nt = caMx.querySelector('td[data-sp="' + p + '"][data-ss="' + s + '"]');
    if (nt) nt.focus();
  }
  caMx.addEventListener("click", function (e) {
    caClick(e.target.closest("td.x"));
  });
  caMx.addEventListener("keydown", function (e) {
    var td = e.target.closest("td.x");
    if (td && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      caClick(td);
    }
  });
  caMx.addEventListener("change", function (e) {
    var t = e.target,
      d = t.getAttribute("data-pp");
    if (!d) return;
    snap();
    var o = S.pccPrm[d] || {};
    o[t.getAttribute("data-pf")] = clamp7(t.value, 7);
    S.pccPrm[d] = o;
    renderAll();
  });
  $("btnCaAll").addEventListener("click", function () {
    snap();
    Object.keys(S.caAct).forEach(function (k) {
      if (S.caAct[k] === "noadd") delete S.caAct[k];
    });
    renderAll();
  });
  $("btnCaNone").addEventListener("click", function () {
    snap();
    var c = caCols();
    c.forEach(function (p) {
      if (!S.pcc[p] && S.site[p]) S.caAct["P|" + p] = "noadd";
      else if (!S.pcc[p]) delete S.caAct["P|" + p];
      c.forEach(function (s) {
        if (p === s) return;
        var k = p + ">" + s;
        if (!S.scc[k]) {
          if (S.site[p] && S.site[s]) S.caAct["S|" + k] = "noadd";
          else delete S.caAct["S|" + k];
        }
      });
    });
    renderAll();
  });
  $("btnCaApplyDef").addEventListener("click", function () {
    snap();
    Object.keys(S.pccPrm).forEach(function (d) {
      if (!S.pcc[d]) delete S.pccPrm[d];
    });
    renderAll();
  });
  ["optCa", "caDefPrio", "caDefNsa"].forEach(function (id) {
    $(id).addEventListener("change", renderAll);
  });

  /* ---------- Clone / Redeclarar ---------- */
  function clTarget(id) {
    var v = S.clMap[id];
    return v != null && v !== "" ? String(v) : id;
  }
  function clIsSel(id) {
    return S.clSel[id] !== undefined ? S.clSel[id] : !S.cells[id].unknown;
  }
  // frequências de uma célula para o Clonar (importadas do site ou da coluna da matriz)
  function clEntries(id) {
    // list of {dl,prio,mbw,off}
    var res = [];
    if ($("clBase").value === "imp") {
      var f = S.freqs[id] || {};
      Object.keys(f)
        .sort(function (a, b) {
          return a - b;
        })
        .forEach(function (d) {
          res.push(f[d]);
        });
      return res;
    }
    columns().forEach(function (d) {
      var s = state(id, d);
      if (s === "keep") {
        res.push(effEx(id, d));
      } else if (s === "add" || s === "man") {
        var p = addParams(id, d);
        res.push({ dl: d, prio: p.prio, mbw: p.mbw, off: p.off });
      }
    });
    return res;
  }
  // tabela do Clonar (célula origem → LocalCellId destino)
  function renderClone() {
    var h =
        '<tr><th><input type="checkbox" id="clChkAll" aria-label="todas"></th><th>Cell origem</th><th>Nome</th><th>DL</th><th>Freq.</th><th>LocalCellId destino</th></tr>',
      all = true;
    S.order.forEach(function (id) {
      var c = S.cells[id],
        sel = clIsSel(id);
      if (!sel) all = false;
      h +=
        '<tr class="' +
        (sel ? "" : "off") +
        '"><td><input type="checkbox" data-cls="' +
        id +
        '"' +
        (sel ? " checked" : "") +
        '></td><td class="mono"><b>' +
        id +
        "</b></td><td>" +
        esc(c.name) +
        (c.nb ? ' <span class="tag t-nb">NB</span>' : "") +
        "</td>" +
        '<td class="mono">' +
        (c.dl || "—") +
        '</td><td class="mono">' +
        clEntries(id).length +
        "</td>" +
        '<td><input type="number" min="0" data-clm="' +
        id +
        '" value="' +
        esc(clTarget(id)) +
        '"></td></tr>';
    });
    $("clTbl").innerHTML = h;
    $("clChkAll").checked = all;
    var dls = {};
    S.order.forEach(function (id) {
      var c = S.cells[id];
      dls[c.nb ? "NB-IoT" : c.dl || "?"] = 1;
    });
    $("clChips").innerHTML = Object.keys(dls)
      .map(function (d) {
        return '<button type="button" class="ghost sm" data-cldl="' + d + '">DL ' + d + "</button>";
      })
      .join("");
    buildClone();
  }
  // script do Clonar: replica as EUTRANINTERNFREQ de uma célula para outra (com ou sem RMV antes)
  function buildClone() {
    var cm = $("optCmt").value === "1",
      re = $("clMode").value === "re",
      out = [],
      R = [],
      A = [],
      sel = S.order.filter(clIsSel),
      dup = {},
      warn = [];
    sel.forEach(function (id) {
      var t = clTarget(id);
      if (dup[t]) warn.push("LocalCellId destino " + t + " repetido");
      dup[t] = 1;
    });
    if (cm) {
      out.push(
        "// ===== CLONE " +
          (re ? "(RECRIAR NO SITE)" : "(SITE NOVO)") +
          " - origem " +
          (S.ne || "NE") +
          " - base: " +
          ($("clBase").value === "imp" ? "importado" : "estado final") +
          " - " +
          new Date().toLocaleString("pt-BR") +
          " ====="
      );
    }
    if (!sel.length) {
      $("clOut").value = (cm ? out.join("\n") + "\n" : "") + "// Nenhuma célula selecionada.";
      $("clStat").textContent = "";
      return;
    }
    if (re) {
      if (cm) {
        out.push("");
        out.push("// ----- RMV EUTRANINTERNFREQ (existentes) -----");
      }
      sel.forEach(function (id) {
        var f = S.freqs[id] || {},
          t = clTarget(id);
        Object.keys(f)
          .sort(function (a, b) {
            return a - b;
          })
          .forEach(function (d) {
            R.push("RMV EUTRANINTERNFREQ:LOCALCELLID=" + t + ",DLEARFCN=" + d + ";");
          });
      });
      out.push.apply(out, R);
    }
    if (cm) {
      out.push("");
      out.push("// ----- ADD EUTRANINTERNFREQ -----");
    }
    sel.forEach(function (id) {
      var c = S.cells[id],
        t = clTarget(id),
        e = clEntries(id);
      if (!e.length) return;
      if (cm) out.push("// Cell " + t + (t !== id ? " (origem " + id + ")" : "") + " - " + c.name + " (DL " + (c.dl || "NB-IoT") + ")");
      e.forEach(function (f) {
        A.push(1);
        out.push(addCmd(t, f.dl, { prio: f.prio, mbw: f.mbw, off: f.off }));
      });
    });
    var nCa = 0;
    if ($("clCa").value === "1") {
      var fs = {};
      sel.forEach(function (id) {
        var c = S.cells[id];
        if (c.dl && !c.nb) fs[c.dl] = 1;
      });
      var ff = Object.keys(fs).sort(function (a, b) {
          return a - b;
        }),
        imp = $("clBase").value === "imp",
        cp = $("clSccP").value === "1",
        rP = [],
        rS = [],
        aP = [],
        aS = [];
      var pOk = function (d) {
        return imp ? !!S.pcc[d] : pFinal(d);
      };
      var sOk = function (p, s) {
        if (imp) return !!S.scc[p + ">" + s];
        var st = sState(p, s);
        return st === "keep" || st === "add" || st === "man";
      };
      if (re) {
        Object.keys(S.scc).forEach(function (k) {
          var e = S.scc[k];
          if (fs[e.p] && fs[e.s]) rS.push("RMV SCCFREQCFG:PCCDLEARFCN=" + e.p + ",SCCDLEARFCN=" + e.s + ";");
        });
        Object.keys(S.pcc).forEach(function (d) {
          if (fs[d]) rP.push("RMV PCCFREQCFG:PCCDLEARFCN=" + d + ";");
        });
      }
      ff.forEach(function (d) {
        if (!pOk(d)) return;
        var pc = S.pcc[d],
          pp = pc ? { prio: pc.prio, nsa: pc.nsa } : pPrm(d);
        aP.push("ADD PCCFREQCFG:PCCDLEARFCN=" + d + ",PREFERREDPCCPRIORITY=" + pp.prio + ",NSAPCCANCHORINGPRIORITY=" + pp.nsa + ";");
      });
      ff.forEach(function (p) {
        ff.forEach(function (s) {
          if (p === s || !sOk(p, s)) return;
          var e = S.scc[p + ">" + s];
          aS.push(
            "ADD SCCFREQCFG:PCCDLEARFCN=" +
              p +
              ",SCCDLEARFCN=" +
              s +
              (cp && e ? ",SCCPRIORITY=" + e.prio + ",SCCA2OFFSET=" + e.a2 + ",SCCA4OFFSET=" + e.a4 : "") +
              ";"
          );
          if (!pOk(p)) warn.push("CA: SCC " + p + "→" + s + " sem PCC " + p);
        });
      });
      nCa = rP.length + rS.length + aP.length + aS.length;
      if (nCa) {
        if (cm) {
          out.push("");
          out.push("// ----- CARRIER AGGREGATION (" + ff.join(", ") + ") -----");
        }
        out.push.apply(out, rS);
        out.push.apply(out, rP);
        out.push.apply(out, aP);
        out.push.apply(out, aS);
      }
    }
    if (cm) {
      out.push("");
      out.push("// ----- VERIFICAÇÃO -----");
    }
    out.push("LST EUTRANINTERNFREQ:;");
    if (nCa) {
      out.push("LST PCCFREQCFG:;");
      out.push("LST SCCFREQCFG:;");
    }
    if (warn.length) out.splice(1, 0, "// !!! " + warn.join(" | "));
    $("clOut").value = out.join("\n");
    $("clStat").textContent =
      sel.length +
      " células · " +
      R.length +
      " RMV · " +
      A.length +
      " ADD freq · CA: " +
      nCa +
      " cmd" +
      (warn.length ? " · ⚠ " + warn.length : "");
  }
  var clTbl = $("clTbl");
  clTbl.addEventListener("change", function (e) {
    var t = e.target,
      id;
    if (t.id === "clChkAll") {
      S.order.forEach(function (i) {
        S.clSel[i] = t.checked;
      });
      renderClone();
      return;
    }
    if ((id = t.getAttribute("data-cls"))) {
      S.clSel[id] = t.checked;
      renderClone();
      return;
    }
    if ((id = t.getAttribute("data-clm"))) {
      var v = parseInt(t.value, 10);
      if (v >= 0) S.clMap[id] = String(v);
      else {
        delete S.clMap[id];
        t.value = id;
      }
      buildClone();
    }
  });
  $("clChips").addEventListener("click", function (e) {
    var b = e.target.closest("[data-cldl]");
    if (!b) return;
    var d = b.getAttribute("data-cldl");
    var ids = S.order.filter(function (id) {
      var c = S.cells[id];
      return (c.nb ? "NB-IoT" : c.dl || "?") === d;
    });
    var on = !ids.every(clIsSel);
    ids.forEach(function (id) {
      S.clSel[id] = on;
    });
    renderClone();
  });
  $("clAll").addEventListener("click", function () {
    S.order.forEach(function (i) {
      S.clSel[i] = true;
    });
    renderClone();
  });
  $("clNone").addEventListener("click", function () {
    S.order.forEach(function (i) {
      S.clSel[i] = false;
    });
    renderClone();
  });
  $("clApplyOff").addEventListener("click", function () {
    var o = parseInt($("clOff").value, 10) || 0;
    S.order.forEach(function (id) {
      var v = +id + o;
      if (v >= 0) S.clMap[id] = String(v);
    });
    renderClone();
  });
  ["clMode", "clBase", "clCa", "clSccP"].forEach(function (id) {
    $(id).addEventListener("change", renderClone);
  });
  $("clCopy").addEventListener("click", function () {
    copyTxt($("clOut").value, this);
  });
  $("clDl").addEventListener("click", function () {
    dlTxt($("clOut").value, "CLONE_" + (S.ne || "NE"));
  });

  // redesenha toda a aba 4 (blocos 1 a 4 e 7)
  function renderAll() {
    renderMatrix();
    renderAddList();
    renderBandDef();
    renderCa();
    buildScript();
    renderClone();
  }

  /* ---------- process ---------- */
  function process() {
    var txt = $("rawIn").value;
    if (!txt.trim()) {
      $("parseMsg").textContent = "Cole o retorno ou carregue o arquivo.";
      return;
    }
    var r = parse(txt);
    if (!r.order.length) {
      // Site só 3G (sem LST CELL): blocos LTE (1–7) ficam escondidos e o bloco 8 (vizinhança 3G na RNC) continua ativo
      if (/\b(?:LST|DSP)\s+ULOCELL\b/i.test(txt) && /^\s*\d+\s+\S/m.test(txt)) {
        S = { ne: r.ne, only3g: true };
        hist = [];
        $("parseMsg").innerHTML =
          "<b>" + (r.ne || "NE") + "</b>: site só 3G (sem LST CELL) · Inter-Freq &amp; CA: só o bloco 8 (vizinhança 3G na RNC).";
        $("neLbl").textContent = (r.ne || "") + " · " + new Date().toLocaleDateString("pt-BR");
        $("work").classList.add("only3g");
        $("work").classList.remove("hidden");
        return;
      }
      S = {};
      $("parseMsg").textContent = "Nenhuma linha de LST CELL / LST EUTRANINTERNFREQ reconhecida.";
      $("work").classList.add("hidden");
      return;
    }
    $("work").classList.remove("only3g");
    S = {
      ne: r.ne,
      cells: r.cells,
      order: r.order,
      freqs: r.freqs,
      site: {},
      act: {},
      ovr: {},
      manCols: {},
      bandDef: {},
      pcc: r.pcc,
      scc: r.scc,
      caSeen: r.caSeen,
      caAct: {},
      pccPrm: {},
      clSel: {},
      clMap: {},
      mod: {}
    };
    hist = [];
    r.order.forEach(function (id) {
      var c = r.cells[id];
      if (c.dl && !c.nb && !S.site[c.dl]) S.site[c.dl] = { mbw: c.bw };
    });
    var nL = r.order.filter(isLte).length,
      noCell = !r.order.some(function (id) {
        return !r.cells[id].unknown;
      });
    $("parseMsg").innerHTML =
      "<b>" +
      (r.ne || "NE") +
      "</b>: " +
      r.order.length +
      " células (" +
      nL +
      " LTE) · " +
      r.nF +
      " EUTRANINTERNFREQ · " +
      Object.keys(r.pcc).length +
      " PCC · " +
      Object.keys(r.scc).length +
      " SCC" +
      (noCell ? ' · <span class="u-c-c-danger">LST CELL ausente</span>' : "");
    $("neLbl").textContent = (r.ne || "") + " · " + new Date().toLocaleDateString("pt-BR");
    $("work").classList.remove("hidden");
    renderAll();
  }

  /* ---------- events ---------- */

  var mx = $("mx");
  // clique numa casa da matriz (Shift = aplica na portadora inteira, mesmo DL)
  function cellAct(td, shift) {
    var id = td.getAttribute("data-c"),
      d = td.getAttribute("data-d"),
      want = toggle(id, d);
    if (!want) return;
    snap();
    var targets = [id];
    if (shift && S.cells[id].dl) {
      targets = S.order.filter(function (x) {
        return S.cells[x].dl === S.cells[id].dl && S.cells[x].nb === S.cells[id].nb;
      });
    }
    targets.forEach(function (t) {
      setState(t, d, want);
    });
    renderAll();
    var nt = mx.querySelector('td[data-c="' + id + '"][data-d="' + d + '"]');
    if (nt) nt.focus();
  }
  mx.addEventListener("click", function (e) {
    var td = e.target.closest("td.x");
    if (td) {
      var sh = e.shiftKey;
      clearTimeout(mx._t);
      mx._t = setTimeout(function () {
        cellAct(td, sh);
      }, 260);
      return;
    }
    var b = e.target.closest("[data-rep]");
    if (b) {
      snap();
      var src = b.getAttribute("data-rep"),
        dl = S.cells[src].dl;
      columns().forEach(function (d) {
        var s = state(src, d);
        var want =
          s === "del" ? "del" : s === "keep" ? "keep" : s === "add" || s === "man" ? "add" : s === "miss" || s === "none" ? "none" : null;
        if (!want) return;
        S.order.forEach(function (t) {
          if (t !== src && S.cells[t].dl === dl && !S.cells[t].nb) {
            setState(t, d, want);
            var o = S.ovr[K(src, d)];
            if (o) S.ovr[K(t, d)] = JSON.parse(JSON.stringify(o));
          }
        });
      });
      renderAll();
      return;
    }
    var rc = e.target.closest("[data-rmcol]");
    if (rc) {
      snap();
      var d = rc.getAttribute("data-rmcol");
      delete S.manCols[d];
      Object.keys(S.act).forEach(function (k) {
        if (k.split("|")[1] === d) {
          delete S.act[k];
          delete S.ovr[k];
        }
      });
      renderAll();
    }
  });
  mx.addEventListener("keydown", function (e) {
    var td = e.target.closest("td.x");
    if (td && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      cellAct(td, e.shiftKey);
    }
    if (td && e.key === "F2") {
      e.preventDefault();
      lteEdit(td);
    }
  });
  mx.addEventListener("dblclick", function (e) {
    var td = e.target.closest("td.x");
    if (!td) return;
    clearTimeout(mx._t);
    e.preventDefault();
    lteEdit(td);
  });
  // duplo clique numa casa: edita Offset/Prio no editor modal
  function lteEdit(td) {
    var id = td.getAttribute("data-c"),
      d = td.getAttribute("data-d"),
      s = state(id, d),
      k = K(id, d);
    if (s === "serv" || !window.TB_ED) return;
    if (s === "none" || s === "miss") {
      snap();
      setState(id, d, "add");
      renderAll();
      s = state(id, d);
    }
    var cur,
      ex = null;
    if (s === "keep" || s === "del") {
      ex = S.freqs[id][d];
      cur = effEx(id, d);
    } else {
      cur = addParams(id, d);
    }
    window.TB_ED.open({
      title: "EUTRANINTERNFREQ · Cell " + id + " → DL " + d + (ex ? " (existente → MOD)" : " (ADD)"),
      note: ex ? "Atual: Prio " + ex.prio + " · Offset " + ex.off + " dB. Alterar gera MOD EUTRANINTERNFREQ." : "Valores usados no ADD.",
      fields: [
        { k: "prio", label: "CELLRESELPRIORITY", type: "num", min: 0, max: 7, val: cur.prio },
        { k: "off", label: "QOFFSETFREQ (dB)", type: "sel", opts: QOFF, val: cur.off }
      ],
      onOk: function (v) {
        snap();
        if (ex) {
          if (v.prio === ex.prio && v.off === ex.off) delete S.mod[k];
          else S.mod[k] = { prio: v.prio, off: v.off };
          if (s === "del") delete S.act[k];
        } else {
          var o = S.ovr[k] || {};
          o.prio = v.prio;
          o.off = v.off;
          S.ovr[k] = o;
        }
        renderAll();
      },
      onReset: ex
        ? function () {
            snap();
            delete S.mod[k];
            renderAll();
          }
        : S.ovr[k]
          ? function () {
              snap();
              delete S.ovr[k];
              renderAll();
            }
          : null
    });
  }
  mx.addEventListener("change", function (e) {
    var t = e.target,
      d;
    if ((d = t.getAttribute("data-bulkdel"))) {
      snap();
      S.order.forEach(function (id) {
        if (exists(id, d)) setState(id, d, t.checked ? "del" : "keep");
      });
      renderAll();
    } else if ((d = t.getAttribute("data-bulkadd"))) {
      snap();
      S.order.forEach(function (id) {
        if (isLte(id) && S.cells[id].dl !== d && !exists(id, d)) setState(id, d, t.checked ? "add" : "none");
      });
      renderAll();
    }
  });
  // tooltip
  var tip = $("tip");
  mx.addEventListener("mousemove", function (e) {
    var td = e.target.closest("td.x");
    if (!td) {
      tip.style.display = "none";
      return;
    }
    var id = td.getAttribute("data-c"),
      d = td.getAttribute("data-d"),
      s = state(id, d),
      c = S.cells[id],
      h = "<b>Cell " + id + "</b> " + esc(c.name) + "<br>DL <b>" + d + "</b> · " + bandTxt(d) + " MHz<br>";
    if (s === "keep" || s === "del") {
      var f = S.freqs[id][d],
        mm = modOf(id, d);
      h +=
        "Existente: MBW " +
        f.mbw +
        " · Offset " +
        f.off +
        " dB · Prio " +
        f.prio +
        "<br>" +
        (mm ? "<b>MOD → Offset " + mm.off + " dB · Prio " + mm.prio + "</b><br>" : "") +
        (s === "del" ? '<b class="u-c-xff9a9a">Marcada para RMV</b> — clique para manter' : "Clique para marcar RMV");
    } else if (s === "add" || s === "man") {
      var p = addParams(id, d);
      h +=
        "ADD: MBW " +
        p.mbw +
        " · Offset " +
        p.off +
        " dB · Prio " +
        p.prio +
        "<br>" +
        (p.src === "inh"
          ? "Herdado de DL " + p.ref + " (mesma banda)"
          : p.src === "def"
            ? "Padrão da banda (célula sem ref.)"
            : p.src === "fix"
              ? "Valor fixo da coluna"
              : "Editado") +
        "<br>Clique para cancelar";
    } else if (s === "miss") h += "Frequência do site NÃO adicionada — clique para adicionar";
    else if (s === "none") h += "Clique para adicionar (offset herdado da banda)";
    else h += "Frequência servidora da célula";
    h += '<br><span style="opacity:.7">Shift+clique: toda a portadora · Duplo clique / F2: editar Prio e Offset</span>';
    tip.innerHTML = h;
    tip.style.display = "block";
    var x = e.clientX + 14,
      y = e.clientY + 14;
    if (x + 330 > innerWidth) x = e.clientX - 330;
    tip.style.left = x + "px";
    tip.style.top = y + "px";
  });
  mx.addEventListener("mouseleave", function () {
    tip.style.display = "none";
  });

  $("al").addEventListener("change", function (e) {
    var t = e.target,
      k = t.getAttribute("data-ek"),
      f = t.getAttribute("data-ef");
    if (!k) return;
    snap();
    var o = S.ovr[k] || {};
    if (f === "mbw") o.mbw = t.value;
    else if (f === "off") o.off = parseInt(t.value, 10);
    else {
      var v = parseInt(t.value, 10);
      if (!(v >= 0 && v <= 7)) v = 7;
      o.prio = v;
    }
    S.ovr[k] = o;
    renderAll();
  });
  $("al").addEventListener("click", function (e) {
    var b = e.target.closest("[data-rst]");
    if (b) {
      snap();
      delete S.ovr[b.getAttribute("data-rst")];
      renderAll();
    }
  });
  $("bandDef").addEventListener("change", function (e) {
    var t = e.target,
      b = t.getAttribute("data-bd"),
      f = t.getAttribute("data-bf");
    if (!b) return;
    snap();
    var d = S.bandDef[b] || { off: 0, prio: 7 };
    if (f === "off") d.off = parseInt(t.value, 10);
    else {
      var v = parseInt(t.value, 10);
      d.prio = v >= 0 && v <= 7 ? v : 7;
    }
    S.bandDef[b] = d;
    renderAll();
  });

  // new column
  $("nMbw").innerHTML = optHtml(MBW, "20M");
  $("nOff").innerHTML = optHtml(QOFF, 0);
  $("nMode").addEventListener("change", function () {
    var fx = this.value === "fix";
    $("nOff").disabled = !fx;
    $("nPrio").disabled = !fx;
  });
  $("nDl").addEventListener("input", function () {
    $("nInfo").textContent = this.value ? bandTxt(this.value) + " MHz" : "";
  });
  $("nDl").addEventListener("keydown", function (e) {
    if (e.key === "Enter") {
      e.preventDefault();
      $("btnNewCol").click();
    }
  });
  $("btnNewCol").addEventListener("click", function () {
    var v = parseInt($("nDl").value, 10);
    if (!(v >= 0 && v <= 262143)) {
      $("nInfo").innerHTML = '<span class="u-c-c-danger">DL EARFCN inválido</span>';
      return;
    }
    var d = String(v);
    if (columns().indexOf(d) >= 0 && !S.manCols[d]) {
      $("nInfo").innerHTML = '<span class="u-c-c-danger">Coluna ' + d + " já existe — use a matriz</span>";
      return;
    }
    snap();
    var fx = $("nMode").value === "fix",
      pr = parseInt($("nPrio").value, 10);
    S.manCols[d] = { mbw: $("nMbw").value, fix: fx, off: parseInt($("nOff").value, 10), prio: pr >= 0 && pr <= 7 ? pr : 7 };
    $("nDl").value = "";
    $("nInfo").innerHTML = '<span class="u-c-c-ok">Coluna ' + d + ' criada — clique nas células ou use "ADD todas"</span>';
    renderAll();
    var th = mx.querySelector('[data-bulkadd="' + d + '"]');
    if (th) th.closest("th").scrollIntoView({ inline: "center", block: "nearest" });
  });

  ["fltView", "optQoff", "optOrder", "optCmt"].forEach(function (id) {
    $(id).addEventListener("change", function () {
      id === "fltView" ? renderMatrix() : renderAll();
    });
  });
  $("optMax").addEventListener("change", function () {
    this.value = maxF();
    renderAll();
  });
  $("btnUndo").addEventListener("click", undo);
  document.addEventListener("keydown", function (e) {
    if (
      (e.ctrlKey || e.metaKey) &&
      e.key === "z" &&
      !$("pane-ca").hidden &&
      document.activeElement.tagName !== "TEXTAREA" &&
      document.activeElement.tagName !== "INPUT"
    ) {
      e.preventDefault();
      undo();
    }
  });
  $("btnReset").addEventListener("click", function () {
    snap();
    S.act = {};
    S.ovr = {};
    S.manCols = {};
    S.caAct = {};
    S.pccPrm = {};
    S.mod = {};
    renderAll();
  });

  // baixa um texto como .txt (com quebra de linha do Windows)
  function dlTxt(t, name) {
    var b = new Blob([t.replace(/\n/g, "\r\n")], { type: "text/plain" }),
      a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = name + "_" + new Date().toISOString().slice(0, 10) + ".txt";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  }
  // copia o texto e mostra "Copiado ✓" no botão
  function copyTxt(t, btn) {
    var done = function () {
      var o = btn.textContent;
      btn.textContent = "Copiado ✓";
      setTimeout(function () {
        btn.textContent = o;
      }, 1200);
    };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(done, fb);
    else fb();
    function fb() {
      var ta = document.createElement("textarea");
      ta.value = t;
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        done();
      } catch (x) {}
      ta.remove();
    }
  }
  $("btnCopyOut").addEventListener("click", function () {
    copyTxt($("out").value, this);
  });
  $("btnDl").addEventListener("click", function () {
    var b = new Blob([$("out").value.replace(/\n/g, "\r\n")], { type: "text/plain" }),
      a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = "EUTRANINTERNFREQ_" + (S.ne || "NE") + "_" + new Date().toISOString().slice(0, 10) + ".txt";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  });
  /* ---------- integração (HTML único) ---------- */
  var EDIT_KEYS = ["act", "ovr", "manCols", "bandDef", "caAct", "pccPrm", "clSel", "clMap", "mod"];
  // Barra no topo da aba 4: copiar os comandos de leitura e colar a resposta do MAE para preencher as tabelas aqui mesmo
  (function () {
    var pane = document.getElementById("pane-ca");
    if (!pane || document.getElementById("caCopyCmds")) return;
    var st = document.createElement("style");
    st.textContent =
      "#pane-ca .ca-load{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:0 0 10px}" +
      "#pane-ca .ca-load .ca-paste{margin-left:auto;width:160px;max-width:44vw;font-size:12px;padding:4px 8px;border:1px solid var(--c-border);border-radius:6px;background:var(--c-surface);color:var(--c-text)}" +
      "#pane-ca .ca-load .mute{font-size:12px}";
    document.head.appendChild(st);
    var bar = document.createElement("div");
    bar.className = "ca-load";
    bar.innerHTML =
      '<button class="ghost" type="button" id="caCopyCmds" title="Copia os comandos de leitura da aba 4 para rodar no MAE e colar a resposta aqui">📋 Copiar comandos</button>' +
      '<input type="text" id="caPasteIn" class="ca-paste" spellcheck="false" placeholder="colar resposta ⌃V" title="Clique aqui e cole (Ctrl+V) a resposta do MAE para preencher as tabelas da aba 4">' +
      '<span class="mute" id="caPasteMsg"></span>';
    pane.insertBefore(bar, pane.firstChild);
    document.getElementById("caCopyCmds").addEventListener("click", function () {
      var cmds = (window.RODADA1 && window.RODADA1.cmds) || [];
      copyTxt(cmds.join("\n"), this);
    });
    // Ctrl+V no campinho: pega o texto todo, preenche as tabelas e limpa o campo
    pane.addEventListener("paste", function (e) {
      if (!e.target || e.target.id !== "caPasteIn") return;
      var cd = e.clipboardData || window.clipboardData,
        txt = cd ? cd.getData("text") : "";
      e.preventDefault();
      e.target.value = "";
      var msg = document.getElementById("caPasteMsg");
      if (!txt.trim()) return;
      if (!window.RODADA1 || !window.RODADA1.fill) {
        if (msg) msg.textContent = "Não consegui processar.";
        return;
      }
      window.RODADA1.fill(txt);
      if (msg) {
        msg.textContent = "Tabelas preenchidas do texto colado.";
        setTimeout(function () {
          msg.textContent = "";
        }, 2500);
      }
    });
  })();

  window.CA_TOOL = {
    run: function (t) {
      $("rawIn").value = t;
      process();
      return !$("work").classList.contains("hidden");
    },
    sample: SAMPLE,
    ne: function () {
      return (S && S.ne) || "";
    },
    // edições da aba para o histórico
    getEdits: function () {
      if (!S || !S.cells) return null;
      var o = {};
      EDIT_KEYS.forEach(function (k) {
        o[k] = S[k] || {};
      });
      return JSON.parse(JSON.stringify(o));
    },
    // restaura as edições salvas no histórico
    setEdits: function (e) {
      if (!e || !S || !S.cells) return;
      EDIT_KEYS.forEach(function (k) {
        if (e[k]) S[k] = e[k];
      });
      hist = [];
      renderAll();
    },
    // limpa a aba (sem site)
    clear: function () {
      $("rawIn").value = "";
      $("parseMsg").textContent = "";
      $("neLbl").textContent = "";
      $("work").classList.add("hidden");
      $("work").classList.remove("only3g");
      S = {};
      hist = [];
    }
  };
})();
