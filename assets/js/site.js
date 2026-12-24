/*
 * Comportamento do site. A página funciona sem JavaScript: os links já apontam para o
 * endereço padrão da plataforma. Este script só troca o endereço pelo de config.js e
 * avisa o NexusGoogle dos cliques.
 */
(function () {
  "use strict";

  var config = window.NEXUS_CONFIG || {};

  /** Aceita só http(s), sem caminho extra nem barra no fim. */
  function enderecoDaPlataforma() {
    try {
      var url = new URL(String(config.plataformaUrl || ""));
      if (url.protocol !== "http:" && url.protocol !== "https:") return null;
      return url.origin;
    } catch (erro) {
      return null;
    }
  }

  function ligarLinksDaPlataforma() {
    var base = enderecoDaPlataforma();
    if (!base) return;
    document.querySelectorAll("a[data-plataforma]").forEach(function (link) {
      var caminho = link.getAttribute("data-plataforma") || "/";
      if (caminho.charAt(0) !== "/") return;
      link.href = base + caminho;
    });
  }

  function medirCliques() {
    document.addEventListener("click", function (e) {
      var alvo = e.target instanceof Element ? e.target.closest("[data-evento]") : null;
      if (!alvo || !window.NexusGoogle) return;
      window.NexusGoogle.evento(alvo.getAttribute("data-evento"), {
        texto: (alvo.textContent || "").trim().slice(0, 60),
      });
    });
  }

  ligarLinksDaPlataforma();
  medirCliques();
  if (window.NexusGoogle) window.NexusGoogle.iniciar();
})();
