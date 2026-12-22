/* Carregador sob demanda: baixa um .js pesado (modelos em base64) só quando a aba precisa dele.
   Exporta window.TB_LOAD(nome) → Promise. As versões (?v=) dos modelos ficam aqui: mudou o modelo, suba o ?v= dele. */
(function () {
  "use strict";
  var FILES = {
      bulkload: "js/modelo_bulkload.js?v=20261210c", // aba 9: TB_EMB_BULK / TB_EMB_CDD (1,8 MB)
      sran3g: "js/sran_3g_model.js?v=20261210c" // aba 14 › 3G puro: SRAN3G_MODEL_ZIP (1,5 MB)
    },
    going = {}; // nome → Promise do download em curso ou pronto

  // baixa o arquivo uma vez só; se falhar, a próxima chamada tenta de novo
  window.TB_LOAD = function (name) {
    if (going[name]) return going[name];
    going[name] = new Promise(function (ok, ko) {
      var s = document.createElement("script");
      s.src = FILES[name];
      s.onload = function () {
        ok();
      };
      s.onerror = function () {
        delete going[name];
        s.remove();
        ko(new Error("não consegui baixar o modelo da ferramenta — confira a internet e tente de novo"));
      };
      document.head.appendChild(s);
    });
    return going[name];
  };
})();
