# Gabinetes, energia e baterias

Resumo da pasta **Material técnico**. Para LEDs e falhas de alimentação, ver `falhas.md` §3.

## O que é cada equipamento

| Equipamento | Tipo | Notas para falha |
|---|---|---|
| **BTS3900 (Ver.C / Ver.D)** | Gabinete indoor com BBU + RFU | Energização via EPU/ETP/EPS. Guia "Enhancing Existing Cabinets (Ver.D)" trata de ampliação |
| **BTS3900A (Ver.B)** | Outdoor: RFC (RF) + APM30H (energia/BBU) + opcionais TMC11H/IBBS | Dois roteiros: AC e DC. DCDU sem disjuntor (DCDU-12A/12B/12C) não tem o passo de ligar disjuntor |
| **BTS3900L (Ver.C)** | Gabinete indoor | PMU/PSU no IMS06 (versões AC) |
| **BTS3900C (Ver.C)** | Compacto, com OMB | PMU no OMB; RRU num subrack |
| **BTS5900A / BTS5900L (Ver.A)** | Geração 5900 (outdoor / indoor) | Mesmo padrão de conferência e troubleshooting do 3900 |
| **APM30H (Ver.B / Ver.E)** | Gabinete outdoor de energia (–48 V DC) que abriga BBU e equipamentos de transmissão | PMU (monitoração), PSU (retificadores), ventiladores; distribui para RRU |
| **APM5930** | Gabinete de energia com trocador de calor e termossifão (TS) | Manutenção anual: limpar grade e radiador externo |
| **MRE1000** | Gabinete de energia outdoor com trocador de calor | Tem HAU01A-01, protetor de surto AC |
| **TP48600A** | Gabinete de energia outdoor (PDU05A, PMU, PSU, HAU) | Pode alimentar IBBS700D/T, TMC11H (Ver.C) e BBU |
| **TMC11H (Ver.B)** | Gabinete de transmissão (pode ter BBU) | Ventilador no RUN piscando |
| **OMB** | Caixa outdoor pequena (BBU + PMU) | |
| **IMB03** | Gabinete indoor 19" de parede (LampSite / BBU) | Ventilação natural |
| **IBC10 / IBC10 (Ver.B)** | Gabinete indoor de baterias | USU com ULPU/UEFU/UPIU/UFCU |
| **IBBS200T / IBBS300T** | Gabinete outdoor de baterias com TEC (resfriamento termoelétrico) | Monitoração CMUA/CMUE/CMUEA/CMUH (200T) ou CCU01D-03 (300T) |
| **BBC5200T-L** | Gabinete outdoor de baterias com ar-condicionado | |
| **IBBS&BBC — adaptação para lítio** | Guia para trocar baterias chumbo-ácido por lítio em gabinete existente | Só parte do PDF foi lida (ver README) |
| **IFS06** | Rack/estrutura indoor aberta (1730 x 600 x 600 mm, IP20) com bandeja de cabos e barras de terra | Só descrição de hardware |

## Ordem de energização (padrão dos guias)

1. Multímetro: sem curto entre entrada/saída e terra.
2. (Se houver) disjuntor "BAT" e disjuntores do gabinete de baterias.
3. Disjuntor externo de entrada.
4. Disjuntores com carga no PDU/EPU/ETP → conferir PMU, PSU, ventiladores, HAU.
5. Disjuntores das DCDU (no RFC, TMC11H, TMC).
6. Disjuntor da **UPEU** na BBU.
7. Conferir LEDs (tabela em `falhas.md` §3). Se algo não ligar, usar a tabela de troubleshooting.

Cuidado: polaridade invertida ou curto entre positivo e negativo danifica o equipamento.

## Baterias

- Manutenção anual: capacidade e conexões das baterias e especificação do retificador.
- Lítio IBBS20L (carga com OPM50M): 54,5 V de carga, corrente ≤ 0,3 C, fim < 0,05 C (mín. 2 h).
  Aceite: ≥ 52,0 V ao parar e ≥ 51,2 V após 8 h em aberto (bateria de 48 V).
- Retirar baterias de cima para baixo, com as duas mãos, e sem deixar ao sol. Desligar os cabos de energia
  das baterias antes.

## Manutenção do gabinete (3900/5900)

| Item | Periodicidade |
|---|---|
| Fechadura e porta | mensal |
| Ventiladores e LEDs | mensal ou trimestral |
| Cabos, pulseira ESD, filtros de pó | trimestral |
| Tensão de saída das fontes, limpeza externa, pintura | semestral |
| Limpeza do APM5930 (grade, radiador) | anual |
| Sensor de fumaça | a cada 3 anos |

Antes de abrir a porta de gabinete outdoor: limpar folhas e sujeira do teto e das frestas. Ao fechar,
conferir que não há nada sobre as borrachas de vedação.
