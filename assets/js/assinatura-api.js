/*
 * Conversa com a API de assinatura da plataforma (/v1/assinatura). Usado pela home (preços),
 * por assinar.html e por assinatura.html. Nenhum segredo fica aqui: o token de acesso vem da
 * plataforma e vale por 1 hora.
 */
(function () {
  "use strict";

  var config = window.NEXUS_CONFIG || {};
  var CHAVE_TOKEN = "nexus.assinatura.token";

  function base() {
    try {
      var url = new URL(String(config.plataformaUrl || ""));
      return url.protocol === "http:" || url.protocol === "https:" ? url.origin : null;
    } catch (erro) {
      return null;
    }
  }

  /** Erro com a mensagem para a tela e, se houver, o campo do formulário que a causou. */
  function ErroApi(mensagem, status, campo) {
    this.message = mensagem;
    this.status = status;
    this.campo = campo || null;
  }
  ErroApi.prototype = Object.create(Error.prototype);

  function mensagemDe(status, corpo) {
    var detalhe = corpo && corpo.detail;
    if (detalhe && typeof detalhe === "object" && typeof detalhe.mensagem === "string") {
      return new ErroApi(detalhe.mensagem, status, campoDe(detalhe.campo));
    }
    if (typeof detalhe === "string") return new ErroApi(detalhe, status);
    return new ErroApi("Não foi possível concluir agora. Tente de novo em instantes.", status);
  }

  /** "cartao.numero" ou "numero" → "numero". */
  function campoDe(caminho) {
    if (typeof caminho !== "string" || !caminho) return null;
    var partes = caminho.split(".");
    return partes[partes.length - 1];
  }

  async function chamar(metodo, caminho, corpo, token) {
    var endereco = base();
    if (!endereco) throw new ErroApi("Endereço da plataforma não configurado.", 0);
    var cabecalhos = { Accept: "application/json" };
    if (corpo !== undefined) cabecalhos["Content-Type"] = "application/json";
    if (token) cabecalhos["X-Assinatura-Token"] = token;
    var resposta;
    try {
      resposta = await fetch(endereco + "/v1" + caminho, {
        method: metodo,
        headers: cabecalhos,
        body: corpo === undefined ? undefined : JSON.stringify(corpo),
        credentials: "omit",
      });
    } catch (erro) {
      throw new ErroApi("Sem conexão com a plataforma. Confira a internet e tente de novo.", 0);
    }
    var dados = null;
    try {
      dados = await resposta.json();
    } catch (erro) {
      dados = null;
    }
    if (!resposta.ok) throw mensagemDe(resposta.status, dados);
    return dados;
  }

  var moeda = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

  /** A API devolve valores como texto ("490.00"). */
  function emReais(valor) {
    var numero = Number(valor);
    return Number.isFinite(numero) ? moeda.format(numero) : "";
  }

  /** "2027-01-30" → "30/01/2027", sem fuso (a data é do calendário, não um instante). */
  function data(texto) {
    var partes = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(texto || ""));
    return partes ? partes[3] + "/" + partes[2] + "/" + partes[1] : "";
  }

  /** O token fica só nesta aba (sessionStorage) e some quando ela é fechada. */
  var token = {
    ler: function () {
      try {
        return sessionStorage.getItem(CHAVE_TOKEN);
      } catch (erro) {
        return null;
      }
    },
    guardar: function (valor) {
      try {
        sessionStorage.setItem(CHAVE_TOKEN, valor);
      } catch (erro) {
        /* sem armazenamento: o token vive só na memória da página */
      }
    },
    apagar: function () {
      try {
        sessionStorage.removeItem(CHAVE_TOKEN);
      } catch (erro) {
        /* nada a apagar */
      }
    },
  };

  /** Mostra a mensagem no aviso de erro e marca o campo, se houver. */
  function mostrarErro(formulario, aviso, erro) {
    formulario.querySelectorAll("[aria-invalid]").forEach(function (campo) {
      campo.removeAttribute("aria-invalid");
    });
    aviso.textContent = erro && erro.message ? erro.message : String(erro);
    aviso.hidden = false;
    var campo = erro && erro.campo ? formulario.querySelector('[name="' + erro.campo + '"]') : null;
    if (campo) {
      campo.setAttribute("aria-invalid", "true");
      campo.focus();
    } else {
      aviso.focus();
    }
  }

  function limparErro(aviso) {
    aviso.hidden = true;
    aviso.textContent = "";
  }

  /** Desliga o botão durante o envio, para não cobrar duas vezes. */
  async function enviando(botao, texto, acao) {
    var original = botao.textContent;
    botao.disabled = true;
    botao.textContent = texto;
    try {
      return await acao();
    } finally {
      botao.disabled = false;
      botao.textContent = original;
    }
  }

  window.NexusAssinatura = Object.freeze({
    planos: function () {
      return chamar("GET", "/assinatura/planos");
    },
    criar: function (compra) {
      return chamar("POST", "/assinatura", compra);
    },
    situacao: function (t) {
      return chamar("GET", "/assinatura/pagamento", undefined, t);
    },
    pagarComCartao: function (t, cartao) {
      return chamar("POST", "/assinatura/pagamento/cartao", cartao, t);
    },
    iniciarPix: function (t) {
      return chamar("POST", "/assinatura/pagamento/pix", {}, t);
    },
    regularizar: function (t) {
      return chamar("POST", "/assinatura/pagamento/regularizar", {}, t);
    },
    cancelar: function (t) {
      return chamar("POST", "/assinatura/cancelar", {}, t);
    },
    pedirLink: function (email) {
      return chamar("POST", "/assinatura/acesso", { email: email });
    },
    emReais: emReais,
    data: data,
    token: token,
    mostrarErro: mostrarErro,
    limparErro: limparErro,
    enviando: enviando,
  });
})();
