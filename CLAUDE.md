# CLAUDE.md — Baseline-Huawei (TELEBIT RAN · Ferramenta Huawei)

Guia rápido do repositório para o Claude: o que é, onde fica cada coisa, regras fixas e
como fazer ampliações sem quebrar o que já funciona. **Leia antes de mexer.** O README.md é o
manual do usuário (regras de cada aba em detalhe); este arquivo é o mapa técnico.

## 1. O que é

Ferramenta web (página única, sem build) para engenharia RAN **Huawei** (BBU3900/5900, SRAN, LTE,
UMTS, NR, NB-IoT) usada pela equipe RF da Telebit para TIM/VIVO. Lê respostas MML (`LST/DSP …`),
monta tabelas, diagramas e **scripts MML** (ADD/MOD/RMV…) e, pelo helper local, executa direto no MAE.

- Publicada no GitHub Pages: https://eudenes.github.io/Baseline-Huawei/ (branch `main`, raiz).
  Push na `main` = publicado. Não há build, bundler, npm nem testes automatizados no repo.
- Interface, comentários, mensagens de commit e README: **português do Brasil**.
- Abre com `prompt` de senha fixa (`admin`) no topo do `index.html` — só uma barreira simbólica.
- Dono: Eudenes Jr. (conta GitHub `Eudenes`).

## 2. Arquivos

Estrutura (desde a v7.45): **`index.html` só tem o HTML** das abas; estilos em `css/app.css`; todo o JavaScript em `js/`.
Versões antigas ficam em `antigos/` (não usadas, não editar).

