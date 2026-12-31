/* almport.js — caixa "Alarmes externos" na aba 6 · Conexão física, logo abaixo da caixa RET.
   Lê o LST ALMPORT:CT=ALL; (já vem na Rodada 1 da Entrada, ou pelo botão "↻ Ler alarmes agora") e mostra as portas de
   alarme (UPEU/EMUA slots 18/19, RRUs…) numa tabela editável: Switch, Alarm ID, Port Type e Alarm Voltage.
   O que mudar vira SET ALMPORT:CN=,SRN=,SN=,PN=,SW=…[,AID=…],PT=…,AVOL=…; com ▶ Executar no site (campo almCmds no
   mae_exec.js); depois de executar sem erro relê as portas sozinho.
   Exporta window.ALMPORT (setText: chamado pela Entrada; READ: comando de leitura; _t: núcleo para teste). */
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
  var pane = $("pane-ph");
  if (!pane) return;

  var READ = ["LST ALMPORT:CT=ALL;"];
  var LS = "almport.v1."; // edições por site no navegador
  var AID_MIN = 65033,
    AID_MAX = 65233;
  // glossário: S = estado do site carregado { site, ts, ports:[{k,cn,srn,sn,pn,sw,aid,pt,avol,label}], ed:{k:{sw,aid,pt,avol}} } · onlyOn = filtro "só ligadas"
  var S = { site: "", ts: "", ports: null, ed: {} },
    onlyOn = false;

  // ---------------------------------------------------------------- leitura da resposta
  // valor MML a partir do texto do LST ("Digital Port" → BOOL, "Low Voltage" → LOW)
  function ptCode(t) {
    return /analog|VALUE/i.test(t || "") ? "VALUE" : "BOOL";
  }
  function avCode(t) {
    return /high/i.test(t || "") ? "HIGH" : /low/i.test(t || "") ? "LOW" : "";
  }
  // lê a tabela "Query Configuration of Environmental Signal Input Port" (horizontal; vertical quando há 1 resultado)
  function parse(text) {
    var L = String(text || "")
      .replace(/\r/g, "")
      .split("\n");
    var out = [],
      found = false;
    for (var i = 0; i < L.length; i++) {
      if (!/^\s*Query Configuration of Environmental Signal Input Port\s*$/.test(L[i])) continue;
      found = true;
      var j = i + 1;
      while (j < L.length && !/^-{3,}/.test(L[j].trim())) j++;
      j++;
      while (j < L.length && !L[j].trim()) j++;
      if (j >= L.length) break;
      if (/=/.test(L[j])) {
        // formato vertical (1 porta)
        var o = {};
        for (; j < L.length && !/^\(Number of results|^---/.test(L[j].trim()); j++) {
          var m = L[j].match(/^\s*(.+?)\s+=\s+(.*?)\s*$/);
          if (m) o[m[1]] = m[2];
        }
        out.push(o);
      } else {
        var h = L[j].trim().split(/\s{2,}/);
        for (j++; j < L.length; j++) {
          var t = L[j].trim();
          if (!t) continue;
          if (/^\(Number of results|^---|^%%|^RETCODE/.test(t)) break;
          var c = t.split(/\s{2,}/),
            r = {};
          if (c.length < h.length - 1) break;
          h.forEach(function (k, x) {
            r[k] = c[x] !== undefined ? c[x] : "";
          });
          out.push(r);
        }
      }
      i = j;
    }
    if (!found) return null;
    return out
      .map(function (r) {
        var g = function (k) {
          var v = r[k];
          return v === undefined || /^NULL$/i.test(v) ? "" : String(v).trim();
        };
        var p = {
          cn: g("Cabinet No."),
          srn: g("Subrack No."),
          sn: g("Slot No."),
          pn: g("Port No."),
          sw: /^ON$/i.test(g("Switch")) ? "ON" : "OFF",
          aid: g("Alarm ID"),
          pt: ptCode(g("Port Type")),
          avol: avCode(g("Alarm Voltage")),
          label: g("User Label")
        };
        p.k = [p.cn, p.srn, p.sn, p.pn].join("_");
        return p;
      })
      .filter(function (p) {
        return p.sn !== "" && p.pn !== "";
      });
  }

  // ---------------------------------------------------------------- estado por site
  function loadedSite() {
    var el = $("neLbl");
    return el ? (el.textContent || "").split("·")[0].trim() : "";
  }
  // carrega as edições salvas do site (as portas vêm da Rodada 1 ou da leitura avulsa)
  function load(site) {
    var ed = {};
    try {
      ed = JSON.parse(localStorage.getItem(LS + site) || "{}") || {};
    } catch (e) {}
    S = { site: site, ts: "", ports: null, ed: ed };
  }
  function save() {
    try {
      if (Object.keys(S.ed).length) localStorage.setItem(LS + S.site, JSON.stringify(S.ed));
      else localStorage.removeItem(LS + S.site);
    } catch (e) {}
  }
  // valor efetivo de uma porta (lido + edição)
  function eff(p) {
    var e = S.ed[p.k] || {};
    return {
      sw: e.sw != null ? e.sw : p.sw,
      aid: e.aid != null ? e.aid : p.aid,
      pt: e.pt != null ? e.pt : p.pt,
      avol: e.avol != null ? e.avol : p.avol
    };
  }
  function extName(aid) {
    var C = window.SITE_STATUS_CORE;
    return (C && C.EXT_ALARMS && C.EXT_ALARMS[aid]) || "";
  }
  // tipo da placa da porta (UPEU, EMUA, RRU…) pelo slot/subrack
  function boardTxt(p) {
    if (+p.srn >= 60) return "RRU " + p.srn;
    if (p.sn === "18" || p.sn === "19") return "UPEU/UEIU " + p.sn;
    return "Slot " + p.sn;
  }

  // ---------------------------------------------------------------- script
  // SET ALMPORT só das portas alteradas. OFF: só SW=OFF. ON: PT sempre; AID só se mudou; AVOL na porta digital.
  // Porta analógica (PT=VALUE) precisa de limites e sensor: sai comentada (configure pela aba 16).
  function cmds() {
    var out = { cmds: [], warn: [] };
    if (!S.ports) return out;
    var aidOn = {};
    S.ports.forEach(function (p) {
      var v = eff(p);
      if (v.sw === "ON" && v.aid) (aidOn[v.aid] = aidOn[v.aid] || []).push(p);
    });
    Object.keys(aidOn).forEach(function (a) {
      if (aidOn[a].length > 1)
        out.warn.push(
          "Alarm ID " +
            a +
            " em " +
            aidOn[a].length +
            " portas ligadas (" +
            aidOn[a]
              .map(function (p) {
                return p.srn + "/" + p.sn + "/" + p.pn;
              })
              .join(", ") +
            ")"
        );
    });
    S.ports.forEach(function (p) {
      var v = eff(p);
      if (v.sw === p.sw && v.aid === p.aid && v.pt === p.pt && v.avol === p.avol) return;
      var head = "SET ALMPORT:CN=" + p.cn + ",SRN=" + p.srn + ",SN=" + p.sn + ",PN=" + p.pn;
      if (v.sw === "OFF") return out.cmds.push(head + ",SW=OFF;");
      var aidBad = v.aid && (!/^\d+$/.test(v.aid) || +v.aid < AID_MIN || +v.aid > AID_MAX);
      var c =
        head +
        ",SW=ON" +
        (v.aid !== p.aid && v.aid ? ",AID=" + v.aid : "") +
        ",PT=" +
        v.pt +
        (v.pt === "BOOL" ? ",AVOL=" + (v.avol || "LOW") : "") +
        ";";
      if (aidBad) {
        out.warn.push("Porta " + p.srn + "/" + p.sn + "/" + p.pn + ": Alarm ID fora da faixa " + AID_MIN + "~" + AID_MAX + ".");
        return out.cmds.push("// " + c + "   ← bloqueado: Alarm ID fora da faixa");
      }
      if (v.pt === "VALUE") {
        out.warn.push(
          "Porta " + p.srn + "/" + p.sn + "/" + p.pn + ": porta analógica precisa de limites (UL/LL) e sensor — complete pela aba 16."
        );
        return out.cmds.push("// " + c + "   ← porta analógica: complete UL, LL, ST… pela aba 16");
      }
      out.cmds.push(c);
    });
    return out;
  }

  // ---------------------------------------------------------------- tela
  var st = document.createElement("style");
  st.textContent = [
    "#almSec h2{margin:0 0 4px;font-size:18px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}",
    "#almSec .alm-site{font:600 13px var(--mono);background:var(--surface-alt);border:1px solid var(--border);border-radius:6px;padding:2px 8px}",
    "#almSec .alm-box{border:1px solid var(--border);border-radius:8px;padding:12px 14px;margin-top:12px;background:var(--surface)}",
    "#almSec .alm-box>h3{margin:0 0 8px;font-size:14.5px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}",
    "#almSec .alm-box>h3 .n{font:600 12px var(--mono);color:var(--accent);border:1px solid var(--border);border-radius:6px;padding:1px 7px}",
    "#almSec .sp{flex:1}",
    "#almSec .alm-sum{display:flex;gap:8px;flex-wrap:wrap;margin:2px 0 8px}",
    "#almSec .chip{display:inline-block;border-radius:10px;padding:2px 9px;font-size:12px;font-weight:600;background:var(--c-alt2);color:var(--text-muted)}",
    "#almSec .chip.ok{background:var(--success-bg);color:var(--success)}#almSec .chip.wt{background:var(--warning-bg);color:var(--warning)}",
    "#almSec label.alm-f{display:flex;gap:6px;align-items:center;font-size:12.5px;color:var(--text-muted);cursor:pointer}",
    "#almSec .alm-tw{overflow:auto;max-height:520px;border:1px solid var(--border);border-radius:6px}",
    "#almSec table{border-collapse:collapse;width:100%;font-size:12.5px}",
    "#almSec th{position:sticky;top:0;background:var(--surface-alt);color:var(--text-muted);font-weight:500;text-align:left;padding:6px 8px;border-bottom:1px solid var(--border);white-space:nowrap;z-index:1}",
    "#almSec td{padding:4px 8px;border-bottom:1px solid var(--c-line2);white-space:nowrap;vertical-align:middle}",
    "#almSec td.m{font-family:var(--mono)}",
    "#almSec tr.off td{color:var(--text-muted)}#almSec tr.chg td{background:var(--c-note-bg)}",
    "#almSec select,#almSec input[type=text]{font:12.5px var(--mono);border:1px solid var(--border);border-radius:5px;padding:4px 6px;background:var(--surface);color:var(--text)}",
    "#almSec select:focus,#almSec input:focus{outline:none;border-color:var(--c-accent);box-shadow:0 0 0 3px rgba(199,0,11,.12)}",
    "#almSec input.aid{width:78px}#almSec .ov{background:var(--c-warnbg)!important;border-color:#e8c46a!important}",
    "#almSec .alm-nm{color:var(--text-muted);font-size:12px}",
    "#almSec .alm-msg{margin-top:8px;border-radius:6px;padding:8px 10px;font-size:12.5px}",
    "#almSec .alm-msg.warn{background:var(--warning-bg);color:var(--warning)}#almSec .alm-msg.er{background:var(--c-danger-bg2);color:#7a0007}",
    "#almSec pre.alm-pre{margin:8px 0 0;background:var(--mono-bg);border:1px solid var(--mono-border);color:var(--mono-text);font:12.5px/1.4 var(--mono);border-radius:6px;padding:10px 12px;max-height:300px;overflow:auto;white-space:pre}",
    "#almSec pre.alm-pre:empty{display:none}",
    "#almSec .alm-row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:8px}"
  ].join("\n");
  document.head.appendChild(st);

  var sec = document.createElement("section");
  sec.className = "phys";
  sec.id = "almSec";
  sec.innerHTML =
    '<h2>Alarmes externos — portas de alarme <span class="alm-site" id="almSite">—</span></h2>' +
    '<p class="instr">Portas de alarme do site (UPEU/UEIU slots 18 e 19, RRUs) como no <span class="u-ff-consolas-monospace">LST ALMPORT</span>. ' +
    'Troque <b>Switch</b>, <b>Alarm ID</b>, <b>Port Type</b> e <b>Alarm Voltage</b>; cada porta alterada vira um <span class="u-ff-mono">SET ALMPORT</span> ' +
    "no script, que roda pelo <b>▶ Executar no site</b> e relê as portas no fim.</p>" +
    '<div class="alm-box"><h3><span class="n">1</span>Portas <span id="almTs" class="muted u-fw-400 u-fs-12_5"></span><span class="sp"></span>' +
    '<label class="alm-f"><input type="checkbox" id="almOnlyOn"> Só as ligadas (ON)</label>' +
    '<button class="ghost" type="button" id="almRead" title="LST ALMPORT:CT=ALL;">↻ Ler alarmes agora</button></h3>' +
    '<div id="almReadMsg"></div><div class="alm-sum" id="almSum"></div><div id="almView"></div></div>' +
    '<div class="alm-box"><h3><span class="n">2</span>Script <span class="sp"></span><button class="ghost" type="button" id="almReset">↺ Desfazer edições</button></h3>' +
    '<pre class="alm-pre" id="almCmds"></pre>' +
    '<div class="alm-row"><button class="ghost" type="button" id="almCopy">Copiar script</button></div>' +
    '<div id="almWarn"></div></div>';
  pane.appendChild(sec);

  function msg(id, cls, html) {
    $(id).innerHTML = html ? '<div class="alm-msg ' + cls + '">' + html + "</div>" : "";
  }
  function opt(v, txt, cur) {
    return '<option value="' + v + '"' + (v === cur ? " selected" : "") + ">" + txt + "</option>";
  }
  // redesenha a caixa inteira para o site carregado
  function render() {
    var site = loadedSite();
    if (S.site !== site) {
      load(site);
      var r1 = $("in1") && $("in1").value;
      if (r1) S.ports = parse(r1);
    }
    $("almSite").textContent = site || "nenhum site carregado";
    $("almTs").textContent = S.ts ? "· lido em " + S.ts : "";
    $("almOnlyOn").checked = onlyOn;
    var P = S.ports;
    if (!P || !P.length) {
      $("almSum").innerHTML = "";
      $("almView").innerHTML =
        '<p class="empty-note">' +
        (P
          ? "O site não devolveu porta de alarme."
          : "Sem leitura: rode a Rodada 1 na aba Entrada (já inclui LST ALMPORT) ou clique em ↻ Ler alarmes agora.") +
        "</p>";
      renderScript();
      return;
    }
    var on = P.filter(function (p) {
        return eff(p).sw === "ON";
      }).length,
      nChg = Object.keys(S.ed).length;
    $("almSum").innerHTML =
      '<span class="chip">' +
      P.length +
      " portas</span>" +
      '<span class="chip ok">' +
      on +
      " ligadas</span>" +
      (nChg ? '<span class="chip wt">' + nChg + " alterada(s)</span>" : "");
    var rows = P.filter(function (p) {
      return !onlyOn || eff(p).sw === "ON" || p.sw === "ON";
    });
    $("almView").innerHTML =
      '<div class="alm-tw"><table><thead><tr><th>Placa</th><th>CN/SRN/SN</th><th>Porta</th><th>Switch</th><th>Alarm ID</th><th>Nome padrão do ID</th><th>Port Type</th><th>Alarm Voltage</th><th>User Label</th></tr></thead><tbody>' +
      rows
        .map(function (p) {
          var v = eff(p),
            e = S.ed[p.k] || {},
            chg = Object.keys(e).length > 0,
            ov = function (f) {
              return e[f] != null && e[f] !== p[f] ? " ov" : "";
            },
            tip = function (f, t) {
              return e[f] != null && e[f] !== p[f] ? ' title="Lido: ' + esc(t || p[f] || "—") + '"' : "";
            };
          return (
            '<tr data-k="' +
            esc(p.k) +
            '" class="' +
            (v.sw === "ON" ? "" : "off") +
            (chg ? " chg" : "") +
            '"><td>' +
            esc(boardTxt(p)) +
            '</td><td class="m">' +
            esc(p.cn + "/" + p.srn + "/" + p.sn) +
            '</td><td class="m">' +
            esc(p.pn) +
            '</td><td><select data-f="sw" class="' +
            ov("sw") +
            '"' +
            tip("sw") +
            ">" +
            opt("ON", "ON", v.sw) +
            opt("OFF", "OFF", v.sw) +
            '</select></td><td><input type="text" class="aid' +
            ov("aid") +
            '" data-f="aid" list="almAidList" inputmode="numeric" value="' +
            esc(v.aid) +
            '"' +
            tip("aid") +
            '></td><td class="alm-nm">' +
            esc(extName(v.aid)) +
            '</td><td><select data-f="pt" class="' +
            ov("pt") +
            '"' +
            tip("pt", p.pt === "VALUE" ? "Analog Port" : "Digital Port") +
            ">" +
            opt("BOOL", "Digital Port", v.pt) +
            opt("VALUE", "Analog Port", v.pt) +
            '</select></td><td><select data-f="avol" class="' +
            ov("avol") +
            '"' +
            tip("avol", p.avol === "HIGH" ? "High Voltage" : p.avol === "LOW" ? "Low Voltage" : "") +
            (v.pt === "VALUE" ? " disabled" : "") +
            ">" +
            opt("HIGH", "High Voltage", v.avol) +
            opt("LOW", "Low Voltage", v.avol) +
            "</select></td><td>" +
            esc(p.label) +
            "</td></tr>"
          );
        })
        .join("") +
      (rows.length ? "" : '<tr><td colspan="9" class="muted">Nenhuma porta ligada.</td></tr>') +
      "</tbody></table></div>";
    renderScript();
  }
  // caixa do script e avisos
  function renderScript() {
    var c = cmds();
    $("almCmds").textContent = c.cmds.join("\n");
    $("almWarn").innerHTML = c.warn.length ? '<div class="alm-msg warn">⚠ ' + c.warn.map(esc).join("<br>⚠ ") + "</div>" : "";
    var b = $("mx-almCmds");
    if (b) b.disabled = !c.cmds.length;
  }
  // lista de IDs conhecidos (nome da operação) para o campo Alarm ID
  (function aidList() {
    var C = window.SITE_STATUS_CORE,
      X = (C && C.EXT_ALARMS) || {},
      dl = document.createElement("datalist");
    dl.id = "almAidList";
    dl.innerHTML = Object.keys(X)
      .map(function (k) {
        return '<option value="' + esc(k) + '">' + esc(X[k]) + "</option>";
      })
      .join("");
    sec.appendChild(dl);
  })();

  // ---------------------------------------------------------------- edição
  // grava a troca de um campo (igual ao lido = tira a troca)
  function setField(k, f, val) {
    var p = (S.ports || []).filter(function (x) {
      return x.k === k;
    })[0];
    if (!p) return;
    var e = S.ed[k] || {};
    if (val === p[f]) delete e[f];
    else e[f] = val;
    if (Object.keys(e).length) S.ed[k] = e;
    else delete S.ed[k];
    save();
  }
  $("almView").addEventListener("change", function (ev) {
    var t = ev.target,
      f = t.getAttribute("data-f"),
      tr = t.closest("tr[data-k]");
    if (!f || !tr) return;
    setField(tr.getAttribute("data-k"), f, String(t.value).trim().toUpperCase());
    render();
  });
  $("almView").addEventListener("input", function (ev) {
    var t = ev.target,
      tr = t.closest("tr[data-k]");
    if (t.getAttribute("data-f") !== "aid" || !tr) return;
    setField(tr.getAttribute("data-k"), "aid", t.value.trim());
    var nm = tr.querySelector(".alm-nm");
    if (nm) nm.textContent = extName(t.value.trim());
    renderScript();
  });
  $("almOnlyOn").onchange = function () {
    onlyOn = this.checked;
    render();
  };
  $("almReset").onclick = function () {
    if (Object.keys(S.ed).length && !confirm("Desfazer as edições das portas de alarme de " + S.site + "?")) return;
    S.ed = {};
    save();
    render();
  };
  $("almCopy").onclick = function () {
    var t = $("almCmds").textContent,
      b = this;
    if (!t) return;
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject())
      .then(function () {
        var o = b.textContent;
        b.textContent = "✓ Copiado";
        setTimeout(function () {
          b.textContent = o;
        }, 1200);
      })
      .catch(function () {});
  };

  // ---------------------------------------------------------------- leitura avulsa pelo MAE
  function stamp() {
    return new Date().toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  }
  // lê as portas agora no site (LST ALMPORT:CT=ALL;) e limpa as edições que já estão no site
  async function readNow(btn) {
    var M = window.MAE;
    render();
    if (!S.site) return msg("almReadMsg", "warn", "Carregue o site na aba Entrada primeiro.");
    if (!M) return msg("almReadMsg", "er", "Painel do MAE não carregado.");
    var ms = M.state();
    if (!ms.online || !ms.logged) return msg("almReadMsg", "warn", "Conecte no MAE (aba Entrada → Executar no MAE).");
    if (ms.busy) return msg("almReadMsg", "warn", "O MAE está ocupado com outra execução. Aguarde terminar.");
    var old = btn ? btn.textContent : "";
    if (btn) {
      btn.disabled = true;
      btn.textContent = "Lendo…";
    }
    M.setBusy(true, "a leitura dos alarmes externos (Conexão física)");
    try {
      var r = await M.api("/run", { ne: S.site, cmds: READ });
      if (r[0] && /^REG NE/.test(r[0].cmd)) {
        if (!r[0].ok) throw new Error("REG NE falhou para " + S.site);
        r = r.slice(1);
      }
      var P = parse(r[0] ? r[0].resp : "");
      if (!P) throw new Error("resposta do LST ALMPORT não reconhecida");
      S.ports = P;
      S.ts = stamp();
      if (window.TB_MANUAL) window.TB_MANUAL.keepResp(S.site, r); // guarda na coleta (histórico)
      // o que já está no site deixa de ser edição
      Object.keys(S.ed).forEach(function (k) {
        var p = P.filter(function (x) {
          return x.k === k;
        })[0];
        if (!p) return delete S.ed[k];
        var e = S.ed[k];
        Object.keys(e).forEach(function (f) {
          if (e[f] === p[f]) delete e[f];
        });
        if (!Object.keys(e).length) delete S.ed[k];
      });
      save();
      msg("almReadMsg");
    } catch (e) {
      msg("almReadMsg", "er", "✖ " + esc(e.message));
    } finally {
      await M.api("/unreg", {}).catch(function () {});
      M.setBusy(false);
      if (btn) {
        btn.disabled = false;
        btn.textContent = old;
      }
      render();
    }
  }
  $("almRead").onclick = function () {
    readNow(this);
  };
  // depois do ▶ Executar no site deste script: relê as portas (mostra como ficou)
  window.addEventListener("mae:done", function (ev) {
    var d = ev.detail || {};
    if (d.id === "almCmds" && d.ok)
      setTimeout(function () {
        readNow($("almRead"));
      }, 300);
  });

  // ---------------------------------------------------------------- API
  window.ALMPORT = {
    READ: READ,
    // Rodada 1 processada na Entrada: lê as portas do texto
    setText: function (text, ne) {
      var site = ne || loadedSite();
      if (S.site !== site) load(site);
      var P = parse(text);
      if (P) {
        S.ports = P;
        S.ts = stamp() + " (Rodada 1)";
      }
      render();
    },
    render: render,
    _t: {
      parse: parse,
      cmds: cmds,
      S: function () {
        return S;
      }
    }
  };
  render();
})();
