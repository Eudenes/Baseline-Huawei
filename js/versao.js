/* Versão do site (selo do rodapé) e aviso de versão nova publicada (version.json).
   (saiu do index.html na v7.45 — mesmo código, mesma ordem de carga) */
/* Versão do site — a cada publicação suba SITE_VERSION aqui E o "v" do version.json, sempre iguais.
   A página confere o version.json do servidor; se for mais nova, o selo fica laranja e um clique recarrega. */
(function () {
  var SITE_VERSION = "7.56";
  window.SITE_VERSION = SITE_VERSION;
  var el;
  // mostra a versão no rodapé e confere de tempos em tempos se há versão nova publicada
  function iniciar() {
    el = document.getElementById("appVer");
    if (!el) return;
    el.textContent = "v" + SITE_VERSION;
    function num(v) {
      return String(v).split(".").map(Number);
    }
    function maior(a, b) {
      a = num(a);
      b = num(b);
      for (var i = 0; i < Math.max(a.length, b.length); i++) {
        if ((a[i] || 0) !== (b[i] || 0)) return (a[i] || 0) > (b[i] || 0);
      }
      return false;
    }
    function conferir() {
      if (!/^https?:/.test(location.protocol)) return;
      fetch("version.json?t=" + Date.now(), { cache: "no-store" })
        .then(function (r) {
          return r.ok ? r.json() : null;
        })
        .then(function (d) {
          if (!d || !d.v || !maior(d.v, SITE_VERSION)) return;
          el.classList.add("novo");
          el.textContent = "v" + SITE_VERSION + " → v" + d.v + " ⟳";
          el.title = "Tem versão nova (v" + d.v + "). Clique para atualizar a página.";
        })
        .catch(function () {});
    }
    el.addEventListener("click", function () {
      if (el.classList.contains("novo")) location.reload();
    });
    conferir();
    setInterval(conferir, 5 * 60 * 1000);
    document.addEventListener("visibilitychange", function () {
      if (!document.hidden) conferir();
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", iniciar);
  else iniciar();
})();
