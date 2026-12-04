/**
 * Filtros de alarmes da aba 2 · Status do site — compartilhados por todos que usam a ferramenta.
 * Fica no MESMO projeto do Historico.gs/EngSi.gs (a mesma planilha e o mesmo endereço /exec).
 *   Aba "alm_filtros": uma linha por filtro (tipo · texto · ativo · quem · quando).
 * Rotas (chamadas pelo Historico.gs):
 *   GET  ?a=alm_flt                         → { ok, filters:[{f,t,on,by,at}], at }
 *   POST { a:"alm_flt", filters:[…], by }   → grava a lista inteira (a última gravação vale) e devolve a lista
 */
var ALM_ABA = 'alm_filtros', ALM_COLS = ['tipo', 'texto', 'ativo', 'quem', 'quando'];

function almLer_() {
  var sh = aba_(ALM_ABA), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, ALM_COLS.length).getDisplayValues()
    .filter(function (r) { return r[1] !== ''; })
    .map(function (r) { return { f: r[0] || 'any', t: r[1], on: r[2] !== 'não', by: r[3], at: r[4] }; });
}
function almGravar_(lista, por) {
  var sh = aba_(ALM_ABA), n = sh.getLastRow(), agora = new Date().toISOString();
  sh.getRange(1, 1, 1, ALM_COLS.length).setValues([ALM_COLS]);
  if (n > 1) sh.getRange(2, 1, n - 1, ALM_COLS.length).clearContent();
  var linhas = (lista || []).filter(function (x) { return x && String(x.t || '').trim(); }).slice(0, 300).map(function (x) {
    var f = x.f === 'id' || x.f === 'name' ? x.f : 'any';
    return [f, String(x.t).trim().slice(0, 200), x.on === false ? 'não' : 'sim', String(x.by || por || '').slice(0, 60), String(x.at || agora)];
  });
  if (linhas.length) {
    var rg = sh.getRange(2, 1, linhas.length, ALM_COLS.length);
    rg.setNumberFormat('@');
    rg.setValues(linhas);
  }
  PropertiesService.getScriptProperties().setProperty('alm_flt_at', agora);
}
function almAt_() { return PropertiesService.getScriptProperties().getProperty('alm_flt_at') || ''; }

function almGet_(p) {
  if (p.a === 'alm_flt') return { ok: true, filters: almLer_(), at: almAt_() };
  return null;
}
function almPost_(d) {
  if (d.a === 'alm_flt') { almGravar_(d.filters, d.by); return { ok: true, filters: almLer_(), at: almAt_() }; }
  return null;
}
