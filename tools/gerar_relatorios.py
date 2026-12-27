#!/usr/bin/env python3
"""Aba 11 · gera js/relatorios_fonte.js (HTML em base64) a partir de tools/relatorios/relatorios.html.
Uso: python tools/gerar_relatorios.py  (depois suba o ?v= do relatorios_fonte.js no index.html)."""
import base64
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
html = (RAIZ / "tools/relatorios/relatorios.html").read_bytes()
cab = (
    "/* Aba 11 · ferramenta de Relatórios de KPIs (HTML em base64). Aberta num iframe por RS_TAB.load() em js/potencia.js.\n"
    "   GERADO por tools/gerar_relatorios.py a partir de tools/relatorios/relatorios.html — não editar aqui. */\n"
    "// prettier-ignore\n"
)
saida = cab + 'window.TB_RS_SRC="' + base64.b64encode(html).decode() + '";\n'
(RAIZ / "js/relatorios_fonte.js").write_text(saida, encoding="utf-8")
print("ok: js/relatorios_fonte.js,", len(html), "bytes de HTML")
