/* Editor modal compartilhado (duplo clique num campo abre o editor grande). Exporta window.TB_ED.
   (saiu do index.html na v7.45 — mesmo código, mesma ordem de carga) */
/* ===== Editor modal compartilhado (duplo clique) ===== */
(function () {
  var cur = null;
  // fecha o editor e devolve o foco ao campo de origem
  function close() {
    if (cur) {
      cur.bg.remove();
      if (cur.ret && cur.ret.focus)
        try {
          cur.ret.focus();
        } catch (e) {}
      cur = null;
    }
  }
  window.TB_ED = {
    // abre o editor modal com os campos pedidos; OK valida e chama o.ok(valores)
    open: function (o) {
      close();
      var bg = document.createElement('div');
      bg.className = 'tb-ed-bg';
      var h = '<div class="tb-ed" role="dialog" aria-modal="true"><h3></h3><div class="nt"></div>';
      o.fields.forEach(function (f, i) {
        h +=
          '<label>' +
          f.label +
          (f.type === 'sel'
            ? '<select data-i="' +
              i +
              '">' +
              f.opts
                .map(function (v) {
                  return '<option value="' + v + '"' + (String(v) === String(f.val) ? ' selected' : '') + '>' + v + '</option>';
                })
                .join('') +
              '</select>'
            : '<input type="number" data-i="' + i + '" min="' + f.min + '" max="' + f.max + '" value="' + f.val + '">') +
          '</label>';
      });
      h +=
        '<div class="er" aria-live="polite"></div><div class="bt">' +
        (o.onReset ? '<button type="button" data-b="r">↺ Original</button>' : '') +
        '<button type="button" data-b="c">Cancelar</button><button type="button" class="ok" data-b="o">Aplicar</button></div></div>';
      bg.innerHTML = h;
      bg.querySelector('h3').textContent = o.title;
      bg.querySelector('.nt').textContent = o.note || '';
      document.body.appendChild(bg);
      cur = { bg: bg, ret: document.activeElement };
      function ok() {
        var v = {},
          err = '';
        o.fields.forEach(function (f, i) {
          var el = bg.querySelector('[data-i="' + i + '"]'),
            x = parseInt(el.value, 10);
          if (isNaN(x)) err = f.label + ': valor inválido';
          else if (f.type !== 'sel' && (x < f.min || x > f.max)) err = f.label + ': faixa ' + f.min + ' a ' + f.max;
          v[f.k] = x;
        });
        if (err) {
          bg.querySelector('.er').textContent = err;
          return;
        }
        close();
        o.onOk(v);
      }
      bg.addEventListener('click', function (e) {
        var b = e.target.getAttribute('data-b');
        if (e.target === bg || b === 'c') close();
        else if (b === 'o') ok();
        else if (b === 'r') {
          close();
          o.onReset();
        }
      });
      bg.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') close();
        else if (e.key === 'Enter') {
          e.preventDefault();
          ok();
        }
      });
      var f = bg.querySelector('[data-i]');
      if (f) {
        f.focus();
        if (f.select) f.select();
      }
    }
  };
})();
