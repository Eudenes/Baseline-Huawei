# Baseline-Huawei

Ferramenta publicada em https://eudenes.github.io/Baseline-Huawei/

## Executar no MAE (aba Entrada)

- **DSP CLKSTAT (v7.40)**: saiu da Rodada 1 (sem parâmetro dá erro) e vai na **Rodada 2** como `DSP CLKSTAT:SRN=<srn>,SN=<slot>;` da placa de controle ativa (UMPT/LMPT/WMPT/GTMU/MDUC) lida no DSP BRD — o mesmo comando da aba 2 · Status do site.
- **DSP CLKSTAT na Rodada 1 (v7.43)**: pelo **Executar no MAE**, o `DSP CLKSTAT:SRN=<srn>,SN=<slot>;` entra sozinho na Rodada 1 logo depois do `DSP BRD`, com a placa de controle lida nele — o Sincronismo da aba 2 já aparece na 1ª carga. Nesse caso a Rodada 2 não repete o comando (colando à mão, ele continua na Rodada 2). A leitura ao vivo da aba 2 também faz o mesmo: na 1ª leitura de um site, roda o CLKSTAT logo em seguida ao DSP BRD (antes só na leitura seguinte, 15 s depois).

- **Tempo por comando (v7.39)**: cada linha do log mostra quanto o comando levou, e no fim de cada rodada sai "⏱ média s/comando · mais lentos". O tempo é da resposta do MAE/site; o helper só espera ~0,1 s depois do `--- END`. Média alta em todos = MAE/rede lentos; poucos comandos com muito tempo = esses comandos (ex.: DSP de RET/VSWR/GNSS em site com problema).

O painel **Executar no MAE**, no topo da aba **Entrada & histórico**, roda os comandos da
Rodada 1 e da Rodada 2 direto no site, **um comando por vez** (cada um só sai depois que a
resposta do anterior terminou), cola as respostas nas caixas e clica em processar sozinho.

O navegador não consegue abrir conexão Telnet/TCP, por isso existe um **helper local** em
Python que faz a ponte:

```
Baseline (GitHub Pages) --HTTP--> helper no PC (127.0.0.1:8765) --TCP 31114--> MAE (10.220.30.9)
```

### Instalar o helper (uma vez em cada computador)

1. Abra o Baseline → aba **Entrada**. Com o helper offline aparece **Instalar neste PC (1ª vez)**.
2. Clique, abra o arquivo baixado `Instalar_Helper_MML.bat` e aguarde o **PRONTO** (se o
   navegador ou o Windows avisar sobre o arquivo, escolha *Manter* / *Executar assim mesmo*).
   - Ele instala o Python sozinho (winget) se o PC não tiver.
   - Copia o helper para `%LOCALAPPDATA%\MML_Helper` e o coloca para **iniciar sozinho com o
     Windows, sem janela**.
   - Cria o link `mmlhelper://` usado pelo botão **Iniciar helper** da página (caso ele seja fechado).
3. Pronto: nos próximos acessos o painel já abre com *helper OK*.

Para atualizar: quando o helper do PC é mais velho que o publicado (`CFG.latest` no `js/mae_bridge.js`), a aba **Entrada** mostra o aviso com o link **⬇ Atualizar helper** — baixe, abra e espere o “PRONTO” (o instalador para o helper antigo e liga o novo).
Para remover: `Instalar_Helper_MML.bat remover`.

> `Instalar_Helper_MML.bat` é gerado a partir de `tools/instalador_modelo.txt` +
> `tools/mml_helper_v2.py`. Depois de mexer no helper rode `python tools/gerar_instalador.py`.
> `Iniciar_Helper_MML.bat` continua disponível para rodar o helper manualmente (com janela).

### Usar

1. Conecte a VPN da operadora (o MAE só responde dentro da rede).
2. Abra o Baseline → aba **Entrada**. O painel mostra *helper OK*.
   - Se o Chrome/Edge perguntar se o site pode acessar a **rede local**, clique em **Permitir**.
3. Informe usuário e senha do MAE → **Conectar**. A lista de sites (LST NE) é carregada.
4. Busque o site (ex.: `SR-TJMO01`) → **Confirmar: Rodada 1 + Rodada 2**.

Outros botões: **Só Rodada 1**, **Parar** (para depois do bloco de comandos atual) e
**Exportar log (.txt)** (log + respostas completas).

Segurança:
- A senha vai só para o helper e fica **apenas na memória** dele (nunca em disco, nem no
  navegador). Só o usuário é lembrado no navegador.
- O helper só aceita pedidos desta página (eudenes.github.io), de `localhost` ou do
  `index.html` aberto do disco.
- Se houver comandos de alteração (`ADD/MOD/RMV/SET/ACT/DLD/RST/BLK/UBL/STR/STP`), o painel
  pede confirmação antes de rodar. Se o `REG NE` falhar, a execução para com a mensagem do MAE.

Com o helper fechado o painel mostra *helper offline* e o resto do Baseline funciona normalmente.

### Pseudo-comandos do helper

O MML Huawei não tem comando de espera; o helper entende duas linhas especiais:

- `#WAIT 30` — espera 30 segundos.
- `#UNTIL DSP SOFTSTATUS:; | 100%` — repete o comando a cada 20 s até a resposta casar com a
  expressão (no máximo 30 min).

Linhas começando com `//` são ignoradas.

### Opções do helper

```
python mml_helper_v2.py --mae 10.220.30.9:31114   # outro MAE
python mml_helper_v2.py --port 8765               # outra porta local
```

## Status do site (aba 2)

Painel ao vivo do site: placas, rádios, células no ar e alarmes ativos. Precisa do helper ligado e do login no MAE
(aba 1 · Executar no MAE).

- **Quando roda:** ao abrir a aba atualiza na hora; com a aba aberta, atualiza **a cada 15 s** (anel com a
  contagem regressiva no topo). Aba fechada ou navegador minimizado = não consulta o MAE. **Pausar** para o
  automático (fica salvo); **⟳ Atualizar agora** relê tudo, inclusive os comandos de configuração.
- **Rodada 1** (aba 1) já inclui **todos os comandos desta aba** (`LST ALMAF`, `DSP BRD/RRU/CELL/ULOCELL/NRCELL/NRDUCELL`,
  `DSP CELLUECNT`, `DSP VSWR`, `DSP CLKSTAT`, `DSP GNSS`, `LST ALMPORT`…). Ao terminar a coleta, a aba já mostra a
  **foto do site na hora da coleta** (aviso azul e "Foto da coleta · data" no topo) e essa foto vai junto para o histórico.
- **Sem VPN / sem MAE** (ex.: abrindo o histórico em outro computador): a aba mostra a foto da última coleta salva.
- **Navegador cheio** (histórico local grande): a Rodada 2 não se perde — as coletas antigas que já estão na nuvem saem
  só deste navegador (continuam abrindo pelo histórico) e a coleta atual, com a Rodada 2, é salva e enviada.
  Com o helper e o MAE ligados, a leitura ao vivo substitui a foto. Coletas antigas (antes da v7.1) só têm alarmes e células.
- **Ao terminar a Rodada 2** na aba 1 (colada à mão ou pelo *Executar no MAE*), a tela vai sozinha para esta aba.
- **Site:** segue o site carregado na aba 1; clique no nome no topo para digitar outro (lista de NEs do MAE). Se o
  MAE estiver ocupado com outra tarefa, espera e tenta de novo em 3 s.
- **Comandos a cada leitura:** `LST ALMAF:;` · `DSP BRD:;` · `DSP RRU:;` · `DSP CELL:;` · `DSP ULOCELL:;` ·
  `DSP NRCELL:;` · `DSP NRDUCELL:;` · `DSP CELLUECNT:;` · `DSP NRCELLUENUMBER:;` · `DSP CLKSTAT:SRN=0,SN=<slot>;` · `DSP GNSS:;` · `DSP VSWR:;` · `DSP RET:;` · `DSP RETSUBUNIT:;` · `LST LICENSECTRL:FUNCTIONTYPE=eNodeB;`. **Só na 1ª leitura do site**
  (nomes): `LST RRU:;` · `LST ULOCELL:MODE=ALLLOCALCELL;` · `LST NRDUCELL:;` · `LST ALMPORT:CT=ALL;`. Comando que o site não suporta (ex.: 5G num site sem NR) é pulado nas atualizações automáticas.
  Lista em `CMDS` de `js/site_status_core.js`.
- **Status da Licença (v8.0):**
  - *Licença de emergência* (`LST LICENSECTRL:FUNCTIONTYPE=eNodeB;`): `Emergency Switch State` (ON em laranja,
    e entra na linha do topo como atenção), `Remaining Emergency Times` e `Remaining Emergency Days`.
  - *CHK DATA2LIC* (`CHK DATA2LIC:;`, lido na 1ª leitura e de novo depois de ativar/desativar a emergência): uma linha por
    *Check Result* (verde se "not out of range") e, quando houver, a tabela **Itens acima do licenciado** (License Identifier,
    License Item, Allocated × MO Amount em vermelho, MO Information). Com pendência, entra na linha do topo como atenção.
  - **⚡ Ativar emergência** roda `SET LICENSECTRL:FUNCTIONTYPE=eNodeB;` e **Desativar** roda `SET LICENSECTRL:SWITCH=OFF,FUNCTIONTYPE=eNodeB;`,
  (**Desativar emergência**), os dois com confirmação (a de ativar lembra quantas ativações restam, pois são limitadas). Ativar fica travado com o
  switch já ON ou sem ativações restantes. Depois do SET a aba relê o status sozinha. Desativar só libera com o switch ON. Os dois ficam travados
  enquanto uma leitura roda e na "foto" da coleta (sem leitura ao vivo). v8.16: antes ficavam sempre cinza — o card era desenhado durante
  a leitura e não era redesenhado no fim.
- **Topo:** nome do site, selo *Site OK* / *Atenção* / *Falha* e uma linha com o que está errado
  (ex.: "3 rádio(s) fora · 9 célula(s) 4G fora · 2 placa(s) com alarme").
- **Hardware (DSP BRD):** Cab / Sub / Slot, Config Type, Availability Status e Alarm Status, separado em placas da
  BBU e rádios (RRU/RFU/AAU, com o **RRU Name** do `LST RRU`). Fora = Operational State Disabled ou
  Availability Status com falha (Failed, Communication lost, Not installed…); atenção = Alarm Status diferente de
  Normal ou placa bloqueada. ⚠ n = alarmes do LST ALMAF com local naquela placa/rádio — clique no ⚠ n para
  rolar até a tabela de alarmes e piscar (em amarelo) os alarmes daquela placa/rádio.
- **Células:** ID, Name e o estado — 4G `Cell instance state` (Normal = no ar; motivo no mouse), 3G
  `Local Cell Status` (frequência em MHz — 2100, 1900, 1800, 850, 900… — pelo `DL Frequency Channel Number` do `DSP ULOCELL`, no lugar do nome; **Cell ID NULL** = célula sem setup na RNC → vermelha "Fora da RNC", mesmo com `Local Cell Available`), 5G `Cell Available State` + `NR Cell State` (DSP NRCELL) e
  `NR DU Cell State` (DSP NRDUCELL) — tudo OK mostra "Normal" (detalhe no mouse). Ao lado do estado, **usuários
  agora**: 4G `Cell Total Counter` e `Cell CA Counter` (DSP CELLUECNT); 5G `Total RRC Number` (DSP NRCELLUENUMBER, tabela
  por célula). O título de cada tecnologia mostra a soma (👤). 3G não tem (a informação fica na RNC).
  Célula fora do ar mostra, embaixo do estado, o motivo curto do `Reason for latest state change` (texto todo no mouse):
  Sem licença (config. não aplicada) · Sem licença de banda / de nº de células / de potência / NB-IoT · BBP não suporta a célula ·
  Banda base insuficiente · RRU sem portadora livre · Potência acima da RRU · Freq./banda não suportada pela RRU ·
  Teste de canal da RRU em andamento · Link S1 com falha · Sem informação. Motivo novo aparece com o começo do texto
  (para incluir, some a regra em `REASONS` no `site_status_core.js`).
- **Alarmes (LST ALMAF):** tabela no estilo do Current Alarms do MAE — Severity (cor), ID, Alarm name, Alarm raised
  time, Location info, Special info e Special info1, uma linha por alarme (texto longo cortado; data completa e há quanto
  tempo no mouse). Clique na linha para abrir os campos completos (e a categoria/CSN). Contadores Critical/Major/
  Minor/Warning no título. Campos `NULL` não aparecem. **Clique no título de uma coluna** para ordenar (de novo
  inverte, a 3ª volta ao padrão: severidade e mais recente); **arraste o título** para mudar a ordem das colunas. Para ver o detalhe cortado, **puxe a borda direita do título** para alargar a coluna (a tabela rola na horizontal) ou dê **duplo clique na borda** para ajustar ao texto mais longo; as larguras ficam salvas no navegador e "padrão" volta tudo.
  Ordem e ordenação ficam salvas neste navegador; **padrão** (no canto da tabela) desfaz.
- **Alarmes externos (Extend Alarm):** o nome vira "Extend Alarm - <nome>" pelo ID da porta (o `LST ALMPORT` mostra
  o ID de cada porta): 65201 PORTA ABERTA · 65202 FALHA DE AC · 65203 BATERIA EM DESCARGA · 65204 FALHA DE RETIFICADOR ·
  65205 SENSOR DE FUMAÇA · 65206 TEMPERATURA ALTA · 65207 EXAUSTOR 1 · 65208 DISJUNTOR CONSUMIDOR · 65209 DISJUNTOR GERAL ·
  65210 FALHA NA FONTE CC · 65211 BATERIA LITIO DESLIGADA · 65212 BATERIA LITIO DESCARREGADA · 65213 FALHA AR CONDICIONADO 01 ·
  e, nas BTS5900, 65214 a 65232 (ar-condicionado 02, AC em concentrador/LVD/FCC, bateria de lítio, GMG, fusível CC, incêndio, 65232 Falha no PLC…).
  ID fora da lista: usa o User Label da porta (se houver) ou mostra "Extend Alarm (ID n)". Tabela em `EXT_ALARMS` de
  `js/site_status_core.js`.
- **VSWR (DSP VSWR):** RRU (Cab/Sub/Slot + RRU Name), porta TX em letra, como está na RRU em campo (TX 0 = A, 1 = B … 7 = H; v7.12), VSWR (vermelho a partir do limiar `VSWR alarm
  threshold` do LST RRU — padrão 1,5; amarelo 0,1 abaixo) e hora do teste. **▶ Testar VSWR** roda
  `STR VSWRTEST:TMODE=SINGLE_ARFCN;` (pede confirmação; tarefa no helper ≥ 3.4, espera `Status = Success`, 1–2 min),
  mostra o progresso e o resultado (coluna *Último STR*) e relê o DSP VSWR. Durante o teste a atualização automática para.
- **Sincronismo (DSP CLKSTAT + DSP GNSS):** Current Clock Source (+ estado) e PLL Status (Locked = OK). Se a fonte for
  GNSS: GPS Satellites Traced (amarelo com menos de 4), Antenna Latitude/Longitude em graus (o MML dá em 1e-6 grau:
  -29097600 → -29.097600) e link **mapa ↗** (Google Maps). O slot do `DSP CLKSTAT` é o da placa de controle (UMPT/LMPT…)
  achada no DSP BRD; na 1ª leitura vai sem parâmetro.
- **Limpar alarme (ícone de borracha na linha):** roda `RMV ALMFLT:CSN=<CSN>;` no site, com confirmação (o CSN vem do
  cabeçalho `ALARM <CSN> …` do LST ALMAF), registra em *Eventos desta sessão* e relê os alarmes. Se a falha continuar,
  o site gera o alarme de novo.
- **RET (DSP RET + DSP RETSUBUNIT):** ID (Device No.), Device Name e status (Online Status; falha de consulta em vermelho).
- **Filtros de alarmes (⚙ Filtros) — compartilhados:** o que bate com um filtro ativo some da lista e não conta no
  status (*mostrar filtrados* exibe de novo). Tipos: *Qualquer campo contém*, *Alarm name contém*, *ID do alarme =*.
  Padrão: qualquer campo contém **X2** (X2 Interface Fault, gNodeB X2 e SCTP com Service Type=X2-AP). O botão
  **ocultar** em cada alarme cria o filtro pelo ID. Os filtros ficam na **planilha do histórico** (aba
  `alm_filtros`) e valem para **todos** que usam a ferramenta, em todos os sites; cada filtro mostra quem mexeu por
  último (usuário do MAE). A aba relê a lista ao abrir (no máximo 1 vez por minuto); a cópia do navegador
  (`siteStatus.filtros.v2`) é usada se a planilha estiver fora.
  **Instalação (uma vez):** no projeto do Apps Script da planilha, crie o arquivo `AlarmFiltros.gs` com o conteúdo
  de `google-apps-script/AlarmFiltros.gs`, atualize o `Historico.gs` (2 linhas `alm_`) e publique em
  **Implantar › Gerenciar implantações › ✎ › Versão: Nova versão › Implantar** (o endereço /exec continua o mesmo).
  Enquanto isso não for feito, a aba avisa "ainda não tem os filtros compartilhados" e os filtros valem só no navegador.
