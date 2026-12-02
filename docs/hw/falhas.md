# Falhas de hardware Huawei — guia de diagnóstico

Resumo em PT-BR tirado da pasta **Material técnico** (manuais Huawei V100R016C10 / RAN22.1,
2020–2021). Cada item cita o manual de origem entre colchetes. Para decidir troca de peça
ou mudar parâmetro, confira no manual original. Este arquivo é um mapa, não substitui a
documentação.

> Troca de peças de gabinete (energia, ventilação, monitoração, baterias, RFU): `troca-componentes.md`.
> Lacunas: não há na pasta a lista de **alarmes (ALM-xxxx)** nem os guias de **BBU** (LEDs de
> UMPT/UBBP/LBBP/UPEU e troca de placas). Ver `README.md`.

---

## 1. Leitura rápida dos LEDs dos módulos de RF (RRU / AAU)

Padrão igual em praticamente todas as RRU e AAU da pasta [RRU Hardware Description (16),
AAU5636/5711/5726/5733/5942/5972 Hardware Description, RRU5836E Installation Guide].

Piscar **lento** = 1 s aceso / 1 s apagado (0,5 Hz). Piscar **rápido** = 0,125 s / 0,125 s (4 Hz).

| LED | Estado | Significado | O que fazer |
|---|---|---|---|
| **RUN** (verde) | pisca lento | Normal | — |
| | pisca rápido | Carregando software ou módulo ainda não iniciou | Esperar. Se não sair disso, conferir versão/configuração |
| | aceso fixo | Tem alimentação, mas o módulo está com defeito | Candidato a troca |
| | apagado | Sem alimentação **ou** módulo com defeito | Medir tensão na entrada (ver §4) antes de condenar o módulo |
| **ALM** (vermelho) | apagado | Sem alarme | — |
| | aceso fixo | Alarme e **o módulo deve ser trocado** | Trocar (fluxo §5) |
| | pisca lento | Alarme que pode vir de placa/porta relacionada (fibra, BBU, outra RRU) | **Localizar a causa antes de trocar** |
| **ACT / TX_ACT** (verde) | aceso fixo | Funcionando com canais TX ligados (ou carregando software sem RRU rodando) | — |
| | pisca lento | Funcionando com **TX desligado** | Ver se a célula/portadora está bloqueada ou sem configuração |
| **VSWR** (vermelho) | apagado | Sem alarme de VSWR | — |
| | aceso fixo | VSWR na porta **A** (ANT_TX/RXA ou ANT-A) | Jumper, conector, feeder ou antena da porta A |
| | pisca lento | VSWR na porta **B** | Idem, porta B |
| | pisca rápido | VSWR nas portas **A e B** | Idem, as duas |
| | (RRU 4T/8T) aceso fixo | VSWR em uma ou mais portas ANT | Testar cada porta |
| **CPRI0/CPRI1**, **CPRI_W/CPRI_E**, **CPRI0/IR0** (vermelho/verde) | verde fixo | Link CPRI normal | — |
| | vermelho fixo | Óptico não transmite/recebe: **SFP com defeito ou fibra rompida** | Trocar SFP/fibra (§6) |
| | vermelho piscando lento | **CPRI fora de sincronismo**: falha de lock de clock entre modos ou **taxa CPRI diferente** entre as pontas | Conferir configuração (taxa da porta na BBU, modo, SFP de taxa errada) |
| | apagado | SFP não instalado / não detectado | Encaixar ou trocar o SFP |

Observações:
- RRU antigas usam CPRI_W (oeste, lado BBU/RRU de cima) e CPRI_E (leste, RRU de baixo).
- Ligar/desligar o LED de localização pela gerência:
  `LST RRU: CN=0, SRN=60, SN=0;` (consulta) e `MOD RRU: CN=0, SRN=60, SN=0, LEDSW=OFF;` / `LEDSW=ON` [RRU5836E Installation Guide].

## 2. LampSite (RHUB e pRRU)

### RHUB (3908, 3909, 3910, 3918, 5921, 5923, 5961) [RHUB… Hardware Description]

