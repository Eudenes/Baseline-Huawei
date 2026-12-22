// Aba 17 · Edição de site — núcleo sem DOM (roda no navegador e no node).
// Lê o XML de configuração do site (CFGDATA.XML do MAE: <spec:syndata> NODE / eNodeBFunction / gNodeBFunction, com
// <class><MO><attributes>…), indexa MOs e instâncias SEM montar árvore DOM (o XML pode ter 35 MB) e gera o XML novo
// aplicando só as mudanças por "remendo de texto": o resto do arquivo sai byte a byte igual, e o CRC (SHA-256 de tudo
// antes de <!--CRC=0x…-->) é recalculado. Exporta window.SITE_EDIT_CORE / module.exports.
(function (root) {
  "use strict";

  // ---------------------------------------------------------------- XML: escapar/desescapar valores
  function dec(s) {
    return s.indexOf("&") < 0
      ? s
      : s.replace(/&(lt|gt|amp|quot|apos|#\d+|#x[0-9a-f]+);/gi, function (m, e) {
          var k = e.toLowerCase();
          if (k === "lt") return "<";
          if (k === "gt") return ">";
          if (k === "amp") return "&";
          if (k === "quot") return '"';
          if (k === "apos") return "'";
          return String.fromCharCode(k.charAt(1) === "x" ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10));
        });
  }
  function enc(s) {
    return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  // ---------------------------------------------------------------- índice do arquivo
  // M (modelo) = { text, nl, crcAt, crcOk, head:{…}, secs:[{type,id,name}], cls:[{i, sec, name, s, e, inEnd, insts:[…]}] }
  // instância = { s (início de <MO>), e (fim de </MO>), as/ae (miolo de <attributes>), empty (sem atributos) }
  function parse(text, sha256, latin1) {
    var M = { text: text, nl: text.indexOf("\r\n") >= 0 ? "\r\n" : "\n", secs: [], cls: [], head: {} };
    var hm = /<spec:fileHeader([^>]*)\/?>/.exec(text);
    if (hm)
      hm[1].replace(/(\w+)="([^"]*)"/g, function (m, k, v) {
        M.head[k] = v;
      });
    M.crcAt = text.lastIndexOf("<!--CRC=0x");
    if (M.crcAt >= 0 && sha256 && latin1)
      M.crcOk = sha256(latin1(text.slice(0, M.crcAt))) === text.slice(M.crcAt + 10, M.crcAt + 74).toUpperCase();
    var p = 0;
    while (true) {
      var ss = text.indexOf("<spec:syndata ", p);
      if (ss < 0) break;
      var se = text.indexOf("</spec:syndata>", ss);
      if (se < 0) se = text.length;
      var tagEnd = text.indexOf(">", ss),
        tg = text.slice(ss, tagEnd),
        ft = (/FunctionType="([^"]*)"/.exec(tg) || [])[1] || "?",
        id = (/ Id="([^"]*)"/.exec(tg) || [])[1] || "",
        sec = { type: ft, id: id, name: id.split("=").pop(), s: ss, e: se, ver: (/productversion="([^"]*)"/.exec(tg) || [])[1] || "" };
      M.secs.push(sec);
      var cp = tagEnd;
      while (true) {
        var cs = text.indexOf("<class>", cp);
        if (cs < 0 || cs > se) break;
        var ce = text.indexOf("</class>", cs);
        var C = { i: M.cls.length, sec: M.secs.length - 1, name: "", s: cs, inEnd: ce, e: ce + 8, insts: [] };
        var q = cs + 7;
        while (true) {
          var lt = text.indexOf("<", q);
          if (lt < 0 || lt >= ce) break;
          var gt = text.indexOf(">", lt),
            nm = text.slice(lt + 1, gt);
          if (nm.charAt(0) === "!" || nm.charAt(0) === "/") {
            q = gt + 1;
            continue;
          }
          var as = text.indexOf("<attributes>", gt),
            ae = text.indexOf("</attributes>", as),
            close = "</" + nm + ">",
            ie = text.indexOf(close, ae) + close.length;
          if (!C.name) C.name = nm;
          var body = text.slice(as + 12, ae);
          C.insts.push({ s: lt, e: ie, as: as + 12, ae: ae, empty: !/</.test(body) });
          q = ie;
        }
        M.cls.push(C);
        cp = ce + 8;
      }
      p = se + 15;
    }
    // sem nome de site no NODE: usa o do eNodeB/gNodeB sem o prefixo 4G-/5G-
    var nmS = "";
    M.secs.forEach(function (s) {
      if (!nmS && s.type !== "NODE" && s.name) nmS = s.name.replace(/^(4G|5G|3G|LTE|NR)[-_]/i, "");
    });
    M.site = nmS || (M.secs[0] && M.secs[0].name) || "site";
    return M;
  }

  // ---------------------------------------------------------------- atributos de uma instância (lido sob demanda)
  // [{n, v, vs, ve, c, cs, ce}] — v já desescapado; c = comentário logo depois (rótulo do enum ou dos bits);
  // atributo lista (<X><element>…</element></X>) vem como { n, list:[[{n,v,c,cr}…]…], s, e } (cr = comentário cru, com espaços)
  function attrs(M, inst) {
    var t = M.text,
      p = inst.as,
      end = inst.ae,
      out = [];
    while (p < end) {
      var lt = t.indexOf("<", p);
      if (lt < 0 || lt >= end) break;
      if (t.charAt(lt + 1) === "!") {
        p = t.indexOf("-->", lt) + 3;
        continue;
      }
      var gt = t.indexOf(">", lt),
        nm = t.slice(lt + 1, gt);
      if (nm.charAt(nm.length - 1) === "/") {
        out.push({ n: nm.slice(0, -1), v: "", vs: -1, ve: -1, c: "", cs: -1, ce: -1, self: true });
        p = gt + 1;
        continue;
      }
      var close = "</" + nm + ">",
        nx = t.indexOf("<", gt + 1);
      if (nx === t.indexOf(close, gt + 1)) {
        // valor simples
        var a = { n: nm, vs: gt + 1, ve: nx, v: dec(t.slice(gt + 1, nx)), c: "", cs: -1, ce: -1 };
        var after = nx + close.length;
        if (t.substr(after, 4) === "<!--") {
          var cend = t.indexOf("-->", after);
          a.cs = after;
          a.ce = cend + 3;
          a.c = t.slice(after + 4, cend).trim();
          p = cend + 3;
        } else p = after;
        out.push(a);
      } else {
        // lista de elementos
        var ce2 = t.indexOf(close, gt),
          inner = t.slice(gt + 1, ce2),
          list = [];
        inner.replace(/<element>([\s\S]*?)<\/element>/g, function (m, b) {
          var it = [];
          b.replace(/<(\w+)>([^<]*)<\/\1>(?:<!--([\s\S]*?)-->)?/g, function (m2, k, v, c) {
            it.push({ n: k, v: dec(v), c: (c || "").trim(), cr: c === undefined ? null : c });
          });
          list.push(it);
        });
        out.push({ n: nm, list: list, s: lt, e: ce2 + close.length });
        p = ce2 + close.length;
      }
    }
    return out;
  }
  // XML de um atributo lista no formato do MAE (do "<X>" até o "</X>"; ind = recuo da linha do <X>)
  // els = [[{n, v, c?, cr?}…]…]: c undefined/null = sem comentário; cr (cru) vale se o c não mudou
  function listXml(name, els, ind, nl) {
    var o = ["<" + name + ">", nl];
    els.forEach(function (it) {
      o.push(ind, "\t<element>", nl);
      it.forEach(function (f) {
        var cm = f.cr !== null && f.cr !== undefined && f.cr.trim() === (f.c || "") ? f.cr : f.c;
        o.push(
          ind,
          "\t\t<",
          f.n,
          ">",
          enc(f.v),
          "</",
          f.n,
          ">",
          cm !== null && cm !== undefined && cm !== "" ? "<!--" + cm + "-->" : "",
          nl
        );
      });
      o.push(ind, "\t</element>", nl);
    });
    o.push(ind, "</", name, ">");
    return o.join("");
  }
  // texto curto de um atributo lista (ex.: "CN=0,SRN=80,SN=0,ANTN=R0B | …")
  function listTxt(a) {
    return a.list
      .map(function (it) {
        return it
          .map(function (f) {
            return f.n + "=" + (f.c && !/[:;]/.test(f.c) ? f.c : f.v);
          })
          .join(",");
      })
      .filter(Boolean)
      .join(" | ");
  }

  // ---------------------------------------------------------------- bits (fieldarray): valor ↔ "A:On;B:Off"
  // nomes dos bits na ordem do comentário do MAE (bit 0 = 1º nome) ou da base MML
  function bitNames(comment, base) {
    if (comment && /:(On|Off)/i.test(comment))
      return comment.split(";").map(function (x) {
        return x.split(":")[0].trim();
      });
    return base || [];
  }
  function bitsTxt(val, names) {
    var n = Number(val) || 0;
    return names
      .map(function (nm, i) {
        return nm + ":" + (Math.floor(n / Math.pow(2, i)) % 2 ? "On" : "Off");
      })
      .join(";");
  }
  // aceita número, "A:On;B:Off", "A-1&B-0" (MML) ou só os nomes ligados separados por vírgula/;/&
  function bitsParse(txt, names, cur) {
    var s = String(txt).trim();
    if (/^\d+$/.test(s)) return s;
    var n = Number(cur) || 0,
      setAny = false;
    var parts = s.split(/[;&,\n]+/);
    var explicit = parts.some(function (x) {
      return /[:\-=]/.test(x);
    });
    if (!explicit) n = 0;
    parts.forEach(function (x) {
      var m = /^\s*([\w.]+)\s*(?:[:\-=]\s*(\w+))?\s*$/.exec(x);
      if (!m) return;
      var i = names.indexOf(m[1]);
      if (i < 0)
        i = names
          .map(function (y) {
            return y.toLowerCase();
          })
          .indexOf(m[1].toLowerCase());
      if (i < 0) return;
      var on = m[2] === undefined ? true : /^(1|on|true|yes)$/i.test(m[2]),
        b = Math.pow(2, i),
        has = Math.floor(n / b) % 2 === 1;
      if (on && !has) n += b;
      if (!on && has) n -= b;
      setAny = true;
    });
    return setAny || !explicit ? String(n) : null;
  }

  // ---------------------------------------------------------------- gerar o XML novo
  // ed = { vals: { vs: {v, ve, cs, ce, cm} }, del: { inst.s: 1 }, add: [{ ci, tpl (inst.s modelo), vals:{nome: valor | lista}, cm:{nome: comentário} }],
  //        lists: { início do <X> da lista: {n, e (fim), els:[[{n,v,c,cr}…]…]} } }
  // opts = { fid (novo FID ou vazio = mantém), sha256, latin1 }
  function build(M, ed, opts) {
    var t = M.text,
      P = [],
      nl = M.nl;
    function lineStart(i) {
      var k = t.lastIndexOf("\n", i - 1);
      return k + 1;
    }
    function lineEnd(i) {
      var k = t.indexOf("\n", i);
      return k < 0 ? t.length : k + 1;
    }
    Object.keys(ed.vals || {}).forEach(function (k) {
      var x = ed.vals[k],
        vs = +k;
      if (vs < 0) return;
      P.push([vs, x.ve, enc(x.v)]);
      if (x.cm !== undefined) {
        if (x.cs >= 0) P.push([x.cs, x.ce, x.cm ? "<!--" + x.cm + "-->" : ""]); // sem comentário antes: não inventa
      }
    });
    // listas trocadas inteiras (elementos novos/apagados/editados)
    Object.keys(ed.lists || {}).forEach(function (k) {
      var L = ed.lists[k],
        s0 = +k;
      P.push([s0, L.e, listXml(L.n, L.els, t.slice(lineStart(s0), s0), nl)]);
    });
    // instâncias apagadas: some a linha inteira; se a MO ficar sem nenhuma, fica o esqueleto vazio
    var delBy = {};
    M.cls.forEach(function (C) {
      var live = C.insts.filter(function (x) {
        return !x.empty;
      });
      var gone = live.filter(function (x) {
        return ed.del && ed.del[x.s];
      });
      if (!gone.length) return;
      var adds = (ed.add || []).filter(function (a) {
        return a.ci === C.i;
      }).length;
      gone.forEach(function (x, j) {
        var a = lineStart(x.s),
          b = lineEnd(x.e - 1);
        if (gone.length === live.length && !adds && j === 0) {
          var ind = t.slice(a, x.s);
          P.push([
            a,
            b,
            ind + "<" + C.name + ">" + nl + ind + "\t<attributes>" + nl + ind + "\t</attributes>" + nl + ind + "</" + C.name + ">" + nl
          ]);
        } else P.push([a, b, ""]);
        delBy[x.s] = 1;
      });
    });
    // instâncias novas: cópia do modelo com os valores trocados, antes do </class>
    (ed.add || []).forEach(function (A) {
      var C = M.cls[A.ci],
        tp = C.insts.filter(function (x) {
          return x.s === A.tpl;
        })[0];
      if (!tp) return;
      var a = lineStart(tp.s),
        b = lineEnd(tp.e - 1),
        snip = t.slice(a, b),
        loc = [];
      attrs(M, tp).forEach(function (at) {
        if (!Object.prototype.hasOwnProperty.call(A.vals, at.n)) return;
        if (at.list) {
          if (Array.isArray(A.vals[at.n])) loc.push([at.s - a, at.e - a, listXml(at.n, A.vals[at.n], t.slice(lineStart(at.s), at.s), nl)]);
          return;
        }
        loc.push([at.vs - a, at.ve - a, enc(A.vals[at.n])]);
        if (at.cs >= 0 && A.cm && A.cm[at.n] !== undefined) loc.push([at.cs - a, at.ce - a, A.cm[at.n] ? "<!--" + A.cm[at.n] + "-->" : ""]);
      });
      loc.sort(function (x, y) {
        return y[0] - x[0];
      });
      loc.forEach(function (r) {
        snip = snip.slice(0, r[0]) + r[2] + snip.slice(r[1]);
      });
      var ins = lineStart(C.inEnd);
      P.push([ins, ins, snip]);
    });
    // cabeçalho da seção (Id="eNodeBFunctionName=…"): acompanha o nome trocado na MO da função — o MAE lê o nome dali
    M.secs.forEach(function (sec, si) {
      var m = /^(\w+)=(.*)$/.exec(sec.id);
      if (!m || sec.type === "NODE") return;
      var C = M.cls.filter(function (c) {
          return c.sec === si && c.name === sec.type;
        })[0],
        inst =
          C &&
          C.insts.filter(function (x) {
            return !x.empty;
          })[0],
        a =
          inst &&
          attrs(M, inst).filter(function (x) {
            return x.n === m[1] && !x.list;
          })[0],
        x = a && (ed.vals || {})[a.vs];
      if (!x || enc(a.v) !== m[2]) return;
      var at0 = t.indexOf(' Id="' + sec.id + '"', sec.s) + 5 + m[1].length + 1;
      P.push([at0, at0 + m[2].length, enc(x.v).replace(/"/g, "&quot;")]);
    });
    if (opts && opts.fid && M.head.FID) {
      var fi = t.indexOf('FID="' + M.head.FID + '"');
      if (fi >= 0) P.push([fi + 5, fi + 5 + M.head.FID.length, opts.fid]);
    }
    var bodyEnd = M.crcAt >= 0 ? M.crcAt : t.length;
    P = P.filter(function (r) {
      return r[0] < bodyEnd;
    });
    // ordem: posição; inserções (a == b) depois das trocas no mesmo ponto
    P.sort(function (x, y) {
      return x[0] - y[0] || x[1] - x[0] - (y[1] - y[0]);
    });
    var out = [],
      cur = 0;
    P.forEach(function (r) {
      if (r[0] < cur) return; // sobreposto (linha apagada que tinha valor editado): vale o apagar
      out.push(t.slice(cur, r[0]), r[2]);
      cur = r[1];
    });
    out.push(t.slice(cur, bodyEnd));
    var body = out.join("");
    if (!opts || !opts.sha256) return { text: body };
    var crc = opts.sha256(opts.latin1(body));
    return { text: body + "<!--CRC=0x" + crc + "-->", crc: crc };
  }

  // ---------------------------------------------------------------- conferência de valor pela base MML (aba 16)
  // p = parâmetro da base ({t, r, l, e, f}); devolve "" (ok) ou o motivo
  function checkVal(v, p) {
    if (!p) return "";
    var s = String(v);
    if (p.t === "enum" || p.t === "fieldarray") return /^\d+$/.test(s) ? "" : "valor numérico esperado";
    if (p.t === "string" || p.t === "kstring" || p.t === "password") {
      if (p.l && (s.length < p.l[0] || s.length > p.l[1])) return "tamanho " + p.l[0] + "–" + p.l[1];
      return "";
    }
    if (p.t === "IPv4") return /^(\d{1,3})(\.\d{1,3}){3}$/.test(s) ? "" : "IPv4 inválido";
    if (p.r && p.r.length) {
      if (!/^-?\d+(\.\d+)?$/.test(s)) return "número esperado";
      var n = Number(s);
      var ok = p.r.some(function (r) {
        return n >= r[0] && n <= r[1];
      });
      return ok
        ? ""
        : "fora da faixa " +
            p.r
              .map(function (r) {
                return r[0] + "~" + r[1];
              })
              .join(", ");
    }
    return "";
  }

  var api = {
    parse: parse,
    attrs: attrs,
    listTxt: listTxt,
    listXml: listXml,
    build: build,
    dec: dec,
    enc: enc,
    bitNames: bitNames,
    bitsTxt: bitsTxt,
    bitsParse: bitsParse,
    checkVal: checkVal
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SITE_EDIT_CORE = api;
})(typeof window !== "undefined" ? window : this);
