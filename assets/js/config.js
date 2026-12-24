/*
 * Configuração do site NEXUS. Único arquivo a editar por ambiente.
 * Não coloque senhas nem chaves secretas aqui: este arquivo é público.
 */
window.NEXUS_CONFIG = Object.freeze({
  // Endereço da plataforma (login da equipe em "/", Portal do Cliente em "/cliente").
  // Em produção, troque pelo domínio real, sem barra no fim.
  plataformaUrl: "http://127.0.0.1:8008",

  // Ferramentas do Google: preparadas, mas desligadas.
  // Nada do Google é carregado enquanto "ativo" for false ou o id estiver vazio.
  google: {
    // Mostra no console do navegador o que seria enviado (útil para testar sem ativar nada).
    depuracao: false,

    // Modo de consentimento v2 (LGPD). Começa negado até o visitante aceitar no banner (a fazer).
    consentimento: { padrao: "negado" },

    // Google Tag Manager. Formato do id: GTM-XXXXXXX
    gtm: { ativo: false, id: "" },

    // Google Analytics 4 direto, sem o GTM. Formato do id: G-XXXXXXXXXX
    // Use o GTM ou o GA4 direto, não os dois, para não contar a visita duas vezes.
    analytics: { ativo: false, id: "" },

    // Google Search Console: token da meta "google-site-verification".
    searchConsole: { token: "" },
  },
});
