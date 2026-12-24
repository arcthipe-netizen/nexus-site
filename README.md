# site-nexus

Site público do NEXUS, com a página de apresentação dos produtos. Usa só HTML, CSS e JavaScript: sem framework, sem Node e sem build.

O site não tem login nem formulários. Os botões levam para a plataforma (`nexus-plataforma`):

| Botão | Destino na plataforma |
|---|---|
| Administração e Acesso da equipe | `/` (login da equipe) |
| Portal do Cliente | `/cliente` |
| Criar conta | `/criar-conta` |
| Página de cada produto | `/studio`, `/matrix`, `/pulse`, `/imobi`, `/public` e `/capital` |

Os links internos (`#produtos`, `#obras` e `#topo`) ficam na própria página. Os cartões de produto abrem a aba dele em `#obras` (`?produto=studio#obras`); sem JavaScript, abre a primeira aba.

## Estrutura

```
index.html              página
assets/css/nexus.css    cópia do CSS compilado da plataforma (app/web/static/css/nexus.css)
assets/fontes/          Inter e Sora, com as licenças
assets/js/config.js     endereço da plataforma e configuração do Google
assets/js/google.js     motores de conexão com o Google (desligados)
assets/js/site.js       aplica o endereço da plataforma e mede os cliques
assets/js/vitrine.js    abas dos produtos (cópia do vitrine.js compilado da plataforma)
```

## Rodar localmente

```bash
cd C:\Nexus\nexus-site
python3 -m http.server 8090 --bind 127.0.0.1
```

Abra http://127.0.0.1:8090. O `index.html` também abre direto do disco.

## Configurar

Toda a configuração fica em `assets/js/config.js`:

- `plataformaUrl`: endereço da plataforma, sem barra no fim. O padrão é `http://127.0.0.1:8007`. Em produção, troque também os `href` do `index.html`, que valem quando o JavaScript está desligado.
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

- Eventos: todo link com `data-evento` (por exemplo `portal_cliente`, `criar_conta`, `solicitar_plano`) chama `NexusGoogle.evento()`. Desligado, nada é enviado.
- Para testar sem ativar nada, use `depuracao: true`. O console mostra o que seria enviado.
- Use o GTM ou o GA4 direto, não os dois, para não contar a visita duas vezes.

### Para ativar

1. Crie o contêiner no Tag Manager ou a propriedade no GA4 e preencha o `id` com `ativo: true`.
2. Antes de publicar com medição ligada, faça o banner de cookies. Ele deve chamar `NexusGoogle.consentir(true)` ou `NexusGoogle.consentir(false)`. Sem o banner, o consentimento de medição fica negado (LGPD).
3. Search Console: preencha `searchConsole.token`, ou use a meta estática que está comentada no `<head>` do `index.html`. A estática é a forma mais segura de verificação.

## Manter em dia com a plataforma

Produtos, etapas, módulos e planos estão fixos no `index.html`, copiados do `catalogo.py` da plataforma. Se o catálogo ou o CSS da plataforma mudarem, atualize o site à mão:

- CSS: copie `app/web/static/css/nexus.css` para `assets/css/nexus.css` e troque `/static/fontes/` por `../fontes/`.