| Arquivo | Linhas | Papel |
|---|---|---|
| `index.html` | 1,3k | HTML das abas (+ 2 scripts mínimos no topo: viewport do celular e a senha `admin`). Os templates do Baseline ficam no `<textarea id="templates">` (linhas ~490–1110) |
| `css/app.css` | 750 | Tema (`:root`), componentes, **botões (padrão único, no fim)**, estado vazio e utilitários `u-*` |
| `js/versao.js` | 50 | Selo da versão (`SITE_VERSION`) e aviso de versão nova (`version.json`) |
| `js/abas_lateral.js` | 49 | Menu de abas na lateral (recolher/expandir) |
| `js/carregar.js` | 35 | `window.TB_LOAD("bulkload"\|"sran3g")`: baixa os modelos pesados só quando a aba precisa. O `?v=` deles fica **aqui**, não no index.html |
| `js/indice_aba.js` | 150 | Faixa fixa com os blocos das abas compridas (4, 5, 6, 9, 10), montada pelos `<h2>` visíveis. Aba nova comprida: incluir o id em `PANES` |
| `js/lib/` | — | SheetJS 0.18.5 e JSZip 3.10.1 servidos pelo próprio site (antes CDN). Não editar |
| `js/entrada.js` | 1,2k | Aba 1 · integração entre as abas: `TABS`, `show()`, `ALL_CMDS` (Rodada 1), `process()`, histórico local + Google, ⟳ Reler potência |
| `js/mae_bridge.js` | 700 | Painel **Executar no MAE** (aba 1): login, lista de NEs, Rodada 1+2 (`runRound`, CLKSTAT dinâmico). `window.MAE` |
| `js/mae_exec.js` | 1,4k | Botões **▶ Executar no site** ao lado dos scripts (lista `FIELDS`), janela de execução com comandos vigiados |
| `js/clique_comando.js` | 250 | Clique num comando de leitura → resposta dele na caixa de respostas (`PAIRS` + regra automática) |
| `js/tabelas.js` | 850 | **Padrão de tabelas** em todas as abas (▾ ordenar/filtrar, Pesquisar/Copiar, largura, canto ↘). `window.TABELAS` |
| `js/site_status_core.js` | 1,1k | Aba 2 · núcleo sem DOM: parser MML, LST ALMAF, hardware/células, VSWR, RET, sincronismo, veredito, diff. `SITE_STATUS_CORE` |
| `js/site_status.js` | 2,6k | Aba 2 · tela ao vivo (refresh 15 s), alarmes, filtros compartilhados, VSWR, licença, copiar p/ WhatsApp. `window.SITE_STATUS` |
| `js/sw_cfgfile.js` | 3,3k | Aba 3 · BKP, CFGFILE e SW (jobs no helper). `window.SW_TAB` |
| `js/ca.js` | 1,9k | Aba 4 · blocos 1–4 e 7: matriz Célula × DL EARFCN, CA (PCC/SCC), Clonar. `window.CA_TOOL` |
| `js/irat.js` | 2,6k | Aba 4 · blocos 5, 6, 8 e 9: 4G→5G, 4G→3G, RNC 3G↔3G/3G→4G, 5G→4G. `window.IRAT_TOOL` |
| `js/placas.js` | 7,3k | Abas 5 e 6 · Placas & Células, Rodada 2, tabelas `.grid-host` (XT), Dimensionamento BBP, Conexão física (diagrama; seção "CRIAR OBJETOS NOVOS": `newObjs`, janelinha `#newPop`, `newCmds()`). `window.PL_TOOL` |
| `js/ret_ald.js` | 2,1k | Aba 6 · caixa RET/AISG. `window.RETALD` |
| `js/almport.js` | 500 | Aba 6 · caixa Alarmes externos (LST ALMPORT → tabela editável → SET ALMPORT). `window.ALMPORT` |
| `js/potencia.js` | 1,9k | Aba 7 · Potência LTE RS/PA/PB (`window.PW_TOOL`) e a abertura da aba 11 (`window.RS_TAB`) |
| `js/pw_umts.js` | 360 | Aba 7 › card 4 · potência 3G (MAXPWR). `window.PW_UMTS` |
| `js/pw_hw.js` | 650 | Limites de potência da doc Huawei (79 modelos). `window.PW_HW` |
| `js/baseline.js` | 105 | Aba 8 · aplica os templates às células 4G/5G |
| `js/documentacao.js` | 860 | Aba 9 · BULKLOAD + CDD editando o modelo original (ZIP/XML sem biblioteca) |
| `js/modelo_bulkload.js` | 1,8 MB | Modelos BULKLOAD e CDD em base64 (`TB_EMB_BULK`/`TB_EMB_CDD`), baixado por `TB_LOAD` |
| `js/doc_mail.js` | 1,7k | Aba 9 › card 5 · e-mail de resposta (regionais, prints PNG, copiar para o Outlook). `window.DOC_MAIL` |
| `js/editor_modal.js` | 90 | Editor modal compartilhado (duplo clique). `window.TB_ED` |
| `js/rs_4g.js` | 7,4k | Aba 10 · RanSharing (etapa 0 TX VIVO, MOU 4G/3G, 7 LTE, 8 criar 3G, 9 RNC). `window.RS4G` |
| `js/umts_new.js` | 220 | Núcleo sem DOM: criar célula 3G (site e RNC). `UMTS_NEW` |
| `js/kpi_mae.js` | 510 | Painel KPIs MAE (SFTP) na aba 11 |
| `js/relatorios_fonte.js` | 170 KB | Aba 11 · ferramenta de Relatórios de KPIs em base64 (`TB_RS_SRC`), aberta num iframe. **Gerado**: edite `tools/relatorios/relatorios.html` e rode `python tools/gerar_relatorios.py` (visão TIM × VIVO = `_draw`; por célula = `_drawGen`, `S.mode`) |
| `js/sran20.js` | 2,9k · 1,6 MB | Aba 12 · New Site (SRAN20). Núcleo `SRAN20Core`. eRPD carregado fica em `window.TB_ERPD` (também pela aba 14 › 3G) para a aba 6 |
| `js/sran_conv.js` | 1,9k | Aba 14 › 4G puro → SRAN. `SRANCONV` |
| `js/sran_3g.js` | 2,5k | Aba 14 › 3G puro + LTE → SRAN. `SRAN3G` (+ `js/sran_3g_model.js`, 1,5 MB) |
| `js/cfg_inspect.js` | 720 | Aba 14 · leitura/diagnóstico do backup (5900, 5G, LampSite) |
| `js/engsi_core.js` / `js/engsi.js` | 780 / 2,2k | Aba 15 · leitor de ENG-SI sem DOM e tela do banco. `ENGSI_CORE`, `window.ENGSI` |
| `js/mml.js` | 1k | Aba 16 · Comandos MML no arranjo do MAE, tela cheia: site + árvore à esquerda; Resposta/Histórico/Ajuda em cima (barra arrastável); editor (grade de parâmetros + SCRIPT editável ligado ao formulário, ▶ Executar) embaixo. Base única = `PARTS` (comm + enodeb + nodeb). `window.MML` |
| `js/site_edit_core.js` / `js/site_edit.js` | 330 / 1,3k | Aba 17 · Edição de site: núcleo sem DOM (índice do CFGDATA.XML por posição de texto, atributos sob demanda, gera o XML novo por remendo + CRC SHA-256) e a tela (sites no IndexedDB `baselineHuawei.siteEdit`, Object Group/Pesquisa, grade editável com colar/desfazer). `SITE_EDIT_CORE`, `window.SITE_EDIT` |
| `data/mml/<pasta>/` | enodeb, nodeb, gnodeb, comm | Base de comandos RAN20 extraída do software da BTS: `index.json` (comandos/parâmetros) + `help/<id>.json` (ajuda). Gerada por `tools/mml_extract.py <arquivo.csp>[,<outro.csp>] <pasta>` — **não editar à mão** (COMM = `comm.csp,comm2.csp`; eNodeB = `rat_l.csp`, NodeB = `rat_u.csp`, gNodeB = `gNodeB.csp` com as partes .001/.002 juntadas). Enum/switch: `e`/`f` = opções; `ev`/`fv` = número real que o MAE grava (só quando não é a posição) |
| `worker/index.js` + `wrangler.jsonc` + `.assetsignore` | 450 | **Login próprio no Cloudflare**: Worker na frente dos arquivos (`run_worker_first`), sessão 24 h; admins fixos no segredo `USERS`, demais usuários no KV `AUTH` (tela `/admin`), `/senha`, `/login?gerar`, `/login?diag`, `/logout`, `/whoami`. Sem login nada é servido |
| `js/mobile.js` | 140 | CSS para telas ≤ 820 px (todas as abas) |
| `tools/mml_helper_v2.py` | 1,4k | Helper local Python (HTTP 127.0.0.1:8765 → MAE TCP 31114). `VERSION = "3.8"` |
| `tools/instalador_modelo.txt` + `gerar_instalador.py` | — | Geram `tools/Instalar_Helper_MML.bat` (**não edite o .bat à mão**) |
| `google-apps-script/*.gs` | — | Apps Script da planilha (histórico, ENG-SI, filtros de alarmes, regionais). Mudou? O usuário publica **nova versão** da implantação (mesmo /exec) |
| `antigos/` | — | Versões antigas (`index_old.html`, `TELEBIT_RAN_Ferramenta_Huawei_v6_2.html`). Não usadas |

