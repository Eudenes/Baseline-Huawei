/* engsi_core.js — núcleo do leitor de ENG-SI (aba 15 · ENG-SI). Não usa DOM: roda também no node para testes.
   Entrada: as abas de uma ENG-SI como grade de células [{ name, rows: [[...], ...] }] (linha 0 = linha 1 do Excel).
   Saída: uma linha por site × tecnologia × operadora com VLAN, Infra (IP/gateway/rede/máscara), S1/X2, O&M e S1 Sec/Add,
   com a origem de cada valor (aba!célula) e o status (OK · Corrigido · Revisar).
   Como acha os IPs (a posição muda de arquivo para arquivo):
   · procura em PROJETO LÓGICO AUTOMÁTICO e PROJETO LÓGICO toda linha de cabeçalho (≥ 3 rótulos de IP/VLAN/máscara);
   · o rótulo de cada coluna é lido junto com os 2 cabeçalhos de grupo acima (ex.: "Service (S1/X2)" › "REDE");
   · a operadora vem do rótulo, do grupo ou da coluna vizinha; se o bloco não diz (ex.: bloco "MAE / IP INFO"),
     vem de uma regra ensinada na aba ou da faixa de IP (10.195.x / 10.109.x = VIVO; faixas aprendidas do banco);
   · IP salvo sem pontos (10109160222) é refeito pelos outros IPs da linha; "N/A", "-" e vazio são ignorados;
   · confere IP × gateway × máscara × rede e junta AUTOMÁTICO + PROJETO LÓGICO do mesmo site (ex.: VLAN VIVO
     que só existe no bloco MAE). Divergência entre os dois vira observação e "Revisar". */
