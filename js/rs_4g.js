/* rs_4g.js — aba "RanSharing" (antes RS_4G) do TELEBIT RAN (Ferramenta Huawei).
   Gera o script para migrar um site 4G Huawei (cedente TIM) para RAN Sharing TIM × VIVO,
   seguindo o roteiro "Rota_ran-sharing_4G", e as ampliações do mesmo roteiro.
   Fontes:
     1) Base MOU VIVO×TIM (.xlsb/.xlsx) — aba "Consolidação Lógicos Cedente" (dados futuros por célula)
        e aba "MNC" (MNC regional por UF). Fica guardada neste navegador (IndexedDB).
     2) Entrada (rodada 1) — células, setores, Sector Equipment, RRUs (window.PL_TOOL.rsModel).
     3) Leitura RS (comandos extras desta aba) — APP, CNOPERATOR, CNOPERATORTA, S1/X2, EPGROUP, SCTP...
   Exporta window.RS4G (usado pela Documentação lógica para o Endereço ID / UF / cidade / MNC). */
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
  var pane = $("pane-rs4g");
  if (!pane) return;

  // ---------------------------------------------------------------- constantes
  var READ_CMDS = [
    "LST APP:;",
    "LST ENODEBSHARINGMODE:;",
    "LST ENODEBFUNCTION:;",
    "LST CNOPERATOR:;",
    "LST CNOPERATORTA:;",
    "LST CELL:;",
    "LST CELLOP:;",
    "LST EPGROUP:;",
    "LST SCTPHOST:;",
    "LST USERPLANEHOST:;",
    "LST SCTPHOST2EPGRP:;",
    "LST UPHOST2EPGRP:;",
    "LST SCTPPEER:;",
    "LST SCTPPEER2EPGRP:;",
    "LST S1:;",
    "LST X2:;",
    "LST EUTRANINTERNFREQ:;"
  ];
  var BW = { "1.4": "CELL_BW_N6", "3": "CELL_BW_N15", "5": "CELL_BW_N25", "10": "CELL_BW_N50", "15": "CELL_BW_N75", "20": "CELL_BW_N100" };
  var FREQ_BAND = { "700": "28", "850": "5", "900": "8", "1800": "3", "2100": "1", "2600": "7" };
  var BAND_FREQ = { "28": "700", "5": "850", "8": "900", "3": "1800", "1": "2100", "7": "2600" };
  var ORD = { A: 1, B: 2, C: 3, D: 4, E: 1, F: 2, G: 3, I: 1, J: 2, K: 3, M: 1, N: 2, O: 3, Q: 1, R: 2, S: 3 };
  var RSI_DEF = { moran: [115, 215, 315], other: [522, 368, 344] }; // valores usados no roteiro (editáveis)
  var MME_DEF = { ip1: "10.69.210.140", ip2: "10.69.7.140" }; // exemplo do roteiro — confirmar por regional
  var LS_MME = "rs4g.mme.v1",
    LS_READ = "rs4g.read.";
  var HELPER = "http://127.0.0.1:8765";

  // ---------------------------------------------------------------- utilitários
  function nk(s) {
    return String(s == null ? "" : s)
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }
  function sv(v) {
    if (v == null) return "";
    if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(+v.toFixed(6));
    return String(v).replace(/ /g, " ").trim();
  }
  // nome do site sem prefixo de tecnologia (SR-/4G-/NR-…) e sem espaços — para casar site × planilha
  function core(n) {
    return String(n || "")
      .toUpperCase()
      .replace(/\s+/g, "")
      .replace(/^(SR|4G|5G|NR|MR|LTE|LR)-/, "");
  }
  function pad2(v) {
    v = sv(v).replace(/\.0+$/, "");
    return /^\d$/.test(v) ? "0" + v : v;
  }
  function int(v) {
    var m = /^\s*(\d+)/.exec(sv(v));
    return m ? m[1] : "";
  }
  // largura de banda em MHz a partir do valor da planilha ("10", "10000" kHz, "20 MHz"…); vazio para NB-IoT/guard
  function bwMhz(v) {
    var s = sv(v);
    if (!s || (/iot|nb|guard|novo|-/i.test(s) && !/^\d/.test(s))) return "";
    var n = parseFloat(s.replace(",", "."));
    if (!isFinite(n) || n <= 0) return "";
    if (n >= 1000) n = n / 1000; // 10000 (kHz) → 10
    var k = String(n);
    return BW[k] ? k : "";
  }
  function isIotRow(r) {
    return /iot/i.test(r.port) || /iot/i.test(r.obs) || /iot/i.test(r.dlF) || /iot/i.test(r.bwF) || sv(r.bwF) === "0.2";
  }
  // ordem do setor (A, B, C…) a partir do setor da planilha ou do fim do nome da célula
  function ordOf(setor, name) {
    var s = String(setor || "")
        .toUpperCase()
        .replace(/[^A-Z]/g, ""),
      L = s.slice(-1);
    if (!L) {
      var m = /-([A-Z0-9]+)\s*$/i.exec(name || "");
      L = m
        ? m[1]
            .toUpperCase()
            .replace(/[^A-Z]/g, "")
            .slice(-1)
        : "";
    }
    return ORD[L] || 0;
  }
  // valor mais frequente de uma lista (ignora vazios)
  function most(arr) {
    var c = {},
      b = "",
      bn = 0;
    arr.forEach(function (x) {
      x = sv(x);
      if (!x) return;
      c[x] = (c[x] || 0) + 1;
      if (c[x] > bn) {
        bn = c[x];
        b = x;
      }
    });
    return b;
  }
  function loadedSite() {
    return (($("neLbl") && $("neLbl").textContent) || "").split("·")[0].trim();
  }
  function now() {
    var d = new Date();
    return d.toLocaleDateString("pt-BR") + " " + d.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
  }
  // lê um JSON do localStorage; devolve d se não existir ou estiver corrompido
  function lsGet(k, d) {
    try {
      var v = localStorage.getItem(k);
      return v == null ? d : JSON.parse(v);
    } catch (e) {
      return d;
    }
  }
  function lsSet(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  }
  // IPv4 válido?
  function ipOk(s) {
    return (
      /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.test(s) &&
      s.split(".").every(function (x) {
        return +x <= 255;
      })
    );
  }
  // copia o texto e mostra "Copiado!" no botão (com plano B por execCommand)
  function copyText(txt, btn) {
    var done = function () {
      var o = btn.textContent;
      btn.textContent = "Copiado!";
      setTimeout(function () {
        btn.textContent = o;
      }, 1400);
    };
    function fb() {
      var ta = document.createElement("textarea");
      ta.value = txt;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
      } catch (e) {}
      ta.remove();
      done();
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(txt).then(done, fb);
    else fb();
  }

  // ---------------------------------------------------------------- IndexedDB (base MOU)
  var DBN = "telebitRS4G",
    ST = "kv";
  // abre o IndexedDB do RanSharing (guarda as planilhas MOU e a ENG-SI entre sessões)
  function idb() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open(DBN, 1);
      r.onupgradeneeded = function () {
        r.result.createObjectStore(ST);
      };
      r.onsuccess = function () {
        res(r.result);
      };
      r.onerror = function () {
        rej(r.error);
      };
    });
  }
  // lê um valor do IndexedDB
  function idbGet(k) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var q = db.transaction(ST).objectStore(ST).get(k);
        q.onsuccess = function () {
          res(q.result);
        };
        q.onerror = function () {
          rej(q.error);
        };
      });
    });
  }
  // grava um valor no IndexedDB
  function idbSet(k, v) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var t = db.transaction(ST, "readwrite");
        t.objectStore(ST).put(v, k);
        t.oncomplete = function () {
          res();
        };
        t.onerror = function () {
          rej(t.error);
        };
      });
    });
  }

  // ---------------------------------------------------------------- leitura da planilha MOU
  // MOU = planilha MOU 4G lida (rows, mnc por UF); IDX = índice site → linhas da MOU. MOU3/IDX3 = o mesmo para o 3G.
  var MOU = null,
    IDX = {};
  var KEYS = {
    sf: "sitefisico",
    status: "status",
    ced: "cedente",
    tom: "tomadora",
    uf: "uf",
    mun: "municipio",
    cn: "cn",
    ne: "nesingleranmrat",
    enb: "enodebname",
    cell: "cellname",
    setor: "setor",
    vendor: "vendor",
    cid: "cellid",
    port: "portadoras4g",
    bw: "banda4gmhz",
    enbId: "enodebiddec",
    cidDec: "celliddec",
    tac: "tacdec",
    dl: "earfcndl",
    pci: "pci",
    obs: "observacoes",
    p2: "plmnidposicao2tim",
    p3: "plmnidposicao3vivo",
    bwF: "bandfut",
    dlF: "earcnfut",
    fc: "freqcentral",
    endId: "endid",
    freq: "freq"
  };
  // lê a planilha MOU 4G (.xlsx): acha a aba e o cabeçalho e devolve uma linha por célula com os campos do RAN Sharing
  function parseMou(ab, fname) {
    if (!window.XLSX) throw new Error("A biblioteca de planilhas (XLSX) não carregou — confira a internet e recarregue a página.");
    var data = new Uint8Array(ab);
    var names = XLSX.read(data, { type: "array", bookSheets: true }).SheetNames || [];
    var shLog = names.filter(function (n) {
      return nk(n).indexOf("consolidacaologicos") === 0;
    })[0];
    var shMnc = names.filter(function (n) {
      return nk(n) === "mnc";
    })[0];
    if (!shLog) throw new Error('Aba "Consolidação Lógicos Cedente" não encontrada no arquivo.');
    var wb = XLSX.read(data, { type: "array", sheets: [shLog].concat(shMnc ? [shMnc] : []) });
    var rows = XLSX.utils.sheet_to_json(wb.Sheets[shLog], { header: 1, raw: true, defval: null, blankrows: false });
    var hi = -1;
    for (var i = 0; i < Math.min(rows.length, 15); i++) {
      var h = (rows[i] || []).map(nk);
      if (h.indexOf("enodebname") >= 0 && h.indexOf("cellname") >= 0) {
        hi = i;
        break;
      }
    }
    if (hi < 0) throw new Error('Cabeçalho (EnodeB Name / Cell Name) não encontrado na aba "' + shLog + '".');
    var head = rows[hi].map(nk),
      col = {};
    Object.keys(KEYS).forEach(function (k) {
      col[k] = head.indexOf(KEYS[k]);
    });
    col.fase = head.findIndex(function (h) {
      return h.indexOf("fasedoprojeto") === 0;
    });
    var out = [];
    for (var r = hi + 1; r < rows.length; r++) {
      var a = rows[r] || [],
        o = {};
      Object.keys(col).forEach(function (k) {
        o[k] = col[k] >= 0 ? sv(a[col[k]]) : "";
      });
      o.ne = o.ne.replace(/\s+/g, "");
      o.enb = o.enb.replace(/\s+/g, "");
      if (!o.ne && !o.enb) continue;
      out.push(o);
    }
    var mnc = {};
    if (shMnc) {
      var m = XLSX.utils.sheet_to_json(wb.Sheets[shMnc], { header: 1, raw: true, defval: null, blankrows: false });
      var mh = (m[0] || []).map(nk),
        cu = mh.indexOf("uf"),
        ct = mh.findIndex(function (h) {
          return h.indexOf("mnctim") === 0;
        }),
        cv = mh.findIndex(function (h) {
          return h.indexOf("mncvivo") === 0;
        });
      for (var j = 1; j < m.length; j++) {
        var uf = sv((m[j] || [])[cu]).toUpperCase();
        if (/^[A-Z]{2}$/.test(uf)) mnc[uf] = { tim: pad2(m[j][ct]), vivo: pad2(m[j][cv]) };
      }
    }
    return { at: Date.now(), file: fname || "", sheet: shLog, rows: out, mnc: mnc };
  }
  // índice da planilha MOU por nome de site (NE e eNodeB) para achar as linhas de um site rápido
  function indexMou() {
    IDX = {};
    if (!MOU) return;
    MOU.rows.forEach(function (r) {
      [r.ne, r.enb].forEach(function (n) {
        var k = core(n);
        if (!k || k === "-") return;
        IDX[k] = IDX[k] || [];
        if (IDX[k].indexOf(r) < 0) IDX[k].push(r);
      });
    });
  }
  function planOf(site) {
    return (MOU && IDX[core(site)]) || [];
  }

  // ---------------------------------------------------------------- parser MML (respostas do MAE)
  function normText(t) {
    return String(t || "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/&amp;/g, "&")
      .replace(/ /g, " ")
      .replace(/\t/g, "    ")
      .replace(/\r/g, "");
  }
  function ckey(c) {
    var m = /^\s*([A-Z]+)\s+([A-Z0-9]+)/i.exec(c || "");
    return m ? (m[1] + " " + m[2]).toUpperCase() : "";
  }
  // separa a leitura colada em blocos por comando (pelo eco %%CMD%% ou, sem eco, pela linha do comando)
  function blocks(text) {
    var t = normText(text),
      idx = [],
      m,
      re = /%%(?:\/\*\d+\*\/)?\s*([A-Z]{2,4}\s+[A-Z0-9]+\s*:[^%\n]*?;?)\s*%%/gi;
    while ((m = re.exec(t))) idx.push({ at: m.index, end: re.lastIndex, cmd: m[1] });
    if (!idx.length) {
      var re2 = /^[ ]*((?:LST|DSP)\s+[A-Z0-9]+\s*:[^\n]*;)[ ]*$/gim;
      while ((m = re2.exec(t))) idx.push({ at: m.index, end: re2.lastIndex, cmd: m[1] });
    }
    return idx.map(function (b, i) {
      return { cmd: b.cmd, key: ckey(b.cmd), body: t.slice(b.end, i + 1 < idx.length ? idx[i + 1].at : t.length) };
    });
  }
  var FV_RE = /^\s*([A-Za-z0-9][A-Za-z0-9 .,()_\/+&'-]*?)\s+=\s+(.*)$/;
  function isStop(t) {
    return /^\(Number of results|^---|^\+\+\+|^To be continued|^%%|^\d+ reports? in total|^RETCODE|^O&M\s/.test(t);
  }
  // lê as tabelas MML de um bloco (horizontal com cabeçalho + ---, ou vertical Campo = valor)
  function parseBody(body) {
    var L = body.split("\n"),
      rows = [],
      i = 0;
    while (i < L.length) {
      var t = L[i].trim();
      if (t && !isStop(t) && i + 1 < L.length && /^-{3,}$/.test(L[i + 1].trim())) {
        var j = i + 2;
        while (j < L.length && !L[j].trim()) j++;
        if (j < L.length && FV_RE.test(L[j])) {
          // registro único: "campo = valor"
          var cur = null,
            first = null;
          for (; j < L.length; j++) {
            var tt = L[j].trim();
            if (!tt) continue;
            if (isStop(tt)) break;
            var f = FV_RE.exec(L[j]);
            if (!f) continue;
            var k = f[1].trim();
            if (first === null) first = k;
            if (k === first || !cur) {
              cur = {};
              rows.push(cur);
            }
            if (cur[k] === undefined) cur[k] = f[2].trim();
          }
        } else if (j < L.length) {
          // tabela em colunas
          var h = L[j].trim().split(/\s{2,}/);
          for (j++; j < L.length; j++) {
            var tl = L[j].trim();
            if (!tl) continue;
            if (isStop(tl)) break;
            var c = tl.split(/\s{2,}/);
            if (c.length < h.length - 1) break;
            var o = {};
            h.forEach(function (hh, x) {
              o[hh] = c[x] !== undefined ? c[x] : "";
            });
            rows.push(o);
          }
        }
        i = j;
        continue;
      }
      i++;
    }
    if (!rows.length) {
      // sem título: tenta "campo = valor" solto
      var o2 = {};
      L.forEach(function (l) {
        var f = FV_RE.exec(l);
        if (f && o2[f[1].trim()] === undefined) o2[f[1].trim()] = f[2].trim();
      });
      if (Object.keys(o2).length) rows.push(o2);
    }
    return rows;
  }
  // lê toda a leitura RS: { COMANDO: { rows, raw } }
  function readAll(text) {
    var res = {};
    blocks(text).forEach(function (b) {
      if (!b.key) return;
      var e = res[b.key] || (res[b.key] = { rows: [], raw: [] });
      e.rows = e.rows.concat(parseBody(b.body));
      e.raw.push(b.body);
    });
    return res;
  }
  // campo de uma linha procurando por vários nomes possíveis (ignora maiúsculas, espaços e pontuação)
  function g(row) {
    var ks = Object.keys(row),
      c = Array.prototype.slice.call(arguments, 1),
      x,
      k,
      n;
    for (x = 0; x < c.length; x++) {
      n = nk(c[x]);
      for (k = 0; k < ks.length; k++) if (nk(ks[k]) === n) return val(row[ks[k]]);
    }
    for (x = 0; x < c.length; x++) {
      n = nk(c[x]);
      for (k = 0; k < ks.length; k++) if (nk(ks[k]).indexOf(n) >= 0) return val(row[ks[k]]);
    }
    return "";
  }
  function val(v) {
    v = sv(v);
    return /^NULL$/i.test(v) ? "" : v;
  }
  // linhas numéricas sem título (formato curto colado) — usadas como último recurso
  function numRows(e) {
    var out = [];
    ((e && e.raw) || []).forEach(function (b) {
      b.split("\n").forEach(function (l) {
        var p = l.trim().split(/\s{2,}|\s+/);
        if (p.length >= 2 && /^\d+$/.test(p[0]) && /^\d+$/.test(p[1])) out.push(p);
      });
    });
    return out;
  }

  // ---------------------------------------------------------------- estado
  // Estado da aba (nomes curtos usados no arquivo todo):
  //   S   = estado (site, plan = linhas da MOU do site, readText = leitura RS colada, U = edições do usuário, rnc, tx…)
  //   M   = modelo calculado do site (resultado de model(): operadoras, TAC, MME, células, tx, rnc…)
  //   K   = modelo da RNC (rncModel), N = modelo das células 3G novas (ncModel), T = modelo do TX VIVO
  //   P   = parâmetros do bloco (K.p, T.p), R = leitura do site por comando ({ COMANDO: {rows, raw} })
  //   U() = edições do usuário do site atual; g(row, "nome1", "nome2") = campo da linha por vários nomes possíveis
  var S = { site: "", plan: [], readText: "", readAt: "", U: {}, dirty: false, auto: "" };
  function U() {
    var k = core(S.site) || "_";
    return S.U[k] || (S.U[k] = { p: {}, nc: {}, skip: {}, off: {}, blk: { cfm: true, rs: null, freq: true, name: true, newc: true } });
  }
  function mmeStore() {
    return lsGet(LS_MME, {});
  }

  // ================================================================ ETAPA 0 — TX VIVO (configuração e teste de transmissão)
  // Planilha "HUAWEI - Teste de TX RANSHARING": aba 1 = MME/SGW VIVO por grupo de sites/cidades; aba 2 = roteiro
  // (VLANMAP → DEVIP serviço + loopback S1/X2 → SCTPHOST S1/X2 → USERPLANEHOST → IPRT para o core → PING).
  var TX_READ = [
    "LST DEVIP:;",
    "LST VLANMAP:;",
    "LST IPRT:;",
    "LST SCTPHOST:;",
    "LST USERPLANEHOST:;",
    "LST OMCH:;",
    "LST SCTPHOST2EPGRP:;",
    "LST UPHOST2EPGRP:;",
    "LST SCTPPEER:;",
    "LST S1:;",
    "LST X2:;"
  ];
  var LS_TXGW = "rs4g.txgw.v1",
    LS_TXR = "rs4g.txread.",
    LS_TXP = "rs4g.txp.",
    LS_TXPING = "rs4g.txping.";
  var TX_GW_DEF = {
    file: "padrão: HUAWEI - Teste de TX RANSHARING (nov/2026)",
    at: 0,
    g: [
      {
        "gw": [
          ["MME_1", "10.69.210.140"],
          ["MME_2", "10.69.7.140"],
          ["SGW_1", "177.160.2.0"],
          ["SGW_2", "152.255.1.64"],
          ["SGW_3", "152.255.3.128"],
          ["SGW_4", "152.255.4.0"]
        ],
        "s": [
          ["SR-HBHBJ0", "AL", "TNE", "Agua Branca"],
          ["SR-CTNOJ2", "AL", "TNE", "Coite Do Noia"],
          ["SR-NLNLJ0", "AL", "TNE", "Novo Lino"],
          ["SR-QGQGJ1", "AL", "TNE", "Quebrangulo"]
        ]
      },
      {
        "gw": [
          ["MME_1", "10.69.7.140"],
          ["MME_2", "10.69.210.140"],
          ["SGW_1", "152.255.3.128"],
          ["SGW_2", "152.255.1.64"],
          ["SGW_3", "152.255.4.0"]
        ],
        "s": [
          ["BA5201", "BA", "TNE", "Valente"],
          ["18NLCIIT01", "BA", "TNE", "Coaraci"]
        ]
      },
      {
        "gw": [
          ["MME_1", "10.69.210.140"],
          ["MME_2", "10.69.7.140"],
          ["SGW_1", "152.255.1.64"],
          ["SGW_2", "152.255.3.128"],
          ["SGW_3", "152.255.3.128"],
          ["SGW_4", "152.255.4.0"]
        ],
        "s": [
          ["SR-WTWTJ0", "CE", "TNE", "Aratuba"],
          ["SR-WTWTJ1", "CE", "TNE", "Aratuba"],
          ["SR-IXIXJ1", "CE", "TNE", "Iraucuba"],
          ["SR-RRRRJ2", "PI", "TNE", "Piracuruca"]
        ]
      },
      {
        "gw": [
          ["MME_1", "10.62.88.12"],
          ["MME_2", "10.149.2.140"],
          ["SGW_1", "177.160.1.224"],
          ["SGW_2", "152.255.4.0"],
          ["SGW_3", "152.255.3.192"]
        ],
        "s": [
          ["NLCNOG01", "GO", "TCO", "Campinorte"],
          ["4G-ABIG01", "GO", "TCO", "Abadiania"],
          ["4G-ABIG02", "GO", "TCO", "Abadiania"],
          ["4G-CNOG02", "GO", "TCO", "Campinorte"],
          ["NLCZKG01", "GO", "TCO", "Cezarina"],
          ["4G-CZKG03", "GO", "TCO", "Cezarina"],
          ["4G-PNNG01", "GO", "TCO", "Pontalina"],
          ["SR-OI6542", "TO", "TCO", "Miranorte"],
          ["SN-MRRTJ2", "TO", "TCO", "Miranorte"],
          ["SR-OI6582", "TO", "TCO", "Miranorte"],
          ["SR-OI6541", "TO", "TCO", "Miranorte"],
          ["SN-MRRTJ3", "TO", "TCO", "Miranorte"]
        ]
      },
      {
        "gw": [
          ["MME_1", "10.149.2.140"],
          ["MME_2", "10.62.88.12"],
          ["SGW_1", "177.160.1.240"],
          ["SGW_2", "152.255.4.0"],
          ["SGW_3", "152.255.3.192"]
        ],
        "s": [
          ["4G-AVBH60", "MG", "TLE", "Alvinopolis"],
          ["4G-AVBH65", "MG", "TLE", "Alvinopolis"],
          ["NLKJCN01", "MG", "TLE", "Caputira"],
          ["4G-CSVG72", "MG", "TLE", "Cassia"],
          ["NLKZCN01", "MG", "TLE", "Cruzeiro Da Fortaleza"],
          ["NLFLOR01", "MG", "TLE", "Florestal"],
          ["NLMMUR28", "MG", "TLE", "Monte Alegre De Minas"],
          ["NLMMCT01", "MG", "TLE", "Monte Alegre De Minas"],
          ["18NLSPMC26", "MG", "TLE", "Sao Joao Da Ponte"],
          ["4G-SPMC27", "MG", "TLE", "Sao Joao Da Ponte"],
          ["4G-ZSCT01", "MG", "TLE", "Alfredo Vasconcelos"],
          ["4G-APJF83", "MG", "TLE", "Alfredo Vasconcelos"],
          ["4G-GRVG74", "MG", "TLE", "Guaranesia"],
          ["4G-XRCT01", "MG", "TLE", "Sao Joao Do Paraiso"]
        ]
      },
      {
        "gw": [
          ["MME_1", "10.63.12.204"],
          ["MME_2", "10.58.85.12"],
          ["SGW_1", "152.255.4.0"],
          ["SGW_2", "152.255.12.192"],
          ["SGW_3", "152.255.4.0"]
        ],
        "s": []
      },
      {
        "gw": [
          ["MME_1", "10.141.5.140"],
          ["MME_2", "10.89.225.140"],
          ["SGW_1", "177.160.3.96"],
          ["SGW_2", "177.79.244.64"],
          ["SGW_3", "152.255.1.128"]
        ],
        "s": [
          ["18NLAACE51", "PR", "TSL", "Altonia"],
          ["SR-AACE02", "PR", "TSL", "Altonia"],
          ["18NLAVMO01", "PR", "TSL", "Alvorada Do Sul"],
          ["SR-CFLL51", "PR", "TSL", "Cafelandia"],
          ["SR-CFLL02", "PR", "TSL", "Cafelandia"],
          ["SR-KFMO01", "PR", "TSL", "California"],
          ["SR-CQMO51", "PR", "TSL", "Cidade Gaucha"],
          ["SR-KLRB01", "PR", "TSL", "Colorado"],
          ["SR-CBJA51", "PR", "TSL", "Corbelia"],
          ["SR-CUEC03", "PR", "TSL", "Cruzeiro Do Oeste"],
          ["SR-CUEC06", "PR", "TSL", "Cruzeiro Do Oeste"],
          ["SR-EBMR01", "PR", "TSL", "Engenheiro Beltrao"],
          ["NLEPNO01", "PR", "TSL", "Esperanca Nova"],
          ["18NLICCE51", "PR", "TSL", "Icaraima"],
          ["NLIAJA01", "PR", "TSL", "Inaja"],
          ["SR-IPPA51", "PR", "TSL", "Ipora"],
          ["18NLIPPA02", "PR", "TSL", "Ipora"],
          ["NLIASL01", "PR", "TSL", "Itauna Do Sul"],
          ["SR-JGCE01", "PR", "TSL", "Jaguapita"],
          ["SR-JECE51", "PR", "TSL", "Jesuitas"],
          ["SR-LOAG51", "PR", "TSL", "Loanda"],
          ["SR-LOAG02", "PR", "TSL", "Loanda"],
          ["18NLMMAC01", "PR", "TSL", "Mambore"],
          ["SR-MWMO01", "PR", "TSL", "Marilandia Do Sul"],
          ["18NLMIRD01", "PR", "TSL", "Mirador"],
          ["SR-NELC01", "PR", "TSL", "Nova Esperanca"],
          ["SR-NELS01", "PR", "TSL", "Nova Esperanca"],
          ["SR-NELT16", "PR", "TSL", "Nova Esperanca"],
          ["18NLNOLA01", "PR", "TSL", "Nova Laranjeiras"],
          ["NLNOCE10", "PR", "TSL", "Nova Olimpia"],
          ["NLPWCE01", "PR", "TSL", "Pien"],
          ["SR-PSCE01", "PR", "TSL", "Pirai Do Sul"],
          ["18NLPCCE01", "PR", "TSL", "Porecatu"],
          ["SR-RECE10", "PR", "TSL", "Reboucas"],
          ["SR-RNCR01", "PR", "TSL", "Rondon"],
          ["SR-ISCE01", "PR", "TSL", "Santa Isabel Do Ivai"],
          ["SR-SPCT01", "PR", "TSL", "Sertanopolis"],
          ["18NLSKCE02", "PR", "TSL", "Siqueira Campos"],
          ["SR-TWCE01", "PR", "TSL", "Terra Boa"],
          ["SR-TWCE02", "PR", "TSL", "Terra Boa"],
          ["SR-TWRU01", "PR", "TSL", "Terra Boa"],
          ["18NLTRAG51", "PR", "TSL", "Terra Roxa"],
          ["SR-TJLL02", "PR", "TSL", "Tijucas Do Sul"],
          ["18NLURCO01", "PR", "TSL", "Urai"],
          ["SR-AACE03", "PR", "TSL", "Altonia"],
          ["SR-AYCE01", "PR", "TSL", "Assai"],
          ["SR-AYCE02", "PR", "TSL", "Assai"],
          ["NLATLA01", "PR", "TSL", "Atalaia"],
          ["SR-BNCE01", "PR", "TSL", "Balsa Nova"],
          ["SR-BNLL01", "PR", "TSL", "Balsa Nova"],
          ["SR-CFLL03", "PR", "TSL", "Cafelandia"],
          ["SR-KFCE01", "PR", "TSL", "California"],
          ["SR-KYCE01", "PR", "TSL", "Candoi"],
          ["SR-CJCE51", "PR", "TSL", "Chopinzinho"],
          ["SR-CQMO03", "PR", "TSL", "Cidade Gaucha"],
          ["SR-KLRB79", "PR", "TSL", "Colorado"],
          ["SR-CUEC51", "PR", "TSL", "Cruzeiro Do Oeste"],
          ["SR-DINO02", "PR", "TSL", "Diamante Do Norte"],
          ["18NLFORM01", "PR", "TSL", "Formosa Do Oeste"],
          ["SR-GKCE01", "PR", "TSL", "Guaraquecaba"],
          ["SR-IPPA52", "PR", "TSL", "Ipora"],
          ["SR-JGCE32", "PR", "TSL", "Jaguapita"],
          ["SR-JECE33", "PR", "TSL", "Jesuitas"],
          ["SR-JNCE01", "PR", "TSL", "Juranda"],
          ["SR-JNLL01", "PR", "TSL", "Juranda"],
          ["SR-MMAC72", "PR", "TSL", "Mambore"],
          ["SR-NAGO51", "PR", "TSL", "Nova Aurora"],
          ["SR-PWTR01", "PR", "TSL", "Pien"],
          ["SR-PSCE02", "PR", "TSL", "Pirai Do Sul"],
          ["SR-QTCE01", "PR", "TSL", "Quitandinha"],
          ["SR-STAM01", "PR", "TSL", "Santa Monica"],
          ["SR-STTO51", "PR", "TSL", "Santa Terezinha De Itaipu"],
          ["SR-STTO02", "PR", "TSL", "Santa Terezinha De Itaipu"],
          ["SR-SRTJ02", "PR", "TSL", "Sertaneja"],
          ["SR-SRTJ03", "PR", "TSL", "Sertaneja"],
          ["SR-SKCE01", "PR", "TSL", "Siqueira Campos"],
          ["SR-TSCT01", "PR", "TSL", "Teixeira Soares"],
          ["SR-TJMO01", "PR", "TSL", "Tijucas Do Sul"],
          ["SR-URKI01", "PR", "TSL", "Urai"],
          ["SR-CXMO02", "PR", "TSL", "Centenario do Sul"],
          ["SR-KGMO03", "PR", "TSL", "Cantagalo"]
        ]
      },
      {
        "gw": [
          ["MME_1", "10.69.210.140"],
          ["MME_2", "10.69.7.140"],
          ["SGW_1", "152.255.1.64"],
          ["SGW_2", "152.255.3.128"],
          ["SGW_3", "152.255.4.0"]
        ],
        "s": [
          ["SR-JDJDJ1", "RN", "TNE", "Jardim De Piranhas"],
          ["SR-RICHJ0", "RN", "TNE", "Riachuelo"],
          ["SR-JDJDJ0", "RN", "TNE", "Jardim De Piranhas"],
          ["SR-MKMKJ1", "RN", "TNE", "Macau"],
          ["SR-MKMKJ2", "RN", "TNE", "Macau"]
        ]
      },
      {
        "gw": [
          ["MME_1", "10.62.88.12"],
          ["MME_2", "10.149.2.140"],
          ["SGW_1", "152.255.3.0"],
          ["SGW_2", "152.255.4.0"],
          ["SGW_3", "152.255.1.128"]
        ],
        "s": []
      },
      {
        "gw": [
          ["MME_1", "10.89.225.140"],
          ["MME_2", "10.141.5.140"],
          ["SGW_1", "152.255.1.0"],
          ["SGW_2", "177.79.244.64"],
          ["SGW_3", "152.255.1.128"]
        ],
        "s": [
          ["SR-CPTE02", "RS", "TSL", "Campestre Da Serra"],
          ["SR-CPTO01", "RS", "TSL", "Campestre Da Serra"],
          ["SR-CMVR01", "RS", "TSL", "Campo Novo"],
          ["SR-MTXR01", "RS", "TSL", "Mata"],
          ["NLSTWR01", "RS", "TSL", "Sertao"],
          ["SR-STWO01", "RS", "TSL", "Sertao"],
          ["SR-VINV01", "RS", "TSL", "Vila Nova Do Sul"],
          ["SR-VINO01", "RS", "TSL", "Vila Nova Do Sul"]
        ]
      },
      {
        "gw": [
          ["MME_1", "10.141.5.140"],
          ["MME_2", "10.89.225.140"],
          ["SGW_1", "152.255.2.224"],
          ["SGW_2", "152.255.1.128"]
        ],
        "s": [
          ["SR-PHPO01", "SC", "TSL", "Pinheiro Preto"],
          ["SR-RQCE01", "SC", "TSL", "Rancho Queimado"],
          ["18NLKUMO01", "SC", "TSL", "Cunha Pora"],
          ["SR-KULS01", "SC", "TSL", "Cunha Pora"],
          ["SR-JMCE01", "SC", "TSL", "Jacinto Machado"],
          ["SR-PARO10", "SC", "TSL", "Ponte Alta"],
          ["SR-VGCE01", "SC", "TSL", "Vargem Bonita"]
        ]
      },
      {
        "gw": [
          ["MME_1", "10.105.39.12"],
          ["MME_2", "10.105.53.12"],
          ["SGW_1", "177.160.1.208"],
          ["SGW_2", "177.79.240.65"],
          ["SGW_3", "200.142.134.54"],
          ["SGW_4", "152.255.1.128"],
          ["SGW_5", "177.79.244.64"]
        ],
        "s": [
          ["18NLOURD01", "SP", "TSP", "Canitar"],
          ["18NLXGCT01", "SP", "TSP", "Gabriel Monteiro"],
          ["18NLGFCT01", "SP", "TSP", "Guapiacu"],
          ["18NLGFRD01", "SP", "TSP", "Guapiacu"],
          ["18NLJJCD01", "SP", "TSP", "Jaci"],
          ["18NLNKCT01", "SP", "TSP", "Mendonca"],
          ["4G-AZCT01", "SP", "TSP", "Monte Azul Paulista"],
          ["18NLNUCT01", "SP", "TSP", "Nuporanga"],
          ["NLEZCT02", "SP", "TSP", "Pereiras"],
          ["18NLPYRD03", "SP", "TSP", "Porangaba"],
          ["18NLPYCT01", "SP", "TSP", "Porangaba"],
          ["18NLZRCT01", "SP", "TSP", "Rubineia"],
          ["18NLZUCT01", "SP", "TSP", "Serra Azul"],
          ["18NLTHCT01", "SP", "TSP", "Tambau"],
          ["4G-BHNB01", "SP", "TSP", "Barrinha"],
          ["18NLLKCT01", "SP", "TSP", "Bilac"],
          ["18NLBECT01", "SP", "TSP", "Bofete"],
          ["4G-MPRD01", "SP", "TSP", "Monte Aprazivel"],
          ["4G-NUCT12", "SP", "TSP", "Nuporanga"],
          ["4G-PKRD01", "SP", "TSP", "Palmares Paulista"],
          ["18NLVNCT01", "SP", "TSP", "Presidente Alves"],
          ["4G-ZUCT02", "SP", "TSP", "Serra Azul"],
          ["4G-THCT02", "SP", "TSP", "Tambau"],
          ["4G-TXCT01", "SP", "TSP", "Teodoro Sampaio"],
          ["4G-TXCT02", "SP", "TSP", "Teodoro Sampaio"],
          ["4G-LUSCT01", "SP", "TSP", "Urupes"]
        ]
      },
      {
        "gw": [
          ["MME_1", "10.105.6.12"],
          ["MME_2", "10.105.227.12"],
          ["SGW_1", "177.160.1.208"],
          ["SGW_2", "177.79.240.65"],
          ["SGW_3", "200.142.134.54"],
          ["SGW_4", "152.255.1.128"],
          ["SGW_5", "177.79.244.64"]
        ],
        "s": [["4G-RQCT01", "SP", "TSP", "Pariquera-Acu"]]
      }
    ]
  };
  var TX_LABELS = [
    "LTE SERVICE_TIM",
    "LTE S1/X2_TIM",
    "OMCH",
    "GSM",
    "UMTS",
    "5G SA_NSA_INFRA IP",
    "5G SA_NSA CP/UP",
    "LTE SERVICE_INFRA_VIVO",
    "LTE S1/X2_VIVO"
  ];
  var TXGW = lsGet(LS_TXGW, null) || TX_GW_DEF;
  var ENG = null; // ENG-SI carregada: { file, at, sheets: [{ name, rows }] } (IndexedDB "engsi")
  S.txRead = "";
  S.txReadAt = "";
  S.txDirty = false;
  S.txAuto = "";

  // ---------- IP ----------
  function ip2n(s) {
    var p = String(s).split(".");
    return ((+p[0] << 24) >>> 0) + (+p[1] << 16) + (+p[2] << 8) + +p[3];
  }
  function n2ip(n) {
    return [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
  }
  // máscara → nº de bits (aceita /29, 29 ou 255.255.255.248); -1 se inválida
  function maskBits(m) {
    m = String(m == null ? "" : m).trim();
    if (/^\/?\d{1,2}$/.test(m)) {
      var b0 = +m.replace("/", "");
      return b0 <= 32 ? b0 : -1;
    }
    if (!ipOk(m)) return -1;
    var n = ip2n(m),
      b = 0;
    while (b < 32 && (n >>> (31 - b)) & 1) b++;
    return (b ? (0xffffffff << (32 - b)) >>> 0 : 0) === n ? b : -1;
  }
  function bits2mask(b) {
    return n2ip(b ? (0xffffffff << (32 - b)) >>> 0 : 0);
  }
  function netOf(ip, b) {
    return b ? (ip2n(ip) & ((0xffffffff << (32 - b)) >>> 0)) >>> 0 : 0;
  }
  function overlap(a, ab, b, bb) {
    var m = Math.min(ab, bb);
    return m >= 0 && netOf(a, m) === netOf(b, m);
  }
  // IP normalizado (sem zeros à esquerda) ou vazio
  function nip(s) {
    s = sv(s);
    return /^\d{1,3}(\.\d{1,3}){3}$/.test(s)
      ? s
          .split(".")
          .map(function (x) {
            return String(+x);
          })
          .join(".")
      : s;
  } // 010.069.0.0 → 10.69.0.0
  function inNet(ip, net, b) {
    return ipOk(ip) && ipOk(net) && b >= 0 && netOf(ip, b) === netOf(net, b);
  }
  // todos os IPs que aparecem numa linha da planilha
  function ipsIn(row) {
    var o = [];
    Object.keys(row || {}).forEach(function (k) {
      var v = sv(row[k]);
      if (ipOk(v) && o.indexOf(v) < 0) o.push(v);
    });
    return o;
  }
  function ptCode(t) {
    return /ethernet\s*port/i.test(t) ? "ETH" : /loopback/i.test(t) ? "LOOPINT" : /trunk/i.test(t) ? "ETHTRK" : "";
  }
  function sbtCode(t) {
    return /base\s*board/i.test(t) ? "BASE_BOARD" : "";
  }
  function loc(d) {
    return d && ((d.cn && d.cn !== "0") || (d.srn && d.srn !== "0")) ? "CN=" + d.cn + ",SRN=" + d.srn + "," : "";
  }

  // ---------- PING (respostas do MAE) — também usado pelo mae_exec.js ----------
  function pingParse(resp) {
    var t = normText(resp),
      m,
      r = { known: false, ok: false, sent: null, recv: null, loss: null, avg: null, msg: "" };
    var rc = /RETCODE\s*=\s*(\d+)\s*([^\n]*)/.exec(t);
    if ((m = /(\d+)\s*packet\(?s?\)?\s*transmitted/i.exec(t)) || (m = /sent\s*(?:packets?)?\s*(?:number)?\s*[=:]\s*(\d+)/i.exec(t)))
      r.sent = +m[1];
    if ((m = /(\d+)\s*packet\(?s?\)?\s*received/i.exec(t)) || (m = /received\s*(?:packets?)?\s*(?:number)?\s*[=:]\s*(\d+)/i.exec(t)))
      r.recv = +m[1];
    if (
      (m = /percent\s*(\d+(?:\.\d+)?)\s*%?\s*packets?\s*los[st]/i.exec(t)) ||
      (m = /(\d+(?:\.\d+)?)\s*%\s*(?:packet\s*)?loss/i.exec(t)) ||
      (m = /loss[^\d\n]{0,25}?(\d+(?:\.\d+)?)\s*%/i.exec(t)) ||
      (m = /los[st]\s*(?:ratio|rate)[^\d\n]*?(\d+(?:\.\d+)?)/i.exec(t))
    )
      r.loss = +m[1];
    if ((m = /min\/avg\/max\s*=\s*[\d.]+\/([\d.]+)\//i.exec(t)) || (m = /average[^\d\n]{0,20}([\d.]+)/i.exec(t))) r.avg = +m[1];
    if (r.sent == null || r.recv == null) {
      // tabela "Sent  Received  Loss"
      parseBody(t).forEach(function (row) {
        var s = g(row, "Sent Packet", "Sent"),
          v = g(row, "Received Packet", "Received"),
          l = g(row, "Loss", "Lost");
        if (r.sent == null && /^\d+$/.test(s)) r.sent = +s;
        if (r.recv == null && /^\d+$/.test(v)) r.recv = +v;
        if (r.loss == null && /^\d+(\.\d+)?%?$/.test(l)) r.loss = parseFloat(l);
      });
    }
    var L = t.split("\n");
    var replies = L.filter(function (l) {
      return /reply from|bytes\s*=\s*\d+.*(time|ttl)/i.test(l);
    }).length;
    var tos = L.filter(function (l) {
      return /request time ?out|timed out|unreachable/i.test(l);
    }).length;
    if (r.recv == null && r.sent != null && r.loss != null) r.recv = Math.round((r.sent * (100 - r.loss)) / 100);
    if (r.recv == null && (replies || tos)) {
      r.recv = replies;
      if (r.sent == null) r.sent = replies + tos;
    }
    if (r.loss == null && r.sent) r.loss = Math.round(((r.sent - r.recv) * 1000) / r.sent) / 10;
    // fim do teste: estatística ou "N reports in total" (o MAE manda um relatório por resposta)
    r.done = /ping statistics|packet\(?s?\)?\s*transmitted|reports? in total|sent\s*packets?\s*[=:]/i.test(t);
    r.known = r.recv != null && r.done;
    if (rc && rc[1] !== "0") {
      r.known = true;
      r.ok = false;
      r.msg = "NOK · " + rc[1] + " " + rc[2].trim();
      return r;
    }
    if (/\[TIMEOUT/.test(t)) {
      r.known = r.known || false;
    }
    if (!r.known) {
      r.msg = "resultado do PING não reconhecido — veja a resposta no log";
      return r;
    }
    r.ok = r.recv > 0;
    r.msg =
      (r.ok ? "OK" : "NOK") +
      " · " +
      r.recv +
      "/" +
      (r.sent != null ? r.sent : "?") +
      " recebidos" +
      (r.loss != null ? " · perda " + r.loss + "%" : "") +
      (r.avg != null ? " · média " + r.avg + " ms" : "");
    return r;
  }
  // respostas de PING coladas na leitura TX, por comando, com resultado (ok/falhou) e tempo
  function pingBlocks(text) {
    // PINGs colados na leitura TX
    var t = normText(text),
      re = /%%(?:\/\*\d+\*\/)?\s*(PING\s*:[^%\n]*?;?)\s*%%/gi,
      m,
      idx = [],
      out = {};
    while ((m = re.exec(t))) idx.push({ at: m.index, end: re.lastIndex, cmd: m[1] });
    idx.forEach(function (b, i) {
      var dst = (/DSTIP\s*=\s*"?([\d.]+)/i.exec(b.cmd) || [])[1];
      if (!dst) return;
      var nx = t.slice(b.end).search(/%%(?:\/\*\d+\*\/)?\s*[A-Z]{2,4}[\s:]/i);
      var body = i + 1 < idx.length ? t.slice(b.end, idx[i + 1].at) : nx >= 0 ? t.slice(b.end, b.end + nx) : t.slice(b.end);
      var r = pingParse(body);
      if (r.known) out[dst] = { ok: r.ok, msg: r.msg, at: "colado" };
    });
    return out;
  }

  // ---------- base de gateways (MME/SGW VIVO por grupo de sites) ----------
  function gwLabel(i) {
    var G = TXGW.g[i];
    if (!G) return "";
    var ufs = most(
        (G.s || []).map(function (s) {
          return s[1];
        })
      ),
      cities = [];
    (G.s || []).forEach(function (s) {
      if (s[3] && cities.indexOf(s[3]) < 0) cities.push(s[3]);
    });
    var u = [];
    (G.s || []).forEach(function (s) {
      if (s[1] && u.indexOf(s[1]) < 0) u.push(s[1]);
    });
    return (
      "G" +
      (i + 1) +
      " · " +
      (u.join("/") || "sem sites") +
      (cities.length ? " · " + cities.slice(0, 3).join(", ") + (cities.length > 3 ? " +" + (cities.length - 3) : "") : "") +
      " · MME " +
      G.gw
        .filter(function (x) {
          return /^MME/i.test(x[0]);
        })
        .map(function (x) {
          return x[1];
        })
        .join(" / ")
    );
  }
  // acha o grupo de core VIVO (MME/SGW) do site: pelo nome na planilha de core, senão pela cidade/UF
  function gwFind(site, city, uf) {
    var k = core(site),
      i,
      j;
    if (k)
      for (i = 0; i < TXGW.g.length; i++)
        for (j = 0; j < (TXGW.g[i].s || []).length; j++)
          if (core(TXGW.g[i].s[j][0]) === k)
            return { i: i, why: "site " + TXGW.g[i].s[j][0] + " está na planilha", uf: TXGW.g[i].s[j][1], city: TXGW.g[i].s[j][3] };
    var c = nk(city),
      u = String(uf || "").toUpperCase();
    if (c)
      for (i = 0; i < TXGW.g.length; i++)
        if (
          (TXGW.g[i].s || []).some(function (s) {
            return nk(s[3]) === c && (!u || s[1] === u);
          })
        )
          return { i: i, why: "município " + city + (u ? "/" + u : "") };
    if (u) {
      var hit = [];
      TXGW.g.forEach(function (G, x) {
        var n = (G.s || []).filter(function (s) {
          return s[1] === u;
        }).length;
        if (n) hit.push({ i: x, n: n });
      });
      if (hit.length === 1) return { i: hit[0].i, why: "UF " + u };
      if (hit.length > 1) {
        hit.sort(function (a, b) {
          return b.n - a.n;
        });
        return { i: hit[0].i, why: "UF " + u + " (tem " + hit.length + " grupos — CONFIRA)", amb: true };
      }
    }
    return null;
  }
  // lê a planilha de core VIVO (MME/SGW por grupo/UF) enviada pelo usuário
  function parseGwBook(ab, fname) {
    if (!window.XLSX) throw new Error("A biblioteca de planilhas (XLSX) não carregou.");
    var wb = XLSX.read(new Uint8Array(ab), { type: "array" }),
      sh = wb.Sheets[wb.SheetNames[0]];
    var rows = XLSX.utils.sheet_to_json(sh, { header: 1, raw: false, defval: null }),
      G = [],
      cur = null,
      I = null;
    rows.forEach(function (r) {
      r = r || [];
      var gw = [];
      r.forEach(function (c) {
        var m = /^\s*((?:MME|SGW)[_ ]?\d*)[\s ]*\(\s*([\d.]+)\s*\)/i.exec(sv(c));
        if (m && ipOk(m[2])) gw.push([m[1].toUpperCase().replace(" ", "_"), m[2]]);
      });
      if (gw.length) {
        cur = { gw: gw, s: [] };
        G.push(cur);
        var h = r.map(nk);
        I = { site: h.indexOf("elementoid"), uf: h.indexOf("uf"), reg: h.indexOf("regional"), city: h.indexOf("municipio") };
        return;
      }
      if (!cur || !I || I.site < 0) return;
      var st = sv(r[I.site]);
      if (!st || st === "-") return;
      cur.s.push([
        st.toUpperCase(),
        I.uf >= 0 ? sv(r[I.uf]).toUpperCase() : "",
        I.reg >= 0 ? sv(r[I.reg]) : "",
        I.city >= 0 ? sv(r[I.city]) : ""
      ]);
    });
    if (!G.length) throw new Error("Nenhum cabeçalho com MME_1 (ip) / SGW_1 (ip) encontrado na 1ª aba.");
    return { file: fname, at: Date.now(), g: G };
  }

  // ---------- ENG-SI (IPs VIVO) ----------
  function t0(v) {
    return v == null ? "" : String(v).trim();
  }
  // nº da coluna → letra do Excel (0 → A, 26 → AA)
  function colL(c) {
    var s = "";
    c++;
    while (c > 0) {
      var m = (c - 1) % 26;
      s = String.fromCharCode(65 + m) + s;
      c = Math.floor((c - 1) / 26);
    }
    return s;
  }
  function nt(h) {
    return t0(h).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ");
  }
  // h = cabeçalho da coluna; ctx = cabeçalho de grupo acima (ex.: "Service (S1/X2)", "INFRA") — ENG-SI tem 2 níveis
  function fieldOf(h, ctx) {
    var t = nt(h),
      c = nt(ctx);
    if (!t || t.length > 60 || /^[\d.\/\s]+$/.test(t)) return null;
    var all = (t + " " + c).trim();
    var op = /vivo/.test(t)
      ? "VIVO"
      : /(^|[^a-z])tim([^a-z]|$)/.test(t)
        ? "TIM"
        : /vivo/.test(c)
          ? "VIVO"
          : /(^|[^a-z])tim([^a-z]|$)/.test(c)
            ? "TIM"
            : "";
    if (/^infra (tim|vivo)$/.test(t)) return { f: "vlan", op: op }; // "Infra Tim"/"Infra Vivo" = VLAN (PROJETO LÓGICO AUTOMÁTICO)
    if (/(^|[^a-z])(rede|network)([^a-z]|$)/.test(t) && !/mascara|mask/.test(t)) return null; // endereço de rede: não serve
    // classifica o título de uma coluna da ENG-SI (vlan, gw, mask, s1x2, infra…)
    function cls(x) {
      return /vlan/.test(x)
        ? "vlan"
        : /gateway|(^|[^a-z])d?gw([^a-z]|$)|(^|[^a-z])gat\.?([^a-z]|$)|next ?hop|proximo salto/.test(x)
          ? "gw"
          : /mascara|(^|[^a-z])mask|netmask|prefixo/.test(x)
            ? "mask"
            : /s1 ?[\/&-]? ?x2|loopback|sinalizacao/.test(x)
              ? "s1x2"
              : /(^|[^a-z])oam([^a-z]|$)|omch|gerencia/.test(x)
                ? "oam"
                : /infra|ip (do )?site|interface|servico|ip lte|ip eth/.test(x)
                  ? "infra"
                  : "";
    }
    var f = cls(t);
    if (!f || (f === "infra" && /servi/.test(t) && /s1|x2/.test(c))) f = cls(all) || f;
    if (f === "mask" && /s1|x2|servi/.test(all) && !/infra/.test(t)) f = "smask"; // máscara do serviço (loopback é /32)
    return f ? { f: f, op: op } : null;
  }
  // IP que o Excel salvou sem pontos (ex.: 10109160198 → 10.109.160.198)
  function dotless(s) {
    var out = [];
    for (var a = 1; a <= 3; a++)
      for (var b = 1; b <= 3; b++)
        for (var c = 1; c <= 3; c++) {
          var d = s.length - a - b - c;
          if (d < 1 || d > 3) continue;
          var p = [s.slice(0, a), s.slice(a, a + b), s.slice(a + b, a + b + c), s.slice(a + b + c)];
          if (
            p.every(function (x) {
              return +x <= 255 && !(x.length > 1 && x[0] === "0");
            })
          )
            out.push(p.join("."));
        }
    return out;
  }
  // valida e normaliza um valor da ENG-SI para o campo f (VLAN 1–4094, máscara, IP…)
  function engVal(f, raw, hint) {
    var s = t0(raw).replace(/\s+/g, ""),
      m;
    if (f === "vlan") {
      m = /^(\d{1,4})(\.0+)?$/.exec(s);
      return m && +m[1] >= 1 && +m[1] <= 4094 ? { v: m[1] } : null;
    }
    if (f === "mask" || f === "smask") {
      if (ipOk(s) && maskBits(s) >= 8) return { v: s };
      m = /^\/?(\d{1,2})$/.exec(s);
      return m && +m[1] >= 8 && +m[1] <= 32 ? { v: bits2mask(+m[1]) } : null;
    }
    m = /^(\d{1,3}(?:\.\d{1,3}){3})(?:\/(\d{1,2}))?$/.exec(s);
    if (m && ipOk(m[1])) return { v: m[1], mb: m[2] ? +m[2] : null };
    if (/^\d{7,12}$/.test(s)) {
      var c = dotless(s);
      if (!c.length) return null;
      var best = c
        .map(function (ip) {
          var q = ip.split("."),
            sc = 0;
          (hint || []).forEach(function (h) {
            var r = h.split(".");
            if (r[0] === q[0]) sc += 2;
            if (r[0] === q[0] && r[1] === q[1]) sc += 3;
          });
          if (/^(10|172|192|100)\./.test(ip)) sc += 1;
          return { ip: ip, sc: sc };
        })
        .sort(function (x, y) {
          return y.sc - x.sc;
        });
      if (best.length > 1 && best[0].sc === best[1].sc)
        return {
          v: best[0].ip,
          fix: s,
          amb: best.map(function (x) {
            return x.ip;
          })
        };
      return { v: best[0].ip, fix: s };
    }
    return null;
  }
  // repete para a direita o último valor não vazio da linha (células mescladas do Excel)
  function ffRow(row) {
    var o = [],
      last = "";
    (row || []).forEach(function (v, i) {
      if (t0(v)) last = t0(v);
      o[i] = last;
    });
    return o;
  }
  // candidatos de IPs VIVO/TIM do site na ENG-SI: varre todas as abas e devolve valores, operadora e de onde vieram
  function engCands(sheets, site) {
    var out = [],
      notes = [],
      seen = {},
      key = core(site),
      siteSeen = false,
      sites = [];
    function push(f, op, raw, sh, r, c, lab, hint) {
      var x = engVal(f, raw, hint);
      if (!x) return false;
      var k = f + "|" + x.v + "|" + op + "|" + sh;
      if (seen[k]) return true;
      seen[k] = 1;
      out.push({
        f: f,
        op: op,
        v: x.v,
        where: sh + "!" + colL(c) + (r + 1),
        rk: sh + "#" + r,
        lab: t0(lab).replace(/\s+/g, " "),
        fix: x.fix || "",
        amb: x.amb || null
      });
      if (x.mb && f !== "mask") push(f === "s1x2" ? "smask" : "mask", op, "/" + x.mb, sh, r, c, lab + " (/" + x.mb + ")");
      return true;
    }
    (sheets || []).forEach(function (sh) {
      var rows = sh.rows || [],
        hr = -1,
        best = 0,
        i;
      for (i = 0; i < rows.length; i++)
        (rows[i] || []).forEach(function (c) {
          if (key && core(t0(c)) === key) siteSeen = true;
        });
      for (i = 0; i < Math.min(rows.length, 40); i++) {
        var n = (rows[i] || []).filter(function (c) {
          return fieldOf(c, "");
        }).length;
        if (n >= 3 && n > best) {
          best = n;
          hr = i;
        }
      }
      if (hr >= 0) {
        // layout em tabela (uma linha por site / operadora)
        var H = rows[hr],
          up1 = ffRow(rows[hr - 1]),
          up2 = ffRow(rows[hr - 2]),
          siteC = -1,
          opC = -1;
        var ctx = function (c) {
          return [up2[c], up1[c]].filter(Boolean).join(" ");
        };
        var W = Math.max(H.length, (rows[hr - 1] || []).length);
        for (var cc = 0; cc < W; cc++)
          [H[cc], (rows[hr - 1] || [])[cc], (rows[hr - 2] || [])[cc]].forEach(function (h) {
            var t = nk(h);
            if (siteC < 0 && /^(siteid|site|elementoid|elemento|enodebname|nename|ne|sigla|estacao|sitea|siteaid)$/.test(t)) siteC = cc;
            if (opC < 0 && /^operador/.test(t)) opC = cc;
          });
        var data = [];
        for (var r = hr + 1; r < rows.length; r++)
          if (
            (rows[r] || []).some(function (x) {
              return t0(x);
            })
          )
            data.push(r);
        var sel = data;
        if (siteC >= 0)
          data.forEach(function (r) {
            var v = t0(rows[r][siteC]).toUpperCase();
            if (
              v &&
              v !== "-" &&
              !sites.some(function (x) {
                return core(x) === core(v);
              })
            )
              sites.push(v);
          });
        if (siteC >= 0) {
          var mm = data.filter(function (r) {
            return key && core(t0(rows[r][siteC])) === key;
          });
          sel = mm;
          if (!mm.length && data.length && key) notes.push(sh.name + ": " + site + " não aparece na coluna de site.");
        } else if (data.length > 6) {
          sel = [];
          notes.push(sh.name + ": tabela com " + data.length + " linhas e sem coluna de site — ignorada.");
        }
        sel.forEach(function (r) {
          var row = rows[r] || [],
            rop = opC >= 0 ? (/vivo/i.test(row[opC]) ? "VIVO" : /tim/i.test(row[opC]) ? "TIM" : "") : "";
          var hint = row.map(t0).filter(ipOk);
          for (var c = 0; c < W; c++) {
            var fo = fieldOf(H[c], ctx(c));
            if (fo) push(fo.f, fo.op || rop, row[c], sh.name, r, c, (ctx(c) ? ctx(c) + " › " : "") + t0(H[c]), hint);
          }
        });
      }
      for (i = 0; i < Math.min(rows.length, 400); i++) {
        // layout rótulo → valor (ao lado ou abaixo)
        if (hr >= 0 && i >= hr - 2) continue; // abaixo do cabeçalho da tabela são valores, não rótulos
        var row2 = rows[i] || [];
        for (var c = 0; c < row2.length; c++) {
          if (typeof row2[c] !== "string") continue;
          var fo = fieldOf(row2[c], "");
          if (!fo) continue;
          var done = false;
          for (var k2 = c + 1; k2 <= c + 3 && k2 < row2.length; k2++)
            if (t0(row2[k2])) {
              done = push(fo.f, fo.op, row2[k2], sh.name, i, k2, row2[c]);
              break;
            }
          if (!done && hr < 0 && rows[i + 1]) push(fo.f, fo.op, rows[i + 1][c], sh.name, i + 1, c, row2[c]);
        }
      }
    });
    return { c: out, notes: notes, siteSeen: siteSeen, sites: sites };
  }
  // texto colado (Excel ou texto) → linhas de células
  function textRows(txt) {
    return String(txt || "")
      .replace(/\r/g, "")
      .split("\n")
      .map(function (l) {
        return /\t/.test(l) ? l.split("\t") : l.split(/\s{2,}|\s*[:=]\s+|\s*;\s*/);
      });
  }
  // linhas a partir de A1 (para o endereço bater com o Excel) e valor cru (IP salvo como número não vira 1,01E+10)
  function engRows(ws) {
    if (!ws || !ws["!ref"]) return [];
    var rg = XLSX.utils.decode_range(ws["!ref"]);
    rg.s = { r: 0, c: 0 };
    return XLSX.utils
      .sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true, range: rg })
      .slice(0, 6000)
      .map(function (r) {
        return (r || []).map(function (v) {
          return typeof v === "number" ? (Number.isInteger(v) ? String(v) : String(v)) : v;
        });
      });
  }
  // lê a planilha ENG-SI (.xlsx) inteira (todas as abas como matriz de valores)
  function parseEngBook(ab, fname) {
    if (!window.XLSX) throw new Error("A biblioteca de planilhas (XLSX) não carregou.");
    var wb = XLSX.read(new Uint8Array(ab), { type: "array" });
    return {
      file: fname,
      at: Date.now(),
      sheets: wb.SheetNames.map(function (n) {
        return { name: n, rows: engRows(wb.Sheets[n]) };
      })
    };
  }

  // ---------- parâmetros por site (salvos no navegador) ----------
  function txP() {
    var k = core(S.site) || "_";
    return S.U["tx_" + k] || (S.U["tx_" + k] = lsGet(LS_TXP + k, {}));
  }
  function txSave() {
    if (S.site) lsSet(LS_TXP + core(S.site), txP());
  }
  function txPings() {
    return lsGet(LS_TXPING + core(S.site), {});
  }

  // ---------- modelo TX ----------
  function txModel(Rrs, info) {
    var T = { block: [], warn: [], site: S.site },
      p = txP(),
      R = readAll(S.txRead);
    Object.keys(Rrs || {}).forEach(function (k) {
      if (!R[k] || (!R[k].rows.length && Rrs[k].rows.length)) R[k] = Rrs[k];
    });
    T.R = R;
    T.hasRead = !!(R["LST DEVIP"] && R["LST DEVIP"].rows.length);
    // site hoje
    T.dev = rowsOf(R, "LST DEVIP")
      .map(function (r) {
        return {
          cn: g(r, "Cabinet No.") || "0",
          srn: g(r, "Subrack No.") || "0",
          sn: g(r, "Slot No."),
          sbt: g(r, "Subboard Type"),
          pt: g(r, "Port Type"),
          pn: g(r, "Port No."),
          vrf: g(r, "VRF Index") || "0",
          ip: g(r, "IP Address"),
          mask: g(r, "Mask"),
          label: g(r, "User Label")
        };
      })
      .filter(function (d) {
        return ipOk(d.ip);
      });
    var devBy = {};
    T.dev.forEach(function (d) {
      devBy[d.ip] = d;
    });
    T.vm = rowsOf(R, "LST VLANMAP")
      .map(function (r) {
        return { nh: g(r, "Next Hop IP", "Next Hop"), vlan: g(r, "VLAN ID"), mask: g(r, "Mask") };
      })
      .filter(function (x) {
        return ipOk(x.nh);
      });
    // LST IPRT: o cabeçalho muda conforme a versão ("Destination Mask" ou só "Mask", "Next Hop IP" ou "Next Hop IP Address"…)
    T.rts = rowsOf(R, "LST IPRT")
      .map(function (r) {
        var mk = g(r, "Destination Mask", "Destination IP Mask", "DSTMASK", "Mask");
        if (!ipOk(nip(mk)) && maskBits(mk) < 0)
          Object.keys(r).forEach(function (k) {
            if (/mask/i.test(k) && maskBits(sv(r[k])) >= 0) mk = sv(r[k]);
          });
        return {
          idx: g(r, "Route Index", "RTIDX"),
          dst: nip(g(r, "Destination IP", "Destination IP Address", "DSTIP")),
          mask: nip(mk),
          nh: nip(g(r, "Next Hop IP", "Next Hop IP Address", "NEXTHOP", "Next Hop")),
          desc: g(r, "Description", "DESCRI")
        };
      })
      .filter(function (x) {
        return x.idx !== "";
      });
    if (T.hasRead) {
      // sem IPRT lido eu recriaria rotas que já existem
      var ipr = R["LST IPRT"];
      if (!ipr) T.block.push("Falta o LST IPRT na leitura TX — sem ele não sei quais rotas já existem. Rode “Ler TX do MAE” de novo.");
      else if (!T.rts.length && /\d+\.\d+\.\d+\.\d+/.test(ipr.raw.join("\n")))
        T.block.push(
          "Não consegui ler a tabela do LST IPRT (formato diferente) — confira a resposta e me mande para ajustar; nenhuma rota gerada."
        );
    }
    T.hosts = rowsOf(R, "LST SCTPHOST")
      .map(function (r) {
        var port = "";
        Object.keys(r).forEach(function (k) {
          if (!port && /port/i.test(k) && /^\d{3,5}$/.test(sv(r[k]))) port = sv(r[k]);
        });
        return { id: g(r, "SCTP Host ID"), ips: ipsIn(r), port: port, label: g(r, "User Label") };
      })
      .filter(function (h) {
        return h.id !== "";
      });
    T.ups = rowsOf(R, "LST USERPLANEHOST")
      .map(function (r) {
        return { id: g(r, "User Plane Host ID", "UP Host ID"), ips: ipsIn(r), label: g(r, "User Label") };
      })
      .filter(function (h) {
        return h.id !== "";
      });
    var omch = [];
    rowsOf(R, "LST OMCH").forEach(function (r) {
      var v = g(r, "Local IP");
      if (ipOk(v)) omch.push(v);
    });

    // core VIVO (MME/SGW)
    var gi = p.grp != null && p.grp !== "" && TXGW.g[+p.grp] ? { i: +p.grp, why: "escolhido à mão" } : gwFind(S.site, info.city, info.uf);
    T.gi = gi;
    T.gw = gi ? TXGW.g[gi.i].gw.slice() : [];
    if (!gi) T.block.push("Grupo de MME/SGW não identificado para " + (S.site || "o site") + " — escolha o grupo em (a).");
    else if (gi.amb) T.warn.push("A UF " + info.uf + " tem mais de um grupo de MME/SGW na planilha — confira o grupo em (a).");
    T.mme = T.gw
      .filter(function (x) {
        return /^MME/i.test(x[0]);
      })
      .map(function (x) {
        return x[1];
      });

    // placa / porta (sempre do LST DEVIP)
    var eth = T.dev.filter(function (d) {
      return ptCode(d.pt) === "ETH";
    });
    var ref =
      eth.filter(function (d) {
        return /lte|4g|enb/i.test(d.label) && !/vivo/i.test(d.label);
      })[0] ||
      eth.filter(function (d) {
        return d.label && !/gsm|2g|5g|nr|umts|3g|vivo|omch/i.test(d.label);
      })[0] ||
      eth.filter(function (d) {
        return !/vivo/i.test(d.label);
      })[0] ||
      eth[0];
    T.ref = ref || null;
    var d = { sn: ref ? ref.sn : "", pn: ref ? ref.pn : "", lpn: "1", cn: ref ? ref.cn : "0", srn: ref ? ref.srn : "0", rt0: "21" };
    if (T.hasRead && !ref) T.block.push("Nenhuma porta Ethernet no LST DEVIP — não consigo saber a placa (SN) e a ETHport.");

    // ENG-SI
    var E = { c: [], notes: [], siteSeen: false };
    if (ENG) E = engCands(ENG.sheets, S.site);
    if (p.engTxt) {
      var E2 = engCands([{ name: "colado", rows: textRows(p.engTxt) }], S.site);
      E.c = E2.c.concat(E.c);
      E.notes = E.notes.concat(E2.notes);
    }
    T.eng = E;
    if (ENG && !E.siteSeen && E.sites.length)
      T.block.push(
        "A ENG-SI carregada (" +
          ENG.file +
          ") é do site " +
          E.sites.map(canonSite).join(", ") +
          " e o site escolhido é " +
          (S.site || "nenhum") +
          " — escolha o site certo em (a) ou use o botão em (b)."
      );
    // TX já feita: o próprio site informa os valores VIVO (USER LABEL com VIVO no DEVIP + VLANMAP do gateway)
    T.siteVivo = false;
    T.dev.forEach(function (x) {
      if (!/vivo/i.test(x.label)) return;
      var pt = ptCode(x.pt),
        b = maskBits(x.mask);
      if (pt === "ETH") {
        T.siteVivo = true;
        E.c.push({ f: "infra", op: "VIVO", v: x.ip, where: "site (LST DEVIP)", rk: "site", lab: x.label, site: true });
        if (b > 0) E.c.push({ f: "mask", op: "VIVO", v: x.mask, where: "site (LST DEVIP)", rk: "site", lab: x.label, site: true });
        T.vm.forEach(function (v) {
          if (b > 0 && b < 32 && inNet(v.nh, x.ip, b) && v.nh !== x.ip) {
            E.c.push({
              f: "gw",
              op: "VIVO",
              v: v.nh,
              where: "site (LST VLANMAP)",
              rk: "site",
              lab: "next hop na sub-rede " + x.label,
              site: true
            });
            E.c.push({
              f: "vlan",
              op: "VIVO",
              v: v.vlan,
              where: "site (LST VLANMAP)",
              rk: "site",
              lab: "VLAN do next hop " + v.nh,
              site: true
            });
          }
        });
      } else if (pt === "LOOPINT") {
        T.siteVivo = true;
        E.c.push({ f: "s1x2", op: "VIVO", v: x.ip, where: "site (LST DEVIP)", rk: "site", lab: x.label, site: true });
      }
    });
    var vlanUsed = {};
    T.vm.forEach(function (x) {
      vlanUsed[x.vlan] = x;
    });
    var nhUsed = {};
    T.vm.forEach(function (x) {
      nhUsed[x.nh] = x;
    });
    // o valor já está em uso no site? (VLAN, gateway na rede de algum IP, IP já configurado)
    function onSite(f, v) {
      if (f === "vlan") return !!vlanUsed[v];
      if (f === "gw")
        return (
          !!nhUsed[v] ||
          T.dev.some(function (x) {
            var b = maskBits(x.mask);
            return b > 0 && b < 32 && inNet(v, x.ip, b);
          })
        );
      if (f === "mask") return false;
      return !!devBy[v];
    }
    var pk = {};
    // escolhe o valor do campo f para o TX VIVO pela prioridade: VIVO novo → sem operadora → ENG-SI já aplicada → do próprio site
    function pick(f, rk) {
      var c = E.c.filter(function (x) {
        return x.f === f && x.op !== "TIM";
      });
      // 1) VIVO novo · 2) sem operadora novo · 3) ENG-SI já aplicada no site · 4) do próprio site (USER LABEL VIVO)
      var tiers = [
        c.filter(function (x) {
          return x.op === "VIVO" && !x.site && !onSite(f, x.v);
        }),
        c.filter(function (x) {
          return x.op === "" && !onSite(f, x.v);
        }),
        c.filter(function (x) {
          return !x.site;
        }),
        c.filter(function (x) {
          return x.site;
        })
      ];
      for (var i = 0; i < tiers.length; i++)
        if (tiers[i].length) {
          var s = tiers[i].filter(function (x) {
            return rk && x.rk === rk;
          })[0];
          return s || tiers[i][0];
        }
      return null;
    }
    pk.infra = pick("infra");
    var rk = pk.infra ? pk.infra.rk : "";
    ["vlan", "mask", "gw", "s1x2"].forEach(function (f) {
      pk[f] = pick(f, rk);
    });
    T.pk = pk;
    T.src = {};
    T.v = {};
    ["vlan", "infra", "mask", "gw", "s1x2"].forEach(function (f) {
      var u = p[f] != null ? String(p[f]).trim() : "";
      if (u) {
        T.v[f] = u;
        T.src[f] = "editado";
      } else if (pk[f]) {
        T.v[f] = pk[f].v;
        T.src[f] =
          "ENG-SI " +
          pk[f].where +
          (pk[f].op ? " · " + pk[f].op : "") +
          (pk[f].lab ? " · “" + pk[f].lab + "”" : "") +
          (pk[f].fix ? " · estava sem pontos (" + pk[f].fix + ")" : "");
        if (pk[f].amb)
          T.warn.push(
            "Na ENG-SI o " +
              f +
              " veio sem pontos (" +
              pk[f].fix +
              ") e dá para ler de mais de um jeito: " +
              pk[f].amb.join(" / ") +
              " — usei " +
              pk[f].v +
              ", confira."
          );
      } else T.v[f] = "";
    });
    if (!T.v.mask) {
      T.v.mask = "255.255.255.248";
      T.src.mask = "padrão do roteiro (/29)";
    }
    if (T.src.vlan !== "editado" && T.v.vlan) {
      var vt = E.c.filter(function (x) {
        return x.f === "vlan" && x.op === "TIM" && x.v === T.v.vlan;
      })[0];
      if (
        vt &&
        !E.c.some(function (x) {
          return x.f === "vlan" && x.op === "VIVO";
        })
      )
        T.warn.push(
          "A VLAN " +
            T.v.vlan +
            " também aparece como “" +
            vt.lab +
            "” (" +
            vt.where +
            ") e a ENG-SI não tem VLAN VIVO preenchida — confira se é a VLAN a usar para a VIVO."
        );
    }
    var mb = maskBits(T.v.mask);
    if (!T.v.gw && ipOk(T.v.infra) && mb > 0 && mb < 31) {
      T.v.gw = n2ip(netOf(T.v.infra, mb) + 1);
      T.src.gw = "calculado: 1º IP da sub-rede — CONFIRME";
      T.gwCalc = true;
      if (T.v.gw === T.v.infra) T.v.gw = "";
    }
    E.c
      .filter(function (x) {
        return x.op === "TIM";
      })
      .forEach(function (x) {
        if (!devBy[x.v] && (x.f === "infra" || x.f === "s1x2"))
          T.warn.push("A ENG-SI traz " + x.lab + " = " + x.v + " (TIM) que não está no LST DEVIP — confira se a TIM já está configurada.");
      });

    // parâmetros (calculados × editados)
    var hU = {};
    T.hosts.forEach(function (h) {
      hU[h.id] = h;
    });
    var hasIp = function (h) {
      return h.ips.indexOf(T.v.s1x2) >= 0;
    };
    var exS1 = T.hosts.filter(function (h) {
      return hasIp(h) && (h.port === "36412" || (!h.port && !/x2/i.test(h.label)));
    })[0];
    var exX2 = T.hosts.filter(function (h) {
      return hasIp(h) && (h.port === "36422" || (!h.port && /x2/i.test(h.label))) && h !== exS1;
    })[0];
    var used = {};
    Object.keys(hU).forEach(function (k) {
      used[k] = 1;
    });
    d.hS1 = exS1 ? exS1.id : String(nextFree(30, used));
    used[d.hS1] = 1;
    d.hX2 = exX2 ? exX2.id : String(nextFree(31, used));
    var exUp = T.ups.filter(function (h) {
        return h.ips.indexOf(T.v.s1x2) >= 0;
      })[0],
      uU = {};
    T.ups.forEach(function (h) {
      uU[h.id] = 1;
    });
    d.up = exUp ? exUp.id : String(nextFree(30, uU));
    T.def = d;
    T.p = {};
    Object.keys(d).forEach(function (k) {
      T.p[k] = p[k] != null && String(p[k]).trim() !== "" ? String(p[k]).trim() : d[k];
    });
    var P = T.p,
      V = T.v;
    T.exS1 = exS1 && exS1.id === P.hS1;
    T.exX2 = exX2 && exX2.id === P.hX2;
    T.exUp = exUp && exUp.id === P.up;
    if (!T.exS1 && hU[P.hS1])
      T.block.push("SCTPHOST " + P.hS1 + " já existe no site (" + (hU[P.hS1].label || hU[P.hS1].ips.join(",")) + ") — use outro ID.");
    if (!T.exX2 && hU[P.hX2])
      T.block.push("SCTPHOST " + P.hX2 + " já existe no site (" + (hU[P.hX2].label || hU[P.hX2].ips.join(",")) + ") — use outro ID.");
    if (P.hS1 === P.hX2) T.block.push("SCTPHOST do S1 e do X2 com o mesmo ID (" + P.hS1 + ").");
    if (!T.exUp && uU[P.up]) T.block.push("USERPLANEHOST " + P.up + " já existe no site — use outro ID.");

    // conferências (o script não pode dar erro)
    if (!T.hasRead) T.block.push("Falta a leitura TX do site (LST DEVIP e cia.) — use “Ler TX do MAE” ou cole as respostas em (c).");
    if (!/^\d+$/.test(V.vlan) || +V.vlan < 1 || +V.vlan > 4094)
      T.block.push("VLAN VIVO " + (V.vlan ? "inválida (" + V.vlan + ")" : "não informada") + ".");
    ["infra", "gw", "s1x2"].forEach(function (f) {
      if (!ipOk(V[f]))
        T.block.push(
          { infra: "IP INFRA VIVO", gw: "Gateway VIVO", s1x2: "IP S1/X2 VIVO" }[f] +
            (V[f] ? " inválido (" + V[f] + ")" : " não informado") +
            "."
        );
    });
    if (mb < 8 || mb > 30) T.block.push("Máscara do IP INFRA inválida (" + V.mask + ").");
    if (!P.sn || !P.pn) T.block.push("Placa (SN) / ETHport não identificadas — preencha nos parâmetros.");
    T.skip = {};
    if (ipOk(V.infra) && mb >= 8) {
      var ex = devBy[V.infra];
      if (ex) {
        if (ptCode(ex.pt) === "ETH") {
          T.skip.infra = "já existe no site (SN " + ex.sn + " ETH " + ex.pn + (ex.label ? " · " + ex.label : "") + ")";
          if (maskBits(ex.mask) !== mb)
            T.block.push("IP INFRA " + V.infra + " já está no site com máscara " + ex.mask + " e a ENG-SI pede " + V.mask + " — confira.");
        } else T.block.push("IP INFRA " + V.infra + " já está no site numa porta " + ex.pt + ".");
      } else
        T.dev.forEach(function (x) {
          var b = maskBits(x.mask);
          if ((x.vrf || "0") === "0" && b >= 0 && overlap(x.ip, b, V.infra, mb))
            T.block.push(
              "A sub-rede " +
                n2ip(netOf(V.infra, mb)) +
                "/" +
                mb +
                " (IP INFRA VIVO) sobrepõe " +
                x.ip +
                "/" +
                b +
                " (" +
                (x.label || x.pt) +
                ") que já está no site."
            );
        });
      if (mb < 31 && (ip2n(V.infra) === netOf(V.infra, mb) || ip2n(V.infra) === netOf(V.infra, mb) + Math.pow(2, 32 - mb) - 1))
        T.block.push("IP INFRA " + V.infra + " é o endereço de rede/broadcast da sub-rede /" + mb + ".");
      if (ipOk(V.gw)) {
        if (V.gw === V.infra) T.block.push("Gateway igual ao IP INFRA.");
        else if (!inNet(V.gw, V.infra, mb))
          T.block.push("Gateway " + V.gw + " fora da sub-rede do IP INFRA (" + n2ip(netOf(V.infra, mb)) + "/" + mb + ").");
      }
    }
    if (ipOk(V.s1x2)) {
      var ex2 = devBy[V.s1x2];
      if (ex2) {
        if (ptCode(ex2.pt) === "LOOPINT")
          T.skip.s1x2 = "já existe no site (loopback " + ex2.pn + (ex2.label ? " · " + ex2.label : "") + ")";
        else T.block.push("IP S1/X2 " + V.s1x2 + " já está numa porta " + ex2.pt + ".");
      } else
        T.dev.forEach(function (x) {
          var b = maskBits(x.mask);
          if (b >= 0 && b < 32 && inNet(V.s1x2, x.ip, b))
            T.block.push("IP S1/X2 " + V.s1x2 + " cai dentro da sub-rede de " + x.ip + "/" + b + " (" + (x.label || x.pt) + ").");
        });
      if (V.s1x2 === V.infra) T.block.push("IP S1/X2 igual ao IP INFRA.");
      else if (ipOk(V.infra) && mb >= 8 && inNet(V.s1x2, V.infra, mb))
        T.block.push("IP S1/X2 " + V.s1x2 + " dentro da sub-rede do IP INFRA.");
    }
    var lp = T.dev.filter(function (x) {
      return ptCode(x.pt) === "LOOPINT" && x.pn === P.lpn;
    });
    if (lp.length && !T.skip.s1x2)
      T.warn.push(
        "O loopback " +
          P.lpn +
          " já tem " +
          lp
            .map(function (x) {
              return x.ip + (x.label ? " (" + x.label + ")" : "");
            })
            .join(", ") +
          " — o IP S1/X2 VIVO entra como IP adicional nele."
      );
    var vmx = T.vm.filter(function (x) {
      return x.nh === V.gw;
    })[0];
    if (vmx) {
      if (vmx.vlan === V.vlan) T.skip.vlan = "VLANMAP para " + V.gw + " já existe (VLAN " + vmx.vlan + ")";
      else T.block.push("Já existe VLANMAP para " + V.gw + " com a VLAN " + vmx.vlan + " (ENG-SI: " + V.vlan + ").");
    }
    var tw = T.vm.filter(function (x) {
      return x.vlan === V.vlan && x.nh !== V.gw;
    })[0];
    if (tw) T.warn.push("A VLAN " + V.vlan + " já é usada no site para o next hop " + tw.nh + " — confira se é mesmo a VLAN da VIVO.");
    if (V.vrfWarn) T.warn.push(V.vrfWarn);

    // rotas para o core VIVO (/16, como a planilha) — sem duplicar destino
    var rU = {};
    T.rts.forEach(function (r) {
      rU[r.idx] = 1;
    });
    T.routes = [];
    var seenR = {};
    T.gw.forEach(function (x) {
      var dst = x[1].split(".").slice(0, 2).join(".") + ".0.0";
      if (seenR[dst]) {
        seenR[dst].names.push(x[0]);
        return;
      }
      var o = { dst: dst, mask: "255.255.0.0", names: [x[0]], desc: x[0] + "_VIVO" };
      var same = T.rts.filter(function (r) {
        return r.dst === dst && maskBits(r.mask) === 16;
      });
      // já existe com o MESMO next hop: mesmo destino (qualquer máscara) ou rota que já cobre o IP do core → não recria
      var cov =
        T.rts.filter(function (r) {
          return r.nh === nip(V.gw) && (r.dst === dst || r.dst === x[1]);
        })[0] ||
        T.rts.filter(function (r) {
          var b = maskBits(r.mask);
          return r.nh === nip(V.gw) && b > 0 && inNet(x[1], r.dst, b);
        })[0];
      if (cov)
        o.skip =
          "já existe no site via " +
          V.gw +
          " (RTIDX " +
          cov.idx +
          " · " +
          cov.dst +
          (maskBits(cov.mask) >= 0 ? "/" + maskBits(cov.mask) : "") +
          (cov.desc ? " · " + cov.desc : "") +
          ") — não recriada";
      else if (same.length) o.conflict = same[0];
      else {
        var wide = T.rts.filter(function (r) {
          var b = maskBits(r.mask);
          return b > 0 && b < 16 && inNet(dst, r.dst, b) && r.nh !== V.gw;
        })[0]; // rota default (0.0.0.0/0) é normal
        if (wide) o.wide = wide;
      }
      seenR[dst] = o;
      T.routes.push(o);
    });
    var n0 = parseInt(P.rt0, 10) || 21;
    T.routes.forEach(function (o) {
      if (o.skip || o.conflict) return;
      o.idx = nextFree(n0, rU);
      rU[o.idx] = 1;
      n0 = o.idx + 1;
    });
    T.routes.forEach(function (o) {
      if (o.conflict)
        T.warn.push(
          "Rota para " +
            o.dst +
            "/16 (" +
            o.names.join(", ") +
            ") já existe via " +
            o.conflict.nh +
            " (RTIDX " +
            o.conflict.idx +
            (o.conflict.desc ? " · " + o.conflict.desc : "") +
            ") — NÃO gerei a rota VIVO; confira se essa rota é da TIM."
        );
      if (o.wide)
        T.warn.push(
          "Já existe rota mais ampla " +
            o.wide.dst +
            "/" +
            maskBits(o.wide.mask) +
            " via " +
            o.wide.nh +
            " — a nova " +
            o.dst +
            "/16 via o gateway VIVO passa a ter preferência para esse destino."
        );
    });

    // USERLABEL vazio no DEVIP — sugestão (só entra no script se confirmar)
    var h2e = {};
    rowsOf(R, "LST SCTPHOST2EPGRP").forEach(function (r) {
      var e = g(r, "EPGroup ID");
      if (e !== "") (h2e[e] = h2e[e] || []).push(g(r, "SCTP Host ID"));
    });
    var lteH = {};
    rowsOf(R, "LST S1")
      .concat(rowsOf(R, "LST X2"))
      .forEach(function (r) {
        (h2e[g(r, "Control Plane EPGroup ID", "CP EPGroup ID")] || []).forEach(function (h) {
          lteH[h] = 1;
        });
      });
    var lteIps = {},
      otherIps = {};
    T.hosts.forEach(function (h) {
      h.ips.forEach(function (ip) {
        if (lteH[h.id] || /lte|4g|s1|x2/i.test(h.label)) lteIps[ip] = h.id;
        else otherIps[ip] = h.id;
      });
    });
    if (
      !Object.keys(lteH).length &&
      !T.hosts.some(function (h) {
        return /lte|4g|s1|x2/i.test(h.label);
      })
    ) {
      Object.keys(otherIps).forEach(function (ip) {
        lteIps[ip] = otherIps[ip];
      });
      otherIps = {};
    }
    T.ups.forEach(function (h) {
      h.ips.forEach(function (ip) {
        if (!lteIps[ip] && !otherIps[ip]) lteIps[ip] = "UP " + h.id;
      });
    });
    var peers = [];
    rowsOf(R, "LST SCTPPEER").forEach(function (r) {
      ipsIn(r).forEach(function (ip) {
        peers.push(ip);
      });
    });
    // rotas do site que já saem por esta interface (texto para a tabela)
    function viaRoutes(x) {
      var b = maskBits(x.mask);
      if (b <= 0 || b >= 32) return "";
      var rs = T.rts.filter(function (r) {
        return inNet(r.nh, x.ip, b);
      });
      if (!rs.length) return "";
      var txt = rs
        .map(function (r) {
          return r.desc;
        })
        .join(" ");
      if (
        peers.some(function (pi) {
          return rs.some(function (r) {
            var rb = maskBits(r.mask);
            return rb >= 0 && inNet(pi, r.dst, rb);
          });
        })
      )
        return "LTE";
      return /gsm|2g|bsc|abis/i.test(txt)
        ? "GSM"
        : /5g|(^|[^a-z])nr|amf|upf|gnb|(^|[^a-z])ng/i.test(txt)
          ? "5G"
          : /umts|3g|rnc|iub/i.test(txt)
            ? "UMTS"
            : /mme|sgw|s1|lte|4g|enb/i.test(txt)
              ? "LTE"
              : "";
    }
    var labeledLteEth = T.dev.some(function (x) {
      return ptCode(x.pt) === "ETH" && /lte/i.test(x.label) && !/vivo/i.test(x.label);
    });
    T.lab = T.dev
      .filter(function (x) {
        return !x.label;
      })
      .map(function (x) {
        var s = "",
          why = "",
          pt = ptCode(x.pt);
        if (x.ip === V.infra) {
          s = "LTE SERVICE_INFRA_VIVO";
          why = "IP INFRA da ENG-SI VIVO";
        } else if (x.ip === V.s1x2) {
          s = "LTE S1/X2_VIVO";
          why = "IP S1/X2 da ENG-SI VIVO";
        } else if (omch.indexOf(x.ip) >= 0) {
          s = "OMCH";
          why = "é o Local IP do LST OMCH";
        } else if (pt === "LOOPINT" && lteIps[x.ip]) {
          s = "LTE S1/X2_TIM";
          why = "usado no SCTPHOST/UPHOST " + lteIps[x.ip] + " do S1/X2";
        } else if (pt === "LOOPINT" && otherIps[x.ip]) {
          s = "5G SA_NSA CP/UP";
          why = "SCTPHOST " + otherIps[x.ip] + " fora do S1/X2 do LTE (provável 5G)";
        } else if (pt === "ETH") {
          var vr = viaRoutes(x);
          if (vr === "LTE") {
            s = "LTE SERVICE_TIM";
            why = "next hop das rotas do LTE/MME está nesta sub-rede";
          } else if (vr === "GSM") {
            s = "GSM";
            why = "rotas desta sub-rede descritas como GSM";
          } else if (vr === "5G") {
            s = "5G SA_NSA_INFRA IP";
            why = "rotas desta sub-rede descritas como 5G";
          } else if (vr === "UMTS") {
            s = "UMTS";
            why = "rotas desta sub-rede descritas como 3G";
          } else if (!labeledLteEth && maskBits(x.mask) === 29) {
            s = "LTE SERVICE_TIM";
            why = "palpite: máscara /29 como o serviço LTE — CONFIRA";
          } else why = "não identificado — escolha o texto";
        } else why = "não identificado — escolha o texto";
        var u = (p.lab || {})[x.ip] || {};
        return { d: x, sug: s, why: why, txt: u.t != null ? u.t : s, on: !!u.on, ok: !!(sbtCode(x.sbt) && ptCode(x.pt)) };
      });

    // PINGs (um por IP) + gateway
    T.pings = [];
    var pS = {};
    T.gw.forEach(function (x) {
      if (pS[x[1]]) {
        pS[x[1]].nm += " / " + x[0];
        return;
      }
      pS[x[1]] = { nm: x[0], ip: x[1] };
      T.pings.push(pS[x[1]]);
    });
    if (ipOk(V.gw)) T.pings.push({ nm: "Gateway VIVO", ip: V.gw });
    var res = txPings(),
      pasted = pingBlocks(S.txRead);
    Object.keys(pasted).forEach(function (ip) {
      if (!res[ip]) res[ip] = pasted[ip];
    });
    T.res = res;
    T.ok = !T.block.length;
    T.chk = [
      ["VLANMAP " + (V.vlan || "?"), !!T.skip.vlan],
      ["IP INFRA " + (V.infra || "?"), !!T.skip.infra],
      ["S1/X2 " + (V.s1x2 || "?"), !!T.skip.s1x2],
      ["SCTPHOST S1 " + P.hS1, !!T.exS1],
      ["SCTPHOST X2 " + P.hX2, !!T.exX2],
      ["UPHOST " + P.up, !!T.exUp],
      [
        "Rotas " +
          T.routes.filter(function (o) {
            return o.skip;
          }).length +
          "/" +
          T.routes.length,
        T.routes.length > 0 &&
          T.routes.every(function (o) {
            return o.skip;
          })
      ]
    ];
    T.done =
      T.ok &&
      T.hasRead &&
      T.chk.every(function (x) {
        return x[1];
      });
    return T;
  }

  // só os PINGs com o core VIVO — quando o site já tem o S1/X2 e todas as rotas VIVO
  function txPingOnlyOk(T) {
    return !!(
      T.hasRead &&
      T.skip &&
      T.skip.s1x2 &&
      T.routes.length &&
      T.routes.every(function (o) {
        return o.skip;
      }) &&
      T.pings.length &&
      ipOk(T.v.s1x2)
    );
  }
  // script só de PING com o core VIVO (quando as rotas VIVO já estão configuradas)
  function txPingScript(T) {
    var P = T.p,
      V = T.v,
      dv = { cn: P.cn, srn: P.srn },
      L = [];
    L.push(
      "// SÓ PING com o core VIVO · " + T.site + " · gerado em " + now() + " · TELEBIT RAN",
      "// Rotas VIVO já configuradas — origem S1/X2 VIVO " + V.s1x2 + " · um PING por vez",
      ""
    );
    T.pings.forEach(function (x) {
      L.push("// " + x.nm, "PING:" + loc(dv) + "SN=" + P.sn + ',SRCIP="' + V.s1x2 + '",DSTIP="' + x.ip + '",CONTPING=DISABLE,APPTIF=NO;');
    });
    return L.join("\n");
  }

  // script da etapa 0 TX VIVO: VLAN, IPs de serviço e S1/X2, rotas, SCTPHOST/SCTPPEER, PINGs e rollback
  function txScript(T) {
    var L = [],
      P = T.p,
      V = T.v,
      add = function () {
        for (var i = 0; i < arguments.length; i++) L.push(arguments[i]);
      };
    var hr = "// " + new Array(86).join("=");
    var dv = { cn: P.cn, srn: P.srn };
    add(
      hr,
      "// TX VIVO · " + T.site + " · gerado em " + now() + " · TELEBIT RAN",
      "// Core VIVO: " + (T.gi ? gwLabel(T.gi.i) + " (" + T.gi.why + ")" : "—"),
      "// Placa SN=" +
        P.sn +
        " · ETHport " +
        P.pn +
        (T.ref ? " (do LST DEVIP: " + T.ref.ip + (T.ref.label ? " · " + T.ref.label : "") + ")" : ""),
      hr,
      ""
    );
    var labs = T.lab.filter(function (x) {
      return x.on && x.txt && x.ok;
    });
    var cfmAt = L.length;
    if (T.done) add("// ✅ TX VIVO JÁ CONFIGURADA conforme a ENG-SI e o roteiro — nada a criar; só os testes de PING", "");
    if (labs.length) {
      add("// USER LABEL dos IPs sem identificação (confirmado na tela — o Executar pede confirmação de novo)");
      labs.forEach(function (x) {
        var d = x.d;
        add(
          "MOD DEVIP:" +
            loc(d) +
            "SN=" +
            d.sn +
            ",SBT=" +
            sbtCode(d.sbt) +
            ",PT=" +
            ptCode(d.pt) +
            ",PN=" +
            d.pn +
            ',IP="' +
            d.ip +
            '",USERLABEL="' +
            x.txt +
            '";'
        );
      });
      add("");
    }
    if (!T.ok) {
      add("// ⚠ CONFIGURAÇÃO DE TX NÃO GERADA — resolva antes:");
      T.block.forEach(function (x) {
        add("//   - " + x);
      });
      if (
        L.some(function (l) {
          return /^(ADD|MOD)\s/.test(l);
        })
      )
        L.splice(cfmAt, 0, 'CFM CB:NAME="TX_RS",AUTORBKSW=DISABLE;', "");
      return L.join("\n");
    }
    add("// 1) VLAN do gateway VIVO", "LST VLANMAP:;");
    if (T.skip.vlan) add("// " + T.skip.vlan);
    else add('ADD VLANMAP:NEXTHOPIP="' + V.gw + '",MASK="255.255.255.255",VLANMODE=SINGLEVLAN,VLANID=' + V.vlan + ",SETPRIO=DISABLE;");
    add("", "// 2) IP de serviço (INFRA) e loopback S1/X2 da VIVO", "LST DEVIP:;");
    if (T.skip.infra) add("// IP INFRA " + V.infra + ": " + T.skip.infra);
    else
      add(
        "ADD DEVIP:" +
          loc(dv) +
          "SN=" +
          P.sn +
          ",SBT=BASE_BOARD,PT=ETH,PN=" +
          P.pn +
          ',IP="' +
          V.infra +
          '",MASK="' +
          V.mask +
          '",USERLABEL="LTE SERVICE_INFRA_VIVO";'
      );
    if (T.skip.s1x2) add("// IP S1/X2 " + V.s1x2 + ": " + T.skip.s1x2);
    else
      add(
        "ADD DEVIP:" +
          loc(dv) +
          "SN=" +
          P.sn +
          ",SBT=BASE_BOARD,PT=LOOPINT,PN=" +
          P.lpn +
          ',IP="' +
          V.s1x2 +
          '",MASK="255.255.255.255",USERLABEL="LTE S1/X2_VIVO";'
      );
    add("", "// 3) SCTPHOST S1 e X2 da VIVO", "LST SCTPHOST:;");
    var sh = function (id, port, lb) {
      return (
        "ADD SCTPHOST:SCTPHOSTID=" +
        id +
        ',IPVERSION=IPv4,SIGIP1V4="' +
        V.s1x2 +
        '",SIGIP1SECSWITCH=DISABLE,SIGIP2SECSWITCH=DISABLE,PN=' +
        port +
        ',SIMPLEMODESWITCH=SIMPLE_MODE_OFF,SCTPTEMPLATEID=0,DTLSPOLICYID=NULL,USERLABEL="' +
        lb +
        '";'
      );
    };
    add(T.exS1 ? "// SCTPHOST " + P.hS1 + " (S1, " + V.s1x2 + ") já existe" : sh(P.hS1, 36412, "S1_VIVO"));
    add(T.exX2 ? "// SCTPHOST " + P.hX2 + " (X2, " + V.s1x2 + ") já existe" : sh(P.hX2, 36422, "X2_VIVO"));
    add("", "// 4) USERPLANEHOST da VIVO", "LST USERPLANEHOST:;");
    add(
      T.exUp
        ? "// USERPLANEHOST " + P.up + " (" + V.s1x2 + ") já existe"
        : "ADD USERPLANEHOST:UPHOSTID=" + P.up + ',IPVERSION=IPv4,LOCIPV4="' + V.s1x2 + '",IPSECSWITCH=DISABLE,USERLABEL="S1X2_VIVO";'
    );
    add("", "// 5) Rotas para o core VIVO via " + V.gw + " (RTIDX ocupados são pulados)", "LST IPRT:;");
    T.routes.forEach(function (o) {
      if (o.skip) {
        add("// " + o.dst + "/16 (" + o.names.join(", ") + "): " + o.skip);
        return;
      }
      if (o.conflict) {
        add(
          "// ⚠ " +
            o.dst +
            "/16 (" +
            o.names.join(", ") +
            "): já existe via " +
            o.conflict.nh +
            " (RTIDX " +
            o.conflict.idx +
            ") — não gerada"
        );
        return;
      }
      if (o.names.length > 1) add("// cobre " + o.names.join(", "));
      add(
        "ADD IPRT:RTIDX=" +
          o.idx +
          "," +
          loc(dv) +
          "SN=" +
          P.sn +
          ',SBT=BASE_BOARD,DSTIP="' +
          o.dst +
          '",DSTMASK="255.255.0.0",RTTYPE=NEXTHOP,NEXTHOP="' +
          V.gw +
          '",MTUSWITCH=OFF,DESCRI="' +
          o.desc +
          '",FORCEEXECUTE=YES;'
      );
    });
    add("", "// 6) Testes de PING a partir do S1/X2 VIVO — um por vez (o próximo só sai quando o anterior termina)");
    T.pings.forEach(function (x) {
      add("// " + x.nm, "PING:" + loc(dv) + "SN=" + P.sn + ',SRCIP="' + V.s1x2 + '",DSTIP="' + x.ip + '",CONTPING=DISABLE,APPTIF=NO;');
    });
    add("", "// Depois: “Ler TX do MAE” de novo para conferir · seguir para o RAN Sharing (seções 1 a 7)");
    if (
      L.some(function (l) {
        return /^(ADD|MOD)\s/.test(l);
      })
    )
      L.splice(
        cfmAt,
        0,
        "// Ponto de rollback antes de mexer no TX (se falhar, o Executar tenta outro NAME; se falhar de novo, pergunta)",
        'CFM CB:NAME="TX_RS",AUTORBKSW=DISABLE;',
        ""
      );
    return L.join("\n");
  }

  // ---------------------------------------------------------------- modelo (tudo que o script precisa)
  function siteRead() {
    var R = {},
      sameLoaded = core(loadedSite()) === core(S.site) && !!core(S.site);
    if (sameLoaded) {
      var u = $("uniIn");
      R = readAll(u ? u.value : "");
    }
    var X = readAll(S.readText);
    Object.keys(X).forEach(function (k) {
      if (X[k].rows.length || !R[k]) R[k] = X[k];
    });
    var Y = readAll(S.txRead); // leitura TX (etapa 0) completa o que faltar
    Object.keys(Y).forEach(function (k) {
      if (!R[k] || (!R[k].rows.length && Y[k].rows.length)) R[k] = Y[k];
    });
    return { R: R, sameLoaded: sameLoaded };
  }
  function rowsOf(R, k) {
    return (R[k] && R[k].rows) || [];
  }
  function nextFree(pref, used) {
    var x = +pref;
    while (used[String(x)]) x++;
    return x;
  }

  // modelo do RAN Sharing 4G do site: planilha MOU × leitura do site → operadoras, TAC, MME, S1/X2, eNodeB ID,
  // células (frequência, nomes, novas), bloqueios e avisos; é a base do script e da tela
  function model() {
    var u = U(),
      P = S.plan,
      rd = siteRead(),
      R = rd.R,
      M = { warn: [], block: [], info: [] };
    M.site = S.site;
    M.sameLoaded = rd.sameLoaded;
    M.R = R;
    var pm =
      rd.sameLoaded && window.PL_TOOL && window.PL_TOOL.rsModel
        ? window.PL_TOOL.rsModel()
        : { cells: [], sectors: {}, secEqs: {}, rrus: {} };
    M.pm = pm;
    // ---------- planilha ----------
    var p0 = P[0] || {};
    M.hasPlan = P.length > 0;
    M.uf = (p0.uf || "").toUpperCase();
    M.city = p0.mun || "";
    M.ced = most(
      P.map(function (r) {
        return r.ced;
      })
    );
    M.tom = most(
      P.map(function (r) {
        return r.tom;
      })
    );
    M.status = most(
      P.map(function (r) {
        return r.status;
      })
    );
    M.endId =
      most(
        P.map(function (r) {
          return r.endId;
        })
      ) ||
      most(
        P.map(function (r) {
          return r.sf;
        })
      );
    M.sf = most(
      P.map(function (r) {
        return r.sf;
      })
    );
    M.vendor = most(
      P.map(function (r) {
        return r.vendor;
      })
    );
    var pl = P.filter(function (r) {
        return !isIotRow(r);
      }),
      pi = P.filter(isIotRow);
    M.enbPlan = int(
      most(
        P.map(function (r) {
          return r.enbId;
        })
      )
    );
    M.tacPlan = int(
      most(
        pl.map(function (r) {
          return r.tac;
        })
      )
    );
    M.iotTacPlan = int(
      most(
        pi.map(function (r) {
          return r.tac;
        })
      )
    );
    var mn = (MOU && MOU.mnc && MOU.mnc[M.uf]) || null;
    var pp2 = most(
        P.map(function (r) {
          return r.p2;
        })
      ),
      pp3 = most(
        P.map(function (r) {
          return r.p3;
        })
      );
    var c2 = pad2((/-(\d+)$/.exec(pp2) || [])[1] || ""),
      c3 = pad2((/-(\d+)$/.exec(pp3) || [])[1] || "");
    M.mncTim = mn ? mn.tim : c2;
    M.mncVivo = mn ? mn.vivo : c3;
    if (mn && c2 && (c2 !== mn.tim || c3 !== mn.vivo))
      M.warn.push(
        "MNC da aba MNC (" +
          M.uf +
          ": TIM " +
          mn.tim +
          " / VIVO " +
          mn.vivo +
          ") diferente do PLMN das células (" +
          pp2 +
          " / " +
          pp3 +
          "). Usei a aba MNC."
      );
    if (M.hasPlan && M.ced && !/^tim$/i.test(M.ced))
      M.warn.push(
        "Na planilha o cedente deste site é " +
          M.ced +
          " (tomadora " +
          M.tom +
          "). Este roteiro é para site TIM (cedente) recebendo a VIVO."
      );
    if (M.hasPlan && M.vendor && !/huawei/i.test(M.vendor)) M.warn.push("Vendor na planilha: " + M.vendor + ".");

    // ---------- site: leitura ----------
    M.enbSite = g(rowsOf(R, "LST ENODEBFUNCTION")[0] || {}, "eNodeB ID");
    var sm = rowsOf(R, "LST ENODEBSHARINGMODE")[0];
    M.shareMode = sm ? g(sm, "eNodeB Sharing Mode", "Sharing Mode") : "";
    var apps = rowsOf(R, "LST APP"),
      ap = apps.filter(function (r) {
        return Object.keys(r).some(function (k) {
          return /enodeb|lte/i.test(r[k]);
        });
      })[0];
    M.aidSite = ap ? g(ap, "Application ID", "AID") : "";
    M.ops = rowsOf(R, "LST CNOPERATOR")
      .map(function (r) {
        return {
          id: g(r, "CN Operator ID"),
          name: g(r, "CN Operator name"),
          type: g(r, "CN Operator type"),
          mnc: g(r, "Mobile network code")
        };
      })
      .filter(function (o) {
        return o.id !== "";
      });
    var tas = rowsOf(R, "LST CNOPERATORTA")
      .map(function (r) {
        return {
          ta: g(r, "Tracking area ID"),
          op: g(r, "CN Operator ID"),
          tac: g(r, "Tracking area code"),
          iot: /true/i.test(g(r, "NB-IoT TA Flag", "NB-IoT TA", "NBIOTTAFLAG"))
        };
      })
      .filter(function (t) {
        return t.ta !== "";
      });
    if (!tas.length)
      tas = numRows(R["LST CNOPERATORTA"]).map(function (p) {
        return { ta: p[0], op: p[1], tac: p[2] || "", iot: /true/i.test(p[3] || "") };
      });
    M.tas = tas;
    var opIds = {};
    M.ops.forEach(function (o) {
      opIds[o.id] = o;
    });
    M.rsDone =
      !!opIds["3"] ||
      M.ops.some(function (o) {
        return /vivo/i.test(o.name);
      }) ||
      tas.some(function (t) {
        return t.op === "3";
      });
    var t0 =
      tas.filter(function (t) {
        return t.op === "0" && !t.iot;
      })[0] ||
      tas.filter(function (t) {
        return !t.iot;
      })[0];
    var ti =
      tas.filter(function (t) {
        return t.op === "0" && t.iot;
      })[0] ||
      tas.filter(function (t) {
        return t.iot;
      })[0];
    M.ta0 = t0 ? t0.ta : "0";
    M.tacSite = t0 ? t0.tac : "";
    M.iotTa = ti ? ti.ta : "";
    M.iotTacSite = ti ? ti.tac : "";
    var taUsed = {};
    tas.forEach(function (t) {
      taUsed[t.ta] = 1;
    });
    var taOf = function (op, iot) {
      var x = tas.filter(function (t) {
        return t.op === op && !!t.iot === iot;
      })[0];
      return x ? x.ta : "";
    };
    M.taTim = taOf("2", false) || String(nextFree(2, taUsed));
    taUsed[M.taTim] = 1;
    M.taVivo = taOf("3", false) || String(nextFree(3, taUsed));
    taUsed[M.taVivo] = 1;
    if (M.iotTa) {
      M.iotTim = taOf("2", true) || String(nextFree(+M.iotTa + 10, taUsed));
      taUsed[M.iotTim] = 1;
      M.iotVivo = taOf("3", true) || String(nextFree(+M.iotTa + 20, taUsed));
      taUsed[M.iotVivo] = 1;
    }
    // TAC (planilha × site): se divergirem, o usuário escolhe
    function pick(plan, site, sel) {
      if (plan && site && plan !== site) return { conflict: true, v: sel === "plan" ? plan : sel === "site" ? site : "" };
      return { conflict: false, v: plan || site };
    }
    var tk = pick(M.tacPlan, M.tacSite, u.tacSel);
    M.tacConflict = tk.conflict;
    M.tac = tk.v;
    var ik = pick(M.iotTacPlan, M.iotTacSite, u.iotSel);
    M.iotConflict = ik.conflict;
    M.iotTac = ik.v;

    // ---------- células do site ----------
    var cells = (pm.cells || [])
      .filter(function (c) {
        return c.tech === "LTE" || c.tech === "NB-IoT";
      })
      .map(function (c) {
        var bb =
          (
            (c.links || []).filter(function (l) {
              return l.src === "CELL" && l.bb !== undefined && l.bb !== "";
            })[0] || {}
          ).bb || "";
        return {
          id: String(c.id),
          name: c.name,
          nb: c.tech === "NB-IoT",
          band: String(c.band || ""),
          dl: int(c.dl),
          dlbw: c.dlbw,
          ulbw: c.ulbw,
          pci: c.pci,
          txrx: c.txrx,
          rsi: c.rsi,
          secs: (c.secs || []).map(String),
          bb: String(bb)
        };
      });
    if (!cells.length) {
      cells = rowsOf(R, "LST CELL")
        .map(function (r) {
          return {
            id: g(r, "Local cell ID"),
            name: g(r, "Cell Name"),
            nb: /true/i.test(g(r, "NB-IoT Cell Flag")),
            band: g(r, "Frequency band"),
            dl: int(g(r, "Downlink EARFCN")),
            dlbw: g(r, "Downlink bandwidth"),
            ulbw: g(r, "Uplink bandwidth"),
            pci: g(r, "Physical cell ID"),
            txrx: g(r, "Cell transmission and reception mode"),
            rsi: g(r, "Root sequence index"),
            secs: [],
            bb: ""
          };
        })
        .filter(function (c) {
          return c.id !== "";
        });
    }
    M.cellsFrom = (pm.cells || []).length ? "Entrada" : cells.length ? "LST CELL" : "";
    var byId = {};
    cells.forEach(function (c) {
      byId[c.id] = c;
    });
    var planById = {},
      planByName = {};
    P.forEach(function (r) {
      var id = int(r.cid);
      if (id && !planById[id]) planById[id] = r;
      if (r.cell) planByName[r.cell.toUpperCase()] = r;
    });
    var inf = rowsOf(R, "LST EUTRANINTERNFREQ")
      .map(function (r) {
        return { id: g(r, "Local cell ID"), dl: int(g(r, "Downlink EARFCN")) };
      })
      .filter(function (x) {
        return x.id !== "";
      });
    if (!inf.length)
      inf = numRows(R["LST EUTRANINTERNFREQ"]).map(function (p) {
        return { id: p[0], dl: p[1] };
      });
    var cellop = {};
    rowsOf(R, "LST CELLOP").forEach(function (r) {
      var id = g(r, "Local cell ID"),
        ta = g(r, "Tracking area ID");
      if (id !== "") (cellop[id] = cellop[id] || {})[ta] = 1;
    });
    M.cellopRead = !!R["LST CELLOP"];
    M.cells = cells.map(function (c) {
      var pr = planById[c.id] || planByName[(c.name || "").toUpperCase()] || null,
        a = { c: c, pr: pr, act: [] };
      if (pr) {
        if (pr.cell && pr.cell !== c.name) {
          a.newName = pr.cell;
          a.act.push("name");
        }
        if (!c.nb && !isIotRow(pr)) {
          var nd = int(pr.dlF) || int(pr.dl),
            nb = bwMhz(pr.bwF) || bwMhz(pr.bw),
            cb = bwMhz(c.dlbw);
          if (nd && nd !== c.dl) {
            a.newDl = nd;
            a.act.push("freq");
          }
          if (nb && nb !== cb) {
            a.newBw = nb;
            a.act.push("bw");
          }
          var fb = FREQ_BAND[int(pr.freq) || int(pr.port)] || "";
          if (fb && c.band && fb !== c.band)
            M.warn.push(
              "Célula " +
                c.id +
                " (" +
                c.name +
                "): banda no site " +
                c.band +
                " × planilha " +
                pr.freq +
                " MHz (" +
                pr.cell +
                "). Confira o Cell_ID."
            );
          if (a.newDl)
            a.rmvInf = inf
              .filter(function (x) {
                return x.id === c.id && x.dl === a.newDl;
              })
              .map(function (x) {
                return x.dl;
              });
        }
        if (pr.pci && int(pr.pci) && c.pci && int(pr.pci) !== int(c.pci)) a.pciDiff = int(pr.pci);
        a.ord = ordOf(pr.setor, pr.cell);
      } else {
        a.ord = ordOf("", c.name);
        var nmU = ((u.nm || {})[c.id] || "").trim(); // fora da planilha: nome destino digitado
        if (nmU && nmU !== c.name) {
          a.newName = nmU;
          a.act.push("name");
        }
      }
      a.skip = !!u.skip[c.id];
      // ações desmarcadas uma a uma na tabela (freq / banda / nome): ficam visíveis mas saem do script
      var off = u.off || (u.off = {});
      a.plan = { freq: a.newDl, bw: a.newBw, name: a.newName };
      a.off = {};
      if (a.newDl && off[c.id + "|freq"]) {
        a.off.freq = true;
        a.newDl = undefined;
        a.rmvInf = [];
      }
      if (a.newBw && off[c.id + "|bw"]) {
        a.off.bw = true;
        a.newBw = undefined;
      }
      if (a.newName && off[c.id + "|name"]) {
        a.off.name = true;
        a.newName = undefined;
      }
      a.ops = cellop[c.id] || {};
      return a;
    });

    // ---------- novas células (planilha sem Local Cell no site) ----------
    var secEqs = pm.secEqs || {},
      usedSe = {};
    Object.keys(secEqs).forEach(function (k) {
      usedSe[k] = 1;
    });
    var umts = (pm.cells || []).filter(function (c) {
      return c.tech === "UMTS";
    });
    var bbAll =
      most(
        cells.map(function (c) {
          return c.bb;
        })
      ) || "0";
    M.news = [];
    P.forEach(function (r) {
      var id = int(r.cid);
      if (!id || byId[id] || isIotRow(r)) return;
      if (
        M.news.some(function (n) {
          return n.id === id;
        })
      )
        return;
      var fr = int(r.freq) || int(r.port),
        band = FREQ_BAND[fr] || "";
      var n = {
        id: id,
        name: r.cell,
        fr: fr,
        band: band,
        dl: int(r.dlF) || int(r.dl),
        bw: bwMhz(r.bwF) || bwMhz(r.bw),
        cellId: int(r.cidDec) || id,
        pci: int(r.pci),
        moran: /^4R-/i.test(r.cell),
        ord: ordOf(r.setor, r.cell),
        src: "man",
        ants: [],
        rrus: [],
        note: ""
      };
      // 1) mesma banda já existe no LTE, mesmo setor → reaproveita o SECTOREQM (ex.: LTE700 MORAN VIVO)
      var same = M.cells.filter(function (x) {
        return !x.c.nb && x.c.band === band && x.ord === n.ord && x.c.secs.length;
      });
      same.sort(function (x, y) {
        return (/^4C-/i.test(y.c.name) ? 1 : 0) - (/^4C-/i.test(x.c.name) ? 1 : 0);
      });
      if (same[0]) {
        var sc = same[0].c;
        n.src = "lte";
        n.se = sc.secs[0];
        n.bb = sc.bb || bbAll;
        n.txrx = sc.txrx || "2T2R";
        n.from = sc.id + " " + sc.name;
      } else {
        // 2) frequência existente no 3G → novo SECTOREQM no setor do 3G (mesma RRU)
        var um = umts.filter(function (x) {
          return String(x.band) === band && (x.secs || []).length;
        });
        um.sort(function (x, y) {
          return +x.secs[0] - +y.secs[0];
        });
        var byName = um.filter(function (x) {
          return ordOf("", x.name) === n.ord;
        })[0];
        var uc = byName || um[n.ord - 1];
        if (uc) {
          var se3 = secEqs[uc.secs[0]] || {},
            sec = se3.sector != null ? String(se3.sector) : String(uc.secs[0]);
          var ants = (se3.ants || []).filter(function (a) {
            return a.ch && a.ch !== "BEAM";
          });
          if (!ants.length && pm.sectors && pm.sectors[sec])
            ants = (pm.sectors[sec].ants || []).filter(function (a) {
              return a.ch;
            });
          n.src = "umts";
          n.sector = sec;
          n.from = uc.id + " " + (uc.name || "") + " (setor " + sec + ")";
          n.ants = ants.map(function (a) {
            var p = String(a.k).split("_");
            return { cn: p[0], srn: p[1], sn: p[2], ch: a.ch, rxOnly: /RX/i.test(a.mode || "") && !/TX/i.test(a.mode || "") };
          });
          var rxOnly = n.ants.some(function (a) {
            return a.rxOnly;
          });
          n.txrx = n.ants.length >= 4 ? "4T4R" : n.ants.length === 2 && !rxOnly ? "2T2R" : "1T2R";
          var cand = [+sec, +sec + 100, +sec + 110, +sec + 200, +sec + 300],
            se = cand.filter(function (x) {
              return !usedSe[String(x)];
            })[0];
          if (se == null) se = nextFree(+sec + 400, usedSe);
          n.se = String(se);
          usedSe[n.se] = 1;
          n.seNew = true;
          n.bb = bbAll;
        } else {
          n.note = "sem LTE/3G da mesma frequência no setor — preencha SECTOREQM e antenas";
          n.txrx = "2T2R";
          n.bb = bbAll;
          n.se = "";
          n.seNew = true;
          n.sector = "";
        }
      }
      n.rsi = String((n.moran || band === "28" ? RSI_DEF.moran : RSI_DEF.other)[Math.max(0, (n.ord || 1) - 1)] || "");
      // edições do usuário
      var e = u.nc[id] || {};
      ["se", "sector", "bb", "txrx", "rsi", "pci", "dl"].forEach(function (k) {
        if (e[k] != null && e[k] !== "") n[k] = e[k];
      });
      if (e.a1 != null || e.a2 != null) {
        n.ants = [e.a1, e.a2]
          .filter(function (x) {
            return x && x.trim();
          })
          .map(function (x) {
            var p = x.split("/").map(function (s) {
              return s.trim();
            });
            return { cn: p[0] || "0", srn: p[1] || "", sn: p[2] || "0", ch: (p[3] || "").toUpperCase() };
          });
      }
      if (e.seNew != null) n.seNew = !!e.seNew;
      n.skip = !!u.skip["n" + id];
      if (!n.band) M.warn.push("Nova célula " + id + " (" + n.name + "): frequência " + (r.freq || r.port) + " sem banda conhecida.");
      M.news.push(n);
    });
    // nomes das RRUs compartilhadas 3G+4G
    var rr = {};
    M.news.forEach(function (n) {
      if (n.skip || !n.seNew) return;
      n.ants.forEach(function (a) {
        var k = a.cn + "_" + a.srn + "_" + a.sn;
        var o = rr[k] || (rr[k] = { cn: a.cn, srn: a.srn, sn: a.sn, fr: n.fr, ords: [] });
        if (n.ord && o.ords.indexOf(n.ord) < 0) o.ords.push(n.ord);
      });
    });
    M.rruMods = Object.keys(rr).map(function (k) {
      var o = rr[k];
      o.ords.sort();
      o.rn =
        "RRU_UL" +
        o.fr +
        "_" +
        (o.ords.length
          ? o.ords
              .map(function (x) {
                return "SEC0" + x;
              })
              .join("_")
          : "SEC");
      return o;
    });
    M.extra = M.cells.filter(function (a) {
      return !a.pr;
    });

    M.tx = txModel(R, { uf: M.uf, city: M.city });

    // ---------- conectividade VIVO / IDs ----------
    var p = u.p,
      used = function (k, f) {
        var o = {};
        rowsOf(R, k).forEach(function (r) {
          var v = g(r, f);
          if (v !== "") o[v] = 1;
        });
        return o;
      };
    var epgU = used("LST EPGROUP", "EPGroup ID"),
      peerU = used("LST SCTPPEER", "SCTP Peer ID"),
      s1U = used("LST S1", "S1 ID"),
      x2U = used("LST X2", "X2 ID");
    var h2e = {};
    rowsOf(R, "LST SCTPHOST2EPGRP").forEach(function (r) {
      var e = g(r, "EPGroup ID");
      if (e !== "" && h2e[e] == null) h2e[e] = g(r, "SCTP Host ID");
    });
    var u2e = {};
    rowsOf(R, "LST UPHOST2EPGRP").forEach(function (r) {
      var e = g(r, "EPGroup ID");
      if (e !== "" && u2e[e] == null) u2e[e] = g(r, "User Plane Host ID", "UP Host ID");
    });
    var hosts = rowsOf(R, "LST SCTPHOST")
      .map(function (r) {
        return g(r, "SCTP Host ID");
      })
      .filter(Boolean);
    var uph = rowsOf(R, "LST USERPLANEHOST")
      .map(function (r) {
        return g(r, "User Plane Host ID", "UP Host ID");
      })
      .filter(Boolean);
    // interfaces S1/X2 já configuradas no site, por operadora (com EPGroups)
    function ifc(k, idf) {
      return rowsOf(R, k)
        .map(function (r) {
          return {
            id: g(r, idf),
            op: g(r, "CN Operator ID"),
            cp: g(r, "Control Plane EPGroup ID", "CP EPGroup ID", "CPEPGROUPID"),
            up: g(r, "User Plane EPGroup ID", "UP EPGroup ID", "UPEPGROUPID"),
            label: g(r, "User Label")
          };
        })
        .filter(function (x) {
          return x.id !== "";
        });
    }
    M.s1 = ifc("LST S1", "S1 ID");
    M.x2 = ifc("LST X2", "X2 ID");
    M.s1Tim = M.s1.filter(function (x) {
      return x.op === "0" || x.op === "";
    });
    M.x2Tim = M.x2.filter(function (x) {
      return x.op === "0" || x.op === "";
    });
    var s1r = M.s1Tim[0] || M.s1[0] || {},
      x2r = M.x2Tim[0] || M.x2[0] || {};
    var d = {};
    d.aid = M.aidSite || "4";
    d.epgS1 = String(nextFree(10, epgU));
    epgU[d.epgS1] = 1;
    d.epgX2 = String(nextFree(11, epgU));
    d.sctpS1 = h2e[s1r.cp] || hosts[0] || "30";
    d.sctpX2 =
      h2e[x2r.cp] ||
      hosts.filter(function (h) {
        return h !== d.sctpS1;
      })[0] ||
      d.sctpS1;
    d.upS1 = u2e[s1r.up] || uph[0] || "30";
    d.upX2 = u2e[x2r.up] || d.upS1;
    d.s1Id = String(nextFree(3, s1U));
    d.x2Id = String(nextFree(3, x2U));
    d.wait = "20";
    var mm = mmeStore()[M.uf || "_"] || {},
      tx = M.tx;
    d.mme1 = mm.ip1 || MME_DEF.ip1;
    d.mme2 = mm.ip2 || MME_DEF.ip2;
    M.mmeDefault = !(mm.ip1 || mm.ip2);
    M.mmeFrom = M.mmeDefault ? "" : "salvos para a UF " + (M.uf || "?");
    if (tx.mme.length >= 2) {
      d.mme1 = tx.mme[0];
      d.mme2 = tx.mme[1];
      M.mmeDefault = false;
      M.mmeFrom = "etapa 0 · " + gwLabel(tx.gi.i);
    }
    // SCTPHOST/UPHOST: sempre os da VIVO da etapa 0 (padrão 30 S1 · 31 X2 · UP 30; pula se ocupado por outro)
    M.hostFromTx = true;
    d.sctpS1 = tx.p.hS1;
    d.sctpX2 = tx.p.hX2;
    d.upS1 = tx.p.up;
    d.upX2 = tx.p.up;
    // EPGROUP VIVO já existente (USERLABEL S1_VIVO / X2_VIVO) → reaproveita o ID
    var epgs = rowsOf(R, "LST EPGROUP")
      .map(function (r) {
        return { id: g(r, "EPGroup ID"), label: g(r, "User Label") };
      })
      .filter(function (x) {
        return x.id !== "";
      });
    var eS1 = epgs.filter(function (x) {
        return /s1.?vivo/i.test(x.label);
      })[0],
      eX2 = epgs.filter(function (x) {
        return /x2.?vivo/i.test(x.label);
      })[0];
    if (eS1) d.epgS1 = eS1.id;
    if (eX2) d.epgX2 = eX2.id;
    // SCTPPEER: mantém 1500 / 2300; se já existir peer com o mesmo IP do MME e porta 36412, usa ele (não cria outro número)
    var peers = rowsOf(R, "LST SCTPPEER")
      .map(function (r) {
        var port = "";
        Object.keys(r).forEach(function (k) {
          if (!port && /port/i.test(k) && /^\d{3,5}$/.test(sv(r[k]))) port = sv(r[k]);
        });
        return { id: g(r, "SCTP Peer ID"), ips: ipsIn(r), port: port, label: g(r, "User Label") };
      })
      .filter(function (x) {
        return x.id !== "";
      });
    var mF1 = (p.mme1 && String(p.mme1).trim()) || d.mme1,
      mF2 = (p.mme2 && String(p.mme2).trim()) || d.mme2;
    // SCTPPEER do site que aponta para este IP de MME (preferindo o ID pref)
    function peerFor(ip, pref) {
      var m = peers.filter(function (x) {
        return x.ips.indexOf(ip) >= 0 && (!x.port || x.port === "36412");
      });
      return (
        m.filter(function (x) {
          return x.id === pref;
        })[0] ||
        m[0] ||
        null
      );
    }
    var pe1 = peerFor(mF1, "1500"),
      pe2 = peerFor(mF2, "2300");
    d.peer1 = pe1 ? pe1.id : String(nextFree(1500, peerU));
    peerU[d.peer1] = 1;
    d.peer2 = pe2 && pe2 !== pe1 ? pe2.id : String(nextFree(2300, peerU));
    M.def = d;
    M.p = {};
    Object.keys(d).forEach(function (k) {
      M.p[k] = p[k] != null && String(p[k]).trim() !== "" ? String(p[k]).trim() : d[k];
    });
    var epgEx = {};
    epgs.forEach(function (x) {
      epgEx[x.id] = x;
    });
    var bind = function (k, f) {
      var o = {};
      rowsOf(R, k).forEach(function (r) {
        o[g(r, "EPGroup ID") + "|" + g(r, f)] = 1;
      });
      return o;
    };
    var hB = bind("LST SCTPHOST2EPGRP", "SCTP Host ID"),
      uB = {},
      pB = bind("LST SCTPPEER2EPGRP", "SCTP Peer ID");
    rowsOf(R, "LST UPHOST2EPGRP").forEach(function (r) {
      uB[g(r, "EPGroup ID") + "|" + g(r, "User Plane Host ID", "UP Host ID")] = 1;
    });
    var peerById = {};
    peers.forEach(function (x) {
      peerById[x.id] = x;
    });
    M.ex = {
      epgS1: epgEx[M.p.epgS1],
      epgX2: epgEx[M.p.epgX2],
      peer1: peerById[M.p.peer1] && peerById[M.p.peer1].ips.indexOf(M.p.mme1) >= 0,
      peer2: peerById[M.p.peer2] && peerById[M.p.peer2].ips.indexOf(M.p.mme2) >= 0,
      hB: hB,
      uB: uB,
      pB: pB
    };
    ["peer1", "peer2"].forEach(function (k, i) {
      var x = peerById[M.p[k]];
      if (x && !M.ex[k])
        M.block.push(
          "SCTPPEER " +
            M.p[k] +
            " já existe com outro IP (" +
            x.ips.join(",") +
            (x.label ? " · " + x.label : "") +
            ") — troque o ID na seção 6."
        );
    });
    ["epgS1", "epgX2"].forEach(function (k) {
      var x = epgEx[M.p[k]];
      if (x && !/vivo/i.test(x.label))
        M.block.push("EPGROUP " + M.p[k] + " já existe (" + (x.label || "sem label") + ") — troque o ID na seção 6.");
    });
    if (!R["LST S1"]) M.warn.push("LST S1 não lido — o MOD S1 (TIM) e o SCTPHOST/UPHOST do S1 VIVO foram assumidos. Rode a leitura RS.");

    // ---------- blocos ----------
    var b = u.blk;
    M.blk = {
      cfm: b.cfm !== false,
      rs: b.rs == null ? !M.rsDone : !!b.rs,
      freq: b.freq !== false,
      name: b.name !== false,
      newc: b.newc !== false
    };
    if (M.blk.rs) {
      if (!M.hasPlan) M.block.push("Site não encontrado na planilha MOU (carregue a planilha e confira o nome).");
      if (!M.mncTim || !M.mncVivo) M.block.push("MNC TIM/VIVO desconhecido para a UF " + (M.uf || "?") + ".");
      if (M.tacConflict && !M.tac)
        M.block.push("TAC LTE diferente entre planilha (" + M.tacPlan + ") e site (" + M.tacSite + ") — escolha na seção 4.");
      if (!M.tac) M.block.push("TAC LTE desconhecido (sem planilha e sem LST CNOPERATORTA).");
      if (M.iotTa && M.iotConflict && !M.iotTac)
        M.block.push("TAC NB-IoT diferente entre planilha (" + M.iotTacPlan + ") e site (" + M.iotTacSite + ") — escolha na seção 4.");
      if (!ipOk(M.p.mme1) || !ipOk(M.p.mme2)) M.block.push("IP do MME VIVO inválido (seção 6).");
      if (!rd.sameLoaded)
        M.warn.push(
          "O site carregado na Entrada é " +
            (loadedSite() || "nenhum") +
            ". Carregue " +
            S.site +
            " na aba 1 para as células/setores virem completos."
        );
      if (M.rsDone) M.warn.push("O site já tem operadora VIVO (CNOPERATOR 3) — o RAN Sharing parece já feito.");
    }
    return M;
  }

  // ---------------------------------------------------------------- script
  function bwc(mhz) {
    return BW[String(mhz)] || "";
  }
  // script do RAN Sharing 4G (seção 7), na ordem do roteiro: CFM CB, operadora VIVO, TX, S1, células, nomes e rollback
  function script(M) {
    var L = [],
      p = M.p,
      add = function () {
        for (var i = 0; i < arguments.length; i++) L.push(arguments[i]);
      };
    var hr = "// " + new Array(86).join("=");
    add(
      hr,
      "// RanSharing 4G · " + M.site + " · gerado em " + now() + " · TELEBIT RAN",
      "// Planilha: " +
        (MOU ? MOU.file + " (" + new Date(MOU.at).toLocaleDateString("pt-BR") + ")" : "não carregada") +
        (M.endId ? " · End_ID " + M.endId : "") +
        (M.uf ? " · " + M.uf + " " + M.city : ""),
      hr,
      ""
    );
    var wait = function () {
      add(
        "#WAIT " + (parseInt(p.wait, 10) || 20),
        "// DSP APP vigiado: só segue com o eNodeB Available — senão espera 20 s e consulta de novo",
        "DSP APP:;"
      );
    };
    var rsOn = M.blk.rs && !M.block.length;
    if (M.blk.rs && M.block.length) {
      add("// ⚠ RAN SHARING NÃO GERADO — resolva antes:");
      M.block.forEach(function (x) {
        add("//   - " + x);
      });
      add("");
    }
    if (rsOn) {
      add("// ######################## INÍCIO DO RAN SHARING 4G ########################");
      if (M.blk.cfm)
        add(
          "// CFM CB vigiado: se falhar, repete com outro NAME; se falhar de novo, pergunta antes de seguir",
          'CFM CB:NAME="Pre_RS",AUTORBKSW=DISABLE;'
        );
      add("", "LST ENODEBSHARINGMODE:;");
      if (/SHARED_FREQ|shared freq/i.test(M.shareMode)) add("// já está SHARED_FREQ no site");
      else add("MOD ENODEBSHARINGMODE:ENODEBSHARINGMODE=SHARED_FREQ;");
      add("// reset do serviço (APP do eNodeB, AID " + p.aid + ") — confira Application State = Available", "RST APP:AID=" + p.aid + ";");
      wait();
      add("", "RMV EUTRANINTRAFREQNCELL:;", "RMV EUTRANINTERFREQNCELL:;", "");
      add("LST CNOPERATOR:;", 'MOD CNOPERATOR:CNOPERATORID=0,CNOPERATORNAME="DUMMY",MNC="99";', "RST APP:AID=" + p.aid + ";");
      wait();
      var sw =
        "OPERATORFUNSWITCH=CELL_TRAFFIC_TRACE_MSG_SWITCH-1&CMAS_BROADCAST_SWITCH-1&INTRA_RAT_INTER_PLMN_HO_SW-1&UTRAN_INTER_PLMN_HO_SW-1&GERAN_INTER_PLMN_HO_SW-1&NR_INTER_PLMN_HO_SW-1";
      add("", "// MNC regional (" + (M.uf || "?") + "): TIM " + M.mncTim + " · VIVO " + M.mncVivo);
      add(
        'ADD CNOPERATOR:CNOPERATORID=2,CNOPERATORNAME="TIM",CNOPERATORTYPE=CNOPERATOR_SECONDARY,MCC="724",MNC="' +
          M.mncTim +
          '",' +
          sw +
          ";"
      );
      add(
        'ADD CNOPERATOR:CNOPERATORID=3,CNOPERATORNAME="VIVO",CNOPERATORTYPE=CNOPERATOR_SECONDARY,MCC="724",MNC="' +
          M.mncVivo +
          '",' +
          sw +
          ";"
      );
      add("", "// TAC — planilha " + (M.tacPlan || "—") + " · site " + (M.tacSite || "—") + " → usando " + M.tac);
      add("LST CNOPERATORTA:;", "MOD CNOPERATORTA:TRACKINGAREAID=" + M.ta0 + ",TAC=" + M.tac + ";");
      add("ADD CNOPERATORTA:TRACKINGAREAID=" + M.taTim + ",CNOPERATORID=2,TAC=" + M.tac + ";");
      add("ADD CNOPERATORTA:TRACKINGAREAID=" + M.taVivo + ",CNOPERATORID=3,TAC=" + M.tac + ";");
      if (M.iotTa && M.iotTac) {
        add("// NB-IoT — planilha " + (M.iotTacPlan || "—") + " · site " + (M.iotTacSite || "—") + " → usando " + M.iotTac);
        add("MOD CNOPERATORTA:TRACKINGAREAID=" + M.iotTa + ",TAC=" + M.iotTac + ";");
        add("ADD CNOPERATORTA:TRACKINGAREAID=" + M.iotTim + ",CNOPERATORID=2,TAC=" + M.iotTac + ",NBIOTTAFLAG=BOOLEAN_TRUE;");
        add("ADD CNOPERATORTA:TRACKINGAREAID=" + M.iotVivo + ",CNOPERATORID=3,TAC=" + M.iotTac + ",NBIOTTAFLAG=BOOLEAN_TRUE;");
      }
      add("", "// Conectividade com o MME VIVO" + (M.mmeDefault ? " (IPs do exemplo do roteiro — CONFIRME para a regional)" : ""));
      var X = M.ex || { hB: {}, uB: {}, pB: {} },
        ja = function (t) {
          return "// " + t + " — já existe no site";
        };
      add(
        X.epgS1
          ? ja("EPGROUP " + p.epgS1 + " (" + X.epgS1.label + ")")
          : "ADD EPGROUP:EPGROUPID=" + p.epgS1 + ',USERLABEL="S1_VIVO",IPPMSWITCH=DISABLE,APPTYPE=NULL;'
      );
      add(
        X.epgX2
          ? ja("EPGROUP " + p.epgX2 + " (" + X.epgX2.label + ")")
          : "ADD EPGROUP:EPGROUPID=" + p.epgX2 + ',USERLABEL="x2_VIVO",IPPMSWITCH=DISABLE,APPTYPE=NULL;'
      );
      add(
        X.hB[p.epgS1 + "|" + p.sctpS1]
          ? ja("SCTPHOST2EPGRP " + p.epgS1 + "/" + p.sctpS1)
          : "ADD SCTPHOST2EPGRP:EPGROUPID=" + p.epgS1 + ",SCTPHOSTID=" + p.sctpS1 + ";"
      );
      add(
        X.hB[p.epgX2 + "|" + p.sctpX2]
          ? ja("SCTPHOST2EPGRP " + p.epgX2 + "/" + p.sctpX2)
          : "ADD SCTPHOST2EPGRP:EPGROUPID=" + p.epgX2 + ",SCTPHOSTID=" + p.sctpX2 + ";"
      );
      add(
        X.uB[p.epgS1 + "|" + p.upS1]
          ? ja("UPHOST2EPGRP " + p.epgS1 + "/" + p.upS1)
          : "ADD UPHOST2EPGRP:EPGROUPID=" + p.epgS1 + ",UPHOSTID=" + p.upS1 + ";"
      );
      add(
        X.uB[p.epgX2 + "|" + p.upX2]
          ? ja("UPHOST2EPGRP " + p.epgX2 + "/" + p.upX2)
          : "ADD UPHOST2EPGRP:EPGROUPID=" + p.epgX2 + ",UPHOSTID=" + p.upX2 + ";"
      );
      var peer = function (id, ip, lb) {
        return (
          "ADD SCTPPEER:SCTPPEERID=" +
          id +
          ',IPVERSION=IPv4,SIGIP1V4="' +
          ip +
          '",SIGIP1SECSWITCH=DISABLE,SIGIP2SECSWITCH=DISABLE,PN=36412,SIMPLEMODESWITCH=SIMPLE_MODE_OFF,USERLABEL="' +
          lb +
          '";'
        );
      };
      add(X.peer1 ? ja("SCTPPEER " + p.peer1 + " (" + p.mme1 + ", porta 36412)") : peer(p.peer1, p.mme1, "MME_1_VIVO"));
      add(X.peer2 ? ja("SCTPPEER " + p.peer2 + " (" + p.mme2 + ", porta 36412)") : peer(p.peer2, p.mme2, "MME_2_VIVO"));
      add(
        X.pB[p.epgS1 + "|" + p.peer1]
          ? ja("SCTPPEER2EPGRP " + p.epgS1 + "/" + p.peer1)
          : "ADD SCTPPEER2EPGRP:EPGROUPID=" + p.epgS1 + ",SCTPPEERID=" + p.peer1 + ";"
      );
      add(
        X.pB[p.epgS1 + "|" + p.peer2]
          ? ja("SCTPPEER2EPGRP " + p.epgS1 + "/" + p.peer2)
          : "ADD SCTPPEER2EPGRP:EPGROUPID=" + p.epgS1 + ",SCTPPEERID=" + p.peer2 + ";"
      );
      add("");
      (M.s1Tim.length ? M.s1Tim : [{ id: "0" }]).forEach(function (s) {
        add("MOD S1:S1ID=" + s.id + ',CNOPERATORID=2,USERLABEL="S1_TIM";');
      });
      add(
        "ADD S1:S1ID=" +
          p.s1Id +
          ",CNOPERATORID=3,EPGROUPCFGFLAG=CP_UP_CFG,CPEPGROUPID=" +
          p.epgS1 +
          ",UPEPGROUPID=" +
          p.epgS1 +
          ',USERLABEL="S1_VIVO";'
      );
      (M.x2Tim.length ? M.x2Tim : [{ id: "0" }]).forEach(function (s) {
        add("MOD X2:X2ID=" + s.id + ',CNOPERATORID=2,USERLABEL="X2_TIM";');
      });
      add(
        "ADD X2:X2ID=" +
          p.x2Id +
          ",CNOPERATORID=3,EPGROUPCFGFLAG=CP_UP_CFG,CPEPGROUPID=" +
          p.epgX2 +
          ",UPEPGROUPID=" +
          p.epgX2 +
          ',TARGETENODEBRELEASE=Release_R15,USERLABEL="X2_VIVO";'
      );
      add("#WAIT 30", "DSP X2:;", "DSP X2INTERFACE:;");
      add("// ⚠ O S1 com CN Operator ID 3 tem que aparecer. Se NÃO aparecer, pare aqui e verifique.", "DSP S1:;", "DSP S1INTERFACE:;");
      add("", "// eNodeB ID — planilha " + (M.enbPlan || "—") + " · site " + (M.enbSite || "—"));
      if (M.enbPlan && M.enbPlan !== M.enbSite) add("MOD ENODEBFUNCTION:ENODEBID=" + M.enbPlan + ";");
      else add("// eNodeB ID já está igual à planilha");
      add("RST APP:AID=" + p.aid + ";");
      wait();
      add(
        "",
        "// CELLOP — novos TAs (TIM " +
          M.taTim +
          " / VIVO " +
          M.taVivo +
          (M.iotTa ? " · NB-IoT " + M.iotTim + "/" + M.iotVivo : "") +
          ") em todas as células",
        "// espera 20 s antes da lista de CELLOP (logo depois do reset o eNodeB responde System Busy)",
        "#WAIT 20",
        "LST CELLOP:;"
      );
      M.cells.forEach(function (a) {
        var c = a.c,
          tt = c.nb ? (M.iotTa ? [M.iotTim, M.iotVivo] : []) : [M.taTim, M.taVivo];
        if (c.nb && !M.iotTa) {
          add("// célula NB-IoT " + c.id + ": site sem TA de NB-IoT — CELLOP não gerado");
          return;
        }
        tt.forEach(function (ta) {
          if (a.ops[ta]) return;
          add("ADD CELLOP:LOCALCELLID=" + c.id + ",TRACKINGAREAID=" + ta + ",MMECFGNUM=CELL_MME_CFG_NUM_0;");
        });
      });
      add("// ######################## FIM DO RAN SHARING 4G ########################", "");
    }

    // ---------------- ampliações ----------------
    var chg = M.cells.filter(function (a) {
      return !a.skip && ((M.blk.freq && (a.newDl || a.newBw)) || (M.blk.name && a.newName));
    });
    var news = M.blk.newc
      ? M.news.filter(function (n) {
          return !n.skip;
        })
      : [];
    if (chg.length || news.length) add("// ######################## INÍCIO DAS AMPLIAÇÕES 4G ########################");
    var fq = M.blk.freq
      ? chg.filter(function (a) {
          return a.newDl || a.newBw;
        })
      : [];
    if (fq.length) {
      add("", "// Mudar frequência/banda: primeiro tira a vizinhança (freq 'PARA') e depois muda a frequência");
      if (!rsOn) add("RMV EUTRANINTRAFREQNCELL:;", "RMV EUTRANINTERFREQNCELL:;");
      add("LST CELL:;", "LST EUTRANINTERNFREQ:;");
      fq.forEach(function (a) {
        (a.rmvInf || []).forEach(function (dl) {
          add("RMV EUTRANINTERNFREQ:LOCALCELLID=" + a.c.id + ",DLEARFCN=" + dl + ";");
        });
      });
      add("// N25-5M  N50-10M  N75-15M  N100-20M");
      fq.forEach(function (a) {
        var dl = a.newDl || a.c.dl,
          bw = bwc(a.newBw || bwMhz(a.c.dlbw));
        add(
          "// " +
            a.c.name +
            ": " +
            (a.c.dl || "?") +
            "/" +
            (bwMhz(a.c.dlbw) || "?") +
            "M → " +
            dl +
            "/" +
            (a.newBw || bwMhz(a.c.dlbw)) +
            "M",
          "MOD CELL:LOCALCELLID=" + a.c.id + ",DLEARFCN=" + dl + (bw ? ",ULBANDWIDTH=" + bw + ",DLBANDWIDTH=" + bw : "") + ";"
        );
      });
    }
    var nm = M.blk.name
      ? chg.filter(function (a) {
          return a.newName;
        })
      : [];
    if (nm.length) {
      add("", "// As células mudam de nome, conforme documentação");
      nm.forEach(function (a) {
        add("// era " + a.c.name, "MOD CELL:LOCALCELLID=" + a.c.id + ',CELLNAME="' + a.newName + '";');
      });
    }
    if (news.length) {
      var miss = news.filter(function (n) {
        return !n.band || !n.dl || !bwc(n.bw) || !n.se || !n.pci || !n.rsi || (n.seNew && n.ants.length < 1);
      });
      if (miss.length) {
        add(
          "",
          "// ⚠ NOVAS CÉLULAS COM DADOS FALTANDO (não geradas): " +
            miss
              .map(function (n) {
                return n.id + " " + n.name;
              })
              .join(", ") +
            " — complete na seção 5."
        );
        news = news.filter(function (n) {
          return miss.indexOf(n) < 0;
        });
      }
    }
    if (news.length) {
      add(
        "",
        "// Novas células — " +
          news
            .map(function (n) {
              return n.name;
            })
            .join(", ")
      );
      news.forEach(function (n) {
        add(
          "// " +
            n.id +
            " " +
            n.name +
            ": " +
            (n.moran ? "MORAN VIVO" : "MOCN") +
            " · " +
            (n.src === "lte"
              ? "usa o SECTOREQM " + n.se + " da célula " + n.from
              : n.src === "umts"
                ? "novo SECTOREQM " + n.se + " no setor do 3G " + n.from
                : "manual")
        );
      });
      news
        .filter(function (n) {
          return n.seNew;
        })
        .forEach(function (n) {
          var two = n.ants.slice(0, n.txrx === "4T4R" ? 4 : 2),
            parts = [];
          two.forEach(function (a, i) {
            var k = i + 1,
              ty = i === 0 || n.txrx !== "1T2R" ? "RXTX_MODE" : "RX_MODE";
            parts.push(
              "ANT" +
                k +
                "CN=" +
                a.cn +
                ",ANT" +
                k +
                "SRN=" +
                a.srn +
                ",ANT" +
                k +
                "SN=" +
                a.sn +
                ",ANT" +
                k +
                "N=" +
                a.ch +
                ",ANTTYPE" +
                k +
                "=" +
                ty
            );
          });
          add(
            "ADD SECTOREQM:SECTOREQMID=" +
              n.se +
              ",SECTORID=" +
              n.sector +
              ",ANTCFGMODE=ANTENNAPORT,ANTNUM=" +
              two.length +
              "," +
              parts.join(",") +
              ";"
          );
        });
      news.forEach(function (n) {
        var bw = bwc(n.bw);
        add(
          "ADD CELL:LOCALCELLID=" +
            n.id +
            ',CELLNAME="' +
            n.name +
            '",NBCELLFLAG=FALSE,FREQBAND=' +
            n.band +
            ",ULEARFCNCFGIND=NOT_CFG,DLEARFCN=" +
            n.dl +
            ",ULBANDWIDTH=" +
            bw +
            ",DLBANDWIDTH=" +
            bw +
            ",CELLID=" +
            n.cellId +
            ",PHYCELLID=" +
            n.pci +
            ",FDDTDDIND=CELL_FDD,EUCELLSTANDBYMODE=ACTIVE,ROOTSEQUENCEIDX=" +
            n.rsi +
            ",HIGHSPEEDFLAG=LOW_SPEED,CUSTOMIZEDBANDWIDTHCFGIND=NOT_CFG,UEPOWERMAXCFGIND=CFG,UEPOWERMAX=23,MULTIRRUCELLFLAG=BOOLEAN_FALSE,TXRXMODE=" +
            n.txrx +
            ";"
        );
      });
      news.forEach(function (n) {
        add("ADD EUCELLSECTOREQM:LOCALCELLID=" + n.id + ",SECTOREQMID=" + n.se + ",BASEBANDEQMID=" + n.bb + ";");
      });
      if (news.length) add("// espera 20 s antes da lista de CELLOP (evita System Busy)", "#WAIT 20");
      news.forEach(function (n) {
        var tt = n.moran ? [M.ta0, M.taVivo] : [M.ta0, M.taTim, M.taVivo];
        tt.forEach(function (ta) {
          add("ADD CELLOP:LOCALCELLID=" + n.id + ",TRACKINGAREAID=" + ta + ",MMECFGNUM=CELL_MME_CFG_NUM_0;");
        });
      });
      if (M.rruMods.length) {
        add("// RRU compartilhada 3G + 4G (RAT UL) — confira se a RRU não tem GSM antes do RS=UL");
        M.rruMods.forEach(function (o) {
          add("MOD RRU:CN=" + o.cn + ",SRN=" + o.srn + ",SN=" + o.sn + ",RS=UL;");
        });
        M.rruMods.forEach(function (o) {
          add("MOD RRU:CN=" + o.cn + ",SRN=" + o.srn + ",SN=" + o.sn + ',RN="' + o.rn + '";');
        });
      }
      news.forEach(function (n) {
        add("UBL CELL:LOCALCELLID=" + n.id + ";");
      });
      news.forEach(function (n) {
        add("ACT CELL:LOCALCELLID=" + n.id + ";");
      });
    }
    if (chg.length || news.length) add("// ######################## FIM DAS AMPLIAÇÕES 4G ########################");
    add(
      "",
      "// Depois: EXECUTAR BASELINE (aba 8) · BALANCEAR POTÊNCIA DA RRU ENTRE PORTADORAS (aba 7)" +
        (fq.length ? " · redeclarar Inter-Freq/CA (aba 4)" : "")
    );
    return L.join("\n");
  }

  // ---------------------------------------------------------------- interface
  var css = document.createElement("style");
  css.textContent = [
    "#pane-rs4g .r4-hero{display:flex;gap:16px;justify-content:space-between;align-items:flex-start;flex-wrap:wrap}",
    "#pane-rs4g .r4-hero h2{margin:0 0 4px;font-size:17px}#pane-rs4g .r4-hero p{margin:0;max-width:860px}",
    "#pane-rs4g .r4-chips{display:flex;gap:6px;flex-wrap:wrap}",
    "#pane-rs4g .chip{display:inline-block;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:600;background:var(--c-line2);color:var(--c-text2);white-space:nowrap}",
    "#pane-rs4g .chip.ok{background:var(--c-okbg);color:var(--c-ok)}#pane-rs4g .chip.wa{background:var(--c-warnbg);color:var(--c-warn)}",
    "#pane-rs4g .r4-act{border:1px solid #b8c2f5;background:var(--c-info-bg);color:var(--c-info);border-radius:999px;padding:2px 10px;font-size:12px;font-weight:700;cursor:pointer;margin:1px 2px}",
    "#pane-rs4g .r4-act.off{background:var(--c-bg);color:var(--c-faint);border-color:var(--c-ghost-h);text-decoration:line-through}",
    "#pane-rs4g .r4-offv{color:var(--c-faint)}",
    "#pane-rs4g .r4-nmin{font:12.5px Consolas,monospace;padding:3px 6px;border:1px solid var(--c-gold);background:var(--c-note-bg);border-radius:6px;width:150px}#pane-rs4g .r4-nmin.chg{border-color:var(--c-info);background:var(--c-info-bg)}",
    "#pane-rs4g .chip.er{background:var(--c-danger-bg2);color:var(--c-accent)}#pane-rs4g .chip.in{background:var(--c-info-bg);color:var(--c-info)}",
    "#pane-rs4g .r4-grid{display:grid;grid-template-columns:minmax(300px,1fr) minmax(300px,2fr);gap:12px}",
    "#pane-rs4g .r4-two{display:grid;grid-template-columns:minmax(260px,1fr) minmax(300px,2fr);gap:12px}",
    "@media (max-width:980px){#pane-rs4g .r4-grid,#pane-rs4g .r4-two{grid-template-columns:1fr}}",
    "#pane-rs4g .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:6px 0}",
    "#pane-rs4g input[type=text],#pane-rs4g input:not([type]),#pane-rs4g select{font:13px 'Segoe UI',Arial,sans-serif;padding:6px 8px;border:1px solid var(--c-border);border-radius:6px;background:#fff}",
    "#pane-rs4g textarea{width:100%;box-sizing:border-box;font:12.5px/1.4 Consolas,'Courier New',monospace;border:1px solid var(--c-border);border-radius:8px;padding:8px}",
    "#pane-rs4g #r4Read{height:150px}#pane-rs4g .r4-out{height:460px;background:var(--mono-bg);color:#d1fae5;border-color:var(--mono-bg)}",
    "#pane-rs4g .cmd-block pre{max-height:190px;overflow:auto}",
    "#pane-rs4g table.r4t{border-collapse:collapse;width:100%;font-size:12.5px}",
    "#pane-rs4g table.r4t th{background:var(--c-alt);color:var(--c-muted);font-weight:600;text-align:left;padding:6px 8px;border-bottom:1px solid var(--c-border);position:sticky;top:0}",
    "#pane-rs4g table.r4t td{padding:5px 8px;border-bottom:1px solid var(--c-line2);vertical-align:middle}",
    "#pane-rs4g table.r4t tr.off td{opacity:.45}#pane-rs4g table.r4t td.mono{font-family:Consolas,monospace}",
    "#pane-rs4g table.r4t input{width:78px;padding:4px 6px;font:12px Consolas,monospace;border:1px solid var(--c-gold);background:var(--c-note-bg);border-radius:4px}",
    "#pane-rs4g table.r4t input.w{width:120px}#pane-rs4g table.r4t select{padding:3px 4px;font-size:12px}",
    "#pane-rs4g .tw{max-height:420px;overflow:auto;border:1px solid var(--c-line2);border-radius:8px}",
    "#pane-rs4g .arrow{color:var(--c-accent);font-weight:700}#pane-rs4g .same{color:var(--c-faint)}",
    "#pane-rs4g .r4-par{display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:8px 12px}",
    "#pane-rs4g .r4-par label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:var(--c-muted)}",
    "#pane-rs4g .r4-par input{font:13px Consolas,monospace;padding:5px 7px;border:1px solid var(--c-gold);background:var(--c-note-bg);border-radius:6px}",
    "#pane-rs4g .r4-par input.chg{border-color:var(--c-info);background:var(--c-info-bg)}",
    "#pane-rs4g .r4-msg{border-radius:8px;padding:8px 12px;margin:6px 0;font-size:13px}",
    "#pane-rs4g .r4-msg.wa{background:var(--c-warnbg);color:var(--c-warn)}#pane-rs4g .r4-msg.er{background:var(--c-danger-bg2);color:var(--c-accent2)}#pane-rs4g .r4-msg.ok{background:var(--c-okbg);color:var(--c-ok)}",
    "#pane-rs4g .r4-msg ul{margin:4px 0 0 18px;padding:0}",
    "#pane-rs4g .r4-pingonly{border:2px solid currentColor;padding:10px 14px;margin:8px 0 10px}#pane-rs4g .r4-pingonly .big{font-size:15px}#pane-rs4g .r4-pingonly button.mae-run{font-size:14px;padding:9px 16px;margin-left:0;margin-right:8px}",
    "#pane-rs4g .r4-msg.in{background:var(--c-ghost);color:var(--c-info-text)}#pane-rs4g .r4-msg .chip{margin:2px 2px 0 0}",
    "#pane-rs4g .r4-blk{display:flex;gap:14px;flex-wrap:wrap;margin:4px 0 8px}#pane-rs4g .r4-blk label{display:flex;gap:6px;align-items:center;font-size:13px;font-weight:600}",
    "#pane-rs4g .kv{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:6px 14px;margin:6px 0}",
    "#pane-rs4g .kv div{font-size:12.5px}#pane-rs4g .kv b{display:block;font-size:11px;color:var(--c-muted);font-weight:600;text-transform:uppercase;letter-spacing:.02em}",
    "#pane-rs4g .radio{display:flex;gap:10px;flex-wrap:wrap}#pane-rs4g .radio label{display:flex;gap:4px;align-items:center;font-weight:600}",
    "#pane-rs4g .need{outline:2px solid #e3a008;border-radius:6px;padding:2px 6px;background:var(--c-warnbg)}",
    "#pane-rs4g .r4-list{width:100%;margin-top:8px;font:13px/1.5 Consolas,'Courier New',monospace;border:1px solid var(--border);border-radius:6px;padding:4px;background:var(--surface);color:var(--text)}",
    "#pane-rs4g .r4-list option{padding:2px 6px;border-radius:4px;cursor:pointer}",
    "#pane-rs4g .r4-listinfo{font-size:12.5px;margin-top:4px}",
    "#pane-rs4g #r4TxCard{border-left:4px solid var(--c-info)}",
    "#pane-rs4g .r4-tx3{display:grid;grid-template-columns:repeat(3,minmax(260px,1fr));gap:12px;margin-top:6px}",
    "@media (max-width:1180px){#pane-rs4g .r4-tx3{grid-template-columns:1fr}}",
    "#pane-rs4g .r4-box{border:1px solid var(--c-border);border-radius:10px;padding:10px 12px;background:var(--c-alt)}",
    "#pane-rs4g .r4-box h3{margin:0 0 6px;font-size:14px}",
    "#pane-rs4g .r4-box select{width:100%}",
    "#pane-rs4g #r4TxRead{height:110px}#pane-rs4g #r4TxEngTxt{height:90px}",
    "#pane-rs4g .r4-gwl{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}",
    "#pane-rs4g .r4-gwl span{font:12px Consolas,monospace;background:var(--c-info-bg);color:var(--c-info-text);border-radius:6px;padding:3px 7px}",
    "#pane-rs4g .r4-gwl span b{font-family:'Segoe UI',Arial,sans-serif;font-size:11px;margin-right:4px;color:var(--c-text2)}",
    "#pane-rs4g .r4-txv{display:grid;grid-template-columns:1fr;gap:6px}",
    "#pane-rs4g .r4-txv label{display:grid;grid-template-columns:118px 1fr;gap:2px 8px;align-items:center;font-size:12px;color:var(--c-text2);font-weight:600}",
    "#pane-rs4g .r4-txv input{font:13px Consolas,monospace;padding:5px 7px;border:1px solid var(--c-gold);background:var(--c-note-bg);border-radius:6px;min-width:0}",
    "#pane-rs4g .r4-txv input.chg{border-color:var(--c-info);background:var(--c-info-bg)}#pane-rs4g .r4-txv small{grid-column:2;font-weight:400;color:var(--c-faint);font-size:11px}",
    "#pane-rs4g .r4-txv small.calc{color:var(--c-warn)}",
    "#pane-rs4g table.r4t tr.vivo td{background:var(--c-ghost)}#pane-rs4g table.r4t input.lab{width:190px;border-color:var(--c-gold)}",
    "#pane-rs4g .big{font-size:15px;font-weight:700}",
    "#pane-rs4g .r4-drop{display:flex;flex-direction:column;align-items:center;gap:2px;border:2px dashed #9aa6e8;border-radius:10px;padding:14px 8px;background:var(--c-bg);color:var(--c-info-text);cursor:pointer;margin-bottom:6px;text-align:center}",
    "#pane-rs4g .r4-drop.over{background:var(--c-info-bg);border-color:var(--c-info)}",
    "#pane-rs4g .r4-h3{font-size:14px;margin:12px 0 4px}#pane-rs4g .r4-nt input{width:64px;font:12px var(--mono,Consolas,monospace)}#pane-rs4g .r4-nt input.chg{background:var(--c-warnbg)}#pane-rs4g .r4-nt input[type=checkbox],#pane-rs4g .r4-rc input[type=checkbox]{width:auto}",
    "#pane-rs4g .r4-rc{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin:0 0 6px}#pane-rs4g .r4-rc label{display:inline-flex;gap:5px;align-items:center;border:1px solid var(--c-border);border-radius:8px;padding:3px 8px;font-size:12.5px;cursor:pointer;background:var(--c-surface,#fff)}#pane-rs4g .r4-rc label.off{opacity:.5;text-decoration:line-through}#pane-rs4g .r4-rc label .mono{font-family:Consolas,monospace}",
    "#pane-rs4g .r4-mou2{display:grid;grid-template-columns:1fr 1fr;gap:10px}#pane-rs4g .r4-mou2 .r4-mt{font-size:12px;color:var(--c-muted)}@media(max-width:820px){#pane-rs4g .r4-mou2{grid-template-columns:1fr}}",
    "#pane-rs4g .r4-drop.sm{flex-direction:row;justify-content:center;gap:8px;padding:8px;font-size:12.5px;margin:4px 0}",
    "#pane-rs4g textarea.r4-dropta{height:190px;min-height:120px;resize:vertical;white-space:pre;overflow:auto}",
    "#pane-rs4g textarea.r4-dropta.over{outline:2px dashed var(--c-info);outline-offset:-2px;background:var(--c-info-bg)}",
    "#pane-rs4g .r4-sitebig{font:700 16px Consolas,monospace;color:var(--c-text)}"
  ].join("\n");
  document.head.appendChild(css);

  pane.innerHTML =
    '<section class="card r4-hero"><div><h2>RanSharing — migrar 4G e 3G para RAN Sharing TIM × VIVO</h2>' +
    '<p class="muted">Junta a <b>planilha MOU</b> (dados futuros), a <b>Entrada</b> (células, setores e RRUs) e a <b>leitura RS</b> do site e gera o script na ordem do roteiro: ' +
    "TX VIVO (etapa 0: VLAN, IPs, rotas e PING), RAN Sharing (operadoras, TAC, MME VIVO, S1/X2, eNodeB ID, CELLOP) e ampliações (frequência/banda, nomes, novas células). Tudo que vem calculado pode ser ajustado nos campos amarelos.</p></div>" +
    '<div class="r4-chips" id="r4Chips"></div></section>' +
    '<section class="card" id="r4TxCard"><h2><span class="n">0</span>TX VIVO — configurar e testar (antes do RAN Sharing)</h2>' +
    '<p class="muted u-m-0-0-4">Cria a VLAN, o IP de serviço e o S1/X2 da VIVO, os hosts SCTP/UP, as rotas para o core VIVO e testa com PING, um por vez. ' +
    "Placa e ETHport vêm do <b>LST DEVIP</b>; IDs e RTIDX ocupados são pulados; o que já existe no site vira comentário. O RAN Sharing (seções 1 a 7) usa os MMEs e os hosts criados aqui.</p>" +
    '<div class="r4-tx3">' +
    '<div class="r4-box"><h3>a) Site e core VIVO — MME e SGW</h3>' +
    '<div class="row u-mt-0"><input id="r4TxSite" list="r4TxSiteDl" placeholder="site (ex.: SR-CFLL03)" autocomplete="off" style="width:170px;font:13px Consolas,monospace"><datalist id="r4TxSiteDl"></datalist>' +
    '<button class="primary" type="button" id="r4TxSiteGo">Escolher</button><button class="ghost" type="button" id="r4TxSiteEnt" title="usar o site carregado na aba Entrada">Site da Entrada</button></div>' +
    '<div id="r4TxGwSt" class="muted u-fs-12"></div>' +
    '<select id="r4TxGrp"></select><div id="r4TxGw"></div>' +
    '<label id="r4TxGwDrop" class="r4-drop sm"><input type="file" id="r4TxGwFile" accept=".xlsx,.xlsm,.xls,.xlsb" hidden><b>⬇ Arraste a planilha nova de core (MME/SGW)</b><span class="muted">ou clique</span></label>' +
    '<div class="row u-fs-12 u-mt-0"><button class="ghost" type="button" id="r4TxGwDef" title="voltar à planilha embutida">voltar à planilha padrão</button></div></div>' +
    '<div class="r4-box"><h3>b) ENG-SI — IPs da VIVO</h3>' +
    '<label id="r4TxDrop" class="r4-drop"><input type="file" id="r4TxEngFile" accept=".xlsx,.xlsm,.xls,.xlsb,.csv" hidden><span class="big">⬇ Arraste a ENG-SI aqui</span><span class="muted u-fs-12">ou clique para escolher o arquivo</span></label>' +
    '<div class="row u-m-4-0"><button class="ghost" type="button" id="r4TxEngDb" title="IPs já lidos de todas as ENG-SI (aba 15 · ENG-SI)">⇩ Usar o banco ENG-SI (aba 15)</button></div>' +
    '<div id="r4TxEngSt" class="muted u-fs-12"></div>' +
    '<details class="u-m-4-0"><summary class="muted u-cur-pointer u-fs-12_5">ou colar as linhas da ENG-SI (com o cabeçalho)</summary><textarea id="r4TxEngTxt" placeholder="Cole aqui (do Excel: cabeçalho + linha do site)"></textarea>' +
    '<div class="row"><button class="ghost" type="button" id="r4TxEngGo">Usar colado</button><button class="ghost" type="button" id="r4TxEngClr">Limpar colado</button></div></details>' +
    '<div id="r4TxVals"></div></div>' +
    '<div class="r4-box"><h3>c) Leitura TX do site</h3><div class="cmd-block"><pre id="r4TxCmds"></pre><button class="copy-btn" type="button" id="r4TxCmdsCopy">Copiar</button></div>' +
    '<textarea id="r4TxRead" class="r4-dropta" placeholder="Cole aqui as respostas, arraste o .txt do log (ou use Ler TX do MAE)"></textarea>' +
    '<div class="row"><button class="primary" type="button" id="r4TxReadMae">▶ Ler TX do MAE</button><button class="ghost" type="button" id="r4TxReadGo">Processar colado</button>' +
    '<button class="ghost" type="button" id="r4TxReadClr">Limpar</button></div><div id="r4TxReadSt" class="muted u-fs-12_5"></div></div>' +
    "</div>" +
    '<div class="u-mt-12" id="r4TxDev"></div><div class="u-mt-10" id="r4TxPar"></div><div id="r4TxMsg"></div>' +
    '<h3 class="u-fs-14 u-m-12-0-6">Script TX VIVO</h3>' +
    '<textarea id="r4TxOut" class="r4-out" spellcheck="false" style="height:340px"></textarea>' +
    '<div class="row"><button class="primary" type="button" id="r4TxCopy">Copiar script TX</button><button class="ghost" type="button" id="r4TxDl">Baixar .txt</button>' +
    '<button class="ghost" type="button" id="r4TxRegen">↺ Regerar</button><span id="r4TxOutSt" class="muted u-fs-12_5"></span></div>' +
    '<p class="muted u-fs-12_5 u-m-6-0-0">No <b>Executar no site</b>: para no 1º comando de configuração que falhar; cada <code>PING</code> roda sozinho e só depois sai o próximo (OK/NOK aparece abaixo); o <code>MOD DEVIP</code> de USERLABEL pede confirmação antes.</p>' +
    '<textarea id="r4TxPingOut" hidden readonly></textarea><div id="r4TxPingOnlySt" class="muted u-fs-12_5 u-mt-4"></div>' +
    '<div class="u-mt-10" id="r4TxPing"></div></section>' +
    '<div class="r4-grid">' +
    '<section class="card"><h2><span class="n">1</span>Planilha MOU VIVO × TIM</h2>' +
    '<div class="r4-mou2">' +
    '<div><b class="r4-mt">4G</b><label id="r4MouDrop" class="r4-drop sm"><input type="file" id="r4MouFile" accept=".xlsb,.xlsx,.xlsm" hidden><b>⬇ Planilha MOU 4G</b><span class="muted">arraste ou clique</span></label><div id="r4MouSt" class="muted u-fs-12"></div></div>' +
    '<div><b class="r4-mt">3G</b><label id="r4Mou3Drop" class="r4-drop sm"><input type="file" id="r4Mou3File" accept=".xlsb,.xlsx,.xlsm" hidden><b>⬇ Planilha MOU 3G</b><span class="muted">arraste ou clique</span></label><div id="r4Mou3St" class="muted u-fs-12"></div></div>' +
    '</div><p class="muted u-m-4-0-0 u-fs-11_5">Ficam guardadas neste navegador; carregue de novo quando sair versão nova (a nova substitui a anterior do mesmo tipo). A do 3G é cruzada com a do 4G pelo SITE FÍSICO (seção 2).</p></section>' +
    '<section class="card"><h2><span class="n">2</span>Site</h2>' +
    '<div class="row"><input class="u-w-160" id="r4Site" list="r4SiteDl" placeholder="SR-XXXXXX" autocomplete="off"><datalist id="r4SiteDl"></datalist><button class="ghost" type="button" id="r4Find">Buscar na planilha</button>' +
    '<button class="ghost" type="button" id="r4UseLoaded">Usar o site da Entrada</button><span id="r4SiteSt"></span></div>' +
    '<select id="r4SiteList" class="r4-list" size="8" title="Sites da planilha MOU — clique para escolher"></select><div id="r4ListInfo" class="r4-listinfo muted"></div>' +
    '<div id="r4Plan"></div><div id="r4Plan3g"></div></section>' +
    "</div>" +
    '<section class="card"><h2><span class="n">3</span>Leitura RS do site</h2>' +
    '<p class="muted u-m-0-0-6">O botão <b>Ler do MAE</b> roda só os comandos ao lado e usa os dados que já estão na aba <b>Entrada</b> (células, setores e RRUs) — não roda a Entrada de novo. Se a Entrada estiver com outro site ou vazia, carregue o site lá antes. Também dá para colar a resposta.</p>' +
    '<div class="r4-two"><div class="cmd-block"><pre id="r4Cmds"></pre><button class="copy-btn" type="button" id="r4CmdsCopy">Copiar</button></div>' +
    '<div><textarea id="r4Read" class="r4-dropta" placeholder="Cole aqui as respostas dos comandos ao lado, arraste o .txt do log (ou use Ler do MAE)"></textarea>' +
    '<div class="row"><button class="primary" type="button" id="r4ReadMae">▶ Ler do MAE (comandos RS)</button><button class="ghost" type="button" id="r4ReadGo">Processar colado</button>' +
    '<button class="ghost" type="button" id="r4ReadClr">Limpar</button><span id="r4ReadSt" class="muted u-fs-12_5"></span></div></div></div>' +
    '<div id="r4ReadSum"></div></section>' +
    '<section class="card"><h2><span class="n">4</span>Conferência site × planilha</h2><div id="r4Chk"></div></section>' +
    '<section class="card"><h2><span class="n">5</span>Células</h2><div id="r4Cells"></div><div id="r4New"></div></section>' +
    '<section class="card"><h2><span class="n">6</span>Conectividade VIVO e IDs</h2><div id="r4Par"></div></section>' +
    '<section class="card"><h2><span class="n">7</span>Script LTE (RAN Sharing 4G — no site)</h2>' +
    '<div class="r4-blk" id="r4Blk"></div><div id="r4Warn"></div>' +
    '<textarea id="rs4Out" class="r4-out" spellcheck="false"></textarea>' +
    '<div class="row"><button class="primary" type="button" id="rs4Copy">Copiar script</button><button class="ghost" type="button" id="r4Dl">Baixar .txt</button>' +
    '<button class="ghost" type="button" id="r4Regen">↺ Regerar</button><span id="r4OutSt" class="muted u-fs-12_5"></span></div>' +
    '<p class="muted u-fs-12_5 u-m-6-0-0">Comentários (<code>//</code>) não são enviados ao site. <code>#WAIT</code> é a espera do helper depois do <code>RST APP</code>. No <b>Executar no site</b>, o <code>CFM CB</code> e o <code>DSP APP</code> são vigiados (novo NAME / espera o eNodeB ficar Available). Se editar o script à mão, use <b>Regerar</b> para voltar ao calculado.</p></section>' +
    '<section class="card"><h2><span class="n">8</span>Novas células 3G no site (NodeB existente)</h2>' +
    '<p class="muted u-m-0-0-6">Células da planilha MOU 3G que ainda não existem no site (<code>ULOCELL</code> da Entrada). Setor e banda pela sigla e pelo UARFCN; <b>Sector Equipment</b>, baseband e MAXPWR vêm da célula já existente no mesmo setor e banda (MAXPWR: card 4 da aba Potência). Corrija na tabela se precisar. Depois do site, crie na RNC (seção 9 · A).</p>' +
    '<div class="row u-m-0-0-6"><label class="muted u-fs-12_5">3G em BBU separada — NE do 3G no MAE: <input class="u-w-150 u-tt-uppercase" id="r4Ne3g" placeholder="vazio = mesmo site"></label>' +
    '<button class="ghost sm" type="button" id="r4Ne3gLoad">Carregar na Entrada</button><span id="r4Ne3gSt" class="muted u-fs-12_5"></span></div>' +
    '<div id="r4NewInfo"></div><div id="r4NewTbl"></div>' +
    '<textarea id="r4NewOut" class="r4-out" spellcheck="false" style="height:150px"></textarea>' +
    '<div class="row"><button class="primary" type="button" id="r4NewCopy">Copiar script do site</button><button class="ghost" type="button" id="r4NewRegen">↺ Regerar</button><span id="r4NewSt" class="muted u-fs-12_5"></span></div></section>' +
    '<section class="card"><h2><span class="n">9</span>RNC — RAN Sharing 3G</h2>' +
    '<p class="muted u-m-0-0-6">Roda na <b>RNC</b> (não no site): MOCN no NodeB, USAC do CN operator VIVO, DEA → CN operator group → ACT das células, licenças MOCN e, se a aba Potência sugerir, MAXTXPOWER. RNC, NodeB e LAC vêm da planilha MOU 3G (seção 1); os índices vêm da leitura da RNC.</p>' +
    '<div class="r4-par" id="r4RncPar"></div>' +
    '<div class="r4-two u-mt-8"><div class="cmd-block"><pre id="r4RncCmds"></pre><button class="copy-btn" type="button" id="r4RncCmdsCopy">Copiar</button></div>' +
    '<div><textarea id="r4RncRead" class="r4-dropta" placeholder="Cole aqui as respostas da RNC (ou use Ler da RNC)"></textarea>' +
    '<div class="row"><button class="primary" type="button" id="r4RncReadMae">▶ Ler da RNC</button><button class="ghost" type="button" id="r4RncReadGo">Processar colado</button>' +
    '<button class="ghost" type="button" id="r4RncReadClr">Limpar</button><span id="r4RncReadSt" class="muted u-fs-12_5"></span></div></div></div>' +
    '<div id="r4RncInfo"></div>' +
    '<h3 class="r4-h3">A · Criar as células novas na RNC <span id="r4RncNewCnt" class="muted"></span></h3>' +
    '<p class="muted u-fs-12_5 u-m-0-0-4">Sequência da planilha de criação, célula por célula, já no grupo TIM+VIVO (USAC TIM e VIVO). Se a RNC pedir <b>posição lógica</b>, o Executar repete o <code>ADD UCELLSETUP</code> com <code>SRN/SN/SSN</code> da célula modelo sozinho (linha <code>//SE FALHAR:</code>).</p>' +
    '<textarea id="r4RncNewOut" class="r4-out" spellcheck="false" style="height:150px"></textarea>' +
    '<div class="row"><button class="primary" type="button" id="r4RncNewCopy">Copiar criação na RNC</button><button class="ghost" type="button" id="r4RncNewRegen">↺ Regerar</button><span id="r4RncNewSt" class="muted u-fs-12_5"></span></div>' +
    '<h3 class="r4-h3">B · RAN Sharing (MOCN) das células marcadas</h3>' +
    '<div id="r4RncCells"></div>' +
    '<textarea id="r4RncOut" class="r4-out" spellcheck="false"></textarea>' +
    '<div class="row"><button class="primary" type="button" id="r4RncCopy">Copiar script RNC</button><button class="ghost" type="button" id="r4RncDl">Baixar .txt</button>' +
    '<button class="ghost" type="button" id="r4RncRegen">↺ Regerar</button><span id="r4RncOutSt" class="muted u-fs-12_5"></span></div>' +
    '<p class="muted u-fs-12_5 u-m-6-0-0">O <b>Executar</b> deste bloco roda na RNC indicada acima. Se a USAC ou a licença já existirem, o ADD falha — siga (o Executar pergunta). Licença: com a leitura, sai MOD para quem já tem e ADD para quem não tem; sem leitura saem os dois (um deles falha).</p></section>';

  $("r4Cmds").textContent = READ_CMDS.join("\n");
  $("r4TxCmds").textContent = TX_READ.join("\n");
  $("r4TxCmdsCopy").addEventListener("click", function () {
    copyText(TX_READ.join("\n"), this);
  });
  $("r4CmdsCopy").addEventListener("click", function () {
    copyText(READ_CMDS.join("\n"), this);
  });

  var M = null;
  function chip(c, t) {
    return '<span class="chip ' + c + '">' + esc(t) + "</span>";
  }
  function arrowOff(a, b, plan, off) {
    return off ? '<span class="r4-offv">' + esc(a || "—") + " <s>→ " + esc(plan) + "</s></span>" : arrow(a, b);
  }
  function arrow(a, b) {
    return a === b || !b
      ? '<span class="same">' + esc(a || "—") + "</span>"
      : esc(a || "—") + ' <span class="arrow">→ ' + esc(b) + "</span>";
  }

  // ---------------------------------------------------------------- lista de sites da planilha MOU
  var SITES = [];
  // lista de sites da planilha MOU (um por site, com nº de células e UF)
  function buildSites() {
    var by = {};
    SITES = [];
    if (!MOU) return;
    MOU.rows.forEach(function (r) {
      var nm = r.ne && r.ne !== "-" ? r.ne : r.enb,
        k = core(nm);
      if (!k || k === "-") return;
      var e = by[k];
      if (!e) {
        e = by[k] = {
          name: nm.toUpperCase(),
          uf: (r.uf || "").toUpperCase(),
          city: r.mun || "",
          status: r.status || "",
          ced: r.ced || "",
          cells: 0
        };
        SITES.push(e);
      }
      e.cells++;
    });
    SITES.sort(function (a, b) {
      return a.name < b.name ? -1 : a.name > b.name ? 1 : 0;
    });
    $("r4SiteDl").innerHTML = SITES.map(function (e) {
      return '<option value="' + esc(e.name) + '">' + esc([e.uf, e.city, e.status].filter(Boolean).join(" · ")) + "</option>";
    }).join("");
  }
  // desenha a lista de sites da planilha (filtro por nome, clique escolhe o site)
  function drawList() {
    var box = $("r4SiteList"),
      info = $("r4ListInfo");
    if (!MOU) {
      box.innerHTML = "";
      box.style.display = "none";
      info.textContent = "";
      return;
    }
    box.style.display = "";
    var q = core($("r4Site").value),
      sel = core(S.site);
    var l =
      q && q !== sel
        ? SITES.filter(function (e) {
            return core(e.name).indexOf(q) >= 0;
          })
        : SITES;
    var MAX = 3000,
      shown = l.slice(0, MAX);
    box.innerHTML = shown
      .map(function (e) {
        var lbl =
          e.name +
          "   " +
          [e.uf, e.city, e.ced ? "cedente " + e.ced : "", e.status].filter(Boolean).join(" · ") +
          "   (" +
          e.cells +
          " cél.)";
        return '<option value="' + esc(e.name) + '"' + (core(e.name) === sel ? " selected" : "") + ">" + esc(lbl) + "</option>";
      })
      .join("");
    info.textContent =
      SITES.length +
      " sites na planilha" +
      (l.length !== SITES.length ? " · " + l.length + " com “" + $("r4Site").value.trim().toUpperCase() + "”" : "") +
      (l.length > MAX ? " · mostrando os " + MAX + " primeiros — digite parte do nome para filtrar" : "") +
      " · clique num site para abrir";
  }

  // status da planilha MOU carregada (arquivo, linhas, MNC por UF)
  function mouStatus() {
    $("r4MouSt").innerHTML = MOU
      ? chip("ok", "carregada") +
        " " +
        esc(MOU.file) +
        " · " +
        MOU.rows.length +
        " linhas · " +
        Object.keys(MOU.mnc || {}).length +
        " UFs no MNC · " +
        new Date(MOU.at).toLocaleString("pt-BR")
      : chip("wa", "não carregada") + " selecione o arquivo da base";
  }

  // re-render sem perder a posição: guarda a rolagem das listas (.tw) e da página e devolve depois
  function keepScroll() {
    var o = { tw: {}, anc: [] },
      p = pane;
    // percorre as tabelas roláveis (.tw) da aba com uma chave estável (para guardar a posição do scroll)
    var twKeys = function (fn) {
      var n = {};
      pane.querySelectorAll(".tw").forEach(function (el) {
        var h = el.parentElement && el.parentElement.closest("[id]"),
          id = h ? h.id : "";
        n[id] = (n[id] || 0) + 1;
        fn(id + "#" + n[id], el);
      });
    };
    twKeys(function (k, el) {
      o.tw[k] = [el.scrollTop, el.scrollLeft];
    });
    while (p) {
      if (p.scrollTop || p.scrollLeft) o.anc.push([p, p.scrollTop, p.scrollLeft]);
      p = p.parentElement;
    }
    var se = document.scrollingElement || document.documentElement;
    o.win = [se, se.scrollTop, se.scrollLeft];
    return function () {
      twKeys(function (k, el) {
        var x = o.tw[k];
        if (x) {
          el.scrollTop = x[0];
          el.scrollLeft = x[1];
        }
      });
      o.anc.forEach(function (x) {
        x[0].scrollTop = x[1];
        x[0].scrollLeft = x[2];
      });
      o.win[0].scrollTop = o.win[1];
      o.win[0].scrollLeft = o.win[2];
    };
  }
  // redesenha a aba mantendo a posição de rolagem das tabelas
  function render() {
    var back = keepScroll();
    try {
      render0();
    } finally {
      back();
    }
  }
  // redesenho completo: recalcula o modelo e atualiza chips, conferência, parâmetros, células, TX, 3G e scripts
  function render0() {
    S.plan = planOf(S.site);
    M = model();
    // chips do topo
    var ch = [];
    ch.push(S.site ? chip("in", S.site) : chip("wa", "sem site"));
    ch.push(
      MOU
        ? chip(M.hasPlan ? "ok" : "er", M.hasPlan ? "na planilha · " + S.plan.length + " linhas" : "fora da planilha")
        : chip("wa", "planilha não carregada")
    );
    ch.push(chip(M.sameLoaded ? "ok" : "wa", M.sameLoaded ? "Entrada OK" : "Entrada: outro site"));
    ch.push(chip(S.readText ? "ok" : "wa", S.readText ? "leitura RS " + (S.readAt || "") : "sem leitura RS"));
    if (M.rsDone) ch.push(chip("in", "RS já feito"));
    var txr = M.tx.pings
      .map(function (x) {
        return M.tx.res[x.ip];
      })
      .filter(Boolean);
    ch.push(
      !M.tx.hasRead
        ? chip("wa", "TX: sem leitura")
        : !M.tx.ok
          ? chip("er", "TX: pendências")
          : M.tx.done && txr.length < M.tx.pings.length
            ? chip("ok", "TX: já configurada")
            : txr.length < M.tx.pings.length
              ? chip("in", "TX: script pronto")
              : chip(
                  txr.every(function (r) {
                    return r.ok;
                  })
                    ? "ok"
                    : "er",
                  "PING " +
                    txr.filter(function (r) {
                      return r.ok;
                    }).length +
                    "/" +
                    M.tx.pings.length +
                    " OK"
                )
    );
    $("r4Chips").innerHTML = ch.join("");
    $("bdg-rs4g") && ($("bdg-rs4g").textContent = M.hasPlan ? "✓" : "");
    // planilha
    if (!S.site) $("r4Plan").innerHTML = '<p class="muted">Informe o site (ex.: SR-CUEC51).</p>';
    else if (!MOU) $("r4Plan").innerHTML = '<p class="muted">Carregue a planilha MOU ao lado.</p>';
    else if (!M.hasPlan)
      $("r4Plan").innerHTML =
        '<div class="r4-msg er">' +
        esc(S.site) +
        " não encontrado na planilha (procuro pelo NE e pelo EnodeB Name, sem o prefixo SR-/4G-).</div>";
    else {
      var pl = S.plan.filter(function (r) {
        return !isIotRow(r);
      }).length;
      $("r4Plan").innerHTML =
        '<div class="kv">' +
        [
          ["Site físico / End_ID", M.endId],
          ["UF · Município", (M.uf || "—") + " · " + (M.city || "—")],
          ["Cedente → Tomadora", (M.ced || "—") + " → " + (M.tom || "—")],
          ["Status", M.status],
          ["eNodeB ID (planilha)", M.enbPlan],
          ["TAC LTE / NB-IoT", (M.tacPlan || "—") + " / " + (M.iotTacPlan || "—")],
          ["MNC TIM / VIVO", (M.mncTim || "—") + " / " + (M.mncVivo || "—")],
          ["Células", pl + " LTE + " + (S.plan.length - pl) + " NB-IoT"]
        ]
          .map(function (x) {
            return "<div><b>" + esc(x[0]) + "</b>" + esc(x[1] || "—") + "</div>";
          })
          .join("") +
        "</div>";
    }
    // leitura
    var R = M.R,
      sum = READ_CMDS.map(function (c) {
        var k = ckey(c),
          e = R[k];
        return chip(e ? (e.rows.length ? "ok" : "wa") : "er", k.replace(/^LST /, "") + (e ? " " + e.rows.length : " —"));
      });
    $("r4ReadSum").innerHTML =
      '<div class="row u-mt-8">' +
      sum.join(" ") +
      "</div>" +
      (M.cellsFrom ? '<p class="muted u-fs-12 u-m-2-0-0">Células lidas de: ' + esc(M.cellsFrom) + " (" + M.cells.length + ")</p>" : "");
    render3g();
    renderRnc();
    renderTx();
    renderChk();
    renderCells();
    renderPar();
    renderBlk();
    out();
  }

  // tabela de conferência planilha × site (TAC, operadoras, eNodeB, MME…) com a escolha quando divergem
  function renderChk() {
    if (!S.site) {
      $("r4Chk").innerHTML = "";
      return;
    }
    var u = U(),
      rows = [];
    var st = function (ok, t) {
      return chip(ok === true ? "ok" : ok === false ? "wa" : "in", t);
    };
    rows.push([
      "Cedente / tomadora",
      "—",
      (M.ced || "—") + " → " + (M.tom || "—"),
      /^tim$/i.test(M.ced) ? st(true, "TIM cede") : st(false, "conferir")
    ]);
    rows.push([
      "Sharing mode",
      M.shareMode || "—",
      "SHARED_FREQ",
      /SHARED_FREQ|shared freq/i.test(M.shareMode) ? st(true, "já está") : st(null, "MOD")
    ]);
    rows.push([
      "CN Operators",
      M.ops
        .map(function (o) {
          return o.id + ":" + (o.name || "?") + (o.mnc ? "(" + o.mnc + ")" : "");
        })
        .join(" · ") || "—",
      "0 DUMMY(99) · 2 TIM(" + (M.mncTim || "?") + ") · 3 VIVO(" + (M.mncVivo || "?") + ")",
      M.rsDone ? st(null, "RS já existe") : st(null, "ADD 2 e 3")
    ]);
    rows.push([
      "eNodeB ID",
      M.enbSite || "—",
      M.enbPlan || "—",
      !M.enbPlan ? st(false, "sem planilha") : M.enbPlan === M.enbSite ? st(true, "igual") : st(null, "MOD ENODEBFUNCTION")
    ]);
    var tacCell = function (conf, plan, site, sel, key) {
      if (!conf) return st(true, plan && site ? "igual" : plan || site ? "ok" : "—");
      return (
        '<span class="radio ' +
        (sel ? "" : "need") +
        '"><label><input type="radio" name="r4' +
        key +
        '" value="plan"' +
        (sel === "plan" ? " checked" : "") +
        "> planilha " +
        esc(plan) +
        '</label><label><input type="radio" name="r4' +
        key +
        '" value="site"' +
        (sel === "site" ? " checked" : "") +
        "> site " +
        esc(site) +
        "</label></span>"
      );
    };
    rows.push([
      "TAC LTE (TA " + M.ta0 + ")",
      M.tacSite || "—",
      M.tacPlan || "—",
      tacCell(M.tacConflict, M.tacPlan, M.tacSite, u.tacSel, "tac")
    ]);
    if (M.iotTa || M.iotTacPlan)
      rows.push([
        "TAC NB-IoT" + (M.iotTa ? " (TA " + M.iotTa + ")" : ""),
        M.iotTacSite || (M.iotTa ? "—" : "sem TA IoT no site"),
        M.iotTacPlan || "—",
        M.iotTa ? tacCell(M.iotConflict, M.iotTacPlan, M.iotTacSite, u.iotSel, "iot") : st(false, "sem TA IoT")
      ]);
    rows.push([
      "S1 TIM",
      M.s1
        .map(function (s) {
          return s.id + " (op " + (s.op || "?") + ")";
        })
        .join(" · ") || "—",
      "op 2 (TIM) + S1 " + M.p.s1Id + " VIVO",
      M.s1.length ? st(true, "lido") : st(false, "sem LST S1")
    ]);
    rows.push([
      "X2 TIM",
      M.x2
        .map(function (s) {
          return s.id + " (op " + (s.op || "?") + ")";
        })
        .join(" · ") || "—",
      "op 2 (TIM) + X2 " + M.p.x2Id + " VIVO",
      M.x2.length ? st(true, "lido") : st(false, "sem LST X2")
    ]);
    var h =
      '<div class="tw"><table class="r4t"><thead><tr><th>Item</th><th>Site hoje</th><th>Planilha / alvo</th><th>Situação</th></tr></thead><tbody>' +
      rows
        .map(function (r) {
          return (
            "<tr><td><b>" +
            esc(r[0]) +
            '</b></td><td class="mono">' +
            esc(r[1]) +
            '</td><td class="mono">' +
            esc(r[2]) +
            "</td><td>" +
            r[3] +
            "</td></tr>"
          );
        })
        .join("") +
      "</tbody></table></div>";
    var msgs =
      M.block
        .map(function (x) {
          return '<div class="r4-msg er">' + esc(x) + "</div>";
        })
        .join("") +
      (M.warn.length
        ? '<div class="r4-msg wa"><b>Atenção</b><ul>' +
          M.warn
            .map(function (x) {
              return "<li>" + esc(x) + "</li>";
            })
            .join("") +
          "</ul></div>"
        : "");
    $("r4Chk").innerHTML = h + msgs;
    [
      ["tac", "tacSel"],
      ["iot", "iotSel"]
    ].forEach(function (x) {
      document.querySelectorAll('input[name="r4' + x[0] + '"]').forEach(function (el) {
        el.addEventListener("change", function () {
          U()[x[1]] = this.value;
          render();
        });
      });
    });
  }

  // tabela das células LTE do site (frequência, nome, setor, RAN Sharing) e marcação das que entram no script
  function renderCells() {
    if (!M.cells.length) {
      $("r4Cells").innerHTML =
        '<p class="muted">Nenhuma célula do site lida — processe a Entrada (rodada 1) deste site ou cole o LST CELL na leitura RS.</p>';
      $("r4New").innerHTML = "";
      renderNew();
      return;
    }
    var h =
      '<div class="tw"><table class="r4t"><thead><tr><th></th><th>LCID</th><th>Célula no site</th><th>Nome na planilha</th><th>Banda</th><th>DL EARFCN</th><th>BW (MHz)</th><th>PCI</th><th>RS (CELLOP)</th><th>Ações</th></tr></thead><tbody>';
    M.cells.forEach(function (a) {
      var c = a.c,
        acts = [];
      [
        ["freq", "freq"],
        ["bw", "banda"],
        ["name", "nome"]
      ].forEach(function (x) {
        if (a.act.indexOf(x[0]) < 0) return;
        var of = !!a.off[x[0]];
        acts.push(
          '<button type="button" class="r4-act' +
            (of ? " off" : "") +
            '" data-act="' +
            esc(c.id + "|" + x[0]) +
            '" title="' +
            (of ? "fora do script — clique para incluir" : "no script — clique para tirar") +
            '">' +
            (of ? "☐ " : "☑ ") +
            x[1] +
            "</button>"
        );
      });
      if (a.pciDiff) acts.push(chip("wa", "PCI planilha " + a.pciDiff));
      if ((a.rmvInf || []).length) acts.push(chip("wa", "RMV INTERNFREQ " + a.rmvInf.join(",")));
      if (!a.pr) acts.push(chip("wa", "fora da planilha"));
      var ta = c.nb ? (M.iotTa ? [M.iotTim, M.iotVivo] : []) : [M.taTim, M.taVivo];
      var opTxt = ta.length
        ? ta
            .map(function (t) {
              return t + (a.ops[t] ? "✓" : "");
            })
            .join(" / ")
        : "—";
      var has = a.act.length > 0;
      h +=
        "<tr" +
        (a.skip ? ' class="off"' : "") +
        "><td>" +
        (has
          ? '<input type="checkbox" data-skip="' + esc(c.id) + '"' + (a.skip ? "" : " checked") + ' title="incluir as ações desta célula">'
          : "") +
        "</td>" +
        '<td class="mono">' +
        esc(c.id) +
        "</td><td>" +
        esc(c.name) +
        (c.nb ? " " + chip("", "NB-IoT") : "") +
        "</td><td>" +
        (a.pr
          ? arrowOff(c.name, a.newName, a.plan.name, a.off.name)
          : '<input class="r4-nmin' +
            (a.plan.name ? " chg" : "") +
            '" data-nm="' +
            esc(c.id) +
            '" value="' +
            esc((U().nm || {})[c.id] || "") +
            '" placeholder="nome destino (opcional)" title="célula fora da planilha: digite o nome novo para gerar o MOD CELL">') +
        "</td>" +
        '<td class="mono">' +
        esc(c.band || "—") +
        '</td><td class="mono">' +
        (c.nb ? "—" : arrowOff(c.dl, a.newDl, a.plan.freq, a.off.freq)) +
        '</td><td class="mono">' +
        (c.nb ? "—" : arrowOff(bwMhz(c.dlbw) || c.dlbw, a.newBw, a.plan.bw, a.off.bw)) +
        "</td>" +
        '<td class="mono">' +
        esc(c.pci || "—") +
        '</td><td class="mono">' +
        esc(opTxt) +
        "</td><td>" +
        (acts.join(" ") || '<span class="same">ok</span>') +
        "</td></tr>";
    });
    h += "</tbody></table></div>";
    $("r4Cells").innerHTML = h;
    $("r4Cells")
      .querySelectorAll("[data-nm]")
      .forEach(function (el) {
        el.addEventListener("change", function () {
          var u = U();
          u.nm = u.nm || {};
          var v = this.value.replace(/["';]/g, "").trim().slice(0, 99);
          if (v) u.nm[this.getAttribute("data-nm")] = v;
          else delete u.nm[this.getAttribute("data-nm")];
          render();
        });
      });
    $("r4Cells")
      .querySelectorAll("[data-act]")
      .forEach(function (el) {
        el.addEventListener("click", function () {
          var u = U(),
            k = this.getAttribute("data-act");
          u.off = u.off || {};
          if (u.off[k]) delete u.off[k];
          else u.off[k] = true;
          render();
        });
      });
    $("r4Cells")
      .querySelectorAll("[data-skip]")
      .forEach(function (el) {
        el.addEventListener("change", function () {
          U().skip[this.getAttribute("data-skip")] = !this.checked;
          render();
        });
      });
    renderNew();
  }

  // células novas da planilha (que o site ainda não tem): placa/porta, RRU e parâmetros
  function renderNew() {
    if (!M.news.length) {
      $("r4New").innerHTML = M.hasPlan ? '<p class="muted u-m-8-0-0">Nenhuma célula nova na planilha para este site.</p>' : "";
      return;
    }
    var antTxt = function (a) {
      return a ? [a.cn, a.srn, a.sn, a.ch].join("/") : "";
    };
    var h =
      '<h3 class="u-fs-14 u-m-14-0-6">Novas células (planilha sem Local Cell no site)</h3>' +
      '<p class="muted u-fs-12_5 u-m-0-0-6">MORAN VIVO (4R-) usa o SECTOREQM do LTE da mesma banda e entra só nos TAs DUMMY + VIVO. MOCN sobre frequência do 3G cria SECTOREQM novo no setor do 3G. Antena = CN/SRN/SN/porta.</p>' +
      '<div class="tw"><table class="r4t"><thead><tr><th></th><th>LCID</th><th>Nome</th><th>Tipo</th><th>Banda / DL / BW</th><th>PCI</th><th>SECTOREQM</th><th>Sector ID</th><th>Antena 1</th><th>Antena 2</th><th>TXRX</th><th>Root seq.</th><th>Baseband</th><th>Origem</th></tr></thead><tbody>';
    M.news.forEach(function (n) {
      var dis = n.seNew ? "" : " disabled";
      h +=
        "<tr" +
        (n.skip ? ' class="off"' : "") +
        '><td><input type="checkbox" data-nskip="' +
        n.id +
        '"' +
        (n.skip ? "" : " checked") +
        '></td><td class="mono">' +
        esc(n.id) +
        "</td><td>" +
        esc(n.name) +
        "</td>" +
        "<td>" +
        (n.moran ? chip("in", "MORAN VIVO") : chip("", "MOCN")) +
        '</td><td class="mono">' +
        esc((n.band || "?") + " / " + (n.dl || "?") + " / " + (n.bw || "?") + "M") +
        "</td>" +
        '<td><input data-nc="pci" data-id="' +
        n.id +
        '" value="' +
        esc(n.pci) +
        '"></td>' +
        '<td><input data-nc="se" data-id="' +
        n.id +
        '" value="' +
        esc(n.se) +
        '"> <label class="u-fs-11"><input type="checkbox" data-nnew="' +
        n.id +
        '"' +
        (n.seNew ? " checked" : "") +
        ' style="width:auto"> criar</label></td>' +
        '<td><input data-nc="sector" data-id="' +
        n.id +
        '" value="' +
        esc(n.sector || "") +
        '"' +
        dis +
        "></td>" +
        '<td><input class="w" data-nc="a1" data-id="' +
        n.id +
        '" value="' +
        esc(antTxt(n.ants[0])) +
        '" placeholder="0/170/0/R0A"' +
        dis +
        "></td>" +
        '<td><input class="w" data-nc="a2" data-id="' +
        n.id +
        '" value="' +
        esc(antTxt(n.ants[1])) +
        '" placeholder="0/170/0/R0C"' +
        dis +
        "></td>" +
        '<td><select data-nc="txrx" data-id="' +
        n.id +
        '">' +
        ["1T1R", "1T2R", "2T2R", "2T4R", "4T4R"]
          .map(function (x) {
            return "<option" + (x === n.txrx ? " selected" : "") + ">" + x + "</option>";
          })
          .join("") +
        "</select></td>" +
        '<td><input data-nc="rsi" data-id="' +
        n.id +
        '" value="' +
        esc(n.rsi) +
        '"></td>' +
        '<td><input data-nc="bb" data-id="' +
        n.id +
        '" value="' +
        esc(n.bb) +
        '"></td>' +
        '<td class="u-fs-12">' +
        esc(n.src === "lte" ? "LTE " + n.from : n.src === "umts" ? "3G " + n.from : n.note) +
        "</td></tr>";
    });
    h += "</tbody></table></div>";
    if (M.rruMods.length)
      h +=
        '<p class="muted u-fs-12_5 u-m-6-0-0">RRUs que passam a ser 3G+4G: ' +
        M.rruMods
          .map(function (o) {
            return esc(o.cn + "/" + o.srn + "/" + o.sn + " → " + o.rn);
          })
          .join(" · ") +
        "</p>";
    $("r4New").innerHTML = h;
    var el = $("r4New");
    el.querySelectorAll("[data-nskip]").forEach(function (x) {
      x.addEventListener("change", function () {
        U().skip["n" + this.getAttribute("data-nskip")] = !this.checked;
        render();
      });
    });
    el.querySelectorAll("[data-nnew]").forEach(function (x) {
      x.addEventListener("change", function () {
        var id = this.getAttribute("data-nnew"),
          e = U().nc[id] || (U().nc[id] = {});
        e.seNew = this.checked;
        render();
      });
    });
    el.querySelectorAll("[data-nc]").forEach(function (x) {
      x.addEventListener("change", function () {
        var id = this.getAttribute("data-id"),
          k = this.getAttribute("data-nc"),
          e = U().nc[id] || (U().nc[id] = {});
        if (k === "a1" || k === "a2") {
          var n = M.news.filter(function (z) {
            return z.id === id;
          })[0];
          e.a1 = k === "a1" ? this.value : e.a1 != null ? e.a1 : antTxt(n && n.ants[0]);
          e.a2 = k === "a2" ? this.value : e.a2 != null ? e.a2 : antTxt(n && n.ants[1]);
        } else e[k] = this.value.trim();
        render();
      });
    });
  }

  // ---------------------------------------------------------------- etapa 0 — TX VIVO (tela)
  var TX_V = [
    ["vlan", "VLAN VIVO"],
    ["infra", "IP INFRA (serviço)"],
    ["mask", "Máscara INFRA"],
    ["gw", "Gateway VIVO"],
    ["s1x2", "IP S1/X2 (loopback)"]
  ];
  var TX_PAR = [
    ["sn", "Placa UMPT (SN)"],
    ["pn", "ETHport (PN)"],
    ["lpn", "Loopback (PN)"],
    ["hS1", "SCTPHOST S1 VIVO"],
    ["hX2", "SCTPHOST X2 VIVO"],
    ["up", "USERPLANEHOST VIVO"],
    ["rt0", "1º RTIDX das rotas"]
  ];
  // etapa 0 TX VIVO: escolha do grupo de core, IPs (ENG-SI × site), leitura TX, PINGs e script
  function renderTx() {
    var T = M.tx,
      p = txP();
    // a) site
    if (document.activeElement !== $("r4TxSite")) $("r4TxSite").value = S.site || "";
    if (S.txDlFor !== TXGW) {
      S.txDlFor = TXGW;
      var seenS = {};
      $("r4TxSiteDl").innerHTML = TXGW.g
        .map(function (G) {
          return (G.s || [])
            .filter(function (x) {
              var k = core(x[0]);
              if (seenS[k]) return false;
              return (seenS[k] = 1);
            })
            .map(function (x) {
              return '<option value="' + esc(x[0]) + '">' + esc([x[1], x[3]].filter(Boolean).join(" · ")) + "</option>";
            })
            .join("");
        })
        .join("");
    }
    // a) gateways
    $("r4TxGwSt").innerHTML =
      (S.site
        ? '<div class="r4-sitebig">' +
          esc(S.site) +
          (T.gi && T.gi.city ? ' <span class="muted" style="font:12px Segoe UI,Arial">' + esc(T.gi.city + "/" + T.gi.uf) + "</span>" : "") +
          "</div>"
        : chip("wa", "escolha o site")) +
      esc(TXGW.file) +
      " · " +
      TXGW.g.length +
      " grupos" +
      (T.gi ? " · " + chip(T.gi.amb ? "wa" : "ok", T.gi.why) : " · " + chip("er", "grupo não identificado"));
    var sel = T.gi ? T.gi.i : -1;
    $("r4TxGrp").innerHTML =
      '<option value="">' +
      (T.gi && p.grp == null ? "(automático) " : "") +
      "— escolher grupo —</option>" +
      TXGW.g
        .map(function (G, i) {
          return '<option value="' + i + '"' + (i === sel ? " selected" : "") + ">" + esc(gwLabel(i)) + "</option>";
        })
        .join("");
    $("r4TxGw").innerHTML = T.gw.length
      ? '<div class="r4-gwl">' +
        T.gw
          .map(function (x) {
            return "<span><b>" + esc(x[0]) + "</b>" + esc(x[1]) + "</span>";
          })
          .join("") +
        "</div>"
      : "";
    // b) ENG-SI
    var E = T.eng;
    $("r4TxEngSt").innerHTML =
      (ENG
        ? chip(E.siteSeen ? "ok" : "wa", E.siteSeen ? "site no arquivo" : "site não aparece no arquivo") + " " + esc(ENG.file)
        : chip("wa", "ENG-SI não carregada")) +
      (p.engTxt ? " " + chip("in", "colado") : "") +
      " · " +
      E.c.length +
      " valor(es) achados para " +
      esc(S.site || "—") +
      (E.notes.length ? '<div class="u-mt-3">' + E.notes.map(esc).join("<br>") + "</div>" : "") +
      (ENG && !E.siteSeen && E.sites.length
        ? '<div class="row">' +
          E.sites
            .slice(0, 4)
            .map(canonSite)
            .map(function (x) {
              return '<button class="primary" type="button" data-usesite="' + esc(x) + '">Usar o site ' + esc(x) + " da ENG-SI</button>";
            })
            .join("") +
          "</div>"
        : "");
    $("r4TxEngSt")
      .querySelectorAll("[data-usesite]")
      .forEach(function (b) {
        b.addEventListener("click", function () {
          setSite(canonSite(this.getAttribute("data-usesite")));
        });
      });
    var dl = "";
    $("r4TxVals").innerHTML =
      '<div class="r4-txv">' +
      TX_V.map(function (x) {
        var k = x[0],
          c = E.c.filter(function (y) {
            return y.f === k;
          });
        dl +=
          '<datalist id="r4TxDl_' +
          k +
          '">' +
          c
            .map(function (y) {
              return (
                '<option value="' + esc(y.v) + '">' + esc((y.op || "?") + " · " + y.where + (y.lab ? " · " + y.lab : "")) + "</option>"
              );
            })
            .join("") +
          "</datalist>";
        var src = T.src[k] || (c.length ? "" : "não achado na ENG-SI — digite");
        return (
          "<label>" +
          esc(x[1]) +
          '<input data-txv="' +
          k +
          '" list="r4TxDl_' +
          k +
          '" value="' +
          esc(T.v[k]) +
          '"' +
          (T.src[k] === "editado" ? ' class="chg"' : "") +
          ' placeholder="' +
          (k === "vlan" ? "ex.: 3349" : "0.0.0.0") +
          '">' +
          '<small class="' +
          (/calculado|não achado/.test(src) ? "calc" : "") +
          '">' +
          esc(src) +
          (c.length > 1 ? " · " + c.length + " opções na lista" : "") +
          "</small></label>"
        );
      }).join("") +
      "</div>" +
      dl;
    // c) leitura
    var Rt = readAll(S.txRead);
    $("r4TxReadSt").innerHTML =
      (S.txReadAt ? "leitura de " + esc(S.txReadAt) + "<br>" : "") +
      TX_READ.map(function (c) {
        var k = ckey(c),
          e = Rt[k] || T.R[k];
        return chip(e ? (e.rows.length ? "ok" : "wa") : "er", k.replace(/^LST /, "") + (e ? " " + e.rows.length : " —"));
      }).join(" ");
    // DEVIP do site
    var V = T.v;
    if (!T.dev.length) $("r4TxDev").innerHTML = "";
    else {
      var opts =
        '<datalist id="r4TxLabDl">' +
        TX_LABELS.map(function (l) {
          return '<option value="' + esc(l) + '">';
        }).join("") +
        "</datalist>";
      $("r4TxDev").innerHTML =
        '<h3 class="u-fs-14 u-m-0-0-6">IPs do site hoje (LST DEVIP)' +
        (T.lab.length ? " · " + chip("wa", T.lab.length + " sem USER LABEL") : "") +
        "</h3>" +
        '<div class="tw"><table class="r4t"><thead><tr><th>SN</th><th>Porta</th><th>IP / máscara</th><th>USER LABEL</th><th>Sugestão (confirme para entrar no script)</th></tr></thead><tbody>' +
        T.dev
          .map(function (d) {
            var lb = T.lab.filter(function (x) {
                return x.d === d;
              })[0],
              ref = T.ref === d;
            var sug = !lb
              ? ""
              : !lb.ok
                ? '<span class="muted">placa/porta sem código MML conhecido — ajuste à mão</span>'
                : '<input class="lab" list="r4TxLabDl" data-lab="' +
                  esc(d.ip) +
                  '" value="' +
                  esc(lb.txt) +
                  '" placeholder="escolha o texto"> <label class="u-fs-12 u-fw-600"><input type="checkbox" data-labon="' +
                  esc(d.ip) +
                  '"' +
                  (lb.on ? " checked" : "") +
                  (lb.txt ? "" : " disabled") +
                  "> confirmo</label>" +
                  '<div class="muted u-fs-11">' +
                  esc(lb.why) +
                  "</div>";
            return (
              '<tr class="' +
              (/vivo/i.test(d.label) || d.ip === V.infra || d.ip === V.s1x2 ? "vivo" : "") +
              '"><td class="mono">' +
              esc(d.sn) +
              "</td><td>" +
              esc(d.pt + " " + d.pn) +
              (ref ? " " + chip("in", "ref. ETH") : "") +
              '</td><td class="mono">' +
              esc(d.ip + " / " + d.mask) +
              "</td><td>" +
              (d.label ? esc(d.label) : chip("wa", "vazio")) +
              "</td><td>" +
              sug +
              "</td></tr>"
            );
          })
          .join("") +
        "</tbody></table></div>" +
        opts;
    }
    // parâmetros
    $("r4TxPar").innerHTML =
      '<div class="r4-par">' +
      TX_PAR.map(function (x) {
        var k = x[0],
          chg = p[k] != null && String(p[k]).trim() !== "" && String(p[k]).trim() !== T.def[k];
        return (
          "<label>" +
          esc(x[1]) +
          '<input data-txp="' +
          k +
          '" value="' +
          esc(T.p[k]) +
          '"' +
          (chg ? ' class="chg" title="editado (calculado: ' + esc(T.def[k]) + ')"' : "") +
          "></label>"
        );
      }).join("") +
      "</div>";
    // pendências
    $("r4TxMsg").innerHTML =
      (T.hasRead
        ? '<div class="r4-msg ' +
          (T.done ? "ok" : "in") +
          '" style="margin-top:8px">' +
          (T.done
            ? '<b class="big">✅ TX VIVO já configurada</b> — conferido com a ENG-SI/roteiro; o script fica só com os PINGs.<br>'
            : "<b>Conferência do site:</b> ") +
          T.chk
            .map(function (x) {
              return chip(x[1] ? "ok" : "", (x[1] ? "✓ " : "a criar · ") + x[0]);
            })
            .join(" ") +
          "</div>"
        : "") +
      (T.block.length
        ? '<div class="r4-msg er"><b>Antes de gerar a configuração:</b><ul>' +
          T.block
            .map(function (x) {
              return "<li>" + esc(x) + "</li>";
            })
            .join("") +
          "</ul></div>"
        : T.hasRead && !T.done
          ? '<div class="r4-msg ok">Conferências OK — o script não repete nada que já existe no site.</div>'
          : "") +
      (T.warn.length
        ? '<div class="r4-msg wa"><b>Atenção</b><ul>' +
          T.warn
            .map(function (x) {
              return "<li>" + esc(x) + "</li>";
            })
            .join("") +
          "</ul></div>"
        : "");
    // PINGs
    $("r4TxPing").innerHTML = T.pings.length
      ? '<h3 class="u-fs-14 u-m-0-0-6">Testes de PING (origem ' +
        esc(V.s1x2 || "S1/X2 VIVO") +
        ")</h3>" +
        '<div class="tw"><table class="r4t"><thead><tr><th>Destino</th><th>IP</th><th>Resultado</th><th>Detalhe</th><th>Quando</th></tr></thead><tbody>' +
        T.pings
          .map(function (x) {
            var r = T.res[x.ip];
            return (
              "<tr><td><b>" +
              esc(x.nm) +
              '</b></td><td class="mono">' +
              esc(x.ip) +
              "</td><td>" +
              (r ? chip(r.ok ? "ok" : "er", r.ok ? "OK" : "NOK") : chip("", "não testado")) +
              '</td><td class="u-fs-12">' +
              esc(r ? r.msg : "") +
              '</td><td class="u-fs-12">' +
              esc(r ? r.at : "") +
              "</td></tr>"
            );
          })
          .join("") +
        "</tbody></table></div>" +
        (Object.keys(T.res).length
          ? '<div class="row"><button class="ghost" type="button" id="r4TxPingClr">Limpar resultados de PING</button></div>'
          : "")
      : "";
    // botão "só PING" (ao lado do Executar no site do script TX): roda só os PINGs, sem configurar nada
    var pv = !!(S.site && T.pings.length && ipOk(V.s1x2) && T.p && T.p.sn),
      po = pv && txPingOnlyOk(T);
    $("r4TxPingOut").value = pv ? txPingScript(T) : "";
    var pb = $("mx-r4TxPingOut");
    if (pb) {
      pb.disabled = !pv;
      pb.title = pv
        ? "Roda só os PINGs com o core VIVO, um por vez (origem " + V.s1x2 + "), sem configurar nada"
        : "Escolha o site e carregue a ENG-SI VIVO (S1/X2) para testar os PINGs";
    }
    $("r4TxPingOnlySt").textContent = !pv
      ? ""
      : po
        ? "✅ TX VIVO já configurada — use “Testar só os PINGs” (" + T.pings.length + " PING(s))."
        : !T.hasRead
          ? "Testar só os PINGs: sem leitura TX ainda — rode “Ler TX do MAE” para eu conferir o que já existe."
          : !T.skip || !T.skip.s1x2
            ? "Testar só os PINGs: o IP S1/X2 VIVO " + V.s1x2 + " ainda não está no site — o PING vai falhar até configurar o TX."
            : T.routes.some(function (o) {
                  return !o.skip;
                })
              ? "Testar só os PINGs: ainda falta criar " +
                T.routes.filter(function (o) {
                  return !o.skip;
                }).length +
                " rota(s) VIVO — os PINGs para esses destinos devem falhar."
              : "";
    if ($("r4TxPingClr"))
      $("r4TxPingClr").addEventListener("click", function () {
        lsSet(LS_TXPING + core(S.site), {});
        render();
      });
    // script
    var txt = S.site ? txScript(T) : "// Informe o site na seção 2 (ou carregue na Entrada).";
    S.txAuto = txt;
    if (!S.txDirty) $("r4TxOut").value = txt;
    $("r4TxOutSt").textContent = S.txDirty ? "script editado à mão — Regerar para atualizar" : "";
  }
  // eventos da etapa 0 (delegados: o conteúdo é redesenhado a cada render)
  $("r4TxCard").addEventListener("change", function (e) {
    var el = e.target,
      p = txP(),
      k;
    if ((k = el.getAttribute("data-txv"))) {
      p[k] = el.value.trim();
      if (!p[k]) delete p[k];
    } else if ((k = el.getAttribute("data-txp"))) {
      p[k] = el.value.trim();
      if (!p[k]) delete p[k];
    } else if ((k = el.getAttribute("data-lab"))) {
      p.lab = p.lab || {};
      var o = p.lab[k] || (p.lab[k] = {});
      o.t = el.value.trim();
      if (!o.t) o.on = false;
    } else if ((k = el.getAttribute("data-labon"))) {
      p.lab = p.lab || {};
      var o2 = p.lab[k] || (p.lab[k] = {});
      o2.on = el.checked;
      if (o2.t == null) {
        var lb = M.tx.lab.filter(function (x) {
          return x.d.ip === k;
        })[0];
        o2.t = lb ? lb.txt : "";
      }
    } else if (el.id === "r4TxGrp") {
      if (el.value === "") delete p.grp;
      else p.grp = el.value;
    } else return;
    txSave();
    S.txDirty = false;
    render();
  });
  $("r4TxOut").addEventListener("input", function () {
    S.txDirty = this.value !== S.txAuto;
    $("r4TxOutSt").textContent = S.txDirty ? "script editado à mão — Regerar para atualizar" : "";
  });
  $("r4TxRegen").addEventListener("click", function () {
    S.txDirty = false;
    render();
  });
  $("r4TxCopy").addEventListener("click", function () {
    copyText($("r4TxOut").value, this);
  });
  $("r4TxDl").addEventListener("click", function () {
    var a = document.createElement("a"),
      b = new Blob([$("r4TxOut").value.replace(/\n/g, "\r\n")], { type: "text/plain" });
    a.href = URL.createObjectURL(b);
    a.download = "TX_VIVO_" + (S.site || "site") + ".txt";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 3000);
  });
  // leitura guardada → histórico do site (se for o site aberto na Entrada)
  function toHist(id) {
    if (window.TB_MANUAL) window.TB_MANUAL.aux(id, S.site);
  }
  // coleta aberta do histórico: relê as leituras que vieram nela
  window.addEventListener("tb:site-open", function (e) {
    if (S.site && core(e.detail.ne) === core(S.site)) setSite(S.site);
  });
  function saveTxRead() {
    if (S.site) lsSet(LS_TXR + core(S.site), { t: S.txRead, at: S.txReadAt });
    if (S.site) toHist("r4Tx");
  }
  // recupera a leitura TX salva deste site
  function loadTxRead() {
    var st = lsGet(LS_TXR + core(S.site), null);
    S.txRead = st ? st.t : "";
    S.txReadAt = st ? st.at : "";
    $("r4TxRead").value = S.txRead;
    S.txDirty = false;
  }
  $("r4TxReadGo").addEventListener("click", function () {
    S.txRead = $("r4TxRead").value;
    S.txReadAt = now();
    saveTxRead();
    S.txDirty = false;
    render();
  });
  $("r4TxReadClr").addEventListener("click", function () {
    $("r4TxRead").value = "";
    S.txRead = "";
    S.txReadAt = "";
    saveTxRead();
    render();
  });
  $("r4TxEngGo").addEventListener("click", function () {
    var p = txP();
    p.engTxt = $("r4TxEngTxt").value;
    txSave();
    render();
  });
  $("r4TxEngClr").addEventListener("click", function () {
    var p = txP();
    delete p.engTxt;
    $("r4TxEngTxt").value = "";
    txSave();
    render();
  });
  // lê o arquivo escolhido num <input type=file> e passa o conteúdo para fn (mostra erro no status)
  function readFile(inp, fn, stEl) {
    var f = inp.files[0];
    if (!f) return;
    $(stEl).innerHTML = chip("in", "lendo…") + " " + esc(f.name);
    f.arrayBuffer()
      .then(function (ab) {
        return fn(ab, f.name);
      })
      .catch(function (e) {
        $(stEl).innerHTML = chip("er", "erro") + " " + esc(e.message);
      })
      .then(function () {
        inp.value = "";
      });
  }
  // nome "oficial" do site: o da planilha de Core (SR-...), senão o da ENG-SI
  function canonSite(v) {
    var k = core(v),
      hit = "";
    TXGW.g.forEach(function (G) {
      (G.s || []).forEach(function (x) {
        if (!hit && core(x[0]) === k) hit = x[0];
      });
    });
    return hit || v;
  }
  // ENG-SI carregada: guarda no IndexedDB e escolhe o site se a planilha só tiver um
  function engLoaded(ab, n) {
    ENG = parseEngBook(ab, n);
    idbSet("engsi", ENG).catch(function () {});
    var E = engCands(ENG.sheets, S.site);
    if (E.sites.length === 1 && !S.site)
      setSite(canonSite(E.sites[0])); // sem site escolhido: usa o da ENG-SI
    else render();
  }
  $("r4TxEngFile").addEventListener("change", function () {
    readFile(this, engLoaded, "r4TxEngSt");
  });
  // banco ENG-SI (aba 15): IPs já lidos de todas as ENG-SI. Arquivo arrastado aqui para o mesmo site tem prioridade.
  function engFromDb(auto, quiet) {
    if (!window.ENGSI || !S.site) {
      if (!auto) $("r4TxEngSt").innerHTML = chip("wa", S.site ? "banco ENG-SI não carregado (abra a aba 15)" : "escolha o site primeiro");
      return false;
    }
    var e = window.ENGSI.asEngBook(S.site);
    if (!e) {
      if (!auto) $("r4TxEngSt").innerHTML = chip("wa", esc(S.site) + " não está no banco ENG-SI (aba 15)");
      return false;
    }
    ENG = e;
    idbSet("engsi", ENG).catch(function () {});
    if (!quiet) render();
    return true;
  }
  function engAuto(quiet) {
    if (!S.site || !window.ENGSI) return false;
    if (ENG && !ENG.fromDb && engCands(ENG.sheets, S.site).siteSeen) return false; // ENG-SI do próprio site carregada à mão
    return engFromDb(true, quiet);
  }
  $("r4TxEngDb").addEventListener("click", function () {
    engFromDb(false);
  });
  window.addEventListener("engsi:db", function () {
    if (engAuto(true)) render();
  });
  // arrastar arquivo: área → entrega ao <input type=file> e dispara o mesmo "change" do clique
  function dropArea(el, fn) {
    ["dragenter", "dragover"].forEach(function (t) {
      el.addEventListener(t, function (e) {
        e.preventDefault();
        e.stopPropagation();
        el.classList.add("over");
      });
    });
    el.addEventListener("dragleave", function (e) {
      if (!el.contains(e.relatedTarget)) el.classList.remove("over");
    });
    el.addEventListener("drop", function (e) {
      e.preventDefault();
      e.stopPropagation();
      el.classList.remove("over");
      var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) fn(f, e.dataTransfer.files);
    });
  }
  // soltar arquivo na área = escolher no <input type=file>
  function dropToInput(areaId, inputId) {
    dropArea($(areaId), function (f, files) {
      var inp = $(inputId);
      try {
        inp.files = files;
      } catch (er) {
        return;
      }
      inp.dispatchEvent(new Event("change"));
    });
  }
  dropToInput("r4TxGwDrop", "r4TxGwFile");
  dropToInput("r4MouDrop", "r4MouFile");
  // caixas de resposta: arrastar o .txt do log preenche e já processa
  [
    ["r4TxRead", "r4TxReadGo", "r4TxReadSt"],
    ["r4Read", "r4ReadGo", "r4ReadSt"]
  ].forEach(function (x) {
    dropArea($(x[0]), function (f) {
      if (/\.(xlsx?|xlsb|xlsm|zip|pdf|docx?)$/i.test(f.name)) {
        $(x[2]).innerHTML = chip("er", "arquivo") + " aqui vai o texto das respostas (.txt/.log) — " + esc(f.name);
        return;
      }
      f.text()
        .then(function (t) {
          $(x[0]).value = t;
          $(x[1]).click();
          $(x[2]).insertAdjacentHTML("afterbegin", chip("ok", "lido") + " " + esc(f.name) + " · ");
        })
        .catch(function (er) {
          $(x[2]).innerHTML = chip("er", "erro") + " " + esc(er.message);
        });
    });
  });
  // arquivo solto fora das áreas: não deixa o navegador abrir o arquivo no lugar da ferramenta
  ["dragover", "drop"].forEach(function (t) {
    pane.addEventListener(t, function (e) {
      if (e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], "Files") >= 0) e.preventDefault();
    });
  });
  var drop = $("r4TxDrop");
  ["dragenter", "dragover"].forEach(function (t) {
    drop.addEventListener(t, function (e) {
      e.preventDefault();
      drop.classList.add("over");
    });
  });
  ["dragleave", "drop"].forEach(function (t) {
    drop.addEventListener(t, function (e) {
      e.preventDefault();
      drop.classList.remove("over");
    });
  });
  drop.addEventListener("drop", function (e) {
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!f) return;
    $("r4TxEngSt").innerHTML = chip("in", "lendo…") + " " + esc(f.name);
    f.arrayBuffer()
      .then(function (ab) {
        engLoaded(ab, f.name);
      })
      .catch(function (er) {
        $("r4TxEngSt").innerHTML = chip("er", "erro") + " " + esc(er.message);
      });
  });
  function txPickSite() {
    var v = $("r4TxSite").value.trim();
    if (v) setSite(v);
  }
  $("r4TxSiteGo").addEventListener("click", txPickSite);
  $("r4TxSite").addEventListener("keydown", function (e) {
    if (e.key === "Enter") txPickSite();
  });
  $("r4TxSite").addEventListener("input", function () {
    var v = this.value.trim().toUpperCase(),
      opts = $("r4TxSiteDl").options;
    for (var i = 0; i < opts.length; i++)
      if (opts[i].value.toUpperCase() === v) {
        setSite(v);
        return;
      }
  });
  $("r4TxSiteEnt").addEventListener("click", function () {
    var n = loadedSite();
    if (n) setSite(n);
    else $("r4TxGwSt").insertAdjacentHTML("afterbegin", chip("wa", "nenhum site carregado na Entrada") + " ");
  });
  $("r4TxGwFile").addEventListener("change", function () {
    readFile(
      this,
      function (ab, n) {
        TXGW = parseGwBook(ab, n);
        lsSet(LS_TXGW, TXGW);
        render();
      },
      "r4TxGwSt"
    );
  });
  $("r4TxGwDef").addEventListener("click", function () {
    TXGW = TX_GW_DEF;
    try {
      localStorage.removeItem(LS_TXGW);
    } catch (e) {}
    render();
  });
  $("r4TxReadMae").addEventListener("click", async function () {
    var btn = this,
      st = $("r4TxReadSt"),
      ne = S.site || loadedSite();
    if (!ne) {
      st.textContent = "Informe o site.";
      return;
    }
    if (!window.MAE) {
      st.textContent = "Painel do MAE não carregado.";
      return;
    }
    var s = window.MAE.state();
    if (!s.online || !s.logged) {
      st.textContent = "Conecte no MAE (aba Entrada → Executar no MAE).";
      return;
    }
    if (s.busy) {
      st.textContent = window.MAE.busyText();
      return;
    }
    btn.disabled = true;
    window.MAE.setBusy(true, "a leitura TX (aba RanSharing)");
    st.textContent = "lendo " + ne + " (" + TX_READ.length + " comandos)…";
    try {
      var r = await call("/run", { ne: ne, cmds: TX_READ });
      if (r.status !== 200 || !Array.isArray(r.j)) throw new Error((r.j && (r.j.message || r.j.error)) || "erro HTTP " + r.status);
      if (r.j[0] && /^REG NE/i.test(r.j[0].cmd || "") && !r.j[0].ok) throw new Error("REG NE falhou para " + ne);
      var txt = r.j
        .filter(function (y) {
          return !/^(REG|UNREG) NE/i.test(y.cmd || "");
        })
        .map(function (y) {
          return "%%/*0*/" + (y.cmd || "") + "%%\n" + (y.resp || "");
        })
        .join("\n");
      if (core(ne) !== core(S.site)) setSite(ne, true);
      $("r4TxRead").value = txt;
      S.txRead = txt;
      S.txReadAt = now();
      saveTxRead();
      S.txDirty = false;
      render();
    } catch (e) {
      st.textContent = "✖ " + e.message;
    } finally {
      await call("/unreg", {}).catch(function () {});
      window.MAE.setBusy(false);
      btn.disabled = false;
    }
  });
  // resultado de cada PING executado pelo "Executar no site" (mae_exec.js)
  window.addEventListener("mae:ping", function (e) {
    var x = e.detail || {};
    if (!x.ne || !x.ip) return;
    var k = LS_TXPING + core(x.ne),
      o = lsGet(k, {});
    o[x.ip] = { ok: !!x.ok, msg: x.msg || "", at: now() };
    lsSet(k, o);
    if (core(x.ne) === core(S.site)) render();
  });

  var PAR = [
    ["mme1", "IP MME 1 VIVO (SIGIP1V4)"],
    ["mme2", "IP MME 2 VIVO (SIGIP1V4)"],
    ["peer1", "SCTPPEER ID MME 1"],
    ["peer2", "SCTPPEER ID MME 2"],
    ["epgS1", "EPGROUP S1_VIVO"],
    ["epgX2", "EPGROUP x2_VIVO"],
    ["sctpS1", "SCTPHOST do S1 VIVO"],
    ["sctpX2", "SCTPHOST do X2"],
    ["upS1", "UPHOST do S1"],
    ["upX2", "UPHOST do X2"],
    ["s1Id", "S1 ID VIVO"],
    ["x2Id", "X2 ID VIVO"],
    ["aid", "APP do eNodeB (RST APP AID)"],
    ["wait", "1ª espera após RST APP (s)"]
  ];
  // campos editáveis do RAN Sharing (MME, TAC, eNodeB ID, CN operator…) com o valor da planilha/site
  function renderPar() {
    var u = U();
    $("r4Par").innerHTML =
      (M.mmeDefault
        ? '<div class="r4-msg wa">IPs do MME VIVO: usando o exemplo do roteiro (10.69.210.140 / 10.69.7.140). Escolha o grupo na etapa 0 (a) ou troque aqui — ficam salvos para a UF ' +
          esc(M.uf || "?") +
          ".</div>"
        : M.mmeFrom
          ? '<div class="r4-msg ok u-fs-12_5">MME VIVO: ' + esc(M.mmeFrom) + "</div>"
          : "") +
      '<div class="r4-par">' +
      PAR.map(function (x) {
        var k = x[0],
          chg = u.p[k] != null && String(u.p[k]).trim() !== "" && String(u.p[k]).trim() !== M.def[k];
        return (
          "<label>" +
          esc(x[1]) +
          '<input data-par="' +
          k +
          '" value="' +
          esc(M.p[k]) +
          '"' +
          (chg ? ' class="chg" title="valor editado (calculado: ' + esc(M.def[k]) + ')"' : "") +
          "></label>"
        );
      }).join("") +
      "</div>" +
      '<p class="muted u-fs-12 u-m-6-0-0">SCTPHOST/UPHOST: os da VIVO da etapa 0 (S1 ' +
      esc(M.tx.p.hS1) +
      " · X2 " +
      esc(M.tx.p.hX2) +
      " · UP " +
      esc(M.tx.p.up) +
      "). SCTPPEER 1500/2300: se já existirem com o IP do MME VIVO, são reaproveitados" +
      (M.ex && (M.ex.peer1 || M.ex.peer2 || M.ex.epgS1)
        ? " " +
          chip(
            "ok",
            "já existe: " +
              [
                M.ex.epgS1 && "EPGROUP " + M.p.epgS1,
                M.ex.epgX2 && "EPGROUP " + M.p.epgX2,
                M.ex.peer1 && "PEER " + M.p.peer1,
                M.ex.peer2 && "PEER " + M.p.peer2
              ]
                .filter(Boolean)
                .join(" · ")
          )
        : "") +
      ". IDs novos só pulam se já estiverem em uso.</p>";
    $("r4Par")
      .querySelectorAll("[data-par]")
      .forEach(function (el) {
        el.addEventListener("change", function () {
          var k = this.getAttribute("data-par"),
            v = this.value.trim();
          U().p[k] = v;
          if ((k === "mme1" || k === "mme2") && ipOk(v)) {
            var st = mmeStore(),
              key = M.uf || "_",
              e = st[key] || {};
            e[k === "mme1" ? "ip1" : "ip2"] = v;
            st[key] = e;
            lsSet(LS_MME, st);
          }
          render();
        });
      });
  }

  // quais blocos entram no script (CFM CB, RAN Sharing, frequência, nomes, novas células)
  function renderBlk() {
    var b = M.blk;
    var items = [
      ["cfm", "CFM CB (ponto de rollback)"],
      ["rs", "RAN Sharing" + (M.rsDone ? " (já feito?)" : "")],
      ["freq", "Frequência / banda"],
      ["name", "Nomes das células"],
      ["newc", "Novas células"]
    ];
    $("r4Blk").innerHTML = items
      .map(function (x) {
        return '<label><input type="checkbox" data-blk="' + x[0] + '"' + (b[x[0]] ? " checked" : "") + "> " + esc(x[1]) + "</label>";
      })
      .join("");
    $("r4Blk")
      .querySelectorAll("[data-blk]")
      .forEach(function (el) {
        el.addEventListener("change", function () {
          U().blk[this.getAttribute("data-blk")] = this.checked;
          render();
        });
      });
  }

  // gera o script da seção 7 na caixa (se não foi editado à mão) e o contador de comandos
  function out() {
    var txt = S.site ? script(M) : "// Informe o site na seção 2.";
    S.auto = txt;
    if (!S.dirty) $("rs4Out").value = txt;
    $("r4OutSt").textContent = S.dirty ? "script editado à mão — Regerar para atualizar" : "";
    var n = txt.split("\n").filter(function (l) {
      l = l.trim();
      return l && !/^\/\//.test(l);
    }).length;
    $("r4Warn").innerHTML =
      (M && M.blk.rs && M.block.length
        ? '<div class="r4-msg er"><b>RAN Sharing bloqueado:</b><ul>' +
          M.block
            .map(function (x) {
              return "<li>" + esc(x) + "</li>";
            })
            .join("") +
          "</ul></div>"
        : "") +
      '<div class="muted u-fs-12_5">' +
      n +
      " linha(s) de comando.</div>";
  }
  $("rs4Out").addEventListener("input", function () {
    S.dirty = this.value !== S.auto;
    $("r4OutSt").textContent = S.dirty ? "script editado à mão — Regerar para atualizar" : "";
  });
  $("r4Regen").addEventListener("click", function () {
    S.dirty = false;
    render();
  });
  $("rs4Copy").addEventListener("click", function () {
    copyText($("rs4Out").value, this);
  });
  $("r4Dl").addEventListener("click", function () {
    var a = document.createElement("a"),
      b = new Blob([$("rs4Out").value.replace(/\n/g, "\r\n")], { type: "text/plain" });
    a.href = URL.createObjectURL(b);
    a.download = "RS_4G_" + (S.site || "site") + ".txt";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 3000);
  });

  // ---------------------------------------------------------------- site / leitura
  function setSite(n, keepRead) {
    n = String(n || "")
      .trim()
      .toUpperCase();
    if (core(n) !== core(S.site)) {
      S.dirty = false;
    }
    S.site = n;
    $("r4Site").value = n;
    if (!keepRead) {
      var st = lsGet(LS_READ + core(n), null);
      S.readText = st ? st.t : "";
      S.readAt = st ? st.at : "";
      $("r4Read").value = S.readText;
      $("r4ReadSt").textContent = st ? "leitura salva de " + st.at : "";
      loadTxRead();
      rncLoad();
    }
    $("r4TxEngTxt").value = txP().engTxt || "";
    $("r4SiteSt").innerHTML = "";
    drawList();
    engAuto(true);
    render();
  }
  function saveRead() {
    if (S.site) lsSet(LS_READ + core(S.site), { t: S.readText, at: S.readAt });
    if (S.site) toHist("r4Read");
  }
  $("r4Find").addEventListener("click", function () {
    setSite($("r4Site").value);
  });
  $("r4Site").addEventListener("keydown", function (e) {
    if (e.key === "Enter") setSite(this.value);
  });
  var lt;
  $("r4Site").addEventListener("input", function () {
    var v = this.value;
    clearTimeout(lt);
    if (
      SITES.some(function (e) {
        return e.name === v.trim().toUpperCase();
      })
    ) {
      setSite(v);
      return;
    } // escolhido na sugestão
    lt = setTimeout(drawList, 200);
  });
  $("r4SiteList").addEventListener("change", function () {
    if (this.value) setSite(this.value);
  });
  $("r4UseLoaded").addEventListener("click", function () {
    var n = loadedSite();
    if (n) setSite(n);
    else $("r4SiteSt").innerHTML = chip("wa", "nenhum site carregado na Entrada");
  });
  $("r4ReadGo").addEventListener("click", function () {
    S.readText = $("r4Read").value;
    S.readAt = now();
    saveRead();
    $("r4ReadSt").textContent = "processado " + S.readAt;
    render();
  });
  $("r4ReadClr").addEventListener("click", function () {
    $("r4Read").value = "";
    S.readText = "";
    S.readAt = "";
    saveRead();
    $("r4ReadSt").textContent = "";
    render();
  });

  // chama o helper local direto (POST JSON) e devolve {status, j}
  function call(path, body) {
    return fetch(HELPER + path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).then(
      function (r) {
        return r.json().then(
          function (j) {
            return { status: r.status, j: j };
          },
          function () {
            return { status: r.status, j: { error: "resposta inválida do helper" } };
          }
        );
      },
      function () {
        throw new Error("helper offline — abra a aba Entrada e inicie o helper");
      }
    );
  }
  $("r4ReadMae").addEventListener("click", async function () {
    var btn = this,
      st = $("r4ReadSt"),
      ne = S.site || loadedSite();
    if (!ne) {
      st.textContent = "Informe o site.";
      return;
    }
    if (!window.MAE) {
      st.textContent = "Painel do MAE não carregado.";
      return;
    }
    var s = window.MAE.state();
    if (!s.online || !s.logged) {
      st.textContent = "Conecte no MAE (aba Entrada → Executar no MAE).";
      return;
    }
    if (s.busy) {
      st.textContent = window.MAE.busyText();
      return;
    }
    btn.disabled = true;
    // 1) não roda a Entrada de novo: usa os dados que já estão nela (células, setores, RRUs)
    var ent = loadedSite(),
      entMsg =
        ent && core(ent) === core(ne)
          ? "dados da Entrada (" + ent + ") importados · "
          : "⚠ a Entrada está " + (ent ? "com " + ent : "vazia") + " — carregue " + ne + " na Entrada para ter células/RRUs · ";
    // 2) só os comandos do RS (bloco 3)
    st.textContent = entMsg + "lendo " + ne + " (" + READ_CMDS.length + " comandos RS)…";
    window.MAE.setBusy(true, "a leitura RS (aba RanSharing)");
    try {
      var r = await call("/run", { ne: ne, cmds: READ_CMDS });
      if (r.status !== 200 || !Array.isArray(r.j)) throw new Error((r.j && (r.j.message || r.j.error)) || "erro HTTP " + r.status);
      if (r.j[0] && /^REG NE/i.test(r.j[0].cmd || "") && !r.j[0].ok) throw new Error("REG NE falhou para " + ne);
      var txt = r.j
        .filter(function (y) {
          return !/^(REG|UNREG) NE/i.test(y.cmd || "");
        })
        .map(function (y) {
          return "%%/*0*/" + (y.cmd || "") + "%%\n" + (y.resp || "");
        })
        .join("\n");
      $("r4Read").value = txt;
      S.readText = txt;
      S.readAt = now();
      saveRead();
      if (core(ne) !== core(S.site)) S.site = ne.toUpperCase();
      st.textContent = entMsg + "RS lido do MAE " + S.readAt;
      drawList();
      render();
    } catch (e) {
      st.textContent = entMsg + "✖ " + e.message;
    } finally {
      await call("/unreg", {}).catch(function () {});
      window.MAE.setBusy(false);
      btn.disabled = false;
    }
  });

  // ================================================================ BLOCO 9 — RNC (RAN Sharing 3G)
  var LS_RNC = "rs4g.rnc.";
  S.rnc = { t: "", at: "", dirty: false, auto: "" };
  function rncP() {
    var u = U();
    return u.rnc || (u.rnc = lsGet(LS_RNC + "p." + core(S.site), {}));
  }
  function rncSaveP() {
    if (S.site) lsSet(LS_RNC + "p." + core(S.site), rncP());
  }
  // 3G em BBU separada: o NE do 3G (NodeB) é outro, ex.: SR-JSE33 (LTE) × NodeB própria do 3G.
  // A seção 8 lê a Entrada desse NE e o ▶ Executar roda nele; LTE (seção 7) continua no site.
  function ne3g() {
    return S.site
      ? String(rncP().ne3g || "")
          .trim()
          .toUpperCase()
      : "";
  }
  function site3g() {
    return ne3g() || S.site;
  }
  function ent3gOk() {
    var e = loadedSite();
    return !!e && !!site3g() && core(e) === core(site3g());
  }
  // recupera a leitura da RNC salva deste site
  function rncLoad() {
    var st = lsGet(LS_RNC + core(S.site), null);
    S.rnc.t = st ? st.t : "";
    S.rnc.at = st ? st.at : "";
    S.rnc.dirty = false;
    if ($("r4RncRead")) $("r4RncRead").value = S.rnc.t;
  }
  function rncSave() {
    if (S.site) lsSet(LS_RNC + core(S.site), { t: S.rnc.t, at: S.rnc.at });
    if (S.site) toHist("r4Rnc");
  }
  // número decimal de um valor da RNC ("H'1A2B" hexa ou "Nome(12)")
  function decOf(v) {
    v = sv(v);
    var m = /\((\d+)\)\s*$/.exec(v);
    if (m) return m[1];
    m = /^H'([0-9A-F]+)$/i.exec(v);
    return m ? String(parseInt(m[1], 16)) : v;
  }
  function mncOf(plmn) {
    var m = /^\s*\d{3}-(\d{2,3})/.exec(plmn || "");
    return m ? m[1] : "";
  }
  // ---------- células 3G novas (seção 8 site · seção 9A RNC) — comandos em js/umts_new.js
  var NC_PAR = [
    ["sec", "SECTOREQMID"],
    ["bb", "Baseband"],
    ["maxpwr", "MAXPWR"],
    ["tcell", "TCELL"]
  ];
  var NCG_PAR = [
    ["bbId", "Baseband nova (ID)"],
    ["bbSn", "Placa UBBP (SN1)"],
    ["beam0", "1º BEAMCELLGROUPID"]
  ];
  function ncW(mp) {
    var n = parseInt(mp, 10);
    return isFinite(n) && n > 0 ? (Math.round(Math.pow(10, n / 100) / 100) / 10).toString().replace(".", ",") + " W" : "";
  }
  // modelo da seção 8 (criar 3G no site): células 3G da planilha MOU 3G × site, RRU/setor, potência e bloqueios
  function ncModel(K) {
    var UN = window.UMTS_NEW,
      HW = window.PW_HW,
      R3 = MOU3 ? plan3Of(S.site).rows : [];
    var out = {
      cells: [],
      warn: [],
      block: [],
      blockSite: [],
      info: [],
      siteKnown: false,
      rncKnown: false,
      g: {},
      gDef: {},
      needBb: false,
      aau: []
    };
    if (!UN || !R3.length) return out;
    var ent = loadedSite(),
      entOk = ent3gOk(),
      PM = entOk && window.PL_TOOL && window.PL_TOOL.powerModel ? window.PL_TOOL.powerModel() : null;
    var siteU = {};
    (PM ? PM.umts : []).forEach(function (u) {
      siteU[String(u.id)] = u;
    });
    out.siteKnown = !!PM && (PM.umts.length > 0 || PM.cells.length > 0);
    var rncC = {};
    if (K && K.fromRnc) {
      K.cells.forEach(function (c) {
        rncC[c.cid] = c;
      });
      out.rncKnown = true;
    }
    var pw = {};
    (window.PW_UMTS && entOk ? window.PW_UMTS.rows(ent) : []).forEach(function (r) {
      pw[r.id] = r;
    });
    var P = rncP(),
      ed = (P.nc = P.nc || {}),
      eg = (P.ncg = P.ncg || {}),
      OFF = P.off || {};
    var bk = function (c) {
      return HW ? HW.bandKey(c.freq, c.band) : String(c.freq || "");
    };
    // baseband do 3G que já existe no site (regra: se já há 3G e a baseband está lá, usa a mesma)
    var bbU = most(
      (PM ? PM.umts : [])
        .map(function (u) {
          return u.bb[0] || "";
        })
        .filter(Boolean)
    );
    var bbD =
      most(
        (PM ? PM.umts : [])
          .map(function (u) {
            return u.dlbb || "";
          })
          .filter(Boolean)
      ) || bbU;
    // RRU / AAU atrás de um Sector Equipment (pelas células 3G e LTE que já usam esse setor)
    var allC = PM ? PM.umts.concat(PM.cells) : [];
    function rruOfSec(se) {
      var c = allC.filter(function (x) {
        return x.secs.map(String).indexOf(String(se)) >= 0 && x.rrus.length;
      })[0];
      return c ? PM.rrus[c.rrus[0]] : null;
    }
    function isAau(r) {
      return !!r && /AAU|AIRU/i.test([r.type, r.model, r.desc, r.name].join(" "));
    } // LST RRU mostra AAU como "AIRU"
    // LTE na mesma camada (banda): setores ordenados → setor 1, 2, 3…
    var lteSec = {};
    (PM ? PM.cells : [])
      .filter(function (c) {
        return c.tech === "LTE" && c.secs.length;
      })
      .forEach(function (c) {
        var b = bk(c);
        (lteSec[b] = lteSec[b] || {})[String(c.secs[0])] = lteSec[b][String(c.secs[0])] || c.id;
      });
    Object.keys(lteSec).forEach(function (b) {
      var o = lteSec[b];
      lteSec[b] = Object.keys(o)
        .sort(function (x, y) {
          return +x - +y;
        })
        .map(function (se) {
          return { se: se, cell: o[se] };
        });
    });
    var rows = R3.filter(function (r) {
      return /^\d+$/.test(r.cid) && /^\d+$/.test(r.uarfcn);
    });
    rows.forEach(function (r) {
      var inSite = !!siteU[r.cid],
        inRnc = !!rncC[r.cid];
      var isNew = PM ? !inSite : out.rncKnown ? !inRnc : /rollout/i.test(r.status);
      if (!isNew && !(out.rncKnown && !inRnc)) return;
      var b = UN.bandOfDl(r.uarfcn),
        bb = b ? b.b : "",
        sec = UN.sectorOf(r.sigla);
      // 1º: 3G já existente no mesmo setor e banda · 2º: LTE da mesma camada (banda) no mesmo setor
      var sib = rows.filter(function (x) {
        return (
          x.cid !== r.cid &&
          UN.sectorOf(x.sigla) === sec &&
          (UN.bandOfDl(x.uarfcn) || {}).b === bb &&
          (siteU[x.cid] || (!PM && !/rollout/i.test(x.status)))
        );
      })[0];
      var su = sib ? siteU[sib.cid] : null,
        se = "",
        src = "";
      if (su && su.secs.length) {
        se = String(su.secs[0]);
        src = "3G " + sib.cid;
      } else if (lteSec[bb] && lteSec[bb][sec - 1]) {
        se = lteSec[bb][sec - 1].se;
        src = "LTE " + bb + " (cél. " + lteSec[bb][sec - 1].cell + ")";
      }
      var e = ed[r.cid] || {},
        d = { sec: se, bb: bbU || "", maxpwr: "", tcell: UN.TCELL[sec] || "CHIP0" };
      var c = {
        cid: r.cid,
        name: r.sigla,
        nodeb: r.nodeb,
        dl: r.uarfcn,
        ul: UN.ulOf(r.uarfcn),
        band: bb || "?",
        sector: sec,
        psc: r.psc,
        lac: r.lac,
        rac: r.rac,
        status: r.status,
        src: src,
        sib: sib ? sib.cid : "",
        newSite: PM ? !inSite : isNew,
        newRnc: out.rncKnown ? !inRnc : isNew,
        def: d,
        v: {},
        edited: {}
      };
      NC_PAR.forEach(function (x) {
        var k = x[0];
        c.edited[k] = e[k] != null && String(e[k]).trim() !== "";
        c.v[k] = c.edited[k] ? String(e[k]).trim() : d[k];
      });
      var ru = /^\d+$/.test(c.v.sec) ? rruOfSec(c.v.sec) : null;
      c.rru = ru;
      c.aau = isAau(ru);
      var pr = sib && pw[sib.cid];
      d.maxpwr =
        pr && pr.fin != null
          ? String(pr.fin)
          : su && parseInt(su.locMp, 10) && +su.locMp !== 65535
            ? String(parseInt(su.locMp, 10))
            : c.aau
              ? "460"
              : "430";
      if (!c.edited.maxpwr) c.v.maxpwr = d.maxpwr;
      c.vam = "FALSE";
      c.sec = c.v.sec;
      c.maxpwr = c.v.maxpwr;
      c.tcell = c.v.tcell;
      c.bbUl = c.v.bb;
      c.bbDl = c.v.bb === bbU ? bbD : c.v.bb;
      c.off = !!OFF[r.cid]; // desmarcada na tabela: fica fora dos scripts
      if (c.off) {
        out.cells.push(c);
        return;
      }
      if (!b) out.block.push(c.cid + ": UARFCN " + r.uarfcn + " fora das bandas conhecidas.");
      if (c.newSite && !/^\d+$/.test(c.sec))
        out.blockSite.push(
          c.cid +
            " (" +
            c.name +
            "): sem 3G nem LTE " +
            bb +
            " no setor " +
            sec +
            " para sugerir o Sector Equipment — preencha SECTOREQMID."
        );
      if (!/^\d+$/.test(c.lac) || !/^\d+$/.test(c.rac) || !/^\d+$/.test(c.psc))
        out.block.push(c.cid + ": LAC/RAC/PSC faltando na planilha.");
      out.cells.push(c);
    });
    // baseband nova (site sem 3G) e AAU
    var ns = out.cells.filter(function (c) {
      return c.newSite && !c.off;
    });
    out.aau = ns.filter(function (c) {
      return c.aau;
    });
    out.needBb = ns.some(function (c) {
      return !c.bbUl;
    });
    var ids = (PM ? PM.bbs : [])
      .map(function (x) {
        return +x.id;
      })
      .filter(function (x) {
        return isFinite(x);
      });
    // placa para a baseband nova: a UBBP com UMTS habilitado (LST BBP "Base Band Work Standard" UMTS:YES), senão a 1ª UBBP
    var bbps = PM ? PM.bbps : [],
      bbp =
        bbps.filter(function (x) {
          return /UMTS:YES/i.test(x.std);
        })[0] ||
        bbps.filter(function (x) {
          return /UBBP/i.test(x.type + " " + x.model);
        })[0] ||
        bbps[0] ||
        null;
    if (
      out.needBb &&
      bbps.length &&
      !bbps.some(function (x) {
        return /UMTS:YES/i.test(x.std);
      })
    )
      out.warn.push(
        "Nenhuma UBBP com UMTS habilitado (LST BBP · Base Band Work Standard) — habilite o UMTS na placa escolhida antes de criar a baseband."
      );
    // AAU que já leva 3G: não precisa de MOD RRU; os BEAMCELLGROUP 0..n-1 já estão usados pelas células 3G existentes
    var u3rru = {},
      u3aau = 0;
    (PM ? PM.umts : []).forEach(function (u) {
      u.rrus.forEach(function (k) {
        u3rru[k] = 1;
      });
      if (isAau(PM.rrus[u.rrus[0]])) u3aau++;
    });
    out.aau.forEach(function (c) {
      c.rruHas3g = !!(c.rru && u3rru[c.rru.k]);
    });
    out.gDef = { bbId: String(ids.length ? Math.max.apply(null, ids) + 1 : 6), bbSn: bbp ? String(bbp.slot) : "", beam0: String(u3aau) };
    NCG_PAR.forEach(function (x) {
      var k = x[0];
      out.g[k] = eg[k] != null && String(eg[k]).trim() !== "" ? String(eg[k]).trim() : out.gDef[k];
    });
    if (out.needBb) {
      ns.forEach(function (c) {
        if (!c.bbUl) {
          c.bbUl = c.bbDl = out.g.bbId;
          c.bbNew = true;
        }
      });
      if (!/^\d+$/.test(out.g.bbSn)) out.blockSite.push("Site sem 3G: preencha a placa UBBP (SN1) da baseband nova " + out.g.bbId + ".");
      out.info.push(
        "Site sem baseband 3G: cria a BASEBANDEQM " +
          out.g.bbId +
          " (UL " +
          (out.aau.length ? "DEM_4_CHAN — AAU" : "DEM_2_CHAN") +
          " + DL) na placa do slot " +
          (out.g.bbSn || "?") +
          "."
      );
    }
    var dem4 =
      out.aau.length ||
      ns.some(function (c) {
        return (
          !c.bbNew &&
          (
            PM.bbs.filter(function (x) {
              return x.id === String(c.bbUl);
            })[0] || {}
          ).demod >= 4
        );
      });
    if (dem4)
      out.warn.push(
        "UMTS com demodulação de 4 canais (DEM_4_CHAN / AAU) conta em dobro no limite de células 2R da UBBP — confira a aba 5 (Dimensionamento BBP); pode ser preciso remanejar setores entre placas."
      );
    if (out.aau.length)
      out.info.push(
        "AAU no setor: MOD RRU RS=UL, ULOCELL com USERLABEL e BFMODE=NORMALBEAM e BEAMCELLGROUP a partir do ID " +
          out.g.beam0 +
          " (confira os já usados no LST BEAMCELLGROUP)."
      );
    if (!PM && out.cells.length)
      out.warn.push(
        "Sem a Entrada deste site (Rodada 1 + 2) não sei quais células já existem, o Sector Equipment, a baseband nem se é AAU: considerei novas as linhas com status Rollout" +
          (out.rncKnown ? " / ausentes na RNC" : "") +
          ". Carregue o site na Entrada."
      );
    return out;
  }
  // nome da AAU no padrão AAU_L1800_UL2100_SEC01 (L = só LTE, UL = UMTS+LTE, U = só UMTS)
  function aauName(ru, band3g, sector) {
    var PM = window.PL_TOOL && window.PL_TOOL.powerModel ? window.PL_TOOL.powerModel() : null,
      HW = window.PW_HW,
      lte = {};
    (PM ? PM.cells : []).forEach(function (c) {
      if (c.tech === "LTE" && c.rrus.indexOf(ru.k) >= 0) lte[HW ? HW.bandKey(c.freq, c.band) : c.freq] = 1;
    });
    var bands = Object.keys(lte);
    if (bands.indexOf(band3g) < 0) bands.push(band3g);
    bands.sort(function (a, b) {
      return +a - +b;
    });
    return (
      "AAU_" +
      bands
        .map(function (x) {
          return (x === band3g ? (lte[x] ? "UL" : "U") : "L") + x;
        })
        .join("_") +
      "_SEC" +
      (sector < 10 ? "0" : "") +
      sector
    );
  }
  // script para criar as células 3G no site (ADD ULOCELL…, UBL) — seção 8
  function ncSiteScript(N) {
    var UN = window.UMTS_NEW,
      L = [],
      cs = N.cells.filter(function (c) {
        return c.newSite && !c.off;
      });
    if (!cs.length)
      return N.cells.some(function (c) {
        return c.newSite;
      })
        ? "// Todas as células novas estão desmarcadas na tabela — nada a criar no site."
        : "// Nenhuma célula 3G nova para criar no site " +
            (site3g() || "") +
            (N.siteKnown ? "" : " (carregue o site na Entrada para conferir)") +
            ".";
    L.push(
      "// " + new Array(86).join("="),
      "// CRIAR 3G NO SITE " +
        site3g() +
        (ne3g() ? " (BBU do 3G separada de " + S.site + ")" : "") +
        " (NodeB " +
        (cs[0].nodeb || "?") +
        ") · " +
        cs.length +
        " célula(s)" +
        (N.aau.length ? " · com AAU" : "") +
        " · gerado em " +
        now() +
        " · TELEBIT RAN",
      "// " + new Array(86).join("=")
    );
    var bs = N.block.concat(N.blockSite);
    if (bs.length) {
      L.push("// ⚠ SCRIPT NÃO GERADO — resolva antes:");
      bs.forEach(function (x) {
        L.push("//   - " + x);
      });
      return L.join("\n");
    }
    L.push("LST ULOCELL:MODE=ALLLOCALCELL;");
    if (N.aau.length) L.push("LST BEAMCELLGROUP:;");
    if (N.needBb) {
      L.push("", "// baseband nova do 3G (placa slot " + N.g.bbSn + ")");
      UN.bbCmds(N.g.bbId, N.g.bbSn, N.aau.length > 0).forEach(function (x) {
        L.push(x);
      });
    }
    if (
      N.aau.some(function (c) {
        return !c.rruHas3g;
      })
    ) {
      var seen = {};
      L.push("", "// AAU passa a levar UMTS (RS=UL)");
      N.aau.forEach(function (c) {
        var r = c.rru;
        if (!r || seen[r.k] || c.rruHas3g) return;
        seen[r.k] = 1;
        L.push(UN.rruCmd({ cab: r.cab, srn: r.srn, slot: r.slot, rn: aauName(r, c.band, c.sector) }));
      });
    }
    L.push("");
    cs.forEach(function (c) {
      L.push(
        "// " +
          c.name +
          " · Cell " +
          c.cid +
          " · " +
          c.band +
          " MHz setor " +
          c.sector +
          " · DL " +
          c.dl +
          " / UL " +
          c.ul +
          " · " +
          ncW(c.maxpwr) +
          (c.src ? " · setor como " + c.src : "") +
          (c.aau ? " · AAU" : ""),
        UN.locellCmd(c)
      );
    });
    if (N.aau.length) {
      L.push("");
      var gid = +N.g.beam0 || 0;
      N.aau.forEach(function (c) {
        L.push(UN.beamCmd(gid++, c.cid));
      });
    }
    L.push("");
    cs.forEach(function (c) {
      L.push("UBL ULOCELL:ULOCELLID=" + c.cid + ";");
    });
    L.push("", "DSP ULOCELL:;");
    return L.join("\n");
  }
  // script para criar as células 3G na RNC (seção 9 A), na sequência da planilha BASELINE VIZINHOS
  function ncRncScript(N, K) {
    var UN = window.UMTS_NEW,
      cs = N.cells.filter(function (c) {
        return c.newRnc && !c.off;
      }),
      P = K.p,
      L = [];
    if (
      !cs.length &&
      N.cells.some(function (c) {
        return c.newRnc;
      })
    )
      return "// Todas as células novas estão desmarcadas — nada a criar na RNC.";
    if (!cs.length) return "// Nenhuma célula 3G nova para criar na RNC" + (N.rncKnown ? "" : " (leia a RNC para conferir)") + ".";
    var bl = N.block.slice();
    if (!/^\d+$/.test(P.nbid)) bl.push("NodeB ID desconhecido — leia a RNC (LST UNODEB) ou preencha.");
    if (!/^\d+$/.test(P.rncid)) bl.push("RNC ID (LOGICRNCID) desconhecido — vem da planilha (RNCID); preencha.");
    if (!K.to) bl.push("CN operator TIM não achado no LST UCNOPERATOR — leia a RNC.");
    if (!/^\d+$/.test(P.grp) || !/^\d+$/.test(P.cnop)) bl.push("CNOPINDEX VIVO / grupo TIM+VIVO desconhecidos — leia a RNC.");
    L.push(
      "// " + new Array(86).join("="),
      "// CRIAR 3G NA RNC " +
        (P.rnc || "?") +
        " · NodeB " +
        (P.nodeb || "?") +
        " (ID " +
        (P.nbid || "?") +
        ") · " +
        cs.length +
        " célula(s) · gerado em " +
        now(),
      "// criadas já no grupo TIM+VIVO " + (P.grp || "?") + " · posição lógica: " + (K.pos || "não lida"),
      "// " + new Array(86).join("=")
    );
    if (bl.length) {
      L.push("// ⚠ SCRIPT NÃO GERADO — resolva antes:");
      bl.forEach(function (x) {
        L.push("//   - " + x);
      });
      return L.join("\n");
    }
    var ctx = { rncId: P.rncid, nbid: P.nbid, nodeb: P.nodeb, grp: P.grp, timOp: K.to.idx, vivoOp: P.cnop, pos: K.pos || "" };
    cs.forEach(function (c) {
      L.push(
        "",
        "// ===== " + c.name + " · Cell " + c.cid + " · " + c.band + " MHz · PSC " + c.psc + " · LAC " + c.lac + " / RAC " + c.rac
      );
      UN.rncCmds(c, ctx).forEach(function (x) {
        L.push(x);
      });
    });
    L.push("", "// Conferência", 'LST UCELL:NODEBNAME="' + P.nodeb + '";');
    cs.forEach(function (c) {
      L.push("DSP UCELL:DSPT=BYCELL,CELLID=" + c.cid + ";");
    });
    return L.join("\n");
  }
  // tela da seção 8: NE 3G, tabela de células novas e os dois scripts (site e RNC)
  function renderNc(N) {
    var cs = N.cells,
      n3 = ne3g(),
      nb = (M.rnc && M.rnc.p && M.rnc.p.nodeb) || "",
      ent = loadedSite();
    if (document.activeElement !== $("r4Ne3g")) $("r4Ne3g").value = n3;
    var sep = nb && core(S.site) && core(nb).indexOf(core(S.site)) < 0 && core(S.site).indexOf(core(nb)) < 0 && core(nb) !== core(n3);
    $("r4Ne3gSt").innerHTML =
      (n3
        ? (ent3gOk()
            ? chip("ok", "Entrada com " + ent)
            : chip("wa", "carregue " + n3 + " na Entrada (Rodada 1 + 2) para ler as células 3G")) +
          " · ▶ Executar roda em " +
          esc(n3)
        : "") +
      (sep
        ? ' <span class="r4-msg wa" style="display:inline-block;padding:2px 8px;margin:0">NodeB da planilha MOU 3G: <b>' +
          esc(nb) +
          '</b> — nome diferente do site; 3G em BBU separada? <button class="ghost sm" type="button" id="r4Ne3gUse" data-v="' +
          esc(nb) +
          '">Usar ' +
          esc(nb) +
          "</button></span>"
        : "");
    $("r4NewInfo").innerHTML =
      (N.block.length + N.blockSite.length
        ? '<div class="r4-msg er"><b>Antes de gerar:</b><ul>' +
          N.block
            .concat(N.blockSite)
            .map(function (x) {
              return "<li>" + esc(x) + "</li>";
            })
            .join("") +
          "</ul></div>"
        : "") +
      (N.warn.length
        ? '<div class="r4-msg wa"><ul>' +
          N.warn
            .map(function (x) {
              return "<li>" + esc(x) + "</li>";
            })
            .join("") +
          "</ul></div>"
        : "") +
      (N.info.length
        ? '<div class="r4-msg in"><ul>' +
          N.info
            .map(function (x) {
              return "<li>" + esc(x) + "</li>";
            })
            .join("") +
          "</ul></div>"
        : "") +
      (N.needBb || N.aau.length
        ? '<div class="r4-par u-m-6-0">' +
          NCG_PAR.filter(function (x) {
            return x[0] !== "beam0" || N.aau.length;
          })
            .filter(function (x) {
              return x[0] === "beam0" || N.needBb;
            })
            .map(function (x) {
              var k = x[0],
                chg = N.g[k] !== N.gDef[k];
              return (
                "<label>" +
                esc(x[1]) +
                '<input data-ncg="' +
                k +
                '" value="' +
                esc(N.g[k]) +
                '"' +
                (chg ? ' class="chg" title="editado (calculado: ' + esc(N.gDef[k] || "—") + ')"' : "") +
                "></label>"
              );
            })
            .join("") +
          "</div>"
        : "");
    $("r4NewTbl").innerHTML = !cs.length
      ? '<p class="muted u-fs-12_5">' + (MOU3 ? "Nenhuma célula nova para este site." : "Carregue a planilha MOU 3G (seção 1).") + "</p>"
      : '<div class="tw r4-nt"><table class="r4t"><thead><tr><th title="marque as células que vão ser criadas">Criar</th><th>Célula</th><th>Cell ID</th><th>Banda · setor</th><th>DL / UL</th><th>PSC</th><th>LAC / RAC</th><th>Setor sugerido por</th><th>Site</th><th>RNC</th>' +
        NC_PAR.map(function (x) {
          return "<th>" + esc(x[1]) + "</th>";
        }).join("") +
        "</tr></thead><tbody>" +
        cs
          .map(function (c) {
            return (
              "<tr" +
              (c.off ? ' class="off"' : "") +
              '><td><input type="checkbox" data-rcoff="' +
              esc(c.cid) +
              '"' +
              (c.off ? "" : " checked") +
              ' title="criar esta célula (site, RNC A e licença no B)"></td><td>' +
              esc(c.name) +
              '</td><td class="mono">' +
              esc(c.cid) +
              "</td><td>" +
              esc(c.band) +
              " · " +
              c.sector +
              (c.aau ? " " + chip("in", "AAU") : "") +
              '</td><td class="mono">' +
              esc(c.dl + " / " + c.ul) +
              '</td><td class="mono">' +
              esc(c.psc) +
              '</td><td class="mono">' +
              esc(c.lac + " / " + c.rac) +
              "</td><td>" +
              esc(c.src || "—") +
              "</td><td>" +
              (c.newSite ? chip("in", "criar") : chip("ok", "já existe")) +
              "</td><td>" +
              (c.newRnc ? chip("in", "criar") : chip("ok", "já existe")) +
              "</td>" +
              NC_PAR.map(function (x) {
                var k = x[0],
                  v = k === "bb" && c.bbNew ? c.bbUl : c.v[k];
                return (
                  '<td class="u-ws-nowrap"><input data-nc="' +
                  esc(c.cid) +
                  '" data-k="' +
                  k +
                  '" value="' +
                  esc(v) +
                  '"' +
                  (c.edited[k]
                    ? ' class="chg" title="editado (calculado: ' + esc(c.def[k] || "—") + ')"'
                    : k === "bb" && c.bbNew
                      ? ' title="baseband nova (campo acima)"'
                      : "") +
                  ">" +
                  (k === "maxpwr" ? ' <span class="muted u-fs-11_5">' + esc(ncW(c.maxpwr)) + "</span>" : "") +
                  "</td>"
                );
              }).join("") +
              "</tr>"
            );
          })
          .join("") +
        "</tbody></table></div>";
    var t1 = ncSiteScript(N);
    S.nc.autoS = t1;
    if (!S.nc.dirtyS) $("r4NewOut").value = t1;
    $("r4NewSt").textContent = S.nc.dirtyS ? "script editado à mão — Regerar para atualizar" : "";
  }
  // modelo da seção 9 (RNC): NodeB, LAC, CN operators/grupo, células, licenças MOCN e MAXTXPOWER
  // (planilha MOU 3G + leitura da RNC + aba Potência)
  function rncModel() {
    var R3 = MOU3 ? plan3Of(S.site).rows : [],
      p = rncP(),
      K = { warn: [], block: [], info: [] };
    var pick = function (f) {
      return most(
        R3.map(function (r) {
          return r[f];
        })
      );
    };
    var d = {
      rnc: pick("rnc"),
      rncid: pick("rncId"),
      nodeb: pick("nodeb"),
      lac: pick("lac"),
      plmnTom: pick("plmnTom"),
      plmnCed: pick("plmnCed"),
      nbid: "",
      cnop: "",
      grp: ""
    };
    K.R3 = R3;
    // leitura da RNC
    var R = readAll(S.rnc.t),
      lic = {},
      licOn = {},
      licRead = false;
    blocks(S.rnc.t).forEach(function (b) {
      var m = /^LST\s+UCELLLICENSE\s*:.*CELLID\s*=\s*(\d+)/i.exec(b.cmd || "");
      if (!m) return;
      licRead = true;
      // a resposta vem em 2 ecos (o nosso %%/*0*/ e o do MAE): conta se QUALQUER um trouxe a tabela
      var has = /List Cell License/i.test(b.body) && !/RETCODE\s*=\s*[1-9]/.test(b.body);
      lic[m[1]] = lic[m[1]] === true || has;
      if (has && /MOCN Introduce Pack Switch\s*::\s*ON/i.test(b.body)) licOn[m[1]] = true;
    });
    var nbs = rowsOf(R, "LST UNODEB")
      .map(function (r) {
        return {
          id: g(r, "NodeB ID"),
          name: g(r, "NodeB Name"),
          share: g(r, "Sharing Type", "Sharing type of the NodeB", "NodeB Sharing Type")
        };
      })
      .filter(function (x, i, A) {
        return (
          x.name &&
          A.findIndex(function (y) {
            return y.name === x.name;
          }) === i
        );
      }); // LST UNODEB traz várias tabelas (células, SCTP, IP path…)
    var nb =
      nbs.filter(function (x) {
        return d.nodeb && x.name.toUpperCase() === d.nodeb.toUpperCase();
      })[0] || (nbs.length === 1 ? nbs[0] : null);
    if (!d.rnc) {
      var hm = /^\+\+\+\s+(\S+)/m.exec(normText(S.rnc.t));
      if (hm) d.rnc = hm[1];
    } // RNC do cabeçalho "+++    AMGA04"
    if (nb) {
      d.nbid = nb.id;
      K.share = nb.share;
      if (!d.nodeb) d.nodeb = nb.name;
    }
    var ops = rowsOf(R, "LST UCNOPERATOR")
      .map(function (r) {
        return {
          idx: g(r, "Operator Index", "CN Operator Index", "CNOPINDEX"),
          name: g(r, "Operator Name", "CN Operator Name"),
          mnc: g(r, "Mobile Network Code", "MNC"),
          mcc: g(r, "Mobile Country Code", "MCC"),
          type: g(r, "Operator Type")
        };
      })
      .filter(function (o) {
        return o.idx !== "";
      });
    var vMnc = mncOf(d.plmnTom),
      tMnc = mncOf(d.plmnCed);
    var vo =
      ops.filter(function (o) {
        return vMnc && +o.mnc === +vMnc;
      })[0] ||
      ops.filter(function (o) {
        return /vivo/i.test(o.name);
      })[0];
    var to =
      ops.filter(function (o) {
        return tMnc && +o.mnc === +tMnc;
      })[0] ||
      ops.filter(function (o) {
        return /tim/i.test(o.name);
      })[0] ||
      ops.filter(function (o) {
        return /primary/i.test(o.type) && o !== vo;
      })[0];
    if (vo) d.cnop = vo.idx;
    K.ops = ops;
    K.vo = vo;
    K.to = to;
    var grps = rowsOf(R, "LST UCNOPERGROUP")
      .map(function (r) {
        var o = {
          idx: g(r, "Operator Group Index", "CN Operator Group Index", "CNOPGRPINDEX"),
          name: g(r, "Operator Group Name", "CN Operator Group Name"),
          mem: []
        };
        Object.keys(r).forEach(function (k) {
          if (/operator/i.test(k) && /index/i.test(k) && !/group|common/i.test(k)) {
            var v = val(r[k]);
            if (/^\d+$/.test(v)) o.mem.push(v);
          }
        });
        return o;
      })
      .filter(function (o) {
        return o.idx !== "";
      });
    var both = function (x) {
      return vo && to && x.mem.indexOf(vo.idx) >= 0 && x.mem.indexOf(to.idx) >= 0;
    };
    var gr =
      grps.filter(function (x) {
        return both(x) && x.mem.length === 2;
      })[0] ||
      grps.filter(both)[0] ||
      grps.filter(function (x) {
        return vo && x.mem.indexOf(vo.idx) >= 0;
      })[0];
    if (gr) d.grp = gr.idx;
    K.grps = grps;
    // células: da RNC (LST UCELL do NodeB) ou, sem leitura, da planilha
    var rc = rowsOf(R, "LST UCELL")
      .map(function (r) {
        return {
          cid: g(r, "Cell ID"),
          name: g(r, "Cell Name"),
          lac: decOf(g(r, "Location Area Code", "LAC")),
          nb: g(r, "NodeB Name"),
          grp: g(r, "Cn Operator Group Index", "CNOPGRPINDEX")
        };
      })
      .filter(function (c) {
        return /^\d+$/.test(c.cid);
      });
    if (d.nodeb) {
      var rn = rc.filter(function (c) {
        return !c.nb || c.nb.toUpperCase() === d.nodeb.toUpperCase();
      });
      if (rn.length) rc = rn;
    }
    rc = rc.filter(function (c, i, A) {
      return (
        A.findIndex(function (y) {
          return y.cid === c.cid;
        }) === i
      );
    });
    // posição lógica (SRN/SN/SSN) da célula modelo: LST UCELL:LSTTYPE=ByCellId
    K.pos = "";
    blocks(S.rnc.t).forEach(function (b) {
      if (K.pos || !/^LST\s+UCELL\s*:.*BYCELLID/i.test(b.cmd || "")) return;
      var f = {};
      parseBody(b.body).forEach(function (r) {
        Object.keys(r).forEach(function (k) {
          f[k] = val(r[k]);
        });
      });
      var pick2 = function (re) {
        var k = Object.keys(f).filter(function (x) {
          return re.test(x);
        })[0];
        return k && /^\d+$/.test(f[k]) ? f[k] : "";
      };
      var srn = pick2(/subrack/i),
        sn = pick2(/^slot|slot no/i),
        ssn = pick2(/subsystem/i);
      if (srn !== "" && sn !== "" && ssn !== "") K.pos = "SRN=" + srn + ",SN=" + sn + ",SSN=" + ssn;
    });
    if (!d.lac && rc.length)
      d.lac = most(
        rc.map(function (c) {
          return c.lac;
        })
      );
    var planC = R3.map(function (r) {
      return r.cid;
    }).filter(function (x) {
      return /^\d+$/.test(x);
    });
    K.fromRnc = rc.length > 0;
    var cells = K.fromRnc
      ? rc
      : planC.map(function (c) {
          return { cid: c, lac: "" };
        });
    if (K.fromRnc) {
      var inR = {};
      rc.forEach(function (c) {
        inR[c.cid] = 1;
      });
      var miss = planC.filter(function (c) {
          return !inR[c];
        }),
        extra = rc
          .filter(function (c) {
            return planC.length && planC.indexOf(c.cid) < 0;
          })
          .map(function (c) {
            return c.cid;
          });
      if (miss.length) K.warn.push("Na planilha e não na RNC: " + miss.join(", ") + " (células novas? → seção 8)");
      if (extra.length)
        K.warn.push(
          "Na RNC e não na planilha: " + extra.join(", ") + " — entram no script; desmarque na lista do bloco B se não forem do RS."
        );
    }
    // valores finais (editáveis)
    d.pos = K.pos;
    K.def = d;
    K.p = {};
    ["rnc", "rncid", "nodeb", "nbid", "cnop", "grp", "lac", "pos"].forEach(function (k) {
      K.p[k] = p[k] != null && String(p[k]).trim() !== "" ? String(p[k]).trim() : d[k];
    });
    K.pos = K.p.pos || "";
    K.cells = cells;
    K.lic = lic;
    K.licOn = licOn;
    K.licRead = licRead;
    K.hasRead = !!S.rnc.t.trim();
    if (!R3.length && !K.fromRnc) K.block.push("Sem células 3G: carregue a planilha MOU 3G (seção 1) ou leia a RNC.");
    if (!K.p.rnc) K.block.push("RNC não identificada — preencha.");
    if (!K.p.nodeb) K.block.push("NodeB não identificado — preencha.");
    if (!/^\d+$/.test(K.p.cnop))
      K.block.push("Índice do CN operator VIVO (CNOPINDEX) desconhecido — leia a RNC (LST UCNOPERATOR) ou preencha.");
    if (!/^\d+$/.test(K.p.grp))
      K.block.push("Grupo de CN operators TIM+VIVO (CNOPGRPINDEX) desconhecido — leia a RNC (LST UCNOPERGROUP) ou preencha.");
    if (!/^\d+$/.test(K.p.lac)) K.block.push("LAC desconhecido — preencha.");
    if (K.hasRead && !nb && d.nodeb) K.warn.push("LST UNODEB não trouxe o NodeB " + d.nodeb + " — confira o nome.");
    if (K.hasRead && !vo) K.warn.push("CN operator VIVO (MNC " + (vMnc || "?") + ") não achado no LST UCNOPERATOR.");
    K.pw = window.PW_UMTS ? window.PW_UMTS.changes(ent3gOk() ? loadedSite() : "") : [];
    return K;
  }
  // comandos de leitura da RNC (seção 9): NodeB, células, CN operators, grupos, licenças e célula modelo
  function rncRead() {
    var K = rncModel(),
      nb = K.p.nodeb || "<NODEB>";
    var L = [
      'LST UNODEB:LSTTYPE=ByNodeBName,NODEBNAME="' + nb + '";',
      'LST UCELL:NODEBNAME="' + nb + '";',
      "LST UCNOPERATOR:;",
      "LST UCNOPERGROUP:;"
    ];
    var ids = K.cells.map(function (c) {
      return c.cid;
    });
    ids.forEach(function (c) {
      L.push("LST UCELLLICENSE:CELLID=" + c + ";");
    });
    // células novas: célula modelo (posição lógica SRN/SN/SSN) e local cells do NodeB na RNC
    var N = ncModel(K),
      nw = N.cells.filter(function (c) {
        return c.newRnc;
      });
    if (nw.length) {
      var mdl = N.cells.filter(function (c) {
          return !c.newRnc;
        })[0],
        ex = K.fromRnc
          ? K.cells.filter(function (c) {
              return !nw.some(function (n) {
                return n.cid === c.cid;
              });
            })[0]
          : null;
      var m = ex ? ex.cid : mdl ? mdl.cid : (N.cells[0] && N.cells[0].sib) || "";
      if (m) L.push("LST UCELL:LSTTYPE=ByCellId,CELLID=" + m + ";", "LST UCELLRLPWR:CELLID=" + m + ";");
      L.push('LST ULOCELL:IDTYPE=BYNAME,NODEBNAME="' + nb + '";');
    }
    return L;
  }
  // script da RNC (seção 9 B): MOCN no NodeB, USAC VIVO, DEA → grupo TIM+VIVO → ACT das células, licenças e MAXTXPOWER
  function rncScript(K) {
    var P = K.p,
      L = [],
      add = function () {
        for (var i = 0; i < arguments.length; i++) L.push(arguments[i]);
      },
      hr = "// " + new Array(86).join("=");
    var OFF = rncP().off || {},
      offL = [];
    var NEW = {};
    (K.nc ? K.nc.cells : []).forEach(function (c) {
      if (c.newRnc && !OFF[c.cid]) NEW[c.cid] = 1;
    });
    var allIds = K.cells
      .map(function (c) {
        return c.cid;
      })
      .filter(function (c) {
        if (OFF[c]) {
          offL.push(c);
          return false;
        }
        return true;
      });
    Object.keys(NEW).forEach(function (c) {
      if (allIds.indexOf(c) < 0) allIds.push(c);
    });
    var ids = allIds.filter(function (c) {
      return !NEW[c];
    });
    add(
      hr,
      "// RAN SHARING 3G — RNC " +
        (P.rnc || "?") +
        " · NodeB " +
        (P.nodeb || "?") +
        " · site " +
        S.site +
        " · gerado em " +
        now() +
        " · TELEBIT RAN",
      "// CN operator VIVO = " +
        (P.cnop || "?") +
        " · grupo TIM+VIVO = " +
        (P.grp || "?") +
        " · LAC " +
        (P.lac || "?") +
        " · " +
        ids.length +
        " célula(s) " +
        (K.fromRnc ? "(da RNC)" : "(da planilha)"),
      hr,
      ""
    );
    if (offL.length) add("// desmarcadas (fora deste script): " + offL.join(", "), "");
    if (!allIds.length && !K.block.length) {
      add("// Nenhuma célula marcada — marque as células na lista acima.");
      return L.join("\n");
    }
    if (K.block.length) {
      add("// ⚠ SCRIPT NÃO GERADO — resolva antes:");
      K.block.forEach(function (x) {
        add("//   - " + x);
      });
      return L.join("\n");
    }
    add("// 1) NodeB em MOCN", 'LST UNODEB:LSTTYPE=ByNodeBName,NODEBNAME="' + P.nodeb + '";');
    if (/MOCN/i.test(K.share || "")) add("// NodeB já está em MOCN (" + K.share + ")");
    else
      add(
        /^\d+$/.test(P.nbid)
          ? "MOD UNODEB:IDTYPE=BYID,NODEBID=" + P.nbid + ",SHARINGTYPE=MOCN;"
          : 'MOD UNODEB:IDTYPE=BYNAME,NODEBNAME="' + P.nodeb + '",SHARINGTYPE=MOCN;'
      );
    add("", "// 2) Conferência", 'LST UCELL:NODEBNAME="' + P.nodeb + '";', "LST UCNOPERATOR:;", "LST UCNOPERGROUP:;");
    add("", "// 3) USAC do CN operator VIVO (SAC = Cell ID)");
    ids.forEach(function (c) {
      add("ADD USAC:CNOPINDEX=" + P.cnop + ",LAC=" + P.lac + ",SAC=" + c + ";");
    });
    var lacFix = K.cells.filter(function (c) {
      return !OFF[c.cid] && c.lac && c.lac !== P.lac;
    });
    if (lacFix.length) {
      add("", "// 4) LAC diferente do da planilha (" + P.lac + ")");
      lacFix.forEach(function (c) {
        add("MOD UCELLACINFO:CELLID=" + c.cid + ",LAC=" + P.lac + ";   // hoje " + c.lac);
      });
    }
    var gIds = K.cells
      .filter(function (c) {
        return !NEW[c.cid] && !OFF[c.cid] && (!c.grp || c.grp !== P.grp);
      })
      .map(function (c) {
        return c.cid;
      });
    if (Object.keys(NEW).length)
      add(
        "",
        "// células novas (" +
          Object.keys(NEW).join(", ") +
          "): criadas no bloco A já com USAC VIVO e no grupo " +
          P.grp +
          " — aqui só a licença"
      );
    add(
      "",
      "// 5) Desativa → CN operator group TIM+VIVO → ativa" +
        (gIds.length < ids.length ? " (" + (ids.length - gIds.length) + " célula(s) já no grupo " + P.grp + " ficam de fora)" : "")
    );
    if (!gIds.length) add("// todas as células já estão no grupo " + P.grp);
    gIds.forEach(function (c) {
      add("DEA UCELL:CELLID=" + c + ";");
    });
    gIds.forEach(function (c) {
      add("MOD UCELLSETUP:CELLID=" + c + ",CNOPGRPINDEX=" + P.grp + ";");
    });
    gIds.forEach(function (c) {
      add("ACT UCELL:CELLID=" + c + ";");
    });
    add("", "// 6) Licenças MOCN (MOD para quem já tem licença, ADD para quem não tem; célula sem leitura: os dois — um falha)");
    var full =
      "FUNCSWITCH1=DYN_CQI_ADJUST-1&DYN_BLER_PS-1&MOCN_INTRODUCE_PACK_SWITCH-1&HSUPA_LOWRATE_FLEXPC-1,FUNCSWITCH2=LOAD_BASED_PCPICH_PWR_ADJ-1&FACH_TRAFF_STEER_AND_LOAD_SHARE_SWITCH-1&HSUPA_TTI_2MS_COVER_IMP-1;";
    ids = allIds; // licença: todas, inclusive as novas
    var lOn = ids.filter(function (c) {
      return K.licOn[c];
    });
    if (lOn.length) add("// já com MOCN Introduce Pack ON (fora): " + lOn.join(", "));
    var mods = ids.filter(function (c) {
        return !NEW[c] && !K.licOn[c] && (!K.licRead || K.lic[c] !== false);
      }),
      adds = ids.filter(function (c) {
        return NEW[c] || !K.licRead || K.lic[c] !== true;
      });
    mods.forEach(function (c) {
      add("MOD UCELLLICENSE:CELLID=" + c + ",FUNCSWITCH1=MOCN_INTRODUCE_PACK_SWITCH-1;");
    });
    adds.forEach(function (c) {
      add("ADD UCELLLICENSE:CELLID=" + c + "," + full);
    });
    if (K.pw.length) {
      add("", "// 7) Potência na RNC (sugerida/ajustada na aba Potência · card 4) — ao BAIXAR, rode isto ANTES do MOD ULOCELL no site");
      add('LST UCELL:NODEBNAME="' + P.nodeb + '";');
      K.pw
        .slice()
        .sort(function (a, b) {
          return a.to - a.from - (b.to - b.from);
        })
        .forEach(function (x) {
          add("MOD UCELL:CELLID=" + x.id + ",MAXTXPOWER=" + x.to + ";   // " + x.from + " → " + x.to);
        });
    } else add("", "// 7) Potência: sem mudança sugerida na aba Potência (card 4) para este site");
    add("", "// Depois: LST UCELL do NodeB e conferir células ativas", 'LST UCELL:NODEBNAME="' + P.nodeb + '";');
    return L.join("\n");
  }
  // lista de células do bloco B: marcar/desmarcar quem entra (vale também para as novas da seção 8 e do bloco A)
  function renderRncCells(K, N) {
    var el = $("r4RncCells");
    if (!el) return;
    var OFF = rncP().off || {},
      nm = {},
      st = {},
      ids = [];
    (K.R3 || []).forEach(function (r) {
      if (r.cid && !nm[r.cid]) nm[r.cid] = r.sigla;
    });
    K.cells.forEach(function (c) {
      if (ids.indexOf(c.cid) < 0) ids.push(c.cid);
      if (c.name) nm[c.cid] = c.name;
      st[c.cid] = c.grp && c.grp === K.p.grp ? "já no grupo " + c.grp : "alterar";
    });
    (N ? N.cells : []).forEach(function (c) {
      if (!c.newRnc) return;
      if (ids.indexOf(c.cid) < 0) ids.push(c.cid);
      st[c.cid] = "nova (bloco A)";
    });
    if (!ids.length) {
      el.innerHTML = "";
      return;
    }
    var on = ids.filter(function (c) {
      return !OFF[c];
    }).length;
    el.innerHTML =
      '<div class="r4-rc"><b class="u-fs-12_5">' +
      on +
      "/" +
      ids.length +
      ' marcada(s)</b><button class="ghost sm" type="button" data-rcall="1">Marcar todas</button><button class="ghost sm" type="button" data-rcall="0">Desmarcar todas</button></div>' +
      '<div class="r4-rc">' +
      ids
        .map(function (c) {
          return (
            "<label" +
            (OFF[c] ? ' class="off"' : "") +
            ' title="' +
            esc(st[c] || "") +
            '"><input type="checkbox" data-rcoff="' +
            esc(c) +
            '"' +
            (OFF[c] ? "" : " checked") +
            '><span class="mono">' +
            esc(c) +
            "</span>" +
            (nm[c] ? " " + esc(nm[c]) : "") +
            ' <span class="muted">· ' +
            esc(st[c] || "") +
            "</span></label>"
          );
        })
        .join("") +
      "</div>";
    el._ids = ids;
  }
  // marca/desmarca células (ou todas) que entram no script da RNC
  function rcToggle(e) {
    var t = e.target,
      cid = t.getAttribute && t.getAttribute("data-rcoff"),
      all = t.getAttribute && t.getAttribute("data-rcall");
    if (cid == null && all == null) return;
    var P = rncP(),
      off = (P.off = P.off || {});
    if (cid != null) {
      if (t.checked) delete off[cid];
      else off[cid] = true;
    } else
      (($("r4RncCells") || {})._ids || []).forEach(function (c) {
        if (all === "1") delete off[c];
        else off[c] = true;
      });
    rncSaveP();
    S.nc.dirtyS = S.nc.dirtyR = false;
    S.rnc.dirty = false;
    render();
  }
  var RNC_PAR = [
    ["rnc", "RNC (NE no MAE)"],
    ["rncid", "RNC ID (LOGICRNCID)"],
    ["nodeb", "NodeB"],
    ["nbid", "NodeB ID"],
    ["cnop", "CNOPINDEX VIVO"],
    ["grp", "CNOPGRPINDEX TIM+VIVO"],
    ["lac", "LAC"],
    ["pos", "Posição lógica (SRN,SN,SSN)"]
  ];
  S.nc = { autoS: "", autoR: "", dirtyS: false, dirtyR: false };
  // tela da seção 9: parâmetros, leitura da RNC, células e scripts A (criar) e B (MOCN)
  function renderRnc() {
    if (!$("r4RncPar")) return;
    if (!S.site) {
      $("r4RncPar").innerHTML = "";
      $("r4RncInfo").innerHTML = "";
      $("r4RncCmds").textContent = "";
      $("r4NewTbl").innerHTML = "";
      $("r4NewInfo").innerHTML = "";
      if (!S.rnc.dirty) $("r4RncOut").value = "// Informe o site na seção 2.";
      if (!S.nc.dirtyS) $("r4NewOut").value = "";
      if (!S.nc.dirtyR) $("r4RncNewOut").value = "";
      return;
    }
    var K = rncModel();
    M.rnc = K;
    var N = ncModel(K);
    K.nc = N;
    M.nc = N;
    renderNc(N);
    var t2 = ncRncScript(N, K);
    S.nc.autoR = t2;
    if (!S.nc.dirtyR) $("r4RncNewOut").value = t2;
    var nN = N.cells.filter(function (c) {
      return c.newRnc && !c.off;
    }).length;
    renderRncCells(K, N);
    $("r4RncNewCnt").textContent = nN ? "(" + nN + " célula(s))" : "(nenhuma)";
    $("r4RncNewSt").textContent = S.nc.dirtyR ? "script editado à mão — Regerar para atualizar" : "";
    var p = rncP();
    $("r4RncPar").innerHTML = RNC_PAR.map(function (x) {
      var k = x[0],
        chg = p[k] != null && String(p[k]).trim() !== "" && String(p[k]).trim() !== K.def[k];
      return (
        "<label>" +
        esc(x[1]) +
        '<input data-rncp="' +
        k +
        '" value="' +
        esc(K.p[k] || "") +
        '"' +
        (chg ? ' class="chg" title="editado (calculado: ' + esc(K.def[k] || "—") + ')"' : "") +
        "></label>"
      );
    }).join("");
    $("r4RncCmds").textContent = rncRead().join("\n");
    $("r4RncReadSt").textContent = S.rnc.at ? "leitura de " + S.rnc.at : "";
    $("r4RncInfo").innerHTML =
      (K.hasRead
        ? '<div class="row u-mt-6">' +
          [
            chip(K.ops.length ? "ok" : "wa", "CN operators " + K.ops.length),
            chip(K.vo ? "ok" : "er", "VIVO " + (K.vo ? "idx " + K.vo.idx : "?")),
            chip(K.grps.length ? "ok" : "wa", "grupos " + K.grps.length),
            chip(K.fromRnc ? "ok" : "wa", "células " + K.cells.length + (K.fromRnc ? " (RNC)" : " (planilha)")),
            chip(K.licRead ? "ok" : "wa", K.licRead ? "licenças lidas" : "licenças não lidas"),
            K.share ? chip(/MOCN/i.test(K.share) ? "ok" : "in", "Sharing " + K.share) : ""
          ].join(" ") +
          "</div>"
        : "") +
      (K.block.length
        ? '<div class="r4-msg er"><b>Antes de gerar:</b><ul>' +
          K.block
            .map(function (x) {
              return "<li>" + esc(x) + "</li>";
            })
            .join("") +
          "</ul></div>"
        : "") +
      (K.warn.length
        ? '<div class="r4-msg wa"><b>Atenção</b><ul>' +
          K.warn
            .map(function (x) {
              return "<li>" + esc(x) + "</li>";
            })
            .join("") +
          "</ul></div>"
        : "") +
      (K.pw.length
        ? '<div class="r4-msg in">Potência 3G: ' +
          K.pw.length +
          " célula(s) com MAXTXPOWER novo (aba Potência · card 4) — entram no fim do script.</div>"
        : "");
    var txt = rncScript(K);
    S.rnc.auto = txt;
    if (!S.rnc.dirty) $("r4RncOut").value = txt;
    $("r4RncOutSt").textContent = S.rnc.dirty ? "script editado à mão — Regerar para atualizar" : "";
  }
  $("r4RncPar").addEventListener("change", function (e) {
    var k = e.target.getAttribute("data-rncp");
    if (!k) return;
    rncP()[k] = e.target.value.trim();
    rncSaveP();
    render();
  });
  $("r4RncCells").addEventListener("change", rcToggle);
  $("r4RncCells").addEventListener("click", function (e) {
    if (e.target.getAttribute && e.target.getAttribute("data-rcall") != null) rcToggle(e);
  });
  $("r4NewTbl").addEventListener("change", function (e) {
    if (e.target.getAttribute && e.target.getAttribute("data-rcoff") != null) rcToggle(e);
  });
  $("r4RncCmdsCopy").addEventListener("click", function () {
    copyText($("r4RncCmds").textContent, this);
  });
  $("r4RncReadGo").addEventListener("click", function () {
    S.rnc.t = $("r4RncRead").value;
    S.rnc.at = now();
    rncSave();
    render();
  });
  $("r4RncReadClr").addEventListener("click", function () {
    $("r4RncRead").value = "";
    S.rnc.t = "";
    S.rnc.at = "";
    rncSave();
    render();
  });
  $("r4RncOut").addEventListener("input", function () {
    S.rnc.dirty = this.value !== S.rnc.auto;
    $("r4RncOutSt").textContent = S.rnc.dirty ? "script editado à mão — Regerar para atualizar" : "";
  });
  $("r4RncRegen").addEventListener("click", function () {
    S.rnc.dirty = false;
    render();
  });
  $("r4RncCopy").addEventListener("click", function () {
    copyText($("r4RncOut").value, this);
  });
  $("r4NewCopy").addEventListener("click", function () {
    copyText($("r4NewOut").value, this);
  });
  $("r4RncNewCopy").addEventListener("click", function () {
    copyText($("r4RncNewOut").value, this);
  });
  $("r4NewOut").addEventListener("input", function () {
    S.nc.dirtyS = this.value !== S.nc.autoS;
  });
  $("r4RncNewOut").addEventListener("input", function () {
    S.nc.dirtyR = this.value !== S.nc.autoR;
  });
  $("r4NewRegen").addEventListener("click", function () {
    S.nc.dirtyS = false;
    render();
  });
  // NE 3G separado do site 4G (site 3G com outro nome); vazio = mesmo site
  function setNe3g(v) {
    v = String(v || "")
      .trim()
      .toUpperCase();
    if (core(v) === core(S.site)) v = "";
    var p = rncP();
    if (v) p.ne3g = v;
    else delete p.ne3g;
    rncSaveP();
    S.nc.dirtyS = S.nc.dirtyR = false;
    render();
  }
  $("r4Ne3g").addEventListener("change", function () {
    setNe3g(this.value);
  });
  $("r4Ne3gSt").addEventListener("click", function (e) {
    var v = e.target.getAttribute && e.target.getAttribute("data-v");
    if (v) setNe3g(v);
  });
  $("r4Ne3gLoad").addEventListener("click", function () {
    var n = ne3g();
    if (!n) {
      $("r4Ne3gSt").textContent = "Informe o NE do 3G.";
      return;
    }
    if (!window.MAE || !window.MAE.loadSite) {
      $("r4Ne3gSt").textContent = "Painel do MAE não carregado.";
      return;
    }
    window.MAE.loadSite(n);
  });
  $("r4RncNewRegen").addEventListener("click", function () {
    S.nc.dirtyR = false;
    render();
  });
  $("r4NewInfo").addEventListener("change", function (e) {
    var k = e.target.getAttribute && e.target.getAttribute("data-ncg");
    if (!k) return;
    var g = (rncP().ncg = rncP().ncg || {}),
      v = e.target.value.trim();
    if (v === "") delete g[k];
    else g[k] = v;
    rncSaveP();
    S.nc.dirtyS = S.nc.dirtyR = false;
    render();
  });
  $("r4NewTbl").addEventListener("change", function (e) {
    var cid = e.target.getAttribute && e.target.getAttribute("data-nc"),
      k = e.target.getAttribute && e.target.getAttribute("data-k");
    if (!cid || !k) return;
    var nc = (rncP().nc = rncP().nc || {}),
      o = (nc[cid] = nc[cid] || {}),
      v = e.target.value.trim();
    if (v === "") delete o[k];
    else o[k] = v;
    rncSaveP();
    S.nc.dirtyS = S.nc.dirtyR = false;
    render();
  });
  $("r4RncDl").addEventListener("click", function () {
    var a = document.createElement("a"),
      b = new Blob([$("r4RncOut").value.replace(/\n/g, "\r\n")], { type: "text/plain" });
    a.href = URL.createObjectURL(b);
    a.download = "RS_3G_RNC_" + (S.site || "site") + ".txt";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 3000);
  });
  $("r4RncReadMae").addEventListener("click", async function () {
    var btn = this,
      st = $("r4RncReadSt"),
      K = M && M.rnc,
      ne = K && K.p.rnc;
    if (!ne) {
      st.textContent = "Informe a RNC (planilha MOU 3G ou campo acima).";
      return;
    }
    if (!window.MAE) {
      st.textContent = "Painel do MAE não carregado.";
      return;
    }
    var s = window.MAE.state();
    if (!s.online || !s.logged) {
      st.textContent = "Conecte no MAE (aba Entrada → Executar no MAE).";
      return;
    }
    if (s.busy) {
      st.textContent = window.MAE.busyText();
      return;
    }
    btn.disabled = true;
    var cmds = rncRead();
    st.textContent = "lendo a RNC " + ne + " (" + cmds.length + " comandos)…";
    window.MAE.setBusy(true, "a leitura da RNC (aba RanSharing)");
    try {
      var r = await call("/run", { ne: ne, cmds: cmds });
      if (r.status !== 200 || !Array.isArray(r.j)) throw new Error((r.j && (r.j.message || r.j.error)) || "erro HTTP " + r.status);
      if (r.j[0] && /^REG NE/i.test(r.j[0].cmd || "") && !r.j[0].ok) throw new Error("REG NE falhou para " + ne);
      var txt = r.j
        .filter(function (y) {
          return !/^(REG|UNREG) NE/i.test(y.cmd || "");
        })
        .map(function (y) {
          return "%%/*0*/" + (y.cmd || "") + "%%\n" + (y.resp || "");
        })
        .join("\n");
      $("r4RncRead").value = txt;
      S.rnc.t = txt;
      S.rnc.at = now();
      rncSave();
      S.rnc.dirty = false;
      render();
      // 2ª passada: com as células da RNC, lê as licenças que faltaram
      var K2 = M.rnc,
        falta = K2.cells
          .filter(function (c) {
            return K2.lic[c.cid] === undefined;
          })
          .map(function (c) {
            return "LST UCELLLICENSE:CELLID=" + c.cid + ";";
          });
      if (falta.length) {
        st.textContent = "lendo licenças de " + falta.length + " célula(s)…";
        var r2 = await call("/run", { ne: ne, cmds: falta });
        if (r2.status === 200 && Array.isArray(r2.j)) {
          txt +=
            "\n" +
            r2.j
              .filter(function (y) {
                return !/^(REG|UNREG) NE/i.test(y.cmd || "");
              })
              .map(function (y) {
                return "%%/*0*/" + (y.cmd || "") + "%%\n" + (y.resp || "");
              })
              .join("\n");
          $("r4RncRead").value = txt;
          S.rnc.t = txt;
          rncSave();
          render();
        }
      }
      st.textContent = "RNC lida " + S.rnc.at;
    } catch (e) {
      st.textContent = "✖ " + e.message;
    } finally {
      await call("/unreg", {}).catch(function () {});
      window.MAE.setBusy(false);
      btn.disabled = false;
    }
  });
  window.addEventListener("pwumts:change", function () {
    if (S.site) renderRnc();
  });

  // ---------- planilha MOU 3G (aba "Consolidação Lógicos Cedente") — cruzada com o 4G pelo SITE FÍSICO
  // colunas repetidas (Portadora 3G, Banda 3G…): a 1ª é a atual, a 2ª a projeção (sufixo "P")
  var KEYS3 = {
    sf: "sitefisico",
    status: "status",
    ced: "operadoracedenters",
    tom: "operadoratomadora",
    vendor: "vendor",
    uf: "uf",
    cn: "cn",
    mun: "municipio",
    cell: "cellnameufsetor",
    rnc: "rnc",
    rncId: "rncid",
    t3212: "t3212h",
    setor: "setor",
    ne: "nesingleran",
    nodeb: "nodebname",
    sigla: "siglalogicadosetor",
    port: "portadora3g",
    bw: "banda3gmhz",
    portP: "portadora3g#2",
    bwP: "banda3g",
    cid: "cellid",
    psc: "psc",
    uarfcn: "uarfcndl",
    plmnC: "plmncomum",
    mib: "mibplmnidentity",
    lac: "lac",
    rac: "rac",
    multi: "enviamultipleplmnids",
    plmnCed: "plmnoperadoracedente",
    plmnTom: "plmnoperadoratomadora",
    laiV: "laivivo",
    raiV: "raivivo",
    laiT: "laitim",
    raiT: "raitim",
    cgiV: "cgivivo",
    cgiT: "cgitim",
    mgcV: "mgcvivo",
    mgwV: "mgwvivo",
    mgcT: "mgctim",
    mgwT: "mgwtim",
    fase: "fasedoprojeto"
  };
  var MOU3 = null,
    IDX3 = {};
  // lê a planilha MOU 3G (aba "Consolidação Lógicos Cedente"): uma linha por célula 3G
  function parseMou3(ab, fname) {
    if (!window.XLSX) throw new Error("A biblioteca de planilhas (XLSX) não carregou — confira a internet e recarregue a página.");
    var data = new Uint8Array(ab),
      names = XLSX.read(data, { type: "array", bookSheets: true }).SheetNames || [];
    var sh = names.filter(function (n) {
      return nk(n).indexOf("consolidacaologicoscedente") === 0;
    })[0];
    if (!sh) throw new Error('Aba "Consolidação Lógicos Cedente" não encontrada — é a planilha MOU 3G?');
    var rows = XLSX.utils.sheet_to_json(XLSX.read(data, { type: "array", sheets: [sh] }).Sheets[sh], {
      header: 1,
      raw: true,
      defval: null,
      blankrows: false
    });
    var hi = -1;
    for (var i = 0; i < Math.min(rows.length, 15); i++) {
      var h0 = (rows[i] || []).map(nk);
      if (h0.indexOf("sitefisico") >= 0 && h0.indexOf("nodebname") >= 0) {
        hi = i;
        break;
      }
    }
    if (hi < 0) throw new Error('Cabeçalho (SITE FÍSICO / NODEBNAME) não encontrado na aba "' + sh + '".');
    var seen = {},
      head = rows[hi].map(function (h) {
        var k = nk(h);
        if (!k) return "";
        seen[k] = (seen[k] || 0) + 1;
        return seen[k] > 1 ? k + "#" + seen[k] : k;
      });
    var col = {};
    Object.keys(KEYS3).forEach(function (k) {
      col[k] = head.indexOf(KEYS3[k]);
    });
    if (col.bwP < 0) col.bwP = head.indexOf("banda3g#2");
    var out = [];
    for (var r = hi + 1; r < rows.length; r++) {
      var a = rows[r] || [],
        o = {};
      Object.keys(col).forEach(function (k) {
        var v = col[k] >= 0 ? sv(a[col[k]]) : "";
        o[k] = v === "-" ? "" : v;
      });
      if (!o.sf && !o.nodeb) continue;
      out.push(o);
    }
    return { at: Date.now(), file: fname || "", sheet: sh, rows: out };
  }
  // índice da planilha MOU 3G por site físico, NE e NodeB
  function indexMou3() {
    IDX3 = {};
    if (!MOU3) return;
    MOU3.rows.forEach(function (r) {
      [
        ["sf:", r.sf],
        ["ne:", core(r.ne)],
        ["nb:", core(r.nodeb)]
      ].forEach(function (x) {
        if (!x[1]) return;
        var k = x[0] + x[1].toUpperCase();
        (IDX3[k] = IDX3[k] || []).push(r);
      });
    });
  }
  // 3G do mesmo site: pelo SITE FÍSICO das linhas do 4G e, de reserva, pelo NE (Single RAN) = site
  function plan3Of(site) {
    if (!MOU3 || !site) return { rows: [], by: [] };
    var out = [],
      by = {},
      add = function (k, why) {
        (IDX3[k] || []).forEach(function (r) {
          if (out.indexOf(r) < 0) {
            out.push(r);
            by[why] = 1;
          }
        });
      };
    planOf(site).forEach(function (r) {
      [r.sf, r.endId].forEach(function (x) {
        if (x) add("sf:" + String(x).toUpperCase(), "site físico " + x);
      });
    });
    add("ne:" + core(site), "NE " + site);
    return { rows: out, by: Object.keys(by) };
  }
  function mou3Status() {
    $("r4Mou3St").innerHTML = MOU3
      ? chip("ok", "carregada") + " " + esc(MOU3.file) + " · " + MOU3.rows.length + " linhas · " + new Date(MOU3.at).toLocaleString("pt-BR")
      : "nenhuma planilha 3G carregada";
  }
  // seção 1 · 3G: linhas da planilha MOU 3G deste site (atual × projeção)
  function render3g() {
    var el = $("r4Plan3g");
    if (!el) return;
    if (!S.site) {
      el.innerHTML = "";
      return;
    }
    if (!MOU3) {
      el.innerHTML = '<p class="muted u-fs-12_5 u-m-8-0-0">3G: carregue a planilha MOU 3G na seção 1.</p>';
      return;
    }
    var P = plan3Of(S.site),
      R = P.rows;
    if (!R.length) {
      el.innerHTML =
        '<div class="r4-msg wa u-mt-8">3G: nada na planilha MOU 3G para o site físico ' +
        esc(M.sf || M.endId || "—") +
        " nem para o NE " +
        esc(S.site) +
        ".</div>";
      return;
    }
    var nbs = {};
    R.forEach(function (r) {
      nbs[r.nodeb || "?"] = 1;
    });
    var f = function (r, a, b) {
      return a === b || !b ? esc(a || "—") : esc(a || "—") + ' → <b class="chg">' + esc(b) + "</b>";
    };
    el.innerHTML =
      '<h3 class="u-fs-14 u-m-12-0-4">3G no mesmo site físico · ' +
      R.length +
      " célula(s) · NodeB " +
      esc(Object.keys(nbs).join(", ")) +
      "</h3>" +
      '<div class="kv">' +
      [
        ["Achado por", P.by.join(" · ")],
        [
          "Cedente → Tomadora",
          most(
            R.map(function (r) {
              return r.ced;
            })
          ) +
            " → " +
            most(
              R.map(function (r) {
                return r.tom;
              })
            )
        ],
        [
          "Vendor",
          most(
            R.map(function (r) {
              return r.vendor;
            })
          )
        ],
        [
          "RNC / RNCID",
          most(
            R.map(function (r) {
              return r.rnc;
            })
          ) +
            " / " +
            most(
              R.map(function (r) {
                return r.rncId;
              })
            )
        ],
        [
          "LAC · RAC",
          most(
            R.map(function (r) {
              return r.lac;
            })
          ) +
            " · " +
            most(
              R.map(function (r) {
                return r.rac;
              })
            )
        ],
        [
          "PLMN comum",
          most(
            R.map(function (r) {
              return r.plmnC;
            })
          )
        ],
        [
          "PLMN cedente / tomadora",
          most(
            R.map(function (r) {
              return r.plmnCed;
            })
          ) +
            " / " +
            most(
              R.map(function (r) {
                return r.plmnTom;
              })
            )
        ],
        [
          "T3212 (h)",
          most(
            R.map(function (r) {
              return r.t3212;
            })
          )
        ]
      ]
        .map(function (x) {
          return "<div><b>" + esc(x[0]) + "</b>" + esc(x[1] || "—") + "</div>";
        })
        .join("") +
      "</div>" +
      '<div class="tw u-mt-6"><table class="r4t"><thead><tr><th>NodeB</th><th>Setor</th><th>Sigla</th><th>Cell ID</th><th>PSC</th><th>UARFCN DL</th><th>Portadora (atual → proj.)</th><th>Banda MHz</th><th>LAI VIVO</th><th>RAI VIVO</th><th>Status</th></tr></thead><tbody>' +
      R.map(function (r) {
        return (
          "<tr><td>" +
          esc(r.nodeb) +
          "</td><td>" +
          esc(r.setor) +
          '</td><td class="mono">' +
          esc(r.sigla) +
          '</td><td class="mono">' +
          esc(r.cid) +
          '</td><td class="mono">' +
          esc(r.psc) +
          '</td><td class="mono">' +
          esc(r.uarfcn) +
          "</td><td>" +
          f(r, r.port, r.portP) +
          "</td><td>" +
          f(r, r.bw, r.bwP) +
          '</td><td class="mono">' +
          esc(r.laiV) +
          '</td><td class="mono">' +
          esc(r.raiV) +
          "</td><td>" +
          esc(r.status) +
          "</td></tr>"
        );
      }).join("") +
      "</tbody></table></div>";
  }
  $("r4Mou3File").addEventListener("change", function () {
    var f = this.files[0],
      inp = this;
    if (!f) return;
    $("r4Mou3St").innerHTML = chip("in", "lendo…") + " " + esc(f.name) + " (pode levar alguns segundos)";
    f.arrayBuffer()
      .then(function (ab) {
        return new Promise(function (res) {
          setTimeout(res, 30);
        }).then(function () {
          return parseMou3(ab, f.name);
        });
      })
      .then(function (m) {
        MOU3 = m;
        indexMou3();
        mou3Status();
        render();
        window.dispatchEvent(new Event("rs4g:mou3"));
        return idbSet("mou3g", m).catch(function () {
          $("r4Mou3St").innerHTML += " " + chip("wa", "não consegui guardar no navegador — carregue de novo na próxima vez");
        });
      })
      .catch(function (e) {
        $("r4Mou3St").innerHTML = chip("er", "erro") + " " + esc(e.message);
      })
      .then(function () {
        inp.value = "";
      });
  });
  dropToInput("r4Mou3Drop", "r4Mou3File");
  idbGet("mou3g")
    .then(function (m) {
      if (m && m.rows) {
        MOU3 = m;
        indexMou3();
        render();
      }
      mou3Status();
    })
    .catch(function () {
      mou3Status();
    });

  $("r4MouFile").addEventListener("change", function () {
    var f = this.files[0];
    if (!f) return;
    $("r4MouSt").innerHTML = chip("in", "lendo…") + " " + esc(f.name) + " (pode levar alguns segundos)";
    var inp = this;
    f.arrayBuffer()
      .then(function (ab) {
        return new Promise(function (res) {
          setTimeout(res, 30);
        }).then(function () {
          return parseMou(ab, f.name);
        });
      })
      .then(function (m) {
        MOU = m;
        indexMou();
        buildSites();
        drawList();
        mouStatus();
        render();
        window.dispatchEvent(new Event("rs4g:mou"));
        return idbSet("mou", m).catch(function () {
          $("r4MouSt").innerHTML += " " + chip("wa", "não consegui guardar no navegador — carregue de novo na próxima vez");
        });
      })
      .catch(function (e) {
        $("r4MouSt").innerHTML = chip("er", "erro") + " " + esc(e.message);
      })
      .then(function () {
        inp.value = "";
      });
  });

  // acompanha o site carregado na Entrada
  var lastLoaded = "";
  // site novo carregado na aba 1: o RanSharing passa a seguir ele (se estava seguindo)
  function onLoaded() {
    var n = loadedSite();
    if (!n || n === lastLoaded) return;
    var follow = (!S.site || core(S.site) === core(lastLoaded)) && !(ne3g() && core(n) === core(ne3g()));
    lastLoaded = n;
    if (follow) setSite(n);
    else render();
  }
  if ($("neLbl") && window.MutationObserver)
    new MutationObserver(function () {
      setTimeout(onLoaded, 120);
    }).observe($("neLbl"), { childList: true, characterData: true, subtree: true });

  // ---------------------------------------------------------------- API
  window.RS4G = {
    plan3g: function (site) {
      return plan3Of(site || S.site).rows;
    },
    rncName: function () {
      return (M && M.rnc && M.rnc.p.rnc) || "";
    },
    site3g: function () {
      return site3g();
    },
    onShow: function () {
      if (!S.site && loadedSite()) setSite(loadedSite());
      else render();
    },
    ready: function () {
      return !!MOU;
    },
    // dados do site na planilha MOU para o resumo (ID do endereço, UF, MNC…)
    siteInfo: function (name) {
      var P = planOf(name);
      if (!P.length) return null;
      var uf = (P[0].uf || "").toUpperCase(),
        mn = (MOU.mnc || {})[uf] || {};
      return {
        endId:
          most(
            P.map(function (r) {
              return r.endId;
            })
          ) ||
          most(
            P.map(function (r) {
              return r.sf;
            })
          ),
        sf: most(
          P.map(function (r) {
            return r.sf;
          })
        ),
        uf: uf,
        city: P[0].mun || "",
        mncTim: mn.tim || "",
        mncVivo: mn.vivo || "",
        enb: int(
          most(
            P.map(function (r) {
              return r.enbId;
            })
          )
        ),
        tac: int(
          most(
            P.filter(function (r) {
              return !isIotRow(r);
            }).map(function (r) {
              return r.tac;
            })
          )
        )
      };
    },
    pingParse: pingParse,
    useEngDb: function () {
      return engFromDb(false);
    },
    _t: {
      parseMou: parseMou,
      readAll: readAll,
      model: function () {
        return model();
      },
      script: function () {
        return script(model());
      },
      state: S,
      tx: function () {
        return model().tx;
      },
      txScript: function () {
        return txScript(model().tx);
      },
      txPingScript: function () {
        var T = model().tx;
        return txPingOnlyOk(T) ? txPingScript(T) : "";
      },
      engCands: engCands,
      textRows: textRows,
      parseEngBook: parseEngBook,
      gwFind: gwFind,
      parseGwBook: parseGwBook,
      setEng: function (e) {
        ENG = e;
        render();
      }
    }
  };

  mouStatus();
  drawList();
  render();
  idbGet("engsi")
    .then(function (e) {
      if (e && e.sheets) {
        ENG = e;
        render();
      }
    })
    .catch(function () {});
  idbGet("mou")
    .then(function (m) {
      if (m && m.rows) {
        MOU = m;
        indexMou();
        buildSites();
        drawList();
        mouStatus();
        render();
        window.dispatchEvent(new Event("rs4g:mou"));
      }
    })
    .catch(function () {});
  if (loadedSite()) onLoaded();
})();
