/* Aba 9 · Documentação lógica: gera BULKLOAD e CDD editando os modelos originais (js/modelo_bulkload.js).
   (saiu do index.html na v7.45 — mesmo código, mesma ordem de carga) */
(function () {
  'use strict';
  // modelos BULKLOAD e CDD: js/modelo_bulkload.js (window.TB_EMB_BULK / TB_EMB_CDD, baixado por window.TB_LOAD)

  var $ = function (id) {
    return document.getElementById(id);
  };
  // base64 → ArrayBuffer
  function b64ab(b) {
    var x = atob(b),
      a = new Uint8Array(x.length);
    for (var i = 0; i < x.length; i++) a[i] = x.charCodeAt(i);
    return a.buffer;
  }
  function val(id) {
    return $(id).value.trim();
  }
  function data() {
    var d = window.PL_TOOL && window.PL_TOOL.exportData ? window.PL_TOOL.exportData() : { cells: [], boards: [] };
    d.site = val('docSite') || (window.CA_TOOL && window.CA_TOOL.ne ? window.CA_TOOL.ne() : '');
    return d;
  }
  // ids dos campos obrigatórios (os de eNodeB/gNodeB só quando o site tem LTE/NR)
  function req() {
    var d = data(),
      r = ['docSite', 'docEndereco', 'docOC', 'docMcc', 'docMnc', 'docModel', 'docVendor', 'docProv'];
    if (
      d.cells.some(function (c) {
        return c.tech === 'LTE';
      })
    )
      r = r.concat(['docEnb', 'docTac4']);
    if (
      d.cells.some(function (c) {
        return c.tech === 'NR';
      })
    )
      r = r.concat(['docGnb', 'docTac5']);
    return r;
  }
  // destaca em amarelo os obrigatórios vazios e mostra a lista do que falta
  function check() {
    var miss = req().filter(function (id) {
      return !val(id);
    });
    document.querySelectorAll('.scD input').forEach(function (x) {
      x.classList.toggle('missing', miss.indexOf(x.id) >= 0);
    });
    $('docMissing').className = 'doc-status ' + (miss.length ? 'err' : 'ok');
    $('docMissing').textContent = miss.length
      ? 'Informações obrigatórias pendentes: ' +
        miss
          .map(function (id) {
            return document.querySelector('label[for="' + id + '"]')
              ? id
              : {
                  docSite: 'Site ID',
                  docEndereco: 'Endereço ID',
                  docOC: 'OC',
                  docMcc: 'MCC',
                  docMnc: 'MNC',
                  docModel: 'Modelo',
                  docVendor: 'Fabricante',
                  docProv: 'Provision Status',
                  docEnb: 'eNodeB ID (cole LST ENODEBFUNCTION:;)',
                  docTac4: 'TAC LTE (cole LST CNOPERATORTA:;)',
                  docGnb: 'gNodeB ID (cole LST GNODEBFUNCTION:;)',
                  docTac5: 'TAC 5G (cole LST GNBTRACKINGAREA:;)'
                }[id] || id;
          })
          .join(', ')
      : 'Dados obrigatórios completos.';
    preview();
    return !miss.length;
  }
  // prévia do que vai em cada aba do BULKLOAD/CDD (quantas linhas)
  function preview() {
    var d = data(),
      lte = d.cells.filter(function (c) {
        return c.tech === 'LTE';
      }),
      nr = d.cells.filter(function (c) {
        return c.tech === 'NR';
      });
    var rows = [
      ['TPT-SITEID', val('docSite') ? '1 linha' : 'pendente'],
      ['TPT-HARDWARE', d.boards.length + ' linha(s)'],
      ['Cell Info LTE', lte.length + ' linha(s)'],
      ['Cell Info 5G NR', nr.length + ' linha(s)']
    ];
    $('docPreview').innerHTML =
      '<table><thead><tr><th>Aba</th><th>Resultado</th></tr></thead><tbody>' +
      rows
        .map(function (r) {
          return '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>';
        })
        .join('') +
      '</tbody></table>';
    $('bdg-doc').textContent = lte.length + nr.length + d.boards.length ? 'pronto' : '';
  }
  // modelo a usar: o arquivo escolhido pelo usuário ou o embutido (js/modelo_bulkload.js)
  // o modelo embutido (1,8 MB) é baixado só na hora de gerar
  function fileBuf(inp, emb) {
    var f = $(inp).files[0];
    if (f) return f.arrayBuffer();
    return window.TB_LOAD('bulkload').then(function () {
      return b64ab(window[emb]);
    });
  }
  // linha da planilha → objeto {título da coluna: valor}
  function rowObj(ws, row) {
    var o = {};
    for (var c = 0; c < ws.length; c++) {
      var h = ws[0][c];
      if (h)
        o[
          String(h)
            .replace(/\s*\*\*\s*$/, '')
            .trim()
        ] = row[c];
    }
    return o;
  }
  /* ===== Preenchimento fiel ao modelo: edita o XML do próprio arquivo (estilos, cores, larguras, validações e macros preservados) ===== */
  var CRC_T = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(u) {
    var c = 0xffffffff;
    for (var i = 0; i < u.length; i++) c = CRC_T[(c ^ u[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  function streamBytes(u, ts) {
    return new Response(new Blob([u]).stream().pipeThrough(ts)).arrayBuffer().then(function (b) {
      return new Uint8Array(b);
    });
  }
  // lê o .xlsx/.xlsm como ZIP (diretório central) sem biblioteca: lista de arquivos internos
  function zipRead(ab) {
    var u = new Uint8Array(ab),
      dv = new DataView(ab),
      e = -1;
    for (var i = u.length - 22; i >= Math.max(0, u.length - 65600); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) {
        e = i;
        break;
      }
    }
    if (e < 0) throw new Error('Modelo não é um arquivo Excel válido');
    var n = dv.getUint16(e + 10, true),
      p = dv.getUint32(e + 16, true),
      list = [];
    for (var k = 0; k < n; k++) {
      var m = dv.getUint16(p + 10, true),
        cs = dv.getUint32(p + 20, true),
        us = dv.getUint32(p + 24, true),
        fl = dv.getUint16(p + 28, true),
        xl = dv.getUint16(p + 30, true),
        cl = dv.getUint16(p + 32, true),
        lo = dv.getUint32(p + 42, true);
      var name = new TextDecoder().decode(u.subarray(p + 46, p + 46 + fl));
      var ds = lo + 30 + dv.getUint16(lo + 26, true) + dv.getUint16(lo + 28, true);
      list.push({ name: name, method: m, crc: dv.getUint32(p + 16, true), cs: cs, us: us, raw: u.subarray(ds, ds + cs) });
      p += 46 + fl + xl + cl;
    }
    return list;
  }
  // texto de um arquivo do ZIP (descomprime deflate)
  function zipText(en) {
    if (en.method === 0) return Promise.resolve(new TextDecoder().decode(en.raw));
    return streamBytes(en.raw, new DecompressionStream('deflate-raw')).then(function (b) {
      return new TextDecoder().decode(b);
    });
  }
  // troca o conteúdo de um arquivo do ZIP (comprime de novo)
  function zipSet(en, text) {
    var d = new TextEncoder().encode(text);
    return streamBytes(d, new CompressionStream('deflate-raw')).then(function (c) {
      en.method = 8;
      en.crc = crc32(d);
      en.us = d.length;
      en.cs = c.length;
      en.raw = c;
    });
  }
  // monta o ZIP de novo (cabeçalhos locais + diretório central) — o resto do modelo fica byte a byte igual
  function zipWrite(list) {
    var parts = [],
      cd = [],
      off = 0,
      enc = new TextEncoder();
    list.forEach(function (en) {
      var nm = enc.encode(en.name),
        h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true);
      h.setUint16(4, 20, true);
      h.setUint16(6, 0x0800, true);
      h.setUint16(8, en.method, true);
      h.setUint32(14, en.crc, true);
      h.setUint32(18, en.cs, true);
      h.setUint32(22, en.us, true);
      h.setUint16(26, nm.length, true);
      parts.push(new Uint8Array(h.buffer), nm, en.raw);
      var c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true);
      c.setUint16(4, 20, true);
      c.setUint16(6, 20, true);
      c.setUint16(8, 0x0800, true);
      c.setUint16(10, en.method, true);
      c.setUint32(16, en.crc, true);
      c.setUint32(20, en.cs, true);
      c.setUint32(24, en.us, true);
      c.setUint16(28, nm.length, true);
      c.setUint32(42, off, true);
      cd.push(new Uint8Array(c.buffer), nm);
      off += 30 + nm.length + en.raw.length;
    });
    var cdl = cd.reduce(function (s, a) {
        return s + a.length;
      }, 0),
      e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true);
    e.setUint16(8, list.length, true);
    e.setUint16(10, list.length, true);
    e.setUint32(12, cdl, true);
    e.setUint32(16, off, true);
    return new Blob(parts.concat(cd, [new Uint8Array(e.buffer)]));
  }
  function xEsc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  // desfaz os escapes XML (&lt; &amp;…)
  function xUn(s) {
    return String(s)
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, '&');
  }
  function colNum(c) {
    var n = 0;
    for (var i = 0; i < c.length; i++) n = n * 26 + c.charCodeAt(i) - 64;
    return n;
  }
  // lê a tabela de textos compartilhados do Excel (sharedStrings.xml)
  function parseSST(x) {
    var a = [];
    (x || '').replace(/<si>([\s\S]*?)<\/si>/g, function (_, si) {
      var t = '';
      si.replace(/<t[^>]*>([\s\S]*?)<\/t>/g, function (__, v) {
        t += v;
      });
      a.push(xUn(t));
    });
    return a;
  }
  // título de coluna normalizado para comparar (sem ** de obrigatório)
  function hKey(s) {
    return String(s || '')
      .replace(/\s*\*+\s*$/, '')
      .replace(/\s+/g, ' ')
      .trim()
      .toUpperCase();
  }
  // células de uma linha do XML da planilha: {coluna: {estilo, valor, fórmula}}
  function parseCells(rowXml) {
    var cells = {};
    rowXml.replace(/<c\s+([^>]*?)(\/>|>([\s\S]*?)<\/c>)/g, function (all, attrs, _e, inner) {
      var r = /\br="([A-Z]+)\d+"/.exec(attrs);
      if (!r) return;
      var s = /\bs="(\d+)"/.exec(attrs),
        t = /\bt="(\w+)"/.exec(attrs);
      var f = inner ? /<f(\s[^>]*)?>([\s\S]*?)<\/f>|<f[^>]*\/>/.exec(inner) : null;
      var v = inner ? /<v>([\s\S]*?)<\/v>/.exec(inner) : null;
      cells[r[1]] = {
        s: s ? s[1] : null,
        t: t ? t[1] : null,
        f: f && f[2] != null && !/t="shared"/.test(f[1] || '') ? f[2] : null,
        v: v ? v[1] : null,
        hasVal: !!(v || /<is>/.test(inner || ''))
      };
    });
    return cells;
  }
  // fórmula só com referências absolutas ($A$1)? — essas são mantidas ao preencher
  function absFormula(f) {
    var g = xUn(f)
      .replace(/'[^']*'!/g, '')
      .replace(/"[^"]*"/g, '');
    return !/(^|[^$A-Z])[A-Z]{1,3}\$?\d+/.test(g) && /\$[A-Z]{1,3}\$\d+/.test(g);
  }
  function isNum(v) {
    return typeof v === 'number' ? isFinite(v) : typeof v === 'string' && /^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(v.trim());
  }
  // XML de uma célula preenchida (texto inline ou número), herdando o estilo do modelo
  function cellXml(ref, s, val, tpl) {
    var sa = s != null ? ' s="' + s + '"' : '';
    if (tpl && tpl.f && absFormula(tpl.f)) {
      var cv = val != null && val !== '' ? val : tpl.v != null ? xUn(tpl.v) : '';
      return isNum(cv)
        ? '<c r="' + ref + '"' + sa + '><f>' + tpl.f + '</f><v>' + String(cv).trim() + '</v></c>'
        : '<c r="' + ref + '"' + sa + ' t="str"><f>' + tpl.f + '</f><v>' + xEsc(cv) + '</v></c>';
    }
    if (val == null || val === '' || (typeof val === 'number' && !isFinite(val))) return '<c r="' + ref + '"' + sa + '/>';
    if (isNum(val)) return '<c r="' + ref + '"' + sa + '><v>' + String(val).trim() + '</v></c>';
    return '<c r="' + ref + '"' + sa + ' t="inlineStr"><is><t xml:space="preserve">' + xEsc(val) + '</t></is></c>';
  }
  // preenche as linhas de uma aba do modelo a partir da linha startRow, casando pelos títulos do cabeçalho
  function fillSheetXml(xml, sst, headerRow, startRow, objs) {
    var m = /<sheetData>([\s\S]*?)<\/sheetData>|<sheetData\/>/.exec(xml);
    var body = (m && m[1]) || '',
      rows = {};
    body.replace(/<row\s([^>]*?)(\/>|>([\s\S]*?)<\/row>)/g, function (all, attrs, _e, inner) {
      var r = +/\br="(\d+)"/.exec(attrs)[1];
      rows[r] = { attrs: attrs, inner: inner || '', xml: all };
    });
    var hdr = rows[headerRow] ? parseCells(rows[headerRow].inner) : {},
      map = {};
    Object.keys(hdr).forEach(function (c) {
      var h = hdr[c],
        txt = h.t === 's' ? sst[+h.v] : h.v != null ? xUn(h.v) : '';
      if (txt) map[c] = hKey(txt);
    });
    var last = startRow - 1;
    Object.keys(rows).forEach(function (k) {
      k = +k;
      if (k >= startRow) {
        var cs = parseCells(rows[k].inner);
        if (
          Object.keys(cs).some(function (c) {
            return cs[c].hasVal;
          })
        )
          last = Math.max(last, k);
      }
    });
    var endRow = Math.max(last, startRow + objs.length - 1);
    for (var r = startRow; r <= endRow; r++) {
      var i = r - startRow,
        o = objs[i] || null,
        O = {};
      if (o)
        Object.keys(o).forEach(function (k) {
          O[hKey(k)] = o[k];
        });
      var src =
        rows[r] && r <= Math.max(last, startRow)
          ? rows[r]
          : rows[Math.min(r, last)] || rows[startRow] || { attrs: 'r="' + r + '"', inner: '' };
      if (r > last && rows[last]) src = rows[last];
      var tc = parseCells(src.inner),
        cols = {};
      Object.keys(tc).forEach(function (c) {
        cols[c] = 1;
      });
      if (o)
        Object.keys(map).forEach(function (c) {
          if (Object.prototype.hasOwnProperty.call(O, map[c])) cols[c] = 1;
        });
      var out = Object.keys(cols)
        .sort(function (a, b) {
          return colNum(a) - colNum(b);
        })
        .map(function (c) {
          var t = tc[c] || { s: null },
            val = o && map[c] && Object.prototype.hasOwnProperty.call(O, map[c]) ? O[map[c]] : null;
          return cellXml(c + r, t.s, val, o ? t : null);
        })
        .join('');
      var attrs = src.attrs.replace(/\br="\d+"/, 'r="' + r + '"');
      rows[r] = { attrs: attrs, inner: out, xml: '<row ' + attrs + '>' + out + '</row>' };
    }
    var nb = Object.keys(rows)
      .map(Number)
      .sort(function (a, b) {
        return a - b;
      })
      .map(function (k) {
        return rows[k].xml;
      })
      .join('');
    xml = m ? xml.replace(m[0], '<sheetData>' + nb + '</sheetData>') : xml;
    return { xml: xml, lastRow: endRow };
  }
  // preenche o modelo original (editando só as células das abas certas) e devolve o arquivo novo
  function tplFill(ab, sheets, mime) {
    var list = zipRead(ab),
      by = {};
    list.forEach(function (e) {
      by[e.name] = e;
    });
    function txt(n) {
      return by[n] ? zipText(by[n]) : Promise.resolve('');
    }
    return Promise.all([txt('xl/workbook.xml'), txt('xl/_rels/workbook.xml.rels'), txt('xl/sharedStrings.xml')])
      .then(function (r) {
        var wb = r[0],
          rels = r[1],
          sst = parseSST(r[2]),
          jobs = [];
        sheets.forEach(function (sh) {
          var re = new RegExp('<sheet\\s[^>]*name="' + xEsc(sh.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '"[^>]*/>'),
            sm = re.exec(wb);
          if (!sm) throw new Error('Aba não encontrada no modelo: ' + sh.name);
          var rid = /r:id="([^"]+)"/.exec(sm[0])[1];
          var tg = new RegExp('<Relationship\\s[^>]*Id="' + rid + '"[^>]*/>').exec(rels)[0];
          var path =
            'xl/' +
            /Target="([^"]+)"/
              .exec(tg)[1]
              .replace(/^\/?xl\//, '')
              .replace(/^\//, '');
          var relPath = path.replace(/worksheets\//, 'worksheets/_rels/') + '.rels';
          jobs.push(
            txt(path).then(function (x) {
              var res = fillSheetXml(x, sst, sh.headerRow, sh.startRow, sh.rows);
              var p = [zipSet(by[path], res.xml)];
              if (by[relPath])
                p.push(
                  txt(relPath).then(function (rx) {
                    var tps = [];
                    rx.replace(/Target="\.\.\/tables\/([^"]+)"/g, function (_, t) {
                      tps.push('xl/tables/' + t);
                    });
                    return Promise.all(
                      tps
                        .filter(function (t) {
                          return by[t];
                        })
                        .map(function (t) {
                          return txt(t).then(function (tx) {
                            var nx = tx.replace(
                              /(<(?:table|autoFilter)\s[^>]*\bref=")([A-Z]+)(\d+):([A-Z]+)(\d+)"/g,
                              function (a, pre, c1, r1, c2, r2) {
                                return +r1 < sh.startRow && +r2 < res.lastRow ? pre + c1 + r1 + ':' + c2 + res.lastRow + '"' : a;
                              }
                            );
                            return nx !== tx ? zipSet(by[t], nx) : null;
                          });
                        })
                    );
                  })
                );
              return Promise.all(p);
            })
          );
        });
        return Promise.all(jobs);
      })
      .then(function () {
        var cc = list.filter(function (e) {
          return e.name === 'xl/calcChain.xml';
        })[0];
        var p = [];
        if (cc) {
          list.splice(list.indexOf(cc), 1);
          p.push(
            txt('xl/_rels/workbook.xml.rels').then(function (x) {
              return zipSet(by['xl/_rels/workbook.xml.rels'], x.replace(/<Relationship\s[^>]*calcChain[^>]*\/>/, ''));
            })
          );
          p.push(
            txt('[Content_Types].xml').then(function (x) {
              return zipSet(by['[Content_Types].xml'], x.replace(/<Override\s[^>]*calcChain[^>]*\/>/, ''));
            })
          );
        }
        p.push(
          txt('xl/workbook.xml').then(function (x) {
            var nx = /<calcPr[^>]*fullCalcOnLoad/.test(x) ? x : x.replace(/<calcPr\b/, '<calcPr fullCalcOnLoad="1"');
            return zipSet(by['xl/workbook.xml'], nx);
          })
        );
        return Promise.all(p);
      })
      .then(function () {
        return new Blob([zipWrite(list)], { type: mime });
      });
  }
  function bandLabel(c) {
    var f = c.freq || '';
    var bw = parseFloat(c.dlBandwidth || c.ulBandwidth) || '';
    return (f ? f + ' ' : '') + (c.tech === 'NR' ? 'TDD' : 'FDD') + (bw ? ' - ' + bw + ' MHz' : '');
  }
  function numOr(v) {
    var n = Number(v);
    return v !== '' && v != null && isFinite(n) ? n : v == null ? '' : v;
  }
  /* Module permitido: USCU, LBBP, UBBP, WBBP, UMPT; demais = RRU */
  function hwModule(b) {
    var s = [b.partNumber, b.module, b.description].join(' ').toUpperCase();
    var L = ['USCU', 'UMPT', 'UBBP', 'LBBP', 'WBBP'];
    for (var i = 0; i < L.length; i++) if (s.indexOf(L[i]) >= 0) return L[i];
    return 'RRU';
  }
  // linhas de cada aba do BULKLOAD (site, hardware, células LTE/NR…)
  function bulkSheets() {
    var d = data();
    var site = [
      {
        'item': 1,
        'Rede': '4G',
        'EnderecoID': val('docEndereco'),
        'SiteID': d.site,
        'Modelo': val('docModel'),
        'Fabricante': val('docVendor'),
        'ProvisionStatus': val('docProv'),
        'BSC_RNC': val('docCtrl'),
        'OC': numOr(val('docOC'))
      }
    ];
    var hw = d.boards.map(function (b, i) {
      return {
        'Item': i + 1,
        'Node': d.site,
        'Position': i + 1,
        'Module': hwModule(b),
        'PartNumber': b.partNumber || b.module || '',
        'SerialNumber': b.serialNumber,
        'OC': numOr(val('docOC'))
      };
    });
    return [
      { name: 'TPT-SITEID', headerRow: 2, startRow: 3, rows: site },
      { name: 'TPT-HARDWARE', headerRow: 1, startRow: 2, rows: hw }
    ];
  }
  // linhas de cada aba do CDD (células LTE com MCC/MNC, TAC, PCI…)
  function cddSheets() {
    var d = data(),
      mcc = numOr(val('docMcc')),
      mnc = numOr(val('docMnc'));
    var l = d.cells
      .filter(function (c) {
        return c.tech === 'LTE';
      })
      .map(function (c) {
        return {
          'EnodeBName': d.site,
          'CellName': c.cellName,
          'eNodebID': numOr(val('docEnb')),
          'Freq Band': bandLabel(c),
          'Band Number': numOr(String(c.band || '').replace(/^B/i, '')),
          'PRACH': numOr(c.prach),
          'PCI': numOr(c.pci),
          'MCC': mcc,
          'MNC': mnc,
          'DLEarfcn': numOr(c.dlArfcn),
          'BW (MHz)': numOr(parseFloat(c.dlBandwidth || c.ulBandwidth)),
          'TAC': numOr(val('docTac4')),
          'Local CellID': numOr(c.localCellId),
          'Operator': val('docOperator'),
          'Reference': val('docRef'),
          'UF': val('docUf').toUpperCase(),
          'City': val('docCity').toUpperCase(),
          'ANF': numOr(val('docAnf')),
          'Site Code': val('docEndereco')
        };
      });
    var n = d.cells
      .filter(function (c) {
        return c.tech === 'NR';
      })
      .map(function (c) {
        return {
          'EnodeBName': d.site,
          'CellName': c.cellName,
          'NR Cell ID': numOr(c.localCellId),
          'gNodebID': numOr(val('docGnb')),
          'Freq Band': bandLabel(c),
          'Band Number': numOr(String(c.band || '').replace(/^n/i, '')),
          'PRACH': numOr(c.prach),
          'PCI': numOr(c.pci),
          'MCC': mcc,
          'MNC': mnc,
          '5G NR ARFCN DLEarfcn': numOr(c.dlArfcn),
          'BW (MHz)': numOr(parseFloat(c.dlBandwidth || c.ulBandwidth)),
          'TAC': numOr(val('docTac5')),
          'Site Code': val('docEndereco')
        };
      });
    return [
      { name: 'Cell Info LTE', headerRow: 1, startRow: 2, rows: l },
      { name: 'Cell Info 5G NR', headerRow: 1, startRow: 2, rows: n }
    ];
  }
  /* ===== Leitura de eNodeB ID / gNodeB ID / TAC a partir dos comandos colados ===== */
  // resposta do comando no texto colado (ele pode aparecer mais de uma vez): a primeira com RETCODE = 0;
  // sem nenhuma, a primeira com conteúdo e sem RETCODE. Resposta com erro é pulada
  function cmdBlock(t, cmd) {
    var c = cmd.replace(/\s+/g, '\\s+'),
      res = [new RegExp('%%[^\\n]*?' + c + '\\s*:[^\\n]*', 'gi'), new RegExp(c + '\\s*:[^\\n]*', 'gi')],
      semRc = '';
    for (var i = 0; i < res.length; i++) {
      var m;
      while ((m = res[i].exec(t))) {
        var rest = t.slice(m.index + m[0].length),
          e = rest.search(/%%\/\*|\n-{3}\s+END|\n\s*(?:LST|DSP)\s+[A-Z0-9]+\s*:[^\n]*;/i),
          b = e >= 0 ? rest.slice(0, e) : rest,
          rc = /RETCODE\s*=\s*(\d+)/i.exec(b);
        if (rc && +rc[1] === 0) return b;
        if (!rc && !semRc && b.trim()) semRc = b;
      }
    }
    return semRc;
  }
  // TACs da resposta: o MAE manda tabela quando há várias e "Tracking area code = N" quando há uma só
  function tacRows(b) {
    var rows = [],
      col = -1,
      nb = -1;
    b.split('\n').forEach(function (l) {
      var v = /^\s*Tracking area code\s*=\s*(\d+)/i.exec(l),
        f = /^\s*NB-?IoT TA[^=]*=\s*(\S+)/i.exec(l),
        p = l.trim().split(/\s{2,}|\t/);
      if (v) rows.push({ tac: v[1], iot: false });
      else if (f && rows.length) rows[rows.length - 1].iot = /TRUE/i.test(f[1]);
      else if (/Tracking area code/i.test(l) && l.indexOf('=') < 0) {
        p.forEach(function (h, i) {
          if (/^Tracking area code/i.test(h)) col = i;
          if (/^NB-?IoT TA/i.test(h)) nb = i;
        });
      } else if (col >= 0 && /^\d+$/.test(p[0]) && /^\d+$/.test(p[col] || '')) {
        rows.push({ tac: p[col], iot: nb >= 0 && /TRUE/i.test(p[nb] || '') });
      }
    });
    return rows;
  }
  // eNodeB ID / gNodeB ID / TAC lidos da Rodada 1
  function readIds() {
    var u = $('uniIn'),
      t = String((u && u.value) || '')
        .replace(/<br\s*\/?>/gi, '\n')
        .replace(/\r/g, ''),
      r = {};
    var b = cmdBlock(t, 'LST ENODEBFUNCTION'),
      m = /eNodeB ID\s*=\s*(\d+)/i.exec(b);
    if (m) r.docEnb = m[1];
    b = cmdBlock(t, 'LST GNODEBFUNCTION');
    m = /gNodeB ID\s*=\s*(\d+)/i.exec(b);
    if (m) r.docGnb = m[1];
    b = cmdBlock(t, 'LST GNBTRACKINGAREA');
    var nr = tacRows(b)[0];
    if (nr) r.docTac5 = nr.tac;
    b = cmdBlock(t, 'LST CNOPERATORTA');
    var rows = tacRows(b);
    // tabela colada sem o cabeçalho: TA, operadora, TAC, NB-IoT
    if (!rows.length)
      b.split('\n').forEach(function (l) {
        var x = /^\s*(\d+)\s+(\d+)\s+(\d+)(?:\s+(\S+))?/.exec(l);
        if (x) rows.push({ tac: x[3], iot: /TRUE/i.test(x[4] || '') });
      });
    var pick =
      rows.filter(function (x) {
        return !x.iot;
      })[0] || rows[0];
    if (pick) r.docTac4 = pick.tac;
    return r;
  }
  var AUTO = {};
  // preenche sozinho os campos que vêm da Rodada 1 (sem apagar o que o usuário digitou)
  function autoIds() {
    var r = readIds();
    Object.keys(r).forEach(function (id) {
      var el = $(id);
      if (!el) return;
      if (!el.value.trim() || el.value === AUTO[id]) {
        el.value = r[id];
        AUTO[id] = r[id];
      }
    });
  }
  // baixa um arquivo gerado
  function dlBlob(blob, name) {
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 4000);
  }
  // gera BULKLOAD e/ou CDD (mode: all, bulk ou cdd) e, se marcado, coleta os logs do site
  function gen(mode) {
    if (typeof DecompressionStream === 'undefined' || typeof CompressionStream === 'undefined') {
      $('docMsg').className = 'doc-status err';
      $('docMsg').textContent = 'Navegador sem suporte. Use Edge ou Chrome atualizado.';
      return;
    }
    if (!check()) {
      $('docMsg').className = 'doc-status err';
      $('docMsg').textContent = 'Preencha os campos obrigatórios destacados antes de gerar.';
      return;
    }
    $('docMsg').className = 'doc-status';
    $('docMsg').textContent = 'Gerando a partir dos modelos…';
    var jobs = [];
    if (mode !== 'cdd')
      jobs.push(
        fileBuf('docBulkFile', 'TB_EMB_BULK')
          .then(function (ab) {
            return tplFill(ab, bulkSheets(), 'application/vnd.ms-excel.sheet.macroEnabled.12');
          })
          .then(function (b) {
            var n = 'BULKLOAD_' + val('docSite') + '.xlsm';
            dlBlob(b, n);
            if (window.DOC_MAIL) window.DOC_MAIL.setFile('bulk', b, n);
          })
      );
    if (mode !== 'bulk')
      jobs.push(
        fileBuf('docCddFile', 'TB_EMB_CDD')
          .then(function (ab) {
            return tplFill(ab, cddSheets(), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
          })
          .then(function (b) {
            var n = 'CDD_' + val('docSite') + '.xlsx';
            dlBlob(b, n);
            if (window.DOC_MAIL) window.DOC_MAIL.setFile('cdd', b, n);
          })
      );
    Promise.all(jobs)
      .then(function () {
        $('docMsg').className = 'doc-status ok';
        $('docMsg').textContent = 'Documentação gerada sobre o modelo original (formatação preservada). Confira os downloads.';
      })
      .catch(function (e) {
        $('docMsg').className = 'doc-status err';
        $('docMsg').textContent = 'Falha ao gerar: ' + e.message;
      });
    if ($('docLogs').checked) docRunLogs();
  }
  /* Logs junto com o BULKLOAD / CDD — usa a função Logs da aba 3 › BKP (js/sw_cfgfile.js) */
  var docLogBusy = false;
  function docLogSay(cls, t) {
    $('docLogMsg').className = 'doc-status' + (cls ? ' ' + cls : '');
    $('docLogMsg').textContent = t;
  }
  // coleta os logs do site pelo helper (job em segundo plano) e baixa o TXT
  function docRunLogs() {
    if (docLogBusy) {
      docLogSay('', 'A coleta dos logs anterior ainda está em andamento — o TXT baixa quando terminar.');
      return;
    }
    var api = window.SW_TAB && window.SW_TAB.collectLogs;
    if (!api) {
      docLogSay('err', 'Logs: módulo da aba 3 (BKP, CFGFILE e SW) não carregado.');
      return;
    }
    var ne = loadedNe() || val('docSite');
    if (!ne) {
      docLogSay('err', 'Logs: nenhum site carregado na aba Entrada.');
      return;
    }
    docLogBusy = true;
    docLogSay('', 'Logs de ' + ne + ': iniciando a coleta no MAE…');
    api(ne, {
      kind: $('docLogKind').value,
      onStep: function (s) {
        docLogSay(
          '',
          'Logs de ' +
            s.ne +
            ': ' +
            (s.state === 'queued' ? 'aguardando na fila do helper' : s.label) +
            (s.pct != null ? ' ' + s.pct + '%' : '') +
            (s.msg ? ' · ' + s.msg : '')
        );
      }
    })
      .then(function (r) {
        if (window.DOC_MAIL) window.DOC_MAIL.setLogs(r);
        docLogSay(
          'ok',
          'Logs de ' +
            r.ne +
            ' coletados: ' +
            (r.files
              .map(function (f) {
                return f.name;
              })
              .join(', ') || 'sem arquivo') +
            (r.savedTo ? ' · gravado em ' + r.savedTo : '') +
            ' · TXT baixado junto com as planilhas.'
        );
      })
      .catch(function (e) {
        docLogSay('err', 'Logs não coletados: ' + e.message + ' (as planilhas foram geradas normalmente).');
      })
      .then(function () {
        docLogBusy = false;
      });
  }
  $('docGenerate').addEventListener('click', function () {
    gen('all');
  });
  $('docBulkOnly').addEventListener('click', function () {
    gen('bulk');
  });
  $('docCddOnly').addEventListener('click', function () {
    gen('cdd');
  });
  document.querySelectorAll('.scD input,.scD select').forEach(function (x) {
    x.addEventListener('input', check);
    x.addEventListener('change', check);
  });
  document.getElementById('tab-doc').addEventListener('click', function () {
    autoIds();
    var d = data();
    if (!val('docSite') && d.site) $('docSite').value = d.site;
    check();
  });
  ['uniGo', 'uniSample', 'btn2'].forEach(function (id) {
    var b = $(id);
    if (b)
      b.addEventListener('click', function () {
        setTimeout(function () {
          autoIds();
          check();
        }, 50);
      });
  });
  $('uniIn').addEventListener('change', function () {
    setTimeout(function () {
      autoIds();
      check();
    }, 50);
  });
  autoIds();
  check();
  /* Site novo carregado na Entrada → a Documentação lógica é refeita com os dados desse site.
   O que não vem da coleta nem da planilha MOU (ex.: OC, Endereço ID fora da MOU) fica vazio. */
  var DOC_SITE_FIELDS = [
      'docEndereco',
      'docOC',
      'docEnb',
      'docGnb',
      'docTac4',
      'docTac5',
      'docUf',
      'docCity',
      'docAnf',
      'docCtrl',
      'docRef'
    ],
    lastDocSite = null;
  function loadedNe() {
    return (($('neLbl') && $('neLbl').textContent) || '').split('\u00b7')[0].trim();
  }
  // preenche Endereço ID, UF etc. com os dados do site na planilha MOU do RanSharing
  function mouFill(onlyEmpty) {
    var s = loadedNe(),
      i = s && window.RS4G && window.RS4G.ready() ? window.RS4G.siteInfo(s) : null;
    if (!i) return;
    var set = function (id, v) {
      var el = $(id);
      if (el && v && (!onlyEmpty || !el.value.trim() || el.value === el.defaultValue)) el.value = v;
    };
    set('docEndereco', i.endId);
    set('docUf', i.uf);
    set('docCity', i.city);
    if (i.mncTim) set('docMnc', String(+i.mncTim));
  }
  // site novo carregado: limpa os campos do site anterior e preenche de novo
  function onDocSite() {
    var s = loadedNe();
    if (!s || s === lastDocSite) return;
    lastDocSite = s;
    DOC_SITE_FIELDS.forEach(function (id) {
      var el = $(id);
      if (el) el.value = '';
    });
    AUTO = {};
    $('docMnc').value = $('docMnc').defaultValue;
    $('docSite').value = s;
    autoIds();
    mouFill(false);
    check();
  }
  if ($('neLbl') && window.MutationObserver)
    new MutationObserver(function () {
      setTimeout(onDocSite, 150);
    }).observe($('neLbl'), { childList: true, characterData: true, subtree: true });
  window.addEventListener('rs4g:mou', function () {
    mouFill(true);
    check();
  });
})();
