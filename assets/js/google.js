/*
 * Motores de conexão com o Google: Tag Manager, Analytics 4, consentimento e Search Console.
 * Estão prontos, mas desligados: cada motor só age com "ativo: true" e um id válido em config.js.
 * Uso: NexusGoogle.iniciar(), NexusGoogle.evento(nome, dados) e NexusGoogle.consentir(true|false).
 */
(function () {
  "use strict";

  var FORMATOS = {
    gtm: /^GTM-[A-Z0-9]{4,12}$/,
    analytics: /^G-[A-Z0-9]{4,16}$/,
    searchConsole: /^[A-Za-z0-9_-]{10,100}$/,
  };

  var config = (window.NEXUS_CONFIG && window.NEXUS_CONFIG.google) || {};
  var ligados = { gtm: false, analytics: false };
  var iniciado = false;

  function log() {
    if (config.depuracao && window.console) {
      console.info.apply(console, ["[NexusGoogle]"].concat([].slice.call(arguments)));
    }
  }

  /** Um motor só liga com "ativo: true" e id no formato esperado. */
  function pronto(nome) {
    var motor = config[nome] || {};
    if (!motor.ativo) return false;
    if (!FORMATOS[nome].test(String(motor.id || ""))) {
      log(nome + ": id ausente ou fora do formato; motor desligado.");
      return false;
    }
    return true;
  }

  function gtag() {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(arguments);
  }

  function carregarScript(src) {
    var s = document.createElement("script");
    s.async = true;
    s.src = src;
    document.head.appendChild(s);
  }

  // --- Motores ---

  var motores = {
    /** Consentimento v2: precisa rodar antes de GTM e GA4. */
    consentimento: function () {
      var estado = config.consentimento && config.consentimento.padrao === "concedido"
        ? "granted" : "denied";
      gtag("consent", "default", {
        ad_storage: "denied",
        ad_user_data: "denied",
        ad_personalization: "denied",
        analytics_storage: estado,
        wait_for_update: 500,
      });
      log("consentimento padrão:", estado);
    },

    gtm: function () {
      if (!pronto("gtm")) return;
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ "gtm.start": Date.now(), event: "gtm.js" });
      carregarScript("https://www.googletagmanager.com/gtm.js?id=" + encodeURIComponent(config.gtm.id));
      ligados.gtm = true;
      log("GTM ligado:", config.gtm.id);
    },

    analytics: function () {
      if (!pronto("analytics")) return;
      carregarScript("https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(config.analytics.id));
      gtag("js", new Date());
      gtag("config", config.analytics.id);
      ligados.analytics = true;
      log("GA4 ligado:", config.analytics.id);
    },

    searchConsole: function () {
      var token = (config.searchConsole && config.searchConsole.token) || "";
      if (!token) return;
      if (!FORMATOS.searchConsole.test(token)) {
        log("searchConsole: token fora do formato; ignorado.");
        return;
      }
      var meta = document.createElement("meta");
      meta.name = "google-site-verification";
      meta.content = token;
      document.head.appendChild(meta);
      log("Search Console: meta de verificação inserida.");
    },
  };

  // --- API pública ---

  /** Liga os motores configurados. Sem configuração, não faz nada nem acessa a rede. */
  function iniciar() {
    if (iniciado) return;
    iniciado = true;
    motores.searchConsole();
    if (!pronto("gtm") && !pronto("analytics")) {
      log("nenhum motor ativo: nada do Google foi carregado.");
      return;
    }
    motores.consentimento();
    motores.gtm();
    motores.analytics();
  }

  /** Envia um evento. Desligado, só registra no console em modo depuração. */
  function evento(nome, dados) {
    if (!/^[a-z][a-z0-9_]{0,39}$/.test(String(nome))) return;
    var parametros = dados && typeof dados === "object" ? dados : {};
    if (ligados.analytics) gtag("event", nome, parametros);
    else if (ligados.gtm) window.dataLayer.push(Object.assign({ event: nome }, parametros));
    log("evento", nome, parametros, ligados.gtm || ligados.analytics ? "(enviado)" : "(não enviado: Google desligado)");
  }

  /** Para o banner de cookies (a fazer): atualiza o consentimento de medição. */
  function consentir(aceito) {
    if (!ligados.gtm && !ligados.analytics) return;
    gtag("consent", "update", { analytics_storage: aceito ? "granted" : "denied" });
    log("consentimento atualizado:", aceito ? "concedido" : "negado");
  }

  window.NexusGoogle = Object.freeze({
    iniciar: iniciar,
    evento: evento,
    consentir: consentir,
    estado: function () { return { gtm: ligados.gtm, analytics: ligados.analytics }; },
  });
})();
