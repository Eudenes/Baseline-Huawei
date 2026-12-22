/* engsi.js — aba 15 · ENG-SI do Baseline Huawei (A ABA 13 NÃO EXISTE: a numeração pula do 12 para o 14).
   Banco único dos IPs das ENG-SI (TIM e VIVO), lido por todas as máquinas, inclusive a da VPN e o celular:
   · as ENG-SI chegam na pasta "ENG_SI" do Google Drive (Power Automate: e-mail → OneDrive + Google Drive);
   · a pasta é compartilhada "qualquer pessoa com o link" e o site a lista/baixa direto pela API do Google Drive
     com uma chave (restrita ao site) — o Apps Script não precisa de permissão no Drive;
   · link da pasta e chave ficam na planilha (aba engsi_config), gravados pela própria aba;
   · esta aba lê no navegador SÓ o que é novo ou mudou (registro por arquivo + hash do conteúdo: cópias iguais
     viram "duplicado"), extrai os IPs com o ENGSI_CORE (js/engsi_core.js) e grava no banco (planilha, aba engsi);
   · plano B: "Carregar do PC" (arquivos escolhidos à mão).
   Mostra os IPs com filtros, origem de cada valor (aba!célula), versões, revisão (corrigir valor, ensinar operadora)
   e exporta .xlsx. Exporta window.ENGSI (usado pela etapa 0 do RanSharing). */
