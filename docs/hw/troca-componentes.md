# Troca de componentes de gabinete (3900/5900) — impacto e conferência

Resumo do **3900 & 5900 Series Base Station Maintenance Guide (Issue 16, 2021-08-13)**, cap. 1.4 e 1.5.
O guia cobre gabinetes, energia, refrigeração, monitoração, proteção contra surto, ELU, RFU e RRU de
BTS3900C. **Placas da BBU ficam no *BBU Hardware Maintenance Guide*, e RRU/AAU nos guias próprios**
(resumo em `falhas.md` §5). Nenhum dos dois está na pasta.

## 1. Regras que valem para tudo

- **Identificar a peça antes**: `DSP ELABEL` (eGBTS/NodeB/eNodeB/gNodeB) ou `DSP BTSELABEL` (GBTS). Sem
  acesso online: inventário offline no MAE. Em placa multimodo, rodar o comando em cada modo. O campo
  *Description* indica o tipo de gabinete e, com isso, a peça certa (ex.: tipo de ventilador da porta).
- Pulseira ou luvas antiestáticas. Peça retirada vai em saco ESD, com o formulário de falha preenchido.
- Depois da troca, **conferir os LEDs** (tabela no §4). Se a peça alimenta a BBU ou as RRU, conferir os
  LEDs delas também.
- Não girar conectores de RRU/antena com a RRU ligada. Módulo de RF desligado antes de instalar qualquer
  equipamento entre ele e a antena.

## 2. Impacto e tempo por componente

"Não informado" = o manual não diz que interrompe. Na dúvida, planejar janela.

| Componente | Interrompe serviço? | Hot-swap | Tempo aprox. | Observação |
|---|---|---|---|---|
| **RRU** (BTS3900C) | Sim, da RRU | — | 20 min | Normal após troca: RUN piscando lento, ALM apagado |
| **AAU** | Sim, tudo na AAU (gera alarme) | — | — | Ver AAU Hardware Maintenance Guide |
| **RFU** | Sim, da RFU | — | 6–10 min | Fluxo MML no §3 |
| **Subrack de energia** (EPU05A/EPU03A/ETP/EPS) | **Sim, site todo** (ou o gabinete) | Não | 20–30 min | EPU: **religar o site em até 48 h** |
| EPU02B/02S/02D/02S-02 | Sim, o que ele alimenta | Não | 20 min | Conferir LEDs da BBU e das RRU depois |
| **PMU** (11A, 11B, 12A, 15A, 01B), PMID, PMIU, HSMU01D | Não informado | **Sim** (o manual diz hot-swap para quase todos) | 3–5 min | PMU ok = RUN piscando, ALM apagado; PMID/PMIU ok = STATE verde fixo |
| **PSU** (R4875G1, R4850G2, EPW…, PSU4850A) | Não informado | **Sim** (R4875G1) | ~3 min | Ok = Power verde fixo, Protection e Alarm apagados |
| PDU01D/03D/06D | Não informado | Sim | 3 min | |
| PDU05A-01, PDU10D-01 | **Sim, site todo** | Não | 20–30 min | |
| **DCDU** (03B/11B/12B/12C/13A/15D/16D…) | Sim: site todo, ou só as RRU / BBU / ventiladores que ela alimenta | Não | 15–20 min | Desbloquear as RRU depois (DCDU-12B) |
| BDU70-03, BDU65-03, SDU60-02, SDU30-01, HSU | Sim, o que ele alimenta | Sim | ~3 min | Ok = RUN piscando lento, ALM apagado |
| **Fusível** (EPU05A/DCDU, EPU03A/EPS) | Sim, do módulo (fusível da entrada da BBU = **site todo**) | Sim | — | **LED do porta-fusível aceso = fusível queimado**; após trocar, o LED deve apagar |
| **Baterias** | Tira o backup de energia | — | 20 min (até 120 min no IBBS700) | Ver §5 |
| **Ventilador / FAN / FAU** | Para a refrigeração: **pode gerar alarme de sobretemperatura** | — | 5–20 min | Não tocar em hélice girando nem na entrada de ar |
| Ventilador da porta, TEC, ar-condicionado, trocador de calor, HAU | Refrigeração | — | 10–40 min | Conferir pelo som e pelos LEDs do CMU/CCU |
| **CMU** (CMUA/E/EA/H/F/G), CCU, CCU01D-03 | Perde a monitoração (no IBBS700, CMUEA/CMUF interrompem o que eles alimentam) | — | 5–10 min | RUN piscando lento e ALM apagado |
| WIUA / eBat (IBBS200/300) | — | — | 30 min | Parear: SETUP do WIUA piscando → segurar 1–2 s o botão do eBat até RUN/ALM piscar verde. Pareamento fecha sozinho após 10 min |
| **Protetor de surto AC** | Tira a proteção | — | ~3 min | **Trocar quando o LED muda de verde para vermelho** |
| SPD (OMB Ver.C), caixa de surto AC | Tira a proteção | — | — | Trocar a placa com LED vermelho |
| UELP / UFLP (SLPU) | — | Sim | — | |
| **ELU** (etiqueta eletrônica do gabinete) | — | — | 5–10 min | **Não trocar a ELU junto com o equipamento ao qual ela se liga** |
| Sensor de porta / temperatura | — | — | 5 min | |

