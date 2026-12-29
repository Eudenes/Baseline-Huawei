/* =====================================================================
   Aba Potência — limites de hardware conforme a documentação Huawei
   Fonte (pasta de documentação, SRAN16.1 / V100R016C10):
     • "<modelo> Technical Specifications" — tabela "Output power and carrier
       configurations" (Maximum Output Power = A x C W) e "TX/RX modes and capacity"
     • "Typical Power Configuration Reference for AAU (V100R016C10_07)" — potência
       por portadora em cada combinação (AAU5726, AAU5711/5711a, AAU5940, AAU5942, AAU3940)
     • "AAU5726 Technical Specifications (05)": 1800: 200 W · 2100: 200 W ·
       1800+2100: 300 W; LTE de 5 MHz no máximo 60 W; 2 LTE por banda; 2100: 2 UMTS + 2 LTE
     • "AAU5733 Technical Specifications (V100R020C10, Draft A)": 2600 (B7/n7) 240 W no total, 32T32R, 2 LTE;
       a Typical Power Configuration não traz a AAU5733 → potência por portadora calculada (tabela T5733, pool)
     • AAU5768 (1800+2100, 32T32R): sem manual Huawei na pasta. 400 W no total e bandas lidos no módulo WD7MRTUEL004
       (DSP BRDMFRINFO: 400W; DSP RRU: 560 = 56 dBm = 398 W somando os canais; 1800 LTE/NR, 2100 LTE/UMTS/NR); divisão = valores aceitos em campo (tabela T5768, est) → a aba avisa até conferir no manual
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
    RRU3203: { doc: "RRU3203 " + D, b: { "700": { ch: 2, w: 40, lte: 2 } } },
    RRU3221: { doc: "RRU3221 " + D, b: { "2600": { ch: 2, w: 40 } } },
    RRU3222: { doc: "RRU3222 " + D, b: { "800": { ch: 2, w: 40 } } },
    RRU3230E: { doc: "RRU3230E " + D, b: { "1800": { ch: 2, w: 5, lte: 2 }, "2600": { ch: 2, w: 5, lte: 2 } } },
    RRU3232: {
      doc: "RRU3232 " + D,
      b: { "1800": { ch: 4, w: 20 }, "2300": { ch: 4, w: 20 }, "2600": { ch: 4, w: 20 }, "3500": { ch: 4, w: 10 } }
    },
    RRU3240: { doc: "RRU3240 " + D, b: { "2600": { ch: 2, w: 40 } } },
    RRU3251: { doc: "RRU3251 " + D, b: { "2300": { ch: 2, w: 50 } } },
    RRU3253: { doc: "RRU3253 " + D + " (8x16 W @ SA1)", b: { "2600": { ch: 8, w: 16 } } },
    RRU3269: { doc: "RRU3269 " + D, b: { "700": { ch: 2, w: 60, lte: 2 } } },
    RRU3276: { doc: "RRU3276 " + D, b: { "2300": { ch: 4, w: 40 }, "2600": { ch: 4, w: 40 } } },
    RRU3281: { doc: "RRU3281 " + D, b: { "2600": { ch: 4, w: 40, lte: 3 } } },
    RRU3808: { doc: "RRU3808 " + D, b: { "AWS": { ch: 2, w: 40, lte: 2 }, "2100": { ch: 2, w: 40 } } },
    RRU3826: { doc: "RRU3826 " + D, b: { "2100": { ch: 1, w: 80 } } },
    RRU3853: { doc: "RRU3853 " + D, b: { "2100": { ch: 2, w: 80 } } },
    RRU3908: { doc: "RRU3908 V2 " + D, b: { "850": { ch: 2, w: 40 }, "900": { ch: 2, w: 40 } } },
    RRU3928: { doc: "RRU3928 " + D, b: { "900": { ch: 2, w: 40, lte: 2 }, "1800": { ch: 2, w: 40, lte: 2 } } },
    RRU3929: { doc: "RRU3929 " + D, b: { "900": { ch: 2, w: 60, lte: 2 }, "1800": { ch: 2, w: 60, lte: 2 } } },
    RRU3930E: { doc: "RRU3930E " + D, b: { "2100": { ch: 2, w: 5, lte: 2, umts: 4 } } },
    RRU3936: {
      doc: "RRU3936 " + D,
      b: {
        "850": { ch: 1, w: 80, lte: 2 },
        "900": { ch: 1, w: 80, lte: 2 },
        "1800": { ch: 1, w: 80, lte: 2 },
        "1900": { ch: 1, w: 80, lte: 2 }
      }
    },
    RRU3939: { doc: "RRU3939 " + D, b: { "1800": { ch: 2, w: 60, lte: 2 } } },
    RRU3952: { doc: "RRU3952 " + D, b: { "850": { ch: 2, w: 60, lte: 2 }, "2100": { ch: 2, w: 60, lte: 2, umts: 6 } } },
    RRU3952M: { doc: "RRU3952m " + D, b: { "1800": { ch: 2, w: 60 }, "2100": { ch: 2, w: 60, umts: 6 } }, noMulti: true },
    RRU3953: {
      doc: "RRU3953 " + D,
      b: {
        "900": { ch: 2, w: 80, lte: 2 },
        "1800": { ch: 2, w: 80, lte: 2 },
        "1900": { ch: 2, w: 80, lte: 2 },
        "2100": { ch: 2, w: 80, lte: 2, umts: 6 }
      }
    },
    RRU3959A: {
      doc: "RRU3959a " + D,
      b: { "900": { ch: 2, w: 60, lte: 2 }, "1800": { ch: 2, w: 60, lte: 2 }, "2100": { ch: 2, w: 60, lte: 2, umts: 6 } }
    },
    RRU3962: {
      doc: "RRU3962 " + D,
      b: { "1800": { ch: 2, w: 80, lte: 2 }, "2100": { ch: 2, w: 80, lte: 2, umts: 6 } },
      sh: [{ b: ["1800", "2100"], w: 80 }]
    },
    RRU3965: {
      doc: "RRU3965 " + D,
      b: { "800": { ch: 2, w: 80, lte: 2 }, "900": { ch: 2, w: 80, lte: 2 } },
      sh: [{ b: ["800", "900"], w: 80 }]
    },
    RRU3971A: { doc: "RRU3971a " + D, b: { "1800": { ch: 4, w: 40, lte: 2 } } },
    RRU5513T: {
      doc: "RRU5513t " + D,
      b: { "1800": { ch: 4, w: 60, lte: 2 }, "2100": { ch: 4, w: 60, lte: 2, umts: 8 }, "2600": { ch: 4, w: 40, lte: 3 } },
      sh: [
        { b: ["1800", "2100", "2600"], w: 100 },
        { b: ["1800", "2100"], w: 60 },
        { b: ["1800", "2600"], w: 100 },
        { b: ["2100", "2600"], w: 100 }
      ]
    },
    // RRU5527t: sem Technical Specifications. Limite de cada banda = etiqueta do "RRU5527t Hardware Description 01" (fig. 1-3):
    // 1800 e 2100 480 W 4T4R → 120 W por canal; 2600 240 W 4T4R → 60 W (a mesma conta bate com a doc da RRU5502 e da RRU5512t).
    // tot: total do canal no BRDMFRINFO (4*160W). sh 1800+2100 = 120 W é ESTIMATIVA (estSh): na RRU5513t e na RRU5526t
    // (Technical Specifications V100R021C10) as duas juntas têm o mesmo limite de uma só, e o 2600 soma por fora.
    // plate: usa o valor cheio da etiqueta por banda (sem o desconto de 1 W) e a mesma densidade (W/MHz) nas portadoras.
    // pair: limite conjunto que vale também quando as três bandas transmitem.
    RRU5527T: {
      doc: "RRU5527t Hardware Description 01 (etiqueta)",
      plate: true,
      tot: 160,
      estSh: true,
      pair: { b: ["1800", "2100"], w: 120 },
      b: { "1800": { ch: 4, w: 120 }, "2100": { ch: 4, w: 120, umts: 8 }, "2600": { ch: 4, w: 60 } },
      sh: [
        { b: ["1800", "2100", "2600"], w: 160 },
        { b: ["1800", "2100"], w: 120 },
        { b: ["1800", "2600"], w: 160 },
        { b: ["2100", "2600"], w: 160 }
      ]
    },
    RRU5901: {
      doc: "RRU5901 " + D,
      b: { "1800": { ch: 4, w: 40, lte: 2 }, "2100": { ch: 4, w: 40, lte: 2, umts: 8 }, "AWS": { ch: 4, w: 40, lte: 3 } }
    },
    RRU5901N: { doc: "RRU5901N " + D, b: { "1800": { ch: 4, w: 40, lte: 2 } } },
    RRU5903W: { doc: "RRU5903w " + D, b: { "850": { ch: 2, w: 80, lte: 3 } } },
    RRU5904: { doc: "RRU5904 " + D, b: { "1800": { ch: 4, w: 60, lte: 3 }, "2100": { ch: 4, w: 60, lte: 3, umts: 8 } } },
    RRU5909N: { doc: "RRU5909N " + D, b: { "1800": { ch: 2, w: 60, lte: 2 } } },
    RRU5909S: { doc: "RRU5909s " + D, b: { "1800": { ch: 2, w: 60, lte: 2 }, "2100": { ch: 2, w: 60, lte: 2, umts: 8 } } },
    // AAU convencionais (portas de antena, conta por canal) — Typical Power Configuration Reference for AAU
    AAU5940: {
      doc: "Typical Power Configuration Reference for AAU — AAU5940 1800+2100",
      aau: true,
      b: { "1800": { ch: 2, w: 40 }, "2100": { ch: 2, w: 40 } },
      opt: {
        pair: ["1800", "2100"],
        list: [
          [30, 30],
          [40, 15],
          [15, 40]
        ]
      }
    },
    AAU5942: {
      doc: "Typical Power Configuration Reference for AAU — AAU5942",
      aau: true,
      b: { "1800": { ch: 4, w: 30 }, "2100": { ch: 4, w: 30 }, "AWS": { ch: 4, w: 30 }, "1900": { ch: 4, w: 30 } },
      sh: [{ b: ["1800", "2100"], w: 40 }],
      opt: {
        pair: ["AWS", "1900"],
        list: [
          [20, 20],
          [30, 10],
          [10, 30]
        ]
      }
    },
    AAU3940: {
      doc: "Typical Power Configuration Reference for AAU — AAU3940 (2x40 W ou 2x30 W conforme o hardware)",
      aau: true,
      variant: true,
      b: { "1800": { ch: 2, w: 40 }, "2100": { ch: 2, w: 40 }, "AWS": { ch: 2, w: 40 }, "1900": { ch: 2, w: 40 } },
      sh: [
        { b: ["1800", "2100"], w: 40 },
        { b: ["AWS", "1900"], w: 40 }
      ]
    },
    AAU3920: {
      doc: "Typical Power Configuration Reference for AAU — AAU3920 1800+2100 (UMTS MIMO 2x60 W; 1800+2100 juntas 2x40+2x40 W)",
      aau: true,
      b: { "1800": { ch: 2, w: 60 }, "2100": { ch: 2, w: 60, umts: 8 } },
      sh: [{ b: ["1800", "2100"], w: 80 }]
    },
    AAU3902: {
      doc: "Typical Power Configuration Reference for AAU — AAU3902 1800 (2T 2x40 W · 4T 4x20 W)",
      aau: true,
      variant: true,
      b: { "1800": { ch: 2, w: 40, lte: 2 } }
    },
    AAU5243: {
      doc: "Typical Power Configuration Reference for AAU — AAU5243 1800 4x10 W · 2600 TDD 8x15 W",
      aau: true,
      b: { "1800": { ch: 4, w: 10, lte: 2 }, "2600": { ch: 8, w: 15 } }
    },
    AAU5972: { doc: "AAU5972 " + D + " — 1800: 8x30 W (DDB/SSB: confira)", aau: true, b: { "1800": { ch: 8, w: 30, lte: 2 } } },
    // RU dentro das AAU3910 / AAU3911 / AAU3961 (Typical Power Configuration Reference for AAU)
    RU3971: {
      doc: "Typical Power Configuration Reference for AAU — RU3971 (AAU3910/3911/3961) 4x40 W",
      aau: true,
      b: {
        "1800": { ch: 4, w: 40, lte: 2 },
        "2100": { ch: 4, w: 40, lte: 2, umts: 8 },
        "1900": { ch: 4, w: 40, lte: 2, umts: 8 },
        "AWS": { ch: 4, w: 40, lte: 2 }
      }
    },
    RU3952M: {
      doc: "Typical Power Configuration Reference for AAU — RU3952m (AAU3911) 2x60 W",
      aau: true,
      b: { "1800": { ch: 2, w: 60, lte: 2 }, "2100": { ch: 2, w: 60, lte: 2, umts: 6 } },
      noMulti: true
    },
    RU3832: {
      doc: "Typical Power Configuration Reference for AAU — RU3832 (AAU3910/3911) 2100 2x40 W · AWS 2x60 W",
      aau: true,
      b: { "2100": { ch: 2, w: 40, umts: 6 }, "AWS": { ch: 2, w: 60 } }
    },
    RU3260: { doc: "Typical Power Configuration Reference for AAU — RU3260 2600 2x40 W", aau: true, b: { "2600": { ch: 2, w: 40 } } },
    RU3261: { doc: "Typical Power Configuration Reference for AAU — RU3261 2600 4x20 W", aau: true, b: { "2600": { ch: 4, w: 20 } } },
    RU5301: { doc: "Typical Power Configuration Reference for AAU — RU5301 2600 4x40 W", aau: true, b: { "2600": { ch: 4, w: 40 } } },
    // LampSite pRRU (mW por canal; cada banda com o seu PA). ul = LTE por canal quando UMTS e LTE dividem a mesma placa/banda
    PRRU3901: {
      doc: "pRRU3901 " + D + " — LTE 2x100 mW · UMTS 1x200 mW · UMTS+LTE 50+2x50 mW",
      ld: true,
      b: {
        "1800": { ch: 2, w: 0.1 },
        "2100": { ch: 2, w: 0.1, umts: 1, ul: 0.05 },
        "AWS": { ch: 2, w: 0.1, umts: 1, ul: 0.05 },
        "1900": { ch: 2, w: 0.1, umts: 1, ul: 0.05 },
        "2300": { ch: 2, w: 0.1 },
        "2600": { ch: 2, w: 0.1 }
      }
    },
    PRRU3907: {
      doc: "pRRU3907 " + D + " — LTE 2x70 mW · UMTS 1x140 mW · UMTS+LTE 35+2x35 mW",
      ld: true,
      b: { "1800": { ch: 2, w: 0.07 }, "2100": { ch: 2, w: 0.07, umts: 2, ul: 0.035 } }
    },
    PRRU3912: {
      doc: "pRRU3912 " + D + " — LTE 2x100 mW (GSM+LTE 2x50 mW)",
      ld: true,
      b: { "900": { ch: 2, w: 0.1 }, "1800": { ch: 2, w: 0.1 }, "2100": { ch: 2, w: 0.1, umts: 3, ul: 0.05 }, "2600": { ch: 2, w: 0.1 } }
    },
    PRRU3916: {
      doc: "pRRU3916 " + D + " — LTE 2x70 mW · UMTS+LTE 35+2x35 mW",
      ld: true,
      b: {
        "800": { ch: 2, w: 0.07 },
        "850": { ch: 2, w: 0.07, umts: 2, ul: 0.035 },
        "900": { ch: 2, w: 0.07, umts: 2, ul: 0.035 },
        "1800": { ch: 2, w: 0.07 },
        "2100": { ch: 2, w: 0.07, umts: 2, ul: 0.035 },
        "AWS": { ch: 2, w: 0.07, umts: 2, ul: 0.035 },
        "1900": { ch: 2, w: 0.07, umts: 2, ul: 0.035 },
        "2600": { ch: 2, w: 0.07 }
      }
    },
    PRRU5921: {
      doc: "pRRU5921 " + D,
      ld: true,
      b: { "900": { ch: 2, w: 0.1 }, "1800": { ch: 2, w: 0.25 }, "2100": { ch: 2, w: 0.25 }, "2300": { ch: 2, w: 0.25 } }
    },
    PRRU5923: {
      doc: "pRRU5923 " + D,
      ld: true,
      b: {
        "700": { ch: 2, w: 0.1 },
        "850": { ch: 2, w: 0.1 },
        "900": { ch: 2, w: 0.1 },
        "1800": { ch: 2, w: 0.25 },
        "2100": { ch: 2, w: 0.25 },
        "2300": { ch: 2, w: 0.25 },
        "AWS": { ch: 2, w: 0.25 },
        "1900": { ch: 2, w: 0.25 },
        "2600": { ch: 2, w: 0.25 }
      }
    },
    PRRU5928: {
      doc: "pRRU5928 " + D,
      ld: true,
      b: { "850": { ch: 2, w: 0.07 }, "AWS": { ch: 2, w: 0.175 }, "1900": { ch: 2, w: 0.175 }, "2600": { ch: 2, w: 0.175 } }
    },
    PRRU5936: {
      doc: "pRRU5936 " + D,
      ld: true,
      b: { "1800": { ch: 2, w: 0.25 }, "2100": { ch: 2, w: 0.25, umts: 4 }, "3500": { ch: 4, w: 0.25 } }
    },
    PRRU5961: {
      doc: "pRRU5961 " + D,
      ld: true,
      b: {
        "900": { ch: 2, w: 0.1 },
        "1800": { ch: 2, w: 0.25 },
        "2100": { ch: 2, w: 0.25 },
        "2300": { ch: 2, w: 0.25 },
        "2600": { ch: 2, w: 0.5 },
        "3500": { ch: 4, w: 0.5 },
        "3700": { ch: 4, w: 0.5 }
      }
    },
    PRRU5963: { doc: "pRRU5963 " + D, ld: true, b: { "3500": { ch: 4, w: 0.5 } } },
    PRRU5973: { doc: "pRRU5973 " + D, ld: true, b: { "3500": { ch: 4, w: 0.5 } } },
    // Massive MIMO (feixe, potência da PORTADORA somando todos os canais)
    AAU5726: { mm: true, ch: 32, tbl: ["T5726", "T5726AP"] },
    AAU5711A: { mm: true, ch: 32, tbl: ["T5711A"] },
    AAU5711: { mm: true, ch: 32, tbl: ["T5711"] },
    AAU5733: { mm: true, ch: 32, tbl: ["T5733"] },
    AAU5768: { mm: true, ch: 32, tbl: ["T5768"] },
    // Massive MIMO TDD (LTE TDD) — Typical Power Configuration Reference for AAU (07); NR fica fora da aba
    AAU5831: { mm: true, ch: 32, tbl: ["TM5831"] },
    AAU5339W: { mm: true, ch: 32, tbl: ["TM5339"] },
    AAU5339: { mm: true, ch: 32, tbl: ["TM5339"] },
    AAU5313: { mm: true, ch: 32, tbl: ["TM5313"] },
    AAU5649: { mm: true, ch: 64, tbl: ["TM5649"] },
    AAU5639W: { mm: true, ch: 64, tbl: ["TM5639"] },
    AAU5639: { mm: true, ch: 64, tbl: ["TM5639"] },
    AAU5636W: { mm: true, ch: 64, tbl: ["TM5636"] },
    AAU5636: { mm: true, ch: 64, tbl: ["TM5636"] },
    AAU5631: { mm: true, ch: 64, tbl: ["TM5631"] },
    AAU5614: { mm: true, ch: 64, tbl: ["TM5614"] },
    AAU5613: { mm: true, ch: 64, tbl: ["TM5613"] },
    AAU5281: { mm: true, ch: 64, tbl: ["TM5281"] },
    AAU5271: { mm: true, ch: 64, tbl: ["TM5271"] },
    AAU5811: { mm: true, ch: 32, tbl: [], doc: "AAU5811 — só NR TDD na doc" },
    AAU5612: { mm: true, ch: 64, tbl: [], doc: "AAU5612 — só NR TDD na doc" },
    AAU5310: { mm: true, ch: 32, tbl: [], doc: "AAU5310 — só NR TDD na doc" }
  };

  // ---------- Tabelas típicas (Typical Power Configuration Reference for AAU, V100R016C10_07) ----------
  // linha: [nLTE banda A, W por portadora LTE A, bws A, nUMTS banda B, nLTE banda B, W por portadora UMTS, W por portadora LTE B, bws B]
  var B5 = ["5"],
    B10 = ["10", "15", "20"],
    BA = ["5", "10", "15", "20"];
  var T = {
    T5726: {
      A: "1800",
      B: "2100",
      tot: 300,
      max: { A: 200, B: 200 },
      doc: "AAU5726 (1800+2100) — Technical Specifications (05) + Typical Power Configuration Reference for AAU (07)",
      rows: [
        [1, 60, B5, 0, 0, 0, 0, []],
        [1, 200, B10, 0, 0, 0, 0, []],
        [2, 60, B5, 0, 0, 0, 0, []],
        [2, 100, B10, 0, 0, 0, 0, []],
        [0, 0, [], 0, 1, 0, 60, B5],
        [0, 0, [], 0, 1, 0, 200, B10],
        [0, 0, [], 0, 2, 0, 60, B5],
        [0, 0, [], 0, 2, 0, 100, B10],
        [0, 0, [], 1, 1, 40, 60, B5],
        [0, 0, [], 1, 1, 40, 160, B10],
        [0, 0, [], 2, 1, 40, 60, B5],
        [0, 0, [], 2, 1, 40, 120, B10],
        [0, 0, [], 1, 2, 40, 80, BA],
        [0, 0, [], 2, 2, 20, 80, BA],
        [1, 60, B5, 0, 1, 0, 60, B5],
        [1, 150, BA, 0, 1, 0, 150, BA],
        [1, 100, BA, 0, 2, 0, 100, BA],
        [2, 100, BA, 0, 1, 0, 100, BA],
        [2, 75, BA, 0, 2, 0, 75, BA],
        [1, 60, B5, 1, 1, 40, 60, B5],
        [1, 130, BA, 1, 1, 40, 130, BA],
        [1, 60, B5, 2, 1, 40, 60, B5],
        [1, 120, BA, 2, 1, 30, 120, BA],
        [1, 80, BA, 1, 2, 40, 80, BA],
        [1, 80, BA, 2, 2, 20, 80, BA],
        [2, 90, BA, 1, 1, 30, 90, BA],
        [2, 70, BA, 1, 2, 20, 70, BA],
        [2, 65, BA, 2, 2, 20, 65, BA]
      ]
    },
    T5726AP: {
      A: "AWS",
      B: "1900",
      tot: 300,
      max: { A: 200, B: 200 },
      doc: "AAU5726 (AWS+PCS) — Technical Specifications (05) + Typical Power Configuration Reference for AAU (07)",
      rows: [
        [1, 60, B5, 0, 0, 0, 0, []],
        [1, 200, B10, 0, 0, 0, 0, []],
        [2, 100, BA, 0, 0, 0, 0, []],
        [0, 0, [], 0, 1, 0, 60, B5],
        [0, 0, [], 0, 1, 0, 200, B10],
        [0, 0, [], 0, 2, 0, 100, BA],
        [0, 0, [], 1, 1, 40, 60, B5],
        [0, 0, [], 1, 1, 40, 160, B10],
        [0, 0, [], 2, 1, 40, 60, B5],
        [0, 0, [], 2, 1, 40, 120, B10],
        [0, 0, [], 1, 2, 40, 80, BA],
        [0, 0, [], 2, 2, 30, 70, BA],
        [1, 60, B5, 0, 1, 0, 60, B5],
        [1, 150, BA, 0, 1, 0, 150, BA],
        [1, 100, BA, 0, 2, 0, 100, BA],
        [2, 100, BA, 0, 1, 0, 100, BA],
        [2, 75, BA, 0, 2, 0, 75, BA],
        [1, 60, B5, 1, 1, 40, 60, B5],
        [1, 130, BA, 1, 1, 40, 130, BA],
        [1, 60, B5, 2, 1, 40, 60, B5],
        [1, 110, BA, 2, 1, 40, 110, BA],
        [1, 100, BA, 1, 2, 40, 80, BA],
        [1, 100, BA, 2, 2, 30, 70, BA],
        [2, 90, BA, 1, 1, 30, 90, BA],
        [2, 90, BA, 1, 2, 30, 65, BA],
        [2, 60, BA, 2, 2, 30, 60, BA]
      ]
    },
    T5711A: {
      A: "1800",
      A2: "2600",
      B: null,
      tot: 160,
      max: { A: 160 },
      doc: "AAU5711a — Typical Power Configuration Reference for AAU (07): 1 LTE 160 W (32x5) · 2 LTE 80 W (32x2,5)",
      rows: [
        [1, 160, BA, 0, 0, 0, 0, []],
        [2, 80, BA, 0, 0, 0, 0, []]
      ]
    },
    T5711: {
      A: "1800",
      B: null,
      tot: 160,
      max: { A: 160 },
      doc: "AAU5711 — Typical Power Configuration Reference for AAU (07): 1 LTE 160 W (32x5) · 2 LTE 80 W (32x2,5)",
      rows: [
        [1, 160, BA, 0, 0, 0, 0, []],
        [2, 80, BA, 0, 0, 0, 0, []]
      ]
    }
  };

  // AAU5733 (LTE FDD 2600): a doc só dá o total de 240 W; por portadora = total ÷ nº de portadoras (no máx. 2).
  // pool: W totais divididos entre as portadoras · maxA: máx. de portadoras LTE · minW: mínimo por portadora (total/16)
  // LTE de 5 MHz ≤ 60 W: não está na doc da AAU5733, é o limite da AAU5726 usado por segurança (a aba avisa)
  T.T5733 = {
    As: ["2600"],
    A: "2600",
    B: null,
    tot: 240,
    pool: 240,
    maxA: 2,
    minW: 15,
    max: { A: 240 },
    doc: "AAU5733 Technical Specifications (V100R020C10): 2600 32T32R, 240 W no total, máx. 2 LTE",
    rows: [
      [1, 60, B5, 0, 0, 0, 0, []],
      [1, 240, B10, 0, 0, 0, 0, []],
      [2, 120, BA, 0, 0, 0, 0, []]
    ]
  };

  // ---------- AAU5768 (1800+2100): sem manual Huawei, regra tirada da rede ----------
  // Leitura de 97 AAUs (LST PDSCHCFG + LST CELLDLPCPDSCHPA): a potência é um total único dividido entre as portadoras das duas bandas.
  // A soma nunca passa de ~329 W, seja qual for a divisão (145+104+80, 92+138+90, 86+158+80, 158+158…); por isso both = 320 W.
  // Divisão: mesma densidade (W/MHz) em todas as portadoras, como a doc pede → o RS fica igual (15+10+10 MHz = 137+91+91 W).
  // Limites do que já foi aceito: 1800 até 160 W; 2100 até 200 W com 1 LTE (RS 161 em 10 MHz) e 240 W com 2. O que sobra vai para a outra banda.
  // est: valores não confirmados no manual (a aba avisa e não calcula com NR na mesma AAU). UMTS fica sem linha: digite a potência.
  T.T5768 = {
    A: "1800",
    B: "2100",
    tot: 400,
    est: true,
    both: 320, // W somados quando as duas bandas transmitem juntas (bothSplit divide)
    max: { A: 160, B: 240 },
    // 2 LTE na mesma banda dividem a soma da banda pela largura: mesma densidade, 20 + 10 MHz = 2/3 + 1/3
    bandShare: true,
    doc: "AAU5768 (1800+2100) — 400 W no total (etiqueta, DSP BRDMFRINFO); 320 W com as duas bandas = teto visto na rede, sem manual Huawei",
    rows: [
      [1, 60, B5, 0, 0, 0, 0, []],
      [1, 160, B10, 0, 0, 0, 0, []],
      [2, 80, BA, 0, 0, 0, 0, []],
      [0, 0, [], 0, 1, 0, 60, B5],
      [0, 0, [], 0, 1, 0, 200, B10],
      [0, 0, [], 0, 2, 0, 120, BA],
      // duas bandas: W = máximo por portadora; a divisão real sai do bothSplit
      [1, 160, BA, 0, 1, 0, 200, BA],
      [1, 160, BA, 0, 2, 0, 120, BA],
      [2, 80, BA, 0, 1, 0, 200, BA],
      [2, 80, BA, 0, 2, 0, 120, BA]
    ]
  };

  // tabelas de uma banda (LTE TDD): potência da portadora conforme o nº de portadoras
  function mmT(name, bands, ch, ws) {
    return {
      As: bands,
      A: bands[0],
      B: null,
      tot: ws[0],
      max: { A: ws[0] },
      doc:
        name +
        " — Typical Power Configuration Reference for AAU (07): " +
        ws
          .map(function (w, i) {
            return i + 1 + " LTE " + fmtW(w) + " W";
          })
          .join(" · "),
      rows: ws.map(function (w, i) {
        return [i + 1, w, BA, 0, 0, 0, 0, []];
      })
    };
  }
  T.TM5831 = mmT("AAU5831 (LTE TDD 3500/3700)", ["3500", "3700"], 32, [80, 80, 80, 60, 48]);
  T.TM5339 = mmT("AAU5339/5339w (LTE TDD 3500/3700)", ["3500", "3700"], 32, [80, 80, 80, 60, 48]);
  T.TM5313 = mmT("AAU5313 (LTE TDD 3700)", ["3700", "3500"], 32, [200, 100, 66.656, 50, 40]);
  T.TM5649 = mmT("AAU5649 (LTE TDD 3600)", ["3500", "3700"], 64, [160, 120, 80, 60, 48, 40, 34.285, 30]);
  T.TM5639 = mmT(
    "AAU5639/5639w (LTE TDD 2300/2600/3500/3700)",
    ["2300", "2600", "3500", "3700"],
    64,
    [80, 80, 80, 60, 48, 40, 34.24, 29.952]
  );
  T.TM5636 = mmT("AAU5636/5636w (LTE TDD 2600)", ["2600"], 64, [80, 80, 80, 80, 64, 53.312, 45.696, 40]);
  T.TM5631 = mmT("AAU5631 (LTE TDD 2600)", ["2600"], 64, [80, 80]);
  T.TM5614 = mmT("AAU5614 (LTE TDD 2600)", ["2600"], 64, [160, 120, 80, 60, 48, 40]);
  T.TM5613 = mmT("AAU5613 (LTE TDD 3500/3700)", ["3500", "3700"], 64, [200, 100, 66.667, 50, 40, 33.331]);
  T.TM5281 = mmT("AAU5281 (LTE TDD 3500)", ["3500"], 64, [120, 60, 40]);
  T.TM5271 = mmT("AAU5271 (LTE TDD 2300/2600)", ["2300", "2600"], 64, [120, 60, 40]);

  // ---------- utilidades ----------
  var KEYS = Object.keys(DB).sort(function (a, b) {
    return b.length - a.length;
  });
  // modelo de RRU/AAU da tabela da doc Huawei que aparece no texto (modelo, descrição)
  function find(strs) {
    var s = (strs || []).filter(Boolean).join(" ").toUpperCase();
    if (!s) return null;
    for (var i = 0; i < KEYS.length; i++) {
      var k = KEYS[i],
        re = new RegExp("(^|[^A-Z0-9])" + k + "(?![A-Z0-9])");
      if (re.test(s))
        return {
          key: k,
          hw: DB[k],
          name: k.replace(/([0-9])([A-Z])$/, function (m, a, b) {
            return a + b.toLowerCase();
          })
        };
    }
    return null;
  }
  // frequência (texto do LST CELL / UARFCN) → chave da doc
  function bandKey(freq, num) {
    var f = String(freq || "").toUpperCase(),
      n = String(num || "").replace(/^B/i, "");
    if (/1700\/2100|AWS/.test(f) || n === "4" || n === "66") return "AWS";
    if (/1900|PCS/.test(f) || n === "2" || n === "25") return "1900";
    var m = /^(\d{3,4})/.exec(f);
    if (m) return m[1] === "2500" ? "2600" : m[1];
    var byNum = {
      "1": "2100",
      "3": "1800",
      "5": "850",
      "7": "2600",
      "8": "900",
      "20": "800",
      "28": "700",
      "12": "700",
      "13": "700",
      "17": "700",
      "26": "850",
      "18": "850",
      "19": "850",
      "30": "2300",
      "40": "2300",
      "38": "2600",
      "41": "2600",
      "48": "3500",
      "42": "3500",
      "43": "3700",
      "78": "3500"
    };
    return byNum[n] || "";
  }
  function bwMatch(list, bw) {
    return list.indexOf(String(bw)) !== -1 || (bw < 5 && list.indexOf("5") !== -1);
  }

  // Soma de cada banda quando a AAU tem um total único para as duas (t.both): divide pela largura e respeita o máximo da banda
  // (linha r da tabela; LTE 5 MHz ≤ 60 W); o que uma banda não pode usar vai para a outra. Devolve [W banda A, W banda B]
  function bothSplit(t, r, q) {
    function sum(l) {
      return l.reduce(function (a, bw) {
        return a + +bw;
      }, 0);
    }
    function max(l, w) {
      return l.reduce(function (a, bw) {
        return a + (+bw === 5 ? Math.min(w, 60) : w);
      }, 0);
    }
    var mA = max(q.A, r[1]),
      mB = max(q.B, r[6]),
      wA = Math.min(mA, (t.both * sum(q.A)) / (sum(q.A) + sum(q.B))),
      wB = Math.min(mB, t.both - wA);
    return [Math.min(mA, t.both - wB), wB];
  }

  // ---------- Massive MIMO: escolhe a linha da tabela típica ----------
  // q = { A: [bw da portadora LTE…], B: [bw…], U: nº portadoras UMTS na banda B } (portadora = EARFCN distinto)
  function aauLookup(tblKey, q) {
    var t = T[tblKey];
    if (!t) return null;
    var nA = q.A.length,
      nB = q.B.length,
      nU = q.U || 0,
      best = null;
    t.rows.forEach(function (r) {
      if (r[0] !== nA || r[3] !== nU || r[4] !== nB) return;
      if (
        !q.A.every(function (bw) {
          return bwMatch(r[2], bw);
        })
      )
        return;
      if (
        !q.B.every(function (bw) {
          return bwMatch(r[7], bw);
        })
      )
        return;
      var tot = r[0] * r[1] + r[3] * r[5] + r[4] * r[6];
      if (!best || tot > best.tot) best = { r: r, tot: tot };
    });
    if (!best)
      return {
        ok: false,
        t: t,
        err:
          "combinação " +
          nA +
          " LTE " +
          (t.As ? t.As.join("/") : t.A) +
          (t.B ? " + " + nU + " UMTS + " + nB + " LTE " + t.B : "") +
          (t.est ? " sem dado para esta AAU" : " não existe na Typical Power Configuration")
      };
    var r = best.r,
      multi = r[0] + r[4] > 1,
      la = q.labelA || t.A;
    function cap(w, bw) {
      return multi && +bw === 5 ? Math.min(w, 60) : w;
    } // nota da doc: LTE 5 MHz ≤ 60 W com várias portadoras
    if (t.both && nA && nB) {
      var bs = bothSplit(t, r, q);
      return {
        ok: true,
        t: t,
        row: r,
        lteA: q.A.map(function () {
          return bs[0] / nA;
        }),
        lteB: q.B.map(function () {
          return bs[1] / nB;
        }),
        sumA: bs[0],
        sumB: bs[1],
        umts: r[5],
        tot: bs[0] + bs[1],
        txt: nA + "×LTE " + la + " " + fmtW(Math.round(bs[0])) + " W · " + nB + "×LTE " + t.B + " " + fmtW(Math.round(bs[1])) + " W"
      };
    }
    return {
      ok: true,
      t: t,
      row: r,
      lteA: q.A.map(function (bw) {
        return cap(r[1], bw);
      }),
      lteB: q.B.map(function (bw) {
        return cap(r[6], bw);
      }),
      sumA: r[0] * r[1],
      sumB: r[4] * r[6],
      umts: r[5],
      tot: best.tot,
      txt:
        (r[0] ? r[0] + "×LTE " + la + " " + fmtW(r[1]) + " W" : "") +
        (r[3] ? (r[0] ? " · " : "") + r[3] + "×UMTS " + t.B + " " + fmtW(r[5]) + " W" : "") +
        (r[4] ? (r[0] || r[3] ? " · " : "") + r[4] + "×LTE " + t.B + " " + fmtW(r[6]) + " W" : "")
    };
  }
  function fmtW(w) {
    return String(Math.round(w * 1000) / 1000).replace(".", ",");
  }

  // ---------- RRU / AAU convencional: divide a potência POR CANAL ----------
  // it: [{ id, band, wt }] portadoras LTE · cap: { banda: W disponível p/ LTE } · total: W disponível p/ LTE somando bandas (Infinity = bandas independentes)
  // devolve { id: W inteiro }
  function waterFill(it, cap, total) {
    var out = {},
      fixed = {},
      act = it.slice(),
      guard = 0;
    var bands = {};
    it.forEach(function (x) {
      (bands[x.band] = bands[x.band] || []).push(x);
    });
    if (!isFinite(total)) {
      Object.keys(bands).forEach(function (b) {
        var s = bands[b].reduce(function (a, x) {
          return a + x.wt;
        }, 0);
        bands[b].forEach(function (x) {
          out[x.id] = (Math.max(0, cap[b]) * x.wt) / s;
        });
      });
    } else {
      while (act.length && guard++ < 20) {
        var used = Object.keys(fixed).reduce(function (a, k) {
            return a + fixed[k];
          }, 0),
          R = Math.max(0, total - used);
        var sw = act.reduce(function (a, x) {
            return a + x.wt;
          }, 0),
          viol = null;
        act.forEach(function (x) {
          out[x.id] = (R * x.wt) / sw;
        });
        Object.keys(bands).forEach(function (b) {
          var mine = act.filter(function (x) {
            return x.band === b;
          });
          if (!mine.length) return;
          var s = mine.reduce(function (a, x) {
              return a + out[x.id];
            }, 0),
            c = Math.max(0, cap[b]);
          if (s > c + 1e-9 && (!viol || s - c > viol.ex)) viol = { b: b, ex: s - c, c: c, mine: mine };
        });
        if (!viol) break;
        var sb = viol.mine.reduce(function (a, x) {
          return a + x.wt;
        }, 0);
        viol.mine.forEach(function (x) {
          fixed[x.id] = out[x.id] = (viol.c * x.wt) / sb;
        });
        act = act.filter(function (x) {
          return x.band !== viol.b;
        });
      }
    }
    // inteiros: arredonda para baixo e devolve os watts que sobram (maior fração primeiro) sem passar dos limites
    var flo = {},
      frac = [];
    it.forEach(function (x) {
      flo[x.id] = Math.floor(out[x.id] + 1e-9);
      frac.push({ x: x, f: out[x.id] - flo[x.id] });
    });
    frac.sort(function (a, b) {
      return b.f - a.f;
    });
    // potência somada das portadoras de uma banda
    function bandSum(b) {
      return it
        .filter(function (x) {
          return x.band === b;
        })
        .reduce(function (a, x) {
          return a + flo[x.id];
        }, 0);
    }
    function allSum() {
      return it.reduce(function (a, x) {
        return a + flo[x.id];
      }, 0);
    }
    frac.forEach(function (o) {
      if (o.f < 0.5) return;
      if (bandSum(o.x.band) + 1 <= cap[o.x.band] + 1e-9 && (!isFinite(total) || allSum() + 1 <= total + 1e-9)) flo[o.x.id]++;
    });
    return flo;
  }

  // waterFill com limite conjunto de um par de bandas dentro do total da RRU (hw.pair): se o par passar do limite dele,
  // trava o par nesse limite e reparte de novo o que sobra do total com as outras bandas. pairCap: W do par p/ LTE
  function pairFill(it, cap, total, pair, pairCap) {
    var inP = function (x) {
        return pair.b.indexOf(x.band) !== -1;
      },
      sum = function (o, l) {
        return l.reduce(function (a, x) {
          return a + o[x.id];
        }, 0);
      };
    var al = waterFill(it, cap, total),
      P = it.filter(inP),
      O = it.filter(function (x) {
        return !inP(x);
      });
    if (!P.length || sum(al, P) <= pairCap + 1e-9) return al;
    var a = waterFill(P, cap, pairCap),
      b = O.length ? waterFill(O, cap, total - sum(a, P)) : {};
    Object.keys(b).forEach(function (id) {
      a[id] = b[id];
    });
    return a;
  }

  function inT(t, b) {
    return t.As ? t.As.indexOf(b) !== -1 : b === t.A || b === t.A2 || b === t.B;
  }
  function inA(t, b) {
    return t.As ? t.As.indexOf(b) !== -1 : b === t.A || b === t.A2;
  }
  // ---------- NB-IoT junto com LTE FDD na mesma porta (in-band / guard-band) ----------
  // Fonte: "NB-IoT Typical Power Configurations (RRU) (V100R016C10_07)", aba "L+M Configuration Combination":
  // por largura da LTE (MHz) e "Total Output Power of L+M Carriers (W)" por canal (B) → "Maximum Output Power of the
  // NB-IoT Anchor Carrier (W)" (C). Potência da LTE = B − potência usada de fato pelo NB-IoT (guard-band e in-band).
  // Formato: { bw: [[B, C], …] } em ordem crescente de B.
  // prettier-ignore
  var LM = { "5": [[1,0.2],[1.5,0.2],[2,0.3],[2.5,0.4],[3,0.5],[3.5,0.6],[4,0.6],[4.5,0.7],[5,0.8],[6,1],[7,1.1],[8,1.3],[9,1.4],[10,1.6],[11,1.8],[12,1.9],[13,2.1],[14,2.2],[15,2.4],[16,2.6],[17,2.7],[18,2.9],[19,3],[20,3.2],[21,3.4],[22,3.5],[23,3.7],[24,3.8],[25,4],[26,4.2],[27,4.3],[28,4.5],[29,4.6],[30,4.8],[31,5],[32,5.1],[33,5.3],[34,5.4],[35,5.6],[36,5.8],[37,5.9],[38,6.1],[39,6.2],[40,6.4],[41,6.6],[42,6.7],[43,6.9],[44,7],[45,7.2],[46,7.4],[47,7.5],[48,7.7],[49,7.8],[50,8],[51,8.2],[52,8.3],[53,8.5],[54,8.6],[55,8.8],[56,9],[57,9.1],[58,9.3],[59,9.4],[60,9.6],[61,9.8],[62,9.9],[63,10],[64,10],[65,10],[66,10],[67,10],[68,10],[69,10],[70,10],[71,10],[72,10],[73,10],[74,10],[75,10],[76,10],[77,10],[78,10],[79,10],[80,10]], "10": [[1,0.1],[1.5,0.1],[2,0.2],[2.5,0.2],[3,0.2],[3.5,0.3],[4,0.3],[4.5,0.4],[5,0.4],[6,0.5],[7,0.6],[8,0.6],[9,0.7],[10,0.8],[11,0.9],[12,1],[13,1],[14,1.1],[15,1.2],[16,1.3],[17,1.4],[18,1.4],[19,1.5],[20,1.6],[21,1.7],[22,1.8],[23,1.8],[24,1.9],[25,2],[26,2.1],[27,2.2],[28,2.2],[29,2.3],[30,2.4],[31,2.5],[32,2.6],[33,2.6],[34,2.7],[35,2.8],[36,2.9],[37,3],[38,3],[39,3.1],[40,3.2],[41,3.3],[42,3.4],[43,3.4],[44,3.5],[45,3.6],[46,3.7],[47,3.8],[48,3.8],[49,3.9],[50,4],[51,4.1],[52,4.2],[53,4.2],[54,4.3],[55,4.4],[56,4.5],[57,4.6],[58,4.6],[59,4.7],[60,4.8],[61,4.9],[62,5],[63,5],[64,5.1],[65,5.2],[66,5.3],[67,5.4],[68,5.4],[69,5.5],[70,5.6],[71,5.7],[72,5.8],[73,5.8],[74,5.9],[75,6],[76,6.1],[77,6.2],[78,6.2],[79,6.3],[80,6.4]], "15": [[1,0.1],[1.5,0.1],[2,0.1],[2.5,0.1],[3,0.2],[3.5,0.2],[4,0.2],[4.5,0.2],[5,0.3],[6,0.3],[7,0.4],[8,0.4],[9,0.5],[10,0.5],[11,0.6],[12,0.6],[13,0.7],[14,0.7],[15,0.8],[16,0.9],[17,0.9],[18,1],[19,1],[20,1.1],[21,1.1],[22,1.2],[23,1.2],[24,1.3],[25,1.3],[26,1.4],[27,1.4],[28,1.5],[29,1.5],[30,1.6],[31,1.7],[32,1.7],[33,1.8],[34,1.8],[35,1.9],[36,1.9],[37,2],[38,2],[39,2.1],[40,2.1],[41,2.2],[42,2.2],[43,2.3],[44,2.3],[45,2.4],[46,2.5],[47,2.5],[48,2.6],[49,2.6],[50,2.7],[51,2.7],[52,2.8],[53,2.8],[54,2.9],[55,2.9],[56,3],[57,3],[58,3.1],[59,3.1],[60,3.2],[61,3.3],[62,3.3],[63,3.4],[64,3.4],[65,3.5],[66,3.5],[67,3.6],[68,3.6],[69,3.7],[70,3.7],[71,3.8],[72,3.8],[73,3.9],[74,3.9],[75,4],[76,4.1],[77,4.1],[78,4.2],[79,4.2],[80,4.3]], "20": [[1.5,0.1],[2,0.1],[2.5,0.1],[3,0.1],[3.5,0.1],[4,0.2],[4.5,0.2],[5,0.2],[6,0.2],[7,0.3],[8,0.3],[9,0.4],[10,0.4],[11,0.4],[12,0.5],[13,0.5],[14,0.6],[15,0.6],[16,0.6],[17,0.7],[18,0.7],[19,0.8],[20,0.8],[21,0.8],[22,0.9],[23,0.9],[24,1],[25,1],[26,1],[27,1.1],[28,1.1],[29,1.2],[30,1.2],[31,1.2],[32,1.3],[33,1.3],[34,1.4],[35,1.4],[36,1.4],[37,1.5],[38,1.5],[39,1.6],[40,1.6],[41,1.6],[42,1.7],[43,1.7],[44,1.8],[45,1.8],[46,1.8],[47,1.9],[48,1.9],[49,2],[50,2],[51,2],[52,2.1],[53,2.1],[54,2.2],[55,2.2],[56,2.2],[57,2.3],[58,2.3],[59,2.4],[60,2.4],[61,2.4],[62,2.5],[63,2.5],[64,2.6],[65,2.6],[66,2.6],[67,2.7],[68,2.7],[69,2.8],[70,2.8],[71,2.8],[72,2.9],[73,2.9],[74,3],[75,3],[76,3],[77,3.1],[78,3.1],[79,3.2],[80,3.2]] };
  // ---------- NR (5G) TDD: W por canal TX de cada portadora ----------
  // Fonte: "Typical Power Configuration Reference for AAU (V100R016C10_07)", linhas NR TDD sem LTE na mesma AAU.
  // modelo → grupo de frequência ("3500" = 3,3 a 4,2 GHz) → { ch: canais TX, t: { "100": [W], "40+100": [W da menor, W da maior] } }
  // AAU5636w 2600 50+80 MHz: a planilha traz 1,923 + 3,46 (soma acima do máximo de 5 W/canal) → usados os valores da 3500 (1,92 + 3,07)
  var NR = {
    // prettier-ignore
    AAU5831: {"3500":{"ch":32,"t":{"20":[7.5],"30":[7.5],"40":[7.5],"50":[7.5],"60":[7.5],"70":[7.5],"80":[7.5],"90":[7.5],"100":[7.5],"20+60":[3.75,3.75],"20+70":[3.75,3.75],"30+60":[3.75,3.75],"30+100":[3.75,3.75],"40+40":[3.75,3.75],"40+50":[3.75,3.75],"40+60":[3.75,3.75],"40+80":[3.75,3.75],"40+100":[3.75,3.75],"50+50":[3.75,3.75],"50+80":[3.75,3.75],"60+60":[3.75,3.75],"60+80":[3.75,3.75],"60+100":[3.75,3.75],"80+80":[3.75,3.75],"80+100":[3.75,3.75],"90+100":[3.75,3.75],"100+100":[3.75,3.75]}}},
    // prettier-ignore
    AAU5811: {"3500":{"ch":32,"t":{"20":[6.25],"30":[6.25],"40":[6.25],"50":[6.25],"60":[6.25],"70":[6.25],"80":[6.25],"90":[6.25],"100":[6.25],"20+60":[3.125,3.125],"20+70":[3.125,3.125],"30+60":[3.125,3.125],"30+100":[3.125,3.125],"40+40":[3.125,3.125],"40+50":[3.125,3.125],"40+60":[3.125,3.125],"40+80":[3.125,3.125],"40+100":[3.125,3.125],"50+50":[3.125,3.125],"50+80":[3.125,3.125],"60+60":[3.125,3.125],"60+80":[3.125,3.125],"60+100":[3.125,3.125],"80+80":[3.125,3.125],"80+100":[3.125,3.125],"90+100":[3.125,3.125],"100+100":[3.125,3.125]}}},
    // prettier-ignore
    AAU5649: {"3500":{"ch":64,"t":{"20":[3.75],"30":[3.75],"40":[3.75],"50":[3.75],"60":[3.75],"70":[3.75],"80":[3.75],"90":[3.75],"100":[3.75],"20+60":[1.875,1.875],"20+70":[1.875,1.875],"20+80":[1.875,1.875],"30+60":[1.875,1.875],"30+100":[1.875,1.875],"40+40":[1.875,1.875],"40+50":[1.875,1.875],"40+60":[1.875,1.875],"40+80":[1.875,1.875],"40+100":[1.875,1.875],"50+50":[1.875,1.875],"50+80":[1.875,1.875],"60+60":[1.875,1.875],"60+80":[1.875,1.875],"60+100":[1.875,1.875],"80+80":[1.875,1.875],"80+100":[1.875,1.875],"90+100":[1.875,1.875],"100+100":[1.875,1.875]}}},
    // prettier-ignore
    AAU5639W: {"3500":{"ch":64,"t":{"60":[3.75],"70":[3.75],"80":[3.75],"100":[3.75],"50":[3.125],"40":[2.5],"30":[1.875],"20":[1.25],"20+70":[0.83,2.915],"20+60":[0.9375,2.8125],"30+60":[1.25,2.5],"40+80":[1.25,2.5],"30+100":[0.865,2.885],"40+40":[1.875,1.875],"50+50":[1.875,1.875],"100+100":[1.875,1.875],"60+60":[1.875,1.875],"80+80":[1.875,1.875],"40+50":[1.65,2.08],"40+60":[1.5,2.25],"40+100":[1.065,2.665],"50+80":[1.44,2.305],"60+80":[1.605,2.15],"60+100":[1.405,2.35],"90+100":[1.765,1.965],"80+100":[1.665,2.08]}},"2600":{"ch":64,"t":{"60":[3.75],"70":[3.75],"80":[3.75],"90":[3.75],"100":[3.75],"50":[3.125],"40":[2.5],"20":[1.25],"20+70":[0.83,2.915],"20+60":[0.9375,2.8125],"40+50":[1.65,2.08],"40+60":[1.5,2.25],"40+80":[1.25,2.5],"40+100":[1.07,2.678],"50+80":[1.44,2.305],"60+80":[1.605,2.15],"60+100":[1.405,2.35],"90+100":[1.765,1.965],"40+40":[1.875,1.875],"50+50":[1.875,1.875],"60+60":[1.875,1.875],"80+80":[1.875,1.875],"80+100":[1.665,2.08]}}},
    // prettier-ignore
    AAU5639: {"2300":{"ch":64,"t":{"20":[3.75],"30":[3.75],"40":[3.75],"50":[3.75],"60":[3.75],"80":[3.75],"100":[3.75]}},"3500":{"ch":64,"t":{"20":[3.75],"30":[3.75],"40":[3.75],"50":[3.75],"60":[3.75],"70":[3.75],"80":[3.75],"90":[3.75],"100":[3.75]}}},
    // prettier-ignore
    AAU5636W: {"3500":{"ch":64,"t":{"80":[5.0],"90":[5.0],"100":[5.0],"70":[4.375],"60":[3.75],"50":[3.125],"40":[2.5],"30":[1.875],"20":[1.25],"20+70":[1.11,3.88],"20+60":[1.25,3.75],"30+60":[1.67,3.33],"40+80":[1.67,3.33],"30+100":[1.15,3.84],"40+40":[2.5,2.5],"50+50":[2.5,2.5],"100+100":[2.5,2.5],"60+60":[2.5,2.5],"80+80":[2.5,2.5],"40+50":[2.2,2.77],"40+60":[2.0,3.0],"40+100":[1.42,3.55],"50+80":[1.92,3.07],"60+80":[2.14,2.86],"60+100":[1.87,3.13],"90+100":[2.35,2.62],"80+100":[2.22,2.77]}},"2600":{"ch":64,"t":{"80":[5.0],"100":[5.0],"70":[4.375],"60":[3.75],"50":[3.125],"40":[2.5],"20":[1.25],"20+70":[1.11,3.888],"20+60":[1.25,3.75],"40+50":[2.22,2.777],"40+60":[2.0,3.0],"40+80":[1.66,3.33],"40+100":[1.428,3.57],"50+80":[1.92,3.07],"60+80":[2.142,2.857],"60+100":[1.875,3.125],"90+100":[2.368,2.63],"40+40":[2.5,2.5],"50+50":[2.5,2.5],"60+60":[2.5,2.5],"80+80":[2.5,2.5],"80+100":[2.22,2.777]}}},
    // prettier-ignore
    AAU5636: {"2600":{"ch":64,"t":{"80":[5.0],"100":[5.0],"70":[4.375],"60":[3.75],"50":[3.125],"40":[2.5],"20":[1.25]}}},
    // prettier-ignore
    AAU5631: {"2600":{"ch":64,"t":{"20":[1.25],"40":[2.5],"20+20":[1.25,1.25]}}},
    // prettier-ignore
    AAU5614: {"2600":{"ch":64,"t":{"20":[3.75],"40":[3.75],"50":[3.75],"60":[3.75],"70":[3.75],"80":[3.75],"90":[3.75],"100":[3.75],"20+60":[1.875,1.875],"20+70":[1.875,1.875],"40+40":[1.875,1.875],"40+50":[1.875,1.875],"40+60":[1.875,1.875],"40+80":[1.875,1.875],"40+100":[1.875,1.875],"50+50":[1.875,1.875],"50+80":[1.875,1.875],"60+60":[1.875,1.875],"60+80":[1.875,1.875],"60+100":[1.875,1.875],"80+80":[1.875,1.875],"80+100":[1.875,1.875],"90+100":[1.875,1.875]}}},
    // prettier-ignore
    AAU5613: {"3500":{"ch":64,"t":{"80":[3.125],"90":[3.125],"20+60":[1.5625,1.5625],"20+70":[1.5625,1.5625],"30+60":[1.5625,1.5625],"30+100":[1.5625,1.5625],"40+40":[1.5625,1.5625],"40+50":[1.5625,1.5625],"40+60":[1.5625,1.5625],"40+80":[1.5625,1.5625],"40+100":[1.5625,1.5625],"50+50":[1.5625,1.5625],"50+80":[1.5625,1.5625],"60+60":[1.5625,1.5625],"60+80":[1.5625,1.5625],"60+100":[1.5625,1.5625],"80+80":[1.5625,1.5625],"80+100":[1.5625,1.5625],"20":[3.125],"30":[3.125],"40":[3.125],"50":[3.125],"60":[3.125],"70":[3.125],"100":[3.125],"90+100":[1.5625,1.5625],"100+100":[1.5625,1.5625]}}},
    // prettier-ignore
    AAU5612: {"3500":{"ch":64,"t":{"80":[3.125],"100":[3.125]}}},
    // prettier-ignore
    AAU5339W: {"3500":{"ch":32,"t":{"20":[7.5],"30":[7.5],"40":[7.5],"50":[7.5],"60":[7.5],"70":[7.5],"80":[7.5],"90":[7.5],"100":[7.5],"20+60":[3.75,3.75],"20+70":[3.75,3.75],"30+60":[3.75,3.75],"30+100":[3.75,3.75],"40+40":[3.75,3.75],"40+50":[3.75,3.75],"40+60":[3.75,3.75],"40+80":[3.75,3.75],"40+100":[3.75,3.75],"50+50":[3.75,3.75],"50+80":[3.75,3.75],"60+60":[3.75,3.75],"60+80":[3.75,3.75],"60+100":[3.75,3.75],"80+80":[3.75,3.75],"80+100":[3.75,3.75],"90+100":[3.75,3.75],"100+100":[3.75,3.75]}}},
    // prettier-ignore
    AAU5339: {"3500":{"ch":32,"t":{"20":[7.5],"30":[7.5],"40":[7.5],"50":[7.5],"60":[7.5],"70":[7.5],"80":[7.5],"90":[7.5],"100":[7.5],"30+60":[3.75,3.75],"40+40":[3.75,3.75],"40+50":[3.75,3.75],"40+60":[3.75,3.75],"50+50":[3.75,3.75],"20+60":[3.0,3.75],"20+70":[3.0,3.75]}}},
    // prettier-ignore
    AAU5313: {"3500":{"ch":32,"t":{"20":[6.25],"30":[6.25],"40":[6.25],"50":[6.25],"60":[6.25],"70":[6.25],"80":[6.25],"90":[6.25],"100":[6.25],"30+60":[2.5,3.75],"30+100":[2.5,3.75],"40+40":[2.5,3.75],"40+50":[2.5,3.75],"40+60":[2.5,3.75],"40+80":[2.5,3.75],"40+100":[2.5,3.75],"50+50":[2.5,3.75],"50+80":[2.5,3.75],"60+60":[2.5,3.75],"60+80":[2.5,3.75],"60+100":[2.5,3.75],"80+80":[2.5,3.75],"80+100":[2.5,3.75],"90+100":[2.5,3.75],"100+100":[2.5,3.75],"20+60":[3.125,3.125],"20+70":[3.125,3.125]}}},
    // prettier-ignore
    AAU5310: {"3500":{"ch":32,"t":{"20":[3.125],"30":[3.125],"40":[3.125],"50":[3.125],"60":[3.125],"70":[3.125],"80":[3.125],"90":[3.125],"100":[3.125]}}}
  };
  // AAU 5G fora da tabela NR que usa a de um modelo equivalente, como ESTIMATIVA (a aba avisa). Só vale para o 5G de 3500.
  // AAU5636m (WD7MQTRAKGC3, 64T64R 320W na etiqueta) = AAU5636w (mesmos 64T64R e 320 W): 5 W por canal em 100 MHz
  var NR_EST = { AAU5636M: { as: "AAU5636W", name: "AAU5636m", like: "AAU5636w" } };
  // modelo equivalente para o 5G (mesmo formato do find, com est: modelo de referência) ou null
  function findNrEst(strs, group) {
    var s = (strs || []).filter(Boolean).join(" ").toUpperCase(),
      k = Object.keys(NR_EST).filter(function (x) {
        return new RegExp("(^|[^A-Z0-9])" + x + "(?![A-Z0-9])").test(s);
      })[0];
    return k && group === "3500" ? { key: NR_EST[k].as, hw: DB[NR_EST[k].as], name: NR_EST[k].name, est: NR_EST[k].like } : null;
  }
  // frequência central (MHz) de um NARFCN (3GPP TS 38.104) e o grupo usado na tabela NR
  function nrMHz(arfcn) {
    var n = +arfcn;
    return !(n > 0) ? null : n < 600000 ? n * 0.005 : n <= 2016666 ? 3000 + (n - 600000) * 0.015 : null;
  }
  function nrGroup(mhz) {
    return mhz >= 2300 && mhz <= 2400 ? "2300" : mhz >= 2496 && mhz <= 2690 ? "2600" : mhz >= 3300 && mhz <= 4200 ? "3500" : "";
  }
  // limite da doc para as portadoras NR de uma AAU: bws = larguras (MHz). Devolve { ch, w: [W por canal, na ordem de bws] } ou null
  function nrLimit(key, group, bws) {
    var g = NR[key] && NR[key][group];
    if (!g || !bws.length || bws.length > 2) return null;
    var ord = bws.slice().sort(function (a, b) {
        return a - b;
      }),
      v = g.t[ord.join("+")];
    if (!v) return null;
    return { ch: g.ch, w: bws.length === 1 || bws[0] <= bws[1] ? v.slice() : [v[1], v[0]] };
  }
  // potência máxima da âncora NB-IoT (W) para a LTE de bw MHz com totalW W por canal (L+M): linha de maior B ≤ totalW
  function nbMax(bw, totalW) {
    var L = LM[String(Math.round(+bw))];
    if (!L || !(totalW > 0)) return null;
    var best = null;
    L.forEach(function (r) {
      if (r[0] <= totalW + 1e-9) best = r;
    });
    return best ? { b: best[0], c: best[1] } : null;
  }
  window.PW_HW = {
    inT: inT,
    inA: inA,
    DB: DB,
    T: T,
    find: find,
    bandKey: bandKey,
    aauLookup: aauLookup,
    findNrEst: findNrEst,
    waterFill: waterFill,
    pairFill: pairFill,
    fmtW: fmtW,
    nbMax: nbMax,
    NR: NR,
    nrMHz: nrMHz,
    nrGroup: nrGroup,
    nrLimit: nrLimit,
    LM: LM
  };
})();
