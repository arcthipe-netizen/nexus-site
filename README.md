# site-nexus

Site público da Sua Obra IA, com a página de apresentação dos produtos. Usa só HTML, CSS e JavaScript: sem framework, sem Node e sem build.

O site não tem login. Os únicos formulários são os da assinatura (`assinar.html` e `assinatura.html`), que conversam com a API da plataforma. Os botões levam para a plataforma (`nexus-plataforma`):

| Botão | Destino na plataforma |
|---|---|
| Administração e Acesso da equipe | `/` (login da equipe) |
| Portal do Cliente | `/cliente` |
| Página de cada produto | `/studio`, `/matrix`, `/pulse`, `/imobi`, `/public` e `/capital` |

Os links internos (`#produtos`, `#obras`, `#planos` e `#topo`) ficam na própria página. Os cartões de produto abrem a aba dele em `#obras` (`?produto=studio#obras`); sem JavaScript, abre a primeira aba.

## Estrutura

```
index.html              página
assinar.html            compra: plano → seus dados → pagamento → pronto
assinatura.html         "Minha assinatura": faturas, troca da forma de pagamento e cancelamento
assets/css/nexus.css    cópia do CSS compilado da plataforma (app/web/static/css/nexus.css)
assets/css/assinatura.css  arranjos das páginas de assinatura (usa os tokens do nexus.css)
assets/css/marca.css    marca Sua Obra IA e ícones dos módulos (não vem da plataforma)
assets/img/             símbolo da marca (cópia de app/web/static/img da plataforma)
assets/fontes/          Inter e Sora, com as licenças
assets/js/config.js     endereço da plataforma, termos, privacidade e configuração do Google
assets/js/google.js     motores de conexão com o Google (desligados)
assets/js/site.js       aplica o endereço da plataforma e mede os cliques
assets/js/vitrine.js    abas dos produtos (cópia do vitrine.js compilado da plataforma)
assets/js/assinatura-api.js  chamadas à API /v1/assinatura da plataforma
assets/js/pagamento.js  bloco de cartão e Pix Automático (compra e troca)
assets/js/assinar.js    passo a passo da compra
assets/js/assinatura.js página "Minha assinatura"
assets/js/planos.js     preços dos planos na home
```

## Assinatura e pagamento

A compra acontece no site, e a plataforma faz o resto: guarda o assinante, cobra pelo Asaas e avisa a equipe. Os textos dos planos estão no `index.html` e no `assinar.html`; os preços vêm de `GET /v1/assinatura/planos`, editados pela Diretoria em Portal do Cliente › Preços dos planos. Sem resposta da plataforma, a home mostra os planos sem preço, e o `assinar.html` avisa que a assinatura está indisponível.

- A 1ª mensalidade é paga na compra, no cartão ou no Pix Automático (QR Code). O valor cobrado é sempre o calculado pela plataforma.
- Os dados do cartão vão da página à plataforma, que os repassa ao Asaas sem gravar. O site precisa de HTTPS em produção.
- "Minha assinatura" não tem login: o assinante pede um link por e-mail, que vale 1 hora. O token vem no fragmento (`assinatura.html#token=...`) e fica só na aba (`sessionStorage`).
- A plataforma aceita chamadas da origem do `SITE_URL` (CORS). Se o site mudar de domínio, troque o `SITE_URL` da plataforma também.

## Rodar localmente

```bash
cd C:\Nexus\nexus-site
python3 -m http.server 8090 --bind 127.0.0.1
```

Abra http://127.0.0.1:8090. O `index.html` também abre direto do disco.

## Configurar

Toda a configuração fica em `assets/js/config.js`:

- `plataformaUrl`: endereço da plataforma, sem barra no fim. No computador de quem desenvolve é `http://127.0.0.1:8008`; no site publicado, `https://plataforma.suaobraia.com.br`. Se o endereço publicado mudar, troque também os `href` do `index.html`, que valem quando o JavaScript está desligado.
- `google`: veja abaixo.

O `config.js` é público. Não coloque senhas nem chaves secretas nele.

## Google: preparado, ainda não ativado

O `google.js` tem um motor para cada ferramenta. Enquanto `ativo` for `false` ou o id estiver vazio, nenhum script do Google é carregado e nenhum cookie é gravado.

| Ferramenta | Em `config.js` | Formato |
|---|---|---|
| Google Tag Manager | `gtm: { ativo, id }` | `GTM-XXXXXXX` |
| Google Analytics 4 | `analytics: { ativo, id }` | `G-XXXXXXXXXX` |
| Consentimento v2 (LGPD) | `consentimento: { padrao }` | `"negado"` ou `"concedido"` |
| Search Console | `searchConsole: { token }` | token da meta `google-site-verification` |

- Eventos: todo link com `data-evento` (por exemplo `portal_cliente`, `assinar`, `minha_assinatura`) chama `NexusGoogle.evento()`. Desligado, nada é enviado.
- Para testar sem ativar nada, use `depuracao: true`. O console mostra o que seria enviado.
- Use o GTM ou o GA4 direto, não os dois, para não contar a visita duas vezes.

### Para ativar

1. Crie o contêiner no Tag Manager ou a propriedade no GA4 e preencha o `id` com `ativo: true`.
2. Antes de publicar com medição ligada, faça o banner de cookies. Ele deve chamar `NexusGoogle.consentir(true)` ou `NexusGoogle.consentir(false)`. Sem o banner, o consentimento de medição fica negado (LGPD).
3. Search Console: preencha `searchConsole.token`, ou use a meta estática que está comentada no `<head>` do `index.html`. A estática é a forma mais segura de verificação.

## Manter em dia com a plataforma

Produtos, etapas, módulos e os textos dos planos estão fixos no `index.html` e no `assinar.html`, copiados do `catalogo.py` da plataforma (os preços não: vêm da API). Se o catálogo ou o CSS da plataforma mudarem, atualize o site à mão:

- CSS: copie `app/web/static/css/nexus.css` para `assets/css/nexus.css` e troque `/static/fontes/` por `../fontes/`.