- **Eventos desta sessão** (o que mudou entre leituras) e **Comandos e respostas brutas** ficam recolhidos no fim.

### Copiar para o WhatsApp (v7.8)
- **📋 Copiar** em cada quadro (só o site, a hora e o conteúdo do quadro) e **📋 Copiar tudo** na barra do site (com OK/Atenção/Falha): copia como texto. Tabelas vão num bloco ```` ``` ```` (fonte fixa
  no WhatsApp) com as colunas alinhadas pelo maior valor; alarmes vão em lista (🔴 Critical · 🟠 Major · 🟡 Minor · 🔵 Warning).
- **🖼 Imagem** em cada quadro e **🖼 Copiar como imagem** na barra do site (v8.0): mesmo conteúdo em PNG com a logo da Telebit,
  no visual dos prints da aba 9 (copia para a área de transferência; se o navegador não deixar, baixa o PNG).
- Selecionar linhas de uma tabela com o mouse e dar Ctrl+C também copia já alinhado (só as linhas marcadas, com o cabeçalho).
- **VSWR** copiado leva só RRU, RRU Name, porta TX e VSWR — o limiar, a hora do teste e o *Último STR* ficam só na tela (v7.10).

## Inter-Freq & CA (aba 4) — blocos

- **Site só 3G** (sem `LST CELL`, só `LST/DSP ULOCELL`): a aba não fica mais vazia. Os blocos 1 a 7 (dependem das células LTE) ficam ocultos com um aviso, e o bloco **8** (vizinhança 3G na RNC: consulta, 3G→4G e 3G↔3G) funciona normalmente.
- **8.3 · + Coluna (EARFCN 4G manual)**: informe o DL EARFCN da frequência de adjacência (e o EMEASBW, ou deixe "auto pela banda": 700 → D50, 1800/2600 → D100, 2100 → D75). A coluna entra marcada **MANUAL** com ADD em todas as células 3G; clique na célula para tirar/pôr, **todas**/**nenhuma** valem para a coluna inteira (nas existentes, "nenhuma" gera RMV) e **×** tira a coluna. Serve para site só 3G (sem LTE no site); em site 3G+4G as frequências do próprio site continuam entrando sozinhas. Fica salvo por site.

1 Matriz Célula × DL EARFCN · 2 Parâmetros dos ADD · 3 Script · 4 Carrier Aggregation ·
**5 Vizinhança 4G → 5G (NRNFREQ)** · 6 Vizinhança 4G → 3G (UTRANNFREQ) · 7 Clonar / Redeclarar · 8 Comandos na RNC · **9 Vizinhança 5G → 4G (NRCELLEUTRANNFREQ)**.

### 9 · Vizinhança 5G → 4G — NRCELLEUTRANNFREQ (executar na BTS)

- Entrada: `LST NRCELLEUTRANNFREQ:;` entrou na Rodada 1 (tabela ou `Chave = valor`).
- Matriz NR Cell ID (do `LST NRDUCELL`, coluna Cell ID) × DL EARFCN LTE: EARFCN das células LTE do site = ADD obrigatório
  (SITE), os já declarados aparecem como existentes e outros entram por **+ Coluna** (com a banda).
- ADD: `ADD NRCELLEUTRANNFREQ:NRCELLID=…,DLEARFCN=…,EUTRANFREQHIGHPRIRESELTHLD=…,EUTRANFREQLOWPRIRESELTHLD=…,MEASUREMENTBANDWIDTH=MBWxx,MINIMUMRXLEVEL=…`
  (+ `EUTRANFREQRESELPRIORITY`/`CONNFREQPRIORITY` quando copiados do existente). Parâmetros herdados do existente (mesmo EARFCN →
  mesma célula → qualquer); sem nada, 4/4/-60. MEASUREMENTBANDWIDTH = banda da célula LTE do site (5M=MBW25 … 20M=MBW100).
- Clique alterna (RMV/ADD), duplo clique edita (MOD nos existentes). **▶ Executar no site**.

### 8 · Comandos na RNC (vizinhança 3G)

- Campo **RNC** (NE no MAE): vem da planilha MOU 3G da aba RanSharing (placeholder); digitado, fica salvo por site.
- **▶ Ler da RNC**: roda a consulta 8.1 (`LST NODE`, `LST UCELLNFREQPRIOINFO`, `LST UINTRAFREQNCELL`, `LST UINTERFREQNCELL`)
  na RNC pelo MAE, cola o retorno em 8.2 e processa. Clique numa linha da consulta para ir até a resposta dela.
- Script 8.5: **▶ Executar na RNC** (roda no NE do campo RNC, sem exigir a Entrada; RMV/ADD pedem confirmação).

### 5 · Vizinhança 4G → 5G — NRNFREQ (executar na BTS)

- Entrada: `LST NRNFREQ:;` faz parte da Rodada 1. Lê a resposta em tabela e também no formato
  `Chave = valor` (1 resultado, ex.: `LST NRNFREQ:LOCALCELLID=9;`), inclusive o *Aggregation Attribute*
  que continua nas linhas de baixo.
- Matriz células LTE × DL ARFCN NR. O DLARFCN do NRNFREQ é **sempre 634080**, qualquer que seja o ARFCN
  das células NR (ex.: 363333): site com células NR (LST NRDUCELL) → coluna 634080 obrigatória (SITE);
  sem NR no site → entra pelo botão **+ 634080**. Também aparecem os ARFCN já declarados no site e
  outros adicionados à mão. Coluna adicionada à mão = ADD em todas as células LTE
  que ainda não têm (botões todas / nenhuma / ✕ no cabeçalho).
- Clique: existente ↔ RMV, ADD ↔ sem ADD. Duplo clique / F2: NRFREQRESELPRIORITY, CONNFREQPRIORITY,
  MINRXLEVEL, limiares High/Low (no existente vira MOD).
- O ADD herda os parâmetros do LST NRNFREQ do site (mesmo ARFCN → mesma célula → qualquer); sem nada lido,
  usa o padrão: `ULARFCNCONFIGIND=NOT_CFG, CONNFREQPRIORITY=7, MINRXLEVEL=-60, NRFREQHIGHPRIRESELTHLD=2,
  NRFREQLOWPRIRESELTHLD=2, NRFREQRESELPRIORITY=7, AGGREGATIONATTRIBUTE=ANR_INDICATION-1&SSB_INDEX_FROM_CELL_INDICATION-1&FREQ_MEAS_FLAG-1,
  NRFREQRESELSUBPRIORITY=0DOT_4`. O *Aggregation Attribute* leva as chaves que estão **On** no site.
- Script na ordem RMV → MOD → ADD → `LST NRNFREQ:;`, com **▶ Executar no site**. Edições ficam salvas por site
  neste navegador (junto com as do bloco 6).

## Conexões de antena (aba Conexão física)

Cada ligação RRU → SECTOR → SECTOREQM é tratada como um objeto no diagrama (passe o mouse na porta):
- **Tomadinha** (desconectar): a ponta segue o mouse até você clicar num destino verde. Na porta do SECTOR troca a porta de RRU;
  na porta da RRU move a porta inteira (todos os SECTORs que usam aquela porta vão junto); na porta do SECTOREQM troca por outra porta
  do mesmo SECTOR. Com a ponta solta, **Del** ou o botão **🗑 Remover** apagam a ligação (no SECTOR, sai também dos SECTOREQMs dele).
- **+** (conectar): porta livre da RRU → clique no “+ porta” do SECTOR; “+ porta” do SECTOR → clique numa porta da RRU (pode ser outra RRU);
  porta do SECTOR (lado direito) → clique no “+ porta” do SECTOREQM; “+ porta” do SECTOREQM → clique numa porta do mesmo SECTOR.
- O **SECTOREQM** só aceita portas do **seu SECTOR** (nunca de dois SECTORs), quantas quiser; um SECTOR alimenta vários SECTOREQMs.
- Esc cancela. Cada porta alterada ganha um **✕ vermelho** no próprio item (porta nova/movida no SECTOR ou no SECTOREQM; porta removida
  fica riscada no card) para desfazer ali mesmo. A lista "Conexões de antena" embaixo também tem **desfazer**; tudo entra no histórico (`__ants`).
  Mover e depois mover de novo junta numa edição só; criar e depois remover some.

Script gerado (campo de comandos da aba, **▶ Executar no site** pergunta se continua quando um comando falha):
1. `DEA CELL` das células LTE/NB-IoT dos **SECTOREQMs alterados** (`DEA NRDUCELL` no NR; 3G sai como comentário para desativar no RNC).
   Mexer só no SECTOR sem tocar SECTOREQM (ex.: só acrescentar porta no SECTOR) não derruba célula;
2. `MOD SECTOR …OPMODE=ADD` das portas novas que estão livres;
3. `MOD SECTOREQM …OPMODE=ADD` (`ANTTYPE1` = modo atual; porta nova = RXTX_MODE) das portas que já estão no SECTOR e **depois**
   `MOD SECTOREQM …OPMODE=DELETE` das que saem (v8.10: o MAE recusa tirar a última porta do SECTOREQM — erro 1108537493 — e o
   `MOD SECTOR DELETE` só passa quando nenhum SECTOREQM usa mais a porta);
4. `MOD SECTOR …OPMODE=DELETE` das portas que saem;
5. `MOD SECTOR …OPMODE=ADD` das portas que estavam presas em outro SECTOR da mesma troca (ex.: AB/CD → AC/BD) e o `MOD SECTOREQM ADD` delas;
6. `ACT` das mesmas células.

Avisos: porta nova que continua em outro SECTOR, SECTOR/SECTOREQM sem porta (no fim ou entre DELETE e ADD), porta nova do SECTOR
sem nenhum SECTOREQM, SECTOREQM que não é ANTENNAPORT, SECTOREQM alterado sem célula encontrada. Precisa de LST SECTOR e
LST SECTOREQM (com a tabela de antenas) na rodada 1 e do **LST SECTOR:SECTORID=n** de cada setor na rodada 2.

### SECTOR pelo LST (v8.9)

- Rodada 1: `LST SECTOR:;` (lista de setores com o **Sector Name**). O `DSP SECTOR` saiu.
- Rodada 2: a aba 1 gera um `LST SECTOR:SECTORID=n;` por setor. A resposta aberta traz as **portas de antena** (tabela
  "List Sector Antenna Configuration": CN/SRN/SN + porta) e os **SECTOREQMs** que usam o setor. Sem a rodada 2 o card do SECTOR
  avisa "portas: rode a rodada 2".
- Banda do SECTOR no card: banda das células dos SECTOREQMs dele (ex.: `B3 · 1800 MHz`); sem célula, pelo nome (`L1800_SEC01` → 1800 MHz).
- Coleta antiga do histórico com `DSP SECTOR` continua abrindo (portas e faixa TX/RX vêm dela).

### ⟳ Atualizar do MAE (v8.10)

Botão vermelho no começo da barra do diagrama: roda a **Rodada 1 + Rodada 2** do site carregado pelo painel Executar no MAE
(o mesmo da aba 1: DSP BRD, LST RRUCHAIN, LST RRU, LST SECTOR, LST SECTOREQM, células… e os `LST SECTOR:SECTORID=n`) e atualiza
todas as abas, sem sair da Conexão física. As edições pendentes da aba (portas, chains, nomes, lixeira) são descartadas — pede
confirmação se houver alguma. Use depois de executar um script para ver o site como ficou.

**Sem helper (v8.25):** **📋 Copiar comandos** copia a lista (Rodada 1 de placas/RRU/setores + Rodada 2 da tela) para rodar no
cliente MML; cole a saída (Ctrl+V) no campinho **colar resposta ⌃V** ao lado. As respostas desses comandos são trocadas na coleta,
as abas são reprocessadas, o diagrama é redesenhado e as edições pendentes da aba saem. O texto de instrução grande acima do diagrama saiu.

### Reset de placa BBP e RRU (v8.14)

Ícone ⏻ no título do card da **BBP**, da **RRU** e da **RHUB** (ao lado da lixeira). O clique abre um menu: **RST BRD** (reinicia a placa)
ou **RST BRDPWROFF** (desliga e liga a alimentação) e **Forçado** (`FOCRST=YES`). "Pôr no script" acrescenta no fim do script da aba
(depois das edições e da lixeira): `RST BRD:CN=,SRN=,SN=[,FOCRST=YES];` / `RST BRDPWROFF:CN=,SRN=,SN=[,FOCRST=YES];`. Ícone laranja =
reset marcado (clique de novo para mudar ou tirar); a lista "Resets" embaixo também desfaz. Item na lixeira não leva reset.

### Lixeira (v8.9)

🗑 no card da **BBP**, da **RRU**, do **SECTOR** e do **SECTOREQM**, e na porta da placa que tem **RRU Chain** (aparece ao passar o mouse,
ao lado da tomadinha). Clique marca para remover (card riscado em vermelho, ↺ desfaz; lista "Remoções (lixeira)" embaixo também
desfaz; entra no histórico como `__rmv`). Script, depois das outras edições da aba:
1. `DEA CELL` / `DEA NRDUCELL` das células dos SECTOREQMs removidos e dos SECTOREQMs dos SECTORs removidos (3G: comentário para o RNC);
2. `RMV SECTOREQM:SECTOREQMID=n;`
3. `RMV SECTOR:SECTORID=n;` — se algum SECTOREQM que usa o setor não está na lixeira, sai **comentado** com o motivo;
4. `RMV RRU:CN=,SRN=,SN=;` (sem dependência);
5. `RMV RRUCHAIN:RCN=n;` — comentado se ainda houver RRU nessa chain fora da lixeira;
6. `RMV BRD:CN=,SRN=,SN=;` (BBP) — comentado se ainda houver RRU Chain nessa placa fora da lixeira;
7. `ACT` das células que continuam com outro SECTOREQM (as que ficaram sem nenhum continuam desativadas, com comentário).

## Navegação entre abas (v8.11)

Cada aba lembra onde estava rolada: ao voltar para ela a página abre no mesmo ponto (a aba 11 · Relatórios continua abrindo no topo).

## Navegação e telas (v8.48)

- **Menu em grupos**: Site carregado (1–9), RAN Sharing (10–11), Site novo e conversão (12, 14), Bases e edição (15–17). Os números não mudaram. Setas ↑ ↓ trocam de aba.
- **Índice da aba**: as abas compridas (4, 5, 6, 9 e 10) têm uma faixa fixa no topo com os blocos; clique vai direto e o bloco da tela fica marcado.
- **Executar no MAE** (aba 1): sem o helper ligado, o painel vira uma faixa curta e a Rodada 1 sobe na tela. Ligou, o painel completo volta.
- **Sem dados** nas abas 5 e 6: a área encolhe até o aviso.
- **Abertura mais leve**: o modelo BULKLOAD/CDD é baixado ao gerar a documentação e o modelo SRAN 3G+4G ao abrir a aba 14. SheetJS e JSZip vêm do próprio site.

## Aba 17 · Edição de site (v8.42)

Editor do XML de configuração do site (o **CFGDATA.XML** exportado do MAE), no arranjo do Planned Area Portal:

- **Abrir**: 📂 Abrir XML… ou **arraste o arquivo** para a aba: CFGDATA.XML, CFGDATA.XML.gz ou o **pacote de backup do MAE**
  (`BKPFileOf_swmengine…tar.gz` → `<SITE>/SYSAUTOBAKDATA…/CFGDATA.XML.gz`, também dentro de .zip) — o XML é tirado de dentro e fica
  com o nome `<SITE>_CFGDATA.XML`. Lê arquivos grandes (35 MB abre em ~1 s). Mostra se o CRC do arquivo confere.
- **Sites (últimos 20)**: cada XML aberto fica guardado no navegador (IndexedDB) com as mudanças; clique para reabrir, ✕ tira do histórico.
  O site é identificado pelo **Network Element Name** (MO NE › NENAME). Mudou o NENAME → o histórico ganha um **item novo** com o nome
  novo (com todas as mudanças) e o item antigo fica como estava antes da troca. Item antigo que já tinha o nome trocado (antes da v8.47)
  é separado em dois ao ser aberto.
- **Sites da equipe (v8.60)**: no endereço com login (Cloudflare) os sites ficam **na nuvem, para todos os usuários**: qualquer um abre e continua
  de onde o outro parou. Cada mudança grava no navegador na hora e sobe sozinha (junta por até 45 s; sair da janela sobe já). O XML original sobe uma vez,
  compactado. Os sites que já estavam no navegador sobem ao abrir a aba 17.
  Se outra pessoa mudou o site, a lista mostra **versão nova de FULANO**: clique para carregar (a leitura entre computadores pode atrasar até 1 min).
  Dois editando ao mesmo tempo: vale quem subiu primeiro, e a versão do outro vira um item “(cópia)”. ✕ tira da nuvem para todos (só quem criou ou
  administrador). Sem internet, fica guardado aqui e sobe depois. No GitHub Pages / arquivo local continua só no navegador.
- **Nome do site em todo o XML (v8.49)**: trocar o NENAME troca junto o **NODE › NODENAME** (mesmo passo do Desfazer); trocar o
  eNodeB/gNodeB Function Name atualiza também o cabeçalho da seção (`Id="eNodeBFunctionName=…"`). O arquivo sai com o nome atual
  (`SR-CE07CW_CFGDATA_editado.XML`). O **Conferir** avisa se os nomes ficaram diferentes e quantas vezes o nome antigo ainda aparece.
- **Object Group** (árvore das MOs por seção NODE / eNodeB / gNodeB e pelos grupos da base MML) e **Pesquisa** (por atributo e/ou por objeto,
  pelo nome do XML ou pela descrição da base da aba 16 — ex.: "pci", "Earfcn", "NCell"); clicar no resultado abre a MO e vai até a coluna.
- **Grade da MO** (abas em cima, como no MAE): coluna com descrição + nome do XML, enum mostrado pelo rótulo (False/Normal/15M…), switches
  (bits) pelos itens ligados. Clique no cabeçalho ordena; a linha de filtro filtra (contém; `=valor` filtra exato). **Arraste a borda do
  cabeçalho** para mudar a largura (fica guardada por MO; duplo clique na borda ajusta ao conteúdo).
- **Editar**: 1º clique seleciona; **2º clique** na mesma célula edita com o cursor onde clicou (texto/número) ou **abre a lista** (enum, com
  os valores da base MML da aba 16) / as caixinhas (switch). Enter/F2 ou começar a digitar também editam. Shift/arrastar seleciona um bloco; **Ctrl+C** copia.
  A lista usa o número real que o MAE grava (base reextraída em 12/2026 com os números de cada opção); se o XML mostrar um rótulo que não
  bate com a base (raro, ex.: SFP.PT), a lista mostra só os valores vistos no XML.
- **Colar (Ctrl+V)** do Excel (TAB entre colunas) ou do Notepad++ (uma linha por linha): começa na célula clicada e cada linha colada cai
  numa linha da grade (sobrou linha: ignorada e avisada). Um valor só com várias células marcadas preenche todas. Enum aceita o rótulo
  (True/False, 15M…) ou o número; switch aceita o número, `A:On;B:Off` ou `A-1&B-0`.
- **Sem Save**: cada mudança grava sozinha. **↶ Desfazer / ↷ Refazer** (Ctrl+Z / Ctrl+Y), até 500 passos (uma colagem = um passo).
  Célula mudada fica amarela, linha nova verde, linha apagada riscada.
- **+ Adicionar** copia a linha selecionada (ou a última) — troque a chave; **Apagar** usa as caixinhas (ou a linha da célula ativa).
- **Cell nova leva as MOs da célula** (Cell LTE, NRCell, NRDUCell): o + Adicionar copia junto, da célula modelo, as MOs que nascem
  sozinhas com a célula (CellAlgoSwitch, CellDrxPara, as por QCI…) e elas seguem a chave da Cell nova. Apagar uma Cell apaga essas também.
  As MOs com ADD próprio (CellOp, EuCellSectorEqm, CellQciPara…) e as que só existem em parte das células ficam de fora (aviso na tela).
  **Em teste**: conferir no MAE se o XML com a célula nova é aceito.
- **Abas do editor** (v8.52): arraste para mudar a ordem; a roda do mouse anda a faixa de lado. Não há mais limite de 12 abas.
- **Grupos de abas** (v8.52, sub-aba **Grupos** à esquerda): roteiro de uma atividade. **+ Novo grupo** ou **Criar das abas abertas**; **Abrir grupo**
  abre todas na ordem do grupo (o que não for do grupo fica depois), **Fechar todas** fecha só as do grupo. A ordem de abertura muda
  arrastando a MO na lista, com ↑ ↓ ou com **Guardar ordem das abas**. Clicar numa MO da lista vai para ela. MO sem linhas no site é pulada e avisada.
  Já vem o grupo “Integração de site” (33 MOs do PPT de integração). Os grupos valem para todos os sites.
  **Compartilhados** (v8.53): no endereço com login (Cloudflare) os grupos ficam na nuvem e são de **todos os usuários**: qualquer um cria, muda ou
  deleta, e aparece quem mexeu por último. Gravam sozinhos; a mudança dos outros chega ao abrir a sub-aba ou em **⟳ Atualizar** (pode levar até 1 min).
  Sem internet, a mudança fica no navegador e sobe depois. Se duas pessoas mudarem o mesmo grupo juntas, vale a primeira e a outra vira “(cópia)”.
  No GitHub Pages (sem login) os grupos continuam só no navegador.
- **Linha ativa** destacada de ponta a ponta, também durante a edição.
- **A tela fica onde você está** (v8.51): editar, colar, desfazer ou apagar não muda a rolagem. Com ordem ou filtro ligados, a linha editada
  também não muda de lugar; para reordenar ou filtrar de novo, clique no cabeçalho ou mexa no filtro.
- **Copiar dentro da grade** (v8.50): marque as células (arrastar ou Shift+clique), Ctrl+C, clique no destino, Ctrl+V. Se o destino marcado for
  múltiplo do copiado (5 → 10), repete. Coluna numérica aceita o formato do Excel (`1.425`, `339,00`, `"339"`); vazio ou texto não entra, e
  valor fora da faixa entra com aviso.
- **Colar**: Ctrl+V com a célula clicada, com um bloco marcado (começa no canto de cima, mesmo marcado de baixo para cima) ou com a
  célula em edição (sai da edição e cola na coluna). Ex.: copiar a coluna de nomes do Excel ou a lista do Notepad++ e colar em CellName.
- **Painel de baixo (como no MAE)**: uma aba por atributo lista da MO (ex.: SECTOREQM → SECTOREQMANTENNA, SECTOR → SECTORANTENNA) com os
  elementos da linha escolhida em cima — editáveis, com **+ Adicionar** (cópia do elemento escolhido) e **Apagar** (a lista não pode ficar vazia).
  A última aba, **Outras MOs · mesma <chave>**, mostra as MOs da mesma seção com a mesma chave (ex.: tudo da LocalCellId escolhida).
- **⬇ Gerar XML**: aplica as mudanças direto no texto original (o resto sai byte a byte igual, com CRLF), atualiza o comentário do
  enum/switch e recalcula o **CRC (SHA-256)** como a aba 14; "FID novo" grava um FID novo no cabeçalho. Sai `<arquivo>_editado.XML`.
- **✓ Conferir**: CRC do XML novo, XML bem formado, valores mudados × faixas/enums da base MML, chave repetida nas MOs com linha nova,
  máscara /32 nos DEVIP em Loopback e IP local (SCTPLNK, SCTPHOST, USERPLANEHOST, OMCH) que não existe no DEVIP (v8.60) e USERPLANEPEER com IP do próprio site (v8.61).
  A conferência de dependências entre MOs é a do MAE: importar na Planned Area e rodar **Check NE Data**.
- MOs do gNodeB usam a base `data/mml/gnodeb` (também na aba 16).

## DSP CLKSTAT sempre com a placa (v8.41)

O `DSP CLKSTAT` sem a placa dá erro, então em todas as abas ele sai no mesmo formato, com a placa de controle:
`DSP CLKSTAT:SRN=<srn>,SN=<slot>;`. O slot vem do DSP BRD (UMPT/LMPT/WMPT/GTMU); sem placa de controle reconhecida, usa o padrão
`SRN=0,SN=7` (UMPT no slot 7). Vale para a Rodada 1 do Executar no MAE, a Rodada 2 (abas 5 e 6), o Status do site (aba 2, inclusive o
Copiar comandos; se o DSP BRD mostrar a UMPT em outro slot, ele relê no slot certo) e as listas de log da aba 3 (antes `SN=7` sem SRN).

## Copiar comandos e colar resposta na aba 5 · Placas & Células (v8.40)

Abaixo dos contadores da aba 5: **📋 Copiar comandos** copia toda a leitura que a aba usa (Rodada 1 de placas, BASEBANDEQM, BBP, células
LTE/NB-IoT/UMTS/NR, RRU, setores, RHUB + a Rodada 2 do site: BRDMFRINFO, BASEBANDEQM por ID, ULOCELL…), para rodar no cliente MML na mão.
Cole a saída do MAE (Ctrl+V) no campinho **colar resposta ⌃V**: as respostas trocam na coleta e **todas as abas** que usam esses
comandos são reprocessadas (Placas & Células, Conexão física, Potência, Inter-Freq & CA, Status…), como no ⟳ Atualizar do MAE.
Pode colar só parte (ex.: só o LST RRU): o resto da coleta fica como estava.

## TAC do LTE e do 5G na Documentação lógica (v8.83)

A aba 9 lê a TAC do `LST CNOPERATORTA` e do `LST GNBTRACKINGAREA` nos dois formatos do MAE: tabela (várias TACs) e
`Tracking area code = N` (uma só). Se o comando aparece mais de uma vez na coleta, a resposta com erro é pulada.
No LTE vale a primeira TAC que não é de NB-IoT; no 5G, a primeira da lista.

## Último status de todas as abas no histórico (v8.82)

Toda resposta colada em qualquer aba (2, 4, 5, 6, 6 › RET, 7 e a colagem manual do e-mail na 9) troca na coleta **só os comandos colados** e
salva na hora no histórico, na mesma linha do site (não cria coleta nova). Ao abrir o site pelo histórico, cada aba mostra o último status.

- **Aba 2 · Status do site**: colar só parte dos comandos mantém o resto da tela. A leitura ao vivo também vai para o histórico: no
  **⟳ Atualizar agora**, ao sair da aba, ao minimizar ou fechar a página e a cada 5 min (não a cada 15 s). O teste de VSWR também fica salvo.
  Resposta com erro na leitura ao vivo não apaga a leitura boa que já estava salva.
- **Também vão para o histórico** (antes ficavam só no navegador): retorno da RNC da aba 4, varredura de RET (SCN ALD) e as leituras TX, RS e
  RNC da aba 10.
- **Texto de outro site** (nome depois do `+++`) é recusado, para não misturar coletas.
- Sem site carregado na aba 1, a tela é preenchida, mas não há onde salvar: a aba avisa.

## Criar objetos novos (aba Conexão física, v8.32)

No pé de cada coluna do diagrama há um **+**: **+ BBP**, **+ RRU**, **+ SECTOR**, **+ SECTOREQM** e **+ Célula LTE**. O clique abre
uma janelinha ao lado com os campos obrigatórios (os mesmos dos scripts de ampliação usados em campo), já sugeridos pelos dados do site
(próximo slot/SRN/RCN/ID livre, porta livre da BBP, portas da RRU). Campo obrigatório tem `*`; o **Criar** só libera sem erro
(ID repetido, porta ocupada, PCI fora de 0–503…). **Criar e seguir →** já abre o passo seguinte ligado ao que acabou de criar
(BBP → RRU → SECTOR → célula). O objeto novo entra **tracejado em verde** no diagrama, com as ligações; **✎** edita (se o ID mudar,
quem apontava para ele vai junto) e **✕** desfaz (em cascata: tirar a RRU tira as portas dela dos SECTORs novos, o SECTOREQM e a célula).

- **BBP**: slot, BT (UBBP…), modos BBWS (LTE FDD, NB-IoT, NR…) e o BASEBANDEQM: entrar num existente
  (`MOD BASEBANDEQM … OPMODE=ADD,SN=`), criar um novo (`ADD BASEBANDEQM … CN1/SRN1/SN1`) ou não mexer.
- **RRU**: porta da BBP (vira `ADD RRUCHAIN`), RCN e SRN (o RCN acompanha o SRN, padrão 90/90), RT, **RS** (lista da base da aba 16)
  e **2T2R/4T4R/8T8R** — obrigatórios, porque o modelo só aparece depois do ADD (rodada 2).
- **SECTOR**: ID, SECNAME e as portas de uma RRU (`CREATESECTOREQM=FALSE`); por padrão cria o **SECTOREQM junto** (mesmo ID,
  mesmas portas, `RXTX_MODE`).
- **SECTOREQM**: ID, SECTOR (lido ou novo) e portas desse SECTOR.
- **Várias de uma vez em RRU, SECTOR e SECTOREQM** (v8.37): campo **Quantas criar** (1 a 6) com a lista **Vai criar** logo abaixo.
  RRU: próximas portas livres da BBP, SRN/RCN seguintes livres e o número do fim do nome +1 (SEC01 → SEC02 → SEC03). SECTOR: um por RRU
  da lista a partir da escolhida, com as mesmas portas (R0A/R0B…), ID e nome +1 (e o SECTOREQM junto, se marcado). SECTOREQM: um por
  SECTOR da lista a partir do escolhido, com as portas dele (ID = o do SECTOR quando livre). **Criar e seguir →** já abre o passo
  seguinte com a mesma quantidade. Item que não dá (faltou porta/RRU/SECTOR) fica vermelho na lista e o Criar não libera.
- **Série editável** (v8.39): na lista **Vai criar**, as linhas 2 em diante vêm preenchidas e aceitam edição (RRU: porta, SRN, RCN,
  TX/RX, nome; SECTOR: ID, nome, RRU e portas; SECTOREQM: ID, SECTOR e portas). O que foi editado vale só naquela linha (↺ volta ao
  automático) e as linhas seguintes recalculam a partir dela. Ex.: RRU 4T4R com 2 setores — escolha a mesma RRU na linha 2 do SECTOR e
  ela já pega as portas que sobraram (R0A/R0C → R0B/R0D); a linha 3 segue para a próxima RRU.
- **← Voltar** (v8.39): no "Criar e seguir", o título mostra a trilha (RRU ✓ › SECTOR ✓ › células) e o botão **← Voltar: <passo>** desfaz
  o que foi criado no passo anterior e reabre o formulário dele como estava, para corrigir e criar de novo.
- **Ctrl+Z / Ctrl+Y** (v8.39): com a aba 6 na tela e fora de campos de texto, desfaz/refaz as edições da aba (objetos novos, troca de
  portas, chains, nomes de RRU, lixeira e reset), até 80 passos. Dentro de um campo, vale o desfazer normal do navegador.
- **Janelinha móvel e redimensionável** (v8.38): arraste pela barra do título para tirá-la da frente do diagrama; puxe o canto ↘ para
  alargar para o lado e para baixo. Posição e tamanho ficam guardados para o mesmo tipo
  enquanto a página estiver aberta, e a janelinha sobe sozinha para o botão Criar não sair da tela.
- **+ Células (LTE / NB-IoT)** (v8.36): várias de uma vez, numa tabela (uma linha por célula). Com o eRPD, a tabela já vem com as
  células do site que ainda não existem (LTE primeiro, depois NB-IoT); **Puxar as que faltam** junta de novo. Acima da tabela, duas
  ligações valem para todas as linhas: **Setor → SECTOREQM** (setor pela letra do nome: A/E/I/M = 1, B/F/J/N = 2…; NB-IoT "IA" = setor
  da A; os SECTOREQM novos vêm primeiro) e **Portadora → BASEBANDEQM** (1ª EARFCN → 1º BASEBANDEQM, 2ª → 2º…, NB-IoT → o último).
  **+ Linha LTE / + Linha NB-IoT** copia a anterior com LCID/PCI +1 e o próximo setor. Linha com erro mostra ⚠ (passe o mouse);
  **Criar N células** só libera sem erro. TXRX "auto" = pelo nº de portas do SECTOREQM.
- **NB-IoT (guard band)**: `ADD CELL … NBCELLFLAG=TRUE,COVERAGELEVELTYPE=…` → `CELLOP` (TA 40) → `ADD PRB … GUARD_BAND, ULEARFCN/DLEARFCN,
  DLFREQOFFSET=NEG_2, LTEBANDWIDTH/LTEDLEARFCN da LTE âncora` → `ADD EUPRBSECTOREQM` → `UBL` → `ACT` (sem EUCELLSECTOREQM). PRB DL/UL
  pela tabela EARFCN do eRPD (portadora LTE âncora do mesmo setor + largura; sem a aba, a tabela padrão da aba 12). O TA 40 precisa
  existir no site (CNOPERATORTA do IoT com MMECAPINFO) — o script não cria.
- **eRPD por arrastar**: solte a planilha em cima da caixa do eRPD (ou em qualquer ponto da janelinha).
- **Célula LTE** (✎ de uma célula nova; também tem o tipo NB-IoT): SECTOREQM, Local Cell ID, CELLID, nome, banda, DL EARFCN, largura, **PCI e Root Sequence do eRPD**, TXRXMODE (pelo
  nº de portas do SECTOREQM), BASEBANDEQM e Tracking Areas do CELLOP (`0` = TIM; RAN Sharing `0,2`). **Puxar do eRPD** usa o eRPD já
  carregado nas abas 12/14 ou o botão **Carregar eRPD…** da própria janelinha (casa o site pelo nome sem o prefixo SR-/4G-).

Script (fica no fim da caixa de comandos, depois da lixeira, para reaproveitar ID/porta liberados):
`ADD BRD` → `BASEBANDEQM` → `ADD RRUCHAIN` → `ADD RRU` → `ADD SECTOR` → `ADD SECTOREQM` → `ADD CELL` → `ADD EUCELLSECTOREQM` →
`#WAIT 20` → `ADD CELLOP` → `UBL CELL` → `ACT CELL`. Objeto com erro sai comentado e com aviso. Os novos entram no histórico (`__new`).
A tabela da Conexão física continua mostrando o site como está (os novos só no diagrama). Depois de ativar: Baseline (aba 8) e
vizinhanças/CA (aba 4). Ainda não cria NB-IoT, LampSite (RHUB/pRRU) nem 5G por aqui.

