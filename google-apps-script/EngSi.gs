/**
 * Banco ENG-SI — TELEBIT RAN Ferramenta Huawei (aba 14 · ENG-SI)
 * Fica no MESMO projeto do Historico.gs (a mesma planilha e o mesmo endereço /exec).
 *
 *   Pasta do Google Drive "ENG_SI": onde o Power Automate grava cada ENG-SI que chega por e-mail.
 *   Aba "engsi":          uma linha por site × tecnologia × operadora × arquivo (IPs, VLAN, origem, status)
 *   Aba "engsi_arquivos": um registro por arquivo (lido, duplicado, ignorado, erro…) — é o que evita reler
 *   Aba "engsi_regras":   operadora ensinada na aba para blocos sem TIM/VIVO no cabeçalho
 *   Aba "engsi_ajustes":  valores corrigidos à mão na aba (VLAN que faltou etc.)
 *
 * Quem lê os .xlsx é o site (no navegador): aqui só se lista/baixa da pasta e se guarda o resultado.
 *
 * Leitura:  ?a=eng_db · ?a=eng_list · ?a=eng_file&id=…
 * Gravação: { a: "eng_put", file, rows } · { a: "eng_file", file } · { a: "eng_rule", sig, op } · { a: "eng_fix", key, field, value }
 */
var ENG_PASTA = 'ENG_SI';
var ENG_ABA = 'engsi', ENG_ARQ = 'engsi_arquivos', ENG_REGRAS = 'engsi_regras', ENG_AJ = 'engsi_ajustes';
var ENG_COLS = [['k', 'chave'], ['fid', 'arquivo id'], ['file', 'arquivo'], ['eng', 'ENG-SI'], ['ver', 'versão'], ['site', 'site'], ['op', 'operadora'],
  ['tec', 'tecnologia'], ['reg', 'regional'], ['central', 'central'], ['oc', 'OC'], ['vendor', 'vendor'], ['vlan', 'VLAN'],
  ['infraIp', 'IP infra'], ['infraGw', 'gateway infra'], ['infraRede', 'rede infra'], ['infraMask', 'máscara infra'],
  ['s1Ip', 'IP S1/X2'], ['s1Rede', 'rede S1/X2'], ['s1Mask', 'máscara S1/X2'], ['oamIp', 'IP O&M'], ['oamRede', 'rede O&M'], ['oamMask', 'máscara O&M'],
  ['secIp', 'IP S1 Sec/Add'], ['secRede', 'rede S1 Sec/Add'], ['secMask', 'máscara S1 Sec/Add'],
  ['status', 'status'], ['opHow', 'operadora por'], ['origem', 'origem'], ['obs', 'observações'], ['fix', 'correções'],
  ['rank', 'rank'], ['tipo', 'tipo'], ['at', 'lido em'], ['sig', 'assinatura do bloco'], ['src', 'células (json)']];
var ARQ_COLS = [['fid', 'arquivo id'], ['name', 'nome'], ['size', 'tamanho'], ['mod', 'modificado'], ['hash', 'hash'], ['state', 'estado'],
  ['dupOf', 'duplicado de'], ['eng', 'ENG-SI'], ['ver', 'versão'], ['rows', 'linhas'], ['vivo', 'tem VIVO'], ['parser', 'leitor'],
  ['at', 'lido em'], ['note', 'observação'], ['src', 'origem']];

