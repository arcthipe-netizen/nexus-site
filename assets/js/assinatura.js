/*
 * "Minha assinatura": o assinante não tem login. Ele pede um link por e-mail; o link traz um
 * token no fragmento (#token=), que esta página guarda na aba e tira do endereço.
 */
(function () {
  "use strict";

  var api = window.NexusAssinatura;
  var NOMES = { basico: "Básico", modulos: "Básico + módulos", completo: "Completo" };
  var SELOS = {
    ativa: "selo--regular",
    aguardando: "selo--atencao",
    suspensa: "selo--critico",
    cancelada: "selo--critico",
  };
  var SELOS_FATURA = {
    paga: "selo--regular",
    recusada: "selo--critico",
    vencida: "selo--critico",
    estornada: "selo--atencao",
  };

  var formLink = document.querySelector("[data-pedir-link]");
  var painel = document.querySelector("[data-painel]");
  var blocoPagamento = document.querySelector("[data-bloco-pagamento]");
  var erroAcoes = document.querySelector("[data-erro-acoes]");
  var token = null;
  var pagamento = null;

  function tokenDoEndereco() {
    var partes = /(?:^|&)token=([^&]+)/.exec(location.hash.slice(1));
    if (!partes) return null;
    history.replaceState(null, "", location.pathname + location.search);
    return decodeURIComponent(partes[1]);
  }

  function pedirLink(mensagem) {
    api.token.apagar();
    token = null;
    painel.hidden = true;
    formLink.hidden = false;
    if (mensagem) api.mostrarErro(formLink, formLink.querySelector(".aviso"), { message: mensagem });
  }

  function texto(seletor, valor) {
    document.querySelector(seletor).textContent = valor;
  }

  function descreverPlano(situacao) {
    var nome = NOMES[situacao.plano] || situacao.plano;
    return situacao.modulos.length ? nome + ": " + situacao.modulos.join(", ") : nome;
  }

  function emAnalise(situacao) {
    return (
      situacao.situacao === "aguardando" &&
      situacao.forma_pagamento === "cartao" &&
      situacao.faturas.some(function (fatura) {
        return fatura.situacao === "enviada";
      })
    );
  }

  function alertaDe(situacao) {
    if (emAnalise(situacao)) {
      return "A operadora está analisando o pagamento. Não pague de novo: avisaremos por e-mail quando ele for aprovado.";
    }
    if (situacao.situacao === "ativa" && !situacao.forma_pagamento && situacao.pix_situacao !== "CREATED" && !situacao.carencia_ate) {
      return "Cadastre uma forma de pagamento para as próximas mensalidades.";
    }
    if (situacao.situacao === "aguardando") {
      return "A 1ª mensalidade ainda não foi paga. Escolha a forma de pagamento para concluir a assinatura.";
    }
    if (situacao.situacao === "suspensa") {
      return "Assinatura suspensa por falta de pagamento. Em aberto: " + api.emReais(situacao.valor_em_aberto) + ".";
    }
    if (situacao.situacao === "cancelada") {
      return (
        "Assinatura cancelada. Não haverá novas cobranças." +
        (situacao.acesso_ate ? " O acesso vale até " + api.data(situacao.acesso_ate) + "." : "")
      );
    }
    if (situacao.carencia_ate) {
      return (
        "Não conseguimos receber a última mensalidade. Regularize até " +
        api.data(situacao.carencia_ate) +
        " para não ter a assinatura suspensa."
      );
    }
    return "";
  }

  function mostrar(situacao) {
    formLink.hidden = true;
    painel.hidden = false;
    texto("[data-nome]", situacao.nome);
    var selo = document.querySelector("[data-selo]");
    selo.className = "selo " + (SELOS[situacao.situacao] || "");
    selo.textContent = situacao.situacao_nome;
    texto("[data-plano]", descreverPlano(situacao));
    texto("[data-valor]", api.emReais(situacao.valor_mensal));
    texto("[data-proxima]", situacao.situacao === "cancelada" ? "—" : api.data(situacao.proxima_cobranca) || "Após o 1º pagamento");
    texto("[data-forma]", situacao.forma_nome || "—");

    var alerta = document.querySelector("[data-alerta]");
    alerta.textContent = alertaDe(situacao);
    alerta.hidden = !alerta.textContent;

    var ativa = situacao.situacao !== "cancelada";
    var regularizar = document.querySelector("[data-regularizar]");
    regularizar.hidden = !(situacao.situacao === "suspensa" && situacao.forma_pagamento === "cartao");
    regularizar.textContent = "Pagar agora " + api.emReais(situacao.valor_em_aberto) + " no cartão";
    document.querySelector("[data-trocar]").hidden = !ativa || situacao.situacao === "aguardando";
    document.querySelector("[data-cancelar]").hidden = !ativa;

    mostrarFaturas(situacao.faturas);
    if (situacao.situacao === "aguardando" && !emAnalise(situacao)) abrirPagamento(situacao);
    else if (!ativa || emAnalise(situacao)) fecharPagamento();
  }

  function mostrarFaturas(faturas) {
    var corpo = document.querySelector("[data-faturas] tbody");
    corpo.replaceChildren();
    document.querySelector("[data-sem-faturas]").hidden = faturas.length > 0;
    document.querySelector("[data-faturas]").hidden = faturas.length === 0;
    faturas.forEach(function (fatura) {
      var linha = document.createElement("tr");
      [api.data(fatura.vencimento), fatura.descricao, api.emReais(fatura.valor)].forEach(function (valor) {
        var celula = document.createElement("td");
        celula.textContent = valor;
        linha.append(celula);
      });
      var situacao = document.createElement("td");
      var selo = document.createElement("span");
      selo.className = "selo " + (SELOS_FATURA[fatura.situacao] || "");
      selo.textContent = fatura.situacao_nome;
      situacao.append(selo);
      var documento = document.createElement("td");
      var endereco = fatura.link_recibo || fatura.link_fatura;
      if (endereco && /^https:\/\//.test(endereco)) {
        var link = document.createElement("a");
        link.href = endereco;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.textContent = fatura.link_recibo ? "Recibo" : "Fatura";
        documento.append(link);
      }
      linha.append(situacao, documento);
      corpo.append(linha);
    });
  }

  function abrirPagamento(situacao) {
    if (pagamento) pagamento.parar();
    var compra = situacao.situacao === "aguardando";
    var valor = api.emReais(compra ? situacao.valor_mensal : situacao.valor_em_aberto);
    texto("[data-titulo-pagamento]", compra ? "Concluir o pagamento" : "Nova forma de pagamento");
    var textoPagar = compra
      ? "Pagar " + valor
      : situacao.situacao === "suspensa"
      ? "Salvar cartão e pagar " + valor
      : "Salvar cartão";
    var instrucaoPix = compra
      ? "Gere o QR Code e, no app do banco, pague <strong>" + valor + "</strong> e autorize as próximas mensalidades."
      : "Gere o QR Code e, no app do banco, autorize as próximas mensalidades. Para confirmar a conta, o banco faz uma cobrança simbólica de poucos centavos.";
    blocoPagamento.hidden = false;
    pagamento = window.NexusPagamento.montar(document.querySelector("[data-pagamento]"), {
      token: function () {
        return token;
      },
      textoPagar: textoPagar,
      instrucaoPix: instrucaoPix,
      pix: situacao.pix_disponivel,
      pixPronto: function (nova) {
        return compra ? nova.situacao === "ativa" : nova.forma_pagamento === "pix" && nova.pix_situacao === "ACTIVE";
      },
      aoConcluir: function (nova) {
        fecharPagamento();
        mostrar(nova);
      },
    });
  }

  function fecharPagamento() {
    if (pagamento) pagamento.parar();
    pagamento = null;
    blocoPagamento.hidden = true;
  }

  async function carregar() {
    try {
      mostrar(await api.situacao(token));
    } catch (erro) {
      if (erro.status === 403 || erro.status === 404) {
        pedirLink(erro.message);
        return;
      }
      formLink.hidden = false; // falha passageira: o token fica para a próxima tentativa
      api.mostrarErro(formLink, formLink.querySelector(".aviso"), erro);
    }
  }

  function tratarErroDeAcao(erro) {
    if (erro.status === 403) pedirLink(erro.message);
    else api.mostrarErro(painel, erroAcoes, erro);
  }

  formLink.addEventListener("submit", async function (evento) {
    evento.preventDefault();
    var aviso = formLink.querySelector(".aviso");
    api.limparErro(aviso);
    formLink.querySelector("[data-link-enviado]").hidden = true;
    var email = String(new FormData(formLink).get("email") || "").trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      api.mostrarErro(formLink, aviso, { message: "Informe um e-mail válido.", campo: "email" });
      return;
    }
    try {
      await api.enviando(formLink.querySelector("button"), "Enviando…", function () {
        return api.pedirLink(email);
      });
      formLink.querySelector("[data-link-enviado]").hidden = false;
    } catch (erro) {
      api.mostrarErro(formLink, aviso, erro);
    }
  });

  document.querySelector("[data-trocar]").addEventListener("click", async function () {
    api.limparErro(erroAcoes);
    try {
      abrirPagamento(await api.situacao(token));
      document.querySelector("[data-titulo-pagamento]").focus();
    } catch (erro) {
      tratarErroDeAcao(erro);
    }
  });

  document.querySelector("[data-regularizar]").addEventListener("click", async function (evento) {
    api.limparErro(erroAcoes);
    try {
      mostrar(await api.enviando(evento.currentTarget, "Processando…", function () {
        return api.regularizar(token);
      }));
    } catch (erro) {
      tratarErroDeAcao(erro);
    }
  });

  document.querySelector("[data-cancelar]").addEventListener("click", async function (evento) {
    api.limparErro(erroAcoes);
    var certeza = window.confirm(
      "Cancelar a assinatura? As próximas mensalidades não serão cobradas e o acesso vale até o fim do mês pago."
    );
    if (!certeza) return;
    try {
      mostrar(await api.enviando(evento.currentTarget, "Cancelando…", function () {
        return api.cancelar(token);
      }));
    } catch (erro) {
      tratarErroDeAcao(erro);
    }
  });

  token = tokenDoEndereco();
  if (token) api.token.guardar(token);
  else token = api.token.ler();
  if (token) carregar();
  else pedirLink();
})();