## 3. RFU — fluxo com MML

1. Peça boa indo para estoque: `DSP RRU` (pega gabinete, subrack, slot e canal TX) → `DSP TXBRANCH`
   (potência máx. de hardware e trava). Se travada: `LOC RRUTC` para destravar → `RST BRD` →
   `DSP TXBRANCH` para conferir. Alguns RFU não mostram a potência no `DSP TXBRANCH`. RFU com
   defeito: pular este passo.
2. Bloquear: `BLK BRD` (eGBTS/NodeB/eNodeB). **Em GSM o módulo de RF não pode ser bloqueado: bloquear os
   TRX** (`SET GTRXADMSTAT`). Com TX desligado, o **ACT da RFU fica piscando lento**.
   `MOD BTSRXUBRDQUICK` só existe a partir do BTS3900 V100R009C00SPC160.
3. Trocar. Depois: `LOC RRUTC` (se foi destravada), `RST BRD`, `DSP TXBRANCH` e `UBL BRD`.

## 4. LEDs normais depois de trocar peça de energia

| Onde olhar | Normal |
|---|---|
| UPEU (BBU) | RUN aceso fixo |
| FAN da BBU | STATE piscando verde lento |
| **Demais placas da BBU** | **RUN piscando verde lento, ALM apagado, ACT aceso fixo** |
| RRU / RFU | RUN piscando (lento ou rápido), ALM apagado |
| PMU | RUN piscando, ALM apagado |
| PMID / PMIU | STATE verde fixo |
| PSU | Power verde fixo, Protection e Alarm apagados |
| HSMU01D | RUN piscando lento, ALM apagado, OUTPUT aceso, SAFETY apagado |
| CMU / CCU / HAU / FAU | RUN piscando, ALM (ou ALARM) apagado |

DCDU-12C no IBC10: a DCDU 0# alimenta o FAU (olhar o FMUF/FMUEA), a 1#/2# alimenta as BBUs de cima e a
3#/4# as de baixo.

## 5. Baterias

- **Polaridade**: nunca curto nem inversão entre + e –. Desconectar **primeiro o positivo, depois o
  negativo**, e isolar os cabos soltos.
- **IBBS20L (lítio)**: religar em até **24 h**. Depois de desligar, o RUN fica aceso um tempo e apaga; só
  trocar com RUN apagado. Tirar primeiro os cabos de energia e por último o terra (PGND). Após ligar,
  esperar 3–5 min:
  - RUN piscando lento e ALM apagado → ok.
  - RUN apagado com disjuntor desarmado → **proteção de sobrecorrente**: religar o disjuntor e olhar de novo.
  - RUN apagado em instalação lado a lado → normal, as baterias em cascata ligam uma por vez.
  - RUN apagado por **proteção de baixa temperatura** → normal, volta quando a temperatura subir.
- IBBS20L-E: o LED de funcionamento apaga ~3 min depois de tirar os cabos das portas BAT e COM.
- Se o OPM50M alimenta BBU e RRU, desligar o IBBS20L **derruba o site**.
- BTS3900AL: não pisar na área NO STEPPING do PDU05A. BBC5200D-L/T-L: tirar as duas baterias de cima para
  chegar à ELU.

## 6. Desligar o site (DBS3900 com BBU3900/3910)

- **Normal** (troca de equipamento, falta de energia prevista): chave da BBU → disjuntores de todos os
  componentes de energia → por último a energia externa.
- **Emergência** (fogo, fumaça, água): energia externa primeiro, depois BBU e fontes se der tempo.
  BBU3910A/3910C: emergência pode danificar, evitar.
- Antes de religar um BTS3900A/BTS5900A: energia externa, disjuntores do APM30H, DCDU (RFC/TMC11H),
  gabinetes de bateria e o disjuntor da BBU **todos desligados**. Depois religar na ordem de
  `gabinetes-energia.md`.
