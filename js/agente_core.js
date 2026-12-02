/* agente_core.js — núcleo da aba 15 · Agente (sem DOM, roda também no node).
   · valida as palavras (só LST/DSP; linha com "?" na frente = opcional: se o site não tiver
     aquela tecnologia e o comando falhar, some do resumo);
   · lê as respostas MML (tabelas em colunas ou "campo = valor");
   · traduz o retorno de cada comando numa frase curta em português (o "resumo para a gerência").
   Nada do MML bruto sai daqui: só o resumo. */
(function (root) {
  "use strict";

  var SITE_RE = /^[A-Za-z0-9_.\-]{2,64}$/;
  var PAL_RE = /^[A-Z0-9_\-]{2,20}$/;
  var CMD_RE = /^(LST|DSP)\s+([A-Z0-9]+)\s*:[^;]*;$/i;
  var MAX_CMDS = 10;

  // Palavra que já vem pronta (pode ser editada/apagada na aba 15).
  var PADRAO = [{
    palavra: "PING",
    descricao: "Status do site: células 2G/3G/4G/5G no ar e alarmes ativos",
    comandos: ["?DSP GLOCELL:;", "?DSP ULOCELL:;", "?DSP CELL:;", "?DSP NRCELL:;", "LST ALMAF:;"].join("\n")
  }];

  // ---------------------------------------------------------------- validação
  function validarSite(s) {
    s = String(s || "").trim().toUpperCase();
    return SITE_RE.test(s) ? s : null;
  }
  function validarPalavra(p) {
    p = String(p || "").trim().toUpperCase();
    return PAL_RE.test(p) ? p : null;
  }
  // texto (um comando por linha) → { cmds:[{cmd, opcional, nome}] } ou { erro }
  function validarComandos(txt) {
    var linhas = String(txt || "").split(/\r?\n/).map(function (s) { return s.trim(); })
      .filter(function (s) { return s && s.indexOf("//") !== 0; });
    if (!linhas.length) return { erro: "nenhum comando" };
    if (linhas.length > MAX_CMDS) return { erro: "no máximo " + MAX_CMDS + " comandos por palavra" };
    var cmds = [];
    for (var i = 0; i < linhas.length; i++) {
      var opc = /^\?/.test(linhas[i]), c = linhas[i].replace(/^\?\s*/, "").replace(/\s+/g, " ");
      var m = c.match(CMD_RE);
      if (!m) return { erro: "só LST/DSP, um por linha terminando em \";\": " + linhas[i] };
      cmds.push({ cmd: c.replace(/^(\w+)\s+(\w+)/, function (_, v, o) { return v.toUpperCase() + " " + o.toUpperCase(); }), opcional: opc, nome: (m[1] + " " + m[2]).toUpperCase() });
    }
    return { cmds: cmds };
  }

  // ---------------------------------------------------------------- leitura MML
  var FV_RE = /^\s*([A-Za-z0-9][A-Za-z0-9 .,()_\/+\-]*?)\s+=\s+(.*)$/;
  function isStop(t) {
    return /^\(Number of results|^---|^\+\+\+|^To be continued|^%%|^\d+ reports? in total|^RETCODE|^O&M\s/.test(t);
  }
  function retcode(resp) {
    var m = String(resp || "").match(/RETCODE\s*=\s*(-?\d+)\s*(.*)/);
    return m ? { code: Number(m[1]), texto: m[2].trim() } : null;
  }
  function totalResultados(resp) {
    var t = 0, achou = false, re = /\(Number of results\s*=\s*(\d+)\)/g, m;
    while ((m = re.exec(resp))) { t += Number(m[1]); achou = true; }
    return achou ? t : null;
  }
  // Todas as tabelas da resposta: [{ titulo, header, rows }]
  function tabelas(resp) {
    var L = String(resp || "").replace(/\r/g, "").split("\n"), out = [];
    for (var i = 1; i < L.length; i++) {
      if (!/^\s*-{3,}\s*$/.test(L[i]) || /^\s*-{3}\s+END/.test(L[i])) continue;
      var k = i - 1;
      while (k >= 0 && !L[k].trim()) k--;
      var titulo = k >= 0 ? L[k].trim() : "";
      if (!titulo || isStop(titulo) || FV_RE.test(titulo)) continue;
      var j = i + 1;
      while (j < L.length && !L[j].trim()) j++;
      if (j >= L.length || isStop(L[j].trim())) { out.push({ titulo: titulo, header: [], rows: [] }); continue; }
      var rows = [], header;
      if (FV_RE.test(L[j])) {
        var primeira = null, cur = null;
        for (; j < L.length; j++) {
          var tt = L[j].trim();
          if (!tt) continue;
          if (isStop(tt) || (j + 1 < L.length && /^\s*-{3,}\s*$/.test(L[j + 1]))) break;
          var m = L[j].match(FV_RE);
          if (!m) continue;
          var key = m[1].trim();
          if (primeira === null) primeira = key;
          if (key === primeira || !cur) { cur = {}; rows.push(cur); }
          if (cur[key] === undefined) cur[key] = m[2].trim();
        }
        header = rows.length ? Object.keys(rows[0]) : [];
      } else {
        var hl = L[j], starts = [], re = /\S+(?: \S+)*/g, mm;
        while ((mm = re.exec(hl))) starts.push(mm.index);
        header = hl.trim().split(/\s{2,}/).map(function (s) { return s.trim(); });
        for (j++; j < L.length; j++) {
          var t = L[j].trim();
          if (!t) continue;
          if (isStop(t)) break;
          var cols = t.split(/\s{2,}/).map(function (s) { return s.trim(); });
          if (cols.length !== header.length && starts.length === header.length) {
            cols = starts.map(function (s, x) { return L[j].slice(s, x + 1 < starts.length ? starts[x + 1] : undefined).trim(); });
          }
          var row = {};
          header.forEach(function (h, x) { row[h] = cols[x] !== undefined ? cols[x] : ""; });
          rows.push(row);
        }
      }
      out.push({ titulo: titulo, header: header, rows: rows });
      i = j - 1;
    }
    return out;
  }
  function todasLinhas(resp) {
    return tabelas(resp).reduce(function (a, t) { return a.concat(t.rows); }, []);
  }
  function coluna(row, regs) {
    var ks = Object.keys(row || {});
    for (var r = 0; r < regs.length; r++) for (var i = 0; i < ks.length; i++) if (regs[r].test(ks[i])) return ks[i];
    return null;
  }

  // ---------------------------------------------------------------- tradução
  var OK_RE = /^(normal|enabled|available|activated|active|up|ok|setup succeeded)$/i;
  var ESTADO = [/^cell instance state$/i, /^operational state$/i, /^availability status$/i, /^cell (availability )?state$/i, /state/i, /status/i];
  var TEC = { "DSP GLOCELL": "2G", "DSP GCELL": "2G", "DSP ULOCELL": "3G", "DSP LOCELL": "3G", "DSP UCELL": "3G", "DSP CELL": "4G", "DSP NRCELL": "5G", "DSP NRDUCELL": "5G" };
  var OBJ = { "DSP BRD": "Placas", "DSP RRU": "RRU", "DSP RRUCHAIN": "Cadeias CPRI", "DSP CPRIPORT": "Portas CPRI", "DSP SFP": "SFP", "DSP GNSS": "GPS", "DSP CLKSRC": "Relógio" };
  var GRAV = [["critical", "crítico"], ["major", "maior"], ["minor", "menor"], ["warning", "aviso"]];

  function plural(n, s, p) { return n + " " + (n === 1 ? s : p); }

  function tradCelulas(tec, resp) {
    var rows = todasLinhas(resp);
    if (!rows.length) return tec + ": nenhuma célula";
    var cE = coluna(rows[0], ESTADO), cN = coluna(rows[0], [/^cell name$/i, /name/i, /^local cell id$/i, /cell id/i]);
    if (!cE) return tec + ": " + plural(rows.length, "célula", "células") + " (estado não identificado)";
    var fora = rows.filter(function (r) { return !OK_RE.test(String(r[cE]).trim()); });
    var s = tec + ": " + (rows.length - fora.length) + "/" + rows.length + " células no ar";
    if (fora.length) {
      s += " · fora: " + fora.slice(0, 6).map(function (r) { return (cN ? r[cN] : "?") + " (" + r[cE] + ")"; }).join(", ");
      if (fora.length > 6) s += " e mais " + (fora.length - 6);
    }
    return s;
  }
  function tradAlarmes(resp) {
    var rows = todasLinhas(resp), tot = totalResultados(resp);
    if (!rows.length) return tot ? "Alarmes ativos: " + tot : "Alarmes ativos: nenhum";
    var cS = coluna(rows[0], [/severity/i, /level/i]), cN = coluna(rows[0], [/^alarm name$/i, /name/i]);
    var cont = {}, nomes = [];
    var ordem = function (r) {
      var v = cS ? String(r[cS]).toLowerCase() : "";
      for (var i = 0; i < GRAV.length; i++) if (v.indexOf(GRAV[i][0]) >= 0) return i;
      return 9;
    };
    rows.slice().sort(function (a, b) { return ordem(a) - ordem(b); }).forEach(function (r) {
      var o = ordem(r); cont[o] = (cont[o] || 0) + 1;
      var n = cN ? String(r[cN]).trim() : "";
      if (n && nomes.indexOf(n) < 0) nomes.push(n);
    });
    var partes = GRAV.map(function (g, i) { return cont[i] ? cont[i] + " " + g[1] + (cont[i] > 1 ? "s" : "") : ""; }).filter(Boolean);
    if (cont[9]) partes.push(cont[9] + " outro" + (cont[9] > 1 ? "s" : ""));
    var s = "Alarmes ativos: " + rows.length + (partes.length ? " (" + partes.join(", ").replace(/maiors/g, "maiores").replace(/menors/g, "menores") + ")" : "");
    if (nomes.length) s += " · " + nomes.slice(0, 5).join("; ") + (nomes.length > 5 ? "; e mais " + (nomes.length - 5) : "");
    return s;
  }
  function tradEstado(rotulo, resp) {
    var rows = todasLinhas(resp);
    if (!rows.length) return rotulo + ": nenhum";
    var cE = coluna(rows[0], ESTADO.slice(1));
    if (!cE) return rotulo + ": " + plural(rows.length, "item", "itens");
    var ruins = rows.filter(function (r) { return !OK_RE.test(String(r[cE]).trim()); });
    return rotulo + ": " + (rows.length - ruins.length) + "/" + rows.length + " OK" + (ruins.length ? " (" + ruins.length + " com problema)" : "");
  }
  function tradGenerica(nome, resp) {
    var tot = totalResultados(resp), rows = todasLinhas(resp);
    var n = tot != null ? tot : rows.length;
    return nome + ": " + (n ? plural(n, "resultado", "resultados") : "OK");
  }

  // um item do /run do helper → frase (ou null quando é opcional e falhou)
  function traduzirUm(c, it) {
    var rc = retcode(it && it.resp);
    var semResultado = /no matching|nenhum resultado|no result/i.test(it && it.resp || "");
    if (!it || !it.ok) {
      if (semResultado && rc && c.nome === "LST ALMAF") return "Alarmes ativos: nenhum";
      if (c.opcional) return null;
      return c.nome + ": erro" + (rc && rc.texto ? " (" + rc.texto.slice(0, 80) + ")" : "");
    }
    if (c.nome === "LST ALMAF" || c.nome === "LST ALMLOG") return tradAlarmes(it.resp);
    if (TEC[c.nome]) return tradCelulas(TEC[c.nome], it.resp);
    if (OBJ[c.nome]) return tradEstado(OBJ[c.nome], it.resp);
    return tradGenerica(c.nome, it.resp);
  }

  // site, palavra, cmds (de validarComandos) e resultado do /run → { ok, resumo, erro }
  function traduzir(site, palavra, cmds, res) {
    res = (res || []).slice();
    if (res.length && /^REG NE/.test(res[0].cmd)) {
      var reg = res.shift();
      if (!reg.ok) return { ok: false, resumo: "", erro: "site " + site + " não encontrado no MAE (ou sem comunicação)" };
    }
    var linhas = [], falhas = 0;
    cmds.forEach(function (c) {
      var it = null;
      for (var i = 0; i < res.length; i++) if (res[i].cmd.replace(/\s+/g, " ").toUpperCase() === c.cmd.toUpperCase()) { it = res.splice(i, 1)[0]; break; }
      var f = traduzirUm(c, it);
      if (f === null) return;
      if (!it || !it.ok) falhas++;
      linhas.push(f);
    });
    if (!linhas.length) return { ok: false, resumo: "", erro: "nenhum comando respondeu no site " + site };
    return { ok: falhas < linhas.length, resumo: site + " · " + palavra + "\n" + linhas.join("\n"), erro: falhas ? plural(falhas, "comando com erro", "comandos com erro") : "" };
  }

  var API = {
    PADRAO: PADRAO, MAX_CMDS: MAX_CMDS,
    validarSite: validarSite, validarPalavra: validarPalavra, validarComandos: validarComandos,
    tabelas: tabelas, retcode: retcode, traduzirUm: traduzirUm, traduzir: traduzir
  };
  if (typeof module !== "undefined" && module.exports) module.exports = API;
  else root.AGENTE_CORE = API;
})(this);
