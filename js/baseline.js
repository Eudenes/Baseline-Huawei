/* Aba 8 · Baseline (templates): aplica os modelos MOD … às células 4G/5G informadas.
   (saiu do index.html na v7.45 — mesmo código, mesma ordem de carga) */

/* Ao COPIAR qualquer comando, remove as linhas de comentário (começadas por //).
   Ponto único: intercepta navigator.clipboard.writeText, usado por todos os botões
   "Copiar" em https. Só tira linhas iniciadas por // (nos scripts MML, // é sempre
   comentário); CSV, e-mail e tabelas de status não têm linhas // e passam intactos. */
(function () {
  try {
    var cb = navigator.clipboard;
    if (!cb || typeof cb.writeText !== "function" || cb.__semComentarios) return;
    var orig = cb.writeText.bind(cb);
    cb.writeText = function (t) {
      try {
        if (typeof t === "string" && /(^|\n)[ \t]*\/\//.test(t)) {
          t = t
            .split("\n")
            .filter(function (l) {
              return !/^[ \t]*\/\//.test(l);
            })
            .join("\n")
            .replace(/\n{3,}/g, "\n\n")
            .replace(/^\n+|\n+$/g, "");
        }
      } catch (e) {}
      return orig(t);
    };
    cb.__semComentarios = true;
  } catch (e) {}
})();

document.getElementById("ano").textContent = new Date().getFullYear();

const input4G = document.getElementById("input4G");
const input5G = document.getElementById("input5G");
const templatesEl = document.getElementById("templates");
const outputEl = document.getElementById("output");
const count4G = document.getElementById("count4G");
const count5G = document.getElementById("count5G");
const outCountEl = document.getElementById("outCount");
const lastOpEl = document.getElementById("lastOp");

// linhas não vazias de uma caixa de texto
function parseLines(textarea) {
  return textarea.value
    .replace(/\r/g, "")
    .split("\n")
    .map(l => l.trim())
    .filter(l => l !== "");
}

function replace4G(template, id) {
  return template.replace(/LOCALCELLID=[^,;]+/gi, "LOCALCELLID=" + id);
}

function replace5G(template, id) {
  return template.replace(/NRCELLID=[^,;]+/gi, "NRCELLID=" + id).replace(/NRDUCELLID=[^,;]+/gi, "NRDUCELLID=" + id);
}

// gera os comandos: cada template com LocalCellId/NrDuCellId trocado por cada célula informada
function generate() {
  const templates = templatesEl.value
    .split("\n")
    .map(t => t.trim())
    .filter(t => t !== "");
  const lines4G = parseLines(input4G);
  const lines5G = parseLines(input5G);

  count4G.textContent = lines4G.length;
  count5G.textContent = lines5G.length;
  lastOpEl.textContent = "";

  if (templates.length === 0) {
    lastOpEl.innerHTML = '<span class="error">Nenhum template definido.</span>';
    return;
  }

  const results = [];

  for (const tpl of templates) {
    if (/LOCALCELLID=/i.test(tpl)) {
      for (const id of lines4G) results.push(replace4G(tpl, id));
    } else if (/NRCELLID=|NRDUCELLID=/i.test(tpl)) {
      for (const id of lines5G) results.push(replace5G(tpl, id));
    } else {
      results.push(tpl); // sem placeholder detectado
    }
  }

  outputEl.value = results.join("\n");
  outCountEl.textContent = results.length;
  lastOpEl.textContent = "Geração concluída — veja a saída.";
}

document.getElementById("generate").addEventListener("click", generate);

document.getElementById("copy").addEventListener("click", () => {
  if (!outputEl.value) return;
  outputEl.select();
  document.execCommand("copy");
  lastOpEl.textContent = "Conteúdo copiado para a área de transferência.";
  window.getSelection().removeAllRanges();
});

document.getElementById("download").addEventListener("click", () => {
  if (!outputEl.value) return;
  const blob = new Blob([outputEl.value], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "resultado_baseline.txt";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
  lastOpEl.textContent = "Arquivo gerado para download.";
});

document.getElementById("clearInput").addEventListener("click", () => {
  input4G.value = "";
  input5G.value = "";
  count4G.textContent = "0";
  count5G.textContent = "0";
  lastOpEl.textContent = "Entradas limpas.";
});

document.getElementById("clearOutput").addEventListener("click", () => {
  outputEl.value = "";
  outCountEl.textContent = "0";
  lastOpEl.textContent = "Saída limpa.";
});

input4G.addEventListener("input", () => (count4G.textContent = parseLines(input4G).length));
input5G.addEventListener("input", () => (count5G.textContent = parseLines(input5G).length));
