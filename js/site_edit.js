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
  //   G = grade de cima, R = grade das MOs ligadas · AC cache de atributos por instância · CI cache por classe (colunas, enums)
  //   DB base MML (data/mml) por seção: { NODE:{CLASSE:{d,g,p:{nome minúsculo: parâmetro}}}, eNodeBFunction:{…} }
  var S = { id: null, file: "", M: null, ed: null, undo: [], redo: [], tabs: [], cur: -1, relSel: {} },
    AC = new WeakMap(),
    CI = {},
    DB = null,
    DBP = null;
  var SEC_BASE = { NODE: ["comm"], eNodeBFunction: ["enodeb", "comm"], NodeBFunction: ["nodeb", "comm"], gNodeBFunction: [] };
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
      site: S.M.site,
      file: S.file,
      ver: S.M.head.neversion || "",
      size: S.M.text.length,
      created: S.created,
      updated: Date.now(),
      ed: S.ed,
      nch: countChanges()
    };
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
        var old = all.slice(MAX_SITES);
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
    var parts = ["comm", "enodeb", "nodeb"],
      raw = {};
    DBP = Promise.all(
      parts.map(function (p) {
        return fetch("data/mml/" + p + "/index.json?v=20261213a")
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
          if (pri[m[1]] < o.pr) {
            o.pr = pri[m[1]];
            o.d = String(c.d || "").replace(/^(Add|Set|Modify|List|Display)\s+/i, "");
            o.g = c.g || o.g;
            o.h = c.h;
            o.src = p;
          }
          (c.p || []).forEach(function (q) {
            var nk = String(q.n).toLowerCase();
            if (!o.p[nk]) o.p[nk] = q;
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
      var p = bm && bm.p[c.n.toLowerCase()];
      c.p = p || null;
      c.d = (p && p.d) || c.n;
      c.kind = c.list ? "list" : p ? (p.t === "enum" ? "enum" : p.t === "fieldarray" ? "bits" : p.t || "num") : "";
      c.lab = {}; // valor → rótulo (comentários do XML e base)
      if (p && p.t === "enum" && p.e)
        p.e.forEach(function (e, i) {
          c.lab[String(i)] = e[1] || e[0];
        });
      c.bits =
        p && p.f
          ? p.f.map(function (f) {
              return f[0];
            })
          : null;
    });
    // aprende rótulos dos comentários (até 400 instâncias)
    L.slice(0, 400).forEach(function (inst) {
      at(inst).arr.forEach(function (a) {
        if (!a.c || a.list) return;
        var col = cols.filter(function (c) {
          return c.n === a.n;
        })[0];
        if (!col) return;
        if (/:(On|Off)\b/.test(a.c)) {
          col.kind = "bits";
          if (!col.bitsC) col.bitsC = X.bitNames(a.c);
        } else {
          if (!col.kind) col.kind = "enum";
          col.lab[a.v] = a.c;
        }
      });
    });
    cols.forEach(function (c) {
      if (c.kind === "bits") c.bits = c.bitsC || c.bits || [];
    });
    var info = { cols: cols, bm: bm, name: C.name, disp: bm && bm.d ? bm.d : C.name, key: cols[0] ? cols[0].n : "" };
    CI[ci] = info;
    return info;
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
      if (a.list) return X.listTxt(a);
      var e = S.ed.vals[a.vs];
      return e ? e.v : a.v;
    }
    if (Object.prototype.hasOwnProperty.call(r.a.vals, col)) return r.a.vals[col];
    var tp = tplInst(r.a),
      b = tp && at(tp).map[col];
    return b ? (b.list ? X.listTxt(b) : b.v) : "";
  }
  function changed(r, col) {
    if (r.a) return Object.prototype.hasOwnProperty.call(r.a.vals, col);
    var a = at(r.o).map[col];
    return !!(a && !a.list && S.ed.vals[a.vs]);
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
          if (String(e[0]).toLowerCase() === low) hit = String(i);
        });
      return hit;
    }
    if (col.kind === "bits") return X.bitsParse(s, col.bits || [], cur);
    return s;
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
        A.vals[p[2]] = v.v;
        if (v.cm !== undefined) A.cm[p[2]] = v.cm;
        else delete A.cm[p[2]];
      }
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
  function addById(id) {
    return (
      S.ed.add.filter(function (x) {
        return x.id === id;
      })[0] || null
    );
  }
  function commit(ch, what) {
    if (!ch.length) return;
    S.undo.push({ ch: ch, what: what });
    if (S.undo.length > 500) S.undo.shift();
    S.redo = [];
    after(what);
  }
  function after(what) {
    saveSoon();
    paintTop();
    G.refresh();
    R.refresh();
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
  function countChanges() {
    if (!S.ed) return 0;
    return (
      Object.keys(S.ed.vals).length +
      Object.keys(S.ed.del).length +
      S.ed.add.reduce(function (n, A) {
        return n + 1 + Object.keys(A.vals).length;
      }, 0)
    );
  }

  // ---------------------------------------------------------------- tela
  pane.innerHTML =
    '<div class="se-app" id="seApp">' +
    '<div class="se-top"><div class="se-tt"><b>Edição de site</b><span id="seFile" class="muted">nenhum XML aberto — arraste o CFGDATA.XML aqui ou clique em Abrir</span></div>' +
    '<div class="se-act"><button class="ghost sm" type="button" id="seOpen" title="Abrir o XML de configuração do site (CFGDATA.XML exportado do MAE)">📂 Abrir XML…</button><input type="file" id="seFileIn" accept=".xml,.XML" hidden>' +
    '<button class="ghost sm" type="button" id="seUndo" title="Desfazer a última mudança (Ctrl+Z)">↶ Desfazer</button><button class="ghost sm" type="button" id="seRedo" title="Refazer (Ctrl+Y)">↷ Refazer</button>' +
    '<button class="ghost sm" type="button" id="seCheck" title="Confere o XML novo: CRC, XML bem formado, faixas/enums da base MML, chave repetida nas linhas novas">✓ Conferir</button>' +
    '<label class="se-chk" title="Grava um FID novo no cabeçalho (como a aba 14). Desmarcado: mantém o FID do arquivo"><input type="checkbox" id="seFid" checked> FID novo</label>' +
    '<button class="primary sm" type="button" id="seGen" title="Gera o XML com as mudanças e o CRC (SHA-256) recalculado">⬇ Gerar XML</button>' +
    '<span id="seStat" class="muted u-fs-12"></span></div></div>' +
    '<div class="se-body"><div class="se-left" id="seLeft">' +
    '<div class="se-box se-sites"><div class="se-bh">Sites (últimos ' +
    MAX_SITES +
    ')</div><div class="se-sl" id="seSites"></div></div>' +
    '<div class="se-split-h" id="seSplitL" title="Arraste para mudar a altura"></div>' +
    '<div class="se-box se-nav"><div class="se-sub" role="tablist"><span role="tab" data-nav="grp" aria-selected="false">Object Group</span><span role="tab" data-nav="src" aria-selected="true">Pesquisa</span></div>' +
    '<div class="se-navp" id="seNavGrp" hidden><input type="search" id="seGrpQ" placeholder="Filtrar MO…" spellcheck="false"><label class="se-chk u-fs-12"><input type="checkbox" id="seGrpEmpty"> mostrar MOs sem instância</label><div class="se-tree" id="seTree"></div></div>' +
    '<div class="se-navp" id="seNavSrc"><div class="se-sq"><select id="seSrcBy"><option value="ao">Por atributo e por objeto</option><option value="a">Por atributo</option><option value="o">Por objeto</option></select><input type="search" id="seSrcQ" placeholder="Pesquisar (ex.: pci, CellName, NCell)" spellcheck="false"></div>' +
    '<div class="se-tw"><table class="se-res" data-tbx="off"><thead><tr><th>Atributo</th><th>Objeto (MO)</th></tr></thead><tbody id="seRes"></tbody></table></div></div></div></div>' +
    '<div class="se-split-v" id="seSplitV" title="Arraste para mudar a largura"></div>' +
    '<div class="se-right"><div class="se-tabs" id="seTabs" role="tablist"></div>' +
    '<div class="se-bar"><button class="ghost sm" type="button" id="seAdd" title="Nova linha copiando a linha selecionada (ou a última)">+ Adicionar</button><button class="danger sm" type="button" id="seDel" title="Apaga as linhas marcadas (as novas somem; as lidas saem do XML)">Apagar</button>' +
    '<button class="ghost sm" type="button" id="seClrF" title="Limpar filtros das colunas">Limpar filtros</button><span class="se-hint">Clique numa célula e cole (Ctrl+V) do Excel ou do Notepad++: cada linha colada vai para uma linha da grade. Duplo clique ou Enter edita · Ctrl+C copia.</span><span id="seCnt" class="muted u-fs-12"></span></div>' +
    '<div class="se-grid" id="seGrid" tabindex="0"></div>' +
    '<div class="se-split-h" id="seSplitR" title="Arraste para mudar a altura"></div>' +
    '<div class="se-rel"><div class="se-relh"><b>MOs ligadas</b><span class="muted u-fs-12" id="seRelKey"></span><select id="seRelSel"></select></div><div class="se-grid se-grid2" id="seGrid2" tabindex="0"></div></div>' +
    '</div></div><div class="se-drop" id="seDrop" hidden>Solte o XML do site aqui</div><div class="se-flash" id="seFlash"></div></div>';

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
    "#pane-ed .se-site{display:grid;grid-template-columns:1fr auto;gap:2px 8px;padding:6px 10px;border-bottom:1px solid var(--c-line2);cursor:pointer;font-size:12.5px}",
    "#pane-ed .se-site:hover{background:var(--c-alt)}",
    "#pane-ed .se-site.on{background:var(--c-info-bg);box-shadow:inset 3px 0 0 var(--c-accent)}",
    "#pane-ed .se-site b{font-family:var(--mono)}",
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
    "#pane-ed input[type=search],#pane-ed select{padding:6px 8px;border:1px solid var(--c-border);border-radius:6px;font:13px var(--font);background:var(--c-surface);color:var(--c-text);min-width:0}",
    "#pane-ed input[type=search]:focus,#pane-ed select:focus{outline:none;border-color:var(--c-accent);box-shadow:0 0 0 3px color-mix(in srgb,var(--c-accent) 15%,transparent)}",
    "#pane-ed .se-sq{display:grid;grid-template-columns:auto 1fr;gap:6px}",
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
    "#pane-ed .se-relh{display:flex;align-items:center;gap:10px;padding:6px 8px;flex:none}",
    "#pane-ed .se-relh select{max-width:420px}",
    "#pane-ed table.sg{border-collapse:separate;border-spacing:0;font-size:12.5px;table-layout:fixed}",
    "#pane-ed table.sg th,#pane-ed table.sg td{border-right:1px solid var(--c-line2);border-bottom:1px solid var(--c-line2);padding:0 6px;height:" +
      (ROW_H - 1) +
      "px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:260px}",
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
    "#pane-ed table.sg td.ch{background:var(--c-warnbg)}",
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
  function flash(msg) {
    var f = $("seFlash");
    f.textContent = msg;
    f.classList.add("on");
    clearTimeout(flT);
    flT = setTimeout(function () {
      f.classList.remove("on");
    }, 2600);
  }
  function paintStatus(t) {
    $("seStat").textContent = S.M ? countChanges() + " mudança(s) · " + t : "";
  }
  function paintTop() {
    if (!S.M) return;
    var h = S.M.head;
    $("seFile").textContent =
      S.M.site +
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
  function readFile(f) {
    return new Promise(function (ok, ko) {
      var r = new FileReader();
      r.onload = function () {
        ok(r.result);
      };
      r.onerror = function () {
        ko(r.error);
      };
      r.readAsText(f, "ISO-8859-1"); // o XML do MAE é ISO-8859-1: 1 byte = 1 caractere (o CRC depende disso)
    });
  }
  function openText(text, file, rec) {
    if (!/<spec:BACKUPCFG|<spec:syndata/.test(text.slice(0, 4000)))
      throw new Error("Não parece o XML de configuração do MAE (CFGDATA.XML).");
    var M = X.parse(text, CV && CV.sha256, CV && CV.latin1);
    S.M = M;
    S.file = file;
    S.ed = rec && rec.ed ? rec.ed : { vals: {}, del: {}, add: [] };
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
    S.id = rec ? rec.id : M.site + "|" + Date.now();
    S.created = rec ? rec.created : Date.now();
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
      .then(function (text) {
        var M = openText(text, f.name, null);
        var rec = {
          id: S.id,
          site: M.site,
          file: f.name,
          ver: M.head.neversion || "",
          size: text.length,
          created: S.created,
          updated: Date.now(),
          ed: S.ed,
          nch: 0
        };
        return dbAddSite(rec, text).then(function () {
          renderSites();
          flash(M.site + " aberto · " + M.cls.length + " MOs · CRC " + (M.crcOk ? "ok" : "não confere"));
        });
      })
      .catch(function (e) {
        flash("✖ " + e.message);
      });
  }
  function openSaved(id) {
    flash("Abrindo do histórico…");
    Promise.all([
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
  function renderSites() {
    dbAll()
      .then(function (all) {
        $("seSites").innerHTML = all.length
          ? all
              .map(function (s) {
                return (
                  '<div class="se-site' +
                  (s.id === S.id ? " on" : "") +
                  '" data-site="' +
                  esc(s.id) +
                  '"><b>' +
                  esc(s.site) +
                  '</b><span class="x" data-sdel="' +
                  esc(s.id) +
                  '" title="Tirar do histórico">✕</span><small>' +
                  esc(s.file) +
                  " · " +
                  (s.nch || 0) +
                  " mudança(s) · " +
                  new Date(s.updated).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }) +
                  "</small></div>"
                );
              })
              .join("")
          : '<div class="se-empty">Nenhum site ainda. Arraste o CFGDATA.XML para esta aba ou clique em 📂 Abrir XML.</div>';
      })
      .catch(function () {
        $("seSites").innerHTML = '<div class="se-empty">O navegador não deixou guardar (IndexedDB bloqueado).</div>';
      });
  }
  $("seSites").addEventListener("click", function (e) {
    var d = e.target.closest("[data-sdel]");
    if (d) {
      e.stopPropagation();
      var id = d.getAttribute("data-sdel");
      if (!confirm("Tirar este site do histórico do navegador? As mudanças não geradas em XML se perdem.")) return;
      dbDel(id).then(function () {
        if (id === S.id) S.id = null;
        renderSites();
      });
      return;
    }
    var s = e.target.closest("[data-site]");
    if (s && s.getAttribute("data-site") !== S.id) openSaved(s.getAttribute("data-site"));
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
    if (!/\.xml$/i.test(f.name)) return flash("✖ Arraste o XML do site (CFGDATA.XML).");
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
    $("seNavSrc").hidden = t.getAttribute("data-nav") !== "src";
  });

  // ---------------------------------------------------------------- abas de MO
  function openMo(ci) {
    if (S.tabs.indexOf(ci) < 0) S.tabs.push(ci);
    if (S.tabs.length > 12) S.tabs.shift();
    S.cur = ci;
    renderTabs();
    G.show(ci);
    relOptions();
  }
  function renderTabs() {
    $("seTabs").innerHTML = S.tabs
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
  }
  $("seTabs").addEventListener("click", function (e) {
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

  // ---------------------------------------------------------------- grade (usada em cima e nas MOs ligadas)
  // g.rows linhas na ordem da tela (filtro + ordem) · g.sel {r,c} célula ativa e g.anc âncora da seleção em bloco
  function Grid(el, isRel) {
    var g = { el: el, ci: -1, rows: [], view: [], cols: [], sort: null, filt: {}, sel: null, anc: null, pick: {}, only: null };
    g.show = function (ci, only) {
      g.ci = ci;
      g.only = only || null;
      if (ci < 0 || !S.M) {
        el.innerHTML =
          '<div class="se-empty">' +
          (isRel
            ? "Escolha uma linha em cima para ver as MOs ligadas a ela."
            : S.M
              ? "Abra uma MO pela árvore (Object Group) ou pela Pesquisa."
              : "Abra o XML do site para começar.") +
          "</div>";
        g.view = [];
        if (!isRel) $("seCnt").textContent = "";
        return;
      }
      var info = clsInfo(ci);
      g.cols = info.cols;
      if (!isRel) {
        g.sort = (S.sortBy || {})[ci] || null;
        g.filt = (S.filtBy || {})[ci] || {};
      }
      g.sel = null;
      g.anc = null;
      g.pick = {};
      g.build();
    };
    g.refresh = function () {
      if (g.ci < 0 || !S.M) return;
      g.build(true);
    };
    // filtra, ordena e desenha (cabeçalho + linhas visíveis)
    g.build = function (keep) {
      var all = rowsOf(g.ci);
      if (g.only) {
        all = all.filter(function (r) {
          return String(rawOf(r, g.only.col)) === String(g.only.val);
        });
      }
      var fk = Object.keys(g.filt).filter(function (k) {
        return g.filt[k];
      });
      if (fk.length)
        all = all.filter(function (r) {
          return fk.every(function (k) {
            var col = g.cols.filter(function (c) {
              return c.n === k;
            })[0];
            var fv = g.filt[k].trim().toLowerCase(),
              raw = String(rawOf(r, k)),
              lab = String(col ? shown(col, raw) : raw);
            // "=valor" filtra exato (ex.: =1 só o LCID 1); senão, contém
            if (fv.charAt(0) === "=") return raw.toLowerCase() === fv.slice(1) || lab.toLowerCase() === fv.slice(1);
            return (lab + " " + raw).toLowerCase().indexOf(fv) >= 0;
          });
        });
      if (g.sort) {
        var sc = g.sort.c,
          dir = g.sort.d,
          colS = g.cols.filter(function (c) {
            return c.n === sc;
          })[0];
        all = all
          .map(function (r, i) {
            return { r: r, v: colS ? shown(colS, rawOf(r, sc)) : "", i: i };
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
      var st = keep ? el.scrollTop : 0,
        sl = keep ? el.scrollLeft : 0;
      var h = [
        '<table class="sg" data-tbx="off"><thead><tr class="h"><th class="ck"><input type="checkbox" data-ckall title="Marcar todas"></th>'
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
          (c.kind === "list" ? " · lista (só leitura)" : "");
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
            "</small></th>"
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
      tbl.style.width = 28 + g.cols.length * 130 + "px";
      g.tb = el.querySelector("tbody");
      el.scrollTop = st;
      el.scrollLeft = sl;
      g.paint();
      if (!isRel) {
        var n = rowsOf(g.ci).length,
          dn = Object.keys(S.ed.del).length;
        $("seCnt").textContent = g.view.length + " de " + n + " linha(s)" + (fk.length ? " (filtro)" : "");
      }
    };
    // desenha só as linhas visíveis (+ margem); espaçadores em cima/embaixo mantêm a rolagem
    g.paint = function () {
      if (!g.tb) return;
      var top = el.scrollTop,
        hh = el.clientHeight,
        head = ROW_H * 2 + 8,
        a = Math.max(0, Math.floor((top - head) / ROW_H) - 15),
        b = Math.min(g.view.length, Math.ceil((top + hh) / ROW_H) + 15),
        nc = g.cols.length + 1,
        h = [];
      if (a > 0) h.push('<tr class="sp"><td colspan="' + nc + '" style="height:' + a * ROW_H + 'px"></td></tr>');
      for (var i = a; i < b; i++) {
        var r = g.view[i],
          rk = rowKey(r),
          cls = (r.a ? "nw " : "") + (isDel(r) ? "dl " : "") + (g.pick[rk] ? "pk" : "");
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
            raw = rawOf(r, c.n),
            txt = shown(c, raw),
            sel = g.sel && g.sel.r === i && g.sel.c === j,
            inR = g.inRange(i, j);
          h.push(
            '<td data-c="' +
              j +
              '" class="' +
              (j === 0 ? "k1 " : "") +
              (c.kind === "list" ? "ro " : "") +
              (changed(r, c.n) ? "ch " : "") +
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
        h.push('<tr><td colspan="' + nc + '" class="ro">Nenhuma linha' + (g.only ? " ligada a esta" : "") + ".</td></tr>");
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
      if (!isRel) relShow();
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
    g.edit = function (first) {
      if (!g.sel) return;
      var r = g.view[g.sel.r],
        c = g.cols[g.sel.c];
      if (!r || c.kind === "list") return flash("Lista: só leitura nesta versão (veja o valor no tooltip).");
      if (isDel(r)) return flash("Linha marcada para apagar: desfaça antes de editar.");
      var td = g.tb.querySelector('tr[data-r="' + g.sel.r + '"] td[data-c="' + g.sel.c + '"]');
      if (!td) return;
      var raw = rawOf(r, c.n);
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
      if (inp.select && first === undefined) inp.select();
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
            setCell(r, c.n, v, ch);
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
        extra = 0;
      // um valor só e várias células marcadas: preenche todas
      if (M2.length === 1 && M2[0].length === 1 && rg && (rg.r1 > rg.r0 || rg.c1 > rg.c0)) {
        for (var i = rg.r0; i <= rg.r1; i++) for (var j = rg.c0; j <= rg.c1; j++) put(i, j, M2[0][0]);
      } else {
        M2.forEach(function (row, di) {
          var i = g.sel.r + di;
          if (i >= g.view.length) {
            extra++;
            return;
          }
          row.forEach(function (v, dj) {
            put(i, g.sel.c + dj, v);
          });
        });
      }
      function put(i, j, v) {
        var r = g.view[i],
          c = g.cols[j];
        if (!r || !c || c.kind === "list" || isDel(r)) {
          skip++;
          return;
        }
        var raw = parseIn(c, v, rawOf(r, c.n));
        if (raw === null || raw === undefined) {
          bad++;
          return;
        }
        setCell(r, c.n, raw, ch);
      }
      if (ch.length) commit(ch, "colagem de " + ch.length + " valor(es)");
      flash(
        "Colado: " +
          ch.length +
          " valor(es) mudaram" +
          (bad ? " · " + bad + " não reconhecido(s)" : "") +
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
        for (var j = rg.c0; j <= rg.c1; j++) row.push(shown(g.cols[j], rawOf(g.view[i], g.cols[j].n)));
        out.push(row.join("\t"));
      }
      return out.join("\r\n");
    };
    // eventos da grade
    el.addEventListener("scroll", function () {
      requestAnimationFrame(g.paint);
    });
    el.addEventListener("mousedown", function (e) {
      var td = e.target.closest("td[data-c]");
      if (!td || e.target.tagName === "INPUT" || e.target.tagName === "SELECT") return;
      var tr = td.parentNode;
      g.select(+tr.getAttribute("data-r"), +td.getAttribute("data-c"), e.shiftKey);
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
    el.addEventListener("dblclick", function (e) {
      if (e.target.closest("td[data-c]")) g.edit();
    });
    el.addEventListener("click", function (e) {
      var th = e.target.closest("th[data-hc]");
      if (th && e.target.tagName !== "INPUT") {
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
            g.pick[rowKey(r)] = 1;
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
        if (c.kind !== "enum" && c.kind !== "bits") {
          e.preventDefault();
          return g.edit(k);
        }
      }
    });
    el.addEventListener("copy", function (e) {
      if (e.target !== el || !g.sel) return;
      e.preventDefault();
      e.clipboardData.setData("text/plain", g.copy());
      flash("Copiado (" + (g.range().r1 - g.range().r0 + 1) + " linha(s)).");
    });
    el.addEventListener("paste", function (e) {
      if (e.target !== el) return;
      e.preventDefault();
      g.paste((e.clipboardData || window.clipboardData).getData("text"));
    });
    return g;
  }

  // caixinhas dos bits (fieldarray): marca/desmarca e aplica
  function bitsPop(g, r, c, td) {
    var old = document.querySelector("#pane-ed .se-bits");
    if (old) old.remove();
    var raw = rawOf(r, c.n),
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
      setCell(r, c.n, String(v), ch);
      if (ch.length) commit(ch, c.d);
      g.el.focus();
    });
  }

  var G = Grid($("seGrid"), false),
    R = Grid($("seGrid2"), true);

  // ---------------------------------------------------------------- MOs ligadas (embaixo): mesma chave da linha escolhida
  function relOptions() {
    var sel = $("seRelSel");
    if (S.cur < 0 || !S.M) {
      sel.innerHTML = "";
      R.show(-1);
      $("seRelKey").textContent = "";
      return;
    }
    var info = clsInfo(S.cur),
      key = info.key,
      C0 = S.M.cls[S.cur],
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
      : '<option value="">(nenhuma MO com a chave ' + esc(key) + ")</option>";
    relShow();
  }
  function relShow() {
    var sel = $("seRelSel"),
      ci = sel.value === "" ? -1 : +sel.value;
    if (ci < 0 || !G.sel || !G.view[G.sel.r]) {
      R.show(-1);
      $("seRelKey").textContent = ci < 0 ? "" : "escolha uma linha em cima";
      return;
    }
    var key = clsInfo(S.cur).key,
      val = rawOf(G.view[G.sel.r], key);
    $("seRelKey").textContent = key + " = " + val;
    if (R.ci !== ci || !R.only || R.only.val !== val) R.show(ci, { col: key, val: val });
  }
  $("seRelSel").addEventListener("change", function () {
    S.relSel[S.cur] = +this.value;
    R.ci = -1;
    relShow();
  });

  // ---------------------------------------------------------------- adicionar / apagar linhas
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
    commit([{ k: "n:" + id, b: undefined, a: JSON.parse(JSON.stringify(A)) }], "linha nova em " + C.name);
    var idx = G.view.length - 1;
    G.view.forEach(function (r, i) {
      if (r.a && r.a.id === id) idx = i;
    });
    G.select(idx, 0);
    G.el.focus(); // já pode digitar a chave nova
    flash("Linha nova (cópia da " + (base ? "selecionada" : "última") + "): troque a chave (" + clsInfo(S.cur).key + ") e o que precisar.");
  };
  $("seDel").onclick = function () {
    var ks = Object.keys(G.pick);
    if (!ks.length && G.sel && G.view[G.sel.r]) ks = [rowKey(G.view[G.sel.r])];
    if (!ks.length) return flash("Marque as linhas (caixinha à esquerda) ou clique numa célula da linha.");
    var ch = [];
    ks.forEach(function (k) {
      if (k.charAt(0) === "o") {
        var s = k.slice(1);
        if (!S.ed.del[s]) {
          applyK("d:" + s, 1);
          ch.push({ k: "d:" + s, b: undefined, a: 1 });
        }
      } else {
        var A = addById(+k.slice(1));
        if (A) {
          var cp = JSON.parse(JSON.stringify(A));
          applyK("n:" + A.id, undefined);
          ch.push({ k: "n:" + A.id, b: cp, a: undefined });
        }
      }
    });
    G.pick = {};
    commit(ch, ch.length + " linha(s) apagada(s)");
  };
  $("seClrF").onclick = function () {
    G.filt = {};
    if (S.filtBy) delete S.filtBy[G.ci];
    G.build(true);
  };
  $("seUndo").onclick = undo;
  $("seRedo").onclick = redo;
  // Ctrl+Z / Ctrl+Y com a aba na tela e fora de campos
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
    return X.build(S.M, S.ed, { fid: $("seFid").checked ? fid() : "", sha256: CV.sha256, latin1: CV.latin1 });
  }
  $("seGen").onclick = function () {
    if (!S.M) return flash("Abra o XML do site primeiro.");
    var t0 = Date.now(),
      r = genXml(),
      bytes = CV.latin1(r.text),
      nm = S.file.replace(/(\.xml)?$/i, "") + "_editado.XML",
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
    },
    openText: openText,
    _t: { S: S, G: G, R: R, clsInfo: clsInfo, rowsOf: rowsOf, rawOf: rawOf, genXml: genXml, undo: undo, redo: redo, loadBase: loadBase }
  };
})();