## Alarmes externos (aba Conexão física, v8.13)

Caixa **Alarmes externos** logo abaixo da caixa RET (`js/almport.js`). Lê o `LST ALMPORT:CT=ALL;` (já vem na Rodada 1 da Entrada;
**↻ Ler alarmes agora** lê de novo só ele) e mostra todas as portas de alarme (UPEU/UEIU slots 18 e 19, RRUs) numa tabela no padrão
das tabelas do site: placa, CN/SRN/SN, porta, **Switch**, **Alarm ID** (com a lista de IDs da operação e o nome padrão ao lado),
**Port Type**, **Alarm Voltage** e User Label. Campo alterado fica amarelo (passe o mouse para ver o valor lido); edições ficam
salvas por site. "Só as ligadas (ON)" filtra.
- Script: um `SET ALMPORT:CN=,SRN=,SN=,PN=,SW=ON[,AID=…],PT=BOOL,AVOL=HIGH|LOW;` por porta alterada (`SW=OFF` para desligar;
  AID só quando muda). Porta analógica (`PT=VALUE`) e Alarm ID fora de 65033~65233 saem comentados com o motivo.
- Aviso quando o mesmo Alarm ID fica em mais de uma porta ligada.
- **▶ Executar no site** (pode mudar a ordem depois de falha); terminou sem erro → relê as portas sozinho.

