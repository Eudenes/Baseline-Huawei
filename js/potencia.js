/* Aba 7 · Potência LTE (RS/PA/PB, window.PW_TOOL) e aba 11 · abertura da ferramenta de Relatórios (window.RS_TAB).
   (saiu do index.html na v7.45 — mesmo código, mesma ordem de carga) */
/* ================= Aba Potência (RS / PA / PB) — conta da planilha HUAWEI_CALCULO_POTENCIA ================= */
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
  var PA_LIST = [-6, -4.77, -3, -1.77, 0, 1, 2, 3];
  var PA_ENUM = {
    "-6": "DB_6_P_A",
    "-4.77": "DB_4DOT77_P_A",
    "-3": "DB_3_P_A",
    "-1.77": "DB_1DOT77_P_A",
    "0": "DB0_P_A",
    "1": "DB1_P_A",
    "2": "DB2_P_A",
    "3": "DB3_P_A"
  };
  // planilha "ref" H2:K5 — EB/EA (ρB/ρA) por PB e nº de portas
  var PB_RATIO = { 1: [1, 4 / 5, 3 / 5, 2 / 5], 2: [5 / 4, 1, 3 / 4, 1 / 2], 4: [5 / 4, 1, 3 / 4, 1 / 2] };
  var PB_TXT = { 1: ["1", "4/5", "3/5", "2/5"], 2: ["5/4", "1", "3/4", "1/2"], 4: ["5/4", "1", "3/4", "1/2"] };
  var RB = { "1.4": 6, "3": 15, "5": 25, "10": 50, "15": 75, "20": 100 };
  var BWN = { N6: 1.4, N15: 3, N25: 5, N50: 10, N75: 15, N100: 20 };
  var DEF = { pa: -3, pb: 1, split: "half", margin: 1, defW: 40, onlyChg: false, doc: true, iot: true };
  // Estado da aba (nomes curtos usados no arquivo todo):
  //   ed   = edições do usuário (g: padrão da seção 1; c: por célula; off: células fora do script; p3g: potência 3G no mesmo PA; opt: opções;
  //          n: 5G, W por canal pedidos em cada TRP)
  //   text = texto da Rodada 1 (PDSCHCFG, CELLDLPCPDSCHPA…)   sel = célula clicada   last = último resultado de compute() (R)
  //   sugOld = edições antes de aplicar a sugestão (botão Desfazer)
  //   Nas funções: R = resultado do compute (rows, iot, cur); r = uma linha/célula; M = PL_TOOL.powerModel(); g = ed.g
  var ed = { v: 2, g: clone(DEF), c: {}, off: {}, p3g: {}, opt: {}, n: {} },
    text = "",
    sel = null,
    last = null,
    sugOld = null;

  function clone(o) {
    return JSON.parse(JSON.stringify(o));
  }
  function num(v) {
    if (v == null) return null;
    var n = parseFloat(String(v).replace(",", "."));
    return isFinite(n) ? n : null;
  }
  function col(r, name) {
    var n = name.toLowerCase().replace(/[^a-z0-9]/g, "");
    for (var k in r) if (k.toLowerCase().replace(/[^a-z0-9]/g, "") === n) return r[k];
    return undefined;
  }
  // ROUND do Excel (meio para longe do zero)
  function xround(x, d) {
    var p = Math.pow(10, d),
      s = x < 0 ? -1 : 1;
    return (s * Math.round(Math.abs(x) * p + 1e-9)) / p;
  }
  function xrounddown(x, d) {
    var p = Math.pow(10, d),
      s = x < 0 ? -1 : 1;
    return (s * Math.floor(Math.abs(x) * p + 1e-9)) / p;
  }
  function fmt(n, d) {
    return n == null || !isFinite(n) ? "—" : (d == null ? String(n) : n.toFixed(d)).replace(".", ",");
  }
  function paKey(pa) {
    return String(+pa);
  }
  // largura de banda da célula em MHz a partir do valor do MML (N25, 5M, 20…)
  function bwMHz(raw) {
    var s = String(raw || "")
      .toUpperCase()
      .trim();
    if (!s || s === "NULL") return null;
    var m = /N(6|15|25|50|75|100)\b/.exec(s);
    if (m) return BWN["N" + m[1]];
    m = /(\d+(?:\.\d+)?)/.exec(s);
    if (!m) return null;
    var v = +m[1];
    return RB[String(v)] ? v : null;
  }
  // lê a potência da RRU na descrição do DSP BRDMFRINFO ("2x40W" → {n:2, w:40})
  function parseW(desc) {
    var d = String(desc || "");
    if (!d) return null;
    var m = /(\d+)\s*[x\*×]\s*(\d+(?:\.\d+)?)\s*W\b/i.exec(d);
    if (m) return { n: +m[1], w: +m[2], txt: m[0] };
    m = /\b(\d+(?:\.\d+)?)\s*W\b/i.exec(d);
    return m ? { n: null, w: +m[1], txt: m[0] } : null;
  }

  // ===== conta da planilha (aba gui) =====
  // P = potência POR PORTA (W). down = arredonda o RS para baixo (nunca passa da potência)
  // boost = CRS Power Boosting Amplitude (dB, LST PDSCHCFG): o CRS sai boost dB acima do RS e o eNodeB soma isso
  function calc(P, bw, ports, PA, PB, down, boost) {
    var nrb = RB[String(bw)],
      r = { nrb: nrb, P: P, bw: bw, ports: ports, pa: PA, pb: PB, boost: boost || 0 };
    r.rs = (down ? xrounddown : xround)(10 * Math.log10((P * 1000) / (nrb * 12 * Math.pow(10, PA / 10))), 1); // B11
    if (r.boost > 0) {
      // com boost o pior símbolo é o que tem CRS: RS = P / (NRB × soma do símbolo com CRS boostado)
      var gb = grid(ports, xrounddown(Math.pow(10, PA / 10), 5), PB_RATIO[ports][PB], r.boost),
        eb = 0,
        fb = 0;
      gb.forEach(function (row) {
        eb += row[0].v;
        fb += row[1].v;
      });
      r.rs = xrounddown(Math.min(r.rs, 10 * Math.log10((P * 1000 * 100) / (nrb * Math.max(eb, fb)))), 1);
    }
    r.rsMml = Math.round(r.rs * 10);
    r.rho = xrounddown(Math.pow(10, PA / 10), 5); // B15 PA/PRS
    r.pbr = PB_RATIO[ports][PB]; // B16 PB/PA
    r.rsMw = Math.pow(10, r.rs / 10); // B14
    r.eaMw = r.rsMw * Math.pow(10, PA / 10); // B17
    r.ebMw = r.eaMw * r.pbr; // B18
    r.grid = grid(ports, r.rho, r.pbr, r.boost);
    r.e19 = r.grid.reduce(function (s, row) {
      return s + row[0].v;
    }, 0);
    r.f19 = r.grid.reduce(function (s, row) {
      return s + row[1].v;
    }, 0);
    r.util = xround(Math.min(r.e19, r.f19) / Math.max(r.e19, r.f19), 2); // B22
    r.real = xround(symLoad(PA, PB, ports, r.boost).use, 2); // uso real (coluna Uso)
    r.rsOcc = (2 * r.rsMw * nrb) / (P * 1000 * 2); // B23
    r.eaOcc = (r.eaMw * 12 * nrb) / (P * 1000 * 2); // B24
    r.ebOcc = ports === 1 ? (r.ebMw * 10 * nrb) / (P * 1000 * 2) : (r.ebMw * 8 * nrb) / (P * 1000 * 2); // B25
    return r;
  }
  // E7:K18 — 12 subportadoras × 7 símbolos (RS = 100), fiel à planilha
  function grid(ports, rho, pbr, boost) {
    var g = [],
      RSV = 100 * Math.pow(10, (boost || 0) / 10);
    for (var sc = 1; sc <= 12; sc++) {
      var row = [];
      for (var sy = 1; sy <= 7; sy++) {
        var v, t;
        if (sy === 1 || sy === 5) {
          if (sc === 6 || sc === 12) {
            v = RSV;
            t = "rs";
          } else if (sc === 3 || sc === 9) {
            if (ports === 1) {
              v = 100 * pbr * rho;
              t = "b";
            } else {
              v = 0;
              t = "mute";
            }
          } else {
            v = 100 * rho * pbr;
            t = "b";
          }
        } else if (sy === 2 || sy === 6) {
          if ((sc === 3 || sc === 6 || sc === 9) && ports === 4) {
            v = 0;
            t = "mute";
          } else {
            v = 100 * rho;
            t = "a";
          }
        } else {
          v = 100 * rho;
          t = "a";
        }
        row.push({ v: v, t: t });
      }
      g.push(row);
    }
    return g;
  }
  // soma da potência nas 12 subportadoras (RS = 1) do símbolo sem CRS (a) e do símbolo com CRS (b), já com o boost.
  // use = min/max: 1 = o PA trabalha cheio nos dois símbolos (uso real do hardware, sem contar as portas em silêncio)
  function symLoad(PA, PB, ports, boost) {
    var rho = Math.pow(10, PA / 10),
      a = 12 * rho,
      b = 2 * Math.pow(10, (boost || 0) / 10) + (ports === 1 ? 10 : 8) * rho * PB_RATIO[ports][PB];
    return { a: a, b: b, use: Math.min(a, b) / Math.max(a, b) };
  }
  // PA/PB que mais aproveitam o PA para este nº de portas e este CRS Power Boosting.
  // Empate (ex.: sem boost −3/1, 0/0, −4,77/2 e −6/3 usam 100%): fica o que mantém os dados 3 dB abaixo do CRS no ar
  function bestPaPb(ports, boost) {
    var best = null;
    PA_LIST.forEach(function (pa) {
      [0, 1, 2, 3].forEach(function (pb) {
        var u = xround(symLoad(pa, pb, ports, boost).use, 2),
          d = Math.abs(pa - (boost || 0) + 3);
        if (!best || u > best.use || (u === best.use && d < best.d - 1e-9)) best = { pa: pa, pb: pb, use: u, d: d };
      });
    });
    return best;
  }
  // potência por canal (W) que um estado RS/PA/PB realmente usa (pior símbolo)
  function usedW(rsDbm, PA, PB, ports, nrb, boost) {
    if (rsDbm == null || PA == null || PB == null || !PB_RATIO[ports]) return null;
    var s = symLoad(PA, PB, ports, boost);
    return (Math.pow(10, rsDbm / 10) * nrb * Math.max(s.a, s.b)) / 1000;
  }

  // ===== leitura da situação atual =====
  function readCurrent(t) {
    var out = {},
      P = window.PL_TOOL,
      found = { pd: false, pa: false };
    if (!P || !P.parseTitled || !t) return { cells: out, found: found };
    var a = P.parseTitled(t, "List PDSCH Configuration");
    (a ? a.rows : []).forEach(function (r) {
      var id = col(r, "Local cell ID");
      if (id == null || id === "") return;
      found.pd = true;
      var o = out[id] || (out[id] = {});
      var rs = num(col(r, "Reference signal power(0.1dBm)"));
      o.rs = rs == null ? null : rs / 10;
      o.rsMml = rs;
      o.pb = num(col(r, "PB"));
      o.boost = num(col(r, "CRS Power Boosting Amplitude")) || 0;
    });
    var dc = P.parseTitled(t, "Display dynamic parameters of cells");
    (dc ? dc.rows : []).forEach(function (r) {
      var id = col(r, "Local Cell ID");
      if (id == null || id === "") return;
      var o = out[id] || (out[id] = {});
      o.state = String(col(r, "Cell instance state") || "");
      o.why = String(col(r, "Reason for latest state change") || "");
    });
    var b = P.parseTitled(t, "List Pa parameters for PDSCH power control");
    (b ? b.rows : []).forEach(function (r) {
      var id = col(r, "Local cell ID");
      if (id == null || id === "") return;
      found.pa = true;
      var o = out[id] || (out[id] = {});
      o.pa = num(col(r, "PA for even power distribution(dB)"));
    });
    return { cells: out, found: found };
  }

  // ===== modelo =====
  function okMp(v) {
    var d = num(v);
    return d != null && d > 0 && d < 650 ? d : null;
  } // 0,1 dBm (65535 = vazio)
  var noMp = [];
  function akey(a) {
    return a.k + "#" + a.ch;
  }
  // duas células compartilham o mesmo PA? (mesmas portas de antena ou, sem portas, a mesma RRU)
  // potência por porta da portadora NB-IoT a partir do RS atual dela (PDSCHCFG, 0,1 dBm): 1 PRB = 12 subportadoras.
  // NPDSCH com PA < 0 fica abaixo do NRS → o pior símbolo é o do NRS (12 × NRS); PA > 0 sobe junto. Devolve { w, txt } ou null.
  function iotPower(cu) {
    if (!cu || cu.rsMml == null || isNaN(+cu.rsMml)) return null;
    var rs = +cu.rsMml / 10,
      pa = cu.pa != null && !isNaN(+cu.pa) ? +cu.pa : 0,
      re = Math.pow(10, rs / 10) * Math.max(1, Math.pow(10, pa / 10)), // mW por subportadora (pior caso)
      w = (re * 12) / 1000;
    return { w: w, txt: fmt(rs, 1) + " dBm × 12 = " + fmt(xround(w, 2)) + " W" };
  }
  // máximo da doc para a âncora NB-IoT, tirado da LTE que divide a porta com ela (texto da linha do NB-IoT)
  function iotDocTxt(R, c) {
    var r = R.rows.filter(function (x) {
      return x.iotMax && overlap(x.c, c);
    })[0];
    return r ? " · máx. doc " + fmt(r.iotMax.c) + " W (LTE " + r.bw + " MHz, " + fmt(r.iotMax.b) + " W L+M)" : "";
  }
  function overlap(x, y) {
    if (x.ants.length && y.ants.length) {
      var s = {};
      x.ants.forEach(function (a) {
        s[akey(a)] = 1;
      });
      return y.ants.some(function (a) {
        return s[akey(a)];
      });
    }
    return x.secs.some(function (s) {
      return y.secs.indexOf(s) !== -1;
    });
  }
  function isAau(u) {
    return /AAU|AIRU/i.test([u.model, u.type, u.desc].join(" "));
  }

  // Max Output Power (0,1 dBm) de uma célula 3G — prioridade: LST ULOCELL:MODE=LOCALCELL (rodada 2) → ULOCELLSECTOREQM
  // (setor em comum com a célula LTE, se houver) → LST ULOCELL (rodada 1). 65535 = não configurado
  function umtsMp(u, secsPref, locMp) {
    var mp = okMp(u.locMp);
    if (mp == null && secsPref)
      u.secs.forEach(function (s) {
        if (mp == null && secsPref.indexOf(s) !== -1) mp = okMp(u.mp[s]);
      });
    if (mp == null)
      Object.keys(u.mp).some(function (s) {
        mp = okMp(u.mp[s]);
        return mp != null;
      });
    if (mp == null) mp = okMp(locMp[u.id]);
    return mp;
  }
  function fmtP(w) {
    return w < 1 ? fmt(xround(w * 1000, 1)) + " mW" : fmt(w) + " W";
  }
  function mpW(d) {
    return Math.pow(10, d / 100) / 1000;
  } // 0,1 dBm → W
  function wMp(w) {
    return Math.round(100 * Math.log10(w * 1000));
  } // W → 0,1 dBm
  function plan3g(k) {
    var p = (ed.p3g || {})[k];
    return p && +p.n > 0 ? { n: Math.floor(+p.n), w: +p.w > 0 ? +p.w : null, b: p.b || "" } : null;
  }

  // ===== limites da documentação Huawei por RRU/AAU (js/pw_hw.js) =====
  function docModel(M, lte, locMp) {
    var HW = window.PW_HW,
      out = {};
    if (!HW || ed.g.doc === false) return out;
    var bk = function (c) {
      return HW.bandKey(c.freq, c.band);
    };
    var keys = {};
    lte.concat(M.umts).forEach(function (c) {
      c.rrus.forEach(function (k) {
        keys[k] = 1;
      });
    });
    Object.keys(ed.p3g || {}).forEach(function (k) {
      if (M.rrus[k]) keys[k] = 1;
    });
    Object.keys(keys).forEach(function (k) {
      var u = M.rrus[k];
      if (!u) return;
      var f = HW.find([u.model, u.desc, u.name, u.type]);
      var L = lte.filter(function (c) {
          return c.rrus.indexOf(k) !== -1;
        }),
        U = M.umts.filter(function (c) {
          return c.rrus.indexOf(k) !== -1;
        });
      var d = {
        k: k,
        u: u,
        f: f,
        L: L,
        U: U,
        plan: plan3g(k),
        warn: [],
        info: [],
        err: null,
        cell: {},
        src: {},
        mode: f ? (f.hw.mm ? "mm" : "rru") : "none",
        bands: [],
        cap: []
      };
      out[k] = d;
      if (!f) return;
      var hw = f.hw,
        bandsL = {},
        bandsU = {};
      L.forEach(function (c) {
        var b = bk(c);
        (bandsL[b] = bandsL[b] || []).push(c);
      });
      U.forEach(function (c) {
        var b = bk(c);
        (bandsU[b] = bandsU[b] || []).push(c);
      });
      // bandas onde dá para planejar 3G
      var inUse = Object.keys(bandsL).concat(Object.keys(bandsU)).filter(Boolean);
      if (hw.mm) {
        var tks = (hw.tbl || [])
          .map(function (t) {
            return HW.T[t];
          })
          .filter(function (t) {
            return t && t.B;
          });
        var tUse = tks.filter(function (t) {
          return (
            inUse.length &&
            inUse.every(function (b) {
              return HW.inT(t, b);
            })
          );
        });
        d.umtsBands = (tUse.length ? tUse : tks).map(function (t) {
          return t.B;
        });
      } else {
        // RRU/AAU de uma banda só: 3G só na banda que ela já usa; multibanda: bandas que a doc deixa juntas
        var okB = {};
        inUse.forEach(function (b) {
          okB[b] = 1;
        });
        (hw.sh || []).forEach(function (x) {
          if (
            inUse.every(function (b) {
              return x.b.indexOf(b) !== -1;
            })
          )
            x.b.forEach(function (b) {
              okB[b] = 1;
            });
        });
        if (
          hw.opt &&
          inUse.every(function (b) {
            return hw.opt.pair.indexOf(b) !== -1;
          })
        )
          hw.opt.pair.forEach(function (b) {
            okB[b] = 1;
          });
        if (!inUse.length)
          Object.keys(hw.b).forEach(function (b) {
            okB[b] = 1;
          });
        d.umtsBands = Object.keys(hw.b).filter(function (b) {
          return hw.b[b].umts && okB[b];
        });
      }
      if (d.plan && !d.plan.b) d.plan.b = d.umtsBands.indexOf("2100") !== -1 ? "2100" : d.umtsBands[0] || "";
      if (d.plan && d.plan.b && d.umtsBands.indexOf(d.plan.b) === -1)
        d.warn.push("3G planejado na " + d.plan.b + ": a doc do " + f.name + " não prevê UMTS nessa banda");
      var all = {};
      Object.keys(bandsL)
        .concat(Object.keys(bandsU))
        .forEach(function (b) {
          all[b] = 1;
        });
      if (d.plan && d.plan.b) all[d.plan.b] = 1;
      d.bands = Object.keys(all).filter(Boolean).sort();
      var abs3g = ((ed.p3g || {})[k] || {}).abs;
      var nU = function (b) {
        return abs3g != null && hw.mm ? abs3g : (bandsU[b] || []).length + (d.plan && d.plan.b === b ? d.plan.n : 0);
      };
      // agrupa células por portadora (DL EARFCN); célula sem EARFCN fica sozinha
      var carriers = function (cs) {
        var e = {};
        cs.forEach(function (c) {
          var key = c.dl || "cel" + c.id;
          (e[key] = e[key] || []).push(c);
        });
        return e;
      };

      if (hw.mm) {
        // ---------- Massive MIMO: potência da portadora pela Typical Power Configuration ----------
        var tk = null;
        (hw.tbl || []).forEach(function (t) {
          var tt = HW.T[t];
          if (
            tt &&
            !tk &&
            d.bands.every(function (b) {
              return HW.inT(tt, b);
            })
          )
            tk = t;
        });
        if (!tk) {
          d.err =
            (hw.doc || f.name) +
            (hw.tbl && hw.tbl.length ? " — bandas " + d.bands.join("+") + " fora da doc" : "") +
            " → digite a potência da célula";
          return;
        }
        var t = HW.T[tk];
        d.doc = t.doc;
        d.tbl = tk;
        // AAU de potência única (AAU5733) ou estimada (AAU5768): NR FDD na mesma AAU gasta os mesmos W e a aba não lê a potência do NR
        var nrs =
          t.pool || t.est
            ? (M.nr || []).filter(function (c) {
                return c.rrus.indexOf(k) !== -1;
              })
            : [];
        if (nrs.length) {
          d.err =
            "NR FDD " +
            nrs
              .map(function (c) {
                return c.id;
              })
              .join("+") +
            " divide os " +
            t.tot +
            " W da " +
            f.name +
            " → digite a potência da célula LTE";
          return;
        }
        var inA = function (b) {
          return HW.inA(t, b);
        };
        var eA = {},
          eB = {};
        L.forEach(function (c) {
          var key = c.dl || "cel" + c.id,
            m = inA(bk(c)) ? eA : eB;
          (m[key] = m[key] || []).push(c);
        });
        d.carrier = {};
        var ka = Object.keys(eA),
          kb = Object.keys(eB);
        // maior banda (MHz) entre as células de uma portadora
        var bwOf = function (cs) {
          return Math.max.apply(
            null,
            cs.map(function (c) {
              return bwMHz(c.bwRaw) || 0;
            })
          );
        };
        var q = {
          A: ka.map(function (x) {
            return bwOf(eA[x]);
          }),
          B: kb.map(function (x) {
            return bwOf(eB[x]);
          }),
          U: t.B ? nU(t.B) : 0,
          labelA: t.As
            ? d.bands.filter(function (b) {
                return inA(b);
              })[0] || t.A
            : t.A
        };
        var maxA = t.maxA || (t.As ? t.rows.length : 2);
        if (q.A.length > maxA || q.B.length > 2)
          d.warn.push("doc: máx. " + maxA + " portadoras LTE por banda (" + (q.A.length + q.B.length) + " EARFCNs nesta AAU)");
        if (q.U > 2) d.warn.push("doc: máx. 2 portadoras UMTS na " + t.B + " (" + q.U + " configuradas/planejadas)");
        d.cap.push(
          "LTE " +
            q.labelA +
            ": " +
            q.A.length +
            "/" +
            maxA +
            (t.B ? " · UMTS " + t.B + ": " + q.U + "/2 · LTE " + t.B + ": " + q.B.length + "/2" : "")
        );
        var lk = HW.aauLookup(tk, q);
        if (!lk || !lk.ok) {
          d.err = (lk ? lk.err : "sem tabela") + " — confira a capacidade ou digite a potência";
          return;
        }
        d.row = lk;
        d.umtsDoc = lk.umts;
        if (t.pool) {
          d.info.push(
            t.pool + " W no total ÷ " + q.A.length + " portadora(s): calculado, a Typical Power Configuration não traz a " + f.name
          );
          if (q.A.indexOf(5) !== -1) d.warn.push("LTE 5 MHz limitado a 60 W por segurança (regra da AAU5726) — confirme para a " + f.name);
        }
        if (t.est)
          d.warn.push(
            f.name +
              ": divisão ESTIMADA, sem manual Huawei (" +
              t.tot +
              " W no total; usa até " +
              t.both +
              " W com as duas bandas, o teto visto na rede; " +
              t.A +
              ": " +
              t.max.A +
              " W, " +
              t.B +
              ": " +
              t.max.B +
              " W) — confirme antes de aplicar"
          );
        // divide a potência do canal entre as portadoras que dividem o PA (igual, proporcional à banda ou manual)
        // respeitando o limite por canal da documentação Huawei
        // pool: W que as portadoras desta banda dividem (AAU5733: total da AAU; AAU5768: soma da banda, lk.sumA/lk.sumB)
        function put(keys, ex, ws0, band, pool) {
          var ws = ws0.slice();
          // 2 LTE na mesma banda com bandas diferentes: "proporcional à banda" = mesma densidade (W/MHz), sem passar do máximo da doc
          // (AAU com pool, como a AAU5733 e a AAU5768: sempre assim — os W totais são os mesmos e o RS das portadoras fica igual)
          if ((ed.g.split === "bw" || pool) && keys.length > 1) {
            var bws = keys.map(function (x) {
                return bwOf(ex[x]) || 1;
              }),
              psd = Math.min.apply(
                null,
                ws.map(function (w, i) {
                  return w / bws[i];
                })
              );
            // com pool a densidade sai do total ÷ soma das larguras (20 + 10 MHz = 2/3 + 1/3); 5 MHz continua ≤ 60 W
            if (pool) {
              psd =
                pool /
                bws.reduce(function (a, b) {
                  return a + b;
                }, 0);
              if (bws.indexOf(5) !== -1) psd = Math.min(psd, 60 / 5);
            }
            if (
              ws.some(function (w, i) {
                return Math.abs(w - psd * bws[i]) > 1e-9;
              })
            ) {
              ws = bws.map(function (b) {
                return psd * b;
              });
              (pool ? d.info : d.warn).push(band + ": mesma densidade " + HW.fmtW(psd) + " W/MHz (regra da doc p/ 2 LTE)");
            }
          }
          keys.forEach(function (x, i) {
            var cs = ex[x],
              w = ws[i];
            cs.forEach(function (c) {
              d.cell[c.id] = w / cs.length;
              d.carrier[c.id] = w;
              d.src[c.id] =
                (t.pool ? "calculado (" + t.pool + " W no total): portadora " : t.est ? "estimativa: portadora " : "doc: portadora ") +
                band +
                " = " +
                HW.fmtW(w) +
                " W (" +
                hw.ch +
                " × " +
                HW.fmtW(w / hw.ch) +
                " W)" +
                (cs.length > 1 ? " ÷ " + cs.length + " células no mesmo EARFCN" : "");
            });
            if (cs.length > 1)
              d.warn.push(
                "EARFCN " +
                  x +
                  " com " +
                  cs.length +
                  " células (" +
                  cs
                    .map(function (c) {
                      return c.id;
                    })
                    .join("+") +
                  "): potência da portadora dividida entre elas — confira (sector split)"
              );
          });
        }
        put(ka, eA, lk.lteA, q.labelA, t.pool || (t.bandShare && lk.sumA));
        put(kb, eB, lk.lteB, t.B || "", t.bandShare && lk.sumB);
        // 3G existente acima do documentado
        d.nU = q.U;
        d.uCur = 0;
        (t.B ? bandsU[t.B] || [] : []).forEach(function (uc) {
          var mp = umtsMp(uc, null, locMp);
          if (mp == null) {
            d.warn.push("3G " + uc.id + ": sem Max Output Power lido");
            return;
          }
          var w = mpW(mp);
          d.uCur += w;
          if (w > lk.umts + 0.5)
            d.warn.push("3G " + uc.id + ": " + fmt(w, 1) + " W configurado > " + HW.fmtW(lk.umts) + " W da doc nesta combinação");
        });
        return;
      }

      // ---------- RRU / AAU convencional: limite por canal ----------
      d.doc = hw.doc;
      var bad = d.bands.filter(function (b) {
        return !hw.b[b];
      });
      if (bad.length) {
        d.err = "banda " + bad.join("/") + " não consta na doc do " + f.name + " (" + Object.keys(hw.b).join(", ") + ")";
        return;
      }
      if (hw.noMulti && d.bands.length > 1) {
        d.err = "doc: " + f.name + " não opera " + d.bands.join("+") + " ao mesmo tempo (N/A)";
        return;
      }
      var pw = parseW(u.desc);
      d.bandW = {};
      d.bands.forEach(function (b) {
        var w = hw.b[b].w;
        if (hw.variant && pw && pw.w > 0 && pw.w < w) w = pw.w; // AAU3940 2x30 W
        if (pw && pw.w > 0 && pw.w !== hw.b[b].w && pw.w !== hw.tot && !hw.variant && !(pw.n && pw.n !== hw.b[b].ch))
          d.warn.push("BRDMFRINFO diz " + pw.txt + ", doc diz " + hw.b[b].ch + "x" + hw.b[b].w + " W — usei a doc");
        var disc = w > 40 && !hw.plate ? ed.g.margin : 0;
        d.bandW[b] = w - disc;
        d.cap.push(b + ": " + hw.b[b].ch + "x" + fmtP(w) + (disc ? " − " + disc : ""));
        var nl = Object.keys(carriers(bandsL[b] || [])).length;
        if (hw.b[b].lte && nl > hw.b[b].lte) d.warn.push("doc: máx. " + hw.b[b].lte + " LTE na " + b + " (" + nl + " EARFCNs)");
        if (nU(b) && hw.b[b].umts && nU(b) > hw.b[b].umts) d.warn.push("doc: máx. " + hw.b[b].umts + " UMTS na " + b + " (" + nU(b) + ")");
        if (nU(b) && !hw.b[b].umts && !(bandsU[b] || []).length) d.warn.push("doc: sem UMTS previsto na " + b);
      });
      // UMTS por canal em cada banda (existente + planejado)
      d.uw = {};
      d.utxt = {};
      d.bands.forEach(function (b) {
        var w = 0,
          tx = [];
        (bandsU[b] || []).forEach(function (uc) {
          var mp = umtsMp(uc, null, locMp);
          if (mp == null) {
            tx.push("3G " + uc.id + ": sem Max Output Power");
            return;
          }
          w += mpW(mp);
          tx.push("3G " + uc.id + ": " + fmt(mp / 10, 1) + " dBm = " + fmt(mpW(mp), 1) + " W");
        });
        if (d.plan && d.plan.b === b) {
          if (d.plan.w) {
            w += d.plan.n * d.plan.w;
            tx.push("3G planejado: " + d.plan.n + " × " + fmt(d.plan.w) + " W");
          } else d.warn.push("3G planejado na " + b + ": informe os W por portadora");
        }
        // 3G digitado na coluna "3G (W)" de uma célula desta banda (ex.: UMTS que vai entrar) substitui o lido
        var typed = L.filter(function (c) {
          return bk(c) === b && ed.c[c.id] && ed.c[c.id].umts != null && ed.c[c.id].umts !== "";
        }).map(function (c) {
          return +ed.c[c.id].umts;
        });
        if (typed.length) {
          w = Math.max.apply(null, typed);
          tx.push("3G digitado: " + fmt(w) + " W");
        }
        d.uw[b] = w >= 1 ? xround(w, 1) : xround(w, 3);
        d.utxt[b] = tx.join(" · ");
        // LampSite: UMTS + LTE na mesma banda → a doc dá a potência LTE por canal já separada do UMTS
        var hb = hw.b[b];
        if (hb.ul != null && nU(b) > 0) {
          d.ulRule = d.ulRule || {};
          d.ulRule[b] = true;
          d.bandW[b] = hb.ul;
          d.cap.push(b + " com UMTS: LTE " + hb.ch + "x" + fmtP(hb.ul));
        }
      });
      // várias bandas no mesmo PA: divide pela regra da doc
      var shared = null,
        opt = null;
      if (d.bands.length > 1) {
        if (
          hw.opt &&
          hw.opt.pair.every(function (b) {
            return d.bands.indexOf(b) !== -1;
          }) &&
          d.bands.length === 2
        ) {
          var oi = +((ed.opt || {})[k] || 0);
          if (!hw.opt.list[oi]) oi = 0;
          opt = hw.opt.list[oi];
          d.optIdx = oi;
          hw.opt.pair.forEach(function (b, i) {
            d.bandW[b] = Math.min(d.bandW[b], opt[i]);
          });
          d.cap.push(
            "combinação da doc: " +
              hw.opt.pair
                .map(function (b, i) {
                  return b + " " + hw.b[b].ch + "x" + opt[i] + " W";
                })
                .join(" + ")
          );
        } else if (hw.sh) {
          var best = null;
          hw.sh.forEach(function (x) {
            if (
              d.bands.every(function (b) {
                return x.b.indexOf(b) !== -1;
              }) &&
              (!best || x.b.length < best.b.length)
            )
              best = x;
          });
          if (best) {
            shared = best.w - (best.w > 40 ? ed.g.margin : 0);
            d.cap.push(
              best.b.join("+") +
                " juntas: " +
                hw.b[d.bands[0]].ch +
                "x" +
                best.w +
                " W" +
                (best.w > 40 && ed.g.margin ? " − " + ed.g.margin : "")
            );
          }
        }
        d.multi = true;
        d.shared = shared;
        if (!opt && shared == null) d.indep = true; // a doc não fala em limite conjunto: cada banda com o seu
        if (!d.indep) {
          var it = L.map(function (c) {
            return { id: c.id, band: bk(c), wt: ed.g.split === "bw" || hw.plate ? bwMHz(c.bwRaw) || 1 : 1 };
          });
          var cap = {};
          d.bands.forEach(function (b) {
            cap[b] = d.bandW[b] - (d.uw[b] || 0);
          });
          var tot =
            shared == null
              ? Infinity
              : shared -
                d.bands.reduce(function (a, b) {
                  return a + (d.uw[b] || 0);
                }, 0);
          var al = hw.pair
            ? window.PW_HW.pairFill(
                it,
                cap,
                tot,
                hw.pair,
                hw.pair.w -
                  ed.g.margin -
                  hw.pair.b.reduce(function (a, b) {
                    return a + (d.uw[b] || 0);
                  }, 0)
              )
            : window.PW_HW.waterFill(it, cap, tot);
          L.forEach(function (c) {
            d.cell[c.id] = al[c.id];
            d.src[c.id] =
              "doc " +
              f.name +
              ": " +
              d.bands
                .map(function (b) {
                  return b + " ≤ " + fmt(d.bandW[b]) + " W" + (d.uw[b] ? " (3G " + fmt(d.uw[b], 1) + ")" : "");
                })
                .join(" · ") +
              (shared != null ? " · juntas ≤ " + fmt(shared) + " W/canal" : "") +
              " → " +
              fmt(al[c.id]) +
              " W";
          });
          var negs = d.bands.filter(function (b) {
            return cap[b] < 0;
          });
          if (negs.length || tot < 0) d.err = "3G ocupa mais que o limite da doc (" + (negs.length ? negs.join("/") : "total") + ")";
        }
      }
    });
    return out;
  }

  // conta principal da aba: para cada célula LTE calcula RS/PA/PB propostos a partir da potência da RRU,
  // das portas, da banda e do que divide o PA (3G e outras LTE); compara com o atual (PDSCHCFG/CELLDLPCPDSCHPA)
  function compute() {
    if (!window.PL_TOOL || !window.PL_TOOL.powerModel) return null;
    var M = window.PL_TOOL.powerModel(),
      cur = readCurrent(text),
      g = ed.g;
    var lte = M.cells.filter(function (c) {
      return c.tech === "LTE";
    });
    var iot = M.cells.filter(function (c) {
      return c.tech === "NB-IoT";
    });
    var bandsByRru = {};
    lte.concat(M.umts).forEach(function (c) {
      var b = c.freq || c.band;
      if (!b) return;
      c.rrus.forEach(function (k) {
        var s = bandsByRru[k] || (bandsByRru[k] = []);
        if (s.indexOf(b) === -1) s.push(b);
      });
    });
    var locMp = ulocellMaxPower(text);
    noMp = [];
    var DK = docModel(M, lte, locMp),
      HW = window.PW_HW;
    var rows = lte.map(function (c) {
      var e = ed.c[c.id] || {},
        flags = [],
        block = null,
        warn = false,
        manNeed = null;
      var r = { id: c.id, name: c.name, band: c.band, freq: c.freq, txrx: c.txrx, c: c, e: e, flags: flags, cur: cur.cells[c.id] || {} };
      r.man = e.w != null && e.w !== "";
      r.bw = bwMHz(c.bwRaw);
      r.ports = c.ports;
      var dks = c.rrus
        .map(function (k) {
          return DK[k];
        })
        .filter(Boolean);
      var dmm = dks.filter(function (d) {
        return d.mode === "mm";
      })[0];
      var bkey = HW ? HW.bandKey(c.freq, c.band) : "";
      r.doc = dks.filter(function (d) {
        return d.mode !== "none";
      });
      if (!r.bw) {
        block = "sem banda (LST CELL)";
      }
      // RRU
      var us = c.rrus
        .map(function (k) {
          return M.rrus[k];
        })
        .filter(Boolean);
      r.rru = us;

      if (dmm) {
        // ===== AAU Massive MIMO: potência total da célula (soma dos canais) pela doc =====
        r.mm = true;
        var crs = /(\d)/.exec(String(c.crs || ""));
        r.ports = crs && PB_RATIO[+crs[1]] ? +crs[1] : 4;
        if (!crs) flags.push(["i", "AAU " + c.txrx + ": CRS " + r.ports + " portas (padrão; sem 'CRS Port Number' no LST CELL)"]);
        else flags.push(["i", "AAU " + (c.txrx || "") + " · CRS " + r.ports + "P"]);
        r.rruU = dmm.u;
        r.n = dmm.L.length;
        r.share = dmm.L;
        r.umts = [];
        r.umtsAuto = 0;
        r.umtsW = 0;
        r.umtsTxt = "";
        r.u3g = dmm.nU != null ? dmm.nU : dmm.U.length;
        r.u3gW = dmm.row ? dmm.row.umts : null;
        r.u3gMan = ((ed.p3g || {})[dmm.k] || {}).abs != null;
        if (dmm.err) {
          manNeed = dmm.err;
          r.rruW = null;
          r.autoW = null;
          r.rruSrc = dmm.err;
        } else {
          r.rruW = dmm.carrier[c.id];
          r.autoW = xround(dmm.cell[c.id], 2);
          r.rruSrc = dmm.src[c.id];
          var tAll =
            dmm.L.reduce(function (a, o) {
              return a + (dmm.cell[o.id] || 0);
            }, 0) +
            (dmm.row.umts || 0) * (dmm.nU || 0);
          r.splitTxt =
            "AAU: " +
            fmt(xround(tAll, 1)) +
            "/" +
            dmm.row.t.tot +
            " W" +
            (dmm.cell[c.id] !== dmm.carrier[c.id] ? " · ÷" + Math.round(dmm.carrier[c.id] / dmm.cell[c.id]) : "");
          if (dmm.row.t.est) r.est = dmm.f.name; // modelo com limite estimado: aviso no topo da aba
          if (!dmm.row.t.pool) flags.push(["d", (dmm.row.t.est ? "estimativa " : "doc ") + dmm.f.name + ": " + dmm.row.txt, "hw"]);
        }
        dmm.info.forEach(function (w) {
          flags.push(["i", w, "hw"]);
        });
        dmm.warn.forEach(function (w) {
          flags.push(["w", w, "hw"]);
        });
        if (dmm.warn.length) warn = true;
        r.W = r.man ? +e.w : r.autoW;
        var pool = dmm.tbl && HW.T[dmm.tbl].pool ? HW.T[dmm.tbl] : null;
        if (pool) {
          // AAU5733: confere a soma das células (digitadas + automáticas) com o total e o mínimo por portadora (total/16)
          var usedOf = function (o) {
            var x = ed.c[o.id] || {};
            return x.w != null && x.w !== "" ? +x.w : dmm.cell[o.id] || 0;
          };
          var sumW = function (list) {
            return list.reduce(function (a, o) {
              return a + usedOf(o);
            }, 0);
          };
          var all = sumW(dmm.L),
            mine = sumW(
              dmm.L.filter(function (o) {
                return o.id === c.id || (c.dl && o.dl === c.dl);
              })
            );
          if (all > pool.pool + 1e-6) {
            flags.push(["w", "soma das células LTE = " + fmt(xround(all, 1)) + " W, acima dos " + pool.pool + " W da AAU"]);
            warn = true;
          }
          if (mine > 0 && mine < pool.minW - 1e-6) {
            flags.push(["w", "portadora com " + fmt(xround(mine, 1)) + " W, abaixo do mínimo da doc (" + pool.minW + " W = total ÷ 16)"]);
            warn = true;
          }
        } else if (r.man && dmm.carrier && dmm.carrier[c.id] && +e.w > dmm.carrier[c.id] + 1e-9) {
          flags.push(["w", (dmm.row && dmm.row.t.est ? "acima da estimativa (" : "acima da doc (") + HW.fmtW(dmm.carrier[c.id]) + " W)"]);
          warn = true;
        }
      } else {
        if (r.ports == null) {
          var nTx = {};
          c.ants.forEach(function (a) {
            nTx[akey(a)] = 1;
          });
          var n = Object.keys(nTx).length;
          r.ports = n === 1 || n === 2 || n === 4 ? n : 2;
          flags.push(["w", "portas deduzidas: " + r.ports + "T"]);
          warn = true;
        }
        var dr = dks.filter(function (d) {
          return d.mode === "rru";
        });
        if (
          (us.some(isAau) ||
            c.ants.some(function (a) {
              return a.ch === "BEAM";
            })) &&
          !dr.length
        )
          manNeed =
            ed.g.doc === false
              ? 'AAU — ligue "Limites da documentação Huawei" ou digite a potência'
              : "AAU sem tabela de potência na documentação — digite a potência";
        var multi = c.rrus.some(function (k) {
          return (bandsByRru[k] || []).length > 1;
        });
        var docMulti = dr.some(function (d) {
          return d.multi && !d.indep;
        });
        r.docMulti = docMulti;
        // RRU com limite lido na etiqueta do manual (hw.plate): divide pela largura; limite conjunto estimado → aviso no topo
        var plate = dr.some(function (d) {
          return d.f && d.f.hw.plate;
        });
        dr.forEach(function (d) {
          if (docMulti && d.multi && d.f && d.f.hw.estSh) {
            r.est = d.f.name;
            flags.push(["w", d.f.name + ": limite das bandas juntas ESTIMADO pela RRU5526t/RRU5513t — confirme antes de aplicar", "hw"]);
          }
        });
        if (multi) {
          r.multi = true;
          flags.push([
            docMulti ? "i" : "b",
            "RRU multibanda" + (docMulti ? (r.est ? " (limite conjunto estimado)" : " (limite conjunto da doc)") : ""),
            "hw"
          ]);
        }
        var best = null;
        us.forEach(function (u) {
          var d = DK[u.k],
            w,
            src,
            doc = false;
          if (d && d.mode === "rru" && !d.err && d.bandW && d.bandW[bkey] != null) {
            w = d.bandW[bkey];
            doc = true;
            var hb = d.f.hw.b[bkey];
            src =
              "doc " +
              d.f.name +
              " " +
              hb.ch +
              "x" +
              fmtP(d.ulRule && d.ulRule[bkey] ? hb.ul : hb.w) +
              (d.ulRule && d.ulRule[bkey] ? " (UMTS+LTE)" : "") +
              (hb.w > 40 && ed.g.margin && !d.f.hw.plate ? " − " + ed.g.margin : "");
          } else {
            var pw = parseW(u.desc);
            if (pw) {
              var disc = pw.w > 40 ? g.margin : 0;
              w = pw.w - disc;
              src = pw.txt + (disc ? " − " + disc : " (40 W: sem desconto)") + (d && d.mode === "none" ? " · modelo fora da doc" : "");
            } else {
              w = g.defW;
              src = u.hasMfr ? "sem potência no BRDMFRINFO" : "sem BRDMFRINFO";
            }
          }
          if (d && d.err) {
            manNeed = manNeed || d.err;
          }
          if (!best || w < best.w) best = { w: w, src: src, u: u, found: doc || !!parseW(u.desc), doc: doc };
        });
        if (!best) {
          best = { w: g.defW, src: "célula sem RRU ligada", u: null, found: false };
          flags.push(["w", "sem ligação célula→RRU"]);
          warn = true;
        } else if (!best.found) {
          flags.push(["w", best.src]);
          warn = true;
        }
        r.rruW = best.w;
        r.rruSrc = best.src;
        r.rruU = best.u;
        if (best.doc) flags.push(["d", best.src, "hw"]);
        dr.forEach(function (d) {
          d.warn.forEach(function (w) {
            flags.push(["w", w, "hw"]);
            warn = true;
          });
        });
        // células LTE nas mesmas portas (RRU/pRRU com PA separado por banda: só a mesma banda divide)
        var sameBand = dr.some(function (d) {
          return d.indep;
        });
        var bOf = function (o) {
          return HW ? HW.bandKey(o.freq, o.band) : "";
        };
        var sh = lte.filter(function (o) {
          return overlap(o, c) && (!sameBand || bOf(o) === bkey);
        });
        r.share = sh;
        r.n = sh.length;
        var iotSame = iot.filter(function (o) {
          return overlap(o, c);
        });
        // NB-IoT nas mesmas portas: a portadora (1 PRB = 12 subportadoras) sai do mesmo PA → reserva a potência dela
        // antes de dividir entre as LTE (como o 3G). Só da mesma banda quando o PA é separado por banda.
        var iotSh = iotSame.filter(function (o) {
          return !sameBand || bOf(o) === bkey;
        });
        r.iotW = 0;
        r.iotTxt = "";
        if (iotSh.length && g.iot !== false) {
          var it = [];
          // doc L+M (aba "L+M Configuration Combination"): máximo da âncora NB-IoT para a LTE desta largura com a
          // potência por canal da RRU (B). LTE = B − potência usada pelo NB-IoT; sem RS lido, reserva o máximo da doc.
          var nbm = HW && HW.nbMax ? HW.nbMax(r.bw, r.rruW) : null;
          r.iotMax = nbm;
          iotSh.forEach(function (o) {
            var p = iotPower(cur.cells[o.id]);
            if (!p) {
              if (nbm) {
                r.iotW += nbm.c;
                it.push("IoT " + o.id + ": sem RS atual — reservado o máximo da doc (" + fmt(nbm.c) + " W)");
                flags.push(["w", "NB-IoT " + o.id + " sem RS atual: reservei o máximo da doc, " + fmt(nbm.c) + " W", "hw"]);
              } else {
                it.push("IoT " + o.id + ": sem RS atual (PDSCHCFG) — não descontei");
                flags.push(["w", "NB-IoT " + o.id + " sem RS atual: potência dela não descontada"]);
              }
              warn = true;
              return;
            }
            r.iotW += p.w;
            it.push("IoT " + o.id + ": " + p.txt);
            if (nbm && p.w > nbm.c + 1e-6) {
              flags.push([
                "w",
                "NB-IoT " +
                  o.id +
                  ": " +
                  fmt(xround(p.w, 2)) +
                  " W acima do máximo da doc (" +
                  fmt(nbm.c) +
                  " W com LTE " +
                  r.bw +
                  " MHz e " +
                  fmt(nbm.b) +
                  " W L+M) — baixe o RS do NB-IoT",
                "hw"
              ]);
              warn = true;
            } else if (nbm)
              flags.push(["d", "doc L+M: NB-IoT até " + fmt(nbm.c) + " W (LTE " + r.bw + " MHz, " + fmt(nbm.b) + " W/canal)", "hw"]);
          });
          r.iotW = xround(r.iotW, 2);
          r.iotTxt = it.join(" · ");
          if (r.iotW)
            flags.push([
              "i",
              "NB-IoT " +
                iotSh
                  .map(function (o) {
                    return o.id;
                  })
                  .join(",") +
                " reserva " +
                fmt(r.iotW) +
                " W/porta",
              "hw"
            ]);
        } else if (iotSame.length)
          flags.push([
            "i",
            "IoT " +
              iotSame
                .map(function (o) {
                  return o.id;
                })
                .join(",") +
              " no mesmo setor (" +
              (g.iot === false ? "desligado em 1 · Padrão" : "outra banda") +
              ")"
          ]);
        if (r.n >= 3) {
          flags.push(["w", r.n + " LTE na mesma porta — confira", "hw"]);
          warn = true;
        }
        // 3G no mesmo PA (+ 3G planejado na aba Hardware)
        var um = M.umts.filter(function (u) {
          return overlap(u, c) && (!sameBand || bOf(u) === bkey);
        });
        r.umts = um;
        var uw = 0,
          ut = [];
        if (
          um.length &&
          um.some(function (u) {
            return okMp(u.locMp) == null;
          })
        )
          r.needUl = true;
        um.forEach(function (u) {
          var d = umtsMp(u, c.secs, locMp);
          if (d == null) {
            ut.push("3G " + u.id + ": sem Max Output Power");
            noMp.push(u.id);
            return;
          }
          var w = mpW(d);
          uw += w;
          ut.push("3G " + u.id + ": " + fmt(d / 10, 1) + " dBm = " + fmt(w, 1) + " W");
        });
        var pl = null;
        dr.forEach(function (d) {
          if (!pl && d.plan && d.plan.b === bkey && d.plan.w) pl = d.plan;
        });
        if (!dr.length)
          c.rrus.forEach(function (k) {
            var p = plan3g(k);
            if (!pl && p && p.w && (!p.b || p.b === bkey)) pl = p;
          });
        if (pl) {
          uw += pl.n * pl.w;
          ut.push("3G planejado: " + pl.n + " × " + fmt(pl.w) + " W");
          flags.push(["i", "+" + pl.n + " 3G planejado (" + fmt(pl.n * pl.w) + " W/canal)", "hw"]);
        }
        r.umtsAuto = um.length || pl ? xround(uw, 1) : 0;
        r.umtsTxt = ut.join(" · ");
        r.umtsW = e.umts != null && e.umts !== "" ? +e.umts : r.umtsAuto;
        if (um.length) flags.push(["i", um.length + " portadora(s) 3G no mesmo PA", "hw"]);
        if (
          ut.some(function (x) {
            return /sem Max/.test(x);
          })
        ) {
          flags.push(["w", "3G sem Max Output Power — digite"]);
          warn = true;
        }
        // potência por canal
        if (docMulti) {
          var ws = dr.filter(function (d) {
            return d.multi && !d.indep && d.cell[c.id] != null;
          });
          var dm2 = ws.reduce(function (a, d) {
            return !a || d.cell[c.id] < a.cell[c.id] ? d : a;
          }, null);
          if (dm2) {
            r.autoW = dm2.cell[c.id];
            r.rruSrc = dm2.src[c.id];
            var uT = dm2.bands.reduce(function (a, b) {
              return a + (dm2.uw[b] || 0);
            }, 0);
            r.splitTxt =
              dm2.L.map(function (o) {
                return fmt(dm2.cell[o.id]);
              }).join("+") +
              (uT ? " +3G " + fmt(uT, 1) : "") +
              " = " +
              fmt(
                xround(
                  dm2.L.reduce(function (a, o) {
                    return a + dm2.cell[o.id];
                  }, 0) + uT,
                  1
                )
              );
            r.share = dm2.L;
            r.n = dm2.L.length;
          } else r.autoW = 0;
          if (r.iotW && r.autoW) {
            // limite conjunto da doc: a reserva do NB-IoT sai da parte das LTE que dividem a porta com ele
            r.autoW = xrounddown(Math.max(0, r.autoW - r.iotW / Math.max(1, r.n)), 2);
            r.splitTxt += " · −IoT " + fmt(xround(r.iotW / Math.max(1, r.n), 2)) + " W";
          }
        } else {
          var ulr = dr.some(function (d) {
            return d.ulRule && d.ulRule[bkey];
          });
          var unit = r.rruW < 10 ? 0.001 : 1; // LampSite (mW): divide em mW
          var total = Math.floor((r.rruW - (ulr ? 0 : r.umtsW) - (r.iotW || 0)) / unit + 1e-9);
          if (ulr && r.umtsW) flags.push(["i", "UMTS+LTE na mesma banda: LTE com o valor da doc"]);
          var part = splitW(
            total,
            sh.map(function (o) {
              return { id: o.id, bw: bwMHz(o.bwRaw) || 0 };
            }),
            plate ? "bw" : g.split // limite da etiqueta: mesma densidade (W/MHz) nas portadoras, como a doc recomenda
          );
          if (unit !== 1) {
            Object.keys(part.w).forEach(function (id) {
              part.w[id] = xround(part.w[id] * unit, 3);
            });
            part.txt = part.txt.replace(/\d+/g, function (x) {
              return fmt(xround(+x * unit, 3));
            });
          }
          r.autoW = part.w[c.id];
          r.splitTxt = (r.n > 1 ? part.txt : "") + (r.iotW ? (r.n > 1 ? " · " : "") + "−IoT " + fmt(r.iotW) + " W" : "");
        }
        r.W = r.man ? +e.w : r.autoW;
        if (
          multi &&
          !docMulti &&
          !r.doc.some(function (d) {
            return d.indep;
          })
        )
          manNeed = manNeed || "RRU multibanda sem limite conjunto na doc — digite a potência";
        var lim = best && best.doc ? best.w : null;
        if (r.man && lim != null && +e.w > lim + 1e-9) {
          flags.push(["w", "acima da doc (" + fmt(lim) + " W/canal)"]);
          warn = true;
        }
      }
      if (manNeed && !r.man) block = block || manNeed;
      else if (manNeed) {
        flags.push(["w", manNeed.replace(/ — digite.*$/, "") + " (potência digitada)"]);
        warn = true;
      }
      if (!block && !(r.W > 0)) block = "potência ≤ 0";
      if (!PB_RATIO[r.ports]) block = block || r.ports + "T não suportado pela planilha";
      r.pa = e.pa != null && e.pa !== "" ? +e.pa : g.pa;
      r.pb = e.pb != null && e.pb !== "" ? +e.pb : g.pb;
      r.block = block;
      r.needMan = !!manNeed;
      if (!block) {
        // AAU Massive MIMO: r.W é a potência TOTAL da célula → divide pelas portas CRS (o RS é por porta).
        // Arredonda para baixo: o eNodeB recusa (1977761760 "Failed to check the power parameter configurations") se passar
        r.Pport = r.mm ? r.W / r.ports : r.W;
        r.boost = r.cur.boost || 0;
        r.k = calc(r.Pport, r.bw, r.ports, r.pa, r.pb, r.mm || r.boost > 0, r.boost);
        if (r.boost > 0)
          flags.push([
            "w",
            "CRS Power Boosting " + fmt(r.boost) + " dB: o CRS sai " + fmt(r.boost) + " dB acima do RS — RS calculado com o boost"
          ]);
        if (r.mm)
          flags.push([
            "i",
            "RS por porta: " + fmt(xround(r.W, 2)) + " W ÷ " + r.ports + " portas CRS = " + fmt(xround(r.Pport, 3)) + " W/porta"
          ]);
        r.chg = r.cur.rsMml !== r.k.rsMml || r.cur.pb !== r.pb || r.cur.pa !== r.pa;
      }
      if (r.cur.rsMml == null) {
        flags.push(["w", "sem valor atual (PDSCHCFG)"]);
        warn = true;
      }
      if (r.cur.state && !/normal/i.test(r.cur.state)) {
        flags.push([
          "w",
          "célula fora do ar (" +
            r.cur.state +
            (r.cur.why ? ": " + r.cur.why : "") +
            ") — o eNodeB não soma ela na checagem; a conta já reserva a potência dela"
        ]);
        warn = true;
      }
      r.status = block ? "block" : warn ? "warn" : r.chg ? "ok" : "same";
      return r;
    });
    return { M: M, rows: rows, iot: iot, cur: cur, dk: DK, locMp: locMp, nr: nrRows(M, lte) };
  }

  // ===== 5G (NR): não usa RS/PA/PB; a potência é o Max Transmit Power do NRDUCELLTRP (0,1 dBm por canal TX) =====
  // potência de cada TRP no LST NRDUCELLTRP (tabela horizontal ou resultado único na vertical): { trp: { mode, p, mw } }
  function readTrp(t) {
    var out = {},
      P = window.PL_TOOL,
      N = function (v) {
        return /^\s*\d+(\.\d+)?\s*$/.test(String(v == null ? "" : v)) ? +v : null;
      };
    var put = function (id, mode, p, mw) {
      if (id != null && id !== "") out[String(id).trim()] = { mode: String(mode || ""), p: N(p), mw: N(mw) };
    };
    var tb = P.parseTitled(t, "List NR DU Cell TRP Configuration");
    (tb ? tb.rows : []).forEach(function (r) {
      put(
        col(r, "NR DU Cell TRP ID"),
        col(r, "Power Config Mode"),
        col(r, "Max Transmit Power(0.1dBm)"),
        col(r, "Max Transmit Power in Milliwatt(mW)")
      );
    });
    if (!Object.keys(out).length)
      String(t || "")
        .split(/List NR DU Cell TRP Configuration/i)
        .slice(1)
        .forEach(function (b) {
          b = b.split(/---\s+END/)[0];
          var g = function (re) {
            var m = re.exec(b);
            return m ? m[1].trim() : null;
          };
          put(
            g(/NR DU Cell TRP ID\s*=\s*(\d+)/i),
            g(/Power Config Mode\s*=\s*([^\r\n]+)/i),
            g(/Max Transmit Power\(0\.1dBm\)\s*=\s*([^\r\n]+)/i),
            g(/Max Transmit Power in Milliwatt\(mW\)\s*=\s*([^\r\n]+)/i)
          );
        });
    return out;
  }
  // W por canal → Max Transmit Power (0,1 dBm), arredondado para baixo para não passar do limite
  function nrMml(w) {
    return Math.floor(100 * Math.log10(w * 1000) + 1e-6);
  }
  // linhas do 5G: potência atual, limite da doc (AAU × nº de portadoras × largura) e valor proposto.
  // Sem edição o proposto já é o limite da doc quando ele AUMENTA a potência (entra no script; desmarcar tira). Se a atual
  // está no limite ou acima dele, o proposto fica igual ao atual: baixar só com "Aplicar" ou digitando os W
  function nrRows(M, lte) {
    var HW = window.PW_HW,
      T = readTrp(text),
      by = {};
    var rows = (M.nr || []).map(function (c) {
      var t = T[c.trp] || {},
        u = (c.hw || [])[0] || null,
        m = /(\d+)\s*T/i.exec(c.txrx || ""),
        bw = /(\d+)/.exec(c.bwRaw || "");
      var r = {
        id: c.id,
        key: "NR" + c.trp,
        trp: c.trp,
        name: c.name,
        c: c,
        rruU: u,
        band: c.band,
        mhz: HW ? HW.nrMHz(c.dl) : null,
        bw: bw ? +bw[1] : null,
        ch: m ? +m[1] : null,
        f: HW && u ? HW.find([u.model, u.desc, u.name, u.type]) : null,
        mode: t.mode || "",
        cur: t.p,
        curW: t.p != null ? mpW(t.p) : t.mw != null ? t.mw / 1000 : null,
        lim: null,
        n: 1,
        why: ""
      };
      if (!r.f && HW && u) r.f = HW.findNrEst([u.model, u.desc, u.name, u.type], HW.nrGroup(r.mhz)); // tabela de modelo equivalente
      r.mw = t.p == null && t.mw != null;
      if (c.rrus.length === 1) (by[c.rrus[0]] = by[c.rrus[0]] || []).push(r);
      else r.why = c.rrus.length ? "TRP em mais de um módulo de RF" : "sem ligação TRP → AAU (LST NRDUCELLCOVERAGE / SECTOREQM)";
      return r;
    });
    Object.keys(by).forEach(function (k) {
      var L = by[k],
        r0 = L[0],
        grp = HW ? HW.nrGroup(r0.mhz) : "",
        arf = {},
        why = "";
      L.forEach(function (r) {
        r.n = L.length;
        arf[r.c.dl] = 1;
      });
      if (!HW || ed.g.doc === false) why = "limites da documentação desligados";
      else if (
        lte.some(function (c) {
          return c.rrus.indexOf(k) !== -1;
        })
      )
        why = "LTE na mesma AAU: divide a potência com o 5G, sem limite definido aqui";
      else if (!r0.f || !HW.NR[r0.f.key]) why = "modelo sem tabela de NR na doc";
      else if (Object.keys(arf).length !== L.length) why = "mais de uma célula NR no mesmo NARFCN desta AAU";
      else {
        var q = HW.nrLimit(
          r0.f.key,
          grp,
          L.map(function (r) {
            return r.bw;
          })
        );
        if (!q) why = "combinação de largura/portadoras fora da tabela da doc";
        else if (
          L.some(function (r) {
            return r.ch !== q.ch;
          })
        )
          why = "TX/RX diferente do da doc (" + q.ch + "T)";
        else
          L.forEach(function (r, i) {
            r.lim = q.w[i];
          });
      }
      if (why)
        L.forEach(function (r) {
          r.why = why;
        });
    });
    rows.forEach(function (r) {
      var e = (ed.n || {})[r.trp];
      r.can = r.cur != null && r.trp !== ""; // só o modo Transmit Power (0,1 dBm)
      r.sug = r.lim != null && r.can ? nrMml(r.lim) : null;
      if (r.sug != null && Math.abs(r.sug - r.cur) <= 1) r.sug = r.cur; // diferença de arredondamento
      r.man = r.can && e != null && +e > 0;
      r.up = r.sug != null && r.sug > r.cur; // há aumento a sugerir
      r.pro = r.man ? nrMml(+e) : r.up ? r.sug : r.cur;
      if (r.man && r.lim != null && Math.abs(+e - r.lim) < 1e-9) r.pro = r.sug;
      r.proW = r.pro != null ? mpW(r.pro) : r.curW;
      r.chg = r.can && r.pro !== r.cur;
      r.flags = [["i", "5G: Max Transmit Power por canal (não usa RS/PA/PB)"]];
      if (r.proW != null && r.ch) r.flags.push(["i", "total " + fmt(xround(r.proW * r.ch, 1)) + " W (" + r.ch + " canais)"]);
      if (r.lim != null) {
        if (r.f.est)
          r.flags.push([
            "w",
            r.f.name + ": limite ESTIMADO pela " + r.f.est + " (fora da tabela da Huawei) — confirme antes de aplicar",
            "hw"
          ]);
        r.flags.push([
          "d",
          (r.f.est ? "estimativa " : "doc ") + r.f.name + ": " + r.ch + "x" + fmt(r.lim) + " W com " + r.n + " portadora(s) NR",
          "hw"
        ]);
        if (r.up && !r.man)
          r.flags.push([
            "i",
            "aumento sugerido: " + fmt(xround(r.curW, 1)) + " → " + fmt(r.lim) + " W/canal (+" + fmt((r.sug - r.cur) / 10, 1) + " dB)"
          ]);
        if (r.proW > r.lim * 1.03) r.flags.push(["w", "acima da doc (" + fmt(r.lim) + " W/canal)"]);
      } else if (r.why) r.flags.push(["w", r.why + ": sem sugestão"]);
      if (r.mw) r.flags.push(["w", "TRP configurado em mW: só mostro o valor atual"]);
      else if (r.curW == null) r.flags.push(["w", "sem potência atual (LST NRDUCELLTRP)"]);
    });
    return rows;
  }
  // célula 5G marcada para o script? (só quando muda; desmarcar guarda em ed.off com a chave NR<trp>)
  function nrOn(r) {
    return r.chg && ed.off[r.key] !== true;
  }
  // comando MML da potência 5G
  function nrCmd(r, p) {
    return "MOD NRDUCELLTRP: NrDuCellTrpId=" + r.trp + ", MaxTransmitPower=" + p + ";";
  }

  // divide a potência do PA entre as células LTE: a soma sempre fecha (79 = 40+39, 59 = 30+29);
  // o watt que sobra vai para a(s) célula(s) de maior banda
  function splitW(total, mem, mode) {
    var n = mem.length,
      out = {},
      ord = mem.slice().sort(function (a, b) {
        return b.bw - a.bw || +a.id - +b.id;
      });
    if (n <= 1) {
      if (n) out[mem[0].id] = total;
      return { w: out, txt: "" };
    }
    var tot = mem.reduce(function (s, m) {
        return s + m.bw;
      }, 0),
      sum = 0,
      frac = {};
    mem.forEach(function (m) {
      var raw = mode === "bw" && tot ? (total * m.bw) / tot : total / n;
      out[m.id] = Math.floor(raw + 1e-9);
      frac[m.id] = raw - out[m.id];
      sum += out[m.id];
    });
    if (mode === "bw")
      ord.sort(function (a, b) {
        return frac[b.id] - frac[a.id] || b.bw - a.bw || +a.id - +b.id;
      });
    for (var i = 0; sum < total; i = (i + 1) % n) {
      out[ord[i].id]++;
      sum++;
    }
    return {
      w: out,
      txt:
        ord
          .map(function (m) {
            return out[m.id];
          })
          .join("+") +
        " = " +
        total
    };
  }
  // Max Output Power do LST ULOCELL / DSP ULOCELL (em 0,1 dBm), por Local Cell ID
  function ulocellMaxPower(t) {
    var out = {},
      P = window.PL_TOOL;
    if (!P || !P.parseTitled || !t) return out;
    ["List Local Cell Configuration", "Display Local Cell Status"].forEach(function (title) {
      var tb = P.parseTitled(t, title);
      if (!tb) return;
      var hk = tb.header.filter(function (h) {
        return /max(imum)?\s*(output|transmit)\s*power/i.test(h);
      })[0];
      if (!hk) return;
      tb.rows.forEach(function (r) {
        var id = col(r, "Local Cell ID"),
          v = num(r[hk]);
        if (id == null || v == null || out[id] != null) return;
        out[id] = /0\.1\s*dBm/i.test(hk) ? v : /dBm/i.test(hk) ? v * 10 : /\(W\)/i.test(hk) ? 100 * Math.log10(v * 1000) : v;
      });
    });
    return out;
  }

  // ===== script =====
  function cmdPair(id, rs, pb, pa) {
    return [
      "MOD PDSCHCFG: LocalCellId=" + id + ", ReferenceSignalPwr=" + rs + ", Pb=" + pb + ";",
      "MOD CELLDLPCPDSCHPA: LocalCellId=" + id + ", PaPcOff=" + PA_ENUM[paKey(pa)] + ";"
    ];
  }
  // escolhe a ordem que não passa da potência no estado intermediário
  function ordered(r, to, from) {
    var p = cmdPair(r.id, to.rsMml, to.pb, to.pa),
      nrb = RB[String(r.bw)];
    if (from.rsMml == null || from.pa == null || from.pb == null) return p;
    var a = usedW(to.rsMml / 10, from.pa, to.pb, r.ports, nrb, r.boost),
      b = usedW(from.rsMml / 10, to.pa, from.pb, r.ports, nrb, r.boost);
    return a != null && b != null && b < a ? [p[1], p[0]] : p;
  }
  // diferença de potência usada (W) entre o valor novo e o atual de uma célula — define a ordem do script
  function dW(r, to, from) {
    var nrb = RB[String(r.bw)];
    var a = usedW(to.rsMml / 10, to.pa, to.pb, r.ports, nrb, r.boost),
      b = usedW(from.rsMml / 10, from.pa, from.pb, r.ports, nrb, r.boost);
    return a != null && b != null ? a - b : 0;
  }
  // gera o script (MOD PDSCHCFG + MOD CELLDLPCPDSCHPA) e o rollback; primeiro as células que baixam a potência
  function scripts(R) {
    var ap = [],
      rb = [],
      n = 0;
    // primeiro as células que BAIXAM a potência, depois as que sobem: nunca passa do limite da RRU/AAU no meio do script
    var rows = R.rows.map(function (r, i) {
      var to = { rsMml: r.k ? r.k.rsMml : null, pb: r.pb, pa: r.pa },
        from = { rsMml: r.cur.rsMml, pb: r.cur.pb, pa: r.cur.pa };
      return { r: r, i: i, d: r.k ? dW(r, to, from) : 0 };
    });
    var ordAp = rows
      .slice()
      .sort(function (x, y) {
        return (x.d > 0) - (y.d > 0) || x.i - y.i;
      })
      .map(function (x) {
        return x.r;
      });
    var ordRb = rows
      .slice()
      .sort(function (x, y) {
        return (x.d < 0) - (y.d < 0) || x.i - y.i;
      })
      .map(function (x) {
        return x.r;
      });
    ordAp.forEach(function (r) {
      if (r.block || !r.k) return;
      if (ed.g.onlyChg && !r.chg) return;
      if (!isOn(r)) return;
      ap = ap.concat(ordered(r, { rsMml: r.k.rsMml, pb: r.pb, pa: r.pa }, { rsMml: r.cur.rsMml, pb: r.cur.pb, pa: r.cur.pa }));
      n++;
    });
    ordRb.forEach(function (r) {
      if (r.block || !r.k) return;
      if (ed.g.onlyChg && !r.chg) return;
      if (!isOn(r)) return;
      var to = { rsMml: r.k.rsMml, pb: r.pb, pa: r.pa },
        from = { rsMml: r.cur.rsMml, pb: r.cur.pb, pa: r.cur.pa };
      if (from.rsMml != null && from.pb != null && from.pa != null && PA_ENUM[paKey(from.pa)]) rb = rb.concat(ordered(r, from, to));
    });
    // 5G no fim: primeiro as TRPs que baixam, depois as que sobem (no rollback, o contrário)
    var nr = (R.nr || []).filter(nrOn),
      ord = function (s) {
        return nr.slice().sort(function (x, y) {
          return s * (x.pro - x.cur) - s * (y.pro - y.cur);
        });
      };
    ord(1).forEach(function (r) {
      ap.push(nrCmd(r, r.pro));
    });
    ord(-1).forEach(function (r) {
      rb.push(nrCmd(r, r.cur));
    });
    return { ap: ap.join("\n"), rb: rb.join("\n"), n: n + nr.length, cmds: ap.length };
  }

  // ===== importar PA/PB atuais =====
  function canImp(r) {
    return !r.block && r.cur.pa != null && PA_ENUM[paKey(r.cur.pa)] && r.cur.pb != null && r.cur.pb >= 0 && r.cur.pb <= 3;
  }
  function isImp(r) {
    var e = ed.c[r.id] || {};
    return canImp(r) && e.pa != null && e.pa !== "" && +e.pa === r.cur.pa && e.pb != null && e.pb !== "" && +e.pb === r.cur.pb;
  }
  // liga/desliga "importar PA/PB atuais" para uma célula (usa os valores lidos no site em vez do padrão)
  function setImp(r, on) {
    var c = ed.c[r.id] || (ed.c[r.id] = {});
    if (on) {
      c.pa = r.cur.pa;
      c.pb = r.cur.pb;
    } else {
      delete c.pa;
      delete c.pb;
    }
    if (!Object.keys(c).length) delete ed.c[r.id];
  }

  // ===== render =====
  function opts(list, v, labelFn, withGlobal) {
    return (
      (withGlobal != null ? '<option value="">padrão (' + esc(labelFn(withGlobal)) + ")</option>" : "") +
      list
        .map(function (x) {
          return '<option value="' + x + '"' + (v !== "" && v != null && +v === +x ? " selected" : "") + ">" + labelFn(x) + "</option>";
        })
        .join("")
    );
  }
  function paLbl(x) {
    return (x > 0 ? "+" : "") + String(x).replace(".", ",") + " dB";
  }
  // barrinha de uso do PA (verde/amarela/vermelha) em HTML
  function utilHtml(u) {
    var p = Math.round(u * 100);
    return (
      '<span class="util ' +
      (u >= 1 ? "" : u >= 0.9 ? "mid" : "low") +
      '"><i style="width:' +
      Math.max(4, p * 0.4) +
      'px"></i>' +
      p +
      "%</span>"
    );
  }
  // contadores do topo da aba (células LTE, vão mudar, já certas, conferir, não calculadas, NB-IoT)
  function chips(R) {
    var c = { ok: 0, same: 0, warn: 0, block: 0 };
    R.rows.forEach(function (r) {
      c[r.status]++;
    });
    $("pwChips").innerHTML =
      '<div class="pw-chip"><b>' +
      R.rows.length +
      '</b><span>células LTE</span></div><div class="pw-chip ok"><b>' +
      R.rows
        .filter(function (r) {
          return r.chg && !r.block;
        })
        .concat(R.nr.filter(nrOn)).length +
      "</b><span>vão mudar</span></div>" +
      '<div class="pw-chip"><b>' +
      c.same +
      '</b><span>já certas</span></div><div class="pw-chip warn"><b>' +
      c.warn +
      '</b><span>conferir</span></div><div class="pw-chip block"><b>' +
      c.block +
      "</b><span>não calculadas</span></div>" +
      (R.nr.length ? '<div class="pw-chip"><b>' + R.nr.length + "</b><span>células 5G</span></div>" : "") +
      '<div class="pw-chip"><b>' +
      R.iot.length +
      "</b><span>NB-IoT " +
      (ed.g.iot !== false ? "(reservado)" : "(fora)") +
      "</span></div>";
  }
  // célula marcada para o script? ed.off[id]: true = desmarcada · false = marcada à mão · sem valor = padrão:
  // marcada só quando muda algo (célula "já certa" começa desmarcada, para não sugerir mudança onde não há)
  function isOn(r) {
    if (r.block) return false;
    if (ed.off[r.id] === true) return false;
    if (ed.off[r.id] === false) return true;
    return !!r.chg;
  }
  // avisos do topo: comandos que faltaram na Rodada 1/2 e outras pendências
  function msgs(R) {
    var m = [],
      f = R.cur.found;
    if (!f.pd || !f.pa)
      m.push(
        "Faltou na rodada 1: " +
          [!f.pd ? "LST PDSCHCFG:;" : "", !f.pa ? "LST CELLDLPCPDSCHPA:;" : ""].filter(Boolean).join(" e ") +
          " — sem eles não sei o valor atual (o script sai mesmo assim; o rollback não)."
      );
    if (!R.M.hasPhys)
      m.push("Sem LST SECTOREQM / LST SECTOR (rodada 2) / LST RRU: não consigo ligar célula → RRU. Usei " + ed.g.defW + " W em todas.");
    var ul = R.rows.some(function (r) {
      return r.needUl;
    });
    if (ul)
      m.push("3G no mesmo PA: rode também os LST ULOCELL:MODE=LOCALCELL,ULOCELLID=… da rodada 2 (Max Output Power de cada célula 3G).");
    if (!R.M.hasR2)
      m.push(
        "Rodada 2 (DSP BRDMFRINFO) ainda não processada: a potência das RRUs ficou no padrão de " +
          ed.g.defW +
          " W. Processe a rodada 2 na aba Entrada."
      );
    // AAU com limite estimado (sem manual Huawei): aviso no topo, porque o script sai com esses valores
    var estAau = {};
    R.rows.forEach(function (r) {
      if (r.est) estAau[r.est] = 1;
    });
    if (Object.keys(estAau).length)
      m.push(
        Object.keys(estAau).join(", ") +
          ": o total em W é o da etiqueta, mas a divisão por banda/portadora é ESTIMADA (sem manual Huawei). O script abaixo usa essa estimativa: confirme antes de aplicar."
      );
    // 5G com limite de um modelo equivalente: mesmo aviso no topo
    var estNr = {};
    R.nr.forEach(function (r) {
      if (r.lim != null && r.f && r.f.est) estNr[r.f.name] = r.f.est;
    });
    Object.keys(estNr).forEach(function (n) {
      m.push("5G " + n + ": limite por canal ESTIMADO pela " + estNr[n] + " (modelo fora da tabela da Huawei). Confirme antes de aplicar.");
    });
    var el = $("pwMsg");
    el.textContent = m.join("\n");
    el.className = "pw-msg" + (m.length ? " warn" : "");
  }
  function wTxt(w) {
    return w == null || !isFinite(w) ? "—" : Math.abs(w) < 1 && w !== 0 ? fmt(xround(w * 1000, 1)) + " mW" : fmt(xround(w, 2));
  }
  // ids das células LTE que dividem as mesmas portas/PA com a célula selecionada
  function sibs(R) {
    var o = {};
    if (!sel || !R) return o;
    var r = R.rows.filter(function (x) {
      return x.id === sel;
    })[0];
    (r && r.share ? r.share : []).forEach(function (c) {
      if (c.id !== sel) o[c.id] = 1;
    });
    return o;
  }
  // destaca a célula clicada e as que dividem o PA com ela
  function paintSel() {
    var sb = sibs(last);
    [].forEach.call($("pwTbl").querySelectorAll("tr.r"), function (x) {
      var id = x.getAttribute("data-id");
      x.classList.toggle("sel", id === sel);
      x.classList.toggle("sib", !!sb[id]);
    });
  }
  // monta a tabela de células LTE (atual × proposto, potência por canal, campos editáveis)
  function table(R) {
    var h =
      '<table class="pw"><thead><tr><th rowspan="2" class="ck"><input type="checkbox" id="pwAll" title="Marcar/desmarcar todas"></th><th rowspan="2">Célula</th><th rowspan="2">Banda</th><th rowspan="2">BW</th><th rowspan="2">Portas</th><th rowspan="2">RRU</th>' +
      '<th class="grp" colspan="5">Potência por canal (W)</th><th class="grp" colspan="4">Atual</th><th class="grp" colspan="5">Proposto</th><th rowspan="2">Observações</th></tr><tr>' +
      '<th>RRU</th><th>LTE juntas</th><th>3G (W)</th><th>Auto</th><th>Usar</th><th>RS</th><th>PA</th><th>PB</th><th title="Importar o PA/PB atuais para o Proposto">PA/PB</th><th>RS</th><th>PA</th><th>PB</th><th>RSmml</th><th>Uso</th></tr></thead><tbody>';
    var sb = sibs(R);
    R.rows.forEach(function (r) {
      var u = r.rruU,
        k = r.k;
      var rru = u ? esc((u.model || u.type || "RRU") + " · " + u.cab + "/" + u.srn + "/" + u.slot) : '<span class="muted">—</span>';
      // célula da coluna "Proposto": mostra o valor novo e, se mudou, o antigo riscado
      var newCell = function (v, old, txt) {
        var ch = old != null && old !== v;
        return (
          '<td class="new' +
          (ch ? " chg" : "") +
          '">' +
          (ch ? '<span class="was">' + esc(txt(old)) + "</span>" : "") +
          esc(txt(v)) +
          "</td>"
        );
      };
      h +=
        '<tr class="r ' +
        r.status +
        (sel === r.id ? " sel" : "") +
        (sb[r.id] ? " sib" : "") +
        '" data-id="' +
        esc(r.id) +
        '">' +
        '<td class="ck"><input type="checkbox" data-ck="' +
        esc(r.id) +
        '"' +
        (r.block ? " disabled" : isOn(r) ? " checked" : "") +
        "></td>" +
        '<td class="st"><b class="mono">' +
        esc(r.id) +
        '</b> <span class="muted">' +
        esc(r.name) +
        "</span></td>" +
        "<td>" +
        esc(r.band ? r.band + (r.freq ? " · " + r.freq : "") : "—") +
        "</td><td>" +
        (r.bw ? r.bw + " MHz" : "—") +
        "</td><td>" +
        esc(r.txrx || r.ports + "T") +
        "</td>" +
        '<td title="' +
        esc(u ? u.desc : "") +
        '">' +
        rru +
        "</td>" +
        '<td class="mono" title="' +
        esc(r.rruSrc || "") +
        '">' +
        (r.mm
          ? r.rruW != null
            ? wTxt(r.rruW) +
              ' <span class="muted" title="AAU Massive MIMO: potência TOTAL da portadora (soma dos canais), pela documentação">Σ</span>'
            : "—"
          : wTxt(r.rruW)) +
        "</td>" +
        '<td class="mono">' +
        r.n +
        (r.n > 1
          ? ' <span class="muted">(' +
            esc(
              r.share
                .map(function (o) {
                  return o.id;
                })
                .join("+")
            ) +
            ")</span>"
          : "") +
        "</td>" +
        (r.mm
          ? '<td class="nw"><input class="ed' +
            (r.u3gMan ? " man" : "") +
            '" type="number" step="1" min="0" max="2" data-f="u3g" data-id="' +
            esc(r.id) +
            '" value="' +
            esc(r.u3g) +
            '" title="Nº de portadoras UMTS nesta AAU (inclua as que vão entrar). A potência de cada uma vem da documentação."> <span class="muted">×' +
            esc(wTxt(r.u3gW)) +
            "</span></td>"
          : '<td><input class="ed' +
            (r.e.umts != null && r.e.umts !== "" ? " man" : "") +
            '" type="number" step="any" min="0" data-f="umts" data-id="' +
            esc(r.id) +
            '" value="' +
            esc(r.e.umts != null && r.e.umts !== "" ? r.e.umts : r.umtsAuto) +
            '" title="' +
            esc((r.umtsTxt || "sem 3G lido nas mesmas portas") + " — para adicionar UMTS, some aqui os W por canal do 3G novo") +
            '"></td>') +
        '<td class="mono">' +
        wTxt(r.autoW) +
        (r.splitTxt ? ' <span class="muted">' + esc(r.splitTxt) + "</span>" : "") +
        "</td>" +
        '<td><input class="ed' +
        (r.man ? " man" : "") +
        '" type="number" step="any" min="0" data-f="w" data-id="' +
        esc(r.id) +
        '" value="' +
        (r.man ? esc(r.e.w) : "") +
        '" placeholder="' +
        fmt(r.autoW) +
        '"></td>' +
        '<td class="cur mono">' +
        (r.cur.rsMml != null ? r.cur.rsMml : "—") +
        '</td><td class="cur mono">' +
        (r.cur.pa != null ? fmt(r.cur.pa) : "—") +
        '</td><td class="cur mono">' +
        (r.cur.pb != null ? r.cur.pb : "—") +
        "</td>" +
        "<td>" +
        (canImp(r)
          ? isImp(r)
            ? '<button type="button" class="pw-imp back" data-imp="' +
              esc(r.id) +
              '" title="Voltar o PA/PB desta célula ao padrão (' +
              esc(paLbl(ed.g.pa)) +
              " / PB " +
              ed.g.pb +
              ')">↺ padrão</button>'
            : '<button type="button" class="pw-imp" data-imp="' +
              esc(r.id) +
              '" title="Usar no Proposto o PA/PB que já está no site (' +
              esc(paLbl(r.cur.pa)) +
              " / PB " +
              r.cur.pb +
              ')">⇐ importar</button>'
          : '<span class="muted" title="' +
            (r.block ? "célula não calculada" : "sem PA/PB atual (rode LST PDSCHCFG e LST CELLDLPCPDSCHPA)") +
            '">—</span>') +
        "</td>";
      if (k) {
        h +=
          '<td class="new' +
          (r.cur.rsMml != null && r.cur.rsMml !== k.rsMml ? " chg" : "") +
          '">' +
          fmt(k.rs, 1) +
          " dBm</td>" +
          '<td class="new' +
          (r.cur.pa != null && r.cur.pa !== r.pa ? " chg" : "") +
          '"><select class="ed" data-f="pa" data-id="' +
          esc(r.id) +
          '">' +
          opts(PA_LIST, r.e.pa, paLbl, ed.g.pa) +
          "</select></td>" +
          '<td class="new' +
          (r.cur.pb != null && r.cur.pb !== r.pb ? " chg" : "") +
          '"><select class="ed" data-f="pb" data-id="' +
          esc(r.id) +
          '">' +
          opts([0, 1, 2, 3], r.e.pb, String, ed.g.pb) +
          "</select></td>" +
          newCell(k.rsMml, r.cur.rsMml, String) +
          "<td>" +
          '<span title="Uso real do PA (símbolo com CRS × sem CRS). Na conta da planilha original: ' +
          Math.round(k.util * 100) +
          '%">' +
          utilHtml(k.real) +
          "</span>" +
          "</td>";
      } else h += '<td colspan="5"><span class="flag b">' + esc(r.block) + "</span></td>";
      h +=
        "<td>" +
        r.flags
          .map(function (f) {
            return '<span class="flag ' + f[0] + '">' + esc(f[1]) + "</span>";
          })
          .join("") +
        "</td></tr>";
    });
    R.nr.forEach(function (r) {
      h += nrTr(r);
    });
    R.iot.forEach(function (c) {
      var cu = R.cur.cells[c.id] || {};
      h +=
        '<tr class="iot"><td></td><td class="st"><b class="mono">' +
        esc(c.id) +
        '</b> <span class="muted">' +
        esc(c.name) +
        "</span></td><td>" +
        esc(c.band || "—") +
        '</td><td>NB-IoT</td><td colspan="7"></td><td class="mono">' +
        (cu.rsMml != null ? cu.rsMml : "—") +
        '</td><td class="mono">' +
        (cu.pa != null ? fmt(cu.pa) : "—") +
        '</td><td class="mono">' +
        (cu.pb != null ? cu.pb : "—") +
        '</td><td></td><td colspan="5" class="muted">não mexe' +
        (ed.g.iot !== false && iotPower(cu) ? " · reserva " + fmt(xround(iotPower(cu).w, 2)) + " W/porta no PA da LTE" : "") +
        iotDocTxt(R, c) +
        '</td><td><span class="flag">NB-IoT</span></td></tr>';
    });
    if (!R.rows.length && !R.iot.length && !R.nr.length)
      h +=
        '<tr><td colspan="21" class="muted u-p-16">Nenhuma célula LTE ou 5G. Processe a rodada 1 na aba <b>Entrada</b> (com LST CELL, LST PDSCHCFG e LST CELLDLPCPDSCHPA).</td></tr>';
    $("pwTbl").innerHTML = h + "</tbody></table>";
    var ok = R.rows.filter(function (r) {
        return !r.block;
      }),
      nrc = R.nr.filter(function (r) {
        return r.chg;
      }),
      on = ok.filter(isOn).length + nrc.filter(nrOn).length,
      all = $("pwAll");
    var tot = ok.length + nrc.length;
    all.checked = tot > 0 && on === tot;
    all.indeterminate = on > 0 && on < tot;
    all.disabled = !tot;
  }
  // linha de uma célula 5G na tabela 2 (mesmas colunas do LTE; RS = Max Transmit Power em dBm por canal)
  function nrTr(r) {
    var u = r.rruU,
      dash = '<span class="muted">—</span>',
      over = r.lim != null && r.proW > r.lim * 1.03;
    return (
      '<tr class="r ' +
      (r.curW == null || over ? "warn" : r.chg ? "ok" : "same") +
      '" data-id="' +
      esc(r.key) +
      '"><td class="ck"><input type="checkbox" data-ck="' +
      esc(r.key) +
      '"' +
      (nrOn(r) ? " checked" : "") +
      (r.chg ? "" : " disabled") +
      ' title="Incluir no script"></td><td class="st"><b class="mono">' +
      esc(r.id) +
      '</b> <span class="muted">' +
      esc(r.name) +
      "</span></td><td>" +
      esc("5G " + (r.band || "") + (r.mhz ? " · " + Math.round(r.mhz) : "")) +
      "</td><td>" +
      (r.bw ? r.bw + " MHz" : "—") +
      "</td><td>" +
      esc(r.ch ? r.ch + "T" : r.c.txrx || "—") +
      "</td><td>" +
      (u ? esc((r.f ? r.f.name : u.model || u.type || "AAU") + " · " + u.cab + "/" + u.srn + "/" + u.slot) : dash) +
      '</td><td class="mono" title="Limite da doc por canal para esta combinação de portadoras NR">' +
      wTxt(r.lim) +
      '</td><td class="mono">' +
      dash +
      "</td><td>" +
      dash +
      '</td><td class="mono">' +
      wTxt(r.lim) +
      '</td><td><input class="ed' +
      (r.man ? " man" : "") +
      '" type="number" step="any" min="0" data-f="nw" data-id="' +
      esc(r.trp) +
      '" value="' +
      (r.man ? esc(ed.n[r.trp]) : "") +
      '" placeholder="' +
      (r.up ? fmt(r.lim) : r.curW != null ? fmt(xround(r.curW, 2)) : "—") +
      '" title="W por canal. Vazio = sugestão da doc quando ela aumenta a potência; senão mantém a atual. Para não mexer, desmarque a célula"' +
      (r.can ? "" : " disabled") +
      '></td><td class="cur mono" title="Max Transmit Power (0,1 dBm por canal)">' +
      (r.cur != null ? r.cur : r.curW != null ? fmt(xround(r.curW * 1000, 0)) + " mW" : "—") +
      '</td><td class="cur">' +
      dash +
      '</td><td class="cur">' +
      dash +
      "</td><td>" +
      dash +
      '</td><td class="new' +
      (r.chg ? " chg" : "") +
      '">' +
      (r.pro != null ? fmt(r.pro / 10, 1) + " dBm" : "—") +
      '</td><td class="new">' +
      dash +
      '</td><td class="new">' +
      dash +
      '</td><td class="new' +
      (r.chg ? " chg" : "") +
      '">' +
      (r.chg ? '<span class="was">' + r.cur + "</span>" : "") +
      (r.pro != null ? r.pro : "—") +
      "</td><td>" +
      (r.lim != null && r.proW != null ? utilHtml(r.proW / r.lim) : dash) +
      "</td><td>" +
      r.flags
        .map(function (f) {
          return '<span class="flag ' + f[0] + '">' + esc(f[1]) + "</span>";
        })
        .join("") +
      "</td></tr>"
    );
  }
  // 5G: linhas do card de sugestão (só as que têm limite na doc)
  function nrSugTr(R) {
    return R.nr
      .filter(function (r) {
        return r.sug != null;
      })
      .map(function (r) {
        var u = r.rruU,
          L = R.nr.filter(function (x) {
            return x.sug != null && x.c.rrus[0] === r.c.rrus[0];
          }),
          sum = function (f) {
            return L.reduce(function (a, x) {
              return a + f(x) * x.ch;
            }, 0);
          },
          lim = sum(function (x) {
            return x.lim;
          }),
          now = sum(function (x) {
            return x.curW;
          }),
          sug = sum(function (x) {
            return mpW(x.sug);
          }),
          d = (r.sug - r.cur) / 10,
          dt = (d > 0 ? "+" : d < 0 ? "−" : "") + fmt(Math.abs(d), 1) + " dB",
          tx = function (w) {
            return fmt(xround(w, 1)) + " · " + Math.round((w / lim) * 100) + "%";
          };
        return (
          "<tr><td>" +
          esc(r.f.name + " · " + u.cab + "/" + u.srn + "/" + u.slot) +
          "</td><td>" +
          esc("5G " + (r.band || "") + " · " + r.bw + " MHz") +
          '</td><td class="mono">' +
          esc(r.id) +
          '</td><td class="mono">—</td><td class="mono"><span class="flag ' +
          (now > lim * 1.03 ? "b" : "") +
          '">' +
          tx(now) +
          '</span></td><td class="mono"><b>' +
          tx(sug) +
          '</b></td><td class="mono">' +
          fmt(xround(mpW(r.sug) * r.ch, 1)) +
          '</td><td class="mono">—</td><td class="mono" title="Max Transmit Power (0,1 dBm por canal)">' +
          r.sug +
          '</td><td class="mono">' +
          dt +
          '</td><td class="mono">' +
          (d < -1 ? '<span class="flag w">' + dt + "</span>" : dt) +
          "</td><td>" +
          (r.pro === r.sug
            ? '<span class="muted">✓ no Proposto</span>'
            : '<button type="button" class="ghost sm" data-sugn="' +
              esc(
                L.map(function (x) {
                  return x.trp;
                }).join(",")
              ) +
              '" title="Aplica no Proposto das células 5G desta AAU. Valor da doc Huawei">Aplicar</button>') +
          "</td></tr>"
        );
      })
      .join("");
  }
  // leva a sugestão do 5G para o Proposto (trps vazio = todas as células 5G com limite na doc)
  function applyNr(R, trps) {
    ed.n = ed.n || {};
    R.nr.forEach(function (r) {
      if (r.sug == null || (trps && trps.indexOf(r.trp) === -1)) return;
      if (r.sug >= r.cur)
        delete ed.n[r.trp]; // aumento já é o proposto automático
      else ed.n[r.trp] = r.lim;
      delete ed.off[r.key];
    });
  }
  // ===== sugestão para o site todo: maior uso do hardware =====
  // Para cada equipamento (células que dividem o mesmo PA): potência usada hoje, potência com a sugestão e o PA/PB que
  // enche o PA nos dois símbolos. Devolve { list: linhas por portadora, cells: { id: {pa, pb} }, skip: ids sem cálculo }
  function suggest(R) {
    var groups = {},
      out = { list: [], cells: {}, skip: [] };
    R.rows.forEach(function (r) {
      var keepW = r.man && (r.needMan || !(r.autoW > 0)), // potência digitada porque a doc não dá o valor: mantém
        W = keepW ? r.W : r.autoW;
      if ((r.needMan && !keepW) || !(W > 0) || !r.bw || !PB_RATIO[r.ports]) {
        out.skip.push(r.id);
        return;
      }
      var boost = r.cur.boost || 0,
        cu = r.cur,
        curOk = cu.pa != null && cu.pb != null && !!PA_ENUM[paKey(cu.pa)] && PB_RATIO[r.ports][cu.pb] != null,
        // Com CRS Power Boosting o eNodeB recusou subir o PA (1973485797, SR-PE45CW: −3 → 0 em 2600 20 MHz e 1800 15 MHz),
        // mesmo com a conta abaixo do limite da doc → mantém o PA/PB que já está no site e só ajusta o RS
        b = boost > 0 ? { pa: curOk ? cu.pa : ed.g.pa, pb: curOk ? cu.pb : ed.g.pb } : bestPaPb(r.ports, boost),
        k = calc(r.mm ? W / r.ports : W, r.bw, r.ports, b.pa, b.pb, r.mm || boost > 0, boost),
        mul = r.mm ? r.ports : 1,
        full = function (rs, pa, pb) {
          var s = symLoad(pa, pb, r.ports, boost);
          return (Math.pow(10, rs / 10) * k.nrb * Math.max(s.a, s.b) * mul) / 1000;
        },
        c = r.cur,
        has = c.rsMml != null && c.pa != null && c.pb != null && !!PB_RATIO[r.ports][c.pb];
      out.cells[r.id] = { pa: b.pa, pb: b.pb, keepW: keepW };
      var hk =
        (r.rruU ? r.rruU.k : "?") +
        "|" +
        (r.share || [r.c])
          .map(function (o) {
            return o.id;
          })
          .sort()
          .join("+");
      var g = groups[hk] || (groups[hk] = { r: r, now: 0, sug: 0, okNow: true, car: {} });
      var now = has ? full(c.rsMml / 10, c.pa, c.pb) : null;
      if (now == null) g.okNow = false;
      else g.now += now;
      g.sug += full(k.rs, b.pa, b.pb);
      var ck = [r.c.dl || r.id, r.bw, boost, c.rsMml, c.pa, c.pb, k.rsMml].join("|");
      var x = g.car[ck] || (g.car[ck] = { g: g, r: r, ids: [], boost: boost, pa: b.pa, pb: b.pb, k: k, W: W });
      x.ids.push(r.id);
      x.dCrs = has ? xround(k.rs - c.rsMml / 10, 1) : null;
      x.dData = has ? xround(k.rs + b.pa - c.rsMml / 10 - c.pa, 1) : null;
    });
    Object.keys(groups).forEach(function (hk) {
      var g = groups[hk],
        r = g.r;
      // limite: AAU Massive MIMO = total da combinação da doc; RRU = W por canal (ou limite conjunto das bandas)
      var dk = (r.doc || [])[0],
        ex = 0;
      if (r.mm) {
        g.lim = dk && dk.row ? dk.row.tot : null;
        ex = dk && dk.row ? (dk.row.umts || 0) * (dk.nU || 0) : 0;
      } else {
        g.lim = r.rruW;
        ex = (dk && dk.ulRule ? 0 : r.umtsW || 0) + (r.iotW || 0); // LampSite UMTS+LTE: o limite da doc já é só o do LTE
        if (r.docMulti && dk) {
          var sb = 0;
          ex = r.iotW || 0;
          dk.bands.forEach(function (b) {
            sb += dk.bandW[b] || 0;
            if (!(dk.ulRule && dk.ulRule[b])) ex += dk.uw[b] || 0;
          });
          g.lim = dk.shared != null ? dk.shared : sb;
        }
      }
      g.now += ex;
      g.sug += ex;
      Object.keys(g.car).forEach(function (ck) {
        out.list.push(g.car[ck]);
      });
    });
    return out;
  }
  // a célula já está com a sugestão no Proposto? (PA/PB sugeridos e potência automática)
  function hasSug(r, s) {
    return !!s && r.pa === s.pa && r.pb === s.pb && (!r.man || s.keepW);
  }
  // leva a sugestão para o Proposto das células pedidas (ids; vazio = site todo)
  function applySug(R, ids) {
    var S = suggest(R);
    R.rows.forEach(function (r) {
      var s = S.cells[r.id];
      if (!s || (ids && ids.indexOf(r.id) === -1)) return;
      var c = ed.c[r.id] || (ed.c[r.id] = {});
      if (!s.keepW) delete c.w;
      c.pa = s.pa;
      c.pb = s.pb;
      if (s.pa === ed.g.pa) delete c.pa;
      if (s.pb === ed.g.pb) delete c.pb;
      if (!Object.keys(c).length) delete ed.c[r.id];
      delete ed.off[r.id];
    });
  }
  // desenha o card "Sugestão · maior uso do hardware" (uma linha por portadora de cada equipamento)
  function sugCard(R) {
    var S = suggest(R),
      box = $("pwSug"),
      b = $("pwSugAll");
    var byId = {};
    R.rows.forEach(function (r) {
      byId[r.id] = r;
    });
    var ids = Object.keys(S.cells),
      done =
        ids.length > 0 &&
        ids.every(function (id) {
          return hasSug(byId[id], S.cells[id]);
        });
    var nrS = R.nr.filter(function (r) {
      return r.sug != null;
    });
    done =
      (done || !ids.length) &&
      nrS.every(function (r) {
        return r.pro === r.sug;
      });
    b.disabled = !(ids.length + nrS.length) || done;
    b.textContent = done && ids.length + nrS.length ? "✓ Sugestão aplicada no Proposto" : "Aplicar sugestão no site todo";
    $("pwSugUndo").hidden = !sugOld;
    if (!S.list.length && !nrS.length) {
      box.innerHTML = '<p class="empty-note">Sem células LTE ou 5G calculadas. Processe as Rodadas 1 e 2 na aba Entrada.</p>';
      return;
    }
    var pct = function (w, lim) {
      return lim ? " · " + Math.round((w / lim) * 100) + "%" : "";
    };
    var sg = function (v) {
      return v == null ? "—" : (v > 0 ? "+" : v < 0 ? "−" : "") + fmt(Math.abs(v), 1) + " dB";
    };
    box.innerHTML =
      '<div class="pw-tblwrap"><table class="pw"><thead><tr><th>Equipamento</th><th>Portadora</th><th>Células</th><th title="CRS Power Boosting lido no LST PDSCHCFG">Boost</th>' +
      '<th title="Soma das células LTE + 3G + NB-IoT no mesmo PA. AAU: total; RRU: por canal">Hoje (W)</th><th>Sugerido (W)</th><th>W/célula</th><th>PA / PB</th><th>RS</th>' +
      '<th title="Variação da potência dos dados (PDSCH, símbolo sem CRS)">Dados</th><th title="Variação da RSRP (potência do CRS)">Cobertura</th><th></th></tr></thead><tbody>' +
      S.list
        .map(function (x) {
          var r = x.r,
            g = x.g,
            u = r.rruU,
            over = g.okNow && g.lim && g.now > g.lim * 1.01,
            f = (r.doc || [])[0];
          var ok = x.ids.every(function (id) {
            return hasSug(byId[id], S.cells[id]);
          });
          return (
            "<tr><td>" +
            esc(u ? (f && f.f ? f.f.name : u.model || u.type || "RRU") + " · " + u.cab + "/" + u.srn + "/" + u.slot : "—") +
            "</td><td>" +
            esc((r.freq || r.band || "—") + " · " + r.bw + " MHz") +
            '</td><td class="mono">' +
            esc(x.ids.join(", ")) +
            '</td><td class="mono">' +
            fmt(x.boost) +
            ' dB</td><td class="mono">' +
            (g.okNow
              ? '<span class="flag ' +
                (over ? "b" : "") +
                '"' +
                (over ? ' title="Pela conta, o site usa hoje mais que o limite da doc"' : "") +
                ">" +
                fmt(xround(g.now, 1)) +
                pct(g.now, g.lim) +
                "</span>"
              : "—") +
            '</td><td class="mono"><b>' +
            fmt(xround(g.sug, 1)) +
            pct(g.sug, g.lim) +
            '</b></td><td class="mono">' +
            wTxt(x.W) +
            '</td><td class="mono"><b>' +
            esc(fmt(x.pa) + " / " + x.pb) +
            '</b></td><td class="mono">' +
            x.k.rsMml +
            '</td><td class="mono">' +
            sg(x.dData) +
            '</td><td class="mono">' +
            (x.dCrs != null && x.dCrs < -1 ? '<span class="flag w">' + sg(x.dCrs) + "</span>" : sg(x.dCrs)) +
            "</td><td>" +
            (ok
              ? '<span class="muted">✓ no Proposto</span>'
              : '<button type="button" class="ghost sm" data-sug="' +
                esc(
                  (r.share || [r.c])
                    .map(function (o) {
                      return o.id;
                    })
                    .join(",")
                ) +
                '" title="Aplica no Proposto de todas as células deste equipamento">Aplicar</button>') +
            "</td></tr>"
          );
        })
        .join("") +
      nrSugTr(R) +
      "</tbody></table></div>" +
      (S.skip.length
        ? '<p class="pw-note">Fora da sugestão (potência não calculada, veja a observação na tabela 2): ' + esc(S.skip.join(", ")) + "</p>"
        : "");
  }
  // recalcula tudo e redesenha a aba (contadores, avisos, tabela, scripts)
  function render() {
    if (!$("pane-pw")) return;
    var R = compute();
    last = R;
    if (!R) return;
    if (
      sel &&
      !R.rows.some(function (r) {
        return r.id === sel;
      })
    )
      sel = null;
    chips(R);
    msgs(R);
    table(R);
    sugCard(R);
    impAllBtn(R);
    var s = scripts(R);
    $("pwScript").textContent = s.ap || "— nada para aplicar —";
    $("pwRb").textContent = s.rb || "—";
    $("pwCnt").textContent = s.n ? "(" + s.n + " célula" + (s.n > 1 ? "s" : "") + ", " + s.cmds + " comandos)" : "";
    syncCfg();
  }
  // botão "Importar PA/PB atuais (todas)": liga/desliga para todas as células que têm valor lido
  function impAllBtn(R) {
    var b = $("pwImpAll"),
      ok = R.rows.filter(canImp),
      all = ok.length > 0 && ok.every(isImp);
    b.disabled = !ok.length;
    b.dataset.on = all ? "1" : "";
    b.textContent = all ? "↺ PA/PB padrão (todas)" : "⇐ Importar PA/PB atuais (todas)";
    b.title = !ok.length
      ? "Nenhuma célula com PA/PB atual lido (rode LST PDSCHCFG e LST CELLDLPCPDSCHPA na rodada 1)"
      : all
        ? "Voltar todas as células ao padrão (" + paLbl(ed.g.pa) + " / PB " + ed.g.pb + ")"
        : "Copia o PA e o PB que já estão configurados no site para o Proposto de todas as células (" + ok.length + ")";
  }
  // copia o padrão salvo (ed.g) para os campos da seção 1
  function syncCfg() {
    $("pwPa").value = String(ed.g.pa);
    $("pwPb").value = String(ed.g.pb);
    $("pwSplit").value = ed.g.split;
    $("pwMargin").value = ed.g.margin;
    $("pwDefW").value = ed.g.defW;
    $("pwOnlyChg").checked = !!ed.g.onlyChg;
    $("pwDoc").checked = ed.g.doc !== false;
    $("pwIot").checked = ed.g.iot !== false;
  }
  function changed() {
    render();
    $("pane-pw").dispatchEvent(new Event("change", { bubbles: false }));
  }

  // ===== eventos =====
  function init() {
    $("pwPa").innerHTML = opts(PA_LIST, DEF.pa, function (x) {
      return paLbl(x) + " → " + PA_ENUM[paKey(x)];
    });
    $("pwPb").innerHTML = opts([0, 1, 2, 3], DEF.pb, function (x) {
      return "PB " + x + " (2/4 portas: ρB/ρA " + PB_TXT[2][x] + ")";
    });
    $("pwPa").addEventListener("change", function () {
      ed.g.pa = +this.value;
      changed();
    });
    $("pwPb").addEventListener("change", function () {
      ed.g.pb = +this.value;
      changed();
    });
    $("pwSplit").addEventListener("change", function () {
      ed.g.split = this.value;
      changed();
    });
    $("pwMargin").addEventListener("change", function () {
      var v = num(this.value);
      ed.g.margin = v == null || v < 0 ? DEF.margin : v;
      changed();
    });
    $("pwDefW").addEventListener("change", function () {
      var v = num(this.value);
      ed.g.defW = v == null || v <= 0 ? DEF.defW : v;
      changed();
    });
    $("pwOnlyChg").addEventListener("change", function () {
      ed.g.onlyChg = this.checked;
      changed();
    });
    $("pwDoc").addEventListener("change", function () {
      ed.g.doc = this.checked;
      changed();
    });
    $("pwIot").addEventListener("change", function () {
      ed.g.iot = this.checked;
      changed();
    });
    $("pwRestore").addEventListener("click", function () {
      if (
        (Object.keys(ed.c).length || Object.keys(ed.p3g || {}).length) &&
        !confirm("Voltar ao padrão e apagar as edições por célula e o 3G planejado?")
      )
        return;
      ed = { v: 2, g: clone(DEF), c: {}, off: {}, p3g: {}, opt: {}, n: {} };
      changed();
    });
    $("pwTbl").addEventListener("change", function (e) {
      var t = e.target,
        hk = t.getAttribute("data-k");
      if (hk) {
        var hf = t.getAttribute("data-f");
        if (hf === "opt") {
          ed.opt = ed.opt || {};
          if (+t.value) ed.opt[hk] = +t.value;
          else delete ed.opt[hk];
          setTimeout(changed, 0);
          return;
        }
        ed.p3g = ed.p3g || {};
        var pp = ed.p3g[hk] || (ed.p3g[hk] = {}),
          vv = t.value.trim();
        if (hf === "b") pp.b = vv;
        else {
          var nn2 = num(vv);
          if (nn2 == null || nn2 <= 0) delete pp[hf];
          else pp[hf] = hf === "n" ? Math.floor(nn2) : nn2;
        }
        if (!(+pp.n > 0)) delete ed.p3g[hk];
        setTimeout(changed, 0);
        return;
      }
      var id = t.getAttribute("data-id"),
        f = t.getAttribute("data-f");
      if (!id || !f) return;
      if (f === "nw") {
        ed.n = ed.n || {};
        var wn = num(t.value);
        if (wn == null || wn <= 0) delete ed.n[id];
        else ed.n[id] = wn;
        setTimeout(changed, 0);
        return;
      }
      if (f === "u3g") {
        var Rr =
            last && last.rows
              ? last.rows.filter(function (x) {
                  return x.id === id;
                })[0]
              : null,
          kk = Rr && Rr.rruU ? Rr.rruU.k : null;
        if (!kk) return;
        ed.p3g = ed.p3g || {};
        var nv = num(t.value);
        if (nv == null || nv < 0) delete ed.p3g[kk];
        else ed.p3g[kk] = { abs: Math.floor(nv) };
        setTimeout(changed, 0);
        return;
      }
      var c = ed.c[id] || (ed.c[id] = {}),
        v = t.value.trim();
      var auto =
        last &&
        last.rows.filter(function (x) {
          return x.id === id;
        })[0];
      if (v === "" || (f === "umts" && auto && num(v) === auto.umtsAuto)) delete c[f];
      else c[f] = f === "pa" || f === "pb" ? +v : num(v);
      if (!Object.keys(c).length) delete ed.c[id];
      sel = id;
      setTimeout(changed, 0); // fora do blur do campo
    });
    $("pwTbl").addEventListener("click", function (e) {
      var t = e.target;
      if (t.id === "pwAll") {
        var on = t.checked;
        (last ? last.rows : []).forEach(function (r) {
          if (!r.block) {
            ed.off[r.id] = !on; // false = marcada à mão (vale também para a que não muda nada)
          }
        });
        (last ? last.nr : []).forEach(function (r) {
          if (r.chg) ed.off[r.key] = !on;
        });
        setTimeout(changed, 0);
        return;
      }
      var im = t.closest && t.closest("[data-imp]");
      if (im) {
        var rr =
          last &&
          last.rows.filter(function (x) {
            return x.id === im.getAttribute("data-imp");
          })[0];
        if (rr && canImp(rr)) {
          setImp(rr, !isImp(rr));
          sel = rr.id;
          setTimeout(changed, 0);
        }
        return;
      }
      var ck = t.getAttribute && t.getAttribute("data-ck");
      if (ck) {
        ed.off[ck] = !t.checked;
        setTimeout(changed, 0);
        return;
      }
      if (t.closest("input,select")) return;
      var tr = t.closest("tr.r");
      if (!tr) return;
      var tid = tr.getAttribute("data-id");
      sel = sel === tid ? null : tid; // clicar de novo na mesma linha tira o destaque
      paintSel();
    });
    // sugestão de maior uso: site todo, um equipamento ou desfazer
    $("pwSugAll").addEventListener("click", function () {
      if (!last) return;
      sugOld = sugOld || clone(ed);
      applySug(last);
      applyNr(last);
      changed();
    });
    $("pwSugUndo").addEventListener("click", function () {
      if (!sugOld) return;
      ed = sugOld;
      sugOld = null;
      changed();
    });
    $("pwSug").addEventListener("click", function (e) {
      var tn = e.target.closest && e.target.closest("[data-sugn]");
      if (tn && last) {
        sugOld = sugOld || clone(ed);
        applyNr(last, tn.getAttribute("data-sugn").split(","));
        setTimeout(changed, 0);
        return;
      }
      var t = e.target.closest && e.target.closest("[data-sug]");
      if (!t || !last) return;
      sugOld = sugOld || clone(ed);
      applySug(last, t.getAttribute("data-sug").split(","));
      setTimeout(changed, 0);
    });
    $("pwImpAll").addEventListener("click", function () {
      if (!last) return;
      var on = this.dataset.on !== "1";
      last.rows.filter(canImp).forEach(function (r) {
        setImp(r, on);
      });
      changed();
    });
    // copia o texto de uma caixa para a área de transferência e mostra "Copiado!" no botão
    function copy(id, btn) {
      var t = $(id).textContent,
        o = btn.textContent;
      var done = function (ok) {
        btn.textContent = ok ? "Copiado!" : "Selecione e copie";
        setTimeout(function () {
          btn.textContent = o;
        }, 1500);
      };
      var fb = function () {
        try {
          var ta = document.createElement("textarea");
          ta.value = t;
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
        navigator.clipboard.writeText(t).then(function () {
          done(true);
        }, fb);
      else fb();
    }
    $("pwCopy").addEventListener("click", function () {
      copy("pwScript", this);
    });
    $("pwCopyRb").addEventListener("click", function () {
      copy("pwRb", this);
    });
    $("pwDl").addEventListener("click", function () {
      var ne = (window.CA_TOOL && window.CA_TOOL.ne && window.CA_TOOL.ne()) || "site";
      var body =
        "// Potência LTE — " +
        ne +
        " — " +
        new Date().toLocaleString("pt-BR") +
        "\n" +
        $("pwScript").textContent +
        "\n\n// ROLLBACK\n" +
        $("pwRb")
          .textContent.split("\n")
          .map(function (l) {
            return "// " + l;
          })
          .join("\n") +
        "\n";
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([body], { type: "text/plain" }));
      a.download = "potencia_" + ne + ".txt";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        URL.revokeObjectURL(a.href);
        a.remove();
      }, 500);
    });
    syncCfg();
  }

  window.PW_TOOL = {
    setText: function (t) {
      text = String(t || "");
      sel = null;
      sugOld = null;
      render();
    },
    render: render,
    // limpa a aba (sem site carregado)
    reset: function () {
      text = "";
      sel = null;
      sugOld = null;
      ed = { v: 2, g: clone(DEF), c: {}, off: {}, p3g: {}, opt: {}, n: {} };
      render();
    },
    getEdits: function () {
      return clone(ed);
    },
    // restaura as edições salvas no histórico (coletas antigas sem v:2 voltam ao padrão PA −3 / PB 1)
    setEdits: function (o) {
      sugOld = null;
      var g = Object.assign({}, (o && o.g) || {});
      if (!o || o.v !== 2) {
        delete g.pa;
        delete g.pb;
      } // coletas antigas: padrão novo PA −3 / PB 1
      ed = {
        v: 2,
        g: Object.assign(clone(DEF), g),
        c: (o && o.c) || {},
        off: (o && o.off) || {},
        p3g: (o && o.p3g) || {},
        opt: (o && o.opt) || {},
        n: (o && o.n) || {}
      };
      render();
    },
    // há alguma edição diferente do padrão? (vai para o histórico)
    hasEdits: function () {
      return (
        Object.keys(ed.c).length > 0 ||
        Object.keys(ed.off).length > 0 ||
        Object.keys(ed.p3g || {}).length > 0 ||
        Object.keys(ed.opt || {}).length > 0 ||
        Object.keys(ed.n || {}).length > 0 ||
        JSON.stringify(ed.g) !== JSON.stringify(DEF)
      );
    },
    // selo da aba no menu: quantas células vão mudar
    badge: function () {
      if (!last || !(last.rows.length + last.nr.length)) return "";
      var n = last.rows
        .filter(function (r) {
          return r.chg && !r.block;
        })
        .concat(last.nr.filter(nrOn)).length;
      return n ? n + " mudar" : "✓";
    },
    _calc: calc,
    _suggest: function () {
      return suggest(compute());
    },
    _compute: function () {
      return compute();
    },
    _scripts: function () {
      return scripts(compute());
    }
  };
  init();
})();

/* ================= Aba RAN Sharing (página original embutida, isolada num iframe) ================= */
(function () {
  "use strict";
  var loaded = false;
  window.RS_TAB = {
    // aba 11: abre a ferramenta de Relatórios (guardada em base64 em js/relatorios_fonte.js) dentro do iframe, só na 1ª vez
    load: function () {
      if (loaded) return;
      loaded = true;
      var b = window.TB_RS_SRC || "",
        bin = atob(b),
        u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      document.getElementById("rsFrame").srcdoc = new TextDecoder("utf-8").decode(u);
    }
  };
})();
