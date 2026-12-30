/*
 * Preços dos planos na home. Os textos dos planos estão no HTML; os valores vêm da plataforma,
 * que a equipe NEXUS edita. Sem resposta, os cartões ficam sem preço e continuam levando à compra.
 */
(function () {
  "use strict";

  var api = window.NexusAssinatura;
  if (!api) return;

  api
    .planos()
    .then(function (catalogo) {
      if (!catalogo.vendendo) return;
      var basico = catalogo.planos.basico;
      var completo = catalogo.planos.completo;
      escrever("basico", basico, "/mês");
      escrever("completo", completo, "/mês");
      if (catalogo.modulos.length) escrever("modulos", basico, "+ módulos", "A partir de");
    })
    .catch(function () {
      /* sem preços: a página continua igual */
    });

  function escrever(plano, valor, sufixo, prefixo) {
    var alvo = document.querySelector('[data-preco="' + plano + '"]');
    if (!alvo || !valor) return;
    var detalhe = document.createElement("small");
    detalhe.textContent = " " + sufixo;
    alvo.replaceChildren(api.emReais(valor), detalhe);
    if (prefixo) {
      var antes = document.createElement("small");
      antes.className = "plano__a-partir";
      antes.textContent = prefixo;
      alvo.prepend(antes);
    }
  }
})();