## Duas gerências MAE (v8.21 · helper 3.7)

Os sites novos estão na gerência **MAE 10.220.50.9** (web `https://10.220.50.9:31943`). O helper 3.7 trabalha com as duas:
- **Login** no painel Executar no MAE entra nas duas com o mesmo usuário; o registro mostra em quais entrou ("MAE 30.9: login OK",
  "MAE 50.9: login falhou — …"). Basta uma aceitar.
- **Lista de NEs** junta as duas; cada site mostra de qual gerência é. Linha de status: "MAE 30.9 ✓ (n) · MAE 50.9 ✓ (n)".
- **Comandos** (Rodada 1/2, ▶ Executar no site, abas 2/3/16, BKP/SW) vão sozinhos para a gerência do site — nada muda na tela.
- **Senha ou perfil diferente em cada gerência (helper 3.8)**: depois do Conectar aparece a linha **"Outra gerência"** — escolha a
  gerência (✖ = não entrou), digite o usuário/senha dela e **Entrar nesta**. As outras continuam conectadas; cada comando usa o
  login da gerência do site (perfil com menos permissão = o MAE recusa só o comando sem permissão). Senha só na memória do helper.
- Precisa **atualizar o helper** (aviso "⬇ Atualizar helper" na aba 1). Outra porta/IP: `--mae 10.220.30.9:31114,10.220.50.9:PORTA`.
- Ainda na gerência antiga: SFTP/KPIs (aba 11) e os IPs de FTP/servidor de arquivos da aba 3 (DLD/ULD/BKP) — para sites da 50.9
  confirme os IPs do servidor de arquivos dela antes de usar.

## Painel do MAE ocupado: quem está usando e como liberar (v8.18)

Quando uma aba usa o MAE, o painel **Executar no MAE** (aba 1) mostra na linha de status **"⏳ ocupado: <quem> (há N s)"** e as
mensagens de "ocupado" das abas dizem quem é. Se ficar ocupado sem nenhum comando em andamento no helper por mais de 2 min, a linha
avisa **"parece travado"**. **Parar**: na leitura da própria aba 1 interrompe; quando o ocupado é de outra aba, pergunta (mostrando quem
e desde quando) e **libera o painel** — use quando a execução já foi fechada/travou e as outras abas ficaram presas em "ocupado".

## Janela "Executar no site": mudar a ordem depois de uma falha (v8.10)

Em todos os scripts **menos o Baseline** (que continua com a 2ª tentativa no fim e a análise de ordem): quando a execução termina
com falha ou parada, aparece **⇅ Mudar a ordem**. As linhas que falharam ou não rodaram ganham **↑ ↓** e podem ser arrastadas
(ficam amarelas; ↕ = movida). As que já deram certo não se movem e **não rodam de novo**. O botão verde vira
**▶ Executar as N que faltam nesta ordem** (ou **Continuar da linha N** se nada foi movido). **Copiar script nesta ordem** copia o
script inteiro na ordem da tabela.

## RET (aba Conexão física)

Caixa **RET — antenas AISG** no fim da aba (`js/ret_ald.js`). Lê respostas em tabela (horizontal) ou `Chave = valor`
(vertical, quando há um resultado só).

**1 · Situação atual** — vem da Rodada 1 da Entrada (`LST/DSP RET`, `DSP RETSUBUNIT`, `LST/DSP RETDEVICEDATA`,
`LST/DSP RETPORT`) ou do botão **↻ Ler RET e portas agora** (só esses 7 comandos):
- portas RET: alimentação configurada e real (ON · ativa / OFF), corrente, tipo de limiar, sub/sobrecorrente, RET por porta;
- RET cadastrados: nº, DEVICENAME, porta, serial, online, tilt, faixa de tilt, Sector ID, antena e bandas da antena.
- **Remover RET** (troca de antena/RET): marque na coluna RMV → `RMV RET:DEVICENO=n;` + `LST/DSP RET`; depois recrie pela
  varredura (2b) e cadastro (2c).

**2 · Configurar**, na ordem de campo:
- **a)** habilitar a porta RET da RRU: `MOD RETPORT ... PWRSWITCH=ON` (opcional `THRESHOLDTYPE=UER_SELF_DEFINE` com
  UOTHD/UCTHD/OOTHD/OCTHD) + `LST/DSP RETPORT`; vêm marcadas as portas desligadas; no fim espera N s e varre sozinho;
- **b)** varredura `SCN ALD:;` (só no botão; tarefa no helper v3.4+, com %, termina no `Status = Success`);
- **c)** cadastrar os RET novos: `ADD RET` com nome `{BANDA}_SEC{SEC2}_{PORTA} ` (sem banda `"_SEC01_R1 "`) e Sector ID
  `S{SEC}-{PORTA}-{BANDA}-{OP}` (serial `06CB26410005XA-R1` → antena `CB26410005XA`, porta `R1`);
- **d)** ajustar os já cadastrados: DEVICENAME (`MOD RET`), Sector ID (`MOD RETDEVICEDATA`, BSID = site) e tilt
  (`MOD RETSUBUNIT ... TILT=` em 0,1°, validado na faixa do `DSP RETDEVICEDATA`).

Um script só. No **▶ Executar no site**, os `DSP RET` / `DSP RETSUBUNIT` repetem a cada 8 s até os RET mexidos estarem
conectados, `AVAILABLE` e no tilt pedido; no fim a leitura atualiza o bloco 1 e limpa os ajustes aplicados.

## RS_4G — planilhas MOU (4G e 3G)

A seção 1 tem dois espaços lado a lado: **Planilha MOU 4G** e **Planilha MOU 3G** (aba "Consolidação Lógicos
Cedente"). Cada uma fica no navegador e a nova substitui só a anterior do mesmo tipo.
Na seção 2, abaixo do resumo do 4G, aparece o **3G no mesmo site físico**: as linhas do 3G com o mesmo SITE FÍSICO
das linhas do 4G (de reserva, NE Single RAN = site), com NodeB, RNC/RNCID, LAC/RAC, PLMNs e, por célula, setor, sigla,
Cell ID, PSC, UARFCN, portadora/banda (atual → projeção), LAI/RAI VIVO e status. `RS4G.plan3g(site)` devolve essas linhas.

## RanSharing (aba 10, antes "RS_4G") — seções 7, 8 e 9 (LTE, criar 3G e RNC)

A aba trocou de nome e de lugar com a 11 (Relatórios de KPIs).

- **7 · Script LTE**: RAN Sharing 4G no site (como antes).
- **8 · 3G em BBU separada:** quando o 3G do site está em outra BBU/NE (ex.: SR-JECE33 com o 3G numa NodeB própria), informe o
  **NE do 3G no MAE** no topo da seção 8 (fica salvo por site; se o NodeB da planilha MOU 3G tiver nome diferente do site, aparece a sugestão
  **Usar …**). **Carregar na Entrada** carrega esse NE na aba 1 sem trocar o site do RanSharing; a seção 8 passa a ler as células 3G dele e o
  **▶ Executar no site** roda no NE do 3G. O script LTE (seção 7) continua no site.
- **8 · Novas células 3G no site** (NodeB existente): células da planilha MOU 3G que não existem no site (`ULOCELL` da
  Entrada; sem Entrada, as com status Rollout ou ausentes na RNC). Setor pela sigla (A/E/I/M = 1, B/F/J/N = 2…), banda e
  UARFCN UL pelo DL (Band 1: UL = DL − 950; Band 5: UL = DL − 225). Sector Equipment e baseband copiados da célula já
  existente no mesmo setor e banda; sem ela, o Sector Equipment do **LTE da mesma camada** (ex.: LTE 2100 para o 3G 2100,
  setores do LTE em ordem = setor 1, 2, 3). Baseband: a mesma do 3G que já existe no site; site sem 3G → baseband nova
  (`ADD BASEBANDEQM` UL + DL, ID livre seguinte, placa UBBP editável). MAXPWR do card 4 da Potência (padrão 430; AAU 460),
  com o valor em W ao lado. Tudo editável na tabela.
  **AAU** (RRU do setor é AAU — no LST RRU aparece como `AIRU`): `MOD RRU … RS=UL,RN="AAU_L1800_UL2100_SEC01"` (só se a AAU ainda não leva 3G), ULOCELL com
  `USERLABEL` e `BFMODE=NORMALBEAM`, `ADD BEAMCELLGROUPQUICK` (1º ID = nº de células 3G já em AAU, editável) e baseband
  nova em `DEM_4_CHAN`. Aviso: UMTS 4 canais conta em dobro na UBBP — conferir a aba 5 (Dimensionamento BBP).
  Script: `ADD ULOCELL …` (todas) → `ADD BEAMCELLGROUPQUICK` → `UBL ULOCELL`. **▶ Executar no site**.
  Coluna **Criar** (checkbox): desmarque a célula que não vai ser criada agora — sai do script do site, do bloco A e da licença do B.
- **9 · RNC**: leitura única (`LST UNODEB`, `LST UCELL` do NodeB, `LST UCNOPERATOR`, `LST UCNOPERGROUP`, licenças e, se houver
  célula nova, `LST UCELL:LSTTYPE=ByCellId` da célula modelo — posição lógica SRN/SN/SSN —, `LST UCELLRLPWR` e `LST ULOCELL`).
  - **A · Criar as células novas na RNC**: sequência da planilha "BASELINE VIZINHOS" por célula (USAC TIM e VIVO,
    `ADD ULOCELL` da RNC, `ADD UCELLSETUP` já no grupo TIM+VIVO, CAC/LDB/PUC/RLPWR/…/PRACH, `ACT UCELL`). Se a RNC pedir
    posição lógica, o Executar roda sozinho a linha `//SE FALHAR:` com `SRN/SN/SSN`. **▶ Executar na RNC** (separado do B).
  - **B · RAN Sharing (MOCN)**: como antes, nas células existentes; as novas (já no grupo) só entram na licença (ADD).
    Lista de células com checkbox acima do script (**Marcar todas / Desmarcar todas**): só as marcadas entram (USAC, LAC,
    DEA/MOD UCELLSETUP/ACT e licença). A marcação é a mesma da coluna **Criar** da seção 8 e fica salva por site.

## Placas & Células (aba 5) — BASEBANDEQM (v8.12)

Card abaixo do Dimensionamento BBP. Uma linha por Baseband Equipment (ID + tipo ULDL/UL/DL, lido no `LST BASEBANDEQM` da rodada 1)
com a demodulação UMTS, as **placas** (process units, da rodada 2 `LST BASEBANDEQM:BASEBANDEQMID=…`) e as células que usam o ID.
- **+ placa…** põe uma placa BBP no baseband (verde) · **✕** tira (fica riscada, **↺** desfaz) · **🗑** remove o baseband · **Novo BASEBANDEQM**:
  ID (sugere o próximo livre, 0~23), tipo, demodulação UMTS (não vale para DL) e a 1ª placa.
- Script (com **▶ Executar no site**, que aceita mudar a ordem depois de uma falha):
  1. `ADD BASEBANDEQM:BASEBANDEQMID=n,BASEBANDEQMTYPE=…,UMTSDEMMODE=…,CN1=,SRN1=,SN1=…;` (até 6 placas);
  2. `MOD BASEBANDEQM:…,OPMODE=ADD,CN=,SRN=,SN=;` das placas que entram;
  3. `MOD BASEBANDEQM:…,OPMODE=DELETE,CN=,SRN=,SN=;` das que saem (bloqueado se o baseband ficaria sem placa);
  4. `RMV BASEBANDEQM:BASEBANDEQMID=n,BASEBANDEQMTYPE=…;` (bloqueado se alguma célula usa o ID).
- Bloqueado sai comentado com o motivo e vira aviso. As edições valem para o site carregado (somem ao processar outra rodada 1).

## Potência — ⟳ Reler potência do site (v7.43)

Botão no topo da aba 7: roda no site **só** os comandos de potência e atualiza tudo sem refazer a Rodada 1 (segundos em vez de ~1 min):
- LTE: `LST PDSCHCFG:;` e `LST CELLDLPCPDSCHPA:;` (RS, PB, PA atuais);
- 3G: os `LST ULOCELL:MODE=LOCALCELL,ULOCELLID=…;` da Rodada 2 (Max Output Power / MAXPWR) — só se a Rodada 2 já foi feita.

As respostas antigas desses comandos são trocadas pelas novas na coleta (o resto fica igual), a Rodada 2 é reprocessada e a coleta é salva no histórico. Assim a Potência LTE e 3G, o RanSharing (MAXTXPOWER da RNC) e as demais abas que leem esses comandos ficam com os valores novos. Precisa do helper e do login no MAE (aba 1).

**Sem helper (v8.25):** **📋 Copiar comandos** copia esses mesmos LST (LTE + os `LST ULOCELL:MODE=LOCALCELL` da Rodada 2); cole a
saída do MAE (Ctrl+V) no campinho **colar resposta ⌃V** — a troca na coleta e o reprocessamento são os mesmos do ⟳ Reler.
O mesmo par existe na caixa **RET** (aba 6): copia `LST/DSP RET`, `RETSUBUNIT`, `RETDEVICEDATA` e `RETPORT` e lê a resposta colada.

## Potência — card 4 · 3G (UMTS)

- **AAU com LTE + UMTS (Massive MIMO)**: o alvo por portadora 3G vem do card de cima (Typical Power Configuration da doc, a mesma potência 3G que ele usa), não do limite da banda sozinha — ex.: 30 W → MAXPWR **447** (0,1 dBm). Sem esse dado, continua pela doc da banda ÷ portadoras.
- Tabela no mesmo padrão visual das outras da aba (Atual · Sugerido · Aplicar com os W ao lado).

Células UMTS da Entrada agrupadas por RRU e banda. Portadoras = maior entre o site e a planilha MOU 3G (UARFCN distintos na banda).
Sugere **baixar** o `MAXPWR` quando a banda ganha portadora ou passa do limite por canal da doc (`PW_HW`: W/canal ÷ portadoras;
sem doc: divide a potência atual); nunca sobe sozinho. Valor editável (0,1 dBm, `localStorage` `pwU3.<site>`). Gera `MOD ULOCELL …
LOCELLTYPE=NORMAL_CELL,MAXPWR=` + rollback; os mesmos valores saem na RNC (seção 9). Ao baixar: RNC antes do site.
Botões **▶ Executar no site** (script) e **▶ Executar rollback**, ao lado de Copiar script 3G / Copiar rollback.

## RS_4G — etapa 0: TX VIVO (configurar e testar)

Antes do RAN Sharing, a seção **0** da aba RS_4G monta e testa a transmissão da VIVO
(roteiro da planilha *HUAWEI - Teste de TX RANSHARING*):

- **a) Core VIVO** — MME/SGW por grupo de sites (aba 1 da planilha, embutida). O grupo é
  achado pelo site → município → UF; dá para trocar à mão ou carregar uma planilha nova.