(function () {
  "use strict";
  var TAB_NUM = 15;
  // IMPEDITIVO: a aba 13 nunca pode existir.
  if (TAB_NUM === 13) throw new Error("A aba 13 é proibida no Baseline — use 14 ou mais.");
  var $ = function (id) {
    return document.getElementById(id);
  };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  };
  var C = window.ENGSI_CORE,
    pane = $("pane-eng");
  if (!pane) return;
  if (!C) {
    pane.innerHTML = '<div class="card"><p class="muted">Leitor de ENG-SI (js/engsi_core.js) não carregado.</p></div>';
    return;
  }
  var URL = window.TB_HIST_URL || "",
    LS = "engsiCacheV1";
  // Estado da aba (nomes curtos): S = banco (db: rows/files/rules/fixes), configuração do Drive, filtros (f, af), fila;
  // C = ENGSI_CORE (leitor sem DOM); V = linhas da visão atual (uma por site/operadora/tecnologia); FR = linhas da tabela de arquivos
  var S = {
    db: { rows: [], files: [], rules: [], fixes: [] },
    cfg: { folder: "", key: "" },
    cfgOpen: false,
    loaded: false,
    loading: false,
    outdated: false,
    err: "",
    list: null,
    folder: null,
    busy: false,
    stop: false,
    prog: "",
    msg: "",
    msgT: "ok",
    open: {},
    f: { q: "", op: "", reg: "", tec: "", st: "", vivo: false, old: false },
    af: { q: "", st: "" },
    showRev: 30
  };

  // ---------------------------------------------------------------- estilo (mesmo padrão das outras abas)
  var css = document.createElement("style");
  css.textContent = [
    "#pane-eng .eng-kpis{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0 2px}",
    "#pane-eng .eng-k{background:var(--c-alt);border:1px solid var(--c-border);border-radius:8px;padding:6px 12px;min-width:96px;cursor:default}",
    "#pane-eng .eng-k b{display:block;font-size:19px;line-height:1.2}",
    "#pane-eng .eng-k.hot{border-color:var(--c-accent)}#pane-eng .eng-k.hot b{color:var(--c-accent)}",
    "#pane-eng .eng-k.warn{border-color:#d38a00}#pane-eng .eng-k.warn b{color:var(--c-warn)}",
    "#pane-eng .eng-bar{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin-bottom:8px}",
    "#pane-eng .eng-bar input[type=search],#pane-eng .eng-bar select{border:1px solid var(--c-border);border-radius:6px;padding:6px 8px;font:13px var(--font);background:#fff}",
    "#pane-eng .eng-bar input[type=search]{flex:1 1 220px;max-width:320px}",
    "#pane-eng .eng-wrap{max-height:62vh;overflow:auto;border:1px solid var(--c-border);border-radius:8px}",
    "#pane-eng table.eng-t{border-collapse:collapse;width:100%;font-size:12.5px}",
    "#pane-eng .eng-t th{position:sticky;top:0;z-index:1;background:var(--c-alt);text-align:left;padding:6px 8px;font-size:11.5px;color:var(--c-muted);font-weight:600;white-space:nowrap;border-bottom:1px solid var(--c-border)}",
    "#pane-eng .eng-t td{border-top:1px solid var(--c-border);padding:5px 8px;white-space:nowrap;vertical-align:top}",
    "#pane-eng .eng-t tr.r{cursor:pointer}#pane-eng .eng-t tr.r:hover td{background:var(--c-alt)}#pane-eng .eng-t tr.on td{background:var(--c-danger-bg2)}",
    "#pane-eng .eng-t .ip{font-family:var(--mono)}#pane-eng .eng-t .site{font-family:var(--mono);font-weight:700}",
    "#pane-eng .eng-t td.det{background:var(--c-alt);white-space:normal;padding:10px 12px}",
    "#pane-eng .pill.tim{background:var(--c-info-bg);color:var(--c-link)}#pane-eng .pill.vivo{background:var(--c-info-bg);color:#5b2ca0}#pane-eng .pill.unk{background:var(--c-warnbg);color:var(--c-warn)}",
    "#pane-eng .pill.st-OK{background:var(--c-okbg);color:var(--c-ok)}#pane-eng .pill.st-Corrigido{background:var(--c-info-bg);color:var(--c-link)}",
    "#pane-eng .pill.st-Revisar{background:var(--c-warnbg);color:var(--c-warn)}#pane-eng .pill.st-Ajustado{background:var(--c-info-bg);color:var(--c-info-text)}",
    "#pane-eng .pill.f-lido{background:var(--c-okbg);color:var(--c-ok)}#pane-eng .pill.f-novo{background:var(--c-danger-bg);color:#a32020}",
    "#pane-eng .pill.f-duplicado,#pane-eng .pill.f-ignorado,#pane-eng .pill.f-sem-ip{background:var(--c-alt2);color:var(--c-muted)}",
    "#pane-eng .pill.f-erro{background:var(--c-danger-bg);color:#a32020}#pane-eng .pill.f-antigo{background:var(--c-warnbg);color:var(--c-warn)}",
    "#pane-eng .eng-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:6px 14px;margin:4px 0 8px}",
    "#pane-eng .eng-f{font-size:12px}#pane-eng .eng-f span{display:block;color:var(--c-muted);font-size:11px}#pane-eng .eng-f b{font-family:var(--mono);font-weight:600}",
    "#pane-eng .eng-f i{font-style:normal;color:var(--c-muted);font-size:10.5px;margin-left:4px}",
    "#pane-eng .eng-obs{margin:4px 0;padding-left:18px;font-size:12px;color:var(--c-warn)}",
    "#pane-eng .eng-rev{border:1px solid var(--c-gold);background:var(--c-note-bg);border-radius:8px;padding:9px 11px;margin-bottom:8px}",
    "#pane-eng .eng-rev .ed{border:1px solid var(--c-border);border-radius:6px;padding:4px 6px;font:12px var(--mono);width:130px}",
    "#pane-eng .eng-rev label{font-size:11px;color:var(--c-muted);display:inline-flex;flex-direction:column;gap:2px;margin:0 8px 6px 0}",
    "#pane-eng .eng-msg{padding:7px 10px;border-radius:8px;margin:6px 0;font-size:12.5px}",
    "#pane-eng .eng-msg.ok{background:var(--c-okbg);color:var(--c-ok)}#pane-eng .eng-msg.er{background:var(--c-danger-bg);color:#a32020}#pane-eng .eng-msg.wa{background:var(--c-warnbg);color:var(--c-warn)}",
    "#pane-eng .eng-steps{margin:6px 0 0 18px;padding:0;font-size:12.5px;line-height:1.7}",
    "#pane-eng a.eng-lnk{color:var(--c-link);text-decoration:none;border-bottom:1px dotted var(--c-link)}#pane-eng a.eng-lnk:hover{color:var(--c-accent);border-color:var(--c-accent)}",
    "#pane-eng .eng-vw{margin-top:8px;border:1px solid var(--c-border);border-radius:8px;background:#fff;padding:8px}",
    "#pane-eng .eng-vw .tabs{display:flex;gap:4px;flex-wrap:wrap;margin-bottom:6px}#pane-eng .eng-vw .tabs button.on{background:var(--c-accent);color:#fff}",
    "#pane-eng .eng-grid2{max-height:48vh;overflow:auto;border:1px solid var(--c-border);border-radius:6px}",
    "#pane-eng .eng-grid2 table{border-collapse:collapse;font:11.5px var(--mono)}",
    "#pane-eng .eng-grid2 th{position:sticky;top:0;background:var(--c-alt);color:var(--c-muted);font-weight:600;padding:2px 6px;border:1px solid var(--c-border);z-index:1}",
    "#pane-eng .eng-grid2 td{border:1px solid var(--c-line2);padding:2px 6px;max-width:170px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer}",
    "#pane-eng .eng-grid2 td.rn{background:var(--c-alt);color:var(--c-muted);cursor:default;position:sticky;left:0}",
    "#pane-eng .eng-grid2 td.src{background:var(--c-warnbg)}#pane-eng .eng-grid2 td.sel{outline:2px solid var(--c-accent);outline-offset:-2px;background:var(--c-danger-bg2)}#pane-eng .eng-grid2 td:hover{background:var(--c-bg)}",
    "#pane-eng .eng-teach{margin-top:8px;padding:8px 10px;border:1px dashed var(--c-accent);border-radius:8px;background:var(--c-alt);font-size:12.5px}",
    "#pane-eng .eng-teach select{border:1px solid var(--c-border);border-radius:6px;padding:4px 6px;font:12.5px var(--font)}",
    "#pane-eng .eng-prog{height:6px;background:var(--c-alt);border-radius:4px;overflow:hidden;margin-top:6px}#pane-eng .eng-prog i{display:block;height:100%;background:var(--c-accent);width:0}"
  ].join("\n");
  document.head.appendChild(css);

  // ---------------------------------------------------------------- Google (Apps Script do histórico)
  // tenta de novo quando a conexão falha ("Failed to fetch") ou o Google responde 429/5xx
  function retry(fn, n) {
    return fn().catch(function (e) {
      var transient =
        e &&
        (e.name === "TypeError" || /failed to fetch|networkerror|load failed|google (429|5\d\d)|drive (429|5\d\d)/i.test(e.message || ""));
      if (!transient || !(n > 0)) throw e;
      return new Promise(function (ok) {
        setTimeout(ok, n === 1 ? 6000 : 2500);
      }).then(function () {
        return retry(fn, n - 1);
      });
    });
  }
  // GET no Apps Script do banco ENG-SI
  function gGet(q) {
    if (!URL) return Promise.reject(new Error("endereço do Apps Script não configurado"));
    return fetch(URL + "?" + q + "&t=" + Date.now(), { cache: "no-store" })
      .then(function (r) {
        if (r.status === 401) throw new Error("sua sessão terminou: recarregue a página e entre de novo");
        if (!r.ok) throw new Error("Google " + r.status);
        return r.json();
      })
      .then(function (d) {
        if (!d || !d.ok) throw new Error((d && d.erro) || "resposta inválida do Google");
        return d;
      });
  }
  function gPost(body) {
    return retry(function () {
      return gPost1(body);
    }, 2);
  }
  // POST no Apps Script do banco ENG-SI (uma tentativa)
  function gPost1(body) {
    return fetch(URL, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(body) })
      .then(function (r) {
        if (r.status === 401) throw new Error("sua sessão terminou: recarregue a página e entre de novo");
        if (!r.ok) throw new Error("Google " + r.status);
        return r.json();
      })
      .then(function (d) {
        if (!d || !d.ok) throw new Error((d && d.erro) || "resposta inválida do Google");
        return d;
      });
  }
  function saveCache() {
    try {
      localStorage.setItem(LS, JSON.stringify({ at: Date.now(), db: S.db, cfg: S.cfg }));
    } catch (e) {}
  }
  // banco e configuração guardados neste PC (abre na hora, antes de baixar da planilha)
  function loadCache() {
    try {
      var c = JSON.parse(localStorage.getItem(LS) || "null");
      if (c && c.db) {
        S.db = c.db;
        S.cacheAt = c.at;
      }
      if (c && c.cfg) S.cfg = c.cfg;
    } catch (e) {}
  }
  // campo de lista que pode vir como texto "a | b"
  function arr(v) {
    return Array.isArray(v)
      ? v
      : String(v || "")
          .split(" | ")
          .filter(Boolean);
  }
  // linha do banco normalizada (listas, números, origem)
  function normRow(r) {
    r.obs = arr(r.obs);
    r.fix = arr(r.fix);
    r.rank = +r.rank || 0;
    r.ver = +r.ver || 0;
    if (typeof r.src === "string") {
      try {
        r.src = JSON.parse(r.src || "{}");
      } catch (e) {
        r.src = {};
      }
    }
    r.siteKey = C.core(r.site);
    return r;
  }
  // baixa o banco ENG-SI da planilha Google e guarda em cache
  function loadDb(silent) {
    if (S.loading) return Promise.resolve();
    S.loading = true;
    if (!silent) render();
    return gGet("a=eng_db")
      .then(function (d) {
        if (!d.rows) {
          S.outdated = true;
          throw new Error("o Apps Script ainda não tem a parte ENG-SI");
        }
        S.outdated = false;
        S.db = { rows: (d.rows || []).map(normRow), files: d.files || [], rules: d.rules || [], fixes: d.fixes || [] };
        if (d.cfg) S.cfg = { folder: d.cfg.folder || "", key: d.cfg.key || "" };
        if (!("cfg" in d)) {
          S.outdated = true;
        }
        S.loaded = true;
        S.err = "";
        saveCache();
        window.dispatchEvent(new Event("engsi:db"));
      })
      .catch(function (e) {
        // sem rede o navegador devolve "Failed to fetch": diz o que aconteceu e o que fazer
        S.err = /failed to fetch|networkerror|load failed/i.test(e.message || "")
          ? "Sem conexão com o Google: não consegui ler o banco. Confira a internet e clique em ↻ banco."
          : e.message;
      })
      .then(function () {
        S.loading = false;
        render();
      });
  }

  // ---------------------------------------------------------------- conhecimento: faixas de IP e regras
  function learned() {
    var cnt = {};
    S.db.rows.forEach(function (r) {
      if (r.opHow !== "rótulo" || (r.op !== "TIM" && r.op !== "VIVO")) return;
      [r.s1Ip, r.infraIp].forEach(function (ip) {
        if (!ip) return;
        var p = ip.split(".").slice(0, 2).join(".");
        var o = cnt[p] || (cnt[p] = { TIM: 0, VIVO: 0 });
        o[r.op]++;
      });
    });
    var pf = {};
    Object.keys(cnt).forEach(function (p) {
      var o = cnt[p];
      if (o.VIVO >= 3 && !o.TIM) pf[p] = "VIVO";
      else if (o.TIM >= 3 && !o.VIVO) pf[p] = "TIM";
    });
    var rules = {},
      labels = [];
    S.db.rules.forEach(function (x) {
      if (!x.sig || !x.op) return;
      if (/^lab\|/.test(x.sig)) {
        var a = x.sig.split("|"),
          b = x.op.split("|");
        labels.push({ kind: a[1], lab: a[2], ctx: a.slice(3).join("|"), field: b[0], op: b[1] });
      } else rules[x.sig] = x.op;
    });
    return { prefix: pf, rules: rules, labels: labels };
  }
  function labelRules() {
    return S.db.rules.filter(function (x) {
      return /^lab\|/.test(x.sig || "") && x.op;
    });
  }
  function curParser() {
    var n = labelRules().length;
    return n ? C.VERSION + "." + n : String(C.VERSION);
  } // muda quando o leitor ou as regras ensinadas mudam

  // ---------------------------------------------------------------- leitura de arquivos
  function hex(buf) {
    return Array.prototype.map
      .call(new Uint8Array(buf), function (b) {
        return ("0" + b.toString(16)).slice(-2);
      })
      .join("");
  }
  function sha(u8) {
    return crypto && crypto.subtle ? crypto.subtle.digest("SHA-256", u8).then(hex) : Promise.resolve("t" + u8.length);
  }
  function regBy(fid) {
    return S.db.files.filter(function (x) {
      return String(x.fid) === String(fid);
    })[0];
  }
  // o mesmo arquivo pode ganhar ID novo no Drive (subido de novo / outra pasta): reconhece por nome + tamanho
  function regFor(f) {
    return (
      regBy(f.id) ||
      S.db.files.filter(function (x) {
        return x.state !== "erro" && x.name === f.name && String(x.size) === String(f.size);
      })[0]
    ); // inclui os carregados do PC
  }
  // grava no banco local o arquivo lido e as linhas dele (substitui a versão anterior do mesmo arquivo)
  function putLocal(entry, rows) {
    S.db.files = S.db.files
      .filter(function (x) {
        return String(x.fid) !== String(entry.fid);
      })
      .concat([entry]);
    if (rows)
      S.db.rows = S.db.rows
        .filter(function (x) {
          return String(x.fid) !== String(entry.fid);
        })
        .concat(rows.map(normRow));
    saveCache();
  }
  // info: { fid, name, size, mod, src: "drive" | "pc" }
  function processBytes(info, u8) {
    return sha(u8).then(function (h) {
      var base = {
        fid: info.fid,
        name: info.name,
        size: String(info.size || u8.length),
        mod: String(info.mod || ""),
        hash: h,
        src: info.src,
        parser: curParser(),
        at: new Date().toISOString()
      };
      var fm = C.fileMeta(info.name);
      base.eng = fm.eng;
      base.ver = String(fm.ver);
      var dup = S.db.files.filter(function (x) {
        return x.hash === h && String(x.fid) !== String(info.fid) && (x.state === "lido" || x.state === "sem-ip");
      })[0];
      var moved = dup && dup.name === info.name ? dup : null; // mesmo arquivo com ID novo no Drive: relê e aposenta o registro antigo
      if (moved) dup = null;
      if (dup) {
        var e1 = Object.assign(base, {
          state: "duplicado",
          dupOf: dup.name,
          rows: "0",
          vivo: "",
          note: "conteúdo igual ao de " + dup.name
        });
        return gPost({ a: "eng_put", file: e1, rows: [] }).then(function () {
          putLocal(e1, []);
          return e1;
        });
      }
      var res;
      try {
        var L = learned();
        res = C.parseWorkbook(window.XLSX, u8, info.name, L);
      } catch (err) {
        var ee = Object.assign(base, { state: "erro", rows: "0", vivo: "", note: "não deu para ler: " + err.message });
        return gPost({ a: "eng_put", file: ee, rows: [] }).then(function () {
          putLocal(ee, []);
          return ee;
        });
      }
      var rows = res.rows.map(function (r) {
        var o = Object.assign({}, r);
        o.fid = info.fid;
        o.at = base.at;
        o.k = info.fid + "|" + r.siteKey + "|" + r.op + "|" + r.tec;
        delete o.siteKey;
        return o;
      });
      var e2 = Object.assign(base, {
        state: rows.length ? "lido" : "sem-ip",
        rows: String(rows.length),
        vivo: rows.some(function (r) {
          return r.op === "VIVO";
        })
          ? "sim"
          : "",
        note: res.notes.join("; ") + (rows.length ? "" : res.notes.length ? "" : "nenhum IP 4G/5G encontrado")
      });
      return gPost({ a: "eng_put", file: e2, rows: rows })
        .then(function () {
          putLocal(e2, rows);
        })
        .then(function () {
          if (!moved) return e2;
          var old = Object.assign({}, moved, {
            state: "ignorado",
            note: "substituído pelo mesmo arquivo com ID novo no Drive",
            at: new Date().toISOString()
          });
          return gPost({ a: "eng_put", file: old, rows: [] }).then(function () {
            putLocal(old, []);
            return e2;
          });
        });
    });
  }
  // ---- Google Drive direto (pasta "qualquer pessoa com o link" + chave da API)
  var GD = "https://www.googleapis.com/drive/v3/files";
  function folderId(v) {
    var s = String(v || "").trim(),
      m = /\/folders\/([A-Za-z0-9_-]{10,})/.exec(s) || /[?&]id=([A-Za-z0-9_-]{10,})/.exec(s);
    return m ? m[1] : /^[A-Za-z0-9_-]{10,}$/.test(s) ? s : "";
  }
  // mensagem de erro do Google Drive (JSON de erro ou texto)
  function gdErr(r) {
    return r.text().then(function (t) {
      var j = null;
      try {
        j = JSON.parse(t);
      } catch (e) {}
      var msg = j && j.error ? j.error.message || "" : t.slice(0, 160),
        why = j && j.error && j.error.errors && j.error.errors[0] ? j.error.errors[0].reason : "";
      if (r.status === 404)
        return new Error("pasta/arquivo não encontrado — a pasta ENG_SI está compartilhada como “Qualquer pessoa com o link”?");
      if (r.status === 403 && /referer|referrer|blocked|denied/i.test(msg + why))
        return new Error(
          "a chave da API não aceita este endereço — no Google Cloud (Credenciais › chave › Referenciadores HTTP) acrescente " +
            location.origin +
            "/*"
        );
      if (r.status === 403 && /not been used|disabled|accessNotConfigured/i.test(msg + why))
        return new Error("a Google Drive API não está ativada no projeto da chave");
      if (r.status === 400 && /key/i.test(msg)) return new Error("chave da API inválida");
      return new Error("Google Drive " + r.status + (msg ? ": " + msg : ""));
    });
  }
  // GET no Google Drive com novas tentativas
  function gdFetch(url) {
    return retry(function () {
      // referrerPolicy "origin": o site no Cloudflare usa Referrer-Policy same-origin, que tirava o Referer e a chave (restrita por site) negava
      return fetch(url, { cache: "no-store", referrerPolicy: "origin" }).then(function (r) {
        if (!r.ok)
          return gdErr(r).then(function (e) {
            throw e;
          });
        return r;
      });
    }, 2);
  }
  // confere se a pasta e a chave do Drive estão configuradas (senão abre a configuração)
  function needCfg() {
    var id = folderId(S.cfg.folder);
    // o banco nem respondeu: o problema é a conexão, não a configuração
    if (S.err && (!id || !S.cfg.key)) throw new Error(S.err);
    if (!id || !S.cfg.key) {
      S.cfgOpen = true;
      throw new Error("falta configurar o link da pasta ENG_SI e a chave da API (botão ⚙ Pasta e chave)");
    }
    return id;
  }
  // baixa uma ENG-SI do Drive (Google Sheets exporta como .xlsx)
  function readDrive(f) {
    return Promise.resolve()
      .then(function () {
        needCfg();
        var url =
          f.mime === "application/vnd.google-apps.spreadsheet"
            ? GD +
              "/" +
              encodeURIComponent(f.id) +
              "/export?mimeType=" +
              encodeURIComponent("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet") +
              "&key=" +
              encodeURIComponent(S.cfg.key)
            : GD + "/" + encodeURIComponent(f.id) + "?alt=media&supportsAllDrives=true&key=" + encodeURIComponent(S.cfg.key);
        return gdFetch(url).then(function (r) {
          return r.arrayBuffer();
        });
      })
      .then(function (ab) {
        return processBytes({ fid: f.id, name: f.name, size: f.size, mod: f.mod, src: "drive" }, new Uint8Array(ab));
      });
  }
  // este arquivo precisa ser lido? (novo, mudou ou leitor mais novo)
  function needs(f) {
    var e = regFor(f);
    if (!e) return true;
    if (e.state === "ignorado") return false;
    if (String(e.fid) !== String(f.id)) return false; // mesmo nome e tamanho, só mudou o ID
    return String(e.mod) !== String(f.mod) || String(e.size) !== String(f.size);
  }
  function stale(e) {
    return (e.state === "lido" || e.state === "sem-ip") && String(e.parser || "") !== curParser();
  }
  // processa uma fila de arquivos um por vez, com progresso e botão Parar
  function runQueue(items, fn, label) {
    if (S.busy) return Promise.resolve();
    S.busy = true;
    S.stop = false;
    var ok = 0,
      bad = 0,
      i = 0;
    function next() {
      if (S.stop || i >= items.length) return Promise.resolve();
      var it = items[i++];
      S.prog = label + " " + i + "/" + items.length + " · " + (it.name || "");
      S.pct = Math.round((100 * (i - 1)) / items.length);
      render();
      return fn(it)
        .then(
          function (e) {
            if (e && e.state === "erro") bad++;
            else ok++;
          },
          function (err) {
            bad++;
            S.lastErr = (it.name || "") + ": " + err.message;
          }
        )
        .then(next);
    }
    return next().then(function () {
      S.busy = false;
      S.prog = "";
      S.pct = 0;
      say(
        (S.stop ? "Parado. " : "") +
          ok +
          " arquivo(s) processado(s)" +
          (bad ? " · " + bad + " com erro" + (S.lastErr ? " (último: " + S.lastErr + ")" : "") : "") +
          ".",
        bad ? "wa" : "ok"
      );
      window.dispatchEvent(new Event("engsi:db"));
      render();
    });
  }
  // lista as ENG-SI da pasta do Drive (todas as páginas)
  function listDrive() {
    return Promise.resolve().then(function () {
      var id = needCfg(),
        key = encodeURIComponent(S.cfg.key),
        all = [];
      var meta = gdFetch(GD + "/" + id + "?fields=id,name,mimeType&supportsAllDrives=true&key=" + key).then(function (r) {
        return r.json();
      });
      function page(tok) {
        var q = encodeURIComponent("'" + id + "' in parents and trashed = false");
        return gdFetch(
          GD +
            "?q=" +
            q +
            "&pageSize=1000&fields=" +
            encodeURIComponent("nextPageToken,files(id,name,size,modifiedTime,mimeType)") +
            "&supportsAllDrives=true&includeItemsFromAllDrives=true&key=" +
            key +
            (tok ? "&pageToken=" + encodeURIComponent(tok) : "")
        )
          .then(function (r) {
            return r.json();
          })
          .then(function (d) {
            all = all.concat(d.files || []);
            return d.nextPageToken ? page(d.nextPageToken) : all;
          });
      }
      return Promise.all([meta, page("")]).then(function (res) {
        var files = res[1]
          .filter(function (f) {
            return /\.(xlsx|xlsm)$/i.test(f.name) || f.mimeType === "application/vnd.google-apps.spreadsheet";
          })
          .map(function (f) {
            return { id: f.id, name: f.name, size: +f.size || 0, mod: Date.parse(f.modifiedTime) || 0, mime: f.mimeType };
          });
        S.folder = { id: id, name: res[0].name || "ENG_SI", url: "https://drive.google.com/drive/folders/" + id };
        S.list = files;
        S.listAt = Date.now();
        S.listErr = "";
        return files;
      });
    });
  }
  // salva o link da pasta e a chave da API (e testa)
  function saveCfg(folder, key) {
    var id = folderId(folder);
    if (!id) return Promise.reject(new Error("cole o link da pasta ENG_SI (https://drive.google.com/drive/folders/…)"));
    if (!/^[A-Za-z0-9_-]{30,}$/.test(key)) return Promise.reject(new Error("a chave da API começa com “AIza” e tem uns 39 caracteres"));
    var old = S.cfg;
    S.cfg = { folder: "https://drive.google.com/drive/folders/" + id, key: key };
    return listDrive().then(
      function (files) {
        return gPost({ a: "eng_cfg", folder: S.cfg.folder, key: S.cfg.key }).then(function () {
          saveCache();
          S.cfgOpen = false;
          return files;
        });
      },
      function (e) {
        S.cfg = old;
        throw e;
      }
    );
  }
  // Ler novos: lê só as ENG-SI novas ou alteradas da pasta
  function lerNovos() {
    if (S.busy) return;
    say("Consultando a pasta ENG_SI no Google Drive…", "ok");
    render();
    listDrive()
      .then(function (files) {
        // nome "limpo" primeiro: a cópia (data no início, "(1)"…) é que vira duplicado
        var todo = files.filter(needs).sort(function (a, b) {
          return (C.fileMeta(a.name).copy ? 1 : 0) - (C.fileMeta(b.name).copy ? 1 : 0) || a.mod - b.mod;
        });
        if (!todo.length) {
          say("Nada novo na pasta ENG_SI (" + files.length + " arquivo(s)).", "ok");
          render();
          return;
        }
        return runQueue(todo, readDrive, "Lendo");
      })
      .catch(function (e) {
        say("Não deu para ler a pasta: " + e.message, "er");
        render();
      });
  }
  // relê os arquivos lidos com uma versão antiga do leitor
  function relerLeitorNovo() {
    var ids = S.db.files
      .filter(function (e) {
        return stale(e) && e.src !== "pc";
      })
      .map(function (e) {
        return e.fid;
      });
    var files = (S.list || []).filter(function (f) {
      return ids.indexOf(f.id) >= 0;
    });
    if (!files.length) {
      say("Nenhum arquivo do Drive para reler (arquivos carregados do PC: carregue de novo).", "wa");
      render();
      return;
    }
    runQueue(files, readDrive, "Relendo");
  }
  // relê um arquivo só
  function relerUm(fid) {
    var f = (S.list || []).filter(function (x) {
      return x.id === fid;
    })[0];
    if (!f) {
      say("Esse arquivo não está na pasta do Drive (foi carregado do PC?). Carregue de novo pelo botão Carregar do PC.", "wa");
      render();
      return;
    }
    runQueue([f], readDrive, "Relendo");
  }
  // marca um arquivo (ignorar, revisar…) no banco
  function marcar(fid, state) {
    var e = regBy(fid),
      f = (S.list || []).filter(function (x) {
        return x.id === fid;
      })[0];
    var base = e
      ? Object.assign({}, e)
      : { fid: fid, name: f ? f.name : fid, size: f ? String(f.size) : "", mod: f ? String(f.mod) : "", src: "drive" };
    base.state = state;
    base.note = state === "ignorado" ? "ignorado na aba ENG-SI" : base.note;
    base.at = new Date().toISOString();
    var old = f && regFor(f);
    if (state === "ignorado" && old && String(old.fid) !== String(fid)) {
      // registro antigo (ID anterior) do mesmo arquivo
      var o2 = Object.assign({}, old, { state: "ignorado", note: "ignorado na aba ENG-SI", at: base.at });
      gPost({ a: "eng_put", file: o2, rows: [] }).then(
        function () {
          putLocal(o2, []);
          render();
        },
        function () {}
      );
    }
    gPost({ a: state === "ignorado" ? "eng_put" : "eng_file", file: base, rows: [] }).then(
      function () {
        putLocal(base, state === "ignorado" ? [] : null);
        render();
      },
      function (er) {
        say("Não gravou no Google: " + er.message, "er");
        render();
      }
    );
  }
  // lê ENG-SI escolhidas no PC (sem Drive)
  function carregarPC(files) {
    var list = Array.prototype.slice.call(files || []).filter(function (f) {
      return /\.(xlsx|xlsm)$/i.test(f.name);
    });
    if (!list.length) {
      say("Escolha arquivos .xlsx da ENG-SI.", "wa");
      render();
      return;
    }
    runQueue(
      list.map(function (f) {
        return { name: f.name, file: f };
      }),
      function (it) {
        return it.file.arrayBuffer().then(function (ab) {
          return processBytes(
            { fid: "pc:" + it.file.name, name: it.file.name, size: it.file.size, mod: it.file.lastModified, src: "pc" },
            new Uint8Array(ab)
          );
        });
      },
      "Lendo do PC"
    );
  }

  // ---------------------------------------------------------------- visão (vigente, ajustes, filtros)
  function fixKey(r) {
    return r.siteKey + "|" + r.op + "|" + r.tec;
  }
  // correções manuais gravadas para esta linha (site + operadora + tecnologia)
  function fixesFor(r) {
    var k = fixKey(r),
      o = {};
    S.db.fixes.forEach(function (x) {
      if (x.key === k) o[x.field] = x.value;
    });
    return o;
  }
  // visão do banco: uma linha atual por site/operadora/tecnologia (+ versões antigas), com as correções aplicadas
  function view() {
    var best = {},
      all = {};
    S.db.rows.forEach(function (r) {
      var k = fixKey(r);
      (all[k] = all[k] || []).push(r);
      var b = best[k];
      if (!b || r.rank > b.rank || (r.rank === b.rank && String(r.at) > String(b.at))) best[k] = r;
    });
    var out = [];
    Object.keys(all).forEach(function (k) {
      all[k].sort(function (a, b) {
        return b.rank - a.rank || String(b.at).localeCompare(String(a.at));
      });
      all[k].forEach(function (r) {
        var v = Object.assign({}, r),
          fx = fixesFor(r),
          isBest = r === best[k];
        v.cur = isBest;
        v.others = all[k].length - 1;
        v.fx = fx;
        if (isBest && Object.keys(fx).length) {
          Object.keys(fx).forEach(function (f) {
            if (f !== "status") v[f] = fx[f];
          });
          v.status = "Ajustado";
        }
        out.push(v);
      });
    });
    return out;
  }
  // aplica os filtros da tela (pesquisa, operadora, regional, tecnologia, status, só VIVO, antigas)
  function filt(rows) {
    var f = S.f,
      q = f.q.trim().toUpperCase(),
      qk = C.core(q),
      vivoSites = {};
    rows.forEach(function (r) {
      if (r.op === "VIVO") vivoSites[r.siteKey] = 1;
    });
    return rows
      .filter(function (r) {
        if (!f.old && !r.cur) return false;
        if (f.op && r.op !== f.op) return false;
        if (f.reg && r.reg !== f.reg) return false;
        if (f.tec && r.tec !== f.tec) return false;
        if (f.st && r.status !== f.st) return false;
        if (f.vivo && !vivoSites[r.siteKey]) return false;
        if (q) {
          var hay = [r.site, r.eng, r.file, r.vlan, r.infraIp, r.infraGw, r.s1Ip, r.oamIp, r.secIp, r.central, r.oc]
            .join(" ")
            .toUpperCase();
          if (hay.indexOf(q) < 0 && r.siteKey.indexOf(qk) < 0) return false;
        }
        return true;
      })
      .sort(function (a, b) {
        return (
          a.siteKey.localeCompare(b.siteKey) ||
          a.tec.localeCompare(b.tec) ||
          (a.op === "TIM" ? -1 : 1) - (b.op === "TIM" ? -1 : 1) ||
          b.rank - a.rank
        );
      });
  }

  // ---------------------------------------------------------------- render
  function say(m, t) {
    S.msg = m;
    S.msgT = t || "ok";
  }
  function opPill(op) {
    return '<span class="pill ' + (op === "TIM" ? "tim" : op === "VIVO" ? "vivo" : "unk") + '">' + esc(op === "?" ? "?" : op) + "</span>";
  }
  function stPill(s) {
    return '<span class="pill st-' + esc(s) + '">' + esc(s) + "</span>";
  }
  // etiqueta colorida do estado do arquivo
  function fPill(s) {
    var lab =
      {
        lido: "Lido",
        novo: "Novo",
        duplicado: "Duplicado",
        ignorado: "Ignorado",
        erro: "Erro",
        "sem-ip": "Sem IP 4G/5G",
        antigo: "Versão antiga",
        mudou: "Mudou no Drive"
      }[s] || s;
    return '<span class="pill f-' + esc(s === "mudou" ? "novo" : s) + '">' + esc(lab) + "</span>";
  }
  function ipm(ip, m) {
    return ip ? esc(ip) + (m ? '<span class="muted">' + esc(m) + "</span>" : "") : '<span class="muted">—</span>';
  }
  function fdate(v) {
    var n = +v;
    if (!n) return v ? esc(String(v).slice(0, 10)) : "";
    var d = new Date(n);
    return ("0" + d.getDate()).slice(-2) + "/" + ("0" + (d.getMonth() + 1)).slice(-2) + "/" + d.getFullYear();
  }
  // ID atual do arquivo no Drive (o registro pode ter um ID antigo do mesmo arquivo) e link para abrir o original
  function driveId(fid, name) {
    fid = String(fid || "");
    if (!fid) return "";
    if (S.list) {
      if (
        S.list.some(function (f) {
          return f.id === fid;
        })
      )
        return fid;
      var f2 = S.list.filter(function (f) {
        return f.name === name;
      })[0];
      if (f2) return f2.id;
    }
    return /^pc:/.test(fid) ? "" : fid; // carregado do PC: só tem link se o mesmo arquivo estiver no Drive
  }
  function fileUrl(fid, name) {
    var id = driveId(fid, name);
    return id ? "https://docs.google.com/spreadsheets/d/" + encodeURIComponent(id) + "/edit" : "";
  }
  // link para abrir a ENG-SI no Drive
  function fileLink(fid, name, text) {
    var u = fileUrl(fid, name);
    return u
      ? '<a class="eng-lnk" href="' +
          esc(u) +
          '" target="_blank" rel="noopener" title="abrir a ENG-SI original no Google Drive">' +
          text +
          " ↗</a>"
      : text;
  }
  function hhmm(t) {
    var d = new Date(t);
    return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
  }
  function uniq(a) {
    return a
      .filter(function (x, i) {
        return x && a.indexOf(x) === i;
      })
      .sort();
  }

  // linhas da tabela de arquivos (pasta do Drive × banco)
  function fileRows() {
    var reg = {},
      out = [];
    S.db.files.forEach(function (e) {
      reg[e.fid] = e;
    });
    (S.list || []).forEach(function (f) {
      var e = reg[f.id],
        same = !!e;
      if (!e) {
        e = regFor(f);
        if (e && !reg[e.fid]) e = null;
      } // nome + tamanho (ID novo)
      if (!e) out.push({ fid: f.id, name: f.name, mod: f.mod, size: f.size, state: "novo", src: "drive", drive: true });
      else {
        var x = Object.assign({}, e, { drive: true, fid: f.id, oldFid: same ? "" : e.fid });
        if (same && e.state !== "ignorado" && (String(e.mod) !== String(f.mod) || String(e.size) !== String(f.size))) x.state = "mudou";
        out.push(x);
        delete reg[e.fid];
      }
    });
    if (!S.list)
      Object.keys(reg).forEach(function (k) {
        out.push(Object.assign({}, reg[k], { drive: false }));
      });
    else
      Object.keys(reg).forEach(function (k) {
        if (reg[k].src === "pc") out.push(Object.assign({}, reg[k], { drive: false }));
      });
    // versão antiga: mesmo nº de ENG-SI com versão maior lida
    var top = {};
    out.forEach(function (x) {
      var m = C.fileMeta(x.name);
      if (m.eng && x.state === "lido") top[m.eng] = Math.max(top[m.eng] || 0, m.ver);
    });
    out.forEach(function (x) {
      var m = C.fileMeta(x.name);
      if (x.state === "lido" && m.eng && m.ver < top[m.eng]) {
        x.old = true;
      }
    });
    return out.sort(function (a, b) {
      return (+b.mod || 0) - (+a.mod || 0) || String(a.name).localeCompare(String(b.name));
    });
  }

  // card 1: fonte (pasta do Drive), botões e contadores
  function cardFonte(kp) {
    var st = S.loading
      ? '<span class="gh-st busy">carregando banco…</span>'
      : S.err
        ? '<span class="gh-st err">' + esc(S.err) + "</span>"
        : S.loaded
          ? '<span class="gh-st ok">banco ENG-SI conectado</span>'
          : '<span class="gh-st off">mostrando cópia salva neste navegador</span>';
    var novos = kp.novos,
      stl = S.db.files.filter(stale).length;
    var h =
      '<section class="card"><h2><span class="n">1</span>Arquivos ENG-SI · pasta ENG_SI do Google Drive</h2>' +
      '<div class="gh-box">' +
      st +
      (S.folder
        ? '<span>Pasta: <a href="' + esc(S.folder.url) + '" target="_blank" rel="noopener">' + esc(S.folder.name) + "</a></span>"
        : "") +
      (S.listAt ? '<span class="muted">pasta consultada às ' + hhmm(S.listAt) + "</span>" : "") +
      "</div>" +
      '<div class="eng-bar">' +
      '<button class="primary" type="button" id="engNovos"' +
      (S.busy ? " disabled" : "") +
      ">⟳ Ler novos" +
      (S.list ? " (" + novos + ")" : "") +
      "</button>" +
      '<button class="ghost" type="button" id="engLista"' +
      (S.busy ? " disabled" : "") +
      ">Consultar a pasta</button>" +
      '<label class="ghost" style="display:inline-flex;align-items:center;gap:6px;cursor:pointer;background:var(--c-ghost);border-radius:6px;padding:7px 13px;font-weight:600">⬆ Carregar do PC<input type="file" id="engPc" accept=".xlsx,.xlsm" multiple hidden></label>' +
      (stl
        ? '<button class="ghost" type="button" id="engRelerV"' +
          (S.busy ? " disabled" : "") +
          ">Reler com o leitor/regras novas (" +
          stl +
          ")</button>"
        : "") +
      (S.busy ? '<button class="danger" type="button" id="engStop">Parar</button>' : "") +
      '<button class="ghost sm" type="button" id="engReload" title="buscar o banco de novo no Google">↻ banco</button>' +
      '<button class="ghost sm" type="button" id="engCfgBtn">⚙ Pasta e chave</button></div>' +
      (S.cfgOpen || (!S.err && !S.outdated && S.loaded && (!folderId(S.cfg.folder) || !S.cfg.key)) ? cfgForm() : "") +
      (S.busy
        ? '<div class="muted u-fs-12_5">' + esc(S.prog) + '</div><div class="eng-prog"><i style="width:' + (S.pct || 0) + '%"></i></div>'
        : "") +
      (S.msg ? '<div class="eng-msg ' + S.msgT + '">' + esc(S.msg) + "</div>" : "") +
      '<div class="eng-kpis">' +
      k("Arquivos na pasta", S.list ? S.list.length : "—") +
      k("Lidos", kp.lidos) +
      k("Novos", S.list ? novos : "—", novos ? "hot" : "") +
      k("Duplicados", kp.dup) +
      k("Versão antiga", kp.old) +
      k("Sem IP 4G/5G", kp.sem) +
      k("A revisar", kp.rev, kp.rev ? "warn" : "") +
      k("Sites com VIVO", kp.vivo) +
      "</div>";
    if (S.outdated) h += setupHelp();
    return h + "</section>";
    function k(l, v, c) {
      return '<div class="eng-k ' + (c || "") + '">' + esc(l) + "<b>" + esc(v) + "</b></div>";
    }
  }
  // formulário de configuração da pasta/chave do Drive
  function cfgForm() {
    return (
      '<div class="eng-rev u-bg-c-alt u-bdc-c-border"><b>Pasta ENG_SI do Google Drive</b>' +
      '<div class="muted u-fs-12 u-m-2-0-8">A pasta precisa estar compartilhada como “Qualquer pessoa com o link · Leitor”. A chave é da Google Drive API, restrita a https://eudenes.github.io/*. Fica salvo na planilha: vale para todos os computadores.</div>' +
      '<label style="display:flex;flex-direction:column;gap:2px;font-size:11px;color:var(--c-muted);margin-bottom:6px">Link da pasta ENG_SI<input id="engCfgF" class="ed" style="width:100%;max-width:560px" placeholder="https://drive.google.com/drive/folders/…" value="' +
      esc(S.cfg.folder) +
      '"></label>' +
      '<label style="display:flex;flex-direction:column;gap:2px;font-size:11px;color:var(--c-muted);margin-bottom:8px">Chave da API (começa com AIza)<input id="engCfgK" class="ed" style="width:100%;max-width:560px" placeholder="AIza…" value="' +
      esc(S.cfg.key) +
      '"></label>' +
      '<div class="eng-bar u-m-0"><button class="primary sm" type="button" id="engCfgSave">Salvar e testar</button><button class="ghost sm" type="button" id="engCfgCancel">Fechar</button></div></div>'
    );
  }
  // passo a passo para atualizar o Apps Script (quando ele ainda não tem as rotas da ENG-SI)
  function setupHelp() {
    return (
      '<div class="eng-msg wa"><b>Falta atualizar o Apps Script do histórico (uma vez só)</b><ol class="eng-steps">' +
      "<li>Abra a planilha do histórico → <b>Extensões › Apps Script</b>.</li>" +
      "<li>No arquivo <b>Código.gs</b>, cole o conteúdo novo de <span class=mono>google-apps-script/Historico.gs</span> do GitHub.</li>" +
      "<li>No arquivo <b>EngSi.gs</b> (crie em <b>+ › Script</b> se não existir), cole <span class=mono>google-apps-script/EngSi.gs</span>.</li>" +
      "<li><b>Implantar › Gerenciar implantações</b> → lápis → Versão: <b>Nova versão</b> → <b>Implantar</b>.</li>" +
      "<li>O endereço continua o mesmo. Volte aqui e clique em <b>↻ banco</b>.</li></ol></div>"
    );
  }

  // card 2: tabela de sites e IPs com filtros e exportar
  function cardIps(V, rows) {
    var f = S.f,
      regs = uniq(
        V.map(function (r) {
          return r.reg;
        })
      ),
      tecs = uniq(
        V.map(function (r) {
          return r.tec;
        })
      );
    var sel = function (id, lab, opts, val) {
      return (
        '<select id="' +
        id +
        '"><option value="">' +
        lab +
        "</option>" +
        opts
          .map(function (o) {
            return "<option" + (o === val ? " selected" : "") + ">" + esc(o) + "</option>";
          })
          .join("") +
        "</select>"
      );
    };
    var h =
      '<section class="card"><h2><span class="n">2</span>Sites e IPs</h2><div class="eng-bar">' +
      '<input type="search" id="engQ" placeholder="Buscar site, IP, VLAN ou ENG-SI" value="' +
      esc(f.q) +
      '">' +
      sel("engFOp", "Operadora: todas", ["TIM", "VIVO", "?"], f.op) +
      sel("engFReg", "Regional: todas", regs, f.reg) +
      sel("engFTec", "Tecnologia: todas", tecs, f.tec) +
      sel("engFSt", "Status: todos", ["OK", "Corrigido", "Ajustado", "Revisar"], f.st) +
      '<label class="muted" style="display:inline-flex;gap:5px;align-items:center"><input type="checkbox" id="engFVivo"' +
      (f.vivo ? " checked" : "") +
      "> só sites com VIVO</label>" +
      '<label class="muted" style="display:inline-flex;gap:5px;align-items:center"><input type="checkbox" id="engFOld"' +
      (f.old ? " checked" : "") +
      "> versões antigas</label>" +
      '<button class="ghost sm" type="button" id="engClr">limpar filtros</button><button class="ghost" type="button" id="engXls">⬇ Exportar .xlsx</button></div>';
    if (!rows.length && !V.length && S.loading)
      return h + '<div class="skel" role="status" aria-label="Carregando banco…"><i></i><i></i><i></i><i></i></div></section>';
    if (!rows.length)
      return (
        h +
        '<div class="empty-pane">' +
        (V.length ? "Nenhuma linha com esses filtros." : "O banco ainda está vazio — clique em <b>Ler novos</b>.") +
        "</div></section>"
      );
    var max = 600,
      show = rows.slice(0, max);
    h +=
      '<div class="eng-wrap"><table class="eng-t"><thead><tr><th>Site</th><th>Op.</th><th>Tec</th><th>Reg · central</th><th>VLAN</th><th>IP infra</th><th>Gateway</th><th>Rede infra</th><th>S1/X2</th><th>O&amp;M</th><th>S1 Sec/Add</th><th>ENG-SI</th><th>Status</th></tr></thead><tbody>';
    show.forEach(function (r) {
      var key = r.k || r.fid + "|" + r.siteKey + "|" + r.op + "|" + r.tec,
        on = !!S.open[key];
      h +=
        '<tr class="r' +
        (on ? " on" : "") +
        '" data-k="' +
        esc(key) +
        '"><td class="site">' +
        esc(r.site) +
        (r.cur ? "" : ' <span class="pill">antiga</span>') +
        "</td><td>" +
        opPill(r.op) +
        "</td><td>" +
        esc(r.tec) +
        "</td><td>" +
        esc(r.reg) +
        (r.central ? ' <span class="muted">· ' + esc(r.central) + "</span>" : "") +
        '</td><td class="ip">' +
        (r.vlan ? esc(r.vlan) : '<span class="muted">—</span>') +
        '</td><td class="ip">' +
        ipm(r.infraIp, r.infraMask) +
        '</td><td class="ip">' +
        ipm(r.infraGw) +
        '</td><td class="ip">' +
        ipm(r.infraRede) +
        '</td><td class="ip">' +
        ipm(r.s1Ip, r.s1Mask) +
        '</td><td class="ip">' +
        ipm(r.oamIp, r.oamMask) +
        '</td><td class="ip">' +
        ipm(r.secIp, r.secMask) +
        "</td><td>" +
        fileLink(r.fid, r.file, esc((r.eng || r.file || "").replace(/^ENG-SI-/, "")) + (r.eng ? " v" + esc(r.ver) : "")) +
        (r.others && r.cur ? ' <span class="muted" title="outras ENG-SI com este site">+' + r.others + "</span>" : "") +
        "</td><td>" +
        stPill(r.status) +
        "</td></tr>";
      if (on) h += '<tr><td class="det" colspan="13">' + detail(r) + "</td></tr>";
    });
    h +=
      '</tbody></table></div><div class="muted u-fs-12 u-mt-6">' +
      rows.length +
      " linha(s)" +
      (rows.length > max ? " · mostrando " + max + " (use a busca)" : "") +
      " · clique numa linha para ver de onde veio cada valor</div></section>";
    return h;
  }
  var LAB = {
    vlan: "VLAN",
    infraIp: "IP infra",
    infraGw: "Gateway infra",
    infraRede: "Rede infra",
    infraMask: "Máscara infra",
    s1Ip: "IP S1/X2",
    s1Rede: "Rede S1/X2",
    s1Mask: "Máscara S1/X2",
    oamIp: "IP O&M",
    oamRede: "Rede O&M",
    oamMask: "Máscara O&M",
    secIp: "IP S1 Sec/Add",
    secRede: "Rede S1 Sec/Add",
    secMask: "Máscara S1 Sec/Add"
  };
  // detalhe de uma linha: todos os IPs, de onde vieram e correções
  function detail(r) {
    var h =
      '<div class="u-fw-600 u-mb-2">' +
      esc(r.site) +
      " · " +
      esc(r.op) +
      " " +
      esc(r.tec) +
      (r.vendor ? ' <span class="muted">· ' + esc(r.vendor) + "</span>" : "") +
      (r.oc ? ' <span class="muted">· OC ' + esc(r.oc) + "</span>" : "") +
      "</div>" +
      '<div class="muted u-fs-12">' +
      fileLink(r.fid, r.file, esc(r.file)) +
      " · " +
      esc(r.origem) +
      (r.opHow ? " · operadora pelo " + esc(r.opHow) : "") +
      '</div><div class="eng-grid">';
    C.FIELDS.forEach(function (f) {
      if (!r[f]) return;
      h +=
        '<div class="eng-f"><span>' +
        LAB[f] +
        "</span><b>" +
        esc(r[f]) +
        "</b>" +
        (r.fx && r.fx[f] ? "<i>ajustado à mão</i>" : r.src && r.src[f] ? "<i>" + esc(r.src[f]) + "</i>" : "") +
        "</div>";
    });
    h += "</div>";
    if (r.obs && r.obs.length)
      h +=
        '<ul class="eng-obs">' +
        r.obs
          .map(function (o) {
            return "<li>" + esc(o) + "</li>";
          })
          .join("") +
        "</ul>";
    if (r.fix && r.fix.length) h += '<div class="muted u-fs-12">IP sem pontos corrigido: ' + esc(r.fix.join(" · ")) + "</div>";
    if (r.others) {
      var k = fixKey(r),
        outros = S.db.rows.filter(function (x) {
          return fixKey(x) === k && x !== r && x.k !== r.k;
        });
      h +=
        '<div class="muted u-fs-12 u-mt-4">Também em: ' +
        outros
          .map(function (x) {
            return esc(x.eng + " v" + x.ver) + " (" + esc(x.infraIp || x.s1Ip) + ")";
          })
          .join(" · ") +
        "</div>";
    }
    h +=
      '<div class="eng-bar u-m-8-0-0"><button class="ghost sm" type="button" data-copy="' +
      esc(r.k) +
      '">Copiar IPs</button>' +
      '<button class="ghost sm" type="button" data-rs4g="' +
      esc(r.site) +
      '">Usar no RanSharing (etapa 0)</button>' +
      '<button class="ghost sm" type="button" data-fixopen="' +
      esc(r.k) +
      '">Corrigir valores</button>' +
      '<button class="ghost sm" type="button" data-view="' +
      esc(r.k) +
      '">🔍 Mostrar a planilha e ensinar</button></div>';
    if (S.fixOpen === r.k) h += fixForm(r);
    if (S.vw && S.vw.k === r.k && S.vwWhere !== "rev") h += viewerHtml(r);
    return h;
  }

  // ---------------------------------------------------------------- planilha dentro da aba + "ensinar onde está"
  function sheetShort(n) {
    return /autom/i.test(n) ? "AUTOMÁTICO" : String(n).trim();
  }
  // nº da coluna → letra do Excel
  function colName(c) {
    var s2 = "";
    c++;
    while (c > 0) {
      var m = (c - 1) % 26;
      s2 = String.fromCharCode(65 + m) + s2;
      c = Math.floor((c - 1) / 26);
    }
    return s2;
  }
  // abre a planilha original no visualizador (para conferir ou ensinar onde está um campo)
  function openViewer(r) {
    if (S.vw && S.vw.k === r.k) {
      S.vw = null;
      return render();
    }
    S.vw = { k: r.k, loading: true };
    render();
    var id = "";
    function dl(fid) {
      return gdFetch(GD + "/" + encodeURIComponent(fid) + "?alt=media&supportsAllDrives=true&key=" + encodeURIComponent(S.cfg.key));
    }
    Promise.resolve()
      .then(function () {
        needCfg();
        return S.list ? null : listDrive();
      })
      .then(function () {
        id = driveId(r.fid, r.file);
        if (!id)
          throw new Error(
            "o arquivo “" +
              r.file +
              "” foi carregado do PC e não está na pasta ENG_SI do Drive — ponha-o na pasta e clique em Consultar a pasta"
          );
        return dl(id).catch(function (e1) {
          // ID antigo: procura o arquivo pelo nome na pasta e tenta de novo
          return listDrive().then(function () {
            var f = (S.list || []).filter(function (q) {
              return q.name === r.file;
            })[0];
            if (!f || f.id === id) throw new Error(f ? e1.message : "o arquivo “" + r.file + "” não está mais na pasta ENG_SI do Drive");
            id = f.id;
            return dl(id);
          });
        });
      })
      .then(function (res) {
        return res.arrayBuffer();
      })
      .then(function (ab) {
        var data = new Uint8Array(ab),
          names = XLSX.read(data, { type: "array", bookSheets: true }).SheetNames || [],
          use = C.pickSheets(names);
        var wb = XLSX.read(data, { type: "array", sheets: use });
        var sheets = use.map(function (n) {
          return { name: n, rows: C.sheetRows(XLSX, wb.Sheets[n]) };
        });
        var first = Object.keys(r.src || {}).map(function (k) {
          return String(r.src[k]).split("!")[0];
        })[0];
        var si = Math.max(
          0,
          sheets
            .map(function (x) {
              return sheetShort(x.name);
            })
            .indexOf(first)
        );
        if (!first) {
          var pl = sheets
            .map(function (x) {
              return x.name;
            })
            .filter(function (n) {
              return !/autom/i.test(n);
            })[0];
          if (pl)
            si = sheets
              .map(function (x) {
                return x.name;
              })
              .indexOf(pl);
        }
        S.vw = { k: r.k, sheets: sheets, si: si, sel: null, fid: id };
      })
      .catch(function (er) {
        S.vw = { k: r.k, err: "Não deu para abrir a planilha: " + ((er && er.message) || er) };
      })
      .then(render);
  }
  function genericLab(t) {
    return t.length <= 5 || /^(rede|network|mask|mascara|subnet mask|ip|gateway|gw|vip|dgw.*|address)$/.test(t);
  }
  // rótulos perto de uma célula (acima e à esquerda) — usados para ensinar o leitor
  function labelsAt(rows, r, c) {
    var out = { above: null, left: null },
      k,
      v;
    for (k = 1; k <= 6 && r - k >= 0; k++) {
      v = String((rows[r - k] || [])[c] || "").trim();
      if (v && !C.isValueText(v)) {
        out.above = { lab: v, row: r - k };
        break;
      }
    }
    if (out.above && genericLab(C.norm(out.above.lab))) {
      var ctx = [];
      for (var up = 1; up <= 2; up++) {
        var rw = rows[out.above.row - up] || [];
        for (var cc = c; cc >= 0; cc--) {
          var t2 = String(rw[cc] || "").trim();
          if (t2) {
            if (!C.isValueText(t2)) ctx.push(t2);
            break;
          }
        }
      }
      out.above.ctx = ctx.reverse().join(" ");
    }
    for (k = 1; k <= 4 && c - k >= 0; k++) {
      v = String((rows[r] || [])[c - k] || "").trim();
      if (v && !C.isValueText(v)) {
        out.left = { lab: v };
        break;
      }
      if (v) break;
    }
    return out;
  }
  // visualizador da planilha (grade com a célula escolhida)
  function viewerHtml(r) {
    var V = S.vw;
    if (V.loading) return '<div class="eng-vw muted">Abrindo a planilha do Drive…</div>';
    if (V.err)
      return (
        '<div class="eng-vw"><div class="eng-msg er u-m-0">' +
        esc(V.err) +
        '</div><div class="eng-bar u-m-6-0-0">' +
        fileLink(r.fid, r.file, "Abrir no Google Drive") +
        '<button class="ghost sm" type="button" data-vclose="1">Fechar</button></div></div>'
      );
    var sh = V.sheets[V.si] || { name: "", rows: [] },
      rows = sh.rows,
      short = sheetShort(sh.name);
    var srcCells = {};
    Object.keys(r.src || {}).forEach(function (f) {
      var p = String(r.src[f]).split("!");
      if (p[0] === short) srcCells[p[1]] = LAB[f] || f;
    });
    var maxR = 0,
      maxC = 0;
    rows.forEach(function (rw, i) {
      (rw || []).forEach(function (v, j) {
        if (String(v || "").trim()) {
          if (i > maxR) maxR = i;
          if (j > maxC) maxC = j;
        }
      });
    });
    maxR = Math.min(maxR, 199);
    maxC = Math.min(maxC, 45);
    var h =
      '<div class="eng-vw"><div class="eng-bar u-m-0-0-6"><b class="u-fs-12_5">Planilha:</b> ' +
      fileLink(V.fid, r.file, esc(r.file)) +
      '<span class="muted u-fs-12">· amarelo = onde o leitor achou os valores · clique na célula certa para ensinar</span>' +
      '<button class="ghost sm" type="button" data-vclose="1">Fechar planilha</button></div><div class="tabs">' +
      V.sheets
        .map(function (x, i) {
          return (
            '<button class="ghost sm' + (i === V.si ? " on" : "") + '" type="button" data-vsh="' + i + '">' + esc(x.name) + "</button>"
          );
        })
        .join("") +
      '</div><div class="eng-grid2"><table><thead><tr><th></th>';
    for (var c = 0; c <= maxC; c++) h += "<th>" + colName(c) + "</th>";
    h += "</tr></thead><tbody>";
    for (var i = 0; i <= maxR; i++) {
      h += '<tr><td class="rn">' + (i + 1) + "</td>";
      for (c = 0; c <= maxC; c++) {
        var v = String((rows[i] || [])[c] || ""),
          ref = colName(c) + (i + 1),
          cls = (srcCells[ref] ? "src" : "") + (V.sel && V.sel.r === i && V.sel.c === c ? " sel" : "");
        h +=
          '<td data-rc="' +
          i +
          "," +
          c +
          '"' +
          (cls ? ' class="' + cls + '"' : "") +
          ' title="' +
          esc(ref + (srcCells[ref] ? " · " + srcCells[ref] : "") + (v ? " = " + v : "")) +
          '">' +
          esc(v.length > 26 ? v.slice(0, 25) + "…" : v) +
          "</td>";
      }
      h += "</tr>";
    }
    h += "</tbody></table></div>";
    if (V.sel) h += teachForm(r, rows, short);
    return h + "</div>";
  }
  // formulário "ensinar": este valor é o campo X (vira regra para as próximas ENG-SI)
  function teachForm(r, rows, short) {
    var sel = S.vw.sel,
      val = String((rows[sel.r] || [])[sel.c] || "").trim(),
      ref = short + "!" + colName(sel.c) + (sel.r + 1),
      L = labelsAt(rows, sel.r, sel.c);
    var opDef = r.op === "TIM" || r.op === "VIVO" ? r.op : "VIVO";
    var h =
      '<div class="eng-teach"><div><b>' +
      esc(ref) +
      '</b> = <span class="mono">' +
      (val ? esc(val) : '<span class="muted">(vazia)</span>') +
      "</span></div>";
    if (!val) return h + '<div class="muted">Escolha uma célula com o valor (IP, VLAN, máscara).</div></div>';
    h +=
      '<div class="eng-bar u-m-6-0">Esta célula é: <select id="engTField">' +
      C.FIELDS.map(function (f) {
        return '<option value="' + f + '">' + esc(LAB[f]) + "</option>";
      }).join("") +
      "</select>" +
      ' da <select id="engTOp"><option' +
      (opDef === "TIM" ? " selected" : "") +
      ">TIM</option><option" +
      (opDef === "VIVO" ? " selected" : "") +
      ">VIVO</option></select></div>";
    var opts = [];
    if (L.above)
      opts.push([
        "col",
        L.above.lab,
        L.above.ctx || "",
        "rótulo em cima: “" + L.above.lab + "”" + (L.above.ctx ? " (dentro de “" + L.above.ctx + "”)" : "")
      ]);
    if (L.left) opts.push(["left", L.left.lab, "", "rótulo à esquerda: “" + L.left.lab + "”"]);
    if (opts.length)
      h +=
        '<div class="u-m-4-0-6">Nos próximos arquivos, reconhecer pelo ' +
        opts
          .map(function (o, i) {
            return (
              '<label style="display:inline-flex;gap:4px;align-items:center;margin-right:10px"><input type="radio" name="engTKind" value="' +
              i +
              '"' +
              (i === 0 ? " checked" : "") +
              ">" +
              esc(o[3]) +
              "</label>"
            );
          })
          .join("") +
        "</div>";
    else h += '<div class="muted u-m-4-0-6">Não há rótulo de texto em cima nem à esquerda desta célula: dá para usar só neste site.</div>';
    S.vw.opts = opts;
    S.vw.val = val;
    S.vw.ref = ref;
    h +=
      '<div class="eng-bar u-m-0">' +
      (opts.length
        ? '<button class="primary sm" type="button" data-teach="' +
          esc(r.k) +
          '">Ensinar (vale para os próximos) e reler este arquivo</button>'
        : "") +
      '<button class="ghost sm" type="button" data-vfix="' +
      esc(r.k) +
      '">Só usar este valor neste site</button></div></div>';
    return h;
  }
  // valor normalizado de um campo corrigido à mão
  function normField(f, v) {
    v = String(v || "").trim();
    if (f === "vlan") return C.vlanVal(v);
    if (/Mask$/.test(f)) return C.maskVal(v);
    if (C.ipOk(v.split("/")[0].trim())) return v.split("/")[0].trim();
    return null;
  }
  // formulário de correção manual de IPs de uma linha
  function fixForm(r) {
    var fs = ["vlan", "infraIp", "infraGw", "infraMask", "s1Ip", "s1Mask", "oamIp"];
    return (
      '<div class="eng-rev" data-form="' +
      esc(r.k) +
      '">' +
      fs
        .map(function (f) {
          return "<label>" + LAB[f] + '<input class="ed" data-f="' + f + '" value="' + esc(r[f] || "") + '"></label>';
        })
        .join("") +
      '<div class="eng-bar u-m-0"><button class="primary sm" type="button" data-fixsave="' +
      esc(r.k) +
      '">Salvar no banco</button><button class="ghost sm" type="button" data-fixok="' +
      esc(r.k) +
      '">Está certo assim (conferido)</button>' +
      '<button class="ghost sm" type="button" data-fixclr="' +
      esc(r.k) +
      '">Desfazer ajustes</button></div></div>'
    );
  }

  // lista das regras ensinadas
  function rulesList() {
    var L = labelRules();
    if (!L.length) return "";
    return (
      '<details class="u-mt-8"><summary class="muted u-cur-pointer u-fs-12_5">Regras ensinadas (' +
      L.length +
      ')</summary><table class="eng-t u-mt-6"><tbody>' +
      L.map(function (x) {
        var a = x.sig.split("|"),
          b = x.op.split("|");
        return (
          "<tr><td>" +
          (a[1] === "left" ? "rótulo à esquerda" : "rótulo em cima") +
          '</td><td class="mono">“' +
          esc(a[2]) +
          "”" +
          (a[3] ? ' <span class="muted">em “' + esc(a.slice(3).join("|")) + "”</span>" : "") +
          "</td><td>→ " +
          esc(LAB[b[0]] || b[0]) +
          " " +
          opPill(b[1]) +
          '</td><td><button class="ghost sm" type="button" data-unrule="' +
          esc(x.sig) +
          '">remover</button></td></tr>'
        );
      }).join("") +
      "</tbody></table></details>"
    );
  }
  // card 4: linhas para revisar (IPs faltando ou suspeitos)
  function cardRevisao(V) {
    var rev = V.filter(function (r) {
      return r.cur && r.status === "Revisar";
    });
    var h =
      '<section class="card"><h2><span class="n">4</span>Revisão' +
      (rev.length ? ' <span class="pill u-bg-c-warnbg u-c-c-warn">' + rev.length + "</span>" : "") +
      "</h2>";
    if (!rev.length) return h + '<p class="muted u-m-0">Nada para revisar.</p>' + rulesList() + "</section>";
    h +=
      '<p class="muted u-m-0-0-8 u-fs-12_5">Itens que o leitor não teve certeza. Corrija o valor (fica salvo no banco para todos) ou ensine a operadora do bloco — os próximos arquivos com o mesmo bloco já vêm certos.</p>';
    rev.slice(0, S.showRev).forEach(function (r) {
      h +=
        '<div class="eng-rev"><div><b class="mono">' +
        esc(r.site) +
        "</b> " +
        opPill(r.op) +
        " " +
        esc(r.tec) +
        ' <span class="muted u-fs-12">· ' +
        fileLink(r.fid, r.file, esc(r.eng || r.file) + " v" + esc(r.ver)) +
        " · " +
        esc(r.origem) +
        "</span></div>" +
        '<ul class="eng-obs">' +
        r.obs
          .map(function (o) {
            return "<li>" + esc(o) + "</li>";
          })
          .join("") +
        "</ul>";
      if (r.sig && (r.op === "?" || r.opHow === "padrão TIM" || r.opHow === "faixa de IP"))
        h +=
          '<div class="eng-bar u-m-0-0-6"><span class="muted u-fs-12">Este tipo de bloco é da:</span>' +
          '<button class="ghost sm" type="button" data-rule="TIM" data-sig="' +
          esc(r.sig) +
          '" data-fid="' +
          esc(r.fid) +
          '">TIM</button><button class="ghost sm" type="button" data-rule="VIVO" data-sig="' +
          esc(r.sig) +
          '" data-fid="' +
          esc(r.fid) +
          '">VIVO</button></div>';
      h += fixForm(r)
        .replace('class="eng-rev"', 'class=""')
        .replace(
          "</div></div>",
          '<button class="ghost sm" type="button" data-view="' + esc(r.k) + '">🔍 Mostrar a planilha e ensinar</button></div></div>'
        );
      if (S.vw && S.vw.k === r.k && (S.vwWhere === "rev" || !S.open[r.k])) h += viewerHtml(r);
      h += "</div>";
    });
    if (rev.length > S.showRev)
      h += '<button class="ghost sm" type="button" id="engMoreRev">mostrar mais (' + (rev.length - S.showRev) + ")</button>";
    return h + rulesList() + "</section>";
  }

  // card 3: arquivos lidos (estado, versão, ações)
  function cardArquivos(FR) {
    var af = S.af,
      q = af.q.trim().toUpperCase();
    var rows = FR.filter(function (x) {
      var st = x.old ? "antigo" : x.state;
      if (af.st && st !== af.st && !(af.st === "novo" && x.state === "mudou")) return false;
      return !q || String(x.name).toUpperCase().indexOf(q) >= 0;
    });
    var h =
      '<section class="card"><h2><span class="n">3</span>Arquivos lidos</h2><div class="eng-bar"><input type="search" id="engAQ" placeholder="Buscar arquivo" value="' +
      esc(af.q) +
      '">' +
      '<select id="engASt"><option value="">Estado: todos</option>' +
      [
        ["novo", "Novo / mudou"],
        ["lido", "Lido"],
        ["antigo", "Versão antiga"],
        ["duplicado", "Duplicado"],
        ["sem-ip", "Sem IP 4G/5G"],
        ["ignorado", "Ignorado"],
        ["erro", "Erro"]
      ]
        .map(function (o) {
          return '<option value="' + o[0] + '"' + (af.st === o[0] ? " selected" : "") + ">" + o[1] + "</option>";
        })
        .join("") +
      "</select></div>";
    if (!rows.length)
      return (
        h +
        '<div class="empty-pane">' +
        (FR.length ? "Nenhum arquivo com esses filtros." : "Nenhum arquivo ainda — clique em <b>Consultar a pasta</b>.") +
        "</div></section>"
      );
    h +=
      '<div class="eng-wrap" style="max-height:46vh"><table class="eng-t"><thead><tr><th>Arquivo</th><th>Origem</th><th>Modificado</th><th>Estado</th><th>Linhas</th><th>VIVO</th><th>Observação</th><th></th></tr></thead><tbody>';
    rows.slice(0, 500).forEach(function (x) {
      var st = x.old ? "antigo" : x.state,
        act = "";
      if (x.state === "novo" || x.state === "mudou")
        act =
          '<button class="primary sm" type="button" data-read="' +
          esc(x.fid) +
          '">Ler</button> <button class="ghost sm" type="button" data-ign="' +
          esc(x.fid) +
          '">Ignorar</button>';
      else if (x.state === "ignorado")
        act = '<button class="ghost sm" type="button" data-read="' + esc(x.fid) + '">Ler mesmo assim</button>';
      else if (x.drive)
        act =
          '<button class="ghost sm" type="button" data-read="' +
          esc(x.fid) +
          '">Reler</button>' +
          (x.state !== "duplicado" ? ' <button class="ghost sm" type="button" data-ign="' + esc(x.fid) + '">Ignorar</button>' : "");
      h +=
        '<tr><td class="u-ws-normal u-minw-280">' +
        (x.drive ? fileLink(x.fid, x.name, esc(x.name)) : esc(x.name)) +
        "</td><td>" +
        (x.src === "pc" ? "PC" : "Drive") +
        "</td><td>" +
        fdate(x.mod) +
        "</td><td>" +
        fPill(st) +
        "</td><td>" +
        esc(x.rows || "") +
        "</td><td>" +
        (x.vivo ? "sim" : "") +
        '</td><td class="muted u-ws-normal u-maxw-340">' +
        esc(x.dupOf ? "igual a " + x.dupOf : x.note || "") +
        "</td><td>" +
        act +
        "</td></tr>";
    });
    return h + "</tbody></table></div></section>";
  }

  // contadores do topo (arquivos, lidos, novos, sem IP, sites com VIVO…)
  function kpis(V, FR) {
    var cur = V.filter(function (r) {
        return r.cur;
      }),
      vivo = {};
    cur.forEach(function (r) {
      if (r.op === "VIVO") vivo[r.siteKey] = 1;
    });
    var F = S.list ? FR : S.db.files;
    return {
      lidos: F.filter(function (x) {
        return x.state === "lido";
      }).length,
      dup: F.filter(function (x) {
        return x.state === "duplicado";
      }).length,
      sem: F.filter(function (x) {
        return x.state === "sem-ip";
      }).length,
      old: FR.filter(function (x) {
        return x.old;
      }).length,
      novos: FR.filter(function (x) {
        return x.state === "novo" || x.state === "mudou";
      }).length,
      rev: cur.filter(function (r) {
        return r.status === "Revisar";
      }).length,
      vivo: Object.keys(vivo).length
    };
  }
  // redesenha a aba mantendo a rolagem e o foco do campo
  function render() {
    var keepScroll = pane.querySelector(".eng-wrap") ? pane.querySelector(".eng-wrap").scrollTop : 0;
    var foc = document.activeElement && pane.contains(document.activeElement) ? document.activeElement.id : "",
      selS = foc && $(foc) && $(foc).selectionStart;
    var V = view(),
      FR = fileRows(),
      kp = kpis(V, FR),
      rows = filt(V);
    var keepF = $("engCfgF") ? $("engCfgF").value : null,
      keepK = $("engCfgK") ? $("engCfgK").value : null; // não perde o que está sendo digitado
    pane.innerHTML = cardFonte(kp) + cardIps(V, rows) + cardArquivos(FR) + cardRevisao(V);
    if (keepF != null && $("engCfgF")) {
      $("engCfgF").value = keepF;
      $("engCfgK").value = keepK;
    }
    var w = pane.querySelector(".eng-wrap");
    if (w) w.scrollTop = keepScroll;
    if (foc && $(foc)) {
      $(foc).focus();
      try {
        if (selS != null) $(foc).setSelectionRange(selS, selS);
      } catch (e) {}
    }
    var b = $("bdg-eng");
    if (b) b.textContent = kp.novos ? kp.novos + " novo" + (kp.novos > 1 ? "s" : "") : kp.rev ? kp.rev + " rev." : "";
  }

  // ---------------------------------------------------------------- ações
  function findRow(k) {
    return view().filter(function (r) {
      return r.k === k;
    })[0];
  }
  // grava uma correção manual no banco
  function saveFix(r, field, value) {
    return gPost({ a: "eng_fix", key: fixKey(r), field: field, value: value }).then(function () {
      S.db.fixes = S.db.fixes.filter(function (x) {
        return !(x.key === fixKey(r) && x.field === field);
      });
      if (value !== "" && value != null)
        S.db.fixes.push({ key: fixKey(r), field: field, value: String(value), at: new Date().toISOString() });
      saveCache();
    });
  }
  // valor válido para o campo? (VLAN, máscara ou IP)
  function validFix(f, v) {
    if (!v) return true;
    if (f === "vlan") return !!C.vlanVal(v);
    if (/Mask$/.test(f)) return !!C.maskVal(v);
    return C.ipOk(v);
  }
  function copyText(t) {
    if (navigator.clipboard) navigator.clipboard.writeText(t).catch(function () {});
  }
  pane.addEventListener("click", function (e) {
    var t = e.target,
      x;
    if (t.closest("a")) return; // link do Drive abre normalmente
    var td = t.closest("td[data-rc]");
    if (td && S.vw && S.vw.sheets) {
      var rc = td.getAttribute("data-rc").split(",");
      S.vw.sel = { r: +rc[0], c: +rc[1] };
      return render();
    }
    if ((x = t.getAttribute("data-view"))) {
      var rv = findRow(x);
      S.vwWhere = t.closest("td.det") ? "det" : "rev";
      if (rv) openViewer(rv);
      else {
        say("Linha não encontrada — clique em ↻ banco.", "wa");
        render();
      }
      return;
    }
    if (t.getAttribute("data-vclose")) {
      S.vw = null;
      return render();
    }
    if ((x = t.getAttribute("data-vsh"))) {
      S.vw.si = +x;
      S.vw.sel = null;
      return render();
    }
    if ((x = t.getAttribute("data-unrule"))) {
      var sg = x;
      gPost({ a: "eng_rule", sig: sg, op: "" })
        .then(
          function () {
            S.db.rules = S.db.rules.filter(function (q) {
              return q.sig !== sg;
            });
            say("Regra removida. Use “Reler com o leitor/regras novas” para aplicar nos arquivos já lidos.", "ok");
          },
          function (er) {
            say("Não gravou: " + er.message, "er");
          }
        )
        .then(render);
      return;
    }
    if ((x = t.getAttribute("data-vfix")) || (x = t.getAttribute("data-teach"))) {
      var rr = findRow(x),
        fld = $("engTField").value,
        opSel = $("engTOp").value,
        nv = normField(fld, S.vw.val);
      if (!rr) return;
      if (!nv) {
        say("“" + S.vw.val + "” não serve como " + LAB[fld] + ".", "er");
        return render();
      }
      if (t.hasAttribute("data-vfix")) {
        say("Salvando…", "ok");
        render();
        saveFix(rr, fld, nv)
          .then(
            function () {
              say(LAB[fld] + " de " + rr.site + " = " + nv + " (" + S.vw.ref + ") salvo no banco.", "ok");
              window.dispatchEvent(new Event("engsi:db"));
            },
            function (er) {
              say("Não gravou: " + er.message, "er");
            }
          )
          .then(render);
        return;
      }
      var kEl = pane.querySelector("input[name=engTKind]:checked"),
        o = S.vw.opts[kEl ? +kEl.value : 0];
      var sig = "lab|" + o[0] + "|" + C.norm(o[1]) + "|" + C.norm(o[2]),
        opv = fld + "|" + opSel,
        fidV = S.vw.fid;
      say("Salvando a regra e relendo o arquivo…", "ok");
      render();
      gPost({ a: "eng_rule", sig: sig, op: opv })
        .then(function () {
          S.db.rules = S.db.rules
            .filter(function (q) {
              return q.sig !== sig;
            })
            .concat([{ sig: sig, op: opv }]);
          var f = (S.list || []).filter(function (q) {
            return q.id === fidV;
          })[0];
          return (
            f
              ? Promise.resolve(f)
              : listDrive().then(function () {
                  return (S.list || []).filter(function (q) {
                    return q.id === fidV;
                  })[0];
                })
          ).then(function (f2) {
            if (f2) return runQueue([f2], readDrive, "Relendo");
          });
        })
        .then(
          function () {
            var n = S.db.files.filter(stale).length;
            say(
              "Regra salva: “" +
                o[1] +
                "” = " +
                LAB[fld] +
                " " +
                opSel +
                ". Este arquivo foi relido" +
                (n ? "; para aplicar nos outros já lidos clique em “Reler com o leitor/regras novas (" + n + ")”." : "."),
              "ok"
            );
          },
          function (er) {
            say("Não gravou a regra: " + er.message, "er");
          }
        )
        .then(render);
      return;
    }
    if (t.id === "engNovos") return lerNovos();
    if (t.id === "engLista") {
      say("Consultando a pasta…", "ok");
      render();
      return listDrive().then(
        function (fs) {
          say(fs.length + " arquivo(s) na pasta ENG_SI.", "ok");
          render();
        },
        function (er) {
          say("Não deu para ler a pasta: " + er.message, "er");
          render();
        }
      );
    }
    if (t.id === "engRelerV") return relerLeitorNovo();
    if (t.id === "engStop") {
      S.stop = true;
      S.prog = "parando depois do arquivo atual…";
      render();
      return;
    }
    if (t.id === "engReload") return loadDb();
    if (t.id === "engCfgBtn") {
      S.cfgOpen = !S.cfgOpen;
      return render();
    }
    if (t.id === "engCfgCancel") {
      S.cfgOpen = false;
      return render();
    }
    if (t.id === "engCfgSave") {
      var fv = $("engCfgF").value,
        kv = $("engCfgK").value.trim();
      say("Testando a pasta…", "ok");
      render();
      return saveCfg(fv, kv)
        .then(
          function (fs) {
            say("Pasta conectada: " + fs.length + " arquivo(s). Clique em Ler novos.", "ok");
          },
          function (er) {
            S.cfgOpen = true;
            say("Não deu: " + er.message, "er");
          }
        )
        .then(function () {
          render();
          if ($("engCfgF") && S.cfgOpen) {
            $("engCfgF").value = fv;
            $("engCfgK").value = kv;
          }
        });
    }
    if (t.id === "engClr") {
      S.f = { q: "", op: "", reg: "", tec: "", st: "", vivo: false, old: false };
      return render();
    }
    if (t.id === "engXls") return exportar();
    if (t.id === "engMoreRev") {
      S.showRev += 30;
      return render();
    }
    if ((x = t.getAttribute("data-read"))) {
      var e1 = regBy(x);
      if (e1 && e1.src === "pc" && !driveId(x, e1.name)) {
        say("Arquivo carregado do PC e que não está na pasta do Drive: escolha-o de novo em Carregar do PC.", "wa");
        return render();
      }
      return relerUm(driveId(x, e1 ? e1.name : "") || x);
    }
    if ((x = t.getAttribute("data-ign"))) return marcar(x, "ignorado");
    if ((x = t.getAttribute("data-copy"))) {
      var r = findRow(x);
      if (!r) return;
      copyText(
        [r.site + " · " + r.op + " " + r.tec + " · " + r.eng + " v" + r.ver]
          .concat(
            C.FIELDS.filter(function (f) {
              return r[f];
            }).map(function (f) {
              return LAB[f] + ": " + r[f];
            })
          )
          .join("\n")
      );
      say("IPs de " + r.site + " (" + r.op + ") copiados.", "ok");
      return render();
    }
    if ((x = t.getAttribute("data-rs4g"))) return usarRs4g(x);
    if ((x = t.getAttribute("data-fixopen"))) {
      S.fixOpen = S.fixOpen === x ? "" : x;
      return render();
    }
    if ((x = t.getAttribute("data-fixsave")) || (x = t.getAttribute("data-fixok")) || (x = t.getAttribute("data-fixclr"))) {
      var row = findRow(x);
      if (!row) return;
      var form = t.closest("[data-form]") || t.closest(".eng-rev"),
        jobs = [],
        bad = [];
      if (t.hasAttribute("data-fixclr"))
        Object.keys(row.fx || {}).forEach(function (f) {
          jobs.push([f, ""]);
        });
      else if (t.hasAttribute("data-fixok")) jobs.push(["status", "OK"]);
      else
        form.querySelectorAll("input[data-f]").forEach(function (inp) {
          var f = inp.getAttribute("data-f"),
            v = inp.value.trim();
          if (f === "infraMask" || f === "s1Mask") v = C.maskVal(v) || v;
          var orig =
            (S.db.rows.filter(function (q) {
              return q.k === row.k;
            })[0] || {})[f] || "";
          if (v === (row[f] || "")) return;
          if (!validFix(f, v)) {
            bad.push(LAB[f] + " (" + v + ")");
            return;
          }
          jobs.push([f, v === orig ? "" : v]);
        });
      if (bad.length) {
        say("Valor inválido: " + bad.join(", "), "er");
        return render();
      }
      if (!jobs.length) {
        say("Nada mudou.", "wa");
        return render();
      }
      say("Salvando no banco…", "ok");
      render();
      jobs
        .reduce(function (p, j) {
          return p.then(function () {
            return saveFix(row, j[0], j[1]);
          });
        }, Promise.resolve())
        .then(
          function () {
            S.fixOpen = "";
            say("Ajuste de " + row.site + " (" + row.op + ") salvo no banco.", "ok");
            window.dispatchEvent(new Event("engsi:db"));
          },
          function (er) {
            say("Não gravou: " + er.message, "er");
          }
        )
        .then(render);
      return;
    }
    if ((x = t.getAttribute("data-rule"))) {
      var sig = t.getAttribute("data-sig"),
        fid = t.getAttribute("data-fid");
      say("Salvando a regra e relendo o arquivo…", "ok");
      render();
      gPost({ a: "eng_rule", sig: sig, op: x })
        .then(function () {
          S.db.rules = S.db.rules
            .filter(function (q) {
              return q.sig !== sig;
            })
            .concat([{ sig: sig, op: x }]);
          var f = (S.list || []).filter(function (q) {
            return q.id === fid;
          })[0];
          if (f) return runQueue([f], readDrive, "Relendo");
          return listDrive().then(function () {
            var f2 = (S.list || []).filter(function (q) {
              return q.id === fid;
            })[0];
            if (f2) return runQueue([f2], readDrive, "Relendo");
            say("Regra salva. Este arquivo veio do PC: carregue de novo para aplicar.", "wa");
          });
        })
        .catch(function (er) {
          say("Não gravou a regra: " + er.message, "er");
        })
        .then(render);
      return;
    }
    var tr = t.closest("tr.r");
    if (tr && !t.closest("button")) {
      var k = tr.getAttribute("data-k");
      S.open[k] = !S.open[k];
      render();
    }
  });
  pane.addEventListener("input", function (e) {
    var t = e.target;
    if (t.id === "engQ") {
      S.f.q = t.value;
      render();
    }
    if (t.id === "engAQ") {
      S.af.q = t.value;
      render();
    }
  });
  pane.addEventListener("change", function (e) {
    var t = e.target,
      m = { engFOp: "op", engFReg: "reg", engFTec: "tec", engFSt: "st" };
    if (m[t.id]) {
      S.f[m[t.id]] = t.value;
      render();
    }
    if (t.id === "engFVivo") {
      S.f.vivo = t.checked;
      render();
    }
    if (t.id === "engFOld") {
      S.f.old = t.checked;
      render();
    }
    if (t.id === "engASt") {
      S.af.st = t.value;
      render();
    }
    if (t.id === "engPc") {
      carregarPC(t.files);
      t.value = "";
    }
  });
  // exporta a tabela filtrada para .xlsx
  function exportar() {
    if (!window.XLSX) {
      say("A biblioteca de planilhas não carregou.", "er");
      return render();
    }
    var rows = filt(view()).map(function (r) {
      var o = { Site: r.site, Operadora: r.op, Tecnologia: r.tec, Regional: r.reg, Central: r.central, OC: r.oc, Vendor: r.vendor };
      C.FIELDS.forEach(function (f) {
        o[LAB[f]] = r[f] || "";
      });
      o["ENG-SI"] = r.eng;
      o["Versão"] = r.ver;
      o.Status = r.status;
      o.Origem = r.origem;
      o["Observações"] = (r.obs || []).join(" | ");
      o.Arquivo = r.file;
      return o;
    });
    var ws = XLSX.utils.json_to_sheet(rows),
      wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "ENG-SI");
    var d = new Date();
    XLSX.writeFile(wb, "ENG-SI_banco_" + d.getFullYear() + ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2) + ".xlsx");
  }
  // abre a etapa 0 TX VIVO do RanSharing já com este site
  function usarRs4g(site) {
    var tab = $("tab-rs4g");
    if (!tab) return;
    tab.click();
    setTimeout(function () {
      var inp = $("r4TxSite"),
        go = $("r4TxSiteGo");
      if (inp && go) {
        inp.value = site;
        go.click();
      }
      if (window.RS4G && window.RS4G.useEngDb) window.RS4G.useEngDb();
      var b = $("r4TxEngDb");
      if (b) b.scrollIntoView({ block: "center" });
    }, 80);
  }

  // ---------------------------------------------------------------- API para as outras abas
  function rowsFor(site) {
    var k = C.core(site);
    if (!k) return [];
    return view().filter(function (r) {
      return r.cur && r.siteKey === k && (r.op === "TIM" || r.op === "VIVO");
    });
  }
  window.ENGSI = {
    tab: TAB_NUM,
    find: rowsFor,
    has: function (site) {
      return rowsFor(site).length > 0;
    },
    // formato que a etapa 0 do RanSharing já entende (tabela com cabeçalho + coluna Operadora)
    asEngBook: function (site) {
      var R = rowsFor(site);
      if (!R.length) return null;
      var H = [
        "Site ID",
        "Operadora",
        "Tecnologia",
        "VLAN",
        "IP de Infra do site",
        "Gateway de Infra do site",
        "Máscara de Infra",
        "IP Serviço S1&X2",
        "Máscara de Serviço",
        "IP O&M"
      ];
      var data = R.map(function (r) {
        return [r.site, r.op, r.tec, r.vlan, r.infraIp, r.infraGw, r.infraMask, r.s1Ip, r.s1Mask, r.oamIp];
      });
      return {
        file:
          "Banco ENG-SI (aba 15) · " +
          uniq(
            R.map(function (r) {
              return r.eng + " v" + r.ver;
            })
          ).join(", "),
        at: Date.now(),
        fromDb: true,
        sheets: [{ name: "Banco ENG-SI", rows: [H].concat(data) }]
      };
    },
    // Banco no formato do SRAN20Core.parseENGSI (abas New Site e 3G/4G puro → SRAN), só TIM e só a linha atual.
    // names (opcional): nomes do eRPD — cada um também entra com o próprio nome quando o site do banco bate (SR-XXX × XXX).
    sranSites: function (names) {
      // /29 → 255.255.255.248
      var bits2mask = function (v) {
        var m = /^\/?(\d{1,2})$/.exec(String(v || "").trim());
        if (!m) return v || null;
        var b = +m[1],
          o = [];
        for (var i = 0; i < 4; i++) {
          var x = Math.max(0, Math.min(8, b - i * 8));
          o.push(256 - Math.pow(2, 8 - x));
        }
        return o.join(".");
      };
      var by = {},
        out = new Map();
      view().forEach(function (r) {
        if (!r.cur || r.op !== "TIM" || !r.siteKey) return;
        var p = by[r.siteKey];
        if (p && !(/LTE|4G/i.test(r.tec || "") && !/LTE|4G/i.test(p.tec || ""))) return; // prefere a linha LTE
        by[r.siteKey] = r;
      });
      // linha do banco no formato do SRAN20Core.parseENGSI (usado pelas abas New Site e 3G/4G → SRAN)
      var rec = function (r, name) {
        return {
          site: name,
          row: "banco",
          fromDb: true,
          eng: r.eng + " v" + r.ver,
          oc: r.oc || null,
          regional: r.reg || null,
          infra: r.infraIp || null,
          gw: r.infraGw || null,
          mask: bits2mask(r.infraMask),
          vlan: r.vlan || null,
          s1: r.s1Ip || null,
          oam: r.oamIp || null,
          dups:
            r.status === "Revisar"
              ? ["ENG-SI " + r.eng + " v" + r.ver + " está como “Revisar” na aba ENG-SI — confira os IPs antes de usar."]
              : []
        };
      };
      Object.keys(by).forEach(function (k) {
        var r = by[k],
          n = String(r.site).toUpperCase().trim();
        out.set(n, rec(r, n));
      });
      (names || []).forEach(function (n) {
        var r = by[C.core(n)];
        if (r && !out.has(n)) out.set(n, rec(r, n));
      });
      return out;
    },
    // muda quando o banco é recarregado (para as outras abas saberem que precisam reler)
    stamp: function () {
      return S.db.rows.length + "|" + S.db.fixes.length + "|" + (S.cacheAt || "") + "|" + (S.loaded ? 1 : 0);
    },
    onShow: function () {
      if (!S.loaded && !S.loading) loadDb();
      if (!S.list && !S.outdated && !S.busy) listDrive().then(render, function () {});
      render();
    },
    _t: { state: S, view: view, processBytes: processBytes, learned: learned }
  };

  loadCache();
  render();
  if (URL)
    loadDb(true).then(function () {
      if (!S.outdated) return listDrive().then(render, function () {});
    });
})();