### Base de hardware Huawei (`docs/hw/`)
Resumo dos manuais Huawei da pasta "Material técnico" (Drive TELEBIT): `falhas.md` (LEDs, troubleshooting,
troca de módulo/SFP com MML), `modulos-rf.md` (bandas, potência, CPRI das RRU/AAU/LampSite) e
`gabinetes-energia.md` e `troca-componentes.md` (impacto/tempo de troca de peças de gabinete). **Leia antes de mexer em lógica de hardware, potência, CPRI ou diagnóstico de falha.**
Lacunas (sem lista de alarmes nem guias de BBU) estão em `docs/hw/README.md`.

### Blobs gigantes — não abrir nem imprimir inteiros
Use `grep -n`, `cut -c1-200` ou `sed -n` com faixa. Nunca `cat` nestes (ficam numa linha só, com `// prettier-ignore` acima):
- `js/modelo_bulkload.js`, `js/relatorios_fonte.js`, `js/sran_3g_model.js` (base64).
- `js/sran20.js` (modelos em base64 no começo), tabelas `LEARN`/`SCH` em `sran_conv.js`/`sran_3g.js`, `SAMPLE` em `ca.js`, `BBP_SPECS` em `placas.js`, logo em `doc_mail.js`.
- `index.html` ~490–1110: templates do Baseline (milhares de linhas `MOD …:LocalCELLiD=11,…`).

## 3. Abas (número na tela · id · onde está o código)

O id da aba é `tab-<id>` e o painel `pane-<id>`. Em telas > 820 px as abas ficam numa **barra lateral fixa à esquerda**
(CSS em `css/app.css` após `.app-tab`, script `js/abas_lateral.js`: põe o nome em `<span class="tl">`, `--head-h`, botão `#sideToggle` recolhe — `localStorage` `baselineHuawei.sideMini`); no celular continuam na horizontal (`js/mobile.js`). **Os comentários `<!-- ABA n -->` no HTML têm
números antigos e não batem com a tela** — vale o `<span class="tn">` do botão.

| Nº | id | Nome | Código |
|---|---|---|---|
| 1 | `in` | Entrada & histórico | `js/entrada.js` + `js/mae_bridge.js` |
| 2 | `st` | Status do site (ao vivo: placas, RRU, células, alarmes; refresh 15 s; abre sozinha após a Rodada 2) | `js/site_status_core.js` (núcleo, `SITE_STATUS_CORE`) + `js/site_status.js` (`SITE_STATUS`) |
| 3 | `sw` | BKP, CFGFILE e SW | `js/sw_cfgfile.js` (monta o painel vazio) |
| 4 | `ca` | Inter-Freq & CA · blocos 1–4 CA, 5 NRNFREQ 4G→5G, 6 UTRANNFREQ 4G→3G, 7 Clonar, 8 RNC, 9 5G→4G (NRNFREQ: DLARFCN sempre 634080) | `js/ca.js` (`CA_TOOL`: 1–4 e 7) + `js/irat.js` (`IRAT_TOOL`: 5, 6, 8 e 9; edições em `localStorage` `TB_IRAT_ED_<site>`) |
| 5 | `pl` | Placas & Células + Dimensionamento BBP | `js/placas.js` (`PL_TOOL`) |
| 6 | `ph` | Conexão física (+ caixa RET + Alarmes externos) | `js/placas.js` (parte "CONEXÃO FÍSICA") + `js/ret_ald.js` + `js/almport.js` |
| 7 | `pw` | Potência (RS/PA/PB, 3G MAXPWR, ⟳ Reler potência) | `js/potencia.js` (`PW_TOOL`) + `js/pw_umts.js` + `js/pw_hw.js` (botão Reler em `js/entrada.js`) |
| 8 | `bl` | Baseline (templates) | templates no `index.html` (`#templates`) + `js/baseline.js` |
| 9 | `doc` | Documentação lógica (BULKLOAD + CDD + e-mail) | `js/documentacao.js` + `js/modelo_bulkload.js` + `js/doc_mail.js` |
| 10 | `rs4g` | RanSharing (antes RS_4G; 4G + 3G: TX VIVO, MOU 4G/3G, 7 LTE, 8 criar 3G no site, 9 RNC: A criar 3G + B MOCN) | `js/rs_4g.js` + `js/umts_new.js` |
| 11 | `rs` | Relatórios de KPIs (por célula ou RAN Sharing TIM × VIVO) | iframe com `js/relatorios_fonte.js` (`RS_TAB` em `js/potencia.js`) + `js/kpi_mae.js` |
| 12 | `s20` | New Site (planilha SRAN20) | `js/sran20.js` |
| 14 | `s4g` | 3G/4G puro → SRAN | `js/sran_conv.js` + `js/sran_3g.js` + `js/cfg_inspect.js` |
| 15 | `eng` | ENG-SI | `js/engsi_core.js` + `js/engsi.js` |
| 16 | `mml` | Comandos MML (editor de comandos RAN20: eNodeB, NodeB, gNodeB e BBU/COMM; RNC quando houver o software) | `js/mml.js` + `data/mml/` (`tools/mml_extract.py`) |
| 17 | `ed` | Edição de site (CFGDATA.XML do MAE: MOs em grade, colar do Excel, desfazer, gera XML com CRC) | `js/site_edit_core.js` + `js/site_edit.js` (usa `SRANCONV.sha256` e a base `data/mml`) |