| LED | Estado | Significado |
|---|---|---|
| RUN | pisca lento | Normal |
| | pisca rápido | Carregando software, configurando ou parado |
| | aceso fixo | Alimentação ok, RHUB com defeito |
| | apagado | Sem alimentação ou RHUB com defeito |
| ALM | aceso fixo | Trocar a RHUB |
| | pisca lento | Localizar a falha antes de trocar |
| ACT | aceso fixo | Ativa e funcionando (no RHUB3908 também quando não ativada) |
| | apagado | Não ativada (RHUB59xx/39xx) |
| | pisca lento | Comissionamento em andamento |
| CPRI0/CPRI1 (óptico, para BBU ou cascata) | verde / vermelho fixo / vermelho piscando / apagado | Igual à RRU (§1) |
| PWR0–PWR7 (amarelo) | aceso | Fornecendo PoE ao pRRU |
| | pisca lento | PSE negociando ou com defeito |
| | apagado | Sem PoE para aquele pRRU |
| CPRI_E0–E7 (verde) | aceso | Link com o pRRU ok |
| | apagado | Link caído (cabo de rede solto ou defeito físico) |
| | pisca rápido | Link físico existe mas instável (cabo/conector ruim, extensor) |

**Versão de segurança (não é defeito):** RUN aceso + ACT apagado (RHUB59xx) ou RUN e ACT acesos com
alarme da PSU piscando (RHUB3908) → a RHUB está rodando a *safe version*. Estabelecer link com a BBU
para sincronizar a versão.

**PSU do RHUB3908** (único que usa PSU removível):

| LED | Estado | Causa | Ação |
|---|---|---|---|
| Power (verde) | apagado | Sem AC ou PSU danificada | Checar AC; se AC ok, trocar PSU |
| Alarm (amarelo) | aceso | Temperatura alta (proteção), AC fora da faixa, ou PSU em sleep | Ventilação / medir tensão |
| | pisca lento | PSU desconectada do RHUB | Trocar PSU ou módulo de monitoração |
| Fault (vermelho) | aceso | Sobretensão na saída **ou** defeito interno | Tirar e recolocar após 1 min; persistindo, trocar |

### pRRU [pRRU3901/3912/3916/5913/5920/5936 Hardware Description]

pRRU novos (3912, 3916, 5913, 5920, 5936) têm só dois LEDs:

| LED | Estado | Significado |
|---|---|---|
| **3GPP** (branco/laranja) | branco piscando rápido | Carregando software / configurando |
| | branco piscando lento | Funcionando **sem serviço** (sem célula) |
| | branco fixo | Células ativas, serviço ok |
| | laranja fixo | Hardware com defeito |
| | laranja piscando lento | Alarme menor (ex.: link HDLC caído) |
| | apagado | Sem alimentação |
| **CPRI** (branco) | aceso | Link CPRI_E0 ok (e nada no E1), ou cabo no E1 com link E1 com falha |
| | pisca lento | Links E0 e E1 ok |
| | pisca rápido | Link físico existe mas instável (ou, no 5936 com óptico, link óptico anormal) |
| | apagado | Link CPRI_E0 com falha / não estabelecido |

3GPP branco fixo + CPRI apagado = versão de segurança, não é defeito.

pRRU3901 (antigo): RUN/ALM como RRU; RU1/RU2/RU3-WIFI = placas-filhas de RF
(verde fixo = instalada mas parada; verde piscando = ok; vermelho = defeito; apagado = não instalada);
PoE/CPRI_E0 e CPRI_E1 verde = link ok, apagado = link com falha/ligação errada.

pRRU5936: em **PoE** só conecta em RHUB elétrica (porta óptica sem SFP); em alimentação **DC** só em
RHUB óptica.

## 3. Estado esperado depois de energizar o site

Conferência pós-energização que aparece em todos os guias de gabinete (APM30H, BTS3900/3900A/3900C/
3900L, BTS5900A, TMC11H, TP48600A, OMB, IMB03, IBC10):

| Componente | Normal |
|---|---|
| BBU · **UPEU** | RUN **aceso fixo** |
| BBU · **FAN** | STATE piscando lento |
| BBU · demais placas | RUN piscando (lento ou rápido) e **CPRI não vermelho fixo**. Depois de troca de peça de energia o guia 3900/5900 usa: RUN piscando lento, ALM apagado, ACT aceso |
| PMU (APM30H, BTS3900, TP48600A, OMB…) | RUN piscando, ALM apagado |
| PSU (retificador) | Power verde fixo, Fault apagado |
| Ventiladores (FAN01x/02x) | RUN piscando, ALM apagado |
| PMIU | STATE verde fixo |
| Gabinete de bateria (IBBS200D/T, IBBS300D/T, BBC) | Ventilador/TEC funcionando; RUN do CMUA/CMUE/CMUEA/CMUH/CCU01D-03 piscando |
| HAU (TP48600A, IBBS700D/T) | RUN piscando |
| RFU / RRU | RUN piscando, ALM apagado |
| IBC10 (USU) | ULPU/UEFU: RUN piscando lento, ALM apagado, ACT aceso; UPIU RUN aceso; UFCU STATE piscando lento |

