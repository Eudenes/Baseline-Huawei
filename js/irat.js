/* Aba 4 · blocos 5, 6 e 8: vizinhança 4G→5G (NRNFREQ), 4G→3G (UTRANNFREQ) e comandos na RNC. Exporta window.IRAT_TOOL.
   (saiu do index.html na v7.45 — mesmo código, mesma ordem de carga) */
/* ===== v6.4 — Vizinhança 4G↔3G e 3G↔3G ===== */
(function () {
  'use strict';
  var $ = function (id) {
    return document.getElementById(id);
  };
  var esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  };
  var LS = 'TB_IRAT_RNC_',
    LSE = 'TB_IRAT_ED_',
    MAX34 = 8;
  // Edições do usuário por bloco (salvas por site): a = ação na casa (keep/del/add), m = parâmetros editados, c = colunas manuais.
  // Sufixos: 43 = 4G→3G (UTRANNFREQ), 45 = 4G→5G (NRNFREQ), 54 = 5G→4G (NRCELLEUTRANNFREQ), 34 = 3G→4G na RNC.
  // M43/M45/M54/M34 = modelo calculado de cada matriz (células, colunas, relações existentes exK).
  var E = { a43: {}, m43: {}, a34: {}, c34: {}, c43: {}, a45: {}, m45: {}, c45: {}, a54: {}, m54: {}, c54: {} };
  // texto colado normalizado (sem <br>, entidades HTML e \r)
  function norm(t) {
    return String(t || '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&')
      .replace(/\r/g, '');
  }
  function siteName() {
    return (window.CA_TOOL && window.CA_TOOL.ne && window.CA_TOOL.ne()) || '';
  }
  function cells() {
    var d = window.PL_TOOL && window.PL_TOOL.exportData ? window.PL_TOOL.exportData() : { cells: [] };
    return d.cells || [];
  }
  function num(a, b) {
    return +a - +b;
  }
  function uniq(a) {
    var o = [];
    a.forEach(function (x) {
      if (x !== '' && x != null && o.indexOf(String(x)) < 0) o.push(String(x));
    });
    return o;
  }
  // valor mais comum de uma lista (pela chave keyf)
  function mode(arr, keyf) {
    var c = {},
      best = null,
      bn = 0;
    arr.forEach(function (x) {
      var k = keyf(x);
      c[k] = (c[k] || 0) + 1;
      if (c[k] > bn) {
        bn = c[k];
        best = x;
      }
    });
    return best;
  }
  // banda (MHz) → Measurement BW da UTRANNFREQ (5 → D25)
  function bw2mbw(bw) {
    var v = parseFloat(bw);
    if (!v) return '';
    var m = { 1.4: 'D6', 3: 'D15', 5: 'D25', 10: 'D50', 15: 'D75', 20: 'D100' };
    return m[v] || '';
  }
  // troca textos com espaço das respostas MML por uma palavra só, para dividir a linha por espaços
  function tok(l) {
    return l
      .replace(/Not Configure the Qqualmin and Qrxlevmin/gi, 'NOTCFGQ')
      .replace(/Do not send/gi, 'DONOTSEND')
      .replace(/Not configure/gi, 'NOT_CFG')
      .replace(/Priority (\d+)/gi, 'Priority_$1')
      .replace(/Low speed frequency flag/gi, 'LOW_SPEED')
      .replace(/High speed frequency flag/gi, 'HIGH_SPEED')
      .trim()
      .split(/\s+/);
  }
  // percorre a Rodada 1 linha a linha sabendo de qual comando (LST/DSP) cada linha é
  function sections(t, fn) {
    var sec = '',
      arg = '';
    norm(t)
      .split('\n')
      .forEach(function (l) {
        var m = l.match(/\b(?:LST|DSP)\s+([A-Z0-9]+)\s*:([^;%]*)/i);
        if (m) {
          sec = m[1].toUpperCase();
          arg = m[2] || '';
          fn(sec, '', arg);
          if (/;/.test(l) || /%%/.test(l)) return;
        }
        fn(sec, l, arg);
      });
  }
  function cont(s) {
    return String(s || '')
      .replace(/::ON/gi, '-1')
      .replace(/::OFF/gi, '-0');
  }
  function snd(v) {
    return /^send$/i.test(v) ? 'TRUE' : 'FALSE';
  }
  // salva as edições do IRAT deste site (localStorage TB_IRAT_ED_<site>)
  function saveE() {
    try {
      var s = siteName();
      if (s) localStorage.setItem(LSE + s, JSON.stringify(E));
    } catch (e) {}
  }
  // carrega as edições do IRAT deste site
  function loadE() {
    E = { a43: {}, m43: {}, a34: {}, c34: {}, c43: {}, a45: {}, m45: {}, c45: {}, a54: {}, m54: {}, c54: {} };
    try {
      var s = siteName(),
        v = s && localStorage.getItem(LSE + s);
      if (v) {
        var o = JSON.parse(v);
        E.a43 = o.a43 || {};
        E.m43 = o.m43 || {};
        E.a34 = o.a34 || {};
        E.c34 = o.c34 || {};
        E.c43 = o.c43 || {};
        E.a45 = o.a45 || {};
        E.m45 = o.m45 || {};
        E.c45 = o.c45 || {};
        E.a54 = o.a54 || {};
        E.m54 = o.m54 || {};
        E.c54 = o.c54 || {};
      }
    } catch (e) {}
  }
  // clique simples/duplo na matriz sem um disparar o outro (o simples espera o tempo do duplo)
  function delayClick(tbl, fn, dbl) {
    tbl.addEventListener('click', function (e) {
      var td = e.target.closest('td.x');
      if (!td || td.classList.contains('serv')) return;
      var sh = e.shiftKey;
      clearTimeout(tbl._t);
      tbl._t = setTimeout(function () {
        fn(td, sh);
      }, 260);
    });
    tbl.addEventListener('keydown', function (e) {
      var td = e.target.closest('td.x');
      if (!td) return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        fn(td, e.shiftKey);
      } else if (e.key === 'F2' && dbl) {
        e.preventDefault();
        dbl(td);
      }
    });
    if (dbl)
      tbl.addEventListener('dblclick', function (e) {
        var td = e.target.closest('td.x');
        if (!td) return;
        clearTimeout(tbl._t);
        e.preventDefault();
        dbl(td);
      });
  }
  function focusCell(tbl, a, b) {
    var t = tbl.querySelector('td[data-a="' + a + '"][data-b="' + b + '"]');
    if (t) t.focus();
  }

  /* ================= 4G → 3G ================= */
  var EX43 = { reselCfg: 'CFG', prio: '4', qqual: '-14', qrx: '-56', thLow: '4', conn: '7' },
    PK43 = ['reselCfg', 'prio', 'qqual', 'qrx', 'thLow', 'conn'];
  // lê LST UTRANNFREQ (relações 4G → 3G já configuradas)
  function parseUtran(t) {
    var rows = [];
    sections(t, function (sec, l) {
      if (sec !== 'UTRANNFREQ') return;
      if (!/^\s*\d+\s+\d+\s+\S+\s+UTRAN_/i.test(l)) return;
      var k = tok(l);
      rows.push({
        lc: k[0],
        u: k[1],
        type: k[3],
        reselCfg: /^Configure$/i.test(k[6]) ? 'CFG' : 'NOT_CFG',
        prio: k[7],
        qqual: k[10],
        qrx: k[11],
        thHigh: k[12],
        thLow: k[13],
        conn: k[18]
      });
    });
    return rows;
  }
  var M43 = {};
  // modelo do bloco 6 (4G → 3G): células LTE × UARFCN do site e das relações existentes
  function model43() {
    var cl = cells(),
      lte = cl
        .filter(function (c) {
          return c.tech === 'LTE';
        })
        .sort(function (a, b) {
          return num(a.localCellId, b.localCellId);
        });
    var site = uniq(
      cl
        .filter(function (c) {
          return c.tech === 'UMTS';
        })
        .map(function (c) {
          return c.dlArfcn;
        })
    );
    var raw = $('uniIn') ? $('uniIn').value : '',
      ex = parseUtran(raw),
      exK = {};
    ex.forEach(function (r) {
      exK[r.lc + '|' + r.u] = r;
    });
    var lteIds = {};
    lte.forEach(function (c) {
      lteIds[c.localCellId] = 1;
    });
    var man = Object.keys(E.c43 || {}).filter(function (u) {
      return site.indexOf(u) < 0;
    });
    var cols = uniq(
      site
        .concat(
          ex
            .filter(function (r) {
              return lteIds[r.lc];
            })
            .map(function (r) {
              return r.u;
            })
        )
        .concat(man)
    ).sort(num);
    M43 = { lte: lte, site: site, ex: ex, exK: exK, cols: cols, man: man, has: /LST\s+UTRANNFREQ/i.test(raw) };
  }
  function isMan43(u) {
    return (M43.man || []).indexOf(String(u)) >= 0;
  }
  // estado de uma casa 4G → 3G (keep/del/add/man/miss/none)
  function st43(lc, u) {
    var k = lc + '|' + u,
      a = E.a43[k];
    if (M43.exK[k]) return a === 'del' ? 'del' : 'keep';
    if (M43.site.indexOf(u) >= 0) return a === 'noadd' ? 'miss' : 'add';
    if (isMan43(u)) return a === 'noadd' ? 'none' : 'man';
    return a === 'add' ? 'man' : 'none';
  }
  // parâmetros herdados para um ADD 4G → 3G (da própria célula ou de outra com a mesma frequência)
  function base43(lc, u) {
    var ex = M43.ex,
      same = ex.filter(function (r) {
        return r.u === u;
      }),
      mine = ex.filter(function (r) {
        return r.lc === String(lc);
      });
    var kf = function (r) {
      return PK43.map(function (k) {
        return r[k];
      }).join();
    };
    return (same.length && mode(same, kf)) || (mine.length && mode(mine, kf)) || (ex.length && mode(ex, kf)) || EX43;
  }
  // parâmetros finais (herdados + editados) de uma relação 4G → 3G
  function prm43(lc, u) {
    var k = lc + '|' + u,
      e = M43.exK[k],
      b = e || base43(lc, u),
      m = E.m43[k] || {},
      r = {};
    PK43.forEach(function (x) {
      r[x] = b[x];
    });
    ['prio', 'qqual', 'qrx', 'thLow'].forEach(function (x) {
      if (m[x] != null) r[x] = String(m[x]);
    });
    if (m.prio != null) r.reselCfg = 'CFG';
    return r;
  }
  // MOD necessário numa relação 4G → 3G existente (parâmetros editados) ou null
  function mod43(lc, u) {
    var k = lc + '|' + u,
      e = M43.exK[k];
    if (!e || !E.m43[k]) return null;
    var p = prm43(lc, u);
    return p.prio !== e.prio || p.qqual !== e.qqual || p.qrx !== e.qrx || p.thLow !== e.thLow || p.reselCfg !== e.reselCfg ? p : null;
  }
  // desenha a matriz 4G → 3G e gera o script (RMV/ADD/MOD UTRANNFREQ)
  function render43() {
    model43();
    var L = M43.lte,
      C = M43.cols,
      info = [];
    if (!L.length) info.push('Sem células LTE carregadas.');
    if (!M43.site.length)
      info.push(
        'Sem UARFCN 3G no site (sem 3G integrado / DSP ULOCELL)' + (M43.man.length ? '.' : ' — adicione os UARFCN vizinhos abaixo.')
      );
    if (!M43.has) info.push('⚠ LST UTRANNFREQ:; não encontrado na rodada 1 — tudo tratado como ausente.');
    $('ir43Info').textContent = info.join(' ') + (M43.ex.length ? ' Existentes lidos: ' + M43.ex.length + '.' : '');
    if (!L.length || !C.length) {
      $('ir43Mx').innerHTML = '';
      $('ir43Out').value = '// Nada a gerar.';
      $('ir43Stat').textContent = '';
      return;
    }
    var h =
      '<thead><tr><th class="rh">Célula LTE</th><th>DL EARFCN</th>' +
      C.map(function (u) {
        var s = M43.site.indexOf(u) >= 0,
          mn = !s && isMan43(u);
        return (
          '<th><div class="mono u-fs-13 u-fw-700">' +
          u +
          '</div>' +
          (s ? '<span class="tag t-site">SITE</span>' : mn ? '<span class="tag t-ext">MAN</span>' : '<span class="tag t-ext">EXT</span>') +
          (mn
            ? '<div class="u-mt-3 u-ws-nowrap"><button type="button" class="ghost" style="padding:1px 5px;font-size:11px" data-all43="' +
              u +
              '" title="ADD em todas as células LTE">todas</button> <button type="button" class="ghost" style="padding:1px 5px;font-size:11px" data-none43="' +
              u +
              '" title="Nenhum ADD nesta coluna">nenhuma</button> <button type="button" class="ghost" style="padding:1px 5px;font-size:11px" data-rm43="' +
              u +
              '" title="Remover coluna">✕</button></div>'
            : '') +
          '</th>'
        );
      }).join('') +
      '</tr></thead><tbody>';
    var R = [],
      M = [],
      A = [];
    L.forEach(function (c) {
      var lc = String(c.localCellId);
      h += '<tr><th class="rh">' + esc(lc) + ' · ' + esc(c.cellName) + '</th><td class="mono">' + esc(c.dlArfcn) + '</td>';
      C.forEach(function (u) {
        var s = st43(lc, u),
          p = prm43(lc, u),
          e = M43.exK[lc + '|' + u],
          mm = s === 'keep' && mod43(lc, u),
          t,
          cls = 'x ' + s + (mm ? ' modc' : '');
        var tt =
          'Cell ' +
          lc +
          ' → UARFCN ' +
          u +
          '\nPrio ' +
          p.prio +
          ' · QQUALMIN ' +
          p.qqual +
          ' · QRXLEVMIN ' +
          p.qrx +
          ' · THRESHXLOW ' +
          p.thLow +
          ' · CONNFREQPRIO ' +
          p.conn +
          (e && mm ? '\n(original: Prio ' + e.prio + ' · ' + e.qqual + ' · ' + e.qrx + ' · ' + e.thLow + ')' : '') +
          '\nDuplo clique: editar';
        if (s === 'keep' || s === 'del') t = p.prio + '<small>' + (mm ? 'MOD' : p.qrx + '/' + p.thLow) + '</small>';
        else if (s === 'add' || s === 'man') t = 'P' + p.prio + '<small>ADD</small>';
        else if (s === 'miss') t = 'falta';
        else t = '+';
        h += '<td class="' + cls + '" tabindex="0" data-a="' + lc + '" data-b="' + u + '" title="' + esc(tt) + '">' + t + '</td>';
        if (s === 'del') R.push('RMV UTRANNFREQ:LOCALCELLID=' + lc + ',UTRANDLARFCN=' + u + ';');
        if (mm)
          M.push(
            'MOD UTRANNFREQ:LOCALCELLID=' +
              lc +
              ',UTRANDLARFCN=' +
              u +
              ',CELLRESELPRIORITYCFGIND=CFG,CELLRESELPRIORITY=' +
              mm.prio +
              ',QQUALMIN=' +
              mm.qqual +
              ',QRXLEVMIN=' +
              mm.qrx +
              ',THRESHXLOW=' +
              mm.thLow +
              ';'
          );
        if (s === 'add' || s === 'man')
          A.push(
            'ADD UTRANNFREQ:LOCALCELLID=' +
              lc +
              ',UTRANDLARFCN=' +
              u +
              ',UTRANFDDTDDTYPE=UTRAN_FDD,UTRANULARFCNCFGIND=NOT_CFG,CELLRESELPRIORITYCFGIND=' +
              p.reselCfg +
              (p.reselCfg === 'CFG' ? ',CELLRESELPRIORITY=' + p.prio : '') +
              ',QQUALMIN=' +
              p.qqual +
              ',QRXLEVMIN=' +
              p.qrx +
              ',THRESHXLOW=' +
              p.thLow +
              ',CONNFREQPRIORITY=' +
              p.conn +
              ';'
          );
      });
      h += '</tr>';
    });
    $('ir43Mx').innerHTML = h + '</tbody>';
    var o = ['// ' + siteName() + ' — 4G→3G UTRANNFREQ (BTS)'];
    if (R.length) {
      o.push('', '// ----- RMV -----');
      o = o.concat(R);
    }
    if (M.length) {
      o.push('', '// ----- MOD -----');
      o = o.concat(M);
    }
    if (A.length) {
      o.push('', '// ----- ADD -----');
      o = o.concat(A);
    }
    if (R.length + M.length + A.length) o.push('', 'LST UTRANNFREQ:;');
    else o.push('// Nada a alterar.');
    $('ir43Out').value = o.join('\n');
    $('ir43Stat').textContent = R.length + ' RMV · ' + M.length + ' MOD · ' + A.length + ' ADD';
  }
  // clique numa casa 4G → 3G
  function tog43(td) {
    var lc = td.getAttribute('data-a'),
      u = td.getAttribute('data-b'),
      k = lc + '|' + u,
      s = st43(lc, u);
    var mc = isMan43(u);
    if (s === 'keep') E.a43[k] = 'del';
    else if (s === 'del') delete E.a43[k];
    else if (s === 'add') E.a43[k] = 'noadd';
    else if (s === 'miss') delete E.a43[k];
    else if (s === 'man') {
      if (mc) E.a43[k] = 'noadd';
      else delete E.a43[k];
    } else {
      if (mc) delete E.a43[k];
      else E.a43[k] = 'add';
    }
    saveE();
    render43();
    focusCell($('ir43Mx'), lc, u);
  }
  // duplo clique numa casa 4G → 3G: edita os parâmetros no editor modal
  function edit43(td) {
    var lc = td.getAttribute('data-a'),
      u = td.getAttribute('data-b'),
      k = lc + '|' + u,
      s = st43(lc, u);
    if (s === 'none') {
      if (isMan43(u)) delete E.a43[k];
      else E.a43[k] = 'add';
    } else if (s === 'miss') {
      delete E.a43[k];
    } else if (s === 'del') {
      delete E.a43[k];
    }
    saveE();
    render43();
    var p = prm43(lc, u),
      e = M43.exK[k];
    window.TB_ED.open({
      title: 'UTRANNFREQ · LTE ' + lc + ' → UARFCN ' + u + (e ? ' (existente → MOD)' : ' (ADD)'),
      note: e
        ? 'Atual: Prio ' + e.prio + ' · QQUALMIN ' + e.qqual + ' · QRXLEVMIN ' + e.qrx + ' · THRESHXLOW ' + e.thLow
        : 'Valores usados no ADD.',
      fields: [
        { k: 'prio', label: 'CELLRESELPRIORITY', min: 0, max: 7, val: p.prio },
        { k: 'qqual', label: 'QQUALMIN (dB)', min: -24, max: 0, val: p.qqual },
        { k: 'qrx', label: 'QRXLEVMIN (2dBm)', min: -60, max: -13, val: p.qrx },
        { k: 'thLow', label: 'THRESHXLOW (2dB)', min: 0, max: 31, val: p.thLow }
      ],
      onOk: function (v) {
        E.m43[k] = v;
        if (e && +e.prio === v.prio && +e.qqual === v.qqual && +e.qrx === v.qrx && +e.thLow === v.thLow) delete E.m43[k];
        saveE();
        render43();
        focusCell($('ir43Mx'), lc, u);
      },
      onReset: E.m43[k]
        ? function () {
            delete E.m43[k];
            saveE();
            render43();
          }
        : null
    });
  }

  /* ================= 4G → 5G (NRNFREQ) ================= */
  /* Lê "List Neighboring NR Frequency" (LST NRNFREQ) nos dois formatos do MAE: tabela (vários resultados) e
   "Chave = valor" (1 resultado; o Aggregation Attribute continua nas linhas seguintes com a chave vazia). */
  var EX45 = {
      conn: '7',
      minRx: '-60',
      thHigh: '2',
      thLow: '2',
      prio: '7',
      sub: '0DOT_4',
      aggr: 'ANR_INDICATION-1&SSB_INDEX_FROM_CELL_INDICATION-1&FREQ_MEAS_FLAG-1'
    },
    PK45 = ['conn', 'minRx', 'thHigh', 'thLow', 'prio', 'sub', 'aggr'];
  var NRF = {
    lc: 'Local cell ID',
    u: 'Downlink ARFCN',
    conn: 'Frequency Priority for Connected Mode',
    minRx: 'Minimum RX Level(2dBm)',
    thHigh: 'NR Frequency High Priority Reselection Thld(2dB)',
    thLow: 'NR Frequency Low Priority Reselection Thld(2dB)',
    prio: 'NR Frequency Reselection Priority',
    sub: 'NR Frequency Reselection Sub-Priority',
    aggr: 'Aggregation Attribute'
  };
  // switches ligados de um campo "A:On&B:Off" → lista
  function aggrOn(v) {
    var on = String(v || '')
      .split('&')
      .map(function (x) {
        var m = x.trim().match(/^([A-Z0-9_]+)\s*[:\-]\s*(On|1)$/i);
        return m ? m[1].toUpperCase() + '-1' : '';
      })
      .filter(Boolean);
    return on.length ? on.join('&') : '';
  }
  // lê LST NRNFREQ (relações 4G → 5G já configuradas)
  function parseNr(t) {
    var L = norm(t).split('\n'),
      out = [],
      seen = {};
    function stop(x) {
      return /^\(Number of results|^---\s+END|^To be continued|^%%|^RETCODE/i.test(x);
    }
    function push(r) {
      var o = {};
      Object.keys(NRF).forEach(function (k) {
        o[k] = String(r[NRF[k]] == null ? '' : r[NRF[k]]).trim();
      });
      if (!/^\d+$/.test(o.lc) || !/^\d+$/.test(o.u)) return;
      o.aggr = aggrOn(o.aggr) || EX45.aggr;
      var k = o.lc + '|' + o.u;
      if (seen[k]) return;
      seen[k] = 1;
      out.push(o);
    }
    for (var i = 0; i < L.length; i++) {
      if (L[i].trim() !== 'List Neighboring NR Frequency') continue;
      var j = i + 1;
      while (j < L.length && !/^-{3,}$/.test(L[j].trim())) j++;
      j++;
      while (j < L.length && !L[j].trim()) j++;
      if (j >= L.length) break;
      if (/\s=\s/.test(L[j])) {
        var cur = null,
          first = null,
          last = null;
        for (; j < L.length; j++) {
          var tt = L[j].trim();
          if (!tt) continue;
          if (stop(tt)) break;
          var m = L[j].match(/^\s*(.*?)\s*=\s*(.*)$/);
          if (!m) continue;
          var k = m[1].trim(),
            v = m[2].trim();
          if (!k) {
            if (cur && last) cur[last] += '&' + v;
            continue;
          }
          if (first === null) first = k;
          if (k === first) {
            if (cur) push(cur);
            cur = {};
          }
          cur[k] = v;
          last = k;
        }
        if (cur) push(cur);
      } else {
        var h = L[j].trim().split(/\s{2,}/);
        j++;
        for (; j < L.length; j++) {
          var t2 = L[j].trim();
          if (!t2) continue;
          if (stop(t2)) break;
          var c = t2.split(/\s{2,}/);
          if (c.length < h.length - 1) break;
          var r = {};
          h.forEach(function (x, n) {
            r[x] = c[n] == null ? '' : c[n];
          });
          push(r);
        }
      }
      i = j - 1;
    }
    return out;
  }
  var M45 = {};
  /* DLARFCN do NRNFREQ é sempre 634080 (regra da operação), seja qual for o ARFCN das células NR do site (ex.: 363333).
   Site com células NR (LST NRDUCELL) → coluna 634080 obrigatória (SITE); sem NR → entra pelo botão + 634080. */
  var NR_DLARFCN = '634080';
  // DL ARFCN 5G do site (sempre 634080 quando há NR)
  function nrSite() {
    return cells().some(function (c) {
      return c.tech === 'NR';
    })
      ? [NR_DLARFCN]
      : [];
  }
  // modelo do bloco 5 (4G → 5G): células LTE × DL ARFCN 5G
  function model45() {
    var cl = cells(),
      lte = cl
        .filter(function (c) {
          return c.tech === 'LTE';
        })
        .sort(function (a, b) {
          return num(a.localCellId, b.localCellId);
        });
    var site = nrSite(),
      raw = $('uniIn') ? $('uniIn').value : '',
      ex = parseNr(raw),
      exK = {};
    ex.forEach(function (r) {
      exK[r.lc + '|' + r.u] = r;
    });
    var lteIds = {};
    lte.forEach(function (c) {
      lteIds[c.localCellId] = 1;
    });
    var man = Object.keys(E.c45 || {}).filter(function (u) {
      return site.indexOf(u) < 0;
    });
    var cols = uniq(
      site
        .concat(
          ex
            .filter(function (r) {
              return lteIds[r.lc];
            })
            .map(function (r) {
              return r.u;
            })
        )
        .concat(man)
    ).sort(num);
    M45 = { lte: lte, site: site, ex: ex, exK: exK, cols: cols, man: man, has: /LST\s+NRNFREQ/i.test(raw) };
  }
  function isMan45(u) {
    return (M45.man || []).indexOf(String(u)) >= 0;
  }
  // estado de uma casa 4G → 5G
  function st45(lc, u) {
    var k = lc + '|' + u,
      a = E.a45[k];
    if (M45.exK[k]) return a === 'del' ? 'del' : 'keep';
    if (M45.site.indexOf(u) >= 0) return a === 'noadd' ? 'miss' : 'add';
    if (isMan45(u)) return a === 'noadd' ? 'none' : 'man';
    return a === 'add' ? 'man' : 'none';
  }
  // parâmetros herdados para um ADD 4G → 5G
  function base45(lc, u) {
    var ex = M45.ex,
      same = ex.filter(function (r) {
        return r.u === u;
      }),
      mine = ex.filter(function (r) {
        return r.lc === String(lc);
      });
    var kf = function (r) {
      return PK45.map(function (k) {
        return r[k];
      }).join();
    };
    return (same.length && mode(same, kf)) || (mine.length && mode(mine, kf)) || (ex.length && mode(ex, kf)) || EX45;
  }
  var ED45 = ['prio', 'conn', 'minRx', 'thHigh', 'thLow'];
  // parâmetros finais de uma relação 4G → 5G
  function prm45(lc, u) {
    var k = lc + '|' + u,
      b = M45.exK[k] || base45(lc, u),
      m = E.m45[k] || {},
      r = {};
    PK45.forEach(function (x) {
      r[x] = b[x];
    });
    ED45.forEach(function (x) {
      if (m[x] != null) r[x] = String(m[x]);
    });
    return r;
  }
  // MOD necessário numa relação 4G → 5G existente ou null
  function mod45(lc, u) {
    var k = lc + '|' + u,
      e = M45.exK[k];
    if (!e || !E.m45[k]) return null;
    var p = prm45(lc, u);
    return ED45.some(function (x) {
      return p[x] !== e[x];
    })
      ? p
      : null;
  }
  // desenha a matriz 4G → 5G e gera o script (RMV/ADD/MOD NRNFREQ)
  function render45() {
    model45();
    var L = M45.lte,
      C = M45.cols,
      info = [];
    if (!L.length) info.push('Sem células LTE carregadas.');
    if (!M45.site.length)
      info.push('Sem células NR no site (LST NRDUCELL)' + (M45.man.length ? '.' : ' — adicione os DL ARFCN NR vizinhos abaixo.'));
    if (!M45.has) info.push('⚠ LST NRNFREQ:; não encontrado na rodada 1 — tudo tratado como ausente.');
    $('ir45Info').textContent = info.join(' ') + (M45.ex.length ? ' Existentes lidos: ' + M45.ex.length + '.' : '');
    if (!L.length || !C.length) {
      $('ir45Mx').innerHTML = '';
      $('ir45Out').value = '// Nada a gerar.';
      $('ir45Stat').textContent = '';
      return;
    }
    var sb = '<button type="button" class="ghost" style="padding:1px 5px;font-size:11px" ';
    var h =
      '<thead><tr><th class="rh">Célula LTE</th><th>DL EARFCN</th>' +
      C.map(function (u) {
        var s = M45.site.indexOf(u) >= 0,
          mn = !s && isMan45(u);
        return (
          '<th><div class="mono u-fs-13 u-fw-700">' +
          u +
          '</div>' +
          (s ? '<span class="tag t-site">SITE</span>' : mn ? '<span class="tag t-ext">MAN</span>' : '<span class="tag t-ext">EXT</span>') +
          (mn
            ? '<div class="u-mt-3 u-ws-nowrap">' +
              sb +
              'data-all45="' +
              u +
              '" title="ADD em todas as células LTE">todas</button> ' +
              sb +
              'data-none45="' +
              u +
              '" title="Nenhum ADD nesta coluna">nenhuma</button> ' +
              sb +
              'data-rm45="' +
              u +
              '" title="Tirar a coluna">✕</button></div>'
            : '') +
          '</th>'
        );
      }).join('') +
      '</tr></thead><tbody>';
    var R = [],
      M = [],
      A = [];
    L.forEach(function (c) {
      var lc = String(c.localCellId);
      h += '<tr><th class="rh">' + esc(lc) + ' · ' + esc(c.cellName) + '</th><td class="mono">' + esc(c.dlArfcn) + '</td>';
      C.forEach(function (u) {
        var s = st45(lc, u),
          p = prm45(lc, u),
          e = M45.exK[lc + '|' + u],
          mm = s === 'keep' && mod45(lc, u),
          t,
          cls = 'x ' + s + (mm ? ' modc' : '');
        var tt =
          'Cell ' +
          lc +
          ' → NR ' +
          u +
          '\nPrio ' +
          p.prio +
          ' · Conn ' +
          p.conn +
          ' · MINRXLEVEL ' +
          p.minRx +
          ' · High/Low ' +
          p.thHigh +
          '/' +
          p.thLow +
          ' · Sub ' +
          p.sub +
          (e && mm ? '\n(original: Prio ' + e.prio + ' · Conn ' + e.conn + ' · ' + e.minRx + ' · ' + e.thHigh + '/' + e.thLow + ')' : '') +
          '\nDuplo clique: editar';
        if (s === 'keep' || s === 'del') t = p.prio + '<small>' + (mm ? 'MOD' : p.minRx + '/' + p.thLow) + '</small>';
        else if (s === 'add' || s === 'man') t = 'P' + p.prio + '<small>ADD</small>';
        else if (s === 'miss') t = 'falta';
        else t = '+';
        h += '<td class="' + cls + '" tabindex="0" data-a="' + lc + '" data-b="' + u + '" title="' + esc(tt) + '">' + t + '</td>';
        if (s === 'del') R.push('RMV NRNFREQ:LOCALCELLID=' + lc + ',DLARFCN=' + u + ';');
        if (mm)
          M.push(
            'MOD NRNFREQ:LOCALCELLID=' +
              lc +
              ',DLARFCN=' +
              u +
              ',CONNFREQPRIORITY=' +
              mm.conn +
              ',MINRXLEVEL=' +
              mm.minRx +
              ',NRFREQHIGHPRIRESELTHLD=' +
              mm.thHigh +
              ',NRFREQLOWPRIRESELTHLD=' +
              mm.thLow +
              ',NRFREQRESELPRIORITY=' +
              mm.prio +
              ';'
          );
        if (s === 'add' || s === 'man')
          A.push(
            'ADD NRNFREQ:LOCALCELLID=' +
              lc +
              ',DLARFCN=' +
              u +
              ',ULARFCNCONFIGIND=NOT_CFG,CONNFREQPRIORITY=' +
              p.conn +
              ',MINRXLEVEL=' +
              p.minRx +
              ',NRFREQHIGHPRIRESELTHLD=' +
              p.thHigh +
              ',NRFREQLOWPRIRESELTHLD=' +
              p.thLow +
              ',NRFREQRESELPRIORITY=' +
              p.prio +
              ',AGGREGATIONATTRIBUTE=' +
              p.aggr +
              ',NRFREQRESELSUBPRIORITY=' +
              p.sub +
              ';'
          );
      });
      h += '</tr>';
    });
    $('ir45Mx').innerHTML = h + '</tbody>';
    var o = ['// ' + siteName() + ' — 4G→5G NRNFREQ (BTS)'];
    if (R.length) {
      o.push('', '// ----- RMV -----');
      o = o.concat(R);
    }
    if (M.length) {
      o.push('', '// ----- MOD -----');
      o = o.concat(M);
    }
    if (A.length) {
      o.push('', '// ----- ADD -----');
      o = o.concat(A);
    }
    if (R.length + M.length + A.length) o.push('', 'LST NRNFREQ:;');
    else o.push('// Nada a alterar.');
    $('ir45Out').value = o.join('\n');
    $('ir45Stat').textContent = R.length + ' RMV · ' + M.length + ' MOD · ' + A.length + ' ADD';
  }
  // clique numa casa 4G → 5G
  function tog45(td) {
    var lc = td.getAttribute('data-a'),
      u = td.getAttribute('data-b'),
      k = lc + '|' + u,
      s = st45(lc, u),
      mc = isMan45(u);
    if (s === 'keep') E.a45[k] = 'del';
    else if (s === 'del') delete E.a45[k];
    else if (s === 'add') E.a45[k] = 'noadd';
    else if (s === 'miss') delete E.a45[k];
    else if (s === 'man') {
      if (mc) E.a45[k] = 'noadd';
      else delete E.a45[k];
    } else {
      if (mc) delete E.a45[k];
      else E.a45[k] = 'add';
    }
    saveE();
    render45();
    focusCell($('ir45Mx'), lc, u);
  }
  // duplo clique numa casa 4G → 5G: edita os parâmetros
  function edit45(td) {
    var lc = td.getAttribute('data-a'),
      u = td.getAttribute('data-b'),
      k = lc + '|' + u,
      s = st45(lc, u);
    if (s === 'none') {
      if (isMan45(u)) delete E.a45[k];
      else E.a45[k] = 'add';
    } else if (s === 'miss' || s === 'del') {
      delete E.a45[k];
    }
    saveE();
    render45();
    var p = prm45(lc, u),
      e = M45.exK[k];
    window.TB_ED.open({
      title: 'NRNFREQ · LTE ' + lc + ' → NR ' + u + (e ? ' (existente → MOD)' : ' (ADD)'),
      note: e
        ? 'Atual: Prio ' + e.prio + ' · Conn ' + e.conn + ' · MINRXLEVEL ' + e.minRx + ' · High/Low ' + e.thHigh + '/' + e.thLow
        : 'Valores usados no ADD.',
      fields: [
        { k: 'prio', label: 'NRFREQRESELPRIORITY', min: 0, max: 7, val: p.prio },
        { k: 'conn', label: 'CONNFREQPRIORITY', min: 1, max: 8, val: p.conn },
        { k: 'minRx', label: 'MINRXLEVEL (2dBm)', min: -70, max: -22, val: p.minRx },
        { k: 'thHigh', label: 'NRFREQHIGHPRIRESELTHLD (2dB)', min: 0, max: 31, val: p.thHigh },
        { k: 'thLow', label: 'NRFREQLOWPRIRESELTHLD (2dB)', min: 0, max: 31, val: p.thLow }
      ],
      onOk: function (v) {
        E.m45[k] = v;
        if (
          e &&
          ED45.every(function (x) {
            return +e[x] === +v[x];
          })
        )
          delete E.m45[k];
        saveE();
        render45();
        focusCell($('ir45Mx'), lc, u);
      },
      onReset: E.m45[k]
        ? function () {
            delete E.m45[k];
            saveE();
            render45();
          }
        : null
    });
  }

  /* ================= RNC ================= */
  var EX34 = {
    nprio: '7',
    thHigh: '3',
    thLow: '2',
    qrx: '-61',
    edet: 'TRUE',
    supcn: 'FALSE',
    rsrqsw: 'FALSE',
    eqqsw: 'FALSE',
    nprioc: '0',
    rxoff: '40',
    qoff: '20',
    rxstep: '10',
    qstep: '5',
    policy: 'Both',
    slave: 'D0',
    fach: 'FALSE'
  };
  var EXIA = {
    cio: '0',
    f1a: 'AFFECT',
    f1b: 'AFFECT',
    sib11: 'TRUE',
    i1: '0',
    i2: '0',
    sib12: 'FALSE',
    c1: '',
    c2: '',
    tpen: 'D0',
    npf: 'FALSE',
    np: '',
    dyn: 'FALSE',
    cont: 'BLACKLIST_FLAG-0&ANR_WHITELIST_FLAG-0'
  };
  var EXIE = {
    cio: '0',
    sib11: 'TRUE',
    i1: '0',
    i2: '0',
    sib12: 'FALSE',
    c1: '',
    c2: '',
    tpen: 'D0',
    hocov: '2',
    blind: 'FALSE',
    bq: '',
    npf: 'FALSE',
    np: '',
    drd: '-18',
    mbdr: 'FALSE',
    mbdrp: '0',
    drdldr: 'TRUE',
    qreq: 'FALSE',
    qq: '',
    qr: '',
    adj: '20',
    clb: 'FALSE',
    clbp: '',
    ulcov: '15',
    dyn: 'FALSE',
    cont: 'CO_COVERAGE_FLAG-0&BLACKLIST_FLAG-0&ANR_WHITELIST_FLAG-0'
  };
  function nul(v) {
    return v == null || v === '' || /^<?NULL>?$/i.test(v);
  }
  // lê o retorno da RNC: LST NODE, UCELLNFREQPRIOINFO, UINTRAFREQNCELL e UINTERFREQNCELL
  function parseRnc(t) {
    var R = { node: '', prio: {}, intra: {}, inter: {}, q: { prio: {}, intra: {}, inter: {} } };
    sections(t, function (sec, l, arg) {
      var m = arg.match(/CELLID\s*=\s*(\d+)/i);
      if (m) {
        var kk = { UCELLNFREQPRIOINFO: 'prio', UINTRAFREQNCELL: 'intra', UINTERFREQNCELL: 'inter' }[sec];
        if (kk) R.q[kk][m[1]] = 1;
      }
      if (!/^\s*\d/.test(l)) return;
      var k = tok(l);
      if (sec === 'NODE') {
        if (k.length <= 2 && !R.node) R.node = k[0];
        return;
      }
      if (sec === 'UCELLNFREQPRIOINFO' && k.length >= 41) {
        var r = {
          cell: k[0],
          earfcn: k[2],
          nprio: k[3],
          thHigh: k[4],
          thLow: k[5],
          mbw: k[6],
          qrx: k[7],
          edet: k[8],
          supcn: k[9],
          rsrqsw: k[28],
          eqqsw: k[31],
          nprioc: k[33],
          rxoff: k[34],
          qoff: k[35],
          rxstep: k[36],
          qstep: k[37],
          policy: k[38],
          slave: k[39],
          fach: k[40]
        };
        R.q.prio[r.cell] = 1;
        (R.prio[r.cell] = R.prio[r.cell] || []).push(r);
        return;
      }
      if (sec === 'UINTRAFREQNCELL' && k.length >= 23) {
        var a = {
          rnc: k[0],
          cell: k[1],
          nrnc: k[3],
          ncell: k[4],
          nname: k[5],
          cio: k[6],
          f1a: k[7],
          f1b: k[8],
          sib11: snd(k[9]),
          i1: k[10],
          i2: k[11],
          sib12: snd(k[12]),
          c1: k[13],
          c2: k[14],
          tpen: k[15],
          npf: k[18],
          np: k[19],
          dyn: k[21],
          cont: cont(k[22])
        };
        R.q.intra[a.cell] = 1;
        (R.intra[a.cell] = R.intra[a.cell] || []).push(a);
        if (!R.node) R.node = a.rnc;
        return;
      }
      if (sec === 'UINTERFREQNCELL' && k.length >= 35) {
        var e = {
          rnc: k[0],
          cell: k[1],
          nrnc: k[3],
          ncell: k[4],
          nname: k[5],
          cio: k[6],
          sib11: snd(k[7]),
          i1: k[8],
          i2: k[9],
          sib12: snd(k[10]),
          c1: k[11],
          c2: k[12],
          tpen: k[13],
          hocov: k[16],
          blind: k[17],
          bq: k[18],
          npf: k[19],
          np: k[20],
          drd: k[21],
          mbdr: snd(k[22]),
          mbdrp: k[23],
          drdldr: snd(k[24]),
          qreq: /NOTCFGQ/.test(k[25]) ? 'FALSE' : 'TRUE',
          qq: k[26],
          qr: k[27],
          adj: k[28],
          clb: k[29],
          clbp: k[30],
          ulcov: k[32],
          dyn: k[33],
          cont: cont(k[34])
        };
        R.q.inter[e.cell] = 1;
        (R.inter[e.cell] = R.inter[e.cell] || []).push(e);
        if (!R.node) R.node = e.rnc;
      }
    });
    return R;
  }
  // comando ADD UINTRAFREQNCELL (vizinha 3G mesma frequência)
  function cIntra(rnc, cell, nrnc, ncell, p) {
    var s =
      'ADD UINTRAFREQNCELL:RNCID=' +
      rnc +
      ',CELLID=' +
      cell +
      ',NCELLRNCID=' +
      nrnc +
      ',NCELLID=' +
      ncell +
      ',CIOOFFSET=' +
      p.cio +
      ',CELLSFORBIDDEN1A=' +
      p.f1a +
      ',CELLSFORBIDDEN1B=' +
      p.f1b +
      ',SIB11IND=' +
      p.sib11;
    if (p.sib11 === 'TRUE') s += ',IDLEQOFFSET1SN=' + p.i1 + ',IDLEQOFFSET2SN=' + p.i2;
    s += ',SIB12IND=' + p.sib12;
    if (p.sib12 === 'TRUE' && !nul(p.c1)) s += ',CONNQOFFSET1=' + p.c1 + ',CONNQOFFSET2=' + p.c2;
    s +=
      ',TPENALTYHCSRESELECT=' +
      p.tpen +
      ',NPRIOFLAG=' +
      p.npf +
      (p.npf === 'TRUE' && !nul(p.np) ? ',NPRIO=' + p.np : '') +
      ',UINTRANCELLSRC=USER,DYNCELLSHUTDOWNFLAG=' +
      p.dyn +
      ',NCELLCAPCONTAINER=' +
      p.cont +
      ';';
    return s;
  }
  // comando ADD UINTERFREQNCELL (vizinha 3G outra frequência)
  function cInter(rnc, cell, nrnc, ncell, p) {
    var s =
      'ADD UINTERFREQNCELL:RNCID=' +
      rnc +
      ',CELLID=' +
      cell +
      ',NCELLRNCID=' +
      nrnc +
      ',NCELLID=' +
      ncell +
      ',CIOOFFSET=' +
      p.cio +
      ',SIB11IND=' +
      p.sib11;
    if (p.sib11 === 'TRUE') s += ',IDLEQOFFSET1SN=' + p.i1 + ',IDLEQOFFSET2SN=' + p.i2;
    s += ',SIB12IND=' + p.sib12;
    if (p.sib12 === 'TRUE' && !nul(p.c1)) s += ',CONNQOFFSET1=' + p.c1 + ',CONNQOFFSET2=' + p.c2;
    s +=
      ',TPENALTYHCSRESELECT=' +
      p.tpen +
      ',HOCOVPRIO=' +
      p.hocov +
      ',BLINDHOFLAG=' +
      p.blind +
      (p.blind === 'TRUE' && !nul(p.bq) ? ',BLINDHOQUALITYCONDITION=' + p.bq : '') +
      ',NPRIOFLAG=' +
      p.npf +
      (p.npf === 'TRUE' && !nul(p.np) ? ',NPRIO=' + p.np : '') +
      ',DRDECN0THRESHHOLD=' +
      p.drd +
      ',MBDRFLAG=' +
      p.mbdr +
      ',MBDRPRIO=' +
      p.mbdrp +
      ',DRDORLDRFLAG=' +
      p.drdldr +
      ',INTERNCELLQUALREQFLAG=' +
      p.qreq;
    if (p.qreq === 'TRUE' && !nul(p.qq)) s += ',QQUALMIN=' + p.qq + ',QRXLEVMIN=' + p.qr;
    s +=
      ',INTERFREQADJSQHCS=' +
      p.adj +
      ',CLBFLAG=' +
      p.clb +
      (p.clb === 'TRUE' && !nul(p.clbp) ? ',CLBPRIO=' + p.clbp : '') +
      ',UINTERNCELLSRC=USER,DRDTARGETULCOVERLIMITTHD=' +
      p.ulcov +
      ',DYNCELLSHUTDOWNFLAG=' +
      p.dyn +
      ',NCELLCAPCONTAINER=' +
      p.cont +
      ';';
    return s;
  }
  var IA_K = ['cio', 'f1a', 'f1b', 'sib11', 'i1', 'i2', 'sib12', 'c1', 'c2', 'tpen', 'npf', 'np', 'dyn', 'cont'],
    IE_K = [
      'cio',
      'sib11',
      'i1',
      'i2',
      'sib12',
      'c1',
      'c2',
      'tpen',
      'hocov',
      'blind',
      'bq',
      'npf',
      'np',
      'drd',
      'mbdr',
      'mbdrp',
      'drdldr',
      'qreq',
      'qq',
      'qr',
      'adj',
      'clb',
      'clbp',
      'ulcov',
      'dyn',
      'cont'
    ],
    P_K = [
      'nprio',
      'thHigh',
      'thLow',
      'qrx',
      'edet',
      'supcn',
      'rsrqsw',
      'eqqsw',
      'nprioc',
      'rxoff',
      'qoff',
      'rxstep',
      'qstep',
      'policy',
      'slave',
      'fach'
    ];
  // padrão mais comum dos parâmetros nas linhas (para replicar)
  function pat(rows, keys) {
    return rows.length
      ? mode(rows, function (r) {
          return keys
            .map(function (k) {
              return r[k];
            })
            .join('|');
        })
      : null;
  }
  // células 3G do site em ordem
  function umts() {
    return cells()
      .filter(function (c) {
        return c.tech === 'UMTS';
      })
      .sort(function (a, b) {
        return num(a.localCellId, b.localCellId);
      });
  }
  // comandos de consulta na RNC (bloco 8.1)
  function buildQuery() {
    var u = umts(),
      q = ['LST NODE:;'];
    u.forEach(function (c) {
      q.push('LST UCELLNFREQPRIOINFO:CELLID=' + c.localCellId + ',LSTFORMAT=HORIZONTAL;');
    });
    u.forEach(function (c) {
      q.push('LST UINTRAFREQNCELL:CELLID=' + c.localCellId + ';');
      q.push('LST UINTERFREQNCELL:CELLID=' + c.localCellId + ';');
    });
    $('irQ').value = u.length ? q.join('\n') : '// Sem células 3G carregadas (LST ULOCELL / DSP ULOCELL na rodada 1).';
    $('irQStat').textContent = u.length ? u.length + ' células 3G' : '';
  }

  /* ---- modelo 3G→4G com limite de 8 ---- */
  var M34 = null;
  // modelo 3G → 4G na RNC: célula 3G × EARFCN do site (máx. 8 por célula)
  function model34(u, R) {
    var lte = cells().filter(function (c) {
        return c.tech === 'LTE';
      }),
      site = {},
      ear = {};
    lte.forEach(function (c) {
      if (c.dlArfcn) {
        site[c.dlArfcn] = 1;
        if (!ear[c.dlArfcn]) ear[c.dlArfcn] = { mbw: bw2mbw(c.dlBandwidth), site: true };
      }
    });
    var allP = [];
    Object.keys(R.prio).forEach(function (k) {
      allP = allP.concat(R.prio[k]);
    });
    var pop = {};
    allP.forEach(function (r) {
      pop[r.earfcn] = (pop[r.earfcn] || 0) + 1;
      if (!ear[r.earfcn]) ear[r.earfcn] = { mbw: r.mbw, site: false };
      else if (!ear[r.earfcn].mbw) ear[r.earfcn].mbw = r.mbw;
    });
    // EARFCN manuais (8.3 · + Coluna): entram como frequência de adjacência obrigatória (ADD em todas as células 3G)
    Object.keys(E.c34 || {}).forEach(function (e) {
      if (!ear[e]) ear[e] = { mbw: E.c34[e] || '', site: false };
      else if (E.c34[e]) ear[e].mbw = E.c34[e];
      ear[e].man = true;
      site[e] = 1;
    });
    var cols = Object.keys(ear).sort(num),
      auto = {};
    u.forEach(function (c) {
      var id = String(c.localCellId),
        ex = {};
      (R.prio[id] || []).forEach(function (r) {
        ex[r.earfcn] = r;
      });
      var keep = Object.keys(ex),
        mand = cols.filter(function (e) {
          return site[e] && !ex[e];
        }),
        n = keep.length + mand.length,
        a = {};
      // externas existentes: sai primeiro a menos usada, depois maior EARFCN
      var extEx = keep
        .filter(function (e) {
          return !site[e];
        })
        .sort(function (x, y) {
          return pop[x] - pop[y] || num(y, x);
        });
      while (n > MAX34 && extEx.length) {
        a[extEx.shift()] = 'del';
        n--;
      }
      // vaga livre: externas declaradas em outras células (mais usadas primeiro)
      var extAdd = cols
        .filter(function (e) {
          return !site[e] && !ex[e];
        })
        .sort(function (x, y) {
          return pop[y] - pop[x] || num(x, y);
        });
      while (n < MAX34 && extAdd.length) {
        a[extAdd.shift()] = 'add';
        n++;
      }
      auto[id] = a;
    });
    M34 = { cols: cols, ear: ear, site: site, allP: allP, auto: auto, R: R, u: u };
  }
  // estado de uma casa 3G → 4G
  function st34(id, e) {
    var R = M34.R,
      ex = (R.prio[id] || []).some(function (r) {
        return r.earfcn === e;
      }),
      k = id + '|' + e,
      usr = E.a34[k],
      au = (M34.auto[id] || {})[e],
      v = usr || au;
    var r;
    if (ex) r = v === 'del' ? 'del' : 'keep';
    else if (M34.site[e]) r = v === 'none' ? 'miss' : 'add';
    else r = v === 'add' ? 'man' : 'none';
    return { s: r, auto: !usr && !!au, ex: ex };
  }
  // clique numa casa 3G → 4G (Shift = todas as células da mesma frequência)
  function tog34(td, shift) {
    var id = td.getAttribute('data-a'),
      e = td.getAttribute('data-b'),
      x = st34(id, e).s;
    var want = x === 'keep' ? 'del' : x === 'del' ? 'keep' : x === 'add' || x === 'man' ? 'none' : 'add';
    var tg = [id];
    if (shift) {
      var c = M34.u.filter(function (c) {
        return String(c.localCellId) === id;
      })[0];
      if (c)
        tg = M34.u
          .filter(function (z) {
            return String(z.dlArfcn) === String(c.dlArfcn);
          })
          .map(function (z) {
            return String(z.localCellId);
          });
    }
    tg.forEach(function (t) {
      E.a34[t + '|' + e] = want;
    });
    saveE();
    buildRnc();
    focusCell($('ir34Mx'), id, e);
  }
  // parâmetros para um ADD UCELLNFREQPRIOINFO (da célula ou de outra com a mesma EARFCN)
  function prm34(id, e) {
    var R = M34.R,
      mine = R.prio[id] || [],
      same = M34.allP.filter(function (r) {
        return r.earfcn === e;
      });
    return pat(mine, P_K) || pat(same, P_K) || pat(M34.allP, P_K) || EX34;
  }

  // bloco 8: processa o retorno da RNC e gera os scripts 3G → 4G e 3G ↔ 3G (célula de referência por UARFCN)
  function buildRnc() {
    var u = umts(),
      txt = $('irIn').value,
      warn = [],
      o34r = [],
      o34a = [],
      o33 = [];
    if (!u.length || !txt.trim()) {
      $('irOut').value = u.length ? '// Cole o retorno da RNC (8.2) e clique em Processar.' : '';
      ['irSum', 'ir34Mx', 'irWarn'].forEach(function (i) {
        $(i).innerHTML = '';
      });
      $('irStat').textContent = '';
      $('ir34Stat').textContent = '';
      $('irRncId').textContent = '';
      return;
    }
    var R = parseRnc(txt),
      rnc = R.node;
    if (!rnc) warn.push('RNC ID não identificado — rode LST NODE:;');
    $('irRncId').textContent = rnc ? '(RNC ID ' + rnc + ')' : '';
    var ids = u.map(function (c) {
      return String(c.localCellId);
    });
    u.forEach(function (c) {
      var id = String(c.localCellId),
        f = [];
      if (!R.q.prio[id]) f.push('UCELLNFREQPRIOINFO');
      if (!R.q.intra[id]) f.push('UINTRAFREQNCELL');
      if (!R.q.inter[id]) f.push('UINTERFREQNCELL');
      if (f.length) warn.push('Célula ' + id + ': sem retorno de ' + f.join(', ') + ' — tratada como vazia.');
    });
    /* --- 3G→4G matriz --- */
    model34(u, R);
    var C = M34.cols,
      nOver = 0;
    C.forEach(function (e) {
      if (!M34.ear[e].mbw) warn.push('EARFCN ' + e + ': EMEASBW não determinado — ajuste manual.');
    });
    var h =
      '<thead><tr><th class="rh">Célula 3G</th><th>UARFCN</th>' +
      C.map(function (e) {
        var s = M34.site[e];
        return (
          '<th><div class="mono u-fs-13 u-fw-700">' +
          e +
          '</div><div class="mute u-fs-10">' +
          esc(M34.ear[e].mbw || '?') +
          '</div>' +
          (M34.ear[e].man
            ? '<span class="tag t-site" title="Adicionada à mão (+ Coluna)">MANUAL</span>'
            : s
              ? '<span class="tag t-site">SITE</span>'
              : '<span class="tag t-ext">EXT</span>') +
          '<div class="u-mt-3 u-ws-nowrap"><button type="button" class="ghost" style="padding:1px 5px;font-size:11px" data-all34="' +
          e +
          '" title="ADD/manter em todas as células 3G">todas</button> <button type="button" class="ghost" style="padding:1px 5px;font-size:11px" data-none34="' +
          e +
          '" title="Nenhuma célula (RMV nas existentes)">nenhuma</button>' +
          (M34.ear[e].man
            ? ' <button type="button" class="ghost" style="padding:1px 5px;font-size:11px" data-rm34="' +
              e +
              '" title="Tirar a coluna manual">×</button>'
            : '') +
          '</div></th>'
        );
      }).join('') +
      '<th>Atual → Final</th></tr></thead><tbody>';
    u.forEach(function (c) {
      var id = String(c.localCellId),
        cur = 0,
        fin = 0,
        rr = [],
        aa = [];
      h += '<tr><th class="rh">' + esc(id) + ' · ' + esc(c.cellName) + '</th><td class="mono">' + esc(c.dlArfcn) + '</td>';
      C.forEach(function (e) {
        var x = st34(id, e),
          s = x.s,
          t;
        if (x.ex) cur++;
        if (s === 'keep' || s === 'add' || s === 'man') fin++;
        t = s === 'keep' ? '✓' : s === 'del' ? 'RMV' : s === 'add' || s === 'man' ? 'ADD' : s === 'miss' ? 'falta' : '+';
        var ex = (M34.R.prio[id] || []).filter(function (r) {
          return r.earfcn === e;
        })[0];
        var tt =
          'Cell ' +
          id +
          ' → EARFCN ' +
          e +
          ' · EMEASBW ' +
          (M34.ear[e].mbw || '?') +
          (ex ? ' · existente (Prio ' + ex.nprio + ')' : '') +
          (x.auto ? '\nDefinido automaticamente (limite 8)' : '');
        h +=
          '<td class="x ' +
          s +
          '" tabindex="0" data-a="' +
          id +
          '" data-b="' +
          e +
          '" title="' +
          esc(tt) +
          '">' +
          t +
          (x.auto ? '<span class="au">auto</span>' : '') +
          '</td>';
        if (s === 'del') rr.push('RMV UCELLNFREQPRIOINFO:CELLID=' + id + ',EARFCN=' + e + ';');
        if (s === 'add' || s === 'man') {
          var p = prm34(id, e);
          aa.push(
            'ADD UCELLNFREQPRIOINFO:CELLID=' +
              id +
              ',EARFCN=' +
              e +
              ',NPRIORITY=' +
              p.nprio +
              ',THDTOHIGH=' +
              p.thHigh +
              ',THDTOLOW=' +
              p.thLow +
              ',EMEASBW=' +
              M34.ear[e].mbw +
              ',EQRXLEVMIN=' +
              p.qrx +
              ',EDETECTIND=' +
              p.edet +
              ',SUPCNOPGRPINDEX=' +
              p.supcn +
              ',BLACKLSTCELLNUMBER=D0,RSRQSWITCH=' +
              p.rsrqsw +
              ',EQQUALMINSWITCH=' +
              p.eqqsw +
              ',NPRIORITYCONNECT=' +
              p.nprioc +
              ',EQRXLEVMINOFFSET=' +
              p.rxoff +
              ',EQQUALMINOFFSET=' +
              p.qoff +
              ',EQRXLEVMINSTEP=' +
              p.rxstep +
              ',EQQUALMINSTEP=' +
              p.qstep +
              ',FREQUSEPOLICYIND=' +
              p.policy +
              ',SLAVEBANDINDICATOR=' +
              p.slave +
              ',FACHRSRPBASEDRESELSWITCH=' +
              p.fach +
              ';'
          );
        }
      });
      var ov = fin > MAX34;
      if (ov) {
        nOver++;
        warn.push('Célula ' + id + ': final ' + fin + ' > ' + MAX34 + ' EARFCN — marque RMV/remova ADD na matriz 8.3 (o ADD vai falhar).');
      }
      h += '<td class="ir-cnt' + (ov ? ' over' : '') + '">' + cur + ' → ' + fin + '/' + MAX34 + '</td></tr>';
      if (rr.length || aa.length) {
        o34r.push('// Cell ' + id + ' - ' + (c.cellName || ''));
        o34r = o34r.concat(rr);
        o34a = o34a.concat(aa);
      }
    });
    $('ir34Mx').innerHTML = h + '</tbody>';
    $('ir34Stat').textContent = nOver ? nOver + ' célula(s) acima do limite' : 'Todas as células dentro do limite de ' + MAX34 + '.';
    /* --- 3G↔3G --- */
    var freqs = uniq(
        u.map(function (c) {
          return c.dlArfcn;
        })
      ),
      ref = {};
    freqs.forEach(function (f) {
      var x = u.filter(function (c) {
        return String(c.dlArfcn) === f;
      });
      ref[f] = String(x[0].localCellId);
    });
    var allIA = [],
      allIE = [];
    ids.forEach(function (i) {
      allIA = allIA.concat(R.intra[i] || []);
      allIE = allIE.concat(R.inter[i] || []);
    });
    var coIA = allIA.filter(function (r) {
        return ids.indexOf(r.ncell) >= 0;
      }),
      coIE = allIE.filter(function (r) {
        return ids.indexOf(r.ncell) >= 0;
      });
    var gIA = pat(coIA, IA_K) || pat(allIA, IA_K) || EXIA,
      gIE = pat(coIE, IE_K) || pat(allIE, IE_K) || EXIE;
    var sum =
      '<tr><th>Cell ID</th><th>Nome</th><th>UARFCN</th><th>Ref.</th><th>INTRA exist.</th><th>INTRA ADD</th><th>INTER exist.</th><th>INTER ADD</th></tr>';
    u.forEach(function (c) {
      var id = String(c.localCellId),
        f = String(c.dlArfcn),
        isRef = ref[f] === id,
        rid = ref[f];
      var exA = {};
      (R.intra[id] || []).forEach(function (r) {
        exA[r.nrnc + '-' + r.ncell] = 1;
      });
      (R.inter[id] || []).forEach(function (r) {
        exA[r.nrnc + '-' + r.ncell] = 1;
      });
      var nIA = 0,
        nIE = 0,
        done = {};
      u.forEach(function (n) {
        var nid = String(n.localCellId);
        if (nid === id || !rnc) return;
        var k = rnc + '-' + nid;
        done[k] = 1;
        if (exA[k]) return;
        if (String(n.dlArfcn) === f) {
          o33.push(cIntra(rnc, id, rnc, nid, gIA));
          nIA++;
        } else {
          o33.push(cInter(rnc, id, rnc, nid, gIE));
          nIE++;
        }
      });
      if (!isRef && rnc) {
        (R.intra[rid] || []).forEach(function (r) {
          var k = r.nrnc + '-' + r.ncell;
          if (done[k] || exA[k] || r.ncell === id) return;
          done[k] = 1;
          o33.push(cIntra(rnc, id, r.nrnc, r.ncell, r));
          nIA++;
        });
        (R.inter[rid] || []).forEach(function (r) {
          var k = r.nrnc + '-' + r.ncell;
          if (done[k] || exA[k] || r.ncell === id) return;
          done[k] = 1;
          o33.push(cInter(rnc, id, r.nrnc, r.ncell, r));
          nIE++;
        });
      }
      function td(n, cls) {
        return '<td' + (n && cls ? ' class="' + cls + '"' : '') + '>' + n + '</td>';
      }
      sum +=
        '<tr><td>' +
        esc(id) +
        '</td><td>' +
        esc(c.cellName) +
        '</td><td>' +
        esc(f) +
        '</td><td>' +
        (isRef ? '★' : '← ' + esc(rid)) +
        '</td>' +
        td((R.intra[id] || []).length, 'ir-k') +
        td(nIA, 'ir-a') +
        td((R.inter[id] || []).length, 'ir-k') +
        td(nIE, 'ir-a') +
        '</tr>';
    });
    $('irSum').innerHTML = sum;
    $('irWarn').innerHTML = warn
      .map(function (w) {
        return '<div class="ir-w">' + esc(w) + '</div>';
      })
      .join('');
    var sel = $('irSel').value,
      out = ['// ' + siteName() + ' — SCRIPT RNC ' + (rnc || '?') + ' — NÃO EXECUTAR NA BTS'],
      nR = o34r.filter(function (l) {
        return /^RMV/.test(l);
      }).length;
    if (sel !== '33') {
      out.push('', '// ===== 3G → 4G : UCELLNFREQPRIOINFO =====', '// --- RMV primeiro (libera espaço, máx. ' + MAX34 + ' por célula) ---');
      out = out.concat(
        nR
          ? o34r.filter(function (l) {
              return /^RMV/.test(l);
            })
          : ['// nenhum RMV']
      );
      out.push('', '// --- ADD ---');
      out = out.concat(o34a.length ? o34a : ['// nada a criar']);
    }
    if (sel !== '34') {
      out.push('', '// ===== 3G ↔ 3G : UINTRAFREQNCELL / UINTERFREQNCELL (' + o33.length + ') =====');
      out = out.concat(o33.length ? o33 : ['// nada a criar']);
    }
    $('irOut').value = out.join('\n');
    $('irStat').textContent = nR + ' RMV · ' + o34a.length + ' ADD NFREQPRIO · ' + o33.length + ' NCELL';
  }
  // copia o texto de uma caixa e mostra "Copiado ✓"
  function copy(id, st) {
    var t = $(id).value;
    var ok = function () {
      if (st) $(st).textContent = 'Copiado ✓';
    };
    function fb() {
      $(id).select();
      document.execCommand('copy');
      ok();
    }
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t).then(ok, fb);
    else fb();
  }
  // baixa o texto de uma caixa como .txt
  function dl(id, name) {
    var b = new Blob([$(id).value.replace(/\n/g, '\r\n')], { type: 'text/plain' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  }
  // carrega as edições e o retorno da RNC salvos deste site
  function loadSaved() {
    var s = siteName();
    loadE();
    try {
      showRncNe();
    } catch (e) {}
    if (!s) return;
    try {
      $('irIn').value = localStorage.getItem(LS + s) || '';
    } catch (e) {}
  }
  /* ================= 5G → 4G (NRCELLEUTRANNFREQ) ================= */
  /* Lê "List Neighboring E-UTRAN Frequency of NR Cell" (tabela ou "Chave = valor"). Linhas = NR Cell ID; colunas = DL EARFCN LTE. */
  var EX54 = { thHigh: '4', thLow: '4', minRx: '-60', prio: '', conn: '', mbw: '' },
    PK54 = ['thHigh', 'thLow', 'minRx', 'prio', 'conn'];
  var N54F = {
    lc: 'NR Cell ID',
    u: 'Downlink EARFCN',
    thHigh: 'E-UTRAN Frequency High Priority Resel Threshold(2dB)',
    thLow: 'E-UTRAN Frequency Low Priority Resel Threshold(2dB)',
    prio: 'E-UTRAN Frequency Resel Priority',
    mbw: 'Measurement Bandwidth',
    minRx: 'Minimum RX Level(2dBm)',
    conn: 'Frequency Priority for Connected Mode'
  };
  // Measurement BW (MBWn) a partir da banda em MHz
  function mbwOf(v) {
    v = String(v || '')
      .trim()
      .toUpperCase();
    if (/^MBW\d+$/.test(v)) return v;
    var n = parseFloat(v);
    return { 1.4: 'MBW6', 3: 'MBW15', 5: 'MBW25', 10: 'MBW50', 15: 'MBW75', 20: 'MBW100' }[n] || '';
  }
  function mbwTxt(m) {
    return { MBW6: '1.4M', MBW15: '3M', MBW25: '5M', MBW50: '10M', MBW75: '15M', MBW100: '20M' }[m] || '?';
  }
  // lê LST NRCELLEUTRANNFREQ (relações 5G → 4G já configuradas)
  function parseNr2L(t) {
    var L = norm(t).split('\n'),
      out = [],
      seen = {};
    function stop(x) {
      return /^\(Number of results|^---\s+END|^To be continued|^%%|^RETCODE/i.test(x);
    }
    function push(r) {
      var o = {};
      Object.keys(N54F).forEach(function (k) {
        o[k] = String(r[N54F[k]] == null ? '' : r[N54F[k]]).trim();
      });
      if (!/^\d+$/.test(o.lc) || !/^\d+$/.test(o.u)) return;
      o.mbw = mbwOf(o.mbw);
      var k = o.lc + '|' + o.u;
      if (seen[k]) return;
      seen[k] = 1;
      out.push(o);
    }
    for (var i = 0; i < L.length; i++) {
      if (L[i].trim() !== 'List Neighboring E-UTRAN Frequency of NR Cell') continue;
      var j = i + 1;
      while (j < L.length && !/^-{3,}$/.test(L[j].trim())) j++;
      j++;
      while (j < L.length && !L[j].trim()) j++;
      if (j >= L.length) break;
      if (/\s=\s/.test(L[j])) {
        var cur = null,
          first = null;
        for (; j < L.length; j++) {
          var tt = L[j].trim();
          if (!tt) continue;
          if (stop(tt)) break;
          var m = L[j].match(/^\s*(.*?)\s*=\s*(.*)$/);
          if (!m) continue;
          var k = m[1].trim(),
            v = m[2].trim();
          if (!k) continue;
          if (first === null) first = k;
          if (k === first) {
            if (cur) push(cur);
            cur = {};
          }
          cur[k] = v;
        }
        if (cur) push(cur);
      } else {
        var h = L[j].trim().split(/\s{2,}/);
        j++;
        for (; j < L.length; j++) {
          var t2 = L[j].trim();
          if (!t2) continue;
          if (stop(t2)) break;
          var c = t2.split(/\s{2,}/);
          if (c.length < h.length - 2) break;
          var r = {};
          h.forEach(function (x, n) {
            r[x] = c[n] == null ? '' : c[n];
          });
          push(r);
        }
      }
      i = j - 1;
    }
    return out;
  }
  var M54 = {};
  // modelo do bloco 9 (5G → 4G): células NR × EARFCN do site
  function model54() {
    var cl = cells(),
      raw = $('uniIn') ? $('uniIn').value : '',
      ex = parseNr2L(raw),
      exK = {};
    ex.forEach(function (r) {
      exK[r.lc + '|' + r.u] = r;
    });
    var nr = cl
      .filter(function (c) {
        return c.tech === 'NR';
      })
      .map(function (c) {
        return { id: String(c.cellId || c.localCellId), du: String(c.localCellId), name: c.cellName || '' };
      });
    var ids = {};
    nr.forEach(function (c) {
      ids[c.id] = 1;
    });
    ex.forEach(function (r) {
      if (!ids[r.lc]) {
        ids[r.lc] = 1;
        nr.push({ id: r.lc, du: '', name: '(só no LST)' });
      }
    });
    nr.sort(function (a, b) {
      return num(a.id, b.id);
    });
    var bw = {},
      site = [];
    cl.filter(function (c) {
      return c.tech === 'LTE' && c.dlArfcn;
    }).forEach(function (c) {
      var u = String(c.dlArfcn);
      if (site.indexOf(u) < 0) site.push(u);
      if (!bw[u]) bw[u] = mbwOf(c.dlBandwidth);
    });
    ex.forEach(function (r) {
      if (!bw[r.u] && r.mbw) bw[r.u] = r.mbw;
    });
    var man = Object.keys(E.c54 || {}).filter(function (u) {
      return site.indexOf(u) < 0;
    });
    man.forEach(function (u) {
      if (!bw[u]) bw[u] = E.c54[u] || '';
    });
    var cols = uniq(
      site
        .concat(
          ex.map(function (r) {
            return r.u;
          })
        )
        .concat(man)
    ).sort(num);
    M54 = { nr: nr, site: site, ex: ex, exK: exK, cols: cols, man: man, bw: bw, has: /LST\s+NRCELLEUTRANNFREQ/i.test(raw) };
  }
  function isMan54(u) {
    return (M54.man || []).indexOf(String(u)) >= 0;
  }
  // estado de uma casa 5G → 4G
  function st54(lc, u) {
    var k = lc + '|' + u,
      a = E.a54[k];
    if (M54.exK[k]) return a === 'del' ? 'del' : 'keep';
    if (M54.site.indexOf(u) >= 0) return a === 'noadd' ? 'miss' : 'add';
    if (isMan54(u)) return a === 'noadd' ? 'none' : 'man';
    return a === 'add' ? 'man' : 'none';
  }
  // parâmetros herdados para um ADD 5G → 4G
  function base54(lc, u) {
    var ex = M54.ex,
      same = ex.filter(function (r) {
        return r.u === u;
      }),
      mine = ex.filter(function (r) {
        return r.lc === String(lc);
      });
    var kf = function (r) {
      return PK54.map(function (k) {
        return r[k];
      }).join();
    };
    return (same.length && mode(same, kf)) || (mine.length && mode(mine, kf)) || (ex.length && mode(ex, kf)) || EX54;
  }
  var ED54 = ['thHigh', 'thLow', 'minRx', 'prio', 'conn'];
  // parâmetros finais de uma relação 5G → 4G
  function prm54(lc, u) {
    var k = lc + '|' + u,
      b = M54.exK[k] || base54(lc, u),
      m = E.m54[k] || {},
      r = {};
    PK54.forEach(function (x) {
      r[x] = b[x];
    });
    ED54.forEach(function (x) {
      if (m[x] != null && m[x] !== '') r[x] = String(m[x]);
    });
    r.mbw = (M54.exK[k] && M54.exK[k].mbw) || M54.bw[u] || '';
    return r;
  }
  // MOD necessário numa relação 5G → 4G existente ou null
  function mod54(lc, u) {
    var k = lc + '|' + u,
      e = M54.exK[k];
    if (!e || !E.m54[k]) return null;
    var p = prm54(lc, u);
    return ED54.some(function (x) {
      return p[x] !== e[x];
    })
      ? p
      : null;
  }
  // desenha a matriz 5G → 4G e gera o script (NRCELLEUTRANNFREQ)
  function render54() {
    model54();
    var L = M54.nr,
      C = M54.cols,
      info = [];
    if (!L.length) info.push('Sem células NR (LST NRDUCELL na rodada 1).');
    if (!M54.site.length) info.push('Sem células LTE no site' + (M54.man.length ? '.' : ' — adicione os EARFCN LTE vizinhos abaixo.'));
    if (!M54.has) info.push('⚠ LST NRCELLEUTRANNFREQ:; não encontrado na rodada 1 — tudo tratado como ausente.');
    $('ir54Info').textContent = info.join(' ') + (M54.ex.length ? ' Existentes lidos: ' + M54.ex.length + '.' : '');
    if (!L.length || !C.length) {
      $('ir54Mx').innerHTML = '';
      $('ir54Out').value = '// Nada a gerar.';
      $('ir54Stat').textContent = '';
      return;
    }
    var sb = '<button type="button" class="ghost" style="padding:1px 5px;font-size:11px" ',
      noBw = [];
    var h =
      '<thead><tr><th class="rh">NR Cell ID</th>' +
      C.map(function (u) {
        var s = M54.site.indexOf(u) >= 0,
          mn = !s && isMan54(u);
        if (!M54.bw[u]) noBw.push(u);
        return (
          '<th><div class="mono u-fs-13 u-fw-700">' +
          u +
          '</div><div class="mute u-fs-10">' +
          esc(M54.bw[u] ? mbwTxt(M54.bw[u]) : 'banda ?') +
          '</div>' +
          (s ? '<span class="tag t-site">SITE</span>' : mn ? '<span class="tag t-ext">MAN</span>' : '<span class="tag t-ext">EXT</span>') +
          (mn
            ? '<div class="u-mt-3 u-ws-nowrap">' +
              sb +
              'data-all54="' +
              u +
              '" title="ADD em todas as células NR">todas</button> ' +
              sb +
              'data-none54="' +
              u +
              '" title="Nenhum ADD nesta coluna">nenhuma</button> ' +
              sb +
              'data-rm54="' +
              u +
              '" title="Tirar a coluna">✕</button></div>'
            : '') +
          '</th>'
        );
      }).join('') +
      '</tr></thead><tbody>';
    var R = [],
      M = [],
      A = [];
    L.forEach(function (c) {
      var lc = c.id;
      h += '<tr><th class="rh">' + esc(lc) + (c.name ? ' · ' + esc(c.name) : '') + '</th>';
      C.forEach(function (u) {
        var s = st54(lc, u),
          p = prm54(lc, u),
          e = M54.exK[lc + '|' + u],
          mm = s === 'keep' && mod54(lc, u),
          t,
          cls = 'x ' + s + (mm ? ' modc' : '');
        var tt =
          'NR ' +
          lc +
          ' → EARFCN ' +
          u +
          '\nHigh/Low ' +
          p.thHigh +
          '/' +
          p.thLow +
          ' · MINIMUMRXLEVEL ' +
          p.minRx +
          (p.prio ? ' · Prio ' + p.prio : '') +
          (p.conn ? ' · Conn ' + p.conn : '') +
          ' · ' +
          (p.mbw || 'banda ?') +
          (e && mm ? '\n(original: ' + e.thHigh + '/' + e.thLow + ' · ' + e.minRx + ' · Prio ' + e.prio + ' · Conn ' + e.conn + ')' : '') +
          '\nDuplo clique: editar';
        if (s === 'keep' || s === 'del') t = p.thHigh + '/' + p.thLow + '<small>' + (mm ? 'MOD' : p.minRx) + '</small>';
        else if (s === 'add' || s === 'man') t = p.thHigh + '/' + p.thLow + '<small>ADD</small>';
        else if (s === 'miss') t = 'falta';
        else t = '+';
        h += '<td class="' + cls + '" tabindex="0" data-a="' + lc + '" data-b="' + u + '" title="' + esc(tt) + '">' + t + '</td>';
        if (s === 'del') R.push('RMV NRCELLEUTRANNFREQ:NRCELLID=' + lc + ',DLEARFCN=' + u + ';');
        if (mm) {
          var mp = [];
          [
            ['thHigh', 'EUTRANFREQHIGHPRIRESELTHLD'],
            ['thLow', 'EUTRANFREQLOWPRIRESELTHLD'],
            ['minRx', 'MINIMUMRXLEVEL'],
            ['prio', 'EUTRANFREQRESELPRIORITY'],
            ['conn', 'CONNFREQPRIORITY']
          ].forEach(function (x) {
            if (mm[x[0]] !== e[x[0]] && mm[x[0]] !== '') mp.push(x[1] + '=' + mm[x[0]]);
          });
          if (mp.length) M.push('MOD NRCELLEUTRANNFREQ:NRCELLID=' + lc + ',DLEARFCN=' + u + ',' + mp.join(',') + ';');
        }
        if (s === 'add' || s === 'man')
          A.push(
            'ADD NRCELLEUTRANNFREQ:NRCELLID=' +
              lc +
              ',DLEARFCN=' +
              u +
              ',EUTRANFREQHIGHPRIRESELTHLD=' +
              p.thHigh +
              ',EUTRANFREQLOWPRIRESELTHLD=' +
              p.thLow +
              ',MEASUREMENTBANDWIDTH=' +
              (p.mbw || '<MBW?>') +
              ',MINIMUMRXLEVEL=' +
              p.minRx +
              (p.prio ? ',EUTRANFREQRESELPRIORITY=' + p.prio : '') +
              (p.conn ? ',CONNFREQPRIORITY=' + p.conn : '') +
              ';'
          );
      });
      h += '</tr>';
    });
    $('ir54Mx').innerHTML = h + '</tbody>';
    var o = ['// ' + siteName() + ' — 5G→4G NRCELLEUTRANNFREQ (BTS)'];
    if (noBw.length)
      o.push('// ⚠ banda (MEASUREMENTBANDWIDTH) desconhecida para EARFCN ' + noBw.join(', ') + ' — troque <MBW?> antes de rodar');
    if (R.length) {
      o.push('', '// ----- RMV -----');
      o = o.concat(R);
    }
    if (M.length) {
      o.push('', '// ----- MOD -----');
      o = o.concat(M);
    }
    if (A.length) {
      o.push('', '// ----- ADD -----');
      o = o.concat(A);
    }
    if (R.length + M.length + A.length) o.push('', 'LST NRCELLEUTRANNFREQ:;');
    else o.push('// Nada a alterar.');
    $('ir54Out').value = o.join('\n');
    $('ir54Stat').textContent = R.length + ' RMV · ' + M.length + ' MOD · ' + A.length + ' ADD';
  }
  // clique numa casa 5G → 4G
  function tog54(td) {
    var lc = td.getAttribute('data-a'),
      u = td.getAttribute('data-b'),
      k = lc + '|' + u,
      s = st54(lc, u),
      mc = isMan54(u);
    if (s === 'keep') E.a54[k] = 'del';
    else if (s === 'del') delete E.a54[k];
    else if (s === 'add') E.a54[k] = 'noadd';
    else if (s === 'miss') delete E.a54[k];
    else if (s === 'man') {
      if (mc) E.a54[k] = 'noadd';
      else delete E.a54[k];
    } else {
      if (mc) delete E.a54[k];
      else E.a54[k] = 'add';
    }
    saveE();
    render54();
    focusCell($('ir54Mx'), lc, u);
  }
  // duplo clique numa casa 5G → 4G: edita os parâmetros
  function edit54(td) {
    var lc = td.getAttribute('data-a'),
      u = td.getAttribute('data-b'),
      k = lc + '|' + u,
      s = st54(lc, u);
    if (s === 'none') {
      if (isMan54(u)) delete E.a54[k];
      else E.a54[k] = 'add';
    } else if (s === 'miss' || s === 'del') {
      delete E.a54[k];
    }
    saveE();
    render54();
    var p = prm54(lc, u),
      e = M54.exK[k];
    window.TB_ED.open({
      title: 'NRCELLEUTRANNFREQ · NR ' + lc + ' → EARFCN ' + u + (e ? ' (existente → MOD)' : ' (ADD)'),
      note: e
        ? 'Atual: High/Low ' + e.thHigh + '/' + e.thLow + ' · MINIMUMRXLEVEL ' + e.minRx + ' · Prio ' + e.prio + ' · Conn ' + e.conn
        : 'Valores usados no ADD (prioridades em branco = padrão do site).',
      fields: [
        { k: 'thHigh', label: 'EUTRANFREQHIGHPRIRESELTHLD (2dB)', min: 0, max: 31, val: p.thHigh },
        { k: 'thLow', label: 'EUTRANFREQLOWPRIRESELTHLD (2dB)', min: 0, max: 31, val: p.thLow },
        { k: 'minRx', label: 'MINIMUMRXLEVEL (2dBm)', min: -70, max: -22, val: p.minRx },
        { k: 'prio', label: 'EUTRANFREQRESELPRIORITY', min: 0, max: 7, val: p.prio },
        { k: 'conn', label: 'CONNFREQPRIORITY', min: 1, max: 8, val: p.conn }
      ],
      onOk: function (v) {
        E.m54[k] = v;
        if (
          e &&
          ED54.every(function (x) {
            return String(e[x]) === String(v[x]);
          })
        )
          delete E.m54[k];
        saveE();
        render54();
        focusCell($('ir54Mx'), lc, u);
      },
      onReset: E.m54[k]
        ? function () {
            delete E.m54[k];
            saveE();
            render54();
          }
        : null
    });
  }

  // redesenha os blocos 5, 6, 9 e 8 (cada um protegido para um erro não derrubar os outros)
  function refresh() {
    try {
      render45();
    } catch (e) {
      console.error(e);
    }
    try {
      render54();
    } catch (e) {
      console.error(e);
    }
    try {
      render43();
      buildQuery();
      buildRnc();
    } catch (e) {
      console.error(e);
    }
  }
  delayClick($('ir45Mx'), tog45, edit45);
  $('ir45Rst').addEventListener('click', function () {
    E.a45 = {};
    E.m45 = {};
    E.c45 = {};
    saveE();
    render45();
  });
  // coluna manual de DL ARFCN 5G (bloco 5)
  function addCol45(v) {
    var info = $('ir45NewInfo'),
      u = parseInt(v, 10);
    if (isNaN(u) || u < 0 || u > 3279165) {
      info.innerHTML = '<span class="u-c-c-danger">DL ARFCN NR inválido (0–3279165)</span>';
      return;
    }
    u = String(u);
    model45();
    if (M45.site.indexOf(u) >= 0 || isMan45(u)) {
      info.innerHTML = '<span class="u-c-c-danger">ARFCN ' + u + ' já está na matriz</span>';
      return;
    }
    E.c45[u] = 1;
    Object.keys(E.a45).forEach(function (k) {
      if (k.split('|')[1] === u && E.a45[k] === 'noadd') delete E.a45[k];
    });
    saveE();
    render45();
    info.textContent = 'ARFCN ' + u + ' adicionado ✓ (ADD nas células LTE que ainda não têm)';
    $('ir45NewU').value = '';
  }
  $('ir45Add').addEventListener('click', function (e) {
    var b = e.target.closest('[data-u45]');
    if (b) addCol45(b.getAttribute('data-u45'));
  });
  $('ir45NewBtn').addEventListener('click', function () {
    addCol45($('ir45NewU').value);
  });
  $('ir45NewU').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      addCol45($('ir45NewU').value);
    }
  });
  $('ir45Mx').addEventListener(
    'click',
    function (e) {
      var b = e.target.closest('[data-rm45],[data-all45],[data-none45]');
      if (!b) return;
      e.stopPropagation();
      var u = b.getAttribute('data-rm45') || b.getAttribute('data-all45') || b.getAttribute('data-none45');
      if (b.hasAttribute('data-rm45')) {
        delete E.c45[u];
        Object.keys(E.a45).forEach(function (k) {
          if (k.split('|')[1] === u && !M45.exK[k]) delete E.a45[k];
        });
        $('ir45NewInfo').textContent = '';
      } else
        M45.lte.forEach(function (c) {
          var k = c.localCellId + '|' + u;
          if (M45.exK[k]) return;
          if (b.hasAttribute('data-all45')) delete E.a45[k];
          else E.a45[k] = 'noadd';
        });
      saveE();
      render45();
    },
    true
  );
  delayClick($('ir54Mx'), tog54, edit54);
  $('ir54Rst').addEventListener('click', function () {
    E.a54 = {};
    E.m54 = {};
    E.c54 = {};
    saveE();
    render54();
  });
  // coluna manual de EARFCN (bloco 9)
  function addCol54(v) {
    var info = $('ir54NewInfo'),
      u = parseInt(v, 10);
    if (isNaN(u) || u < 0 || u > 262143) {
      info.innerHTML = '<span class="u-c-c-danger">EARFCN inválido (0–262143)</span>';
      return;
    }
    u = String(u);
    model54();
    if (M54.cols.indexOf(u) >= 0) {
      info.innerHTML = '<span class="u-c-c-danger">EARFCN ' + u + ' já está na matriz</span>';
      return;
    }
    E.c54[u] = $('ir54NewBw').value;
    Object.keys(E.a54).forEach(function (k) {
      if (k.split('|')[1] === u && E.a54[k] === 'noadd') delete E.a54[k];
    });
    saveE();
    render54();
    info.textContent = 'EARFCN ' + u + ' adicionado ✓ (ADD nas células NR)';
    $('ir54NewU').value = '';
  }
  $('ir54NewBtn').addEventListener('click', function () {
    addCol54($('ir54NewU').value);
  });
  $('ir54NewU').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      addCol54($('ir54NewU').value);
    }
  });
  $('ir54Mx').addEventListener(
    'click',
    function (e) {
      var b = e.target.closest('[data-rm54],[data-all54],[data-none54]');
      if (!b) return;
      e.stopPropagation();
      var u = b.getAttribute('data-rm54') || b.getAttribute('data-all54') || b.getAttribute('data-none54');
      if (b.hasAttribute('data-rm54')) {
        delete E.c54[u];
        Object.keys(E.a54).forEach(function (k) {
          if (k.split('|')[1] === u && !M54.exK[k]) delete E.a54[k];
        });
        $('ir54NewInfo').textContent = '';
      } else
        M54.nr.forEach(function (c) {
          var k = c.id + '|' + u;
          if (M54.exK[k]) return;
          if (b.hasAttribute('data-all54')) delete E.a54[k];
          else E.a54[k] = 'noadd';
        });
      saveE();
      render54();
    },
    true
  );
  $('ir54Copy').addEventListener('click', function () {
    copy('ir54Out', 'ir54Stat');
  });
  $('ir54Dl').addEventListener('click', function () {
    dl('ir54Out', (siteName() || 'site') + '_5G_4G_NRCELLEUTRANNFREQ_BTS.txt');
  });
  delayClick($('ir43Mx'), tog43, edit43);
  delayClick($('ir34Mx'), tog34, null);
  $('ir43Rst').addEventListener('click', function () {
    E.a43 = {};
    E.m43 = {};
    E.c43 = {};
    saveE();
    render43();
  });
  // colunas UARFCN manuais (site sem 3G integrado)
  function addCol43(v) {
    var info = $('ir43NewInfo'),
      u = parseInt(v, 10);
    if (isNaN(u) || u < 0 || u > 16383) {
      info.innerHTML = '<span class="u-c-c-danger">UARFCN inválido (0 a 16383)</span>';
      return;
    }
    u = String(u);
    model43();
    if (M43.cols.indexOf(u) >= 0) {
      info.innerHTML = '<span class="u-c-c-danger">UARFCN ' + u + ' já está na matriz</span>';
      return;
    }
    E.c43[u] = 1;
    Object.keys(E.a43).forEach(function (k) {
      if (k.split('|')[1] === u && E.a43[k] === 'noadd') delete E.a43[k];
    });
    saveE();
    render43();
    info.textContent = 'UARFCN ' + u + ' adicionado ✓';
    $('ir43NewU').value = '';
  }
  $('ir43Add').addEventListener('click', function (e) {
    var b = e.target.closest('[data-u43]');
    if (b) addCol43(b.getAttribute('data-u43'));
  });
  $('ir43NewBtn').addEventListener('click', function () {
    addCol43($('ir43NewU').value);
  });
  $('ir43NewU').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      addCol43($('ir43NewU').value);
    }
  });
  $('ir43Mx').addEventListener(
    'click',
    function (e) {
      var b = e.target.closest('[data-rm43],[data-all43],[data-none43]');
      if (!b) return;
      e.stopPropagation();
      var u = b.getAttribute('data-rm43') || b.getAttribute('data-all43') || b.getAttribute('data-none43');
      if (b.hasAttribute('data-rm43')) {
        delete E.c43[u];
        Object.keys(E.a43).forEach(function (k) {
          if (k.split('|')[1] === u && !M43.exK[k]) delete E.a43[k];
        });
        $('ir43NewInfo').textContent = '';
      } else
        M43.lte.forEach(function (c) {
          var k = c.localCellId + '|' + u;
          if (M43.exK[k]) return;
          if (b.hasAttribute('data-all43')) delete E.a43[k];
          else E.a43[k] = 'noadd';
        });
      saveE();
      render43();
    },
    true
  );
  $('ir34Rst').addEventListener('click', function () {
    E.a34 = {};
    saveE();
    buildRnc();
  });
  // Measurement BW provável de uma EARFCN (pela banda)
  function bwGuess(e) {
    e = +e;
    if (e >= 9210 && e <= 9659) return 'D50';
    if (e >= 1200 && e <= 1949) return 'D100';
    if (e >= 2750 && e <= 3449) return 'D100';
    if (e >= 0 && e <= 599) return 'D75';
    if (e >= 2400 && e <= 2649) return 'D50';
    return '';
  }
  // EARFCN manual na matriz 3G → 4G (bloco 8.3)
  function addCol34() {
    var info = $('ir34NewInfo'),
      e = parseInt($('ir34NewE').value, 10),
      bw = $('ir34NewBw').value;
    if (isNaN(e) || e < 0 || e > 262143) {
      info.innerHTML = '<span class="u-c-c-danger">EARFCN inválido</span>';
      return;
    }
    e = String(e);
    bw = bw || bwGuess(e);
    if (E.c34[e] != null) {
      info.innerHTML = '<span class="u-c-c-danger">EARFCN ' + e + ' já adicionado</span>';
      return;
    }
    E.c34[e] = bw;
    Object.keys(E.a34).forEach(function (k) {
      if (k.split('|')[1] === e) delete E.a34[k];
    });
    saveE();
    buildRnc();
    info.innerHTML =
      'EARFCN ' +
      e +
      ' (' +
      (bw || 'EMEASBW ?') +
      ') adicionado ✓' +
      ($('irIn').value.trim() ? '' : ' · processe o retorno da RNC (8.2) para ver a matriz');
    $('ir34NewE').value = '';
  }
  $('ir34NewBtn').addEventListener('click', addCol34);
  $('ir34NewE').addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      addCol34();
    }
  });
  $('ir34Mx').addEventListener(
    'click',
    function (ev) {
      var b = ev.target.closest('[data-rm34],[data-all34],[data-none34]');
      if (!b) return;
      ev.stopPropagation();
      var e = b.getAttribute('data-rm34') || b.getAttribute('data-all34') || b.getAttribute('data-none34');
      if (b.hasAttribute('data-rm34')) {
        delete E.c34[e];
        Object.keys(E.a34).forEach(function (k) {
          if (k.split('|')[1] === e) delete E.a34[k];
        });
        $('ir34NewInfo').textContent = '';
      } else
        M34.u.forEach(function (c) {
          var id = String(c.localCellId),
            ex = (M34.R.prio[id] || []).some(function (r) {
              return r.earfcn === e;
            });
          E.a34[id + '|' + e] = b.hasAttribute('data-all34') ? (ex ? 'keep' : 'add') : ex ? 'del' : 'none';
        });
      saveE();
      buildRnc();
    },
    true
  );
  $('irGo').addEventListener('click', function () {
    try {
      var s = siteName();
      if (s) localStorage.setItem(LS + s, $('irIn').value);
      if (s && window.TB_MANUAL) window.TB_MANUAL.aux('irRnc', s); // leva para o histórico
    } catch (e) {}
    buildRnc();
    $('irPStat').textContent = 'Processado ✓';
  });
  $('irClr').addEventListener('click', function () {
    $('irIn').value = '';
    try {
      var s = siteName();
      if (s) localStorage.setItem(LS + s, '');
      if (s && window.TB_MANUAL) window.TB_MANUAL.aux('irRnc', s);
    } catch (e) {}
    buildRnc();
    $('irPStat').textContent = '';
  });
  $('irSel').addEventListener('change', buildRnc);
  $('ir45Copy').addEventListener('click', function () {
    copy('ir45Out', 'ir45Stat');
  });
  $('ir45Dl').addEventListener('click', function () {
    dl('ir45Out', (siteName() || 'site') + '_4G_5G_NRNFREQ_BTS.txt');
  });
  $('ir43Copy').addEventListener('click', function () {
    copy('ir43Out', 'ir43Stat');
  });
  $('ir43Dl').addEventListener('click', function () {
    dl('ir43Out', (siteName() || 'site') + '_4G_3G_UTRANNFREQ_BTS.txt');
  });
  $('irQCopy').addEventListener('click', function () {
    copy('irQ', 'irQStat');
  });
  /* ---- RNC no MAE: nome do NE (salvo por site; padrão = planilha MOU 3G do RanSharing) e leitura direta ---- */
  var LSN = 'TB_IRAT_RNCNE_';
  // RNC do site pela planilha MOU 3G do RanSharing
  function rncFromPlan() {
    try {
      var s = siteName(),
        R = s && window.RS4G && window.RS4G.plan3g ? window.RS4G.plan3g(s) : [];
      var r = mode(
        R.filter(function (x) {
          return x.rnc;
        }),
        function (x) {
          return x.rnc;
        }
      );
      return r ? String(r.rnc).toUpperCase() : '';
    } catch (e) {
      return '';
    }
  }
  function rncNe() {
    var v = ($('irRncNe').value || '').trim().toUpperCase();
    return v || rncFromPlan();
  }
  // mostra a RNC salva deste site (ou a da planilha como sugestão)
  function showRncNe() {
    var s = siteName(),
      v = '';
    try {
      v = s ? localStorage.getItem(LSN + s) || '' : '';
    } catch (e) {}
    $('irRncNe').value = v;
    $('irRncNe').placeholder = rncFromPlan() || 'ex.: AMGA04';
  }
  $('irRncNe').addEventListener('change', function () {
    var s = siteName(),
      v = this.value.trim().toUpperCase();
    this.value = v;
    try {
      if (s) {
        if (v) localStorage.setItem(LSN + s, v);
        else localStorage.removeItem(LSN + s);
      }
    } catch (e) {}
  });
  $('irReadMae').addEventListener('click', async function () {
    var btn = this,
      st = $('irQStat'),
      ne = rncNe(),
      cmds = ($('irQ').value || '')
        .split('\n')
        .map(function (l) {
          return l.trim();
        })
        .filter(function (l) {
          return /^LST\s/i.test(l);
        });
    if (!cmds.length) {
      st.textContent = 'Sem consulta — carregue as células 3G do site (rodada 1).';
      return;
    }
    if (!ne) {
      st.textContent = 'Informe a RNC (NE no MAE).';
      $('irRncNe').focus();
      return;
    }
    if (!window.MAE) {
      st.textContent = 'Painel do MAE não carregado.';
      return;
    }
    var ms = window.MAE.state();
    if (!ms.online || !ms.logged) {
      st.textContent = 'Conecte no MAE (aba Entrada → Executar no MAE).';
      return;
    }
    if (ms.busy) {
      st.textContent = window.MAE.busyText();
      return;
    }
    btn.disabled = true;
    st.textContent = 'lendo a RNC ' + ne + ' (' + cmds.length + ' comandos)…';
    window.MAE.setBusy(true, 'a leitura da RNC (Inter-Freq · bloco 8)');
    try {
      var r = await window.MAE.api('/run', { ne: ne, cmds: cmds });
      if (!Array.isArray(r)) throw new Error('resposta inválida do helper');
      if (r[0] && /^REG NE/i.test(r[0].cmd || '') && !r[0].ok) throw new Error('REG NE falhou para ' + ne);
      $('irIn').value = r
        .filter(function (y) {
          return !/^(REG|UNREG) NE/i.test(y.cmd || '');
        })
        .map(function (y) {
          return '%%/*0*/' + (y.cmd || '') + '%%\n' + (y.resp || '');
        })
        .join('\n');
      $('irIn').dispatchEvent(new Event('input'));
      $('irGo').click();
      st.textContent = 'RNC ' + ne + ' lida ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) + ' ✓';
    } catch (e) {
      st.textContent = '✖ ' + e.message;
    } finally {
      await window.MAE.api('/unreg', {}).catch(function () {});
      window.MAE.setBusy(false);
      btn.disabled = false;
    }
  });
  $('irCopy').addEventListener('click', function () {
    copy('irOut', 'irStat');
  });
  $('irDl').addEventListener('click', function () {
    dl('irOut', (siteName() || 'site') + '_RNC_vizinhanca_3G.txt');
  });
  var lastSite = null;
  // site mudou ou a Rodada 1 foi processada: recarrega as edições e redesenha
  function later() {
    setTimeout(function () {
      var s = siteName();
      if (s !== lastSite) {
        lastSite = s;
        loadSaved();
      }
      refresh();
    }, 120);
  }
  ['uniGo', 'uniSample', 'btn2', 'tab-ca', 'uniReset'].forEach(function (id) {
    var b = $(id);
    if (b) b.addEventListener('click', later);
  });
  // coleta aberta do histórico: relê também o retorno da RNC que veio nela
  window.addEventListener('tb:site-open', function () {
    lastSite = null;
    later();
  });
  window.IRAT_TOOL = {
    refresh: refresh,
    parseRnc: parseRnc,
    parseUtran: parseUtran,
    parseNr: parseNr,
    parseNr2L: parseNr2L,
    rncName: function () {
      return rncNe();
    }
  };
  later();
})();
