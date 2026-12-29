# Módulos de RF — especificações principais

Extraído das *Technical Specifications* (V100R016C10) da pasta **Material técnico**. A tabela foi montada
por script a partir do texto dos PDFs e revisada nos pontos duvidosos. **Para potência por portadora e
combinações, a fonte usada pela ferramenta é `js/pw_hw.js`** (aba 6). Confira no manual antes de
decisão crítica.

Notas de leitura:
- **AxC W** = A canais TX com C W cada (ex.: 2x60 W).
- **ATBR** = A canais de transmissão, B de recepção.
- Peso: quando há dois valores, o segundo é com carcaça/kit.
- Interface: número de portas = 2 em todos os modelos abaixo.

## RRU e AAU

| Modelo | Bandas (MHz) | RAT | TX/RX | Potência máx. | Interface / taxas (Gbit/s) | Alimentação | Peso |
|---|---|---|---|---|---|---|---|
| AAU5636 | 2300, 2600, 3400 | LTE TDD, NR TDD | 64T64R | 320 W | eCPRI 10/25 | -36 V DC a -63 V DC | 28 kg, 35 kg |
| AAU5711 | 1800 | LTE FDD | 32T32R | 160 W | CPRI 10,1/24,3 | -36 V DC a -57 V DC | 54 kg |
| AAU5733 | 2600 (Band 7/n7) | LTE FDD, NR FDD | 32T32R | 240 W | CPRI 10,1/24,3 | -36 V DC a -63 V DC | 45 kg |
| AAU5768 | 1800, 2100 (TX 1805–1880 e 2110–2170) | 1800: LTE FDD, NR FDD; 2100: LTE FDD, UMTS, NR FDD | 32T32R | 400 W (DSP BRDMFRINFO e DSP RRU) | eCPRI | sem dado | sem dado |
| AAU5972 | 1800 ativo (Band 3) + antena passiva 2100–2600 | LTE FDD | 8T8R | 8x30 W | CPRI 2,5/4,9/9,8 | -36 V DC a -57 V DC | 51 kg |
| RRU3201 | 700, 2600 | LTE FDD | 2T2R | 2x40 W | CPRI 1,25/2,5 | -36 V DC a -57 V DC | 17.5 kg, 19 kg |
| RRU3203 | 700 | LTE FDD | 2T2R | 2x40 W | CPRI 1,25/2,5 | -36 V DC a -57 V DC | 21 kg, 24 kg |
| RRU3220 | 800 | LTE FDD | 2T2R | 2x40 W | CPRI 1,25/2,5 | -36 V DC a -57 V DC | 13.5 kg, 15 kg |
| RRU3230E | 1800, 2600 | LTE FDD, NB-IoT, NR FDD | 2T2R | 2x5 W | CPRI 2,5/4,9/9,8 | 100 V AC a 240 V AC | 5 kg, 6 kg |
| RRU3252 | 2300, 2600 | LTE TDD | 4T4R | 4x20 W | CPRI 4,9/9,8 | -32 V DC a -60 V DC; -36 V DC a -57 V DC; 176 V AC a 290 V AC; 180 V AC a 270 V AC; 90 V AC a 135 V AC | 19.5 kg, 21 kg |
| RRU3260 | 2600 | LTE FDD | 2T4R | 2x40 W | CPRI 1,25/2,5/4,9/9,8 | -36 V DC a -57 V DC | 15 kg |
| RRU3269 | 700 | LTE FDD | 2T2R | 2x60 W | CPRI 1,25/2,5/4,9/9,8 | -36 V DC a -57 V DC | 20 kg |
| RRU3279 | 2300, 2600 | LTE TDD | 8T8R | 8x20 W | CPRI 4,9/9,8 | -32 V DC a -60 V DC | 18 kg |
| RRU3668 | 450 | LTE FDD | 2T2R | 2x40 W | CPRI 1,25/2,5/4,9 | -36 V DC a -57 V DC | 20 kg |
| RRU3805 | 850, 1900 | UMTS | 2T2R | 2x30 W | CPRI 1,25 | –38,4 a –57 V DC (850) / –36 a –57 V DC (1900) | 22 kg, 24 kg |
| RRU3821E | 1800 | LTE FDD | 2T2R | 2x5 W | CPRI 1,25/2,5/4,9 | -36 V DC a -57 V DC; 100 V AC a 240 V AC | 10 kg |
| RRU3826 | 2100 | UMTS | 1T2R | 1x80 W | CPRI 1,25/2,5/4,9 (só alguns BOMs: 02310UPA, 02310YMC, 02311EFE…) | –36 V DC a –57 V DC | 14 kg |
| RRU3828 | 2100 | UMTS | 2T2R | 2x40 W | CPRI 1,25/2,5 | -36 V DC a -57 V DC | 14 kg, 15 kg |
| RRU3853 | 2100 | UMTS | 2T4R | 2x80 W | CPRI 1,25/2,5/4,9/9,8 | –36 V DC a –57 V DC | 20 kg |
| RRU3908 V1 | 850, 900 | GSM, UMTS | 2T2R | 2x40 W | CPRI 1,25/2,5 | -36 V DC a -57 V DC; 176 V AC a 290 V AC; 180 V AC a 270 V AC; 90 V AC a 135 V AC | 23 kg, 29 kg |
| RRU3908 V2 | 850, 900 | GSM, LTE FDD, UMTS | 2T2R | 2x40 W | CPRI 1,25/2,5 | -36 V DC a -57 V DC; 176 V AC a 290 V AC; 180 V AC a 270 V AC; 90 V AC a 135 V AC | 23 kg, 29 kg |
| RRU3929 | 900, 1800 | GSM, LTE FDD, NB-IoT, UMTS | 2T2R | 2x60 W | CPRI 1,25/2,5/4,9 | -36 V DC a -57 V DC | 23.5 kg, 25 kg |
| RRU3936 | 850, 900, 1800, 1900 | GSM, LTE FDD, UMTS | 1T2R | 1x80 W | CPRI 1,25/2,5 | -36 V DC a -57 V DC | 14 kg |
| RRU3952m | 1800 + 2100 | GSM, UMTS, LTE FDD | 2T2R, 2T4R | 1800 MHz: 2x60 W; 2100 MHz: 2x60 W | CPRI 1,25/2,5/4,9/9,8 | -36 V DC a -57 V DC | 15 kg |
| RRU3953 | 900, 1800, 1900, 2100 | GSM, LTE FDD, NB-IoT, NR FDD, UMTS | 2T4R | 2x80 W | CPRI 1,25/2,5/4,9/9,8 | -36 V DC a -57 V DC | 20 kg |
| RRU3959a | 900, 1800, 2100 | GSM, LTE FDD, NB-IoT, NR FDD, UMTS | 2T2R | 2x60 W | CPRI 1,25/2,5/4,9/9,8 | -36 V DC a -57 V DC | 14 kg, 15 kg |
| RRU3962 | 1800 + 2100 | GSM, UMTS, LTE FDD, NR FDD | 2T4R | 1800 MHz: 2x80 W; 2100 MHz: 2x80 W; 1800 MHz+2100 MHz: 2x80 W | CPRI 1,25/2,5/4,9/9,8 | -36 V DC a -57 V DC | 20 kg |
| RRU3971a | 1800 | LTE FDD, NR FDD | 4T4R | 4x40 W | CPRI 1,25/2,5/4,9/9,8 | -36 V DC a -57 V DC | 15 kg |
| RRU5513t | 1800 + 2100 + 2600 | LTE FDD, NR FDD, UMTS | 4T4R | 1800: 4x60 W; 2100: 4x60 W; 2600: 4x40 W; 1800+2100: 4x60 W; 1800+2600 / 2100+2600 / tri: 4x100 W (total por canal) | CPRI 2,5/4,9/9,8/24,3 | -36 V DC a -57 V DC | 25 kg |
| RRU5901 | 1800, 2100 | LTE FDD, NR FDD, UMTS | 4T4R | 4x40 W | CPRI 1,25/2,5/4,9/9,8 | -36 V DC a -57 V DC | 15 kg |
| RRU5901N | 1800 | LTE FDD, NR FDD | 4T4R | 4x40 W | CPRI 1,25/2,5/4,9/9,8 | -36 V DC a -57 V DC | 15 kg |
| RRU5909N | 1800 | LTE FDD, NR FDD | 2T2R | 2x60 W | CPRI 1,25/2,5/4,9/9,8 | -36 V DC a -57 V DC | 15 kg |