var ENGSI_CORE = (function () {
  "use strict";
  var VERSION = 1; // sobe quando o leitor muda (a aba oferece "reler com o leitor novo")
  var SEED_PREFIX = { "10.195": "VIVO", "10.109": "VIVO" };
  // regras ensinadas na aba ("esta célula é a VLAN VIVO"): rótulo da coluna (kind "col", valor embaixo)
  // ou rótulo à esquerda (kind "left", valor ao lado). { kind, lab, ctx, field, op } — lab/ctx normalizados.
  var LEARN = [];
  // regra ensinada pelo usuário que reconhece este título de coluna
  function learned(h, ctx) {
    var t = nt(h),
      c = nt(ctx);
    for (var i = 0; i < LEARN.length; i++) {
      var L = LEARN[i];
      if (L.kind === "col" && L.lab === t && (!L.ctx || !c || c.indexOf(L.ctx) >= 0)) return L;
    }
    return null;
  }
  var FIELDS = [
    "vlan",
    "infraIp",
    "infraGw",
    "infraRede",
    "infraMask",
    "s1Ip",
    "s1Rede",
    "s1Mask",
    "oamIp",
    "oamRede",
    "oamMask",
    "secIp",
    "secRede",
    "secMask"
  ];

  function t0(v) {
    return v == null ? "" : String(v).replace(/ /g, " ").trim();
  }
  function nt(s) {
    return t0(s).normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ");
  }
  // nome do site sem prefixo (SR-/4G-/3G-…) para casar nomes
  function core(n) {
    return String(n || "")
      .toUpperCase()
      .replace(/\s+/g, "")
      .replace(/^(SR|SN|4G|5G|4N|5N|NR|MR|LTE|LR|3G)-/, "");
  }
  // nº da coluna → letra do Excel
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
  // IPv4 válido?
  function ipOk(s) {
    var p = String(s).split(".");
    return (
      p.length === 4 &&
      p.every(function (x) {
        return /^\d{1,3}$/.test(x) && +x <= 255;
      })
    );
  }
  function ip2n(ip) {
    return ip.split(".").reduce(function (a, x) {
      return a * 256 + +x;
    }, 0);
  }
  function n2ip(n) {
    return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
  }
  function netOf(ip, b) {
    var m = b === 0 ? 0 : (0xffffffff << (32 - b)) >>> 0;
    return n2ip((ip2n(ip) & m) >>> 0);
  }
  // máscara → nº de bits (-1 se inválida)
  function maskBits(m) {
    if (!ipOk(m)) return -1;
    var n = ip2n(m),
      b = 0;
    while (b < 32 && n & (0x80000000 >>> b)) b++;
    return (n << b) >>> 0 === 0 || b === 32 ? b : -1;
  }
  function isEmptyVal(s) {
    return !s || /^(n\/?a|na|-+|–|—|x|0|#n\/a|#ref!|#value!|nao se aplica|não se aplica|tbd|a definir)$/i.test(s);
  }

  // ---------- rótulos ----------
  function opOf(s) {
    s = nt(s);
    if (/vivo/.test(s) || /(^|[^a-z])oi([^a-z]|$)/.test(s)) return "VIVO";
    if (/(^|[^a-z])tim([^a-z]|$)/.test(s)) return "TIM";
    return "";
  }
  // campo de identificação (site, OC, regional…) de um título de coluna
  function metaOf(t) {
    if (/^(site ?id|siteid|site|site a|elemento ?id|elementoid|sigla|enodeb ?name|ne ?name)$/.test(t)) return "site";
    if (/netflow|^ot ?\/ ?oc$|^oc$|^ot$/.test(t)) return "oc";
    if (/^cosite$/.test(t)) return "cosite";
    if (/^central$/.test(t)) return "central";
    if (/^regional$/.test(t)) return "reg";
    if (/^(tech|tecnologia)$/.test(t)) return "tec";
    if (/^(vendor|fabricante)$/.test(t)) return "vendor";
    return "";
  }
  // família do IP pelo título (infra, S1/X2, O&M, IPsec…)
  function famOf(x) {
    if (/(^|[^a-z])sec([^a-z]|$)|ipsec|elastic|adicional|(^|[^a-z])add([^a-z]|$)/.test(x)) return "sec";
    if (/o ?& ?m|(^|[^a-z])oam([^a-z]|$)|gerencia|(^|[^a-z])om([^a-z]|$)/.test(x)) return "oam";
    if (/s1|x2|servi|sinaliza|loopback|control ?\/ ?user/.test(x)) return "s1";
    if (/infra|ip (do |de )?site|interface/.test(x)) return "infra";
    return "";
  }
  // h = rótulo da coluna; ctx = cabeçalhos de grupo acima. Devolve "vlan" ou família+tipo (ex.: "infraGw").
  function fieldOf(h, ctx) {
    var t = nt(h),
      c = nt(ctx);
    if (!t || t.length > 70 || /^[\d.\/\s]+$/.test(t)) return "";
    var Lr = learned(h, ctx);
    if (Lr) return Lr.field;
    if (/reserva|uso fut/.test(t)) return "";
    if (/vlan/.test(t) || /^infra (tim|vivo)$/.test(t)) return "vlan";
    var kind = /mascara|mask|subnet|prefixo/.test(t)
      ? "Mask"
      : /(^|[^a-z])(rede|network)([^a-z]|$)/.test(t)
        ? "Rede"
        : /gateway|(^|[^a-z])gat\.?([^a-z]|$)|dgw|next ?hop|(^|[^a-z])vip([^a-z]|$)/.test(t)
          ? "Gw"
          : /(^|[^a-z])ip([^a-z]|$)|address|endereco|o ?& ?m|oam|infra|s1|x2|servi/.test(t)
            ? "Ip"
            : "";
    if (!kind) return "";
    var fam = famOf(t) || famOf(c);
    if (!fam) return "";
    if (fam === "sec" && kind === "Gw") kind = "Ip"; // "Ip Sec. Gat. Tim" = IP do S1 Sec/Add
    if (fam !== "infra" && kind === "Gw") return ""; // gateway de S1/O&M não é usado
    return fam + kind;
  }
  // esta linha da planilha é um cabeçalho?
  function isHeaderRow(row) {
    var n = 0,
      ipv = 0;
    (row || []).forEach(function (c) {
      var s = t0(c);
      if (!s) return;
      if (fieldOf(s, "") || /^(rede|network|mask|mascara|subnet mask|gateway|dgw.*|vlan.*)$/.test(nt(s))) n++; // genéricos contam (o grupo acima diz de quê)
      if (/^\d{1,3}(\.\d{1,3}){3}/.test(s)) ipv++;
    });
    return n >= 3 && ipv === 0;
  }
  function is3G(row) {
    return (row || []).some(function (c) {
      return /^(nodeb|om_ip.*|tellabs|iub.*|ip_pathip.*)$/.test(nt(c).replace(/[^a-z_]/g, ""));
    });
  }
  // cabeçalho de grupo preenchido para a direita até a última coluna do bloco (o "INFRA" vale para DGw/REDE/MASK)
  function ffRow(row, W) {
    var o = [],
      last = "";
    for (var i = 0; i < Math.max(W || 0, (row || []).length); i++) {
      var v = t0((row || [])[i]);
      if (v) last = v;
      o[i] = last;
    }
    return o;
  }
  function rowEmpty(row) {
    return !(row || []).some(function (c) {
      return t0(c);
    });
  }
  function hasIp(row) {
    return (row || []).some(function (c) {
      return /^\d{1,3}(\.\d{1,3}){3}/.test(t0(c)) || /^\d{9,12}$/.test(t0(c));
    });
  }

  // ---------- valores ----------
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
  // máscara normalizada ("/30 (/32_BBIP)" → "/30")
  function maskVal(s) {
    var lead = /^\s*(\/\s*\d{1,2}|\d{1,3}(?:\.\d{1,3}){3}|\d{1,2})(?=\s|\(|$)/.exec(s); // "/30 (/32_BBIP)" → "/30"
    s = (lead ? lead[1] : s).replace(/\s+/g, "");
    if (ipOk(s)) {
      var b = maskBits(s);
      return b >= 8 ? "/" + b : null;
    }
    var m = /^\/?(\d{1,2})$/.exec(s);
    return m && +m[1] >= 8 && +m[1] <= 32 ? "/" + +m[1] : null;
  }
  // devolve { v, mb?, fix?, amb? } ou null
  function ipVal(raw, hints) {
    var s = t0(raw).replace(/\s+/g, " "),
      m = /^(\d{1,3}(?:\.\d{1,3}){3})\s*(?:\/\s*(\d{1,2}))?$/.exec(s);
    if (m && ipOk(m[1])) return { v: m[1], mb: m[2] ? +m[2] : null };
    s = s.replace(/\s+/g, "");
    if (/^\d{7,12}$/.test(s)) {
      var c = dotless(s);
      if (!c.length) return null;
      var best = c
        .map(function (ip) {
          var q = ip.split("."),
            sc = 0;
          (hints || []).forEach(function (h) {
            var r = h.split(".");
            if (r[0] === q[0]) sc += 2;
            if (r[0] === q[0] && r[1] === q[1]) sc += 3;
            if (r[0] === q[0] && r[1] === q[1] && r[2] === q[2]) sc += 4;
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
          amb: best
            .filter(function (x) {
              return x.sc === best[0].sc;
            })
            .map(function (x) {
              return x.ip;
            })
        };
      return { v: best[0].ip, fix: s };
    }
    return null;
  }
  function vlanVal(raw) {
    var m = /^(\d{1,4})(\.0+)?$/.exec(t0(raw).replace(/\s+/g, ""));
    return m && +m[1] >= 1 && +m[1] <= 4094 ? String(+m[1]) : null;
  }
  // tecnologia (3G/4G/5G) a partir do texto
  function tecOf(v, site) {
    var s = nt(v);
    if (/5g|nr/.test(s)) return "5G";
    if (/4g|lte/.test(s)) return "4G";
    if (/3g|umts|wcdma/.test(s)) return "3G";
    if (/2g|gsm/.test(s)) return "2G";
    var m = /^(\d)[GN]-/i.exec(t0(site));
    if (m) return m[1] === "3" ? "3G" : m[1] + "G";
    return "4G";
  }

  // ---------- arquivo ----------
  function fileMeta(name) {
    var n = String(name || "").replace(/\.(xlsx|xlsm|xlsb|xls)$/i, "");
    var m = /ENG-SI-([0-9X]{3,5})-(\d{2})/i.exec(n),
      v = /_v(\d+)/i.exec(n),
      tp = /ENG-SI-[0-9X]+-\d{2}\s*-\s*([A-Z]{3})\s*-\s*(T[A-Z]{2})/i.exec(n);
    var num = m ? m[1].toUpperCase() : "",
      year = m ? +m[2] : 0;
    return {
      eng: m ? "ENG-SI-" + num + "-" + m[2] : "",
      num: /^\d+$/.test(num) ? +num : 0,
      year: year,
      ver: v ? +v[1] : 0,
      tipo: tp ? tp[1].toUpperCase() : "",
      reg: tp ? tp[2].toUpperCase() : "",
      copy: /^\d{8}_\d{6}_/.test(n) || /\(\d+\)\s*$/.test(n) || /_v\d+\s+\d+\s*$/.test(n),
      rank: year * 1e7 + (/^\d+$/.test(num) ? +num : 0) * 100 + (v ? +v[1] : 0)
    };
  }
  // abas da ENG-SI a ler (PROJETO LÓGICO AUTOMÁTICO primeiro)
  function pickSheets(names) {
    var auto = names.filter(function (n) {
      return /l[oó]gico\s*autom/i.test(n);
    });
    var pl = names.filter(function (n) {
      return /l[oó]gico/i.test(n) && auto.indexOf(n) < 0;
    });
    var out = auto.concat(pl);
    if (!out.length)
      out = names.filter(function (n) {
        return !/capa|controle|topolog|cleanup|f[ií]sico/i.test(n);
      });
    return out;
  }

  // ---------- leitura de um bloco (tabela com cabeçalho) ----------
  function readBlock(sh, rows, h, opts, out) {
    var H = rows[h] || [],
      up1raw = rows[h - 1] || [],
      up2raw = rows[h - 2] || [];
    var W = Math.max(H.length, up1raw.length, up2raw.length);
    var up1 = hasIp(up1raw) ? [] : ffRow(up1raw, W),
      up2 = hasIp(up2raw) || hasIp(up1raw) ? [] : ffRow(up2raw, W);
    var sig = H.map(nt).filter(Boolean).join("|"),
      cells = function (rw) {
        return rw.map(t0).filter(Boolean).slice(0, 3).join(" / ");
      };
    var title = sh === "AUTOMÁTICO" ? "" : cells(up2raw) || cells(up1raw);
    if (is3G(H) || is3G(up1raw)) return { kind: "3G", h: h };
    var cols = [],
      meta = {},
      explicitOps = 0;
    for (var c = 0; c < W; c++) {
      var ctx = [up2[c], up1[c]].filter(Boolean).join(" ");
      [H[c], up1raw[c], up2raw[c]].forEach(function (lab) {
        var mk = metaOf(nt(lab));
        if (mk && meta[mk] == null) meta[mk] = c;
      });
      var f = fieldOf(H[c], ctx);
      if (!f) continue;
      var Lc = learned(H[c], ctx),
        op = (Lc && Lc.op) || opOf(H[c]) || opOf(ctx);
      if (op) explicitOps++;
      cols.push({ c: c, f: f, op: op, lab: (ctx ? ctx + " › " : "") + t0(H[c]), grp: ctx, learn: !!Lc });
    }
    if (cols.length < 3) return null;
    // coluna sem operadora: herda da vizinha à esquerda (mesmo grupo primeiro)
    cols.forEach(function (x, i) {
      if (x.op) return;
      for (var j = i - 1; j >= 0; j--)
        if (cols[j].op && cols[j].grp === x.grp) {
          x.op = cols[j].op;
          x.inh = true;
          return;
        }
      for (j = i - 1; j >= 0; j--)
        if (cols[j].op && !cols[j].inh) {
          x.op = cols[j].op;
          x.inh = true;
          return;
        }
    });
    var ruleOp = (opts.rules || {})[sig] || "";
    var recs = [];
    for (var r = h + 1; r < rows.length && r < h + 400; r++) {
      var row = rows[r] || [];
      if (rowEmpty(row)) break;
      if (isHeaderRow(row)) break;
      if (
        !hasIp(row) &&
        !row.some(function (x) {
          return /^n\/?a$/i.test(t0(x));
        })
      )
        continue;
      var site = meta.site != null ? t0(row[meta.site]) : "";
      if (!site)
        for (var k = 0; k < (cols.length ? cols[0].c : W); k++) {
          var sv = t0(row[k]);
          if (/^[A-Z0-9]{2,}(-[A-Z0-9]+)*$/i.test(sv) && /[A-Z]/i.test(sv) && /\d/.test(sv)) {
            site = sv;
            break;
          }
        }
      if (!site) continue;
      var hints = row.map(t0).filter(function (x) {
        return /^\d{1,3}(\.\d{1,3}){3}$/.test(x);
      });
      var byOp = {};
      cols.forEach(function (x) {
        var raw = t0(row[x.c]);
        if (isEmptyVal(raw)) return;
        var op = x.op || ruleOp || "?";
        var R =
          byOp[op] ||
          (byOp[op] = {
            f: {},
            src: {},
            obs: [],
            fix: [],
            opHow: x.learn ? "regra ensinada" : x.op ? (x.inh ? "coluna vizinha" : "rótulo") : ruleOp ? "regra ensinada" : ""
          });
        var cell = sh + "!" + colL(x.c) + (r + 1),
          key = x.f,
          val = null;
        if (key === "vlan") {
          val = vlanVal(raw);
          if (!val) R.obs.push("VLAN inválida em " + cell + " (" + raw + ")");
        } else if (/Mask$/.test(key)) {
          val = maskVal(raw);
          if (!val) R.obs.push("máscara inválida em " + cell + " (" + raw + ")");
        } else {
          var iv = ipVal(raw, hints);
          if (!iv) {
            R.obs.push("valor não reconhecido em " + cell + " (" + raw + ")");
            return;
          }
          val = iv.v;
          if (iv.fix) R.fix.push(cell + ": " + iv.fix + " → " + iv.v);
          if (iv.amb) R.obs.push("IP sem pontos ambíguo em " + cell + " (" + iv.fix + "): " + iv.amb.join(" / "));
          if (iv.mb) {
            var mk2 = key.replace(/(Ip|Rede|Gw)$/, "Mask");
            if (!R.f[mk2]) {
              R.f[mk2] = "/" + iv.mb;
              R.src[mk2] = cell;
            }
          }
        }
        if (val && !R.f[key]) {
          R.f[key] = val;
          R.src[key] = cell;
        }
      });
      Object.keys(byOp).forEach(function (op) {
        var R = byOp[op];
        if (!R.f.infraIp && !R.f.s1Ip && !R.f.oamIp && !R.f.infraGw) return; // só N/A
        var rec = {
          site: site.toUpperCase(),
          op: op,
          f: R.f,
          src: R.src,
          obs: R.obs,
          fix: R.fix,
          opHow: R.opHow,
          sheet: sh,
          row: r + 1,
          block: title || sh,
          sig: sig,
          oc: meta.oc != null ? t0(row[meta.oc]) : "",
          central: meta.central != null ? t0(row[meta.central]) : "",
          reg: meta.reg != null ? t0(row[meta.reg]).toUpperCase() : "",
          vendor: meta.vendor != null ? t0(row[meta.vendor]).toUpperCase() : "",
          tec: tecOf(meta.tec != null ? row[meta.tec] : "", site),
          tecSet: meta.tec != null && !!t0(row[meta.tec])
        };
        recs.push(rec);
      });
    }
    // operadora desconhecida: faixa de IP
    recs.forEach(function (rec) {
      if (rec.op !== "?") return;
      var pf = Object.assign({}, SEED_PREFIX, opts.prefix || {}),
        votes = {};
      ["s1Ip", "infraIp", "infraGw"].forEach(function (k) {
        var v = rec.f[k];
        if (!v) return;
        var p = v.split(".").slice(0, 2).join(".");
        if (pf[p]) votes[pf[p]] = (votes[pf[p]] || 0) + 1;
      });
      if (/^\d{1,2}NL/i.test(rec.site)) votes.VIVO = (votes.VIVO || 0) + 1; // 18NL…/7NL… = nome de site VIVO
      var ops = Object.keys(votes);
      if (ops.length === 1) {
        rec.op = ops[0];
        rec.opHow = "faixa de IP";
      } else if (!ops.length) {
        // ENG-SI é documento TIM: bloco sem operadora = TIM
        rec.op = "TIM";
        rec.opHow = "padrão TIM";
        if (/(^|[^a-z])mae([^a-z]|$)/i.test(rec.block))
          rec.obs.push("bloco “" + rec.block + "” sem operadora no cabeçalho — confira se é TIM ou VIVO");
      } else rec.obs.push("operadora não informada no bloco “" + rec.block + "” — escolha TIM ou VIVO");
    });
    recs.forEach(function (x) {
      out.push(x);
    });
    return { kind: "ok", h: h, n: recs.length, sig: sig, explicitOps: explicitOps };
  }

  // ---------- validação ----------
  function check(rec) {
    var f = rec.f,
      o = rec.obs;
    function sub(fam, label) {
      var ip = f[fam + "Ip"],
        gw = f[fam + "Gw"],
        rd = f[fam + "Rede"],
        mk = f[fam + "Mask"],
        b = mk ? +mk.slice(1) : 0;
      if (!b) {
        if (ip && (gw || rd)) o.push(label + ": sem máscara");
        return;
      }
      if (ip && gw && b < 32 && netOf(ip, b) !== netOf(gw, b))
        o.push(label + ": IP " + ip + " e gateway " + gw + " não estão na mesma " + mk);
      if (ip && rd && b < 32 && netOf(ip, b) !== rd) o.push(label + ": IP " + ip + " fora da rede " + rd + mk);
      if (ip && gw && ip === gw) o.push(label + ": IP igual ao gateway (" + ip + ")");
    }
    sub("infra", "Infra");
    sub("s1", "S1/X2");
    sub("oam", "O&M");
    sub("sec", "S1 Sec/Add");
    if (rec.op === "VIVO" && !f.vlan) rec.warn = (rec.warn || []).concat(["VLAN VIVO não encontrada na ENG-SI"]);
    if (rec.op === "TIM" && !f.vlan && f.infraIp) rec.warn = (rec.warn || []).concat(["VLAN TIM não encontrada na ENG-SI"]);
    rec.status = rec.obs.length || rec.op === "?" || (rec.warn && rec.warn.length) ? "Revisar" : rec.fix.length ? "Corrigido" : "OK";
  }

  // junta AUTOMÁTICO + PROJETO LÓGICO (mesmo site/operadora/tecnologia)
  function merge(recs) {
    var by = {},
      out = [];
    recs.forEach(function (r) {
      var k = core(r.site) + "|" + r.op + "|" + r.tec,
        m = by[k];
      if (!m && !r.tecSet) {
        // sem tecnologia na ENG-SI: junta com a única do mesmo site/operadora
        var same = out.filter(function (x) {
          return core(x.site) === core(r.site) && x.op === r.op;
        });
        if (same.length === 1) m = same[0];
      }
      if (!m) {
        m = {
          site: r.site,
          op: r.op,
          tec: r.tec,
          f: {},
          src: {},
          obs: [],
          fix: [],
          opHow: r.opHow,
          blocks: [],
          oc: "",
          central: "",
          reg: "",
          vendor: ""
        };
        by[k] = m;
        out.push(m);
      }
      if (r.tecSet && m.tec !== r.tec) m.tec = r.tec;
      m.blocks.push(r.sheet + " linha " + r.row + (r.block && r.block !== r.sheet ? " (" + r.block + ")" : ""));
      ["oc", "central", "reg", "vendor"].forEach(function (k2) {
        if (!m[k2] && r[k2]) m[k2] = r[k2];
      });
      FIELDS.forEach(function (k2) {
        var v = r.f[k2];
        if (!v) return;
        if (!m.f[k2]) {
          m.f[k2] = v;
          m.src[k2] = r.src[k2];
        } else if (m.f[k2] !== v) m.obs.push(k2 + ": " + m.src[k2] + " = " + m.f[k2] + " · " + r.src[k2] + " = " + v);
      });
      m.obs = m.obs.concat(r.obs);
      m.fix = m.fix.concat(r.fix);
      if (!m.opHow || (m.opHow !== "rótulo" && r.opHow === "rótulo")) m.opHow = r.opHow;
    });
    out.forEach(check);
    return out;
  }

  function isValueText(s) {
    s = t0(s);
    return !s || /^[\d.\/\s]+$/.test(s) || isEmptyVal(s) || /^\d{1,3}(\.\d{1,3}){3}/.test(s);
  }
  // valores ensinados fora de tabela (rótulo solto com o valor embaixo ou ao lado)
  function scanLearned(short, rows, recs, fileName) {
    if (!LEARN.length) return;
    var used = {};
    recs.forEach(function (r) {
      Object.keys(r.src).forEach(function (k) {
        used[r.src[k]] = 1;
      });
    });
    rows.forEach(function (row, r) {
      (row || []).forEach(function (cell, c) {
        var t = nt(cell);
        if (!t) return;
        LEARN.forEach(function (L) {
          if (L.lab !== t) return;
          var vr = r,
            vc = c,
            raw = "";
          for (var k = 1; k <= 4 && !raw; k++) {
            if (L.kind === "col") vr = r + k;
            else vc = c + k;
            raw = t0((rows[vr] || [])[vc]);
            if (raw && !isValueText(raw)) raw = "";
          }
          if (!raw || isEmptyVal(raw)) return;
          var cellRef = short + "!" + colL(vc) + (vr + 1);
          if (used[cellRef]) return;
          var val = L.field === "vlan" ? vlanVal(raw) : /Mask$/.test(L.field) ? maskVal(raw) : (ipVal(raw, []) || {}).v;
          if (!val) return;
          var same = recs.filter(function (x) {
              return x.op === L.op;
            }),
            sites = {};
          (same.length ? same : recs).forEach(function (x) {
            sites[core(x.site)] = x.site;
          });
          var ks = Object.keys(sites),
            site = ks.length === 1 ? sites[ks[0]] : "";
          if (!site) {
            var m = /\b((?:SR|SN|4G|5G|4N)-[A-Z0-9]{4,8})\b/i.exec(fileName || "");
            site = m ? m[1].toUpperCase() : "";
          }
          if (!site) return;
          var f = {},
            src = {};
          f[L.field] = val;
          src[L.field] = cellRef;
          used[cellRef] = 1;
          recs.push({
            site: site,
            op: L.op,
            f: f,
            src: src,
            obs: [],
            fix: [],
            opHow: "regra ensinada",
            sheet: short,
            row: vr + 1,
            block: "regra ensinada: “" + t0(cell) + "”",
            sig: "",
            oc: "",
            central: "",
            reg: "",
            vendor: "",
            tec: tecOf("", site),
            tecSet: false
          });
        });
      });
    });
  }

  // sheets: [{ name, rows }] · opts: { prefix: { "10.195": "VIVO" }, rules: { assinatura: "VIVO" }, labels: [{ kind, lab, ctx, field, op }] }
  function parse(sheets, fileName, opts) {
    opts = opts || {};
    LEARN = (opts.labels || [])
      .map(function (L) {
        return { kind: L.kind === "left" ? "left" : "col", lab: nt(L.lab), ctx: nt(L.ctx || ""), field: L.field, op: L.op };
      })
      .filter(function (L) {
        return L.lab && FIELDS.indexOf(L.field) >= 0 && (L.op === "TIM" || L.op === "VIVO");
      });
    var names = sheets.map(function (s) {
        return s.name;
      }),
      use = pickSheets(names),
      recs = [],
      blocks = [],
      notes = [];
    use.forEach(function (n) {
      var rows =
        (
          sheets.filter(function (s) {
            return s.name === n;
          })[0] || {}
        ).rows || [];
      var short = /autom/i.test(n) ? "AUTOMÁTICO" : n.trim();
      for (var h = 0; h < Math.min(rows.length, 3000); h++) {
        if (!isHeaderRow(rows[h]) || isHeaderRow(rows[h + 1])) continue;
        var b = readBlock(short, rows, h, opts, recs);
        if (b) blocks.push(b);
      }
      scanLearned(short, rows, recs, fileName);
    });
    var fm = fileMeta(fileName);
    var out = merge(recs).map(function (m) {
      return {
        site: m.site,
        siteKey: core(m.site),
        op: m.op,
        tec: m.tec,
        oc: m.oc,
        central: m.central,
        reg: m.reg || fm.reg,
        vendor: m.vendor,
        vlan: m.f.vlan || "",
        infraIp: m.f.infraIp || "",
        infraGw: m.f.infraGw || "",
        infraRede: m.f.infraRede || "",
        infraMask: m.f.infraMask || "",
        s1Ip: m.f.s1Ip || "",
        s1Rede: m.f.s1Rede || "",
        s1Mask: m.f.s1Mask || "",
        oamIp: m.f.oamIp || "",
        oamRede: m.f.oamRede || "",
        oamMask: m.f.oamMask || "",
        secIp: m.f.secIp || "",
        secRede: m.f.secRede || "",
        secMask: m.f.secMask || "",
        eng: fm.eng,
        ver: fm.ver,
        tipo: fm.tipo,
        rank: fm.rank,
        file: fileName,
        status: m.status,
        opHow: m.opHow,
        obs: m.obs.concat(m.warn || []),
        fix: m.fix,
        src: m.src,
        origem: m.blocks.join(" + "),
        sig:
          (
            recs.filter(function (r) {
              return r.op === m.op && core(r.site) === core(m.site);
            })[0] || {}
          ).sig || ""
      };
    });
    if (!blocks.length) notes.push("nenhuma tabela de IPs encontrada nas abas " + (use.join(", ") || "(nenhuma aba de projeto lógico)"));
    if (
      blocks.some(function (b) {
        return b.kind === "3G";
      })
    )
      notes.push("bloco 3G (NodeB) ignorado");
    return { rows: out, notes: notes, blocks: blocks.length, version: VERSION, meta: fm };
  }

  // grade a partir de uma aba do SheetJS (valor cru: IP salvo como número não vira 1,01E+10)
  function sheetRows(XLSX, ws) {
    if (!ws || !ws["!ref"]) return [];
    var rg = XLSX.utils.decode_range(ws["!ref"]);
    rg.s = { r: 0, c: 0 };
    if (rg.e.r > 3000) rg.e.r = 3000;
    if (rg.e.c > 80) rg.e.c = 80;
    return XLSX.utils.sheet_to_json(ws, { header: 1, raw: true, defval: null, blankrows: true, range: rg }).map(function (r) {
      return (r || []).map(function (v) {
        return v == null ? "" : typeof v === "number" ? String(v) : String(v);
      });
    });
  }
  // lê uma ENG-SI inteira: uma linha por site/operadora/tecnologia com VLAN, IPs, gateways e máscaras
  function parseWorkbook(XLSX, data, fileName, opts) {
    var names = XLSX.read(data, { type: "array", bookSheets: true }).SheetNames || [],
      use = pickSheets(names);
    var wb = XLSX.read(data, { type: "array", sheets: use });
    return parse(
      use.map(function (n) {
        return { name: n, rows: sheetRows(XLSX, wb.Sheets[n]) };
      }),
      fileName,
      opts
    );
  }

  var api = {
    VERSION: VERSION,
    FIELDS: FIELDS,
    parse: parse,
    parseWorkbook: parseWorkbook,
    sheetRows: sheetRows,
    norm: nt,
    isValueText: isValueText,
    fileMeta: fileMeta,
    core: core,
    opOf: opOf,
    fieldOf: fieldOf,
    ipOk: ipOk,
    maskVal: maskVal,
    vlanVal: vlanVal,
    netOf: netOf,
    pickSheets: pickSheets
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  return api;
})();
