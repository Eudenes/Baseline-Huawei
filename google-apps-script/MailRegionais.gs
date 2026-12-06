/**
 * Regionais do e-mail de resposta (aba 9 · Documentação lógica › card 5) — compartilhadas por todos.
 * Fica no MESMO projeto do Historico.gs (a mesma planilha e o mesmo endereço /exec).
 *   Aba "mail_regionais": uma linha por regional (id · json · quem · quando).
 *   O json traz: nome, to [{n,e}], cc [{n,e}], papel {lic,log,doc,traf}, fonte, tam, tpl (texto padrão, HTML com marcadores [[…]]).
 * Rotas (chamadas pelo Historico.gs):
 *   GET  ?a=mail_reg                          → { ok, regs:{ id: {…} }, at }
 *   POST { a:"mail_reg", regs:{…}, by }       → grava a lista inteira (a última gravação vale) e devolve a lista
 */
var MAIL_ABA = 'mail_regionais', MAIL_COLS = ['id', 'json', 'quem', 'quando'];

function mailLer_() {
  var sh = aba_(MAIL_ABA), n = sh.getLastRow(), out = {};
  if (n < 2) return out;
  sh.getRange(2, 1, n - 1, MAIL_COLS.length).getValues().forEach(function (r) {
    if (!r[0]) return;
    try { out[String(r[0])] = JSON.parse(String(r[1]).replace(/^_/, '')); } catch (e) {}
  });
  return out;
}
function mailGravar_(regs, por) {
  var sh = aba_(MAIL_ABA), n = sh.getLastRow(), agora = new Date().toISOString();
  sh.getRange(1, 1, 1, MAIL_COLS.length).setValues([MAIL_COLS]);
  if (n > 1) sh.getRange(2, 1, n - 1, MAIL_COLS.length).clearContent();
  var linhas = Object.keys(regs || {}).slice(0, 50).map(function (id) {
    return [String(id).slice(0, 40), '_' + JSON.stringify(regs[id]).slice(0, 45000), String(por || '').slice(0, 60), agora];
  });
  if (linhas.length) {
    var rg = sh.getRange(2, 1, linhas.length, MAIL_COLS.length);
    rg.setNumberFormat('@');
    rg.setValues(linhas);
  }
  PropertiesService.getScriptProperties().setProperty('mail_reg_at', agora);
}
function mailAt_() { return PropertiesService.getScriptProperties().getProperty('mail_reg_at') || ''; }

function mailGet_(p) {
  if (p.a === 'mail_reg') return { ok: true, regs: mailLer_(), at: mailAt_() };
  return null;
}
function mailPost_(d) {
  if (d.a === 'mail_reg') { mailGravar_(d.regs, d.by); return { ok: true, regs: mailLer_(), at: mailAt_() }; }
  return null;
}