Modelos sem *Technical Specifications* na pasta (só guia de instalação ou descrição de hardware):
**AAU5726, AAU5940, AAU5942, RRU5836E**. A potência por portadora de AAU5726/5711/5940/5942 está na
planilha *Typical Power Configuration Reference for AAU (V100R016C10_07)* e já entrou em `js/pw_hw.js`.

## Cascata e distância CPRI (regra geral)

- O nível máximo de cascata e a distância até a BBU dependem do modo (RAT) e da banda CPRI livre na BBU.
  Em multimodo vale o **modo mais limitado**.
- Ex.: RRU3853 em UMTS: 4 níveis a 1,25 Gbit/s, 8 níveis a 2,5/4,9/9,8 Gbit/s; até **40 km** da BBU.
- A potência cai temporariamente perto da temperatura máxima. Acima de 3.500 m de altitude a potência
  fica 1 dB abaixo da nominal.

## Regras de configuração de potência (todas as RRU)

- Para RRU nT (2, 4 ou 8 canais), a soma da potência das portadoras de cada canal não pode passar do
  máximo do canal.
- Duas portadoras LTE na mesma banda: mesma densidade espectral (W/MHz). Potência balanceada entre canais.
- O valor da planilha *Typical Power Configuration* é o **máximo garantido por portadora**. Pode configurar
  menos. Valores fora da planilha podem ser aceitos pelo software, mas a Huawei não garante desempenho.