- **b) ENG-SI** — lê os IPs da VIVO (VLAN, IP INFRA, máscara, gateway, S1/X2) do .xlsx ou de
  linhas coladas. Valores marcados TIM, ou que já estão no LST DEVIP, não são usados.
- **c) Leitura TX** — `LST DEVIP/VLANMAP/IPRT/SCTPHOST/USERPLANEHOST/OMCH…` (Ler TX do MAE ou colar).

O script segue a ordem VLANMAP → DEVIP (ETH + loopback) → SCTPHOST S1/X2 → USERPLANEHOST →
IPRT (/16 por destino, sem duplicar) → PING. Placa (SN) e ETHport vêm do LST DEVIP; SCTPHOST,
UPHOST e RTIDX ocupados são pulados; o que já existe vira comentário; sub-rede sobreposta,
VLANMAP conflitante etc. bloqueiam a geração. IPs sem USER LABEL recebem sugestão, que só
entra no script com "confirmo" (o Executar pede confirmação de novo).

Rotas: se o LST IPRT já tem rota para o destino com o **mesmo next hop** (qualquer máscara, ou uma rota
que já cobre o IP do MME/SGW), ela não é recriada. O cabeçalho do LST IPRT é lido nas variações
"Destination Mask"/"Mask" e "Next Hop IP"/"Next Hop IP Address"; sem LST IPRT na leitura, a geração bloqueia.

**Só testar PING**: botão **▶ Testar só os PINGs com o core VIVO** na linha do Copiar / Executar no site do script TX — roda só os
PINGs (origem S1/X2 VIVO), sem configurar nada. Embaixo aparece se o TX já está todo configurado ou, se ainda falta
algo, o aviso de que o PING deve falhar.

No **Executar no site** do script TX: para no 1º comando de configuração que falhar; cada
PING roda sozinho e o resultado (OK/NOK, recebidos, perda) aparece na tabela da seção 0.
O RAN Sharing (seções 1–7) passa a usar os MMEs do grupo e os SCTPHOST/UPHOST VIVO da etapa 0.

## Relatórios de KPIs (aba 11) — qualquer CSV ou XLSX de KPI (v8.58)

A aba aceita qualquer resultado de KPI em CSV ou XLSX (v8.63) do MAE/U2020/PRS (cabeçalho com `Start Time`) e escolhe o tipo sozinha (dá para trocar em **Tipo de relatório**):
- **TIM × VIVO**: arquivos com `CnOperator` (4G) ou contadores `.PLMNx` (3G). Igual ao de antes.
- **Por célula**: os demais (2G/3G/4G/5G, 15 ou 60 min, ou só por NE). Blocos: Resumo, Destaques, Scorecard, Grade, Mapas de calor (vários KPIs × hora),
  Ranking, Explorador, Painéis e Tabela. Vários arquivos das mesmas células se juntam por célula + hora.
- **XLSX**: lê todas as abas que tenham o cabeçalho `Start Time` e dá o mesmo resultado do CSV. Pode misturar CSV e XLSX.
- **Logo da operadora (v8.65):** o logo da TIM já vem no site, ao lado do Telebit em todos os blocos, no PNG e no PDF. Em **9 · Logos** dá para trocar por outro arquivo ou tirar (a escolha fica só no navegador).

Contas: throughput DL = (`L.Thrp.bits.DL` − `LastTTI`) ÷ `L.Thrp.Time.DL.RmvLastTTI`; UL = (`L.Thrp.bits.UL` − `L.Thrp.bits.UE.UL.LastTTI`) ÷
`L.Thrp.Time.UE.UL.RmvLastTTI`, sempre Σ÷Σ. Disponibilidade = `L.Cell.Avail.Dur` ÷ período, só nas horas com registro. Usuários = soma das células, média das horas.
**KPIs 5G (v8.66):** calculados dos contadores `N.*` (throughput por usuário e da célula, PRB, CCE, CQI, erro na 1ª transmissão, acesso aleatório, adição/queda da
perna 5G, troca de PSCell, usuários ativos, distância por TA e os de SA). Carregue junto o arquivo de NR DU Cell e o de NR Cell: as linhas se juntam por célula + hora.
KPI só aparece quando os contadores dele vieram no arquivo.
Contador sem fórmula conhecida aparece em **Contadores**: média para taxas/médias, pico para máximos, soma para o resto.
Passe o mouse em qualquer gráfico de linha, área ou barra (Grade, Explorador e Painéis): o balão mostra os valores da hora embaixo do mouse.
Hora sem nenhum registro aparece como "sem dados" (a linha não liga os pontos). **Marco da atividade › Manual** compara antes × depois.
Banda pelo nome da célula (`4G-SITE-26-1A` → 2600 MHz).

**Base de KPIs da TIM (v8.81):** a aba também abre a planilha por célula e hora com as colunas `Date`, `Cell` e `TIM_…` (4G e 5G; se vier em .7z, extraia antes).
KB da base = 1.024 bytes, então os GB daqui ficam 2,4% acima de um relatório que divide o KB por 1 milhão. Ela traz usuários **máximos** no 4G e **médios** no 5G.

**Quatro gráficos do evento (v8.81, relatório Por célula):**
- **Usuários por hora e dia:** um mapa por tecnologia (linhas = dias, colunas = horas), com o pico contornado.
- **Offload 5G:** volume 5G ÷ (4G + 5G), total ou por site. Precisa dos arquivos do 4G e do 5G; só entram as horas completas nos dois.
- **Vazão: melhor e pior célula:** as duas em destaque e as outras em cinza (o mouse mostra o nome). Média Σ÷Σ; célula com menos da metade das horas não disputa.
- **Piores células em acesso:** pior hora de cada célula e quantas horas ficaram abaixo do limite. Conta: `TIM_ACC`; no MAE, RRC × E-RAB (ou o que houver) no 4G e
  adição da perna 5G no 5G. Não contam horas com disponibilidade abaixo de 98% ou menos de 10 tentativas.

**Mapas de calor (v8.59):** em **KPIs** marque até 6; cada um vira um mapa, com as mesmas linhas e horas (o mouse destaca a mesma linha e hora em todos).
**Linhas por** célula, site × banda, banda ou site; **Disposição** um embaixo do outro ou lado a lado. No PDF, cada mapa é um bloco; Copiar/PNG junta todos numa imagem.

## Copiar painel para e-mail (aba Relatórios de KPIs)

O botão **📋 Copiar painel p/ e-mail (selecionados)** copia em HTML os gráficos marcados em "Painel": o cabeçalho e **uma imagem por gráfico**, com largura fixa (até 900 px, resolução 2×). Cole com Ctrl+V no Outlook: as imagens entram no tamanho certo e não encolhem no envio (antes era uma imagem única e muito alta, que o Outlook reduzia e ficava ilegível). Se o navegador bloquear a área de transferência, baixa o PNG do painel. O **⬇ PNG painel** continua gerando a imagem única.

## KPIs MAE (aba Relatórios de KPIs) — fase 1: descoberta no SFTP

Painel **KPIs MAE · Explorar SFTP** no topo da aba Relatórios de KPIs (recolhido por padrão). Precisa do
helper **v2.2+** com `paramiko` (o instalador já instala; para atualizar, rode o instalador de novo).

- Login SFTP (10.220.30.9:22, somente leitura; pode reaproveitar a senha do MML — fica só no helper).
- **Escanear pastas**: árvore de `/opt/oss/server/var/fileint` com nº de arquivos e data mais recente.
- **Peek**: abre 1 arquivo (`.xml.gz`, `.xml`, `.csv`), mostra as 80 primeiras linhas e um resumo
  (measInfo, granularidade, measTypes nomes/IDs, tipos de `measObjLdn`, NEs conhecidos).
- **Procurar RAN automaticamente**: abre o arquivo mais recente de cada pasta com dados e diz se há RAN.
- **Baixar relatório (.txt)** para enviar e seguir para a fase 2 (coleta e conversão para o formato do Query Result).

Rotas do helper: `POST /sftp/login {user,pwd,useMml}`, `POST /sftp/logout`, `GET /sftp/ls?path=`,
`GET /sftp/scan?root=&depth=`, `GET /sftp/peek?path=`, `GET /sftp/probe?root=&depth=`.

## Potência (aba 7) — NB-IoT na conta (v8.19)

A portadora NB-IoT que usa as **mesmas portas** de uma célula LTE sai do mesmo PA. Com **Descontar NB-IoT** ligado (1 · Padrão,
padrão ligado), a potência dela é **reservada antes de dividir** o PA entre as LTE, como o 3G:
- potência por porta do NB-IoT = 12 subportadoras (1 PRB) × potência do RS **atual** dela (`LST PDSCHCFG`, 0,1 dBm);
  com PA > 0 dB no NB-IoT, usa o RE de dados (pior caso). Ex.: RS 202 (20,2 dBm) → 104,7 mW × 12 = **1,26 W/porta**.
- LTE: `(potência da RRU − 3G − NB-IoT)` e depois a divisão normal. Coluna de divisão mostra "−IoT x W"; selo "NB-IoT … reserva x W/porta".
- RRU multibanda com limite conjunto da doc: a reserva sai da parte das LTE que dividem a porta. AAU Massive MIMO: NB-IoT não entra.
- PA separado por banda: só desconta o NB-IoT da mesma banda. NB-IoT sem RS atual: não desconta e avisa.
- A linha do NB-IoT continua "não mexe" (o script não altera o NB-IoT), mostrando quanto ele reserva. Desligue a opção para a conta antiga.
- **Doc L+M (v8.20)** — "NB-IoT Typical Power Configurations (RRU) (V100R016C10_07)", aba *L+M Configuration Combination*
  (`PW_HW.LM`/`nbMax`): pela largura da LTE (5/10/15/20 MHz) e pela potência por canal da RRU (total L+M, linha de maior valor ≤
  potência da RRU) sai o **máximo da âncora NB-IoT**. NB-IoT acima dele = aviso "baixe o RS do NB-IoT"; NB-IoT sem RS lido = reserva
  o máximo da doc. Ex.: LTE 20 MHz com 40 W/canal → NB-IoT até 1,6 W; LTE 10 MHz com 38,4 W → até 3 W.
- Ainda não entra: os módulos em que a doc diz que a sobra do NB-IoT **não** pode ir para a LTE (tabela de cada RRU) — nesses a
  LTE fica no valor fixo da tabela.

## Potência (aba 7) — células marcadas (v8.11)

Ao abrir, só vêm **marcadas** as células em que o script muda alguma coisa (RS, PA ou PB). Célula sem mudança começa
desmarcada — marque à mão se quiser que entre mesmo assim (fica guardado no histórico).

## Potência (aba 7) — sugestão de maior uso do hardware (v8.55)

Card **Sugestão · maior uso do hardware**: para cada equipamento do site mostra a potência usada hoje, a sugerida e o limite,
com o PA/PB que enche o PA tanto no símbolo com CRS quanto no sem CRS (sem boost: **−3 / 1**).
Com **CRS Power Boosting** mantém o PA/PB que está no site e só ajusta o RS (v8.56): em campo o eNodeB recusou PA 0 com boost de 3 dB
(*1973485797 · The cell power exceeds the RRU capability*), mesmo com a conta abaixo do limite da doc.
A potência por célula é a "Auto" da tabela 2 (doc Huawei, já sem 3G e NB-IoT). **Dados** = variação do PDSCH; **Cobertura** = variação da RSRP
(laranja se cair mais de 1 dB). "Hoje" em vermelho = pela conta, passa do limite da doc. **Aplicar** só preenche o Proposto; há Desfazer.
Coluna **Uso** da tabela 2 = uso real (símbolo com CRS × sem CRS); o valor da planilha original fica na dica do mouse.

## Potência (aba 7) — 5G na mesma tabela (v8.57)

As células **5G (NR)** aparecem na tabela 2, no card de sugestão e no mesmo script/rollback do LTE. O 5G não usa RS/PA/PB: a potência é o
**Max Transmit Power** do `LST NRDUCELLTRP`, em 0,1 dBm **por canal TX** (na tela: colunas RS/RSmml; coluna Usar em W por canal).
Limite: linhas NR TDD da *Typical Power Configuration Reference for AAU* (AAU5310, 5313, 5339/w, 5612, 5613, 5614, 5631, 5636/w, 5639/w, 5649,
5811, 5831), pela largura e pelo nº de portadoras. Sem sugestão (só a potência atual) quando o modelo não está na doc, há LTE na mesma AAU ou
o TRP está em mW. Quando a potência atual está **abaixo** do limite da doc, a aba já propõe o **aumento** e a célula entra no script (v8.79):
`MOD NRDUCELLTRP: NrDuCellTrpId, MaxTransmitPower`. Para não mexer, desmarque a célula. Se a atual está no limite ou acima, fica como está
(baixar só com "Aplicar" ou digitando os W).
O ⟳ Reler potência também lê o `LST NRDUCELLTRP` quando o site tem 5G. Conferido em campo na AAU5636w, 100 MHz (dez/2026): 350 → 369 (3,2 → 4,9 W por canal).
A **AAU5636m** (64T64R, 320 W) não está na tabela da Huawei: no 5G de 3500 usa os limites da AAU5636w (5 W por canal em 100 MHz) como **estimativa**, com aviso (v8.80).

## Potência (aba 7) — limites da documentação Huawei

A conta de RS/PA/PB usa os limites de hardware da documentação Huawei (SRAN16.1 / V100R016C10),
gravados em `js/pw_hw.js` (80 modelos). Liga/desliga em **1 · Padrão → Limites da documentação Huawei**
(desligado = regra antiga, potência do DSP BRDMFRINFO). Modelo fora da doc também usa o BRDMFRINFO.

- **RRU** (por canal): `Maximum Output Power` de cada *Technical Specifications* (RRU32xx, 38xx, 39xx, 59xx, 5513t…).
  RRU multibanda com limite conjunto da doc (RRU3962, RRU3965, RRU5513t). Desconto de 1 W para 60/80 W continua.
- **AAU convencional e RU** (AAU3902, 3920, 3940, 5940, 5942, 5243, 5972; RU3971/3952m/3832/3260/3261/5301 das AAU3910/3911/3961).
- **LampSite pRRU** (mW por canal, PA separado por banda; regra UMTS+LTE na mesma banda).
- **AAU Massive MIMO** (potência total da portadora, pela *Typical Power Configuration Reference for AAU*):
  AAU5726 (1800+2100 e AWS+PCS), AAU5711/5711a e as AAU LTE TDD (5313, 5339, 5613, 5614, 5631, 5636, 5639, 5649, 5271, 5281, 5831).
  AAU5726: 1800 ≤ 200 W, 2100 ≤ 200 W, juntas ≤ 300 W; máx. 2 LTE por banda; 2100 até 2 UMTS + 2 LTE; LTE 5 MHz ≤ 60 W.
- **AAU5733** (2600 B7, 32T32R, v8.54): **240 W no total** da AAU, máx. 2 LTE (*AAU5733 Technical Specifications* V100R020C10).
  A *Typical Power Configuration* da pasta não traz esse modelo, então a potência por portadora é **calculada**: 1 LTE = 240 W;
  2 LTE = sempre a mesma densidade (20+20 MHz = 120 + 120 W; 20+10 MHz = 160 + 80 W), qualquer que seja a opção de divisão.
  LTE 5 MHz ≤ 60 W por segurança (regra da AAU5726, com aviso). Avisa se a soma passa de 240 W ou se a portadora fica abaixo de
  15 W (total ÷ 16). NR FDD na mesma AAU: não calcula sozinha, digite a potência do LTE.
