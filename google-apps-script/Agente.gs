/**
 * Agente de comandos — TELEBIT RAN Ferramenta Huawei (aba 15 · Agente + portal.html)
 * Fica no MESMO projeto do Historico.gs/EngSi.gs (a mesma planilha e o mesmo endereço /exec).
 * As rotas "ag_*" chegam pelo doGet/doPost do Historico.gs.
 *
 *   Aba "agente_fila":     um pedido por linha (portal → fila → agente → resumo)
 *   Aba "agente_palavras": tradução palavra → comandos LST/DSP (editada na aba 15)
 *   Aba "agente_nes":      nomes dos sites do MAE (enviados pela aba 15, usados no portal)
 *   Aba "agente_config":   chave do agente e código do portal (gravados pela aba 15)
 *
 * O portal só PEDE (site + palavra). Quem decide os comandos é a tabela de palavras, e quem
 * executa é a aba 15 aberta num PC com VPN + helper — que também só aceita LST/DSP.
 * Nenhum retorno MML bruto é gravado aqui: só o resumo traduzido.
 *
 * Leitura:  ?a=ag_palavras [&chave=] · ?a=ag_status&id= · ?a=ag_fila&n=&chave= · ?a=ag_nes · ?a=ag_info
 * Gravação: { a:"ag_pedir", site, palavra, quem, codigo } · { a:"ag_pegar", chave, agente } ·
 *           { a:"ag_fim", chave, id, ok, resumo, erro } · { a:"ag_palavra", chave, palavra, descricao, comandos, ativo } ·
 *           { a:"ag_palavra_del", chave, palavra } · { a:"ag_nes", chave, nes:[{name,type}] } ·
 *           { a:"ag_cfg", chave, novaChave, codigo }
 */
var AG_FILA = 'agente_fila', AG_PAL = 'agente_palavras', AG_NES = 'agente_nes', AG_CFG = 'agente_config';
var AG_FILA_COLS = ['id', 'criado', 'site', 'palavra', 'quem', 'status', 'agente', 'pego', 'fim', 'resumo', 'erro'];
var AG_PAL_COLS = ['palavra', 'descricao', 'comandos', 'ativo', 'atualizado'];
var AG_MAX_FILA = 2000, AG_TRAVADO_MS = 10 * 60 * 1000;
var AG_SITE_RE = /^[A-Za-z0-9_.\-]{2,64}$/, AG_PAL_RE = /^[A-Z0-9_\-]{2,20}$/;

function agAba_(nome, cols) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    if (cols) sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(cols ? 1 : 0);
  }
  return sh;
}
function agLinhas_(sh, ncol) {
  var n = sh.getLastRow();
  return n > 1 ? sh.getRange(2, 1, n - 1, ncol).getValues() : [];
}
function agGrava_(sh, linha, valores) {
  var r = sh.getRange(linha, 1, 1, valores.length);
  r.setNumberFormat('@');                       // texto puro: a planilha não vira número/data/fórmula
  r.setValues([valores.map(function (v) { return v == null ? '' : String(v); })]);
}
function agObj_(cols, v) {
  var o = {};
  cols.forEach(function (c, i) { o[c] = v[i]; });
  ['criado', 'pego', 'fim'].forEach(function (k) { if (k in o) o[k] = Number(o[k]) || 0; });
  return o;
}

// ---------- config ----------
function agCfg_() {
  var o = {};
  agLinhas_(agAba_(AG_CFG, ['item', 'valor']), 2).forEach(function (r) { if (r[0] !== '') o[r[0]] = String(r[1]); });
  return o;
}
function agCfgSet_(k, v) {
  var sh = agAba_(AG_CFG, ['item', 'valor']), v2 = agLinhas_(sh, 2);
  for (var i = 0; i < v2.length; i++) if (v2[i][0] === k) return agGrava_(sh, i + 2, [k, v]);
  agGrava_(sh, sh.getLastRow() + 1, [k, v]);
}
// Sem chave cadastrada ainda, tudo passa (primeiro uso). Depois, exige a chave.
function agChaveOk_(chave) {
  var c = agCfg_().chave || '';
  return !c || String(chave || '') === c;
}
function agExigeChave_(d) {
  if (!agChaveOk_(d.chave)) throw new Error('chave do agente errada');
}

