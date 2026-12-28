/* Aba 17 · Edição de site — editor do XML de configuração do site (CFGDATA.XML do MAE) no arranjo do Planned Area
   Portal do MAE: à esquerda os sites trabalhados (últimos 20, guardados no navegador) e, embaixo, Object Group (árvore
   de MOs) e Pesquisa (por atributo / por objeto); à direita as MOs abertas em abas, cada uma numa grade editável
   (ordenar, filtrar, colar do Excel/Notepad++ respeitando as linhas, copiar) e, embaixo, as MOs ligadas à linha
   escolhida (mesma chave, ex.: LocalCellId). Não tem "Save": cada mudança fica gravada na hora; ↶/Ctrl+Z desfaz.
   ⬇ Gerar XML aplica as mudanças no texto original (o resto sai igual) e recalcula o CRC (SHA-256, como a aba 14).
   Nomes e descrições de MO/parâmetro vêm da base MML da aba 16 (data/mml). Núcleo: js/site_edit_core.js.
   Exporta window.SITE_EDIT. */
(function () {
  "use strict";
  var $ = function (id) {
    return document.getElementById(id);
  };
  var pane = $("pane-ed");
  if (!pane) return;
  var X = window.SITE_EDIT_CORE,
    CV = window.SRANCONV;
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  // Glossário do estado:
  //   S.id registro do site aberto no IndexedDB · S.file nome do arquivo · S.M modelo do XML (núcleo)
  //   S.ed mudanças { vals:{ posição do valor: {v,ve,cs,ce,cm} }, del:{ início da instância: 1 }, add:[{id,ci,tpl,vals,cm}] }
  //   S.undo / S.redo pilhas de passos [{ch:[{k, a, b}]}] (k = "o:<pos>" valor original, "a:<id>:<attr>" linha nova, "d:<pos>" apagar,
  //   "n:<id>" linha nova inteira) · S.tabs MOs abertas (índice da classe) · S.cur MO na tela
  //   S.ed.lists listas trocadas inteiras { início do <X>: {n, e, els} } (SECTOREQMANTENNA…) · S.bot aba de baixo por MO ("L:<lista>" ou "rel")
  //   S.siteName nome do site = NE › NENAME (Network Element Name) quando o item do histórico foi criado/separado
  //   S.cl vínculo do site aberto com a nuvem {cid: id na nuvem, x: hash do XML original, at: versão lida/gravada, by, own, dirty: falta subir, mine: última versão gravada daqui}
  //   G = grade de cima (MO), R = grade de baixo (lista da linha escolhida, como no MAE, ou outras MOs com a mesma chave) · AC cache de atributos por instância · CI cache por classe (colunas, enums)
  //   DB base MML (data/mml) por seção: { NODE:{CLASSE:{d,g,p:{nome minúsculo: parâmetro}}}, eNodeBFunction:{…} }
  var S = { id: null, file: "", M: null, ed: null, undo: [], redo: [], tabs: [], cur: -1, relSel: {} },
    AC = new WeakMap(),
    CI = {},
    DB = null,
    DBP = null;
  var SEC_BASE = {
    NODE: ["comm"],
    eNodeBFunction: ["enodeb", "comm"],
    NodeBFunction: ["nodeb", "comm"],
    gNodeBFunction: ["gnodeb", "comm"]
  };
  var SEC_NAME = { NODE: "BBU / comum (NODE)", eNodeBFunction: "eNodeB · LTE", gNodeBFunction: "gNodeB · NR", NodeBFunction: "NodeB · 3G" };
  var MAX_SITES = 20,
    ROW_H = 26;

  // ---------------------------------------------------------------- IndexedDB: últimos 20 sites (XML + mudanças)
  var idb = null;
  function dbOpen() {
    if (idb) return Promise.resolve(idb);
    return new Promise(function (ok, ko) {
      var r = indexedDB.open("baselineHuawei.siteEdit", 1);
      r.onupgradeneeded = function () {
        var d = r.result;
        if (!d.objectStoreNames.contains("sites")) d.createObjectStore("sites", { keyPath: "id" });
        if (!d.objectStoreNames.contains("xml")) d.createObjectStore("xml", { keyPath: "id" });
      };
      r.onsuccess = function () {
        idb = r.result;
        ok(idb);
      };
      r.onerror = function () {
        ko(r.error);
      };
    });
  }
  function dbDo(store, mode, fn) {
    return dbOpen().then(function (d) {
      return new Promise(function (ok, ko) {
        var tx = d.transaction(store, mode),
          st = tx.objectStore(store),
          out = fn(st);
        tx.oncomplete = function () {
          ok(out && out.result !== undefined ? out.result : out);
        };
        tx.onerror = function () {
          ko(tx.error);
        };
      });
    });
  }
  function dbAll() {
    return dbDo("sites", "readonly", function (st) {
      return st.getAll();
    }).then(function (a) {
      return (a || []).sort(function (x, y) {
        return y.updated - x.updated;
      });
    });
  }
  // grava o resumo + mudanças do site aberto (chamado a cada mudança, com atraso curto)
  var saveT = 0;
  function saveSoon() {
    clearTimeout(saveT);
    saveT = setTimeout(saveNow, 350);
    paintStatus("gravando…");
  }
  function saveNow() {
    if (!S.id) return;
    var rec = {
      id: S.id,
      site: neName(),
      file: S.file,
      ver: S.M.head.neversion || "",
      size: S.M.text.length,
      created: S.created,
      updated: Date.now(),
      ed: S.ed,
      nch: countChanges(),
      cl: clTouch(S.cl)
    };
    S.cl = rec.cl;
    clSoon();
    dbDo("sites", "readwrite", function (st) {
      st.put(rec);
    })
      .then(function () {
        paintStatus("gravado " + new Date().toLocaleTimeString("pt-BR"));
        renderSites();
      })
      .catch(function (e) {
        paintStatus("✖ não gravou no navegador: " + e.message);
      });
  }
  // guarda um XML novo e apaga os mais antigos além dos 20
  function dbAddSite(rec, text) {
    return dbDo("xml", "readwrite", function (st) {
      st.put({ id: rec.id, text: text });
    })
      .then(function () {
        return dbDo("sites", "readwrite", function (st) {
          st.put(rec);
        });
      })
      .then(dbAll)
      .then(function (all) {
        // o que ainda não subiu para a nuvem nunca é apagado daqui
        var old = all.slice(MAX_SITES).filter(function (o) {
          return !window.TB_CF || (o.cl && o.cl.at && !o.cl.dirty);
        });
        return Promise.all(
          old.map(function (o) {
            return dbDel(o.id);
          })
        );
      });
  }
  function dbDel(id) {
    return dbDo("sites", "readwrite", function (st) {
      st.delete(id);
    }).then(function () {
      return dbDo("xml", "readwrite", function (st) {
        st.delete(id);
      });
    });
  }

  // ---------------------------------------------------------------- base MML (aba 16): nomes, descrições, enums, faixas
  function loadBase() {
    if (DBP) return DBP;
    var parts = ["comm", "enodeb", "nodeb", "gnodeb"],
      raw = {};
    DBP = Promise.all(
      parts.map(function (p) {
        return fetch("data/mml/" + p + "/index.json?v=20261222a")
          .then(function (r) {
            return r.ok ? r.json() : null;
          })
          .then(function (j) {
            raw[p] = j;
          })
          .catch(function () {
            raw[p] = null;
          });
      })
    ).then(function () {
      DB = {};
      parts.forEach(function (p) {
        var j = raw[p],
          by = (DB[p] = {});
        if (!j) return;
        // ADD (mais completo) > SET > MOD > LST: junta os parâmetros por nome
        var pri = { ADD: 1, SET: 2, MOD: 3, LST: 4, DSP: 5 };
        j.cmds.forEach(function (c) {
          var m = /^(ADD|SET|MOD|LST|DSP) (\S+)$/.exec(c.n);
          if (!m) return;
          var k = m[2],
            o = by[k] || (by[k] = { d: "", g: "", p: {}, pr: 9 });
          if (m[1] === "ADD") o.add = true; // MO criada por ADD (as sem ADD nascem sozinhas com o objeto pai)
          if (pri[m[1]] < o.pr) {
            o.pr = pri[m[1]];
            o.d = String(c.d || "").replace(/^(Add|Set|Modify|List|Display)\s+/i, "");
            o.g = c.g || o.g;
            o.h = c.h;
            o.src = p;
          }
          (c.p || []).forEach(function (q) {
            var nk = String(q.n).toLowerCase(),
              o0 = o.p[nk];
            if (!o0) o.p[nk] = q;
            else if (o0.t === "enum" && q.t === "enum" && o0.e && q.e) o.p[nk] = enumMerge(o0, q);
          });
        });
      });
      Object.keys(CI).forEach(function (k) {
        delete CI[k];
      });
      return DB;
    });
    return DBP;
  }
  // junta as opções do mesmo enum vindas de comandos diferentes (ADD/MOD/LST trazem subconjuntos), pelo número do MAE
  function enumMerge(a, b) {
    var seen = {},
      e = [],
      ev = [];
    [a, b].forEach(function (p) {
      p.e.forEach(function (x, i) {
        var v = p.ev ? p.ev[i] : i;
        if (seen[v]) return;
        seen[v] = 1;
        e.push(x);
        ev.push(v);
      });
    });
    var out = {};
    Object.keys(a).forEach(function (k) {
      out[k] = a[k];
    });
    out.e = e;
    out.ev = ev;
    return out;
  }
  // MO na base MML conforme a seção do XML
  function baseMo(ci) {
    var C = S.M.cls[ci],
      sec = S.M.secs[C.sec].type,
      list = SEC_BASE[sec] || ["comm"];
    if (!DB) return null;
    for (var i = 0; i < list.length; i++) {
      var o = DB[list[i]] && DB[list[i]][C.name.toUpperCase()];
      if (o) return o;
    }
    return null;
  }

  // ---------------------------------------------------------------- atributos e colunas por MO
  function at(inst) {
    var a = AC.get(inst);
    if (!a) {
      var arr = X.attrs(S.M, inst),
        map = {};
      arr.forEach(function (x) {
        map[x.n] = x;
      });
      a = { arr: arr, map: map };
      AC.set(inst, a);
    }
    return a;
  }
  function liveInsts(C) {
    return C.insts.filter(function (x) {
      return !x.empty;
    });
  }
  // colunas da MO: nomes da 1ª instância + rótulos/enums da base + rótulos vistos nos comentários do XML
  function clsInfo(ci) {
    if (CI[ci]) return CI[ci];
    var C = S.M.cls[ci],
      L = liveInsts(C),
      bm = baseMo(ci),
      cols = [],
      seen = {};
    L.slice(0, 3).forEach(function (inst) {
      at(inst).arr.forEach(function (a) {
        if (seen[a.n]) return;
        seen[a.n] = 1;
        cols.push({ n: a.n, list: !!a.list });
      });
    });
    cols.forEach(function (c) {
      colInit(c, bm && bm.p[c.n.toLowerCase()]);
      if (c.list) c.kind = "list";
    });
    // aprende rótulos dos comentários (até 400 instâncias)
    L.slice(0, 400).forEach(function (inst) {
      at(inst).arr.forEach(function (a) {
        if (!a.c || a.list) return;
        var col = cols.filter(function (c) {
          return c.n === a.n;
        })[0];
        if (!col) return;
        colLearn(col, a.v, a.c);
      });
    });
    cols.forEach(colDone);
    var info = { cols: cols, bm: bm, name: C.name, disp: bm && bm.d ? bm.d : C.name, key: cols[0] ? cols[0].n : "" };
    CI[ci] = info;
    return info;
  }
  // coluna: tipo, descrição, enums e bits pela base MML (p = parâmetro da base ou null)
  function colInit(c, p) {
    c.p = p || null;
    c.d = c.d || (p && p.d) || c.n;
    c.kind = p ? (p.t === "enum" ? "enum" : p.t === "fieldarray" ? "bits" : p.t || "num") : "";
    c.lab = {};
    c.labC = {}; // valor → rótulo visto nos comentários do XML (vale mais que a base)
    c.bits = null;
    if (p && p.f) {
      // nº do bit = posição na lista ou o "fv" da base (quando a numeração pula)
      c.bits = [];
      p.f.forEach(function (f, i) {
        c.bits[p.fv ? p.fv[i] : i] = f[0];
      });
      for (var b = 0; b < c.bits.length; b++) if (c.bits[b] === undefined) c.bits[b] = "BIT" + b;
    }
  }
  // número gravado no XML para a opção i do enum da base (posição ou o "ev" da base)
  function enumNum(p, i) {
    return String(p.ev ? p.ev[i] : i);
  }
  // aprende com o comentário do valor no XML: "A:On;B:Off" = bits; outro texto = rótulo do enum
  function colLearn(col, v, cmt) {
    if (!cmt) return;
    if (/:(On|Off)\b/.test(cmt)) {
      col.kind = "bits";
      if (!col.bitsC) col.bitsC = X.bitNames(cmt);
    } else if (col.kind !== "list") {
      if (!col.kind || col.kind === "num") col.kind = "enum";
      col.labC[v] = cmt;
    }
  }
  // fecha a coluna: opções do enum pela base MML (número real do MAE = "ev" da base, ou a posição). Se algum rótulo visto
  // no XML não bate com a base, a base não serve para este parâmetro: só valem os rótulos vistos no XML (c.pos = false).
  function colDone(c) {
    if (c.kind === "bits") c.bits = c.bitsC || c.bits || [];
    var e = c.p && c.p.t === "enum" && c.p.e ? c.p.e : null,
      byNum = {};
    if (e)
      e.forEach(function (x, i) {
        byNum[enumNum(c.p, i)] = x;
      });
    c.pos = !!e;
    if (e)
      Object.keys(c.labC).forEach(function (v) {
        var x = byNum[v];
        if (!x || (x[0] !== c.labC[v] && x[1] !== c.labC[v])) c.pos = false;
      });
    c.lab = {};
    if (c.pos)
      Object.keys(byNum).forEach(function (v) {
        c.lab[v] = byNum[v][1] || byNum[v][0];
      });
    Object.keys(c.labC).forEach(function (v) {
      c.lab[v] = c.labC[v];
    });
  }
  // colunas de um atributo lista (ex.: SECTOREQMANTENNA → CN, SRN, SN, ANTN, ANTTYPE, TXBKPMODE), com a base do ADD da MO
  // (ANT1CN, ANTTYPE1… → nome sem o número da antena)
  function listCols(ci, name) {
    var info = clsInfo(ci);
    info.lc = info.lc || {};
    if (info.lc[name]) return info.lc[name];
    var cols = [],
      seen = {},
      L = liveInsts(S.M.cls[ci]).slice(0, 400),
      ps = info.bm
        ? Object.keys(info.bm.p).map(function (k) {
            return info.bm.p[k];
          })
        : [];
    function norm(x) {
      return String(x).toUpperCase().replace(/\d+/g, "");
    }
    function baseOf(f) {
      var nf = norm(f),
        hit = ps.filter(function (q) {
          return norm(q.n) === nf;
        });
      if (!hit.length)
        hit = ps.filter(function (q) {
          return norm(q.n).slice(-nf.length) === nf;
        });
      hit.sort(function (a, b) {
        return (/1/.test(b.n) ? 1 : 0) - (/1/.test(a.n) ? 1 : 0);
      });
      return hit[0] || null;
    }
    L.forEach(function (inst) {
      var a = at(inst).map[name];
      if (!a || !a.list) return;
      a.list.forEach(function (it) {
        it.forEach(function (f) {
          var col = seen[f.n];
          if (!col) {
            var p = baseOf(f.n);
            col = seen[f.n] = {
              n: f.n,
              d: p
                ? String(p.d)
                    .replace(/\s*of Antenna \d+/i, "")
                    .replace(/Antenna \d+\s*/i, "Antenna ")
                    .trim()
                : ""
            };
            colInit(col, p);
            cols.push(col);
          }
          colLearn(col, f.v, f.c);
        });
      });
    });
    cols.forEach(colDone);
    info.lc[name] = cols;
    return cols;
  }
  function moLabel(ci) {
    var C = S.M.cls[ci],
      bm = baseMo(ci);
    return bm && bm.d && bm.d.toUpperCase().replace(/\s+/g, "") !== C.name.toUpperCase() ? bm.d + " (" + C.name + ")" : C.name;
  }

  // ---------------------------------------------------------------- linhas (instâncias lidas + novas)
  // linha = { o: instância original | null, a: linha nova | null }
  function rowsOf(ci) {
    var C = S.M.cls[ci],
      out = liveInsts(C).map(function (inst) {
        return { o: inst, a: null };
      });
    S.ed.add.forEach(function (A) {
      if (A.ci === ci) out.push({ o: null, a: A });
    });
    return out;
  }
  function rowKey(r) {
    return r.o ? "o" + r.o.s : "a" + r.a.id;
  }
  function isDel(r) {
    return r.o && S.ed.del[r.o.s];
  }
  // valor cru (como no XML) de uma célula
  function rawOf(r, col) {
    if (r.o) {
      var a = at(r.o).map[col];
      if (!a) return "";
      if (a.list) {
        var Lx = S.ed.lists[a.s];
        return X.listTxt(Lx ? { list: Lx.els } : a);
      }
      var e = S.ed.vals[a.vs];
      return e ? e.v : a.v;
    }
    if (r.a.link && col === r.a.lk) {
      var P = addById(r.a.link); // MO automática da Cell nova: a chave segue a da Cell
      return P ? rawOf({ a: P }, col) : "";
    }
    if (Object.prototype.hasOwnProperty.call(r.a.vals, col)) {
      var nv = r.a.vals[col];
      return Array.isArray(nv) ? X.listTxt({ list: nv }) : nv;
    }
    var tp = tplInst(r.a),
      b = tp && at(tp).map[col];
    return b ? (b.list ? X.listTxt(b) : b.v) : "";
  }
  function changed(r, col) {
    if (r.a) return Object.prototype.hasOwnProperty.call(r.a.vals, col);
    var a = at(r.o).map[col];
    return !!(a && (a.list ? S.ed.lists[a.s] : S.ed.vals[a.vs]));
  }
  function tplInst(A) {
    var C = S.M.cls[A.ci];
    return (
      C.insts.filter(function (x) {
        return x.s === A.tpl;
      })[0] || null
    );
  }
  // texto mostrado: rótulo do enum, bits ligados, lista resumida
  function shown(col, raw) {
    if (col.kind === "enum") return col.lab[raw] !== undefined ? col.lab[raw] : raw;
    if (col.kind === "bits") {
      var n = Number(raw) || 0,
        on = (col.bits || []).filter(function (b, i) {
          return Math.floor(n / Math.pow(2, i)) % 2;
        });
      return on.length ? on.join(", ") : "—";
    }
    return raw;
  }
  // comentário novo do valor (o MAE grava o rótulo do enum ou a lista dos bits); undefined = não mexe
  function cmtFor(col, raw, hadCmt) {
    if (!hadCmt) return undefined;
    if (col.kind === "enum") return col.lab[raw] !== undefined ? col.lab[raw] : "";
    if (col.kind === "bits") return " " + X.bitsTxt(raw, col.bits || []) + " ";
    return undefined;
  }
  // texto digitado/colado → valor cru (enum por rótulo ou nome MML; bits por nomes; senão o texto)
  function parseIn(col, txt, cur) {
    var s = String(txt).trim();
    if (col.kind === "enum") {
      if (/^\d+$/.test(s)) return s;
      var low = s.toLowerCase(),
        hit = null;
      Object.keys(col.lab).forEach(function (v) {
        if (String(col.lab[v]).toLowerCase() === low) hit = v;
      });
      if (hit === null && col.p && col.p.e)
        col.p.e.forEach(function (e, i) {
          if (String(e[0]).toLowerCase() === low) hit = enumNum(col.p, i);
        });
      return hit;
    }
    if (col.kind === "bits") return X.bitsParse(s, col.bits || [], cur);
    return s;
  }

  // coluna numérica = tem faixa na base MML (PCI, EARFCN, TAC…)
  function isNum(c) {
    return !!(c.p && c.p.r && c.p.r.length && ["enum", "fieldarray", "string", "kstring", "password", "IPv4"].indexOf(c.p.t) < 0);
  }
  // número do jeito que o Excel copia ("339", 1.425, 339,00) → 339 / 1425 / 339
  function numTxt(v) {
    var t = String(v)
      .replace(/[\s\u00a0"]/g, "")
      .replace(/[.,]0+$/, function (m) {
        return m.length === 4 && m.charAt(0) === "." ? m : ""; // 1.000 é mil, não 1
      });
    return /^-?\d{1,3}(\.\d{3})+$/.test(t) ? t.replace(/\./g, "") : t;
  }

  // ---------------------------------------------------------------- mudanças com desfazer
  function setCell(r, col, raw, ch) {
    var C = clsInfo(r.o ? clsOfInst(r.o) : r.a.ci),
      cd = C.cols.filter(function (c) {
        return c.n === col;
      })[0];
    if (!cd || cd.kind === "list") return false;
    if (r.o) {
      var a = at(r.o).map[col];
      if (!a || a.list) return false;
      var k = "o:" + a.vs,
        before = S.ed.vals[a.vs] ? JSON.parse(JSON.stringify(S.ed.vals[a.vs])) : undefined,
        after = raw === a.v ? undefined : { v: raw, ve: a.ve, cs: a.cs, ce: a.ce, cm: cmtFor(cd, raw, a.cs >= 0) };
      if (JSON.stringify(before) === JSON.stringify(after)) return false;
      applyK(k, after);
      ch.push({ k: k, b: before, a: after });
    } else {
      var k2 = "a:" + r.a.id + ":" + col,
        b2 = Object.prototype.hasOwnProperty.call(r.a.vals, col) ? { v: r.a.vals[col], cm: r.a.cm[col] } : undefined,
        tp = tplInst(r.a),
        ta = tp && at(tp).map[col],
        a2 = { v: raw, cm: cmtFor(cd, raw, ta && ta.cs >= 0) };
      if (b2 && b2.v === raw) return false;
      applyK(k2, a2);
      ch.push({ k: k2, b: b2, a: a2 });
    }
    return true;
  }
  var instCls = new WeakMap();
  function clsOfInst(inst) {
    var c = instCls.get(inst);
    if (c !== undefined) return c;
    S.M.cls.forEach(function (C) {
      C.insts.forEach(function (x) {
        instCls.set(x, C.i);
      });
    });
    return instCls.get(inst);
  }
  // aplica um valor de mudança pela chave (usado no fazer, desfazer e refazer)
  function applyK(k, v) {
    var p = k.split(":");
    if (p[0] === "o") {
      if (v === undefined) delete S.ed.vals[p[1]];
      else S.ed.vals[p[1]] = v;
    } else if (p[0] === "a") {
      var A = addById(+p[1]);
      if (!A) return;
      if (v === undefined) {
        delete A.vals[p[2]];
        delete A.cm[p[2]];
      } else {
        A.vals[p[2]] = Array.isArray(v.v) ? clone(v.v) : v.v;
        if (v.cm !== undefined) A.cm[p[2]] = v.cm;
        else delete A.cm[p[2]];
      }
    } else if (p[0] === "L") {
      if (v === undefined) delete S.ed.lists[p[1]];
      else S.ed.lists[p[1]] = clone(v);
    } else if (p[0] === "d") {
      if (v) S.ed.del[p[1]] = 1;
      else delete S.ed.del[p[1]];
    } else if (p[0] === "n") {
      S.ed.add = S.ed.add.filter(function (x) {
        return x.id !== +p[1];
      });
      if (v) S.ed.add.push(JSON.parse(JSON.stringify(v)));
    }
  }
  function clone(x) {
    return x === undefined ? undefined : JSON.parse(JSON.stringify(x));
  }
  function addById(id) {
    return (
      S.ed.add.filter(function (x) {
        return x.id === id;
      })[0] || null
    );
  }
  function commit(ch, what) {
    if (!ch.length) return;
    syncNodeName(ch);
    S.undo.push({ ch: ch, what: what });
    if (S.undo.length > 500) S.undo.shift();
    S.redo = [];
    if (checkRename(ch)) what = "";
    after(what);
  }
  function after(what) {
    saveSoon();
    paintTop();
    G.refresh();
    if (botCur() === "rel") R.refresh();
    botShow();
    if (what) flash(what);
  }
  function undo() {
    var u = S.undo.pop();
    if (!u) return flash("Nada para desfazer.");
    u.ch
      .slice()
      .reverse()
      .forEach(function (c) {
        applyK(c.k, c.b);
      });
    S.redo.push(u);
    after("↶ desfeito: " + (u.what || "mudança") + " · " + S.undo.length + " passo(s) para trás");
  }
  function redo() {
    var u = S.redo.pop();
    if (!u) return flash("Nada para refazer.");
    u.ch.forEach(function (c) {
      applyK(c.k, c.a);
    });
    S.undo.push(u);
    after("↷ refeito: " + (u.what || "mudança"));
  }
  function countChanges(ed) {
    ed = ed || S.ed;
    if (!ed) return 0;
    return (
      Object.keys(ed.vals).length +
      Object.keys(ed.del).length +
      Object.keys(ed.lists || {}).length +
      ed.add.reduce(function (n, A) {
        return n + 1 + Object.keys(A.vals).length;
      }, 0)
    );
  }

  // ---------------------------------------------------------------- nome do site = NE › NENAME (Network Element Name)
  // o histórico controla o site por esse nome; mudou o NENAME → item novo no histórico (o antigo fica como estava antes)
  function neAttr() {
    if (!S.M) return null;
    var C = S.M.cls.filter(function (c) {
      return c.name === "NE" && S.M.secs[c.sec].type === "NODE";
    })[0];
    var inst = C && liveInsts(C)[0];
    return inst && at(inst).map.NENAME ? { inst: inst, a: at(inst).map.NENAME } : null;
  }
  function neName() {
    var x = neAttr();
    return (x && String(rawOf({ o: x.inst }, "NENAME")).trim()) || (S.M ? S.M.site : "");
  }
  // MO NODE (NODENAME): 2º lugar do XML com o nome do elemento de rede
  function nodeAttr() {
    if (!S.M) return null;
    var C = S.M.cls.filter(function (c) {
      return c.name === "NODE" && S.M.secs[c.sec].type === "NODE";
    })[0];
    var inst = C && liveInsts(C)[0];
    return inst && at(inst).map.NODENAME ? { inst: inst, a: at(inst).map.NODENAME } : null;
  }
  // NENAME mudou → NODE.NODENAME vai junto (mesmo passo do desfazer). Se a pessoa mexeu no NODENAME na mesma mudança, vale o dela.
  function syncNodeName(ch) {
    var ne = neAttr(),
      nd = nodeAttr();
    if (!ne || !nd) return false;
    var touched = function (vs) {
      return ch.some(function (c) {
        return c.k === "o:" + vs;
      });
    };
    if (!touched(ne.a.vs) || touched(nd.a.vs)) return false;
    // desfez o nome na mão (voltou ao original): o NODENAME também volta ao original
    var nm = S.ed.vals[ne.a.vs] ? neName() : nd.a.v;
    return setCell({ o: nd.inst }, "NODENAME", nm, ch);
  }
  // nome do XML gerado: sempre com o Network Element Name atual (SR-FLCJJ1_CFGDATA.XML → SR-CE07CW_CFGDATA_editado.XML)
  function outName() {
    var base = S.file.replace(/(\.xml)?$/i, ""),
      nm = neName().replace(/[^\w.-]+/g, "_"),
      x = neAttr(),
      old = x ? String(x.a.v).trim() : "",
      short = old.replace(/^[A-Z0-9]{2}-/i, "");
    if (nm && base.indexOf(nm) < 0) {
      if (old && base.indexOf(old) >= 0) base = base.split(old).join(nm);
      else if (short.length > 3 && base.indexOf(short) >= 0) base = base.split(short).join(nm);
      else base = nm + "_" + base;
    }
    return base + "_editado.XML";
  }
  // cria o item novo (id novo, mesmo XML original, mudanças atuais) e regrava o antigo com oldEd
  function forkSite(oldName, oldEd, newName) {
    clearTimeout(saveT);
    var now = Date.now(),
      oldRec = {
        id: S.id,
        site: oldName,
        file: S.file,
        ver: S.M.head.neversion || "",
        size: S.M.text.length,
        created: S.created,
        updated: now - 1,
        ed: oldEd,
        nch: countChanges(oldEd),
        cl: clTouch(S.cl)
      };
    S.cl = { x: S.cl && S.cl.x, dirty: true }; // o nome novo vira outro site na nuvem, com o mesmo XML original
    S.id = newName + "|" + now;
    S.created = now;
    S.siteName = newName;
    var newRec = {
      id: S.id,
      site: newName,
      file: S.file,
      ver: oldRec.ver,
      size: oldRec.size,
      created: now,
      updated: now,
      ed: S.ed,
      nch: countChanges(),
      cl: S.cl
    };
    clSoon();
    return dbDo("sites", "readwrite", function (st) {
      st.put(oldRec);
    })
      .then(function () {
        return dbAddSite(newRec, S.M.text);
      })
      .then(function () {
        renderSites();
        paintTop();
        flash(
          "Network Element Name mudou: " + oldName + " → " + newName + " · item novo no histórico (o " + oldName + " ficou como estava)."
        );
      })
      .catch(function (e) {
        flash("✖ não gravou o item novo: " + e.message);
      });
  }
  // depois de uma mudança: o NENAME mudou? (oldEd = estado antes da mudança)
  function checkRename(ch) {
    var nm = neName();
    if (!S.siteName || !nm || nm === S.siteName) return false;
    var cur = S.ed,
      old = S.siteName;
    S.ed = clone(cur);
    for (var i = ch.length - 1; i >= 0; i--) applyK(ch[i].k, ch[i].b);
    var oldEd = S.ed;
    S.ed = cur;
    forkSite(old, oldEd, nm);
    return true;
  }

  // ---------------------------------------------------------------- tela
  pane.innerHTML =
    '<div class="se-app" id="seApp">' +
    '<div class="se-top"><div class="se-tt"><b>Edição de site</b><span id="seFile" class="muted">nenhum XML aberto — arraste o CFGDATA.XML (ou o .XML.gz / pacote BKPFileOf…tar.gz) aqui ou clique em Abrir</span></div>' +
    '<div class="se-act"><button class="ghost sm" type="button" id="seOpen" title="Abrir o XML de configuração do site: CFGDATA.XML, CFGDATA.XML.gz ou o pacote de backup BKPFileOf…tar.gz (o XML é tirado de dentro)">📂 Abrir XML…</button><input type="file" id="seFileIn" accept=".xml,.XML,.gz,.tgz,.tar,.zip" hidden>' +
    '<button class="ghost sm" type="button" id="seUndo" title="Desfazer a última mudança (Ctrl+Z)">↶ Desfazer</button><button class="ghost sm" type="button" id="seRedo" title="Refazer (Ctrl+Y)">↷ Refazer</button>' +
    '<button class="ghost sm" type="button" id="seCheck" title="Confere o XML novo: CRC, XML bem formado, faixas/enums da base MML, chave repetida nas linhas novas">✓ Conferir</button>' +
    '<label class="se-chk" title="Grava um FID novo no cabeçalho (como a aba 14). Desmarcado: mantém o FID do arquivo"><input type="checkbox" id="seFid" checked> FID novo</label>' +
    '<button class="primary sm" type="button" id="seGen" title="Gera o XML com as mudanças e o CRC (SHA-256) recalculado">⬇ Gerar XML</button>' +
    '<span id="seStat" class="muted u-fs-12"></span></div></div>' +
    '<div class="se-body"><div class="se-left" id="seLeft">' +
    '<div class="se-box se-sites"><div class="se-bh">' +
    (window.TB_CF ? "Sites da equipe" : "Sites (últimos " + MAX_SITES + ")") +
    '</div><div class="se-gsync se-ssync" id="seSBar"><span id="seSSync" role="status"></span><button class="ghost sm" type="button" id="seSPull" title="Buscar agora os sites e as mudanças dos outros usuários">⟳ Atualizar</button></div><div class="se-sl" id="seSites"></div></div>' +
    '<div class="se-split-h" id="seSplitL" title="Arraste para mudar a altura"></div>' +
    '<div class="se-box se-nav"><div class="se-sub" role="tablist"><span role="tab" data-nav="grp" aria-selected="false">Object Group</span><span role="tab" data-nav="set" aria-selected="false">Grupos</span><span role="tab" data-nav="src" aria-selected="true">Pesquisa</span></div>' +
    '<div class="se-navp" id="seNavGrp" hidden><input type="search" id="seGrpQ" placeholder="Filtrar MO…" spellcheck="false"><label class="se-chk u-fs-12"><input type="checkbox" id="seGrpEmpty"> mostrar MOs sem instância</label><div class="se-tree" id="seTree"></div></div>' +
    '<div class="se-navp" id="seNavSet" hidden><div class="se-gtop"><button class="ghost sm" type="button" id="seGNew">+ Novo grupo</button><button class="ghost sm" type="button" id="seGFrom" title="Cria um grupo com as abas abertas agora, na ordem em que estão">Criar das abas abertas</button></div><div class="se-gsync"><span id="seGSync" role="status"></span><button class="ghost sm" type="button" id="seGPull" title="Buscar agora os grupos dos outros usuários">⟳ Atualizar</button></div><div class="se-list se-gl" id="seGroups"></div></div>' +
    '<div class="se-navp" id="seNavSrc"><div class="se-sq"><select id="seSrcBy" aria-label="Onde pesquisar"><option value="ao">Atributo e objeto</option><option value="a">Por atributo</option><option value="o">Por objeto</option></select><input type="search" id="seSrcQ" placeholder="Ex.: pci, CellName" aria-label="Pesquisar atributo ou objeto" spellcheck="false"></div>' +
    '<div class="se-tw"><table class="se-res" data-tbx="off"><thead><tr><th>Atributo</th><th>Objeto (MO)</th></tr></thead><tbody id="seRes"></tbody></table></div></div></div></div>' +
    '<div class="se-split-v" id="seSplitV" title="Arraste para mudar a largura"></div>' +
    '<div class="se-right"><div class="se-tabs" id="seTabs" role="tablist"></div>' +
    '<div class="se-bar"><button class="ghost sm" type="button" id="seAdd" title="Nova linha copiando a linha selecionada (ou a última)">+ Adicionar</button><button class="danger sm" type="button" id="seDel" title="Apaga as linhas marcadas (as novas somem; as lidas saem do XML)">Apagar</button>' +
    '<button class="ghost sm" type="button" id="seClrF" title="Limpar filtros das colunas">Limpar filtros</button><span class="se-hint">Clique seleciona; clique de novo edita (cursor onde clicou) ou abre a lista. Ctrl+V cola do Excel/Notepad++ linha por linha · Ctrl+C copia · arraste a borda do cabeçalho para a largura.</span><span id="seCnt" class="muted u-fs-12"></span></div>' +
    '<div class="se-grid" id="seGrid" tabindex="0"></div>' +
    '<div class="se-split-h" id="seSplitR" title="Arraste para mudar a altura"></div>' +
    '<div class="se-rel"><div class="se-tabs se-btabs" id="seBTabs" role="tablist"></div>' +
    '<div class="se-bar"><span id="seBBtns" class="se-bb"><button class="ghost sm" type="button" id="seAdd2" title="Novo elemento copiando o selecionado (ou o último)">+ Adicionar</button><button class="danger sm" type="button" id="seDel2" title="Apaga os elementos marcados (ou o da célula ativa)">Apagar</button></span>' +
    '<select id="seRelSel" title="Outra MO da mesma seção com a mesma chave"></select><span class="muted u-fs-12" id="seRelKey"></span><span id="seCnt2" class="muted u-fs-12"></span></div>' +
    '<div class="se-grid se-grid2" id="seGrid2" tabindex="0"></div></div>' +
    '</div></div><div class="se-drop" id="seDrop" hidden>Solte aqui o XML do site (ou o .gz / pacote BKPFileOf…tar.gz)</div><div class="se-flash" id="seFlash"></div></div>';

  var css = [
    "#pane-ed .se-app{display:flex;flex-direction:column;gap:6px;min-height:520px;position:relative}",
    "#pane-ed .se-top{display:flex;align-items:center;gap:10px;flex-wrap:wrap;justify-content:space-between}",
    "#pane-ed .se-tt{display:flex;flex-direction:column;gap:1px;min-width:0}",
    "#pane-ed .se-tt b{font-size:15px}",
    "#pane-ed .se-tt span{font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:60vw}",
    "#pane-ed .se-act{display:flex;align-items:center;gap:6px;flex-wrap:wrap}",
    "#pane-ed .se-chk{display:inline-flex;align-items:center;gap:5px;font-size:12.5px;color:var(--c-muted);cursor:pointer}",
    "#pane-ed .se-body{display:flex;flex:1;min-height:0;border:1px solid var(--c-border);border-radius:8px;background:var(--c-surface);overflow:hidden}",
    "#pane-ed .se-left{width:360px;min-width:240px;display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--c-border)}",
    "#pane-ed .se-box{display:flex;flex-direction:column;min-height:0}",
    "#pane-ed .se-sites{height:34%;min-height:90px}",
    "#pane-ed .se-nav{flex:1}",
    "#pane-ed .se-bh{font:700 12px var(--font);text-transform:uppercase;letter-spacing:.05em;color:var(--c-muted);padding:8px 10px 6px;border-bottom:1px solid var(--c-line2)}",
    "#pane-ed .se-sl{overflow:auto;flex:1}",
    /* tela estreita: navegação em cima, grade embaixo, cada tabela rolando dentro da própria caixa */
    "@media (max-width:820px){#pane-ed .se-app{height:auto!important}#pane-ed .se-body{flex-direction:column;flex-wrap:nowrap}#pane-ed .se-left{width:auto!important;border-right:0}#pane-ed .se-split-v{display:none}#pane-ed .se-sites{height:150px}#pane-ed .se-nav{height:320px;flex:none}#pane-ed .se-right{width:100%;flex:none}#pane-ed .se-box,#pane-ed .se-navp,#pane-ed .se-rel,#pane-ed .se-right{flex-wrap:nowrap}#pane-ed .se-grid{flex:none;height:340px}#pane-ed .se-rel{height:auto!important}#pane-ed .se-grid2{height:240px}#pane-ed table.sg{display:table;max-width:none;overflow:visible}#pane-ed .se-top{flex:none}}",
    "#pane-ed .se-site{display:grid;grid-template-columns:1fr auto;gap:2px 8px;padding:6px 10px;border-bottom:1px solid var(--c-line2);cursor:pointer;font-size:12.5px}",
    "#pane-ed .se-site:hover{background:var(--c-alt)}",
    "#pane-ed .se-site.on{background:var(--c-info-bg);box-shadow:inset 3px 0 0 var(--c-accent)}",
    "#pane-ed .se-site b{font-family:var(--mono)}",
    "#pane-ed .se-ssync{padding:5px 10px;border-bottom:1px solid var(--c-line2)}#pane-ed .se-ssync[hidden]{display:none}#pane-ed .se-site .nv{color:var(--c-warn);font-weight:600}",
    "#pane-ed .se-site small{color:var(--c-muted)}",
    "#pane-ed .se-site .x{grid-row:1/3;grid-column:2;align-self:center;color:var(--c-faint);padding:2px 6px;border-radius:4px}",
    "#pane-ed .se-site .x:hover{background:var(--c-danger);color:#fff}",
    "#pane-ed .se-split-h{height:6px;cursor:row-resize;background:var(--c-alt);border-top:1px solid var(--c-line2);border-bottom:1px solid var(--c-line2);flex:none}",
    "#pane-ed .se-split-v{width:6px;cursor:col-resize;background:var(--c-alt);flex:none}",
    "#pane-ed .se-sub{display:flex;gap:4px;padding:8px 8px 0;border-bottom:3px solid var(--c-accent)}",
    "#pane-ed .se-sub [role=tab],#pane-ed .se-tabs [role=tab]{font:700 12px var(--font);text-transform:uppercase;letter-spacing:.05em;background:var(--c-ghost);border:1px solid var(--c-ghost-h);border-bottom:0;border-radius:8px 8px 0 0;padding:7px 12px;cursor:pointer;color:#3d4656;user-select:none;white-space:nowrap}",
    "#pane-ed .se-sub [role=tab][aria-selected=true],#pane-ed .se-tabs [role=tab][aria-selected=true]{background:var(--c-accent);border-color:var(--c-accent);color:#fff}",
    "#pane-ed .se-navp{display:flex;flex-direction:column;gap:6px;padding:8px;min-height:0;flex:1}",
    "#pane-ed .se-navp[hidden]{display:none}",
    /* grupos de abas */
    "#pane-ed .se-gtop{display:flex;gap:6px;flex-wrap:wrap}",
    "#pane-ed .se-gsync{display:flex;align-items:center;gap:6px;font-size:12px;color:var(--c-muted)}#pane-ed .se-gsync span{flex:1}#pane-ed .se-gsync .bad{color:var(--c-danger)}",
    "#pane-ed .se-gl{flex:1;min-height:0;overflow:auto;border:1px solid var(--c-border);border-radius:6px}",
    "#pane-ed .se-g{border-bottom:1px solid var(--c-border)}",
    "#pane-ed .se-gh{display:flex;align-items:center;gap:6px;padding:7px 8px}#pane-ed .se-g.on .se-gh{background:var(--c-info-bg);box-shadow:inset 3px 0 0 var(--c-accent)}",
    "#pane-ed .se-gn{flex:1;min-width:0;border:0;background:none;padding:2px 4px;text-align:left;font:600 13px var(--font);color:var(--c-text);cursor:pointer}",
    "#pane-ed .se-gn small{display:block;font:400 11.5px var(--font);color:var(--c-muted)}",
    "#pane-ed .se-gh input{flex:1;min-width:0}",
    "#pane-ed .se-gb{padding:6px 8px 10px}#pane-ed .se-gact{display:flex;gap:6px;flex-wrap:wrap;margin-bottom:6px}",
    "#pane-ed .se-gm{display:flex;align-items:center;gap:6px;padding:3px 4px;border-radius:5px;font-size:12.5px;cursor:pointer;touch-action:none}",
    "#pane-ed .se-gm:hover{background:var(--c-ghost)}#pane-ed .se-gm.cur{background:var(--c-danger-bg);color:var(--c-accent2);font-weight:600}#pane-ed .se-gm.off{color:var(--c-muted);cursor:default}",
    "#pane-ed .se-gm .h{cursor:grab;color:var(--c-faint)}#pane-ed .se-gm .i{width:20px;text-align:right;color:var(--c-muted);font-variant-numeric:tabular-nums}",
    "#pane-ed .se-gm .t{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#pane-ed .se-gm .t small{color:var(--c-muted);font-weight:400}",
    "#pane-ed .se-gm .k{border:0;background:none;padding:2px 5px;min-height:0;color:var(--c-muted);cursor:pointer;border-radius:4px}#pane-ed .se-gm .k:hover{background:var(--c-ghost-h);color:var(--c-text)}",
    "#pane-ed .se-gadd{margin-top:8px;display:grid;gap:4px}#pane-ed .se-gadd .r{display:block;width:100%;text-align:left;border:0;background:none;padding:4px 8px;font:12.5px var(--font);color:var(--c-link);cursor:pointer;border-radius:5px}#pane-ed .se-gadd .r:hover{background:var(--c-ghost)}",
    /* item sendo arrastado (aba do editor ou MO do grupo) */
    "#pane-ed .mvg{opacity:.55;outline:2px dashed var(--c-accent);outline-offset:-2px}#pane-ed.mving,#pane-ed.mving *{cursor:grabbing!important;user-select:none}",
    "#pane-ed .se-tabs#seTabs [role=tab]{touch-action:none;flex:none}",
    "#pane-ed input[type=search],#pane-ed select{padding:6px 8px;border:1px solid var(--c-border);border-radius:6px;font:13px var(--font);background:var(--c-surface);color:var(--c-text);min-width:0}",
    "#pane-ed input[type=search]:focus,#pane-ed select:focus{outline:none;border-color:var(--c-accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--c-accent) 15%,transparent)}",
    "#pane-ed .se-sq{display:grid;grid-template-columns:minmax(0,150px) minmax(0,1fr);gap:6px}",
    "#pane-ed .se-tw{overflow:auto;flex:1;border:1px solid var(--c-line2);border-radius:6px}",
    "#pane-ed .se-res{width:100%;border-collapse:collapse;font:12.5px var(--font);table-layout:fixed}",
    "#pane-ed .se-res td,#pane-ed .se-res th{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    "#pane-ed .se-res th{position:sticky;top:0;background:var(--c-alt);text-align:left;padding:6px 8px;color:var(--c-muted);font-weight:600;border-bottom:1px solid var(--c-border)}",
    "#pane-ed .se-res td{padding:4px 8px;border-bottom:1px solid var(--c-line2);cursor:pointer}",
    "#pane-ed .se-res tr:hover td{background:var(--c-info-bg)}",
    "#pane-ed .se-res td small{color:var(--c-muted);font-family:var(--mono)}",
    "#pane-ed .se-tree{overflow:auto;flex:1;font-size:12.5px;border:1px solid var(--c-line2);border-radius:6px;padding:4px 0}",
    "#pane-ed .se-tree details{padding-left:12px}",
    "#pane-ed .se-tree summary{cursor:pointer;padding:3px 4px;font-weight:600;color:var(--c-text2)}",
    "#pane-ed .se-tree .mo{display:flex;justify-content:space-between;gap:6px;padding:3px 6px 3px 18px;cursor:pointer;border-radius:4px}",
    "#pane-ed .se-tree .mo:hover{background:var(--c-info-bg)}",
    "#pane-ed .se-tree .mo.z{color:var(--c-faint)}",
    "#pane-ed .se-tree .mo small{color:var(--c-muted);font-family:var(--mono)}",
    "#pane-ed .se-right{flex:1;display:flex;flex-direction:column;min-width:0;min-height:0}",
    "#pane-ed .se-tabs{display:flex;gap:3px;padding:8px 8px 0;border-bottom:3px solid var(--c-accent);overflow-x:auto;flex:none;min-height:36px}",
    "#pane-ed .se-tabs [role=tab] .x{margin-left:8px;opacity:.65}",
    "#pane-ed .se-tabs [role=tab] .x:hover{opacity:1}",
    "#pane-ed .se-bar{display:flex;align-items:center;gap:6px;padding:6px 8px;flex-wrap:wrap;flex:none}",
    "#pane-ed .se-hint{font-size:11.5px;color:var(--c-muted);flex:1;min-width:200px}",
    "#pane-ed .se-grid{flex:1;overflow:auto;position:relative;min-height:120px;outline:none;border-top:1px solid var(--c-line2)}",
    "#pane-ed .se-rel{height:34%;min-height:90px;display:flex;flex-direction:column}",
    "#pane-ed .se-btabs{padding-top:6px;min-height:32px}",
    "#pane-ed .se-btabs [role=tab]{padding:5px 11px;font-size:11.5px}",
    "#pane-ed .se-rel .se-bar select{max-width:420px}",
    "#pane-ed .se-bb{display:inline-flex;gap:6px}",
    "#pane-ed [hidden].se-bb,#pane-ed .se-rel select[hidden]{display:none}",
    "#pane-ed table.sg td.ls{color:var(--c-link);cursor:pointer}",
    "#pane-ed table.sg th .rz{position:absolute;right:0;top:0;bottom:0;width:7px;cursor:col-resize;z-index:6}",
    "#pane-ed table.sg th .rz:hover{background:color-mix(in srgb,var(--c-accent) 35%,transparent)}",
    "#pane-ed table.sg{border-collapse:separate;border-spacing:0;font-size:12.5px;table-layout:fixed}",
    "#pane-ed table.sg th,#pane-ed table.sg td{border-right:1px solid var(--c-line2);border-bottom:1px solid var(--c-line2);padding:0 6px;height:" +
      (ROW_H - 1) +
      "px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}",
    "#pane-ed table.sg thead th{position:sticky;top:0;z-index:3;background:var(--c-alt);font:600 12.5px var(--font);color:var(--c-text2);text-align:left;cursor:pointer}",
    "#pane-ed table.sg thead tr.f th{top:" + (ROW_H + 8) + "px;padding:2px 3px;cursor:default}",
    "#pane-ed table.sg thead tr.f input{width:100%;box-sizing:border-box;padding:2px 5px;border:1px solid var(--c-border);border-radius:4px;font:12px var(--mono)}",
    "#pane-ed table.sg th small{display:block;font:10.5px var(--mono);color:var(--c-faint);line-height:1}",
    "#pane-ed table.sg thead tr.h th{height:" + (ROW_H + 8) + "px}",
    "#pane-ed table.sg .ck{width:28px;text-align:center;position:sticky;left:0;z-index:2;background:var(--c-surface)}",
    "#pane-ed table.sg thead .ck{z-index:4;background:var(--c-alt)}",
    "#pane-ed table.sg .k1{position:sticky;left:28px;z-index:2;background:var(--c-surface);font-weight:600}",
    "#pane-ed table.sg thead .k1{z-index:4;background:var(--c-alt)}",
    "#pane-ed table.sg td{cursor:cell;font-family:var(--mono);font-size:12px}",
    "#pane-ed table.sg td.ro{color:var(--c-muted);cursor:default}",
    /* linha da célula ativa: destacada inteira (também durante a edição); valor mudado continua amarelo */
    "#pane-ed table.sg tbody tr.cur td{background:var(--c-info-bg);border-bottom-color:var(--c-info);box-shadow:inset 0 1px 0 var(--c-info)}",
    "#pane-ed table.sg tbody tr.cur td.ck{box-shadow:inset 0 1px 0 var(--c-info),inset 4px 0 0 var(--c-accent)}",
    "#pane-ed table.sg td.ch,#pane-ed table.sg tbody tr.cur td.ch{background:var(--c-warnbg)}",
    "#pane-ed table.sg tbody td{user-select:none}#pane-ed table.sg tbody td .ed{user-select:text;outline:none}",
    "#pane-ed table.sg tr.nw td{background:var(--c-okbg)}",
    "#pane-ed table.sg tr.nw td.ch{background:color-mix(in srgb,var(--c-okbg) 50%,var(--c-warnbg))}",
    "#pane-ed table.sg tr.dl td{text-decoration:line-through;color:var(--c-danger);background:var(--c-danger-bg)}",
    "#pane-ed table.sg tr.pk td{box-shadow:inset 0 0 0 9999px color-mix(in srgb,var(--c-info-bg) 55%,transparent)}",
    "#pane-ed table.sg td.sel{outline:2px solid var(--c-accent);outline-offset:-2px}",
    "#pane-ed table.sg td.rg{background:color-mix(in srgb,var(--c-accent) 10%,var(--c-surface))}",
    "#pane-ed table.sg th.sk::after{content:' ▲';color:var(--c-accent)}",
    "#pane-ed table.sg th.sk.dn::after{content:' ▼'}",
    "#pane-ed table.sg td input.ed,#pane-ed table.sg td select.ed{width:100%;height:" +
      (ROW_H - 3) +
      "px;box-sizing:border-box;border:2px solid var(--c-accent);border-radius:3px;font:12px var(--mono);padding:0 4px}",
    "#pane-ed .se-bits{position:fixed;z-index:9000;background:var(--c-surface);border:1px solid var(--c-border);border-top:3px solid var(--c-accent);border-radius:8px;box-shadow:0 12px 30px rgba(0,0,0,.2);padding:8px 10px;max-height:60vh;overflow:auto;font-size:12.5px;display:flex;flex-direction:column;gap:3px;min-width:260px}",
    "#pane-ed .se-bits label{display:flex;gap:6px;align-items:center;font-family:var(--mono);font-size:12px;cursor:pointer}",
    "#pane-ed .se-bits .ft{display:flex;gap:6px;margin-top:6px;position:sticky;bottom:0;background:var(--c-surface);padding-top:6px}",
    "#pane-ed .se-drop{position:absolute;inset:0;z-index:50;display:flex;align-items:center;justify-content:center;font:700 20px var(--font);color:var(--c-ok2);background:color-mix(in srgb,var(--c-okbg) 85%,transparent);border:3px dashed var(--c-ok2);border-radius:10px}",
    "#pane-ed .se-drop[hidden]{display:none}",
    "#pane-ed .se-flash{position:absolute;right:14px;bottom:14px;z-index:40;background:var(--c-text);color:#fff;padding:8px 12px;border-radius:8px;font-size:12.5px;opacity:0;transition:opacity .2s;pointer-events:none;max-width:60%}",
    "#pane-ed .se-flash.on{opacity:.94}",
    "#pane-ed .se-empty{padding:24px;color:var(--c-muted);font-size:13px}",
    "#pane-ed .se-rep{position:fixed;z-index:9001;left:50%;top:70px;transform:translateX(-50%);width:min(760px,94vw);max-height:80vh;overflow:auto;background:var(--c-surface);border:1px solid var(--c-border);border-top:3px solid var(--c-accent);border-radius:10px;box-shadow:0 18px 44px rgba(0,0,0,.25);padding:14px 16px;font-size:13px}",
    "#pane-ed .se-rep h3{margin:0 0 8px;font-size:15px}",
    "#pane-ed .se-rep li{margin:3px 0}",
    "#pane-ed .se-rep .ok{color:var(--c-ok)}#pane-ed .se-rep .bad{color:var(--c-danger)}"
  ].join("\n");
  var st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);

  // ---------------------------------------------------------------- mensagens
  var flT = 0;
  function flash(msg, ms) {
    var f = $("seFlash");
    f.textContent = msg;
    f.classList.add("on");
    clearTimeout(flT);
    flT = setTimeout(function () {
      f.classList.remove("on");
    }, ms || 2600);
  }
  function paintStatus(t) {
    $("seStat").textContent = S.M ? countChanges() + " mudança(s) · " + t : "";
  }
  // sem XML aberto os botões de edição ficam desligados (só Abrir funciona)
  function paintIdle() {
    ["seUndo", "seRedo", "seCheck", "seGen", "seAdd", "seDel", "seClrF", "seAdd2", "seDel2"].forEach(function (id) {
      if ($(id)) $(id).disabled = !S.M;
    });
    $("seRelSel").hidden = !S.M;
  }
  function paintTop() {
    paintIdle();
    if (!S.M) return;
    var h = S.M.head;
    $("seFile").textContent =
      neName() +
      " · " +
      S.file +
      " · " +
      (h.neversion || "") +
      " · " +
      (S.M.crcOk === false ? "⚠ CRC do arquivo NÃO confere" : "CRC do arquivo ok");
    $("seUndo").disabled = !S.undo.length;
    $("seRedo").disabled = !S.redo.length;
    $("seStat").textContent = countChanges() + " mudança(s) · gravado no navegador (sem Save)";
  }

  // ---------------------------------------------------------------- abrir XML (arquivo, arrastar, histórico)
  // aceita o CFGDATA.XML, o CFGDATA.XML.gz e o pacote de backup do MAE (BKPFileOf_swmengine…tar.gz → <SITE>/SYSAUTOBAKDATA…/CFGDATA.XML.gz),
  // também dentro de .zip; devolve { text, name } com o XML em ISO-8859-1 (1 byte = 1 caractere: o CRC depende disso)
  var FILE_RX = /\.(xml|gz|tgz|tar|zip)$/i;
  function readFile(f) {
    return f.arrayBuffer().then(function (ab) {
      return findXml(new Uint8Array(ab), f.name, 0);
    });
  }
  function bytesLatin1(u8) {
    var out = [];
    for (var i = 0; i < u8.length; i += 0x8000) out.push(String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)));
    return out.join("");
  }
  function gunzipU8(u8) {
    if (typeof DecompressionStream === "undefined")
      return Promise.reject(new Error("Este navegador não abre .gz — use Chrome ou Edge atualizado."));
    return new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer().then(function (ab) {
      return new Uint8Array(ab);
    });
  }
  // .tar (blocos de 512 bytes) → [{name, bytes}]
  function untarU8(u8) {
    var out = [],
      o = 0;
    function str(h, a, b) {
      var t = "";
      for (var i = a; i < b && h[i]; i++) t += String.fromCharCode(h[i]);
      return t;
    }
    while (o + 512 <= u8.length) {
      var h = u8.subarray(o, o + 512);
      if (!h[0]) break;
      var name = str(h, 0, 100),
        pre = str(h, 345, 500),
        size = parseInt(str(h, 124, 136).trim() || "0", 8) || 0,
        tf = String.fromCharCode(h[156] || 48);
      if (pre) name = pre + "/" + name;
      o += 512;
      if (tf === "0" || tf === "\0") out.push({ name: name, bytes: u8.subarray(o, o + size) });
      o += Math.ceil(size / 512) * 512;
    }
    return out;
  }
  // procura o CFGDATA.XML dentro de gz/tar/zip (até 4 níveis); prefere o arquivo chamado CFGDATA.XML
  function findXml(u8, name, depth) {
    if (depth > 4) return Promise.resolve(null);
    if (u8[0] === 0x1f && u8[1] === 0x8b)
      return gunzipU8(u8).then(function (x) {
        return findXml(x, name.replace(/\.tgz$/i, ".tar").replace(/\.gz$/i, ""), depth + 1);
      });
    var list = null;
    if (u8.length > 262 && bytesLatin1(u8.subarray(257, 262)) === "ustar") list = Promise.resolve(untarU8(u8));
    else if (u8[0] === 0x50 && u8[1] === 0x4b) {
      if (!window.JSZip) return Promise.reject(new Error("Não consegui abrir o .zip (biblioteca JSZip não carregou)."));
      list = JSZip.loadAsync(u8).then(function (z) {
        var names = Object.keys(z.files).filter(function (n) {
          return !z.files[n].dir;
        });
        return Promise.all(
          names.map(function (n) {
            return z.files[n].async("uint8array").then(function (b) {
              return { name: n, bytes: b };
            });
          })
        );
      });
    }
    if (list)
      return list.then(function (L) {
        L = L.filter(function (x) {
          return /\.(xml|gz|tgz|tar|zip)$/i.test(x.name) && !/neinfo\.xml$/i.test(x.name);
        }).sort(function (a, b) {
          return (/cfgdata\.xml/i.test(b.name) ? 1 : 0) - (/cfgdata\.xml/i.test(a.name) ? 1 : 0);
        });
        // tenta um por um até achar o XML de configuração
        var i = 0;
        function next() {
          if (i >= L.length) return null;
          var x = L[i++];
          return findXml(x.bytes, x.name, depth + 1).then(function (r) {
            return r || next();
          });
        }
        return next();
      });
    var head = bytesLatin1(u8.subarray(0, 4000));
    if (!/<spec:BACKUPCFG|<spec:syndata/.test(head)) return Promise.resolve(null);
    return Promise.resolve({ text: bytesLatin1(u8), name: name });
  }
  function openText(text, file, rec) {
    if (!/<spec:BACKUPCFG|<spec:syndata/.test(text.slice(0, 4000)))
      throw new Error("Não parece o XML de configuração do MAE (CFGDATA.XML).");
    var M = X.parse(text, CV && CV.sha256, CV && CV.latin1);
    S.M = M;
    S.file = file;
    S.ed = rec && rec.ed ? rec.ed : { vals: {}, del: {}, add: [] };
    S.ed.lists = S.ed.lists || {};
    S.bot = {};
    S.ed.add.forEach(function (A) {
      A.cm = A.cm || {};
    });
    S.undo = [];
    S.redo = [];
    S.tabs = [];
    S.cur = -1;
    AC = new WeakMap();
    instCls = new WeakMap();
    Object.keys(CI).forEach(function (k) {
      delete CI[k];
    });
    S.created = rec ? rec.created : Date.now();
    S.siteName = neName();
    S.cl = (rec && rec.cl) || { dirty: true };
    S.id = rec ? rec.id : S.siteName + "|" + Date.now();
    paintTop();
    renderTree();
    renderSearch();
    renderTabs();
    G.show(-1);
    R.show(-1);
    loadBase().then(function () {
      Object.keys(CI).forEach(function (k) {
        delete CI[k];
      });
      renderTree();
      renderSearch();
      renderTabs();
      if (S.cur >= 0) G.show(S.cur);
    });
    // abre a Cell (ou a 1ª MO com instância) para já ter o que ver
    var first =
      M.cls.filter(function (C) {
        return C.name === "Cell" && liveInsts(C).length;
      })[0] ||
      M.cls.filter(function (C) {
        return liveInsts(C).length;
      })[0];
    if (first) openMo(first.i);
    return M;
  }
  function openFile(f) {
    flash("Lendo " + f.name + "…");
    return readFile(f)
      .then(function (got) {
        if (!got) throw new Error("Não achei o CFGDATA.XML em " + f.name + ".");
        var text = got.text,
          fname = got.name.split("/").pop() === f.name ? f.name : got.name.split("/").pop();
        // veio de dentro do pacote: nome do arquivo = <SITE>_CFGDATA.XML (a 1ª pasta do tar é o site)
        if (fname !== f.name && /\//.test(got.name)) fname = got.name.split("/")[0] + "_" + fname;
        var M = openText(text, fname, null);
        var rec = {
          id: S.id,
          site: S.siteName,
          file: fname,
          ver: M.head.neversion || "",
          size: text.length,
          created: S.created,
          updated: Date.now(),
          ed: S.ed,
          nch: 0,
          cl: S.cl
        };
        return dbAddSite(rec, text).then(function () {
          renderSites();
          clSoon();
          flash(S.siteName + " aberto · " + M.cls.length + " MOs · CRC " + (M.crcOk ? "ok" : "não confere"));
        });
      })
      .catch(function (e) {
        flash("✖ " + e.message);
      });
  }
  function openSaved(id) {
    flash("Abrindo do histórico…");
    return Promise.all([
      dbDo("sites", "readonly", function (st) {
        return st.get(id);
      }),
      dbDo("xml", "readonly", function (st) {
        return st.get(id);
      })
    ])
      .then(function (r) {
        if (!r[0] || !r[1]) throw new Error("Site não está mais guardado.");
        openText(r[1].text, r[0].file, r[0]);
        // nome trocado antes da v8.49: o NODENAME tinha ficado com o nome antigo
        var ne0 = neAttr(),
          nd0 = nodeAttr();
        if (ne0 && nd0 && S.ed.vals[ne0.a.vs] && !S.ed.vals[nd0.a.vs] && !S.ed.nameSync)
          commit([{ k: "o:" + ne0.a.vs, b: clone(S.ed.vals[ne0.a.vs]), a: clone(S.ed.vals[ne0.a.vs]) }], "");
        S.ed.nameSync = 1; // só uma vez por item: depois disso vale o que a pessoa escolher
        // item gravado antes de o histórico seguir o NENAME, com o nome já mudado: separa em dois (antigo sem a troca do nome)
        var x = neAttr();
        if (x && r[0].site !== S.siteName && S.ed.vals[x.a.vs] && String(x.a.v).trim() === r[0].site) {
          var oldEd = clone(S.ed);
          delete oldEd.vals[x.a.vs];
          if (nd0) delete oldEd.vals[nd0.a.vs];
          return forkSite(r[0].site, oldEd, S.siteName);
        }
        if (window.TB_CF) return; // na nuvem a hora é a da última mudança, não a de abrir
        r[0].updated = Date.now();
        return dbDo("sites", "readwrite", function (st) {
          st.put(r[0]);
        });
      })
      .then(renderSites)
      .catch(function (e) {
        flash("✖ " + e.message);
      });
  }
  // ---------------------------------------------------------------- nuvem: sites da equipe (Worker /api/sites, só no endereço com login)
  // Cada site = XML original (gzip, sobe uma vez) + mudanças. Grava primeiro aqui (IndexedDB) e sobe logo depois; sem internet, sobe na
  // próxima vez. Duas pessoas no mesmo site: vale quem subiu primeiro, e a versão da outra vira um item separado "(cópia)".
  // CL = { sites: resumos da nuvem por id · user · admin · t: hora da última busca · busy · err · timer · lastPush }
  var CL = { sites: {}, user: "", admin: false, t: 0, busy: false, err: "", timer: 0, lastPush: 0, seen: {}, wrote: {} };
  var CL_WAIT = 8000, // espera juntar mudanças antes de subir
    CL_GAP = 45000; // intervalo mínimo entre gravações (o KV gratuito aceita 1.000 por dia para a equipe toda)
  function clNewId() {
    return "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  }
  // marca o vínculo como "falta subir" (objeto novo: o registro gravado não muda por baixo)
  function clTouch(cl) {
    var c = Object.assign({}, cl || {});
    c.dirty = true;
    c.rev = (c.rev || 0) + 1;
    return c;
  }
  function clSoon(now) {
    if (!window.TB_CF) return;
    clearTimeout(CL.timer);
    CL.timer = setTimeout(clPush, now ? 0 : Math.max(CL_WAIT, CL.lastPush + CL_GAP - Date.now()));
    clStat();
  }
  // pedido à nuvem; erro vira texto para a linha de situação (409 volta como resposta normal)
  function clReq(qs, opt) {
    return fetch("/api/sites" + qs, Object.assign({ cache: "no-store" }, opt || {}))
      .catch(function () {
        throw new Error("sem conexão com a nuvem");
      })
      .then(function (r) {
        if (r.status === 401) throw new Error("sessão vencida: recarregue a página e entre de novo");
        if (r.ok || r.status === 409) return r;
        return r
          .json()
          .catch(function () {
            return {};
          })
          .then(function (j) {
            var e = new Error(j.e || "a nuvem respondeu erro " + r.status);
            e.status = r.status;
            throw e;
          });
      });
  }
  function clJson(qs, opt) {
    return clReq(qs, opt).then(function (r) {
      return r.json().then(function (j) {
        j.status = r.status;
        return j;
      });
    });
  }
  function clHash(bytes) {
    return crypto.subtle.digest("SHA-256", bytes).then(function (h) {
      return Array.from(new Uint8Array(h), function (b) {
        return (b < 16 ? "0" : "") + b.toString(16);
      }).join("");
    });
  }
  function dbGet(store, id) {
    return dbDo(store, "readonly", function (st) {
      return st.get(id);
    }).then(function (r) {
      return r && r.id ? r : null;
    });
  }
  // muda só o vínculo com a nuvem de um registro, sem perder uma mudança gravada no meio do caminho
  function clPatch(id, fn) {
    return dbDo("sites", "readwrite", function (st) {
      st.get(id).onsuccess = function (e) {
        var r = e.target.result;
        if (!r) return;
        r.cl = Object.assign({}, r.cl || {});
        fn(r.cl, r);
        if (S.id === id) S.cl = Object.assign({}, r.cl, S.cl && (S.cl.rev || 0) > (r.cl.rev || 0) ? { rev: S.cl.rev, dirty: true } : {});
        st.put(r);
      };
    });
  }
  // sobe os sites que mudaram aqui (e os guardados antes de existir a nuvem). Uma aba do navegador por vez.
  function clPush() {
    if (!window.TB_CF || CL.busy) return Promise.resolve();
    CL.busy = true;
    CL.err = "";
    clStat();
    var run = function () {
      return clPushAll();
    };
    var job = navigator.locks && navigator.locks.request ? navigator.locks.request("baselineHuawei.siteEdit.nuvem", run) : run();
    return job
      .catch(function (e) {
        CL.err = e.message;
      })
      .then(function () {
        CL.busy = false;
        renderSites();
      });
  }
  async function clPushAll() {
    var L = (await dbAll()).filter(function (r) {
      return !r.cl || !r.cl.at || r.cl.dirty;
    });
    for (var i = 0; i < L.length; i++) await clPushOne(L[i].id);
    if (L.length) CL.lastPush = Date.now();
  }
  async function clPushOne(id) {
    var r = await dbGet("sites", id);
    if (!r || (r.cl && r.cl.at && !r.cl.dirty)) return;
    var cl = r.cl || {},
      x = cl.x,
      rev = cl.rev || 0;
    // id fixado antes de subir: se a resposta se perder, a próxima tentativa grava no mesmo lugar
    if (!cl.cid) {
      cl.cid = clNewId();
      await clPatch(id, function (c) {
        c.cid = cl.cid;
      });
    }
    if (!x || !cl.at) {
      var doc = await dbGet("xml", id);
      if (!doc) return;
      var bytes = CV.latin1(doc.text);
      x = x || (await clHash(bytes));
      if (!(await clJson("?has=1&x=" + x)).has) {
        var gz = await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer();
        await clReq("?x=" + x, { method: "PUT", body: gz });
      }
    }
    var m = { site: r.site, file: String(r.file).slice(0, 100), ver: r.ver, size: r.size, nch: r.nch, x: x };
    var sent = cl.sent; // tentativa anterior sem resposta
    await clPatch(id, function (c) {
      c.sent = rev;
    });
    var j = await clJson("?id=" + cl.cid + "&base=" + (cl.at || 0) + "&m=" + encodeURIComponent(JSON.stringify(m)), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(r.ed)
    });
    if (j.status === 409) {
      if (CL.wrote[cl.cid] === j.cur.at) {
        // foi esta própria página que gravou por último (o registro daqui ficou com a versão anterior): segue a partir dela
        await clPatch(id, function (c) {
          c.at = c.mine = j.cur.at;
        });
        return clPushOne(id);
      }
      if (j.cur.by === CL.user && sent === rev && j.cur.nch === r.nch && j.cur.prev === (cl.at || 0)) {
        // era a minha própria gravação, cuja resposta não chegou
        j = { at: j.cur.at, by: j.cur.by, own: j.cur.own };
      } else return clConflict(id, x, j.cur);
    }
    CL.wrote[cl.cid] = j.at;
    CL.sites[cl.cid] = Object.assign({ id: cl.cid, at: j.at, by: j.by, own: j.own }, m);
    await clPatch(id, function (c) {
      c.x = x;
      c.at = c.mine = j.at;
      c.by = j.by;
      c.own = j.own;
      if ((c.rev || 0) === rev) delete c.dirty;
    });
  }
  // outra pessoa gravou (ou apagou) este site antes: a versão dela fica na nuvem e a daqui sobe como item separado
  async function clConflict(id, x, cur) {
    await clPatch(id, function (c, r) {
      delete c.at;
      delete c.mine;
      delete c.by;
      delete c.own;
      c.cid = clNewId();
      c.x = x;
      c.dirty = true;
      c.copy = true;
      r.file = String(r.file).replace(/^(\(cópia\) )?/, "(cópia) ");
      if (S.id === id) S.file = r.file;
    });
    if (S.id === id) paintTop();
    flash(
      String(cur.by || "").toUpperCase() +
        (cur.del ? " tirou este site da nuvem" : " mudou este site antes de você") +
        ". A sua versão foi guardada como cópia, nada se perdeu."
    );
    return clPushOne(id);
  }
  // busca a lista da equipe (no máximo a cada 2 min; now = botão Atualizar) e sobe o que estiver pendente
  function clSync(now) {
    if (!window.TB_CF) return Promise.resolve(clStat());
    if (!now && Date.now() - CL.t < 120000) return Promise.resolve();
    CL.t = Date.now();
    return clJson("")
      .then(function (j) {
        CL.err = "";
        CL.user = j.user;
        CL.admin = j.admin;
        var old = CL.sites;
        CL.sites = {};
        j.sites.forEach(function (m) {
          CL.sites[m.id] = old[m.id] && old[m.id].at > m.at ? old[m.id] : m; // a lista da nuvem pode atrasar até 1 min
        });
        return dbAll();
      })
      .then(function (L) {
        // site apagado por outra pessoa, sem nada meu pendente e fechado: some daqui também
        return Promise.all(
          L.filter(function (r) {
            var m = r.cl && CL.sites[r.cl.cid];
            return m && m.del && !r.cl.dirty && r.id !== S.id && m.at > r.cl.at;
          }).map(function (r) {
            return dbDel(r.id);
          })
        );
      })
      .then(function () {
        return clPush();
      })
      .catch(function (e) {
        CL.err = e.message;
        CL.t = 0;
        renderSites();
      });
  }
  // o site aberto mudou na nuvem? (a cada 1 min com a aba 17 na tela, e ao voltar para a janela)
  function clWatch() {
    if (!window.TB_CF || document.hidden || pane.hidden || !S.id || !S.cl || !S.cl.at) return;
    var id = S.id,
      cid = S.cl.cid;
    clJson("?meta=1&id=" + cid)
      .then(function (j) {
        if (S.id !== id || j.m.at <= S.cl.at) return;
        CL.sites[cid] = Object.assign({ id: cid }, j.m);
        if (CL.seen[cid] !== j.m.at) {
          CL.seen[cid] = j.m.at;
          flash(
            String(j.m.by).toUpperCase() +
              (j.m.del ? " tirou este site da nuvem." : " mudou este site agora. Clique nele na lista para carregar."),
            8000
          );
        }
        renderSites();
      })
      .catch(function () {});
  }
  setInterval(clWatch, 60000);
  document.addEventListener("visibilitychange", function () {
    if (!window.TB_CF) return;
    if (!document.hidden) clWatch();
    else if (S.cl && S.cl.dirty) clSoon(true); // saiu da janela: sobe já
  });
  // baixa um site da nuvem (id = registro daqui que vai ser atualizado, ou vazio = site novo neste navegador) e abre
  async function clOpen(cid, id) {
    flash("Baixando da nuvem…");
    var res = await clReq("?id=" + cid),
      m = JSON.parse(decodeURIComponent(res.headers.get("X-Site"))),
      ed = await res.json();
    if (m.del) throw new Error("Este site foi tirado da nuvem por " + String(m.by).toUpperCase() + ".");
    var mine = id ? await dbGet("sites", id) : null;
    if (mine && mine.cl && mine.cl.dirty) return openSaved(id); // mudou aqui enquanto baixava
    // a versão da nuvem não partiu da minha última gravação (as duas subiram quase juntas): guarda a minha como cópia
    if (mine && mine.cl.mine && m.by !== CL.user && m.prev < mine.cl.mine) {
      await clConflict(id, mine.cl.x, m);
      id = "";
    }
    var doc = id ? await dbGet("xml", id) : null,
      text = doc && mine.cl.x === m.x ? doc.text : "";
    if (!text) {
      var u8 = await gunzipU8(new Uint8Array(await (await clReq("?x=" + m.x, { cache: "default" })).arrayBuffer()));
      if ((await clHash(u8)) !== m.x) throw new Error("O XML veio incompleto da nuvem. Tente de novo.");
      text = bytesLatin1(u8);
    }
    var rec = {
      id: id || m.site + "|" + Date.now(),
      site: m.site,
      file: m.file,
      ver: m.ver,
      size: m.size,
      created: mine ? mine.created : Date.now(),
      updated: m.at,
      ed: ed,
      nch: m.nch,
      cl: { cid: cid, x: m.x, at: m.at, by: m.by, own: m.own }
    };
    CL.sites[cid] = Object.assign({ id: cid }, m);
    await dbAddSite(rec, text);
    await openSaved(rec.id);
    if (m.by !== CL.user && Date.now() - m.at < 600000)
      flash(
        String(m.by).toUpperCase() +
          " mexeu neste site há " +
          Math.max(1, Math.round((Date.now() - m.at) / 60000)) +
          " min. Combine antes de editar juntos.",
        8000
      );
  }
  // abre um item da lista: se a nuvem tem versão mais nova, baixa; sem conexão, abre a daqui
  async function clPick(id, cid) {
    try {
      if (S.cl && S.cl.dirty) clSoon(true);
      if (!id) return await clOpen(cid, "");
      var r = await dbGet("sites", id);
      if (!r || !window.TB_CF || !r.cl || !r.cl.at || r.cl.dirty) return await openSaved(id);
      var m = null;
      try {
        m = (await clJson("?meta=1&id=" + r.cl.cid)).m;
      } catch (e) {
        if (e.status !== 404) flash("Sem a nuvem agora: abrindo a versão deste navegador.");
      }
      if (m && !m.del && m.at > r.cl.at) return await clOpen(r.cl.cid, id);
      await openSaved(id);
    } catch (e) {
      flash("✖ " + e.message, 6000);
    }
  }
  function clStat() {
    var el = $("seSSync");
    $("seSBar").hidden = false;
    $("seSPull").hidden = !window.TB_CF;
    $("seSPull").disabled = CL.busy;
    el.className = CL.err ? "bad" : "";
    el.textContent = !window.TB_CF
      ? "Só neste navegador. Para a equipe, use o endereço com login."
      : CL.err
        ? "✖ " + CL.err + ". As mudanças estão guardadas aqui e sobem depois."
        : CL.busy
          ? "☁ Gravando / atualizando…"
          : S.cl && S.cl.dirty && S.id
            ? "☁ Mudanças sobem em instantes"
            : "☁ Na nuvem, para todos os usuários";
  }
  $("seSPull").onclick = function () {
    clSync(true);
  };

  // lista: sites deste navegador + os da equipe que ainda não foram abertos aqui
  function renderSites() {
    clStat();
    return dbAll()
      .then(function (all) {
        var here = {};
        all.forEach(function (r) {
          if (r.cl && r.cl.cid) here[r.cl.cid] = 1;
        });
        var L = all.map(function (r) {
          var m = r.cl && CL.sites[r.cl.cid];
          return {
            id: r.id,
            cid: "",
            site: r.site,
            file: r.file,
            nch: r.nch,
            t: r.updated,
            by: r.cl && r.cl.by,
            up: window.TB_CF && (!r.cl || !r.cl.at || r.cl.dirty),
            nv: m && !m.del && r.cl.at && m.at > r.cl.at ? m.by : ""
          };
        });
        Object.keys(CL.sites).forEach(function (cid) {
          var m = CL.sites[cid];
          if (!here[cid] && !m.del) L.push({ id: "", cid: cid, site: m.site, file: m.file, nch: m.nch, t: m.at, by: m.by });
        });
        L.sort(function (a, b) {
          return b.t - a.t;
        });
        $("seSites").innerHTML = L.length
          ? L.map(function (s) {
              var ref = ' data-lid="' + esc(s.id) + '" data-cid="' + esc(s.cid) + '"';
              return (
                '<div class="se-site' +
                (s.id && s.id === S.id ? " on" : "") +
                '" data-site' +
                ref +
                "><b>" +
                esc(s.site) +
                '</b><span class="x" data-sdel title="' +
                (window.TB_CF ? "Tirar da nuvem, para todos" : "Tirar do histórico") +
                '">✕</span><small>' +
                esc(s.file) +
                " · " +
                (s.nch || 0) +
                " mudança(s) · " +
                new Date(s.t).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) +
                (s.by ? " · " + esc(String(s.by).toUpperCase()) : "") +
                (s.up ? " · ☁ falta subir" : "") +
                (s.nv ? ' · <span class="nv">versão nova de ' + esc(String(s.nv).toUpperCase()) + "</span>" : "") +
                "</small></div>"
              );
            }).join("")
          : '<div class="se-empty">Nenhum site ainda. Arraste o CFGDATA.XML (ou o pacote BKPFileOf…tar.gz) para esta aba ou clique em 📂 Abrir XML.</div>';
      })
      .catch(function () {
        $("seSites").innerHTML = '<div class="se-empty">O navegador não deixou guardar (IndexedDB bloqueado).</div>';
      });
  }
  // tira um site: na nuvem vale para todos (só quem criou ou administrador); o que nunca subiu sai só daqui
  async function dropSite(id, cid) {
    try {
      var r = id ? await dbGet("sites", id) : null,
        c = cid || (r && r.cl && r.cl.at && r.cl.cid) || "";
      if (
        !confirm(
          c
            ? "Tirar este site da nuvem, para todos os usuários? As mudanças não geradas em XML se perdem."
            : "Tirar este site do histórico do navegador? As mudanças não geradas em XML se perdem."
        )
      )
        return;
      if (c) {
        var j = await clJson("?del=1&id=" + c + "&base=" + (r ? r.cl.at : CL.sites[c].at), { method: "POST" });
        if (j.status === 409) {
          CL.sites[c] = Object.assign({ id: c }, j.cur);
          renderSites();
          if (!j.cur.del)
            return flash(String(j.cur.by).toUpperCase() + " mudou este site depois. Abra a versão nova antes de tirar.", 6000);
        }
        CL.sites[c] = Object.assign({}, CL.sites[c], { del: true, at: j.at || j.cur.at });
      }
      if (id) {
        if (id === S.id) {
          clearTimeout(saveT);
          S.id = null;
        }
        await dbDel(id);
      }
      renderSites();
    } catch (e) {
      flash("✖ " + e.message, 6000);
    }
  }
  $("seSites").addEventListener("click", function (e) {
    var s = e.target.closest("[data-site]");
    if (!s) return;
    var id = s.getAttribute("data-lid"),
      cid = s.getAttribute("data-cid");
    if (e.target.closest("[data-sdel]")) return void dropSite(id, cid);
    // o site já aberto só recarrega se houver versão nova na nuvem
    if (id && id === S.id && !s.querySelector(".nv")) return;
    clPick(id, cid);
  });
  $("seOpen").onclick = function () {
    $("seFileIn").click();
  };
  $("seFileIn").onchange = function () {
    if (this.files[0]) openFile(this.files[0]);
    this.value = "";
  };
  // arrastar o XML para a aba
  var dragN = 0;
  pane.addEventListener("dragenter", function (e) {
    if (!e.dataTransfer || [].indexOf.call(e.dataTransfer.types || [], "Files") < 0) return;
    dragN++;
    $("seDrop").hidden = false;
  });
  pane.addEventListener("dragleave", function () {
    if (--dragN <= 0) {
      dragN = 0;
      $("seDrop").hidden = true;
    }
  });
  pane.addEventListener("dragover", function (e) {
    if (e.dataTransfer && [].indexOf.call(e.dataTransfer.types || [], "Files") >= 0) e.preventDefault();
  });
  pane.addEventListener("drop", function (e) {
    var f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    dragN = 0;
    $("seDrop").hidden = true;
    if (!f) return;
    e.preventDefault();
    if (!FILE_RX.test(f.name)) return flash("✖ Arraste o XML do site (CFGDATA.XML, .XML.gz ou o pacote BKPFileOf…tar.gz).");
    openFile(f);
  });

  // ---------------------------------------------------------------- Object Group (árvore) e Pesquisa
  function grpPath(ci) {
    var bm = baseMo(ci),
      g = bm && bm.g ? bm.g.split(" › ").slice(1) : [];
    return g.length ? g : ["(sem grupo na base MML)"];
  }
  function renderTree() {
    var el = $("seTree");
    if (!S.M) {
      el.innerHTML = "";
      return;
    }
    var q = $("seGrpQ").value.trim().toLowerCase(),
      showE = $("seGrpEmpty").checked,
      h = [];
    S.M.secs.forEach(function (sec, si) {
      var root = {};
      S.M.cls.forEach(function (C) {
        if (C.sec !== si) return;
        var n = liveInsts(C).length;
        if (!n && !showE) return;
        var lab = moLabel(C.i);
        if (q && lab.toLowerCase().indexOf(q) < 0) return;
        var node = root;
        grpPath(C.i).forEach(function (g) {
          node = node[g] = node[g] || {};
        });
        (node.__mo = node.__mo || []).push({ ci: C.i, lab: lab, n: n });
      });
      function walk(node) {
        var out = [];
        Object.keys(node)
          .filter(function (k) {
            return k !== "__mo";
          })
          .sort()
          .forEach(function (k) {
            out.push("<details" + (q ? " open" : "") + "><summary>" + esc(k) + "</summary>" + walk(node[k]) + "</details>");
          });
        (node.__mo || [])
          .sort(function (a, b) {
            return a.lab < b.lab ? -1 : 1;
          })
          .forEach(function (m) {
            out.push(
              '<div class="mo' +
                (m.n ? "" : " z") +
                '" data-ci="' +
                m.ci +
                '"><span>' +
                esc(m.lab) +
                "</span><small>" +
                m.n +
                "</small></div>"
            );
          });
        return out.join("");
      }
      var body = walk(root);
      if (body)
        h.push(
          "<details" +
            (si === 1 || q ? " open" : "") +
            "><summary>" +
            esc(SEC_NAME[sec.type] || sec.type) +
            " · " +
            esc(sec.name) +
            "</summary>" +
            body +
            "</details>"
        );
    });
    el.innerHTML = h.join("") || '<div class="se-empty">Nada com esse filtro.</div>';
  }
  $("seGrpQ").addEventListener("input", renderTree);
  $("seGrpEmpty").addEventListener("change", renderTree);
  $("seTree").addEventListener("click", function (e) {
    var m = e.target.closest("[data-ci]");
    if (m) openMo(+m.getAttribute("data-ci"));
  });
  // Pesquisa (como no MAE, embaixo à esquerda): por atributo (nome do XML ou descrição da base) e/ou por objeto
  var srcT = 0;
  function renderSearch() {
    var tb = $("seRes");
    if (!S.M) {
      tb.innerHTML = "";
      return;
    }
    var q = $("seSrcQ").value.trim().toLowerCase(),
      by = $("seSrcBy").value,
      out = [],
      LIM = 400;
    if (!q) {
      tb.innerHTML =
        '<tr><td colspan="2" class="muted">Digite parte do nome do parâmetro (ex.: pci, Earfcn, CellName) ou da MO (ex.: NCell, CellAlgo).</td></tr>';
      return;
    }
    var words = q.split(/\s+/);
    function hit(s) {
      s = s.toLowerCase();
      return words.every(function (w) {
        return s.indexOf(w) >= 0;
      });
    }
    S.M.cls.forEach(function (C) {
      if (out.length >= LIM || !liveInsts(C).length) return;
      var lab = moLabel(C.i);
      if (by !== "a" && hit(lab)) out.push({ ci: C.i, col: "", a: "—", o: lab });
      if (by === "o") return;
      var info = clsInfo(C.i);
      info.cols.forEach(function (c) {
        if (out.length >= LIM) return;
        if (hit(c.n + " " + c.d)) out.push({ ci: C.i, col: c.n, a: c.d + (c.d !== c.n ? " (" + c.n + ")" : ""), o: lab });
      });
    });
    tb.innerHTML = out.length
      ? out
          .map(function (r) {
            return '<tr data-ci="' + r.ci + '" data-col="' + esc(r.col) + '"><td>' + esc(r.a) + "</td><td>" + esc(r.o) + "</td></tr>";
          })
          .join("") +
        (out.length >= LIM ? '<tr><td colspan="2" class="muted">Mostrando os ' + LIM + " primeiros — refine a pesquisa.</td></tr>" : "")
      : '<tr><td colspan="2" class="muted">Nada encontrado. Confira o nome na aba 16 · Comandos MML (LST/MOD da MO).</td></tr>';
  }
  $("seSrcQ").addEventListener("input", function () {
    clearTimeout(srcT);
    srcT = setTimeout(renderSearch, 150);
  });
  $("seSrcBy").addEventListener("change", renderSearch);
  $("seRes").addEventListener("click", function (e) {
    var tr = e.target.closest("[data-ci]");
    if (!tr) return;
    openMo(+tr.getAttribute("data-ci"));
    var col = tr.getAttribute("data-col");
    if (col) G.goCol(col);
  });
  pane.querySelector(".se-sub").addEventListener("click", function (e) {
    var t = e.target.closest("[data-nav]");
    if (!t) return;
    pane.querySelectorAll(".se-sub [data-nav]").forEach(function (x) {
      x.setAttribute("aria-selected", x === t ? "true" : "false");
    });
    $("seNavGrp").hidden = t.getAttribute("data-nav") !== "grp";
    $("seNavSet").hidden = t.getAttribute("data-nav") !== "set";
    if (!$("seNavSet").hidden) grSync();
    $("seNavSrc").hidden = t.getAttribute("data-nav") !== "src";
  });

  // ---------------------------------------------------------------- abas de MO
  function openMo(ci) {
    if (S.tabs.indexOf(ci) < 0) S.tabs.push(ci);
    S.cur = ci;
    renderTabs();
    G.show(ci);
    relOptions();
  }
  function renderTabs() {
    var bar = $("seTabs"),
      sl = bar.scrollLeft;
    bar.innerHTML = S.tabs
      .map(function (ci) {
        return (
          '<span role="tab" data-tab="' +
          ci +
          '" aria-selected="' +
          (ci === S.cur) +
          '" title="' +
          esc(moLabel(ci)) +
          '">' +
          esc(S.M.cls[ci].name) +
          '<span class="x" data-tx="' +
          ci +
          '">✕</span></span>'
        );
      })
      .join("");
    // muitas abas: a faixa fica onde estava e só anda o necessário para mostrar a aba aberta
    bar.scrollLeft = sl;
    var on = bar.querySelector('[aria-selected="true"]');
    if (on) {
      var x = on.offsetLeft - bar.offsetLeft;
      if (x < bar.scrollLeft) bar.scrollLeft = x - 40;
      else if (x + on.offsetWidth > bar.scrollLeft + bar.clientWidth) bar.scrollLeft = x + on.offsetWidth - bar.clientWidth + 40;
    }
    renderGroups();
  }
  // roda do mouse em cima da faixa anda de lado
  $("seTabs").addEventListener(
    "wheel",
    function (e) {
      if (this.scrollWidth <= this.clientWidth || !e.deltaY || e.shiftKey) return;
      e.preventDefault();
      this.scrollLeft += e.deltaY;
    },
    { passive: false }
  );

  // Arrastar para mudar a ordem (abas do editor e MOs do grupo). box = quem contém, sel = item, axis "x"|"y",
  // done(ordem dos data-<key>) ao soltar. Clique simples continua clique; Esc cancela.
  var noClick = 0;
  function sortable(box, sel, axis, key, done) {
    box.addEventListener("pointerdown", function (e) {
      var it = e.target.closest(sel);
      if (!it || e.button || e.target.closest("button,input,.x")) return;
      var par = it.parentNode,
        p0 = axis === "x" ? e.clientX : e.clientY,
        on = false,
        first = order().join();
      function order() {
        return [].map.call(par.querySelectorAll(sel), function (n) {
          return n.getAttribute("data-" + key);
        });
      }
      function mv(ev) {
        var p = axis === "x" ? ev.clientX : ev.clientY;
        if (!on) {
          if (Math.abs(p - p0) < 6) return;
          on = true;
          it.classList.add("mvg");
          pane.classList.add("mving");
        }
        // perto da ponta, a faixa/lista rola junto
        var b = box.getBoundingClientRect();
        if (axis === "x") box.scrollLeft += p > b.right - 40 ? 14 : p < b.left + 40 ? -14 : 0;
        else box.scrollTop += p > b.bottom - 30 ? 10 : p < b.top + 30 ? -10 : 0;
        var next = [].filter.call(par.querySelectorAll(sel), function (n) {
          if (n === it) return false;
          var r = n.getBoundingClientRect();
          return axis === "x" ? p < r.left + r.width / 2 : p < r.top + r.height / 2;
        })[0];
        if (next) {
          if (it.nextElementSibling !== next) par.insertBefore(it, next);
        } else {
          var all = par.querySelectorAll(sel),
            last = all[all.length - 1];
          if (last !== it) par.insertBefore(it, last.nextSibling);
        }
      }
      function end(ok) {
        document.removeEventListener("pointermove", mv);
        document.removeEventListener("pointerup", up);
        document.removeEventListener("pointercancel", no);
        document.removeEventListener("keydown", esc1, true);
        pane.classList.remove("mving");
        if (!on) return;
        it.classList.remove("mvg");
        noClick = Date.now();
        var o = order();
        if (ok && o.join() !== first) done(o, par);
        else renderTabs();
      }
      function up() {
        end(true);
      }
      function no() {
        end(false);
      }
      function esc1(ev) {
        if (ev.key === "Escape") {
          ev.stopPropagation();
          end(false);
        }
      }
      document.addEventListener("pointermove", mv);
      document.addEventListener("pointerup", up);
      document.addEventListener("pointercancel", no);
      document.addEventListener("keydown", esc1, true);
    });
  }
  sortable($("seTabs"), "[data-tab]", "x", "tab", function (o) {
    S.tabs = o.map(Number);
    renderTabs();
  });

  // ---------------------------------------------------------------- grupos de abas (roteiro de uma atividade)
  // GR.list = [{ id, name, mos: ["<tipo da seção>:<MO>"…], at, by, dirty, del }]; vale para qualquer site. A ordem de mos = ordem de abertura.
  // Gravado na nuvem para todos (Worker /api/grupos) e copiado no localStorage. at/by = última gravação na nuvem e de quem;
  // dirty = mudança que ainda não subiu; del = apagado (fica a marca para sumir também nos outros PCs).
  // GR.sel grupo expandido · GR.ren grupo com o nome em edição · GR.q texto do "adicionar MO"
  var GR_KEY = "baselineHuawei.siteEdit.groups.v1",
    GR = { list: [], sel: "", ren: "", q: "", t: 0, busy: false, timer: 0, err: "", last: 0 },
    GR_INTEG = {
      id: "integracao",
      name: "Integração de site",
      mos: (
        "NODE:NODE NODE:NE eNodeBFunction:eNodeBFunction gNodeBFunction:gNodeBFunction eNodeBFunction:CnOperatorTa gNodeBFunction:gNBTrackingArea " +
        "eNodeBFunction:Cell gNodeBFunction:NRCell gNodeBFunction:NRDUCell NODE:RRUCHAIN NODE:RRU NODE:RFU eNodeBFunction:CellOp NODE:SECTOR " +
        "NODE:SECTOREQM NODE:BBP NODE:BASEBANDEQM eNodeBFunction:eUCellSectorEqm eNodeBFunction:PDSCHCfg eNodeBFunction:CellDlpcPdschPa " +
        "NODE:DEVIP NODE:VLANMAP NODE:IPRT NODE:SRCIPRT NODE:OMCH NODE:TWAMPRESPONDER NODE:SCTPHOST NODE:SCTPPEER NODE:USERPLANEHOST " +
        "eNodeBFunction:EutranIntraFreqNCell eNodeBFunction:EutranInterFreqNCell NODE:SUBRACK NODE:CABINET"
      ).split(" ")
    };
  try {
    GR.list = JSON.parse(localStorage.getItem(GR_KEY) || "null") || [clone(GR_INTEG)];
  } catch (e) {
    GR.list = [clone(GR_INTEG)];
  }
  // grupos feitos antes da nuvem (v8.52): sobem na primeira sincronização; o modelo sem mudança não precisa
  GR.list.forEach(function (g) {
    if (!g.at && !grSame(g, GR_INTEG)) g.dirty = true;
  });
  function grSame(a, b) {
    return a.id === b.id && a.name === b.name && !a.del === !b.del && a.mos.join() === b.mos.join();
  }
  function grStore() {
    try {
      localStorage.setItem(GR_KEY, JSON.stringify(GR.list));
    } catch (e) {
      if (!window.TB_CF) flash("✖ não consegui guardar o grupo neste navegador.");
    }
  }
  // guarda aqui na hora e sobe para a nuvem logo depois (junta várias mudanças seguidas numa gravação só)
  function grSave(g) {
    if (g) {
      g.dirty = true;
      g.rev = (g.rev || 0) + 1;
    }
    grStore();
    renderGroups();
    clearTimeout(GR.timer);
    if (window.TB_CF) GR.timer = setTimeout(grPush, 1200);
  }
  // pedido à nuvem; erro vira texto para a linha de situação
  function grApi(body) {
    return fetch(
      "/api/grupos",
      body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" }
    )
      .catch(function () {
        throw new Error("sem conexão com a nuvem");
      })
      .then(function (r) {
        if (r.status === 401) throw new Error("sessão vencida: recarregue a página e entre de novo");
        return r
          .json()
          .catch(function () {
            return {};
          })
          .then(function (j) {
            if (!r.ok && r.status !== 409) throw new Error(j.e || "a nuvem respondeu erro " + r.status);
            j.status = r.status;
            return j;
          });
      });
  }
  // sobe as mudanças pendentes, uma por vez. Se outra pessoa gravou o mesmo grupo antes, vale o dela e o meu vira uma cópia.
  async function grPush() {
    if (!window.TB_CF || GR.busy) return;
    GR.busy = true;
    GR.err = "";
    grStat();
    var g;
    try {
      while (
        (g = GR.list.filter(function (x) {
          return x.dirty && x.id !== GR.ren;
        })[0])
      ) {
        var rev = g.rev,
          j = await grApi({ id: g.id, name: g.name, mos: g.mos, del: !!g.del, base: g.at || 0 });
        if (j.status !== 409) {
          g.at = j.at;
          g.by = j.by;
          if (g.rev === rev) delete g.dirty;
        } else {
          var i = GR.list.indexOf(g),
            who = String(j.cur.by || "").toUpperCase();
          GR.list[i] = j.cur;
          if (g.del) flash(who + " mudou o grupo “" + j.cur.name + "” antes de você: ele não foi deletado.");
          else if (!grSame(g, j.cur)) {
            var c = { id: grId(), name: (g.name + " (cópia)").slice(0, 80), mos: g.mos, dirty: true, rev: 1 };
            GR.list.push(c);
            if (GR.sel === g.id) GR.sel = c.id;
            flash(who + " mudou “" + j.cur.name + "” antes de você. Essa versão ficou valendo e a sua foi guardada como “" + c.name + "”.");
          }
        }
        grStore();
      }
      GR.last = Date.now();
    } catch (e) {
      GR.err = e.message;
    }
    GR.busy = false;
    grRefresh();
  }
  // busca os grupos dos outros usuários (no máximo a cada 2 min; now = botão Atualizar) e sobe o que estiver pendente
  async function grSync(now) {
    if (!window.TB_CF) return grStat();
    if (GR.busy || (!now && Date.now() - GR.t < 120000)) return;
    GR.t = Date.now();
    GR.busy = true;
    GR.err = "";
    grStat();
    try {
      (await grApi()).groups.forEach(function (n) {
        var g = grById(n.id);
        if (!g) GR.list.push(n);
        else if (!g.dirty && n.at > (g.at || 0)) GR.list[GR.list.indexOf(g)] = n;
      });
      grStore();
      GR.last = Date.now();
    } catch (e) {
      GR.err = e.message;
      GR.t = 0;
    }
    GR.busy = false;
    grRefresh();
    if (!GR.err) grPush();
  }
  // redesenha sem atrapalhar quem está digitando o nome, procurando MO ou arrastando
  function grRefresh() {
    if (GR.ren || pane.classList.contains("mving")) return grStat();
    var f = document.activeElement && document.activeElement.id === "seGAdd";
    renderGroups();
    if (f && $("seGAdd")) {
      $("seGAdd").focus();
      $("seGAdd").setSelectionRange(GR.q.length, GR.q.length);
    }
  }
  // linha de situação em cima da lista
  function grStat() {
    var el = $("seGSync"),
      pend = GR.list.some(function (g) {
        return g.dirty;
      });
    $("seGPull").hidden = !window.TB_CF;
    $("seGPull").disabled = GR.busy;
    el.className = GR.err ? "bad" : "";
    el.textContent = !window.TB_CF
      ? "Só neste navegador. Para compartilhar, use o endereço com login."
      : GR.err
        ? "✖ " + GR.err + (pend ? ". A mudança está guardada aqui e sobe depois." : "")
        : GR.busy || pend
          ? "☁ Gravando / atualizando…"
          : GR.last
            ? "☁ Na nuvem, para todos os usuários"
            : "☁ Compartilhado com todos os usuários";
  }
  function grId() {
    return "g" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }
  // grupos que aparecem na tela: o modelo de integração primeiro, os outros por nome
  function grShown() {
    return GR.list
      .filter(function (g) {
        return !g.del;
      })
      .sort(function (a, b) {
        return (b.id === GR_INTEG.id) - (a.id === GR_INTEG.id) || a.name.localeCompare(b.name, "pt-BR", { numeric: true });
      });
  }
  function grById(id) {
    return GR.list.filter(function (g) {
      return g.id === id;
    })[0];
  }
  // chave da MO que vale em qualquer site
  function moKey(ci) {
    var C = S.M.cls[ci];
    return S.M.secs[C.sec].type + ":" + C.name;
  }
  // chave → índice da MO no XML aberto (-1 = o site não tem ou está sem nenhuma linha)
  function moOf(key) {
    if (!S.M) return -1;
    var C = S.M.cls.filter(function (c) {
      return S.M.secs[c.sec].type + ":" + c.name === key && rowsOf(c.i).length;
    })[0];
    return C ? C.i : -1;
  }
  function grCis(g) {
    return g.mos.map(moOf).filter(function (ci) {
      return ci >= 0;
    });
  }
  // abre as abas do grupo na ordem dele; outras abas que já estavam abertas ficam depois
  function grOpen(g) {
    var cis = grCis(g);
    if (!cis.length) return flash("Este site não tem nenhuma MO deste grupo.");
    S.tabs = cis.concat(
      S.tabs.filter(function (t) {
        return cis.indexOf(t) < 0;
      })
    );
    $("seTabs").scrollLeft = 0;
    openMo(cis[0]);
    var miss = g.mos.filter(function (k) {
      return moOf(k) < 0;
    });
    flash(
      g.name +
        ": " +
        cis.length +
        " aba(s) aberta(s)" +
        (miss.length
          ? " · sem linhas neste site: " +
            miss
              .map(function (k) {
                return k.split(":")[1];
              })
              .join(", ")
          : "")
    );
  }
  // fecha só as abas do grupo; as outras continuam
  function grClose(g) {
    var cis = grCis(g),
      n = S.tabs.length;
    S.tabs = S.tabs.filter(function (t) {
      return cis.indexOf(t) < 0;
    });
    if (S.tabs.length === n) return flash("Nenhuma aba deste grupo está aberta.");
    if (S.tabs.indexOf(S.cur) < 0) S.cur = S.tabs.length ? S.tabs[0] : -1;
    renderTabs();
    G.show(S.cur);
    relOptions();
    flash(n - S.tabs.length + " aba(s) de " + g.name + " fechada(s). As mudanças continuam guardadas.");
  }
  // ordem das abas abertas aplicada às MOs do grupo (quem não está aberto fica no lugar relativo do fim)
  function grTabOrder(g) {
    var open = S.M
      ? S.tabs.map(moKey).filter(function (k) {
          return g.mos.indexOf(k) >= 0;
        })
      : [];
    var i = 0;
    return g.mos.map(function (k) {
      return open.indexOf(k) >= 0 ? open[i++] : k;
    });
  }
  function grBody(g) {
    var open = S.M
        ? S.tabs.map(moKey).filter(function (k) {
            return g.mos.indexOf(k) >= 0;
          }).length
        : 0,
      cur = S.M && S.cur >= 0 ? moKey(S.cur) : "",
      dis = S.M ? "" : " disabled",
      h = [
        '<div class="se-gb"><div class="se-gact"><button class="primary sm" type="button" data-ga="open"' +
          dis +
          '>Abrir grupo</button><button class="ghost sm" type="button" data-ga="close"' +
          (open ? "" : " disabled") +
          ">Fechar todas</button>" +
          (open && grTabOrder(g).join() !== g.mos.join()
            ? '<button class="ghost sm" type="button" data-ga="keep" title="O grupo passa a abrir na ordem em que as abas estão agora">Guardar ordem das abas</button>'
            : "") +
          '<button class="ghost sm" type="button" data-ga="ren">Renomear</button><button class="danger sm" type="button" data-ga="del">Deletar</button></div><div class="se-gms">'
      ];
    g.mos.forEach(function (k, i) {
      var ci = moOf(k),
        nm = k.split(":")[1],
        lab = ci >= 0 ? moLabel(ci).replace(/\s*\([^()]*\)$/, "") : nm,
        n = ci >= 0 ? rowsOf(ci).length : 0;
      h.push(
        '<div class="se-gm' +
          (k === cur ? " cur" : "") +
          (S.M && ci < 0 ? " off" : "") +
          '" data-gm="' +
          esc(k) +
          '" title="' +
          esc(nm + (lab !== nm ? " · " + lab : "") + (S.M ? (ci < 0 ? " · sem linhas neste site" : " · " + n + " linha(s)") : "")) +
          '"><span class="h" aria-hidden="true">⠿</span><span class="i">' +
          (i + 1) +
          '</span><span class="t">' +
          esc(nm) +
          (lab !== nm ? " <small>" + esc(lab) + "</small>" : "") +
          '</span><button class="k" type="button" data-gu="-1" aria-label="Subir ' +
          esc(nm) +
          '" title="Subir">↑</button><button class="k" type="button" data-gu="1" aria-label="Descer ' +
          esc(nm) +
          '" title="Descer">↓</button><button class="k" type="button" data-gx aria-label="Tirar ' +
          esc(nm) +
          ' do grupo" title="Tirar do grupo">✕</button></div>'
      );
    });
    h.push("</div>");
    if (!g.mos.length) h.push('<p class="muted u-fs-12">Grupo vazio: adicione as MOs abaixo, na ordem em que devem abrir.</p>');
    h.push(
      '<div class="se-gadd"><input type="search" id="seGAdd" placeholder="Adicionar MO (ex.: SECTOREQM, Cell)" aria-label="Adicionar MO ao grupo" spellcheck="false" value="' +
        esc(GR.q) +
        '"' +
        dis +
        '><div id="seGHits">' +
        grHits(g) +
        "</div></div></div>"
    );
    return h.join("");
  }
  // sugestões do "Adicionar MO": a aba aberta agora (campo vazio) ou o que casa com o texto
  function grHits(g) {
    if (!S.M) return '<span class="muted u-fs-12">Abra um XML para adicionar MOs.</span>';
    var q = GR.q.trim().toLowerCase(),
      L = [];
    if (!q) {
      if (S.cur >= 0 && g.mos.indexOf(moKey(S.cur)) < 0) L = [S.cur];
    } else
      S.M.cls.forEach(function (C) {
        if (g.mos.indexOf(moKey(C.i)) < 0 && moLabel(C.i).toLowerCase().indexOf(q) >= 0 && rowsOf(C.i).length) L.push(C.i);
      });
    // nome igual primeiro, depois começa com, depois contém
    L.sort(function (a, b) {
      function w(ci) {
        var n = S.M.cls[ci].name.toLowerCase();
        return n === q ? 0 : n.indexOf(q) === 0 ? 1 : 2;
      }
      return w(a) - w(b);
    });
    if (q && !L.length) return '<span class="muted u-fs-12">Nada encontrado (ou já está no grupo).</span>';
    return L.slice(0, 8)
      .map(function (ci) {
        return (
          '<button class="r" type="button" data-gadd="' +
          esc(moKey(ci)) +
          '">+ ' +
          (q ? "" : "Aba atual: ") +
          esc(moLabel(ci)) +
          "</button>"
        );
      })
      .join("");
  }
  function renderGroups() {
    var el = $("seGroups"),
      st = el.scrollTop;
    $("seGFrom").disabled = !S.M || !S.tabs.length;
    grStat();
    el.innerHTML =
      grShown()
        .map(function (g) {
          var on = g.id === GR.sel;
          return (
            '<div class="se-g' +
            (on ? " on" : "") +
            '" data-g="' +
            esc(g.id) +
            '"><div class="se-gh">' +
            (GR.ren === g.id
              ? '<input type="text" id="seGName" maxlength="60" aria-label="Nome do grupo" value="' + esc(g.name) + '">'
              : '<button class="se-gn" type="button" data-ga="sel" aria-expanded="' +
                on +
                '">' +
                esc(g.name) +
                "<small>" +
                (S.M ? grCis(g).length + " de " + g.mos.length + " MOs neste site" : g.mos.length + " MOs") +
                (g.by ? " · por " + esc(String(g.by).toUpperCase()) : "") +
                "</small></button>") +
            (on ? "" : '<button class="ghost sm" type="button" data-ga="open"' + (S.M ? "" : " disabled") + ">Abrir</button>") +
            "</div>" +
            (on ? grBody(g) : "") +
            "</div>"
          );
        })
        .join("") +
      (grById(GR_INTEG.id) && !grById(GR_INTEG.id).del
        ? ""
        : '<div class="se-gb"><button class="ghost sm" type="button" data-ga="model">+ Modelo “' + esc(GR_INTEG.name) + "”</button></div>");
    el.scrollTop = st;
  }
  // cria grupo já expandido, com o nome pronto para digitar
  function grNew(mos) {
    var g = { id: grId(), name: "Grupo " + (grShown().length + 1), mos: mos };
    GR.list.push(g);
    GR.sel = GR.ren = g.id;
    GR.q = "";
    grSave(g);
    $("seGName").focus();
    $("seGName").select();
  }
  function grRename(ok) {
    var inp = $("seGName"),
      g = grById(GR.ren);
    if (!inp || !g) return;
    GR.ren = "";
    var nm = inp.value.trim();
    if (!ok || !nm || nm === g.name) return grSave(); // nada mudou (grupo novo já está marcado para subir)
    g.name = nm;
    grSave(g);
  }
  $("seGNew").onclick = function () {
    grNew([]);
  };
  $("seGFrom").onclick = function () {
    grNew(S.tabs.map(moKey));
  };
  $("seGroups").addEventListener("click", function (e) {
    if (Date.now() - noClick < 250) return;
    var box = e.target.closest("[data-g]"),
      g = box && grById(box.getAttribute("data-g")),
      b = e.target.closest("[data-ga]"),
      a = b && b.getAttribute("data-ga");
    if (a === "model") {
      var old = grById(GR_INTEG.id),
        nw = clone(GR_INTEG);
      if (old) {
        nw.at = old.at;
        nw.rev = old.rev;
        GR.list[GR.list.indexOf(old)] = nw;
      } else GR.list.push(nw);
      GR.sel = GR_INTEG.id;
      return grSave(nw);
    }
    if (!g) return;
    if (a === "sel") {
      GR.sel = GR.sel === g.id ? "" : g.id;
      GR.q = "";
      return renderGroups();
    }
    if (a === "open") {
      GR.sel = g.id;
      return grOpen(g);
    }
    if (a === "close") return grClose(g);
    if (a === "keep") {
      g.mos = grTabOrder(g);
      grSave(g);
      return flash("Ordem guardada: " + g.name + " vai abrir assim.");
    }
    if (a === "ren") {
      GR.ren = g.id;
      renderGroups();
      $("seGName").focus();
      return $("seGName").select();
    }
    if (a === "del") {
      if (
        !confirm(
          "Deletar o grupo “" +
            g.name +
            "”" +
            (window.TB_CF ? " para todos os usuários" : "") +
            "? As abas abertas e as mudanças do site não são afetadas."
        )
      )
        return;
      g.del = true;
      return grSave(g);
    }
    var add = e.target.closest("[data-gadd]");
    if (add) {
      g.mos.push(add.getAttribute("data-gadd"));
      GR.q = "";
      grSave(g);
      return $("seGAdd").focus();
    }
    var m = e.target.closest("[data-gm]");
    if (!m) return;
    var k = m.getAttribute("data-gm"),
      i = g.mos.indexOf(k),
      up = e.target.closest("[data-gu]");
    if (up) {
      var d = +up.getAttribute("data-gu"),
        j = i + d;
      if (j < 0 || j >= g.mos.length) return;
      g.mos.splice(i, 1);
      g.mos.splice(j, 0, k);
      grSave(g);
      // o foco acompanha a MO que andou
      return $("seGroups")
        .querySelectorAll("[data-gm]")
        [j].querySelector('[data-gu="' + d + '"]')
        .focus();
    }
    if (e.target.closest("[data-gx]")) {
      g.mos.splice(i, 1);
      return grSave(g);
    }
    if (moOf(k) >= 0) openMo(moOf(k));
  });
  $("seGroups").addEventListener("input", function (e) {
    if (e.target.id !== "seGAdd") return;
    GR.q = e.target.value;
    $("seGHits").innerHTML = grHits(grById(GR.sel));
  });
  $("seGroups").addEventListener("keydown", function (e) {
    if (e.target.id === "seGName" && (e.key === "Enter" || e.key === "Escape")) {
      e.preventDefault();
      grRename(e.key === "Enter");
    } else if (e.target.id === "seGAdd" && e.key === "Enter") {
      var f = $("seGHits").querySelector("[data-gadd]");
      if (f) f.click();
    }
  });
  $("seGroups").addEventListener("focusout", function (e) {
    if (e.target.id === "seGName") grRename(true);
  });
  sortable($("seGroups"), "[data-gm]", "y", "gm", function (o, par) {
    var g = grById(par.closest("[data-g]").getAttribute("data-g"));
    g.mos = o;
    grSave(g);
  });
  $("seGPull").onclick = function () {
    grSync(true);
  };
  // voltou para a página (ou a internet voltou) com a sub-aba Grupos à vista: atualiza
  function grBack() {
    if (!document.hidden && !pane.hidden && !$("seNavSet").hidden) grSync();
  }
  document.addEventListener("visibilitychange", grBack);
  window.addEventListener("online", function () {
    GR.t = 0;
    grBack();
  });
  renderGroups();
  $("seTabs").addEventListener("click", function (e) {
    if (Date.now() - noClick < 250) return; // acabou de arrastar
    var x = e.target.closest("[data-tx]");
    if (x) {
      var ci = +x.getAttribute("data-tx");
      S.tabs = S.tabs.filter(function (t) {
        return t !== ci;
      });
      if (S.cur === ci) S.cur = S.tabs.length ? S.tabs[S.tabs.length - 1] : -1;
      renderTabs();
      G.show(S.cur);
      relOptions();
      return;
    }
    var t = e.target.closest("[data-tab]");
    if (t) openMo(+t.getAttribute("data-tab"));
  });

  // ---------------------------------------------------------------- fontes de dados da grade
  // src = { ci, wkey (larguras salvas), cols, rows(), raw(r,col), changed(r,col), isDel(r), key(r), isNew(r), set(r,col,valor,ch) }
  // MO inteira (linhas = instâncias); only = {col, val} mostra só as linhas com aquele valor (outras MOs da mesma chave)
  function moSrc(ci, only) {
    return {
      ci: ci,
      only: only || null,
      wkey: S.M.cls[ci].name,
      cols: clsInfo(ci).cols,
      rows: function () {
        var all = rowsOf(ci);
        return only
          ? all.filter(function (r) {
              return String(rawOf(r, only.col)) === String(only.val);
            })
          : all;
      },
      raw: rawOf,
      changed: changed,
      isDel: isDel,
      key: rowKey,
      isNew: function (r) {
        return !!r.a;
      },
      set: function (r, n, raw, ch) {
        if (r.a && r.a.link && n === r.a.lk) {
          flash("Esta linha nasceu com a Cell nova: a chave (" + n + ") segue a da Cell — mude lá.");
          return false;
        }
        return setCell(r, n, raw, ch);
      }
    };
  }
  // elementos de um atributo lista da linha escolhida em cima (como o "Sector Equipment Antenna" do MAE)
  function listSrc(row, name, ci) {
    var cols = listCols(ci, name);
    function fld(it, n) {
      for (var i = 0; i < it.length; i++) if (it[i].n === n) return it[i];
      return null;
    }
    function origA() {
      return row.o ? at(row.o).map[name] : null;
    }
    function tplA() {
      var tp = row.a && tplInst(row.a);
      return tp ? at(tp).map[name] : null;
    }
    // lista original (para marcar o que mudou)
    function base() {
      var a = row.o ? origA() : tplA();
      return (a && a.list) || [];
    }
    // lista atual (com as mudanças)
    function els() {
      if (row.o) {
        var a = origA();
        if (!a || !a.list) return [];
        var L = S.ed.lists[a.s];
        return L ? L.els : a.list;
      }
      var v = row.a.vals[name];
      return Array.isArray(v) ? v : base();
    }
    // grava a lista inteira com desfazer
    function put(ne, ch) {
      if (row.o) {
        var a = origA(),
          k = "L:" + a.s,
          b = clone(S.ed.lists[a.s]),
          af = JSON.stringify(ne) === JSON.stringify(a.list) ? undefined : { n: name, e: a.e, els: clone(ne) };
        if (JSON.stringify(b) === JSON.stringify(af)) return;
        applyK(k, af);
        ch.push({ k: k, b: b, a: af });
      } else {
        var k2 = "a:" + row.a.id + ":" + name,
          b2 = Object.prototype.hasOwnProperty.call(row.a.vals, name) ? { v: clone(row.a.vals[name]) } : undefined,
          a2 = { v: clone(ne) };
        applyK(k2, a2);
        ch.push({ k: k2, b: b2, a: a2 });
      }
    }
    return {
      ci: ci,
      list: name,
      pkey: rowKey(row) + "|" + name,
      wkey: S.M.cls[ci].name + "." + name,
      cols: cols,
      els: els,
      put: put,
      rows: function () {
        return els().map(function (it, i) {
          return { i: i, it: it };
        });
      },
      raw: function (r, n) {
        var f = fld(r.it, n);
        return f ? f.v : "";
      },
      changed: function (r, n) {
        var b = base()[r.i];
        if (!b) return true;
        var f = fld(r.it, n),
          f0 = fld(b, n);
        return !f || !f0 || f.v !== f0.v;
      },
      isDel: function () {
        return false;
      },
      key: function (r) {
        return "e" + r.i;
      },
      isNew: function (r) {
        return r.i >= base().length;
      },
      set: function (r, n, raw, ch) {
        var ne = clone(els()),
          f = ne[r.i] && fld(ne[r.i], n);
        if (!f || f.v === raw) return false;
        f.v = raw;
        var col = cols.filter(function (c) {
            return c.n === n;
          })[0],
          cm = col ? cmtFor(col, raw, !!f.c || (f.cr !== null && f.cr !== undefined)) : undefined;
        if (cm !== undefined) {
          f.c = String(cm).trim();
          f.cr = cm;
        }
        put(ne, ch);
        return true;
      }
    };
  }

  // larguras das colunas (arrastar a borda do cabeçalho), por MO, guardadas no navegador
  var CW_KEY = "baselineHuawei.siteEdit.colw.v1",
    CW = {};
  try {
    CW = JSON.parse(localStorage.getItem(CW_KEY) || "{}") || {};
  } catch (e) {
    CW = {};
  }
  function cwSave() {
    try {
      localStorage.setItem(CW_KEY, JSON.stringify(CW));
    } catch (e) {}
  }
  var mctx = document.createElement("canvas").getContext("2d");
  function textW(t, font) {
    mctx.font = font;
    return mctx.measureText(String(t)).width;
  }

  // ---------------------------------------------------------------- grade (usada em cima e embaixo)
  // g.rows linhas na ordem da tela (filtro + ordem) · g.sel {r,c} célula ativa e g.anc âncora da seleção em bloco
  function Grid(el, isRel) {
    var g = { el: el, ci: -1, src: null, rows: [], view: [], cols: [], sort: null, filt: {}, sel: null, anc: null, pick: {}, only: null };
    // MO inteira (ci) ou só as linhas com only = {col, val}
    g.show = function (ci, only) {
      g.showSrc(ci < 0 || !S.M ? null : moSrc(ci, only));
    };
    // mostra uma fonte de dados (moSrc / listSrc); null = aviso (msg)
    g.showSrc = function (src, msg) {
      g.src = src;
      g.ci = src ? src.ci : -1;
      g.only = (src && src.only) || null;
      if (!src) {
        el.innerHTML =
          '<div class="se-empty">' +
          esc(
            msg ||
              (isRel
                ? "Escolha uma linha em cima."
                : S.M
                  ? "Abra uma MO pela árvore (Object Group) ou pela Pesquisa."
                  : "Abra o XML do site para começar.")
          ) +
          "</div>";
        g.view = [];
        g.tb = null;
        if (!isRel) $("seCnt").textContent = "";
        return;
      }
      g.cols = src.cols;
      if (isRel) {
        g.sort = null;
        g.filt = {};
      } else {
        g.sort = (S.sortBy || {})[g.ci] || null;
        g.filt = (S.filtBy || {})[g.ci] || {};
      }
      g.sel = null;
      g.anc = null;
      g.pick = {};
      g.build();
    };
    g.refresh = function () {
      if (!g.src || !S.M) return;
      g.build(true, true);
    };
    // largura da coluna j (salva > automática pelo cabeçalho)
    g.colW = function (j) {
      var c = g.cols[j],
        sv = (CW[g.src.wkey] || {})[c.n];
      if (sv) return sv;
      var w = Math.max(textW(c.d, "600 12.5px Inter, sans-serif"), textW(c.n, "10.5px monospace")) + 34;
      // conteúdo das primeiras linhas também conta (nome de célula não pode nascer cortado)
      g.src
        .rows()
        .slice(0, 40)
        .forEach(function (r) {
          w = Math.max(w, textW(shown(c, g.src.raw(r, c.n)), "12.5px monospace") + 18);
        });
      return Math.round(Math.min(260, Math.max(j === 0 ? 90 : 80, w)));
    };
    // filtra, ordena e desenha (cabeçalho + linhas visíveis)
    // keep = mantém a rolagem; still = depois de uma mudança: mantém também a ordem/filtro que estava na tela
    g.build = function (keep, still) {
      var src = g.src,
        all = src.rows();
      var fk = Object.keys(g.filt).filter(function (k) {
        return g.filt[k];
      });
      // refazendo depois de uma mudança com filtro/ordem ligados: as linhas ficam onde estavam (só reordena ao clicar no
      // cabeçalho ou mexer no filtro), senão a linha editada fugiria da área em que a pessoa está
      var hold = still && (fk.length || g.sort) && g.viewSrc === src;
      if (hold) {
        var now = {},
          had = {};
        all.forEach(function (r) {
          now[src.key(r)] = r;
        });
        var same = [];
        g.view.forEach(function (r) {
          var k = src.key(r);
          had[k] = 1;
          if (now[k]) same.push(now[k]);
        });
        all = same.concat(
          all.filter(function (r) {
            return src.isNew(r) && !had[src.key(r)];
          })
        );
      } else if (fk.length)
        all = all.filter(function (r) {
          return fk.every(function (k) {
            var col = g.cols.filter(function (c) {
              return c.n === k;
            })[0];
            var fv = g.filt[k].trim().toLowerCase(),
              raw = String(src.raw(r, k)),
              lab = String(col ? shown(col, raw) : raw);
            // "=valor" filtra exato (ex.: =1 só o LCID 1); senão, contém
            if (fv.charAt(0) === "=") return raw.toLowerCase() === fv.slice(1) || lab.toLowerCase() === fv.slice(1);
            return (lab + " " + raw).toLowerCase().indexOf(fv) >= 0;
          });
        });
      if (g.sort && !hold) {
        var sc = g.sort.c,
          dir = g.sort.d,
          colS = g.cols.filter(function (c) {
            return c.n === sc;
          })[0];
        all = all
          .map(function (r, i) {
            return { r: r, v: colS ? shown(colS, src.raw(r, sc)) : "", i: i };
          })
          .sort(function (a, b) {
            var x = a.v,
              y = b.v,
              nx = Number(x),
              ny = Number(y),
              c =
                x !== "" && y !== "" && !isNaN(nx) && !isNaN(ny) ? nx - ny : String(x).localeCompare(String(y), "pt-BR", { numeric: true });
            return (c || a.i - b.i) * dir;
          })
          .map(function (x) {
            return x.r;
          });
      }
      g.view = all;
      g.viewSrc = src;
      var st = keep ? el.scrollTop : 0,
        sl = keep ? el.scrollLeft : 0;
      var ws = g.cols.map(function (c, j) {
          return g.colW(j);
        }),
        h = [
          '<table class="sg" data-tbx="off"><colgroup><col style="width:28px">' +
            ws
              .map(function (w) {
                return '<col style="width:' + w + 'px">';
              })
              .join("") +
            '</colgroup><thead><tr class="h"><th class="ck"><input type="checkbox" data-ckall title="Marcar todas"></th>'
        ];
      g.cols.forEach(function (c, j) {
        var tip =
          c.d +
          " (" +
          c.n +
          ")" +
          (c.p && c.p.r
            ? " · faixa " +
              c.p.r
                .map(function (r) {
                  return r[0] + "~" + r[1];
                })
                .join(", ")
            : "") +
          (c.kind === "list" ? " · lista: edite embaixo (clique de novo na célula)" : "") +
          (c.kind === "enum" && c.p && !c.pos ? " · lista pelos valores vistos no XML" : "");
        h.push(
          '<th data-hc="' +
            j +
            '" class="' +
            (j === 0 ? "k1 " : "") +
            (g.sort && g.sort.c === c.n ? "sk" + (g.sort.d < 0 ? " dn" : "") : "") +
            '" title="' +
            esc(tip) +
            '">' +
            esc(c.d) +
            "<small>" +
            esc(c.n) +
            '</small><span class="rz" data-rz="' +
            j +
            '" title="Arraste para mudar a largura · duplo clique ajusta ao conteúdo"></span></th>'
        );
      });
      h.push('</tr><tr class="f"><th class="ck"></th>');
      g.cols.forEach(function (c, j) {
        h.push(
          '<th class="' +
            (j === 0 ? "k1" : "") +
            '"><input data-fc="' +
            esc(c.n) +
            '" value="' +
            esc(g.filt[c.n] || "") +
            '" placeholder="filtro" title="Contém o texto; comece com = para valor exato (ex.: =1)" spellcheck="false"></th>'
        );
      });
      h.push("</tr></thead><tbody></tbody></table>");
      el.innerHTML = h.join("");
      var tbl = el.querySelector("table");
      tbl.style.width =
        28 +
        ws.reduce(function (a, b) {
          return a + b;
        }, 0) +
        "px";
      g.tb = el.querySelector("tbody");
      // desenha primeiro (com os espaçadores) e só então devolve a rolagem: com a tabela vazia o navegador volta para o topo
      g.paint(st);
      el.scrollTop = st;
      el.scrollLeft = sl;
      if (el.scrollTop !== st) g.paint();
      if (!isRel) {
        var n = src.rows().length;
        $("seCnt").textContent = g.view.length + " de " + n + " linha(s)" + (fk.length ? " (filtro)" : "");
      }
    };
    // desenha só as linhas visíveis (+ margem); espaçadores em cima/embaixo mantêm a rolagem
    g.paint = function (at0) {
      if (!g.tb) return;
      var top = typeof at0 === "number" ? at0 : el.scrollTop,
        hh = el.clientHeight,
        head = ROW_H * 2 + 8,
        a = Math.max(0, Math.floor((top - head) / ROW_H) - 15),
        b = Math.min(g.view.length, Math.ceil((top + hh) / ROW_H) + 15),
        nc = g.cols.length + 1,
        h = [];
      if (a > 0) h.push('<tr class="sp"><td colspan="' + nc + '" style="height:' + a * ROW_H + 'px"></td></tr>');
      for (var i = a; i < b; i++) {
        var r = g.view[i],
          rk = g.src.key(r),
          cls =
            (g.src.isNew(r) ? "nw " : "") +
            (g.src.isDel(r) ? "dl " : "") +
            (g.pick[rk] ? "pk " : "") +
            (g.sel && g.sel.r === i ? "cur" : "");
        h.push(
          '<tr data-r="' +
            i +
            '" class="' +
            cls +
            '"><td class="ck"><input type="checkbox" data-pk="' +
            esc(rk) +
            '"' +
            (g.pick[rk] ? " checked" : "") +
            "></td>"
        );
        for (var j = 0; j < g.cols.length; j++) {
          var c = g.cols[j],
            raw = g.src.raw(r, c.n),
            txt = shown(c, raw),
            sel = g.sel && g.sel.r === i && g.sel.c === j,
            inR = g.inRange(i, j);
          h.push(
            '<td data-c="' +
              j +
              '" class="' +
              (j === 0 ? "k1 " : "") +
              (c.kind === "list" ? "ls " : "") +
              (g.src.changed(r, c.n) ? "ch " : "") +
              (sel ? "sel " : "") +
              (inR && !sel ? "rg" : "") +
              '" title="' +
              esc(txt !== raw ? txt + " = " + raw : txt) +
              '">' +
              esc(txt) +
              "</td>"
          );
        }
        h.push("</tr>");
      }
      if (b < g.view.length)
        h.push('<tr class="sp"><td colspan="' + nc + '" style="height:' + (g.view.length - b) * ROW_H + 'px"></td></tr>');
      if (!g.view.length)
        h.push('<tr><td colspan="' + nc + '" class="ro">Nenhuma linha' + (g.only ? " com esta chave" : "") + ".</td></tr>");
      g.tb.innerHTML = h.join("");
    };
    g.inRange = function (i, j) {
      if (!g.sel || !g.anc) return false;
      var r0 = Math.min(g.sel.r, g.anc.r),
        r1 = Math.max(g.sel.r, g.anc.r),
        c0 = Math.min(g.sel.c, g.anc.c),
        c1 = Math.max(g.sel.c, g.anc.c);
      return i >= r0 && i <= r1 && j >= c0 && j <= c1;
    };
    g.range = function () {
      if (!g.sel) return null;
      var a = g.anc || g.sel;
      return { r0: Math.min(g.sel.r, a.r), r1: Math.max(g.sel.r, a.r), c0: Math.min(g.sel.c, a.c), c1: Math.max(g.sel.c, a.c) };
    };
    g.select = function (r, c, extend) {
      r = Math.max(0, Math.min(g.view.length - 1, r));
      c = Math.max(0, Math.min(g.cols.length - 1, c));
      if (extend) {
        if (!g.anc) g.anc = g.sel || { r: r, c: c };
      } else g.anc = null;
      g.sel = { r: r, c: c };
      g.scrollTo(r, c);
      g.paint();
      if (!isRel) botShow();
    };
    g.scrollTo = function (r, c) {
      var head = ROW_H * 2 + 8,
        y = head + r * ROW_H;
      if (y < el.scrollTop + head) el.scrollTop = y - head;
      else if (y + ROW_H > el.scrollTop + el.clientHeight) el.scrollTop = y + ROW_H - el.clientHeight;
      var th = el.querySelector('th[data-hc="' + c + '"]');
      if (th && c > 0) {
        var x = th.offsetLeft,
          w = th.offsetWidth;
        if (x < el.scrollLeft + 160) el.scrollLeft = Math.max(0, x - 160);
        else if (x + w > el.scrollLeft + el.clientWidth) el.scrollLeft = x + w - el.clientWidth;
      }
    };
    g.goCol = function (name) {
      var j = g.cols
        .map(function (c) {
          return c.n;
        })
        .indexOf(name);
      if (j < 0) return;
      g.select(g.sel ? g.sel.r : 0, j);
      el.focus();
    };
    // edição na célula: texto, lista (enum) ou caixinhas (bits)
    // first = 1ª tecla digitada (substitui o valor) · clickX = posição do clique (cursor de texto naquele ponto)
    g.edit = function (first, clickX) {
      if (!g.sel || !g.tb) return;
      var r = g.view[g.sel.r],
        c = g.cols[g.sel.c];
      if (!r) return;
      if (c.kind === "list") return isRel ? flash("Lista: abra esta MO em cima para editar os elementos.") : botOpenList(c.n);
      if (g.src.isDel(r)) return flash("Linha marcada para apagar: desfaça antes de editar.");
      var td = g.tb.querySelector('tr[data-r="' + g.sel.r + '"] td[data-c="' + g.sel.c + '"]');
      if (!td || td.querySelector(".ed")) return;
      var raw = g.src.raw(r, c.n);
      if (c.kind === "bits") return bitsPop(g, r, c, td);
      var inp;
      if (c.kind === "enum" && Object.keys(c.lab).length) {
        inp = document.createElement("select");
        var keys = Object.keys(c.lab).sort(function (a, b) {
          return +a - +b;
        });
        if (keys.indexOf(raw) < 0) keys.push(raw);
        inp.innerHTML = keys
          .map(function (k) {
            return (
              '<option value="' +
              esc(k) +
              '"' +
              (k === raw ? " selected" : "") +
              ">" +
              esc((c.lab[k] !== undefined ? c.lab[k] : k) + " (" + k + ")") +
              "</option>"
            );
          })
          .join("");
      } else {
        inp = document.createElement("input");
        inp.value = first !== undefined ? first : raw;
        inp.spellcheck = false;
      }
      inp.className = "ed";
      td.textContent = "";
      td.appendChild(inp);
      inp.focus();
      if (inp.tagName === "SELECT") {
        // abre a lista direto (Chrome/Edge); sem suporte, mostra as opções abertas
        try {
          inp.showPicker();
        } catch (e) {
          inp.size = Math.min(12, inp.options.length);
        }
      } else if (clickX !== undefined) {
        // cursor de texto onde clicou (2º clique na célula)
        var cs = getComputedStyle(inp),
          x = clickX - inp.getBoundingClientRect().left - parseFloat(cs.paddingLeft) - parseFloat(cs.borderLeftWidth) + inp.scrollLeft,
          v0 = inp.value,
          pos = v0.length;
        for (var q = 0; q < v0.length; q++) {
          var w0 = textW(v0.slice(0, q), cs.font),
            w1 = textW(v0.slice(0, q + 1), cs.font);
          if (x < (w0 + w1) / 2) {
            pos = q;
            break;
          }
        }
        inp.setSelectionRange(pos, pos);
      } else if (inp.select && first === undefined) inp.select();
      var done = false;
      function fin(save, move) {
        if (done) return;
        done = true;
        if (save) {
          var v = c.kind === "enum" && inp.tagName === "SELECT" ? inp.value : parseIn(c, inp.value, raw);
          if (v === null || v === undefined) flash("✖ valor não reconhecido para " + c.d);
          else {
            var bad = X.checkVal(v, c.p);
            if (bad) flash("⚠ " + c.d + ": " + bad + " (gravado assim mesmo)");
            var ch = [];
            g.src.set(r, c.n, v, ch);
            if (ch.length) commit(ch, c.d + " = " + shown(c, v));
          }
        }
        g.paint();
        el.focus();
        if (move) g.select(g.sel.r + move[0], g.sel.c + move[1]);
      }
      inp.addEventListener("keydown", function (e) {
        if (e.key === "Enter") {
          e.preventDefault();
          fin(true, [1, 0]);
        } else if (e.key === "Tab") {
          e.preventDefault();
          fin(true, [0, e.shiftKey ? -1 : 1]);
        } else if (e.key === "Escape") {
          e.preventDefault();
          fin(false);
        }
        e.stopPropagation();
      });
      inp.addEventListener("blur", function () {
        fin(true);
      });
      // colar várias linhas/colunas com a célula em edição: sai da edição e cola na grade a partir desta célula
      inp.addEventListener("paste", function (e) {
        var t = (e.clipboardData || window.clipboardData).getData("text"),
          t2 = t.replace(/(\r?\n)+$/, "");
        if (/[\t\r\n]/.test(t2)) {
          e.preventDefault();
          fin(false);
          g.paste(t);
        } else if (t2 !== t && inp.setRangeText) {
          e.preventDefault(); // 1 célula do Excel vem com quebra no fim
          inp.setRangeText(t2, inp.selectionStart, inp.selectionEnd, "end");
        }
      });
      if (inp.tagName === "SELECT")
        inp.addEventListener("change", function () {
          fin(true);
        });
    };
    // colar do Excel (tab entre colunas) ou do Notepad++ (uma linha por linha): começa na célula ativa
    g.paste = function (txt) {
      if (!g.sel) return flash("Clique primeiro na célula onde a colagem começa.");
      var lines = String(txt).replace(/\r\n?/g, "\n").split("\n");
      if (lines.length > 1 && lines[lines.length - 1] === "") lines.pop();
      var M2 = lines.map(function (l) {
        return l.split("\t");
      });
      var rg = g.range(),
        ch = [],
        bad = 0,
        skip = 0,
        extra = 0,
        off = 0;
      // destino marcado = múltiplo do que foi copiado (ex.: 5 copiadas, 10 marcadas): repete, como o Excel
      if (rg && M2.length * M2[0].length > 1) {
        var rn = rg.r1 - rg.r0 + 1,
          cn = rg.c1 - rg.c0 + 1,
          w0 = M2[0].length,
          h0 = M2.length;
        if (cn > w0 && cn % w0 === 0)
          M2 = M2.map(function (l) {
            var o = [];
            while (o.length < cn) o = o.concat(l);
            return o;
          });
        if (rn > h0 && rn % h0 === 0) for (var q = h0; q < rn; q++) M2.push(M2[q % h0]);
      }
      // um valor só e várias células marcadas: preenche todas
      if (M2.length === 1 && M2[0].length === 1 && rg && (rg.r1 > rg.r0 || rg.c1 > rg.c0)) {
        for (var i = rg.r0; i <= rg.r1; i++) for (var j = rg.c0; j <= rg.c1; j++) put(i, j, M2[0][0]);
      } else {
        // começa no canto de cima à esquerda do bloco marcado (marcou a coluna de baixo para cima também vale)
        var r0 = rg ? rg.r0 : g.sel.r,
          c0 = rg ? rg.c0 : g.sel.c;
        M2.forEach(function (row, di) {
          var i = r0 + di;
          if (i >= g.view.length) {
            extra++;
            return;
          }
          row.forEach(function (v, dj) {
            put(i, c0 + dj, v);
          });
        });
        g.sel = { r: r0, c: c0 };
      }
      function put(i, j, v) {
        var r = g.view[i],
          c = g.cols[j];
        if (!r || !c || c.kind === "list" || g.src.isDel(r)) {
          skip++;
          return;
        }
        var cur = g.src.raw(r, c.n),
          raw = parseIn(c, isNum(c) ? numTxt(v) : v, cur);
        // coluna numérica: vazio ou texto não entra (ficaria um valor que o MAE recusa)
        if (raw === null || raw === undefined || (isNum(c) && raw !== cur && !/^-?\d+(\.\d+)?$/.test(raw))) {
          bad++;
          return;
        }
        if (raw !== cur && X.checkVal(raw, c.p)) off++;
        g.src.set(r, c.n, raw, ch);
      }
      if (ch.length) commit(ch, "colagem de " + ch.length + " valor(es)");
      flash(
        (ch.length ? "Colado: " + ch.length + " valor(es) mudaram" : "Colado: nenhum valor mudou") +
          (bad ? " · " + bad + " não reconhecido(s), ficaram como estavam" : "") +
          (off ? " · ⚠ " + off + " fora da faixa (veja no Conferir)" : "") +
          (skip ? " · " + skip + " célula(s) só leitura/fora" : "") +
          (extra ? " · " + extra + " linha(s) a mais ignorada(s)" : "")
      );
      g.anc = { r: g.sel.r + Math.max(0, Math.min(M2.length, g.view.length - g.sel.r) - 1), c: g.sel.c + Math.max(0, M2[0].length - 1) };
      g.paint();
    };
    g.copy = function () {
      var rg = g.range();
      if (!rg) return "";
      var out = [];
      for (var i = rg.r0; i <= rg.r1; i++) {
        var row = [];
        for (var j = rg.c0; j <= rg.c1; j++) row.push(shown(g.cols[j], g.src.raw(g.view[i], g.cols[j].n)));
        out.push(row.join("\t"));
      }
      return out.join("\r\n");
    };
    // eventos da grade
    el.addEventListener("scroll", function () {
      requestAnimationFrame(function () {
        g.paint();
      });
    });
    el.addEventListener("mousedown", function (e) {
      var rz = e.target.closest("[data-rz]");
      if (rz) return colDrag(e, +rz.getAttribute("data-rz"));
      var td = e.target.closest("td[data-c]");
      if (!td || e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
      var tr = td.parentNode,
        ri = +tr.getAttribute("data-r"),
        cj = +td.getAttribute("data-c");
      // 2º clique na célula já escolhida: edita (cursor no ponto clicado) ou abre a lista
      if (!e.shiftKey && g.sel && g.sel.r === ri && g.sel.c === cj && !g.anc) {
        e.preventDefault();
        g.edit(undefined, e.clientX);
        return;
      }
      g.select(ri, cj, e.shiftKey);
      el.focus();
      e.preventDefault();
      var drag = function (ev) {
        var t2 = document.elementFromPoint(ev.clientX, ev.clientY),
          d2 = t2 && t2.closest && t2.closest("td[data-c]");
        if (!d2 || !el.contains(d2)) return;
        if (!g.anc) g.anc = { r: g.sel.r, c: g.sel.c };
        g.sel = { r: +d2.parentNode.getAttribute("data-r"), c: +d2.getAttribute("data-c") };
        g.paint();
      };
      var up = function () {
        document.removeEventListener("mousemove", drag);
        document.removeEventListener("mouseup", up);
      };
      document.addEventListener("mousemove", drag);
      document.addEventListener("mouseup", up);
    });
    // arrasta a borda do cabeçalho: muda a largura da coluna e guarda por MO
    function colDrag(e, j) {
      e.preventDefault();
      e.stopPropagation();
      var x0 = e.clientX,
        tbl = el.querySelector("table"),
        col = tbl.querySelectorAll("col")[j + 1],
        w0 = col.getBoundingClientRect().width || g.colW(j),
        t0 = tbl.getBoundingClientRect().width,
        w = w0;
      var mv = function (ev) {
        w = Math.max(40, Math.round(w0 + ev.clientX - x0));
        col.style.width = w + "px";
        tbl.style.width = t0 + (w - w0) + "px";
      };
      var up = function () {
        document.removeEventListener("mousemove", mv);
        document.removeEventListener("mouseup", up);
        (CW[g.src.wkey] = CW[g.src.wkey] || {})[g.cols[j].n] = w;
        cwSave();
        g.noSort = Date.now();
      };
      document.addEventListener("mousemove", mv);
      document.addEventListener("mouseup", up);
    }
    // duplo clique na borda: ajusta a largura ao maior texto da coluna (cabeçalho + linhas)
    el.addEventListener("dblclick", function (e) {
      var rz = e.target.closest("[data-rz]");
      if (!rz || !g.src) return;
      var j = +rz.getAttribute("data-rz"),
        c = g.cols[j],
        w = Math.max(textW(c.d, "600 12.5px Inter, sans-serif"), textW(c.n, "10.5px monospace"));
      g.view.slice(0, 3000).forEach(function (r) {
        w = Math.max(w, textW(shown(c, g.src.raw(r, c.n)), "12px monospace"));
      });
      (CW[g.src.wkey] = CW[g.src.wkey] || {})[c.n] = Math.min(600, Math.round(w + 24));
      cwSave();
      g.build(true);
    });
    el.addEventListener("click", function (e) {
      var th = e.target.closest("th[data-hc]");
      if (th && e.target.tagName !== "INPUT" && !e.target.closest("[data-rz]") && !(g.noSort && Date.now() - g.noSort < 300)) {
        var c = g.cols[+th.getAttribute("data-hc")];
        g.sort = g.sort && g.sort.c === c.n ? (g.sort.d > 0 ? { c: c.n, d: -1 } : null) : { c: c.n, d: 1 };
        if (!isRel) (S.sortBy = S.sortBy || {})[g.ci] = g.sort;
        g.build(true);
        return;
      }
      var pk = e.target.closest("[data-pk]");
      if (pk) {
        if (pk.checked) g.pick[pk.getAttribute("data-pk")] = 1;
        else delete g.pick[pk.getAttribute("data-pk")];
        g.paint();
      }
      var all = e.target.closest("[data-ckall]");
      if (all) {
        g.pick = {};
        if (all.checked)
          g.view.forEach(function (r) {
            g.pick[g.src.key(r)] = 1;
          });
        g.paint();
      }
    });
    var ft = 0;
    el.addEventListener("input", function (e) {
      var f = e.target.closest("[data-fc]");
      if (!f) return;
      g.filt[f.getAttribute("data-fc")] = f.value;
      if (!isRel) (S.filtBy = S.filtBy || {})[g.ci] = g.filt;
      clearTimeout(ft);
      ft = setTimeout(function () {
        var nm = f.getAttribute("data-fc"),
          pos = f.selectionStart;
        g.sel = null;
        g.build(true);
        var f2 = el.querySelector('[data-fc="' + nm + '"]');
        if (f2) {
          f2.focus();
          f2.setSelectionRange(pos, pos);
        }
      }, 250);
    });
    el.addEventListener("keydown", function (e) {
      if (e.target !== el) return;
      var k = e.key,
        ctrl = e.ctrlKey || e.metaKey;
      if (ctrl && (k === "z" || k === "Z") && !e.shiftKey) {
        e.preventDefault();
        return undo();
      }
      if (ctrl && (k === "y" || ((k === "z" || k === "Z") && e.shiftKey))) {
        e.preventDefault();
        return redo();
      }
      if (!g.sel) {
        if (/^Arrow/.test(k) && g.view.length) {
          e.preventDefault();
          g.select(0, 0);
        }
        return;
      }
      var mv = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[k];
      if (mv) {
        e.preventDefault();
        return g.select(g.sel.r + mv[0], g.sel.c + mv[1], e.shiftKey);
      }
      if (k === "PageDown" || k === "PageUp") {
        e.preventDefault();
        var n = Math.floor(el.clientHeight / ROW_H) - 3;
        return g.select(g.sel.r + (k === "PageDown" ? n : -n), g.sel.c, e.shiftKey);
      }
      if (k === "Tab") {
        e.preventDefault();
        return g.select(g.sel.r, g.sel.c + (e.shiftKey ? -1 : 1));
      }
      if (k === "Enter" || k === "F2") {
        e.preventDefault();
        return g.edit();
      }
      if (k === "Escape") {
        g.anc = null;
        return g.paint();
      }
      if (!ctrl && k.length === 1) {
        var c = g.cols[g.sel.c];
        e.preventDefault();
        // enum, bits e lista abrem a escolha; texto/número começa a digitar por cima
        return c.kind !== "enum" && c.kind !== "bits" && c.kind !== "list" ? g.edit(k) : g.edit();
      }
    });
    // Copiar/colar: vale onde está o foco (activeElement). O navegador às vezes entrega o evento na célula ou na página, não na grade —
    // por isso fica no documento, antes dos outros ouvintes (a aba 5 também ouve Ctrl+C).
    document.addEventListener(
      "copy",
      function (e) {
        if (document.activeElement !== el || !g.sel) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        e.clipboardData.setData("text/plain", g.copy());
        flash("Copiado (" + (g.range().r1 - g.range().r0 + 1) + " linha(s)).");
      },
      true
    );
    document.addEventListener(
      "paste",
      function (e) {
        if (document.activeElement !== el) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        g.paste((e.clipboardData || window.clipboardData).getData("text"));
      },
      true
    );
    return g;
  }

  // caixinhas dos bits (fieldarray): marca/desmarca e aplica
  function bitsPop(g, r, c, td) {
    var old = document.querySelector("#pane-ed .se-bits");
    if (old) old.remove();
    var raw = g.src.raw(r, c.n),
      n = Number(raw) || 0,
      box = document.createElement("div");
    box.className = "se-bits";
    box.innerHTML =
      "<b>" +
      esc(c.d) +
      "</b>" +
      (c.bits || [])
        .map(function (b, i) {
          return (
            '<label><input type="checkbox" data-bit="' +
            i +
            '"' +
            (Math.floor(n / Math.pow(2, i)) % 2 ? " checked" : "") +
            ">" +
            esc(b) +
            "</label>"
          );
        })
        .join("") +
      '<div class="ft"><button class="primary sm" type="button" data-bok>Aplicar</button><button class="ghost sm" type="button" data-bx>Cancelar</button></div>';
    pane.appendChild(box);
    var rc = td.getBoundingClientRect();
    box.style.left = Math.min(window.innerWidth - box.offsetWidth - 10, rc.left) + "px";
    box.style.top = Math.min(window.innerHeight - box.offsetHeight - 10, rc.bottom + 2) + "px";
    box.addEventListener("click", function (e) {
      if (e.target.closest("[data-bx]")) return box.remove();
      if (!e.target.closest("[data-bok]")) return;
      var v = 0;
      box.querySelectorAll("[data-bit]").forEach(function (x) {
        if (x.checked) v += Math.pow(2, +x.getAttribute("data-bit"));
      });
      box.remove();
      var ch = [];
      g.src.set(r, c.n, String(v), ch);
      if (ch.length) commit(ch, c.d);
      g.el.focus();
    });
  }

  var G = Grid($("seGrid"), false),
    R = Grid($("seGrid2"), true);

  // ---------------------------------------------------------------- painel de baixo (como no MAE)
  // abas = atributos lista da MO (ex.: SECTOREQM → SECTOREQMANTENNA): elementos da linha escolhida em cima, editáveis;
  // última aba = outras MOs da mesma seção com a mesma chave (ex.: tudo da LocalCellId escolhida)
  function botTabs() {
    if (S.cur < 0 || !S.M) return [];
    var t = clsInfo(S.cur)
      .cols.filter(function (c) {
        return c.kind === "list";
      })
      .map(function (c) {
        return "L:" + c.n;
      });
    t.push("rel");
    return t;
  }
  function botCur() {
    var t = botTabs(),
      c = S.bot[S.cur];
    return t.indexOf(c) >= 0 ? c : t[0];
  }
  function relOptions() {
    var tabs = botTabs(),
      cur = botCur(),
      key = S.cur >= 0 ? clsInfo(S.cur).key : "";
    $("seBTabs").innerHTML = tabs
      .map(function (t) {
        var lab = t === "rel" ? "Outras MOs · mesma " + key : t.slice(2);
        return '<span role="tab" data-bt="' + esc(t) + '" aria-selected="' + (t === cur) + '">' + esc(lab) + "</span>";
      })
      .join("");
    var sel = $("seRelSel");
    if (S.cur < 0 || !S.M) {
      sel.innerHTML = "";
      return botShow();
    }
    var C0 = S.M.cls[S.cur],
      opts = [];
    S.M.cls.forEach(function (C) {
      if (C.i === S.cur || C.sec !== C0.sec || !liveInsts(C).length) return;
      var f = at(liveInsts(C)[0]).arr[0];
      if (f && f.n === key) opts.push(C.i);
    });
    opts.sort(function (a, b) {
      return S.M.cls[a].name < S.M.cls[b].name ? -1 : 1;
    });
    var last = S.relSel[S.cur];
    sel.innerHTML = opts.length
      ? opts
          .map(function (ci) {
            return '<option value="' + ci + '"' + (ci === last ? " selected" : "") + ">" + esc(moLabel(ci)) + "</option>";
          })
          .join("")
      : '<option value="">(nenhuma outra MO com a chave ' + esc(key) + ")</option>";
    botShow();
  }
  function botShow() {
    var cur = botCur(),
      isList = cur && cur !== "rel",
      row = G.sel && G.view[G.sel.r];
    $("seBBtns").hidden = !isList;
    $("seRelSel").hidden = isList;
    $("seCnt2").textContent = "";
    if (S.cur < 0 || !S.M) {
      $("seRelKey").textContent = "";
      return R.showSrc(null, S.M ? "Abra uma MO." : "Abra o XML do site para começar.");
    }
    if (isList) {
      var name = cur.slice(2);
      if (!row) {
        $("seRelKey").textContent = "";
        return R.showSrc(null, "Escolha uma linha em cima para ver a lista " + name + " dela.");
      }
      var key = clsInfo(S.cur).key;
      $("seRelKey").textContent = name + " de " + key + " = " + G.src.raw(row, key);
      var pk = G.src.key(row) + "|" + name;
      if (R.src && R.src.pkey === pk) R.refresh();
      else R.showSrc(listSrc(row, name, S.cur));
      $("seCnt2").textContent = R.view.length + " elemento(s)";
      return;
    }
    var sel = $("seRelSel"),
      ci = sel.value === "" ? -1 : +sel.value;
    if (ci < 0 || !row) {
      $("seRelKey").textContent = ci < 0 ? "" : "escolha uma linha em cima";
      return R.showSrc(null, ci < 0 ? "Nenhuma outra MO com a mesma chave." : "Escolha uma linha em cima.");
    }
    var k2 = clsInfo(S.cur).key,
      val = G.src.raw(row, k2);
    $("seRelKey").textContent = k2 + " = " + val;
    if (R.ci !== ci || !R.only || R.only.val !== val || R.src.list) R.show(ci, { col: k2, val: val });
  }
  // abre embaixo a aba da lista (2º clique / Enter numa célula lista em cima)
  function botOpenList(name) {
    S.bot[S.cur] = "L:" + name;
    relOptions();
    R.el.focus();
    if (R.view.length && !R.sel) R.select(0, 0);
  }
  $("seBTabs").addEventListener("click", function (e) {
    var t = e.target.closest("[data-bt]");
    if (!t || S.cur < 0) return;
    S.bot[S.cur] = t.getAttribute("data-bt");
    R.src = null;
    relOptions();
  });
  $("seRelSel").addEventListener("change", function () {
    S.relSel[S.cur] = +this.value;
    R.ci = -1;
    botShow();
  });
  // elementos da lista: + Adicionar (cópia do escolhido) e Apagar
  $("seAdd2").onclick = function () {
    var src = R.src;
    if (!src || !src.list) return flash("Escolha uma linha em cima.");
    var E = src.els(),
      b = R.sel && R.view[R.sel.r] ? E[R.view[R.sel.r].i] : E[E.length - 1];
    if (!b) return flash("A lista está vazia: não há elemento para copiar.");
    var ne = clone(E),
      ch = [];
    ne.push(clone(b));
    src.put(ne, ch);
    commit(ch, "elemento novo em " + src.list + " (cópia): troque o que precisar");
    R.select(R.view.length - 1, 0);
    R.el.focus();
  };
  $("seDel2").onclick = function () {
    var src = R.src;
    if (!src || !src.list) return;
    var ks = Object.keys(R.pick);
    if (!ks.length && R.sel && R.view[R.sel.r]) ks = ["e" + R.view[R.sel.r].i];
    if (!ks.length) return flash("Marque os elementos (caixinha à esquerda) ou clique numa célula.");
    var E = src.els(),
      ne = E.filter(function (x, i) {
        return ks.indexOf("e" + i) < 0;
      });
    if (!ne.length) return flash("A lista precisa de pelo menos 1 elemento (o MAE não aceita a lista vazia).");
    var ch = [];
    src.put(ne, ch);
    R.pick = {};
    R.sel = null;
    commit(ch, E.length - ne.length + " elemento(s) apagado(s) de " + src.list);
  };

  // ---------------------------------------------------------------- adicionar / apagar linhas
  // ---------------------------------------------------------------- MOs que nascem com a célula
  // Ao criar/apagar uma Cell (LTE), NRCell ou NRDUCell, as MOs de parâmetro da célula (CellAlgoSwitch, CellDrxPara…) vão junto,
  // como o eNodeB/gNodeB faz no ADD CELL. Critério (a confirmar no MAE): mesma seção, 1º atributo = chave da célula,
  // o mesmo nº de instâncias (≥ 1; ex.: 1 por QCI) em TODAS as células do XML e sem comando ADD na base MML
  // (só SET/MOD/LST = criada sozinha). Copia todas as instâncias da célula modelo.
  var CELL_MOS = ["Cell", "NRCell", "NRDUCell"];
  function isCellMo(ci) {
    var C = S.M.cls[ci];
    return CELL_MOS.indexOf(C.name) >= 0 && S.M.secs[C.sec].type !== "NODE";
  }
  // kv = valor da chave da célula modelo → { auto: [{ci, insts}], addMos: [nomes com ADD que têm essa chave], partial: [nomes só em parte das células] }
  function cellFamily(ci, kv) {
    var C = S.M.cls[ci],
      key = clsInfo(ci).key,
      cells = liveInsts(C).map(function (i) {
        return String(at(i).map[key] ? at(i).map[key].v : "");
      }),
      out = { auto: [], addMos: [], partial: [] };
    S.M.cls.forEach(function (C2) {
      if (C2 === C || C2.sec !== C.sec) return;
      var L = liveInsts(C2);
      if (!L.length) return;
      var f = at(L[0]).arr[0];
      if (!f || f.n !== key) return;
      var cnt = {},
        mine = [];
      L.forEach(function (i) {
        var a = at(i).map[key],
          v = a ? String(a.v) : "";
        cnt[v] = (cnt[v] || 0) + 1;
        if (v === String(kv)) mine.push(i);
      });
      var bm = baseMo(C2.i);
      if (!bm || bm.add) {
        if (mine.length) out.addMos.push(C2.name);
        return;
      }
      var same = cells.every(function (v) {
        return cnt[v] && cnt[v] === cnt[cells[0]];
      });
      if (!same || !mine.length) {
        if (
          mine.length ||
          cells.some(function (v) {
            return cnt[v];
          })
        )
          out.partial.push(C2.name);
        return;
      }
      out.auto.push({ ci: C2.i, insts: mine });
    });
    return out;
  }
  // aviso curto: o que ficou de fora (lista completa no console)
  function famNote(fam) {
    function few(L) {
      return L.slice(0, 5).join(", ") + (L.length > 5 ? "…" : "");
    }
    if (fam.addMos.length || fam.partial.length) console.info("Aba 17 · MOs de célula de fora:", fam);
    return (
      (fam.addMos.length ? " · " + fam.addMos.length + " com ADD próprio ficaram de fora (" + few(fam.addMos) + ")" : "") +
      (fam.partial.length ? " · " + fam.partial.length + " só em parte das células ficaram de fora (" + few(fam.partial) + ")" : "")
    );
  }
  function famCount(fam) {
    return fam.auto.reduce(function (n, x) {
      return n + x.insts.length;
    }, 0);
  }

  $("seAdd").onclick = function () {
    if (S.cur < 0) return flash("Abra uma MO primeiro.");
    var C = S.M.cls[S.cur],
      L = liveInsts(C);
    if (!L.length) return flash("Esta MO não tem nenhuma instância para servir de modelo.");
    var base = G.sel && G.view[G.sel.r] ? G.view[G.sel.r] : null,
      tpl = base ? (base.o ? base.o : tplInst(base.a)) : L[L.length - 1],
      vals = {};
    if (base && base.a)
      Object.keys(base.a.vals).forEach(function (k) {
        vals[k] = base.a.vals[k];
      });
    var id =
        S.ed.add.reduce(function (m, x) {
          return Math.max(m, x.id);
        }, 0) + 1,
      A = { id: id, ci: S.cur, tpl: tpl.s, vals: vals, cm: {} };
    S.ed.add.push(A);
    var ch = [{ k: "n:" + id, b: undefined, a: JSON.parse(JSON.stringify(A)) }],
      fam = null;
    // Cell nova: leva junto as MOs que nascem com a célula, copiadas da célula modelo
    if (isCellMo(S.cur)) {
      var key = clsInfo(S.cur).key,
        kv = at(tpl).map[key] ? at(tpl).map[key].v : "";
      fam = cellFamily(S.cur, kv);
      fam.auto.forEach(function (x) {
        x.insts.forEach(function (inst) {
          var A2 = { id: ++id, ci: x.ci, tpl: inst.s, vals: {}, cm: {}, link: A.id, lk: key };
          S.ed.add.push(A2);
          ch.push({ k: "n:" + A2.id, b: undefined, a: JSON.parse(JSON.stringify(A2)) });
        });
      });
    }
    commit(ch, "linha nova em " + C.name);
    var idx = G.view.length - 1;
    G.view.forEach(function (r, i) {
      if (r.a && r.a.id === id) idx = i;
    });
    G.select(idx, 0);
    G.el.focus(); // já pode digitar a chave nova
    flash(
      "Linha nova (cópia da " +
        (base ? "selecionada" : "última") +
        "): troque a chave (" +
        clsInfo(S.cur).key +
        ") e o que precisar." +
        (fam ? " " + famCount(fam) + " linhas de " + fam.auto.length + " MOs da célula foram junto (seguem a chave)." + famNote(fam) : "")
    );
  };
  $("seDel").onclick = function () {
    var ks = Object.keys(G.pick);
    if (!ks.length && G.sel && G.view[G.sel.r]) ks = [rowKey(G.view[G.sel.r])];
    if (!ks.length) return flash("Marque as linhas (caixinha à esquerda) ou clique numa célula da linha.");
    var ch = [],
      nAuto = 0,
      note = "";
    ks.forEach(function (k) {
      if (k.charAt(0) === "o") {
        var s = k.slice(1);
        delO(s);
        // Cell apagada: as MOs que nasceram com ela vão junto
        if (isCellMo(S.cur)) {
          var inst = S.M.cls[S.cur].insts.filter(function (x) {
              return String(x.s) === s;
            })[0],
            key = clsInfo(S.cur).key,
            fam = inst && at(inst).map[key] ? cellFamily(S.cur, at(inst).map[key].v) : null;
          if (fam) {
            fam.auto.forEach(function (x) {
              x.insts.forEach(function (i) {
                delO(String(i.s));
              });
            });
            nAuto += famCount(fam);
            note = famNote(fam);
          }
        }
      } else {
        var A = addById(+k.slice(1));
        if (A) {
          delA(A);
          S.ed.add
            .filter(function (x) {
              return x.link === A.id;
            })
            .forEach(function (x) {
              delA(x);
              nAuto++;
            });
        }
      }
    });
    function delO(s) {
      if (S.ed.del[s]) return;
      applyK("d:" + s, 1);
      ch.push({ k: "d:" + s, b: undefined, a: 1 });
    }
    function delA(A) {
      var cp = JSON.parse(JSON.stringify(A));
      applyK("n:" + A.id, undefined);
      ch.push({ k: "n:" + A.id, b: cp, a: undefined });
    }
    G.pick = {};
    commit(ch, ks.length + " linha(s) apagada(s)" + (nAuto ? " + " + nAuto + " MOs da célula junto" + note : ""));
  };
  $("seClrF").onclick = function () {
    G.filt = {};
    if (S.filtBy) delete S.filtBy[G.ci];
    G.build(true);
  };
  $("seUndo").onclick = undo;
  $("seRedo").onclick = redo;
  // Ctrl+Z / Ctrl+Y com a aba na tela e fora de campos
  // Ctrl+V com o foco fora da grade (clicou num botão, por exemplo): cola na grade de cima a partir da célula escolhida
  document.addEventListener("paste", function (e) {
    if (pane.hidden || !S.M || !G.sel) return;
    var ae = document.activeElement;
    if (ae && ae !== document.body && ae.tagName !== "BUTTON") return;
    e.preventDefault();
    G.paste((e.clipboardData || window.clipboardData).getData("text"));
  });
  document.addEventListener("keydown", function (e) {
    if (pane.hidden || !S.M || !(e.ctrlKey || e.metaKey)) return;
    var ae = document.activeElement;
    if (ae && (ae === G.el || ae === R.el || /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName))) return;
    var k = String(e.key).toLowerCase();
    if (k === "z" && !e.shiftKey) {
      e.preventDefault();
      undo();
    } else if (k === "y" || (k === "z" && e.shiftKey)) {
      e.preventDefault();
      redo();
    }
  });

  // ---------------------------------------------------------------- gerar XML e conferir
  function fid() {
    var s = String(Math.floor(Date.now() / 1000)),
      cs = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
    while (s.length < 24) s += cs[Math.floor(Math.random() * cs.length)];
    return s;
  }
  function genXml() {
    // MOs que nasceram com uma Cell nova: grava a chave da Cell nelas (se a Cell foi apagada, elas somem)
    var ed = clone(S.ed);
    ed.add = ed.add
      .filter(function (A) {
        return !A.link || addById(A.link);
      })
      .map(function (A) {
        if (A.link) A.vals[A.lk] = rawOf({ a: addById(A.link) }, A.lk);
        return A;
      });
    return X.build(S.M, ed, { fid: $("seFid").checked ? fid() : "", sha256: CV.sha256, latin1: CV.latin1 });
  }
  $("seGen").onclick = function () {
    if (!S.M) return flash("Abra o XML do site primeiro.");
    var t0 = Date.now(),
      r = genXml(),
      bytes = CV.latin1(r.text),
      nm = outName(),
      a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([bytes], { type: "application/xml" }));
    a.download = nm;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 2000);
    flash("⬇ " + nm + " · " + countChanges() + " mudança(s) · CRC " + r.crc.slice(0, 12) + "… (" + (Date.now() - t0) + " ms)");
  };
  // conferência: CRC, XML bem formado, faixas/enums da base MML, chave repetida e linha nova sem trocar a chave
  // transmissão (caso SR-CE07CW, 12/2026): DEVIP em Loopback só com máscara /32, e todo IP local usado em SCTPLNK, SCTPHOST,
  // USERPLANEHOST e OMCH tem de existir no DEVIP/IPADDR4 — senão sobrou IP do site modelo. Devolve [[ok, texto]…]
  function ipCheck(M2) {
    var rows = function (mo) {
        var L = [];
        M2.cls.forEach(function (C) {
          if (C.name !== mo || M2.secs[C.sec].type !== "NODE") return;
          C.insts.forEach(function (i) {
            if (i.empty) return;
            var o = {};
            X.attrs(M2, i).forEach(function (a) {
              if (!a.list) o[a.n] = a.v;
            });
            L.push(o);
          });
        });
        return L;
      },
      dev = rows("DEVIP"),
      have = {},
      left = {},
      out = [];
    dev.concat(rows("IPADDR4")).forEach(function (r) {
      have[r.IP] = 1;
    });
    if (!Object.keys(have).length) return out;
    var loop = dev.filter(function (r) {
      return r.PT === "6" && r.MASK !== "255.255.255.255";
    });
    out.push([
      !loop.length,
      loop.length
        ? "DEVIP em Loopback precisa de máscara 255.255.255.255: " +
          loop
            .map(function (r) {
              return esc(r.IP + " está com " + r.MASK);
            })
            .join(", ")
        : "Máscara dos IPs em Loopback: /32"
    ]);
    [
      ["SCTPLNK", "LOCIP"],
      ["SCTPHOST", "SIGIP1V4"],
      ["USERPLANEHOST", "LOCIPV4"],
      ["OMCH", "IP"]
    ].forEach(function (k) {
      rows(k[0]).forEach(function (r) {
        var ip = r[k[1]];
        if (!ip || ip === "0.0.0.0" || have[ip]) return;
        var t = k[0] + "." + k[1] + " = " + ip;
        left[t] = (left[t] || 0) + 1;
      });
    });
    // o MAE recusa: "The peer IP address of a USERPLANEPEER MO must be different from the IP address in any configured DEVIP MO"
    var self = rows("USERPLANEPEER").filter(function (r) {
      return have[r.PEERIPV4];
    });
    out.push([
      !self.length,
      self.length
        ? "USERPLANEPEER com IP do próprio site (o MAE recusa). Apague na MO USERPLANEPEER e na lista USERPLANEPEERREFS do EPGROUP: " +
          self
            .map(function (r) {
              return esc("UPPEERID " + r.UPPEERID + " = " + r.PEERIPV4);
            })
            .join(", ")
        : "Nenhum USERPLANEPEER com IP do próprio site"
    ]);
    var L = Object.keys(left);
    out.push([
      !L.length,
      L.length
        ? "IP local que não existe no DEVIP (sobrou do site modelo?): <ul><li>" +
          L.map(function (t) {
            return esc(t) + " · " + left[t] + " linha(s)";
          }).join("</li><li>") +
          "</li></ul>"
        : "IPs locais de SCTPLNK, SCTPHOST, USERPLANEHOST e OMCH existem no DEVIP"
    ]);
    return out;
  }
  $("seCheck").onclick = function () {
    if (!S.M) return flash("Abra o XML do site primeiro.");
    var r = genXml(),
      it = [],
      bad = 0;
    var M2 = X.parse(r.text, CV.sha256, CV.latin1);
    it.push([M2.crcOk, "CRC (SHA-256) do XML novo confere: 0x" + r.crc.slice(0, 16) + "…"]);
    var dp = null;
    try {
      dp = new DOMParser().parseFromString(r.text, "application/xml");
    } catch (e) {}
    var perr = dp && dp.getElementsByTagName("parsererror")[0];
    it.push([
      !perr,
      perr ? "XML mal formado: " + perr.textContent.slice(0, 200) : "XML bem formado (" + (r.text.length / 1048576).toFixed(1) + " MB)"
    ]);
    it.push([M2.cls.length === S.M.cls.length, "MOs no arquivo novo: " + M2.cls.length + " (original " + S.M.cls.length + ")"]);
    // identidade do site: NE × NODE, cabeçalho das funções e nome antigo que sobrou
    var x0 = neAttr(),
      nd = nodeAttr(),
      nmNow = neName(),
      ndNow = nd ? String(rawOf({ o: nd.inst }, "NODENAME")) : nmNow;
    it.push([
      ndNow === nmNow,
      ndNow === nmNow
        ? "Nome do elemento de rede igual em NE e NODE: " + esc(nmNow)
        : "Nome diferente: NE.NENAME = " + esc(nmNow) + " e NODE.NODENAME = " + esc(ndNow)
    ]);
    var badId = M2.secs.filter(function (s, si) {
      var m = /^(\w+)=(.*)$/.exec(s.id),
        C = M2.cls.filter(function (c) {
          return c.sec === si && c.name === s.type;
        })[0],
        i0 =
          C &&
          C.insts.filter(function (q) {
            return !q.empty;
          })[0],
        a =
          i0 &&
          m &&
          s.type !== "NODE" &&
          X.attrs(M2, i0).filter(function (q) {
            return q.n === m[1];
          })[0];
      return a && X.enc(a.v) !== m[2];
    });
    if (badId.length)
      it.push([
        false,
        "Cabeçalho da seção com nome diferente da MO: " +
          badId
            .map(function (s) {
              return esc(s.id);
            })
            .join(", ")
      ]);
    var old = x0
      ? String(x0.a.v)
          .trim()
          .replace(/^[A-Z0-9]{2}-/i, "")
      : "";
    if (x0 && nmNow !== String(x0.a.v).trim() && old.length > 3 && nmNow.indexOf(old) < 0) {
      var left = r.text.split(old).length - 1;
      it.push([
        !left,
        left
          ? "O nome antigo “" +
            esc(old) +
            "” ainda aparece " +
            left +
            " vez(es) (eNodeB/gNodeB Name, User Label, Cell Name…). Troque se fizer parte da mudança."
          : "O nome antigo não aparece mais no XML"
      ]);
    }
    ipCheck(M2).forEach(function (x) {
      it.push(x);
    });
    // valores mudados × base MML
    var vbad = [];
    S.M.cls.forEach(function (C) {
      var info = null;
      rowsOf(C.i).forEach(function (rw) {
        if (isDel(rw)) return;
        var names = rw.a ? Object.keys(rw.a.vals) : null;
        if (!names) {
          var any = at(rw.o).arr.some(function (a) {
            return !a.list && S.ed.vals[a.vs];
          });
          if (!any) return;
          names = at(rw.o)
            .arr.filter(function (a) {
              return !a.list && S.ed.vals[a.vs];
            })
            .map(function (a) {
              return a.n;
            });
        }
        info = info || clsInfo(C.i);
        names.forEach(function (n) {
          var col = info.cols.filter(function (c) {
              return c.n === n;
            })[0],
            v = rawOf(rw, n),
            m = col ? X.checkVal(v, col.p) : "";
          if (m) vbad.push(C.name + "." + n + " = " + v + ": " + m);
        });
      });
    });
    it.push([
      !vbad.length,
      vbad.length
        ? vbad.length + " valor(es) fora da base MML:<ul><li>" + vbad.slice(0, 30).map(esc).join("</li><li>") + "</li></ul>"
        : "Valores mudados dentro das faixas/enums da base MML (aba 16)"
    ]);
    // chave repetida nas MOs com linha nova
    var dup = [];
    var cis = {};
    S.ed.add.forEach(function (A) {
      cis[A.ci] = 1;
    });
    Object.keys(cis).forEach(function (ci) {
      var info = clsInfo(+ci),
        seen = {};
      rowsOf(+ci).forEach(function (rw) {
        if (isDel(rw)) return;
        var kv = rawOf(rw, info.key);
        if (seen[kv]) dup.push(S.M.cls[ci].name + " " + info.key + "=" + kv);
        seen[kv] = 1;
      });
    });
    it.push([
      !dup.length,
      dup.length
        ? "Chave repetida (linha nova sem trocar a chave?): " + dup.slice(0, 20).map(esc).join(", ")
        : "Nenhuma chave repetida nas MOs com linha nova"
    ]);
    it.forEach(function (x) {
      if (!x[0]) bad++;
    });
    var box = document.createElement("div");
    box.className = "se-rep";
    box.innerHTML =
      "<h3>" +
      (bad ? "⚠ " + bad + " ponto(s) para olhar" : "✔ Tudo certo") +
      "</h3><ul>" +
      it
        .map(function (x) {
          return '<li class="' + (x[0] ? "ok" : "bad") + '">' + (x[0] ? "✔ " : "✖ ") + x[1] + "</li>";
        })
        .join("") +
      '</ul><p class="muted u-fs-12">Esta conferência é local (arquivo, CRC e base MML). A conferência completa de dependências entre MOs é a do MAE: importe o XML na Planned Area e rode <b>Check NE Data</b> (Deployment › Data Management) antes de mandar para o site.</p><button class="primary sm" type="button">Fechar</button>';
    pane.appendChild(box);
    box.querySelector("button").onclick = function () {
      box.remove();
    };
  };

  // ---------------------------------------------------------------- altura (tela cheia) e divisórias arrastáveis
  function fit() {
    var app = $("seApp");
    if (pane.hidden) return;
    var top = app.getBoundingClientRect().top + window.scrollY,
      h = Math.max(520, window.innerHeight - top - 12);
    app.style.height = h + "px";
    G.paint();
    R.paint();
  }
  window.addEventListener("resize", fit);
  paintIdle();
  function dragSplit(bar, fn) {
    bar.addEventListener("mousedown", function (e) {
      e.preventDefault();
      var mv = function (ev) {
          fn(ev);
        },
        up = function () {
          document.removeEventListener("mousemove", mv);
          document.removeEventListener("mouseup", up);
          G.paint();
          R.paint();
        };
      document.addEventListener("mousemove", mv);
      document.addEventListener("mouseup", up);
    });
  }
  dragSplit($("seSplitV"), function (e) {
    var l = $("seLeft"),
      x = e.clientX - l.getBoundingClientRect().left;
    l.style.width = Math.max(240, Math.min(700, x)) + "px";
  });
  dragSplit($("seSplitL"), function (e) {
    var b = pane.querySelector(".se-sites"),
      y = e.clientY - b.getBoundingClientRect().top;
    b.style.height = Math.max(80, y) + "px";
  });
  dragSplit($("seSplitR"), function (e) {
    var b = pane.querySelector(".se-rel"),
      y = b.getBoundingClientRect().bottom - e.clientY;
    b.style.height = Math.max(80, y) + "px";
  });

  G.show(-1);
  R.show(-1);
  renderSites();
  window.SITE_EDIT = {
    onShow: function () {
      setTimeout(fit, 0);
      if (!$("seNavSet").hidden || GR.list.some(g => g.dirty)) grSync();
      clSync();
    },
    openText: openText,
    _t: { S: S, G: G, R: R, clsInfo: clsInfo, rowsOf: rowsOf, rawOf: rawOf, genXml: genXml, undo: undo, redo: redo, loadBase: loadBase }
  };
})();
