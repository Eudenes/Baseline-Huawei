/* cfg_inspect.js — leitura de um backup de configuração SRAN já pronto (CFGDATA.XML / SR-XXXX_CFGDATA.XML)
   Núcleo sem DOM (CFG_INSPECT): roda no navegador e no node.

   Serve para o arquivo que NÃO é 4G puro (BTS3900 producttype 118 / BTS5900 producttype 126, com NODE +
   eNodeBFunction + gNodeBFunction e/ou NodeBFunction). Em vez de converter, a aba 14 mostra o que o site tem,
   o que é diferente do site "macro" que a ferramenta conhece (BBU5900, LampSite RHUB + pRRU, célula multi-pRRU,
   5G NSA, transmissão nova) e os comandos MML equivalentes (LST para conferir no site e ADD para recriar).

   Equivalências XML → MML usadas (mesmo MO, nome da classe no XML × comando):
     EuSectorEqmGroup (LocalCellId, SectorEqmGroupId, SectorEqmId, BaseBandEqmId) → ADD EUSECTOREQMGROUP + ADD EUSECTOREQMID2GROUP
       (no LampSite a célula LTE liga em grupo de Sector Equipment; não existe EUCELLSECTOREQM)
     eUCommCellSectorEqmGrp → LST EUCOMMCELLSECEQMGRP (célula comum, mesma lógica)
     NRDUCellTrp / NRDUCellCoverage → LST NRDUCELLTRP / LST NRDUCELLCOVERAGE
     RHUB (SRN da RHUB = cabeça das RRUCHAIN dos pRRU) → LST RHUB
     NrNFreq.DlArfcn / NrScgFreqConfig.ScgDlArfcn = NR-ARFCN do SSB (vem do GSCN = NRDUCell.SsbFreqPos), não o DlNarfcn central */