## LampSite

| Equipamento | Bandas / potência por canal | Observação |
|---|---|---|
| pRRU3901 | 1800 (B3), 1900 (B33), 2300 (B40), 2600 (B7): 2x100 mW | Placas-filhas RU1/RU2 + Wi-Fi; LEDs antigos (RUN/ALM) |
| pRRU5918 | 900 (B8) 2x70 mW; 1800/2100/2600: 2x140 mW | GSM/UMTS/LTE/NB-IoT |
| pRRU5921 | 900 2x100 mW; 1800/2100/2300: 2x250 mW | |
| pRRU5923 | 700/850/900: 2x100 mW; 1800/2100/2300/2600/AWS/PCS: 2x250 mW | |
| pRRU5935 | 3500 / 3700 (n77): 4x250 mW | NR TDD |
| pRRU5961 | 900 2x100 mW; 1800/2100/2300 2x250 mW; 2600 (B41/n41) 2x500 mW; 3500/3700 (n78) 4x500 mW | |
| pRRU5973 | 3500 (n78): 4x500 mW | NR TDD |
| RHUB3908, RHUB3910, RHUB3918, RHUB5921, RHUB5961 | — | 8 portas elétricas CPRI_E0–E7 (RJ45) com PoE para os pRRU (99,9 W por porta no 3910/5921/5961) + 2 CPRI ópticas (BBU/cascata). Só o RHUB3908 tem PSU removível |
| RHUB5923 | — | pRRU por **fibra** + 8 saídas de energia DC (200 W cada). Usar com pRRU em alimentação DC (ex.: pRRU5936 em modo DC) |
| RHUB3909 | — | Consumo típico ≤ 50 W, máximo ≤ 64 W. Topologia de portas: conferir no manual |
| LampSite BBU | — | Taxas CPRI 1,25/2,5 não recomendadas. LBBPd com `CPRIEX` ligado: só CPRI0–2 |

## Óptico

Monomodo (SM) = puxador azul; multimodo (MM) = preto/cinza. Usar par compatível nas duas pontas e na
taxa da porta CPRI. Detalhes em `falhas.md` §6.
