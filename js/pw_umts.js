/* =====================================================================
   Aba 7 Potência — card "4 · 3G (UMTS): potência por portadora"
   Lê as células UMTS da Entrada (PL_TOOL.powerModel: ULOCELL, RRU, banda, Max Output Power)
   e, com a planilha MOU 3G do RanSharing (RS4G.plan3g), conta as portadoras por banda (site × planilha).
   Sugere o MAXPWR (0,1 dBm) por portadora só para BAIXAR quando a banda ganha portadora (expansão)
   ou quando passa do limite por canal da doc Huawei (PW_HW); nunca sobe sozinho.
   Gera MOD ULOCELL (site) + rollback; a RNC (MOD UCELL MAXTXPOWER) sai na seção 9 do RanSharing.
   Exposto como window.PW_UMTS.
   ===================================================================== */
(function () {
  "use strict";
  var $ = function (id) {
    return document.getElementById(id);
  };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  };
  var pane = $("pane-pw");
  if (!pane) return;
  var LS = "pwU3.";
  // lê um JSON do localStorage; devolve d se não existir ou estiver corrompido
  function lsGet(k, d) {
    try {
      var v = localStorage.getItem(k);
      return v ? JSON.parse(v) : d;
    } catch (e) {
      return d;
    }
  }
  function lsSet(k, v) {
    try {
      localStorage.setItem(k, JSON.stringify(v));
    } catch (e) {}
  }
  function site() {
    var l = $("neLbl");
    return l ? l.textContent.split("·")[0].trim() : "";
  }
  function okMp(v) {
    var n = parseInt(v, 10);
    return isFinite(n) && n > 0 && n !== 65535 ? n : null;
  }
  function mpW(d) {
    return Math.pow(10, d / 100) / 1000;
  }
  function wMpFloor(w) {
    return Math.floor(100 * Math.log10(w * 1000) + 1e-9);
  }
  function fw(w) {
    return (Math.round(w * 10) / 10).toString().replace(".", ",") + " W";
  }
  function bandOf(freqOrPort) {
    var s = String(freqOrPort || "");
    return /850/.test(s) ? "850" : /2100/.test(s) ? "2100" : /1900/.test(s) ? "1900" : /900/.test(s) ? "900" : s;
  }

  var st = document.createElement("style");
  st.textContent =
    "#pwU3 table.pw td.why{white-space:normal;min-width:260px;font-size:11.5px;color:var(--c-muted)}#pwU3 table.pw td.new.dn{color:var(--c-danger)}" +
    "#pwU3 .w{color:var(--c-muted);font-size:11px;margin-left:4px}#pwU3 table.pw input.ed{width:70px}#pwU3 .pw-tblwrap{margin-bottom:12px}";
  document.head.appendChild(st);
  var card = document.createElement("section");
  card.className = "pw-card";
  card.id = "pwU3";
  card.innerHTML =
    '<div class="pw-scripthead"><h3 class="pw-h">4 · 3G (UMTS) — potência por portadora</h3><button class="ghost" type="button" id="pwU3Re">↻ Recalcular</button></div>' +
    '<p class="pw-note u-mt-0">Portadoras por banda = o maior entre o site (células UMTS na mesma RRU e banda) e a planilha MOU 3G (UARFCN distintos na banda, RanSharing). ' +
    "Sugere <b>baixar</b> o MAXPWR quando a banda ganha portadora (expansão) ou passa do limite por canal da doc Huawei — nunca sobe sozinho. Edite o valor (0,1 dBm) se quiser outro. " +
    "A RNC (<code>MOD UCELL:MAXTXPOWER</code>) sai na seção 9 do RanSharing com os mesmos valores — ao baixar, rode a RNC <b>antes</b> do site.</p>" +
    '<div id="pwU3Tbl"></div>' +
    '<div class="pw-scripts"><div><div class="pw-sl">Aplicar no site <span id="pwU3Cnt" class="muted"></span></div><pre class="pw-pre" id="pwU3Script"></pre>' +
    '<div class="pw-row"><button class="primary" type="button" id="pwU3Copy">Copiar script 3G</button></div></div>' +
    '<div><div class="pw-sl">Rollback (valores atuais)</div><pre class="pw-pre rb" id="pwU3Rb"></pre>' +
    '<div class="pw-row"><button class="ghost" type="button" id="pwU3CopyRb">Copiar rollback</button></div></div></div>';
  pane.appendChild(card);

  var last = { site: "", rows: [] };
  // monta as linhas da tabela 3G: células UMTS do site (PL_TOOL.powerModel), MAXPWR atual (Rodada 2),
  // portadoras por banda (site e planilha MOU 3G) e o MAXPWR sugerido (só baixa, nunca sobe sozinho)
  function model() {
    var ne = site(),
      PL = window.PL_TOOL,
      HW = window.PW_HW;
    if (!ne || !PL || !PL.powerModel) return { ne: ne, rows: [], msg: "Carregue o site na Entrada (Rodada 1 e 2)." };
    var M = PL.powerModel(),
      U = M.umts || [];
    if (!U.length) return { ne: ne, rows: [], msg: "Sem células UMTS no site carregado." };
    var plan = window.RS4G && window.RS4G.plan3g ? window.RS4G.plan3g(ne) : [];
    var pb = {};
    plan.forEach(function (r) {
      var b = bandOf(r.portP || r.port);
      if (!b) return;
      (pb[b] = pb[b] || {})[r.uarfcn || r.cid] = 1;
    });
    var ed = lsGet(LS + ne, {});
    // potência 3G por portadora que o card de cima usa (AAU Massive MIMO: Typical Power Configuration da doc)
    var topU = {};
    try {
      var CP = window.PW_TOOL && window.PW_TOOL._compute ? window.PW_TOOL._compute() : null;
      ((CP && CP.rows) || []).forEach(function (r) {
        if (r.mm && r.u3gW > 0)
          (r.c.rrus || []).forEach(function (k) {
            if (topU[k] == null) topU[k] = r.u3gW;
          });
      });
    } catch (x) {}
    var grp = {};
    U.forEach(function (u) {
      var b = HW ? HW.bandKey(u.freq, u.band) : bandOf(u.freq);
      var k = (u.rrus[0] || "?") + "|" + b;
      (grp[k] = grp[k] || []).push(u);
      u._b = b;
    });
    var rows = [];
    Object.keys(grp).forEach(function (k) {
      var list = grp[k],
        rk = k.split("|")[0],
        b = list[0]._b,
        ru = M.rrus[rk] || {};
      var f = HW && ru ? HW.find([ru.model, ru.desc, ru.name, ru.type]) : null,
        hb = f && f.hw && f.hw.b ? f.hw.b[b] : null;
      var nPlan = pb[b] ? Object.keys(pb[b]).length : 0,
        nSite = list.length,
        N = Math.max(nSite, nPlan);
      var lteSame = (M.cells || []).some(function (c) {
        return c.rrus.indexOf(rk) >= 0 && HW && HW.bandKey(c.freq, c.band) === b;
      });
      list.forEach(function (u) {
        var cur = okMp(u.locMp);
        if (cur == null)
          Object.keys(u.mp || {}).some(function (s) {
            cur = okMp(u.mp[s]);
            return cur != null;
          });
        var sug = cur,
          why = "mantém";
        if (cur != null) {
          var curW = mpW(cur),
            tgt = null,
            src = "";
          if (topU[rk] != null) {
            tgt = topU[rk];
            src = "card de cima (doc " + (f ? f.name : "AAU") + " com LTE + UMTS): " + fw(topU[rk]) + " por portadora 3G";
          } else if (hb && hb.w) {
            tgt = hb.w / N;
            src = "doc " + f.name + " " + b + ": " + fw(hb.w) + "/canal ÷ " + N + " portadora(s)";
          } else if (N > nSite) {
            tgt = (curW * nSite) / N;
            src = "expansão " + nSite + "→" + N + " portadoras (sem doc da RRU: divide a potência atual)";
          }
          if (tgt != null && curW > tgt * 1.001) {
            sug = wMpFloor(tgt);
            why = "baixar — " + src;
          } else if (tgt != null) why = "ok — " + src;
          if (lteSame) why += " · LTE na mesma banda: confira o card 2";
        } else why = "MAXPWR atual não lido (Rodada 2)";
        var e = ed[u.id],
          fin = e != null && e !== "" ? +e : sug;
        rows.push({
          id: u.id,
          name: u.name,
          band: b,
          rru: rk,
          model: f ? f.name : ru.model || ru.type || "",
          nSite: nSite,
          nPlan: nPlan,
          cur: cur,
          sug: sug,
          fin: fin,
          edited: e != null && e !== "",
          why: why
        });
      });
    });
    rows.sort(function (a, b) {
      return a.band === b.band ? +a.id - +b.id : a.band < b.band ? -1 : 1;
    });
    return { ne: ne, rows: rows };
  }
  // desenha a tabela 3G e os scripts (MOD ULOCELL + rollback); avisa as outras abas (fire) que a potência 3G mudou
  function render() {
    var m = model();
    last = { site: m.ne, rows: m.rows };
    if (!m.rows.length) {
      $("pwU3Tbl").innerHTML = '<p class="muted">' + esc(m.msg || "") + "</p>";
      $("pwU3Script").textContent = "— nada para aplicar —";
      $("pwU3Rb").textContent = "";
      $("pwU3Cnt").textContent = "";
      fire();
      return;
    }
    function pv(v) {
      return v != null ? '<span class="mono">' + v + '</span><span class="w">' + fw(mpW(v)) + "</span>" : "—";
    }
    $("pwU3Tbl").innerHTML =
      '<div class="pw-tblwrap"><table class="pw"><thead><tr><th>ULOCELL</th><th>Nome</th><th>Banda</th><th>RRU</th><th title="site · planilha MOU 3G">Portadoras</th><th>Atual</th><th>Sugerido</th><th title="MAXPWR em 0,1 dBm (ex.: 447 = 44,7 dBm ≈ 30 W)">Aplicar</th><th>Motivo</th></tr></thead><tbody>' +
      m.rows
        .map(function (r) {
          var dn = r.sug != null && r.cur != null && r.sug < r.cur,
            ch = r.cur != null && r.fin != null && r.fin !== r.cur;
          return (
            '<tr class="' +
            (r.cur == null ? "warn" : ch ? "ok" : "") +
            '"><td class="st mono">' +
            esc(r.id) +
            "</td><td>" +
            esc(r.name) +
            "</td><td>" +
            esc(r.band) +
            "</td><td>" +
            esc(r.rru.replace(/_/g, "-") + (r.model ? " · " + r.model : "")) +
            '</td><td class="mono">' +
            r.nSite +
            " · " +
            (r.nPlan || "—") +
            '</td><td class="cur">' +
            pv(r.cur) +
            '</td><td class="new' +
            (dn ? " dn" : "") +
            '">' +
            pv(r.sug) +
            '</td><td class="new' +
            (ch ? " chg" : "") +
            '"><input class="ed' +
            (r.edited ? " man" : "") +
            '" type="number" step="1" data-u3="' +
            esc(r.id) +
            '" value="' +
            esc(r.fin != null ? r.fin : "") +
            '"' +
            (r.edited ? ' title="editado — apague para voltar ao sugerido"' : ' title="MAXPWR em 0,1 dBm"') +
            '><span class="w">' +
            (r.fin != null ? fw(mpW(r.fin)) : "") +
            '</span></td><td class="why">' +
            esc(r.why) +
            "</td></tr>"
          );
        })
        .join("") +
      "</tbody></table></div>";
    var chg = m.rows.filter(function (r) {
      return r.cur != null && r.fin != null && r.fin !== r.cur;
    });
    chg.sort(function (a, b) {
      return a.fin - a.cur - (b.fin - b.cur);
    }); // quem baixa primeiro
    var L = chg.map(function (r) {
      return (
        "MOD ULOCELL:ULOCELLID=" +
        r.id +
        ",LOCELLTYPE=NORMAL_CELL,MAXPWR=" +
        r.fin +
        ";   // " +
        r.cur +
        " → " +
        r.fin +
        " (" +
        fw(mpW(r.fin)) +
        ")"
      );
    });
    $("pwU3Script").textContent = L.length
      ? "// Potência 3G (site) — " +
        m.ne +
        "\n// Ao BAIXAR: rode antes o MOD UCELL:MAXTXPOWER na RNC (RanSharing · seção 9)\n" +
        L.join("\n")
      : "— nada para aplicar —";
    $("pwU3Rb").textContent = chg.length
      ? chg
          .map(function (r) {
            return "MOD ULOCELL:ULOCELLID=" + r.id + ",LOCELLTYPE=NORMAL_CELL,MAXPWR=" + r.cur + ";";
          })
          .join("\n")
      : "";
    $("pwU3Cnt").textContent = chg.length ? "(" + chg.length + " célula(s))" : "";
    fire();
  }
  var fT = null;
  // avisa (com atraso curto, para juntar várias mudanças) que a potência 3G mudou — o RanSharing (RNC MAXTXPOWER) escuta
  function fire() {
    clearTimeout(fT);
    fT = setTimeout(function () {
      window.dispatchEvent(new Event("pwumts:change"));
    }, 50);
  }
  $("pwU3Tbl").addEventListener("change", function (e) {
    var id = e.target.getAttribute && e.target.getAttribute("data-u3");
    if (!id || !last.site) return;
    var ed = lsGet(LS + last.site, {}),
      v = e.target.value.trim();
    if (v === "" || !/^\d{2,4}$/.test(v)) delete ed[id];
    else ed[id] = +v;
    lsSet(LS + last.site, ed);
    render();
  });
  $("pwU3Re").addEventListener("click", render);
  // Copiar script 3G / Copiar rollback (mesmo código, muda só a caixa de origem)
  function copyPre(src) {
    return function () {
      copyText(this, $(src).textContent);
    };
  }
  $("pwU3Copy").addEventListener("click", copyPre("pwU3Script"));
  $("pwU3CopyRb").addEventListener("click", copyPre("pwU3Rb"));
  // copia o texto e mostra "Copiado!" no botão por 1,4 s
  function copyText(btn, t) {
    var b = btn,
      o = b.textContent;
    (navigator.clipboard && window.isSecureContext ? navigator.clipboard.writeText(t) : Promise.reject())
      .catch(function () {
        var ta = document.createElement("textarea");
        ta.value = t;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        try {
          document.execCommand("copy");
        } catch (x) {}
        ta.remove();
      })
      .then(function () {
        b.textContent = "Copiado!";
        setTimeout(function () {
          b.textContent = o;
        }, 1400);
      });
  }
  // redesenha quando a aba aparece, quando a Entrada muda e quando a planilha 3G chega
  new MutationObserver(function () {
    if (!pane.hidden) render();
  }).observe(pane, { attributes: true, attributeFilter: ["hidden"] });
  ["uniGo", "btn2"].forEach(function (id) {
    var b = $(id);
    if (b)
      b.addEventListener("click", function () {
        setTimeout(render, 300);
      });
  });
  window.addEventListener("rs4g:mou3", function () {
    setTimeout(render, 100);
  });

  window.PW_UMTS = {
    render: render,
    // todas as células 3G do último cálculo (id, band, rru, cur, sug, fin) — usado pela criação de células novas
    rows: function (ne) {
      return ne && last.site.toUpperCase() === String(ne).toUpperCase() ? last.rows.slice() : [];
    },
    // mudanças de potência 3G do site (mesmos valores para a RNC: Cell ID = ULOCELLID)
    changes: function (ne) {
      if (!ne || last.site.toUpperCase() !== String(ne).toUpperCase()) return [];
      return last.rows
        .filter(function (r) {
          return r.cur != null && r.fin != null && r.fin !== r.cur;
        })
        .map(function (r) {
          return { id: r.id, from: r.cur, to: r.fin, band: r.band };
        });
    }
  };
  setTimeout(render, 500);
})();