CPRI vermelho fixo na BBU depois de ligar → SFP com defeito ou fibra rompida.

### Falha de alimentação depois de ligar (tabela "Troubleshooting" dos guias)

| Sintoma | Procedimento |
|---|---|
| **Nada no gabinete liga** | Conferir cabos de energia (polaridade invertida?). Errado → desligar todos os disjuntores e refazer. Certo → trocar o equipamento de energia |
| **Uma placa da BBU não liga** | 1) Tirar a placa e ver se há pino torto/quebrado no backplane (se houver, trocar subrack). 2) Recolocar e olhar os LEDs. 3) Ainda anormal → passar para outro slot do mesmo tipo: se funcionar, o **slot** está ruim (trocar subrack); se não, a **placa** está ruim |
| **Outro componente não liga** | 1) Se houver bloco de fusível com LED: **LED aceso = fusível queimado** (trocar fusível do EPU05A/DCDU/EPU03A/EPS). 2) Medir a entrada com multímetro: tensão ok → trocar o componente; sem tensão → reapertar o cabo (com o disjuntor desligado); se o cabo estiver firme, o disjuntor ou fusível está com defeito |

Antes de ligar: medir com multímetro a resistência entre entrada/saída e terra (sem curto).

## 4. Ligar e desligar

| Equipamento | Regra |
|---|---|
| AAU | Ligar em até **24 h** depois de tirar da caixa; em manutenção, não ficar **mais de 24 h** desligada. Depois de ligar, esperar **3–5 min**: normal = RUN piscando lento e ALM apagado [AAU Hardware Maintenance Guide] |
| RHUB | Ligar em até **7 dias** depois de tirar da caixa; não ficar mais de 7 dias desligada. Esperar 3–5 min. RUN piscando rápido por **mais de 5 min** → desligar e conferir os dados do arquivo de configuração [LampSite RHUB Maintenance Guide] |
| Desligamento normal | Disjuntor da fonte do módulo em OFF ou tirar o conector |
| Desligamento de emergência (fogo, fumaça, água) | Cortar a entrada externa e, se der tempo, o disjuntor do módulo. Não usar no dia a dia: pode danificar a AAU |
| Equipamento externo entre RF e antena (TMA, combinador) | Desligar o módulo de RF **antes** de instalar; ligar só depois |
| Cabo de energia da AAU | Conectar/desconectar só sem tensão. Fazer **pingadeira** (drip loop) nos cabos |

## 5. Trocar RRU / AAU / RU / AU — passo a passo com MML

Baseado no *AAU Hardware Maintenance Guide (32)*, §1.4 e §1.13; vale para RU/RRU/AAU.

**Antes**
1. Identificar o modelo exato: `DSP BRDMFRINFO` (UMTS/LTE/NR) ou `DSP BTSELABEL` (GSM). Também
   `DSP ELABEL`. Sem acesso online: inventário offline no MAE. A Rodada 2 do Baseline já traz
   `DSP BRDMFRINFO` por placa.
2. Só se a peça **boa** for virar estoque: ver se há trava de potência máxima (`DSP RRU`, potência máx. de
   hardware dos canais TX) e destravar com `LOC RRUTC` (potência máx. = 0). Para peça com defeito,
   pular este passo.
3. Bloquear: `BLK BRD` (NodeB/eNodeB/gNodeB) ou `SET GTRXADMSTAT: ADMSTAT=LOCK` (GSM, no BSC).
4. Pulseira antiestática e desligar o módulo (§4).

**Depois da troca**
1. Se a trava de potência foi desligada antes: `LOC RRUTC` com a potência certa → `RST BRD` →
   `DSP TXBRANCH` para confirmar (GSM: `LOC BTSRXUTC` + `RST BTSBRD` com reset SOFTWARE).
   Potência configurada acima da capacidade do hardware é ignorada (vale o máximo do hardware).
2. Desbloquear: `UBL BRD` (ou `SET GTRXADMSTAT: ADMSTAT=UNLOCK`).
3. Conferir LEDs (§1). Embalar a peça em saco ESD e preencher o formulário de falha.

## 6. Óptico (SFP/QSFP) e fibra

- Descobrir o tipo do SFP com defeito: `DSP SFP` (eNodeB/gNodeB), `DSP OPTMODULE` (NodeB),
  `DSP BTSOPTMODULE` (BSC). Comparar **taxa, comprimento de onda e modo (SM/MM)** com a etiqueta do novo.