**REGRA FIXA: não existe aba 13.** A numeração pula de 12 para 14. O código remove qualquer aba
com número 13 e mostra um aviso vermelho (`engsi.js` também trava). Nova aba = **18**, 19, …
(Em 12/2026 a aba 2 · Status do site entrou e as seguintes subiram um número: BKP 2→3 … New Site 11→12, 3G/4G→SRAN 12→14, ENG-SI 14→15.)

**Grupos do menu (v8.48):** `<span class="tgrp">` antes do 1º botão de cada grupo (Site carregado · RAN Sharing · Site novo e conversão · Bases e edição).
Aba nova entra no grupo dela. A ordem do array `TABS` (entrada.js) tem de ser a mesma da tela (setas do teclado).

## 4. Como os dados fluem

1. **Rodada 1** (aba 1): o usuário cola (ou o MAE roda) os comandos de leitura → `runAll()` →
   `process()` chama `CA_TOOL.run`, `PL_TOOL.run1`, `PW_TOOL.setText`, `RETALD.setText`.
   A lista de comandos = `PL_TOOL.cmds` (`ROUND1_SECTIONS`) + `CA_CMDS` + extras de Potência/RET
   (montada em `js/entrada.js`, `ALL_CMDS`). **Para uma aba nova precisar de outro LST/DSP na
   Rodada 1, acrescente o comando ali.**
2. **Rodada 2**: gerada pelo `PL_TOOL` (`DSP BRDMFRINFO` por placa, `LST BASEBANDEQM:BASEBANDEQMID=…`,
   `LST ULOCELL:MODE=LOCALCELL,…`).
   Ao processar a Rodada 2 com a aba 1 na tela, a página troca sozinha para a aba 2 · Status do site
   (gancho no `btn2` em `js/entrada.js`; não troca quando o histórico reabre a coleta nem quando outra aba chamou `MAE.loadSite`).
3. **Site carregado**: nome em `#neLbl` (as abas leem com `$("neLbl").textContent.split("·")[0].trim()`).
4. **Parsers de resposta MML**: `PL_TOOL.parseTitled(text, "Título da tabela")` lê tabelas no formato
   do MAE (horizontal). `ret_ald.js` também lê o formato vertical `Chave = valor` (1 resultado só).
5. **Modelos prontos para outras abas**: `PL_TOOL.rsModel()`, `PL_TOOL.powerModel()`,
   `PL_TOOL.exportData()`, `PL_TOOL.cellIds()`.
6. **Histórico**: `localStorage` (`baselineHuawei.historico.v1`) + Google Apps Script (`HIST_URL`,
   também em `window.TB_HIST_URL`). Guarda r1, r2 e as edições de CA, RRU, Potência e Baseline;
   edições nos painéis `ca/ph/bl/pw` salvam sozinhas (`scheduleSave`). Uma aba nova que precise
   sobreviver ao "Abrir" do histórico tem de entrar em `snapshot()` / `openLocal()`.
   **Leitura nova numa aba (colada ou do helper) tem de ir para a coleta** (v8.82): `TB_MANUAL.keep(texto)` / `TB_MANUAL.keepResp(ne, [{cmd, resp}])`
   troca só esses comandos em r1/r2 e salva. Leitura que não é da Rodada 1/2 (RNC, SCN ALD, RanSharing): entrada em `AUX` (entrada.js) +
   `TB_MANUAL.aux(id, ne)` ao gravar e o evento `tb:site-open` para reler. `stAt` = hora do último status.
