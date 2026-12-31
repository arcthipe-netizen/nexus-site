/*
 * Compra da assinatura: plano → dados → pagamento → pronto. Os preços vêm da plataforma; o valor
 * cobrado é sempre o que a plataforma calcula, nunca o desta página.
 */
(function () {
  "use strict";

  var api = window.NexusAssinatura;
  var NOMES = { basico: "Básico", modulos: "Básico + módulos", completo: "Completo" };

  var passos = document.querySelectorAll("[data-passo]");
  var etapas = document.querySelectorAll(".etapas li");
  var formPlano = document.querySelector('[data-passo="1"]');
  var formDados = document.querySelector('[data-passo="2"]');
  var caixaModulos = document.querySelector("[data-modulos]");
  var catalogo = null;
  var token = null;
  var email = "";

  function irPara(numero) {
    passos.forEach(function (passo) {
      passo.hidden = passo.getAttribute("data-passo") !== String(numero);
    });
    etapas.forEach(function (etapa, indice) {
      etapa.classList.toggle("feita", indice + 1 < numero);
      if (indice + 1 === numero) etapa.setAttribute("aria-current", "step");
      else etapa.removeAttribute("aria-current");
    });
    var titulo = document.querySelector('[data-passo="' + numero + '"] h2');
    if (titulo) {
      titulo.setAttribute("tabindex", "-1");
      titulo.focus();
    }
  }

  function planoEscolhido() {
    var marcado = formPlano.querySelector('input[name="plano"]:checked');
    return marcado ? marcado.value : null;
  }

  function modulosEscolhidos() {
    return Array.prototype.map.call(
      caixaModulos.querySelectorAll("input:checked"),
      function (caixa) {
        return caixa.value;
      }
    );
  }

  function valorDoModulo(nome) {
    var modulo = catalogo.modulos.find(function (m) {
      return m.nome === nome;
    });
    return modulo ? Number(modulo.valor) : 0;
  }

  /** Só para mostrar: a plataforma recalcula e cobra o valor dela. */
  function atualizarResumo() {
    var plano = planoEscolhido();
    caixaModulos.hidden = plano !== "modulos";
    var linhas = [];
    var total = 0;
    if (plano && catalogo) {
      var base = Number(catalogo.planos[plano === "modulos" ? "basico" : plano] || 0);
      total = base;
      linhas.push([NOMES[plano === "modulos" ? "basico" : plano], base]);
      if (plano === "modulos") {
        modulosEscolhidos().forEach(function (nome) {
          var valor = valorDoModulo(nome);
          total += valor;
          linhas.push(["+ " + nome, valor]);
        });
      }
    }
    var resumo = document.querySelector("[data-resumo]");
    resumo.replaceChildren();
    linhas.forEach(function (linha) {
      var div = document.createElement("div");
      div.className = "resumo__linha";
      var nome = document.createElement("span");
      nome.textContent = linha[0];
      var valor = document.createElement("span");
      valor.textContent = api.emReais(linha[1]);
      div.append(nome, valor);
      resumo.append(div);
    });
    document.querySelector("[data-total]").textContent = total ? api.emReais(total) : "—";
    return total;
  }

  function mostrarPrecos() {
    var precos = {
      basico: catalogo.planos.basico,
      completo: catalogo.planos.completo,
      modulos: catalogo.planos.basico,
    };
    Object.keys(precos).forEach(function (plano) {
      var opcao = formPlano.querySelector('input[name="plano"][value="' + plano + '"]');
      var disponivel = Boolean(precos[plano]) && (plano !== "modulos" || catalogo.modulos.length > 0);
      opcao.closest(".escolha").hidden = !disponivel;
      var texto = formPlano.querySelector('[data-preco="' + plano + '"]');
      texto.textContent = !disponivel
        ? ""
        : plano === "modulos"
        ? api.emReais(precos[plano]) + " + módulos"
        : api.emReais(precos[plano]) + "/mês";
    });
    catalogo.modulos.forEach(function (modulo) {
      var rotulo = document.createElement("label");
      rotulo.className = "marcar";
      var caixa = document.createElement("input");
      caixa.type = "checkbox";
      caixa.name = "modulos";
      caixa.value = modulo.nome;
      rotulo.append(caixa, " " + modulo.nome + " · + " + api.emReais(modulo.valor));
      caixaModulos.append(rotulo);
    });
  }

  function escolherPlanoDoEndereco() {
    var pedido = new URLSearchParams(location.search).get("plano");
    var opcao = pedido && formPlano.querySelector('input[name="plano"][value="' + pedido + '"]');
    if (opcao && !opcao.closest(".escolha").hidden) opcao.checked = true;
    var marcado = formPlano.querySelector('input[name="plano"]:checked');
    if (!marcado || marcado.closest(".escolha").hidden) {
      var primeiro = formPlano.querySelector('.escolha:not([hidden]) input[name="plano"]');
      if (primeiro) primeiro.checked = true;
    }
  }

  function indisponivel() {
    document.querySelector("[data-indisponivel]").hidden = false;
    formPlano.querySelector('button[type="submit"]').disabled = true;
  }

  formPlano.addEventListener("change", atualizarResumo);
  formPlano.addEventListener("submit", function (evento) {
    evento.preventDefault();
    var aviso = formPlano.querySelector(".aviso");
    api.limparErro(aviso);
    if (!catalogo || !planoEscolhido()) return;
    if (planoEscolhido() === "modulos" && modulosEscolhidos().length === 0) {
      api.mostrarErro(formPlano, aviso, { message: "Escolha pelo menos um módulo." });
      return;
    }
    irPara(2);
  });

  formDados.querySelectorAll('input[name="tipo_pessoa"]').forEach(function (opcao) {
    opcao.addEventListener("change", function () {
      var empresa = opcao.value === "PJ";
      formDados.querySelector("[data-rotulo-documento]").textContent = empresa ? "CNPJ" : "CPF";
      formDados.querySelector("[data-rotulo-nome]").textContent = empresa ? "Razão social" : "Nome completo";
      formDados.querySelector("[data-responsavel]").hidden = !empresa;
    });
  });

  formDados.querySelector("[data-voltar]").addEventListener("click", function () {
    irPara(1);
  });

  formDados.addEventListener("submit", async function (evento) {
    evento.preventDefault();
    var aviso = formDados.querySelector(".aviso");
    api.limparErro(aviso);
    var dados = new FormData(formDados);
    var tipo = dados.get("tipo_pessoa");
    var nome = String(dados.get("nome") || "").trim();
    var compra = {
      plano: planoEscolhido(),
      modulos: planoEscolhido() === "modulos" ? modulosEscolhidos() : [],
      tipo_pessoa: tipo,
      documento: String(dados.get("documento") || "").replace(/\D/g, ""),
      nome: nome,
      responsavel: tipo === "PJ" ? String(dados.get("responsavel") || "").trim() : nome,
      email: String(dados.get("email") || "").trim(),
      celular: String(dados.get("celular") || "").trim(),
      cep: String(dados.get("cep") || "").trim(),
      numero_endereco: String(dados.get("numero_endereco") || "").trim() || "S/N",
      aceite_termos: dados.get("aceite_termos") === "on",
    };
    if (!compra.aceite_termos) {
      api.mostrarErro(formDados, aviso, { message: "Aceite os termos de uso para assinar.", campo: "aceite_termos" });
      return;
    }
    var botao = formDados.querySelector('button[type="submit"]');
    try {
      var criada = await api.enviando(botao, "Enviando…", function () {
        return api.criar(compra);
      });
      token = criada.token;
      email = compra.email;
      api.token.guardar(token);
      document.querySelector("[data-total]").textContent = api.emReais(criada.valor_mensal);
      prepararPagamento(api.emReais(criada.valor_mensal));
      irPara(3);
    } catch (erro) {
      if (erro.campo === "plano" || erro.campo === "modulos" || erro.status === 409) {
        irPara(1);
        api.mostrarErro(formPlano, formPlano.querySelector(".aviso"), erro);
        return;
      }
      api.mostrarErro(formDados, aviso, erro);
    }
  });

  function prepararPagamento(valor) {
    window.NexusPagamento.montar(document.querySelector("[data-pagamento]"), {
      token: function () {
        return token;
      },
      textoPagar: "Pagar " + valor,
      instrucaoPix:
        "1. Gere o QR Code. 2. No app do banco, escolha <strong>Pix › Ler QR Code</strong>. " +
        "3. Confirme o pagamento de <strong>" + valor + "</strong> e a autorização das próximas mensalidades.",
      pixPronto: function (situacao) {
        return situacao.situacao === "ativa";
      },
      pix: catalogo.pix,
      aoConcluir: function (situacao) {
        document.querySelector("[data-email]").textContent = email;
        var paga = situacao.situacao === "ativa";
        document.querySelector("[data-paga]").hidden = !paga;
        document.querySelector("[data-em-analise]").hidden = paga;
        document.querySelector("[data-titulo-fim]").textContent = paga ? "Assinatura confirmada" : "Pagamento em análise";
        document.querySelector(".sucesso__marca").textContent = paga ? "✓" : "…";
        irPara(4);
        if (!paga) return;
        if (window.NexusGoogle) window.NexusGoogle.evento("assinatura_paga", {});
      },
    });
  }

  /** Liga os textos do aceite aos documentos, quando o endereço está em config.js. */
  function ligarDocumentos() {
    document.querySelectorAll("[data-documento]").forEach(function (texto) {
      var endereco = (window.NEXUS_CONFIG || {})[texto.getAttribute("data-documento")];
      if (!endereco || !/^(https?:\/\/|[\w./-]+$)/.test(endereco)) return;
      var link = document.createElement("a");
      link.href = endereco;
      link.target = "_blank";
      link.rel = "noopener";
      link.textContent = texto.textContent;
      texto.replaceChildren(link);
    });
  }

  ligarDocumentos();
  api
    .planos()
    .then(function (resposta) {
      catalogo = resposta;
      if (!catalogo.vendendo) {
        indisponivel();
        return;
      }
      mostrarPrecos();
      escolherPlanoDoEndereco();
      atualizarResumo();
    })
    .catch(indisponivel);
})();