var CFG_INSPECT = (function () {
  "use strict";

  // ---------------------------------------------------------------- leitura (regex: guarda o comentário <!--texto--> de cada valor)
  function read(text) {
    var fh = {},
      m = /<spec:fileHeader([^>]*)\/?>/i.exec(text);
    if (m)
      m[1].replace(/([\w:]+)="([^"]*)"/g, function (_, k, v) {
        fh[k.toLowerCase()] = v;
      });
    var secs = [],
      re = /<spec:syndata([^>]*)>([\s\S]*?)<\/spec:syndata>/gi,
      s;
    while ((s = re.exec(text))) {
      var at = {};
      s[1].replace(/([\w:]+)="([^"]*)"/g, function (_, k, v) {
        at[k] = v;
      });
      var mos = {},
        body = s[2],
        rm = /<(\w+)>\s*<attributes>([\s\S]*?)<\/attributes>\s*<\/\1>/g,
        mo;
      while ((mo = rm.exec(body))) {
        var v = {},
          d = {},
          ra = /<(\w+)>([^<]*)<\/\1>(?:<!--([\s\S]*?)-->)?/g,
          a,
          n = 0;
        while ((a = ra.exec(mo[2]))) {
          v[a[1]] = a[2];
          if (a[3] != null) d[a[1]] = a[3].trim();
          n++;
        }
        if (!n) continue;
        (mos[mo[1]] = mos[mo[1]] || []).push({ v: v, d: d });
      }
      secs.push({ ft: at.FunctionType || "", id: at.Id || "", nerm: at.nermversion || "", mos: mos });
    }
    return { fh: fh, secs: secs };
  }
  function sec(D, ft) {
    return (
      D.secs.filter(function (x) {
        return x.ft === ft;
      })[0] || null
    );
  }
  function list(S, cls) {
    return S && S.mos[cls] ? S.mos[cls] : [];
  }
  function val(o, k) {
    return o && o.v[k] != null ? o.v[k] : "";
  }
  function txt(o, k) {
    var v = val(o, k),
      d = o && o.d[k];
    return d && d !== v ? d : v;
  } // "BTS5900", "MPMU", "n78"…
  function num(x) {
    return x === "" || x == null ? NaN : +x;
  }

  // GSCN (SsbFreqPos) → NR-ARFCN do SSB (3GPP TS 38.104 §5.4.3.1)
  function gscnToArfcn(gscn) {
    var g = num(gscn),
      f;
    if (isNaN(g)) return "";
    if (g >= 2 && g <= 7498) {
      var N = Math.round((g + 1.5) / 3),
        M = g - 3 * N;
      f = N * 1.2 + M * 0.05;
    } // < 3 GHz (MHz)
    else if (g >= 7499 && g <= 22255) f = 3000 + (g - 7499) * 1.44;
    else if (g >= 22256) f = 24250.08 + (g - 22256) * 17.28;
    else return "";
    var ar = f < 3000 ? f / 0.005 : f < 24250 ? 600000 + (f - 3000) / 0.015 : 2016667 + (f - 24250.08) / 0.06;
    return String(Math.round(ar));
  }
  // frequência (MHz) de um NR-ARFCN
  function arfcnMHz(a) {
    a = num(a);
    if (isNaN(a)) return "";
    var f = a < 600000 ? a * 0.005 : a < 2016667 ? 3000 + (a - 600000) * 0.015 : 24250.08 + (a - 2016667) * 0.06;
    return f.toFixed(2);
  }
  var LTE_BAND = {
    "1": "2100",
    "3": "1800",
    "5": "850",
    "7": "2600",
    "8": "900",
    "28": "700",
    "38": "2600 TDD",
    "40": "2300 TDD",
    "41": "2500 TDD",
    "42": "3500 TDD"
  };

  // ---------------------------------------------------------------- análise
  function inspect(text) {
    var D = read(text),
      N = sec(D, "NODE"),
      E = sec(D, "eNodeBFunction"),
      G = sec(D, "gNodeBFunction"),
      U = sec(D, "NodeBFunction");
    if (!N) throw new Error("Não achei o bloco NODE — não parece um backup SRAN.");
    var pt = D.fh.producttype || "",
      nerm = D.fh.nenrmversion || "";
    var ne = val(list(N, "NE")[0], "NENAME") || val(list(N, "NODE")[0], "NODENAME") || "SITE";
    var R = {
      site: ne,
      producttype: pt,
      product: txt(list(N, "NODE")[0], "PRODUCTTYPE") || (pt === "126" ? "BTS5900" : pt === "118" ? "BTS3900" : ""),
      version: D.fh.neversion || "",
      nerm: nerm,
      functions: D.secs.map(function (s) {
        return s.ft;
      }),
      boards: [],
      rhubs: [],
      rrus: [],
      chains: [],
      sectors: [],
      lte: [],
      nr: [],
      umts: 0,
      diffs: [],
      checks: [],
      lst: [],
      add: []
    };

    // ---------- hardware
    var subr = list(N, "SUBRACK").filter(function (s) {
      return val(s, "SRN") === "0";
    })[0];
    R.bbu = subr ? txt(subr, "TYPE") : "";
    list(N, "BBP")
      .concat(list(N, "MPT"))
      .forEach(function (b) {
        R.boards.push({
          cn: val(b, "CN"),
          srn: val(b, "SRN"),
          sn: val(b, "SN"),
          type: txt(b, "TYPE"),
          ws: txt(b, "BBWS")
            .replace(/^\d+\s*\(\s*|\s*\)$/g, "")
            .split(";")
            .filter(function (x) {
              return /YES/.test(x);
            })
            .map(function (x) {
              return x.split(":")[0];
            })
            .join("+")
        });
      });
    var bbeq = {};
    list(N, "BASEBANDEQM").forEach(function (b) {
      bbeq[val(b, "BASEBANDEQMID")] = "slot " + val(b, "SN");
    });
    list(N, "RHUB").forEach(function (h) {
      R.rhubs.push({ cn: val(h, "CN"), srn: val(h, "SRN"), sn: val(h, "SN"), chain: val(h, "RCN"), name: val(h, "RN") });
    });
    var rhubSrn = {};
    R.rhubs.forEach(function (h) {
      rhubSrn[h.cn + "_" + h.srn + "_" + h.sn] = h;
    });
    list(N, "RRUCHAIN").forEach(function (c) {
      var hk = val(c, "HCN") + "_" + val(c, "HSRN") + "_" + val(c, "HSN");
      R.chains.push({ no: val(c, "RCN"), head: hk, headIsRhub: !!rhubSrn[hk], port: val(c, "HPN"), topo: txt(c, "TT") });
    });
    list(N, "RRU").forEach(function (u) {
      var ch = R.chains.filter(function (c) {
        return c.no === val(u, "RCN");
      })[0];
      R.rrus.push({
        cn: val(u, "CN"),
        srn: val(u, "SRN"),
        sn: val(u, "SN"),
        chain: val(u, "RCN"),
        type: txt(u, "RT"),
        mode: txt(u, "RS"),
        tx: val(u, "TXNUM"),
        rx: val(u, "RXNUM"),
        name: val(u, "RN"),
        viaRhub: !!(ch && ch.headIsRhub),
        head: ch ? ch.head.replace(/_/g, "/") + " porta " + ch.port : ""
      });
    });
    var secEq = {};
    list(N, "SECTOREQM").forEach(function (s) {
      secEq[val(s, "SECTOREQMID")] = { sector: val(s, "SECTORID"), rru: val(s, "CN") + "/" + val(s, "SRN") + "/" + val(s, "SN") };
    });
    list(N, "SECTOR").forEach(function (s) {
      R.sectors.push({ id: val(s, "SECTORID"), name: val(s, "SECNAME"), rru: val(s, "CN") + "/" + val(s, "SRN") + "/" + val(s, "SN") });
    });
    var lampsite =
      R.rhubs.length > 0 ||
      R.rrus.some(function (u) {
        return /MPMU|PRRU|PICO/i.test(u.type);
      });
    R.lampsite = lampsite;

    // ---------- LTE
    var grpItems = {};
    list(E, "EuSectorEqmGroup").forEach(function (g) {
      var k = val(g, "LocalCellId");
      (grpItems[k] = grpItems[k] || []).push({
        grp: val(g, "SectorEqmGroupId"),
        sec: val(g, "SectorEqmId"),
        bb: val(g, "BaseBandEqmId"),
        rs: val(g, "ReferenceSignalPwr")
      });
    });
    var cse = {};
    list(E, "eUCellSectorEqm").forEach(function (s) {
      (cse[val(s, "LocalCellId")] = cse[val(s, "LocalCellId")] || []).push({
        sec: val(s, "SectorEqmId"),
        bb: val(s, "BaseBandEqmId"),
        rs: val(s, "ReferenceSignalPwr")
      });
    });
    var pdsch = {};
    list(E, "PDSCHCfg").forEach(function (p) {
      pdsch[val(p, "LocalCellId")] = { rs: val(p, "ReferenceSignalPwr"), pb: val(p, "Pb") };
    });
    var enbId = val(list(E, "eNodeBFunction")[0], "eNodeBId");
    list(E, "Cell").forEach(function (c) {
      var id = val(c, "LocalCellId"),
        g = grpItems[id] || [],
        s = cse[id] || [];
      R.lte.push({
        id: id,
        name: val(c, "CellName"),
        band: val(c, "FreqBand"),
        freq: LTE_BAND[val(c, "FreqBand")] || "",
        earfcn: val(c, "DlEarfcn"),
        bw: txt(c, "DlBandWidth"),
        pci: val(c, "PhyCellId"),
        cellId: val(c, "CellId"),
        txrx: txt(c, "TxRxMode"),
        multi: txt(c, "MultiRruCellMode"),
        multiFlag: val(c, "MultiRruCellFlag"),
        bind: g.length ? "GRUPO" : s.length ? "SECEQM" : "",
        secs: (g.length ? g : s).map(function (x) {
          return x.sec;
        }),
        grp: g.map(function (x) {
          return x.grp;
        }),
        bb: (g.length ? g : s).map(function (x) {
          return x.bb;
        }),
        grpRs: g.map(function (x) {
          return x.rs;
        }),
        cseRs: s.map(function (x) {
          return x.rs;
        }),
        rs: (pdsch[id] || {}).rs || "",
        pb: (pdsch[id] || {}).pb || ""
      });
    });

    // ---------- NR
    var trp = {},
      cov = {},
      ssbOf = {};
    list(G, "NRDUCellTrp").forEach(function (t) {
      trp[val(t, "NrDuCellId")] = {
        id: val(t, "NrDuCellTrpId"),
        bb: val(t, "BasebandEqmId") || val(t, "BaseBandEqmId"),
        txrx: txt(t, "TxRxMode"),
        pwr: val(t, "MaxTransmitPower")
      };
    });
    list(G, "NRDUCellCoverage").forEach(function (c) {
      (cov[val(c, "NrDuCellTrpId")] = cov[val(c, "NrDuCellTrpId")] || []).push(val(c, "SectorEqmId"));
    });
    var gop = list(G, "gNBOperator")[0];
    list(G, "NRDUCell").forEach(function (c) {
      var id = val(c, "NrDuCellId"),
        t = trp[id] || {},
        ssb = gscnToArfcn(val(c, "SsbFreqPos"));
      ssbOf[id] = ssb;
      R.nr.push({
        id: id,
        name: val(c, "NrDuCellName"),
        band: txt(c, "FrequencyBand"),
        dl: val(c, "DlNarfcn"),
        dlMHz: arfcnMHz(val(c, "DlNarfcn")),
        gscn: val(c, "SsbFreqPos"),
        ssb: ssb,
        ssbMHz: arfcnMHz(ssb),
        pci: val(c, "PhysicalCellId"),
        cellId: val(c, "CellId"),
        duplex: txt(c, "DuplexMode"),
        scs: txt(c, "SubcarrierSpacing"),
        slot: txt(c, "SlotAssignment"),
        trp: t.id || "",
        bb: t.bb || "",
        txrx: t.txrx || "",
        pwr: t.pwr || "",
        secs: t.id ? cov[t.id] || [] : []
      });
    });
    R.gnbId = val(list(G, "gNodeBFunction")[0], "gNBId");
    R.nsa = gop ? /Non-Standalone|NSA/i.test(txt(gop, "NrNetworkingOption")) : false;
    R.umts = list(U, "ULOCELL").length;

    // ---------- NRNFREQ / SCG no LTE × SSB das células NR do próprio site
    var nrnf = {};
    list(E, "NrNFreq").forEach(function (f) {
      (nrnf[val(f, "LocalCellId")] = nrnf[val(f, "LocalCellId")] || []).push(val(f, "DlArfcn"));
    });
    var scg = list(E, "NrScgFreqConfig").map(function (f) {
      return { pcc: val(f, "PccDlEarfcn"), scg: val(f, "ScgDlArfcn") };
    });
    R.nrnfreq = nrnf;
    R.scg = scg;

    // ---------- transmissão (modelo antigo × novo)
    var oldTx = list(N, "DEVIP").length + list(N, "IPRT").length + list(N, "SCTPLNK").length + list(N, "IPPATH").length;
    var newTx = list(N, "IPADDR4").length + list(N, "IPROUTE4").length + list(N, "SCTPHOST").length + list(N, "USERPLANEHOST").length;
    R.tx = {
      old: oldTx,
      neu: newTx,
      devip: list(N, "DEVIP").map(function (d) {
        return { ip: val(d, "IP"), mask: val(d, "MASK"), pt: txt(d, "PT"), pn: val(d, "PN"), lbl: val(d, "USERLABEL") };
      }),
      sctpHost: list(N, "SCTPHOST").map(function (h) {
        return { id: val(h, "SCTPHOSTID"), ip: val(h, "SIGIP1V4"), pn: val(h, "PN"), lbl: val(h, "USERLABEL") };
      }),
      epg: list(N, "EPGROUP").map(function (g) {
        return { id: val(g, "EPGROUPID"), lbl: val(g, "USERLABEL") };
      })
    };

    // ---------------------------------------------------------------- diferenças em relação ao site "macro 3900" que a ferramenta conhece
    var d = R.diffs;
    if (pt === "126")
      d.push({
        t: "BBU5900 / BTS5900",
        x:
          "producttype 126 e nenrmversion " +
          (nerm.split("V")[0] || "5900BTSDATA") +
          " (o macro 3900 é 118 / 3900BTSDATA). O NODE usa o modelo " +
          (N.nerm || "") +
          ". Não converta como 4G puro: já é SRAN."
      });
    if (G)
      d.push({
        t: "5G (gNodeBFunction)",
        x:
          "terceiro bloco além de NODE e eNodeB: " +
          R.nr.length +
          " célula(s) NR" +
          (R.nsa ? " em NSA (âncora LTE)" : "") +
          ", gNBId " +
          R.gnbId +
          ". No MML as células NR são NRCELL (CU) + NRDUCELL (DU) + NRDUCELLTRP (baseband) + NRDUCELLCOVERAGE (Sector Equipment)."
      });
    if (R.rhubs.length)
      d.push({
        t: "LampSite: RHUB + pRRU",
        x:
          R.rhubs.length +
          " RHUB (" +
          R.rhubs
            .map(function (h) {
              return h.cn + "/" + h.srn + "/" + h.sn;
            })
            .join(", ") +
          ") ligada(s) na BBP; os pRRU (" +
          R.rrus
            .map(function (u) {
              return u.type;
            })
            .filter(function (x, i, a) {
              return a.indexOf(x) === i;
            })
            .join(", ") +
          ") ficam em RRUCHAIN cuja cabeça é a RHUB (HSRN = SRN da RHUB), não uma placa da BBU."
      });
    var grpCells = R.lte.filter(function (c) {
      return c.bind === "GRUPO";
    });
    if (grpCells.length)
      d.push({
        t: "Célula LTE em grupo de Sector Equipment",
        x:
          grpCells
            .map(function (c) {
              return c.name;
            })
            .join(", ") +
          ": a ligação célula → setor é EUSECTOREQMGROUP + EUSECTOREQMID2GROUP (não EUCELLSECTOREQM). " +
          (grpCells.some(function (c) {
            return /MPRU/i.test(c.multi);
          })
            ? "MultiRruCellMode = MPRU_AGGREGATION (vários pRRU numa célula)."
            : "")
      });
    var rsInv = grpCells.filter(function (c) {
      return c.grpRs.some(function (r) {
        return r === "32767";
      });
    });
    if (rsInv.length)
      d.push({
        t: "Potência (RS) no LampSite",
        x:
          "o ReferenceSignalPwr do grupo está 32767 (= não configurado) → vale o do PDSCHCFG da célula: " +
          rsInv
            .map(function (c) {
              return c.name + " RS " + (c.rs !== "" ? (c.rs / 10).toFixed(1) + " dBm" : "?");
            })
            .join(", ") +
          ". Mexer na potência = MOD PDSCHCFG (ou MOD EUSECTOREQMGROUP:REFERENCESIGNALPWR)."
      });
    var samePci = {};
    R.lte.forEach(function (c) {
      (samePci[c.pci] = samePci[c.pci] || []).push(c);
    });
    Object.keys(samePci).forEach(function (p) {
      var l = samePci[p];
      if (
        l.length > 1 &&
        l.every(function (c) {
          return c.band === l[0].band;
        })
      )
        d.push({
          t: "PCI repetido",
          x:
            "PCI " +
            p +
            " em " +
            l
              .map(function (c) {
                return c.name + " (EARFCN " + c.earfcn + ")";
              })
              .join(" e ") +
            " — portadoras diferentes no mesmo pRRU; normal se forem frequências distintas."
        });
    });
    R.nr.forEach(function (c) {
      if (c.ssb && c.ssb !== c.dl)
        d.push({
          t: "NR: ARFCN do SSB ≠ ARFCN central",
          x:
            c.name +
            ": DlNarfcn " +
            c.dl +
            " (" +
            c.dlMHz +
            " MHz, centro da portadora) × SSB " +
            c.ssb +
            " (" +
            c.ssbMHz +
            " MHz, GSCN " +
            c.gscn +
            "). O NRNFREQ/NRSCGFREQCONFIG do LTE usa o do SSB (" +
            c.ssb +
            ")."
        });
    });
    if (
      R.nr.some(function (c) {
        return c.bb === "255";
      })
    )
      d.push({
        t: "NR sem baseband fixa",
        x:
          "NRDUCELLTRP com BasebandEqmId = 255 (automático): a célula NR usa a BBP que trabalha em NR (" +
          R.boards
            .filter(function (b) {
              return /NR/.test(b.ws);
            })
            .map(function (b) {
              return "slot " + b.sn;
            })
            .join(", ") +
          "), sem BASEBANDEQM amarrado. No LTE o BASEBANDEQM vem do grupo/EUCELLSECTOREQM."
      });
    // nome do pRRU/RRU × o que ele realmente carrega (RS da RRU e setor)
    R.rrus.forEach(function (u) {
      var nm = u.name.toUpperCase(),
        nr = /NR/.test(u.mode) && !/LTE|GSM|UMTS/.test(u.mode),
        lte = /LTE/.test(u.mode);
      var sct = R.sectors
        .filter(function (s) {
          return s.rru === u.cn + "/" + u.srn + "/" + u.sn;
        })
        .map(function (s) {
          return s.name;
        })
        .join(", ");
      if ((nr && /(^|_)L\d{3,4}/.test(nm)) || (lte && !nr && /(^|_)N\d{3,4}/.test(nm)))
        d.push({
          t: "Nome de RRU trocado",
          x:
            "RRU " +
            u.cn +
            "/" +
            u.srn +
            "/" +
            u.sn +
            ' chama "' +
            u.name +
            '" mas trabalha em ' +
            u.mode +
            (sct ? " (setor " + sct + ")" : "") +
            ". Corrigir: MOD RRU:CN=" +
            u.cn +
            ",SRN=" +
            u.srn +
            ",SN=" +
            u.sn +
            ',RN="' +
            (sct ? "RRU_" + sct.split(",")[0].trim() : u.name) +
            '";'
        });
    });
    if (oldTx && newTx)
      d.push({
        t: "Transmissão mista",
        x:
          "modelo antigo (DEVIP/IPRT/SCTPLNK: " +
          oldTx +
          " MOs) para o LTE e modelo novo (SCTPHOST/SCTPPEER/EPGROUP: " +
          newTx +
          " MOs) para o NR. Os comandos de IP mudam conforme o MO."
      });

    // ---------------------------------------------------------------- conferências
    var ssbs = R.nr
      .map(function (c) {
        return c.ssb;
      })
      .filter(Boolean);
    Object.keys(nrnf).forEach(function (lc) {
      nrnf[lc].forEach(function (a) {
        if (ssbs.length && ssbs.indexOf(a) < 0)
          R.checks.push({
            ok: false,
            x: "NRNFREQ da célula LTE " + lc + " aponta " + a + ", mas o SSB das células NR do site é " + ssbs.join("/") + "."
          });
      });
    });
    if (ssbs.length && Object.keys(nrnf).length && !R.checks.length)
      R.checks.push({ ok: true, x: "NRNFREQ das células LTE = SSB das células NR do site (" + ssbs.join("/") + ")." });
    var pccs = R.lte.map(function (c) {
      return c.earfcn;
    });
    scg.forEach(function (s) {
      if (pccs.indexOf(s.pcc) < 0)
        R.checks.push({
          ok: true,
          info: true,
          x: "NRSCGFREQCONFIG com PCC " + s.pcc + " (EARFCN que não é de célula deste site — vale para PCC vizinha/futura)."
        });
    });
    R.lte.forEach(function (c) {
      if (!c.bind)
        R.checks.push({ ok: false, x: "Célula LTE " + c.name + " sem ligação com Sector Equipment (nem EUCELLSECTOREQM nem grupo)." });
    });
    R.nr.forEach(function (c) {
      if (!c.secs.length) R.checks.push({ ok: false, x: "Célula NR " + c.name + " sem NRDUCELLCOVERAGE." });
    });

    // ---------------------------------------------------------------- comandos: conferir (LST) e equivalência (ADD)
    var L = R.lst;
    L.push("// Leitura no site " + ne + " (equivalente ao que está no XML)");
    L.push("LST BBP:;", "LST BASEBANDEQM:;", "LST RRUCHAIN:;", "LST RRU:;");
    if (R.rhubs.length) L.push("LST RHUB:;", "DSP RHUB:;");
    L.push("LST SECTOR:;", "LST SECTOREQM:;");
    if (E) {
      L.push("LST CELL:;", "LST PDSCHCFG:;");
      if (grpCells.length) L.push("LST EUSECTOREQMGROUP:;", "LST EUSECTOREQMID2GROUP:;");
      if (
        R.lte.some(function (c) {
          return c.bind === "SECEQM";
        })
      )
        L.push("LST EUCELLSECTOREQM:;");
      if (Object.keys(nrnf).length) L.push("LST NRNFREQ:;", "LST NRSCGFREQCONFIG:;");
    }
    if (G)
      L.push(
        "LST GNODEBFUNCTION:;",
        "LST GNBOPERATOR:;",
        "LST NRCELL:;",
        "LST NRDUCELL:;",
        "LST NRDUCELLTRP:;",
        "LST NRDUCELLCOVERAGE:;",
        "DSP NRCELL:;"
      );
    if (E) L.push("DSP CELL:;");

    var A = R.add;
    A.push("// Equivalência em MML do que o XML tem (para conferir/recriar; NÃO rodar sem revisar)");
    R.lte.forEach(function (c) {
      if (c.bind === "GRUPO") {
        var gs = {};
        (grpItems[c.id] || []).forEach(function (x) {
          (gs[x.grp] = gs[x.grp] || { bb: x.bb, rs: x.rs, secs: [] }).secs.push(x.sec);
        });
        Object.keys(gs).forEach(function (g) {
          A.push(
            "ADD EUSECTOREQMGROUP:LOCALCELLID=" +
              c.id +
              ",SECTOREQMGROUPID=" +
              g +
              (gs[g].rs !== "" && gs[g].rs !== "32767" ? ",REFERENCESIGNALPWR=" + gs[g].rs : "") +
              ",BASEBANDEQMID=" +
              gs[g].bb +
              "; // " +
              c.name
          );
          gs[g].secs.forEach(function (s) {
            A.push("ADD EUSECTOREQMID2GROUP:LOCALCELLID=" + c.id + ",SECTOREQMGROUPID=" + g + ",SECTOREQMID=" + s + ";");
          });
        });
      } else if (c.bind === "SECEQM") {
        (cse[c.id] || []).forEach(function (x) {
          A.push(
            "ADD EUCELLSECTOREQM:LOCALCELLID=" +
              c.id +
              ",SECTOREQMID=" +
              x.sec +
              (x.rs && x.rs !== "32767" ? ",REFERENCESIGNALPWR=" + x.rs : "") +
              ",BASEBANDEQMID=" +
              x.bb +
              "; // " +
              c.name
          );
        });
      }
      if (c.rs !== "")
        A.push(
          "MOD PDSCHCFG:LOCALCELLID=" + c.id + ",REFERENCESIGNALPWR=" + c.rs + ",PB=" + c.pb + "; // RS " + (c.rs / 10).toFixed(1) + " dBm"
        );
    });
    R.nr.forEach(function (c) {
      if (c.trp)
        A.push(
          "ADD NRDUCELLTRP:NRDUCELLTRPID=" +
            c.trp +
            ",NRDUCELLID=" +
            c.id +
            (c.bb && c.bb !== "255" ? ",BASEBANDEQMID=" + c.bb : "") +
            ",MAXTRANSMITPOWER=" +
            c.pwr +
            "; // " +
            c.name +
            " · " +
            c.txrx +
            " · " +
            (c.pwr / 10).toFixed(1) +
            " dBm"
        );
      c.secs.forEach(function (s) {
        A.push(
          "ADD NRDUCELLCOVERAGE:NRDUCELLTRPID=" + c.trp + ",NRDUCELLCOVERAGEID=" + (c.secs.indexOf(s) + 1) + ",SECTOREQMID=" + s + ";"
        );
      });
    });
    if (R.nr.length && E) {
      var ss = R.nr[0].ssb;
      R.lte.forEach(function (c) {
        if (!(nrnf[c.id] || []).length)
          A.push("ADD NRNFREQ:LOCALCELLID=" + c.id + ",DLARFCN=" + ss + ",ULARFCNCONFIGIND=NOT_CFG,CONNFREQPRIORITY=7; // falta no XML");
      });
    }
    return R;
  }

  // ---------------------------------------------------------------- texto (para copiar / TXT)
  function report(R) {
    var o = [];
    o.push("SITE " + R.site + " · " + R.product + " (producttype " + R.producttype + ") · " + R.version);
    o.push("Blocos: " + R.functions.join(" + ") + (R.lampsite ? " · LampSite" : ""));
    o.push("");
    o.push("O QUE É DIFERENTE:");
    R.diffs.forEach(function (x) {
      o.push("- " + x.t + ": " + x.x);
    });
    o.push("");
    o.push("CONFERÊNCIAS:");
    R.checks.forEach(function (x) {
      o.push((x.ok ? (x.info ? "i " : "✓ ") : "✗ ") + x.x);
    });
    o.push("");
    o.push(R.lst.join("\n"));
    o.push("");
    o.push(R.add.join("\n"));
    return o.join("\n");
  }

  return { read: read, inspect: inspect, report: report, gscnToArfcn: gscnToArfcn, arfcnMHz: arfcnMHz };
})();
if (typeof module !== "undefined" && module.exports) module.exports = CFG_INSPECT;