7. Outros armazenamentos: `localStorage` por módulo (`rs4g.*`, `retald.v1.*`, `swCfgV2`, `engsiCacheV1`),
   IndexedDB no RS_4G (planilha MOU, ENG-SI), planilha Google (abas `sites`, `engsi*`).

## 5. Helper local e execução no MAE

```
Página (GitHub Pages) --HTTP--> helper 127.0.0.1:8765 --TCP 31114--> MAE 10.220.30.9 e MAE 10.220.50.9 (só na VPN)
```
- **Duas gerências (helper 3.7)**: `MAE_LIST` / `--mae IP:PORTA,IP:PORTA` (padrão `10.220.30.9:31114,10.220.50.9:31114`).
  `MultiMML` entra em todas com o mesmo usuário (basta uma aceitar), junta o `LST NE` (campo `mae` em cada NE) e manda `/run`
  e os jobs para a gerência onde o NE está — a página não muda nada para rodar comando. A 1ª é a principal (SFTP/PM/KPIs).
  `/status` e `/login` devolvem `maes: [{name, addr, logged, user, error, ne}]`. `/login` com `only: "<nome>"` (3.8) entra só
  naquela gerência com usuário/senha próprios (linha "Outra gerência" do painel); jobs usam o login da gerência do NE. Servidores de arquivo/FTP dos sites da gerência nova
  (aba 3) ainda são os da 30.9 — confirmar os IPs antes de usar BKP/DLD nos sites novos.
- `window.MAE.api(path, body)` chama o helper; `MAE.state()`, `MAE.loadSite(ne)`, `MAE.setBusy()`, `MAE.log()`.
- Rotas principais: `/login`, `/ne`, `/run` (lote de comandos), `/job/start|status|stop|list|file`
  (tarefas longas em segundo plano), `/file-server/*`, `/sftp/*`, `/secret/set|clear`, `/local/*`, `/pm/*`.
  Tabela completa no README.
- Pseudo-comandos: `#WAIT n`, `#UNTIL CMD | regex`; linhas `//` são ignoradas.
  No `/job`: `#NODEINFO #COLLECT #FSPREP #FSFETCH #SAVE`.
- Versão mínima exigida por recurso: painel 2.1, SFTP 2.2, jobs/BKP 3.4, janela "Escolher pasta" 3.5 (as abas avisam "helper antigo").
- **Mudou o helper?** Suba `VERSION` (e `CFG.latest` no `js/mae_bridge.js`, que mostra o aviso "⬇ Atualizar helper" na aba 1), rode `python tools/gerar_instalador.py` e faça commit do
  `.bat` gerado junto. O helper não pode ter linha começando com `'@`.