- **AAU5768** (1800+2100, 32T32R): **400 W no total**, lido na etiqueta do módulo (`DSP BRDMFRINFO`: `1800~2100A … 32T32R 400W`) e no `DSP RRU` (56 dBm).
  Sem manual Huawei, a regra saiu da leitura de 97 AAUs da rede (v8.76): a potência é um **total único dividido entre as portadoras das duas bandas**,
  e a soma nunca passa de ~329 W. A aba usa **320 W** com as duas bandas no ar, com a mesma densidade (W/MHz) em todas as portadoras, então o RS fica igual:
  10 + 10 MHz = 160 + 160 W; 2100 15+10 + 1800 10 MHz = 137 + 91 + 91 W. Limites já aceitos: 1800 até 160 W; 2100 até 200 W com 1 LTE ou 240 W com 2;
  o que uma banda não pode usar vai para a outra (1800 20 + 2100 10 MHz = 160 + 160 W). LTE de 5 MHz ≤ 60 W (regra da AAU5726).
  A aba avisa que é estimativa e não calcula com 3G ou 5G na mesma AAU: digite a potência.
- **RRU5527t** (1800/2100/2600, `4*160W`, v8.77/8.78): os 160 W do `DSP BRDMFRINFO` são o total do canal para as três bandas. O limite de cada banda vem da
  etiqueta no *RRU5527t Hardware Description* (W da banda ÷ 4 canais): 1800 e 2100 até **120 W por canal**, 2600 até **60 W por canal**, com a mesma densidade
  nas portadoras (2600 20 + 10 MHz = 40 + 20 W, RS 182 nas duas). Com mais de uma banda na mesma RRU
  (v8.78): 1800+2100 juntas até 120 W, total 160 W (menos o desconto de 1 W). O limite conjunto é **estimativa** pela RRU5526t e RRU5513t, e a aba avisa.

Visual da tabela igual ao original (colunas RRU · LTE juntas · 3G · Auto · Usar). Na AAU Massive MIMO a coluna
RRU mostra a potência total da portadora (Σ), "Auto" mostra o total da AAU (ex.: 300/300 W) e a coluna 3G vira o
**nº de portadoras UMTS** da AAU (inclua as que vão entrar; os W vêm da doc). Na RRU, para adicionar UMTS, digite
os W por canal do 3G novo na coluna "3G (W)".

**RS na AAU Massive MIMO:** a potência da célula (coluna "Usar"/"Auto") é o total da célula; o RS é **por porta**,
então a conta divide pelo nº de portas CRS (32T32R/8T8R → 4) e arredonda o RS **para baixo**. Ex.: AAU5726 2100,
150 W ÷ 4 células (sector split) = 37,5 W/célula ÷ 4 portas = 9,375 W/porta → 15 MHz, PA −3, PB 1 → **RS 13,1 dBm (131)**.
Sem isso o eNodeB recusa o `MOD PDSCHCFG` com *1977761760 · Failed to check the power parameter configurations of the cell*.

**CRS Power Boosting:** a aba lê o `CRS Power Boosting Amplitude` do `LST PDSCHCFG`. Com boost (ex.: 3 dB nas
AAU Massive MIMO) o CRS sai acima do RS e o eNodeB soma isso: o RS é calculado pelo símbolo com CRS boostado
(37,5 W/célula, 4 portas, PA −3, PB 1, boost 3 dB → **RS 11,9 dBm (119)**; 8 células = 297 W ≤ 300 W).
Sem isso: *1973485797 · The cell power exceeds the RRU capability*. Células fora do ar (DSP CELL) ganham aviso:
o eNodeB não soma elas na checagem, mas a conta já reserva a potência delas. O script põe primeiro as células que
**baixam** a potência e depois as que sobem, para não passar do limite no meio da execução.

**Destaque ao clicar:** clicar numa linha pinta a célula (laranja forte) e todas as células LTE que dividem as mesmas
portas/PA com ela (laranja claro) — na AAU Massive MIMO, todas as células da AAU. Clicar de novo tira o destaque.

## Dimensionamento BBP — Massive MIMO e avisos

- Células **32T32R / 64T64R** contam como **portadoras** (AAU × EARFCN) nas colunas 32x32 / 64x64 da planilha,
  e não como células LTE comuns. Sector split (várias células na mesma AAU e EARFCN) = 1 portadora.
  Ex.: SR-JECE51, UBBPg3 com 24 células 32T32R (3 AAU5726 × 2 portadoras) → **6/6 portadoras**.
- Avisos (⚠ em Observações): células acima de 4T4R (8T8R), LTE FDD + TDD no mesmo grupo, Massive MIMO junto com
  células comuns, NR FDD pela coluna NR (TDD), e modo LM das placas "somente BW10M" (LBBPd2/UBBPd4) com LTE > 10 MHz —
  inclusive na sugestão de ampliação.
- **UMTS 2R × 4R:** célula UMTS em Baseband Equipment com *UMTS UL Demodulation Mode = 4 canais* (LST BASEBANDEQM da
  rodada 2; típico de AAU / RRU 4T4R) é 4R e conta **2×** no limite de células 2R da placa (regra 2R + 2 × 4R ≤ limite;
  UBBPd2/d4/d5/e2: 2R + 4R ≤ 6), além do limite de células 4R (BBU Technical Specifications, tabelas 1-28 a 1-31).
  Ex.: SR-JECE51, UBBPg2 slot 2: 6 × 2R (RRU3936) + 6 × 4R (AAU5726) = 18 de 12 → Excedida.

## ENG-SI (aba 15) — banco de IPs TIM/VIVO

> **Não existe aba 13.** A numeração pula do 12 para o 14 e o código bloqueia qualquer aba 13
> (ela é retirada da tela com um aviso vermelho).

A aba **14 · ENG-SI** junta os IPs de todas as ENG-SI num banco único, visto por todos os computadores
(inclusive o da VPN, que não sincroniza o OneDrive) e pelo celular:

```
e-mail com ENG-SI ──Power Automate──► OneDrive (como hoje)
                              └──────► Google Drive, pasta ENG_SI (“qualquer pessoa com o link”)
Baseline (aba 15) ──API do Google Drive + chave──► lista/baixa só o que é novo
                  └─ lê o .xlsx no navegador ──Apps Script (mesmo do histórico)──► planilha (abas engsi…)
```

- **Ler novos**: consulta a pasta e lê só arquivos novos ou alterados (registro por arquivo). Cópias com o
  mesmo conteúdo (`20261112_…_ENG-SI…`, `(1)`) viram **Duplicado**; versão menor do mesmo nº vira **Versão antiga**.
- **Carregar do PC**: plano B, escolhe os .xlsx à mão.
- **Leitor** (`js/engsi_core.js`, sem DOM, testável no node): procura em *PROJETO LÓGICO AUTOMÁTICO* e
  *PROJETO LÓGICO* toda linha de cabeçalho com rótulos de IP/VLAN/máscara (com os cabeçalhos de grupo acima).
  Operadora pelo rótulo, pelo grupo ou pela coluna vizinha; bloco sem operadora (ex.: "MAE / IP INFO") pela
  regra ensinada, pela faixa de IP (10.195.x/10.109.x = VIVO, mais faixas aprendidas do banco) ou pelo nome
  (18NL…/7NL… = VIVO); sem pista nenhuma = TIM. IP sem pontos (`10109160222`) é refeito; IP × gateway × máscara
  × rede são conferidos; AUTOMÁTICO + PROJETO LÓGICO do mesmo site são juntados (ex.: VLAN VIVO só no bloco MAE)
  e divergência vira **Revisar**. Formato antigo 2G/3G (RAT/OMCH/CPUP) e blocos NodeB são ignorados.
- **Sites e IPs**: filtros (operadora, regional, tecnologia, status, só VIVO, versões antigas), busca por
  site/IP/VLAN/ENG-SI, detalhe com a célula de origem de cada valor, copiar, exportar .xlsx.
- **Ordem dos blocos**: 1 Arquivos ENG-SI, 2 Sites e IPs, 3 Arquivos lidos, 4 Revisão.
- **Revisão**: corrigir valores (salvos no banco para todos, aba `engsi_ajustes`) ou ensinar a operadora de um
  tipo de bloco (aba `engsi_regras`; o arquivo é relido na hora).
- **Link para o original**: nome/nº da ENG-SI abre o arquivo no Google Drive (tabela, detalhe, revisão, arquivos).
- **Mostrar a planilha e ensinar**: abre a ENG-SI dentro da aba (amarelo = células que o leitor usou); clicando
  numa célula diz-se o que ela é (ex.: VLAN VIVO). Com rótulo em cima ou à esquerda vira regra (`lab|col|rótulo|grupo`
  em `engsi_regras`) usada nos próximos arquivos — valor embaixo/ao lado do mesmo rótulo, dentro ou fora de tabela;
  sem rótulo, só ajusta aquele site. “Reler com o leitor/regras novas” aplica as regras nos arquivos já lidos.
- **RS_4G etapa 0 b)**: botão **Usar o banco ENG-SI (aba 15)**; ao escolher um site que está no banco os IPs
  vêm sozinhos (uma ENG-SI do próprio site arrastada à mão tem prioridade).

### Configuração (uma vez)

1. **Apps Script** (planilha do histórico → Extensões › Apps Script): colar `Historico.gs` no `Código.gs`, criar
   `EngSi.gs` com `google-apps-script/EngSi.gs` e **Implantar › Gerenciar implantações › editar › Nova versão**.
   O script só mexe na planilha (`@OnlyCurrentDoc`): não pede acesso ao Drive (a conta eng.eudenes@gmail.com
   bloqueia esse acesso para scripts).
2. **Chave da API** (console.cloud.google.com, conta eng.eudenes@gmail.com): projeto novo → ativar
   **Google Drive API** → Credenciais › Criar credenciais › **Chave de API** → restrições: Sites
   `https://eudenes.github.io/*` **e** `https://baseline-huawei.eng-eudenes.workers.dev/*` (Cloudflare) e API **Google Drive API**.
   As chamadas ao Drive mandam a origem do site como Referer (`referrerPolicy: "origin"`), porque o Worker usa
   `Referrer-Policy: same-origin`; erro 403 de site mostra o endereço que falta na chave.
3. **Google Drive**: pasta `ENG_SI` compartilhada como **Qualquer pessoa com o link · Leitor**; carga inicial
   arrastando os .xlsx do OneDrive. Na aba 15, **⚙ Pasta e chave**: colar o link da pasta e a chave
   (ficam na aba `engsi_config` da planilha, valem para todos os computadores).
   Atenção: quem tiver o link da pasta consegue abrir as ENG-SI.
4. **Power Automate**: no fluxo que salva a ENG-SI do e-mail, acrescente **Google Drive › Criar arquivo**
   (pasta `/ENG_SI`, nome = nome do anexo, conteúdo = conteúdo do anexo).

## E-mail de resposta (aba 9 · Documentação lógica › card 5)

Resposta padrão do e-mail de REUSO / TECH LINE, com as pessoas da regional marcadas (hoje: **Sul**):
licença → Mauricio Parussini · log → Marco Fiorani · CDD + BULKLOAD → ValidationHub · tráfego → Elisabeth da Silva Martins · alarme (print + comentário).

1. Gere o card 4 (BULKLOAD + CDD + Logs): os três arquivos entram sozinhos em **Anexos** (ou use “+ Adicionar arquivo do PC”).
2. **📷 Ler prints no MAE** roda `LST LICENSECTRL`, `CHK DATA2LIC:;` e os comandos da aba 2 (células, usuários, alarmes), só leitura.
   - **Células e tráfego** e **Alarmes ativos** saem no visual da nossa plataforma, com a logo da Telebit (usuários no canto direito; alarmes com os mesmos filtros da aba 2).
   - **Licença** sai como o quadro **Status da Licença** da aba 2 (emergência + Check Result + itens acima do licenciado), com a logo.
   - **⇢ Importar da aba 2** (em cada print) e **⇢ Importar tudo da aba 2** (os três): montam os prints com o que a aba 2 já leu
     do mesmo site, sem rodar nada no MAE (v8.1).
   - Sem MAE: **Ler do TXT de logs** (células e alarmes) e cole a licença na caixa “Colar a resposta manualmente”.
3. Ajuste o comentário do alarme e, se quiser, o texto na prévia (para guardar o texto para as próximas vezes, veja abaixo).
4. **📋 Copiar e-mail** → no Outlook, abra o e-mail recebido → *Responder a todos* → Ctrl+V. Se um print não colar, use **Copiar imagem** no quadro dele.
5. **⬇ Baixar anexos** baixa CDD, BULKLOAD e Logs (faltando algum, oferece gerar pelo card 4) → arraste para a resposta.

### Regionais e texto padrão (v7.13)
- **✏️ Editar regional** / **+ Nova regional**: nome, **Para** e **Cc** (um por linha, `Nome <e-mail>`; dá para colar direto
  do Outlook), quem é marcado em cada bloco (licença, log, CDD + BULKLOAD, tráfego), **fonte** e **tamanho da letra**
  do e-mail → **💾 Salvar regional**. **Excluir regional** apaga (precisa ficar pelo menos uma).
- **💾 Salvar este texto como padrão da regional**: o texto da prévia (como está, com as suas mudanças) vira o modelo
  dos próximos e-mails dessa regional. Saudação, pessoas marcadas, prints e comentário do alarme continuam entrando
  sozinhos (no modelo ficam como `[[saudacao]]`, `[[@lic]]`, `[[print:lic]]`, `[[comentario]]`…).
  **Voltar ao texto original** apaga o modelo salvo.
- Prints no e-mail saem com **borda cinza de 2¼ pt** (3 px) e **sombra externa leve, deslocada para baixo e à direita** (v8.34),
  no estilo básico de imagem do Outlook. A moldura é gravada no próprio PNG (o Outlook não desenha sombra de CSS), então vale
  na prévia, no Copiar para o Outlook e no print copiado sozinho. O **Copiar imagem** da aba 2 · Status do site sai com a mesma
  moldura (v8.35), com os logos da TIM e da Telebit e o **nome do site em destaque**; o nome do quadro fica pequeno embaixo (v8.67). Os prints do e-mail (aba 9: células, alarmes e licença) seguem o mesmo padrão (v8.68).
- Tudo fica na planilha do histórico (aba `mail_regionais`) e vale para **todos** os computadores; cópia no navegador
  (`docMail.regs.v1`) se a planilha estiver fora. As regionais do código (`REGIONAIS` em `js/doc_mail.js`) são só o
  ponto de partida.
  **Instalação (uma vez):** no Apps Script da planilha, crie o arquivo `MailRegionais.gs` com o conteúdo de
  `google-apps-script/MailRegionais.gs`, atualize o `Historico.gs` (2 linhas `mail_`) e publique em
  **Implantar › Gerenciar implantações › ✎ › Versão: Nova versão › Implantar**. Antes disso, o card avisa
  "ainda não guarda as regionais" e tudo vale só no navegador.

## Organização do código (v7.45)

Para quem for mexer na ferramenta (o uso não mudou):
- `index.html` tem só o HTML das abas; os estilos estão em `css/app.css` e todo o JavaScript em `js/` (um arquivo por aba ou função).
- O código está formatado (uma instrução por linha) e cada função tem um comentário em português dizendo o que faz.
- Botões têm um padrão único: vermelho (ação principal), cinza (secundária), contorno vermelho (apagar/parar) e verde (▶ Executar no site).
- As versões antigas da página foram para a pasta `antigos/`.
- O mapa técnico completo (onde fica cada coisa e as regras) está no `CLAUDE.md`.

## Tabelas — mesmo padrão em todas as abas (v7.42)

Toda tabela de dados das abas (Entrada/histórico, Status do site, Inter-Freq & CA, Potência, Documentação, RanSharing, New Site, 3G/4G → SRAN, ENG-SI…) tem os mesmos recursos da tabela de Placas & Células (`js/tabelas.js`, liga sozinho em tabelas novas):

- **▾ no título da coluna**: ordenar A→Z / Z→A e filtrar por valores (com pesquisa), igual ao filtro estilo Excel. Títulos com controles próprios (ex.: RMV/ADD das colunas da matriz de CA) ficam sem ▾.
- **Pesquisar na tabela** + contador "x de y linhas" + **✕ Limpar filtros** + **⧉ Copiar tabela** (linhas visíveis, para colar no Excel) — em tabelas com 6 linhas ou mais (não aparece quando o card já tem pesquisa própria, como no ENG-SI).
- **Largura das colunas**: arraste a borda direita do título; duplo clique volta ao automático. Fica salva neste PC (`localStorage` `baselineHuawei.tbxLarguras.v1`). Vale também nas tabelas de Placas & Células.
- **Área da tabela** redimensionável pelo canto ↘ (para baixo e para os lados) e cabeçalho fixo ao rolar.
- Ordenar/filtrar só mexe na tela e volta sozinho quando a aba redesenha a tabela. Para deixar uma tabela de fora: `data-tbx="off"`.

## Clique no comando → resposta (v7.42)

