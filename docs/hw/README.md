# Base de hardware Huawei (docs/hw)

Resumo, em PT-BR, dos manuais Huawei da pasta **Material técnico** do Google Drive (TELEBIT),
para apoiar o Baseline-Huawei e principalmente o diagnóstico de **falhas de hardware**.
Os manuais são da Huawei (V100R016C10 / RAN22.1, 2020–2021). Aqui ficam só resumos e dados
técnicos, não o texto dos manuais.

| Arquivo | Conteúdo |
|---|---|
| `falhas.md` | LEDs de RRU/AAU/RHUB/pRRU, estado normal após energizar, troubleshooting de alimentação, ligar/desligar, troca de módulo e SFP com os comandos MML, RET, manutenção preventiva, checklist de campo |
| `modulos-rf.md` | Bandas, RAT, TX/RX, potência máxima, CPRI/eCPRI, alimentação e peso das RRU/AAU; LampSite (pRRU/RHUB) |
| `troca-componentes.md` | Guia 3900/5900 completo: impacto, hot-swap e tempo de troca de cada peça de gabinete (energia, DCDU, fusível, bateria, ventilação, CMU, surto, ELU, RFU), LEDs pós-troca, baterias de lítio, desligamento |
| `gabinetes-energia.md` | O que é cada gabinete/fonte/bateria, ordem de energização, baterias de lítio, manutenção do gabinete |

Relação com o código: a potência por portadora usada pela aba 6 está em `js/pw_hw.js` (mesma
documentação). Os comandos de diagnóstico citados (`DSP BRDMFRINFO`, `DSP SFP`, `DSP RRU`,
`DSP TXBRANCH`, `BLK/UBL BRD`, `RST BRD`, `LOC RRUTC`) podem ser rodados pelo helper do MAE.

## Fontes (pasta "Material técnico", 104 arquivos)

- **Manutenção:** 3900 & 5900 Series Base Station Maintenance Guide (16) — *parcial*; AAU Hardware
  Maintenance Guide (32); LampSite RHUB Hardware Maintenance Guide (02); GBTS SMT User Guide.
- **Descrição de hardware:** RRU Hardware Description (16) (arquivo "RRU3828 Hardware Description",
  cobre ~40 RRU); AAU5636 (3400), AAU5726, AAU5733, AAU5942, AAU5972; pRRU3901/3912/3916/5913/5920/5936;
  RHUB3908, RHUB5921/3918/3910; APM30H, APM5930, BBC5200T-L, IBBS200T, IBBS300T, MRE1000, IFS06;
  LampSite Base Station.
- **Especificações técnicas:** AAU5636/5711/5733/5972; RRU3201/3203/3220/3230E/3252/3260/3269/3279/
  3668/3805/3821E/3826/3828/3853/3908 V1/V2/3929/3936/3952m/3953/3959a/3962/3971a/5513t/5901/5901N/5909N;
  pRRU3901/5918/5921/5923/5935/5961/5973; RHUB3909/3910/5921/5923/5961; LampSite BBU.
- **Instalação:** BTS3900 (Ver.C/Ver.D/ampliação Ver.D), BTS3900A (Ver.B), BTS3900C (Ver.C),
  BTS3900L (Ver.C), BTS5900A, BTS5900L (Ver.A), APM30H (Ver.B/Ver.E), TP48600A, TMC11H (Ver.B), OMB,
  IMB03, IBC10 (e Ver.B), IBBS&BBC lítio (*parcial*), AAU5636 (3400)/5711/5726/5733/5940/5972,
  RRU5836E, RHUB3909&3908, RHUB5921&3918&3910, pRRU3901/5913/5920&3902/5923/5935H/5936&5935&5921/5973.
- **Planilha:** Typical Power Configuration Reference for AAU (V100R016C10_07).

## Lacunas conhecidas

1. ~~3900 & 5900 Maintenance Guide incompleto~~ — texto completo enviado em 02/12/2026 e resumido em
   `troca-componentes.md`. Esse guia **não cobre placas da BBU** (manda para o *BBU Hardware Maintenance
   Guide*).
2. **IBBS&BBC… Lithium Batteries (03)**: mesmo limite; veio até a pág. ~74.
3. Não existem na pasta: lista de **alarmes (ALM-xxxx)**, **BBU Hardware Description** (LEDs de
   UMPT/UBBP/LBBP/UPEU/USCU) e **BBU Hardware Maintenance Guide** (troca de placas).
4. A tabela de `modulos-rf.md` foi montada por script e revisada por amostragem: confira no manual
   antes de decisão crítica.

Para completar: anexar o PDF de lítio (IBBS&BBC) e incluir na pasta a *BBU Hardware Description*, o
*BBU Hardware Maintenance Guide* e a *Alarm Reference* da versão em uso (RAN18–RAN20).
