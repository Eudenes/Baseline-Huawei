/* =====================================================================
   Aba Potência — limites de hardware conforme a documentação Huawei
   Fonte (pasta de documentação, SRAN16.1 / V100R016C10):
     • "<modelo> Technical Specifications" — tabela "Output power and carrier
       configurations" (Maximum Output Power = A x C W) e "TX/RX modes and capacity"
     • "Typical Power Configuration Reference for AAU (V100R016C10_07)" — potência
       por portadora em cada combinação (AAU5726, AAU5711/5711a, AAU5940, AAU5942, AAU3940)
     • "AAU5726 Technical Specifications (05)": 1800: 200 W · 2100: 200 W ·
       1800+2100: 300 W; LTE de 5 MHz no máximo 60 W; 2 LTE por banda; 2100: 2 UMTS + 2 LTE
     • Regras gerais (cap. "RF Output Power Configuration Rules"): 2 LTE na mesma
       banda → mesma densidade espectral (W/MHz); potência balanceada entre canais.
   Exposto como window.PW_HW. Não mexe em nada fora da aba Potência.
   ===================================================================== */
(function () {
  "use strict";

  // ---------- RRU / AAU convencional: potência máxima POR CANAL (W) ----------
  // b: banda → { ch: nº de canais TX, w: W por canal, lte: máx. portadoras LTE, umts: máx. portadoras UMTS }
  // sh: limite por canal quando 2+ bandas transmitem juntas (RRU multibanda)
  // opt: combinações por canal permitidas (AAU convencional dual-band) — [W banda1, W banda2]
  // noMulti: a doc não permite as duas bandas juntas neste módulo
  var D = "Technical Specifications (V100R016C10)";
  var DB = {
    RRU3203:  { doc: "RRU3203 " + D, b: { "700": { ch: 2, w: 40, lte: 2 } } },
    RRU3221:  { doc: "RRU3221 " + D, b: { "2600": { ch: 2, w: 40 } } },
    RRU3222:  { doc: "RRU3222 " + D, b: { "800": { ch: 2, w: 40 } } },
    RRU3230E: { doc: "RRU3230E " + D, b: { "1800": { ch: 2, w: 5, lte: 2 }, "2600": { ch: 2, w: 5, lte: 2 } } },
    RRU3232:  { doc: "RRU3232 " + D, b: { "1800": { ch: 4, w: 20 }, "2300": { ch: 4, w: 20 }, "2600": { ch: 4, w: 20 }, "3500": { ch: 4, w: 10 } } },
    RRU3240:  { doc: "RRU3240 " + D, b: { "2600": { ch: 2, w: 40 } } },
    RRU3251:  { doc: "RRU3251 " + D, b: { "2300": { ch: 2, w: 50 } } },
    RRU3253:  { doc: "RRU3253 " + D + " (8x16 W @ SA1)", b: { "2600": { ch: 8, w: 16 } } },
    RRU3269:  { doc: "RRU3269 " + D, b: { "700": { ch: 2, w: 60, lte: 2 } } },
    RRU3276:  { doc: "RRU3276 " + D, b: { "2300": { ch: 4, w: 40 }, "2600": { ch: 4, w: 40 } } },
    RRU3281:  { doc: "RRU3281 " + D, b: { "2600": { ch: 4, w: 40, lte: 3 } } },
    RRU3808:  { doc: "RRU3808 " + D, b: { "AWS": { ch: 2, w: 40, lte: 2 }, "2100": { ch: 2, w: 40 } } },
    RRU3826:  { doc: "RRU3826 " + D, b: { "2100": { ch: 1, w: 80 } } },
    RRU3853:  { doc: "RRU3853 " + D, b: { "2100": { ch: 2, w: 80 } } },
    RRU3908:  { doc: "RRU3908 V2 " + D, b: { "850": { ch: 2, w: 40 }, "900": { ch: 2, w: 40 } } },
    RRU3928:  { doc: "RRU3928 " + D, b: { "900": { ch: 2, w: 40, lte: 2 }, "1800": { ch: 2, w: 40, lte: 2 } } },
    RRU3929:  { doc: "RRU3929 " + D, b: { "900": { ch: 2, w: 60, lte: 2 }, "1800": { ch: 2, w: 60, lte: 2 } } },
    RRU3930E: { doc: "RRU3930E " + D, b: { "2100": { ch: 2, w: 5, lte: 2, umts: 4 } } },
    RRU3936:  { doc: "RRU3936 " + D, b: { "850": { ch: 1, w: 80, lte: 2 }, "900": { ch: 1, w: 80, lte: 2 }, "1800": { ch: 1, w: 80, lte: 2 }, "1900": { ch: 1, w: 80, lte: 2 } } },
    RRU3939:  { doc: "RRU3939 " + D, b: { "1800": { ch: 2, w: 60, lte: 2 } } },
    RRU3952:  { doc: "RRU3952 " + D, b: { "850": { ch: 2, w: 60, lte: 2 }, "2100": { ch: 2, w: 60, lte: 2, umts: 6 } } },
    RRU3952M: { doc: "RRU3952m " + D, b: { "1800": { ch: 2, w: 60 }, "2100": { ch: 2, w: 60, umts: 6 } }, noMulti: true },
    RRU3953:  { doc: "RRU3953 " + D, b: { "900": { ch: 2, w: 80, lte: 2 }, "1800": { ch: 2, w: 80, lte: 2 }, "1900": { ch: 2, w: 80, lte: 2 }, "2100": { ch: 2, w: 80, lte: 2, umts: 6 } } },
    RRU3959A: { doc: "RRU3959a " + D, b: { "900": { ch: 2, w: 60, lte: 2 }, "1800": { ch: 2, w: 60, lte: 2 }, "2100": { ch: 2, w: 60, lte: 2, umts: 6 } } },
    RRU3962:  { doc: "RRU3962 " + D, b: { "1800": { ch: 2, w: 80, lte: 2 }, "2100": { ch: 2, w: 80, lte: 2, umts: 6 } }, sh: [{ b: ["1800", "2100"], w: 80 }] },
    RRU3965:  { doc: "RRU3965 " + D, b: { "800": { ch: 2, w: 80, lte: 2 }, "900": { ch: 2, w: 80, lte: 2 } }, sh: [{ b: ["800", "900"], w: 80 }] },
    RRU3971A: { doc: "RRU3971a " + D, b: { "1800": { ch: 4, w: 40, lte: 2 } } },
    RRU5513T: { doc: "RRU5513t " + D, b: { "1800": { ch: 4, w: 60, lte: 2 }, "2100": { ch: 4, w: 60, lte: 2, umts: 8 }, "2600": { ch: 4, w: 40, lte: 3 } },
      sh: [{ b: ["1800", "2100", "2600"], w: 100 }, { b: ["1800", "2100"], w: 60 }, { b: ["1800", "2600"], w: 100 }, { b: ["2100", "2600"], w: 100 }] },
    RRU5901:  { doc: "RRU5901 " + D, b: { "1800": { ch: 4, w: 40, lte: 2 }, "2100": { ch: 4, w: 40, lte: 2, umts: 8 }, "AWS": { ch: 4, w: 40, lte: 3 } } },
    RRU5901N: { doc: "RRU5901N " + D, b: { "1800": { ch: 4, w: 40, lte: 2 } } },
    RRU5903W: { doc: "RRU5903w " + D, b: { "850": { ch: 2, w: 80, lte: 3 } } },
    RRU5904:  { doc: "RRU5904 " + D, b: { "1800": { ch: 4, w: 60, lte: 3 }, "2100": { ch: 4, w: 60, lte: 3, umts: 8 } } },
    RRU5909N: { doc: "RRU5909N " + D, b: { "1800": { ch: 2, w: 60, lte: 2 } } },
    RRU5909S: { doc: "RRU5909s " + D, b: { "1800": { ch: 2, w: 60, lte: 2 }, "2100": { ch: 2, w: 60, lte: 2, umts: 8 } } },
    // AAU convencionais (portas de antena, conta por canal) — Typical Power Configuration Reference for AAU
    AAU5940:  { doc: "Typical Power Configuration Reference for AAU — AAU5940 1800+2100", aau: true,
      b: { "1800": { ch: 2, w: 40 }, "2100": { ch: 2, w: 40 } }, opt: { pair: ["1800", "2100"], list: [[30, 30], [40, 15], [15, 40]] } },
    AAU5942:  { doc: "Typical Power Configuration Reference for AAU — AAU5942", aau: true,
      b: { "1800": { ch: 4, w: 30 }, "2100": { ch: 4, w: 30 }, "AWS": { ch: 4, w: 30 }, "1900": { ch: 4, w: 30 } },
      sh: [{ b: ["1800", "2100"], w: 40 }], opt: { pair: ["AWS", "1900"], list: [[20, 20], [30, 10], [10, 30]] } },
    AAU3940:  { doc: "Typical Power Configuration Reference for AAU — AAU3940 (2x40 W ou 2x30 W conforme o hardware)", aau: true, variant: true,
      b: { "1800": { ch: 2, w: 40 }, "2100": { ch: 2, w: 40 }, "AWS": { ch: 2, w: 40 }, "1900": { ch: 2, w: 40 } },
      sh: [{ b: ["1800", "2100"], w: 40 }, { b: ["AWS", "1900"], w: 40 }] },
    // Massive MIMO (feixe, potência da PORTADORA somando todos os canais)
    AAU5726:  { mm: true, ch: 32, tbl: ["T5726", "T5726AP"] },
    AAU5711A: { mm: true, ch: 32, tbl: ["T5711A"] },
    AAU5711:  { mm: true, ch: 32, tbl: ["T5711"] },
    AAU5733:  { mm: true, ch: 32, tbl: [], doc: "AAU5733 " + D + " — 2600: 240 W (sem tabela típica na pasta)" },
    AAU5972:  { mm: true, ch: 8, tbl: [], doc: "AAU5972 " + D + " — 1800: 8x30 W, SSB/DDB (sem cálculo automático)" }
  };

  // ---------- Tabelas típicas (Typical Power Configuration Reference for AAU, V100R016C10_07) ----------
  // linha: [nLTE banda A, W por portadora LTE A, bws A, nUMTS banda B, nLTE banda B, W por portadora UMTS, W por portadora LTE B, bws B]
  var B5 = ["5"], B10 = ["10", "15", "20"], BA = ["5", "10", "15", "20"];
  var T = {
    T5726: { A: "1800", B: "2100", tot: 300, max: { A: 200, B: 200 }, doc: "AAU5726 (1800+2100) — Technical Specifications (05) + Typical Power Configuration Reference for AAU (07)", rows: [
      [1, 60, B5, 0, 0, 0, 0, []], [1, 200, B10, 0, 0, 0, 0, []], [2, 60, B5, 0, 0, 0, 0, []], [2, 100, B10, 0, 0, 0, 0, []],
      [0, 0, [], 0, 1, 0, 60, B5], [0, 0, [], 0, 1, 0, 200, B10], [0, 0, [], 0, 2, 0, 60, B5], [0, 0, [], 0, 2, 0, 100, B10],
      [0, 0, [], 1, 1, 40, 60, B5], [0, 0, [], 1, 1, 40, 160, B10], [0, 0, [], 2, 1, 40, 60, B5], [0, 0, [], 2, 1, 40, 120, B10],
      [0, 0, [], 1, 2, 40, 80, BA], [0, 0, [], 2, 2, 20, 80, BA],
      [1, 60, B5, 0, 1, 0, 60, B5], [1, 150, BA, 0, 1, 0, 150, BA], [1, 100, BA, 0, 2, 0, 100, BA], [2, 100, BA, 0, 1, 0, 100, BA], [2, 75, BA, 0, 2, 0, 75, BA],
      [1, 60, B5, 1, 1, 40, 60, B5], [1, 130, BA, 1, 1, 40, 130, BA], [1, 60, B5, 2, 1, 40, 60, B5], [1, 120, BA, 2, 1, 30, 120, BA],
      [1, 80, BA, 1, 2, 40, 80, BA], [1, 80, BA, 2, 2, 20, 80, BA], [2, 90, BA, 1, 1, 30, 90, BA], [2, 70, BA, 1, 2, 20, 70, BA], [2, 65, BA, 2, 2, 20, 65, BA]
    ] },
    T5726AP: { A: "AWS", B: "1900", tot: 300, max: { A: 200, B: 200 }, doc: "AAU5726 (AWS+PCS) — Technical Specifications (05) + Typical Power Configuration Reference for AAU (07)", rows: [
      [1, 60, B5, 0, 0, 0, 0, []], [1, 200, B10, 0, 0, 0, 0, []], [2, 100, BA, 0, 0, 0, 0, []],
      [0, 0, [], 0, 1, 0, 60, B5], [0, 0, [], 0, 1, 0, 200, B10], [0, 0, [], 0, 2, 0, 100, BA],
      [0, 0, [], 1, 1, 40, 60, B5], [0, 0, [], 1, 1, 40, 160, B10], [0, 0, [], 2, 1, 40, 60, B5], [0, 0, [], 2, 1, 40, 120, B10],
      [0, 0, [], 1, 2, 40, 80, BA], [0, 0, [], 2, 2, 30, 70, BA],
      [1, 60, B5, 0, 1, 0, 60, B5], [1, 150, BA, 0, 1, 0, 150, BA], [1, 100, BA, 0, 2, 0, 100, BA], [2, 100, BA, 0, 1, 0, 100, BA], [2, 75, BA, 0, 2, 0, 75, BA],
      [1, 60, B5, 1, 1, 40, 60, B5], [1, 130, BA, 1, 1, 40, 130, BA], [1, 60, B5, 2, 1, 40, 60, B5], [1, 110, BA, 2, 1, 40, 110, BA],
      [1, 100, BA, 1, 2, 40, 80, BA], [1, 100, BA, 2, 2, 30, 70, BA], [2, 90, BA, 1, 1, 30, 90, BA], [2, 90, BA, 1, 2, 30, 65, BA], [2, 60, BA, 2, 2, 30, 60, BA]
    ] },
    T5711A: { A: "1800", A2: "2600", B: null, tot: 160, max: { A: 160 }, doc: "AAU5711a — Typical Power Configuration Reference for AAU (07): 1 LTE 160 W (32x5) · 2 LTE 80 W (32x2,5)", rows: [
      [1, 160, BA, 0, 0, 0, 0, []], [2, 80, BA, 0, 0, 0, 0, []]
    ] },
    T5711: { A: "1800", B: null, tot: 160, max: { A: 160 }, doc: "AAU5711 — Typical Power Configuration Reference for AAU (07): 1 LTE 160 W (32x5) · 2 LTE 80 W (32x2,5)", rows: [
      [1, 160, BA, 0, 0, 0, 0, []], [2, 80, BA, 0, 0, 0, 0, []]
    ] }
  };

  // ---------- utilidades ----------
  var KEYS = Object.keys(DB).sort(function (a, b) { return b.length - a.length; });
  function find(strs) {
    var s = (strs || []).filter(Boolean).join(" ").toUpperCase();
    if (!s) return null;
    for (var i = 0; i < KEYS.length; i++) {
      var k = KEYS[i], re = new RegExp("(^|[^A-Z0-9])" + k + "(?![A-Z0-9])");
      if (re.test(s)) return { key: k, hw: DB[k], name: k.replace(/([0-9])([A-Z])$/, function (m, a, b) { return a + b.toLowerCase(); }) };
    }
    return null;
  }
  // frequência (texto do LST CELL / UARFCN) → chave da doc
  function bandKey(freq, num) {
    var f = String(freq || "").toUpperCase(), n = String(num || "").replace(/^B/i, "");
    if (/1700\/2100|AWS/.test(f) || n === "4" || n === "66") return "AWS";
    if (/1900|PCS/.test(f) || n === "2" || n === "25") return "1900";
    var m = /^(\d{3,4})/.exec(f); if (m) return m[1];
    var byNum = { "1": "2100", "3": "1800", "5": "850", "7": "2600", "8": "900", "20": "800", "28": "700", "12": "700", "13": "700", "17": "700", "26": "850", "18": "850", "19": "850", "30": "2300", "40": "2300", "38": "2600", "41": "2600", "42": "3500", "43": "3700", "78": "3500" };
    return byNum[n] || "";
  }
  function bwMatch(list, bw) { return list.indexOf(String(bw)) !== -1 || (bw < 5 && list.indexOf("5") !== -1); }

  // ---------- Massive MIMO: escolhe a linha da tabela típica ----------
  // q = { A: [bw da portadora LTE…], B: [bw…], U: nº portadoras UMTS na banda B } (portadora = EARFCN distinto)
  function aauLookup(tblKey, q) {
    var t = T[tblKey]; if (!t) return null;
    var nA = q.A.length, nB = q.B.length, nU = q.U || 0, best = null;
    t.rows.forEach(function (r) {
      if (r[0] !== nA || r[3] !== nU || r[4] !== nB) return;
      if (!q.A.every(function (bw) { return bwMatch(r[2], bw); })) return;
      if (!q.B.every(function (bw) { return bwMatch(r[7], bw); })) return;
      var tot = r[0] * r[1] + r[3] * r[5] + r[4] * r[6];
      if (!best || tot > best.tot) best = { r: r, tot: tot };
    });
    if (!best) return { ok: false, t: t, err: "combinação " + nA + " LTE " + t.A + (t.B ? " + " + nU + " UMTS + " + nB + " LTE " + t.B : "") + " não existe na Typical Power Configuration" };
    var r = best.r, multi = (r[0] + r[4]) > 1;
    function cap(w, bw) { return multi && +bw === 5 ? Math.min(w, 60) : w; } // nota da doc: LTE 5 MHz ≤ 60 W com várias portadoras
    return { ok: true, t: t, row: r, lteA: q.A.map(function (bw) { return cap(r[1], bw); }), lteB: q.B.map(function (bw) { return cap(r[6], bw); }), umts: r[5], tot: best.tot,
      txt: (r[0] ? r[0] + "×LTE " + t.A + " " + fmtW(r[1]) + " W" : "") + (r[3] ? (r[0] ? " · " : "") + r[3] + "×UMTS " + t.B + " " + fmtW(r[5]) + " W" : "") + (r[4] ? (r[0] || r[3] ? " · " : "") + r[4] + "×LTE " + t.B + " " + fmtW(r[6]) + " W" : "") };
  }
  function fmtW(w) { return String(Math.round(w * 1000) / 1000).replace(".", ","); }

  // ---------- RRU / AAU convencional: divide a potência POR CANAL ----------
  // it: [{ id, band, wt }] portadoras LTE · cap: { banda: W disponível p/ LTE } · total: W disponível p/ LTE somando bandas (Infinity = bandas independentes)
  // devolve { id: W inteiro }
  function waterFill(it, cap, total) {
    var out = {}, fixed = {}, act = it.slice(), guard = 0;
    var bands = {}; it.forEach(function (x) { (bands[x.band] = bands[x.band] || []).push(x); });
    if (!isFinite(total)) {
      Object.keys(bands).forEach(function (b) { var s = bands[b].reduce(function (a, x) { return a + x.wt; }, 0); bands[b].forEach(function (x) { out[x.id] = Math.max(0, cap[b]) * x.wt / s; }); });
    } else {
      while (act.length && guard++ < 20) {
        var used = Object.keys(fixed).reduce(function (a, k) { return a + fixed[k]; }, 0), R = Math.max(0, total - used);
        var sw = act.reduce(function (a, x) { return a + x.wt; }, 0), viol = null;
        act.forEach(function (x) { out[x.id] = R * x.wt / sw; });
        Object.keys(bands).forEach(function (b) {
          var mine = act.filter(function (x) { return x.band === b; }); if (!mine.length) return;
          var s = mine.reduce(function (a, x) { return a + out[x.id]; }, 0), c = Math.max(0, cap[b]);
          if (s > c + 1e-9 && (!viol || s - c > viol.ex)) viol = { b: b, ex: s - c, c: c, mine: mine };
        });
        if (!viol) break;
        var sb = viol.mine.reduce(function (a, x) { return a + x.wt; }, 0);
        viol.mine.forEach(function (x) { fixed[x.id] = out[x.id] = viol.c * x.wt / sb; });
        act = act.filter(function (x) { return x.band !== viol.b; });
      }
    }
    // inteiros: arredonda para baixo e devolve os watts que sobram (maior fração primeiro) sem passar dos limites
    var flo = {}, frac = [];
    it.forEach(function (x) { flo[x.id] = Math.floor(out[x.id] + 1e-9); frac.push({ x: x, f: out[x.id] - flo[x.id] }); });
    frac.sort(function (a, b) { return b.f - a.f; });
    function bandSum(b) { return it.filter(function (x) { return x.band === b; }).reduce(function (a, x) { return a + flo[x.id]; }, 0); }
    function allSum() { return it.reduce(function (a, x) { return a + flo[x.id]; }, 0); }
    frac.forEach(function (o) {
      if (o.f < 0.5) return;
      if (bandSum(o.x.band) + 1 <= cap[o.x.band] + 1e-9 && (!isFinite(total) || allSum() + 1 <= total + 1e-9)) flo[o.x.id]++;
    });
    return flo;
  }

  window.PW_HW = { DB: DB, T: T, find: find, bandKey: bandKey, aauLookup: aauLookup, waterFill: waterFill, fmtW: fmtW };
})();