Em toda caixa de comandos de leitura (Rodada 1 e 2, consulta RNC da aba 4, RanSharing: comandos do site, TX e RNC), clicar num comando seleciona a resposta dele na caixa de respostas. Correções da v7.42: a caixa de respostas rola para ficar visível abaixo do cabeçalho fixo (antes podia ficar escondida atrás dele e parecia que não funcionava) e pisca em amarelo; as caixas de respostas do RanSharing (site, TX e RNC) passaram a ter a mesma altura da lista de comandos.

## Abas na lateral

No computador as abas ficam numa barra fixa colada na esquerda da tela (nome + número + selo de status). O botão
**« Recolher abas** no pé da barra deixa só os números (passe o mouse para ver o nome); a escolha fica salva neste navegador.

Ao trocar de aba, a tela nova aparece na hora e "assenta" com um deslize curto de 240 ms (sempre da esquerda para a direita). Não atrasa nada: o conteúdo já está na tela desde o clique. Quem
ativou "reduzir movimento" no sistema fica sem animação.

## Animações (v7.4)

Todas leves (só transparência, movimento e sombra, sem nada rodando sem parar):
- **Cascata**: ao trocar de aba, os blocos visíveis aparecem um após o outro (até 12).
- **Skeleton**: barras com brilho passando no lugar de "Aguardando leitura…" enquanto a 1ª leitura do site roda (aba 2) e enquanto o banco carrega (aba 15). Classe `.skel` (`<div class="skel"><i></i><i></i><i></i><i></i></div>`) serve em qualquer aba.
- **Destaque no mouse**: o card ganha uma sombra suave (sem se mover, para não atrapalhar dicas e o arrastar de colunas). Só em telas com mouse.
- Com "reduzir movimento" ligado no sistema, cascata e brilho ficam desligados.

## Celular

`js/mobile.js` ajusta todas as abas para telas até 820 px (cabeçalho compacto, abas com rolagem lateral,
grades em uma coluna, tabelas largas rolando de lado, campos com 16 px). Não muda nada no computador.

No celular aparece no canto de baixo, à direita, o botão **🖥 Ver como no computador** (v7.11): a página passa a ter 1280 px de largura,
igual ao PC, e dá para afastar e aproximar com os dedos (o "Versão para computador" do Chrome/Safari no iPhone não faz isso
sozinho). **📱 Ver como celular** volta ao visual normal. A escolha fica gravada no aparelho.

## BKP, CFGFILE e SW (aba 3)

Precisa do helper **v3.4+** (rode o instalador de novo; a aba avisa quando o helper do PC é antigo) e
da conexão feita no painel **Executar no MAE** da aba Entrada. Sub-abas: **Software · CFGFILE · BKP · Status e logs**.

- **Software** — ao carregar o site (na Entrada ou aqui) roda `LST SOFTWARE:;` e mostra o que está na
  **Main Area** (Application Type + versão) e o BLS (Software Type). Perfis RAN19 SPC220, RAN19 SPC260,
  RAN20 SPC270, Supply, BLS e Personalizado; avisa se a versão escolhida já está ativa. Gera
  `DLD SOFTWARE` / `SPL SOFTWARE` e, se pedido, `ACT SOFTWARE`.
  **ATL** em caixas de seleção (GBTS, NodeB, eNodeB, RFA, gNodeB; Todos/Nenhum), igual ao MAE: vale para o DLD e o ACT
  (`ATL=NodeB&eNodeB`); nenhuma marcada = não envia ATL.
- **CFGFILE** — envia um XML ao servidor de arquivos (FTP ou SFTP, pelo helper), confere o tamanho e só
  então libera o `DLD CFGFILE`. O servidor do **upload** (padrão `10.220.30.9`, SFTP 22) e o IP que vai
  **no comando** (padrão `10.220.4.134`, visto só pelos sites) são campos diferentes.
  Ativação: `ACT CFGFILE:MOD=XML,EFT=IMMEDIATELY;`.
- **3G puro (WCDMA)** — antes de todo ULD/DLD (BKP XML, DLD CFGFILE, DLD/SPL SOFTWARE e o backup da aba 14)
  a aba roda `LST NODE:;` no site. Product Type com **WCDMA** e sem LTE = 3G puro: só o comando do site muda,
  com `IP="10.220.30.134"` e `USR="ftpuser"` (mesma senha e DIR). O lado do PC (conferir a pasta, renomear o
  arquivo, upload do XML) continua no servidor de sempre (`10.220.30.9`). Os dois valores ficam na barra
  **📡 3G puro (WCDMA)** no topo da aba.
- **BKP** — `LST NODE:;` escolhe a lista de logs pelo *Product Type* (tem WCDMA → WCDMA; tem LTE → LTE;
  senão → SRAN; dá para forçar), roda a lista e salva `<SITE>_LOGS_<data>.txt`; depois
  `BKP CFGFILE:ENCRYPTMODE=UNENCRYPTED;` → `LST CFGFILE:;` → `SET FTPSCLT` → `ULD CFGFILE` para
  `/ftproot/ronaldinho/BKP/`, espera o `CFGDATA.XML` chegar e renomeia para `<SITE>_CFGDATA.XML`
  (se já existir, entra a data/hora). TXT e XML vão para `<pasta 2026 do OneDrive>\<SITE>\`.
  - A pasta 2026 é do OneDrive da empresa: uma vez em cada PC, abra o link da pasta no navegador →
    **Adicionar atalho a Meus arquivos**; ela aparece no Explorador e o botão **Procurar** acha.
    Sem pasta configurada, os arquivos são baixados pelo navegador no fim.
- **Status e logs** — histórico da sessão (exportável) e ajustes de espera.

Regras de execução:
- Todo comando em que o site usa FTP/SFTP (`DLD SOFTWARE`, `SPL SOFTWARE`, `DLD CFGFILE`, `ULD CFGFILE`)
  vai precedido de `SET FTPSCLT:ENCRYMODE=Plaintext;`.
- `DLD SOFTWARE`, `ACT SOFTWARE` e `BKP CFGFILE` só contam como concluídos quando o site reporta
  **`Status = Success`** (o `Progress = 100%` sozinho fica como 99% "aguardando Status = Success");
  `Status = Fail` encerra como falha. Os demais: se o site mandar relatórios de progresso, também esperam
  o Success; se não mandar, terminam após o silêncio configurado.
- O percentual é lido só da linha `Progress = N%`.

Os comandos demorados rodam **em segundo plano no helper**, em uma sessão MML própria: o percentual
aparece no topo da aba e no botão **BKP, CFGFILE e SW**, e as outras abas continuam livres.

Segurança:
- **Senha padrão salva neste PC**: digite uma vez na barra 🔒 do topo da aba e clique em
  **Salvar neste PC**. Ela fica no helper do computador (`senha_padrao.dat`, cifrado pelo Windows/DPAPI:
  só o mesmo usuário do Windows abre) e vale para o upload, o backup e todos os comandos (`PWD`).
  A página nunca recebe a senha de volta: manda um marcador e o helper troca pela senha real só na hora
  do envio. Um campo de senha preenchido na tela tem prioridade sobre a salva.
- Nenhuma senha fica no código, no repositório, no `localStorage`, em log ou no TXT; sempre aparece como
  `PWD="********"`.
- `ACT SOFTWARE` e `ACT CFGFILE` reiniciam o site: exigem digitar `ATIVAR <NE>`. O ACT automático ao fim
  do download vem desmarcado e pede uma 2ª confirmação.

Rotas novas do helper:

| Rota | Função |
|---|---|
| `POST /job/start {ne, title, steps:[{cmd,label,long,need,maxsec,quiet,…}], pctRe, doneRe, failRe}` | inicia a tarefa; `need: "success"` exige `Status = Success`, `"auto"` só se houver relatório de progresso; passos especiais `#WAIT` `#UNTIL` `#NODEINFO` `#COLLECT` `#FSPREP` `#FSFETCH` `#SAVE` |
| `GET /job/file?id=&name=` | baixa um arquivo gerado pela tarefa (TXT dos logs / XML do backup) |
| `POST /local/check {path}` · `POST /local/find {name}` | confere a pasta local (OneDrive) / procura a pasta 2026 dentro do OneDrive do PC |
| `POST /local/pick {start}` (v3.5) | abre a janela do Windows "Procurar pasta" neste PC e devolve o caminho escolhido (`{ok, path}`; cancelou = `ok:false`) |
| `GET /job/status?id=&full=1` · `GET /job/list` · `POST /job/stop {id}` | andamento (com percentual) e parada |
| `POST /file-server/test {host,protocol,port,user,pwd,dir,probe}` | testa conexão/login; `probe` tenta também FTP 21 e SFTP 22 |
| `POST /file-server/list {…,dir}` | lista o diretório |
| `POST /file-server/upload {…,dir,name,data(base64),overwrite,direct}` | envia como `.part`, confere o tamanho e renomeia |
| `POST /secret/set {pwd}` · `POST /secret/clear` | salva / apaga a senha padrão neste PC (nunca é devolvida) |
| `POST /pm/fetch` · `GET /pm/progress` · `POST /pm/abort` | coleta PM (vindas do `mml_helper_v3.py`) |

### Cronômetro · Backup XML × Rodada 1 (sub-aba BKP, passo 5)

Para decidir se vale trocar os `LST` da Rodada 1 pelo backup XML:
- A aba 1 (Executar no MAE) grava o tempo de cada **Rodada 1** e **Rodada 2**.
- Todo backup com XML liga um **⏱ cronômetro** ao vivo no passo 4, com as partes: **BKP no site** → **Enviar ao servidor**
  (LST CFGFILE, pasta, ULD, renomear) → **Gravar no OneDrive** (se houver pasta) → **Baixar para a página** → **Ler o XML**.
  O total é a soma dessas partes (os logs TXT ficam fora; para medir só o XML, desmarque **Logs**).
- Na leitura, o XML é aberto inteiro e conta os objetos; a tabela mostra os **tipos de objeto que a Rodada 1 não traz**
  (classes sem `LST` correspondente), para ver que informação extra o XML tem.
- O passo 5 mostra a média de cada um e a lista por site; **Copiar resultados** gera o texto para comparar.
  As medições ficam neste navegador (`localStorage` `tbTempos.v1`).

### Roteiro do primeiro teste (na máquina com VPN)

1. Rode `tools/Instalar_Helper_MML.bat` e aguarde o **PRONTO**.
2. Abra o Baseline → aba **Entrada** → **Conectar** (usuário e senha do MAE).
3. Aba **2 BKP, CFGFILE e SW** → digite o site de teste no topo → na barra 🔒 digite a senha padrão → **Salvar neste PC** (só na 1ª vez em cada PC).
4. **CFGFILE**: **Testar conexão** (mostra qual protocolo/porta respondeu) → **Listar diretório**.
5. Arraste um XML pequeno para a área tracejada → **Enviar XML** → confira o **Caminho remoto**.
6. **Gerar comando** → confira → **Executar na BBU** (deixe o ACT desmarcado) → confira o **RETCODE**.
7. **Software**: confira a tabela do LST SOFTWARE, escolha cada perfil e confira o comando. Aplique um
   download **sem** ACT automático e veja que ele só fica 100% no `Status = Success`; só depois use o ACT.
8. **BKP**: **📁 Escolher pasta…** (janela do Windows, helper v3.5) ou **Procurar a pasta 2026 no OneDrive** → **Testar pasta** → **Fazer backup** → confira
   `<SITE>_LOGS_….txt` e `<SITE>_CFGDATA.XML` na subpasta do site e o arquivo renomeado no servidor.


## 3G/4G puro → SRAN (aba 14)

A aba tem duas opções: **3G puro + LTE → SRAN** (FullScript do MAE) e **4G puro → SRAN** (conversão do backup).

### 3G puro + LTE → SRAN

Para colocar o LTE na mesma BBU de um site 3G puro, já que o MAE não converte mais 3G em SRAN. Junta:

- o **backup do site 3G** — feito pela própria aba (botão *Fazer backup pelo MAE*, que usa a sub-aba BKP da aba 3:
  `BKP CFGFILE` + `ULD CFGFILE`) ou solto como arquivo (`…BKPFileOf_swmengine…tar.gz`, `NodeBCfg.xml`, `CFGDATA.XML`);
- o **eRPD** (células LTE) e a **ENG-SI** (IPs do LTE, aba PROJETO LÓGICO AUTOMÁTICO) — os mesmos parsers da aba 12 (New Site);
  no lugar do eRPD também vale o **RF Consolidado** (`…DadosLogicos_RF_Consolidado….xlsx`, aba *Dados Logicos*, v8.5 — abas 12 e 14):
  SITE ID → site · CellID → LocalCellId/CellId · Cellname → nome da célula (eNodeB Name = começo do Cellname, ex. `4G-MRCA17`) ·
  eNodeBID → eNodeB ID · EARFCN → DL EARFCN · PCI · TAC · Root Sequence Index → RSI · BW `20MHz` → 20 ·
  banda pelo EARFCN (sem EARFCN, pela TECH: LTE700 = 28, 1800 = 3, 2100 = 1, 2600 = 7) · TECH IoT = NB-IoT (portadora pela
  tabela EARFCN e a célula LTE âncora) · linhas NR (5G) ficam de fora. Colunas de mobilidade e MME&AMF não são usadas;
- um **site SRAN modelo** 3G+4G (padrão embutido: FullScript do SR-MFRP01; dá para usar outro).

Sai o `NaoDeletar_FullScript_RuleCheckSuccessed_….zip` (FullExport com CRC + `ScriptNeModel` + `manifest.xml`/`scriptcfg.xml`)
para importar no MAE, e o XML sozinho se preferir.

O resultado segue o padrão dos sites já integrados e funcionando (comparado com o XML do site no ar em 7 sites:
~99% dos atributos do NODE e 100% do NODEBFUNCTION iguais ao do site integrado).

- **Hardware 3G na numeração do modelo**: RRU, cadeia (RCN = SRN), setor e SECTOREQM do 3G ficam com os números do
  modelo (60, 61, 62…), TX/RX e nomes do modelo; cada cadeia chega na mesma placa/porta do backup (HSN/HPN);
  o BASEBANDEQM do UMTS é o do modelo com as placas 3G do site. As células 3G apontam para os novos SECTOREQM/BASEBANDEQM.
  Se a quantidade de RRUs do site for diferente da do modelo (ou houver RRU em cascata), fica a numeração do backup (com aviso).
- **Placas**: as do backup + a placa LTE do modelo. Se o slot dela estiver ocupado, vai para o slot livre (ordem 4, 3, 5, 0, 2, 1).
  Cadeia 3G ligada num slot sem BBP no backup (placa de outra BBU) ganha uma BBP no molde da placa LTE do modelo (com aviso).
- **Transmissão 3G**: IPs do site (Iub, OMCH, gateway, VLAN, rotas) nos objetos do modelo — IPPATH (6 caminhos e DSCP do
  modelo), SCTPLNK do Iub (temporizadores do modelo), OMCH (PEERMASK do modelo), DEVIP com os rótulos do modelo.
  Rotas do 3G renumeradas em sequência depois das do LTE, com a descrição do modelo. Rota padrão fica a do LTE; destinos
  do 3G que dependiam da rota padrão do 3G ganham rota /32 pelo gateway do 3G.
- **Relógio**: o do modelo (GNSS/TASM do SRAN). Opção para manter o do site (TASM, IPCLKLNK, GPS).
- **Não entram do backup**: RET/RETSUBUNIT/RETDEVICEDATA (refeitos em campo com a varredura de RET), E1T1/E1T1BEAR, LR,
  DL/ULFLOWCTRLPARA, FTPCLTPORT, NODEBMULTICELLGRP. ETHPORT/PHYPORT/CABINET/ALMPORT/LOCATION ficam os do modelo.
- **NODEBFUNCTION**: parâmetros do NodeB do modelo; células 3G = a célula do modelo como base + tudo da célula do site
  (identidade, UARFCN, PSC, potência, LAC/SAC/RAC…), exceto alguns parâmetros de algoritmo que ficam os do modelo
  (RADIUS, ICMODE/TURBOIC, HSPAUSERNUMEXT, CQIADJALGOFNONCON, HSDPAFULLBUFTHROUTHD…). Opção para manter tudo do backup.
- **Do modelo**: placa/RRUs/setores do LTE, eNodeBFunction, S1/X2 e o que é próprio do SRAN.
- **Do eRPD/ENG-SI**: nomes e IDs, células (PCI, RSI, EARFCN, banda, BW), TAC, NB-IoT, IPs/VLAN/loopback do LTE.
  A gerência (OMCH) continua a do 3G. Célula do modelo fora do eRPD sai.
- Classes e parâmetros aceitos: modelo de NE do MAE (BTS3900 V100R020C10SPC270) que vem no próprio FullScript.