// ---------- palavras ----------
function agPalavras_(comComandos) {
  return agLinhas_(agAba_(AG_PAL, AG_PAL_COLS), AG_PAL_COLS.length).filter(function (r) { return r[0] !== ''; }).map(function (r) {
    var o = agObj_(AG_PAL_COLS, r);
    o.ativo = String(o.ativo) !== 'nao';
    o.atualizado = Number(o.atualizado) || 0;
    if (!comComandos) delete o.comandos;
    return o;
  });
}
function agAchaPalavra_(p) {
  var v = agLinhas_(agAba_(AG_PAL, AG_PAL_COLS), 1);
  for (var i = 0; i < v.length; i++) if (String(v[i][0]) === p) return i + 2;
  return 0;
}
// Mesma trava da aba 15: só LST/DSP (linhas com "?" na frente são opcionais).
function agComandosOk_(txt) {
  var cmds = String(txt || '').split(/\r?\n/).map(function (s) { return s.trim(); }).filter(function (s) { return s && s.indexOf('//') !== 0; });
  if (!cmds.length) throw new Error('nenhum comando');
  if (cmds.length > 10) throw new Error('no máximo 10 comandos por palavra');
  cmds.forEach(function (c) {
    var x = c.replace(/^\?\s*/, '');
    if (!/^(LST|DSP)\s+[A-Z0-9]+\s*:[^;]*;$/i.test(x)) throw new Error('só LST/DSP, um por linha terminando em ";": ' + c);
  });
  return cmds.join('\n');
}

// ---------- fila ----------
function agFila_(n) {
  var v = agLinhas_(agAba_(AG_FILA, AG_FILA_COLS), AG_FILA_COLS.length);
  return v.slice(Math.max(0, v.length - (n || 100))).reverse().map(function (r) { return agObj_(AG_FILA_COLS, r); });
}
function agAchaPedido_(sh, id) {
  var v = agLinhas_(sh, 1);
  for (var i = v.length - 1; i >= 0; i--) if (String(v[i][0]) === String(id)) return i + 2;
  return 0;
}
function agLimpa_(sh) {
  var sobra = sh.getLastRow() - 1 - AG_MAX_FILA;
  if (sobra > 0) sh.deleteRows(2, sobra);
}

function agPedir_(d) {
  var cfg = agCfg_();
  if (cfg.codigo && String(d.codigo || '') !== cfg.codigo) throw new Error('código do portal errado');
  var site = String(d.site || '').trim().toUpperCase(), pal = String(d.palavra || '').trim().toUpperCase();
  var quem = String(d.quem || '').trim().slice(0, 40);
  if (!AG_SITE_RE.test(site)) throw new Error('nome de site inválido');
  if (!quem) throw new Error('informe seu nome');
  var p = agPalavras_(false).filter(function (x) { return x.palavra === pal && x.ativo; })[0];
  if (!p) throw new Error('palavra não cadastrada: ' + pal);
  var sh = agAba_(AG_FILA, AG_FILA_COLS), v = agLinhas_(sh, AG_FILA_COLS.length);
  // mesmo site + palavra ainda na fila: devolve o pedido que já existe
  for (var i = v.length - 1; i >= 0 && i >= v.length - 200; i--) {
    var o = agObj_(AG_FILA_COLS, v[i]);
    if (o.site === site && o.palavra === pal && (o.status === 'pendente' || o.status === 'executando')) return { ok: true, id: o.id, repetido: true };
  }
  var id = Utilities.getUuid().slice(0, 8) + Date.now().toString(36);
  agGrava_(sh, sh.getLastRow() + 1, [id, Date.now(), site, pal, quem, 'pendente', '', '', '', '', '']);
  agLimpa_(sh);
  return { ok: true, id: id };
}

function agPegar_(d) {
  agExigeChave_(d);
  var sh = agAba_(AG_FILA, AG_FILA_COLS), v = agLinhas_(sh, AG_FILA_COLS.length), agora = Date.now(), achou = null;
  for (var i = 0; i < v.length; i++) {
    var o = agObj_(AG_FILA_COLS, v[i]);
    if (o.status === 'executando' && agora - o.pego > AG_TRAVADO_MS) {
      o.status = 'erro'; o.fim = agora; o.erro = 'o agente parou no meio (sem resposta em 10 min)';
      agGrava_(sh, i + 2, AG_FILA_COLS.map(function (c) { return o[c]; }));
    }
    if (!achou && o.status === 'pendente') achou = { linha: i + 2, o: o };
  }
  if (!achou) return { ok: true, pedido: null, palavras: agPalavrasVersao_() };
  var o2 = achou.o;
  o2.status = 'executando'; o2.agente = String(d.agente || '').slice(0, 40); o2.pego = agora;
  agGrava_(sh, achou.linha, AG_FILA_COLS.map(function (c) { return o2[c]; }));
  var p = agPalavras_(true).filter(function (x) { return x.palavra === o2.palavra; })[0];
  return { ok: true, pedido: o2, comandos: p ? p.comandos : '', palavras: agPalavrasVersao_() };
}
function agPalavrasVersao_() {
  return agPalavras_(false).reduce(function (m, p) { return Math.max(m, p.atualizado); }, 0);
}