- `ALLOWED_ORIGINS` do helper: `https://eudenes.github.io`, `https://baseline-huawei.eng-eudenes.workers.dev` (Cloudflare), `null` (file://) e localhost. Endereço novo do site = acrescentar aqui e gerar o instalador.
- Para um script novo ganhar **▶ Executar no site**, inclua o campo em `FIELDS` do `js/mae_exec.js`
  (`id` do textarea/pre, `after` = id do botão Copiar, `name`; opções `guard`, `askOnFail`,
  `retry`, `site`, `label`, `pingOnly`, `own` = roda no NE de `site()` sem exigir a Entrada, ex.: RNC).
- Linha `//SE FALHAR: CMD;` logo abaixo de um comando = alternativa automática se ele falhar (`guardAlt`).

## 6. Regras de segurança e de operação (não quebrar)

- **Senhas**: nunca no código, repo, `localStorage`, log, TXT ou tela. Sempre exibir
  `PWD="********"`. Senha padrão fica só no helper (`senha_padrao.dat`, DPAPI); a página manda o
  marcador `__SENHA_SALVA__`. Login do MAE: senha só na memória do helper.
  **Exceção (v8.27): os botões de copiar comando levam a senha real digitada no campo** (SW, DLD CFGFILE
  e backup XML BKP/ULD CFGFILE, via `copyWithPwd`), para colar e rodar no site sem redigitar. Só a cópia;
  tela, logs e exportação continuam mascarados. Sem senha digitada, não copia (avisa "Digite a senha");
  nunca copia o marcador.
- Comandos de alteração (`ADD/MOD/RMV/SET/ACT/DLD/RST/BLK/UBL/STR/STP`) pedem confirmação antes de rodar.
- `ACT SOFTWARE` / `ACT CFGFILE` reiniciam o site: exigem digitar `ATIVAR <NE>`.
- `DLD/SPL/ULD` (site usa FTP/SFTP) vêm precedidos de `SET FTPSCLT:ENCRYMODE=Plaintext;`.
- `DLD SOFTWARE`, `ACT SOFTWARE`, `BKP CFGFILE` só terminam com **`Status = Success`**
  (`Progress = 100%` sozinho fica 99%). Percentual só da linha `Progress = N%`.
- Site **3G puro (WCDMA)**: o comando do site usa `IP="10.220.30.134"`, `USR="ftpuser"`; o lado do PC
  continua em `10.220.30.9`.
- Scripts com MOD de potência: primeiro as células que **baixam**, depois as que sobem.
- Nada de dados de clientes/sites reais novos embutidos sem o usuário pedir (os modelos atuais são intencionais).

## 7. Padrões de código

- Cada módulo é um IIFE `(function(){ "use strict"; … })();` com `var $ = id => getElementById`
  e `esc()` para HTML. Estilo ES5 (`var`, `function`), com `async/await` pontual. Siga o mesmo.
- Abas novas: o HTML do painel é **montado pelo próprio JS** (`pane.innerHTML = …`), com o CSS injetado
  num `<style>` prefixado por `#pane-<id>` e usando as variáveis do tema (`--c-bg`, `--c-surface`,
  `--c-border`, `--c-text`, `--c-muted`, `--c-accent` #c7000b, `--c-ok`, `--c-warn`, `--mono`…).
  Classes prontas: `.card`, `.muted`, `.primary`, `.ghost`, `.sm`, `.danger`, `.msg ok|warn`.
- Módulo exporta uma API mínima em `window.X` (e `_t: {…}` para testes/depuração).
- Lógica pesada **sem DOM** num núcleo separado que roda no node
  (`if (typeof module !== "undefined" && module.exports) module.exports = …`), como
  `sran_conv.js`, `sran_3g.js`, `engsi_core.js`, `sran20.js`.
- Bibliotecas em `js/lib/` (sem CDN): SheetJS `xlsx@0.18.5` (`window.XLSX`) e JSZip `3.10.1` (`window.JSZip`).
  `.gz` via `DecompressionStream` (Chrome/Edge). Tudo roda no navegador; arquivos não saem do PC.
- Textos da interface curtos, diretos, em PT-BR, explicando o que o botão faz e o que vem a seguir.

## 8. Checklist para criar uma aba nova (ex.: aba 16)

1. Botão em `<nav class="app-tabs">`: `id="tab-xx"`, `aria-controls="pane-xx"`, `<span class="tn">16</span>`
   e `<span class="bdg" id="bdg-xx">` (nunca 13).
2. Painel vazio antes de `</main>`: `<div class="pane scB" id="pane-xx" role="tabpanel" aria-labelledby="tab-xx" hidden></div>`.
3. Acrescentar `"xx"` no array `TABS` de `js/entrada.js` e, se precisar,
   um gancho em `show()` (`if (t === "xx" && window.XX) window.XX.onShow();`).
4. `js/xx.js` (IIFE, monta o painel) e `<script src="js/xx.js?v=AAAAMMDDa"></script>` no fim do `index.html`
   **depois** das dependências (`js/mae_bridge.js`, `js/sw_cfgfile.js`, `js/sran_conv.js` etc.). CSS da aba: injetado pelo JS com prefixo `#pane-xx`, só com variáveis do tema e os botões padrão.
5. Seção no README.md (o subtítulo do cabeçalho é uma frase fixa; as abas só aparecem no menu lateral).
6. Comandos de leitura extras → Rodada 1 (`ALL_CMDS`) ou botão "Ler do MAE" próprio.
7. Scripts executáveis → `FIELDS` do `js/mae_exec.js`.

## 9. Como conferir uma mudança (não há testes automatizados)

```bash
for f in js/*.js; do node --check "$f"; done                    # sintaxe de todos os .js
node -e "require('./js/sran_conv.js');require('./js/sran_3g.js');require('./js/engsi_core.js');require('./js/sran20.js');console.log('núcleos ok')"
python -m py_compile tools/mml_helper_v2.py
npx prettier@3.3.3 --check --print-width 140 --trailing-comma none --arrow-parens avoid --quote-props preserve js/<arquivo>.js
```
- Abra o `index.html` no navegador (senha `admin`), clique **Exemplo SR-CUEC51** na aba 1 e passe por todas as abas: o console não pode ter erro.
- Teste de núcleos com arquivos reais (backup, eRPD, ENG-SI) só se o usuário anexar — não há amostras no repo.
- Comandos contra o MAE só o usuário roda (precisa da VPN). Descreva o roteiro de teste no fim.

## 10. Git

- Branch padrão `main` (publica no Pages). Histórico recente: commits diretos na `main` e PRs de
  branches `claude/*`. O usuário tem pedido **direto na `main`**; na dúvida (mudança grande ou arriscada), pergunte.
- Mensagem de commit em PT-BR, no formato `Área: o que mudou` (ex.:
  `Potência: considera o CRS Power Boosting no RS…`, `RET: remover RET (RMV RET) no bloco 1…`).
- Clone raso: use `git fetch --depth=N` limitado; push com `-c push.negotiate=true`.
- Sempre atualizar o README.md quando o comportamento de uma aba mudar.

## 11. Contexto do negócio (para entender os pedidos)

- Operadoras: **TIM** (cedente) e **VIVO**; RAN Sharing 4G TIM × VIVO (MOCN/MORAN), planilha MOU.
- MAE = gerência Huawei (MML NBI). Huawei descontinuou no MAE a conversão 3G/4G puro → SRAN:
  a aba 14 faz isso (4G puro: backup `ENBCFG.XML` → SRAN; 3G puro + LTE: FullScript a partir de modelo).
- eRPD = planilha de RF das células; ENG-SI = planilha de IPs (aba PROJETO LÓGICO AUTOMÁTICO).
- Nomes de site: `SR-XXXX01` (SRAN), prefixos `SN-`, `4G-`, `3G-`… Versões: RAN18 SPC220, RAN19 SPC260, RAN20 SPC270.
- Pastas de trabalho: OneDrive da empresa (pasta 2026 › `<SITE>`), servidor de arquivos `10.220.30.9`
  (`/ftproot/ronaldinho/BKP/`, `/ftproot/ROSA/Software/`).

## Cache dos .js (regra fixa)

- Os `<script src>` e o `<link>` do `css/app.css` no index.html têm `?v=AAAAMMDDx`. **Mudou um .js/.css? Suba o `?v=` dele** — senão o navegador continua com o arquivo velho mesmo com a versão nova no selo.

## Versão do site (regra fixa)

- O selo no rodapé (abaixo do ©) mostra a versão (`SITE_VERSION` em `js/versao.js`).
- **Toda publicação** sobe o número depois do ponto em +1 (7.8 → 7.9 → **7.10** → 7.11 …; nunca pula para 8.0 sozinho).
  A versão inteira (8.0, 9.0) só muda quando a Mayra disser que é uma mudança muito grande. Sobe em DOIS lugares, sempre iguais:
  `SITE_VERSION` em `js/versao.js` e `"v"` no `version.json`. Diga à Mayra o número novo ao publicar.
- A página confere o `version.json` (ao abrir, a cada 5 min e ao voltar para a aba); se houver versão
  mais nova, o selo fica laranja ("v6.5 → v6.6 ⟳") e um clique recarrega.

## ENG-SI nas abas New Site e 3G/4G puro → SRAN (v6.7)

- Os IPs vêm do banco da aba ENG-SI: `window.ENGSI.sranSites(nomesDoErpd)` devolve um `Map` no formato do
  `SRAN20Core.parseENGSI` (só TIM, linha atual; `fromDb:true`; casa SR-XXX × XXX pelos nomes do eRPD).
  `ENGSI.stamp()` muda quando o banco recarrega — as abas releem a cada 3 s.
- ENG-SI solta na aba continua aceita e vale por cima do banco (conflitos aparecem no resumo).
- O eRPD continua sendo arquivo.

## Aba 17 · MOs que nascem com a célula (v8.45 — EM TESTE, revisar com o usuário)

- `site_edit.js` › `cellFamily()`: ao adicionar/apagar Cell (LTE), NRCell ou NRDUCell, vão junto as MOs da mesma seção cujo 1º
  atributo é a chave da célula, com o mesmo nº de instâncias em todas as células do XML e **sem comando ADD** na base `data/mml`
  (só SET/MOD/LST = o eNodeB/gNodeB cria sozinho no ADD CELL). Linhas novas ligadas: `S.ed.add[i].link` (id da Cell nova) + `lk` (chave);
  `genXml()` grava a chave da Cell nelas.
- Ficam de fora (aviso na tela): MOs com ADD próprio (CellOp, EuCellSectorEqm, CellQciPara…) e as que só existem em parte das células.
- O usuário vai testar no MAE (Check NE Data / importar o XML). Se o MAE reclamar, revisar o critério aqui — pergunte o resultado.

## Aba 17 · grupos de abas (v8.52)

- `GR` em `site_edit.js`, `localStorage` `baselineHuawei.siteEdit.groups.v1`: `[{id, name, mos:["<seção>:<MO>"]}]` (a ordem de `mos` = ordem de abertura).
  Desde a v8.53 a fonte é a nuvem: Worker `/api/grupos` (`gruposApi`), KV `AUTH`, uma chave `g:<id>` por grupo (apagado = `del:true`); o localStorage é
  cópia/fila (`dirty`). `grSave(g)` marca e sobe, `grSync()` busca. KV grátis: 1.000 listagens e 1.000 gravações/dia — não sincronizar em laço.
  Modelo inicial `GR_INTEG` = PPT “Ajustar parâmetros para integração”. `sortable()` = arrastar (abas do editor e lista do grupo).

## Aba 17 · sites na nuvem (v8.60)

- Worker `/api/sites` (`sitesApi`), KV `AUTH`: `x:<sha256>` = XML original em gzip (imutável, dividido entre sites) e `s:<id>` = `S.ed` em JSON com o
  resumo em metadata (`at` = versão, `prev` = de qual versão partiu, `own`, `by`, `x`; apagado = `del:true` por 30 dias). Gravação com `base`; 409 = conflito.
- Página: bloco “nuvem” do `site_edit.js` (`CL`, `S.cl`). IndexedDB é cópia/fila (`cl.dirty`); conflito vira item “(cópia)”. KV grátis: 1.000 gravações e
  1.000 listagens por dia — manter `CL_GAP` e o intervalo do `clSync`; o `clWatch` usa leitura simples (`meta=1`).
- `S.ed` guarda posições do texto original: só vale com o XML do mesmo hash. Nunca gravar XML ou dados de site no repositório.

## Histórico compartilhado com chave (v8.49)

- No Cloudflare `TB_HIST_URL` = `/api/hist` (Worker `histProxy`): exige sessão e acrescenta `?k=HIST_KEY`. O Apps Script (`temAcesso_`) só cobra
  a chave se existir a propriedade `CHAVE`. Fora do Cloudflare o endereço do Google é direto e sem chave.
- **Nunca** pôr a chave no código, no repo ou na página. Passo a passo de ligar/desligar: README › Login no Cloudflare.

## Tabelas padrão (regra fixa, v7.42)

- Toda tabela nova dentro de uma aba já ganha sozinha o padrão do `js/tabelas.js` (▾ ordenar/filtrar, Pesquisar/Copiar, largura de coluna, canto ↘). **Não** crie ordenação/filtro próprio — monte `<table>` com `<thead>` e uma célula por coluna em cada linha (colspan só na linha de aviso "nenhum dado").
- Linhas reordenadas na tela: identifique a linha por `data-*` (nunca pelo índice do `<tr>`).
- Tabela que não pode ganhar o padrão (prévia de print, layout): `data-tbx="off"`.
- Caixa de comandos de leitura → caixa de respostas: clique no comando leva à resposta (`PAIRS` ou `.cmd-block > pre` com textarea ao lado / `data-resp`). A caixa de respostas deve ter altura parecida com a lista de comandos.

## Código: formatação, comentários e nomes (regra fixa, v7.45)

- **Todos** os `.js` estão formatados com **Prettier 3** (`printWidth 140`, `trailingComma none`, `arrowParens avoid`,
  `quoteProps preserve`, aspas que o arquivo já usa). Linhas de dados gigantes ficam numa linha só com
  `// prettier-ignore` acima. Mantenha assim (rode o Prettier no arquivo que mexer).
- Todo arquivo começa com um comentário dizendo **o que ele é** (aba, papel, o que exporta).
- Toda função com mais de ~5 linhas tem um comentário `//` logo acima dizendo **o que faz e para quê** (PT-BR, linguagem de RF).
  Regra de negócio no meio do código (ordem de MOD, limites da doc Huawei…): comentário na linha.
- Nomes curtos de estado (`S`, `M`, `K`, `R`, `ed`, `cur`…) são explicados num **glossário** comentado logo acima da
  declaração, no topo de cada módulo grande (`rs_4g`, `site_status`, `potencia`, `placas`, `ca`, `irat`, `engsi`, `entrada`).
  Variável nova de estado: nome descritivo ou entrada no glossário.

## Tela nova ou mudança de tela: LEIA `docs/ui-padrao.md` ANTES (regra fixa, v7.50)

- O usuário cobra padrão de qualidade internacional e o mesmo visual em todas as abas. Antes de escrever HTML/CSS de tela,
  leia `docs/ui-padrao.md`, abra a aba de referência (3 · BKP/SW e 16 · Comandos MML) e, se ele mandou print do MAE, copie o arranjo.
- Depois de pronto: tire print (Playwright) e confira contra a referência antes do commit.

## Visual: botões, cores, estilos (regra fixa, v7.45)

- **Botões**: só `.primary` (vermelho, ação principal), `.ghost` (cinza, secundária), `.danger` (contorno vermelho,
  apagar/parar), `.run` / `.mae-run` (verde, só "▶ Executar no site") + `.sm` (pequeno). Definidos uma vez no fim do
  `css/app.css`. Não crie outro estilo de botão nem estilize `button` dentro de uma aba.
- **Cores**: use as variáveis do `:root` (`--c-text`, `--c-muted`, `--c-border`, `--c-accent`, `--c-ok`, `--c-warn`,
  `--c-danger`, `--c-info`, `--c-link`, `--c-faint`…). Cor literal só para dados (paleta dos basebands, canvas dos prints,
  gráficos). Cor nova só se não houver uma parecida.
- **Estilos**: nada de `style="…"` fixo no HTML/JS — use uma classe do componente ou um utilitário `u-*` do `css/app.css`
  (`u-fs-12`, `u-mt-8`, `u-c-c-danger`…). `style` só para valor calculado em tempo real (largura de barra, cor por dado).
- **Estado vazio**: aba inteira sem dados = `.empty-pane` (com botão "Ir para Entrada"); card/tabela sem dados = `.empty-note`.