function engAba_(nome, cols) {
  var ss = SpreadsheetApp.getActiveSpreadsheet(), sh = ss.getSheetByName(nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    sh.getRange(1, 1, 1, cols.length).setValues([cols.map(function (c) { return c[1]; })]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function engLer_(nome, cols) {
  var sh = engAba_(nome, cols), n = sh.getLastRow();
  if (n < 2) return [];
  return sh.getRange(2, 1, n - 1, cols.length).getDisplayValues().map(function (r) {
    var o = {}; cols.forEach(function (c, i) { o[c[0]] = r[i]; }); return o;
  });
}
function engLinha_(o, cols) {
  return cols.map(function (c) {
    var v = o[c[0]];
    if (v == null) return '';
    if (Object.prototype.toString.call(v) === '[object Array]') return v.join(' | ');
    if (typeof v === 'object') return JSON.stringify(v);
    return String(v);
  });
}
// reescreve a aba inteira como texto puro ("/30", "2161", "10.0.0.1" ficam como estão)
function engGravar_(nome, cols, objs) {
  var sh = engAba_(nome, cols), n = sh.getLastRow();
  if (n > 1) sh.getRange(2, 1, n - 1, cols.length).clearContent();
  if (!objs.length) return;
  var rg = sh.getRange(2, 1, objs.length, cols.length);
  rg.setNumberFormat('@');
  rg.setValues(objs.map(function (o) { return engLinha_(o, cols); }));
}

function engPasta_() {
  var pr = PropertiesService.getScriptProperties(), id = pr.getProperty('ENG_PASTA_ID');
  if (id) { try { var f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  var it = DriveApp.getFoldersByName(ENG_PASTA), pasta = null;
  while (it.hasNext()) { var x = it.next(); if (!x.isTrashed()) { pasta = x; break; } }
  if (!pasta) pasta = DriveApp.createFolder(ENG_PASTA);
  pr.setProperty('ENG_PASTA_ID', pasta.getId());
  return pasta;
}

function engGet_(p) {
  if (p.a === 'eng_db') {
    return {
      ok: true, rows: engLer_(ENG_ABA, ENG_COLS), files: engLer_(ENG_ARQ, ARQ_COLS),
      rules: engLer_(ENG_REGRAS, [['sig', 'assinatura'], ['op', 'operadora'], ['at', 'quando']]),
      fixes: engLer_(ENG_AJ, [['key', 'chave'], ['field', 'campo'], ['value', 'valor'], ['at', 'quando']])
    };
  }
  if (p.a === 'eng_list') {
    var pasta = engPasta_(), it = pasta.getFiles(), files = [];
    while (it.hasNext()) {
      var f = it.next(), nm = f.getName(), mt = f.getMimeType();
      if (!/\.(xlsx|xlsm)$/i.test(nm) && mt !== MimeType.GOOGLE_SHEETS) continue;
      files.push({ id: f.getId(), name: nm, size: f.getSize(), mod: f.getLastUpdated().getTime(), mime: mt });
    }
    return { ok: true, folder: { id: pasta.getId(), name: pasta.getName(), url: pasta.getUrl() }, files: files };
  }
  if (p.a === 'eng_file') {
    var arq = DriveApp.getFileById(p.id), blob;
    if (arq.getMimeType() === MimeType.GOOGLE_SHEETS) {   // planilha convertida pelo Drive: exporta de volta para .xlsx
      var url = 'https://docs.google.com/spreadsheets/d/' + arq.getId() + '/export?format=xlsx';
      blob = UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }).getBlob();
    } else blob = arq.getBlob();
    return { ok: true, name: arq.getName(), mod: arq.getLastUpdated().getTime(), b64: Utilities.base64Encode(blob.getBytes()) };
  }
  return null;
}

function engPost_(d) {
  if (d.a === 'eng_put' || d.a === 'eng_file') {
    var fid = String(d.file.fid);
    if (d.a === 'eng_put') {
      var rows = engLer_(ENG_ABA, ENG_COLS).filter(function (r) { return r.fid !== fid; });
      (d.rows || []).forEach(function (r) { r.fid = fid; rows.push(r); });
      engGravar_(ENG_ABA, ENG_COLS, rows);
    }
    var arqs = engLer_(ENG_ARQ, ARQ_COLS).filter(function (r) { return r.fid !== fid; });
    arqs.push(d.file);
    engGravar_(ENG_ARQ, ARQ_COLS, arqs);
    return { ok: true };
  }
  if (d.a === 'eng_rule') {
    var rc = [['sig', 'assinatura'], ['op', 'operadora'], ['at', 'quando']];
    var regras = engLer_(ENG_REGRAS, rc).filter(function (r) { return r.sig !== d.sig; });
    if (d.op) regras.push({ sig: d.sig, op: d.op, at: new Date().toISOString() });
    engGravar_(ENG_REGRAS, rc, regras);
    return { ok: true };
  }
  if (d.a === 'eng_fix') {
    var ac = [['key', 'chave'], ['field', 'campo'], ['value', 'valor'], ['at', 'quando']];
    var aj = engLer_(ENG_AJ, ac).filter(function (r) { return !(r.key === d.key && r.field === d.field); });
    if (d.value !== '' && d.value != null) aj.push({ key: d.key, field: d.field, value: String(d.value), at: new Date().toISOString() });
    engGravar_(ENG_AJ, ac, aj);
    return { ok: true };
  }
  return null;
}

// Rode UMA VEZ pelo editor (escolha "autorizarEngSi" na lista e clique em Executar):
// faz o Google pedir a permissão do Drive que a aba 14 precisa.
function autorizarEngSi() {
  var pasta = engPasta_();
  Logger.log('Acesso ao Drive liberado. Pasta: ' + pasta.getName() + ' — ' + pasta.getUrl());
}