function agFim_(d) {
  agExigeChave_(d);
  var sh = agAba_(AG_FILA, AG_FILA_COLS), r = agAchaPedido_(sh, d.id);
  if (!r) throw new Error('pedido não encontrado');
  var o = agObj_(AG_FILA_COLS, sh.getRange(r, 1, 1, AG_FILA_COLS.length).getValues()[0]);
  o.status = d.ok ? 'ok' : 'erro'; o.fim = Date.now();
  o.resumo = String(d.resumo || '').slice(0, 4000); o.erro = String(d.erro || '').slice(0, 500);
  agGrava_(sh, r, AG_FILA_COLS.map(function (c) { return o[c]; }));
  return { ok: true };
}

// ---------- rotas (chamadas pelo Historico.gs) ----------
function agGet_(p) {
  if (p.a === 'ag_palavras') {
    var todas = agChaveOk_(p.chave) && p.chave;
    var l = agPalavras_(!!todas);
    return { ok: true, palavras: todas ? l : l.filter(function (x) { return x.ativo; }) };
  }
  if (p.a === 'ag_status') {
    var sh = agAba_(AG_FILA, AG_FILA_COLS), r = agAchaPedido_(sh, p.id);
    if (!r) return { ok: false, erro: 'pedido não encontrado' };
    var o = agObj_(AG_FILA_COLS, sh.getRange(r, 1, 1, AG_FILA_COLS.length).getValues()[0]);
    var na = o.status === 'pendente' ? agFila_(AG_MAX_FILA).filter(function (x) { return x.status === 'pendente' && x.criado < o.criado; }).length : 0;
    return { ok: true, pedido: o, naFrente: na };
  }
  if (p.a === 'ag_fila') {
    var n = Math.min(Number(p.n) || 30, 500);
    var f = agFila_(n);
    if (!agChaveOk_(p.chave) || !p.chave) f = f.map(function (x) { return { id: x.id, criado: x.criado, site: x.site, palavra: x.palavra, quem: x.quem, status: x.status, fim: x.fim, resumo: x.resumo, erro: x.erro }; });
    return { ok: true, fila: f };
  }
  if (p.a === 'ag_nes') {
    return { ok: true, nes: agLinhas_(agAba_(AG_NES, ['site', 'tipo']), 2).map(function (r) { return r[0]; }).filter(String) };
  }
  if (p.a === 'ag_info') {
    var c = agCfg_();
    return { ok: true, temChave: !!c.chave, temCodigo: !!c.codigo, ultimoAgente: Number(c.ultimo_contato) || 0, agente: c.ultimo_agente || '' };
  }
  return null;
}

function agPost_(d) {
  if (d.a === 'ag_pedir') return agPedir_(d);
  if (d.a === 'ag_pegar') {
    var r = agPegar_(d);
    agCfgSet_('ultimo_contato', Date.now()); agCfgSet_('ultimo_agente', String(d.agente || '').slice(0, 40));
    return r;
  }
  if (d.a === 'ag_fim') return agFim_(d);
  if (d.a === 'ag_palavra') {
    agExigeChave_(d);
    var pal = String(d.palavra || '').trim().toUpperCase();
    if (!AG_PAL_RE.test(pal)) throw new Error('palavra: 2 a 20 letras/números, sem espaço');
    var cmds = agComandosOk_(d.comandos), sh = agAba_(AG_PAL, AG_PAL_COLS), r2 = agAchaPalavra_(pal) || sh.getLastRow() + 1;
    agGrava_(sh, r2, [pal, String(d.descricao || '').slice(0, 200), cmds, d.ativo === false ? 'nao' : 'sim', Date.now()]);
    return { ok: true, palavras: agPalavras_(true) };
  }
  if (d.a === 'ag_palavra_del') {
    agExigeChave_(d);
    var r3 = agAchaPalavra_(String(d.palavra || '').toUpperCase());
    if (r3) agAba_(AG_PAL, AG_PAL_COLS).deleteRow(r3);
    return { ok: true, palavras: agPalavras_(true) };
  }
  if (d.a === 'ag_nes') {
    agExigeChave_(d);
    var nes = (d.nes || []).filter(function (n) { return n && AG_SITE_RE.test(n.name); }).slice(0, 20000);
    var shn = agAba_(AG_NES, ['site', 'tipo']);
    if (shn.getLastRow() > 1) shn.getRange(2, 1, shn.getLastRow() - 1, 2).clearContent();
    if (nes.length) {
      var rg = shn.getRange(2, 1, nes.length, 2);
      rg.setNumberFormat('@');
      rg.setValues(nes.map(function (n) { return [n.name, String(n.type || '')]; }));
    }
    return { ok: true, total: nes.length };
  }
  if (d.a === 'ag_cfg') {
    agExigeChave_(d);
    if (d.novaChave != null) agCfgSet_('chave', String(d.novaChave).trim());
    if (d.codigo != null) agCfgSet_('codigo', String(d.codigo).trim());
    return { ok: true };
  }
  return null;
}