- **Monomodo** = puxador **azul**, etiqueta "SM". **Multimodo** = puxador preto/cinza, "MM".
- **Usar SFPs em par compatível nas duas pontas.** Duplex com duplex de mesma especificação. BIDI com
  BIDI (ou DSFP na BBU + BIDI na RRU), com comprimentos de onda cruzados (ex.: BBU 1270TX/1330RX ↔
  RRU 1330TX/1270RX). Misturar tipos gera alarme, erro de bit e queda de link.
- O SFP precisa **casar com a taxa CPRI** da porta (vermelho piscando no LED CPRI = taxa diferente ou clock).
- Voltar fibra/SFP **na mesma porta** = hot-swap. Mudar de porta CPRI → resetar o módulo
  (`RST BRD`; GSM `RST BTSBRD`).
- Troca leva ~5 min. Não olhar para dentro do SFP sem proteção.
- Na LBBPd, com extensão CPRI ligada (`CPRIEX` em `MOD BBP`/`LST BBP`) só as portas CPRI0–2 funcionam.
  Taxas 1,25 e 2,5 Gbit/s não são recomendadas (banda limitada) [LampSite BBU Technical Specifications].

## 7. RET / AISG em AAU

Fluxo descrito no *AAU5942 Hardware Description*: `MOD ANTENNAPORT` (ligar a alimentação ALD da porta) →
`SCN ALD` → `ADD RET` → `MOD RETSUBUNIT` (tilt elétrico, padrão 0° ao ligar, faixa –3° a +12° no AAU5942) →
opcional `ADD RVD` + `MOD RVDSUBUNIT` (feixe vertical: 120 = estreito, 680 = largo).
Combina com a caixa RET da aba 5 (`js/ret_ald.js`).

## 8. Manutenção preventiva — valores de referência

[3900 & 5900 Maintenance Guide §1.3, AAU e RHUB Maintenance Guides]

| Item | Periodicidade | Referência |
|---|---|---|
| Alarmes de energia/fogo/fumaça na sala | diário | Nenhum |
| Temperatura da sala | semanal | –20 °C a +55 °C (RHUB3908: –5 a +50 °C; RHUB3910/3918: –5 a +55 °C) |
| Umidade | semanal | 5% a 95% UR |
| Cabos de energia / terra | mensal | Firmes, sem corrosão |
| Tensão de alimentação | mensal | Dentro da faixa do equipamento (ver `modulos-rf.md`) |
| **Resistência de terra** | mensal | **< 10 Ω** |
| Ventiladores, LEDs das placas | mensal ou trimestral | Sem ruído/cheiro; LEDs normais |
| Cabos de sinal/transmissão | trimestral | Conectores íntegros e vedados; temperatura ≤ 65 °C |
| Pulseira ESD | trimestral | 0,75 MΩ a 10 MΩ |
| Filtros de pó (indoor) | trimestral | Limpos |
| Tensão de saída da fonte | semestral | Dentro da faixa |
| Baterias e retificador | anual | Capacidade ok, conexões firmes |
| Sensor de fumaça | a cada 3 anos | Limpar e testar |
| AAU (cabos, conectores, vedação, fibra, RET) | anual (recomendado) | 15 itens de inspeção visual |

**Bateria de lítio IBBS20L** (carga em campo com OPM50M): tensão média de carga 54,5 V; corrente ≤ 0,3 C;
para quando a corrente < 0,05 C (mínimo 2 h). Aceite (48 V): ≥ 52,0 V ao parar a carga e ≥ 51,2 V
após 8 h em aberto. Estufou ou fumaçou → parar e descartar.

## 9. Checklist rápido de campo

1. **ALM aceso fixo** → trocar o módulo. **ALM piscando** → procurar causa externa (fibra, BBU, porta).
2. **RUN apagado** → medir tensão na entrada antes de trocar.
3. **CPRI vermelho fixo** → SFP/fibra. **Vermelho piscando** → taxa/clock/configuração.
4. **VSWR** → porta indicada pelo padrão do LED; testar com SiteMaster/analisador.
5. **ACT piscando** → TX desligado: célula bloqueada ou sem configuração.
6. LampSite: PWR apagado = sem PoE; CPRI_E piscando rápido = cabo de rede ruim.
7. Antes de trocar: `DSP BRDMFRINFO` → `BLK BRD`. Depois: `UBL BRD`, LEDs, `DSP TXBRANCH` se mexeu na potência.
