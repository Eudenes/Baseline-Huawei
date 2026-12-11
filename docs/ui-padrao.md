# Padrão visual e de UX — leia ANTES de criar ou mudar qualquer tela

A ferramenta tem que parecer **um produto só**. Tela nova não inventa visual: copia o das abas que já existem.
Referências vivas: **aba 3 · BKP, CFGFILE e SW** (`js/sw_cfgfile.js`) e **aba 16 · Comandos MML** (`js/mml.js`).

## Antes de codar
1. Abra a aba de referência no navegador (ou tire um print com Playwright) e olhe espaçamentos, títulos, campos e botões.
2. Se a tela imita uma tela do MAE/U2020 (o usuário mandou print), **copie o arranjo dela**: o técnico já sabe usar.
3. Desenhe o fluxo de cima para baixo / esquerda → direita na ordem em que o técnico trabalha.

## Estrutura
- Painel da aba: `.pane.scB`. Blocos = `<section class="step">` com
  `<div class="step-head"><span class="step-num">1</span><h2>Título</h2></div>` + `<p class="instr">` (uma frase do que fazer).
- Sub-abas dentro da aba: o visual das abas da BKP/SW (caixa cinza, selecionada vermelha, texto em maiúsculas,
  painel com borda superior vermelha de 3 px) — ver `.sw-sub` / `.mm-sub`.
- Listas longas (árvore, catálogo) à esquerda, fixas (`position: sticky`) com rolagem própria; trabalho à direita.
- Caixa de comando/script montado: fundo escuro `--mono-bg`, texto `--mono-text`, fonte `--mono` (como `.sw-cmd`).
- Formulário denso (muitos parâmetros): grade com rótulo **alinhado à direita** (descrição + `(NOME)` em mono pequeno)
  e o campo ao lado — obrigatório em vermelho com `*` (igual ao Command Editor do MAE).
- Formulário curto: rótulo **em cima** do campo (`label` em coluna, 12,5 px, peso 600, cor `--c-muted`).

## Campos
- Toda aba estiliza os próprios campos com o mesmo padrão:
  `padding 7–8px 9–10px · border 1px var(--c-border) · radius 6px · fonte 13–13,5px · foco: borda --c-accent + sombra suave`.
  Sem isso o navegador desenha campos pequenos e “crus” — **nunca deixe input/select sem estilo**.
- Mono (`--mono`) para comandos, NE, IP, IDs; fonte normal para o resto.
- Lista suspensa de múltipla escolha: `<details>` com painel flutuante (nada de dezenas de caixas soltas na tela).

## Botões, cores, estados
- Só `.primary`, `.ghost`, `.danger`, `.run`/`.mae-run` (+ `.sm`). Cores só das variáveis do `:root`.
- Uma ação principal por bloco (vermelha); executar no site = verde.
- Vazio: `.empty-note` (card) / `.empty-pane` (aba). Erro em `--c-danger`, aviso em `--c-warn`.
- Sem `style="…"` fixo: classe do componente ou utilitário `u-*`.

## Conferir antes de publicar
- Print da tela (Playwright, 1600×1000) e comparar com a aba de referência e com o print do usuário.
- Nada de campo sem estilo, texto colado na borda, alinhamento torto, botão fora do padrão.