**Card 4 · Revisar e gerar (v8.4, v8.6, v8.7)** — antes de gerar, mostra tudo o que vem do eRPD e da ENG-SI e onde entra no FullScript
(MO.atributo), editável (amarelo = trocado; fica salvo por site no navegador; **↺ Voltar tudo ao eRPD/ENG-SI** apaga):
- *eNodeB e transmissão LTE*: nome e ID do eNodeB, TAC LTE/NB-IoT, IP infra, máscara, gateway, VLAN e loopback S1/X2 (o IP OAM só aparece: fica o OMCH do 3G).
- *Células LTE*: nome, PCI, RSI, DL EARFCN, banda e BW; **✕** tira a célula, **+ Célula** acrescenta uma célula que existe no modelo
  (LocalCellId da lista). Célula do eRPD que não existe no modelo aparece como pendência antes de gerar.
- *Rotas novas*: IPRT no formato das rotas do LTE (próximo RTIDX livre; próximo salto vazio = gateway LTE).
- *Operadora, TA, S1/X2, SCTP e rotas (v8.6, editável na v8.7)*: mostra como vão sair no FullScript (modelo + backup + eRPD/ENG-SI)
  `ENodeBSharingMode`, `CnOperator` (MCC/MNC), `CnOperatorTa` (TAC), `CellOp`, `S1`, `X2`, `EPGROUP`, `SCTPHOST`, `SCTPPEER`
  (IPs dos peers), `USERPLANEHOST`, `USERPLANEPEER` e `IPRT` — todo valor é editável, como os do eRPD (amarelo = trocado,
  salvo por site; **↺ Voltar MOs ao modelo/backup** apaga só estas trocas). Listas (ex.: `SCTPPEERREFS`) separadas por vírgula.
  Campo vazio tira o atributo. As trocas entram por último no FullScript e aparecem em "Ajustes automáticos".
- *DEVIP (v8.9)*: na mesma lista, os IPs do site como no `LST DEVIP` do MAE (Cabinet, Subrack, Slot, Subboard Type, Port Type,
  Port No., VRF Index, IP Address, Mask, Borrow IFIP, Control Mode, User Label) — os do **3G** (Iub/OMCH) e os do **LTE novo**
  (S1/X2, serviço, OMCH), todos editáveis do mesmo jeito.

### 4G puro → SRAN

Converte o backup de configuração da BBU no formato **4G puro** (eNodeB só LTE: `ENBCFG.XML`, producttype 3,
`3900LTEDATA`) para o formato **SRAN** (producttype 118, `3900BTSDATA`) — o arquivo que o MAE gerava antes
de a Huawei descontinuar a função. Com o SRAN carregado (`DLD CFGFILE`) o site passa a trabalhar no modelo SRAN (multimodo).

- **Fazer backup pelo MAE**: digite um ou vários NEs (separados por vírgula) e a aba faz `BKP CFGFILE` + `ULD CFGFILE`
  pela sub-aba BKP da aba 3 (mesmo servidor e senha); cada backup entra direto na lista de conversão.
  Site 3G puro é recusado antes do backup (use a opção 3G puro + LTE).
- Arraste um ou vários backups: o pacote `…BKPFileOf_swmengine…tar.gz`, o `ENBCFG.XML.gz`, o `ENBCFG.XML`
  ou um `.zip` com eles. Tudo roda no navegador (nada sai do PC).
- Saída: `<NENAME>.xml` por site (ou um `.zip` com todos), com o `CRC` (SHA-256) no fim como o MAE grava.
- **Enviar p/ CFGFILE** abre a aba 3 → CFGFILE com o XML já escolhido para o upload e o `DLD CFGFILE`.
- Se um SRAN feito pelo MAE do mesmo site for solto junto, a aba compara os dois (MOs, parâmetros e valores).

O que a conversão faz (regras tiradas de 8 sites — RAN18 SPC220, RAN19 SPC260, RAN20 SPC270 — em que a saída
bate 100% com o SRAN do MAE):

- cabeçalho `producttype` 3 → 118, `3900LTEDATA` → `3900BTSDATA`, bloco `NODE` vira `NODENAME=<site>`,
  `inventoryData` vazio e `CRC` no fim;
- MO vazio, parâmetro vazio, comentários e `objId` saem; datas `AAAA-MM-DD`; IPv6 por extenso;
- saem as classes `LicenseControlStrategy` e `eUCommCellSectorEqm`, os parâmetros só de leitura/versão e os
  que dependem de outro (ex.: `ALMPORT.AID` só com `SW=ON`, `TASM.SYNMODE` só com sincronismo de frequência);
- `NODE`: `PRODUCTTYPE=118`, `WM=0`, `WMEXTENSION=0`; `APPLICATION.AN` = `eNodeB`;
- entram as `ETHPORT` 2 e 3 da UMPT (`PORTID = SN×10+PN`) com seus `RSCGRP`, o `RSCGRP` do túnel quando há
  rota por túnel, `CPSWITCH`, `UDPPING`, `SINGLEIPSWITCH` (até RAN19) e a tabela `UDT` padrão do SRAN;
- classes e parâmetros na ordem do SRAN do MAE da mesma versão.

**BBU5900**: backup 4G puro com `nenrmversion` `5900LTEDATA…` sai com `producttype` **126** (BTS5900) — antes saía 118 por engano.

### Backup que já é SRAN (card ★) — 5900, 5G, LampSite

`CFGDATA.XML` que já é SRAN (producttype 118/126, ou com `gNodeBFunction`/`NodeBFunction`) **não é convertido**
(antes virava um "SRAN" com producttype 118 e quebrava o 5900). A aba lê o arquivo (`CFG_INSPECT`, `js/cfg_inspect.js`,
núcleo sem DOM) e mostra no card ★:

- **o que tem de diferente** do site macro 3900: BBU5900 / BTS5900 (126); bloco 5G (`gNodeBFunction`, NSA/SA);
  **LampSite** (RHUB + pRRU MPMU, RRUCHAIN com cabeça na RHUB); célula LTE ligada por **grupo de Sector Equipment**
  (`EUSECTOREQMGROUP` + `EUSECTOREQMID2GROUP`, `MultiRruCellMode=MPRU_AGGREGATION`) em vez de `EUCELLSECTOREQM`;
  RS do grupo 32767 → vale o `PDSCHCFG`; NR com `BasebandEqmId=255` (automático); ARFCN do **SSB** (do GSCN
  `SsbFreqPos`) × `DlNarfcn` central — o `NRNFREQ` do LTE usa o do SSB (ex.: GSCN 7854 → 634080); nome de RRU
  que não bate com o modo/setor (com o `MOD RRU:RN=` sugerido); transmissão mista (DEVIP/IPRT × SCTPHOST/EPGROUP);
- **conferências** (NRNFREQ × SSB das células NR, célula sem Sector Equipment, NR sem cobertura);
- tabelas de RRU/pRRU e células (LTE + NR) com ligação, baseband e potência;
- **Copiar LST** (conferir no site), **Copiar MML equivalente** (ADD EUSECTOREQMGROUP/EUSECTOREQMID2GROUP,
  MOD PDSCHCFG, ADD NRDUCELLTRP/NRDUCELLCOVERAGE…) e **Baixar relatório .txt**.

**LampSite na Rodada 1 / abas 5, 6 e 7.** Entraram `LST EUSECTOREQMGROUP` (grupo: baseband e RS; RS 32767 = não
configurado) e `LST EUSECTOREQMID2GROUP` (Sector Equipment de cada grupo) — é por eles que a célula LTE do LampSite liga
no setor, já que não existe `EUCELLSECTOREQM` —, e `LST RHUB` (formato `Campo = valor`).
- Aba 5: as células LTE do LampSite ficam na baseband do grupo (ex.: BB 14 → UBBP slot 4); a NR com
  `NRDUCELLTRP` BasebandEqmId **255** (automático) fica na BBP que trabalha em NR (`LST BBP` → `NR:YES`), mostrada como
  “255 auto (NR)”; a RHUB e os pRRU aparecem como linhas próprias.
- Aba 6: a RHUB é um cartão com as 8 portas **CPRI_E0–E7** (RJ45 + PoE); a BBP liga na RHUB e cada pRRU liga na porta
  da RHUB que é a cabeça da sua RRUCHAIN (`Head Port No.`); o pRRU herda a cor da placa da RHUB.
- Aba 7: com a célula ligada ao pRRU, a potência por canal sai da tabela da doc (pRRU em mW).
- Respostas do MAE com linha em branco entre o título e a linha `-----` agora são lidas.

O núcleo (`SRANCONV` em `js/sran_conv.js`) não usa DOM e roda também no node:
`node -e "const C=require('./js/sran_conv.js'); const r=C.convert(require('fs').readFileSync('ENBCFG.XML','latin1')); require('fs').writeFileSync(r.fileName, Buffer.from(C.finish(r.body).bytes))"`

## Aba 16 · Comandos MML (editor de comandos no arranjo do MAE)

- Base **RAN20 (BTS3900_5900 V100R020C10SPC270)** extraída do software do site (`.csp`, ajuda MML do WebLMT), **uma base só**:
  BBU/comum (COMM: `DSP BRD`, `LST RRU`, `DLD/ACT SOFTWARE`, `DSP CLKSTAT`…) + eNodeB + NodeB = 3.686 comandos (inclui os de uma palavra só: `PING`, `TRACERT`, `UDPECHO`, `CFMPING`, `CFMTRACE` — v8.2).
  Comando que o NE não aceita volta com erro na resposta. RNC entra quando houver o software da BSC6910.
- A aba ocupa exatamente a altura da janela, sem rolar a página (o rodapé some só nela; v8.8: em janela baixa a área da resposta encolhe para o editor caber). **Arraste** a divisória entre a árvore e o editor para os lados
  (duplo clique volta ao padrão). O menu de abas da esquerda também alarga/estreita arrastando a borda dele (vale para o site todo).
- **Bloco 1 (esquerda)**: **Site (NE)** onde executar (lista do MAE, inclusive RNC, + histórico; vazio = site da Entrada),
  busca, ★ favoritos, recentes e a árvore (BBU / eNodeB / NodeB → grupos do MAE, com setas, linhas-guia e contagem).
- **Trilhos de ícones (v8.13)**: as ações da resposta (copiar, pesquisar — abre uma busca flutuante, também com **Ctrl+F**, Esc fecha —,
  exportar .txt e limpar) e do script (voltar script, copiar e limpar; v8.14: o "+ nova linha" saiu — use Ctrl+Enter no campo do comando) viraram ícones numa coluna à direita de cada caixa;
  o nome aparece ao passar o mouse. O status da execução fica à direita das sub-abas.
- **Em cima**: RESPOSTA, HISTÓRICO e AJUDA MML. **Arraste a barra** entre a resposta e o editor para aumentar/diminuir
  (duplo clique volta ao padrão; a altura fica guardada).
- **Bloco 2 (editor)**: v8.12 — título, campo do comando, **▶ Executar** e "Mostrar opcionais" numa linha só (mais espaço para a grade);
  o status da execução fica à direita da barra da resposta. Comando com autocomplete (ou cole uma linha MML e Enter), ☆ e **▶ Executar**; grade de parâmetros como
  no MAE (obrigatórios em vermelho com `*`, condicionais, listas, switches, escolha múltipla `ATL=NodeB&eNodeB`, faixas, avisos de risco).
- **SCRIPT** (caixa escura, editável): um comando por linha, aceita colar listas grandes. A linha do comando aberto acompanha os
  campos; clicar numa linha abre aquele comando nos campos e na árvore (v8.11: o script não liga mais com as respostas).
  Escolher outro comando na árvore só navegando reaproveita a linha; depois de mexer nos campos (ou Enter no comando) o próximo vai
  numa linha nova (**+ Nova linha** também).
- Depois do **▶ Executar** o cursor volta para o campo do comando (pronto para o próximo).
- Parâmetro com variantes (ex.: `SN` do `RST BRD`, uma faixa para cada SRN): aparece **um campo só** — o da condição que vale no
  momento (v8.15); o valor digitado passa junto quando a variante troca. Digitar num campo que abre outros (CN, SRN…) não tira
  mais o cursor do campo.
- No campo do comando: **Enter** abre o comando e leva o foco ao **▶ Executar** (o 2º Enter executa); **Ctrl+Enter** põe o
  comando numa linha nova do script. As sugestões mostram todos os comandos que casam (sem limite).
- Barra entre os campos e o script: arraste para mudar a altura do script (duplo clique volta ao padrão).
- RESPOSTA: cada comando aparece assim que responde (não espera o bloco todo) e a tela rola até o fim; **Pesquisar**
  (Enter/F3 = próxima, Shift+Enter = anterior, ▲▼, “2 de 4”) e **Exportar TXT** (`<NE>_MML_AAAAMMDD_HHMM.txt`).
- **Alt + arrastar** no script seleciona em coluna (como no Notepad++): digitar escreve em todas as linhas, Backspace/Delete
  apagam, Ctrl+C/X/V copiam, recortam e colam (colar com o mesmo número de linhas distribui uma por linha).
- **↑ / ↓** no campo do comando (sem a lista de sugestões aberta) trazem os comandos já executados, do mais novo para o mais
  antigo, como no terminal; Enter abre o comando nos campos e no script.
- **Ctrl+Enter** num campo de parâmetro: o comando fica no script e o editor fica livre para o próximo.
- Depois de executar, o script e o editor ficam limpos; **↶ Voltar script** devolve o último bloco executado.
- Pendências (obrigatório vazio, fora da faixa) aparecem só no próprio campo (vermelho) e numa confirmação ao executar.
- **▶ Executar** roda o script inteiro, ou só as linhas selecionadas: qualquer comando (leitura ou alteração) roda direto,
  sem janela de execução, e cada resposta entra na aba Resposta assim que chega. Só `ACT SOFTWARE`, `ACT CFGFILE` e `RST` de site
  pedem digitar `ATIVAR <NE>` antes.
- Atualizar a base: `python tools/mml_extract.py <arquivo.csp>[,<outro.csp>] <pasta>` e subir `DATA_V` em `js/mml.js`.

## Login no Cloudflare (worker/index.js)

- Endereço: https://baseline-huawei.eng-eudenes.workers.dev — todo pedido passa pelo Worker (`wrangler.jsonc`, `run_worker_first`):
  sem sessão, só a tela de login responde. Sessão de **24 h** na máquina. No topo: **Usuários** (só administradores), **Minha senha**, **Sair**.
- **Administradores fixos**: segredo `USERS` (linha gerada em **/login?gerar**) — chave mestra, sempre administradores, não somem pela tela.
- **Demais usuários**: tela **Usuários** (`/admin`): cadastrar (senha inicial), nova senha, tornar/tirar admin, remover (cai em até 1 min).
  Ficam no KV `AUTH` (ligado no `wrangler.jsonc`). Cada um troca a própria senha em **Minha senha** (`/senha`).
- Segredos do Worker (Settings → Variables and Secrets, tipo Secret — **não** em Build): `SESSION_SECRET` e `USERS`.
  Conferir em **/login?diag** (mostra só se cada item existe).
- Senhas só como hash PBKDF2-SHA256 (100 mil iterações, sal por usuário); cookie HttpOnly/Secure/SameSite=Strict assinado;
  5 erros seguidos por IP+usuário bloqueiam 15 min. Reforço: regra de Rate limiting do WAF em `/login`.

### Chave do histórico compartilhado (v8.49)

O histórico, a ENG-SI, os filtros de alarmes e as regionais ficam na planilha, atrás do Apps Script. No Cloudflare o navegador chama
`/api/hist`; o Worker confere o login e só então repassa ao Google, com a chave. Enquanto a chave não é criada, tudo funciona aberto
como antes. Para ligar, **nesta ordem**:

1. Apps Script da planilha: colar o `google-apps-script/Historico.gs` novo no arquivo dele e publicar **Implantar › Gerenciar implantações ›
   editar › Nova versão** (mesmo /exec). Nada muda ainda.
2. Inventar uma chave longa (40+ letras e números, sem espaço). Não mandar por mensagem nem gravar no repositório.
3. Cloudflare › Workers › baseline-huawei › Settings › Variables and Secrets: criar o segredo `HIST_KEY` com a chave. Conferir em **/login?diag**.
4. Apps Script › Configurações do projeto › Propriedades do script: criar `CHAVE` com a mesma chave. **A partir daqui** só entra quem fez login.
5. Conferir na aba 1 do endereço do Cloudflare: “Sincronizado”. No GitHub Pages deve aparecer o aviso de que o histórico é só no endereço com login.

Deu problema? Apague a propriedade `CHAVE`: volta a funcionar aberto na hora. Depois de ligar, troque também a chave da API do Drive
(aba 15 › ⚙ Pasta e chave), porque a antiga podia ser lida por qualquer pessoa.

- No GitHub Pages / arquivo local continua a palavra-chave antiga (`admin`). Helper 3.6 aceita o endereço do Cloudflare.
