/* sran_conv.js — aba "4G puro → SRAN" do Baseline Huawei.
   Converte o backup de configuração da BBU no formato "4G puro" — eNodeB só LTE (ENBCFG.XML, producttype 3, 3900LTEDATA)
   para o formato SRAN (producttype 118, 3900BTSDATA), como o MAE fazia antes de a Huawei descontinuar a função.
   · Lê o pacote do backup (…BKPFileOf_swmengine…tar.gz), o ENBCFG.XML.gz, o ENBCFG.XML ou um .zip com eles.
   · Regras tiradas da comparação de 8 sites (backup original × SRAN do MAE; RAN18 SPC220, RAN19 SPC260, RAN20 SPC270):
     a saída bate com o MAE em 100% dos MOs, parâmetros e valores.
   · O núcleo (SRANCONV) não usa DOM: também roda no node (module.exports) para testes.
   Depende de JSZip (window.JSZip, só para .zip) e de DecompressionStream (Chrome/Edge) para .gz. */
/* ---------------------------------------------------------------- núcleo da conversão (sem DOM)
   Entrada: texto do ENBCFG.XML (backup "eNodeB puro", producttype 3, 3900LTEDATA).
   Saída:   XML no formato SRAN (producttype 118, 3900BTSDATA), igual ao que o MAE gerava.
   Regras levantadas comparando 8 sites (backup original × SRAN feito pelo MAE) — ver SRANCONV.rules. */
var SRANCONV = (function () {
  "use strict";
  // dados numa linha só, de propósito (não formatar)
  // prettier-ignore
  var LEARN = {"classOrder":{"18":{"NODE":["NTPCP","TZ","TIMESRC","TIMETHRD","APPLICATION","RAPARA","CHK","ALMFILTER","MANRESALMRPT","LOGPOLICY","INGCHKTSK","OP","PWDPOLICY","WEBLMT","KEYPOLICY","TLSPOLICY","NE","FTPCLT","NODE","EQUIPMENT","LOCATION","CABINET","SUBRACK","USCU","BBP","RRUCHAIN","RRU","MPT","GPS","VRF","CASCADEPORT","ETHPORT","DEVIP","IPCLKLNK","PEERCLK","TASM","SSL","FMU","BBUFAN","TCU","HTCDPA","UEIU","PSUIS","ENERGYCON","MAINSALARMBIND","RFU","PEU","ALMPORT","CPRIPORT","SFP","PHYPORT","USB","LOCALWAP","PORTPOLICY","BRDRESASSIGNMENT","SYSTEMOM","NEMNT","ANTENNAPORT","RET","RETSUBUNIT","RETDEVICEDATA","RETPORT","TXBRANCH","RXBRANCH","TUNNEL","RSCGRP","LOCALIP","IPRT","OMCH","VLANMAP","DIFPRI","DHCPSW","TACALG","TOLCALG","IPPMSESSION","E1T1BER","SCTPLNK","CA","CERTMK","IKECFG","DHCPRELAYSWITCH","CPSWITCH","PRI2QUE","UDPPING","GEPMODELPARA","TRANSFUNCTIONSW","LOCALETHPORT","TLDRALG","LOCALIP6","UDTPARAGRP","UDT","GTRANSPARAGW","LANSW","LANSWITCHPORT","PLRTHRESHOLD","GTRANSPARA","CPBEARER","ND","PMTUCFG","IPGUARD","LLDPGLOBAL","LLDPLOCAL","DSCPMAP","USERPLANEPEER","USERPLANEHOST","SCTPPEER","SCTPTEMPLATE","SCTPHOST","EPGROUP","SINGLEIPSWITCH","TWAMPRESPONDER","TCPACKLIMITALG","ICMPV6","SECTOR","SECTOREQM","BASEBANDEQM","GTPU","CERTREQ","APPCERT","TRUSTCERT","CERTCHKTSK","CRLPOLICY","CERTCFG","CERTDEPLOY"],"eNodeBFunction":["eNodeBFunction","TypDrbBsr","CnOperator","ENodeBNbPara","BtruncQciPara","BtruncRlcPdcpPara","RrcConnStateTimer","ENodeBConnStateTimer","Cell","CellDrxSpecialPara","EnodebSigSecConfig","LnrCarrierSelection","MultiCarrUnifiedSch","PdcpRohcPara","NrNFreq","ENodeBCipherCap","ENodeBIntegrityCap","CounterCheckPara","EnodebCounterParaGrp","GlobalProcSwitch","CellQciParaExtension","CellUlpcDedic","CellDlpcPdschPa","Qci5qiConfig","CqiAdaptiveCfg","EnodebAlgoExtSwitch","EnodebRsvdParamExt","S1Interface","X2Interface","ENodeBSharingMode","CnOperatorTa","S1ReestTimer","Emc","eNBCnOpRsvdPara","eNBCnOpQciRsvdPara","eNBCellQciRsvdPara","eNBQciRsvdPara","CellDataComprConfig","CaMgtCfg","CSFallBackPolicyCfg","CellHoParaCfg","CellDlCompAlgo","CellUlCompAlgo","CnOperatorHoCfg","eNodeBChrOutputCtrl","ScPolicy","ScAppParaCfg","Drx","NsaDcQciParamGroup","UeTimerConfig","NrMfbiFreq","RlcPdcpParaGroup","DrxParaGroup","CellDrxPara","InterRatHoUtranGroup","IntraFreqHoGroup","InterRatHoGeranGroup","InterRatHoCommGroup","InterFreqHoGroup","InterRatHoNrParamGrp","InterRatHoCdmaHrpdGroup","CellQciPara","ServiceIrHoCfgGroup","ServiceIfHoCfgGroup","CnOperatorQciPara","InterRatPolicyCfgGroup","QciPara","UsUeSpidConfig","S1","X2","CellMimoParaCfg","CnOpUserAttribute","CellPreallocGroup","ANRMeasureParam","CellBfMimoParaCfg","CellMlbHo","ServiceIfDlEarfcnGrp","CaGroupSCellCfg","EUEPCSec","CellUeMeasControlCfg","CellUciOnPuschPara","CnOpUserQciPara","UeSpecDrxParaGroup","eNodeBUSParaCfg","SrbCfg","SrbRlcPdcpCfg","IopsCfg","CellCqiAdaptiveCfg","CellSrsAdaptiveCfg","UserQciPriority","UserPriority","MBMSPara","CellMcPara","MmeCapInfo","NsaDcMgmtConfig","CellUlIcAlgo","CePucchCfg","CSFallBackBlindHoCfg","MmeFeatureCfg","TceIpMapping","DistBasedHO","ServiceIdentifyPara","CellSel","CellResel","CellAcBar","UeTimerConst","CellAccess","CellUlpcComm","BcchCfg","CellOp","CellReselUtran","EuCellAlmCfg","TimeAlignmentTimer","CellSiMap","CellCsiRsParaCfg","CellRfShutdown","CellShutdown","CellLowPower","InterRatCellShutdown","CellDss","eNodeBAutoPowerOff","eUCellSectorEqm","PccFreqCfg","SccFreqCfg","CellServiceDiffCfg","eNodeBFlowCtrlPara","NCellSrsMeasPara","CspcAlgoPara","CellMlbAutoGroup","HighSpdAdaptionPara","IRATNCellClassMgt","VQMAlgo","PUSCHCfg","PUCCHCfg","PCCHCfg","PDSCHCfg","PHICHCfg","SRSCfg","CellChPwrCfg","RACHCfg","UlCsAlgoPara","CellBtruncAlgoPara","CellTpcchPagingAlgo","ServiceDiffSetting","CellUlMimoParaCfg","EuCoSchDLCoMPCfg","TPcch","NCellPlmnList","CellPdcchAlgo","AsParaGroup","UlInterfSuppressCfg","CellDlschAlgo","UeCooperationPara","CellDlpcPdsch","CellDlpcPdcch","CellDlpcPhich","NCellParaCfg","CellUlschAlgo","Prb","UlGuardBandCfg","LicRatio","eNBLicenseAlmThd","eNodeBMlb","EutranInterNFreq","UtranNFreq","GeranNfreqGroup","CellCspcPara","CellAlgoSwitch","CellMaxGroupNum","CellRachAlgo","ParaAutoOptCfg","BlindNcellOpt","CellRacThd","CellMBMSCfg","CellMLB","CellPrbValMlb","CellUlIcic","CellDlIcic","QoEHoCommonCfg","CellULUnifiedOLC","eNodeBAlmCfg","CellPcAlgo","CellPucchAlgo","CellTtiBundlingAlgo","ENodeBFrameOffset","CellMro","CLZeroBufferzone","EutranExternalCell","EutranInterFreqNCell","EutranIntraFreqNCell","UtranExternalCell","UtranNCell","EutranExternalCellPlmn","NCellDlRsrpMeasPara","GeranExternalCell","GeranNcell","CellDacqCfg","ANR","MRO","UtranExternalCellPlmn","UserVpfmPara","NCellClassMgt","CellEABAlgoPara","CellRachCECfg","RruJointCalParaCfg","FddResMode","CellMlbUeSel","eNodeBSonDBCfg","WtcpProxyAlgo","eNodeBResModeAlgo","EuUlCoSchCfg","GeranNfreqGroupArfcn","CellMMAlgo","eNBRsvdPara","eNBCellRsvdPara","eNBCellOpRsvdPara","CellEicic","CellDynAcBarAlgoPara","EuCoSchULICSCfg","ULZeroBufferZone","SimuLoad","CaGroup","LIOptFeature","LIOptFunction","LIOptRule","LIOptAtomRule","LIOptRuleMember","UpPTSInterfCfg","ENodeBAlgoSwitch","HoMeasComm","IntraRatHoComm","InterRatHoComm","CellBackOff","CellCqiAdjAlgo","CellUSParaCfg","CellULIcicMcPara","CellCounterParaGroup","CSFallBackHo","CellSrlte","CellVMS","CellIdPrdUpt","CellBf","CellRicAlgo","GeranInterfCfg","TddResModeSwitch","ClkDetect","CellMbfcs","CellEmtcAlgo","CellCeSchCfg","CellCeCfg","CeRachCfg","CellWttxParaCfg","NbCellDynPwrShrPara","DMIMOAlgo","CellSidelinkV2xCfg","CellEmergencyArea","CellLcsCfg","CellDynPowerSharing","PrbRachCeConfig","PrbPdcchCeConfig","PrbUlSchCeAlgo","PrbDlSchCeAlgo","EuPrbSectorEqm","PrbDlGapConfig","PrbSchConfig","InterVendorMlbAlgo","NrExternalCell","NrNRelationship","NrScgFreqConfig","EmtcSibConfig","CellShortTtiAlgo","CellMbsfnSfEnhConfig","EnodebMtFlowControl","CellAlgoExtSwitch","NbCellMultiPrbConfig","CellIntrfCtrlParam","EmtcCeSchCfg","ContigIntraBandCarr","CellMultiCarrUniSch","VolteAlgoConfig","NsaDcAlgoParam","CellIntelAmcConfig","CellAutoShutdown","CellEdtConfig","CellEnhCoverage","CellSmartPwrLock","NbPrbDynamicMgmt","CellRfChnDynMuting","TaCounterParamGrp","EnodebPwrSavingAlgo","CellWusConfig","PimInterfSmartAvoid","CellTypeExt","EnodebMpruEs","SymbolPwrSaving","CellDlSchExtParam","EnodebRLAlgoConfig","SpeedTurboParamGrp","CellPwrSavingAlgo"]},"20":{"NODE":["NTPCP","TZ","TIMESRC","TIMETHRD","APPLICATION","RAPARA","ALMFILTER","MANRESALMRPT","LOGPOLICY","INGCHKTSK","OP","PWDPOLICY","WEBLMT","KEYPOLICY","TLSPOLICY","NE","IKECFG","IPGUARD","FTPCLT","NODE","EQUIPMENT","LOCATION","CABINET","SUBRACK","USCU","BBP","RRUCHAIN","RRU","MPT","VRF","CASCADEPORT","ETHPORT","DEVIP","PEERCLK","TASM","GNSS","SYSTEMOM","CHK","SSL","FMU","BBUFAN","TCU","HTCDPA","PSUIS","ENERGYCON","MAINSALARMBIND","RFU","PEU","ALMPORT","CPRIPORT","SFP","PHYPORT","LOCALWAP","BRDRESASSIGNMENT","NEMNT","IPWRM","ANTENNAPORT","RET","RETSUBUNIT","RETDEVICEDATA","RETPORT","TXBRANCH","RXBRANCH","TUNNEL","RSCGRP","LOCALIP","IPRT","OMCH","VLANMAP","DIFPRI","DHCPSW","TACALG","TOLCALG","IPPMSESSION","E1T1BER","SCTPLNK","CA","CERTMK","DHCPRELAYSWITCH","CPSWITCH","PRI2QUE","UDPPING","GEPMODELPARA","TRANSFUNCTIONSW","LOCALETHPORT","TLDRALG","LOCALIP6","UDTPARAGRP","UDT","GTRANSPARAGW","LANSW","LANSWITCHPORT","PLRTHRESHOLD","GTRANSPARA","CPBEARER","ND","PMTUCFG","LLDPGLOBAL","LLDPLOCAL","DSCPMAP","USERPLANEPEER","USERPLANEHOST","SCTPPEER","SCTPTEMPLATE","SCTPHOST","EPGROUP","TWAMPRESPONDER","TCPACKLIMITALG","ICMPV6","GUPTRANSPARA","TRANSALGEXTPARA","SECTOR","SECTOREQM","BASEBANDEQM","GTPU","CERTREQ","APPCERT","TRUSTCERT","CERTCHKTSK","CRLPOLICY","CERTCFG","VENDORCERT","CERTDEPLOY"],"eNodeBFunction":["eNodeBFunction","TypDrbBsr","CnOperator","ENodeBNbPara","BtruncQciPara","BtruncRlcPdcpPara","Cell","RrcConnStateTimer","ENodeBConnStateTimer","CellDrxSpecialPara","EnodebSigSecConfig","LnrCarrierSelection","MultiCarrUnifiedSch","PdcpRohcPara","NrNFreq","ENodeBCipherCap","ENodeBIntegrityCap","CounterCheckPara","EnodebCounterParaGrp","GlobalProcSwitch","CellQciParaExtension","CellUlpcDedic","CellDlpcPdschPa","Qci5qiConfig","EnodebBtruncAlgoPara","CqiAdaptiveCfg","EnodebAlgoExtSwitch","EnodebRsvdParamExt","S1Interface","X2Interface","ENodeBSharingMode","CnOperatorTa","S1ReestTimer","Emc","X2BlackWhiteList","eNBCnOpRsvdPara","eNBCnOpQciRsvdPara","eNBCellQciRsvdPara","eNBQciRsvdPara","CellDataComprConfig","CaMgtCfg","CSFallBackPolicyCfg","CellHoParaCfg","CellDlCompAlgo","CellUlCompAlgo","CnOperatorHoCfg","eNodeBChrOutputCtrl","ScPolicy","ScAppParaCfg","Drx","NsaDcQciParamGroup","UeTimerConfig","NrMfbiFreq","RlcPdcpParaGroup","DrxParaGroup","CellDrxPara","InterRatHoUtranGroup","IntraFreqHoGroup","InterRatHoGeranGroup","InterRatHoCommGroup","InterFreqHoGroup","InterRatHoNrParamGrp","InterRatHoCdmaHrpdGroup","CellQciPara","ServiceIrHoCfgGroup","ServiceIfHoCfgGroup","CnOperatorQciPara","InterRatPolicyCfgGroup","QciPara","UsUeSpidConfig","S1","X2","CellMimoParaCfg","CnOpUserAttribute","CellPreallocGroup","ANRMeasureParam","CellBfMimoParaCfg","CellMlbHo","ServiceIfDlEarfcnGrp","CaGroupSCellCfg","EUEPCSec","CellUeMeasControlCfg","CellUciOnPuschPara","CnOpUserQciPara","UeSpecDrxParaGroup","eNodeBUSParaCfg","SrbCfg","SrbRlcPdcpCfg","IopsCfg","CellCqiAdaptiveCfg","CellSrsAdaptiveCfg","UserQciPriority","UserPriority","MBMSPara","CellMcPara","MmeCapInfo","NsaDcMgmtConfig","CellUlIcAlgo","CePucchCfg","CSFallBackBlindHoCfg","MmeFeatureCfg","TceIpMapping","DistBasedHO","ServiceIdentifyPara","CellSel","CellResel","CellAcBar","UeTimerConst","CellAccess","CellUlpcComm","BcchCfg","CellOp","CellReselUtran","EuCellAlmCfg","TimeAlignmentTimer","CellSiMap","CellCsiRsParaCfg","CellRfShutdown","CellShutdown","CellLowPower","InterRatCellShutdown","CellDss","eNodeBAutoPowerOff","eUCellSectorEqm","PccFreqCfg","SccFreqCfg","CellServiceDiffCfg","eNodeBFlowCtrlPara","NCellSrsMeasPara","CspcAlgoPara","CellMlbAutoGroup","HighSpdAdaptionPara","IRATNCellClassMgt","VQMAlgo","PUSCHCfg","PUCCHCfg","PCCHCfg","PDSCHCfg","PHICHCfg","SRSCfg","CellChPwrCfg","RACHCfg","UlCsAlgoPara","CellBtruncAlgoPara","CellTpcchPagingAlgo","ServiceDiffSetting","CellUlMimoParaCfg","EuCoSchDLCoMPCfg","TPcch","NCellPlmnList","CellPdcchAlgo","AsParaGroup","UlInterfSuppressCfg","CellDlschAlgo","UeCooperationPara","CellDlpcPdsch","CellDlpcPdcch","CellDlpcPhich","NCellParaCfg","CellUlschAlgo","Prb","UlGuardBandCfg","LicRatio","eNBLicenseAlmThd","eNodeBMlb","EutranInterNFreq","UtranNFreq","CellCspcPara","CellAlgoSwitch","CellMaxGroupNum","CellRachAlgo","ParaAutoOptCfg","BlindNcellOpt","CellRacThd","CellMBMSCfg","CellMLB","CellPrbValMlb","CellUlIcic","CellDlIcic","QoEHoCommonCfg","CellULUnifiedOLC","eNodeBAlmCfg","CellPcAlgo","CellPucchAlgo","CellTtiBundlingAlgo","ENodeBFrameOffset","CellMro","CLZeroBufferzone","EutranExternalCell","EutranInterFreqNCell","EutranIntraFreqNCell","UtranExternalCell","UtranNCell","EutranExternalCellPlmn","NCellDlRsrpMeasPara","CellDacqCfg","ANR","MRO","UtranExternalCellPlmn","UserVpfmPara","NCellClassMgt","CellEABAlgoPara","CellRachCECfg","RruJointCalParaCfg","FddResMode","CellMlbUeSel","eNodeBSonDBCfg","WtcpProxyAlgo","eNodeBResModeAlgo","EuUlCoSchCfg","CellMMAlgo","eNBRsvdPara","eNBCellRsvdPara","eNBCellOpRsvdPara","CellEicic","CellDynAcBarAlgoPara","EuCoSchULICSCfg","ULZeroBufferZone","SimuLoad","LIOptFeature","LIOptFunction","LIOptRule","LIOptAtomRule","LIOptRuleMember","UpPTSInterfCfg","ENodeBAlgoSwitch","HoMeasComm","IntraRatHoComm","InterRatHoComm","CellBackOff","CellCqiAdjAlgo","CellUSParaCfg","CellULIcicMcPara","CellCounterParaGroup","CSFallBackHo","ReliabServAlgoPara","CellDediNetworkPara","CellSrlte","CellVMS","CellIdPrdUpt","CellBf","CellRicAlgo","GeranInterfCfg","TddResModeSwitch","ClkDetect","CellMbfcs","CellEmtcAlgo","CellCeSchCfg","CellCeCfg","CeRachCfg","CellWttxParaCfg","NbCellDynPwrShrPara","DMIMOAlgo","CellSidelinkV2xCfg","CellEmergencyArea","CellLcsCfg","CellDynPowerSharing","PrbRachCeConfig","PrbPdcchCeConfig","PrbUlSchCeAlgo","PrbDlSchCeAlgo","EuPrbSectorEqm","PrbDlGapConfig","PrbSchConfig","InterVendorMlbAlgo","NrExternalCell","NrNRelationship","NrScgFreqConfig","EmtcSibConfig","CellShortTtiAlgo","CellMbsfnSfEnhConfig","EnodebMtFlowControl","CellReselToNr","CellAlgoExtSwitch","NbCellMultiPrbConfig","CellIntrfCtrlParam","EmtcCeSchCfg","ContigIntraBandCarr","CellMultiCarrUniSch","VolteAlgoConfig","NsaDcAlgoParam","CellIntelAmcConfig","CellAutoShutdown","CellEdtConfig","CellEnhCoverage","CellSmartPwrLock","NbPrbDynamicMgmt","CellRfChnDynMuting","TaCounterParamGrp","eNodeBOamParam","EnodebPwrSavingAlgo","CellWusConfig","PimInterfSmartAvoid","CellMetroAlgoPara","CellUlSchExtParam","CellTypeExt","EnodebMpruEs","SymbolPwrSaving","CellDlSchExtParam","EnodebRLAlgoConfig","SpeedTurboParamGrp","CellBtruncRacAlgo","eNBCellRsvdParaExt","CellPwrSavingAlgo"]},"19":{"NODE":["NTPCP","TZ","TIMESRC","TIMETHRD","APPLICATION","RAPARA","CHK","ALMFILTER","ALMCURCFG","MANRESALMRPT","LOGPOLICY","INGCHKTSK","OP","PWDPOLICY","WEBLMT","KEYPOLICY","TLSPOLICY","NE","IKECFG","IPGUARD","FTPCLT","NODE","EQUIPMENT","LOCATION","CABINET","SUBRACK","USCU","BBP","RRUCHAIN","RRU","MPT","VRF","CASCADEPORT","ETHPORT","DEVIP","IPCLKLNK","PEERCLK","TASM","GNSS","SSL","FMU","BBUFAN","TCU","HTCDPA","UEIU","PSUIS","ENERGYCON","MAINSALARMBIND","RFU","PEU","ALMPORT","CPRIPORT","SFP","PHYPORT","LOCALWAP","BRDRESASSIGNMENT","SYSTEMOM","NEMNT","IPWRM","ANTENNAPORT","RET","RETSUBUNIT","RETDEVICEDATA","RETPORT","TXBRANCH","RXBRANCH","RSCGRP","LOCALIP","IPRT","OMCH","VLANMAP","DIFPRI","DHCPSW","TACALG","TOLCALG","IPPMSESSION","E1T1BER","SCTPLNK","CA","CERTMK","DHCPRELAYSWITCH","CPSWITCH","PRI2QUE","UDPPING","GEPMODELPARA","TRANSFUNCTIONSW","LOCALETHPORT","TLDRALG","LOCALIP6","UDTPARAGRP","UDT","GTRANSPARAGW","LANSW","LANSWITCHPORT","PLRTHRESHOLD","GTRANSPARA","CPBEARER","ND","PMTUCFG","LLDPGLOBAL","LLDPLOCAL","DSCPMAP","USERPLANEPEER","USERPLANEHOST","SCTPPEER","SCTPTEMPLATE","SCTPHOST","EPGROUP","SINGLEIPSWITCH","TWAMPRESPONDER","TCPACKLIMITALG","ICMPV6","GUPTRANSPARA","SECTOR","SECTOREQM","BASEBANDEQM","GTPU","CERTREQ","APPCERT","TRUSTCERT","CERTCHKTSK","CRLPOLICY","CERTCFG","CERTDEPLOY"],"eNodeBFunction":["eNodeBFunction","TypDrbBsr","CnOperator","ENodeBNbPara","BtruncQciPara","BtruncRlcPdcpPara","Cell","RrcConnStateTimer","ENodeBConnStateTimer","CellDrxSpecialPara","EnodebSigSecConfig","LnrCarrierSelection","MultiCarrUnifiedSch","PdcpRohcPara","NrNFreq","ENodeBCipherCap","ENodeBIntegrityCap","CounterCheckPara","EnodebCounterParaGrp","GlobalProcSwitch","CellQciParaExtension","CellUlpcDedic","CellDlpcPdschPa","Qci5qiConfig","EnodebBtruncAlgoPara","CqiAdaptiveCfg","EnodebAlgoExtSwitch","EnodebRsvdParamExt","S1Interface","X2Interface","ENodeBSharingMode","CnOperatorTa","S1ReestTimer","Emc","eNBCnOpRsvdPara","eNBCnOpQciRsvdPara","eNBCellQciRsvdPara","eNBQciRsvdPara","CellDataComprConfig","CaMgtCfg","CSFallBackPolicyCfg","CellHoParaCfg","RatFreqPriorityGroup","CellDlCompAlgo","CellUlCompAlgo","CnOperatorHoCfg","eNodeBChrOutputCtrl","ScPolicy","ScAppParaCfg","Drx","NsaDcQciParamGroup","UeTimerConfig","NrMfbiFreq","RlcPdcpParaGroup","DrxParaGroup","CellDrxPara","InterRatHoUtranGroup","IntraFreqHoGroup","InterRatHoGeranGroup","InterRatHoCommGroup","InterFreqHoGroup","InterRatHoNrParamGrp","InterRatHoCdmaHrpdGroup","CellQciPara","ServiceIrHoCfgGroup","ServiceIfHoCfgGroup","CnOperatorQciPara","InterRatPolicyCfgGroup","QciPara","UsUeSpidConfig","S1","X2","CellMimoParaCfg","CnOpUserAttribute","CellPreallocGroup","ANRMeasureParam","CellBfMimoParaCfg","CellMlbHo","ServiceIfDlEarfcnGrp","CaGroupSCellCfg","EUEPCSec","CellUeMeasControlCfg","CellUciOnPuschPara","CnOpUserQciPara","UeSpecDrxParaGroup","eNodeBUSParaCfg","SrbCfg","SrbRlcPdcpCfg","IopsCfg","CellCqiAdaptiveCfg","CellSrsAdaptiveCfg","UserQciPriority","UserPriority","MBMSPara","CellMcPara","MmeCapInfo","NsaDcMgmtConfig","CellUlIcAlgo","CePucchCfg","CSFallBackBlindHoCfg","MmeFeatureCfg","TceIpMapping","DistBasedHO","ServiceIdentifyPara","CellSel","CellResel","CellAcBar","UeTimerConst","CellAccess","CellUlpcComm","BcchCfg","CellOp","CellReselUtran","EuCellAlmCfg","TimeAlignmentTimer","CellSiMap","CellCsiRsParaCfg","CellRfShutdown","CellShutdown","CellLowPower","InterRatCellShutdown","CellDss","eNodeBAutoPowerOff","eUCellSectorEqm","PccFreqCfg","SccFreqCfg","CellServiceDiffCfg","eNodeBFlowCtrlPara","NCellSrsMeasPara","CspcAlgoPara","CellMlbAutoGroup","HighSpdAdaptionPara","IRATNCellClassMgt","VQMAlgo","PUSCHCfg","PUCCHCfg","PCCHCfg","PDSCHCfg","PHICHCfg","SRSCfg","CellChPwrCfg","RACHCfg","UlCsAlgoPara","CellBtruncAlgoPara","CellTpcchPagingAlgo","ServiceDiffSetting","CellUlMimoParaCfg","EuCoSchDLCoMPCfg","TPcch","NCellPlmnList","CellPdcchAlgo","AsParaGroup","UlInterfSuppressCfg","CellDlschAlgo","UeCooperationPara","CellDlpcPdsch","CellDlpcPdcch","CellDlpcPhich","NCellParaCfg","CellUlschAlgo","Prb","UlGuardBandCfg","LicRatio","eNBLicenseAlmThd","eNodeBMlb","EutranInterNFreq","UtranNFreq","GeranNfreqGroup","CellCspcPara","CellAlgoSwitch","CellMaxGroupNum","CellRachAlgo","ParaAutoOptCfg","BlindNcellOpt","CellRacThd","CellMBMSCfg","CellMLB","CellPrbValMlb","CellUlIcic","CellDlIcic","QoEHoCommonCfg","CellULUnifiedOLC","eNodeBAlmCfg","CellPcAlgo","CellPucchAlgo","VoiceAmrControl","CellTtiBundlingAlgo","ENodeBFrameOffset","CellMro","CLZeroBufferzone","EutranExternalCell","EutranInterFreqNCell","EutranIntraFreqNCell","UtranExternalCell","UtranNCell","EutranExternalCellPlmn","NCellDlRsrpMeasPara","GeranExternalCell","GeranNcell","CellDacqCfg","ANR","MRO","UtranExternalCellPlmn","UserVpfmPara","NCellClassMgt","CellEABAlgoPara","CellRachCECfg","RruJointCalParaCfg","FddResMode","CellMlbUeSel","eNodeBSonDBCfg","WtcpProxyAlgo","eNodeBResModeAlgo","EuUlCoSchCfg","GeranNfreqGroupArfcn","CellMMAlgo","eNBRsvdPara","eNBCellRsvdPara","eNBCellOpRsvdPara","CellEicic","CellDynAcBarAlgoPara","EuCoSchULICSCfg","ULZeroBufferZone","SimuLoad","CaGroup","LIOptFeature","LIOptFunction","LIOptRule","LIOptAtomRule","LIOptRuleMember","UpPTSInterfCfg","ENodeBAlgoSwitch","HoMeasComm","IntraRatHoComm","InterRatHoComm","CellBackOff","CellCqiAdjAlgo","CellUSParaCfg","CellULIcicMcPara","CellCounterParaGroup","CSFallBackHo","ReliabServAlgoPara","CellDediNetworkPara","CellSrlte","CellVMS","CellIdPrdUpt","CellBf","CellRicAlgo","GeranInterfCfg","TddResModeSwitch","ClkDetect","CellMbfcs","CellEmtcAlgo","CellCeSchCfg","CellCeCfg","CeRachCfg","CellWttxParaCfg","NbCellDynPwrShrPara","DMIMOAlgo","CellSidelinkV2xCfg","CellEmergencyArea","CellLcsCfg","CellDynPowerSharing","PrbRachCeConfig","PrbPdcchCeConfig","PrbUlSchCeAlgo","PrbDlSchCeAlgo","EuPrbSectorEqm","PrbDlGapConfig","PrbSchConfig","InterVendorMlbAlgo","NrExternalCell","NrNRelationship","NrScgFreqConfig","EmtcSibConfig","CellShortTtiAlgo","CellMbsfnSfEnhConfig","EnodebMtFlowControl","CellReselToNr","CellAlgoExtSwitch","NbCellMultiPrbConfig","CellIntrfCtrlParam","EmtcCeSchCfg","ContigIntraBandCarr","CellMultiCarrUniSch","VolteAlgoConfig","NsaDcAlgoParam","CellIntelAmcConfig","CellAutoShutdown","CellEdtConfig","CellEnhCoverage","CellSmartPwrLock","NbPrbDynamicMgmt","CellRfChnDynMuting","TaCounterParamGrp","EnodebPwrSavingAlgo","CellWusConfig","PimInterfSmartAvoid","CellMetroAlgoPara","CellTypeExt","EnodebMpruEs","SymbolPwrSaving","CellDlSchExtParam","EnodebRLAlgoConfig","SpeedTurboParamGrp","CellBtruncRacAlgo","CellPwrSavingAlgo"]}},"attrOrder":{"base":{"NTPCP":["IP","MODE","SYNCCYCLE","PORT","AUTHMODE","MASTERFLAG"],"TZ":["ZONET","DST"],"TIMESRC":["TIMESRC","AUTOSWITCH"],"TIMETHRD":["SWITCH","THRD","PROCMODE"],"APPLICATION":["AID","AT","AN","APPMNTMODE","RUNMODE"],"RAPARA":["CASW"],"CHK":["ENABLEFLAG"],"MANRESALMRPT":["SWITCH"],"LOGPOLICY":["ENCRYPTSTORESW"],"INGCHKTSK":["FLINGCHKSW"],"OP":["SWOP","LOCKST","IDLEDISABLESW","IDLEPERIOD"],"PWDPOLICY":["PWDMINLEN","COMPLICACY","PASSREPLMT","MAXPERIOD","MINPERIOD","MAXMISSTIMES","AUTOUNLOCKTIME","RESETINTERVAL","PWDEXPRT","FirstLoginMustModPWD","MAXREPEATCHARTIMES","MAXCCUN"],"WEBLMT":["SSLVER","IDLETIMEOUT","MAXLIFETIME","IDLEFORCESW"],"KEYPOLICY":["PERIOD"],"TLSPOLICY":["POLICYID","KEYUPDATESW","KEYUPDATELT","DHGRP","SIGALG","CIPHERSUITE"],"NE":["SWVERSION","NERMVERSION","INTERFACEID","PRODUCTVERSION","LMTVERSION","DID","SITENAME","NENAME","CLOUDBBID"],"IKECFG":["IKEKLI","IKEKLT","NATKLI","DSCP","IPSECSWITCHBACK","IPSECSBWAITTIME","IPSECSBRANDTIME","IPSECSOWAITTIME","IPSECSORANDTIME","IPSECBINDMODE","SMSWITCH"],"IPGUARD":["ARPSPOOFCHKSW","ARPLRNSTRICTSW","INVALIDPKTCHKSW","IPSECREPLAYCHKSW","REDIRECTDOSCHKSW","NDSPOOFCHKSW","NDSPOOFALMTHD","PORTSCANCAPSW","PORTSCANCAPLIST"],"FTPCLT":["ENCRYMODE","SPTSTATEFWL","SSLCERTAUTH","MINDHLEN","POLICYID","TLSSECCSSW","TRUSTGROUPID"],"NODE":["PRODUCTTYPE","NODEID","NODENAME","WM","LTEMODE","WMEXTENSION","ESNSUFFIX"],"EQUIPMENT":["BATIMS","PAE","DCUSDRENHSW","STAGGEREDPOWERSWITCH","RFPWRABNORMALPROTECTSW","DEEPDORMANCYCFGCHKSW","MAXRAMDORMANCYWAITTIME","ALDCFGMODE","HWFLTSELFHEALSW","ODIID","DCALMSW","APST","NPST","SDRCONNSW","AUTOCPRIRESDEFRAGSW","PWRFAILOMCONNENHSW","PSUFP","PROTOCOL","SMARTTRX","SDBBLSD","CPRIMUXEXTSW","BBPDORMSFPCHKSW","IMDSRTMODE","PWRSVGPOLICYID","EQMOPTFEATSW","DVAS","EQUIPMENTTY","ESN"],"LOCATION":["LOCATIONNAME","ALTITUDE","GCDF","LATITUDEDEGFORMAT","LOCATIONID","LONGITUDEDEGFORMAT","RANGE","PRECISE","MODE","LOCATIONTYPE"],"CABINET":["CN","TYPE","DESC","ELABELFLAG"],"SUBRACK":["CN","SRN","TYPE","DESC","PHYSRN"],"USCU":["CN","SRN","SN"],"BBP":["CN","SRN","SN","TYPE","OVERLOADALMRPTTHLD","OVERLOADALMCLRTHLD","ADMSTATE","HCE","CCNE","BBWS","CPRIEX","BRDSPEC","BBRESALLOCMODE","WM","SRT","CPRIITFTYPE","CELLDEPLOY","EXFUNCSW","FRAMEOFFSETMODE","PWRSVGSW","LTEFLEXSPECSW"],"RRUCHAIN":["RCN","TT","BM","AT","HCN","HSRN","HSN","HPN","BRKPOS1","BRKPOS2","CR","USERDEFRATENEGOSW","PROTOCOL","SBT","RESVBW","HSPN"],"MPT":["CN","SRN","SN","TYPE","OVERLOADALMRPTTHLD","OVERLOADALMCLRTHLD","MPTWORKMODE"],"VRF":["VRFIDX"],"CASCADEPORT":["CN","SRN","SN","PN","PT","SW","PM"],"ETHPORT":["CN","SRN","SN","SBT","PN","PORTID","PA","MTU","SPEED","DUPLEX","ARPPROXY","FC","FERAT","FERDT","RXBCPKTALMOCRTHD","RXBCPKTALMCLRTHD","FIBERSPEEDMATCH","AUTOCFGFLAG"],"DEVIP":["CN","SRN","SN","SBT","PT","PN","VRFIDX","IP","MASK","USERLABEL","BORROWIFIP","CTRLMODE"],"PEERCLK":["PN","PS","PNT","PRI"],"TASM":["SRCNO","CLKSRC","MODE","ALGORITHM","SYNMODE","CLKSYNCMODE","HOLDINGDURATION","BKPMODE","QL","ATRSW","FLAG","GSM_FBOFFSET","SYSCLKSRC","CLOUDSRC","FRAMESYNCSW","GSMFRAMESYNCSW","ENSYSCLKCHKSW","FNSYNCSW","LEAPSECONDSCHGDATE","LEAPSECONDSCHGTIME","CRTGPSTOUTCLEAPSECONDS","NEXTGPSTOUTCLEAPSECONDS","LPFNSYNCSW","MSCHANGEOPTSW","PDALMTHD","LOOSETIME","ECPRIDEMULLOCKSW","MSCLKJOINTDIAGSW","FIXEDMS","MSCLKDIAGPROCESSSW","PEERCLKBKUPSW","PDHOTHD","MUTUALLOCKSET","PREMS"],"SSL":["CONNTYPE","AUTHMODE","RENEGO","RENEGOINTERVAL","LOWESTCSLEVEL","VERSION","RRUAUTHMODE","RRUHWCERTAUTHSW","POLICYID","AUTHMETH","TRUSTGROUPID","RRUTLSCONNTYPE"],"FMU":["CN","SRN","SN","MCN","MSRN","MPN","ADDR","SBAF","STC","TCMODE","TEMPERATUREALMDETENHSW"],"BBUFAN":["CN","SRN","SN","TCMODE"],"TCU":["CN","SRN","SN","MCN","MSRN","MPN","ADDR","TLTHD","TUTHD","SBAF","TCMODE"],"HTCDPA":["CN","SRN","SN","LTCP","HTCP","TLT","DBD","NTDI","NTDO","HTDO"],"UEIU":["CN","SRN","SN"],"PSUIS":["PSUISS"],"ENERGYCON":["MP"],"MAINSALARMBIND":["ISDSWITCH"],"RFU":["CN","SRN","SN","TP","RCN","PS","RT","ADMSTATE","ALMPROCSW","ALMPROCTHRHLD","VSWRALMVALEXTSW","ALMTHRHLD","RS","RXNUM","TXNUM","IFFREQ","RFDS","FMBWH","LCPSW","FLAG","RFCONNTYPE","DORMANCYSW","DORMANCYSTARTTIME","DORMANCYSTOPTIME","DORMANCYTIMER","CUSTOMDORMANCYSTDSW","DORMANCYSTD","PSGID","PAEFFSWITCH","SCR","RXFREQBANDMUTUALSW","LEDSW","WIFISW","RFTXSIGNDETECTSW","CUSTOMEDRFSPECSW","TEMPERATUREALMDETENHSW","RXHWALMDETECTSW","MNTMODE"],"PEU":["CN","SRN","SN"],"ALMPORT":["CN","SRN","SN","PN","SW","AID","PT","AVOL","DTPRD"],"CPRIPORT":["CN","SRN","SN","OPTN","PT","SPN","ADMINISTRATIVESTATE","SFPSW"],"SFP":["CN","SRN","SN","MODULEID","PT"],"PHYPORT":["CN","SRN","SN","PT","PN","ADMINISTRATIVESTATE"],"LOCALWAP":["SWITCH"],"BRDRESASSIGNMENT":["CN","SRN","SN","BRDASSIGNMENT"],"SYSTEMOM":["SECCFGLOCKSW"],"NEMNT":["MNTMODE"],"IPWRM":["PSUICESS","LIBATTLOCKFLAG","PMUTYPECHKSW"],"ANTENNAPORT":["CN","SRN","SN","PN","FEEDERLENGTH","ULTRADELAYSW","DLDELAY","ULDELAY","PWRSWITCH"],"TXBRANCH":["CN","SRN","SN","TXNO","TXSW"],"RXBRANCH":["CN","SRN","SN","RXNO","RXSW","ATTEN","RTWPINITADJ0","RTWPINITADJ1","RTWPINITADJ2","RTWPINITADJ3","RTWPINITADJ4","RTWPINITADJ5","RTWPINITADJ6","RTWPINITADJ7"],"RSCGRP":["CN","SRN","SN","BEAR","SBT","PT","PN","RSCGRPID"],"LOCALIP":["IP","MASK"],"IPRT":["RTIDX","CN","SRN","SN","SBT","RTTYPE","VRFIDX","DSTIP","DSTMASK","NEXTHOP","MTUSWITCH","PREF","DESCRI"],"OMCH":["FLAG","VRFIDX","BEAR","IP","MASK","PEERIP","PEERMASK","BRT","CHECKTYPE"],"VLANMAP":["VRFIDX","NEXTHOPIP","MASK","VLANMODE","VLANID","SETPRIO"],"DIFPRI":["PRIRULE","SIGPRI","OMHIGHPRI","OMLOWPRI","IPCLKPRI"],"DHCPSW":["SWITCH","VLANSCANSW","DELAYSW","TEMPIPPNPSW"],"TACALG":["RSCGRPULCACSWITCH","RSCGRPDLCACSWITCH","TRMULHOCACTH","TRMDLHOCACTH","TRMULGOLDCACTH","TRMDLGOLDCACTH","TRMULSILVERCACTH","TRMDLSILVERCACTH","TRMULBRONZECACTH","TRMDLBRONZECACTH","TRMULGBRCACTH","TRMDLGBRCACTH","TRMULIRONCACTH","TRMDLIRONCACTH","TRMULPRESW","TRMDLPRESW","PORTULOBSW","PORTDLOBSW","PORTULCACSW","PORTDLCACSW","EMCTACPSW"],"TOLCALG":["TRMULOLCSWITCH","TRMDLOLCSWITCH","TRMULOLCTRIGTH","TRMULOLCRELTH","TRMOLCRELBEARERNUM","TRMDLOLCTRIGTH","TRMDLOLCRELTH"],"E1T1BER":["BTL"],"SCTPLNK":["SCTPNO","CN","SRN","SN","MAXSTREAM","CTRLMODE","VRFIDX","DTLSPOLICYID","IPVERSION","LOCIP","SECLOCIP","LOCPORT","PEERIP","SECPEERIP","PEERPORT","DSCPSW","RTOMIN","RTOMAX","RTOINIT","RTOALPHA","RTOBETA","HBINTER","MAXASSOCRETR","MAXPATHRETR","CHKSUMTYPE","AUTOSWITCH","SWITCHBACKHBNUM","BLKFLAG","TSACK","DESCRI","AUTOCFGFLAG","MAXSCTPPDUSIZE"],"CA":["CANAME","URL","IPVERSION","SIGNALG","MODE","SLVURL","POLICYID","CERTREQSW","TLSSECCSSW","TRUSTGROUPID"],"CERTMK":["APPCERT","CASW","KEYSOURCE"],"DHCPRELAYSWITCH":["ES"],"CPSWITCH":["ES"],"PRI2QUE":["VRFIDX","PRI0","PRI1","PRI2","PRI3","PRI4","PRI5","PRI6"],"UDPPING":["TIMEOUTTHD","TIMEOUTCNT","DSCP"],"GEPMODELPARA":["STATICCHKMODE","DIRIPSECAUTODELSW","DIRIPSECUPDATESW","UPAUTODELSW","DIRECTIPSECAUTOSETUPMODE"],"TRANSFUNCTIONSW":["IPPMPASSIVEACTIVATIONSW","IPMUXDEMULTIPLEXSW","IPLOOPTSTRSPSW","PATHPINGRSPSW","ICMPPORTUNREACHABLESW","SCTPSERVERSW","DLLIMITSW","DLTRANSPORTALGSW","IPRCVSW","ETHTRKLBMODE"],"LOCALETHPORT":["SWITCH","GRATUITOUSARPSW","IP6SW","ALMSW"],"TLDRALG":["TRMULLDRTRGTH","TRMDLLDRTRGTH","TRMULLDRCLRTH","TRMDLLDRCLRTH","TRMULMLDTRGTH","TRMDLMLDTRGTH","TRMULMLDCLRTH","TRMDLMLDCLRTH"],"LOCALIP6":["IP6","PFXLEN"],"UDTPARAGRP":["UDTPARAGRPID","PRIRULE","PRI","ACTFACTOR","PRIMTRANRSCTYPE","PRIMPTLOADTH","PRIM2SECPTLOADRATH"],"UDT":["UDTNO","UDTPARAGRPID"],"GTRANSPARAGW":["PRIRULE","LPSCHSW","RATECFGTYPE","SBTIME","ARPAGINGTIME","MODE","OAMTYPE","IPERRFRMSW","FORWARDMODE","SAMEPORTFORWARDSW","IPCLKPRI","PORTULOBSW","PORTDLOBSW","PORTULCACSW","PORTDLCACSW"],"LANSW":["BCPKTRATETHD","MACAGINGTIME","DYNAMICMACLRNSW","SRCMACATTACKCHKSW","SRCMACATTACKALMTHD"],"LANSWITCHPORT":["PORTIDX","PORTTYPE"],"PLRTHRESHOLD":["PLRAT","PLRDT"],"GTRANSPARA":["LPSCHSW","RATECFGTYPE","SBTIME","ARPAGINGTIME","MODE","OAMTYPE","BYPASSSWITCH","STATUS","OMCHSWITCHBACK","CPLBSW","CPLISTENINGMODE","SCTPRTRPTSW","DIRECTIPSECPRIMATCHSW","TRANSCFGMODE","IPERRFRMSW","VLANID","FORWARDMODE","ONLYOMIP","DNSPRD","EPOBJAUTOCFGSW","EPCFGMODE","ULFLOWCTRLDECOUPSW","MODELSELECT"],"CPBEARER":["CPBEARID","FLAG","BEARTYPE","LINKNO","CTRLMODE","AUTOCFGFLAG"],"ND":["NDREACHABLETIME"],"PMTUCFG":["MODE","AGINGTIME"],"LLDPGLOBAL":["TXINTVAL","HOLDMULTI","REINITDELAY","DELAY","NOTIFYSW","NOTIFYINTERVAL","PORTCFGMODE"],"LLDPLOCAL":["CN","SRN","SN","SBT","PN","BNDVLAN"],"DSCPMAP":["VRFIDX","DSCP","VLANPRIO"],"USERPLANEPEER":["UPPEERID","VRFIDX","IPVERSION","PEERIPV4","IPSECSWITCH","REMOTEID","CTRLMODE","AUTOCFGFLAG","STATICCHK","USERLABEL"],"USERPLANEHOST":["UPHOSTID","VRFIDX","IPVERSION","LOCIPV4","IPSECSWITCH","USERLABEL","FLAG"],"SCTPPEER":["SCTPPEERID","VRFIDX","IPVERSION","SIGIP1V4","SIGIP1SECSWITCH","SIGIP2V4","SIGIP2SECSWITCH","PN","REMOTEID","CTRLMODE","AUTOCFGFLAG","USERLABEL","BLKFLAG","SIMPLEMODESWITCH"],"SCTPTEMPLATE":["SCTPTEMPLATEID","RTOMIN","RTOMAX","RTOINIT","RTOALPHA","RTOBETA","HBINTER","MAXASSOCRETR","MAXPATHRETR","SWITCHBACKFLAG","SWITCHBACHHBNUM","TSACK","CHKSUMTYPE","MAXSTREAM","MAXSCTPPDUSIZE","DSCPSW"],"SCTPHOST":["SCTPHOSTID","VRFIDX","IPVERSION","SIGIP1V4","SIGIP1SECSWITCH","SIGIP2V4","SIGIP2SECSWITCH","PN","SCTPTEMPLATEID","DTLSPOLICYID","USERLABEL","SIMPLEMODESWITCH"],"EPGROUP":["EPGROUPID","VRFIDX","IPV6VRFIDX","SCTPHOSTREFS","SCTPPEERREFS","USERPLANEHOSTREFS","USERPLANEPEERREFS","PACKETFILTERSWITCH","PACKETFILTERSWITCH6","USERLABEL","TYPEFLAG","LNKPFMSW","CTRLMODE","AUTOCFGFLAG","STATICCHK","IPPMSWITCH","APPTYPE","IPVERPREFERENCE"],"SINGLEIPSWITCH":["SINGLEIPSW"],"TWAMPRESPONDER":["RESPONDERID","TWAMPARCH","IPVERSION","LOCALIP","VRFINDEX","REFWAIT","LIGHTLOCALUDPPORT","LIGHTARCHITECTUREMODE"],"TCPACKLIMITALG":["TCPACKLIMITSWITCH"],"ICMPV6":["ERRMSGSW"],"GUPTRANSPARA":["UPSTATFASW","UPSRVALMSW"],"SECTOR":["SECTORID","SECNAME","LOCATIONNAME","ANTAZIMUTH","SECTORANTENNA"],"SECTOREQM":["SECTOREQMID","SECTORID","SECTOREQMANTENNA","ANTCFGMODE"],"BASEBANDEQM":["BASEBANDEQMID","BASEBANDEQMTYPE","UMTSDEMMODE","BASEBANDEQMBOARD"],"GTPU":["TIMEOUTTH","TIMEOUTCNT","DSCP","STATICCHK","ULGTPUSNPADSW","DLGTPUSNCHKSW"],"CERTREQ":["COMMNAME","USERADDINFO","KEYUSAGE","SIGNALG","KEYSIZE","LOCALIP","LOCALIP6","KEYTYPE"],"APPCERT":["APPTYPE","APPCERT","RRUCERTREQSW"],"TRUSTCERT":["CERTNAME"],"CERTCHKTSK":["PERIOD","ALMRNG","UPDATEMETHOD","AUTOREAPPLYSW","VENDORALMRNG","VENDORCERTCHKSW"],"CRLPOLICY":["CRLPOLICY"],"CERTCFG":["IKECHECKSW"],"CERTDEPLOY":["DEPLOYTYPE"],"eNodeBFunction":["eNodeBFunctionName","objId","ApplicationRef","eNodeBId","eNodeBMode"],"TypDrbBsr":["Qci","TPerodicBSRTimer","RetxBsrTimer"],"CnOperator":["CnOperatorId","CnOperatorName","CnOperatorType","Mcc","Mnc","OperatorFunSwitch","NrScgFreqPriorityGroupId"],"ENodeBNbPara":["NbRsvMinUserNumRatio","NbExtendedPagingOptSwitch"],"BtruncQciPara":["TQci","TRlcPdcpParaGroupId"],"BtruncRlcPdcpPara":["TRlcPdcpParaGroupId","TPdcpSNSize","TPdcpDiscardTimer","TRlcSnSize","TReorderTimer"],"Cell":["LocalCellId","CellName","CsgInd","UlCyclicPrefix","DlCyclicPrefix","NbCellFlag","FreqBand","UlEarfcnCfgInd","DlEarfcn","UlBandWidth","DlBandWidth","CoverageLevelType","CellId","PhyCellId","AdditionalSpectrumEmission","CellActiveState","CellAdminState","FddTddInd","CellSpecificOffset","QoffsetFreq","RootSequenceIdx","HighSpeedFlag","PreambleFmt","CellRadius","CustomizedBandWidthCfgInd","UePowerMaxCfgInd","UePowerMax","MultiRruCellFlag","CPRICompression","CrsPortNum","TxRxMode","WorkMode","EuCellStandbyMode","CnOpSharingGroupId","IntraFreqRanSharingInd","IntraFreqAnrInd","CellRadiusStartLocation","SpecifiedCellFlag","MultiCellShareMode"],"RrcConnStateTimer":["T302","T320ForLoadBalance","T304ForEutran","T304ForGeran","T320ForOther","FilterReptRrcConnReqTimer","UlSynTimerDynDrx","BtruncInactiveTimer","RrcConnRelTimer","DRXRrcConnRelTimerOffset","SRLTERrcConnRelTimerOffset","ExtendedWaitTime","PowerPrefIndicationTimer","ReptRrcReestProtectTimer","OutOfSyncRelTimerOffset","BwPreferenceIndTimer","VoiceUeReleaseDelayTimer","EmtcRrcConnRelTimerOffset","OverheatingIndProhibitTmr","NoContextReestTimerOffset"],"ENodeBConnStateTimer":["S1MessageWaitingTimer","X2MessageWaitingTimer","UuMessageWaitingTimer","Cdma1XrttHoUuPrepareTimer","Cdma1XrttHoS1WaitingTimer","Cdma1XrttHoCompleteTimer","CdmaHrpdHoCompleteTimer","CdmaHrpdHoS1WaitingTimer","CdmaHrpdHoUuPrepareTimer","WaitRrcConnSetupCmpTimer","SecCmpWaitingTimer","UpUeCapInfoWaitingTimer","FirstForwardPacketTimer","EndMarkerTimer","S1MsgWaitingTimerQci1","X2MessageWaitingTimerQci1","UuMessageWaitingTimerQci1","BearerActivityThd","RrcReestActivityThld","EcidWaitingTimer","NsaDcX2MessageWaitingTimer","ErabModIndRetransTimer"],"CellDrxSpecialPara":["LocalCellId","LongDrxCycleSpecial","OnDurationTimerSpecial","DrxInactivityTimerSpecial","ShortDrxCycleSwitchSpecial","LongDrxCycleForIntraRatAnr","LongDrxCycleForInterRatAnr","FddAnrDrxInactivityTimer","TddAnrDrxInactivityTimer","BfSpecificDrxParaSwitch"],"EnodebSigSecConfig":["NbSigCtrlThld","EmtcSigCtrlThld","LteSigCtrlThld","MaxNumLoggedMdtMeasReport","EnodebSigSecPolicySwitch"],"LnrCarrierSelection":["VgMdlPredNrScgMeasRsrpThld","LnrCarrierSelectionSw","IntraFreqMeasA3TimeToTrig","VgMdlKpiMonitorThld","PredUnnecNrHoMeasRsrpThld","VgMdlHoSuccRateThld"],"MultiCarrUnifiedSch":["IntraFreqMeasA3TimeToTrig","MultiCarrierUnifiedSchSw","VgModelPredHoMeasRsrpThld","VgModelPredSccMeasRsrpThld","CarrierCapabilityHysteresis","GFactorThldForHoTrgCell","VgMdlPredNecHoMeasRsrpThld","FastMovingUeCarrCapbHyst","ScsFastMovingUeJudgeMode","BandwidthHysteresis","UlCarrierCapabilityHyst","PredictiveCapbGainThld","PreBalancingLoadRatioThld","MultiCarrierUnifiedSchEnSw","ServiceDropRateCfgPolicy","ServiceDropRateTarget","FssPrbRatioThld","GFactorThldForLowFreqHoTrg","FastMovingUeGuaranteeTimer"],"PdcpRohcPara":["HighestMode","Profiles","RohcTcpSinrTriggerThld","RohcOptimizationSwitch"],"NrNFreq":["LocalCellId","DlArfcn","UlArfcnConfigInd","ConnFreqPriority","FreqSpecificOffset","MinRxLevel","NrFreqHighPriReselThld","NrFreqLowPriReselThld","NrFreqReselPriority","SsbOffset","SsbMeasurementDuration","SsbPeriod","SubcarrierSpacing","AggregationAttribute","MaxAllowedTxPower","RsQltyThldForCellQltyCalc","MaxRsQtyForCellQltyCalc","NrFreqHighPriReselThldRsrq","NrFreqLowPriReselThldRsrq","NrFreqReselSubPriority","VonrPriority","BlindRedirectionPriority","NrFreqAbsolutePriority","MinRxSignalQuality","NrUlMinCarrierBw","NrDlMinCarrierBw","NrDlBandwidth","NrUlBandwidth"],"ENodeBCipherCap":["PrimaryCipherAlgo","SecondCipherAlgo","ThirdCipherAlgo","FourthCipherAlgo"],"ENodeBIntegrityCap":["PrimaryIntegrityAlgo","SecondIntegrityAlgo","ThirdIntegrityAlgo","NullAlgo"],"CounterCheckPara":["CounterCheckTimer","CounterCheckCountNum","CounterCheckUserRelSwitch"],"EnodebCounterParaGrp":["VolteCounterAlgoSwitch","EnodebCounterAlgoSwitch","PmObjActBasedOnCfgObj"],"GlobalProcSwitch":["X2SonSetupSwitch","X2SonLinkSetupType","LcgProfile","RncPoolHoRimSwitch","UuMsgSimulSendSwitch","TargetOpBasedX2Switch","X2SonTNLSelectMode","UtranLoadTransChan","S1HoInDataFwdSwitch","InterRatLinkSetupSwitch","X2SonDeleteTimer","RimCodingPolicy","L2GUHoWithLCapSwitch","DiffOpWithSameMmecSwitch","PeerReqBasedX2DelSwitch","UlPdcpSduRcvStatSendSwitch","ProtocolMsgOptSwitch","X2ServedCellType","EnbTrigMmeLoadRebalSwitch","UeRelReSynTimes","UeRelChkLostSwitch","UeLinkAbnormalDetectSwitch","S1DefaultPagingDrxSelect","EnhancedPhrRptCtrlSw","EutranLoadTransSwitch","ProtocolSupportSwitch","PreferSigExtend","MmeSelectProcSwitch","S1OfflineCommitSwitch","ProtocolCompatibilitySw","X2SctpEstType","X2SonDeleteSwitch","X2SonDeleteTimerforX2Fault","X2SonDeleteTimerforX2Usage","X2SonDeleteHoInNumThd","X2SonDeleteHoOutNumThd","VoipWithGapMode","IntraEnodebHoStaticSw","MaxSyncUserNumPerBbi","X2SetupFailureTimetoWait","X2SetupFailureNumThd","X2SetupFailureNumTimer","eX2AutoDeleteSwitch","eX2AutoDeleteTimerforFault","X2SonDeleteMode","X2SonSetupNumThd","X2SonSetupTimer","SecKeyRecfgSwitch","X2BasedUptENodeBPolicy","MMEDomNameMode","X2BasedUptNcellCfgSwitch","HoProcCtrlSwitch","RrcReestOptSwitch","S1MMESonSwitch","CtrlMsgFwdType","PrivateMdtUeSelSwitch","QciUpdParaCheckSwitch","UeCompatSwitch","S1MmePrivFeatureInd","SctpAbortSmoothSwitch","CsfbFlowOptSwitch","X2InitFailDelSwitch","X2DynBlacklistAgingTimer","eX2AutoSetupSwitch","eX2DynBlackListSwitch","eX2DynBlackListAgingTimer","RrcConnReqStatSwitch","RimFirstMultiReportSwitch","UuMsgTimeOutRelCause","S1FaultSelfRecoverySwitch","ItfTypeForNonIdealModeServ","SigPoolOptPolicy","EnhancedRRCReestProtectThd","S1DefaultPagingDrxForNb","ProcTypeForNonIdealServData","Ex2DeleteTimerForEx2Usage","SinglePlmnHostSplitSwitch","InterfaceSetupPolicySw","InitMsgProtectThld","ProtocolMsgOptExtSwitch","InitMsgRatioThldDT","InitMsgRatioThldHighPri","InitMsgRatioThldMoData","InitMsgRatioThldMoSig","InactvtyTmrExpnProcStrat","HoErabConflProcessingStrat","InterRatPowerSharingTime","NbRrcConnPunishmentThld","EmtcRrcConnPunishmentThld","LteRrcConnPunishmentThld","NonIdealModeCoordServQci","InterEnodebX2SpecExcluRate","X2SpecSharingSw","LteNrPowerSharingTime","UeEutraCapbIeSizeThld","S1FaultCellDeactWaitTime","EpsFbHoInUeCapbQryDelay","MoVoiceCallUeCapbQryDelay","PimInterfDetectInterval","PimInterfDetectStartTime","PimInterfDetectDuration","PimIntrfCancTrainingIntvl","UeCapRrcSegAllowedThld"],"CellQciParaExtension":["LocalCellId","Qci","UlSchPriorityWeightFactor","DlSchPriorityWeightFactor","UlMinGbr","DlMinGbr","UlBestEffortGbr"],"CellUlpcDedic":["LocalCellId","DeltaMcsEnabled","PSrsOffsetDeltaMcsDisable","PSrsOffsetDeltaMcsEnable","FilterRsrp","PathlossReferenceLink"],"CellDlpcPdschPa":["LocalCellId","UeNpreoAdjOptSwitch","PaPcOff","NomPdschRsEpreOffset","EpreOffsetAdjustmentThld","TM9RankCorrectThld","CellNpreoAdjThreshold","UeNpreoAdjThreshold","UeNpreoAdjUpperLimit","Tm3Tm4RankCorrectThld","UeNpreoAdjustSwitch"],"Qci5qiConfig":["Nr5qi","AsReflectiveQosSwitch","Qci"],"EnodebBtruncAlgoPara":["AmrOverPdcpDlMaxBufferNum","AmrOverPdcpDlInitBufferNum"],"CqiAdaptiveCfg":["PucchPeriodicCqiOptSwitch","SimulAckNackAndCqiFmt3Sw"],"EnodebAlgoExtSwitch":["ExtendedQciMappingIndex","X2SonDeleteGnbAddCntThld","X2SonDelTimerForLNX2Fault","X2SonDelTimerForLNX2Usage","IpEntryDetectionInterval","IpExitDetectionTimes","ProtocolCompatibilityExtSw","Conn5gcnConfig","NsaDcAlgoSwitch","NsaProtocolCompatSw","NrScgReleaseProtectTmr","NrScgBlindConfigProtectTmr","X2NsaCounterPeriod","NrScgInactivityRelStrategy","WaitNsaDcUePdcpStsRptTmr","MultiNetworkingOptionOptSw","ManaulCellDeaCounterRsvSw","GnbX2InitFailDelSwitch","GnbX2DynBlklistAgingTimer","NrHandoverAlgoSwitch","NetworkPrfmOptSwitch","PdcpHoTransMaxRate","LteToNrPlmnSelectionMode","UlPdcpSnAbnDetThld","UlPdcpSnOutRoWinPktNumThld","UlAbnPdcpSnPktNumThld","ReinforcementLearningMode","AnrOptSwitch","RelayEnhSwitch","CaAlgoSwitch","NrMfbiAlgoSwitch","NsaS1ProcConflictOptTmr","BrdResRecycleSw","GroupPreemptSwitch","BtruncFunSwitch","BlacklistedNFreqDiffInd","CaFlexCtrlOptThldOffset","DediNetworkFunSwitch","VgMdlFlowCtrlPolicy","L4SAlgoSwitch","L4SCongestCheckPeriod","LteS1HoReqUeCapbSize","NrHoReqUeCapbSize"],"EnodebRsvdParamExt":["RsvdParam0","RsvdParam1","RsvdParam2","RsvdParam3","RsvdParam4","RsvdParam5","RsvdParam6","RsvdParam7","RsvdSwParam0","RsvdSwParam1","RsvdSwParam2","RsvdSwParam3","RsvdSwParam4","RsvdSwParam5","RsvdSwParam6","RsvdSwParam7"],"S1Interface":["S1InterfaceId","S1CpBearerId","CnOperatorId","MmeRelease","S1InterfaceIsBlock","DedicatedNetworkInd","CtrlMode","AutoCfgFlag","Priority","CnOpSharingGroupId"],"X2Interface":["X2InterfaceId","X2CpBearerId","CnOperatorId","TargetENodeBRelease","CtrlMode","AutoCfgFlag","CnOpSharingGroupId","NeighboringBaseStationType"],"ENodeBSharingMode":["ENodeBSharingMode"],"CnOperatorTa":["TrackingAreaId","CnOperatorId","Tac","NbIotTaFlag"],"S1ReestTimer":["S1ReestMinTimer","S1ReestMaxTimer"],"Emc":["CnOperatorId","EmcEnable","EmergCallOptimizationSw"],"eNBCnOpRsvdPara":["CnOperatorId","RsvdSwPara0","RsvdSwPara1","RsvdSwPara2","RsvdPara2","RsvdPara3","RsvdPara4","RsvdPara5","RsvdPara6","RsvdPara7","RsvdPara8","RsvdPara9","RsvdPara10","RsvdPara11","RsvdPara12","RsvdPara13","RsvdPara14","RsvdPara15","RsvdPara16","RsvdPara17","RsvdPara18","RsvdPara19","RsvdPara20","RsvdPara21"],"eNBCnOpQciRsvdPara":["CnOperatorId","Qci","RsvdSwPara0","RsvdSwPara1","RsvdSwPara2","RsvdPara2","RsvdPara3","RsvdPara4","RsvdPara5","RsvdPara6","RsvdPara7","RsvdPara8","RsvdPara9","RsvdPara10","RsvdPara11","RsvdPara12","RsvdPara13","RsvdPara14","RsvdPara15","RsvdPara16","RsvdPara17","RsvdPara18","RsvdPara19","RsvdPara20","RsvdPara21"],"eNBCellQciRsvdPara":["LocalCellId","Qci","RsvdSwPara0","RsvdSwPara1","RsvdSwPara2","RsvdPara2","RsvdPara3","RsvdPara4","RsvdPara5","RsvdPara6","RsvdPara7","RsvdPara8","RsvdPara9","RsvdPara10","RsvdPara11","RsvdPara12","RsvdPara13","RsvdPara15","RsvdPara16","RsvdPara17","RsvdPara18","RsvdPara19","RsvdPara20","RsvdPara21"],"eNBQciRsvdPara":["Qci","RsvdSwPara0","RsvdSwPara1","RsvdSwPara2","RsvdPara2","RsvdPara3","RsvdPara4","RsvdPara5","RsvdPara6","RsvdPara7","RsvdPara8","RsvdPara9","RsvdPara10","RsvdPara11","RsvdPara12","RsvdPara13","RsvdPara14","RsvdPara15","RsvdPara16","RsvdPara17","RsvdPara18","RsvdPara19","RsvdPara20","RsvdPara21"],"CellDataComprConfig":["LocalCellId","StandardUdcSwitch","StandardUdcBufferSize"],"CaMgtCfg":["LocalCellId","CarrAggrA2ThdRsrp","CarrAggrA4ThdRsrp","CarrierMgtSwitch","ActiveBufferLenThd","DeactiveBufferLenThd","ActiveBufferDelayThd","DeactiveThroughputThd","CarrAggrA6Offset","SCellAgingTime","CaA6ReportAmount","CaA6ReportInterval","SccDeactCqiThd","SccCfgInterval","CellCaAlgoSwitch","UlCaActiveTimeToTrigger","MeasCycleSCell","CellMaxPccNumber","PccUserNumberOffloadThd","EnhancedPccAnchorA1ThdRsrp","AddedMeasCfg","BlindScellSampleNum","OptMode","SleepPeriod","StatPeriod","RelaxedBHSccDeactCqiThd","RelaxedBackhaulCaMaxCcNum","DisCloudBBCaMaxCcNum","CaA2TimeToTrigger","CaA6TimeToTrigger","CaA1TimeToTrigger","CaA4TimeToTrigger","SccQuietTime","FTRelaxedBHCaDLMaxCcNum","FddTddCaUlMaxCcNum","FddTddCaDlMaxCcNum","FTCA2CCAnchorPolicy","FTCAMultiCCAnchorPolicy","UlHeavyTrafficMlbTFCAOptSw","SccReactivationTime","FTRelaxedBHCaUlMaxCcNum","RelaxedBHCaUlMaxCcNum","CaTrafficDirectionPref","CaMimoPriorityStrategySw","EnhancedSccSelA1ThldRsrp","FastScellSelAftScellRmvSw","SrsBasedLowEffSinrThld","RsrpOffset","SpectrumCoordSinrThld","MinDlAvgToBeScheduledUeNum","SmartCaPccAnchoringHyst","ScellHeavyLoadUeNumThld","CellCaAlgoExtSwitch","CaPreallocationSccUeCount","MassiveMimoGainCoefficient","ScellNoActivationUeNumThld","HLUeCntThldForScellConfig","CaSccFreqMeasOptSw","VolteCaA2RsrpThld","MinRsvRouteNumberForLAA","HighLoadCellTypeNotAsScell","SccDetectCqiDecreaseStep","RelaxedBhSccDlTargetIbler","CaRouteConfigPenaltyWeight","CaRouteConfigPenaltyOfs","UlCaA1RsrpThld","UlCaA2RsrpThld","UlCaLargePacketDataVoThld","Tm9GainCoefficient","UlCaExit2CCSinrThld","UlCaMaxPowerDiffThld","FddTddCaMaxFrameOfsDiff","LargePktUeDlTrafficThld"],"CSFallBackPolicyCfg":["CsfbHoPolicyCfg","IdleModeCsfbHoPolicyCfg","CsfbUserArpCfgSwitch","NormalCsfbUserArp"],"CellHoParaCfg":["LocalCellId","BlindHoA1A2ThdRsrp","BlindHoA1A2ThdRsrq","HighSpeedThreshold","HoModeSwitch","SrvccHoOptSwitch","UlBadQualHoMcsThd","UlBadQualHoIblerThd","SpeedEvaluatedPeriod","SpeedEvaluatedNum","L2UCsfbMRProMode","CsfbMRWaitingTimer","CellHoAlgoSwitch","SpeedEvaluatedNumForFastUe","HoUseInactiveTimerSwitch","HSCellSleepUserNum","LowSpeedUsersSelProTimer","HSCellHoInProtectTimer","FlashSrvccSwitch","UlPoorCoverPathLossThd","UlPoorCoverSinrThd","Qci1PlrThldForVolteQualHo","VolteQualPktLossPeriod","HoMrDelayTimerQci1","VoLTEQualityHoAlgoSwitch","HighSpeedUeJudgeMode","RingingMsgCheckSw","SrvccMrDelayTimer","VolteQualIfHoQci1PlrThld","VolteQualRecoveryQci1PlrThld","CovBasedIntraRatMeasTime","InterRatUuHoFailRetryTimes","EutranFilterCoeffRsrp","EutranFilterCoeffRsrq","BlindRedirA1A2ThldRsrpCeA","BlindRedirA1A2ThldRsrqCeA","InterRatMrDelayTimer","ServBasedNrMeasTimer","CqiBasedInterFreqHoThld","VolteHoNrDelayTimer","IntraEnbFreqPriHoDlPrbThld","IntraEnbFreqPriHoUlPrbThld","ServBasedNrB1RptWaitingTmr","UlBadQualEnhHoSpctEffThld","NrB1FastHoThldOffset","EngineeringTstBlindHoMode","NrResOptHoInProtectTmr","GapPatternType","DedicatedGapPatternType","NrMrWaitingTimer","NrMrProcessMode"],"CellDlCompAlgo":["LocalCellId","DlCompA3Offset","DpsCoCellUserRatioThd","DpsLoadDiffThd","DpsServingCellDlPrbThd","HetnetDpsCoCellRsrpThd","HomnetDpsCoCellRsrpThd","JtCoCellDlPrbThd","JtCoCellRsrpThd","JtServingCellDlPrbThd","DlCompSchPriFactor","DlCompReportInterval"],"CellUlCompAlgo":["LocalCellId","UlCompA3Offset","SfnUlCompThd","UlCompA3OffsetForRelaxedBH","UlCompUlRsrpOffset","UlCompAlgoSwitch"],"CnOperatorHoCfg":["CnOperatorId","FirstRatPri","SecondRatPri","TddIfHoA2ThdRsrpOffset","FddIfHoA2ThdRsrpOffset","UtranA2ThdRsrpOffset","GeranA2ThdRsrpOffset","SrvccWithPsBasedCellCapSw","PsInterRatSecondPri","PsInterRatHighestPri","PsInterRatLowestPri","NrA2ThldRsrpOffset","InterFreqHoA1A2TrigQuan"],"eNodeBChrOutputCtrl":["CHRUpLoadingTimeSwitch","SIGOutputMode","ChrOutputCtrlSwitch"],"ScPolicy":["ScAlgoSwitch","VideoInitBufTime","VideoSynackToAckDelayThld","IpAddressAgingTime"],"ScAppParaCfg":["AppDnsId","AppDns","MatchRule","AppName","AppIdentType","AppIpv4","AppIpv6","AppCfgTargetInd","MainAppDnsFlag","AsParaGroupID","MainAppDnsId","ServiceEndTimeThd","PortNumber","ProtocolType"],"Drx":["DrxFlexCtrlSwitch"],"NsaDcQciParamGroup":["LocalCellId","NsaDcQciParamGroupId","UlDataSplitThreshold","UlDataSplitPrimaryPath","DlDataPdcpSplitMode","NsaDcB1RsrpThldOffset"],"UeTimerConfig":["TimerType","TimerDurationMillisecond","MaxNumUeSyncOrOutOfSyncInd","TimerDuration"],"NrMfbiFreq":["DlArfcn","FrequencyBand","AdditionalFrequencyBand"],"RlcPdcpParaGroup":["RlcPdcpParaGroupId","DiscardTimer","RlcMode","UeMaxRetxThreshold","ENodeBMaxRetxThreshold","UePollByte","ENodeBPollByte","UePollPdu","ENodeBPollPdu","UePollRetransmitTimer","ENodeBPollRetransmitTimer","UeStatusProhibitTimer","ENodeBStatusProhibitTimer","UeAmReorderingTimer","ENodeBAmReorderingTimer","PdcpStatusRptReq","PdcpSnSize","UlRlcSnSize","DlRlcSnSize","RlcParaAdaptSwitch","eNodeBPollRtrTimerPreset","eNodeBStatProhTimerPreset","UePollRtrTimerPreset","UeStatProhTimerPreset","UeUmReorderingTimer","ENodeBUmReorderingTimer","NonsptUmUeAdaptSwitch","UlDlDiscardtimerSwitch","CaUeRlcParaAdptiveThd","CaUeReorderingTimer","CaUeStatProhTimer","AmPdcpSnSize","ENodeBReorderingTimerAdapt","UePdcpReorderingTimer","CatType","NbPdcpDiscardTimer","NbDlPdcpDiscardTimer","NbEnodebPollRetxTimer","NbUePollRetxTimer","NbEnodebMaxRetxThreshold","NbUeMaxRetxThreshold","Dl4cc5ccUeReorderingTimer","Dl4cc5ccUeStatProhTimer","EnodebPdcpReorderingTimer","PdcpOutOfOrderDeliveryInd","EnodebPdcpReorderingSwitch"],"DrxParaGroup":["LocalCellId","DrxParaGroupId","EnterDrxSwitch","OnDurationTimer","DrxInactivityTimer","DrxReTxTimer","LongDrxCycle","SupportShortDrx","ShortDrxCycle","DrxShortCycleTimer","DrxUlReTxTimer","ExtendLongDrxCycleSwitch","CatType","NbDrxInactivityTimer","NbDrxReTxTimer","NbDrxUlReTxTimer","NbLongDrxCycle","NbOnDurationTimer"],"CellDrxPara":["LocalCellId","FddEnterDrxThd","FddExitDrxThd","TddEnterDrxThdUl","TddExitDrxThdUl","TddEnterDrxThdDl","TddExitDrxThdDl","DataAmountStatTimer","TddPowerSaveMeasSwitch","TddPowerSaveStatTimer","TddPowerSavingEnterDrxThd","TddPowerSavingExitDrxThd","LongDrxCycleUnsync","CqiMask","OndurationTimerUnsync","DrxInactivityTimerUnsync","DrxPolicyMode","DrxStartOffsetOptSwitch","DrxRcvDtxProSwitch","DrxForMeasSwitch","LongDrxCycleForMeas","OnDurTimerForMeas","DrxInactTimerForMeas","DrxReTxTimerForMeas","ShortDrxSwForMeas","ShortDrxCycleForMeas","ShortCycleTimerForMeas","DrxSrDetectOptSwitch","MeasDrxSpecSchSwitch","CovGsmMeasDrxCfgSwitch","OnDurationUnextendSwitch","DrxStateDuringUlHarqRetx","DrxAlgSwitch","ShortDrxCycleSwitch","VolteGapDrxExclusiveSwitch","DrxStopSrPendingSw","GapDrxExclusiveSwitch","NbDrxInactivityTimer","NbDrxReTxTimer","NbDrxUlReTxTimer","NbLongDrxCycle","NbOnDurationTimer","DrxOdPreSchSwitch","DrxUeSrsOptSwitch","SinrThldForVolteDrxCtrl","CaDrxOptSwitch","VoltePlrThldForExitingDrx","VocDrxEntryForbidLoadThld"],"InterRatHoUtranGroup":["LocalCellId","InterRatHoUtranGroupId","InterRatHoUtranB1ThdEcn0","InterRatHoUtranB1ThdRscp","InterRatHoUtranB1Hyst","InterRatHoUtranB1TimeToTrig","LdSvBasedHoUtranB1ThdEcn0","LdSvBasedHoUtranB1ThdRscp","HSInterRatHoUtranB1TimeTrig"],"IntraFreqHoGroup":["LocalCellId","IntraFreqHoGroupId","IntraFreqHoA3Hyst","IntraFreqHoA3Offset","IntraFreqHoA3TimeToTrig","HighSpeedA3TimeToTrig","IntraFreqHoA2ThldRsrpCE","ModeAAdjA1RsrpThld","ModeAAdjA2RsrpThld","ModeBAdjA2RsrpThld","NCAdjA1RsrpThld","IntraFreqHoA2ThldRsrqCeA","EmtcHandoverA3TimeToTrig"],"InterRatHoGeranGroup":["LocalCellId","InterRatHoGeranGroupId","InterRatHoGeranB1Hyst","InterRatHoGeranB1Thd","InterRatHoGeranB1TimeToTrig","LdSvBasedHoGeranB1Thd"],"InterRatHoCommGroup":["LocalCellId","InterRatHoCommGroupId","InterRatHoA1A2Hyst","InterRatHoA1A2TimeToTrig","InterRatHoA1ThdRsrp","InterRatHoA1ThdRsrq","InterRatHoA2ThdRsrp","InterRatHoA2ThdRsrq","GeranB2Thd1Rsrp","GeranB2Thd1Rsrq","UtranB2Thd1Rsrp","UtranB2Thd1Rsrq","DelIfMeasA2ThdRsrpOffset","DelIfMeasA2ThdRsrqOffset","A2BasedInterRatHoTrigQuan","NrB2Thld1Rsrp","InterRatHoNrA1ThldRsrp","InterRatHoNrA2ThldRsrp"],"InterFreqHoGroup":["LocalCellId","InterFreqHoGroupId","InterFreqHoA1A2Hyst","InterFreqHoA1A2TimeToTrig","InterFreqHoA1ThdRsrp","InterFreqHoA1ThdRsrq","InterFreqHoA2ThdRsrp","InterFreqHoA2ThdRsrq","InterFreqHoA4Hyst","InterFreqHoA4ThdRsrp","InterFreqHoA4ThdRsrq","InterFreqHoA4TimeToTrig","InterFreqLoadBasedHoA4ThdRsrp","InterFreqLoadBasedHoA4ThdRsrq","FreqPriInterFreqHoA1ThdRsrp","FreqPriInterFreqHoA1ThdRsrq","InterFreqHoA3Offset","A3InterFreqHoA1ThdRsrp","A3InterFreqHoA2ThdRsrp","FreqPriInterFreqHoA2ThdRsrp","FreqPriInterFreqHoA2ThdRsrq","InterFreqMlbA1A2ThdRsrp","InterFreqHoA5Thd1Rsrp","InterFreqHoA5Thd1Rsrq","SrvReqHoA4ThdRsrp","SrvReqHoA4ThdRsrq","MlbInterFreqHoA5Thd1Rsrp","MlbInterFreqHoA5Thd1Rsrq","UlBadQualHoA4Offset","A3InterFreqHoA1ThdRsrq","A3InterFreqHoA2ThdRsrq","UlHeavyTrafficMlbA4ThdRsrp","UlHeavyTrafficMlbA4ThdRsrq","InterFreqHoA1ThdRsrpCE","InterFreqHoA2ThdRsrpCE","MmLoadSteeringA4ThldRsrp","InterFreqHoA4ThldRsrpForCe","A3InterFreqHoA2ThldRsrpCeA","A3InterFreqHoA2ThldRsrqCeA","InterFreqHoA2ThldRsrqCeA","InterFreqHoA4ThldRsrqCeA","InterFreqHoA3TimeToTrig","InterFreqServHoA2ThldRsrp","InterFreqServHoA2ThldRsrq","InterFreqHoA3RsrqOffset","InterFreqA3HoHyst","A3InterFreqHoA1A2TrigQuan","A4A5IfHoA1A2TrigQuan","InterFreqHoA3RptQuan","InterFreqHoA4A5RptQuan"],"InterRatHoNrParamGrp":["LocalCellId","NrHoParamGroupId","NrB1B2Hysteresis","NrB1B2TimeToTrigger","CovBasedNrB1RsrpThld","ServBasedNrB1RsrpThld","NsaDcSaNrHoNoGapB1Ttt","ServBasedNrB1RsrqThld","CovBasedNrB1RsrqThld","FastReturnB1TimeToTrigger"],"InterRatHoCdmaHrpdGroup":["LocalCellId","InterRatHoCdmaHrpdGroupId","InterRatHoCdmaB1Hyst","InterRatHoCdmaB1ThdPs","InterRatHoCdmaB1TimeToTrig","Cdma2000HrpdB2Thd1Rsrp","Cdma2000HrpdB2Thd1Rsrq","Cdma2000HrpdNonB2ThdRsrp","Cdma2000HrpdNonB2ThdRsrq"],"CellQciPara":["LocalCellId","Qci","InterFreqHoGroupId","InterRatHoCdmaHrpdGroupId","InterRatHoCommGroupId","InterRatHoGeranGroupId","InterRatHoUtranGroupId","IntraFreqHoGroupId","DrxParaGroupId","SriPeriod","RlfTimerConstCfgInd","TrafficRelDelay","QciPriorityForHo","MlbQciGroupId","PreallocationParaGroupId","QciPriorityForDrx","QciAlgoSwitch","QciEutranFreqRelationId","QciUtranFreqRelationId","QciGeranFreqRelationId","EmtcModeADrxParaGroupId","EmtcModeBDrxParaGroupId","ServiceFlag","DlAmbrLimitFactor","QciAmbrLimitFlag","UlAmbrLimitFactor","CongestionThreshold","HandoverAdmissionThreshold","InitDlTargetIbler","SinrAdjustTargetIbler","EmtcSriPeriod","MaxQueueDuration","UsUeControlRate","QciPdcchSinrOffset","DecreaseInNackCqiAdj","CeuUlPathLossThld","NrHoParamGroupId","QciSinrThldForTrigTtibB","LowLatencyFlag","NsaDcDefaultBearerMode","LowDelayCeuPreallocOptThld","LowDelayUeSrSchMinDataVol","NsaDcGeranHoGroupId","NsaDcInterFreqHoGroupId","NsaDcInterRatHoCommGroupId","NsaDcIntraFreqHoGroupId","NsaDcUtranHoGroupId","NsaDcOptSwitch","NsaDcDrxParaGroupId","UlHarqMaxTxNum","EmtcModeACl0DrxParaGroupId","EmtcModeBCl2DrxParaGroupId","NsaDcQciParamGroupId","MaximumNumberOfCarriers","ServReselTrgDlEarfcn","RatFreqPriorityGroupId","NsaDcRatFreqPriorityGrpId","NrScgFreqPriorityGroupId"],"ServiceIrHoCfgGroup":["CnOperatorId","ServiceIrHoCfgGroupId","InterRatHoState","ServiceIrMeasMode"],"ServiceIfHoCfgGroup":["CnOperatorId","ServiceIfHoCfgGroupId","InterFreqHoState","A4RptWaitingTimer","A4TimeToTriger"],"CnOperatorQciPara":["CnOperatorId","Qci","ServiceIrHoCfgGroupId","ServiceIfHoCfgGroupId","ServiceHoBearerPolicy","LocalQciArp","InterRatA2RsrpThldOffset","InterFreqA2RsrpThldOffset","UlschPriorityWeightFactor","DlschPriorityWeightFactor","QciAlgoSwitch","ServiceHoNrPolicyGroupId","NrA2RsrpThldOffset","NrA1RsrpThldOffset","UDTNO"],"InterRatPolicyCfgGroup":["InterRatPolicyCfgGroupId","UtranHoCfg","GeranGsmHoCfg","GeranGprsEdgeHoCfg","CdmaHrpdHoCfg","NoHoFlag","NrHoCfg"],"QciPara":["Qci","PreAllocationWeight","InterRatPolicyCfgGroupId","PrioritisedBitRate","LogicalChannelPriority","RlcPdcpParaGroupId","FlowCtrlType","UeInactiveTimerForQci","UlSynTimerForQci","UeInactivityTimerDynDrxQci","UeInactiveTimerPri","EmtcModeARlcParaGroupId","EmtcModeBRlcParaGroupId","NbRlcPdcpParaGroupId","CiotUeInactiveTimer","RlcModeReconfigSwitch","QciSpecificBestEffortGbr","NbCe0RlcPdcpParaGroupId","NbCe1RlcPdcpParaGroupId","PdcpSnSizeReconfigSwitch","UlMinGbrForModeA","DlMinGbrForModeA","UlMinGbrForModeB","DlMinGbrForModeB","UlForwardPacketWaitTimer","NbUeMobility","NbUeRaiActivationFlag","DrxParaGroupId","ShortTtiRlcParamGroupId","NsaDcRlcPdcpParamGroupId","PdcpDiscardTimerReconfigSw","Eutra5gcRlcPdcpParamGrpId","OLDscpTransparentTransSw","NbSchPriWeightingFactor","EmtcModeACl0RlcParaGroupId","EmtcModeBCl2RlcParaGroupId","AggregationAttribute","MultiCarrCfgGroupId","CbtcPacketDelayBudget","CbtcRlcPdcpParaGroupId","LocalUpIpPolicy","L4SFlag","EmtcUeRaiActivationFlag"],"UsUeSpidConfig":["UsUeSpid"],"S1":["S1Id","CnOperatorId","EpGroupCfgFlag","CpEpGroupId","UpEpGroupId","MmeRelease","UserLabel","Priority","CnOpSharingGroupId","MdtEnable"],"X2":["X2Id","CnOperatorId","EpGroupCfgFlag","CpEpGroupId","UpEpGroupId","TargetENodeBRelease","UserLabel","CnOpSharingGroupId"],"CellMimoParaCfg":["LocalCellId","MimoAdaptiveSwitch","FixedMimoMode","InitialMimoType","MimoSwitch","MuPairingGainThldForTm9","MuPairingMcsThldForTm9","PrbRatioThldForTm9SuMimo","MuMimoMaxPairLayer","MuMimoWeightAdjStrategy","McsIndexThldForAdaptTm9","PairingProbThldForAdaptTm9","HighOrderMimoPairingStrat","RanSharingSchOptSwitch","MuMimoPairingStrategy","HighOrderMuPairingMcsThld","DlTurboPilotCompatIdentTime","DlTurboPilotCompatUeA3Ofs","MimoTmAdaptSpctEffHyst","MimoTmAdaptDecisionPeriod","MimoTmAdaptRank1RateThld","Tm4SmartBfCellSpctEffThld","Tm4SmartBfTransTimeThld","TurboPilotPowerOffset","AdaptiveLayeringSwitch","SrsMeasFilteringThld"],"CnOpUserAttribute":["CnOperatorId","Arp","UserPriority"],"CellPreallocGroup":["LocalCellId","PreallocationParaGroupId","PreallocationSwitch","SmartPreallocationSwitch","PreallocationMinPeriod","PreallocationSize","SmartPreallocationDuration"],"ANRMeasureParam":["A3TimeToTrigForANR","A3HystForANR","A3OffsetForANR","A4TimeToTrigForANR","A4HystForANR","A4ThdRsrpForANR"],"CellBfMimoParaCfg":["LocalCellId","BfMimoAdaptiveSwitch","BfMimoAdapWithoutTm2","BfSingleToDualThdOffset","TM3Rank2ToDualBfThdOffset","AsUeDualBfToTM3Rank2Offset","AsUeTM3Rank2ToDualBfOffset","AsUeBfSingleToDualOffset","DualBfToTM3Rank2Offset","OffsetOfInStat","OffsetOfOutStat","AntBasedBfMimoAlgoSelect","Tm3DirectToDualBfSwitch","SccBfMimoAdaptiveSwitch","HighLowSpeedUeThdOffset","TmAccelerationSwitch","BfMimoAdapWithTm4Switch","Tm3AndTm9ThdOffset","BfTo2LayerMubfThdOffset","BfTo4LayerMubfThdOffset","Tm3Rank2ToTm9Rank4Offset","Tm9Rank4ToTm3Rank2Offset","HoBfThdAdjSwitch","VolteMimoAdaptiveSwitch","CaSccAddThldOffset","CaSccDelThldOffset","BfMimoAlgoOptSwitch","InitialBfMimoType","MultiLayerPairIsoThd","UeAccessTMMode","Tm3ToTm9SwtgSEffOfs256qam","Tm9ToTm3SwtgSEffOfs256qam","HeavyLoadAvgUeCountThld","HeavyLoadDlPrbUsageThld","HeavyLoadTargetTransMode","HeavyLoadTransModeEvalPrd","WttxUeTm3ToTm9Rank4Ofs","Tm9Dl4LayerMimoEnhSw","Ue4ROr8RBfMimoAdaptOptSw","BfMimoThldAdaptPeriod","CaTm9Rank8HighSpctEffThld","CaTm9Rank8LowSpctEffThld"],"CellMlbHo":["LocalCellId","IdleUeSelFreqStrategy","MlbHoInProtectMode","MlbHoInProtectTimer","InterFreqMlbHoInA1ThdRsrp","InterFreqMlbHoInA1ThdRsrq","InterFreqMlbHoInA2ThdRsrp","InterFreqMlbHoInA2ThdRsrq","InterRatMlbStrategy","MlbMatchOtherFeatureMode"],"ServiceIfDlEarfcnGrp":["CnOperatorId","ServiceIfHoCfgGroupId","DlEarfcnIndex","DlEarfcn","ServiceHoFreqPriority"],"EUEPCSec":["CiphAlgo","IntAlgo"],"CellUeMeasControlCfg":["LocalCellId","MaxNonIntraMeasObjNum","MaxEutranFddMeasFreqNum","MaxEutranTddMeasFreqNum","MaxUtranFddMeasFreqNum","MaxUtranTddMeasFreqNum","MaxGeranMeasFreqNum","MaxUeTddMeasFreqNum","MaxPrdcInterFMeasFreqNum","InterFreqPeriodicMrCtrlSw","MaxNrMeasFreqNum","MeasOptAlgoSwitch","NsaDcMaxInterFMeasObjNum","NsaMaxLteInterFMeasObjNum"],"CellUciOnPuschPara":["LocalCellId","DeltaOffsetCqiIndex","DeltaOffsetRiIndex","DeltaOffsetAckIndex","DeltaOffsetAckIndexForTtiB"],"CnOpUserQciPara":["CnOperatorId","Qci","UserPriority","DlschPriorityWeightFactor","UlschPriorityWeightFactor"],"UeSpecDrxParaGroup":["LocalCellId","DrxParaGroupIndex","DrxParaGroupStat","OnDurationTimer","DrxInactivityTimer","DrxReTxTimer","LongDrxCycle","SupportShortDrx","ShortDrxCycle","DrxShortCycleTimer"],"eNodeBUSParaCfg":["UsStrategy","UsUeInactiveTimer","IPDetectInterval","UsUeDlPriorityFactor","UsLPktUlschPriFactor","UsSPktUlschPriFactor","UsUESTMSIKeepAliveTimer","BigPackageIdentify","UlDlUsUserDetectPeriod","UsNbUeStatusResponseTimer","NbUsUeSchPriWeightFactor","UsUeExitDetectionTimes","IpBasedUsIdentStartTime","IpBasedUsIdentValidPeriod","NsaDcUsUeSplitStrategy","NsaDcUsUeCarrSelAlgoSw"],"SrbCfg":["SrbRlcParaAdaptSwitch","SrbPollTimerAdjustStep","SrbPollTimerPreset","SrbPollTimerAdjUserNumThd","RrcConnRelMaxRetxThd","SrbPollTimerMaxAdjustValue","HOCmdRRCRlsMsgRetxAdpSw"],"SrbRlcPdcpCfg":["SrbId","UeMaxRetxThreshold","ENodeBMaxRetxThreshold","UePollByte","ENodeBPollByte","UePollPdu","ENodeBPollPdu","UePollRetransmitTimer","ENodeBPollRetransmitTimer","UeStatusProhibitTimer","ENodeBStatusProhibitTimer","UeAmReorderingTimer","ENodeBAmReorderingTimer","NbENodeBPollRetransTimer","NbUePollRetransTimer","NbEnodebMaxRetxThreshold","NbUeMaxRetxThreshold","VolteEnodebMaxRetxThld"],"IopsCfg":["IopsSwitch","EnterIopsThd","ExitIopsThd"],"CellCqiAdaptiveCfg":["LocalCellId","CqiPeriodAdaptive","SimulAckNackAndCqiSwitch","HoAperiodicCqiCfgSwitch","MinCqiPeriod","SccCqiRptEnhancedSwitch","CellCqiAlgoSwitch"],"CellSrsAdaptiveCfg":["LocalCellId","SrsPeriodAdaptive"],"UserQciPriority":["Qci","GoldUlSchPriorityFactor","GoldDlSchPriorityFactor","SilverUlSchPriorityFactor","SilverDlSchPriorityFactor","BronzeUlSchPriorityFactor","BronzeDlSchPriorityFactor","IronUlSchPriorityFactor","IronDlSchPriorityFactor"],"UserPriority":["ArpSchSwitch","Arp1Priority","Arp2Priority","Arp3Priority","Arp4Priority","Arp5Priority","Arp6Priority","Arp7Priority","Arp8Priority","Arp9Priority","Arp10Priority","Arp11Priority","Arp12Priority","Arp13Priority","Arp14Priority","Arp15Priority"],"MBMSPara":["SyncPeriod","MbmsCtrlSwitch","M2DisconnProtectTime"],"CellMcPara":["LocalCellId","A3Offset","Hysteresis","TimetoTrigger","MaxReportCells","ReportAmount","ReportInterval","ReportQuantity","TriggerQuantity","A6Offset","IntraFreqMaxReportCells","IntraFreqTriggerQuantity","IntraFreqReportQuantity","InterFreqMaxReportCells","InterFreqTriggerQuantity","InterFreqReportQuantity","A3MCAdaptiveSwitch","AoaDetectThd","EcidReportAmount","EcidReportInterval"],"MmeCapInfo":["MmeCapCfgId","S1CfgType","S1Id","NbCiotEpsOptCap","NbLteSupportCap","MmeSupportEmtcDedEpcCap","MmeNsaDcCapability"],"NsaDcMgmtConfig":["LocalCellId","NsaDcAlgoSwitch","NsaDcUeMcgUlAmbrRatio","ScgAdditionBufferDelayThld","ScgAdditionBufferLenThld","ScgAdditionInterval","NrDataVolumeRptCfg","NsaDcUeMcgUlMaximumPower","NsaDcUeScgUlMaximumPower","NsaTdmPcTrigSinrThld","UpperLayerIndicationSwitch","NsaDcLteScellActBfrDelThld","NsaDcLteScellActBfrLenThld","NsaDcPccAnchoringPolicy","VolteUeScgMgmtStrategy","UlQualityThldForScgRelease","VoltePlrThldForScgRelease","NsaDcUePreUserCntThld","HarmonicIntrfAvoidRange","UserNumberHighLoadThld","ImdIntrfFreqAvoidanceType","NsaDcUeLteFunActivationSw","NsaDcPccAnchorA1RsrpThld","NsaDcLteScellConfigIntvl","NsaDcLteScellMeasDuration","PdcpSnOffsetSwitch","IdleModeNsaPccAnchorPolicy","NsaDcFastRetransTrigThld","MeasGapSharingScheme","NsaDcUlPathToLteRateCoeff","NsaDcUlPathToNrRateCoeff","NsaDcAlgoExtSwitch","NsaDcScgAdditionPolicy","ScgAddPenaltyPeriodCount","NsaDcDlSplitLteInitRate","NsaDcDlSplitNrInitRate","DlDataSplitDelayThld","NsaDcDlSplitRlcRate","ExceptionTimesThld","FirstAckRlcPduDelayThld","PerceivedRateThld","ShortPrdNoTfcScgAddIntvl","SaToNsaPccActiveUeNumThld","SaToNsaPccUlIntrfThld","SaToNsaPccUlPrbUsageThld","ScgAddPenaltyDuration","NsaUlCaA2RsrpThld","NsaUlCaA1RsrpThld","NsaLteSCellDeactBfrLenThld","NsaLteSCellDeactThptThld","NsaUlBfrLenThld","PcellA1RsrpThld","PcellA2RsrpThld","ScgRelFreqMeasPunishTimer","DlPrbThldForNsaPccAnchor","NsaDcAlgoEnhSwitch","NrUeOffloadSwitch","NrUeOffloadShortPeriod"],"CellUlIcAlgo":["LocalCellId","UlIcA3Offset","SrsIcSwitch"],"CePucchCfg":["LocalCellId","CoverageLevel","PucchRepNum","EmtcSriPeriodAdaptSw","FullDuplexVoltePucchRepNum","HalfDuplexVoltePucchRepNum"],"CSFallBackBlindHoCfg":["CnOperatorId","InterRatHighestPri","InterRatSecondPri","InterRatLowestPri","UtranLcsCap","GeranLcsCap","CdmaLcsCap","IdleCsfbHighestPri","IdleCsfbSecondPri","IdleCsfbLowestPri"],"MmeFeatureCfg":["S1InterfaceId","MdtEnable","CtrlMode"],"TceIpMapping":["TceId","IPMode","TceIpV4Addr"],"DistBasedHO":["LocalCellId","DistBasedMeasObjType","DistBasedHOThd"],"ServiceIdentifyPara":["HeartbeatPacketLengthThld","HeartbeatPacketNumberThld","MassFlowBigPacketRateThld","MassFlowDuration","MassFlowPacketNumberThld","LargePktDecThldInitValue","UserServFeaExtTimeWindow","SpeedTurboParaGroupId","SpeedTurboDlIpPktSize","SpeedTurboIpPktNumThld","SpeedTurboIpPktSizeOffset","SpeedTurboTimeWindow","SpeedTurboUlIpPktSize","PktSizeDiffThld","SpeedTurboDetectIntvl","SpeedTurboIpPktNumHighThld","SpeedTurboKeepAliveTimer","AccelerationServiceAlgoSw"],"CellSel":["LocalCellId","QRxLevMin","QRxLevMinOffset","QQualMin","QQualMinOffsetCfgInd","QRxLevMinCE","QQualMinCE","QQualMinForCeModeB","QRxLevMinForCeModeB","PwrOffsetForSelectionToNb"],"CellResel":["LocalCellId","Qhyst","SpeedDepReselCfgInd","TEvaluation","THystNormal","NCellChangeMedium","NCellChangeHigh","QHystSfMedium","QHystSfHigh","SNonIntraSearchCfgInd","SNonIntraSearch","ThrshServLow","CellReselPriority","QRxLevMin","PMaxCfgInd","SIntraSearchCfgInd","SIntraSearch","MeasBandWidthCfgInd","TReselEutran","SpeedStateSfCfgInd","TReselEutranSfMedium","TReselEutranSfHigh","NeighCellConfig","PresenceAntennaPort1","SIntraSearchQ","SNonIntraSearchQ","ThrshServLowQCfgInd","QQualMinCfgInd","QQualMin","TReselForNb","TReselInterFreqForNb","TReselEutranCE","EmtcCellReselPriority","PwrOffsetForReselToIntraNb","QQualMinForCeModeA","QQualMinForCeModeB","QRxLevMinForCeModeA","QRxLevMinForCeModeB","NbReselRelaxedMonMeasThld","SMeasIntraForNbConn","SMeasInterForNbConn","NbConnModeRelaxMonitorThld","EmtcReselRelaxMonMeasThld"],"CellAcBar":["LocalCellId","AcBarringInfoCfgInd","VoLTEPreferCfgInd"],"UeTimerConst":["LocalCellId","T300","T301","T310","T311","N311","N310","T325","N313","N314","T307","T313","T300ForNb","T310ForNb","T301ForNb","T311ForNb","T300CE","T301CE","T310CE","T311CE","T322ForNb","T300ForNbEdt"],"CellAccess":["LocalCellId","CellBarred","IntraFreqResel","BroadcastMode","RoundPeriod","RoundActionTime","ReptSyncAvoidInd","ReptSyncAvoidTime"],"CellUlpcComm":["LocalCellId","PassLossCoeff","P0NominalPUCCH","P0NominalPUSCH","DeltaFPUCCHFormat1","DeltaFPUCCHFormat1b","DeltaFPUCCHFormat2","DeltaFPUCCHFormat2a","DeltaFPUCCHFormat2b","DeltaPreambleMsg3","DeltaMsg2","DeltaFPUCCHFormat1bcs","DeltaFPUCCHFormat3"],"BcchCfg":["LocalCellId","ModifyPeriodCoeff","ModifyPeriodCoeffForNb"],"CellOp":["LocalCellId","TrackingAreaId","CellReservedForOp","OpUlRbUsedRatio","OpDlRbUsedRatio","MMECfgNum","OpUeNumRatio","OpPttUlRbHighThd","OpPttUlRbLowThd","OpPttDlRbHighThd","OpPttDlRbLowThd","OpNonGbrResourceRatio","OperatorPlmnRoundPeriod","OpResourceGroupIndex","RatFreqPriorityGroupId","UlAmrcMode","RbSharingRatioWithOtherOp","OpLevelMlbThldAdjValue","NsaDcRatFreqPriorityGrpId","OpMaxAvailableRbRatio","NsaDcB1RsrpThldOffset","OperatorFunSwitch"],"CellReselUtran":["LocalCellId","TReselUtran","SpeedStateSfCfgInd"],"EuCellAlmCfg":["LocalCellId","RxNoisePwrThd","RxChannelNoiseDetectMode"],"TimeAlignmentTimer":["LocalCellId","TimeAlignmentTimer","TimingAdvCmdOptSwitch","TimingMeasMode","TACmdSendPeriod","TimingResOptSwitch","PucchTimeOffsetCompVal","HighSpeedTaCmdSendPeriod","TaEnhance","TaMeasOptSwitch","TaAdjMaxStep"],"CellSiMap":["LocalCellId","SiMapSwitch","Sib2Period","Sib3Period","Sib4Period","Sib5Period","Sib6Period","Sib7Period","Sib8Period","Sib10Period","Sib11Period","EtwsPnDuration","EtwsSnOverlapPolicy","EtwsPnOverlapPolicy","Sib12Period","SiTransEcr","Sib13Period","Sib15Period","Sib16Period","SibTransCtrlSwitch","SiSwitch","SiSchResRatio","SibUpdOptSwitch","Sib14Period","NbSib1RepetitionNum","NbSib2Period","NbSib3Period","NbSib4Period","NbSib5Period","NbSib14Period","NbSib16Period","SidelinkV2xSib21Period","MibRepetitionCtrlOptSwitch","NbSib22Period","Sib24Period","HighPrecisionTimeServingSw","Sib25Period","NbSib14HoldingTime","Sib32Period","DediNetworkSib20Period"],"CellCsiRsParaCfg":["LocalCellId","CsiRsSwitch","CsiRsPeriod","CsiRsConfigUserNumTh","CsiRsUnconfigUserNumTh","CsiRsConfigUserRatioTh","CsiRsUnconfigUserRatioTh","CsiRsSetJudgeHysTimer","CsiRsSetJudgeTimer","CsiRsPortNum","CsiRsAdaptBeamCount"],"CellRfShutdown":["LocalCellId","RfShutdownSwitch","StartTime","StopTime","RsPwrAdjOffset","DlPrbThd","UlPrbThd","DlPrbOffset","UlPrbOffset","UENumThd","RfShutdownJudgingPolicy","RfChnShutdownPwrCheckSw","MultiRatJointChnShutdownSw","PenaltyDuration","RfShutdownAlgoSwitch","TimePolicyId","RfShutdownEvalMode"],"CellShutdown":["LocalCellId","CellShutdownSwitch","StartTime","StopTime","DlPrbThd","DlPrbOffset","UlPrbThd","UlPrbOffset","ForceShutdownUENumThd","PunishTime","CarrierDynShutdownPrbOfs","CarrierShutdownEnhancedSw","CarrDynShutdnCrsMutingNum","InterBbuCarrierShutdownSw","UENumThd","CarrShutdownTrigJudgePrd","CarrShutdownExitJudgePrd","TimePolicyId","CarrDynShutdnMinDuration"],"CellLowPower":["LocalCellId","LowPwrSwitch","CellUsedPwrReduceTimeLen","RsPwrReduceTimeLen","RfShutDownTimeLen","CellUsedPwrRatio","RsPwrAdjOffset","EnterTimeLen","BakPwrSavPolicy"],"InterRatCellShutdown":["LocalCellId","ForceShutdownSwitch","StartTime","StopTime","BearNumThd","DlPrbThd","UlPrbThd","ShutDownType"],"CellDss":["LocalCellId","HighFreqShareRbNum","LowFreqShareRbNum","ReMuteSwitch","UlInterfRestrictionMode","A3Offset","A6Offset","NearAreaSinrThd","MiddleAreaSinrThd","FarAreaSinrThd","SpecShrPfmOptSwitch","SinrThdWithoutGsmInterf","GsmInterfINThd","NearPtUserRsrpThd"],"eNodeBAutoPowerOff":["AutoPowerOffSwitch"],"eUCellSectorEqm":["LocalCellId","SectorEqmId","ReferenceSignalPwr","BaseBandEqmId","ReferenceSignalPwrMargin","SectorCpriCompression","AutoCfgFlag","WeightNO","VisualCellId","SectorEqmCombineGrpId","CellBeamMode","AggregationAttribute","PoleSiteAzimuthOffset","TxPowerOffsetAnt0","TxPowerOffsetAnt1","TxPowerOffsetAnt2","TxPowerOffsetAnt3","Tilt"],"PccFreqCfg":["PccDlEarfcn","PreferredPccPriority","PccA4RsrpThd","PccA4RsrqThd","NsaPccAnchoringPriority","NsaDcPccA4RsrpThld","NsaDcPccA4RsrqThld"],"CellServiceDiffCfg":["LocalCellId","ServiceDiffSwitch","CellConStatePrbThd","CellOverloadStatePrbThd","CellConStateUeNumThd","CellOverloadStateUeNumThd","QueueServiceWeight0","QueueServiceWeight1","QueueServiceWeight2","QueueServiceWeight3","QueueServiceWeight4","QueueServiceWeight5","QueueServiceWeight6","MaxExtHeaderTransNum","DlLargePacketSchPriFactor","UlLargePacketSchPriFactor","UlLargePacketDataVoThd","JudgeUlLargePacketCntThd","ExitUlLargePacketCntThd"],"eNodeBFlowCtrlPara":["AdaptUnsyncTimerLen","AdaptUnsyncUserNumThd","DynAcBarPolicyMode","CpuLoadThd","McpttMsgCntSwitch","DynAcBarringTrigAllCellSw","NsaFlowCtrlStrategy","CongFlowCtrlSwitch","CaFlowCtrlThld","InterEnbScellFlowCtrlThld"],"NCellSrsMeasPara":["LocalCellId","SrsAutoNCellMeasSwitch","NCellSrsMeasA3Offset","NCellMeasSwitch"],"CspcAlgoPara":["CspcAlgoSwitch","CspcRsrpMeasMode","CspcClusterMode","CspcPowerConfigDelay","CspcScheduleUeSpec","CspcEnableDlPrbRatioThd","TddCspcAlgoSwitch","CspcCapacityFactor"],"CellMlbAutoGroup":["LocalCellId","OverlapIndAddThd","OverlapIndDelThd","StatPeriod","SleepPeriod","AddedMeasCfg","OverlapIndAutoSampleNum","OptMode","MicroOverlapIndAddThd","MicroOverlapIndDelThd"],"HighSpdAdaptionPara":["LocalCellId","UserLowSpeedJudgeNum","DopplerFactor","HighSpeedUserNumThd","HoHisJudgeHighThd","InterfAvoidCellNum","InterfAvoidMode","InterfBasedPowerOff","InterfBasedRbRatio","HighspdVectorUpdatePeriod","HighspdVectorUpdateSwitch","HighSpeedOverlapBandInd","HighSpeedCellSleepMode","HighSpeedOptSwitch","LowSpeedUeJudgeCampDurThld"],"IRATNCellClassMgt":["RatType","StatPeriodForNcellClass","NCellMeasNumThd"],"VQMAlgo":["ULDelayJitter","VqiGoodThd","VqiPoorThd","VqiBadThd","AmrWbRadioLowQualRelThd","AmrNbRadioLowQualRelThd","AmrSilentPeriodNum","AmrLowQualRelPeriodNum","VqiExcellentThd","AmrNbSilentThd","AmrWbRcvLowQualRelThd","AmrNbRcvLowQualRelThd","AmrWbSilentThd","VQMAlgoPeriod","VoiceCallSetupDelayThld"],"PUSCHCfg":["LocalCellId","Nsb","HoppingMode","HoppingOffset","GroupHoppingEnabled","GroupAssignPUSCH","SeqHoppingEnabled","CyclicShift","Qam64Enabled","R12Qam64Enabled","Ul256QamAlgoSwitch","Ul256QamMcsTblAdpPeriod","Ul256QamMcsTblCfgStrategy","PuschAlgoSwitch","EstdPowerReductValue256Qam"],"PUCCHCfg":["LocalCellId","DeltaShift","NaSriChNum","CqiRbNum","PucchExtendedRBNum","Format1ChAllocMode","SriPeriodAdaptive","Format2ChAllocMode","PucchAllocPolicy","Format3RbNum","Max2CCAckChNum","FixedSriPeriod","Format1CodeChnExpThld","F1bcsAllocFailRateThld","F1bcsChUsageThld","F3AllocFailRateThld","F3ChUsageThld"],"PCCHCfg":["LocalCellId","DefaultPagingCycle","Nb","PagingSentNum","MaxPagingRecordsNum","PagingStrategy","EnhPagingCR","EnhPagingSwitch","DefaultPagingCycleForNb","NbForNbIoT","PagingTimeoutDiscardTimer","NbDefaultPagingCovLevel","DefaultPagingCycleForEmtc","MaxPagingQueueBufferLength","UeSpecificMinDrxCycleForNb","EmtcPagingTimoutDiscardTmr","VoicePagingSendNum","VoicePagingPriority"],"PDSCHCfg":["LocalCellId","ReferenceSignalPwr","Pb","ReferenceSignalPwrMargin","TxPowerOffsetAnt0","TxPowerOffsetAnt1","TxPowerOffsetAnt2","TxPowerOffsetAnt3","TxChnPowerCfgSw","CellPowerLimit","EmfPowerLimitSwitch","CrsPowerBoostingAmplitude","LogicalPortSwapSwitch","PdschPowerBoostingSwitch","CrsPwrReductionAmount"],"PHICHCfg":["LocalCellId","PhichDuration","PhichResource"],"SRSCfg":["LocalCellId","SrsSubframeCfg","AnSrsSimuTrans","SrsCfgInd","TddSrsCfgMode","FddSrsCfgMode","SrsAlgoOptSwitch","SrsCfgPolicySwitch","RsvResSrsPeriod1","RsvResSrsPeriod2","BoundaryBeamAdjUeNumThld","SrsResOptSwitch","SrsInterfAvoidOptSwitch","SrsResExpansionSwitch","StartSrsMeaUeNumThld","ExitSrsMeaUeNumOffset"],"CellChPwrCfg":["LocalCellId","PcfichPwr","PbchPwr","SchPwr","DbchPwr","PchPwr","RaRspPwr","PrsPwr","AntOutputPwr","PmchPwrOffset","HoRarPwrEnhancedSwitch","TcchPwrOffset","TtchPwrOffset","TpcchPwrOffset","OutputPowerRate","PdcchPowerIncreaseOffset","PwrCheckSwitch","PwrAssistanceSwitch"],"RACHCfg":["LocalCellId","PrachStartTimeCfgInd","PwrRampingStepCE1","PreambInitRcvTargetPwrCE1","PwrRampingStep","PreambInitRcvTargetPwr","MessageSizeGroupA","PrachFreqOffset","PrachConfigIndexCfgInd","PreambleTransMax","ContentionResolutionTimer","MaxHarqMsg3Tx","RandomPreambleRatio","RaPreambleGrpARatio","PrachFreqOffsetStrategy","NbCyclicPrefixLength","NbRsrpFirstThreshold","NbRsrpSecondThreshold","UeRaInfoReportRatioThd","VolteHoRamPreamblePwrOfs","EmtcPrachPeriod","NbPathLossCoeff","NbSrP0","PrachConfigPattern"],"UlCsAlgoPara":["LocalCellId","UlCoPcInThd","UlCoPcRbkRsrpThd","UlCoPcUserNumThd","UlCoResAllocBandMode","UlCoResAllocRbLoadThld","UlCsA3Offset","UlCsSw","UlCraInThld","UlCraUserNumThld","UlCraSupportMocnSwitch"],"CellBtruncAlgoPara":["LocalCellId","GroupSubframeStartPos","GroupSubframeLength","PsTtchGroupPA","PsGroupMcs","TpcchCodeRate","SpsActRetranInterval","SpsActRetranMaxCnt","TcchCodeRate","VoiceTtchMcs","VoiceTtchLowMcs","VoiceMcsAdaptAdjSw","VoiceMcsAdjThldFac","GroupPtpServDivisionPeriod","SpsActRetranLCycMulOfSCyc","SpsActRetranSCycCnt","GroupSpDciPwrOffset","GroupSpecificCceAggLvl","TcchSchDelayTimer","TtchSchDelayTimer","LoadBasedMcsAdjSw","TtchMcsForHVoiceServLoad","TtchMcsForLVoiceServLoad","TtchMcsForMVoiceServLoad","HighLoadThldForMcsAdj","LowLoadThldForMcsAdj","BtruncSwitch","GroupGapStartPos","GroupGapPatternType","BtruncAlgoSwitch","BtruncSibBrdcstEnhUpdPrd","GroupJoinDelay","GroupSubframeSatiRateThld"],"CellTpcchPagingAlgo":["LocalCellId","TpcchPagingQueuePriSw","TpcchShortCycPagingCnt","TpcchLongCycMulOfShortCyc","TpcchPtpShortCycPagingCnt","TpcchLongCycleAdjSwitch","TpcchLongCycMinMulShortCyc","TpcchLongCycMaxMulShortCyc","TpcchCloseShtCycPagingCnt"],"ServiceDiffSetting":["QueueWeight0","QueueWeight1","QueueWeight2","QueueWeight3","QueueWeight4","QueueWeight5","QueueWeight6","QueueWeight7","EnhScellBlindConfigUeType","SchGuaranteeFstMovingUeNum"],"CellUlMimoParaCfg":["LocalCellId","UlSuMimoRankPara"],"EuCoSchDLCoMPCfg":["CordInfoEffDelay","InterEnbDlCompSwitch","EuCoSchUeSpec"],"TPcch":["LocalCellId","TpcchPagingCycle","TpcchPagingStartFrame","TpcchPagingStartSubframe"],"NCellPlmnList":["Mcc","Mnc","RatType","PlmnListType","gNBIdLength"],"CellPdcchAlgo":["LocalCellId","PdcchPowerBoostUpperLimit","ComSigCongregLv","CceRatioAdjSwitch","SfnPdcchDcsThd","InitPdcchSymNum","VirtualLoadPro","PdcchInitialCceAdjustValue","PdcchSymNumSwitch","CceUseRatio","PdcchAggLvlCLAdjustSwitch","DPDVirtualLoadSwitch","DPDVirtualLoadType","AggLvlSelStrageForDualCW","PdcchCapacityImproveSwitch","PdcchMaxCodeRate","ULDLPdcchSymNum","PDCCHAggLvlAdaptStrage","HysForCfiBasedPreSch","SfnPdcchSdmaThd","UlPdcchAllocImproveSwitch","CceMaxInitialRatio","PdcchPowerEnhancedSwitch","PdcchBlerTarget","HLNetAccSigAggLvlSelEnhSw","EpdcchAlgoSwitch","CceThdtoEnableEpdcch","RbThdtoEnableEpdcch","CceThdtoDisableEpdcch","EcceThdtoDisableEpdcch","RbThdtoDisableEpdcch","HLNetAccSigAttempt","EpdcchSfCfg","UlDlEcceInitialRatioAdjSw","CapacityBfOpt","CCEThdEnableFlowCtrl","CCEThdDisableFlowCtrl","PDCCHPwrUpperLimitOptSw","PdcchSparePowerAllocStrage","VoltePdcchSinrOffset","PdcchDlAggLvlSlcEhnSwitch","PdcchOutLoopAdjBaseStep","PdcchOutLoopAdjLowerLimit","PdcchAdjAlgoSwitch","SplitBeamPdcchSdmaThd","NackDtxRatioThd","SplitBeamPdcchSdmaSw","PdcchPwrCtrlUserNumThd","PdcchBfGainOffset","VoltePdcchOptSwitch","CfiAdjCceThld","VoicePdcchOtLpAdjLowerLmt","PdcchOptimizationSwitch","SplitBeamPdcchSdmaThldOfs","PdcchSdmaWeightType","PdcchPowerCheckSwitch","HarqAckFdbkModeOptThld","CceInitialRatioOptTrigThld","EnhCfiAdaptOptTrigThld","PdcchOuterLoopAdjLowerLmt","AbnUePdcchOptCceUsageThld","AbnUePdcchOptCqiThld","UlCceAllocOptThld","UeMaxAggLevel"],"AsParaGroup":["AsParaGroupID","AsPreallocDuration","AsPreallocMinPeriod","AsPreallocSize","AsSchPriFactor","AsNackCqiAdjValue","AccelerationServiceOptSw","AccServiceUeInactivityTmr","AggregationAttribute","AccServiceUeKeepAliveTimer","GuaranteedUEType","MultiCarrCfgGroupId","DlMinGbr","InterFreqHoGroupId","NsaDcInterFreqHoGroupId","NsaDcRatFreqPriorityGrpId","RatFreqPriorityGroupId","UlMinGbr","NsaDcIntraFreqHoGroupId","IntraFreqHoGroupId","DlGuaranteedRate"],"UlInterfSuppressCfg":["LocalCellId","UlInterfsuppressionThd","P0UePuschOffset","RASignalMCSOffset","P0UePucchOffset","DeltaMSG2Offset","StrongInfUserThdRatio","ULInfStatisticPeriod","ULInfStatisticPeriodNum","VolteMCSOffset","VoltePucchPcTarSinrOffset","VoltePuschPsdCtrlTarget","RemoteInfULEnhanceSw","PuschEnhDeltaSinrThd","RASignalPcSwitch","UlInterPwrDiffThd","UlIntrfSuppressionValue","ChnCalOptSwitch","RemoteIntrfDlEnhSwitch","InterferenceRbRatioThld","UlSingleSideIntrfImpMitSw","UlHomologousIntrfPctThld","UlIntrfDetectionA3Offset","UlIntrfDetectionTrigThld","UlJointIntrfManagementSw","UlStrongIntrfCorrCoeffThld","UlIntrfPositioningConfig","CellPuschAvailableRbRatio"],"CellDlschAlgo":["LocalCellId","DlschStrategy","FreeUserDlRbUsedRatio","MaxMimoRankPara","CaSchStrategy","NonGbrResourceRatio","IntraPoleRRUIdPeriod","DlEpfCapacityFactor","RBPriMcsSelectRatioThd","DlIcicSchMode","RbgAllocStrategy","IntraPoleRruIdDuration","MidUserMcsThreshold","DlLowLoadSdmaThdOffset","NgbRruIdThld","DlHarqMaxTxNum","NonGbrSchDelayWeight","InterPoleRruIdThld","RBDamageNearPointIblerTh","BreathingPilotAlgoSwitch","HoStaticMcsTimer","DlRankOptimizeSwitch","CaSccDopMeas","DlSpsInterval","RBPriMcsSelectStrategy","DlRankDetectSwitch","MbsfnSfCfg","DataThdInPdcchPdschBal","UeNumThdInPdcchPdschBal","EnbInterfRandMod","TxdDci1aSwitch","DlSchAbnUeThd","RarAndPagingCR","CqiAdjInitialStep","CsiRsSfSchStrSwitch","SfnDlLoadPeriod","FreqSelJudgePeriod","DlEnhancedVoipSchSw","UeAttJudgePeriod","UeAttJudgeRsrpHyst","FDUEEnhAperCQITrigPeriod","SfnDlHighLoadThd","SfnDlLowLoadThd","DlHighLoadSdmaThdOffset","LbtSwitch","EnAperiodicCqiTrigStrategy","DlCaUeCapAllocStrategy","DlCaUserSchSwitch","Dl256QamCqiTblAdpPeriod","Dl256QamCqiTblCfgStrategy","DlSpsMcsDecreaseIblerThd","DlAfcMaxFreq","SrsRsrpFilterCoefForDlAfc","VoiceDlSpsReservedRbRatio","RlcMacJointSchSw","NoSchStopACqiThd","BPUeOdAlignThd","PrbEnableThldVideoResCtrl","UserSpeedDlSchPriWeight","EmimoCellRbRatio","EmimoJointSchThd","EmimoIndependentSchThd","EmimoJointIndepThdOffset","StartRankDetectEffThd","StartRankDetectCntThd","RankDetectSuccessCntThd","RankReverseDetectCntThd","AmbrCtrlTcycle","CaSchWeight","PosNegFoRatioThd","UserFoThdForDlAfc","ZoneUserNumRatioThd","IblerPdcchSinrOffset","CrsFullBwPostODTtiNum","CrsFullBwPreODTtiNum","CrsFullBwPreSibPagingTtiNum","FSUEAperCQITrigPeriod","FSUESbCQIValidityPeriod","InterfRandPciOffset","PilotOffStrategy","CrsCompensatePeriod","DlFirstHarqTxTbsIncNum","NbDlHarqMaxTxCount","CongestMaxVideoRate","UserEnableThldVideoResCtrl","PilotOffDrxParaGroupId","MccsCqiPeriodThld","MccsPrbRateThld","MultiCarrierCoSchAlgoSw","OverlapRsrpIsolationThd","CbtcDlSchedulingMcsUpLimit","DlEnhMuCellAvgCQIThd","DlEnhMuOnOffTimer","HighIblerTargetTbsIdxThld","LowIblerTargetTbsIdxThld","DlCandPairUeCntThld","PdschMaxCodeRate","SteadyTargetRateRatio","IndependentBeamPmiThld","DlUserDataThld","PilotOffRateIncreaseSw","RankChangeAttemptMcsThld","DlFirstRetransRbRatio","EstimatedDlMuGainThld","CqiOnlyOuterLoopSwitch","IntrfFilterCoeff","Srb1SchEnhancementSwitch","AperiodicCsiReportMaxNum","DlSchPriIncreaseUeProp","McgHighLoadThreshold","EpfEnhancedSchOptSwitch","DlJointAMCAlgoSw","Dl2DFssUserDataVolThld","PdschCodeRateUpperLimit","RbPriMcsSelectMaxDecTbsIdx","EdgeBeamThld","DlMinExpectedBitRate","AdaptPilotOffPrbThld","DataSplitCceUsageHighThld","DataSplitCceUsageLowThld","RbPriMcsReducePwrRbgThld","AvgPktArrivalIntvlThld","PostPoProtectionTtiNum","PrePoProtectionTtiNum","RrcSplitSchDelayThld","EpfSchEnhPrbUsageThld","CrsDynMutingSymbolNum"],"UeCooperationPara":["LocalCellId","MacCeMsgLCID","A2Offset","A3Offset","UEAwarePowerSavingSwitch","UEForbiddenMsgThd","SpecUserCooperationSwitch","DsdsCooperationRptSwitch","DsdsLcid","SpecUserSmartDrxSwitch","VoltePagingPriority","SpecUserPrivateElcid","SpecNbUserMinPagingCycle"],"CellDlpcPdsch":["LocalCellId","CcuPa","CeuPa","CellEdgLoadEvalPrd","NeighCellEdgLoadThd","ExceedNCellEdgLoadThdRatio","BFUserPwrBoostPrd","BFUserAdptPwrA3Offset","BFUserAdptPwrA6Offset","RemainingPwrUseStrategy"],"CellDlpcPdcch":["LocalCellId","DediDciPwrOffset","PagingDciPwrOffset"],"CellDlpcPhich":["LocalCellId","PwrOffset"],"NCellParaCfg":["LocalCellId","RatType","NCellOdDisThd","HoStatThd","HoSuccThd","NcellNumForAnr","CellAnrOptMode","NsaDcScgAddModAttThd","NsaDcScgAddModSuccThd"],"CellUlschAlgo":["LocalCellId","UlschStrategy","AdaptHarqSwitch","SinrAdjustTargetIbler","PreAllocationBandwidthRatio","PreAllocationMinPeriod","PreAllocationSize","UlHoppingType","FreeUserUlRbUsedRatio","UlSrSchDateLen","SpsRelThd","SmartPreAllocationDuration","UlEpfCapacityFactor","UlRbAllocationStrategy","DopMeasLevel","UlHarqMaxTxNum","SmartPreAllocDuraForSparse","UlSpsInterval","SriFalseDetThdSwitch","NoUlSchTtiNumAffterGap","UlDelaySchStrategy","UlSchAbnUeThd","SpecificPktSizeThd","SrMaskSwitch","PuschDtxSchStrategy","UlVoipRlcMaxSegNum","InitUlSinrAdjust","UlSinrAdjustStep","UlSinrFilterCoef","UlEnhencedVoipSchSw","UlInBasedFssSinrThld","UlCamcDlRsrpOffset","StatisticNumThdForTtibTrig","StatisticNumThdForTtibExit","HystToExitTtiBundling","TtiBundlingRlcMaxSegNum","TtiBundlingHarqMaxTxNum","TtiBundlingTriggerStrategy","DopAlgoSwitch","EnhancedVmimoSwitch","UeNumThdInPdcchPuschBal","DataThdInPdcchPuschBal","HeadOverheadForUlSch","PreAllocMinPeriodForSparse","PreallocationSizeForSparse","UlInterfRandomMode","SfnUlLoadPeriod","MaxLayerHOVMIMO","UlCompenSchPeriodinSpurt","UlCompenSchPeriodinSilence","UlTargetIBlerAdaptType","AperiodicCsiUlTxMode","UlVoipRsvRbStart","UlVoipRsvRbNum","UlIBlerAdaptBigTrafficSw","VmimoOptAlgoSwitch","UlIcsA3Offset","VoiceUlSpsReservedRbRatio","UlMcsLowThreshold","UserSpeedUlSchPriWeight","TarRruSelRsrpOffsetThd","SfnUlPairRsrpThd","MaxUlSchRbNum","UlSrSchDataVolAdptOptUpThd","TtiBundlingRetxStrategy","UlVoLTERetransSchStrategy","UlExtVolteSchSw","UlVolteDeltaSinrForNack","NbUlHarqMaxTxCount","PrealloSystemBwCoeff","SmartPrealloDurationCoeff","HighSpeedSdmaIsolationThld","EstimatedTcpAckPacketCount","VmimoPairingStrategy","VMIMOEgdeResRatio","MaxLayerMMVMIMO","UlSrSchDateLenForVoLTE","AmrcDecreasingPeriod","SinrThdForVoLTERateCtrl","RateCtrlCmrProcessStrategy","RateCtrlRspDecisionThld","NbUlSubcarrierSpacingType","PreallocationUserCntThld","HttpGetUlSchByte","MaxPreallocatedHttpGetCnt","VmimoUlPrbThld","VolteCallSetupSchEnhTimer","UlHeavyloadOptSchSwitch","PrachSinrThldForCovEnh","PuschSinrThldForCovEnh","TtiBSinrThldForCovEnh","IntvlOfUlSpsWithSkipping","TbsForUlSpsWithSkipping","HighLoadUlSchOptThld","HighLoadUlSchOptSwitch","SpaDomainPrefVmimoStrtThld","VmimoMLPairingCorrThld","UlPttTtiBRlcMaxSegNum","UlPttRlcMaxSegNum","BundledPttVoicePacketNum","UlMinExpectedBitRate","UlRateGuaranteeResRatio","SplUePreallocDataVolume","SplUePreallocMinInterval","SplUeSmartPreallocDuration","HighPriSrSchDelayThld","LowPriSrSchDelayThld","UlSrsFreqSelSchSinrThld","UlSrsFreqSelSchRbRateThld","AbnormalUeSchCntThld","UlMaxCISchOptPrbUsageThld","UlAssistanceSwitch","TtiBJudgTimesThldForCovEnh","UlSchOptSwitch"],"LicRatio":["UpLicRatio","TrafficSharingType"],"eNBLicenseAlmThd":["OPRD","OTHD","RPRD","RTHD","LicenseCheckCtrlSw"],"eNodeBMlb":["InterFreqIdleMlbInterval","InterFreqIdleMlbStaThd","DlCaLbMaxCCNum","CaUeMinDataVolRatio","InterFreqBeamMlbThld"],"EutranInterNFreq":["LocalCellId","DlEarfcn","UlEarfcnCfgInd","CellReselPriorityCfgInd","CellReselPriority","EutranReselTime","SpeedDependSPCfgInd","MeasBandWidth","QoffsetFreq","ThreshXhigh","ThreshXlow","QRxLevMin","PmaxCfgInd","NeighCellConfig","PresenceAntennaPort1","InterFreqHoEventType","ThreshXhighQ","ThreshXlowQ","QqualMinCfgInd","ConnFreqPriority","MlbTargetInd","FreqPriBasedHoMeasFlag","IdleMlbUEReleaseRatio","MlbFreqPriority","DlFreqOffset","QoffsetFreqConn","MeasFreqPriority","IfHoThdRsrpOffset","IfMlbThdRsrpOffset","MasterBandFlag","InterFreqRanSharingInd","InterFreqHighSpeedFlag","AnrInd","VoipPriority","PsPriority","VolteHoTargetInd","BackoffTargetInd","MlbInterFreqHoEventType","MobilityTargetInd","MlbInterFreqEffiRatio","SnrBasedUeSelectionMode","UlTrafficMlbTargetInd","UlTrafficMlbPriority","MlbInterFreqHoA3Offset","IfSrvHoThdRsrpOffset","IfSrvHoThdRsrqOffset","MlbFreqUlPriority","InterFreqMlbDlPrbOffset","InterFreqMlbUlPrbOffset","NcellNumForAnr","MeasPerformanceDemand","IfBackoffThdRsrpOffset","IfBackoffThdRsrqOffset","VoLTEQualityIfHoTargetInd","IdleMlbeMtcUEReleaseRatio","InterFreqCioAdjLimitCfgInd","InterFreq4TInd","MeasPriorityForFreqPriHo","EmtcInterFreqCellReselPri","PwrOffsetForReselToInterNb","InterFreqHoA5Thd1RsrpOfs","InterFreqHoA5Thd1RsrqOfs","InterFreqPrdcMrFreqGrpId","InterFreqRedirectionSwitch","PwrOfsForNbInterFreqRedir","QQualMinForCeModeA","QQualMinForCeModeB","QRxLevMinForCeModeA","QRxLevMinForCeModeB","CovIfHoA5VolteThld1RsrpOfs","CovIfHoA5VolteThld2RsrpOfs","A3InterFHoServingRsrpOfs","NsaCovIfHoServCellRsrpOfs","AggregationAttribute","FreqPriHoA4ThldRsrpOffset"],"GeranNfreqGroup":["LocalCellId","BcchGroupId","GeranVersion","StartingArfcn","BandIndicator","CellReselPriorityCfgInd","CellReselPriority","PmaxGeranCfgInd","QRxLevMin","ThreshXHigh","ThreshXLow","OffsetFreq","NccPermitted","ConnFreqPriority","ContinuCoverageIndication","GeranRanSharingInd","AnrInd"],"CellCspcPara":["LocalCellId","eCspcPCAdjUeNumTh","CellCspcSwitch","CspcRapidRptSwitch","CspcUeSrsCfgRptPeriod","UlRsrpRptPeriod","CspcCqiFilterCoeff","eCspcA3Offset","CelleCspcSwitch","eCspcPCAdjRange","IntraEnbCspcSw"],"CellAlgoSwitch":["LocalCellId","VolteRedirectSwitch","RachAlgoSwitch","SrsAlgoSwitch","PucchAlgoSwitch","MTCCongControlSwitch","AqmAlgoSwitch","CqiAdjAlgoSwitch","MTCPowerSavSwitch","DynAdjVoltSwitch","RacAlgoSwitch","MlbAlgoSwitch","TurboReceiverSwitch","NaicsSwitch","DlPcAlgoSwitch","UlPcAlgoSwitch","UplinkIcSwitch","BfAlgoSwitch","DlSchSwitch","UlSchSwitch","DacqEnhancementSwitch","RanShareModeSwitch","FreqPriorityHoSwitch","MuBfAlgoSwitch","DistBasedHoSwitch","AcBarAlgoSwitch","SfnUlSchSwitch","SfnDlSchSwitch","IrcSwitch","DynDrxSwitch","HighMobiTrigIdleModeSwitch","AvoidInterfSwitch","GLPwrShare","EicicSwitch","PUSCHMaxRBPUCCHAdjSwitch","DlCompSwitch","PsicSwitch","MlbHoMode","UplinkCompSwitch","AntCalibrationAlgoSwitch","DynSpectrumShareSwitch","SfnLoadBasedAdptSwitch","PuschIrcAlgoSwitch","AsAlgoSwitch","ReselecPriAdaptSwitch","AnrFunctionSwitch","SfnAlgoSwitch","PrachIntrfRejSwitch","EnhMIMOSwitch","InterfRandSwitch","RepeaterSwitch","MultiFreqPriControlSwitch","HarqAlgoSwitch","CovBasedInterFreqHoMode","LteUtcBroadcastSwitch","CellSchStrategySwitch","SfnUplinkCompSwitch","LowSpeedInterFreqHoSwitch","RelaySwitch","InterFreqDirectHoSwitch","PwrDeratSwitch","DetectionAlgoSwitch","PucchIRCEnhance","AcBarAlgoforDynSwitch","CreSwitch","BackoffAlgoSwitch","HoAllowedSwitch","NCellClassMgtSw","SpePCIBasedPolicySw","CellPIMInterMitigSwitch","PrachJointReceptionSwitch","FeicicSwitch","CamcSwitch","RruUeMapSwitch","HighSpeedSchOptSwitch","ServiceDiffSwitch","LtePttQoSSwitch","SrsPucchEnhancedSwitch","UEInactiveTimerQCI1Switch","UlJRAntNumCombSw","VamPhaseShiftAlgoSwitch","AnrAlgoSwitch","Dl256QamAlgoSwitch","MlbAutoGroupSwitch","CaAutoGroupSwitch","AttachCellSelfCfgSwitch","CellDlCoverEnhanceSwitch","UlSchExtSwitch","UdcAlgoSwitch","VoLTESwitch","VoipFailDecSelfRecSwitch","DeprioritisationDeliverInd","CmasSwitch","MFBIAlgoSwitch","PciConflictReportSwitch","MroSwitch","OpResourceGroupShareSwitch","CellRecoverySwitch","EnhancedMlbAlgoSwitch","TrafficMlbSwitch","MtcSwitch","UlIcSwitch","FcsMode","ScVideoOptSwitch","SpidSpecificHoSwitch","DMIMOAlgoSwitch","UlAmrcMode","AmrcAlgoSwitch","CrsIcSwitch","EnhChnCalSwitch","NbCellAlgoSwitch","MultiCnConnFreqPriSw","NoSrsSccBfAlgoSwitch","SpecUserAlgoSwitch","MimoUePaAdaptSw","NonStandardBwAlgoSw","CeModeHoSwitch","CoordinationAlgoSwitch","MeasOptAlgoSwitch","FreqLayerSwitch","EmimoSwitch","RohcSwitch","McpttSwitch","UlSuMimoAlgoSwitch","HighSpeedInterRatHoSwitch","EmcSpsSchSwitch","UlIcsRbRatio","UlIcsVoLTEPLTh","LbsSwitch","DtxDetectionAlgoSwitch","SasAlgorithmSwitch","DacqSwitch","UlHighOrderCompSwitch","UuBasedV2xAlgoSwitch","DlSchExtSwitch","MPMUDetectSwitch","VmsSwitch","RrcReestDataFwdSwitch","SmallBandOptSwitch","IdleModeEdrxSwitch"],"CellMaxGroupNum":["LocalCellId","MaxPsGroupNum"],"CellRachAlgo":["LocalCellId","PrachFalseAlarmDetRadThd","RachThdBoostRatio","PrachInterfPeriod","PrachInterfThreshold","PrachInterfHysteresis"],"ParaAutoOptCfg":["PUSCHRsrpHighThd4AutoOpt","PUCCHPcSINROffset4AutoOpt","P0NominalPUCCH4AutoOpt","HOTimesThd","AchEffectiveType"],"BlindNcellOpt":["StatisticPeriod","SampleNumThd","HoSuccRateThd","CsfbHoAttempRatioThd","BlindHoSuccRateThd","OptMode"],"CellRacThd":["LocalCellId","GoldServiceArpThd","SilverServiceArpThd","NewGoldServiceOffset","NewSilverServiceOffset","NewCopperServiceOffset","CongRelOffset","UlRbHighThd","UlRbLowThd","AcReservedUserNumber","VolteReservedNumber","VoltePrefAdmissionTimer","CellCapacityMode","LoadHoAdmitOffset","VoipOverAdmitOffset","AcUserNumber","MoSigArpOverride","CceUsageThd","PreResNeedTuningFactor","CceAlFailHighThd","CqiFarThd","DlExperienceThd","RbCongHighThd","UlExperienceThd","VolteArpOverride","CceThdforVolteLoadAmrc","UlRbThdforVolteLoadAmrc","CongBearRelPeriod","PreemptableBearerNum","CongestionBearerRelCount","CopperServiceArpThld","NewIronServiceOffset","EmtcAdmissionControlUeCnt","HoReservedUeNumber","AdmissionControlPolicy","NsaArpOverride"],"CellMBMSCfg":["LocalCellId","MBSFNSyncAreaId","MBMSSwitch","MBMSServiceSwitch","NCellMbmsCfgSwitch"],"CellMLB":["LocalCellId","InterFreqMlbThd","InterRatMlbThd","LoadOffset","LoadDiffThd","InterRatMlbUeNumThd","InitValidPeriod","LoadTransferFactor","MlbTriggerMode","InterFreqMlbUeNumThd","MlbUeNumOffset","MlbMaxUeNum","MlbUeSelectPrbThd","DlDataMlbMode","InterFreqMLBRanShareMode","UeNumDiffThd","HotSpotUeMode","InterFreqIdleMlbMode","MlbMinUeNumThd","MlbMinUeNumOffset","InterFreqUeTrsfType","InterFreqIdleMlbUeNumThd","InterRatIdleMlbUeNumThd","InterFreqLoadEvalPrd","InterRatLoadEvalPrd","FreqSelectStrategy","LoadBalanceNCellScope","InterRatMlbUeNumOffset","IdleUeSelFreqScope","InterRatMlbUeSelStrategy","InterRatMlbUeSelPrbThd","PrbLoadCalcMethod","MlbUeSelectPunishTimer","MlbHoCellSelectStrategy","InterRatMlbTriggerMode","InterRatMlbUeNumModeThd","PunishJudgePrdNum","FreqPunishPrdNum","CellPunishPrdNum","MultiRruMode","InterFreqOffloadOffset","InterFrqUeNumOffloadOffset","CellCapacityScaleFactor","InterRatMlbMaxUeNum","InterRatMlbHoFailPunish","EutranLoadJudgeStrategy","MlbTrigJudgePeriod","MaxSpectralEfficiencyValue","MinSpectralEfficiencyValue","SpectralEffAdjustMaxStep","UeNumDiffOffsetTransCa","MlbIdleUeNumAdjFactor","IdleMlbUeNumDiffThd","L2USmartOffloadThd","L2USmartOffloadOffset","InterFreqMlbUlThd","UeDlPrbLowThdOffset","UeUlPrbHighThdOffset","UeUlPrbLowThdOffset","VideoLoadHighThd","VideoLoadLowThd","VideoDlPrbThd","InterFIdleUeNumOffloadOfs","UlExperienceDiffThd","UlExperienceEvalPrd","UlExperienceMaxUeNum","UlExperienceOffloadThd","UlExperienceOffset","MmLoadSteeringUeNumThld","MmLoadSteeringLayerThld","NCellHoSuccRateThld","MuMimoPrbStatOptSwitch","MmLoadSteeringAdmThld","EnhancedMlbAlgoExtSwitch","NCellVendorSelectionRange","LoadDiffThldOffset","GuaranteedUeMlbUeNumOfs","GuaranteedUeMlbUeNumThld","NbMlbUeSelectionRsrpThld","HeavyLoadBeamUeNumThld","InterFreqBeamMlbUeNumThld","MbbUlAvgPerceivedRateThld","MbbDlAvgPerceivedRateThld","WbbUlAvgPerceivedRateThld","WbbDlAvgPerceivedRateThld","MbbPerceivedRateOffset","WbbPerceivedRateOffset","NbMlbUeSelectionDlMcsThld","InterRatVolteOffldMaxUeNum"],"CellPrbValMlb":["LocalCellId","PrbValMlbTrigThd","PrbValMlbAdmitThd","MlbUeSelectPrbValThd","PrbValFilterFactor"],"CellUlIcic":["LocalCellId","BandMode"],"CellDlIcic":["LocalCellId","BandMode","DlIcicUserAttrGfactorThd","DlIcicNoiseUserRsrpThd","AIcIcPlusA3Offset","AIcicPlusPCAdjRange"],"QoEHoCommonCfg":["QoEBasedHandoverStat","QoEBasedHandoverLast"],"CellULUnifiedOLC":["LocalCellId","RrcRejectRateHighThd","RrcRejectRateLowThd","RrcReqNumHighThd","RrcReqNumLowThd","UeNumHighThd","UeNumLowThd"],"eNodeBAlmCfg":["TrafficFaultyDetectPeriod","SrvIntfAlmCfgSw","AlarmSwitch"],"CellPcAlgo":["LocalCellId","SrsPcStrategy","PucchCloseLoopPcType","PucchPcPeriod","PucchPcTargetSinrOffset","PuschRsrpHighThd","PuschIoTCtrlA3Offset","IoTNearPointOptSwitch","IoTNearPointPLThreshold","SrsPcSinrTarget","SrsPcRsrpTarget","PUSCHPsdCtrlTarget","CloseLoopOptPUSCHType","PUSCHOptIBLERThreshold","PUSCHPsdCtrlTargetForUs","IoTCtrlINCorrectSwitch","IoTCtrlEUPLThreshold","IoTCtrlNIThreshold","NearPointUePuschType","VoLteSinrHighThdOffset","PuschRsrpHighThdOffsetVoIP","VoltePUSCHPowerOffset","DMSrsPcSinrOffset","PwrCheckingFunctionSw","MmCellCentSinrThldAdjValue","VoicePucchRsrpHighThldOfs","PuschIntrfRsrpHighThld","SrsPcRsrpTargetForUlSf","SrsPcSinrTargetForUlSf","PcAlgoOptSwitch","CellSrsPcSinrTargetMin","IntrfUeSrsPcSinrTarget","DtDataUeCellCenterSinrOfs","NbrPuschSinrHighThldOffset"],"CellPucchAlgo":["LocalCellId","SriLowLoadThd","SriReCfgInd","SriAlgoSwitch"],"VoiceAmrControl":["LocalCellId","VoiceAmrCtrlParaGroupId","HighAmrCodingMode","LowAmrCodingMode","PlrThdForDecreasingAmr","PlrThdForIncreasingAmr","RsnThdForDecreasingAmr","RsnThdForIncreasingAmr"],"CellTtiBundlingAlgo":["LocalCellId","SinrThdToTrigTtib","SinrThdToTrigVideoTtib","TtiBundlingAlgoSw","R12TtiBHarqMaxTxNum","R12TtiBundlingSwitch","SinrThdToTrigR12TtiB"],"ENodeBFrameOffset":["TddFrameOffset","FddFrameOffset","FrameOffsetAutoCorrectSw"],"CellMro":["LocalCellId","CioAdjLimitCfgInd","CioAdjUpperLimit","CioAdjLowerLimit","InterFreqA2RsrpUpLimit","InterFreqA2RsrpLowLimit","A3InterFreqA2RsrpUpLimit","A3InterFreqA2RsrpLowLimit","InterFreqMroAdjParaSel"],"CLZeroBufferzone":["LocalCellId","ClZeroBufzoneDlSharedInd","ClZeroBufzoneUlSharedInd","ClSharedFreqStartRb1","ClSharedFreqEndRb1","ClSharedFreqStartRb2","ClSharedFreqEndRb2","ClZeroBufferZoneUlPrbThd","ClZeroBufferZoneUlPrbOst","UlNearPtUserRsrpThd","DlNearPtUserRsrpThd"],"EutranExternalCell":["Mcc","Mnc","eNodeBId","CellId","DlEarfcn","UlEarfcnCfgInd","PhyCellId","Tac","CellName","RoamingAreaHoInd","SpecifiedCellFlag","AnrFlag","HighSpeedFlag","DlFreqOffset","NbCellFlag","NclUpdateMode","SupportEmtcFlag","AggregationAttribute","CtrlMode"],"EutranInterFreqNCell":["LocalCellId","Mcc","Mnc","eNodeBId","CellId","CellIndividualOffset","CellQoffset","NoHoFlag","NoRmvFlag","BlindHoPriority","AnrFlag","LocalCellName","CellMeasPriority","OverlapInd","OverlapRange","HighSpeedInterfAvoidFlag","NCellClassLabel","AggregationProperty","LocalToNCellMlbPrbThld","LocalToNCellMlbUeNumThld","NToLocalCellMlbUeNumThld","OverlapRate","CtrlMode","OverlapIndicatorExtension","NCellAdditionTime","NsaDcCellIndividualOffset"],"EutranIntraFreqNCell":["LocalCellId","Mcc","Mnc","eNodeBId","CellId","CellIndividualOffset","CellQoffset","NoHoFlag","NoRmvFlag","AnrFlag","LocalCellName","NeighbourCellName","CellMeasPriority","CellRangeExpansion","NCellClassLabel","CtrlMode","AttachCellSwitch","HighSpeedCellIndOffset","VectorCellFlag","NsaDcCellIndividualOffset","NCellAdditionTime","AggregationAttribute"],"NCellDlRsrpMeasPara":["LocalCellId","DlRsrpAutoNCellMeasSwitch","NCellDlRsrpMeasA3Offset","DlRsrpNCellMeasA6Offset","NCellInfoExchangeAssistSw"],"GeranExternalCell":["Mcc","Mnc","GeranCellId","Lac","RacCfgInd","Rac","BandIndicator","GeranArfcn","NetworkColourCode","BaseStationColourCode","DtmInd","CellName","CsPsHOInd","UltraFlashCsfbInd","RoamingAreaHoInd","AnrFlag","CtrlMode"],"GeranNcell":["LocalCellId","Mcc","Mnc","Lac","GeranCellId","NoRmvFlag","NoHoFlag","BlindHoPriority","AnrFlag","LocalCellName","NeighbourCellName","OverlapInd","NCellMeasPriority","CtrlMode","NCellAdditionTime"],"CellDacqCfg":["LocalCellId","DlAmbrLimitFirstRank","DlAmbrLimitSecRank","UlAmbrLimitFirstRank","UlAmbrLimitSecRank","DlPrbUsageFirstRank","DlPrbUsageSecRank","UlPrbUsageFirstRank","UlPrbUsageSecRank","DacqExecutionDuration","DacqCongMonDur","AmbrLimitSchUserNum","AmbrProtectSchUserNum","DlAmbrLimitThirdRank","DlPrbUsageThirdRank","UlAmbrLimitThirdRank","UlPrbUsageThirdRank","MbbUeExpRatePctTargetThld","MbbUeExpRateTargetThld"],"ANR":["DelCellThd","NcellHoStatNum","StatisticPeriod","SpecServiceCellQuerySw","FastAnrRprtAmount","FastAnrRprtInterval","FastAnrCheckPeriod","FastAnrRsrpThd","FastAnrIntraRatMeasUeNum","FastAnrInterRatMeasUeNum","FastAnrIntraRatUeNumThd","FastAnrInterRatUeNumThd","OptMode","StatisticPeriodForNRTDel","StatisticNumForNRTDel","ActivePciConflictSwitch","StartTime","StopTime","FastAnrRscpThd","FastAnrRssiThd","NoHoSetThd","NcellHoForNRTDelThd","FastAnrMode","EventAnrMode","CaUeChoseMode","AnrControlledHoStrategy","SmartPreallocationMode","NoHoSetMode","UtranEventAnrMode","GeranEventAnrMode","EventAnrWithVoipMode","UtranEventAnrCgiTimer","GeranEventAnrCgiTimer","NrtDelMode","UtranNcellHoForNRTDelThd","GeranNcellHoForNRTDelThd","NcellDelPunishPeriod","EutranNcellDelPunNum","UtranNcellDelPunNum","NcellCaThdForNRTDel","HoSucRateForCgiRead","StaPeriodForIRatNRTDel","StaNumForIRatNRTDel","PeriodForNCellRanking","StatPeriodCoeff","FastAnrMonitorStatePeriod","NrFastAnrRsrpThld","NrFr2CgiReadingTimer","NFreqMeasIdleStatePeriod","NFreqMeasStatPeriodNum","NFreqMeasUeNum","NrNcellStatForNrtDelThld","StatPeriodForNrNcell"],"MRO":["OptPeriod","NcellOptThd","StatNumThd","PingpongTimeThd","PingpongRatioThd","CoverAbnormalThd","ServingRsrpThd","NeighborRsrpThd","UePingPongNumThd","InterFreqMeasTooLateHoThd","InterFreqA2RollBackThd","MroOptMode","UnnecInterRatHoOptThd","UnnecInterRatHoRsrpThd","InterRatA2RsrpMinThd","InterRatStatNumThd","IntraRatTooEarlyHoRatioThd","IntraRatTooLateHoRatioThd","IntraRatAbnormalRatioThd","InterFreqA2RollBackPeriod","IntraRatHoTooEarlyTimeThd","InterRatAbnormalHoRatioThd","InterRatMeasTooLateHoThd","UnnecInterRatHoRatioThd","UnnecInterRatHoMeasTime"],"UserVpfmPara":["LocalCellId","DlUserThruputThd0","DlUserThruputThd1","DlUserThruputThd2","DlUserThruputThd3","DlUserThruputThd4","UlAccessDelayGoodThd","UlAccessDelayBadThd","DlAccessDelayGoodThd","DlAccessDelayBadThd"],"NCellClassMgt":["StatPeriodForNcellClass","HoAttemptThd","CaSCellCfgThd","HoSuccThd","IntraRatNcellMgtMode"],"CellEABAlgoPara":["LocalCellId","EABTriggerThd","EABStatPeriod","EABCategory","EABCancelThd","EABCancelCondSatiPeriod","ABForExceptionData","ABForSpecialAC","ACCountForManualBarring","AbForCoverageLevelSw","AbDetectPrdForCl"],"CellRachCECfg":["LocalCellId","CoverageLevel","ContentionResolutionTimer","MaxNumPreambleAttempt","EdtContentionResTimer","RaResponseWindowSize"],"RruJointCalParaCfg":["LocalCellId","TxChnCalSwitch","TxChnCalTime","TxChnCalPeriod","AauPassivePortCalibPeriod"],"FddResMode":["BbCapabilityMode","BbResExclusiveSwitch"],"CellMlbUeSel":["LocalCellId","UeSelectPrbPrio","UeSelectQciPrio","UeSelectArpPrio","UeSelectDlMcsPrio","InterFreqMlbUeArpThd","InterFreqMlbUeDlMcsThd","MmLoadSteeringUePrbThld","UlExpServSteerUeSelMcsThld","NsaDcUeSelectionStrategy"],"eNodeBSonDBCfg":["StartTime"],"WtcpProxyAlgo":["LocalCellId","TcpAccelerationSwitch","TCPStatisticsSwitch","MaxRttStatisticsThd","MaxProxyPktNum","TcpAsSchWeightFactor","TcpActiveOrderingTimer","WtcpEnhancementSwitch","WtcpDlRttTimer","RtoProtectionBufferThld"],"eNodeBResModeAlgo":["BbpResAutoConfigSw","TddBbpResDeployAlgo","FddBbpResDeployAlgo","BbpResAutoRecfgTimer","eNBCellNumCapabilityMode","BbpCpriSharingSwitch","EnbCellDstDeploySw","BackplaneBwLackProtectSw","ServiceMode","ParamCfgProtectSw","eNodeBDataForwardPolicySw","NbCarrierInterBbpDeploySw"],"EuUlCoSchCfg":["UlInterEnbCamcSw"],"GeranNfreqGroupArfcn":["LocalCellId","BcchGroupId","GeranArfcn"],"CellMMAlgo":["LocalCellId","BeamGainLimitSwitch","MMAlgoOptSwitch","MassiveMimoInitDeltaCqi","ASplitSdmaSrsLmtUePropThld","ASplitSdmaTm9UePropThld","SplitSdmaUeIdenSrsSinrThld","MmVmimoOuterLoopInitialOfs","MubfSinrThldOfsBefSrsBal","BfWeightType","PreciseMubfOptSwitch","BfGainThldSaturatedUeIdent","OutloopThldStrtdUeIdent","SplitSdmaBeamRsrpIsltnThld","MmParamIntelSelectSw","MubfTbsForecastPairLyrThld","MmParamIntelSelectDlUxThld","MmParamIntelSelectUlUxThld","LowSrsSinrUePairLayerThld","DlSubfPrbUsageRestrThld","LargePktThldUpperLimit","AbnUePktDelayThld","ActiveUeNumThld","AsTm8Rank2PairingOptThld","SplitSdmaCorrThld","GuaranteeUeMcsThld","DlMaxLayerAllowDelPerTTI","SccSplSdmaIsoThldOfs","BeamShutdownSwitch"],"eNBRsvdPara":["RsvdSwPara0","RsvdSwPara1","RsvdSwPara2","RsvdSwPara3","RsvdPara36","RsvdPara37","RsvdPara38","RsvdPara39","RsvdPara40","RsvdPara41","RsvdPara44","RsvdPara45","RsvdPara46","RsvdPara47","RsvdPara48","RsvdPara49","RsvdPara50","RsvdPara51","RsvdPara52","RsvdPara53","RsvdSwPara4","RsvdSwPara5","RsvdSwPara6","RsvdSwPara7","RsvdPara54","RsvdPara55","RsvdPara56","RsvdPara57","RsvdPara58","RsvdPara59","RsvdPara60","RsvdPara61","RsvdPara62","RsvdPara63","RsvdPara64","RsvdPara65","RsvdPara66","RsvdPara67","RsvdPara68","RsvdPara69","RsvdPara70","RsvdPara71","RsvdPara72","RsvdPara73","RsvdPara74","RsvdPara75","RsvdPara76","RsvdPara77","RsvdPara78","RsvdPara79","RsvdPara80","RsvdPara81","RsvdPara82","RsvdPara83","RsvdPara84","RsvdPara85","RsvdPara86","RsvdPara87","RsvdPara88","RsvdPara89","RsvdPara90","RsvdPara91","RsvdPara92","RsvdPara93","RsvdPara94","RsvdPara95","RsvdPara96","RsvdU16Para1","RsvdU16Para2","RsvdU16Para3","RsvdU16Para4","RsvdU16Para5","RsvdU16Para6","RsvdU16Para7","RsvdU16Para8","RsvdU16Para9","RsvdU16Para10","RsvdU8Para1","RsvdU8Para2","RsvdU8Para3","RsvdU8Para4","RsvdU8Para5","RsvdU8Para6","RsvdU8Para7","RsvdU8Para8","RsvdU8Para9","RsvdU8Para10","RsvdU8Para11","RsvdU8Para12","RsvdU8Para13","RsvdU8Para14"],"eNBCellRsvdPara":["LocalCellId","RsvdSwPara0","RsvdSwPara1","RsvdSwPara2","RsvdSwPara3","RsvdPara22","RsvdPara24","RsvdPara25","RsvdPara26","RsvdPara27","RsvdPara28","RsvdPara29","RsvdPara35","RsvdPara37","RsvdPara39","RsvdPara40","RsvdU32Para5","RsvdU32Para6","RsvdU32Para7","RsvdU32Para8","RsvdU16Para1","RsvdU16Para7","RsvdU16Para8","RsvdU16Para9","RsvdU16Para10","RsvdU16Para11","RsvdU16Para12","RsvdU16Para13","RsvdU16Para14","RsvdU16Para15","RsvdU16Para16","RsvdU8Para22","RsvdU8Para26","RsvdU8Para28","RsvdU8Para29","RsvdU8Para30","RsvdU8Para31","RsvdU8Para32","RsvdSwPara4","RsvdSwPara5","RsvdSwPara6","RsvdSwPara7","RsvdSwPara8","RsvdU32Para9","RsvdU32Para10","RsvdU32Para11","RsvdU32Para12","RsvdU32Para13","RsvdU32Para14","RsvdU32Para15","RsvdU32Para16","RsvdU32Para17","RsvdU32Para18","RsvdU16Para17","RsvdU16Para18","RsvdU16Para19","RsvdU16Para20","RsvdU16Para21","RsvdU16Para22","RsvdU16Para23","RsvdU16Para24","RsvdU16Para25","RsvdU16Para26","RsvdU16Para27","RsvdU16Para28","RsvdU16Para29","RsvdU16Para30","RsvdU16Para31","RsvdU16Para32","RsvdU16Para33","RsvdU16Para34","RsvdU16Para35","RsvdU16Para36","RsvdU8Para33","RsvdU8Para34","RsvdU8Para35","RsvdU8Para36","RsvdU8Para37","RsvdU8Para38","RsvdU8Para39","RsvdU8Para40","RsvdU8Para41","RsvdU8Para42","RsvdU8Para43","RsvdU8Para44","RsvdU8Para45","RsvdU8Para46","RsvdU8Para47","RsvdU8Para48","RsvdU8Para49","RsvdU8Para50","RsvdU8Para51","RsvdU8Para52","RsvdU8Para53","RsvdU8Para54","RsvdU8Para55","RsvdU8Para56","RsvdU8Para57","RsvdU8Para58","RsvdU8Para59","RsvdU8Para60","RsvdU8Para61","RsvdU8Para62","RsvdU8Para63","RsvdU8Para64","RsvdU8Para65","RsvdU8Para66","RsvdU8Para67","RsvdU8Para68","RsvdU8Para69","RsvdU8Para70","RsvdU8Para71","RsvdU8Para72","RsvdSwPara9","RsvdSwPara10","RsvdSwPara11","RsvdSwPara12","RsvdSwPara13","RsvdSwPara14","RsvdSwPara15","RsvdU32Para19","RsvdU32Para20","RsvdU32Para21","RsvdU32Para22","RsvdU32Para23","RsvdU16Para37","RsvdU16Para38","RsvdU16Para39","RsvdU16Para40","RsvdU16Para41","RsvdU16Para42","RsvdU16Para43","RsvdU16Para44","RsvdU16Para45","RsvdU16Para46","RsvdU8Para73","RsvdU8Para74","RsvdU8Para75","RsvdU8Para76","RsvdU8Para77","RsvdU8Para78","RsvdU8Para79","RsvdU8Para80","RsvdU8Para81","RsvdU8Para82","RsvdU8Para83","RsvdU8Para84","RsvdU8Para85","RsvdU8Para86","RsvdU8Para87"],"eNBCellOpRsvdPara":["LocalCellId","TrackingAreaId","RsvdSwPara0","RsvdSwPara1","RsvdSwPara2","RsvdPara2","RsvdPara3","RsvdPara4","RsvdPara5","RsvdPara6","RsvdPara7","RsvdPara8","RsvdPara9","RsvdPara10","RsvdPara11","RsvdPara12","RsvdPara13","RsvdPara14","RsvdPara15","RsvdPara16","RsvdPara17","RsvdPara18","RsvdPara19","RsvdPara20","RsvdPara21"],"CellEicic":["LocalCellId","AbsPattern","EicicMeasureEnable","A3Offset","AbsAdjPeriod","SampleNumTarget","AttachCellAddThd","WorkMode","StatPeriod","CreAdjPeriod","EicicConfigUserRatioThd","EicicUnConfigUserRatioThd","LargeCreMicroNumThd","EicicAdaptiveSwitch","NaicNCellStatPeriod","HighCoorCCEThd","HighCoorDTXThd","HighSpeedEnhancedOptSwitch","HSHandinUserThd"],"CellDynAcBarAlgoPara":["LocalCellId","DynAcBarStatPeriod","DynAcBarTriggerThd","DynAcBarCancelThd","SsacTriggerCondSatiPeriods","SsacCancelCondSatiPeriods","DisasterReferenceInd","DisasterDuration","MoTriggerCondSatiPeriods","MoCancelCondSatiPeriods","MoFactorAdjStep","MoFactorRetreatStep","SsacFactorAdjStep","SsacFactorRetreatStep","MoFactorInitialValue","RrcRejectCongTriggerThld","UeNumCongClearThld","UeNumCongThld","DynAcBarOptSw"],"EuCoSchULICSCfg":["UlIcsAlgoSwitch"],"ULZeroBufferZone":["LocalCellId","ULSharedFreqStartRB","ULSharedFreqEndRB","ULZeroBufZonePRBThd","ULZeroBufZonePRBOffset","ULZeroBufZoneRsrpThd","ULZeroBufZoneRsrpOffset","ULZeroBufZoneB1RmvOffset","ULZeroBufZoneUtranRscpThd","ULZeroBufZoInterRatB1Timer","ULSpectrumSharingConfigId","ZeroBufZoneSwitch"],"SimuLoad":["SimuLoadCfgIndex","SimuLoadRbThd","SimuLoadPwrThd","SimuLoadReportPeriod","SimuLoadStatPeriod","FreqSelSwitch"],"LIOptFeature":["IOptFeatureID","IOptFeatureName"],"LIOptFunction":["IOptFunctionID","IOptFunctionName","IOptFeatureID","MeasureObjType"],"LIOptRule":["RuleID","ActionType","AtomRuleRelationType","Period","Action","IOptFunctionID","PenaltyTime","AdaptiveRAT","ActiveStatus"],"LIOptAtomRule":["AtomRuleID","MeasureObjType","ConditionType","ThresholdforNumPara","MeasureObject"],"LIOptRuleMember":["RuleID","AtomRuleID","ActiveStatus"],"UpPTSInterfCfg":["LocalCellId","TestPeriod","TestThreshold","TestHysteresis"],"ENodeBAlgoSwitch":["HoAlgoSwitch","HoModeSwitch","DlIcicSwitch","AnrSwitch","RedirectSwitch","MacAssemblyOptSwitch","AntCalibrationTimeSwitch","TpeSwitch","SpidSelectPlmnAlgoSwitch","PimSwitch","UlIcicFreqSwitch","LcsSwitch","TrmSwitch","PciConflictAlmSwitch","PowerSaveSwitch","RimSwitch","RanSharingAnrSwitch","VQMAlgoSwitch","UeNumPreemptSwitch","MultiOpCtrlSwitch","OverBBUsSwitch","OperatorSpecificAlgoSwitch","HoSignalingOptSwitch","CompatibilityCtrlSwitch","BlindNcellOptSwitch","RimOnEcoSwitch","EutranVoipSupportSwitch","CaAlgoSwitch","MlbAlgoSwitch","HoCommOptSwitch","HighLoadNetOptSwitch","SchOptSwitch","PrachTimeStagSwitch","HighSpeedRootSeqCSSwitch","DropPktsStatSwitch","NCellRankingSwitch","EUCompactRANSwitch","RootSeqConflictDetSwitch","IOptAlgoSwitch","ServiceHoMultiTargetFreqSw","SFSSwitch","PciConflictDetectSwitch","CaLbAlgoSwitch","UlSchOptSwitch","CompactRANMultiAPN","ClkJumpCellReStartSwitch","E2EVQIAlgoSwitch","GroupSchAlgoSwitch","TlFreqFrameOffsetSwitch","FltrRptRrcConReqExtdSwitch","FastEnhancePccAnchorSwitch","HoWithSccCfgAddBlindSwitch","SSRDAlgoSwitch","IoTClkJumpCellResetSw","CaAlgoExtSwitch","UlResManageOptSw","LTEPreemptNbSwitch","IntrfOptSwitch","V2xAlgoSwitch","MfbiAutoCfgSwitch","ClockCheckEnhSwitch","RruLocationSwitch","ClockCheckEnhSensitivity","HwCapabilityExtSwitch","CalibrationAlgoSwitch"],"HoMeasComm":["GapPatternType","GeranFilterCoeff","SMeasureInd","SpeedDepParaInd","UtranFilterCoeffRscp","UtranFilterCoeffEcn0","OptHoPreFailPunishTimer","ResHoPreFailPunishTimer","NonResHoPreFailPunishTimes","NonResHoPreFailRetryTimes","DedicatedGapPatternType","SrvccHoFailurePenaltyTimer","NrHoResPrepFailPenaltyTmr","PwrSavHoPreFailPenaltyThld"],"IntraRatHoComm":["IntraRatHoMaxRprtCell","IntraRatHoRprtAmount","IntraFreqHoA3TrigQuan","IntraFreqHoA3RprtQuan","IntraFreqHoRprtInterval","InterFreqHoA4RprtQuan","InterFreqHoRprtInterval","InterFreqHoA1A2TrigQuan","FreqPriInterFreqHoA1TrigQuan","InterFreqHoA4TrigQuan","CovBasedIfHoWaitingTimer","A3InterFreqHoA1A2TrigQuan","FreqPriHoCandidateUeSelPer","FreqPriIFHoWaitingTimer","IntraRatHoA1A2TrigQuanCe","FreqPriInHoProtectionTimer","MaxNumHoFwdPdcpPktWithSn","EcgiMeasScgReaddWaitTmr","DedNetworkPingPongAvoidTmr"],"InterRatHoComm":["InterRatHoMaxRprtCell","InterRatHoRprtAmount","InterRatHoGeranRprtInterval","InterRatHoUtranB1MeasQuan","InterRatHoUtranRprtInterval","InterRatHoCdmaHrpdB1MeasQuan","InterRatCdmaHrpdRprtInterval","InterRatHoA1A2TrigQuan","InterRatHoEventType","Cdma2000HrpdFreqSelMode","Cdma20001XrttFreqSelMode","CellInfoMaxUtranCellNum","CellInfoMaxGeranCellNum","GeranCellNumForEmcRedirect","UtranCellNumForEmcRedirect","CdmaHrpdSectorIdSelMode","IRatBlindRedirPlmnCfgSimSw","NrMeasReportingInterval","NsaDcSaNrHoNoGapB1RptIntvl","InterRatHoNrEventType"],"CellBackOff":["LocalCellId","InterFreqBackoffPrbThd","InterFreqBackoffUeNumThd","RBPriMcsSelectTrigPrbThd","RBPriMcsSelectStopPrbThd","LowestEffDlMcsThd","LowEffDlMcsThd","LowEffDlFactorA","LowEffDlFactorK","LowestEffUlMcsThd","LowEffUlMcsThd","LowEffUlFactorA","LowEffUlFactorK","UlHeavyTrafficTtiProporThd","UlTrafficMlbUeNumThd","UlHeavyTrafficJudgePeriod","HoInRejectPrbThd","HoInRejectUeNumThd","RejectedHoInCause","BackoffCAUserHOSw","BackoffMlbEnhSw","NrUeOffloadLowEffDlMcsThd"],"CellCqiAdjAlgo":["LocalCellId","InitDlIblerTarget","InitDeltaCqi","CqiAdjStep","CqiFilterCoefForMcs","CqiOptSwitch","VolteNackDeltaCqi","DlVolteCqiAdjOptSw","MuBfPacketThld","CellDeltaCqiSampSelThd","CellCqiAdjSchCntThld","VolteRptCqiDiffLimit","IblerTargetOffset","DlVolteCqiAdjPrbUsageThld"],"CellUSParaCfg":["LocalCellId","UsAlgoSwitch","UsDataPreAllocMinPeriod","UsVoIPPreAllocSize","UsDataPreAllocSize","UsDataSmartPreallocDura","UlUsVoIPIblerTarget","NsNumThdForUsHo","UsPucchSinrTargetOffset","UsPucchRsrpHighThdOffset","UsDataRatFreqPriGroupId","UsGuaranteeDurTimer","UsGapMeasurementPeriod","UsVoIPRatFreqPriGroupId","NsRatFreqPriGroupId","UsPaPcOff","UsPuschSinrHighThdOffset","MMPowerRatio","UsUePrachReuseThld","NsRbRestrictRatio","UsDetectTimer","UsDlMinGbr","UsUlMinGbr","RestrictedNsUlRbCount","UsNbInterfCtrl","UlSchOptCount","UlUsVoipRsvStartRb","UlUsVoipRsvEndRb","SfCtrlPrbThd","UsVoIPKeepOnLen","NsIdleRatFreqPriGroupId","UsDlPriorityRatio","UsUlPriorityRatio","UsA3HoA2ThdOffset","UsA4A5HoA2ThdOffset","UlUsDataRatFreqPriGroupId","UsNbUlSinrHighThdOffset","UsNbUlRbRestrictRat","UsA3HoA1ThdOffset","UsA4A5HoA1ThdOffset","UsDataPdcchSinrOffset","UsVoipPdcchSinrOffset","UsVoipInitDlIblerTarget","UsVoipCompenSchPeriod","CrsShutDownRsrpOffset","CrsShutDownStrategy","NsMaxNumAllowSchPerTTI","NsNotAllowSchSubframe","SchGuaranteeUsNum","UsWithGapMode","VolteSilDelayHoRsrpThld","LargePacketDlDataThld","UsNotSchRbgRsrpOffset","UsNotSchRbgRsrpThld","UsCellSchOptSwitch","UsAlgoExSwitch","UsSrsGuaranteeSwitch","UeMobilIdentifyStrategy","UsSmoothHoCompThldOfs","VolteSilDelayHoRsrqThld","UsVolteAlgoSwitch","RestrictedNsDlRbCount","ConsVolteFrameNum1stSpurt","ConsVolteFrameNum2ndSpurt","UsNCellRestrictStrategy","NsRbSchRestrictionStrategy","DlCceSchPriorityPenaltyLvl","UlCceSchPriorityPenaltyLvl","UsUeDlAdaptPwrBoostThld","UsUeNCellGuaranteeTimer","LnrUsDetectTimer","LnrUsNeighborIntrfCtrl","NsUeNrDelayTimer"],"CellULIcicMcPara":["LocalCellId","A3Offset"],"CellCounterParaGroup":["LocalCellId","CellUserNumPdfThd","UlIblerOptSwitch","CellCounterAlgoSwitch","EdgeUserA3Offset","DlThrpPdfThd0","DlThrpPdfThd1","DlThrpPdfThd2","DlThrpPdfThd3","DlThrpPdfThd4","DlThrpPdfThd5","DlThrpPdfThd6","DlThrpPdfThd7","DlThrpPdfThd8","UlThrpPdfThd0","UlThrpPdfThd1","UlThrpPdfThd2","UlThrpPdfThd3","UlThrpPdfThd4","UlThrpPdfThd5","UlThrpPdfThd6","UlThrpPdfThd7","UlThrpPdfThd8","UeAbnormalJudgeThd","ThrPdfPolicy","EdgeUserServRSRPThd","EdgeUserSRSOffset","ChrOutputModeSwitch","DlUserXpUnsatiThd","DlTrafficVolumeThd","DlPktDelayMeasPolicy","QCI1ContinuousPktLossThld","MttTrafficRatioThld","QciLevelThptMeasPolicy","DlRsrpDstrCounterThld0","DlRsrpDstrCounterThld1","DlRsrpDstrCounterThld2","DlRsrpDstrCounterThld3","DownlinkHighAmbrThld","CoverageEdgeUserUlPlThld"],"CSFallBackHo":["LocalCellId","CsfbHoUtranTimeToTrig","CsfbHoGeranTimeToTrig","CsfbHoCdmaTimeToTrig","CsfbHoUtranB1ThdRscp","CsfbHoUtranB1ThdEcn0","CsfbHoGeranB1Thd","CsfbHoCdmaB1ThdPs","BlindHoA1ThdRsrp","CsfbProtectTimer"],"ReliabServAlgoPara":["LocalCellId","ReliabServType","RelAssurAlgoOptSw","RelAssurPdcchSinrOffset","RelAssurDlPwrBoostSinrThld","RelAssurSchAvoidRbNum","RelAssurUlMcsUpperLimit","RelAssurUlAddlSchDataVol","RelAssurFixedSrPeriod","RelAssurULTargetIbler"],"CellDediNetworkPara":["LocalCellId","CellDediNetworkFunSwitch","EdgeBandRatio","EdgeBandIndex","BtruncDlTimeCoordStartPos","BsrUpdateOffset","RbSlowVaryingThld","RbEnterInterfAvoidThld","RbExitInterfAvoidThld","RbInterfAvoidDetectPeriod","MaxInterfAvoidRbNumRatio","MaxInterfAvoidRbSegNum","DediNetworkSib20Type"],"CellSrlte":["LocalCellId","SrlteSwitch","SrlteDtxThrd","SrlteDiscardAlgoSwitch"],"CellVMS":["LocalCellId","VmsHoUeNumTh","VmsPrbDiffTh","VmsPrbLoadTh","VmsA3Offset"],"CellIdPrdUpt":["PrdUptSwitch","ActionTime","Period"],"CellBf":["LocalCellId","MaxBfRankPara","AntSelUEMubfPairMode","NonAntSelUEMubfPairMode","PdschSplitBeamConfigIndex","SplitSdmaAdaptionPeriod","HighOrderMubfMaxLayer","HighOrderMubfPairRule","MovingUeMuBfScheme","QualUEPortAvoidMode","WaitPairingLayerThd","MassiveMIMOMubfPairRule","MultiLayerThdSwitchToTM7","BfWeightOptDegreeFactor","BfWeightOptChnQltyThldOfs","BfUePowerLimitSwitch","Tm8PairingOptSwitch","TurboBfWbbAvgUeCountThld","MubfPowerNormAdptFactor","AdaptMubfStartThld","DualStreamBfAlgoSw","HeavyLoadSwitchToBfOpt","UeIdentificationSwitch","MubfAlgoOptSwitch","MultiLayerCtrlSwitch"],"CellRicAlgo":["LocalCellId","RicAlgoSwitch","MuteUpPTSSymNum","MuteULSym","UlInterferenceThd","DuctingRemoteInfThd","InfAvoidDetPeriodNum","InfAvoidRecDetPeriodNum","RemoteInfAdpAvoidSwitch","UlInterferenceSymbMaxDiff","DuctDLSubfrmShutoffSwitch","UlInterferenceDuration","DuctDLSubfrmShutoffInfThld","DuctDLSubfrmShutoffOptSw","DuctInfDetPeriodCount","DuctInfPwrDiffInThld","DuctInfPwrDiffOutThld","DuctSubfrmShutoffDepth","AtmosDuctUlAvgIntrfPwrThld","AtmosDuctUlPwrDiffThld","DuctDlSfShutdnDetnStrtTime","DuctDlSfShutdnDetnEndTime","FrequencyOffset","AtmosDuctRmtInterfThldByRb"],"GeranInterfCfg":["LocalCellId","DlGeranIntefRbNum","DlRbAvailSinrThd"],"TddResModeSwitch":["ClkResExcludeSwitch","BbResExclusiveSwitch"],"ClkDetect":["ClkAsyncDetectSwitch","ClkAsyncInterfRptThld","ClkAsyncPrbUsageThld","ClkAsyncSilDetInfDifThld","ClkAsyncSilDetInfThld","PostProcessingMeasure","ClkAsyncReportPeriod"],"CellMbfcs":["LocalCellId","CellSyntheticalRateHoHyst","CellTrafficLoadThd","InterFreqMeasLoadRatioThd","InterFreqMeasMcsThd","InterFreqMeasServiceThd","MeasInfoUpdInterval","UeSpectralEffHoHyst","LoadDiffRatioThld","MbocsAlgorithmSwitch"],"CellEmtcAlgo":["LocalCellId","EmtcUlRbTargetRatio","EmtcAperCqiTrigPrd","EmtcDlRbTargetRatio","EmtcAlgoSwitch","DlLteRsvNbCount","UlLteRsvNbCount","EmtcVolteSupportSwitch","EmtcNoServAperCqiTrigPrd","EmtcDlFreqHoppingInterval","EmtcUlFreqHoppingInterval","MpdcchPdschFreqHoppingOfs","MpdcchPdschHoppingNbCnt","PuschFreqHoppingOffset","PrachFreqHoppingOffset","EmtcFreqHoppingSwitch","EmtcPdschPuschEnhSwitch","EmtcDynHarqAckDelayParam","EmtcDlSchStrategy","EmtcEnhancedVolteAlgoSw","EmtcInitialAggLvlAdjValue","EmtcInitialCqiAdjValue","EmtcSriRepUeMaxSriUsage","EmtcRachAlgoSwitch","UlEmtcAvailNbCount","EmtcAlgoExtSwitch"],"CellCeSchCfg":["LocalCellId","CoverageLevel","SIB1RepNum","PdschMaxNumRepModeA","PdschMaxNumRepModeB","PuschMaxNumRepModeA","PuschMaxNumRepModeB","MpdcchMaxNumRepPaging","SiTransEcr","PagingGroupNum"],"CellCeCfg":["LocalCellId","CoverageLevel","RachRsrpFstThd","RachRsrpSndThd","RachRsrpTrdThd"],"CeRachCfg":["LocalCellId","CoverageLevel","ContentionResolutionTimer","MaxNumPrbAttempt","PreambleRatio","PreambleRepetitionNum","RandomPreambleRatio","RachThldIncreaseCoeff","AdaptiveRachHighLoadThld"],"CellWttxParaCfg":["LocalCellId","MbbUserDlPrbUpLimit","MbbUserUlPrbUpLimit","PrbUpLimitCtrlMode","WbbOrMbbUserDefMode","WbbUserDlPrbUpLimit","WbbUserUlPrbUpLimit","DynCtrlMbbUePrbThld","DynCtrlUeCntHighPctThld","DynCtrlUeCntLowPctThld","IptvGuaranteeUserCount","WbbPerformanceOptSwitch","WbbMultiCarrierCoordA2Ofs","DlPrbUsageThld","UlPrbUsageThld","DlSchMaxDynWeight","UlSchMaxDynWeight","WbbResAllocCoeff","MbbCongestDelayThld"],"NbCellDynPwrShrPara":["LocalCellId","DlPrbUsageThld","StartTime","EndTime"],"DMIMOAlgo":["LocalCellId","DmimoA3RsrpOffset","DmimoJtCellRsrpDiffThld"],"CellSidelinkV2xCfg":["LocalCellId","SidelinkV2xCfgSwitch"],"CellEmergencyArea":["LocalCellId","EmergencyAreaId"],"CellLcsCfg":["LocalCellId","NbEcidPositioningUeCount","CellLcsSwitch"],"CellDynPowerSharing":["LocalCellId","DynamicPowerSharingSwitch","MaxPowerSharingRate","InterferenceControlSwitch","PowerAdjustmentMode","PwrInsuffTimeRateThld","PowerReductionAmount","PwrReductionDlPrbUsageThld"],"InterVendorMlbAlgo":["LocalCellId","DlCceUsageAdmissionThld","DlCceUsageOffset","DlPrbUsageAdmissionThld","PrbUsageOffset","RrcConnUeNumRateAdmThld","RrcConnUeNumRateOffset","RrcConnUeNumRateTrigThld","UlCceUsageAdmissionThld","UlCceUsageOffset","UlPrbUsageAdmissionThld","MlbEnhParamAdjustmentRange","MlbEnhParamRollbackEvalPrd"],"NrExternalCell":["Mcc","Mnc","GnodebId","CellId","DlArfcn","UlArfcnConfigInd","PhyCellId","Tac","AggregationAttribute","MasterPlmnReservedFlag","NrNetworkingOption","FrequencyBand","AdditionalFrequencyBand"],"NrNRelationship":["LocalCellId","Mcc","Mnc","GnodebId","CellId","BlindConfigIndicator","AggregationAttribute","NCellAdditionTime"],"NrScgFreqConfig":["PccDlEarfcn","ScgDlArfcn","ScgDlArfcnPriority","NsaDcB1ThldRsrp","NrB1TimeToTrigger","NsaDcSulB1ThldRsrp","AggregationAttribute","ForbiddenSpidGrpId","NsaDcLteNrSimulHoThld","NrB1ReportWaitingTimer","NsaDcB1ThldRsrq","ScgCovAdaptRsrpThld"],"EmtcSibConfig":["LocalCellId","EmtcSibId","EmtcSibPeriod"],"CellShortTtiAlgo":["LocalCellId","DlSrbgCntReservedForStti","SpucchFormat1And1aDeltaF","SpucchFormat1bDeltaF","SpucchRbCnt","UlSrbgCntReservedForStti","NttiSttiRbAdjStrategy","SpdcchRbCnt","BetaOfsSubslotAckIndex1","BetaOfsSubslotAckIndex2","BetaOfsSubslotCqiIndex","BetaOfsSubslotRiIndex1","SttiDlHarqMaxTxCnt","SttiSriPeriod","BetaOfsSubslotRiIndex2","PdcchCceCntReservedForStti","SttiAlgoSwitch","SttiEntryDlRbUsageThld","SttiEntryUlRbUsageThld","SttiEntryUlSinrThld","SttiPreallocationDuration","SttiPreallocationMinPeriod","SttiPreallocationSize","SttiUlHarqMaxTxCnt","SttiEntryDcchQualityHyst"],"CellMbsfnSfEnhConfig":["LocalCellId","SubframeAllocationMode","OneFrameAllocation","FourFrameAllocation","RadioFrameAllocPrd","RadioFrameAllocOfs"],"EnodebMtFlowControl":["HighPriUeMtFlowCtrlLevel","ChrFlowControlSwitch","SigLogMtFlowCtrlLevel","TrcLogMtFlowCtrlLevel","BasebandOmFlowCtrlThldCoef"],"CellAlgoExtSwitch":["LocalCellId","NbCellAlgoExtSwitch","AntennaSelectionAlgoSwitch","SpeedTestSwitch","UlCoverageEnhancementSw","WTTxAlgoSwitch","WttxMuMimoSwitch","HoAllowedSwitch","BeamAntennaExtensionSwitch","HeavyLoadPrfmOptSwitch","DlSchEnhSwitch","LnrSmartCarrierShutdownSw","AnrOptSwitch","LteInBandInterFreqDeploySw","UlSchEnhSwitch","LteBwCompatibilityOptSw","MeasOptAlgoExtSw","NCellAlgoSwitch","OperatorFunSwitch","CellRLOptSwitch","CellRecoveryTime"],"NbCellMultiPrbConfig":["LocalCellId","PrbDlScUsageDiffThld","PrbDlSubcarrierUsageThld","PrbUeNumberOffset","PrbUlScUsageDiffThld","PrbUlSubcarrierUsageThld","NbRfCarrierStrategy","MultiCarrierOptSwitch","NbMpruRfCarrierStrategy"],"CellIntrfCtrlParam":["LocalCellId","DlRbAllocationDirection","HighIntrfStateDuration","HighIntrfStateRbUsageThld","LowIntrfStateDuration","LowIntrfStateRbUsageThld"],"EmtcCeSchCfg":["LocalCellId","CoverageLevel","MpdcchInitRepNum","MpdcchInitRepNumType1Css","MpdcchMaxRepNum","PdschInitRepNum","PdschInitRepNumType1Css","PuschInitRepNum"],"ContigIntraBandCarr":["LocalCellId","ContigIntraBandCarrSw","FixedExclusiveResRate"],"CellMultiCarrUniSch":["LocalCellId","NonCaConnUeScsA1RsrpThld","ScellDeactvWaitingTimer","MobilAdaptCovDlSpctEffThld","MobilAdaptCovUlSpctEffThld","SccAdaptCovRsrpThld","UlTrafficVolumeThld","DlTrafficVolumeThld","FastMovingUeSccCfgInterval","AdaptCovLowFreqRsrpThld","AdaptCovRsrpThld","VgMdlBuildUlTrafficThld","CellMultiCarrUnifiedSchSw","ScellCapbScaleFactor","AdaptCovA4RsrpThld","AdaptCovRsrpThldOffset","AdaptCovPuschSinrThld","AdaptCovA4RsrpThldOfs","AdaptCovLowFreqRsrpThldOfs","ServiceDropRateBaseValue","DetectedLowFreqExtA2Thld","TrafficModeExitPeriodNum"],"VolteAlgoConfig":["LocalCellId","VolteOptSwitch","VoiceRbRsvRsrpThld","EpsFbUlActiveSchDataVol","EpsFbUlActiveSchMinPeriod","AsVolteDlPwrBoostSinrThld","SpsEnterCceThld","SpsExitCceThld","CceLoadSpsEffectiveMode","LinkQltyBasedDlSpsActvThld","LinkQltyBasedUlSpsActvThld","SpsPdschPwrBoostSinrThld","UlSpsMcsDecreaseIblerThld","VolteAnbrDlSchRbNumThld","VolteAnbrqProhibitTimer","VolteDlLowQualSinrThld","FastMovingUeUlLwSpsDataVol","VolteRanDelayBudget","VolteUeUlCaMgmtStrategy","VolteUeScgAddDelayTimer","DelayBudgetRptProhibitTmr","MoVoiceIdentDlSipHighThld","MoVoiceIdentDlSipLowThld","MoVoiceIdentUlSipHighThld","MoVoiceIdentUlSipLowThld","MTVoiceIdentDlSipHighThld","MTVoiceIdentDlSipLowThld","MTVoiceIdentUlSipHighThld","MTVoiceIdentUlSipLowThld","PoorSigQltyUeIdentRsrqThld","PoorSigQltyUeIdentRsrpThld","NCellStopSchTimeRatio","NeighborCellStopSchTime","AsVolteUlPowerOffset","DlCoSchPoorQltyUeIdentThld","AsDlHoSigSpsPktSize","AsVolteUlDataVolume","AsVolteUlAddlSchDataVolume","AsVolteUlMcsUpperLimit","AsUeUlHoAddlSchDataVolume","VolteOptExtSwitch","AsVolteBeforeActSchNum","AsVolteAfterActSchNum","AsVolteSchAvoidRBNum","UlCompnSchBaseTimeUptThld","VolteUeSccAddDelayTimer","VolteUlPrecSchCceUsageThld","VolteCceAlocHighFlRateThld","VolteUlSchWaitTimeThld","VoiceUeReleaseDelayTimer","VolteUeNumHighLoadThld","VolteCceAllcFilRatHighThld","CceUsageHighThld","VolteUeNumHighLoadOffset","VolteCceAlcFlRatHighOffset","CceUsageHighOffset","VolteGuaranteeArpBitValue","PoorVoltePdcchSinrOffset","VolteUlCceAllcFilRatHhThld"],"NsaDcAlgoParam":["DlDataSplitSnOffset","StopSplitTimeToTrigger","DlDataSplitPenaltyPeriod","StopSplitRateRatioThld","X2TransMaxRate","AbnDlDataSplitPenaltyPrd","HoNsaBandCombSelectPolicy","NsaDcAlgoSwitch","NsaDcBwDiffThld","NsaS1ProcConflCompatPolicy","FastMovUeNsaLteBwDiffThld","NsaLteBwDiffThld","LaaMeasGuaranteeTimer","NsaLteStableBwDiffThld","NsaDcAlgoExtSwitch","FastMovUeNsaDcBwDiffThld","NsaDcNrCaBwEvalInd","ScgFastAddUeType","LnrCoMeasLteMeasDuration"],"CellIntelAmcConfig":["LocalCellId","IntelligentAmcSwitch","DlPredErrorUpperLimit","DlDataCollectionInterval","DlModelMinUpdatePeriod","UlPredErrorUpperLimit"],"CellAutoShutdown":["LocalCellId","CellAutoShutdownSwitch","StartTime","StopTime"],"CellEdtConfig":["LocalCellId","EdtDlDataWaitingTimer","EdtEarlyContentionResMode","EdtMtSchToneNum","EdtSchStrategy","NumberofEdtTbsType","EdtAlgoSwitch"],"CellEnhCoverage":["LocalCellId","EnhChCoverageSw"],"CellSmartPwrLock":["LocalCellId","SmartPowerLockMode","PowerControlThreshold","AveragePowerMeasPeriod","LteSpsGrpId","SmartPwrLockAlgoSwitch","MaxAntAmplifyFactor","PwrDensityRefLevel"],"NbPrbDynamicMgmt":["LocalCellId","NbDlSubcarrierUsageOffset","NbDlSubcarrierUsageThld","NbLoadEstimationPeriod","NbPrachSubcarrierUsageThld","NbPrbDynMgmtAlgoSw","NbUlSubcarrierUsageOffset","NbUlSubcarrierUsageThld","PrbShrinkProtectionTimer"],"CellRfChnDynMuting":["LocalCellId","RfChnDynMutingAlgoSwitch","RfMuteDlHighLoadTtiNumThld","RfMuteDlPrbThld","RfRcyDlHighLoadTtiNumThld","RfRcyDlPrbThld","StartTime","StopTime","LowPwrRfDynMutingDlPwrThld","LowPwrRfDynMutingDlPrbThld","LowPwrRfDynMutingStartTime","LowPwrRfDynMutingStopTime","RfMuteNrDlHighLoadTtiThld","RfRcyNrDlHighLoadTtiThld"],"TaCounterParamGrp":["TaRangeIndex","TaStartValue","TaEndValue"],"EnodebPwrSavingAlgo":["DlPdcpFirstPktLatTarget","DlPerceivedRateTarget","EeCarrSelStartTime","EeCarrSelStopTime","PwrSavingAlgoSwitch","DormancySwitch","EeDataSplitStartTime","EeDataSplitStopTime","EeCarrSelMode","CellLoadFilterMode"],"CellWusConfig":["LocalCellId","WusAlgoSwitch","MaxNumOfDrxCycle","IdleDrxOffsetTime","IdleEdrxShortOffsetTime","IdleEdrxLongOffsetTime","MaxNumberOfPo","WusActualTxSfRatioThld"],"PimInterfSmartAvoid":["LocalCellId","PimAlgoSwitch","PimDlRbAvoidRatio","PimDlPwrReductionLevel","PimInterfThld","PimChnShutdownIntrfThld","PimDlPwrReductionThld"],"CellMetroAlgoPara":["LocalCellId","CbtcSwitch","CbtcLowLoadThld","CbtcHighLoadThld","CbtcPdcpFirstPktDelayMax","SpsAdaptRbHighRatio","SpsAdaptRbMidRatio","SpsAdaptRbLowRatio"],"CellTypeExt":["LocalCellId","WirelessFhCellFlag","DrsCellFlag"],"EnodebMpruEs":["MpruDormancyDlEarfcn","MpruDormancyDlPrbUsageThld","MpruDormancyMinimumRsrp","MpruDormancyStartTime","MpruDormancyStopTime","DormancyAlgoSwitch","SniffingTac","NoUeDurationThld","UeDetPrruDormancyStartTime","UeDetPrruDormancyEndTime"],"SymbolPwrSaving":["LocalCellId","StopBundlingDlTtiPrbThld","TrigBndlSchDlAvgPrbThld","MultiRatSymbolShutdownSw","SymbolShutdownEnhancedSw","MbsfnShutdownStartTime","MbsfnShutdownStopTime","CrsDynMutingStartTime","CrsDynMutingStopTime","CrsDynMutingSymbolNum"],"CellDlSchExtParam":["LocalCellId","DlMaxAmbrToken","DlMinAmbrToken","DlHeavyLoadOptPrbThld","DlCaDataSplitFactor","PccLoadThld","PccSccLoadRatioThld","AperiodicCqiTrigUeType","DlSchExtSwitch"],"EnodebRLAlgoConfig":["RLCaseType","RLMaxDuration"],"SpeedTurboParamGrp":["SpeedTurboParamGrpIndex","SpeedTurboParaGroupId","SpeedTurboDlIpPktSize","SpeedTurboIpPktNumThld","SpeedTurboIpPktSizeOffset","SpeedTurboTimeWindow","SpeedTurboUlIpPktSize","PktSizeDiffThld","SpeedTurboDetectIntvl","SpeedTurboIpPktNumHighThld","SpeedTurboKeepAliveTimer","SpdTurboUlIpPktSizeOffset","SpdTurboDlIpPktSizeOffset","SpdTurboIdentInterval","SpdTurboIdentMode","SpdTurboSecondParaGrpIndex"],"CellBtruncRacAlgo":["LocalCellId","BtruncRacAlgoSwitch","BtruncUlPRbUsageThld","BtruncDlPRbUsageThld"],"CellPwrSavingAlgo":["LocalCellId","PwrSavingAlgoSwitch","AvailableRemainingRbRatio","CarrierDynShutdownPh2Sw","IntelPcCrsPwrRdAmt","PwrRdDlPrbThld","PwrRcyDlPrbThld","PwrRdDlHiLdTtiNumThld","PwrRcyDlHiLdTtiNumThld","IntelPcWeakCovUserNumThld","IntelPcStartTime","IntelPcStopTime","IntelPcWeakCovRsrpThld"],"ALMFILTER":["AID","RTP","RTW","RTH","CTW","CTH"],"IPCLKLNK":["LN","ICPT","CN","SRN","SN","CIP","SIP","DM","DELAYTYPE","CLASSIDENTIFY","CLASS0","CLASS1","CLASS2","CLASS3","CNM","CMPST","PRI","PROFILETYPE","IPMODE","DEVTYPE","IPSYNCMODE","AUTOCMPSTSW","VRFIDX","PRIORITY1","PRIORITY2","MINSTEPSW","CLASSENHHOSW","CSSPSW"],"GNSS":["GN","CN","SRN","SN","WPOS","AGL","CABLE_LEN","MODE","PRI","POSCHECKSW","ANTMODE"],"IPPMSESSION":["IPPMSN","IPPMTYPE","BINDPATH","VRFIDX","LOCALIP","PEERIP","IPPMDSCP","DIR","ASSOCIATEUPPATHPLR","CTRLMODE"],"RatFreqPriorityGroup":["RatFreqPriorityGroupId","RatType","DlEarfcn","Priority","InterFreqUeNumOffloadThd","UeNumOffloadProhibitThd","InterRatUeNumOffloadThd","ConnFreqPriority","CovBasedHoEventType","CovInterFreqHoRsrpThldOfs","CovInterFreqHoRsrqThldOfs","CovIFHoA5Thld1RsrpOfs","CovIFHoA5Thld1RsrqOfs","CovIFHoRsrpTimeToTrig","CovIFHoRsrqTimeToTrig","MeasPriorityForFreqPriHo","AggregationAttribute"],"UtranNFreq":["LocalCellId","UtranDlArfcn","UtranVersion","UtranFddTddType","Qqualmin","UtranUlArfcnCfgInd","CellReselPriorityCfgInd","CellReselPriority","PmaxUtran","OffsetFreq","QRxLevMin","ThreshXHigh","ThreshXLow","ThreshXHighQ","ThreshXLowQ","PsPriority","CsPriority","ConnFreqPriority","CsPsMixedPriority","ContinuCoverageIndication","MlbFreqPriority","MasterBandFlag","UtranRanSharingInd","AnrInd","SrvccPriority","ULSharedFreqInd","MlbTargetInd","UtranFreqHighSpeedFlag"],"UtranExternalCell":["Mcc","Mnc","RncId","CellId","UtranDlArfcn","UtranUlArfcnCfgInd","UtranUlArfcn","UtranFddTddType","RacCfgInd","Rac","PScrambCode","Lac","CellName","CsPsHOInd","RoamingAreaHoInd","AnrFlag","CtrlMode"],"UtranNCell":["LocalCellId","Mcc","Mnc","RncId","CellId","NoHoFlag","NoRmvFlag","AnrFlag","BlindHoPriority","CellMeasPriority","OverlapInd","NCellMeasPriority","LocalCellName","NeighbourCellName","CtrlMode","NCellAdditionTime"],"CellReselToNr":["LocalCellId","NrCellReselectionTimer"],"ALMCURCFG":["AID","ALVL","ASS","SHLDFLG"],"RRU":["CN","SRN","SN","TP","RCN","PS","RT","RN","ADMSTATE","ALMPROCSW","ALMPROCTHRHLD","VSWRALMVALEXTSW","ALMTHRHLD","RS","RXNUM","TXNUM","IFFREQ","RFDS","FMBWH","LCPSW","FLAG","RFCONNTYPE","DORMANCYSW","PSGID","PIM3CFGSW","PAEFFSWITCH","SCR","RXFREQBANDMUTUALSW","REMOTEFLAG","RFDCPWROFFALMDETECTSW","LEDSW","RFTXSIGNDETECTSW","CUSTOMEDRFSPECSW","CIRCUITBREAKERVALUE","DCUVADSW","HPBW","LOCALRS","TEMPERATUREALMDETENHSW","HIGHTEMPPRETHLD","CALPORTCONSTATUS","RXHWALMDETECTSW","MNTMODE"],"RET":["DEVICENO","RETTYPE","POLARTYPE","SCENARIO","SUBUNITNUM","ANTENNAFORM","CTRLCN","CTRLSRN","CTRLSN","VENDORCODE","SERIALNO"],"RETSUBUNIT":["DEVICENO","SUBUNITNO","CONNCN1","CONNPN1","CONNCN2","CONNPN2","TILT","AER","SUBNAME","ANTENNAARRAYTYPE"],"RETDEVICEDATA":["DEVICENO","SUBUNITNO","BEARING","TILT","BAND1","BAND2","BAND3","BAND4"],"RETPORT":["CN","SRN","SN","PN","PWRSWITCH","THRESHOLDTYPE","UOTHD","UCTHD","OOTHD","OCTHD"],"CaGroupSCellCfg":["LocalCellId","SCelleNodeBId","SCellLocalCellId","SCellBlindCfgFlag","SCellPriority","SCellA4Offset","SCellA2Offset","SpidGrpId"],"SccFreqCfg":["PccDlEarfcn","SccDlEarfcn","SccPriority","SccA2Offset","SccA4Offset","BlindScellAddThd","BlindScellDelThd","CtrlMode","SpidGrpId","SccA2RsrpThldExtendedOfs","CnOperatorList","UlSpidGrpId"],"Prb":["LocalCellId","PrbId","DeployMode","WorkMode","FreqBand","UlEarfcnCfgInd","UlEarfcn","UlFreqOffset","DlEarfcn","DlFreqOffset","LteBandWidth","LteDlEarfcn","AnchorCarrierFlag","NprsParaGroupId","PrachCoverageLevelType","LteDlRbIndex","LteUlRbIndex","NbDynamicPrbMode","NrCellGbCfgInd"],"UlGuardBandCfg":["LocalCellId","PrbId","HighFreqGuardBand","LowFreqGuardBand","NprachNpuschGuardBand"],"EutranExternalCellPlmn":["Mcc","Mnc","eNodeBId","CellId","ShareMcc","ShareMnc"],"UtranExternalCellPlmn":["Mcc","Mnc","RncId","CellId","ShareMcc","ShareMnc"],"CaGroup":["CaGroupId","CaGroupTypeInd","CnOperatorList"],"PrbRachCeConfig":["LocalCellId","PrbId","CoverageLevel","PrachTransmissionPeriod","PrachSubcarrierOffset","PrachRepetitionCount","PrachStartTime","PrachDetectionThld","PrachProbabilityForAnchor","PrachSubcarrierNumber","PrachCbraSubcarrierNumber","BackoffHighLoadThld","BackoffLowLoadThld","EdtPrachSubcarrierOffset","PrachAlgoSw","MtNprachRangeMsg3InitTone"],"PrbPdcchCeConfig":["LocalCellId","PrbId","CoverageLevel","PdcchMaxRepetitionCnt","PdcchPeriodFactor","PdcchTransRptCntFactor","PdcchOffset","ConsecutiveAckNackCount","WusInitialTransRptCount"],"PrbUlSchCeAlgo":["LocalCellId","PrbId","CoverageLevel","UlInitialMcs","UlInitialTransRptCount","AckNackTransRptCount","AckNackTransRptCountMsg4","NbLogicChSrProhibitTimer","NbBsrRetransmissionTimer","InitialMsg3Mcs","UlSchDurationProportion","UlSpsExtInactivityTimer","UlSpsInactivityTimer","UlSpsInterval","EdtMaxTbs","EdtMsg3Mcs","EdtUlTransRptCount"],"PrbDlSchCeAlgo":["LocalCellId","PrbId","CoverageLevel","DlInitialTransRptCount","DlInitialMcs","UuMessageWaitingTimer","DlSchDurationProportion","PwrDiffThld","DlAmcMcsAdjustStep","DlAmcPlAdjustStep","DlRsrpThld"],"EuPrbSectorEqm":["LocalCellId","PrbId","SectorEqmId","ReferenceSignalPwr","BasebandEqmId","AutoConfigFlag","NprsId"],"PrbDlGapConfig":["LocalCellId","PrbId","DlGapDurationCoeff","DlGapPeriod","DlGapThreshold"],"PrbSchConfig":["LocalCellId","PrbId","MaxNumRepetitionForPaging","DlSchedulingSwitch","NbDlBitmapSize","NbDlBitmap10","NbDlBitmap30","PrbIndexOfDlPdcchCarrier","PagingWeight","DlSubcarrierUsageOffset","UlSubcarrierUsageOffset","WusMaxDurationFactor"]},"18":{"WEBLMT":["POLICY","SSLVER","IDLETIMEOUT","MAXLIFETIME","IDLEFORCESW"],"NE":["LOCATION","SWVERSION","NERMVERSION","INTERFACEID","PRODUCTVERSION","LMTVERSION","DID","SITENAME","NENAME","CLOUDBBID"],"EQUIPMENT":["BATIMS","PAE","DCUSDRENHSW","STAGGEREDPOWERSWITCH","CPRIMUXEXTSW","BBPDORMSFPCHKSW","MAXRAMDORMANCYWAITTIME","DEEPDORMANCYCFGCHKSW","RFPWRABNORMALPROTECTSW","ALDCFGMODE","HWFLTSELFHEALSW","DVAS","ODIID","DCALMSW","APST","NPST","SDRCONNSW","AUTOCPRIRESDEFRAGSW","PWRFAILOMCONNENHSW","EQUIPMENTTY","PSUFP","PROTOCOL","SMARTTRX","ESN","SDBBLSD"],"LOCATION":["LOCATIONNAME","ALTITUDE","CITY","GCDF","LATITUDEDEGFORMAT","LOCATIONID","LONGITUDEDEGFORMAT","RANGE","REGION","PRECISE","MODE","LOCATIONTYPE"],"CABINET":["CN","TYPE","DESC"],"BBP":["CN","SRN","SN","TYPE","OVERLOADALMRPTTHLD","OVERLOADALMCLRTHLD","WM","ADMSTATE","HCE","CCNE","BBWS","SRT","CPRIITFTYPE","CELLDEPLOY","EXFUNCSW","FRAMEOFFSETMODE","PWRSVGSW","LTEFLEXSPECSW","CPRIEX"],"DEVIP":["CN","SRN","SN","SBT","PT","PN","VRFIDX","IP","MASK","BORROWIFIP","USERLABEL","CTRLMODE"],"TASM":["SRCNO","CLKSRC","MODE","ALGORITHM","SYNMODE","CLKSYNCMODE","HOLDINGDURATION","BKPMODE","QL","ATRSW","FLAG","GSM_FBOFFSET","SYSCLKSRC","CLOUDSRC","FRAMESYNCSW","GSMFRAMESYNCSW","ENSYSCLKCHKSW","FNSYNCSW","LEAPSECONDSCHGDATE","LEAPSECONDSCHGTIME","CRTGPSTOUTCLEAPSECONDS","NEXTGPSTOUTCLEAPSECONDS","LPFNSYNCSW","MSCHANGEOPTSW","PDALMTHD","LOOSETIME","ECPRIDEMULLOCKSW","MSCLKJOINTDIAGSW","FIXEDMS","MSCLKDIAGPROCESSSW","PEERCLKBKUPSW","PDHOTHD"],"SSL":["CONNTYPE","AUTHMODE","RENEGO","RENEGOINTERVAL","LOWESTCSLEVEL","VERSION","RRUAUTHMODE","RRUHWCERTAUTHSW","POLICYID","AUTHMETH","TRUSTGROUPID"],"RFU":["CN","SRN","SN","TP","RCN","PS","RT","ADMSTATE","ALMPROCSW","ALMPROCTHRHLD","ALMTHRHLD","RS","RXNUM","TXNUM","IFFREQ","RFDS","FMBWH","LCPSW","FLAG","RFCONNTYPE","DORMANCYSW","DORMANCYSTARTTIME","DORMANCYSTOPTIME","DORMANCYTIMER","CUSTOMDORMANCYSTDSW","DORMANCYSTD","PSGID","PAEFFSWITCH","SCR","RXFREQBANDMUTUALSW","LEDSW","WIFISW","RFTXSIGNDETECTSW","CUSTOMEDRFSPECSW","TEMPERATUREALMDETENHSW","RXHWALMDETECTSW","MNTMODE"],"USB":["CN","SRN","SN","PN","SWITCH"],"PORTPOLICY":["USBACCESSSECPOLICY"],"TUNNEL":["SCN","SSRN","SSN","TUNNELID","DCN","DSRN","DSN","TUNNELTYPE"],"IPRT":["RTIDX","CN","SRN","SN","SBT","RTTYPE","IFT","IFNO","VRFIDX","DSTIP","DSTMASK","NEXTHOP","MTUSWITCH","PREF","DESCRI"],"CERTMK":["APPCERT","CASW"],"IKECFG":["IKEKLI","IKEKLT","NATKLI","DSCP","IPSECSWITCHBACK","IPSECSBWAITTIME","IPSECSBRANDTIME","IPSECSOWAITTIME","IPSECSORANDTIME","IPSECBINDMODE"],"GTRANSPARA":["LPSCHSW","RATECFGTYPE","SBTIME","ARPAGINGTIME","MODE","OAMTYPE","BYPASSSWITCH","STATUS","OMCHSWITCHBACK","CPLBSW","CPLISTENINGMODE","SCTPRTRPTSW","DIRECTIPSECPRIMATCHSW","TRANSCFGMODE","IPERRFRMSW","VLANID","FORWARDMODE","SAMEPORTFORWARDSW","ONLYOMIP","DNSPRD","EPOBJAUTOCFGSW","EPCFGMODE","MODELSELECT"],"RrcConnStateTimer":["T302","T320ForLoadBalance","T304ForEutran","T304ForGeran","T320ForOther","FilterReptRrcConnReqTimer","UlSynTimerDynDrx","BtruncInactiveTimer","RrcConnRelTimer","DRXRrcConnRelTimerOffset","SRLTERrcConnRelTimerOffset","ExtendedWaitTime","PowerPrefIndicationTimer","ReptRrcReestProtectTimer","OutOfSyncRelTimerOffset","BwPreferenceIndTimer","VoiceUeReleaseDelayTimer","EmtcRrcConnRelTimerOffset","OverheatingIndProhibitTmr"],"MultiCarrUnifiedSch":["IntraFreqMeasA3TimeToTrig","MultiCarrierUnifiedSchSw","VgModelPredHoMeasRsrpThld","VgModelPredSccMeasRsrpThld","CarrierCapabilityHysteresis","GFactorThldForHoTrgCell","VgMdlPredNecHoMeasRsrpThld","FastMovingUeCarrCapbHyst","ScsFastMovingUeJudgeMode","BandwidthHysteresis","UlCarrierCapabilityHyst","PredictiveCapbGainThld","PreBalancingLoadRatioThld","MultiCarrierUnifiedSchEnSw","GFactorThldForLowFreqHoTrg","FastMovingUeGuaranteeTimer"],"GlobalProcSwitch":["X2SonSetupSwitch","X2SonLinkSetupType","LcgProfile","RncPoolHoRimSwitch","UuMsgSimulSendSwitch","TargetOpBasedX2Switch","X2SonTNLSelectMode","UtranLoadTransChan","S1HoInDataFwdSwitch","InterRatLinkSetupSwitch","X2SonDeleteTimer","RimCodingPolicy","L2GUHoWithLCapSwitch","DiffOpWithSameMmecSwitch","PeerReqBasedX2DelSwitch","UlPdcpSduRcvStatSendSwitch","ProtocolMsgOptSwitch","X2ServedCellType","EnbTrigMmeLoadRebalSwitch","UeRelReSynTimes","UeRelChkLostSwitch","UeLinkAbnormalDetectSwitch","S1DefaultPagingDrxSelect","EnhancedPhrRptCtrlSw","EutranLoadTransSwitch","ProtocolSupportSwitch","PreferSigExtend","MmeSelectProcSwitch","S1OfflineCommitSwitch","ProtocolCompatibilitySw","X2SctpEstType","X2SonDeleteSwitch","X2SonDeleteTimerforX2Fault","X2SonDeleteTimerforX2Usage","X2SonDeleteHoInNumThd","X2SonDeleteHoOutNumThd","VoipWithGapMode","IntraEnodebHoStaticSw","MaxSyncUserNumPerBbi","X2SetupFailureTimetoWait","X2SetupFailureNumThd","X2SetupFailureNumTimer","eX2AutoDeleteSwitch","eX2AutoDeleteTimerforFault","X2SonDeleteMode","X2SonSetupNumThd","X2SonSetupTimer","SecKeyRecfgSwitch","X2BasedUptENodeBPolicy","MMEDomNameMode","X2BasedUptNcellCfgSwitch","HoProcCtrlSwitch","RrcReestOptSwitch","S1MMESonSwitch","CtrlMsgFwdType","PrivateMdtUeSelSwitch","QciUpdParaCheckSwitch","UeCompatSwitch","S1MmePrivFeatureInd","SctpAbortSmoothSwitch","CsfbFlowOptSwitch","X2InitFailDelSwitch","X2DynBlacklistAgingTimer","eX2AutoSetupSwitch","eX2DynBlackListSwitch","eX2DynBlackListAgingTimer","RrcConnReqStatSwitch","RimFirstMultiReportSwitch","UuMsgTimeOutRelCause","S1FaultSelfRecoverySwitch","ItfTypeForNonIdealModeServ","SigPoolOptPolicy","EnhancedRRCReestProtectThd","S1DefaultPagingDrxForNb","X2SonSecMode","ProcTypeForNonIdealServData","Ex2DeleteTimerForEx2Usage","SinglePlmnHostSplitSwitch","InterfaceSetupPolicySw","InitMsgProtectThld","ProtocolMsgOptExtSwitch","InitMsgRatioThldDT","InitMsgRatioThldHighPri","InitMsgRatioThldMoData","InitMsgRatioThldMoSig","InactvtyTmrExpnProcStrat","HoErabConflProcessingStrat","InterRatPowerSharingTime","NbRrcConnPunishmentThld","EmtcRrcConnPunishmentThld","LteRrcConnPunishmentThld","NonIdealModeCoordServQci","InterEnodebX2SpecExcluRate","X2SpecSharingSw","LteNrPowerSharingTime","UeEutraCapbIeSizeThld","S1FaultCellDeactWaitTime","EpsFbHoInUeCapbQryDelay","MoVoiceCallUeCapbQryDelay","PimInterfDetectInterval","PimInterfDetectStartTime","PimInterfDetectDuration"],"EnodebAlgoExtSwitch":["ExtendedQciMappingIndex","X2SonDeleteGnbAddCntThld","X2SonDelTimerForLNX2Fault","X2SonDelTimerForLNX2Usage","IpEntryDetectionInterval","IpExitDetectionTimes","ProtocolCompatibilityExtSw","Conn5gcnConfig","NsaDcAlgoSwitch","NsaProtocolCompatSw","NrScgReleaseProtectTmr","NrScgBlindConfigProtectTmr","X2NsaCounterPeriod","NrScgInactivityRelStrategy","WaitNsaDcUePdcpStsRptTmr","MultiNetworkingOptionOptSw","ManaulCellDeaCounterRsvSw","GnbX2InitFailDelSwitch","GnbX2DynBlklistAgingTimer","NrHandoverAlgoSwitch","NetworkPrfmOptSwitch","PdcpHoTransMaxRate","LteToNrPlmnSelectionMode","UlPdcpSnAbnDetThld","UlPdcpSnOutRoWinPktNumThld","UlAbnPdcpSnPktNumThld","ReinforcementLearningMode","AnrOptSwitch","RelayEnhSwitch","CaAlgoSwitch","NrMfbiAlgoSwitch","NsaS1ProcConflictOptTmr","BrdResRecycleSw"],"S1Interface":["S1InterfaceId","S1CpBearerId","CnOperatorId","MmeRelease","S1InterfaceIsBlock","CtrlMode","AutoCfgFlag","Priority","CnOpSharingGroupId"],"CaMgtCfg":["LocalCellId","CarrAggrA2ThdRsrp","CarrAggrA4ThdRsrp","CarrierMgtSwitch","ActiveBufferLenThd","DeactiveBufferLenThd","ActiveBufferDelayThd","DeactiveThroughputThd","CarrAggrA6Offset","SCellAgingTime","CaA6ReportAmount","CaA6ReportInterval","SccDeactCqiThd","SccCfgInterval","CellCaAlgoSwitch","UlCaActiveTimeToTrigger","MeasCycleSCell","CellMaxPccNumber","PccUserNumberOffloadThd","EnhancedPccAnchorA1ThdRsrp","AddedMeasCfg","BlindScellSampleNum","OptMode","SleepPeriod","StatPeriod","RelaxedBHSccDeactCqiThd","RelaxedBackhaulCaMaxCcNum","DisCloudBBCaMaxCcNum","CaA2TimeToTrigger","CaA6TimeToTrigger","CaA1TimeToTrigger","CaA4TimeToTrigger","SccQuietTime","FTRelaxedBHCaDLMaxCcNum","FddTddCaUlMaxCcNum","FddTddCaDlMaxCcNum","FTCA2CCAnchorPolicy","FTCAMultiCCAnchorPolicy","UlHeavyTrafficMlbTFCAOptSw","SccReactivationTime","FTRelaxedBHCaUlMaxCcNum","RelaxedBHCaUlMaxCcNum","CaTrafficDirectionPref","CaMimoPriorityStrategySw","EnhancedSccSelA1ThldRsrp","FastScellSelAftScellRmvSw","SrsBasedLowEffSinrThld","RsrpOffset","SpectrumCoordSinrThld","MinDlAvgToBeScheduledUeNum","SmartCaPccAnchoringHyst","ScellHeavyLoadUeNumThld","CellCaAlgoExtSwitch","CaPreallocationSccUeCount","MassiveMimoGainCoefficient","ScellNoActivationUeNumThld","HLUeCntThldForScellConfig","CaSccFreqMeasOptSw","VolteCaA2RsrpThld","MinRsvRouteNumberForLAA","HighLoadCellTypeNotAsScell","SccDetectCqiDecreaseStep","RelaxedBhSccDlTargetIbler","CaRouteConfigPenaltyWeight","CaRouteConfigPenaltyOfs","UlCaA1RsrpThld","UlCaA2RsrpThld","UlCaLargePacketDataVoThld","FddTddCaMaxFrameOfsDiff"],"CellHoParaCfg":["LocalCellId","BlindHoA1A2ThdRsrp","BlindHoA1A2ThdRsrq","HighSpeedThreshold","HoModeSwitch","SrvccHoOptSwitch","UlBadQualHoMcsThd","UlBadQualHoIblerThd","SpeedEvaluatedPeriod","SpeedEvaluatedNum","L2UCsfbMRProMode","CsfbMRWaitingTimer","CellHoAlgoSwitch","SpeedEvaluatedNumForFastUe","HoUseInactiveTimerSwitch","HSCellSleepUserNum","LowSpeedUsersSelProTimer","HSCellHoInProtectTimer","FlashSrvccSwitch","UlPoorCoverPathLossThd","UlPoorCoverSinrThd","Qci1PlrThldForVolteQualHo","VolteQualPktLossPeriod","HoMrDelayTimerQci1","VoLTEQualityHoAlgoSwitch","HighSpeedUeJudgeMode","RingingMsgCheckSw","SrvccMrDelayTimer","VolteQualIfHoQci1PlrThld","VolteQualRecoveryQci1PlrThld","CovBasedIntraRatMeasTime","InterRatUuHoFailRetryTimes","EutranFilterCoeffRsrp","EutranFilterCoeffRsrq","BlindRedirA1A2ThldRsrpCeA","BlindRedirA1A2ThldRsrqCeA","InterRatMrDelayTimer","ServBasedNrMeasTimer","CqiBasedInterFreqHoThld","VolteHoNrDelayTimer","IntraEnbFreqPriHoDlPrbThld","IntraEnbFreqPriHoUlPrbThld","ServBasedNrB1RptWaitingTmr","UlBadQualEnhHoSpctEffThld","NrB1FastHoThldOffset","EngineeringTstBlindHoMode","NrResOptHoInProtectTmr"],"InterFreqHoGroup":["LocalCellId","InterFreqHoGroupId","InterFreqHoA1A2Hyst","InterFreqHoA1A2TimeToTrig","InterFreqHoA1ThdRsrp","InterFreqHoA1ThdRsrq","InterFreqHoA2ThdRsrp","InterFreqHoA2ThdRsrq","InterFreqHoA4Hyst","InterFreqHoA4ThdRsrp","InterFreqHoA4ThdRsrq","InterFreqHoA4TimeToTrig","InterFreqLoadBasedHoA4ThdRsrp","InterFreqLoadBasedHoA4ThdRsrq","FreqPriInterFreqHoA1ThdRsrp","FreqPriInterFreqHoA1ThdRsrq","InterFreqHoA3Offset","A3InterFreqHoA1ThdRsrp","A3InterFreqHoA2ThdRsrp","FreqPriInterFreqHoA2ThdRsrp","FreqPriInterFreqHoA2ThdRsrq","InterFreqMlbA1A2ThdRsrp","InterFreqHoA5Thd1Rsrp","InterFreqHoA5Thd1Rsrq","SrvReqHoA4ThdRsrp","SrvReqHoA4ThdRsrq","MlbInterFreqHoA5Thd1Rsrp","MlbInterFreqHoA5Thd1Rsrq","UlBadQualHoA4Offset","A3InterFreqHoA1ThdRsrq","A3InterFreqHoA2ThdRsrq","UlHeavyTrafficMlbA4ThdRsrp","UlHeavyTrafficMlbA4ThdRsrq","InterFreqHoA1ThdRsrpCE","InterFreqHoA2ThdRsrpCE","MmLoadSteeringA4ThldRsrp","InterFreqHoA4ThldRsrpForCe","A3InterFreqHoA2ThldRsrpCeA","A3InterFreqHoA2ThldRsrqCeA","InterFreqHoA2ThldRsrqCeA","InterFreqHoA4ThldRsrqCeA","InterFreqHoA3TimeToTrig","InterFreqServHoA2ThldRsrp","InterFreqServHoA2ThldRsrq","InterFreqHoA3RsrqOffset"],"CellQciPara":["LocalCellId","Qci","InterFreqHoGroupId","InterRatHoCdmaHrpdGroupId","InterRatHoCommGroupId","InterRatHoGeranGroupId","InterRatHoUtranGroupId","IntraFreqHoGroupId","DrxParaGroupId","SriPeriod","RlfTimerConstCfgInd","TrafficRelDelay","QciPriorityForHo","MlbQciGroupId","PreallocationParaGroupId","QciPriorityForDrx","QciAlgoSwitch","QciEutranFreqRelationId","QciUtranFreqRelationId","QciGeranFreqRelationId","EmtcModeADrxParaGroupId","EmtcModeBDrxParaGroupId","ServiceFlag","DlAmbrLimitFactor","QciAmbrLimitFlag","UlAmbrLimitFactor","CongestionThreshold","HandoverAdmissionThreshold","InitDlTargetIbler","SinrAdjustTargetIbler","EmtcSriPeriod","MaxQueueDuration","UsUeControlRate","QciPdcchSinrOffset","DecreaseInNackCqiAdj","CeuUlPathLossThld","NrHoParamGroupId","QciSinrThldForTrigTtibB","LowLatencyFlag","NsaDcDefaultBearerMode","LowDelayCeuPreallocOptThld","LowDelayUeSrSchMinDataVol","NsaDcGeranHoGroupId","NsaDcInterFreqHoGroupId","NsaDcInterRatHoCommGroupId","NsaDcIntraFreqHoGroupId","NsaDcUtranHoGroupId","NsaDcOptSwitch","NsaDcDrxParaGroupId","UlHarqMaxTxNum","EmtcModeACl0DrxParaGroupId","EmtcModeBCl2DrxParaGroupId","NsaDcQciParamGroupId","MaximumNumberOfCarriers","ServReselTrgDlEarfcn"],"QciPara":["Qci","UlschPriorityFactor","DlschPriorityFactor","UlMinGbr","DlMinGbr","PreAllocationWeight","InterRatPolicyCfgGroupId","PrioritisedBitRate","LogicalChannelPriority","RlcPdcpParaGroupId","FlowCtrlType","UeInactiveTimerForQci","UlSynTimerForQci","UeInactivityTimerDynDrxQci","UeInactiveTimerPri","EmtcModeARlcParaGroupId","EmtcModeBRlcParaGroupId","NbRlcPdcpParaGroupId","CiotUeInactiveTimer","RlcModeReconfigSwitch","QciSpecificBestEffortGbr","NbCe0RlcPdcpParaGroupId","NbCe1RlcPdcpParaGroupId","PdcpSnSizeReconfigSwitch","UlMinGbrForModeA","DlMinGbrForModeA","UlMinGbrForModeB","DlMinGbrForModeB","UlForwardPacketWaitTimer","NbUeMobility","NbUeRaiActivationFlag","DrxParaGroupId","ShortTtiRlcParamGroupId","NsaDcRlcPdcpParamGroupId","PdcpDiscardTimerReconfigSw","Eutra5gcRlcPdcpParamGrpId","OLDscpTransparentTransSw","NbSchPriWeightingFactor","EmtcModeACl0RlcParaGroupId","EmtcModeBCl2RlcParaGroupId","AggregationAttribute"],"CellMimoParaCfg":["LocalCellId","MimoAdaptiveSwitch","FixedMimoMode","InitialMimoType","MimoSwitch","MuPairingGainThldForTm9","MuPairingMcsThldForTm9","PrbRatioThldForTm9SuMimo","MuMimoMaxPairLayer","MuMimoWeightAdjStrategy","McsIndexThldForAdaptTm9","PairingProbThldForAdaptTm9","HighOrderMimoPairingStrat","RanSharingSchOptSwitch","MuMimoPairingStrategy","HighOrderMuPairingMcsThld","DlTurboPilotCompatIdentTime","DlTurboPilotCompatUeA3Ofs","MimoTmAdaptSpctEffHyst","MimoTmAdaptDecisionPeriod","MimoTmAdaptRank1RateThld","Tm4SmartBfCellSpctEffThld","Tm4SmartBfTransTimeThld","TurboPilotPowerOffset"],"eNodeBUSParaCfg":["UsStrategy","UsUeInactiveTimer","IPDetectInterval","UsUeDlPriorityFactor","UsLPktUlschPriFactor","UsSPktUlschPriFactor","UsUESTMSIKeepAliveTimer","BigPackageIdentify","UlDlUsUserDetectPeriod","UsNbUeStatusResponseTimer","NbUsUeSchPriWeightFactor","UsUeExitDetectionTimes","IpBasedUsIdentStartTime","IpBasedUsIdentValidPeriod","NsaDcUsUeSplitStrategy"],"NsaDcMgmtConfig":["LocalCellId","NsaDcAlgoSwitch","NsaDcUeMcgUlAmbrRatio","ScgAdditionBufferDelayThld","ScgAdditionBufferLenThld","ScgAdditionInterval","NrDataVolumeRptCfg","NsaDcUeMcgUlMaximumPower","NsaDcUeScgUlMaximumPower","NsaTdmPcTrigSinrThld","UpperLayerIndicationSwitch","NsaDcLteScellActBfrDelThld","NsaDcLteScellActBfrLenThld","NsaDcPccAnchoringPolicy","VolteUeScgMgmtStrategy","UlQualityThldForScgRelease","VoltePlrThldForScgRelease","NsaDcUePreUserCntThld","HarmonicIntrfAvoidRange","UserNumberHighLoadThld","ImdIntrfFreqAvoidanceType","NsaDcUeLteFunActivationSw","NsaDcPccAnchorA1RsrpThld","NsaDcLteScellConfigIntvl","NsaDcLteScellMeasDuration","PdcpSnOffsetSwitch","IdleModeNsaPccAnchorPolicy","NsaDcFastRetransTrigThld","MeasGapSharingScheme","NsaDcUlPathToLteRateCoeff","NsaDcUlPathToNrRateCoeff","NsaDcAlgoExtSwitch","NsaDcScgAdditionPolicy","ScgAddPenaltyPeriodCount","NsaDcDlSplitLteInitRate","NsaDcDlSplitNrInitRate","DlDataSplitDelayThld","NsaDcDlSplitRlcRate","ExceptionTimesThld","FirstAckRlcPduDelayThld","PerceivedRateThld","ShortPrdNoTfcScgAddIntvl","SaToNsaPccActiveUeNumThld","SaToNsaPccUlIntrfThld","SaToNsaPccUlPrbUsageThld","ScgAddPenaltyDuration","NsaUlCaA2RsrpThld","NsaUlCaA1RsrpThld","NsaLteSCellDeactBfrLenThld","NsaLteSCellDeactThptThld","NsaUlBfrLenThld","PcellA1RsrpThld","PcellA2RsrpThld","ScgRelFreqMeasPunishTimer"],"CellResel":["LocalCellId","Qhyst","SpeedDepReselCfgInd","TEvaluation","THystNormal","NCellChangeMedium","NCellChangeHigh","QHystSfMedium","QHystSfHigh","SNonIntraSearchCfgInd","SNonIntraSearch","ThrshServLow","CellReselPriority","QRxLevMin","PMaxCfgInd","PMax","SIntraSearchCfgInd","SIntraSearch","MeasBandWidthCfgInd","TReselEutran","SpeedStateSfCfgInd","TReselEutranSfMedium","TReselEutranSfHigh","NeighCellConfig","PresenceAntennaPort1","SIntraSearchQ","SNonIntraSearchQ","ThrshServLowQCfgInd","QQualMinCfgInd","QQualMin","TReselForNb","TReselInterFreqForNb","TReselEutranCE","EmtcCellReselPriority","PwrOffsetForReselToIntraNb","QQualMinForCeModeA","QQualMinForCeModeB","QRxLevMinForCeModeA","QRxLevMinForCeModeB","NbReselRelaxedMonMeasThld"],"CellOp":["LocalCellId","TrackingAreaId","CellReservedForOp","OpUlRbUsedRatio","OpDlRbUsedRatio","MMECfgNum","OpUeNumRatio","OpPttUlRbHighThd","OpPttUlRbLowThd","OpPttDlRbHighThd","OpPttDlRbLowThd","OpNonGbrResourceRatio","OperatorPlmnRoundPeriod","OpResourceGroupIndex","RatFreqPriorityGroupId","UlAmrcMode","RbSharingRatioWithOtherOp","OpLevelMlbThldAdjValue","NsaDcRatFreqPriorityGrpId","OpMaxAvailableRbRatio","NsaDcB1RsrpThldOffset"],"CellSiMap":["LocalCellId","SiMapSwitch","Sib2Period","Sib3Period","Sib4Period","Sib5Period","Sib6Period","Sib7Period","Sib8Period","Sib10Period","Sib11Period","EtwsPnDuration","EtwsSnOverlapPolicy","EtwsPnOverlapPolicy","Sib12Period","SiTransEcr","Sib13Period","Sib15Period","Sib16Period","SibTransCtrlSwitch","SiSwitch","SiSchResRatio","SibUpdOptSwitch","Sib14Period","NbSib1RepetitionNum","NbSib2Period","NbSib3Period","NbSib4Period","NbSib5Period","NbSib14Period","NbSib16Period","SidelinkV2xSib21Period","MibRepetitionCtrlOptSwitch","NbSib22Period","Sib24Period","HighPrecisionTimeServingSw","Sib25Period","NbSib14HoldingTime","Sib32Period"],"CellRfShutdown":["LocalCellId","RfShutdownSwitch","StartTime","StopTime","RsPwrAdjOffset","DlPrbThd","UlPrbThd","DlPrbOffset","UlPrbOffset","UENumThd","RfShutdownJudgingPolicy","RfChnShutdownPwrCheckSw","MultiRatJointChnShutdownSw","PenaltyDuration","RfShutdownAlgoSwitch","TimePolicyId"],"CellShutdown":["LocalCellId","CellShutdownSwitch","StartTime","StopTime","DlPrbThd","DlPrbOffset","UlPrbThd","UlPrbOffset","ForceShutdownUENumThd","PunishTime","CarrierDynShutdownPrbOfs","CarrierShutdownEnhancedSw","CarrDynShutdnCrsMutingNum","InterBbuCarrierShutdownSw","UENumThd","CarrShutdownTrigJudgePrd","CarrShutdownExitJudgePrd","TimePolicyId"],"eUCellSectorEqm":["LocalCellId","SectorEqmId","ReferenceSignalPwr","BaseBandEqmId","ReferenceSignalPwrMargin","SectorCpriCompression","AutoCfgFlag","WeightNO","VisualCellId","SectorEqmCombineGrpId","CellBeamMode","AggregationAttribute","PoleSiteAzimuthOffset","TxPowerOffsetAnt0","TxPowerOffsetAnt1","TxPowerOffsetAnt2","TxPowerOffsetAnt3"],"CellServiceDiffCfg":["LocalCellId","ServiceDiffSwitch","CellConStatePrbThd","CellOverloadStatePrbThd","CellConStateUeNumThd","CellOverloadStateUeNumThd","QueueServiceWeight0","QueueServiceWeight1","QueueServiceWeight2","QueueServiceWeight3","QueueServiceWeight4","QueueServiceWeight5","QueueServiceWeight6","MaxExtHeaderTransNum"],"RACHCfg":["LocalCellId","PrachStartTimeCfgInd","PwrRampingStepCE1","PreambInitRcvTargetPwrCE1","PwrRampingStep","PreambInitRcvTargetPwr","MessageSizeGroupA","PrachFreqOffset","PrachConfigIndexCfgInd","PreambleTransMax","ContentionResolutionTimer","MaxHarqMsg3Tx","RandomPreambleRatio","RaPreambleGrpARatio","PrachFreqOffsetStrategy","NbCyclicPrefixLength","NbRsrpFirstThreshold","NbRsrpSecondThreshold","UeRaInfoReportRatioThd","VolteHoRamPreamblePwrOfs","EmtcPrachPeriod","NbPathLossCoeff","NbSrP0"],"CellBtruncAlgoPara":["LocalCellId","GroupSubframeStartPos","GroupSubframeLength","PsTtchGroupPA","PsGroupMcs","TpcchCodeRate","SpsActRetranInterval","SpsActRetranMaxCnt","TcchCodeRate","VoiceTtchMcs","VoiceTtchLowMcs","VoiceMcsAdaptAdjSw","VoiceMcsAdjThldFac","GroupPtpServDivisionPeriod","SpsActRetranLCycMulOfSCyc","SpsActRetranSCycCnt","GroupSpDciPwrOffset","GroupSpecificCceAggLvl","TcchSchDelayTimer","TtchSchDelayTimer","LoadBasedMcsAdjSw","TtchMcsForHVoiceServLoad","TtchMcsForLVoiceServLoad","TtchMcsForMVoiceServLoad","HighLoadThldForMcsAdj","LowLoadThldForMcsAdj","BtruncSwitch","BtruncAlgoSwitch"],"CellTpcchPagingAlgo":["LocalCellId","TpcchPagingQueuePriSw","TpcchShortCycPagingCnt","TpcchLongCycMulOfShortCyc","TpcchPtpShortCycPagingCnt","TpcchLongCycleAdjSwitch","TpcchLongCycMinMulShortCyc","TpcchLongCycMaxMulShortCyc"],"CellPdcchAlgo":["LocalCellId","PdcchPowerBoostUpperLimit","ComSigCongregLv","CceRatioAdjSwitch","SfnPdcchDcsThd","InitPdcchSymNum","VirtualLoadPro","PdcchInitialCceAdjustValue","PdcchSymNumSwitch","CceUseRatio","PdcchAggLvlCLAdjustSwitch","DPDVirtualLoadSwitch","DPDVirtualLoadType","AggLvlSelStrageForDualCW","PdcchCapacityImproveSwitch","PdcchMaxCodeRate","ULDLPdcchSymNum","PDCCHAggLvlAdaptStrage","HysForCfiBasedPreSch","SfnPdcchSdmaThd","UlPdcchAllocImproveSwitch","CceMaxInitialRatio","PdcchPowerEnhancedSwitch","PdcchBlerTarget","HLNetAccSigAggLvlSelEnhSw","EpdcchAlgoSwitch","CceThdtoEnableEpdcch","RbThdtoEnableEpdcch","CceThdtoDisableEpdcch","EcceThdtoDisableEpdcch","RbThdtoDisableEpdcch","HLNetAccSigAttempt","EpdcchSfCfg","UlDlEcceInitialRatioAdjSw","CapacityBfOpt","CCEThdEnableFlowCtrl","CCEThdDisableFlowCtrl","PDCCHPwrUpperLimitOptSw","PdcchSparePowerAllocStrage","VoltePdcchSinrOffset","PdcchDlAggLvlSlcEhnSwitch","PdcchOutLoopAdjBaseStep","PdcchOutLoopAdjLowerLimit","PdcchAdjAlgoSwitch","SplitBeamPdcchSdmaThd","NackDtxRatioThd","SplitBeamPdcchSdmaSw","PdcchPwrCtrlUserNumThd","PdcchBfGainOffset","VoltePdcchOptSwitch","CfiAdjCceThld","VoicePdcchOtLpAdjLowerLmt","PdcchOptimizationSwitch","SplitBeamPdcchSdmaThldOfs","PdcchSdmaWeightType","PdcchPowerCheckSwitch","HarqAckFdbkModeOptThld","CceInitialRatioOptTrigThld","EnhCfiAdaptOptTrigThld","PdcchOuterLoopAdjLowerLmt","AbnUePdcchOptCceUsageThld","AbnUePdcchOptCqiThld"],"AsParaGroup":["AsParaGroupID","AsPreallocDuration","AsPreallocMinPeriod","AsPreallocSize","AsSchPriFactor","AsNackCqiAdjValue","AccelerationServiceOptSw","AccServiceUeInactivityTmr","AggregationAttribute","AccServiceUeKeepAliveTimer","GuaranteedUEType"],"CellDlschAlgo":["LocalCellId","DlschStrategy","FreeUserDlRbUsedRatio","MaxMimoRankPara","CaSchStrategy","NonGbrResourceRatio","IntraPoleRRUIdPeriod","DlEpfCapacityFactor","RBPriMcsSelectRatioThd","DlIcicSchMode","RbgAllocStrategy","IntraPoleRruIdDuration","MidUserMcsThreshold","DlLowLoadSdmaThdOffset","NgbRruIdThld","DlHarqMaxTxNum","NonGbrSchDelayWeight","InterPoleRruIdThld","RBDamageNearPointIblerTh","BreathingPilotAlgoSwitch","HoStaticMcsTimer","DlRankOptimizeSwitch","CaSccDopMeas","DlSpsInterval","RBPriMcsSelectStrategy","DlRankDetectSwitch","MbsfnSfCfg","DataThdInPdcchPdschBal","UeNumThdInPdcchPdschBal","EnbInterfRandMod","TxdDci1aSwitch","DlSchAbnUeThd","RarAndPagingCR","CqiAdjInitialStep","CsiRsSfSchStrSwitch","SfnDlLoadPeriod","FreqSelJudgePeriod","DlEnhancedVoipSchSw","UeAttJudgePeriod","UeAttJudgeRsrpHyst","FDUEEnhAperCQITrigPeriod","SfnDlHighLoadThd","SfnDlLowLoadThd","DlHighLoadSdmaThdOffset","LbtSwitch","EnAperiodicCqiTrigStrategy","DlCaUeCapAllocStrategy","DlCaUserSchSwitch","Dl256QamCqiTblAdpPeriod","Dl256QamCqiTblCfgStrategy","DlSpsMcsDecreaseIblerThd","DlAfcMaxFreq","SrsRsrpFilterCoefForDlAfc","VoiceDlSpsReservedRbRatio","RlcMacJointSchSw","NoSchStopACqiThd","BPUeOdAlignThd","PrbEnableThldVideoResCtrl","UserSpeedDlSchPriWeight","EmimoCellRbRatio","EmimoJointSchThd","EmimoIndependentSchThd","EmimoJointIndepThdOffset","StartRankDetectEffThd","StartRankDetectCntThd","RankDetectSuccessCntThd","RankReverseDetectCntThd","AmbrCtrlTcycle","CaSchWeight","PosNegFoRatioThd","UserFoThdForDlAfc","ZoneUserNumRatioThd","IblerPdcchSinrOffset","CrsFullBwPostODTtiNum","CrsFullBwPreODTtiNum","CrsFullBwPreSibPagingTtiNum","FSUEAperCQITrigPeriod","FSUESbCQIValidityPeriod","InterfRandPciOffset","PilotOffStrategy","CrsCompensatePeriod","DlFirstHarqTxTbsIncNum","NbDlHarqMaxTxCount","CongestMaxVideoRate","UserEnableThldVideoResCtrl","PilotOffDrxParaGroupId","MccsCqiPeriodThld","MccsPrbRateThld","MultiCarrierCoSchAlgoSw","OverlapRsrpIsolationThd","CbtcDlSchedulingMcsUpLimit","DlEnhMuCellAvgCQIThd","DlEnhMuOnOffTimer","HighIblerTargetTbsIdxThld","LowIblerTargetTbsIdxThld","DlCandPairUeCntThld","PdschMaxCodeRate","SteadyTargetRateRatio","IndependentBeamPmiThld","DlUserDataThld","PilotOffRateIncreaseSw","RankChangeAttemptMcsThld","DlFirstRetransRbRatio","EstimatedDlMuGainThld","CqiOnlyOuterLoopSwitch","IntrfFilterCoeff","Srb1SchEnhancementSwitch","AperiodicCsiReportMaxNum","DlSchPriIncreaseUeProp","McgHighLoadThreshold","EpfEnhancedSchOptSwitch","DlJointAMCAlgoSw","Dl2DFssUserDataVolThld","PdschCodeRateUpperLimit","RbPriMcsSelectMaxDecTbsIdx","EdgeBeamThld","DlMinExpectedBitRate","AdaptPilotOffPrbThld","DataSplitCceUsageHighThld","DataSplitCceUsageLowThld","RbPriMcsReducePwrRbgThld","AvgPktArrivalIntvlThld","PostPoProtectionTtiNum","PrePoProtectionTtiNum","RrcSplitSchDelayThld"],"CellUlschAlgo":["LocalCellId","UlschStrategy","AdaptHarqSwitch","SinrAdjustTargetIbler","PreAllocationBandwidthRatio","PreAllocationMinPeriod","PreAllocationSize","UlHoppingType","FreeUserUlRbUsedRatio","UlSrSchDateLen","SpsRelThd","SmartPreAllocationDuration","UlEpfCapacityFactor","UlRbAllocationStrategy","DopMeasLevel","UlHarqMaxTxNum","SmartPreAllocDuraForSparse","UlSpsInterval","SriFalseDetThdSwitch","NoUlSchTtiNumAffterGap","UlDelaySchStrategy","UlSchAbnUeThd","SpecificPktSizeThd","SrMaskSwitch","PuschDtxSchStrategy","UlVoipRlcMaxSegNum","InitUlSinrAdjust","UlSinrAdjustStep","UlSinrFilterCoef","UlEnhencedVoipSchSw","UlInBasedFssSinrThld","UlCamcDlRsrpOffset","StatisticNumThdForTtibTrig","StatisticNumThdForTtibExit","HystToExitTtiBundling","TtiBundlingRlcMaxSegNum","TtiBundlingHarqMaxTxNum","TtiBundlingTriggerStrategy","DopAlgoSwitch","EnhancedVmimoSwitch","UeNumThdInPdcchPuschBal","DataThdInPdcchPuschBal","HeadOverheadForUlSch","PreAllocMinPeriodForSparse","PreallocationSizeForSparse","UlInterfRandomMode","SfnUlLoadPeriod","MaxLayerHOVMIMO","UlCompenSchPeriodinSpurt","UlCompenSchPeriodinSilence","UlTargetIBlerAdaptType","AperiodicCsiUlTxMode","UlVoipRsvRbStart","UlVoipRsvRbNum","UlIBlerAdaptBigTrafficSw","VmimoOptAlgoSwitch","UlIcsA3Offset","VoiceUlSpsReservedRbRatio","UlMcsLowThreshold","UserSpeedUlSchPriWeight","TarRruSelRsrpOffsetThd","SfnUlPairRsrpThd","MaxUlSchRbNum","UlSrSchDataVolAdptOptUpThd","TtiBundlingRetxStrategy","UlVoLTERetransSchStrategy","UlExtVolteSchSw","UlVolteDeltaSinrForNack","NbUlHarqMaxTxCount","PrealloSystemBwCoeff","SmartPrealloDurationCoeff","HighSpeedSdmaIsolationThld","EstimatedTcpAckPacketCount","VmimoPairingStrategy","VMIMOEgdeResRatio","MaxLayerMMVMIMO","UlSrSchDateLenForVoLTE","AmrcDecreasingPeriod","SinrThdForVoLTERateCtrl","RateCtrlCmrProcessStrategy","RateCtrlRspDecisionThld","NbUlSubcarrierSpacingType","PreallocationUserCntThld","HttpGetUlSchByte","MaxPreallocatedHttpGetCnt","VmimoUlPrbThld","VolteCallSetupSchEnhTimer","UlHeavyloadOptSchSwitch","PrachSinrThldForCovEnh","PuschSinrThldForCovEnh","TtiBSinrThldForCovEnh","IntvlOfUlSpsWithSkipping","TbsForUlSpsWithSkipping","HighLoadUlSchOptThld","HighLoadUlSchOptSwitch","SpaDomainPrefVmimoStrtThld","VmimoMLPairingCorrThld","UlPttTtiBRlcMaxSegNum","UlPttRlcMaxSegNum","BundledPttVoicePacketNum","UlMinExpectedBitRate","UlRateGuaranteeResRatio","SplUePreallocDataVolume","SplUePreallocMinInterval","SplUeSmartPreallocDuration","HighPriSrSchDelayThld","LowPriSrSchDelayThld","UlSrsFreqSelSchSinrThld","UlSrsFreqSelSchRbRateThld","AbnormalUeSchCntThld","UlMaxCISchOptPrbUsageThld","UlAssistanceSwitch","TtiBJudgTimesThldForCovEnh"],"CellMLB":["LocalCellId","InterFreqMlbThd","InterRatMlbThd","LoadOffset","LoadDiffThd","InterRatMlbUeNumThd","InitValidPeriod","LoadTransferFactor","MlbTriggerMode","InterFreqMlbUeNumThd","MlbUeNumOffset","MlbMaxUeNum","MlbUeSelectPrbThd","DlDataMlbMode","InterFreqMLBRanShareMode","UeNumDiffThd","HotSpotUeMode","InterFreqIdleMlbMode","MlbMinUeNumThd","MlbMinUeNumOffset","InterFreqUeTrsfType","InterFreqIdleMlbUeNumThd","InterRatIdleMlbUeNumThd","InterFreqLoadEvalPrd","InterRatLoadEvalPrd","FreqSelectStrategy","LoadBalanceNCellScope","InterRatMlbUeNumOffset","IdleUeSelFreqScope","InterRatMlbUeSelStrategy","InterRatMlbUeSelPrbThd","PrbLoadCalcMethod","MlbUeSelectPunishTimer","MlbHoCellSelectStrategy","InterRatMlbTriggerMode","InterRatMlbUeNumModeThd","PunishJudgePrdNum","FreqPunishPrdNum","CellPunishPrdNum","MultiRruMode","InterFreqOffloadOffset","InterFrqUeNumOffloadOffset","CellCapacityScaleFactor","InterRatMlbMaxUeNum","InterRatMlbHoFailPunish","EutranLoadJudgeStrategy","MlbTrigJudgePeriod","MaxSpectralEfficiencyValue","MinSpectralEfficiencyValue","SpectralEffAdjustMaxStep","UeNumDiffOffsetTransCa","MlbIdleUeNumAdjFactor","IdleMlbUeNumDiffThd","L2USmartOffloadThd","L2USmartOffloadOffset","InterFreqMlbUlThd","UeDlPrbLowThdOffset","UeUlPrbHighThdOffset","UeUlPrbLowThdOffset","VideoLoadHighThd","VideoLoadLowThd","VideoDlPrbThd","InterFIdleUeNumOffloadOfs","UlExperienceDiffThd","UlExperienceEvalPrd","UlExperienceMaxUeNum","UlExperienceOffloadThd","UlExperienceOffset","MmLoadSteeringUeNumThld","MmLoadSteeringLayerThld","NCellHoSuccRateThld","MuMimoPrbStatOptSwitch","MmLoadSteeringAdmThld","EnhancedMlbAlgoExtSwitch","NCellVendorSelectionRange","LoadDiffThldOffset","GuaranteedUeMlbUeNumOfs","GuaranteedUeMlbUeNumThld","NbMlbUeSelectionRsrpThld","HeavyLoadBeamUeNumThld","InterFreqBeamMlbUeNumThld","MbbUlAvgPerceivedRateThld","MbbDlAvgPerceivedRateThld","WbbUlAvgPerceivedRateThld","WbbDlAvgPerceivedRateThld","MbbPerceivedRateOffset","WbbPerceivedRateOffset"],"eNodeBAlmCfg":["TrafficFaultyDetectPeriod","SrvIntfAlmCfgSw"],"EutranInterFreqNCell":["LocalCellId","Mcc","Mnc","eNodeBId","CellId","CellIndividualOffset","CellQoffset","NoHoFlag","NoRmvFlag","BlindHoPriority","AnrFlag","LocalCellName","NeighbourCellName","CellMeasPriority","OverlapInd","OverlapRange","HighSpeedInterfAvoidFlag","NCellClassLabel","AggregationProperty","LocalToNCellMlbPrbThld","LocalToNCellMlbUeNumThld","NToLocalCellMlbUeNumThld","OverlapRate","CtrlMode","OverlapIndicatorExtension","NCellAdditionTime","NsaDcCellIndividualOffset"],"EutranIntraFreqNCell":["LocalCellId","Mcc","Mnc","eNodeBId","CellId","CellIndividualOffset","CellQoffset","NoHoFlag","NoRmvFlag","AnrFlag","LocalCellName","CellMeasPriority","CellRangeExpansion","NCellClassLabel","CtrlMode","AttachCellSwitch","HighSpeedCellIndOffset","VectorCellFlag","NsaDcCellIndividualOffset","NCellAdditionTime","AggregationAttribute"],"CellDynAcBarAlgoPara":["LocalCellId","DynAcBarStatPeriod","DynAcBarTriggerThd","DynAcBarCancelThd","SsacTriggerCondSatiPeriods","SsacCancelCondSatiPeriods","DisasterReferenceInd","DisasterDuration","MoTriggerCondSatiPeriods","MoCancelCondSatiPeriods","MoFactorAdjStep","MoFactorRetreatStep","SsacFactorAdjStep","SsacFactorRetreatStep","MoFactorInitialValue","RrcRejectCongTriggerThld","UeNumCongClearThld","UeNumCongThld"],"ENodeBAlgoSwitch":["HoAlgoSwitch","HoModeSwitch","DlIcicSwitch","AnrSwitch","RedirectSwitch","MacAssemblyOptSwitch","AntCalibrationTimeSwitch","TpeSwitch","SpidSelectPlmnAlgoSwitch","PimSwitch","UlIcicFreqSwitch","LcsSwitch","TrmSwitch","PciConflictAlmSwitch","PowerSaveSwitch","RimSwitch","RanSharingAnrSwitch","VQMAlgoSwitch","UeNumPreemptSwitch","MultiOpCtrlSwitch","OverBBUsSwitch","OperatorSpecificAlgoSwitch","HoSignalingOptSwitch","CompatibilityCtrlSwitch","BlindNcellOptSwitch","RimOnEcoSwitch","EutranVoipSupportSwitch","CaAlgoSwitch","MlbAlgoSwitch","HoCommOptSwitch","HighLoadNetOptSwitch","SchOptSwitch","PrachTimeStagSwitch","HighSpeedRootSeqCSSwitch","DropPktsStatSwitch","NCellRankingSwitch","EUCompactRANSwitch","RootSeqConflictDetSwitch","IOptAlgoSwitch","ServiceHoMultiTargetFreqSw","SFSSwitch","PciConflictDetectSwitch","CaLbAlgoSwitch","UlSchOptSwitch","CompactRANMultiAPN","ClkJumpCellReStartSwitch","E2EVQIAlgoSwitch","GroupSchAlgoSwitch","TlFreqFrameOffsetSwitch","FltrRptRrcConReqExtdSwitch","FastEnhancePccAnchorSwitch","HoWithSccCfgAddBlindSwitch","SSRDAlgoSwitch","IoTClkJumpCellResetSw","CaAlgoExtSwitch","UlResManageOptSw","LTEPreemptNbSwitch","IntrfOptSwitch","V2xAlgoSwitch","MfbiAutoCfgSwitch","AiGridAlgoSwitch","ClockCheckEnhSwitch","RruLocationSwitch","ClockCheckEnhSensitivity","HwCapabilityExtSwitch"],"IntraRatHoComm":["IntraRatHoMaxRprtCell","IntraRatHoRprtAmount","IntraFreqHoA3TrigQuan","IntraFreqHoA3RprtQuan","IntraFreqHoRprtInterval","InterFreqHoA4RprtQuan","InterFreqHoRprtInterval","InterFreqHoA1A2TrigQuan","FreqPriInterFreqHoA1TrigQuan","InterFreqHoA4TrigQuan","CovBasedIfHoWaitingTimer","A3InterFreqHoA1A2TrigQuan","FreqPriHoCandidateUeSelPer","FreqPriIFHoWaitingTimer","IntraRatHoA1A2TrigQuanCe","FreqPriInHoProtectionTimer","MaxNumHoFwdPdcpPktWithSn","EcgiMeasScgReaddWaitTmr"],"CellBackOff":["LocalCellId","InterFreqBackoffPrbThd","InterFreqBackoffUeNumThd","RBPriMcsSelectTrigPrbThd","RBPriMcsSelectStopPrbThd","LowestEffDlMcsThd","LowEffDlMcsThd","LowEffDlFactorA","LowEffDlFactorK","LowestEffUlMcsThd","LowEffUlMcsThd","LowEffUlFactorA","LowEffUlFactorK","UlHeavyTrafficTtiProporThd","UlTrafficMlbUeNumThd","UlHeavyTrafficJudgePeriod","HoInRejectPrbThd","HoInRejectUeNumThd","RejectedHoInCause","BackoffCAUserHOSw","BackoffMlbEnhSw"],"CellUSParaCfg":["LocalCellId","UsAlgoSwitch","UsDataPreAllocMinPeriod","UsVoIPPreAllocSize","UsDataPreAllocSize","UsDataSmartPreallocDura","UlUsVoIPIblerTarget","NsNumThdForUsHo","UsPucchSinrTargetOffset","UsPucchRsrpHighThdOffset","UsDataRatFreqPriGroupId","UsGuaranteeDurTimer","UsGapMeasurementPeriod","UsVoIPRatFreqPriGroupId","NsRatFreqPriGroupId","UsPaPcOff","UsPuschSinrHighThdOffset","MMPowerRatio","UsUePrachReuseThld","NsRbRestrictRatio","UsDetectTimer","UsDlMinGbr","UsUlMinGbr","RestrictedNsUlRbCount","UsNbInterfCtrl","UlSchOptCount","UlUsVoipRsvStartRb","UlUsVoipRsvEndRb","SfCtrlPrbThd","UsVoIPKeepOnLen","NsIdleRatFreqPriGroupId","UsDlPriorityRatio","UsUlPriorityRatio","UsA3HoA2ThdOffset","UsA4A5HoA2ThdOffset","UlUsDataRatFreqPriGroupId","UsNbUlSinrHighThdOffset","UsNbUlRbRestrictRat","UsA3HoA1ThdOffset","UsA4A5HoA1ThdOffset","UsDataPdcchSinrOffset","UsVoipPdcchSinrOffset","UsVoipInitDlIblerTarget","UsVoipCompenSchPeriod","CrsShutDownRsrpOffset","CrsShutDownStrategy","NsMaxNumAllowSchPerTTI","NsNotAllowSchSubframe","SchGuaranteeUsNum","UsWithGapMode","VolteSilDelayHoRsrpThld","LargePacketDlDataThld","UsNotSchRbgRsrpOffset","UsNotSchRbgRsrpThld","UsCellSchOptSwitch","UsAlgoExSwitch","UsSrsGuaranteeSwitch","UeMobilIdentifyStrategy","UsSmoothHoCompThldOfs","VolteSilDelayHoRsrqThld","UsVolteAlgoSwitch","RestrictedNsDlRbCount","ConsVolteFrameNum1stSpurt","ConsVolteFrameNum2ndSpurt","UsNCellRestrictStrategy","NsRbSchRestrictionStrategy","DlCceSchPriorityPenaltyLvl","UlCceSchPriorityPenaltyLvl","UsUeDlAdaptPwrBoostThld","UsUeNCellGuaranteeTimer","LnrUsDetectTimer","LnrUsNeighborIntrfCtrl"],"CellEmtcAlgo":["LocalCellId","EmtcUlRbTargetRatio","EmtcAperCqiTrigPrd","EmtcDlRbTargetRatio","EmtcAlgoSwitch","DlLteRsvNbCount","UlLteRsvNbCount","EmtcVolteSupportSwitch","EmtcNoServAperCqiTrigPrd","EmtcDlFreqHoppingInterval","EmtcUlFreqHoppingInterval","MpdcchPdschFreqHoppingOfs","MpdcchPdschHoppingNbCnt","PuschFreqHoppingOffset","PrachFreqHoppingOffset","EmtcFreqHoppingSwitch","EmtcPdschPuschEnhSwitch","EmtcDynHarqAckDelayParam","EmtcDlSchStrategy","EmtcEnhancedVolteAlgoSw","EmtcInitialAggLvlAdjValue","EmtcInitialCqiAdjValue","EmtcSriRepUeMaxSriUsage","EmtcRachAlgoSwitch","UlEmtcAvailNbCount"],"CellWttxParaCfg":["LocalCellId","MbbUserDlPrbUpLimit","MbbUserUlPrbUpLimit","PrbUpLimitCtrlMode","WbbOrMbbUserDefMode","WbbUserDlPrbUpLimit","WbbUserUlPrbUpLimit","DynCtrlMbbUePrbThld","DynCtrlUeCntHighPctThld","DynCtrlUeCntLowPctThld","IptvGuaranteeUserCount","WbbPerformanceOptSwitch","WbbMultiCarrierCoordA2Ofs","DlPrbUsageThld","UlPrbUsageThld","DlSchMaxDynWeight","UlSchMaxDynWeight"],"CellDynPowerSharing":["LocalCellId","DynamicPowerSharingSwitch","MaxPowerSharingRate","InterferenceControlSwitch","PowerAdjustmentMode","PwrInsuffTimeRateThld","PowerSharingEnhSwitch","PowerReductionAmount","PwrReductionDlPrbUsageThld"],"NrScgFreqConfig":["PccDlEarfcn","ScgDlArfcn","ScgDlArfcnPriority","NsaDcB1ThldRsrp","NrB1TimeToTrigger","NsaDcSulB1ThldRsrp","AggregationAttribute","ForbiddenSpidGrpId","NsaDcLteNrSimulHoThld","NrB1ReportWaitingTimer","NsaDcB1ThldRsrq"],"CellMultiCarrUniSch":["LocalCellId","NonCaConnUeScsA1RsrpThld","ScellDeactvWaitingTimer","MobilAdaptCovDlSpctEffThld","MobilAdaptCovUlSpctEffThld","SccAdaptCovRsrpThld","UlTrafficVolumeThld","DlTrafficVolumeThld","FastMovingUeSccCfgInterval","AdaptCovLowFreqRsrpThld","AdaptCovRsrpThld","VgMdlBuildUlTrafficThld","CellMultiCarrUnifiedSchSw","ScellCapbScaleFactor","AdaptCovA4RsrpThld","AdaptCovRsrpThldOffset"],"VolteAlgoConfig":["LocalCellId","VolteOptSwitch","VoiceRbRsvRsrpThld","EpsFbUlActiveSchDataVol","EpsFbUlActiveSchMinPeriod","AsVolteDlPwrBoostSinrThld","SpsEnterCceThld","SpsExitCceThld","CceLoadSpsEffectiveMode","LinkQltyBasedDlSpsActvThld","LinkQltyBasedUlSpsActvThld","SpsPdschPwrBoostSinrThld","UlSpsMcsDecreaseIblerThld","VolteAnbrDlSchRbNumThld","VolteAnbrqProhibitTimer","VolteDlLowQualSinrThld","FastMovingUeUlLwSpsDataVol","VolteRanDelayBudget","VolteUeUlCaMgmtStrategy","VolteUeScgAddDelayTimer","DelayBudgetRptProhibitTmr","MoVoiceIdentDlSipHighThld","MoVoiceIdentDlSipLowThld","MoVoiceIdentUlSipHighThld","MoVoiceIdentUlSipLowThld","MTVoiceIdentDlSipHighThld","MTVoiceIdentDlSipLowThld","MTVoiceIdentUlSipHighThld","MTVoiceIdentUlSipLowThld","PoorSigQltyUeIdentRsrqThld","PoorSigQltyUeIdentRsrpThld","NCellStopSchTimeRatio","NeighborCellStopSchTime","AsVolteUlPowerOffset","DlCoSchPoorQltyUeIdentThld","AsDlHoSigSpsPktSize","AsVolteUlDataVolume","AsVolteUlAddlSchDataVolume","AsVolteUlMcsUpperLimit","AsUeUlHoAddlSchDataVolume","VolteOptExtSwitch","AsVolteBeforeActSchNum","AsVolteAfterActSchNum","AsVolteSchAvoidRBNum","UlCompnSchBaseTimeUptThld","CceUsageHighThld","CceUsageHighOffset","VolteGuaranteeArpBitValue"],"CellRfChnDynMuting":["LocalCellId","RfChnDynMutingAlgoSwitch","RfMuteDlHighLoadTtiNumThld","RfMuteDlPrbThld","RfRcyDlHighLoadTtiNumThld","RfRcyDlPrbThld","StartTime","StopTime","LowPwrRfDynMutingDlPwrThld","LowPwrRfDynMutingDlPrbThld","LowPwrRfDynMutingStartTime","LowPwrRfDynMutingStopTime"],"EnodebPwrSavingAlgo":["DlPdcpFirstPktLatTarget","DlPerceivedRateTarget","EeCarrSelStartTime","EeCarrSelStopTime","PwrSavingAlgoSwitch","DormancySwitch"],"PimInterfSmartAvoid":["LocalCellId","PimAlgoSwitch","PimDlRbAvoidRatio","PimDlPwrReductionLevel","PimInterfThld"],"CellTypeExt":["LocalCellId","WirelessFhCellFlag"],"CellDlSchExtParam":["LocalCellId","DlMaxAmbrToken","DlMinAmbrToken","DlHeavyLoadOptPrbThld","DlCaDataSplitFactor","PccLoadThld","PccSccLoadRatioThld","AperiodicCqiTrigUeType"],"SpeedTurboParamGrp":["SpeedTurboParamGrpIndex","SpeedTurboParaGroupId","SpeedTurboDlIpPktSize","SpeedTurboIpPktNumThld","SpeedTurboIpPktSizeOffset","SpeedTurboTimeWindow","SpeedTurboUlIpPktSize","PktSizeDiffThld","SpeedTurboDetectIntvl","SpeedTurboIpPktNumHighThld","SpeedTurboKeepAliveTimer"],"CellPwrSavingAlgo":["LocalCellId","PwrSavingAlgoSwitch","AvailableRemainingRbRatio"],"RRU":["CN","SRN","SN","TP","RCN","PS","RT","RN","ADMSTATE","ALMPROCSW","ALMPROCTHRHLD","ALMTHRHLD","RS","RXNUM","TXNUM","IFFREQ","RFDS","FMBWH","LCPSW","FLAG","RFCONNTYPE","DORMANCYSW","PSGID","PIM3CFGSW","PAEFFSWITCH","SCR","RXFREQBANDMUTUALSW","REMOTEFLAG","RFDCPWROFFALMDETECTSW","LEDSW","RFTXSIGNDETECTSW","CUSTOMEDRFSPECSW","CIRCUITBREAKERVALUE","DCUVADSW","HPBW","CALPORTCONSTATUS","RXHWALMDETECTSW","MNTMODE"],"GPS":["GN","CN","SRN","SN","WPOS","AGL","CABLE_LEN","MODE","PRI","POSCHECKSW","ANTMODE"],"RET":["DEVICENO","RETTYPE","POLARTYPE","SCENARIO","SUBUNITNUM","ANTENNAFORM","DEVICENAME","CTRLCN","CTRLSRN","CTRLSN","VENDORCODE","SERIALNO"],"RETSUBUNIT":["DEVICENO","SUBUNITNO","CONNCN1","CONNPN1","CONNCN2","CONNPN2","TILT","AER"]},"20":{"TIMETHRD":["THRD","PROCMODE","TIMESRCENHPROCSW"],"IKECFG":["IKEKLI","IKEKLT","NATKLI","DSCP","IPSECSWITCHBACK","IPSECSBWAITTIME","IPSECSBRANDTIME","IPSECSOWAITTIME","IPSECSORANDTIME","IPSECBINDMODE","SMSWITCH","IPSECCFGMODE"],"NODE":["PRODUCTTYPE","USERLABEL","NODEID","NODENAME","WM","LTEMODE","WMEXTENSION","ESNSUFFIX"],"EQUIPMENT":["BATIMS","PAE","DCUSDRENHSW","STAGGEREDPOWERSWITCH","RFPWRABNORMALPROTECTSW","DEEPDORMANCYCFGCHKSW","MAXRAMDORMANCYWAITTIME","ALDCFGMODE","HWFLTSELFHEALSW","ODIID","DCALMSW","APST","NPST","SDRCONNSW","AUTOCPRIRESDEFRAGSW","PWRFAILOMCONNENHSW","PSUFP","PROTOCOL","SMARTTRX","SDBBLSD","CPRIMUXEXTSW","BBPDORMSFPCHKSW","IMDSRTMODE","PWRSVGPOLICYID","ECPRIIBENHSW","EQMOPTFEATSW","DVAS","EQUIPMENTTY","ESN","RFPWRTSLOGSW","TESTSTARTTIME","TESTENDTIME","SIMULOADDURATION","SIMULOADRATE","TESTPERIOD","SYSCLKDETECTSENS","HWTAGMNGSW","EQMDOROPTFEATSW"],"LOCATION":["LOCATIONNAME","ALTITUDE","CITY","GCDF","LATITUDEDEGFORMAT","LOCATIONID","LONGITUDEDEGFORMAT","RANGE","REGION","PRECISE","MODE","LOCATIONTYPE","HEIGHT"],"BBP":["CN","SRN","SN","TYPE","OVERLOADALMRPTTHLD","OVERLOADALMCLRTHLD","ADMSTATE","HCE","CCNE","BBWS","CPRIEX","BBRESALLOCMODE","WM","SRT","CPRIITFTYPE","CELLDEPLOY","EXFUNCSW","FRAMEOFFSETMODE","PWRSVGSW","LTEFLEXSPECSW","CPRIPANELPORTNUM"],"TASM":["SRCNO","CLKSRC","MODE","ALGORITHM","CLKSYNCMODE","HOLDINGDURATION","BKPMODE","QL","ATRSW","FLAG","GSM_FBOFFSET","SYSCLKSRC","CLOUDSRC","GSMFRAMESYNCSW","ENSYSCLKCHKSW","FNSYNCSW","LEAPSECONDSCHGDATE","LEAPSECONDSCHGTIME","CRTGPSTOUTCLEAPSECONDS","NEXTGPSTOUTCLEAPSECONDS","MSCHANGEOPTSW","PDALMTHD","LOOSETIME","ECPRIDEMULLOCKSW","MSCLKJOINTDIAGSW","FIXEDMS","MSCLKDIAGPROCESSSW","PEERCLKBKUPSW","PDHOTHD","MUTUALLOCKSET","PREMS","HYBRIDCLKCHKENHSW","SWITCHPOLICY","TODCLKOUTENHSW"],"GNSS":["GN","CN","SRN","SN","WPOS","AGL","CABLE_LEN","MODE","PRI","POSCHECKSW","ANTMODE","PRIMARYMODE"],"SYSTEMOM":["SECCFGLOCKSW","CFGSECLEV"],"CPRIPORT":["CN","SRN","SN","OPTN","PT","SPN","ADMINISTRATIVESTATE","SFPSW","MACSECCONNTYPE"],"RET":["DEVICENO","RETTYPE","POLARTYPE","SCENARIO","SUBUNITNUM","ANTENNAFORM","DEVICENAME","CTRLCN","CTRLSRN","CTRLSN","VENDORCODE","SERIALNO"],"TXBRANCH":["CN","SRN","SN","TXNO","TXSW","AUTHDLFREQRANGENO"],"TUNNEL":["SCN","SSRN","SSN","TUNNELID","DCN","DSRN","DSN","TUNNELTYPE"],"IPRT":["RTIDX","CN","SRN","SN","SBT","RTTYPE","IFT","IFNO","VRFIDX","DSTIP","DSTMASK","NEXTHOP","MTUSWITCH","PREF","DESCRI"],"SCTPLNK":["SCTPNO","MAXSTREAM","CTRLMODE","VRFIDX","DTLSPOLICYID","IPVERSION","LOCIP","SECLOCIP","LOCPORT","PEERIP","SECPEERIP","PEERPORT","DSCPSW","RTOMIN","RTOMAX","RTOINIT","RTOALPHA","RTOBETA","HBINTER","MAXASSOCRETR","MAXPATHRETR","CHKSUMTYPE","AUTOSWITCH","SWITCHBACKHBNUM","BLKFLAG","TSACK","DESCRI","AUTOCFGFLAG","MAXSCTPPDUSIZE"],"CA":["CANAME","URL","IPVERSION","SIGNALG","MODE","SLVURL","POLICYID","CERTREQSW","TLSSECCSSW","TRUSTGROUPID","VENDORCERT"],"GTRANSPARA":["LPSCHSW","RATECFGTYPE","SBTIME","ARPAGINGTIME","MODE","OAMTYPE","BYPASSSWITCH","STATUS","OMCHSWITCHBACK","CPLBSW","CPLISTENINGMODE","SCTPRTRPTSW","DIRECTIPSECPRIMATCHSW","TRANSCFGMODE","IPERRFRMSW","VLANID","FORWARDMODE","SAMEPORTFORWARDSW","ONLYOMIP","DNSPRD","EPOBJAUTOCFGSW","EPCFGMODE","ULFLOWCTRLDECOUPSW","MODELSELECT"],"GUPTRANSPARA":["UPSTATFASW","UPSRVALMSW","UPFLTSRVADMSW"],"TRANSALGEXTPARA":["TNLBEARERMNGALGSW","ETHADAPTSW","TRANSCFGSW","SBMALGSW","FLOWCTRLALGSW","IPPROTOCOLSW"],"VENDORCERT":["VENDORCERTNAME","CERTCHKTSKPOLICY"],"CnOperator":["CnOperatorId","CnOperatorName","CnOperatorType","Mcc","Mnc","PlmnMode","OperatorFunSwitch","NrScgFreqPriorityGroupId","GteePagingCapacityRatio"],"ENodeBConnStateTimer":["S1MessageWaitingTimer","X2MessageWaitingTimer","UuMessageWaitingTimer","Cdma1XrttHoUuPrepareTimer","Cdma1XrttHoS1WaitingTimer","Cdma1XrttHoCompleteTimer","CdmaHrpdHoCompleteTimer","CdmaHrpdHoS1WaitingTimer","CdmaHrpdHoUuPrepareTimer","WaitRrcConnSetupCmpTimer","SecCmpWaitingTimer","UpUeCapInfoWaitingTimer","FirstForwardPacketTimer","EndMarkerTimer","S1MsgWaitingTimerQci1","X2MessageWaitingTimerQci1","UuMessageWaitingTimerQci1","BearerActivityThd","RrcReestActivityThld","EcidWaitingTimer","NsaDcX2MessageWaitingTimer","ErabModIndRetransTimer","S1SetupRspWaitingTimer","GtpuErrorRelTimer"],"MultiCarrUnifiedSch":["IntraFreqMeasA3TimeToTrig","MultiCarrierUnifiedSchSw","VgModelPredHoMeasRsrpThld","VgModelPredSccMeasRsrpThld","CarrierCapabilityHysteresis","GFactorThldForHoTrgCell","VgMdlPredNecHoMeasRsrpThld","FastMovingUeCarrCapbHyst","ScsFastMovingUeJudgeMode","BandwidthHysteresis","UlCarrierCapabilityHyst","PredictiveCapbGainThld","PreBalancingLoadRatioThld","MultiCarrierUnifiedSchEnSw","ServiceDropRateCfgPolicy","ServiceDropRateTarget","FastMovingUeUlCarrCapbHyst","FssPrbRatioThld","GFactorThldForLowFreqHoTrg","FastMovingUeGuaranteeTimer"],"CounterCheckPara":["CounterCheckTimer","CounterCheckCountNum","CounterCheckUserRelSwitch","CounterCheckDlvrForbidSw"],"GlobalProcSwitch":["X2SonSetupSwitch","X2SonLinkSetupType","LcgProfile","RncPoolHoRimSwitch","UuMsgSimulSendSwitch","TargetOpBasedX2Switch","X2SonTNLSelectMode","UtranLoadTransChan","S1HoInDataFwdSwitch","InterRatLinkSetupSwitch","X2SonDeleteTimer","RimCodingPolicy","L2GUHoWithLCapSwitch","DiffOpWithSameMmecSwitch","PeerReqBasedX2DelSwitch","UlPdcpSduRcvStatSendSwitch","ProtocolMsgOptSwitch","X2ServedCellType","EnbTrigMmeLoadRebalSwitch","UeRelReSynTimes","UeRelChkLostSwitch","UeLinkAbnormalDetectSwitch","S1DefaultPagingDrxSelect","EnhancedPhrRptCtrlSw","EutranLoadTransSwitch","ProtocolSupportSwitch","MmeSelectProcSwitch","S1OfflineCommitSwitch","ProtocolCompatibilitySw","X2SctpEstType","X2SonDeleteSwitch","X2SonDeleteTimerforX2Fault","X2SonDeleteTimerforX2Usage","X2SonDeleteHoInNumThd","X2SonDeleteHoOutNumThd","VoipWithGapMode","IntraEnodebHoStaticSw","MaxSyncUserNumPerBbi","X2SetupFailureTimetoWait","X2SetupFailureNumThd","X2SetupFailureNumTimer","eX2AutoDeleteSwitch","eX2AutoDeleteTimerforFault","X2SonDeleteMode","X2SonSetupNumThd","X2SonSetupTimer","SecKeyRecfgSwitch","X2BasedUptENodeBPolicy","MMEDomNameMode","X2BasedUptNcellCfgSwitch","HoProcCtrlSwitch","RrcReestOptSwitch","S1MMESonSwitch","CtrlMsgFwdType","QciUpdParaCheckSwitch","UeCompatSwitch","S1MmePrivFeatureInd","SctpAbortSmoothSwitch","CsfbFlowOptSwitch","X2InitFailDelSwitch","X2DynBlacklistAgingTimer","eX2AutoSetupSwitch","eX2DynBlackListSwitch","eX2DynBlackListAgingTimer","RrcConnReqStatSwitch","RimFirstMultiReportSwitch","UuMsgTimeOutRelCause","S1FaultSelfRecoverySwitch","ItfTypeForNonIdealModeServ","SigPoolOptPolicy","EnhancedRRCReestProtectThd","S1DefaultPagingDrxForNb","ProcTypeForNonIdealServData","Ex2DeleteTimerForEx2Usage","SinglePlmnHostSplitSwitch","InterfaceSetupPolicySw","InitMsgProtectThld","ProtocolMsgOptExtSwitch","InitMsgRatioThldDT","InitMsgRatioThldHighPri","InitMsgRatioThldMoData","InitMsgRatioThldMoSig","InactvtyTmrExpnProcStrat","HoErabConflProcessingStrat","InterRatPowerSharingTime","NbRrcConnPunishmentThld","EmtcRrcConnPunishmentThld","LteRrcConnPunishmentThld","NonIdealModeCoordServQci","InterEnodebX2SpecExcluRate","X2SpecSharingSw","LteNrPowerSharingTime","UeEutraCapbIeSizeThld","S1FaultCellDeactWaitTime","EpsFbHoInUeCapbQryDelay","MoVoiceCallUeCapbQryDelay","PimInterfDetectInterval","PimInterfDetectStartTime","PimInterfDetectDuration","PimIntrfCancTrainingIntvl","UeCapRrcSegAllowedThld"],"EnodebAlgoExtSwitch":["ExtendedQciMappingIndex","X2SonDeleteGnbAddCntThld","X2SonDelTimerForLNX2Fault","X2SonDelTimerForLNX2Usage","IpEntryDetectionInterval","IpExitDetectionTimes","ProtocolCompatibilityExtSw","Conn5gcnConfig","NsaDcAlgoSwitch","NsaProtocolCompatSw","NrScgReleaseProtectTmr","NrScgBlindConfigProtectTmr","X2NsaCounterPeriod","NrScgInactivityRelStrategy","WaitNsaDcUePdcpStsRptTmr","MultiNetworkingOptionOptSw","ManaulCellDeaCounterRsvSw","GnbX2InitFailDelSwitch","GnbX2DynBlklistAgingTimer","NrHandoverAlgoSwitch","NetworkPrfmOptSwitch","PdcpHoTransMaxRate","LteToNrPlmnSelectionMode","UlPdcpSnAbnDetThld","UlPdcpSnOutRoWinPktNumThld","UlAbnPdcpSnPktNumThld","ReinforcementLearningMode","AnrOptSwitch","RelayEnhSwitch","CaAlgoSwitch","NrMfbiAlgoSwitch","NsaS1ProcConflictOptTmr","BrdResRecycleSw","GroupPreemptSwitch","BtruncFunSwitch","BlacklistedNFreqDiffInd","FastMovUeMaxBrdcstSiteNum","CaFlexCtrlOptThldOffset","DediNetworkFunSwitch","VgMdlFlowCtrlPolicy","L4SAlgoSwitch","L4SCongestCheckPeriod","OverlapUEIdentThld","FastUeMigrateUeNumDiffThld","LteS1HoReqUeCapbSize","NrHoReqUeCapbSize"],"S1Interface":["S1InterfaceId","S1CpBearerId","CnOperatorId","MmeRelease","S1InterfaceIsBlock","DedicatedNetworkInd","CtrlMode","AutoCfgFlag","Priority","CnOpSharingGroupId","ServedGummeis"],"eNBCellQciRsvdPara":["LocalCellId","Qci","RsvdSwPara0","RsvdSwPara1","RsvdSwPara2","RsvdPara2","RsvdPara3","RsvdPara4","RsvdPara5","RsvdPara6","RsvdPara7","RsvdPara8","RsvdPara9","RsvdPara10","RsvdPara11","RsvdPara12","RsvdPara13","RsvdPara16","RsvdPara17","RsvdPara18","RsvdPara19","RsvdPara20","RsvdPara21"],"CaMgtCfg":["LocalCellId","CarrAggrA2ThdRsrp","CarrAggrA4ThdRsrp","CarrierMgtSwitch","ActiveBufferLenThd","DeactiveBufferLenThd","ActiveBufferDelayThd","DeactiveThroughputThd","CarrAggrA6Offset","SCellAgingTime","CaA6ReportAmount","CaA6ReportInterval","SccDeactCqiThd","SccCfgInterval","CellCaAlgoSwitch","UlCaActiveTimeToTrigger","MeasCycleSCell","CellMaxPccNumber","PccUserNumberOffloadThd","EnhancedPccAnchorA1ThdRsrp","AddedMeasCfg","BlindScellSampleNum","OptMode","SleepPeriod","StatPeriod","RelaxedBHSccDeactCqiThd","RelaxedBackhaulCaMaxCcNum","DisCloudBBCaMaxCcNum","CaA2TimeToTrigger","CaA6TimeToTrigger","CaA1TimeToTrigger","CaA4TimeToTrigger","SccQuietTime","FTRelaxedBHCaDLMaxCcNum","FddTddCaUlMaxCcNum","FddTddCaDlMaxCcNum","FTCA2CCAnchorPolicy","FTCAMultiCCAnchorPolicy","UlHeavyTrafficMlbTFCAOptSw","SccReactivationTime","FTRelaxedBHCaUlMaxCcNum","RelaxedBHCaUlMaxCcNum","CaTrafficDirectionPref","CaMimoPriorityStrategySw","EnhancedSccSelA1ThldRsrp","FastScellSelAftScellRmvSw","SrsBasedLowEffSinrThld","RsrpOffset","SpectrumCoordSinrThld","MinDlAvgToBeScheduledUeNum","SmartCaPccAnchoringHyst","ScellHeavyLoadUeNumThld","CellCaAlgoExtSwitch","CaPreallocationSccUeCount","MassiveMimoGainCoefficient","ScellNoActivationUeNumThld","HLUeCntThldForScellConfig","CaSccFreqMeasOptSw","VolteCaA2RsrpThld","MinRsvRouteNumberForLAA","HighLoadCellTypeNotAsScell","SccDetectCqiDecreaseStep","RelaxedBhSccDlTargetIbler","CaRouteConfigPenaltyWeight","CaRouteConfigPenaltyOfs","UlCaA1RsrpThld","UlCaA2RsrpThld","UlCaLargePacketDataVoThld","Tm9GainCoefficient","UlCaExit2CCSinrThld","UlCaMaxPowerDiffThld","FddTddCaMaxFrameOfsDiff","LargePktUeDlTrafficThld","ScellDeactRlcRetransNumThd"],"CnOperatorHoCfg":["CnOperatorId","FirstRatPri","SecondRatPri","TddIfHoA2ThdRsrpOffset","FddIfHoA2ThdRsrpOffset","UtranA2ThdRsrpOffset","GeranA2ThdRsrpOffset","SrvccWithPsBasedCellCapSw","PsInterRatSecondPri","PsInterRatHighestPri","PsInterRatLowestPri","NrA2ThldRsrpOffset","InterFreqHoA1A2TrigQuan","BlindHoA1A2TrigQuan"],"CellDrxPara":["LocalCellId","FddEnterDrxThd","FddExitDrxThd","TddEnterDrxThdUl","TddExitDrxThdUl","TddEnterDrxThdDl","TddExitDrxThdDl","DataAmountStatTimer","TddPowerSaveMeasSwitch","TddPowerSaveStatTimer","TddPowerSavingEnterDrxThd","TddPowerSavingExitDrxThd","LongDrxCycleUnsync","CqiMask","OndurationTimerUnsync","DrxInactivityTimerUnsync","DrxPolicyMode","DrxStartOffsetOptSwitch","DrxRcvDtxProSwitch","DrxForMeasSwitch","LongDrxCycleForMeas","OnDurTimerForMeas","DrxInactTimerForMeas","DrxReTxTimerForMeas","ShortDrxSwForMeas","ShortDrxCycleForMeas","ShortCycleTimerForMeas","DrxSrDetectOptSwitch","MeasDrxSpecSchSwitch","CovGsmMeasDrxCfgSwitch","OnDurationUnextendSwitch","DrxStateDuringUlHarqRetx","DrxAlgSwitch","ShortDrxCycleSwitch","VolteGapDrxExclusiveSwitch","DrxStopSrPendingSw","GapDrxExclusiveSwitch","NbDrxInactivityTimer","NbDrxReTxTimer","NbDrxUlReTxTimer","NbLongDrxCycle","NbOnDurationTimer","DrxOdPreSchSwitch","DrxUeSrsOptSwitch","SinrThldForVolteDrxCtrl","CaDrxOptSwitch","VoltePlrThldForExitingDrx","VocDrxEntryForbidLoadThld","NbInterFreqMeasDrxActTimer"],"InterFreqHoGroup":["LocalCellId","InterFreqHoGroupId","InterFreqHoA1A2Hyst","InterFreqHoA1A2TimeToTrig","InterFreqHoA1ThdRsrp","InterFreqHoA1ThdRsrq","InterFreqHoA2ThdRsrp","InterFreqHoA2ThdRsrq","InterFreqHoA4Hyst","InterFreqHoA4ThdRsrp","InterFreqHoA4ThdRsrq","InterFreqHoA4TimeToTrig","InterFreqLoadBasedHoA4ThdRsrp","InterFreqLoadBasedHoA4ThdRsrq","FreqPriInterFreqHoA1ThdRsrp","FreqPriInterFreqHoA1ThdRsrq","InterFreqHoA3Offset","A3InterFreqHoA1ThdRsrp","A3InterFreqHoA2ThdRsrp","FreqPriInterFreqHoA2ThdRsrp","FreqPriInterFreqHoA2ThdRsrq","InterFreqMlbA1A2ThdRsrp","InterFreqHoA5Thd1Rsrp","InterFreqHoA5Thd1Rsrq","SrvReqHoA4ThdRsrp","SrvReqHoA4ThdRsrq","MlbInterFreqHoA5Thd1Rsrp","MlbInterFreqHoA5Thd1Rsrq","UlBadQualHoA4Offset","A3InterFreqHoA1ThdRsrq","A3InterFreqHoA2ThdRsrq","UlHeavyTrafficMlbA4ThdRsrp","UlHeavyTrafficMlbA4ThdRsrq","InterFreqHoA1ThdRsrpCE","InterFreqHoA2ThdRsrpCE","MmLoadSteeringA4ThldRsrp","InterFreqHoA4ThldRsrpForCe","A3InterFreqHoA2ThldRsrpCeA","A3InterFreqHoA2ThldRsrqCeA","InterFreqHoA2ThldRsrqCeA","InterFreqHoA4ThldRsrqCeA","InterFreqHoA3TimeToTrig","InterFreqServHoA2ThldRsrp","InterFreqServHoA2ThldRsrq","InterFreqHoA3RsrqOffset","InterFreqA3HoHyst","A3InterFreqHoA1A2TrigQuan","A4A5IfHoA1A2TrigQuan","InterFreqHoA3RptQuan","InterFreqHoA4A5RptQuan","IFHoA1A2RsrqTimeToTrig"],"CellMimoParaCfg":["LocalCellId","MimoAdaptiveSwitch","FixedMimoMode","InitialMimoType","MimoSwitch","MuPairingGainThldForTm9","MuPairingMcsThldForTm9","PrbRatioThldForTm9SuMimo","MuMimoMaxPairLayer","MuMimoWeightAdjStrategy","McsIndexThldForAdaptTm9","PairingProbThldForAdaptTm9","HighOrderMimoPairingStrat","RanSharingSchOptSwitch","MuMimoPairingStrategy","HighOrderMuPairingMcsThld","DlTurboPilotCompatIdentTime","DlTurboPilotCompatUeA3Ofs","MimoTmAdaptSpctEffHyst","MimoTmAdaptDecisionPeriod","MimoTmAdaptRank1RateThld","Tm4SmartBfCellSpctEffThld","Tm4SmartBfTransTimeThld","TurboPilotPowerOffset","AdaptiveLayeringSwitch","SrsMeasFilteringThld","CoverageScenario"],"CellUeMeasControlCfg":["LocalCellId","MaxNonIntraMeasObjNum","MaxEutranFddMeasFreqNum","MaxEutranTddMeasFreqNum","MaxUtranFddMeasFreqNum","MaxUtranTddMeasFreqNum","MaxGeranMeasFreqNum","MaxUeTddMeasFreqNum","MaxPrdcInterFMeasFreqNum","InterFreqPeriodicMrCtrlSw","MaxNrMeasFreqNum","MeasOptAlgoSwitch","NsaDcMaxInterFMeasObjNum","NsaMaxLteInterFMeasObjNum","FastUePrstB1MaxMeasObjNum"],"NsaDcMgmtConfig":["LocalCellId","NsaDcAlgoSwitch","NsaDcUeMcgUlAmbrRatio","ScgAdditionBufferDelayThld","ScgAdditionBufferLenThld","ScgAdditionInterval","NrDataVolumeRptCfg","NsaDcUeMcgUlMaximumPower","NsaDcUeScgUlMaximumPower","NsaTdmPcTrigSinrThld","UpperLayerIndicationSwitch","NsaDcLteScellActBfrDelThld","NsaDcLteScellActBfrLenThld","NsaDcPccAnchoringPolicy","VolteUeScgMgmtStrategy","UlQualityThldForScgRelease","VoltePlrThldForScgRelease","NsaDcUePreUserCntThld","HarmonicIntrfAvoidRange","UserNumberHighLoadThld","ImdIntrfFreqAvoidanceType","NsaDcUeLteFunActivationSw","NsaDcPccAnchorA1RsrpThld","NsaDcLteScellConfigIntvl","NsaDcLteScellMeasDuration","PdcpSnOffsetSwitch","IdleModeNsaPccAnchorPolicy","NsaDcFastRetransTrigThld","MeasGapSharingScheme","NsaDcUlPathToLteRateCoeff","NsaDcUlPathToNrRateCoeff","NsaDcAlgoExtSwitch","NsaDcScgAdditionPolicy","ScgAddPenaltyPeriodCount","NsaDcDlSplitLteInitRate","NsaDcDlSplitNrInitRate","DlDataSplitDelayThld","NsaDcDlSplitRlcRate","ExceptionTimesThld","FirstAckRlcPduDelayThld","PerceivedRateThld","ShortPrdNoTfcScgAddIntvl","SaToNsaPccActiveUeNumThld","SaToNsaPccUlIntrfThld","SaToNsaPccUlPrbUsageThld","ScgAddPenaltyDuration","NsaUlCaA2RsrpThld","NsaUlCaA1RsrpThld","NsaLteSCellDeactBfrLenThld","NsaLteSCellDeactThptThld","NsaUlBfrLenThld","PcellA1RsrpThld","PcellA2RsrpThld","ScgRelFreqMeasPunishTimer","DlPrbThldForNsaPccAnchor","NsaDcAlgoEnhSwitch","NrUeOffloadSwitch","NrUeOffloadShortPeriod","NsaDcFastScgAddA1RsrpThld"],"CellUlIcAlgo":["LocalCellId","UlIcA3Offset","SrsIcSwitch","SrsSiceSwitch","SrsAdaptIsDegreeThld"],"ServiceIdentifyPara":["HeartbeatPacketLengthThld","HeartbeatPacketNumberThld","MassFlowBigPacketRateThld","MassFlowDuration","MassFlowPacketNumberThld","LargePktDecThldInitValue","UserServFeaExtTimeWindow","AccelerationServiceAlgoSw"],"CellResel":["LocalCellId","Qhyst","SpeedDepReselCfgInd","TEvaluation","THystNormal","NCellChangeMedium","NCellChangeHigh","QHystSfMedium","QHystSfHigh","SNonIntraSearchCfgInd","SNonIntraSearch","ThrshServLow","CellReselPriority","QRxLevMin","PMaxCfgInd","SIntraSearchCfgInd","SIntraSearch","MeasBandWidthCfgInd","TReselEutran","SpeedStateSfCfgInd","TReselEutranSfMedium","TReselEutranSfHigh","NeighCellConfig","PresenceAntennaPort1","SIntraSearchQ","SNonIntraSearchQ","ThrshServLowQCfgInd","QQualMinCfgInd","QQualMin","TReselForNb","TReselInterFreqForNb","TReselEutranCE","EmtcCellReselPriority","PwrOffsetForReselToIntraNb","QQualMinForCeModeA","QQualMinForCeModeB","QRxLevMinForCeModeA","QRxLevMinForCeModeB","NbReselRelaxedMonMeasThld","SMeasIntraForNbConn","SMeasInterForNbConn","NbConnModeRelaxMonitorThld","EmtcReselRelaxMonMeasThld","AggregationAttribute"],"CellOp":["LocalCellId","TrackingAreaId","CellReservedForOp","OpUlRbUsedRatio","OpDlRbUsedRatio","MMECfgNum","OpUeNumRatio","OpPttUlRbHighThd","OpPttUlRbLowThd","OpPttDlRbHighThd","OpPttDlRbLowThd","OpNonGbrResourceRatio","OperatorPlmnRoundPeriod","OpResourceGroupIndex","RatFreqPriorityGroupId","UlAmrcMode","RbSharingRatioWithOtherOp","OpLevelMlbThldAdjValue","NsaDcRatFreqPriorityGrpId","OpMaxAvailableRbRatio","NsaDcB1RsrpThldOffset","OperatorFunSwitch","OpGteePagingCapacityRatio"],"CellRfShutdown":["LocalCellId","RfShutdownSwitch","StartTime","StopTime","RsPwrAdjOffset","DlPrbThd","UlPrbThd","DlPrbOffset","UlPrbOffset","UENumThd","RfShutdownJudgingPolicy","RfChnShutdownPwrCheckSw","MultiRatJointChnShutdownSw","PenaltyDuration","RfShutdownAlgoSwitch","TimePolicyId","RfShutdownEvalMode","CellAvgDlThptThld","UeAvgDlThptThld","CellAvgDlThptOffset","UeAvgDlThptOffset"],"CellShutdown":["LocalCellId","CellShutdownSwitch","StartTime","StopTime","DlPrbThd","DlPrbOffset","UlPrbThd","UlPrbOffset","ForceShutdownUENumThd","PunishTime","CarrierDynShutdownPrbOfs","CarrierShutdownEnhancedSw","CarrDynShutdnCrsMutingNum","CarrierShutdownCellType","InterBbuCarrierShutdownSw","UENumThd","CarrShutdownTrigJudgePrd","CarrShutdownExitJudgePrd","TimePolicyId","CarrDynShutdnMinDuration","FastExitEvaluationPeriod"],"eUCellSectorEqm":["LocalCellId","SectorEqmId","ReferenceSignalPwr","BaseBandEqmId","ReferenceSignalPwrMargin","SectorCpriCompression","AutoCfgFlag","WeightNO","VisualCellId","SectorEqmCombineGrpId","CellBeamMode","AggregationAttribute","PoleSiteAzimuthOffset","TxPowerOffsetAnt0","TxPowerOffsetAnt1","TxPowerOffsetAnt2","TxPowerOffsetAnt3","Tilt","TxRxMode"],"SccFreqCfg":["PccDlEarfcn","SccDlEarfcn","SccPriority","SccA2Offset","SccA4Offset","BlindScellAddThd","BlindScellDelThd","CtrlMode","SpidGrpId","SccA2RsrpThldExtendedOfs","CnOperatorList","UlSpidGrpId","AggregationAttribute","UlExpSccAddRsrpThldOffset"],"CellServiceDiffCfg":["LocalCellId","ServiceDiffSwitch","CellConStatePrbThd","CellOverloadStatePrbThd","CellConStateUeNumThd","CellOverloadStateUeNumThd","QueueServiceWeight0","QueueServiceWeight1","QueueServiceWeight2","QueueServiceWeight3","QueueServiceWeight4","QueueServiceWeight5","QueueServiceWeight6","MaxExtHeaderTransNum","DlLargePacketSchPriFactor","UlLargePacketSchPriFactor","UlLargePacketDataVoThd","JudgeUlLargePacketCntThd","ExitUlLargePacketCntThd","DlLargePacketUeOptThld","ChnCarrAllocTimeToTrig","DlLrgPktOptTotalTimeUprLmt","AsDlCqiTableAdaptTbsThld","AsUlMcsTableAdaptSinrThld","LowLatencyUeUlMcsUpperLmt"],"PUCCHCfg":["LocalCellId","DeltaShift","NaSriChNum","CqiRbNum","PucchExtendedRBNum","Format1ChAllocMode","SriPeriodAdaptive","Format2ChAllocMode","PucchAllocPolicy","Format3RbNum","Max2CCAckChNum","FixedSriPeriod","Format1CodeChnExpThld","F1bcsAllocFailRateThld","F1bcsChUsageThld","F3AllocFailRateThld","F3ChUsageThld","PucchReduceMinSriPeriod"],"ServiceDiffSetting":["QueueWeight0","QueueWeight1","QueueWeight2","QueueWeight3","QueueWeight4","QueueWeight5","QueueWeight6","QueueWeight7","EnhScellBlindConfigUeType","SchGuaranteeFstMovingUeNum","ServiceDiffSwitch"],"CellPdcchAlgo":["LocalCellId","PdcchPowerBoostUpperLimit","ComSigCongregLv","CceRatioAdjSwitch","SfnPdcchDcsThd","InitPdcchSymNum","VirtualLoadPro","PdcchInitialCceAdjustValue","PdcchSymNumSwitch","CceUseRatio","PdcchAggLvlCLAdjustSwitch","DPDVirtualLoadSwitch","DPDVirtualLoadType","AggLvlSelStrageForDualCW","PdcchCapacityImproveSwitch","PdcchMaxCodeRate","ULDLPdcchSymNum","PDCCHAggLvlAdaptStrage","HysForCfiBasedPreSch","SfnPdcchSdmaThd","UlPdcchAllocImproveSwitch","CceMaxInitialRatio","PdcchPowerEnhancedSwitch","PdcchBlerTarget","HLNetAccSigAggLvlSelEnhSw","EpdcchAlgoSwitch","CceThdtoEnableEpdcch","RbThdtoEnableEpdcch","CceThdtoDisableEpdcch","EcceThdtoDisableEpdcch","RbThdtoDisableEpdcch","HLNetAccSigAttempt","EpdcchSfCfg","UlDlEcceInitialRatioAdjSw","CapacityBfOpt","CCEThdEnableFlowCtrl","CCEThdDisableFlowCtrl","PDCCHPwrUpperLimitOptSw","PdcchSparePowerAllocStrage","VoltePdcchSinrOffset","PdcchDlAggLvlSlcEhnSwitch","PdcchOutLoopAdjBaseStep","PdcchOutLoopAdjLowerLimit","PdcchAdjAlgoSwitch","SplitBeamPdcchSdmaThd","NackDtxRatioThd","SplitBeamPdcchSdmaSw","PdcchPwrCtrlUserNumThd","PdcchBfGainOffset","VoltePdcchOptSwitch","CfiAdjCceThld","VoicePdcchOtLpAdjLowerLmt","PdcchOptimizationSwitch","SplitBeamPdcchSdmaThldOfs","PdcchSdmaWeightType","PdcchPowerCheckSwitch","HarqAckFdbkModeOptThld","CceInitialRatioOptTrigThld","EnhCfiAdaptOptTrigThld","PdcchOuterLoopAdjLowerLmt","AbnUePdcchOptCceUsageThld","AbnUePdcchOptCqiThld","UlCceAllocOptThld","UeMaxAggLevel","PdcchSpecUePwrIncrease","PdcchBdryPwrIncrUpperLmt","PdcchSinrOffset","CceAllocOptDlFailThld","CceAllocOptUlFailThld"],"AsParaGroup":["AsParaGroupID","AsPreallocDuration","AsPreallocMinPeriod","AsPreallocSize","AsSchPriFactor","AsNackCqiAdjValue","AccelerationServiceOptSw","AccServiceUeInactivityTmr","AggregationAttribute","AccServiceUeKeepAliveTimer","GuaranteedUEType","MultiCarrCfgGroupId","DlMinGbr","InterFreqHoGroupId","NsaDcInterFreqHoGroupId","NsaDcRatFreqPriorityGrpId","RatFreqPriorityGroupId","UlMinGbr","NsaDcIntraFreqHoGroupId","IntraFreqHoGroupId","DlGuaranteedRate","AsRlcPdcpParaGroupId"],"UlInterfSuppressCfg":["LocalCellId","UlInterfsuppressionThd","P0UePuschOffset","RASignalMCSOffset","P0UePucchOffset","DeltaMSG2Offset","StrongInfUserThdRatio","ULInfStatisticPeriod","ULInfStatisticPeriodNum","VolteMCSOffset","VoltePucchPcTarSinrOffset","VoltePuschPsdCtrlTarget","RemoteInfULEnhanceSw","PuschEnhDeltaSinrThd","RASignalPcSwitch","UlInterPwrDiffThd","UlIntrfSuppressionValue","ChnCalOptSwitch","RemoteIntrfDlEnhSwitch","InterferenceRbRatioThld","UlSingleSideIntrfImpMitSw","UlHomologousIntrfPctThld","UlIntrfDetectionA3Offset","UlIntrfDetectionTrigThld","UlJointIntrfManagementSw","UlStrongIntrfCorrCoeffThld","UlIntrfPositioningConfig","CellPuschAvailableRbRatio","SrsShiftIntrfDiffThld","UpPTSInterferenceThld","PuschSymCoSchSw","PuschSymCoSchCellNum","ChnCalibFailurePropThld","ChnCalibIntrfThld","ChnCalibEvaluateOptSw"],"CellMLB":["LocalCellId","InterFreqMlbThd","InterRatMlbThd","LoadOffset","LoadDiffThd","InterRatMlbUeNumThd","InitValidPeriod","LoadTransferFactor","MlbTriggerMode","InterFreqMlbUeNumThd","MlbUeNumOffset","MlbMaxUeNum","MlbUeSelectPrbThd","DlDataMlbMode","InterFreqMLBRanShareMode","UeNumDiffThd","HotSpotUeMode","InterFreqIdleMlbMode","MlbMinUeNumThd","MlbMinUeNumOffset","InterFreqUeTrsfType","InterFreqIdleMlbUeNumThd","InterRatIdleMlbUeNumThd","InterFreqLoadEvalPrd","InterRatLoadEvalPrd","FreqSelectStrategy","LoadBalanceNCellScope","InterRatMlbUeNumOffset","IdleUeSelFreqScope","InterRatMlbUeSelStrategy","InterRatMlbUeSelPrbThd","PrbLoadCalcMethod","MlbUeSelectPunishTimer","MlbHoCellSelectStrategy","InterRatMlbTriggerMode","InterRatMlbUeNumModeThd","PunishJudgePrdNum","FreqPunishPrdNum","CellPunishPrdNum","MultiRruMode","InterFreqOffloadOffset","InterFrqUeNumOffloadOffset","CellCapacityScaleFactor","InterRatMlbMaxUeNum","InterRatMlbHoFailPunish","EutranLoadJudgeStrategy","MlbTrigJudgePeriod","MaxSpectralEfficiencyValue","MinSpectralEfficiencyValue","SpectralEffAdjustMaxStep","UeNumDiffOffsetTransCa","MlbIdleUeNumAdjFactor","IdleMlbUeNumDiffThd","L2USmartOffloadThd","L2USmartOffloadOffset","InterFreqMlbUlThd","UeDlPrbLowThdOffset","UeUlPrbHighThdOffset","UeUlPrbLowThdOffset","VideoLoadHighThd","VideoLoadLowThd","VideoDlPrbThd","InterFIdleUeNumOffloadOfs","UlExperienceDiffThd","UlExperienceEvalPrd","UlExperienceMaxUeNum","UlExperienceOffloadThd","UlExperienceOffset","MmLoadSteeringUeNumThld","MmLoadSteeringLayerThld","NCellHoSuccRateThld","MuMimoPrbStatOptSwitch","MmLoadSteeringAdmThld","EnhancedMlbAlgoExtSwitch","NCellVendorSelectionRange","LoadDiffThldOffset","GuaranteedUeMlbUeNumOfs","GuaranteedUeMlbUeNumThld","NbMlbUeSelectionRsrpThld","HeavyLoadBeamUeNumThld","InterFreqBeamMlbUeNumThld","MbbUlAvgPerceivedRateThld","MbbDlAvgPerceivedRateThld","WbbUlAvgPerceivedRateThld","WbbDlAvgPerceivedRateThld","MbbPerceivedRateOffset","WbbPerceivedRateOffset","NbMlbUeSelectionDlMcsThld","InterRatVolteOffldMaxUeNum","MlbSonLogRecordInterval"],"eNodeBAlmCfg":["TrafficFaultyDetectPeriod","SrvIntfAlmCfgSw","AlarmSwitch","NoTfcAlmUlRxFaultDurThld","DlTxPwrFaultDurThld","CodrAlgoSwitch"],"EutranExternalCellPlmn":["Mcc","Mnc","eNodeBId","CellId","ShareMcc","ShareMnc","AggregationAttribute"],"ANR":["DelCellThd","NcellHoStatNum","StatisticPeriod","SpecServiceCellQuerySw","FastAnrRprtAmount","FastAnrRprtInterval","FastAnrCheckPeriod","FastAnrRsrpThd","FastAnrIntraRatMeasUeNum","FastAnrInterRatMeasUeNum","FastAnrIntraRatUeNumThd","FastAnrInterRatUeNumThd","OptMode","StatisticPeriodForNRTDel","StatisticNumForNRTDel","ActivePciConflictSwitch","StartTime","StopTime","FastAnrRscpThd","FastAnrRssiThd","NoHoSetThd","NcellHoForNRTDelThd","FastAnrMode","EventAnrMode","CaUeChoseMode","AnrControlledHoStrategy","SmartPreallocationMode","NoHoSetMode","UtranEventAnrMode","GeranEventAnrMode","EventAnrWithVoipMode","UtranEventAnrCgiTimer","GeranEventAnrCgiTimer","NrtDelMode","UtranNcellHoForNRTDelThd","GeranNcellHoForNRTDelThd","NcellDelPunishPeriod","EutranNcellDelPunNum","UtranNcellDelPunNum","NcellCaThdForNRTDel","HoSucRateForCgiRead","StaPeriodForIRatNRTDel","StaNumForIRatNRTDel","PeriodForNCellRanking","StatPeriodCoeff","FastAnrMonitorStatePeriod","NrFastAnrRsrpThld","NrFr2CgiReadingTimer","NFreqMeasIdleStatePeriod","NFreqMeasStatPeriodNum","NFreqMeasUeNum","NrNcellStatForNrtDelThld","StatPeriodForNrNcell","AnrOptAdviceRptInterval","NoHoNCellRestoreInterval","NrFreqMeasRptNumLowThld","NrFreqMeasRptNumHighThld"],"RruJointCalParaCfg":["LocalCellId","TxChnCalSwitch","TxChnCalTime","TxChnCalPeriod","AauPassivePortCalibPeriod","DssPhaseCalibSwitch","ExternalCalibSwitchFor4T","FddChnCalibOptSw"],"eNodeBResModeAlgo":["BbpResAutoConfigSw","TddBbpResDeployAlgo","FddBbpResDeployAlgo","BbpResAutoRecfgTimer","eNBCellNumCapabilityMode","BbpCpriSharingSwitch","EnbCellDstDeploySw","BackplaneBwLackProtectSw","ServiceMode","ParamCfgProtectSw","eNodeBDataForwardPolicySw","NbCarrierInterBbpDeploySw","DataPlaneRtcModeSw"],"eNBRsvdPara":["RsvdSwPara0","RsvdSwPara1","RsvdSwPara2","RsvdSwPara3","RsvdPara36","RsvdPara37","RsvdPara41","RsvdPara44","RsvdPara45","RsvdPara47","RsvdPara48","RsvdPara49","RsvdPara50","RsvdPara51","RsvdPara52","RsvdPara53","RsvdSwPara4","RsvdSwPara5","RsvdSwPara6","RsvdSwPara7","RsvdPara55","RsvdPara59","RsvdPara60","RsvdPara61","RsvdPara62","RsvdPara63","RsvdPara64","RsvdPara65","RsvdPara66","RsvdPara67","RsvdPara68","RsvdPara70","RsvdPara72","RsvdPara76","RsvdPara77","RsvdPara78","RsvdPara79","RsvdPara80","RsvdPara81","RsvdPara82","RsvdPara83","RsvdPara89","RsvdPara90","RsvdPara91","RsvdPara92","RsvdPara93","RsvdPara94","RsvdPara95","RsvdPara96","RsvdU16Para1","RsvdU16Para2","RsvdU16Para3","RsvdU16Para4","RsvdU16Para5","RsvdU16Para6","RsvdU16Para7","RsvdU16Para8","RsvdU16Para9","RsvdU16Para10","RsvdU8Para1","RsvdU8Para2","RsvdU8Para3","RsvdU8Para4","RsvdU8Para5","RsvdU8Para6","RsvdU8Para7","RsvdU8Para8","RsvdU8Para9","RsvdU8Para10","RsvdU8Para11","RsvdU8Para12","RsvdU8Para13","RsvdU8Para14","RsvdSwPara8","RsvdSwPara9","RsvdSwPara10","RsvdSwPara11"],"eNBCellRsvdPara":["LocalCellId","RsvdSwPara0","RsvdSwPara1","RsvdSwPara2","RsvdSwPara3","RsvdPara22","RsvdPara24","RsvdPara25","RsvdPara26","RsvdPara27","RsvdPara28","RsvdPara29","RsvdPara35","RsvdPara37","RsvdPara39","RsvdPara40","RsvdU32Para5","RsvdU32Para6","RsvdU32Para7","RsvdU32Para8","RsvdU16Para1","RsvdU16Para9","RsvdU16Para10","RsvdU16Para11","RsvdU16Para12","RsvdU16Para13","RsvdU16Para14","RsvdU16Para15","RsvdU16Para16","RsvdU8Para28","RsvdU8Para29","RsvdU8Para30","RsvdU8Para31","RsvdU8Para32","RsvdSwPara4","RsvdSwPara5","RsvdSwPara6","RsvdSwPara7","RsvdSwPara8","RsvdU32Para10","RsvdU32Para11","RsvdU32Para13","RsvdU32Para14","RsvdU32Para15","RsvdU32Para16","RsvdU32Para17","RsvdU32Para18","RsvdU16Para17","RsvdU16Para24","RsvdU16Para25","RsvdU16Para26","RsvdU16Para27","RsvdU16Para28","RsvdU16Para29","RsvdU16Para30","RsvdU16Para31","RsvdU16Para32","RsvdU16Para33","RsvdU16Para34","RsvdU16Para35","RsvdU16Para36","RsvdU8Para38","RsvdU8Para39","RsvdU8Para60","RsvdU8Para61","RsvdU8Para62","RsvdU8Para63","RsvdU8Para64","RsvdU8Para65","RsvdU8Para66","RsvdU8Para67","RsvdU8Para68","RsvdU8Para69","RsvdU8Para70","RsvdU8Para71","RsvdU8Para72","RsvdSwPara9","RsvdSwPara10","RsvdSwPara11","RsvdSwPara12","RsvdSwPara13","RsvdSwPara14","RsvdSwPara15","RsvdU32Para19","RsvdU32Para20","RsvdU32Para21","RsvdU32Para22","RsvdU32Para23","RsvdU16Para37","RsvdU16Para38","RsvdU16Para39","RsvdU16Para40","RsvdU16Para41","RsvdU16Para42","RsvdU16Para43","RsvdU16Para44","RsvdU16Para45","RsvdU16Para46","RsvdU8Para73","RsvdU8Para74","RsvdU8Para75","RsvdU8Para76","RsvdU8Para77","RsvdU8Para78","RsvdU8Para79","RsvdU8Para80","RsvdU8Para81","RsvdU8Para82","RsvdU8Para83","RsvdU8Para84","RsvdU8Para85","RsvdU8Para86","RsvdU8Para87"],"IntraRatHoComm":["IntraRatHoMaxRprtCell","IntraRatHoRprtAmount","IntraFreqHoA3TrigQuan","IntraFreqHoA3RprtQuan","IntraFreqHoRprtInterval","InterFreqHoA4RprtQuan","InterFreqHoRprtInterval","InterFreqHoA1A2TrigQuan","FreqPriInterFreqHoA1TrigQuan","InterFreqHoA4TrigQuan","CovBasedIfHoWaitingTimer","A3InterFreqHoA1A2TrigQuan","FreqPriHoCandidateUeSelPer","FreqPriIFHoWaitingTimer","STUeDssFlexRefarmRsrpOfs","IntraRatHoA1A2TrigQuanCe","FreqPriInHoProtectionTimer","MaxNumHoFwdPdcpPktWithSn","EcgiMeasScgReaddWaitTmr","DedNetworkPingPongAvoidTmr"],"CellCqiAdjAlgo":["LocalCellId","InitDlIblerTarget","InitDeltaCqi","CqiAdjStep","CqiFilterCoefForMcs","CqiOptSwitch","VolteNackDeltaCqi","DlVolteCqiAdjOptSw","MuBfPacketThld","CellDeltaCqiSampSelThd","CellCqiAdjSchCntThld","VolteRptCqiDiffLimit","IblerTargetOffset","DlVolteCqiAdjPrbUsageThld","CqiAdjAmountValidDurThld"],"ReliabServAlgoPara":["LocalCellId","ReliabServType","RelAssurAlgoOptSw","RelAssurPdcchSinrOffset","RelAssurDlPwrBoostSinrThld","RelAssurSchAvoidRbNum","RelAssurUlMcsUpperLimit","RelAssurUlAddlSchDataVol","RelAssurFixedSrPeriod","RelAssurULTargetIbler","RelAssurVoiceUeRelDelayTmr","DlDejitterBufferPktNum","DlDejitterPktInterval","RelAssurDlMcsDecValue","RelAssurHoDelayRsrpThld","RelAssurHoDelayQci","RelAssurUlMcsDecValue"],"CellBf":["LocalCellId","MaxBfRankPara","AntSelUEMubfPairMode","NonAntSelUEMubfPairMode","PdschSplitBeamConfigIndex","SplitSdmaAdaptionPeriod","HighOrderMubfMaxLayer","HighOrderMubfPairRule","MovingUeMuBfScheme","QualUEPortAvoidMode","WaitPairingLayerThd","MassiveMIMOMubfPairRule","MultiLayerThdSwitchToTM7","BfWeightOptDegreeFactor","BfWeightOptChnQltyThldOfs","BfUePowerLimitSwitch","Tm8PairingOptSwitch","TurboBfWbbAvgUeCountThld","MubfPowerNormAdptFactor","AdaptMubfStartThld","DualStreamBfAlgoSw","HeavyLoadSwitchToBfOpt","UeIdentificationSwitch","MubfAlgoOptSwitch","MultiLayerCtrlSwitch","SrsRsrpExcThld","BfWeightOptEnh"],"CellEmtcAlgo":["LocalCellId","EmtcUlRbTargetRatio","EmtcAperCqiTrigPrd","EmtcDlRbTargetRatio","EmtcAlgoSwitch","DlLteRsvNbCount","UlLteRsvNbCount","EmtcVolteSupportSwitch","EmtcNoServAperCqiTrigPrd","EmtcDlFreqHoppingInterval","EmtcUlFreqHoppingInterval","MpdcchPdschFreqHoppingOfs","MpdcchPdschHoppingNbCnt","PuschFreqHoppingOffset","PrachFreqHoppingOffset","EmtcFreqHoppingSwitch","EmtcPdschPuschEnhSwitch","EmtcDynHarqAckDelayParam","EmtcDlSchStrategy","EmtcEnhancedVolteAlgoSw","EmtcInitialAggLvlAdjValue","EmtcInitialCqiAdjValue","EmtcSriRepUeMaxSriUsage","EmtcRachAlgoSwitch","UlEmtcAvailNbCount","EmtcAlgoExtSwitch","EmtcDlInvalidSfCfg"],"NrNRelationship":["LocalCellId","Mcc","Mnc","GnodebId","CellId","BlindConfigIndicator","AggregationAttribute","NCellAdditionTime","AnrFlag"],"NrScgFreqConfig":["PccDlEarfcn","ScgDlArfcn","ScgDlArfcnPriority","NsaDcB1ThldRsrp","NrB1TimeToTrigger","NsaDcSulB1ThldRsrp","AggregationAttribute","ForbiddenSpidGrpId","NsaDcLteNrSimulHoThld","NrB1ReportWaitingTimer","NsaDcB1ThldRsrq","ScgCovAdaptRsrpThld","UlExpScgAddRsrpThldOffset","NsaDcUeMcgUlMaxTxPwrOfs","CaUeScgAddRsrpThldOffset"],"CellMultiCarrUniSch":["LocalCellId","NonCaConnUeScsA1RsrpThld","ScellDeactvWaitingTimer","MobilAdaptCovDlSpctEffThld","MobilAdaptCovUlSpctEffThld","SccAdaptCovRsrpThld","UlTrafficVolumeThld","DlTrafficVolumeThld","FastMovingUeSccCfgInterval","AdaptCovLowFreqRsrpThld","AdaptCovRsrpThld","VgMdlBuildUlTrafficThld","CellMultiCarrUnifiedSchSw","ScellCapbScaleFactor","AdaptCovA4RsrpThld","AdaptCovRsrpThldOffset","AdaptCovPuschSinrThld","AdaptCovA4RsrpThldOfs","AdaptCovLowFreqRsrpThldOfs","ServiceDropRateBaseValue","DetectedLowFreqExtA2Thld","TrafficModeExitPeriodNum","OvlpUeCarrCapbAdjFactor","ActiveUeNumThld"],"VolteAlgoConfig":["LocalCellId","VolteOptSwitch","VoiceRbRsvRsrpThld","EpsFbUlActiveSchDataVol","EpsFbUlActiveSchMinPeriod","AsVolteDlPwrBoostSinrThld","SpsEnterCceThld","SpsExitCceThld","CceLoadSpsEffectiveMode","LinkQltyBasedDlSpsActvThld","LinkQltyBasedUlSpsActvThld","SpsPdschPwrBoostSinrThld","UlSpsMcsDecreaseIblerThld","VolteAnbrDlSchRbNumThld","VolteAnbrqProhibitTimer","VolteDlLowQualSinrThld","FastMovingUeUlLwSpsDataVol","VolteRanDelayBudget","VolteUeUlCaMgmtStrategy","VolteUeScgAddDelayTimer","DelayBudgetRptProhibitTmr","MoVoiceIdentDlSipHighThld","MoVoiceIdentDlSipLowThld","MoVoiceIdentUlSipHighThld","MoVoiceIdentUlSipLowThld","MTVoiceIdentDlSipHighThld","MTVoiceIdentDlSipLowThld","MTVoiceIdentUlSipHighThld","MTVoiceIdentUlSipLowThld","PoorSigQltyUeIdentRsrqThld","PoorSigQltyUeIdentRsrpThld","NCellStopSchTimeRatio","NeighborCellStopSchTime","AsVolteUlPowerOffset","DlCoSchPoorQltyUeIdentThld","AsDlHoSigSpsPktSize","AsVolteUlDataVolume","AsVolteUlAddlSchDataVolume","AsVolteUlMcsUpperLimit","AsUeUlHoAddlSchDataVolume","VolteOptExtSwitch","AsVolteBeforeActSchNum","AsVolteAfterActSchNum","AsVolteSchAvoidRBNum","UlCompnSchBaseTimeUptThld","VolteUeSccAddDelayTimer","VolteUlPrecSchCceUsageThld","VolteCceAlocHighFlRateThld","VolteUlSchWaitTimeThld","VoiceUeReleaseDelayTimer","VolteUeNumHighLoadThld","VolteCceAllcFilRatHighThld","CceUsageHighThld","VolteUeNumHighLoadOffset","VolteCceAlcFlRatHighOffset","CceUsageHighOffset","VolteGuaranteeArpBitValue","PoorVoltePdcchSinrOffset","VolteUlCceAllcFilRatHhThld","AsVolteUlSpsPeriod","AsVolteUlSpsRbNum","VoltePrdcInterFA2RsrqThld","FastMovDlJitterElimDurThld","VolteDlInitTransMcsDec","FastMoveUlMcsSelectionThld","FastMovingUeDlSpsDeaThld","VolteRanUlDelayBudget","VolteSipPktSizeThld","VolteSipPktPreallocatePrd","VolteSipPktPreallocateSize"],"NsaDcAlgoParam":["DlDataSplitSnOffset","StopSplitTimeToTrigger","DlDataSplitPenaltyPeriod","StopSplitRateRatioThld","X2TransMaxRate","AbnDlDataSplitPenaltyPrd","HoNsaBandCombSelectPolicy","NsaDcAlgoSwitch","NsaDcBwDiffThld","NsaS1ProcConflCompatPolicy","FastMovUeNsaLteBwDiffThld","NsaLteBwDiffThld","LaaMeasGuaranteeTimer","NsaLteStableBwDiffThld","NsaDcAlgoExtSwitch","FastMovUeNsaDcBwDiffThld","NsaDcNrCaBwEvalInd","ScgFastAddUeType","LnrCoMeasLteMeasDuration","NrScgAddAfterHoPolicy","NsaDcUlBwDiffThld","NsaLteUlBwDiffThld","AmDrbIntraCellHoSwitch"],"CellIntelAmcConfig":["LocalCellId","IntelligentAmcSwitch","DlPredErrorUpperLimit","DlDataCollectionInterval","DlModelMinUpdatePeriod","UlPredErrorUpperLimit","UlIblerPredErrorUpperLimit","UlFastSinrPredErrUpperLmt","UlFastSinrPredErrorOffset"],"CellRfChnDynMuting":["LocalCellId","RfChnDynMutingAlgoSwitch","RfMuteDlHighLoadTtiNumThld","RfMuteDlPrbThld","RfRcyDlHighLoadTtiNumThld","RfRcyDlPrbThld","StartTime","StopTime","LowPwrRfDynMutingDlPwrThld","LowPwrRfDynMutingDlPrbThld","LowPwrRfDynMutingStartTime","LowPwrRfDynMutingStopTime","RfMuteNrDlHighLoadTtiThld","RfRcyNrDlHighLoadTtiThld","RfDynMuteOptNoAppStrTime","RfDynMuteOptNoAppStpTime","Comb8TRfDynMuteMode","FlexPwrAllocDlPrbThld","FlexPwrAllocExitDlPrbThld"],"eNodeBOamParam":["TransportOamSwitch","InterfaceSonConfigSwitch"],"EnodebPwrSavingAlgo":["DlPdcpFirstPktLatTarget","DlPerceivedRateTarget","EeCarrSelStartTime","EeCarrSelStopTime","PwrSavingAlgoSwitch","DormancySwitch","EeDataSplitStartTime","EeDataSplitStopTime","EeCarrSelMode","CellLoadFilterMode","AsUeSccAddTimer"],"PimInterfSmartAvoid":["LocalCellId","PimAlgoSwitch","PimDlRbAvoidRatio","PimDlPwrReductionLevel","PimInterfThld","PimChnShutdownIntrfThld","PimDlPwrReductionThld","PimIntrfDetectPrbUsageThld"],"CellUlSchExtParam":["LocalCellId","UlSaturationSchSwitch","UlSaturationSchRbExtRatio","UlSaturationSchA3Offset","UlMaxSinrOffset","UlSchExtAdaptSwitch","UlSinrAvgLowerThld","UlSinrAvgMiddleThld","UlSinrAvgUpperThld","UlSinrDiffLowerThld","UlSinrDiffUpperThld","Ul256QamSinrAvgUpperThld"],"SymbolPwrSaving":["LocalCellId","StopBundlingDlTtiPrbThld","TrigBndlSchDlAvgPrbThld","MultiRatSymbolShutdownSw","SymbolShutdownEnhancedSw","MbsfnShutdownStartTime","MbsfnShutdownStopTime","CrsDynMutingStartTime","CrsDynMutingStopTime","CrsDynMutingSymbolNum","CrsDynMuteOptNoAppStrTime","CrsDynMuteOptNoAppStpTime","MinSriPeriod","MinCqiPeriod","MinPreallocationPeriod","UeInactivityTimer"],"CellDlSchExtParam":["LocalCellId","DlMaxAmbrToken","DlMinAmbrToken","DlHeavyLoadOptPrbThld","DlCaDataSplitFactor","PccLoadThld","PccSccLoadRatioThld","AperiodicCqiTrigUeType","DlSchExtSwitch","PreciseRbAllocTbsIndexDec","FastMoveUeNCellIsAmount","DlPcWeakCovUeNumThd","DlPcCrsPwrReduceAmt","DlPcPwrReduceReqPrbThld","SccSchStopResidBlkErrThld","DlHarqRetransTbsIncrease","DlPcReqPwrReducePrbDiffThd","DlPcCrsPwrIncreaseMcsThld","DlPcCrsPwrIncreaseAmt","DlHeavyLoadPrbUsageThld","DlLoadEvalPrbUsageThld"],"SpeedTurboParamGrp":["SpeedTurboParamGrpIndex","UserIdentType","SpeedTurboParaGroupId","SpeedTurboDlIpPktSize","SpeedTurboIpPktNumThld","SpeedTurboIpPktSizeOffset","SpeedTurboTimeWindow","SpeedTurboUlIpPktSize","PktSizeDiffThld","SpeedTurboDetectIntvl","SpeedTurboIpPktNumHighThld","SpeedTurboKeepAliveTimer","SpdTurboUlIpPktSizeOffset","SpdTurboDlIpPktSizeOffset","SpdTurboIdentInterval","SpdTurboIdentMode","SpdTurboSecondParaGrpIndex","SpeedTurboAlgoSwitch","DlTrafficVolumeThld","UlTrafficVolumeThld","SpeedTurboUlDetectIntvl","UlTrafficVolumeLowerThld","DlTrafficVolumeUpperThld"],"eNBCellRsvdParaExt":["LocalCellId","RsvdU8Para1","RsvdU8Para2","RsvdU8Para3","RsvdU8Para4","RsvdU8Para5","RsvdU8Para6","RsvdU8Para7","RsvdU8Para8","RsvdU8Para9","RsvdU8Para10","RsvdU8Para11","RsvdU8Para12","RsvdU8Para13","RsvdU8Para14","RsvdU8Para15","RsvdU8Para16","RsvdU8Para17","RsvdU8Para18","RsvdU8Para19","RsvdU8Para20"],"CellPwrSavingAlgo":["LocalCellId","PwrSavingAlgoSwitch","AvailableRemainingRbRatio","CarrierDynShutdownPh2Sw","IntelPcCrsPwrRdAmt","PwrRdDlPrbThld","PwrRcyDlPrbThld","PwrRdDlHiLdTtiNumThld","PwrRcyDlHiLdTtiNumThld","IntelPcWeakCovUserNumThld","IntelPcStartTime","IntelPcStopTime","IntelPcWeakCovRsrpThld","DormancyCellType","InterFreqHoEnhA2ThldOfs","InterFreqHoEnhA3MeasPrd","InterFreqHoEnhProtectThld"],"X2BlackWhiteList":["Mcc","Mnc","ENodeBId","X2ListType"]}},"dropAttrs":{"APPLICATION":["APPET","APPST","AV","SWVERSION"],"INGCHKTSK":["FLINGCHKITEM","FLINGCHKTM"],"CERTREQ":["ECCCURVE"],"NODE":["APPVERSION","INTERFACEID","LMTVERSION","NERMVERSION","PRODUCTVERSION","SWVERSION"],"EQUIPMENT":["DVAH","DVAL","INTERSUBRACKCLKALIGNMODE","OMCONNENHSWCTLTIME","SPCEM","STAGGEREDDISCHARGESTOPTHLD","TGBKD"],"NTPCP":["KEYID"],"BBP":["BLKTP","CPRIEXMODE","TIME"],"RRUCHAIN":["BITRATESET","CONNPORTNUM","LCN","LSN","LSRN","RATECHGPERIOD"],"IPCLKLNK":["ANNFREQ","CNTNETTYPE","DELAYFREQ","DSTMLTMACTYPE","MASTERPRIO","NEGDURATION","PDELAYREQFREQ","PREHOPIP","PTPVLANID","PTPVLANMODE","SYNCFREQ"],"PEERCLK":["CN","DN","SN","SRN"],"TASM":["DATE","DAY","FREECOUNT","FREQUENCE","HOLDCOUNT","LOCKCOUNT","NETMODE","PERIOD","SAMPLETIME","SEARCHCOUNT","STANDARD","TIME","TM"],"FMU":["INLETTEMPERATUREALMTHLD","TEMPERATUREDELTAALMTHLD"],"MAINSALARMBIND":["NMSACN","NMSAPN","NMSASN","NMSASRN"],"RFU":["ET","RFCONNCN2","RFCONNSN2","RFCONNSRN2","RFTXSIGNDETECTPERIOD","RFTXSIGNDETECTTHLD","ST","TEMPERATUREALMTHLD"],"NEMNT":["ET","ST"],"SECTOREQM":["BEAMAZIMUTHOFFSET","BEAMLAYERSPLIT","BEAMSHAPE","RRU2CN","RRU2SN","RRU2SRN","RRUCN","RRUNUM","RRUSN","RRUSRN"],"eNodeBFunction":["LmtVersion","NermVersion","ProductInterfaceID","ProductVersion"],"CellMaxGroupNum":["CellMaxGroupNum"],"CellRacThd":["DlVideoMaxRate","QCI1RBThd","Qci1SatThd","UlVideoMaxRate"],"CellPucchAlgo":["MinSINR0PUCCH"],"ENodeBAlgoSwitch":["MassiveMimoBeamActType","NonMassiveMimoBeamActType"],"SpeedTurboParamGrp":["IdleServDataVolThld","IdleServWindowSize","ServSamplingPeriod"],"ALMFILTER":["STATCTH","STATRTH","STATTW"],"RRU":["BATTOUTPUNDERVOLTTHLD","CUSTOMDORMANCYSTDSW","DCUVACTHLD","DCUVATHLD","DORMANCYSTARTTIME","DORMANCYSTD","DORMANCYSTOPTIME","DORMANCYTIMER","ET","MECHANICALTILT","PRRUTEMPERATUREALMTHLD","PWRSVGPOLICYID","RFCONNCN2","RFCONNSN2","RFCONNSRN2","RFTXSIGNDETECTPERIOD","RFTXSIGNDETECTTHLD","ST","TEMPERATUREALMTHLD","TXATTEN","TXDUPSW","WIFISW"],"RETSUBUNIT":["CONNSN1","CONNSN2","CONNSRN1","CONNSRN2"],"RETDEVICEDATA":["BEAMWIDTH1","BEAMWIDTH2","BEAMWIDTH3","BEAMWIDTH4","GAIN1","GAIN2","GAIN3","GAIN4"],"GNSS":["ALT","DURATION","LAT","LONG","PRECISION"],"GPS":["ALT","DURATION","LAT","LONG","PRECISION"]}};

  // classes que o SRAN não leva
  var DROP_CLASSES = { LicenseControlStrategy: 1, eUCommCellSectorEqm: 1 };

  // parâmetros que só ficam quando a condição é verdadeira (dependências do modelo SRAN)
  function v(m, k) {
    var a = m.map[k];
    return a == null ? "" : a;
  }
  var COND = {
    ALMPORT: [
      {
        a: ["AID", "AVOL", "PT"],
        keep: function (m) {
          return v(m, "SW") === "1";
        },
        why: "só com SW=ON"
      },
      {
        a: ["DTPRD"],
        keep: function (m) {
          return +v(m, "SRN") >= 60;
        },
        why: "só em porta de RRU (SRN≥60)"
      }
    ],
    APPCERT: [
      {
        a: ["RRUCERTREQSW"],
        keep: function (m) {
          return v(m, "APPTYPE") === "1";
        },
        why: "só com APPTYPE=1"
      }
    ],
    BBP: [
      {
        a: [
          "BBWS",
          "CCNE",
          "CELLDEPLOY",
          "CPRIITFTYPE",
          "CPRIPANELPORTNUM",
          "EXFUNCSW",
          "FRAMEOFFSETMODE",
          "LTEFLEXSPECSW",
          "PWRSVGSW",
          "SRT"
        ],
        keep: function (m) {
          return v(m, "TYPE") === "2";
        },
        why: "só em UBBP (TYPE=2)"
      },
      {
        a: ["CPRIEX"],
        keep: function (m) {
          return v(m, "TYPE") !== "2";
        },
        why: "só fora de UBBP"
      }
    ],
    CPRIPORT: [
      {
        a: ["SFPSW", "MACSECCONNTYPE"],
        keep: function (m) {
          return v(m, "SPN") !== "255";
        },
        why: "só com SPN válido"
      }
    ],
    Cell: [
      {
        a: ["CellRadiusStartLocation", "CellSpecificOffset", "IntraFreqAnrInd", "IntraFreqRanSharingInd", "QoffsetFreq"],
        keep: function (m) {
          return v(m, "NbCellFlag") !== "1";
        },
        why: "não vale para célula NB-IoT"
      }
    ],
    RETPORT: [
      {
        a: ["OCTHD", "OOTHD", "UCTHD", "UOTHD", "THRESHOLDTYPE"],
        keep: function (m) {
          return v(m, "PWRSWITCH") === "0";
        },
        why: "só com PWRSWITCH=OFF"
      }
    ],
    ANTENNAPORT: [
      {
        a: ["OCTHD", "OOTHD", "UCTHD", "UOTHD", "THRESHOLDTYPE"],
        keep: function (m) {
          return v(m, "PWRSWITCH") === "0";
        },
        why: "só com PWRSWITCH=OFF"
      }
    ],
    SUBRACK: [
      {
        a: ["PHYSRN"],
        keep: function (m) {
          return v(m, "TYPE") === "128";
        },
        why: "só no subrack da BBU"
      }
    ],
    TASM: [
      {
        a: ["SYNMODE"],
        keep: function (m) {
          return v(m, "MODE") === "1" && v(m, "CLKSYNCMODE") === "0";
        },
        why: "só com MODE=MANUAL e sincronismo de frequência"
      },
      {
        a: ["FRAMESYNCSW", "LPFNSYNCSW"],
        keep: function (m) {
          return v(m, "CLKSYNCMODE") === "0";
        },
        why: "só com sincronismo de frequência"
      },
      {
        a: ["HOLDINGDURATION", "LOOSETIME"],
        keep: function (m) {
          return v(m, "CLKSYNCMODE") === "1";
        },
        why: "só com sincronismo de tempo"
      }
    ],
    ServiceIdentifyPara: [
      {
        a: [
          "SpeedTurboParaGroupId",
          "SpeedTurboDlIpPktSize",
          "SpeedTurboIpPktNumThld",
          "SpeedTurboIpPktSizeOffset",
          "SpeedTurboTimeWindow",
          "SpeedTurboUlIpPktSize",
          "PktSizeDiffThld",
          "SpeedTurboDetectIntvl",
          "SpeedTurboIpPktNumHighThld",
          "SpeedTurboKeepAliveTimer"
        ],
        keep: function (m, ctx) {
          return ctx.rel < 20;
        },
        why: "saiu do SRAN a partir do RAN20"
      }
    ]
  };
  // a tabela UDT do SRAN é sempre esta (igual nos 9 arquivos de referência, R18/R19/R20)
  var UDT_STD = [
    [1, 40],
    [2, 41],
    [3, 42],
    [4, 43],
    [45, 40],
    [5, 44],
    [6, 45],
    [65, 40],
    [66, 40],
    [67, 40],
    [69, 44],
    [7, 46],
    [70, 45],
    [71, 45],
    [72, 45],
    [73, 45],
    [74, 45],
    [75, 40],
    [76, 45],
    [79, 45],
    [8, 47],
    [80, 45],
    [82, 40],
    [83, 40],
    [84, 40],
    [85, 40],
    [86, 40],
    [9, 48]
  ];

  // ---------------------------------------------------------------- XML mínimo (rápido, sem DOM; serve no navegador e no node)
  function parse(s) {
    var re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<(\/?)([A-Za-z_][\w:.\-]*)([^>]*?)(\/?)>/g;
    var root = { n: "#root", at: {}, c: [], t: "" },
      st = [root],
      m,
      last = 0;
    while ((m = re.exec(s))) {
      var cur = st[st.length - 1];
      if (m.index > last) cur.t += s.slice(last, m.index);
      last = re.lastIndex;
      if (m[1] != null) {
        cur.t += m[1];
        continue;
      }
      if (!m[3]) continue; // comentário / declaração
      if (m[2]) {
        // </tag>
        if (st.length > 1) st.pop();
        continue;
      }
      var at = {},
        ar = /([^\s=]+)\s*=\s*("([^"]*)"|'([^']*)')/g,
        a;
      while ((a = ar.exec(m[4]))) at[a[1]] = a[3] != null ? a[3] : a[4];
      var nd = { n: m[3], at: at, c: [], t: "" };
      cur.c.push(nd);
      if (!m[5]) st.push(nd);
    }
    return root;
  }
  function kid(nd, name) {
    for (var i = 0; i < nd.c.length; i++) if (nd.c[i].n.toLowerCase() === name.toLowerCase()) return nd.c[i];
    return null;
  }
  function kids(nd, name) {
    return nd.c.filter(function (x) {
      return x.n.toLowerCase() === name.toLowerCase();
    });
  }

  // MO = { cls, attrs:[[k,val]], map:{k:val-texto} }  val = "texto" ou [[ [k,v],... ] (elementos)]
  function readMo(cls, nd) {
    var an = kid(nd, "attributes"),
      attrs = [];
    (an ? an.c : []).forEach(function (x) {
      var els = kids(x, "element");
      if (els.length)
        attrs.push([
          x.n,
          els.map(function (e) {
            return e.c.map(function (f) {
              return [f.n, f.t];
            });
          })
        ]);
      else attrs.push([x.n, x.t]);
    });
    return mkMo(cls, attrs);
  }
  // cria um MO (classe + atributos) com o mapa de atributos simples
  function mkMo(cls, attrs) {
    var mo = { cls: cls, attrs: attrs, map: {} };
    attrs.forEach(function (p) {
      if (typeof p[1] === "string") mo.map[p[0]] = p[1];
    });
    return mo;
  }
  // refaz o mapa de atributos simples depois de mudar a lista
  function relink(mo) {
    mo.map = {};
    mo.attrs.forEach(function (p) {
      if (typeof p[1] === "string") mo.map[p[0]] = p[1];
    });
  }

  // ---------------------------------------------------------------- normalizações de valor
  function ip6(s) {
    if (!/^[0-9A-Fa-f:]+$/.test(s) || s.indexOf(":") < 0) return null;
    var dbl = s.split("::");
    if (dbl.length > 2) return null;
    var head = dbl[0] ? dbl[0].split(":") : [],
      tail = dbl.length === 2 && dbl[1] ? dbl[1].split(":") : [];
    if (dbl.length === 1 && head.length !== 8) return null; // "00:00:00", MAC etc. ficam como estão
    if (
      head.concat(tail).some(function (g) {
        return !/^[0-9A-Fa-f]{1,4}$/.test(g);
      })
    )
      return null;
    var fill = 8 - head.length - tail.length;
    if (fill < 0 || (dbl.length === 2 && fill < 1)) return null;
    var g = head.concat(new Array(dbl.length === 2 ? fill : 0).fill("0"), tail);
    return g
      .map(function (x) {
        return parseInt(x, 16).toString(16);
      })
      .join(":");
  }
  // valor normalizado para comparar (datas com 2 dígitos)
  function normVal(s) {
    var d = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
    if (d) return d[1] + "-" + ("0" + d[2]).slice(-2) + "-" + ("0" + d[3]).slice(-2);
    var x = ip6(s);
    return x == null ? s : x;
  }
  // comparação natural (números como número)
  function cmpNat(a, b) {
    var na = /^-?\d+$/.test(a),
      nb = /^-?\d+$/.test(b);
    if (na && nb) return +a - +b;
    if (na !== nb) return na ? -1 : 1;
    return a < b ? -1 : a > b ? 1 : 0;
  }

  // ---------------------------------------------------------------- conversão
  function convert(text, opt) {
    opt = opt || {};
    var rep = { warn: [], info: [], dropCls: {}, dropAttr: {}, added: [], site: "", version: "", cells: 0, unknownCls: [] };
    var tree = parse(text);
    var top = tree.c.filter(function (x) {
      return /backupcfg$/i.test(x.n);
    })[0];
    if (!top) throw new Error("Arquivo não parece um backup de configuração Huawei (não achei <spec:BACKUPCFG>).");
    var fh = kid(top, "spec:fileHeader") || { at: {} };
    var pt = fh.at.producttype || fh.at.productType || "";
    var secs = kids(top, "spec:syndata");
    if (!secs.length) throw new Error("Nenhum bloco <spec:syndata> no arquivo.");
    var fts = secs.map(function (sd) {
      return sd.at.FunctionType || "";
    });
    if (pt === "126" || fts.indexOf("gNodeBFunction") >= 0 || fts.indexOf("NodeBFunction") >= 0)
      throw new Error(
        "Este backup já é SRAN (producttype " + (pt || "?") + ", " + fts.join(" + ") + ") — não é 4G puro e não deve ser convertido."
      );
    if (pt === "118") rep.warn.push("O arquivo já está no formato SRAN (producttype 118) — foi só normalizado.");
    else if (pt && pt !== "3") rep.warn.push("producttype " + pt + " não é o esperado (3 = eNodeB). Confira a saída.");
    // BBU5900 (nenrmversion 5900LTEDATA…) vira BTS5900 = producttype 126; BBU3900 vira BTS3900 = 118
    var PT = /^5900/i.test(fh.at.nenrmversion || "") ? "126" : "118";
    if (PT === "126") rep.info.push("BBU5900: producttype de saída 126 (BTS5900), não 118 (BTS3900).");

    // site
    var site = "";
    secs.forEach(function (sd) {
      var mId = /eNodeBFunctionName=(.+)$/.exec(sd.at.Id || "");
      if (mId && !site) site = mId[1];
    });
    var out = [];
    secs.forEach(function (sd) {
      var ft = sd.at.FunctionType || "";
      var byCls = {},
        order = [];
      kids(sd, "class").forEach(function (cn) {
        cn.c.forEach(function (mn) {
          if (!byCls[mn.n]) {
            byCls[mn.n] = [];
            order.push(mn.n);
          }
          byCls[mn.n].push(readMo(mn.n, mn));
        });
      });
      if (ft === "NODE" && byCls.NE)
        byCls.NE.forEach(function (m) {
          if (m.map.NENAME && !opt.siteFromEnb) site = site || m.map.NENAME;
        });
      out.push({ ft: ft, at: sd.at, byCls: byCls, order: order });
    });
    var neName = "";
    out.forEach(function (s) {
      if (s.byCls.NE)
        s.byCls.NE.forEach(function (m) {
          if (m.map.NENAME) neName = m.map.NENAME;
        });
    });
    site = opt.site || neName || site || "SITE";
    rep.site = site;
    var nerm = fh.at.nenrmversion || "";
    var rel = +((/V\d{3}R(\d{3})/.exec(nerm) || [])[1] || 0);
    rep.version = (fh.at.neversion || "") + (rel ? " (RAN" + rel + ")" : "");

    var rk = !rel ? "19" : rel <= 18 ? "18" : rel >= 20 ? "20" : "19",
      ctx = { rel: rel || 19 };
    var CO = LEARN.classOrder[rk] || {},
      AOR = LEARN.attrOrder[rk] || {},
      AOB = LEARN.attrOrder.base;
    var allKnown = {};
    Object.keys(LEARN.classOrder).forEach(function (r) {
      Object.keys(LEARN.classOrder[r]).forEach(function (f) {
        LEARN.classOrder[r][f].forEach(function (c) {
          allKnown[f + "/" + c] = 1;
        });
      });
    });
    out.forEach(function (s) {
      var known = CO[s.ft] || [];
      var res = {};
      s.order.forEach(function (cls) {
        if (DROP_CLASSES[cls]) {
          var nn = s.byCls[cls].filter(function (m) {
            return m.attrs.length;
          }).length;
          if (nn) rep.dropCls[cls] = nn;
          return;
        }
        var drop = {};
        (LEARN.dropAttrs[cls] || []).forEach(function (a) {
          drop[a] = 1;
        });
        var conds = COND[cls] || [];
        var list = [];
        s.byCls[cls].forEach(function (mo) {
          var hit = {};
          conds.forEach(function (c) {
            if (!c.keep(mo, ctx))
              c.a.forEach(function (a) {
                hit[a] = c.why;
              });
          });
          var at = [];
          mo.attrs.forEach(function (p) {
            var k = p[0],
              val = p[1];
            if (k === "objId" && cls !== "eNodeBFunction") return;
            if (drop[k] || hit[k]) {
              if (typeof val !== "string" || val.trim() !== "") {
                var key = cls + "." + k;
                rep.dropAttr[key] = (rep.dropAttr[key] || 0) + 1;
              }
              return;
            }
            if (typeof val === "string") {
              if (val.trim() === "") return;
              at.push([k, normVal(val)]);
            } else {
              var els = val
                .map(function (e) {
                  return e
                    .filter(function (f) {
                      return f[1].trim() !== "";
                    })
                    .map(function (f) {
                      return [f[0], normVal(f[1])];
                    })
                    .sort(function (x, y) {
                      return x[0] < y[0] ? -1 : x[0] > y[0] ? 1 : 0;
                    });
                })
                .filter(function (e) {
                  return e.length;
                });
              if (!els.length) return;
              els.sort(function (x, y) {
                for (var i = 0; i < Math.min(x.length, y.length); i++) {
                  var c = cmpNat(x[i][1], y[i][1]);
                  if (c) return c;
                }
                return x.length - y.length;
              });
              at.push([k, els]);
            }
          });
          if (!at.length) return; // MO vazio (o backup lista todas as classes) não vai
          var nm = mkMo(cls, at);
          list.push(nm);
        });
        if (!list.length) return;
        if (!allKnown[s.ft + "/" + cls]) rep.unknownCls.push(s.ft + "/" + cls);
        res[cls] = list;
      });

      // ---------- ajustes específicos
      if (s.ft === "NODE") {
        (res.NODE || []).forEach(function (m) {
          setA(m, "PRODUCTTYPE", PT);
          setA(m, "NODENAME", site);
          setA(m, "WM", "0");
          setA(m, "WMEXTENSION", "0");
        });
        (res.APPLICATION || []).forEach(function (m) {
          if (m.map.AT === "3" && m.map.AN !== "eNodeB") {
            rep.info.push('APPLICATION AN "' + m.map.AN + '" → "eNodeB"');
            setA(m, "AN", "eNodeB");
          }
        });
        if (res.UDT) {
          var had = res.UDT.map(function (m) {
            return m.map.UDTNO + ":" + m.map.UDTPARAGRPID;
          })
            .sort()
            .join(",");
          res.UDT = UDT_STD.map(function (u) {
            return mkMo("UDT", [
              ["UDTNO", String(u[0])],
              ["UDTPARAGRPID", String(u[1])]
            ]);
          });
          var now = res.UDT.map(function (m) {
            return m.map.UDTNO + ":" + m.map.UDTPARAGRPID;
          })
            .sort()
            .join(",");
          if (had !== now) rep.added.push("UDT: tabela padrão SRAN (28 entradas; o backup tinha " + had.split(",").length + ")");
        }
        // portas Ethernet 2 e 3 da UMPT + grupos de recurso
        var eth = res.ETHPORT || (res.ETHPORT = []),
          rg = res.RSCGRP || (res.RSCGRP = []);
        (res.MPT || []).forEach(function (mp) {
          var cn = mp.map.CN,
            srn = mp.map.SRN,
            sn = mp.map.SN;
          [2, 3].forEach(function (pn) {
            pn = String(pn);
            var same = function (m) {
              return m.map.CN === cn && m.map.SRN === srn && m.map.SN === sn && (m.map.SBT || "0") === "0" && m.map.PN === pn;
            };
            if (!eth.some(same)) {
              eth.push(
                mkMo("ETHPORT", [
                  ["CN", cn],
                  ["SRN", srn],
                  ["SN", sn],
                  ["SBT", "0"],
                  ["PN", pn],
                  ["PORTID", String(+sn * 10 + +pn)],
                  ["PA", "255"],
                  ["MTU", "1500"],
                  ["SPEED", "255"],
                  ["DUPLEX", "255"],
                  ["ARPPROXY", "0"],
                  ["FC", "1"],
                  ["FERAT", "10"],
                  ["FERDT", "8"],
                  ["FIBERSPEEDMATCH", "0"],
                  ["AUTOCFGFLAG", "1"]
                ])
              );
              rep.added.push("ETHPORT " + cn + "/" + srn + "/" + sn + " porta " + pn);
            }
            if (
              !rg.some(function (m) {
                return same(m) && m.map.PT === "9";
              })
            ) {
              rg.push(
                mkMo("RSCGRP", [
                  ["CN", cn],
                  ["SRN", srn],
                  ["SN", sn],
                  ["BEAR", "1"],
                  ["SBT", "0"],
                  ["PT", "9"],
                  ["PN", pn],
                  ["RSCGRPID", "126"]
                ])
              );
              rep.added.push("RSCGRP Ethernet porta " + pn);
            }
          });
        });
        // rota por túnel (SBT=4, IFT=8) → grupo de recurso do túnel
        (res.IPRT || []).forEach(function (r) {
          if (r.map.SBT !== "4" || r.map.IFT !== "8") return;
          var pn = r.map.IFNO || "0";
          if (
            rg.some(function (m) {
              return m.map.SBT === "4" && m.map.PT === "15" && m.map.PN === pn && m.map.SN === r.map.SN;
            })
          )
            return;
          rg.push(
            mkMo("RSCGRP", [
              ["CN", r.map.CN],
              ["SRN", r.map.SRN],
              ["SN", r.map.SN],
              ["BEAR", "1"],
              ["SBT", "4"],
              ["PT", "15"],
              ["PN", pn],
              ["RSCGRPID", "126"]
            ])
          );
          rep.added.push("RSCGRP do túnel " + pn + " (rota " + r.map.DSTIP + ")");
        });
        if (!eth.length) delete res.ETHPORT;
        if (!rg.length) delete res.RSCGRP;
        addOnce(res, "CPSWITCH", [["ES", "0"]], rep);
        addOnce(
          res,
          "UDPPING",
          [
            ["TIMEOUTTHD", "5000"],
            ["TIMEOUTCNT", "3"],
            ["DSCP", "48"]
          ],
          rep
        );
        if (rel && rel < 20) addOnce(res, "SINGLEIPSWITCH", [["SINGLEIPSW", "0"]], rep);
      }
      if (s.ft === "eNodeBFunction") rep.cells += (res.Cell || []).length;

      // ---------- ordem das classes e dos parâmetros como no SRAN do MAE
      var names = Object.keys(res),
        pos = {};
      known.forEach(function (c, i) {
        pos[c] = i;
      });
      var orig = {};
      s.order.forEach(function (c, i) {
        orig[c] = i;
      });
      names.sort(function (a, b) {
        var pa = pos[a],
          pb = pos[b];
        if (pa != null && pb != null) return pa - pb;
        if (pa != null) return -1;
        if (pb != null) return 1;
        return (orig[a] || 0) - (orig[b] || 0);
      });
      s.classes = names.map(function (c) {
        var ao = AOR[c] || AOB[c];
        if (ao) {
          var ix = {};
          ao.forEach(function (a, i) {
            ix[a] = i;
          });
          res[c].forEach(function (m) {
            m.attrs = m.attrs
              .map(function (p, i) {
                return [p, ix[p[0]] != null ? ix[p[0]] : 1e6 + i];
              })
              .sort(function (x, y) {
                return x[1] - y[1];
              })
              .map(function (x) {
                return x[0];
              });
          });
        }
        // ordem dos MOs: o MAE grava em ordem de texto dos valores (bate em ~92% das classes de referência)
        res[c] = res[c]
          .map(function (m, i) {
            return {
              m: m,
              i: i,
              k: m.attrs.map(function (p) {
                return typeof p[1] === "string" ? p[1] : "";
              })
            };
          })
          .sort(function (x, y) {
            for (var j = 0; j < Math.min(x.k.length, y.k.length); j++) if (x.k[j] !== y.k[j]) return x.k[j] < y.k[j] ? -1 : 1;
            return x.k.length - y.k.length || x.i - y.i;
          })
          .map(function (x) {
            return x.m;
          });
        return { cls: c, mos: res[c] };
      });
    });

    // ---------------------------------------------------------------- escrita
    var L = [];
    L.push('<?xml version="1.0" encoding="ISO-8859-1"?>');
    L.push('<spec:backupcfg xmlns:spec="1.0.0">');
    L.push(
      ' <spec:fileHeader fileformatversion="' +
        (fh.at.fileFormatVersion || fh.at.fileformatversion || "1.2.0") +
        '" nenrmversion="' +
        nerm.replace(/LTEDATA/i, "BTSDATA") +
        '" neversion="' +
        (fh.at.neversion || "") +
        '" producttype="' +
        PT +
        '" syntype="synall" FID="' +
        (opt.fid || fid()) +
        '"/>'
    );
    out.forEach(function (s) {
      var id = s.ft === "NODE" ? "NODENAME=" + site : s.at.Id || "";
      L.push(
        ' <spec:syndata FunctionType="' +
          s.ft +
          '" Id="' +
          id +
          '" nermversion="' +
          (s.at.nermversion || "") +
          '" productversion="' +
          (s.at.productversion || "") +
          '">'
      );
      s.classes.forEach(function (c) {
        L.push("  <class>");
        c.mos.forEach(function (m) {
          L.push("   <" + c.cls + ">", "    <attributes>");
          m.attrs.forEach(function (p) {
            if (typeof p[1] === "string") {
              L.push("     <" + p[0] + ">" + p[1] + "</" + p[0] + ">");
              return;
            }
            L.push("     <" + p[0] + ">");
            p[1].forEach(function (e) {
              L.push("      <element>");
              e.forEach(function (f) {
                L.push("       <" + f[0] + ">" + f[1] + "</" + f[0] + ">");
              });
              L.push("      </element>");
            });
            L.push("     </" + p[0] + ">");
          });
          L.push("    </attributes>", "   </" + c.cls + ">");
        });
        L.push("  </class>");
      });
      L.push(" </spec:syndata>");
    });
    L.push(" <spec:inventoryData>");
    ["ATINVENTORYUNIT", "EQMTOATINVENTORYUNIT", "EQMTOINVENTORYUNITHW", "INVENTORYUNITHW", "TOINVENTORYUNITHW"].forEach(function (t) {
      L.push("  <" + t + ">", "  </" + t + ">");
    });
    L.push(" </spec:inventoryData>");
    L.push("</spec:backupcfg>");
    var body = L.join("\n") + "\n";
    rep.mos = out.reduce(function (n, s) {
      return (
        n +
        s.classes.reduce(function (k, c) {
          return k + c.mos.length;
        }, 0)
      );
    }, 0);
    rep.classes = out.reduce(function (n, s) {
      return n + s.classes.length;
    }, 0);
    return { body: body, report: rep, fileName: site + ".xml" };
  }
  // grava um atributo no MO e refaz o mapa
  function setA(m, k, val) {
    for (var i = 0; i < m.attrs.length; i++)
      if (m.attrs[i][0] === k) {
        m.attrs[i][1] = val;
        relink(m);
        return;
      }
    m.attrs.push([k, val]);
    relink(m);
  }
  // acrescenta um MO obrigatório que não veio no backup (registra no relatório)
  function addOnce(res, cls, attrs, rep) {
    if (res[cls]) return;
    res[cls] = [mkMo(cls, attrs)];
    rep.added.push(
      cls +
        " (" +
        attrs
          .map(function (p) {
            return p[0] + "=" + p[1];
          })
          .join(", ") +
        ")"
    );
  }
  // id único de arquivo (segundos + aleatório), no padrão do MAE
  function fid() {
    var s = String(Math.floor(Date.now() / 1000)),
      cs = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
    while (s.length < 24) s += cs[Math.floor(Math.random() * cs.length)];
    return s;
  }

  // ---------------------------------------------------------------- CRC do arquivo = SHA-256 do conteúdo (ISO-8859-1)
  function latin1(s) {
    var b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      b[i] = c < 256 ? c : 63;
    }
    return b;
  }
  // SHA-256 (o MAE confere o hash dos arquivos do pacote)
  function sha256(bytes) {
    var K = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be,
      0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174, 0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa,
      0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967, 0x27b70a85,
      0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3,
      0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070, 0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f,
      0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    var H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    var n = bytes.length,
      tot = ((n + 9 + 63) >> 6) << 6,
      b = new Uint8Array(tot);
    b.set(bytes);
    b[n] = 0x80;
    var bits = n * 8,
      dv = new DataView(b.buffer);
    dv.setUint32(tot - 4, bits >>> 0);
    dv.setUint32(tot - 8, Math.floor(bits / 4294967296));
    var W = new Uint32Array(64);
    for (var o = 0; o < tot; o += 64) {
      for (var i = 0; i < 16; i++) W[i] = dv.getUint32(o + i * 4);
      for (i = 16; i < 64; i++) {
        var x = W[i - 15],
          y = W[i - 2];
        var s0 = ((x >>> 7) | (x << 25)) ^ ((x >>> 18) | (x << 14)) ^ (x >>> 3);
        var s1 = ((y >>> 17) | (y << 15)) ^ ((y >>> 19) | (y << 13)) ^ (y >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) | 0;
      }
      var a = H[0],
        bb = H[1],
        c = H[2],
        d = H[3],
        e = H[4],
        f = H[5],
        g = H[6],
        h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7));
        var t1 = (h + S1 + ((e & f) ^ (~e & g)) + K[i] + W[i]) | 0;
        var S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10));
        var t2 = (S0 + ((a & bb) ^ (a & c) ^ (bb & c))) | 0;
        h = g;
        g = f;
        f = e;
        e = (d + t1) | 0;
        d = c;
        c = bb;
        bb = a;
        a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0;
      H[1] = (H[1] + bb) | 0;
      H[2] = (H[2] + c) | 0;
      H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0;
      H[5] = (H[5] + f) | 0;
      H[6] = (H[6] + g) | 0;
      H[7] = (H[7] + h) | 0;
    }
    return H.map(function (w) {
      return ("00000000" + (w >>> 0).toString(16)).slice(-8);
    })
      .join("")
      .toUpperCase();
  }
  // texto final + bytes (ISO-8859-1) prontos para salvar
  function finish(body) {
    var crc = sha256(latin1(body));
    var full = body + "<!--CRC=0x" + crc + "-->";
    return { text: full, bytes: latin1(full), crc: crc };
  }
  function checkCrc(text) {
    var i = text.lastIndexOf("<!--CRC=0x");
    if (i < 0) return null;
    return sha256(latin1(text.slice(0, i))) === text.slice(i + 10, i + 74).toUpperCase();
  }
  // bytes ISO-8859-1 → texto
  function bytesToText(u8) {
    // ISO-8859-1 / ASCII → string (1 byte = 1 caractere)
    var s = "",
      CH = 0x8000;
    for (var i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH));
    return s;
  }

  return {
    convert: convert,
    finish: finish,
    checkCrc: checkCrc,
    sha256: sha256,
    latin1: latin1,
    bytesToText: bytesToText,
    parse: parse,
    normVal: normVal,
    cmpNat: cmpNat,
    rules: { dropClasses: Object.keys(DROP_CLASSES), cond: COND, udt: UDT_STD, learn: LEARN }
  };
})();

/* ---------------------------------------------------------------- interface da aba */
(function () {
  "use strict";
  if (typeof document === "undefined") return;
  var $ = function (id) {
    return document.getElementById(id);
  };
  var esc = function (s) {
    return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  };
  var pane = $("pane-s4g");
  if (!pane) return;
  var C = SRANCONV;

  var css = document.createElement("style");
  css.textContent = [
    "#pane-s4g .s4-nav{display:flex;gap:8px;margin:0 0 12px;flex-wrap:wrap}",
    "#pane-s4g .s4-nav button{display:flex;flex-direction:column;align-items:flex-start;gap:2px;padding:9px 16px;border:1px solid var(--border);border-radius:10px;background:var(--surface,#fff);color:inherit;cursor:pointer;text-align:left}",
    "#pane-s4g .s4-nav button span{font-size:12px;color:var(--text-muted);font-weight:400}",
    "#pane-s4g .s4-nav button[aria-selected=true]{border-color:var(--accent);box-shadow:inset 0 -3px 0 var(--accent)}",
    "#pane-s4g .s4-hero{display:flex;gap:16px;justify-content:space-between;align-items:flex-start;flex-wrap:wrap}",
    "#pane-s4g .s4-hero h2{margin:0 0 4px;font-size:17px}#pane-s4g .s4-hero p{margin:0;max-width:900px}",
    "#pane-s4g .chips{display:flex;gap:6px;flex-wrap:wrap}",
    "#pane-s4g .chip{display:inline-block;border-radius:999px;padding:3px 10px;font-size:12px;font-weight:600;background:var(--c-line2);color:var(--c-text2);white-space:nowrap}",
    "#pane-s4g .chip.ok{background:var(--c-okbg);color:var(--c-ok)}#pane-s4g .chip.wa{background:var(--c-warnbg);color:var(--c-warn)}",
    "#pane-s4g .chip.er{background:var(--c-danger-bg2);color:var(--c-accent)}#pane-s4g .chip.in{background:var(--c-info-bg);color:var(--c-info)}",
    "#pane-s4g .s4-drop{border:2px dashed var(--border);border-radius:10px;background:var(--surface-alt);padding:22px 16px;text-align:center;cursor:pointer;transition:background .15s,border-color .15s}",
    "#pane-s4g .s4-drop:hover,#pane-s4g .s4-drop:focus-visible{border-color:var(--accent);outline:none}",
    "#pane-s4g .s4-drop.over{border-color:var(--accent);background:var(--c-danger-bg2)}",
    "#pane-s4g .s4-drop .ic{font-size:30px;line-height:1}#pane-s4g .s4-drop b{display:block;font-size:14.5px;margin:6px 0 2px}",
    "#pane-s4g .s4-drop span{color:var(--text-muted);font-size:12.5px}",
    "#pane-s4g .row{display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:8px 0}",
    "#pane-s4g .opt{display:flex;gap:14px;flex-wrap:wrap;margin:8px 0 0;font-size:13px}#pane-s4g .opt label{display:flex;gap:6px;align-items:center}",
    "#pane-s4g table.s4t{border-collapse:collapse;width:100%;font-size:12.5px;font-family:var(--font,'Segoe UI',Arial,sans-serif);table-layout:auto}",
    "#pane-s4g table.s4t th{background:var(--c-alt);color:var(--c-muted);font-weight:600;text-align:left;padding:6px 8px;border-bottom:1px solid var(--c-border);position:sticky;top:0}",
    "#pane-s4g table.s4t td{padding:6px 8px;border-bottom:1px solid var(--c-line2);vertical-align:top;white-space:normal}",
    "#pane-s4g table.s4t th{white-space:nowrap;padding-right:10px}#pane-s4g table.s4t td.src{max-width:260px;word-break:break-all;font-size:11.5px}",
    "#pane-s4g .chip{font-family:var(--font,'Segoe UI',Arial,sans-serif);border:0}",
    "#pane-s4g table.s4t td.mono{font-family:Consolas,'Courier New',monospace}",
    "#pane-s4g table.s4t td.act{white-space:nowrap}#pane-s4g table.s4t td.act button{padding:4px 9px;font-size:12px;margin:0 3px 3px 0}",
    "#pane-s4g .tw{max-height:560px;overflow:auto;border:1px solid var(--c-line2);border-radius:8px}",
    "#pane-s4g details.rep{margin-top:4px}#pane-s4g details.rep summary{cursor:pointer;color:var(--c-info);font-size:12px}",
    "#pane-s4g details.rep ul{margin:4px 0 0 16px;padding:0;font-size:12px;line-height:1.45}",
    "#pane-s4g details.rep code{font-size:11.5px}",
    "#pane-s4g .s4-msg{border-radius:8px;padding:8px 12px;margin:6px 0;font-size:13px}",
    "#pane-s4g .s4-msg.wa{background:var(--c-warnbg);color:var(--c-warn)}#pane-s4g .s4-msg.er{background:var(--c-danger-bg2);color:var(--c-accent2)}#pane-s4g .s4-msg.ok{background:var(--c-okbg);color:var(--c-ok)}",
    "#pane-s4g .rules{font-size:13px;line-height:1.5}#pane-s4g .rules li{margin:2px 0}#pane-s4g .rules code{font-size:12px;background:var(--c-bg);padding:0 4px;border-radius:4px}",
    "#pane-s4g .empty{color:var(--c-faint);font-size:13px;padding:14px 4px}",
    "#s4Mode4g .fld{display:flex;flex-direction:column;gap:3px;font-size:12.5px;color:var(--text-muted)}#s4Mode4g .fld input{font:inherit;font-size:13.5px;color:var(--text);padding:7px 9px;border:1px solid var(--border);border-radius:8px;min-width:260px;background:#fff}",
    "#s4Mode4g .or{color:var(--c-faint);font-size:12px;margin:10px 0 6px;text-align:center}",
    "#s4Mode4g .prog{font-size:12.5px;color:var(--text-muted);margin-top:6px;min-height:18px}#s4Mode4g .prog .ok{color:var(--c-ok)}#s4Mode4g .prog .er{color:var(--c-accent)}"
  ].join("\n");
  document.head.appendChild(css);

  pane.innerHTML =
    '<nav class="s4-nav" role="tablist" aria-label="Tipo de site">' +
    '<button type="button" role="tab" id="s4Nav3g" aria-selected="true"><b>3G puro + LTE → SRAN</b><span>backup 3G + eRPD + ENG-SI → FullScript</span></button>' +
    '<button type="button" role="tab" id="s4Nav4g" aria-selected="false"><b>4G puro → SRAN</b><span>converter o backup do eNodeB</span></button>' +
    '</nav><div id="s4Mode3g"></div><div id="s4Mode4g" hidden>' +
    '<section class="card s4-hero"><div><h2>4G puro → SRAN — conversão do backup da BBU</h2>' +
    '<p class="muted">Transforma o backup de configuração do site no formato <b>4G puro</b> (eNodeB só LTE: <code>ENBCFG.XML</code>, producttype 3, <code>3900LTEDATA</code>) ' +
    "no formato <b>SRAN</b> (producttype 118 <code>3900BTSDATA</code> na BBU3900; 126 <code>5900BTSDATA</code> na BBU5900) — o mesmo arquivo que o MAE gerava antes de a Huawei descontinuar a função. " +
    "Com o SRAN carregado (<b>DLD CFGFILE</b>), o site passa a trabalhar no modelo SRAN (multimodo). Tudo roda neste navegador; nenhum arquivo sai do computador.</p></div>" +
    '<div class="chips" id="s4Chips"></div></section>' +
    '<section class="card"><h2><span class="n">1</span>Backups da BBU</h2>' +
    '<div class="row"><label class="fld">NE do eNodeB no MAE (vários: separe por vírgula)<input id="s4Ne" list="s4NeList" placeholder="ex.: NLBNPH01, 18NLQITO01" spellcheck="false" autocomplete="off"><datalist id="s4NeList"></datalist></label>' +
    '<button class="primary" type="button" id="s4Bkp" style="align-self:flex-end">Fazer backup pelo MAE</button></div>' +
    '<div class="prog" id="s4BkpSt"></div>' +
    '<div class="or">ou solte os backups que você já tem</div>' +
    '<div class="s4-drop" id="s4Drop" tabindex="0" role="button" aria-label="Escolher ou arrastar os backups">' +
    '<div class="ic">🗜️</div><b>Arraste aqui os backups (vários de uma vez)</b>' +
    "<span>Aceita o pacote do backup <code>…BKPFileOf_swmengine…tar.gz</code>, o <code>ENBCFG.XML.gz</code>, o <code>ENBCFG.XML</code> ou um <code>.zip</code> com eles. " +
    "Se soltar junto um SRAN já feito pelo MAE (mesmo site), a aba compara os dois. Um <code>CFGDATA.XML</code> que já é SRAN (5900, 5G, LampSite) não é convertido: aparece no card ★ com as diferenças e os comandos equivalentes.</span>" +
    '<input type="file" id="s4File" multiple hidden accept=".gz,.tgz,.tar,.xml,.XML,.zip">' +
    "</div>" +
    '<div class="opt">' +
    '<label title="Grava a linha &lt;!--NeedIntegrityValidate=true--&gt; antes do CRC (alguns SRAN do MAE trazem). Normalmente não precisa."><input type="checkbox" id="s4Integ"> marcar NeedIntegrityValidate</label>' +
    "</div>" +
    '<div id="s4Msg"></div></section>' +
    '<section class="card"><h2><span class="n">2</span>Resultado</h2>' +
    '<div class="row"><button class="primary" type="button" id="s4Zip" disabled>Baixar todos (.zip)</button>' +
    '<button class="ghost" type="button" id="s4Clear">Limpar lista</button><span class="muted u-fs-12_5" id="s4St"></span></div>' +
    '<div class="tw"><table class="s4t"><thead><tr><th>Site</th><th>Arquivo de origem</th><th>Versão</th><th>Células</th><th>MOs no SRAN</th><th>Conversão</th><th>Conferência com SRAN do MAE</th><th>Ações</th></tr></thead>' +
    '<tbody id="s4Body"><tr><td colspan="8" class="empty">Nenhum backup carregado.</td></tr></tbody></table></div>' +
    '<p class="muted u-fs-12_5 u-m-8-0-0">O nome do arquivo gerado é o NE (<code>NENAME</code>) + <code>.xml</code>, como no MAE. ' +
    "<b>Enviar p/ CFGFILE</b> abre a aba <b>2 · BKP, CFGFILE e SW → CFGFILE</b> com o XML já escolhido para o upload e o <code>DLD CFGFILE</code>.</p></section>" +
    '<section class="card" id="s4InspCard" hidden><h2><span class="n">★</span>Backup que já é SRAN — o que tem de diferente e comandos equivalentes</h2>' +
    '<p class="muted u-fs-12_5 u-m-0-0-8">Arquivo SRAN (BTS3900 118 / BTS5900 126, com 5G, LampSite…) não é convertido: a aba lê o que ele tem, aponta o que foge do site macro e dá os <b>LST</b> para conferir no site e o <b>MML equivalente</b> dos MOs.</p>' +
    '<div id="s4Insp"></div></section>' +
    '<section class="card"><h2><span class="n">3</span>O que a conversão faz</h2><div class="rules" id="s4Rules"></div></section></div>';
  (function () {
    var b3 = $("s4Nav3g"),
      b4 = $("s4Nav4g");
    // alterna entre os modos 3G puro + LTE e 4G puro
    function show(m) {
      b3.setAttribute("aria-selected", m === "3g");
      b4.setAttribute("aria-selected", m === "4g");
      $("s4Mode3g").hidden = m !== "3g";
      $("s4Mode4g").hidden = m !== "4g";
    }
    b3.addEventListener("click", function () {
      show("3g");
    });
    b4.addEventListener("click", function () {
      show("4g");
    });
    window.addEventListener("load", function () {
      if (typeof SRAN3G === "undefined") {
        show("4g");
        b3.hidden = true;
      }
    });
  })();

  // ---------------------------------------------------------------- regras (documentação na tela)
  (function () {
    var R = C.rules,
      cond = [];
    Object.keys(R.cond).forEach(function (cls) {
      R.cond[cls].forEach(function (c) {
        cond.push("<code>" + cls + "</code>: " + c.a.join(", ") + " — " + esc(c.why));
      });
    });
    var dropN = 0;
    Object.keys(R.learn.dropAttrs).forEach(function (k) {
      dropN += R.learn.dropAttrs[k].length;
    });
    $("s4Rules").innerHTML =
      "<ul>" +
      "<li><b>Cabeçalho</b>: <code>producttype</code> 3 → <code>118</code> (BBU3900) ou <code>126</code> (BBU5900), <code>nenrmversion</code> <code>3900LTEDATA…</code> → <code>3900BTSDATA…</code>, sai <code>synlabel</code>/<code>eNodeBSpec</code>/<code>compatibleNrmVersionList</code>; " +
      "bloco <code>NODE</code> passa a se chamar <code>NODENAME=&lt;site&gt;</code>; no fim entram o <code>inventoryData</code> vazio e o <code>CRC</code> (SHA-256 do arquivo).</li>" +
      "<li><b>Limpeza</b>: o backup lista todas as classes, inclusive vazias — MO sem parâmetro não vai; parâmetro vazio não vai; comentários e <code>objId</code> saem; " +
      "datas ficam <code>AAAA-MM-DD</code>; IPv6 por extenso em minúsculas (<code>fe80:0:0:0:…</code>); listas (<code>element</code>) em ordem.</li>" +
      "<li><b>Classes que o SRAN não leva</b>: " +
      R.dropClasses
        .map(function (c) {
          return "<code>" + c + "</code>";
        })
        .join(", ") +
      ".</li>" +
      "<li><b>" +
      dropN +
      " parâmetros</b> só de leitura/versão (ex.: <code>NODE.SWVERSION</code>, <code>APPLICATION.AV</code>, <code>TASM.DATE</code>, <code>RRU.ST</code>) saem.</li>" +
      "<li><b>Dependências</b> (o parâmetro só fica quando vale):<ul><li>" +
      cond.join("</li><li>") +
      "</li></ul></li>" +
      "<li><b>NODE</b>: <code>PRODUCTTYPE=118</code> (5900: <code>126</code>), <code>NODENAME=&lt;site&gt;</code>, <code>WM=0</code>, <code>WMEXTENSION=0</code>. <b>APPLICATION</b>: <code>AN</code> “default” → “eNodeB”.</li>" +
      "<li><b>Transmissão</b>: portas <code>ETHPORT</code> 2 e 3 da UMPT (<code>PORTID = SN×10+PN</code>, PA/SPEED/DUPLEX=255, ARPPROXY=0) e os <code>RSCGRP</code> 126 delas; " +
      "rota por túnel (<code>IPRT</code> SBT=4, IFT=8) ganha o <code>RSCGRP</code> do túnel (SBT=4, PT=15).</li>" +
      "<li><b>Classes novas</b>: <code>CPSWITCH</code> (ES=0), <code>UDPPING</code> (5000 ms, 3, DSCP 48) e, até o RAN19, <code>SINGLEIPSWITCH</code> (0). " +
      "<code>UDT</code> vira a tabela padrão do SRAN (" +
      R.udt.length +
      " entradas: 1–9, 45, 65–67, 69–76, 79, 80, 82–86).</li>" +
      "<li><b>Ordem</b> das classes e dos parâmetros como no SRAN do MAE para a mesma versão (RAN18 SPC220, RAN19 SPC260, RAN20 SPC270).</li>" +
      '</ul><p class="muted u-fs-12_5 u-m-6-0-0">Regras tiradas da comparação de 8 sites (backup original × SRAN do MAE): ' +
      "a saída bate com o MAE em 100% dos MOs, parâmetros e valores nos 8. Classe desconhecida (fora das referências) é mantida e aparece como aviso.</p>";
  })();

  // ---------------------------------------------------------------- leitura dos arquivos (zip / tar.gz / gz / xml)
  var items = [],
    refs = [],
    seq = 0,
    insp = [];
  // ---------------------------------------------------------------- SRAN pronto: leitura + equivalências (núcleo CFG_INSPECT)
  function drawInsp() {
    var card = $("s4InspCard");
    if (!card) return;
    card.hidden = !insp.length;
    $("s4Insp").innerHTML = insp
      .map(function (o, i) {
        var R = o.R;
        var hw = R.boards
          .map(function (b) {
            return b.type + " slot " + b.sn + (b.ws ? " (" + b.ws + ")" : "");
          })
          .join(" · ");
        var rr = R.rrus
          .map(function (u) {
            return (
              "<tr><td>" +
              esc(u.cn + "/" + u.srn + "/" + u.sn) +
              "</td><td>" +
              esc(u.type) +
              "</td><td>" +
              esc(u.mode) +
              "</td><td>" +
              esc(u.tx + "T" + u.rx + "R") +
              "</td><td>" +
              esc(u.name) +
              "</td><td>" +
              esc(u.chain) +
              (u.viaRhub ? " (RHUB " + esc(u.head) + ")" : " (" + esc(u.head) + ")") +
              "</td></tr>"
            );
          })
          .join("");
        var lc =
          R.lte
            .map(function (c) {
              return (
                "<tr><td>LTE</td><td>" +
                esc(c.id) +
                "</td><td>" +
                esc(c.name) +
                "</td><td>B" +
                esc(c.band) +
                " " +
                esc(c.freq) +
                " · " +
                esc(c.earfcn) +
                " · " +
                esc(c.bw) +
                "</td><td>" +
                esc(c.pci) +
                "</td><td>" +
                esc(c.txrx) +
                "</td><td>" +
                (c.bind === "GRUPO" ? "grupo " + esc(c.grp.join(",")) + " → SECEQM " : "SECEQM ") +
                esc(c.secs.join(",")) +
                " · BB " +
                esc(c.bb.join(",")) +
                "</td><td>" +
                (c.rs !== "" ? (c.rs / 10).toFixed(1) + " dBm" : "") +
                "</td></tr>"
              );
            })
            .join("") +
          R.nr
            .map(function (c) {
              return (
                "<tr><td>NR</td><td>" +
                esc(c.id) +
                "</td><td>" +
                esc(c.name) +
                "</td><td>" +
                esc(c.band) +
                " · " +
                esc(c.dl) +
                " (SSB " +
                esc(c.ssb) +
                ") · " +
                esc(c.scs) +
                "</td><td>" +
                esc(c.pci) +
                "</td><td>" +
                esc(c.txrx) +
                "</td><td>TRP " +
                esc(c.trp) +
                " → SECEQM " +
                esc(c.secs.join(",")) +
                " · BB " +
                esc(c.bb === "255" ? "auto" : c.bb) +
                "</td><td>" +
                (c.pwr ? (c.pwr / 10).toFixed(1) + " dBm" : "") +
                "</td></tr>"
              );
            })
            .join("");
        return (
          '<div class="s4-insp"><h3 class="u-m-6-0">' +
          esc(R.site) +
          ' <span class="muted u-fw-400 u-fs-12_5">' +
          esc(
            R.product +
              " · producttype " +
              R.producttype +
              " · " +
              R.version +
              " · " +
              R.functions.join(" + ") +
              (R.lampsite ? " · LampSite" : "")
          ) +
          "</span></h3>" +
          '<div class="muted u-fs-12_5">' +
          esc(R.bbu) +
          " · " +
          esc(hw) +
          " · origem: " +
          esc(o.src) +
          "</div>" +
          '<h4 class="u-m-10-0-4">O que tem de diferente</h4><ul>' +
          R.diffs
            .map(function (x) {
              return "<li><b>" + esc(x.t) + "</b>: " + esc(x.x) + "</li>";
            })
            .join("") +
          "</ul>" +
          (R.checks.length
            ? '<h4 class="u-m-10-0-4">Conferências</h4><ul>' +
              R.checks
                .map(function (x) {
                  return (
                    '<li class="' +
                    (x.ok ? (x.info ? "" : "ok") : "er") +
                    '">' +
                    (x.ok ? (x.info ? "ℹ " : "✓ ") : "✗ ") +
                    esc(x.x) +
                    "</li>"
                  );
                })
                .join("") +
              "</ul>"
            : "") +
          '<div class="tw"><table class="s4t"><thead><tr><th>RRU / pRRU</th><th>Tipo</th><th>Modo</th><th>TxRx</th><th>Nome</th><th>Chain</th></tr></thead><tbody>' +
          rr +
          "</tbody></table></div>" +
          '<div class="tw u-mt-8"><table class="s4t"><thead><tr><th>RAT</th><th>Local</th><th>Célula</th><th>Banda · ARFCN · BW</th><th>PCI</th><th>TxRx</th><th>Ligação</th><th>Potência</th></tr></thead><tbody>' +
          lc +
          "</tbody></table></div>" +
          '<div class="row u-mt-10"><button class="ghost sm" type="button" data-icopy="lst" data-i="' +
          i +
          '">Copiar LST (conferir no site)</button><button class="ghost sm" type="button" data-icopy="add" data-i="' +
          i +
          '">Copiar MML equivalente</button><button class="ghost sm" type="button" data-icopy="all" data-i="' +
          i +
          '">Baixar relatório .txt</button></div>' +
          '<pre class="mono" style="font-size:11.5px;max-height:260px;overflow:auto;background:var(--c-bg);border:1px solid var(--c-border);padding:8px;border-radius:6px">' +
          esc(R.lst.join("\n") + "\n\n" + R.add.join("\n")) +
          "</pre></div>"
        );
      })
      .join('<hr style="border:0;border-top:1px solid var(--c-border);margin:14px 0">');
  }
  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-icopy]");
    if (!b) return;
    var o = insp[+b.dataset.i];
    if (!o) return;
    var k = b.dataset.icopy,
      t = k === "lst" ? o.R.lst.join("\n") : k === "add" ? o.R.add.join("\n") : CFG_INSPECT.report(o.R);
    if (k === "all") {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([t], { type: "text/plain" }));
      a.download = o.R.site + "_diferencas.txt";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () {
        a.remove();
      }, 1000);
      return;
    }
    (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(
      function () {
        var x = b.textContent;
        b.textContent = "✓ copiado";
        setTimeout(function () {
          b.textContent = x;
        }, 1200);
      },
      function () {}
    );
  });
  async function gunzip(u8) {
    if (typeof DecompressionStream === "undefined") throw new Error("Este navegador não descompacta .gz — use Chrome ou Edge atualizado.");
    var ab = await new Response(new Blob([u8]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
    return new Uint8Array(ab);
  }
  function isTar(u8) {
    return u8.length > 262 && String.fromCharCode.apply(null, u8.subarray(257, 262)) === "ustar";
  }
  // lê um .tar (blocos de 512 bytes) → lista de arquivos
  function untar(u8) {
    var out = [],
      o = 0;
    while (o + 512 <= u8.length) {
      var h = u8.subarray(o, o + 512);
      if (
        h.every(function (b) {
          return b === 0;
        })
      )
        break;
      var str = function (a, b) {
        var s = "";
        for (var i = a; i < b && h[i]; i++) s += String.fromCharCode(h[i]);
        return s;
      };
      var name = str(0, 100),
        pre = str(345, 500),
        size = parseInt(str(124, 136).trim() || "0", 8) || 0,
        tf = String.fromCharCode(h[156] || 48);
      if (pre) name = pre + "/" + name;
      o += 512;
      if (tf === "0" || tf === "\0") out.push({ name: name, bytes: u8.slice(o, o + size) });
      o += Math.ceil(size / 512) * 512;
    }
    return out;
  }
  // abre zip/tar/gz dentro de zip/tar/gz (até 4 níveis) e devolve os arquivos
  async function expand(name, u8, depth) {
    if ((depth || 0) > 4) return [];
    if (u8[0] === 0x50 && u8[1] === 0x4b && window.JSZip) {
      // zip
      var z = await JSZip.loadAsync(u8),
        r = [];
      var names = Object.keys(z.files).filter(function (n) {
        return !z.files[n].dir;
      });
      for (var i = 0; i < names.length; i++)
        r = r.concat(await expand(names[i], await z.files[names[i]].async("uint8array"), (depth || 0) + 1));
      return r;
    }
    if (u8[0] === 0x1f && u8[1] === 0x8b)
      return expand(
        name
          .replace(/\.(t?gz|gz)$/i, function (m) {
            return /tgz/i.test(m) ? ".tar" : "";
          })
          .replace(/\.tar_\d+$/i, ".tar"),
        await gunzip(u8),
        (depth || 0) + 1
      );
    if (isTar(u8)) {
      var t = untar(u8),
        rr = [];
      for (var j = 0; j < t.length; j++) rr = rr.concat(await expand(t[j].name, t[j].bytes, (depth || 0) + 1));
      return rr;
    }
    var head = C.bytesToText(u8.subarray(0, 4096));
    if (/BACKUPCFG/i.test(head)) return [{ name: name, text: C.bytesToText(u8) }];
    return [];
  }
  // rótulo do arquivo (nome + caminho interno curto)
  function srcLabel(file, inner) {
    var base = file.name;
    var shortInner = String(inner || "")
      .split("/")
      .slice(-3)
      .join("/");
    return shortInner && shortInner !== base ? base + " › " + shortInner : base;
  }

  // lê os backups soltos: acha os ENBCFG.XML, converte cada um e mostra o resultado
  async function handleFiles(list) {
    list = Array.prototype.slice.call(list || []);
    if (!list.length) return;
    $("s4Msg").innerHTML = '<div class="s4-msg">Lendo ' + list.length + " arquivo(s)…</div>";
    var errs = [],
      n = 0;
    for (var i = 0; i < list.length; i++) {
      var f = list[i],
        xs;
      try {
        xs = await expand(f.name, new Uint8Array(await f.arrayBuffer()), 0);
      } catch (e) {
        errs.push(f.name + ": " + (e.message || e));
        continue;
      }
      if (!xs.length) {
        errs.push(f.name + ": não achei backup de configuração (ENBCFG.XML) dentro.");
        continue;
      }
      for (var k = 0; k < xs.length; k++) {
        var x = xs[k],
          pt = (/producttype="(\d+)"/i.exec(x.text.slice(0, 3000)) || [])[1];
        if (pt === "118" || pt === "126" || /FunctionType="gNodeBFunction"/.test(x.text.slice(0, 2000000))) {
          addRef(x, f);
          if (typeof CFG_INSPECT !== "undefined") {
            try {
              insp = insp.filter(function (o) {
                return o.src !== srcLabel(f, x.name);
              });
              insp.push({ src: srcLabel(f, x.name), R: CFG_INSPECT.inspect(x.text) });
            } catch (e) {
              errs.push(f.name + ": " + (e.message || e));
            }
          }
          continue;
        }
        await new Promise(function (r) {
          setTimeout(r, 0);
        }); // deixa a tela respirar entre os sites
        var it = { id: ++seq, src: srcLabel(f, x.name) };
        try {
          var res = C.convert(x.text);
          var body = res.body;
          var fin = C.finish($("s4Integ").checked ? body + "\n<!--NeedIntegrityValidate=true-->" : body);
          it.ok = true;
          it.site = res.report.site;
          it.rep = res.report;
          it.out = fin;
          it.fileName = res.fileName;
        } catch (e) {
          it.ok = false;
          it.err = e.message || String(e);
        }
        items = items.filter(function (o) {
          return !(o.ok && it.ok && o.site === it.site);
        });
        items.push(it);
        n++;
      }
    }
    items.forEach(compareRef);
    drawInsp();
    $("s4Msg").innerHTML =
      (insp.length
        ? '<div class="s4-msg ok">' + insp.length + " backup(s) que já é(são) SRAN: veja o card ★ abaixo (diferenças + comandos).</div>"
        : "") +
      (n
        ? '<div class="s4-msg ok">' +
          n +
          " backup(s) convertido(s)" +
          (refs.length ? " · " + refs.length + " SRAN de referência carregado(s)" : "") +
          ".</div>"
        : "") +
      (errs.length
        ? '<div class="s4-msg er"><b>Não convertidos:</b><ul class="u-m-4-0-0-18 u-p-0">' +
          errs
            .map(function (e) {
              return "<li>" + esc(e) + "</li>";
            })
            .join("") +
          "</ul></div>"
        : "");
    draw();
  }

  // ---------------------------------------------------------------- comparação com SRAN do MAE (mesmo site)
  function canon(text) {
    var t = C.parse(text),
      top = t.c.filter(function (x) {
        return /backupcfg$/i.test(x.n);
      })[0],
      out = {},
      site = "";
    if (!top) return null;
    top.c.forEach(function (sd) {
      if (!/syndata$/i.test(sd.n)) return;
      var ft = sd.at.FunctionType || "";
      var mId = /(?:NODENAME|eNodeBFunctionName)=(.+)$/.exec(sd.at.Id || "");
      if (mId && !site) site = mId[1];
      sd.c.forEach(function (cl) {
        if (cl.n !== "class") return;
        cl.c.forEach(function (mo) {
          var an = mo.c.filter(function (x) {
              return x.n === "attributes";
            })[0],
            parts = [];
          (an ? an.c : []).forEach(function (a) {
            var els = a.c.filter(function (e) {
              return e.n === "element";
            });
            parts.push(
              a.n +
                "=" +
                (els.length
                  ? "[" +
                    els
                      .map(function (e) {
                        return e.c
                          .map(function (f) {
                            return f.n + ":" + f.t;
                          })
                          .sort()
                          .join(",");
                      })
                      .sort()
                      .join("|") +
                    "]"
                  : a.t)
            );
          });
          var k = ft + "/" + mo.n;
          (out[k] = out[k] || {})[parts.sort().join(";")] = ((out[k] || {})[parts.sort().join(";")] || 0) + 1;
        });
      });
    });
    return { site: site, mos: out };
  }
  // guarda um backup SRAN de referência (para comparar com o convertido)
  function addRef(x, f) {
    var c = canon(x.text);
    if (!c) return;
    refs = refs.filter(function (r) {
      return r.site !== c.site;
    });
    refs.push({ site: c.site, canon: c, src: srcLabel(f, x.name) });
  }
  // compara o convertido com a referência do mesmo site
  function compareRef(it) {
    it.cmp = null;
    if (!it.ok) return;
    var r = refs.filter(function (x) {
      return x.site === it.site;
    })[0];
    if (!r) return;
    var g = canon(it.out.text).mos,
      t = r.canon.mos,
      diff = [],
      same = 0,
      tot = 0;
    Object.keys(Object.assign({}, g, t)).forEach(function (cls) {
      var a = g[cls] || {},
        b = t[cls] || {},
        onlyG = 0,
        onlyT = 0;
      Object.keys(Object.assign({}, a, b)).forEach(function (k) {
        var x = a[k] || 0,
          y = b[k] || 0;
        same += Math.min(x, y);
        tot += Math.max(x, y);
        if (x > y) onlyG += x - y;
        if (y > x) onlyT += y - x;
      });
      if (onlyG || onlyT) diff.push({ cls: cls, g: onlyG, t: onlyT });
    });
    it.cmp = { src: r.src, equal: !diff.length, same: same, tot: tot, diff: diff };
  }

  // ---------------------------------------------------------------- tabela
  function chip(c, t) {
    return '<span class="chip ' + c + '">' + esc(t) + "</span>";
  }
  // lista dos sites convertidos (estado, avisos, comparação e downloads)
  function draw() {
    var ok = items.filter(function (i) {
      return i.ok;
    });
    $("s4Zip").disabled = !ok.length;
    var b = $("bdg-s4g");
    if (b) b.textContent = ok.length ? ok.length + " SRAN" : "";
    $("s4Chips").innerHTML = ok.length
      ? chip("ok", ok.length + " convertido(s)") +
        (items.length - ok.length ? chip("er", items.length - ok.length + " com erro") : "") +
        (ok.filter(function (i) {
          return i.cmp && i.cmp.equal;
        }).length
          ? chip(
              "in",
              ok.filter(function (i) {
                return i.cmp && i.cmp.equal;
              }).length + " idêntico(s) ao MAE"
            )
          : "")
      : chip("", "aguardando backups");
    $("s4St").textContent = refs.length
      ? refs.length +
        " SRAN de referência: " +
        refs
          .map(function (r) {
            return r.site;
          })
          .join(", ")
      : "";
    if (!items.length) {
      $("s4Body").innerHTML = '<tr><td colspan="8" class="empty">Nenhum backup carregado.</td></tr>';
      return;
    }
    $("s4Body").innerHTML = items
      .map(function (it) {
        if (!it.ok)
          return (
            '<tr><td>—</td><td class="mono src">' +
            esc(it.src) +
            '</td><td colspan="5">' +
            chip("er", "erro") +
            " " +
            esc(it.err) +
            '</td><td class="act"><button class="ghost" data-rm="' +
            it.id +
            '">Remover</button></td></tr>'
          );
        var r = it.rep,
          dropN = 0,
          dropL = Object.keys(r.dropAttr).sort();
        dropL.forEach(function (k) {
          dropN += r.dropAttr[k];
        });
        var conv =
          chip("ok", "OK") +
          (r.warn.length ? " " + chip("wa", r.warn.length + " aviso(s)") : "") +
          (r.unknownCls.length ? " " + chip("wa", r.unknownCls.length + " classe(s) nova(s)") : "") +
          '<details class="rep"><summary>detalhes</summary><ul>' +
          r.warn
            .map(function (w) {
              return "<li><b>Aviso:</b> " + esc(w) + "</li>";
            })
            .join("") +
          (r.unknownCls.length
            ? "<li><b>Classes fora das referências (mantidas como estão — confira):</b> " + r.unknownCls.map(esc).join(", ") + "</li>"
            : "") +
          "<li><b>Incluído:</b> " +
          (r.added.length ? r.added.map(esc).join(" · ") : "nada") +
          "</li>" +
          r.info
            .map(function (w) {
              return "<li>" + esc(w) + "</li>";
            })
            .join("") +
          "<li><b>Classes retiradas:</b> " +
          (Object.keys(r.dropCls).length
            ? Object.keys(r.dropCls)
                .map(function (k) {
                  return esc(k) + " (" + r.dropCls[k] + ")";
                })
                .join(", ")
            : "nenhuma") +
          "</li>" +
          "<li><b>Parâmetros retirados:</b> " +
          dropN +
          " valor(es) em " +
          dropL.length +
          " parâmetro(s)" +
          (dropL.length
            ? " <details><summary>ver</summary><code>" +
              dropL
                .map(function (k) {
                  return esc(k) + "×" + r.dropAttr[k];
                })
                .join(", ") +
              "</code></details>"
            : "") +
          "</li>" +
          "<li>CRC SHA-256: <code>" +
          it.out.crc.slice(0, 16) +
          "…</code></li></ul></details>";
        var cmp = "—";
        if (it.cmp) {
          cmp = it.cmp.equal
            ? chip("ok", "idêntico ao MAE") +
              '<div class="muted u-fs-11_5 u-mt-3">' +
              it.cmp.same +
              " MOs iguais · " +
              esc(it.cmp.src) +
              "</div>"
            : chip("wa", it.cmp.diff.length + " classe(s) diferente(s)") +
              '<details class="rep"><summary>ver</summary><ul>' +
              it.cmp.diff
                .slice(0, 40)
                .map(function (d) {
                  return "<li><code>" + esc(d.cls) + "</code>: " + d.g + " só no gerado · " + d.t + " só no MAE</li>";
                })
                .join("") +
              "</ul></details>";
        } else cmp = '<span class="muted u-fs-12">solte o SRAN do MAE deste site para comparar</span>';
        return (
          "<tr><td><b>" +
          esc(it.site) +
          '</b></td><td class="mono src" title="' +
          esc(it.src) +
          '">' +
          esc(it.src.split(" › ")[0]) +
          "</td><td>" +
          esc(r.version) +
          "</td><td>" +
          r.cells +
          "</td><td>" +
          r.mos +
          ' <span class="muted">(' +
          r.classes +
          " classes)</span></td><td>" +
          conv +
          "</td><td>" +
          cmp +
          '</td><td class="act">' +
          '<button class="primary" data-dl="' +
          it.id +
          '">Baixar ' +
          esc(it.fileName) +
          "</button><br>" +
          '<button class="ghost" data-cfg="' +
          it.id +
          '">Enviar p/ CFGFILE</button><button class="ghost" data-rm="' +
          it.id +
          '">Remover</button></td></tr>'
        );
      })
      .join("");
  }
  function get(id) {
    return items.filter(function (i) {
      return i.id === +id;
    })[0];
  }
  // baixa um arquivo gerado
  function save(blob, name) {
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 1500);
  }
  $("s4Body").addEventListener("click", function (e) {
    var t = e.target.closest("button");
    if (!t) return;
    var it;
    if (t.dataset.dl && (it = get(t.dataset.dl))) save(new Blob([it.out.bytes], { type: "application/xml" }), it.fileName);
    if (t.dataset.rm) {
      items = items.filter(function (i) {
        return i.id !== +t.dataset.rm;
      });
      draw();
    }
    if (t.dataset.cfg && (it = get(t.dataset.cfg))) {
      if (!window.SW_TAB || !window.SW_TAB.pickFile) {
        alert("A aba 3 (BKP, CFGFILE e SW) não está disponível nesta página.");
        return;
      }
      var file = new File([it.out.bytes], it.fileName, { type: "text/xml" });
      var tab = $("tab-sw");
      if (tab) tab.click();
      var sub = $("swT-cfg");
      if (sub) sub.click();
      window.SW_TAB.pickFile(file);
    }
  });
  $("s4Zip").addEventListener("click", async function () {
    var ok = items.filter(function (i) {
      return i.ok;
    });
    if (!ok.length) return;
    if (ok.length === 1 || !window.JSZip) {
      ok.forEach(function (it) {
        save(new Blob([it.out.bytes], { type: "application/xml" }), it.fileName);
      });
      return;
    }
    var z = new JSZip();
    ok.forEach(function (it) {
      z.file(it.fileName, it.out.bytes);
    });
    var d = new Date(),
      stamp = d.getFullYear() + ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2);
    save(await z.generateAsync({ type: "blob", compression: "DEFLATE" }), "SRAN_" + stamp + "_" + ok.length + "sites.zip");
  });
  $("s4Clear").addEventListener("click", function () {
    items = [];
    refs = [];
    insp = [];
    drawInsp();
    $("s4Msg").innerHTML = "";
    draw();
  });

  // ---------------------------------------------------------------- arrastar / escolher
  var drop = $("s4Drop");
  $("s4File").addEventListener("change", function () {
    handleFiles(this.files);
    this.value = "";
  });

  // backup pela rede: BKP CFGFILE + ULD CFGFILE pela sub-aba BKP da aba 3 (mesmo servidor/senha); o XML entra na lista acima
  $("s4Ne").addEventListener("focus", function () {
    var l = (window.MAE && window.MAE.neList && window.MAE.neList()) || [];
    $("s4NeList").innerHTML = l
      .map(function (n) {
        return '<option value="' + esc(n.name) + '">' + esc(n.type + " · " + n.ip) + "</option>";
      })
      .join("");
  });
  $("s4Bkp").addEventListener("click", async function () {
    var b = this,
      nes = $("s4Ne")
        .value.split(/[,;\s]+/)
        .map(function (x) {
          return x.trim();
        })
        .filter(Boolean),
      ok = [],
      bad = [];
    nes = nes.filter(function (x, i) {
      return nes.indexOf(x) === i;
    });
    if (!nes.length) {
      $("s4BkpSt").innerHTML = '<span class="er">Digite ou escolha o NE do eNodeB.</span>';
      return;
    }
    if (!window.SW_TAB || !window.SW_TAB.backupXml) {
      $("s4BkpSt").innerHTML = '<span class="er">A aba 3 (BKP, CFGFILE e SW) não está carregada nesta página.</span>';
      return;
    }
    b.disabled = true;
    for (var i = 0; i < nes.length; i++) {
      var ne = nes[i],
        pre = nes.length > 1 ? "(" + (i + 1) + "/" + nes.length + ") " : "";
      $("s4BkpSt").textContent = pre + "Iniciando o backup de " + ne + "…";
      try {
        var r = await window.SW_TAB.backupXml(
          ne,
          function (v) {
            var cur = v.steps[Math.max(0, v.cur)] || {};
            $("s4BkpSt").textContent =
              pre +
              ne +
              " · " +
              (cur.label || cur.cmd || "") +
              (cur.pct != null ? " " + cur.pct + "%" : "") +
              (cur.msg ? " · " + cur.msg : "");
          },
          {
            title: "Backup XML (4G → SRAN)",
            check: function (K) {
              return K.kind === "WCDMA" ? ne + " é 3G puro (" + (K.pt || "WCDMA") + "): use a opção “3G puro + LTE → SRAN”." : "";
            }
          }
        );
        var u8 = r.bytes;
        await handleFiles([
          {
            name: "MAE · " + r.name,
            arrayBuffer: function () {
              return Promise.resolve(u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength));
            }
          }
        ]);
        ok.push(r.ne);
      } catch (e) {
        bad.push(ne + ": " + (e.message || e));
      }
    }
    $("s4BkpSt").innerHTML =
      (ok.length ? '<span class="ok">✓ Backup de ' + ok.map(esc).join(", ") + " convertido (veja o Resultado).</span>" : "") +
      (bad.length
        ? (ok.length ? "<br>" : "") +
          bad
            .map(function (x) {
              return '<span class="er">✗ ' + esc(x) + "</span>";
            })
            .join("<br>")
        : "");
    b.disabled = false;
  });
  drop.addEventListener("click", function () {
    $("s4File").click();
  });
  drop.addEventListener("keydown", function (e) {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      $("s4File").click();
    }
  });
  ["dragenter", "dragover"].forEach(function (t) {
    drop.addEventListener(t, function (e) {
      e.preventDefault();
      e.dataTransfer.dropEffect = "copy";
      drop.classList.add("over");
    });
  });
  ["dragleave", "dragend"].forEach(function (t) {
    drop.addEventListener(t, function () {
      drop.classList.remove("over");
    });
  });
  drop.addEventListener("drop", function (e) {
    e.preventDefault();
    drop.classList.remove("over");
    handleFiles(e.dataTransfer && e.dataTransfer.files);
  });
  ["dragover", "drop"].forEach(function (t) {
    pane.addEventListener(t, function (e) {
      if (!drop.contains(e.target) && e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types || [], "Files") >= 0) {
        e.preventDefault();
        if (t === "dragover") e.dataTransfer.dropEffect = "none";
      }
    });
  });
  draw();
  window.SRAN_TAB = {
    convert: C.convert,
    finish: C.finish,
    handleFiles: handleFiles,
    items: function () {
      return items;
    }
  };
})();
if (typeof module !== "undefined" && module.exports) module.exports = SRANCONV;
