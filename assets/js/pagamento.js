/*
 * Bloco de pagamento (cartão ou Pix Automático), usado na compra e em "Minha assinatura".
 * Os dados do cartão vão da página direto à plataforma, que os repassa ao Asaas sem gravar.
 */
(function () {
  "use strict";

  var api = window.NexusAssinatura;
  var INTERVALO_PIX = 5000;
  var VALIDADE_PIX = 60 * 60 * 1000;

  var MODELO =
    '<fieldset class="escolhas">' +
    '<legend class="sr-only">Forma de pagamento</legend>' +
    '<label class="escolha"><input type="radio" name="forma" value="cartao" checked>' +
    "<strong>Cartão de crédito</strong><span>Cobrança automática todo mês</span></label>" +
    '<label class="escolha"><input type="radio" name="forma" value="pix">' +
    "<strong>Pix Automático</strong><span>Autorize uma vez no app do banco</span></label>" +
    "</fieldset>" +
    '<form class="formulario" data-forma="cartao" novalidate>' +
    '<div class="campos">' +
    '<label class="campo campo--largo">Número do cartão<input name="numero" inputmode="numeric" autocomplete="cc-number" maxlength="23" required></label>' +
    '<label class="campo campo--largo">Nome impresso no cartão<input name="nome_impresso" autocomplete="cc-name" maxlength="100" required></label>' +
    '<label class="campo">Validade (MM/AA)<input name="validade" inputmode="numeric" autocomplete="cc-exp" placeholder="MM/AA" maxlength="7" required></label>' +
    '<label class="campo">Código de segurança<input name="cvv" inputmode="numeric" autocomplete="cc-csc" maxlength="4" required></label>' +
    "</div>" +
    '<label class="marcar"><input type="checkbox" name="outro_titular"> O titular do cartão não é o assinante</label>' +
    '<div class="campos" data-titular hidden>' +
    '<label class="campo">CPF ou CNPJ do titular<input name="titular_documento" inputmode="numeric" maxlength="18"></label>' +
    '<label class="campo">CEP do titular<input name="cep" inputmode="numeric" autocomplete="postal-code" maxlength="9"></label>' +
    '<label class="campo">Número do endereço<input name="numero_endereco" maxlength="10"></label>' +
    "</div>" +
    '<p class="suave"><small>Os dados do cartão são enviados com segurança ao Asaas, o processador de pagamentos, e nunca são gravados por nós.</small></p>' +
    '<div class="aviso aviso--erro" role="alert" tabindex="-1" hidden></div>' +
    '<div class="acoes"><button class="botao" type="submit" data-pagar></button></div>' +
    "</form>" +
    '<div class="formulario" data-forma="pix" hidden>' +
    '<p data-pix-instrucao></p>' +
    '<div class="aviso aviso--erro" role="alert" tabindex="-1" hidden></div>' +
    '<div class="acoes" data-pix-gerar><button class="botao" type="button">Gerar QR Code</button></div>' +
    '<div class="pix" data-pix-qr hidden>' +
    '<img alt="QR Code do Pix">' +
    '<label class="campo campo--largo">Pix copia e cola<textarea readonly></textarea></label>' +
    '<button class="botao botao--secundario" type="button" data-copiar>Copiar código</button>' +
    '<p class="aguardando" aria-live="polite">Aguardando a confirmação do banco…</p>' +
    "</div>" +
    "</div>";

  function soNumeros(texto) {
    return String(texto || "").replace(/\D/g, "");
  }

  /** "12/30" ou "12/2030" → { mes: 12, ano: 30 } (a plataforma completa o ano). */
  function validade(texto) {
    var partes = /^(\d{1,2})\s*\/\s*(\d{2}|\d{4})$/.exec(String(texto || "").trim());
    return partes ? { mes: Number(partes[1]), ano: Number(partes[2]) } : null;
  }

  /**
   * Monta o bloco em `raiz`.
   * opcoes.token(): token de acesso; opcoes.valor: texto do botão de pagar (ex.: "R$ 490,00");
   * opcoes.pix: falso quando só o cartão está disponível;
   * opcoes.instrucaoPix: o que o QR faz; opcoes.pixPronto(situacao): o banco confirmou?;
   * opcoes.aoConcluir(situacao): chamado com a situação nova da assinatura.
   */
  function montar(raiz, opcoes) {
    raiz.innerHTML = MODELO;
    var cartao = raiz.querySelector('[data-forma="cartao"]');
    var pix = raiz.querySelector('[data-forma="pix"]');
    var botaoPagar = cartao.querySelector("[data-pagar]");
    var esperaPix = null;

    botaoPagar.textContent = opcoes.textoPagar;
    raiz.querySelector(".escolhas").hidden = opcoes.pix === false;
    pix.querySelector("[data-pix-instrucao]").innerHTML = opcoes.instrucaoPix;

    raiz.querySelectorAll('input[name="forma"]').forEach(function (opcao) {
      opcao.addEventListener("change", function () {
        cartao.hidden = opcao.value !== "cartao";
        pix.hidden = opcao.value !== "pix";
      });
    });

    var outroTitular = cartao.querySelector('[name="outro_titular"]');
    outroTitular.addEventListener("change", function () {
      cartao.querySelector("[data-titular]").hidden = !outroTitular.checked;
    });

    cartao.addEventListener("submit", async function (evento) {
      evento.preventDefault();
      var aviso = cartao.querySelector(".aviso");
      api.limparErro(aviso);
      var dados = new FormData(cartao);
      var vencimento = validade(dados.get("validade"));
      if (!vencimento) {
        api.mostrarErro(cartao, aviso, { message: "Informe a validade como MM/AA.", campo: "validade" });
        return;
      }
      var corpo = {
        numero: soNumeros(dados.get("numero")),
        nome_impresso: String(dados.get("nome_impresso") || "").trim(),
        validade_mes: vencimento.mes,
        validade_ano: vencimento.ano,
        cvv: soNumeros(dados.get("cvv")),
      };
      if (outroTitular.checked) {
        corpo.titular_documento = soNumeros(dados.get("titular_documento"));
        corpo.cep = soNumeros(dados.get("cep"));
        corpo.numero_endereco = String(dados.get("numero_endereco") || "").trim();
      }
      try {
        var situacao = await api.enviando(botaoPagar, "Processando…", function () {
          return api.pagarComCartao(opcoes.token(), corpo);
        });
        cartao.reset();
        opcoes.aoConcluir(situacao);
      } catch (erro) {
        api.mostrarErro(cartao, aviso, erro);
      }
    });

    var botaoGerar = pix.querySelector("[data-pix-gerar] button");
    botaoGerar.addEventListener("click", async function () {
      var aviso = pix.querySelector(".aviso");
      api.limparErro(aviso);
      try {
        var qr = await api.enviando(botaoGerar, "Gerando…", function () {
          return api.iniciarPix(opcoes.token());
        });
        mostrarQr(qr);
      } catch (erro) {
        api.mostrarErro(pix, aviso, erro);
      }
    });

    pix.querySelector("[data-copiar]").addEventListener("click", function (evento) {
      var texto = pix.querySelector("textarea");
      texto.select();
      var botao = evento.currentTarget;
      var copiado = function () {
        botao.textContent = "Código copiado";
      };
      if (navigator.clipboard) {
        navigator.clipboard.writeText(texto.value).then(copiado, function () {
          document.execCommand("copy");
          copiado();
        });
      } else {
        document.execCommand("copy");
        copiado();
      }
    });

    function mostrarQr(qr) {
      var area = pix.querySelector("[data-pix-qr]");
      area.querySelector("img").src = "data:image/png;base64," + qr.imagem_base64;
      area.querySelector("textarea").value = qr.copia_e_cola;
      area.querySelector("[data-copiar]").textContent = "Copiar código";
      area.hidden = false;
      pix.querySelector("[data-pix-gerar]").hidden = true;
      esperar(Date.now() + VALIDADE_PIX);
    }

    function esperar(limite) {
      clearTimeout(esperaPix);
      esperaPix = setTimeout(async function () {
        if (Date.now() > limite) {
          pix.querySelector("[data-pix-qr]").hidden = true;
          pix.querySelector("[data-pix-gerar]").hidden = false;
          api.mostrarErro(pix, pix.querySelector(".aviso"), {
            message: "O QR Code venceu. Gere outro para continuar.",
          });
          return;
        }
        try {
          var situacao = await api.situacao(opcoes.token());
          if (opcoes.pixPronto(situacao)) {
            opcoes.aoConcluir(situacao);
            return;
          }
        } catch (erro) {
          if (erro.status === 403) {
            api.mostrarErro(pix, pix.querySelector(".aviso"), erro);
            return;
          }
          /* falha passageira de rede: tenta de novo na próxima volta */
        }
        esperar(limite);
      }, INTERVALO_PIX);
    }

    return {
      parar: function () {
        clearTimeout(esperaPix);
      },
    };
  }

  window.NexusPagamento = Object.freeze({ montar: montar });
})();
